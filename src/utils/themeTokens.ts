import type {
  AccentPaletteId,
  HighlightColor,
  ReaderSettings,
  ReadingThemeId,
} from '../types';

export interface AccentPalette {
  id: AccentPaletteId;
  label: string;
  light: string;
  dark: string;
  softLight: string;
  softDark: string;
}

export const ACCENT_PALETTES: Record<AccentPaletteId, AccentPalette> = {
  rust: {
    id: 'rust',
    label: 'Default',
    light: '#B84A39',
    dark: '#E57A67',
    softLight: 'rgba(184, 74, 57, 0.12)',
    softDark: 'rgba(229, 122, 103, 0.18)',
  },
  orange: {
    id: 'orange',
    label: 'Orange',
    light: '#EA580C',
    dark: '#FB923C',
    softLight: 'rgba(234, 88, 12, 0.12)',
    softDark: 'rgba(251, 146, 60, 0.2)',
  },
  blue: {
    id: 'blue',
    label: 'Blue',
    light: '#2563EB',
    dark: '#60A5FA',
    softLight: 'rgba(37, 99, 235, 0.12)',
    softDark: 'rgba(96, 165, 250, 0.2)',
  },
  green: {
    id: 'green',
    label: 'Green',
    light: '#16A34A',
    dark: '#4ADE80',
    softLight: 'rgba(22, 163, 74, 0.12)',
    softDark: 'rgba(74, 222, 128, 0.2)',
  },
  yellow: {
    id: 'yellow',
    label: 'Yellow',
    light: '#CA8A04',
    dark: '#FACC15',
    softLight: 'rgba(202, 138, 4, 0.14)',
    softDark: 'rgba(250, 204, 21, 0.2)',
  },
  violet: {
    id: 'violet',
    label: 'Violet',
    light: '#7C3AED',
    dark: '#A78BFA',
    softLight: 'rgba(124, 58, 237, 0.12)',
    softDark: 'rgba(167, 139, 250, 0.2)',
  },
  sage: {
    id: 'sage',
    label: 'Forest Sage',
    light: '#2E6F5E',
    dark: '#6DB5A1',
    softLight: 'rgba(46, 111, 94, 0.12)',
    softDark: 'rgba(109, 181, 161, 0.18)',
  },
  indigo: {
    id: 'indigo',
    label: 'Slate Indigo',
    light: '#3B5B92',
    dark: '#88AAE6',
    softLight: 'rgba(59, 91, 146, 0.12)',
    softDark: 'rgba(136, 170, 230, 0.18)',
  },
  amber: {
    id: 'amber',
    label: 'Warm Amber',
    light: '#9A5B13',
    dark: '#E5A95A',
    softLight: 'rgba(154, 91, 19, 0.12)',
    softDark: 'rgba(229, 169, 90, 0.18)',
  },
  plum: {
    id: 'plum',
    label: 'Muted Plum',
    light: '#6F426B',
    dark: '#C996C5',
    softLight: 'rgba(111, 66, 107, 0.12)',
    softDark: 'rgba(201, 150, 197, 0.18)',
  },
};

export const USER_ACCENT_OPTIONS: AccentPaletteId[] = [
  'rust',
  'orange',
  'blue',
  'green',
  'yellow',
  'violet',
];

export interface ReadingThemeSpec {
  id: ReadingThemeId;
  name: string;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  isDark: boolean;
}

export const BUILTIN_READING_THEMES: Record<Exclude<ReadingThemeId, 'custom'>, ReadingThemeSpec> = {
  amoled: {
    id: 'amoled',
    name: 'AMOLED Black',
    bg: '#000000',
    surface: '#0C0C0E',
    text: '#E6E6E3',
    muted: '#949490',
    border: 'rgba(255,255,255,0.12)',
    accent: '#E57A67',
    isDark: true,
  },
  light: {
    id: 'light',
    name: 'Light',
    bg: '#FFFFFF',
    surface: '#F6F6F4',
    text: '#1B1B19',
    muted: '#615E59',
    border: 'rgba(27,27,25,0.1)',
    accent: '#B84A39',
    isDark: false,
  },
  grey: {
    id: 'grey',
    name: 'Grey',
    bg: '#E8E8EC',
    surface: '#DEDEE4',
    text: '#222328',
    muted: '#575A63',
    border: 'rgba(34,35,40,0.12)',
    accent: '#3B5B92',
    isDark: false,
  },
  warm: {
    id: 'warm',
    name: 'Warm',
    bg: '#F7F0E3',
    surface: '#EFE5D3',
    text: '#362A1E',
    muted: '#6F5D4A',
    border: 'rgba(54,42,30,0.12)',
    accent: '#9A5B13',
    isDark: false,
  },
  sepia: {
    id: 'sepia',
    name: 'Sepia',
    bg: '#EBDCC2',
    surface: '#E2D0B1',
    text: '#3A2918',
    muted: '#6E563B',
    border: 'rgba(58,41,24,0.14)',
    accent: '#8B4A2B',
    isDark: false,
  },
};

