/**
 * @jest-environment node
 */
import { formatGithub, formatText } from '../format';
import { runDoctor } from '../index';
import type { DoctorInput } from '../types';
import { readyProject } from './fixtures';

function ids(input: DoctorInput) {
  return runDoctor(input).findings.map((f) => `${f.severity}:${f.id}`);
}

function withConfig(mutate: (p: DoctorInput) => void): DoctorInput {
  const p = readyProject();
  mutate(p);
  return p;
}

describe('a ready project', () => {
  it('passes with nothing to report', () => {
    const report = runDoctor(readyProject());
    expect(report.findings).toEqual([]);
    expect(report.ok).toBe(true);
  });
});

describe('identity', () => {
  it('blocks placeholder IDs in production and only warns elsewhere', () => {
    const p = withConfig((x) => {
      x.config.ios!.bundleIdentifier = 'com.example.app';
      x.config.android!.package = 'com.example.app';
    });
    expect(ids(p)).toEqual(['error:identity.android-placeholder', 'error:identity.ios-placeholder']);
    expect(
      ids({
        ...p,
        profile: 'preview',
        eas: {
          ...p.eas!,
          build: { preview: { distribution: 'store', autoIncrement: true, channel: 'preview' } },
          submit: { preview: p.eas!.submit!.production! },
        },
      }),
    ).toEqual(['warning:identity.android-placeholder', 'warning:identity.ios-placeholder']);
  });

  it('rejects IDs the stores will not accept', () => {
    const p = withConfig((x) => {
      x.config.ios!.bundleIdentifier = 'com.ship_shape.app';
      x.config.android!.package = 'com.shipshape.1app';
    });
    expect(ids(p)).toEqual(['error:identity.android-invalid', 'error:identity.ios-invalid']);
  });

  it('requires both IDs', () => {
    const p = withConfig((x) => {
      delete x.config.ios!.bundleIdentifier;
      delete x.config.android!.package;
    });
    expect(ids(p)).toEqual(['error:identity.android-missing', 'error:identity.ios-missing']);
  });
});

describe('versioning', () => {
  it('rejects versions the stores cannot parse', () => {
    expect(ids(withConfig((x) => (x.config.version = '1.4')))).toEqual(['error:version.invalid']);
    expect(ids(withConfig((x) => (x.config.version = '1.4.0-beta.1')))).toEqual(['error:version.invalid']);
  });

  it('catches a version that went backwards', () => {
    expect(ids(withConfig((x) => (x.config.version = '1.3.1')))).toEqual(['error:version.regressed']);
    expect(ids(withConfig((x) => (x.config.version = '1.3.2')))).toEqual([]);
  });

  it('warns about local build numbers EAS will ignore', () => {
    expect(ids(withConfig((x) => (x.config.android!.versionCode = 12)))).toEqual([
      'warning:version.local-build-number-ignored',
    ]);
  });

  it('requires local build numbers when EAS is not managing them', () => {
    expect(ids(withConfig((x) => (x.eas!.cli = { appVersionSource: 'local' })))).toEqual([
      'error:version.android-code-missing',
      'error:version.ios-build-missing',
    ]);
  });
});

describe('eas.json', () => {
  it('needs eas.json', () => {
    expect(ids(withConfig((x) => (x.eas = null)))).toContain('error:eas.missing');
  });

  it('refuses internal distribution and APKs for the store', () => {
    const p = withConfig(
      (x) =>
        (x.eas!.build!.production = {
          distribution: 'internal',
          autoIncrement: true,
          channel: 'production',
          android: { buildType: 'apk' },
        }),
    );
    expect(ids(p)).toEqual(['error:eas.apk', 'error:eas.internal-distribution']);
  });

  it('needs autoIncrement with remote versions', () => {
    expect(ids(withConfig((x) => (x.eas!.build!.production!.autoIncrement = false)))).toEqual([
      'warning:eas.no-auto-increment',
    ]);
  });

  it('needs ascAppId so CI never prompts', () => {
    expect(ids(withConfig((x) => delete x.eas!.submit!.production!.ios!.ascAppId))).toEqual(['error:eas.asc-app-id']);
  });

  it('warns before a full production rollout', () => {
    const p = withConfig(
      (x) => (x.eas!.submit!.production!.android = { serviceAccountKeyPath: './k.json', track: 'production' }),
    );
    expect(ids(p)).toEqual(['warning:eas.play-full-rollout']);
  });

  it('rejects an unknown Play track', () => {
    expect(ids(withConfig((x) => (x.eas!.submit!.production!.android!.track = 'closed')))).toEqual([
      'error:eas.play-track',
    ]);
  });
});

