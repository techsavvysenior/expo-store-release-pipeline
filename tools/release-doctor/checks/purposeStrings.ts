import type { Check, Finding } from '../types';

/** Config plugins that add native APIs needing an iOS purpose string. */
export const PLUGIN_PURPOSE_KEYS: Record<string, string[]> = {
  'expo-camera': ['NSCameraUsageDescription'],
  'expo-image-picker': ['NSPhotoLibraryUsageDescription', 'NSCameraUsageDescription'],
  'expo-media-library': ['NSPhotoLibraryUsageDescription'],
  'expo-location': ['NSLocationWhenInUseUsageDescription'],
  'expo-contacts': ['NSContactsUsageDescription'],
  'expo-local-authentication': ['NSFaceIDUsageDescription'],
  'expo-tracking-transparency': ['NSUserTrackingUsageDescription'],
  'expo-audio': ['NSMicrophoneUsageDescription'],
};

/** The default sentence many plugins write, which says what but never why. */
const GENERIC = /^allow \$\(product_name\) to (access|use) your [a-z ]+\.?$/i;
const MIN_LENGTH = 30;

function pluginNames(plugins: (string | [string, unknown])[] | undefined): string[] {
  return (plugins ?? []).map((p) => (Array.isArray(p) ? p[0] : p));
}

export const purposeStrings: Check = ({ config }) => {
  const out: Finding[] = [];
  const plist = config.ios?.infoPlist ?? {};

  for (const plugin of pluginNames(config.plugins)) {
    for (const key of PLUGIN_PURPOSE_KEYS[plugin] ?? []) {
      if (!(key in plist)) {
        out.push({
          id: 'purpose.missing',
          severity: 'error',
          platform: 'ios',
          message: `${plugin} is installed but ${key} is missing. App Store Connect rejects the upload (ITMS-90683).`,
          fix: `Add ${key} through the plugin options or ios.infoPlist.`,
        });
      }
    }
  }

  for (const [key, value] of Object.entries(plist)) {
    if (!/^NS\w+UsageDescription$/.test(key)) continue;
    const text = typeof value === 'string' ? value.trim() : '';
    if (!text) {
      out.push({
        id: 'purpose.empty',
        severity: 'error',
        platform: 'ios',
        message: `${key} is empty.`,
        fix: 'Say what the app does with this access and why the user benefits.',
      });
    } else if (GENERIC.test(text) || text.length < MIN_LENGTH) {
      out.push({
        id: 'purpose.vague',
        severity: 'warning',
        platform: 'ios',
        message: `${key} reads "${text}". App Review rejects purpose strings that do not explain why access is needed (guideline 5.1.1).`,
        fix: 'Name the feature, for example "Uses the camera to scan the receipts you attach to an expense."',
      });
    }
  }
  return out;
};
