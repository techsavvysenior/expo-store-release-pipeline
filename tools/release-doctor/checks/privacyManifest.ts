import type { AccessedApi, Check, Finding } from '../types';

/** Union of required-reason APIs, by category, across a set of manifests. */
export function mergeAccessed(lists: AccessedApi[][]): Map<string, Set<string>> {
  const merged = new Map<string, Set<string>>();
  for (const list of lists) {
    for (const { type, reasons } of list) {
      const set = merged.get(type) ?? new Set<string>();
      reasons.forEach((r) => set.add(r));
      merged.set(type, set);
    }
  }
  return merged;
}

/**
 * Apple does not reliably read privacy manifests bundled inside static
 * CocoaPods, which is how Expo links native modules. Expo's guidance is to
 * repeat the reasons in the app's own manifest, so this compares the two.
 */
export const privacyManifest: Check = ({ config, dependencyManifests }) => {
  const needed = mergeAccessed(dependencyManifests.map((m) => m.accessed));
  if (needed.size === 0) return [];

  const declared = mergeAccessed([
    (config.ios?.privacyManifests?.NSPrivacyAccessedAPITypes ?? []).map((e) => ({
      type: e.NSPrivacyAccessedAPIType,
      reasons: e.NSPrivacyAccessedAPITypeReasons ?? [],
    })),
  ]);

  const out: Finding[] = [];
  for (const [type, reasons] of [...needed].sort(([a], [b]) => a.localeCompare(b))) {
    const have = declared.get(type);
    const missing = [...reasons].filter((r) => !have?.has(r)).sort();
    if (missing.length === 0) continue;
    const from = dependencyManifests
      .filter((m) => m.accessed.some((a) => a.type === type && a.reasons.some((r) => missing.includes(r))))
      .map((m) => m.packageName)
      .sort();
    out.push({
      id: 'privacy.reason-missing',
      severity: 'warning',
      platform: 'ios',
      message: `${type} with reason ${missing.join(', ')} is used by ${from.join(', ')} but not declared in ios.privacyManifests.`,
      fix: 'Add it to ios.privacyManifests.NSPrivacyAccessedAPITypes, or Apple may email ITMS-91053 after upload.',
    });
  }
  return out;
};