describe('iOS purpose strings', () => {
  it('flags a plugin whose purpose string is missing', () => {
    const p = withConfig((x) => x.config.plugins!.push('expo-camera'));
    const report = runDoctor(p);
    expect(report.findings[0]).toMatchObject({ id: 'purpose.missing', severity: 'error' });
    expect(report.findings[0]!.message).toContain('ITMS-90683');
  });

  it('flags the generic default sentence', () => {
    const p = withConfig((x) => {
      x.config.plugins!.push('expo-camera');
      x.config.ios!.infoPlist!.NSCameraUsageDescription = 'Allow $(PRODUCT_NAME) to access your camera';
    });
    expect(ids(p)).toEqual(['warning:purpose.vague']);
  });

  it('accepts a sentence that says why', () => {
    const p = withConfig((x) => {
      x.config.plugins!.push('expo-camera');
      x.config.ios!.infoPlist!.NSCameraUsageDescription =
        'Shipshape uses the camera to scan the QR code of a preview build.';
    });
    expect(ids(p)).toEqual([]);
  });

  it('treats an empty string as missing', () => {
    expect(ids(withConfig((x) => (x.config.ios!.infoPlist!.NSMicrophoneUsageDescription = ' ')))).toEqual([
      'error:purpose.empty',
    ]);
  });
});

describe('export compliance', () => {
  it('asks for an explicit answer', () => {
    expect(ids(withConfig((x) => (x.config.ios!.infoPlist = {})))).toEqual(['warning:encryption.undeclared']);
  });
});

describe('privacy manifest', () => {
  it('lists reasons used by dependencies but missing from the app', () => {
    const p = withConfig((x) =>
      x.dependencyManifests.push({
        packageName: 'expo-file-system',
        accessed: [
          { type: 'NSPrivacyAccessedAPICategoryFileTimestamp', reasons: ['0A2A.1', '3B52.1'] },
          { type: 'NSPrivacyAccessedAPICategoryDiskSpace', reasons: ['E174.1'] },
        ],
      }),
    );
    const findings = runDoctor(p).findings;
    expect(findings.map((f) => f.message)).toEqual([
      'NSPrivacyAccessedAPICategoryDiskSpace with reason E174.1 is used by expo-file-system but not declared in ios.privacyManifests.',
      'NSPrivacyAccessedAPICategoryFileTimestamp with reason 0A2A.1, 3B52.1 is used by expo-file-system but not declared in ios.privacyManifests.',
    ]);
  });

  it('reports only the reasons that are missing', () => {
    const p = withConfig((x) =>
      x.dependencyManifests.push({
        packageName: 'expo-eas-client',
        accessed: [{ type: 'NSPrivacyAccessedAPICategoryUserDefaults', reasons: ['CA92.1', '1C8F.1'] }],
      }),
    );
    expect(runDoctor(p).findings.map((f) => f.message)).toEqual([
      'NSPrivacyAccessedAPICategoryUserDefaults with reason 1C8F.1 is used by expo-eas-client but not declared in ios.privacyManifests.',
    ]);
  });
});

