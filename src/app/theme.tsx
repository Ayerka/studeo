import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

const SETTINGS_KEY = 'studeo-profile-settings';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredTheme(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    const theme = raw ? (JSON.parse(raw) as { theme?: unknown }).theme : null;
    if (theme === 'light' || theme === 'dark' || theme === 'system') return theme;
  } catch {
    // Uszkodzone ustawienia traktujemy jak domyślne.
  }
  return 'system';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(readStoredTheme);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const active = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme;
      document.documentElement.classList.toggle('dark', active === 'dark');
      document.documentElement.style.colorScheme = active;
    };

    apply();
    media.addEventListener('change', apply);
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme }));

    return () => media.removeEventListener('change', apply);
  }, [theme]);

  const value = useMemo(() => ({ theme, setTheme }), [theme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}
