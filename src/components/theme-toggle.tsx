'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'fooddf-theme';
const EVENT_NAME = 'fooddf-theme-change';

export function applyTheme(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = mode;
  document.documentElement.style.colorScheme = mode;
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent<ThemeMode>(EVENT_NAME, { detail: mode }));
}

export function getInitialTheme(): ThemeMode {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset.theme;
    if (attr === 'dark' || attr === 'light') return attr;
  }
  return 'light';
}

export default function ThemeToggle({
  variant = 'pill',
  className = '',
}: {
  variant?: 'pill' | 'icon';
  className?: string;
}) {
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setTheme(getInitialTheme());
    setMounted(true);

    const onThemeChange = (e: Event) => {
      const next = (e as CustomEvent<ThemeMode>).detail;
      if (next === 'dark' || next === 'light') setTheme(next);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && (e.newValue === 'dark' || e.newValue === 'light')) {
        document.documentElement.dataset.theme = e.newValue;
        document.documentElement.style.colorScheme = e.newValue;
        setTheme(e.newValue);
      }
    };

    window.addEventListener(EVENT_NAME, onThemeChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(EVENT_NAME, onThemeChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const isDark = mounted && theme === 'dark';

  function toggle() {
    applyTheme(isDark ? 'light' : 'dark');
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={`theme-toggle-btn ${variant === 'icon' ? 'is-icon' : 'is-pill'} ${isDark ? 'is-dark' : 'is-light'} ${className}`.trim()}
      aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
      aria-pressed={isDark}
      title={isDark ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
    >
      <span className="theme-toggle-icon" aria-hidden="true">
        {isDark ? <Sun size={17} strokeWidth={2.3} /> : <Moon size={17} strokeWidth={2.3} />}
      </span>
      {variant === 'pill' && (
        <span className="theme-toggle-label">{isDark ? 'Claro' : 'Escuro'}</span>
      )}
    </button>
  );
}