describe('Android', () => {
  it('blocks a target SDK below the Play minimum', () => {
    const report = runDoctor(withConfig((x) => (x.androidTargetSdk = 35)));
    expect(report.ok).toBe(false);
    expect(report.findings[0]!.message).toContain('below API 36');
  });

  it('groups permissions by the Play Console declaration they need', () => {
    const p = withConfig((x) =>
      x.config.android!.permissions!.push(
        'android.permission.READ_MEDIA_IMAGES',
        'android.permission.READ_MEDIA_VIDEO',
        'android.permission.FOREGROUND_SERVICE_LOCATION',
        'android.permission.ACCESS_BACKGROUND_LOCATION',
      ),
    );
    const messages = runDoctor(p).findings.map((f) => f.message);
    expect(messages).toEqual([
      'READ_MEDIA_IMAGES, READ_MEDIA_VIDEO needs the "Photo and video permissions" declaration in Play Console, with a video if Play asks for one.',
      'FOREGROUND_SERVICE_LOCATION needs the "Foreground service types" declaration in Play Console, with a video if Play asks for one.',
      'ACCESS_BACKGROUND_LOCATION needs the "Location permissions (background access)" declaration in Play Console, with a video if Play asks for one.',
    ]);
  });

  it('ignores permissions the app blocks', () => {
    const p = withConfig((x) => {
      x.config.android!.permissions!.push('android.permission.QUERY_ALL_PACKAGES');
      x.config.android!.blockedPermissions = ['android.permission.QUERY_ALL_PACKAGES'];
    });
    expect(ids(p)).toEqual([]);
  });
});

describe('updates', () => {
  it('requires a runtime version and URL when expo-updates is installed', () => {
    const p = withConfig((x) => {
      delete x.config.runtimeVersion;
      delete x.config.updates;
    });
    expect(ids(p)).toEqual(['error:updates.runtime-missing', 'error:updates.url-missing']);
  });

  it('needs a channel on the store profile for hotfixes', () => {
    expect(ids(withConfig((x) => delete x.eas!.build!.production!.channel))).toEqual([
      'warning:updates.channel-missing',
    ]);
  });

  it('stays quiet when expo-updates is not used', () => {
    const p = withConfig((x) => {
      x.installedPackages = ['expo'];
      delete x.config.runtimeVersion;
    });
    expect(ids(p)).toEqual([]);
  });
});

describe('store listing', () => {
  it('counts keywords as one 100 character field', () => {
    const keywords = Array.from({ length: 12 }, (_, i) => `keyword${i}`);
    const report = runDoctor(withConfig((x) => (x.store.apple!['en-US']!.keywords = keywords)));
    expect(report.findings.map((f) => f.message)).toEqual([
      'App Store en-US keywords is 109 characters, the limit is 100.',
    ]);
  });

  it('enforces Play limits, including 500 characters of release notes', () => {
    const p = withConfig((x) => {
      x.store.play!['en-US']!.shortDescription = 'x'.repeat(81);
      x.store.play!['en-US']!.changelog = 'y'.repeat(501);
    });
    expect(runDoctor(p).findings.map((f) => f.message)).toEqual([
      'Google Play en-US short description is 81 characters, the limit is 80.',
      'Google Play en-US release notes is 501 characters, the limit is 500.',
    ]);
  });

  it('needs a privacy policy URL and a reviewer contact', () => {
    const p = withConfig((x) => {
      delete x.store.apple!['en-US']!.privacyPolicyUrl;
      x.store.appleReview = null;
    });
    expect(ids(p)).toEqual(['error:listing.privacy-url', 'warning:listing.review-contact']);
  });

  it('requires a demo account when review needs one', () => {
    expect(ids(withConfig((x) => (x.store.appleReview!.demoRequired = true)))).toEqual(['error:listing.demo-account']);
  });
});

describe('output', () => {
  it('summarises for people', () => {
    const report = runDoctor(withConfig((x) => (x.androidTargetSdk = 35)));
    expect(formatText(report)).toContain('1 problem would block the upload.');
    expect(formatText(runDoctor(readyProject()))).toBe('\nReady to upload. 0 warnings, 0 notes.');
  });

  it('emits GitHub annotations with escaped text', () => {
    const report = runDoctor(withConfig((x) => (x.eas!.build!.production!.autoIncrement = false)));
    expect(formatGithub(report.findings)).toBe(
      '::warning file=eas.json,title=eas.no-auto-increment::The production profile does not set autoIncrement, so a second build of the same version will be rejected as a duplicate. Add "autoIncrement": true.',
    );
    expect(formatGithub([{ id: 'x', severity: 'info', platform: 'ios', message: '100%\nok' }])).toBe(
      '::notice file=app.config.ts,title=x::100%25%0Aok',
    );
  });
});
