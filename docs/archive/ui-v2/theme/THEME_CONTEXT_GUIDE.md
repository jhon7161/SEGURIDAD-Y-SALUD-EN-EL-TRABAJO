# Theme Context System - Documentation Guide

## Overview

The Theme Context provides a centralized, React-based theme management system that enables light/dark mode support, design token injection, and seamless theme persistence across the VAMOSTIO platform.

**Key Features:**
- 🎨 Centralized design token management (colors, spacing, typography)
- 🌓 Light/Dark mode support with system preference detection
- 💾 Automatic localStorage persistence
- 🎯 CSS custom properties injection for dynamic theming
- 📱 Responsive and accessible
- ⚡ Zero hydration issues with proper mount handling

---

## Architecture

### File Structure

```
src/
├── context/
│   ├── ThemeContext.tsx           # Core theme provider & hooks
│   └── THEME_CONTEXT_GUIDE.md    # This documentation
├── hooks/
│   └── useTheme.ts               # Re-export for backward compatibility
├── styles/
│   ├── tokens/
│   │   ├── colors.ts             # Color token definitions
│   │   └── ...                   # Other design tokens
│   ├── theme.ts                  # Legacy theme config
│   └── dark-mode.css             # CSS variables fallback
└── App.tsx                        # ThemeProvider wrapper
```

### Core Components

#### 1. **ThemeContext.tsx**
The main module containing:
- `ThemeProvider` component - Wraps application with theme state
- `useTheme()` hook - Primary hook for accessing theme
- `useThemeMode()` hook - Simplified hook for just the mode
- `useThemeToggle()` hook - Simplified hook for toggling theme
- Helper functions for theme detection and CSS variable injection

#### 2. **Theme Persistence**
- **localStorage key**: `vamostio-theme` (stores 'light' or 'dark')
- **CSS Custom Properties**: Applied to `:root` via dynamically injected stylesheet
- **System Detection**: Respects `prefers-color-scheme` media query

---

## Usage Guide

### 1. Basic Theme Access

```tsx
import { useTheme } from '../context/ThemeContext';

function MyComponent() {
  const { mode, toggleTheme, isDark, isLight } = useTheme();

  return (
    <div>
      <p>Current theme: {mode}</p>
      <button onClick={toggleTheme}>
        Toggle to {isDark ? 'light' : 'dark'} mode
      </button>
    </div>
  );
}
```

### 2. Accessing Design Tokens

```tsx
import { useTheme } from '../context/ThemeContext';

function ColorfulButton() {
  const { config } = useTheme();
  
  return (
    <button style={{
      backgroundColor: config.colors.primary[500],
      color: config.semantic.text.primary,
      padding: `${config.semantic.interactive.primary === 'rgb(59, 130, 246)' ? '12px' : '16px'}`,
    }}>
      Click me
    </button>
  );
}
```

### 3. Conditional Styling Based on Theme

```tsx
import { useTheme } from '../context/ThemeContext';

function AdaptiveCard() {
  const { isDark, config } = useTheme();
  
  return (
    <div style={{
      backgroundColor: isDark 
        ? config.colors.neutral[900] 
        : config.colors.neutral[50],
      color: config.semantic.text.primary,
      padding: '16px',
      borderRadius: '8px',
    }}>
      Content adapts to theme
    </div>
  );
}
```

### 4. Using Simplified Hooks

```tsx
// Just get the current mode
import { useThemeMode } from '../context/ThemeContext';

function ThemeIndicator() {
  const mode = useThemeMode();
  return <span>{mode === 'dark' ? '🌙' : '☀️'}</span>;
}
```

```tsx
// Just toggle the theme
import { useThemeToggle } from '../context/ThemeContext';

function ThemeToggleButton() {
  const toggleTheme = useThemeToggle();
  return <button onClick={toggleTheme}>Toggle Theme</button>;
}
```

### 5. Programmatically Set Theme

```tsx
import { useTheme } from '../context/ThemeContext';

function ThemeSelector() {
  const { setTheme } = useTheme();

  return (
    <div>
      <button onClick={() => setTheme('light')}>Light Mode</button>
      <button onClick={() => setTheme('dark')}>Dark Mode</button>
    </div>
  );
}
```

---

## API Reference

### `ThemeProvider` Component

**Props:**
- `children: ReactNode` - Child components to wrap

