// The colours live in styles.css under [data-theme]. This file holds the list,
// and maps the ids saved by older versions of the app onto today's set.

export interface Theme {
  id: string;
  name: string;
  scheme: 'dark' | 'light';
  /** The colour of the hall. Also used for the browser chrome. */
  ground: string;
  light: string;
  dark: string;
}

export const THEMES: Theme[] = [
  { id: 'hall', name: 'Playing hall', scheme: 'light', ground: '#86b0cb', light: '#f3f8fa', dark: '#13232e' },
  { id: 'carbon', name: 'Carbon copy', scheme: 'light', ground: '#e8c547', light: '#fffaea', dark: '#2a230b' },
  { id: 'rosewood', name: 'Rosewood', scheme: 'light', ground: '#d99a86', light: '#fdf4f0', dark: '#331611' },
  { id: 'night', name: 'Night round', scheme: 'dark', ground: '#2c3d49', light: '#e3ebef', dark: '#0b141a' },
  { id: 'pine', name: 'Pine night', scheme: 'dark', ground: '#21443a', light: '#e4eee7', dark: '#081712' },
];

export const DEFAULT_THEME_ID = 'hall';

/** Ids from the 30 themes the app used to ship. Dark stays dark, light stays light. */
const OLD_THEMES: Record<string, string> = {
  midnight: 'night',
  dracula: 'night',
  nord: 'night',
  gruvbox: 'night',
  'solarized-dark': 'night',
  ocean: 'night',
  crimson: 'night',
  catppuccin: 'night',
  'tokyo-night': 'night',
  'rose-pine': 'night',
  synthwave: 'night',
  coffee: 'night',
  cyberpunk: 'night',
  obsidian: 'night',
  royal: 'night',
  graphite: 'night',
  terminal: 'pine',
  everforest: 'pine',
  'sage-night': 'pine',
  newspaper: 'carbon',
  'sepia-light': 'carbon',
  'solarized-light': 'carbon',
  'rose-light': 'rosewood',
  'lavender-light': 'rosewood',
};

export function migrateTheme(saved: unknown): string {
  if (typeof saved !== 'string') return DEFAULT_THEME_ID;
  if (THEMES.some((t) => t.id === saved)) return saved;
  return OLD_THEMES[saved] ?? DEFAULT_THEME_ID;
}

export function getTheme(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export const BACKGROUNDS = [
  { id: 'plain', name: 'Plain' },
  { id: 'squares', name: 'Squares' },
];

/** The old gradient presets all become plain; the board patterns become squares. */
export function migrateBackground(saved: unknown): string {
  if (saved === 'custom' || saved === 'squares') return saved;
  if (saved === 'midnight-board' || saved === 'grid') return 'squares';
  return 'plain';
}
