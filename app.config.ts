import type { ConfigContext, ExpoConfig } from 'expo/config';

import pkg from './package.json';

/**
 * Sample values for the demo app "Shipshape". eas init replaces the project
 * ID, and the identifiers below are the ones you register in App Store Connect
 * and Play Console. package.json owns the marketing version.
 */
const EAS_PROJECT_ID = '61160369-e85e-46a5-9524-c72415c17f28';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Shipshape',
  slug: 'expo-store-release-pipeline',
  version: pkg.version,
  orientation: 'portrait',
  icon: './assets/icon.png',
  scheme: 'shipshape',
  userInterfaceStyle: 'automatic',
  runtimeVersion: { policy: 'fingerprint' },
  updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}` },
  extra: { eas: { projectId: EAS_PROJECT_ID } },
  ios: {
    bundleIdentifier: 'com.shipshapeapp.mobile',
    supportsTablet: true,
    config: { usesNonExemptEncryption: false },
    privacyManifests: {
      NSPrivacyAccessedAPITypes: [
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
          NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
        },
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp',
          NSPrivacyAccessedAPITypeReasons: ['C617.1', '0A2A.1', '3B52.1'],
        },
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryDiskSpace',
          NSPrivacyAccessedAPITypeReasons: ['E174.1', '85F4.1'],
        },
      ],
    },
  },
  android: {
    package: 'com.shipshapeapp.mobile',
    adaptiveIcon: {
      backgroundColor: '#1D3B8F',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    // Added by dependencies but never used by this app.
    blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW'],
  },
  web: { favicon: './assets/favicon.png' },
  plugins: [['expo-build-properties', { android: { targetSdkVersion: 36, compileSdkVersion: 36 } }]],
});
