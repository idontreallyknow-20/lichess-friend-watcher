import { useEffect } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { DEFAULT_THEME_ID, getTheme, migrateTheme } from '../theme/themes';

/** Persists the selected theme and puts it on the document root. */
export function useTheme() {
  const [themeId, setThemeId] = useLocalStorage<string>('lfw.theme', DEFAULT_THEME_ID, migrateTheme);

  useEffect(() => {
    const theme = getTheme(themeId);
    document.documentElement.dataset.theme = theme.id;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.ground);
  }, [themeId]);

  return { themeId, setThemeId };
}
