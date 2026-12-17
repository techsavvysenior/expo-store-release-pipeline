import type { Check } from '../types';

export const encryption: Check = ({ config }) => {
  const value = config.ios?.infoPlist?.ITSAppUsesNonExemptEncryption;
  if (typeof value === 'boolean') return [];
  return [
    {
      id: 'encryption.undeclared',
      severity: 'warning',
      platform: 'ios',
      message:
        'ITSAppUsesNonExemptEncryption is not declared, so App Store Connect asks the export compliance question on every build and TestFlight waits for an answer.',
      fix: 'Set ios.config.usesNonExemptEncryption (false when the app only uses HTTPS and the OS crypto).',
    },
  ];
};
