import { compareVersions, parseVersion } from '../../release/semver';
import type { Check, Finding } from '../types';

export const versioning: Check = ({ config, eas, previousVersion }) => {
  const out: Finding[] = [];
  const current = parseVersion(config.version);
  if (!current) {
    out.push({
      id: 'version.invalid',
      severity: 'error',
      platform: 'both',
      message: `App version "${config.version ?? ''}" is not MAJOR.MINOR.PATCH.`,
      fix: 'Both stores need a plain three-part version such as 1.4.0.',
    });
    return out;
  }

  const previous = parseVersion(previousVersion);
  if (previous && compareVersions(current, previous) < 0) {
    out.push({
      id: 'version.regressed',
      severity: 'error',
      platform: 'both',
      message: `Version ${config.version} is lower than the last release ${previousVersion}.`,
      fix: 'Bump with npm run version:bump.',
    });
  }

  if (eas?.cli?.appVersionSource === 'remote') {
    if (config.ios?.buildNumber || config.android?.versionCode) {
      out.push({
        id: 'version.local-build-number-ignored',
        severity: 'warning',
        platform: 'both',
        message: 'buildNumber or versionCode is set in app config, but EAS manages them remotely and will ignore it.',
        fix: 'Remove them from app config to avoid confusion.',
      });
    }
  } else {
    if (!config.ios?.buildNumber) {
      out.push({
        id: 'version.ios-build-missing',
        severity: 'error',
        platform: 'ios',
        message: 'ios.buildNumber is not set and EAS is not managing it.',
        fix: 'Set cli.appVersionSource to "remote" in eas.json, or set ios.buildNumber.',
      });
    }
    if (!config.android?.versionCode) {
      out.push({
        id: 'version.android-code-missing',
        severity: 'error',
        platform: 'android',
        message: 'android.versionCode is not set and EAS is not managing it.',
        fix: 'Set cli.appVersionSource to "remote" in eas.json, or set android.versionCode.',
      });
    }
  }
  return out;
};
