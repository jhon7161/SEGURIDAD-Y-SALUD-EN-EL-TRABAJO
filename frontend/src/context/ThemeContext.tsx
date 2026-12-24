import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import { colorTokens, semanticColorMap } from '../styles/tokens/colors';

/**
 * Theme Type Definition
 */
export type ThemeMode = 'light' | 'dark';

export interface ThemeConfig {
  mode: ThemeMode;
  colors: typeof colorTokens;
  semantic: typeof semanticColorMap;
}

export interface ThemeContextType {
  mode: ThemeMode;
  config: ThemeConfig;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  isDark: boolean;
  isLight: boolean;
}

/**
 * Theme Context
 * Provides centralized theme state and configuration
 */
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// CSS Variables for light mode
const lightModeVariables = `
  /* Primary Colors - Light Mode */
  --color-primary-50: #eef2ff;
  --color-primary-100: #e0e7ff;
  --color-primary-200: #c7d2fe;
  --color-primary-300: #a5b4fc;
  --color-primary-500: #6366f1;
  --color-primary-600: #4f46e5;
  --color-primary-700: #4338ca;
  --color-primary-800: #3730a3;

  /* Secondary Colors - Light Mode */
  --color-secondary-50: #ecfeff;
  --color-secondary-500: #06b6d4;
  --color-secondary-600: #0891b2;
  --color-secondary-700: #0e7490;

  /* Success Colors */
  --color-success-50: #ecfdf5;
  --color-success-500: #10b981;
  --color-success-600: #059669;

  /* Warning Colors */
  --color-warning-50: #fffbeb;
  --color-warning-500: #f59e0b;
  --color-warning-600: #d97706;

  /* Danger Colors */
  --color-danger-50: #fef2f2;
  --color-danger-300: #fca5a5;
  --color-danger-500: #ef4444;
  --color-danger-600: #dc2626;
  --color-danger-700: #b91c1c;

  /* Info Colors */
  --color-info-50: #eff6ff;
  --color-info-500: #3b82f6;
  --color-info-600: #2563eb;

  /* Neutral Colors */
  --color-neutral-50: #f8fafc;
  --color-neutral-100: #f1f5f9;
  --color-neutral-200: #e2e8f0;
  --color-neutral-300: #cbd5e1;
  --color-neutral-400: #94a3b8;
  --color-neutral-500: #64748b;
  --color-neutral-600: #475569;
  --color-neutral-700: #334155;
  --color-neutral-800: #1e293b;
  --color-neutral-900: #0f172a;

  /* Text Colors */
  --color-text-primary: #0f172a;
  --color-text-secondary: #475569;
  --color-text-tertiary: #5f6e85;
  --color-text-disabled: #94a3b8;
  --color-text-inverse: #ffffff;

  /* Background Colors */
  --color-bg-default: #f5f6fa;
  --color-bg-paper: #ffffff;
  --color-bg-elevated: #ffffff;
  --color-bg-secondary: #f8fafc;
  --color-bg-tertiary: #f1f5f9;
  --color-bg-interactive: #eef2ff;
  --color-bg-hover: #f8fafc;

  /* Border Colors */
  --color-border-light: #eef0f5;
  --color-border-default: #e6e9f2;
  --color-border-medium: #cbd5e1;
  --color-border-strong: #94a3b8;
  --color-border-focus: #4f46e5;

  /* Focus Ring */
  --color-focus-ring: #c7d2fe;

  /* Surface States */
  --color-surface-disabled: #f8fafc;

  /* Shadows - Light Mode */
  --shadow-xs: 0 1px 2px rgba(15, 23, 42, 0.04);
  --shadow-sm: 0 1px 3px rgba(15, 23, 42, 0.06);
  --shadow-md: 0 4px 12px rgba(15, 23, 42, 0.08);
  --shadow-lg: 0 10px 24px rgba(15, 23, 42, 0.09);
  --shadow-xl: 0 18px 40px rgba(15, 23, 42, 0.1);
  --shadow-2xl: 0 24px 56px rgba(15, 23, 42, 0.14);
  --shadow-focus: 0 0 0 3px rgba(79, 70, 229, 0.14);
`;

