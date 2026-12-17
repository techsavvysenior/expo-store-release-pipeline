/**
 * npm run doctor -- [--profile production] [--github] [--strict]
 *
 * Exits 1 when an error would block an upload, or on any warning with --strict.
 */
import { collect } from './collect';
import { formatGithub, formatText } from './format';
import { runDoctor } from './index';

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const option = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : fallback;
};

const report = runDoctor(collect(process.cwd(), option('profile', 'production')));

console.log(formatText(report));
if (flag('github') || process.env.GITHUB_ACTIONS === 'true') console.log(formatGithub(report.findings));

process.exitCode = !report.ok || (flag('strict') && report.counts.warning > 0) ? 1 : 0;
