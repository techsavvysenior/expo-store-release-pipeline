/**
 * Reads the project from disk. Everything here is I/O; the rules live in checks/.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import plist from '@expo/plist';

import type { AccessedApi, AppConfig, DoctorInput, EasJson, StoreInput } from './types';

function readJson<T>(path: string): T | null {
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as T) : null;
}

function readText(path: string): string | undefined {
  return existsSync(path) ? readFileSync(path, 'utf8').trim() : undefined;
}

/** The config after plugins have run, which is what ends up in Info.plist and the manifest. */
export function introspectConfig(root: string): AppConfig {
  const out = execFileSync('npx', ['expo', 'config', '--json', '--type', 'introspect'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, EXPO_NO_TELEMETRY: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return JSON.parse(out) as AppConfig;
}

export function parsePrivacyManifest(xml: string): AccessedApi[] {
  const doc = plist.parse(xml) as {
    NSPrivacyAccessedAPITypes?: { NSPrivacyAccessedAPIType: string; NSPrivacyAccessedAPITypeReasons?: string[] }[];
  };
  return (doc.NSPrivacyAccessedAPITypes ?? []).map((e) => ({
    type: e.NSPrivacyAccessedAPIType,
    reasons: [...(e.NSPrivacyAccessedAPITypeReasons ?? [])],
  }));
}

function packageDirs(nodeModules: string): { name: string; dir: string }[] {
  if (!existsSync(nodeModules)) return [];
  return readdirSync(nodeModules, { withFileTypes: true }).flatMap((entry) => {
    if (!entry.isDirectory() || entry.name.startsWith('.')) return [];
    const dir = join(nodeModules, entry.name);
    if (!entry.name.startsWith('@')) return [{ name: entry.name, dir }];
    return readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => ({ name: `${entry.name}/${e.name}`, dir: join(dir, e.name) }));
  });
}

/** Privacy manifests shipped in the ios/ folder of the given packages. */
export function dependencyPrivacyManifests(root: string, dependencies: string[]) {
  const wanted = new Set(dependencies);
  return packageDirs(join(root, 'node_modules'))
    .filter((p) => wanted.has(p.name))
    .flatMap(({ name, dir }) => {
      const file = join(dir, 'ios', 'PrivacyInfo.xcprivacy');
      if (!existsSync(file)) return [];
      const accessed = parsePrivacyManifest(readFileSync(file, 'utf8'));
      return accessed.length ? [{ packageName: name, accessed }] : [];
    });
}

function readStore(root: string): StoreInput {
  const meta = readJson<{ apple?: { info?: StoreInput['apple']; review?: StoreInput['appleReview'] } }>(
    join(root, 'store.config.json'),
  );
  const playRoot = join(root, 'fastlane', 'metadata', 'android');
  let play: StoreInput['play'] = null;
  if (existsSync(playRoot)) {
    play = {};
    for (const locale of readdirSync(playRoot)) {
      const dir = join(playRoot, locale);
      const changelogs = join(dir, 'changelogs');
      // fastlane supply uses <versionCode>.txt, falling back to default.txt.
      const files = existsSync(changelogs) ? readdirSync(changelogs).filter((f) => f.endsWith('.txt')) : [];
      const numbered = files
        .filter((f) => /^\d+\.txt$/.test(f))
        .sort((a, b) => Number.parseInt(b, 10) - Number.parseInt(a, 10));
      const latest = numbered[0] ?? (files.includes('default.txt') ? 'default.txt' : undefined);
      play[locale] = {
        title: readText(join(dir, 'title.txt')),
        shortDescription: readText(join(dir, 'short_description.txt')),
        fullDescription: readText(join(dir, 'full_description.txt')),
        changelog: latest ? readText(join(changelogs, latest)) : undefined,
      };
    }
  }
  return { apple: meta?.apple?.info ?? null, appleReview: meta?.apple?.review ?? null, play };
}

function lastReleaseTag(root: string): string | null {
  try {
    return (
      execFileSync('git', ['describe', '--tags', '--abbrev=0', '--match', 'v*'], {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim() || null
    );
  } catch {
    return null;
  }
}

function targetSdk(config: AppConfig): number | null {
  for (const plugin of config.plugins ?? []) {
    if (Array.isArray(plugin) && plugin[0] === 'expo-build-properties') {
      const sdk = (plugin[1] as { android?: { targetSdkVersion?: number } } | undefined)?.android?.targetSdkVersion;
      if (typeof sdk === 'number') return sdk;
    }
  }
  return null;
}

/** Native modules Expo autolinking will compile into the iOS app, including transitive ones. */
export function linkedIosPackages(root: string): string[] {
  try {
    const out = execFileSync('npx', ['expo-modules-autolinking', 'resolve', '--platform', 'apple', '--json'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return (JSON.parse(out) as { modules: { packageName: string }[] }).modules.map((m) => m.packageName);
  } catch {
    return [];
  }
}

export function collect(root: string, profile: string, config: AppConfig = introspectConfig(root)): DoctorInput {
  const pkg = readJson<{ dependencies?: Record<string, string> }>(join(root, 'package.json'));
  const installed = Object.keys(pkg?.dependencies ?? {});
  const linked = [...new Set([...installed, ...linkedIosPackages(root)])];
  return {
    config,
    eas: readJson<EasJson>(join(root, 'eas.json')),
    dependencyManifests: dependencyPrivacyManifests(root, linked),
    store: readStore(root),
    androidTargetSdk: targetSdk(config),
    previousVersion: lastReleaseTag(root),
    installedPackages: installed,
    profile,
  };
}
