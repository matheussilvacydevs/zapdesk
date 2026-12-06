export type ThemeMode = 'light' | 'dark' | 'system';
export type Accent = 'esmeralda' | 'arlecchino' | 'oceano' | 'ambar';
export type Theme = { mode: ThemeMode; accent: Accent };

export const ACCENTS: { key: Accent; label: string; colors: [string, string] }[] = [
  { key: 'esmeralda', label: 'Esmeralda', colors: ['#059669', '#d1fae5'] },
  { key: 'arlecchino', label: 'Arlecchino', colors: ['#a8162c', '#141214'] },
  { key: 'oceano', label: 'Oceano', colors: ['#2563eb', '#dbeafe'] },
  { key: 'ambar', label: 'Âmbar', colors: ['#ea580c', '#ffedd5'] },
];

const KEY = 'zapdesk-theme';
export const DEFAULT_THEME: Theme = { mode: 'system', accent: 'esmeralda' };

export function readTheme(): Theme {
  try {
    return { ...DEFAULT_THEME, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return DEFAULT_THEME;
  }
}

export function applyTheme(t: Theme) {
  const dark = t.mode === 'dark' || (t.mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.dataset.accent = t.accent;
}

export function saveTheme(t: Theme) {
  localStorage.setItem(KEY, JSON.stringify(t));
  applyTheme(t);
  window.dispatchEvent(new Event('zapdesk-theme'));
}

/** Roda no <head> antes da página desenhar, para não piscar o tema errado. */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=JSON.parse(localStorage.getItem('${KEY}')||'{}');var m=t.mode||'system';var d=m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);var e=document.documentElement;if(d)e.classList.add('dark');e.dataset.accent=t.accent||'esmeralda';}catch(_){}})();`;
