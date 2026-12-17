import type { DoctorInput } from '../types';

/** A project that is ready to ship. Each test breaks one thing. */
export function readyProject(): DoctorInput {
  return {
    config: {
      name: 'Shipshape',
      version: '1.4.0',
      runtimeVersion: { policy: 'fingerprint' },
      updates: { url: 'https://u.expo.dev/5b6f2a10-4c1d-4e8a-9f3b-2d7c8e1a0b4c' },
      plugins: [['expo-build-properties', { android: { targetSdkVersion: 36 } }]],
      ios: {
        bundleIdentifier: 'com.shipshapeapp.mobile',
        infoPlist: { ITSAppUsesNonExemptEncryption: false },
        privacyManifests: {
          NSPrivacyAccessedAPITypes: [
            {
              NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
              NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
            },
          ],
        },
      },
      android: { package: 'com.shipshapeapp.mobile', permissions: ['android.permission.INTERNET'] },
    },
    eas: {
      cli: { appVersionSource: 'remote' },
      build: { production: { distribution: 'store', autoIncrement: true, channel: 'production' } },
      submit: {
        production: {
          ios: { ascAppId: '6747012345', ascApiKeyId: 'KEY123' },
          android: { serviceAccountKeyPath: './play.json', track: 'internal', releaseStatus: 'draft' },
        },
      },
    },
    dependencyManifests: [
      {
        packageName: 'expo-constants',
        accessed: [{ type: 'NSPrivacyAccessedAPICategoryUserDefaults', reasons: ['CA92.1'] }],
      },
    ],
    store: {
      apple: {
        'en-US': {
          title: 'Shipshape',
          subtitle: 'Release notes that write back',
          keywords: ['release', 'build'],
          description: 'A sample app.',
          privacyPolicyUrl: 'https://example.com/privacy',
        },
      },
      appleReview: { email: 'review@example.com', phone: '+1 555 0100', demoRequired: false },
      play: {
        'en-US': { title: 'Shipshape', shortDescription: 'Short', fullDescription: 'Full', changelog: 'Fixes.' },
      },
    },
    androidTargetSdk: 36,
    previousVersion: 'v1.3.2',
    installedPackages: ['expo', 'expo-updates', 'expo-constants'],
    profile: 'production',
  };
}
