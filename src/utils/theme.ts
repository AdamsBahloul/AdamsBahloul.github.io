export const themes = ['light', 'dark', 'white', 'red', 'orange'] as const;
export type Theme = typeof themes[number];

export function readTheme(): Theme {
  const current = document.documentElement.dataset.theme;
  return themes.find((theme) => theme === current) ?? 'light';
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem('portfolio-theme', theme);
    localStorage.setItem('portfolio-theme-explicit', 'true');
  } catch { /* The theme remains available for this visit. */ }
  window.dispatchEvent(new Event('portfolio:theme-changed'));
}