**Example:**
```tsx
// Already included in App.tsx
<ThemeProvider>
  <YourApp />
</ThemeProvider>
```

### `useTheme()` Hook

**Returns:** `ThemeContextType`

```typescript
interface ThemeContextType {
  // Current theme mode
  mode: 'light' | 'dark';
  
  // Full theme configuration with design tokens
  config: {
    mode: ThemeMode;
    colors: typeof colorTokens;      // Full color palette
    semantic: typeof semanticColorMap; // Semantic color mappings
  };
  
  // Toggle between light and dark
  toggleTheme: () => void;
  
  // Set specific theme mode
  setTheme: (mode: ThemeMode) => void;
  
  // Convenience booleans
  isDark: boolean;
  isLight: boolean;
}
```

**Throws:** `Error` if used outside `ThemeProvider`

### `useThemeMode()` Hook

**Returns:** `'light' | 'dark'`

Simplified hook that returns only the current theme mode.

### `useThemeToggle()` Hook

**Returns:** `() => void`

Simplified hook that returns only the toggle function.

---

## Design Tokens Integration

### Available Color Tokens

The theme context provides access to all design tokens via `config.colors`:

```typescript
config.colors = {
  primary: {
    50: '#eff6ff',
    100: '#dbeafe',
    // ... 200-900
    500: '#3b82f6',  // Main brand color
    700: '#1d4ed8',
  },
  secondary: { /* ... */ },
  success: { /* ... */ },
  warning: { /* ... */ },
  danger: { /* ... */ },
  info: { /* ... */ },
  neutral: { /* ... */ },
  sst: { /* ... */ },
}
```

### Semantic Color Mappings

```typescript
config.semantic = {
  text: {
    primary,       // Main text color
    secondary,     // Secondary text
    tertiary,      // Tertiary text
    disabled,      // Disabled state
    light,         // Light text
    inverse,       // Inverse contrast
  },
  background: {
    default,       // Default background
    paper,         // Paper/card background
    elevated,      // Elevated surface
    secondary,     // Secondary background
    interactive,   // Interactive background
    hover,         // Hover state
  },
  border: { /* border colors */ },
  interactive: { /* button colors */ },
  state: { /* success, warning, error, info */ },
}
```

---

## CSS Custom Properties

The theme automatically injects CSS variables that can be used in stylesheets:

### Light Mode Variables
```css
/* Colors */
--color-primary-500: #3b82f6;
--color-text-primary: #171717;
--color-bg-default: #fafafa;
--color-border-default: #d4d4d4;
--color-border-focus: #3b82f6;

/* Shadows */
--shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1), ...;
--shadow-focus: 0 0 0 3px rgba(59, 130, 246, 0.1);
```

### Dark Mode Variables
```css
/* Colors */
--color-primary-500: #60a5fa;
--color-text-primary: #f5f5f5;
--color-bg-default: #0a0a0a;
--color-border-default: #404040;
--color-border-focus: #60a5fa;

/* Shadows */
--shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.6), ...;
--shadow-focus: 0 0 0 3px rgba(96, 165, 250, 0.3);
```

### Usage in CSS/SCSS

```scss
.button {
  background-color: var(--color-primary-500);
  color: var(--color-text-primary);
  border: 1px solid var(--color-border-default);
  box-shadow: var(--shadow-md);
  
  &:focus {
    box-shadow: var(--shadow-focus);
    border-color: var(--color-border-focus);
  }
}
```

---

## Persistence & System Detection

### localStorage Keys
- **Key:** `vamostio-theme`
- **Value:** `'light'` or `'dark'`
- **Auto-saved:** When user manually changes theme

### System Preference Detection
- If no stored preference exists, the provider detects `prefers-color-scheme`
- Automatically respects system theme on first load
- If user manually sets theme, system preference is ignored (until localStorage is cleared)

### To Reset to System Default
```javascript
localStorage.removeItem('vamostio-theme');
// Page will reload and use system preference
```

---

## Component Integration Examples

### Example 1: Theme Toggle in Header

```tsx
import { useTheme } from '../context/ThemeContext';

function Header() {
  const { mode, toggleTheme } = useTheme();

  return (
    <header style={{ padding: '16px' }}>
      <h1>VAMOSTIO</h1>
      <button
        onClick={toggleTheme}
        aria-label={`Switch to ${mode === 'dark' ? 'light' : 'dark'} mode`}
        title={`Current: ${mode} mode`}
      >
        {mode === 'dark' ? '☀️' : '🌙'}
      </button>
    </header>
  );
}
```

