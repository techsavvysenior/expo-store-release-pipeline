import type { Check, Finding } from '../types';

export const updates: Check = ({ config, eas, installedPackages, profile }) => {
  if (!installedPackages.includes('expo-updates')) return [];
  const out: Finding[] = [];
  const runtime = config.runtimeVersion;

  if (!runtime) {
    out.push({
      id: 'updates.runtime-missing',
      severity: 'error',
      platform: 'both',
      message:
        'expo-updates is installed but runtimeVersion is not set, so an update could reach a binary it is not compatible with.',
      fix: 'Set runtimeVersion to { "policy": "fingerprint" } or { "policy": "appVersion" }.',
    });
  } else if (typeof runtime === 'object' && runtime.policy === 'sdkVersion') {
    out.push({
      id: 'updates.runtime-sdk-policy',
      severity: 'warning',
      platform: 'both',
      message: 'The sdkVersion runtime policy ignores native changes you make within one SDK.',
      fix: 'Use the fingerprint policy.',
    });
  }

  if (!config.updates?.url) {
    out.push({
      id: 'updates.url-missing',
      severity: 'error',
      platform: 'both',
      message: 'updates.url is not set.',
      fix: 'Run eas update:configure.',
    });
  }

  const build = eas?.build?.[profile];
  if (build && !build.channel) {
    out.push({
      id: 'updates.channel-missing',
      severity: 'warning',
      platform: 'both',
      message: `The ${profile} build profile has no channel, so it cannot receive EAS Update hotfixes.`,
      fix: `Add "channel": "${profile}" to that profile.`,
    });
  }
  return out;
};
