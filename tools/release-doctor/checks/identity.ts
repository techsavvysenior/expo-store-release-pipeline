import type { Check, Finding } from '../types';

// Apple: alphanumerics, hyphens and periods. Google: segments start with a letter; letters, digits, underscores.
const IOS_ID = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
const ANDROID_ID = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/;
const PLACEHOLDER = /^(com|org)\.(example|yourcompany|mycompany|company)\./i;

export const identity: Check = ({ config, profile }) => {
  const out: Finding[] = [];
  const production = profile === 'production';
  const ios = config.ios?.bundleIdentifier;
  const android = config.android?.package;

  if (!ios) {
    out.push({
      id: 'identity.ios-missing',
      severity: 'error',
      platform: 'ios',
      message: 'ios.bundleIdentifier is not set.',
      fix: 'Set it to the bundle ID registered in App Store Connect.',
    });
  } else if (!IOS_ID.test(ios)) {
    out.push({
      id: 'identity.ios-invalid',
      severity: 'error',
      platform: 'ios',
      message: `Bundle ID "${ios}" has characters Apple does not allow.`,
      fix: 'Use letters, digits, hyphens and periods only.',
    });
  } else if (PLACEHOLDER.test(ios)) {
    out.push({
      id: 'identity.ios-placeholder',
      severity: production ? 'error' : 'warning',
      platform: 'ios',
      message: `Bundle ID "${ios}" is still a placeholder.`,
      fix: 'Replace it before the first upload. It cannot be changed after release.',
    });
  }

  if (!android) {
    out.push({
      id: 'identity.android-missing',
      severity: 'error',
      platform: 'android',
      message: 'android.package is not set.',
      fix: 'Set it to the application ID you will publish on Google Play.',
    });
  } else if (!ANDROID_ID.test(android)) {
    out.push({
      id: 'identity.android-invalid',
      severity: 'error',
      platform: 'android',
      message: `Package "${android}" is not a valid application ID.`,
      fix: 'Each segment must start with a letter and use letters, digits or underscores.',
    });
  } else if (PLACEHOLDER.test(android)) {
    out.push({
      id: 'identity.android-placeholder',
      severity: production ? 'error' : 'warning',
      platform: 'android',
      message: `Package "${android}" is still a placeholder.`,
      fix: 'Replace it before the first upload. Google Play never allows it to change.',
    });
  }
  return out;
};
