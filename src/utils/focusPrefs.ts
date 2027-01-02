import type {ThemeMode} from '../types.ts';

export type FocusDimMode = 'off' | 'paragraph' | 'sentence';
export type FocusDimStrength = 'soft' | 'deep';
export type FocusMeasure = 'narrow' | 'comfortable' | 'wide';
export type FocusPaperTheme = 'match' | 'sepia' | 'midnight';
export type FocusFontFamily = 'serif' | 'sans' | 'mono';

export interface FocusPreferences {
  dimMode: FocusDimMode;
  dimStrength: FocusDimStrength;
  typewriterScroll: boolean;
  hideToolbar: boolean;
  measure: FocusMeasure;
  paperTheme: FocusPaperTheme;
  fontFamily: FocusFontFamily;
  fontSize: number;
  showProgressBar: boolean;
}

export const DEFAULT_FOCUS_PREFS: FocusPreferences = {
  dimMode: 'paragraph',
  dimStrength: 'soft',
  typewriterScroll: true,
  hideToolbar: true,
  measure: 'comfortable',
  paperTheme: 'match',
  fontFamily: 'serif',
  fontSize: 19,
  showProgressBar: true,
};

const STORAGE_KEY = 'lorecodex_focus_prefs_v1';

export function loadFocusPrefs(): FocusPreferences {
  if (typeof window === 'undefined') return DEFAULT_FOCUS_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_FOCUS_PREFS;
    const parsed = JSON.parse(raw) as Partial<FocusPreferences>;
    return {
      dimMode:
        parsed.dimMode === 'off' || parsed.dimMode === 'paragraph' || parsed.dimMode === 'sentence'
          ? parsed.dimMode
          : DEFAULT_FOCUS_PREFS.dimMode,
      dimStrength:
        parsed.dimStrength === 'soft' || parsed.dimStrength === 'deep'
          ? parsed.dimStrength
          : DEFAULT_FOCUS_PREFS.dimStrength,
      typewriterScroll:
        typeof parsed.typewriterScroll === 'boolean'
          ? parsed.typewriterScroll
          : DEFAULT_FOCUS_PREFS.typewriterScroll,
      hideToolbar:
        typeof parsed.hideToolbar === 'boolean'
          ? parsed.hideToolbar
          : DEFAULT_FOCUS_PREFS.hideToolbar,
      measure:
        parsed.measure === 'narrow' || parsed.measure === 'comfortable' || parsed.measure === 'wide'
          ? parsed.measure
          : DEFAULT_FOCUS_PREFS.measure,
      paperTheme:
        parsed.paperTheme === 'match' ||
        parsed.paperTheme === 'sepia' ||
        parsed.paperTheme === 'midnight'
          ? parsed.paperTheme
          : DEFAULT_FOCUS_PREFS.paperTheme,
      fontFamily:
        parsed.fontFamily === 'serif' || parsed.fontFamily === 'sans' || parsed.fontFamily === 'mono'
          ? parsed.fontFamily
          : DEFAULT_FOCUS_PREFS.fontFamily,
      fontSize:
        typeof parsed.fontSize === 'number' && Number.isFinite(parsed.fontSize)
          ? Math.max(15, Math.min(26, Math.round(parsed.fontSize)))
          : DEFAULT_FOCUS_PREFS.fontSize,
      showProgressBar:
        typeof parsed.showProgressBar === 'boolean'
          ? parsed.showProgressBar
          : DEFAULT_FOCUS_PREFS.showProgressBar,
    };
  } catch {
    return DEFAULT_FOCUS_PREFS;
  }
}

export function saveFocusPrefs(prefs: FocusPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export const FOCUS_MEASURE_CH: Record<FocusMeasure, string> = {
  narrow: '54ch',
  comfortable: '68ch',
  wide: '86ch',
};

export const FOCUS_FONT_STACK: Record<FocusFontFamily, string> = {
  serif: 'Charter, "Iowan Old Style", "Palatino Linotype", Georgia, serif',
  sans: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", system-ui, sans-serif',
  mono: '"JetBrains Mono", "SF Mono", "Menlo", ui-monospace, monospace',
};

export interface FocusPaperPalette {
  bg: string;
  ink: string;
  caret: string;
  /** Veil color matching bg with alpha for sentence dimming overlay */
  veilRgba: (dimStrength: FocusDimStrength) => string;
  isDarkSurface: boolean;
}

export function resolveFocusPaper(
  paperTheme: FocusPaperTheme,
  appTheme: ThemeMode
): FocusPaperPalette {
  if (paperTheme === 'sepia') {
    return {
      bg: '#f7f1e3',
      ink: '#2d261c',
      caret: '#9a5b13',
      veilRgba: (strength) =>
        strength === 'deep' ? 'rgba(247, 241, 227, 0.84)' : 'rgba(247, 241, 227, 0.66)',
      isDarkSurface: false,
    };
  }
  if (paperTheme === 'midnight') {
    return {
      bg: '#0b0f19',
      ink: '#e8edf5',
      caret: '#5ac8fa',
      veilRgba: (strength) =>
        strength === 'deep' ? 'rgba(11, 15, 25, 0.84)' : 'rgba(11, 15, 25, 0.66)',
      isDarkSurface: true,
    };
  }
  if (appTheme === 'dark') {
    return {
      bg: '#101524',
      ink: '#f1f5f9',
      caret: '#5ac8fa',
      veilRgba: (strength) =>
        strength === 'deep' ? 'rgba(16, 21, 36, 0.84)' : 'rgba(16, 21, 36, 0.66)',
      isDarkSurface: true,
    };
  }
  return {
    bg: '#ffffff',
    ink: '#18181b',
    caret: '#0071e3',
    veilRgba: (strength) =>
      strength === 'deep' ? 'rgba(255, 255, 255, 0.84)' : 'rgba(255, 255, 255, 0.66)',
    isDarkSurface: false,
  };
}
