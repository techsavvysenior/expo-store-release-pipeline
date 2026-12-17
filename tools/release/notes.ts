/**
 * Store release notes from Conventional Commit subjects since the last tag.
 *
 *   npm run release-notes            print them
 *   npm run release-notes -- --write update store.config.json and the Play changelog
 *
 * Users read these in the store, so only user-facing types are kept and the
 * wording is cleaned up. Play allows 500 characters per language.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const SECTIONS = { feat: 'New', fix: 'Fixed', perf: 'Faster' } as const;
type Section = keyof typeof SECTIONS;

const SUBJECT = /^(?<type>\w+)(?:\([^)]*\))?(?<breaking>!)?:\s*(?<text>.+)$/;

export interface ParsedCommit {
  section: Section;
  text: string;
}

export function parseSubject(subject: string): ParsedCommit | null {
  const match = SUBJECT.exec(subject.trim());
  const type = match?.groups?.type?.toLowerCase();
  if (!type || !(type in SECTIONS)) return null;
  let text = match!
    .groups!.text!.trim()
    .replace(/\s*\(#\d+\)$/, '')
    .replace(/\.$/, '');
  text = text.charAt(0).toUpperCase() + text.slice(1);
  return { section: type as Section, text };
}

export function buildNotes(subjects: string[]): string {
  const seen = new Set<string>();
  const grouped: Record<Section, string[]> = { feat: [], fix: [], perf: [] };
  for (const s of subjects) {
    const parsed = parseSubject(s);
    if (!parsed || seen.has(parsed.text.toLowerCase())) continue;
    seen.add(parsed.text.toLowerCase());
    grouped[parsed.section].push(parsed.text);
  }
  const lines = (Object.keys(SECTIONS) as Section[]).flatMap((section) =>
    grouped[section].map((text) => `${SECTIONS[section]}: ${text}.`),
  );
  return lines.length ? lines.join('\n') : 'Bug fixes and performance improvements.';
}

/** Cuts at a line boundary so no bullet is ever half shown. */
export function fitTo(notes: string, max: number): string {
  if (notes.length <= max) return notes;
  const lines = notes.split('\n');
  const kept: string[] = [];
  const more = 'And more small improvements.';
  for (const line of lines) {
    const next = [...kept, line, more].join('\n');
    if (next.length > max) break;
    kept.push(line);
  }
  return kept.length ? [...kept, more].join('\n') : notes.slice(0, max);
}

export const PLAY_NOTES_LIMIT = 500;

function commitSubjectsSinceLastTag(): string[] {
  let range = 'HEAD';
  try {
    const tag = execFileSync('git', ['describe', '--tags', '--abbrev=0', '--match', 'v*'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (tag) range = `${tag}..HEAD`;
  } catch {
    // No release yet: use the whole history.
  }
  const out = execFileSync('git', ['log', '--format=%s', '--no-merges', range], { encoding: 'utf8' });
  return out.split('\n').filter(Boolean);
}

function main() {
  const notes = buildNotes(commitSubjectsSinceLastTag());
  const play = fitTo(notes, PLAY_NOTES_LIMIT);
  if (!process.argv.includes('--write')) {
    console.log(notes);
    return;
  }
  const root = process.cwd();
  const storeConfig = join(root, 'store.config.json');
  const meta = JSON.parse(readFileSync(storeConfig, 'utf8'));
  for (const info of Object.values(meta.apple?.info ?? {}) as { releaseNotes?: string }[]) info.releaseNotes = notes;
  writeFileSync(storeConfig, `${JSON.stringify(meta, null, 2)}\n`);
  const changelog = join(root, 'fastlane/metadata/android/en-US/changelogs/default.txt');
  mkdirSync(dirname(changelog), { recursive: true });
  writeFileSync(changelog, `${play}\n`);
  console.log(`Release notes written (${notes.length} characters, Play ${play.length}).`);
}

if (require.main === module) main();