// CSS Variables for dark mode
const darkModeVariables = `
  /* Primary Colors - Dark Mode */
  --color-primary-50: #0f172a;
  --color-primary-100: #1e293b;
  --color-primary-200: #334155;
  --color-primary-300: #64748b;
  --color-primary-500: #60a5fa;
  --color-primary-600: #3b82f6;
  --color-primary-700: #2563eb;
  --color-primary-800: #1e40af;

  /* Secondary Colors - Dark Mode */
  --color-secondary-50: #0c2d3a;
  --color-secondary-500: #22d3ee;
  --color-secondary-600: #06b6d4;
  --color-secondary-700: #0891b2;

  /* Success Colors */
  --color-success-50: #0f2f1b;
  --color-success-500: #4ade80;
  --color-success-600: #22c55e;

  /* Warning Colors */
  --color-warning-50: #2f2008;
  --color-warning-500: #fbbf24;
  --color-warning-600: #f59e0b;

  /* Danger Colors */
  --color-danger-50: #3f0a0c;
  --color-danger-300: #fca5a5;
  --color-danger-500: #fb7185;
  --color-danger-600: #f43f5e;
  --color-danger-700: #e11d48;

  /* Info Colors */
  --color-info-50: #082f4b;
  --color-info-500: #38bdf8;
  --color-info-600: #0ea5e9;

  /* Neutral Colors */
  --color-neutral-50: #0a0a0a;
  --color-neutral-100: #1a1a1a;
  --color-neutral-200: #2d2d2d;
  --color-neutral-300: #404040;
  --color-neutral-400: #595959;
  --color-neutral-500: #737373;
  --color-neutral-600: #8b8b8b;
  --color-neutral-700: #a3a3a3;
  --color-neutral-800: #d4d4d4;
  --color-neutral-900: #e5e5e5;

  /* Text Colors */
  --color-text-primary: #f5f5f5;
  --color-text-secondary: #d4d4d4;
  --color-text-tertiary: #a3a3a3;
  --color-text-disabled: #737373;
  --color-text-inverse: #0a0a0a;

  /* Background Colors */
  --color-bg-default: #0a0a0a;
  --color-bg-paper: #1a1a1a;
  --color-bg-elevated: #2d2d2d;
  --color-bg-secondary: #1a1a1a;
  --color-bg-tertiary: #2d2d2d;
  --color-bg-interactive: #1e293b;
  --color-bg-hover: #2d2d2d;

  /* Border Colors */
  --color-border-light: #2d2d2d;
  --color-border-default: #404040;
  --color-border-medium: #595959;
  --color-border-strong: #8b8b8b;
  --color-border-focus: #60a5fa;

  /* Focus Ring */
  --color-focus-ring: #60a5fa;

  /* Surface States */
  --color-surface-disabled: #1a1a1a;

  /* Shadows - Dark Mode */
  --shadow-xs: 0 1px 2px 0 rgba(0, 0, 0, 0.5);
  --shadow-sm: 0 1px 3px 0 rgba(0, 0, 0, 0.6), 0 1px 2px -1px rgba(0, 0, 0, 0.5);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.6), 0 2px 4px -2px rgba(0, 0, 0, 0.5);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.6), 0 4px 6px -4px rgba(0, 0, 0, 0.5);
  --shadow-xl: 0 20px 25px -5px rgba(0, 0, 0, 0.7), 0 8px 10px -6px rgba(0, 0, 0, 0.6);
  --shadow-2xl: 0 25px 50px -12px rgba(0, 0, 0, 0.8);
  --shadow-focus: 0 0 0 3px rgba(96, 165, 250, 0.3);
`;

/**
 * Apply theme CSS variables to document root
 */
function applyCSSVariables(mode: ThemeMode) {
  const root = document.documentElement;
  const style = document.getElementById('theme-variables') || createStyleElement();

  void mode;
  void darkModeVariables;
  const variables = lightModeVariables;
  style.textContent = `:root {\n${variables}\n}`;

  // La aplicación es siempre clara.
  root.classList.remove('dark');
  root.style.colorScheme = 'light';
}

/**
 * Create theme style element if it doesn't exist
 */
function createStyleElement(): HTMLStyleElement {
  const style = document.createElement('style');
  style.id = 'theme-variables';
  document.head.appendChild(style);
  return style;
}

/**
 * Detect system preference for theme
 */
function getSystemTheme(): ThemeMode {
  // La aplicación usa siempre el tema claro. No se sigue la preferencia del
  // sistema para evitar fondos oscuros con textos oscuros ilegibles.
  return 'light';
}

/**
 * Get theme preference from localStorage
 */
function getStoredTheme(): ThemeMode | null {
  // Si una versión anterior guardó "dark", se ignora y se fuerza el claro.
  return null;
}

/**
 * Store theme preference to localStorage
 */
function storeTheme(mode: ThemeMode) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('vamostio-theme', mode);
  }
}

/**
 * ThemeProvider Component
 * Wraps the application and provides theme context
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('light');
  const [mounted, setMounted] = useState(false);

  // Initialize theme on mount. Siempre claro.
  useEffect(() => {
    void getStoredTheme();
    void getSystemTheme();
    setModeState('light');
    applyCSSVariables('light');
    storeTheme('light');
    setMounted(true);
  }, []);

  // Handle theme changes. La app no ofrece modo oscuro.
  const setTheme = useCallback((_newMode: ThemeMode) => {
    setModeState('light');
    applyCSSVariables('light');
    storeTheme('light');
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme('light');
  }, [setTheme]);

  // Build theme config
  const config: ThemeConfig = {
    mode,
    colors: colorTokens,
    semantic: semanticColorMap,
  };

  const value: ThemeContextType = {
    mode,
    config,
    toggleTheme,
    setTheme,
    isDark: mode === 'dark',
    isLight: mode === 'light',
  };

  // Prevent rendering until mounted to avoid hydration mismatch
  if (!mounted) {
    return <>{children}</>;
  }

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * useTheme Hook
 * Access theme state and configuration from any component
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { mode, toggleTheme, isDark, config } = useTheme();
 *   return (
 *     <button onClick={toggleTheme}>
 *       Current theme: {mode}
 *     </button>
 *   );
 * }
 * ```
 */
export function useTheme(): ThemeContextType {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

/**
 * useThemeMode Hook
 * Simplified hook for just getting the theme mode
 */
export function useThemeMode(): ThemeMode {
  const { mode } = useTheme();
  return mode;
}

/**
 * useThemeToggle Hook
 * Simplified hook for just toggling theme
 */
export function useThemeToggle() {
  const { toggleTheme } = useTheme();
  return toggleTheme;
}

export default ThemeProvider;
