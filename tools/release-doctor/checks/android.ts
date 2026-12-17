import type { Check, Finding } from '../types';

/** Google Play has required target API 36 for new apps and updates since August 31, 2026. */
export const PLAY_MIN_TARGET_SDK = 36;

/** Permissions that need a declaration form in Play Console before review. */
export const DECLARED_PERMISSIONS: Record<string, string> = {
  ACCESS_BACKGROUND_LOCATION: 'Location permissions (background access)',
  READ_MEDIA_IMAGES: 'Photo and video permissions',
  READ_MEDIA_VIDEO: 'Photo and video permissions',
  QUERY_ALL_PACKAGES: 'Package visibility (QUERY_ALL_PACKAGES)',
  MANAGE_EXTERNAL_STORAGE: 'All files access',
  REQUEST_INSTALL_PACKAGES: 'Request install packages',
  USE_EXACT_ALARM: 'Exact alarms',
  USE_FULL_SCREEN_INTENT: 'Full-screen intent',
  READ_SMS: 'SMS and Call Log permissions',
  RECEIVE_SMS: 'SMS and Call Log permissions',
  SEND_SMS: 'SMS and Call Log permissions',
  READ_CALL_LOG: 'SMS and Call Log permissions',
};

export function shortPermission(name: string): string {
  return name.replace(/^android\.permission\./, '');
}

export const android: Check = ({ config, androidTargetSdk }) => {
  const out: Finding[] = [];

  if (androidTargetSdk === null) {
    out.push({
      id: 'android.target-unknown',
      severity: 'info',
      platform: 'android',
      message: 'targetSdkVersion comes from the Expo SDK default.',
      fix: `Confirm the built bundle targets API ${PLAY_MIN_TARGET_SDK} or higher.`,
    });
  } else if (androidTargetSdk < PLAY_MIN_TARGET_SDK) {
    out.push({
      id: 'android.target-too-low',
      severity: 'error',
      platform: 'android',
      message: `targetSdkVersion is ${androidTargetSdk}. Google Play rejects new apps and updates below API ${PLAY_MIN_TARGET_SDK}.`,
      fix: `Raise android.targetSdkVersion in the expo-build-properties plugin to ${PLAY_MIN_TARGET_SDK}.`,
    });
  }

  const blocked = new Set((config.android?.blockedPermissions ?? []).map(shortPermission));
  const permissions = [...new Set((config.android?.permissions ?? []).map(shortPermission))].filter(
    (p) => !blocked.has(p),
  );
  const forms = new Map<string, string[]>();
  for (const p of permissions) {
    const form = p.startsWith('FOREGROUND_SERVICE_') ? 'Foreground service types' : DECLARED_PERMISSIONS[p];
    if (form) forms.set(form, [...(forms.get(form) ?? []), p]);
  }
  for (const [form, perms] of forms) {
    out.push({
      id: 'android.declaration-needed',
      severity: 'warning',
      platform: 'android',
      message: `${perms.join(', ')} needs the "${form}" declaration in Play Console, with a video if Play asks for one.`,
      fix: 'Fill it in before sending the release for review, or block the permission if a library added it.',
    });
  }

  if (permissions.includes('com.google.android.gms.permission.AD_ID')) {
    out.push({
      id: 'android.ad-id',
      severity: 'info',
      platform: 'android',
      message: 'The app declares the advertising ID permission.',
      fix: 'Answer "Yes" to the Advertising ID question under App content in Play Console.',
    });
  }
  return out;
};
