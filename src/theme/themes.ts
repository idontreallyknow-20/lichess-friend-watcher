// The colours live in styles.css under [data-theme]. This file holds the list,
// and maps the ids saved by older versions of the app onto today's set.

export interface Theme {
  id: string;
  name: string;
  scheme: 'dark' | 'light';
  /** Behind everything. Also used for the browser chrome. */
  ground: string;
  /** The two colours of its light, for the picker. */
  glow: [string, string];
}

export const THEMES: Theme[] = [
  { id: 'night', name: 'Night', scheme: 'dark', ground: '#06080c', glow: ['#36e6a4', '#3f7bff'] },
  { id: 'dusk', name: 'Dusk', scheme: 'dark', ground: '#0f0a14', glow: ['#ff8a5c', '#a34dff'] },
  { id: 'day', name: 'Day', scheme: 'light', ground: '#f3f6f8', glow: ['#5fe3b4', '#6fa8ff'] },
];

export const DEFAULT_THEME_ID = 'night';

export function migrateTheme(saved: unknown): string {
  return THEMES.some((t) => t.id === saved) ? (saved as string) : DEFAULT_THEME_ID;
}

export function getTheme(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export const BACKGROUNDS = [{ id: 'plain', name: 'Moving light' }];

/** Every old preset becomes the moving light. A photo the person chose stays. */
export function migrateBackground(saved: unknown): string {
  return saved === 'custom' ? 'custom' : 'plain';
}
