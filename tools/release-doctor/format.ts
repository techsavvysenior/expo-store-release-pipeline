import type { DoctorReport } from './index';
import type { Finding } from './types';

const LABEL = { error: 'ERROR', warning: 'WARN ', info: 'INFO ' } as const;
const PLATFORM = { ios: 'iOS', android: 'Android', both: 'Both' } as const;

export function formatText(report: DoctorReport): string {
  const lines = report.findings.map((f) => {
    const head = `${LABEL[f.severity]}  ${PLATFORM[f.platform].padEnd(7)}  ${f.message}`;
    return f.fix ? `${head}\n                  ${f.fix}` : head;
  });
  const { error, warning, info } = report.counts;
  const summary = report.ok
    ? `Ready to upload. ${warning} warning${warning === 1 ? '' : 's'}, ${info} note${info === 1 ? '' : 's'}.`
    : `${error} problem${error === 1 ? '' : 's'} would block the upload. ${warning} warning${warning === 1 ? '' : 's'}.`;
  return [...lines, '', summary].join('\n');
}

/** GitHub Actions workflow commands, so findings show up on the pull request. */
export function formatGithub(findings: Finding[]): string {
  const escape = (s: string) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  return findings
    .map((f) => {
      const kind = f.severity === 'error' ? 'error' : f.severity === 'warning' ? 'warning' : 'notice';
      const file = f.file ?? 'app.config.ts';
      const text = f.fix ? `${f.message} ${f.fix}` : f.message;
      return `::${kind} file=${file},title=${f.id}::${escape(text)}`;
    })
    .join('\n');
}
