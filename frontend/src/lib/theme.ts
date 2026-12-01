export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'cheiro-agradavel-theme';

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function saveThemePreference(theme: Theme): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
    return true;
  } catch {
    return false;
  }
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  saveThemePreference(theme);
}