### Example 2: Adaptive Form Component

```tsx
import { useTheme } from '../context/ThemeContext';

function Form() {
  const { config, isDark } = useTheme();

  return (
    <form style={{
      backgroundColor: config.semantic.background.paper,
      color: config.semantic.text.primary,
      border: `1px solid ${config.semantic.border.default}`,
      padding: '16px',
      borderRadius: '8px',
    }}>
      <input
        style={{
          backgroundColor: config.semantic.background.interactive,
          color: config.semantic.text.primary,
          borderColor: config.semantic.border.default,
          padding: '8px 12px',
        }}
        placeholder="Enter text..."
      />
    </form>
  );
}
```

### Example 3: Dashboard with Theme-Aware Cards

```tsx
import { useTheme } from '../context/ThemeContext';

function DashboardCard({ title, value }) {
  const { config, isDark } = useTheme();

  return (
    <div style={{
      backgroundColor: isDark 
        ? config.colors.neutral[900] 
        : config.colors.neutral[50],
      color: config.semantic.text.primary,
      padding: '16px',
      borderRadius: '8px',
      boxShadow: isDark 
        ? '0 4px 6px rgba(0, 0, 0, 0.3)' 
        : '0 4px 6px rgba(0, 0, 0, 0.1)',
    }}>
      <h3>{title}</h3>
      <p>{value}</p>
    </div>
  );
}
```

---

## Accessibility Considerations

### Respects Reduced Motion
The system respects `prefers-reduced-motion` for users with motion sensitivity. Apply CSS animations carefully:

```css
@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
}
```

### Focus Indicators
The theme provides high-contrast focus indicators via `--color-border-focus` (4.5:1 contrast).

### Color Contrast
All semantic colors meet WCAG AA standards:
- Normal text: 4.5:1 minimum
- Large text: 3:1 minimum
- UI components: 3:1 minimum

---

## Troubleshooting

### Issue: useTheme returns error "must be used within a ThemeProvider"
**Solution:** Ensure `ThemeProvider` wraps your component in the component tree. It should be high up in App.tsx.

### Issue: Theme doesn't persist on page reload
**Solution:** Check browser console for localStorage errors. Some browsers block localStorage in private mode.

### Issue: Flash of wrong theme on initial load
**Solution:** This is expected until `mounted` is true. The provider prevents rendering until hydrated to avoid mismatches.

### Issue: CSS variables not applying
**Solution:** Ensure you're referencing correct variable names with `var(--color-*)` syntax. Check browser DevTools for injected stylesheet ID `theme-variables`.

---

## Best Practices

1. **Use Context for Dynamic Theming**
   - ✅ Use `useTheme()` for components that need to adapt to theme
   - ❌ Don't hardcode colors; always reference tokens

2. **Prefer CSS Variables for Styling**
   - ✅ Use `var(--color-primary-500)` in CSS/SCSS
   - ✅ Use `config.colors.primary[500]` in JS for dynamic values
   - ❌ Don't mix hardcoded colors with tokens

3. **Keep Components Simple**
   - ✅ Extract theme logic into separate hooks
   - ✅ Use semantic color names (`text.primary`, `bg.paper`)
   - ❌ Don't create component-specific color mappings

4. **Test Both Themes**
   - ✅ Verify component appearance in light AND dark modes
   - ✅ Check contrast ratios with color tools
   - ❌ Don't assume light mode defaults work in dark mode

5. **Document Theme Dependencies**
   - ✅ Add comments when component relies on specific tokens
   - ✅ Explain non-obvious color choices
   - ❌ Don't leave theme usage unclear

---

## Version History

- **v1.0.0** (Current)
  - Initial implementation of ThemeContext
  - Light/dark mode support
  - CSS custom properties injection
  - Automatic system preference detection
  - localStorage persistence
  - Design token integration

---

## Related Documentation

- [Design Tokens Guide](../styles/tokens/README.md)
- [Color Contrast Ratios](../styles/tokens/colors.ts)
- [Typography System](../styles/tokens/typography.ts)
- [Spacing Scale](../styles/tokens/spacing.ts)

---

## Support

For questions or issues:
1. Check this guide's troubleshooting section
2. Review the implementation in `ThemeContext.tsx`
3. Check browser console for errors
4. Review browser DevTools for injected styles
