/**
 * npm run version:bump -- patch|minor|major
 *
 * package.json holds the marketing version and app.config.ts reads it, so
 * there is one place to change. Build numbers are not touched: EAS assigns
 * them remotely on every store build.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Bump, bumpVersion, formatVersion, parseVersion } from './semver';

function main() {
  const kind = process.argv[2] as Bump | undefined;
  if (kind !== 'patch' && kind !== 'minor' && kind !== 'major') {
    console.error('Usage: npm run version:bump -- patch|minor|major');
    process.exitCode = 1;
    return;
  }
  const file = join(process.cwd(), 'package.json');
  const pkg = JSON.parse(readFileSync(file, 'utf8')) as { version: string };
  const current = parseVersion(pkg.version);
  if (!current) throw new Error(`package.json version "${pkg.version}" is not MAJOR.MINOR.PATCH`);
  const next = formatVersion(bumpVersion(current, kind));
  pkg.version = next;
  writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
  console.log(`${formatVersion(current)} -> ${next}`);
  console.log(
    `Next: npm run release-notes -- --write && git commit -am "Release ${next}" && git tag v${next} && git push --follow-tags`,
  );
}

if (require.main === module) main();
