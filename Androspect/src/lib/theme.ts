export type ThemeId = 'monochrome';
export const DEFAULT_THEME: ThemeId = 'monochrome';

export function applyTheme(_themeId?: ThemeId) {
  const root = document.documentElement;
  root.setAttribute('data-theme', 'monochrome');
  try {
    localStorage.setItem('androspect_theme', 'monochrome');
  } catch {
    // localStorage unavailable
  }
}

export function getInitialTheme(): ThemeId {
  applyTheme('monochrome');
  return 'monochrome';
}
