import { android } from './checks/android';
import { easConfig } from './checks/easConfig';
import { encryption } from './checks/encryption';
import { identity } from './checks/identity';
import { privacyManifest } from './checks/privacyManifest';
import { purposeStrings } from './checks/purposeStrings';
import { storeListing } from './checks/storeListing';
import { updates } from './checks/updates';
import { versioning } from './checks/versioning';
import type { Check, DoctorInput, Finding, Severity } from './types';

export const CHECKS: readonly Check[] = [
  identity,
  versioning,
  easConfig,
  purposeStrings,
  encryption,
  privacyManifest,
  android,
  updates,
  storeListing,
];

const ORDER: Record<Severity, number> = { error: 0, warning: 1, info: 2 };

export interface DoctorReport {
  findings: Finding[];
  counts: Record<Severity, number>;
  /** True when nothing would stop an upload. */
  ok: boolean;
}

export function runDoctor(input: DoctorInput, checks: readonly Check[] = CHECKS): DoctorReport {
  const findings = checks
    .flatMap((check) => check(input))
    .sort((a, b) => ORDER[a.severity] - ORDER[b.severity] || a.id.localeCompare(b.id));
  const counts = { error: 0, warning: 0, info: 0 };
  for (const f of findings) counts[f.severity] += 1;
  return { findings, counts, ok: counts.error === 0 };
}
