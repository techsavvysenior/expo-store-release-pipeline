export interface Palette {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  accent: string;
  accentPressed: string;
  accentSoft: string;
  onAccent: string;
  warn: string;
  warnSoft: string;
}

/** Navy for action, amber for "this is not the store binary". Text pairs meet WCAG AA. */
export const palette: Record<'light' | 'dark', Palette> = {
  light: {
    background: '#F4F5F8',
    surface: '#FFFFFF',
    surfaceMuted: '#ECEEF3',
    border: '#DDE1EA',
    text: '#101828',
    textMuted: '#4B5565',
    textFaint: '#5D6676',
    accent: '#1D3B8F',
    accentPressed: '#16306F',
    accentSoft: '#E4EAF8',
    onAccent: '#FFFFFF',
    warn: '#8A4B00',
    warnSoft: '#FDEFD8',
  },
  dark: {
    background: '#0B0D12',
    surface: '#141821',
    surfaceMuted: '#1B2030',
    border: '#272D3B',
    text: '#EEF1F6',
    textMuted: '#A3ABBA',
    textFaint: '#8C95A5',
    accent: '#8FA9F5',
    accentPressed: '#7A96EC',
    accentSoft: '#1A2747',
    onAccent: '#0B1530',
    warn: '#F3BB63',
    warnSoft: '#3A2A10',
  },
};
