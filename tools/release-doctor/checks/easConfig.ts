import type { Check, Finding } from '../types';

const PLAY_TRACKS = ['internal', 'alpha', 'beta', 'production'];

export const easConfig: Check = ({ eas, profile }) => {
  if (!eas) {
    return [
      {
        id: 'eas.missing',
        severity: 'error',
        platform: 'both',
        message: 'eas.json was not found.',
        fix: 'Run eas build:configure.',
        file: 'eas.json',
      },
    ];
  }
  const out: Finding[] = [];
  const build = eas.build?.[profile];
  const submit = eas.submit?.[profile];

  if (!build) {
    out.push({
      id: 'eas.build-profile-missing',
      severity: 'error',
      platform: 'both',
      message: `eas.json has no "${profile}" build profile.`,
      file: 'eas.json',
    });
  } else {
    if (build.distribution === 'internal') {
      out.push({
        id: 'eas.internal-distribution',
        severity: 'error',
        platform: 'both',
        message: `The ${profile} profile builds for internal distribution, which the stores will not accept.`,
        file: 'eas.json',
      });
    }
    if (eas.cli?.appVersionSource === 'remote' && !build.autoIncrement) {
      out.push({
        id: 'eas.no-auto-increment',
        severity: 'warning',
        platform: 'both',
        message: `The ${profile} profile does not set autoIncrement, so a second build of the same version will be rejected as a duplicate.`,
        fix: 'Add "autoIncrement": true.',
        file: 'eas.json',
      });
    }
    if (build.android?.buildType === 'apk') {
      out.push({
        id: 'eas.apk',
        severity: 'error',
        platform: 'android',
        message: 'Google Play requires an Android App Bundle, but this profile builds an APK.',
        fix: 'Remove buildType or set it to "app-bundle".',
        file: 'eas.json',
      });
    }
  }

  if (!submit) {
    out.push({
      id: 'eas.submit-profile-missing',
      severity: 'warning',
      platform: 'both',
      message: `eas.json has no "${profile}" submit profile, so --auto-submit has nothing to use.`,
      file: 'eas.json',
    });
    return out;
  }

  if (!submit.ios?.ascAppId) {
    out.push({
      id: 'eas.asc-app-id',
      severity: 'error',
      platform: 'ios',
      message: 'submit.ios.ascAppId is missing. In CI, eas submit cannot stop to ask for it.',
      fix: 'Copy the Apple ID from App Store Connect > App Information.',
      file: 'eas.json',
    });
  }
  if (!submit.ios?.ascApiKeyPath && !submit.ios?.ascApiKeyId) {
    out.push({
      id: 'eas.asc-key',
      severity: 'info',
      platform: 'ios',
      message: 'No App Store Connect API key in the submit profile.',
      fix: 'Upload one with eas credentials so CI never needs an Apple ID password.',
      file: 'eas.json',
    });
  }

  const track = submit.android?.track;
  if (!submit.android?.serviceAccountKeyPath) {
    out.push({
      id: 'eas.play-key',
      severity: 'info',
      platform: 'android',
      message: 'No Google service account key path in the submit profile.',
      fix: 'Upload the key with eas credentials, or point serviceAccountKeyPath at a CI secret file.',
      file: 'eas.json',
    });
  }
  if (track && !PLAY_TRACKS.includes(track)) {
    out.push({
      id: 'eas.play-track',
      severity: 'error',
      platform: 'android',
      message: `Unknown Play track "${track}".`,
      fix: `Use one of ${PLAY_TRACKS.join(', ')}.`,
      file: 'eas.json',
    });
  }
  if (track === 'production' && (submit.android?.releaseStatus ?? 'completed') === 'completed') {
    out.push({
      id: 'eas.play-full-rollout',
      severity: 'warning',
      platform: 'android',
      message: 'Builds go straight to 100% of Play users.',
      fix: 'Submit as "draft", or use "inProgress" with a rollout fraction.',
      file: 'eas.json',
    });
  }
  return out;
};
