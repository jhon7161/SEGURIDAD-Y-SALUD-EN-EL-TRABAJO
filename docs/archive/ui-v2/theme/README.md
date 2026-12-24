# Context Directory

This directory contains React Context providers for global application state management.

## Contents

### ThemeContext.tsx
Provides centralized theme management with support for:
- Light/dark mode switching
- System preference detection (prefers-color-scheme)
- Automatic localStorage persistence (key: `vamostio-theme`)
- Design token injection via CSS custom properties
- Type-safe theme configuration

**Exports:**
- `ThemeProvider` - Component that wraps the application
- `useTheme()` - Primary hook for theme access
- `useThemeMode()` - Simplified hook for just the mode
- `useThemeToggle()` - Simplified hook for theme toggling
- `ThemeContextType` - TypeScript interface for theme context
- `ThemeMode` - Type definition ('light' | 'dark')

## Quick Start

### 1. Wrap Application with ThemeProvider

```tsx
// Already done in App.tsx
import { ThemeProvider } from './context/ThemeContext';

export default function App() {
  return (
    <ThemeProvider>
      {/* Your app routes here */}
    </ThemeProvider>
  );
}
```

### 2. Use Theme in Components

```tsx
import { useTheme } from '../context/ThemeContext';

function MyComponent() {
  const { mode, toggleTheme, isDark, config } = useTheme();

  return (
    <button 
      onClick={toggleTheme}
      style={{
        backgroundColor: config.colors.primary[500],
        color: config.semantic.text.primary,
      }}
    >
      Switch to {isDark ? 'light' : 'dark'} mode
    </button>
  );
}
```

## Theme Persistence

- **Storage**: localStorage with key `vamostio-theme`
- **Values**: 'light' or 'dark'
- **Behavior**: 
  - First load: Uses stored preference or system preference
  - Manual toggle: Saves to localStorage
  - Clear localStorage: Reverts to system preference

## CSS Variables

All design tokens are injected as CSS variables:

```css
/* Primary Colors */
--color-primary-50 through --color-primary-800

/* Semantic Colors */
--color-text-primary
--color-bg-default
--color-border-default
--color-border-focus

/* Shadows */
--shadow-xs through --shadow-2xl
--shadow-focus
```

Usage in stylesheets:
```css
button {
  background-color: var(--color-primary-500);
  color: var(--color-text-primary);
  box-shadow: var(--shadow-md);
}
```

## Design Tokens

Access full design token system through `config`:

```tsx
const { config } = useTheme();

// Colors
config.colors.primary[500]
config.colors.success[500]
config.colors.danger[500]

// Semantic mappings
config.semantic.text.primary
config.semantic.background.paper
config.semantic.border.default
config.semantic.state.success
```

## File Structure

```
context/
├── ThemeContext.tsx              # Main provider & hooks
├── THEME_CONTEXT_GUIDE.md       # Comprehensive documentation
└── README.md                     # This file
```

## Documentation

For detailed usage, examples, and API reference, see [THEME_CONTEXT_GUIDE.md](./THEME_CONTEXT_GUIDE.md).

## Accessibility

- ✅ Respects `prefers-color-scheme` media query
- ✅ Respects `prefers-reduced-motion` (via CSS)
- ✅ WCAG AA color contrast ratios
- ✅ Focus indicators with high contrast
- ✅ No layout shifts on theme changes (CSS variables)

## Browser Support

- ✅ All modern browsers (Chrome, Firefox, Safari, Edge)
- ✅ CSS Custom Properties support required
- ✅ localStorage support required
- ✅ matchMedia support for system preference detection

## Related Files

- `/styles/tokens/colors.ts` - Color token definitions
- `/styles/tokens/typography.ts` - Typography tokens
- `/styles/tokens/spacing.ts` - Spacing tokens
- `/App.tsx` - ThemeProvider wrapper
