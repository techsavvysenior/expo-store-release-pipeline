/**
 * @jest-environment node
 */
import { buildNotes, fitTo, parseSubject, PLAY_NOTES_LIMIT } from '../notes';
import { bumpVersion, compareVersions, formatVersion, parseVersion } from '../semver';

describe('semver', () => {
  it('parses store versions, with or without a leading v', () => {
    expect(parseVersion('1.4.0')).toEqual({ major: 1, minor: 4, patch: 0 });
    expect(parseVersion('v2.0.10')).toEqual({ major: 2, minor: 0, patch: 10 });
  });

  it.each(['1.4', '1.4.0-beta', '01.2.3', '', 'latest'])('rejects %p', (v) => {
    expect(parseVersion(v)).toBeNull();
  });

  it('bumps and resets lower parts', () => {
    const v = parseVersion('1.4.7')!;
    expect(formatVersion(bumpVersion(v, 'patch'))).toBe('1.4.8');
    expect(formatVersion(bumpVersion(v, 'minor'))).toBe('1.5.0');
    expect(formatVersion(bumpVersion(v, 'major'))).toBe('2.0.0');
  });

  it('compares numerically, not as text', () => {
    expect(compareVersions(parseVersion('1.10.0')!, parseVersion('1.9.0')!)).toBeGreaterThan(0);
    expect(compareVersions(parseVersion('1.0.0')!, parseVersion('1.0.0')!)).toBe(0);
  });
});

describe('release notes', () => {
  it('keeps user-facing commit types and cleans the wording', () => {
    expect(parseSubject('feat(paywall): show weekly price (#42)')).toEqual({
      section: 'feat',
      text: 'Show weekly price',
    });
    expect(parseSubject('fix!: crash when the camera is denied.')).toEqual({
      section: 'fix',
      text: 'Crash when the camera is denied',
    });
    expect(parseSubject('chore: bump deps')).toBeNull();
    expect(parseSubject('Merge branch main')).toBeNull();
  });

  it('groups new things before fixes and drops duplicates', () => {
    const notes = buildNotes([
      'fix: login button overlaps on small phones',
      'feat: dark mode for settings',
      'ci: cache npm',
      'fix(auth): Login button overlaps on small phones',
      'perf: faster cold start',
    ]);
    expect(notes).toBe(
      [
        'New: Dark mode for settings.',
        'Fixed: Login button overlaps on small phones.',
        'Faster: Faster cold start.',
      ].join('\n'),
    );
  });

  it('has a fallback when nothing user-facing changed', () => {
    expect(buildNotes(['chore: tidy', 'docs: readme'])).toBe('Bug fixes and performance improvements.');
  });

  it('fits Play’s 500 characters without cutting a line in half', () => {
    const long = Array.from({ length: 30 }, (_, i) => `feat: feature number ${i} with a fairly long description`);
    const play = fitTo(buildNotes(long), PLAY_NOTES_LIMIT);
    expect(play.length).toBeLessThanOrEqual(PLAY_NOTES_LIMIT);
    expect(play.endsWith('And more small improvements.')).toBe(true);
    expect(
      play
        .split('\n')
        .slice(0, -1)
        .every((l) => l.startsWith('New: ') && l.endsWith('.')),
    ).toBe(true);
  });

  it('leaves short notes alone', () => {
    expect(fitTo('Fixed: One thing.', 500)).toBe('Fixed: One thing.');
  });
});
