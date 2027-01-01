import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark';

interface ThemeStoreState {
  theme: ThemeMode;
  initializeTheme: () => (() => void) | undefined;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
}

const themeKey = 'sniplink_theme';

function applyTheme(theme: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (root.classList.contains('dark') !== (theme === 'dark')) {
    // Terapkan warna teks dan latar pada bingkai yang sama.
    root.classList.add('changing-theme');
    root.classList.toggle('dark', theme === 'dark');
    void root.offsetWidth;
    root.classList.remove('changing-theme');
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
    theme === 'dark' ? '#332A0A' : '#FFD84A');
}

export const useThemeStore = create<ThemeStoreState>((set, get) => ({
  theme: 'light',

  initializeTheme: () => {
    if (typeof window === 'undefined') return;
    const system = window.matchMedia?.('(prefers-color-scheme: dark)');
    const sync = () => {
      let saved = null;
      try {
        saved = localStorage.getItem(themeKey);
      } catch { /* Perangkat masih bisa menentukan tema tanpa penyimpanan. */ }
      const theme = saved === 'dark' || saved === 'light' ? saved : system?.matches ? 'dark' : 'light';
      applyTheme(theme);
      set({ theme });
    };
    sync();
    system?.addEventListener('change', sync);
    return () => system?.removeEventListener('change', sync);
  },

  toggleTheme: () => get().setTheme(get().theme === 'light' ? 'dark' : 'light'),

  setTheme: (theme) => {
    applyTheme(theme);
    set({ theme });
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(themeKey, theme);
      } catch { /* Tema tetap aktif di halaman ini. */ }
    }
  }
}));