export function resolveReadingTheme(settings: ReaderSettings): ReadingThemeSpec {
  const accentId = settings.accentColor;
  const palette = accentId && ACCENT_PALETTES[accentId] ? ACCENT_PALETTES[accentId] : null;
  if (settings.themeId === 'custom') {
    const bg = settings.customBg || '#F6F4EF';
    const isDark = isHexColorDark(bg);
    return {
      id: 'custom',
      name: 'Custom',
      bg,
      surface: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
      text: settings.customText || (isDark ? '#EFECE6' : '#1D1C1A'),
      muted: isDark ? 'rgba(239,236,230,0.68)' : 'rgba(29,28,26,0.62)',
      border: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)',
      accent: palette ? (isDark ? palette.dark : palette.light) : settings.customAccent || '#B84A39',
      isDark,
    };
  }
  const base = BUILTIN_READING_THEMES[settings.themeId];
  if (palette && accentId !== 'rust') {
    return { ...base, accent: base.isDark ? palette.dark : palette.light };
  }
  return base;
}

export function resolveAccentSoft(settings: ReaderSettings, isDark: boolean): string {
  const id = settings.accentColor && ACCENT_PALETTES[settings.accentColor] ? settings.accentColor : 'rust';
  const pal = ACCENT_PALETTES[id];
  return isDark ? pal.softDark : pal.softLight;
}

export function isHexColorDark(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}

export const HIGHLIGHT_COLORS: Record<
  HighlightColor,
  { label: string; swatch: string; bgLight: string; bgDark: string; line: string }
> = {
  yellow: {
    label: 'Yellow',
    swatch: '#D9A426',
    bgLight: 'rgba(236, 194, 64, 0.30)',
    bgDark: 'rgba(236, 194, 64, 0.24)',
    line: '#D9A426',
  },
  green: {
    label: 'Green',
    swatch: '#2E8B57',
    bgLight: 'rgba(66, 168, 110, 0.26)',
    bgDark: 'rgba(84, 190, 128, 0.24)',
    line: '#2E8B57',
  },
  blue: {
    label: 'Blue',
    swatch: '#3B74B8',
    bgLight: 'rgba(72, 134, 212, 0.25)',
    bgDark: 'rgba(98, 158, 232, 0.25)',
    line: '#3B74B8',
  },
  red: {
    label: 'Red',
    swatch: '#C84B4B',
    bgLight: 'rgba(218, 86, 86, 0.25)',
    bgDark: 'rgba(230, 106, 106, 0.24)',
    line: '#C84B4B',
  },
  violet: {
    label: 'Violet',
    swatch: '#7B57B8',
    bgLight: 'rgba(136, 102, 204, 0.25)',
    bgDark: 'rgba(160, 126, 224, 0.25)',
    line: '#7B57B8',
  },
};

export const BUILTIN_FONTS: { id: string; label: string; cssFamily: string; category: string }[] = [
  { id: 'google-sans', label: 'Google Sans', cssFamily: "'Google Sans', 'Noto Sans', system-ui, sans-serif", category: 'Clean' },
  { id: 'mi-sans', label: 'Mi Sans', cssFamily: "'MiSansLatin VF', 'Noto Sans', system-ui, sans-serif", category: 'Clean' },
  { id: 'nunito', label: 'Nunito', cssFamily: "'Nunito', 'Noto Sans', system-ui, sans-serif", category: 'Cute Rounded' },
  { id: 'quicksand', label: 'Quicksand', cssFamily: "'Quicksand', 'Noto Sans', system-ui, sans-serif", category: 'Cute Rounded' },
  { id: 'fredoka', label: 'Fredoka', cssFamily: "'Fredoka', 'Noto Sans', system-ui, sans-serif", category: 'Cute Rounded' },
  { id: 'comfortaa', label: 'Comfortaa', cssFamily: "'Comfortaa', 'Noto Sans', system-ui, sans-serif", category: 'Cute Rounded' },
  { id: 'literata', label: 'Literata', cssFamily: "'Literata', 'Noto Sans', Georgia, serif", category: 'Classic Book' },
];

export function resolveFontFamilyCss(fontId: string, customFonts: { familyName: string }[] = []): string {
  const builtin = BUILTIN_FONTS.find((f) => f.id === fontId);
  if (builtin) return builtin.cssFamily;
  const custom = customFonts.find((f) => f.familyName === fontId);
  if (custom) return `'${custom.familyName}', 'Google Sans', 'Noto Sans', system-ui, sans-serif`;
  return "'Google Sans', 'Noto Sans', system-ui, sans-serif";
}
