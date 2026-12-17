/**
 * What is actually running: the binary from the store, or an over-the-air
 * update on top of it. Support starts every bug report with these lines.
 */
export interface BuildSource {
  version: string | null;
  build: string | null;
  channel: string | null;
  runtimeVersion: string | null;
  updateId: string | null;
  isEmbeddedLaunch: boolean;
  createdAt: Date | null;
  updatesEnabled: boolean;
}

export interface BuildRow {
  label: string;
  value: string;
  mono?: boolean;
}

export function shortId(id: string | null, length = 8): string {
  if (!id) return 'none';
  return id.length > length ? id.slice(0, length) : id;
}

export function describeSource(src: BuildSource, locale = 'en-US', timeZone?: string): string {
  if (!src.updatesEnabled) return 'Development build, updates off';
  if (src.isEmbeddedLaunch || !src.createdAt) return 'Store binary';
  const when = new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(src.createdAt);
  return `Update from ${when}`;
}

export function buildRows(src: BuildSource, locale?: string, timeZone?: string): BuildRow[] {
  return [
    { label: 'Version', value: src.version ?? 'unknown' },
    { label: 'Build', value: src.build ?? 'unknown' },
    { label: 'Channel', value: src.channel ?? 'none' },
    { label: 'Runtime', value: shortId(src.runtimeVersion, 12), mono: true },
    { label: 'Running', value: describeSource(src, locale, timeZone) },
    { label: 'Update ID', value: src.isEmbeddedLaunch ? 'none' : shortId(src.updateId), mono: true },
  ];
}

/** One line to paste into a bug report. */
export function supportLine(src: BuildSource): string {
  const update = src.isEmbeddedLaunch ? 'embedded' : `update ${shortId(src.updateId)}`;
  return `v${src.version ?? '?'} (${src.build ?? '?'}) · ${src.channel ?? 'no channel'} · ${update}`;
}
