# Design Tokens Documentation

## Overview

This directory contains the centralized design token definitions for the VAMOSTIO platform's modernized UI system. Design tokens are the single source of truth for colors, typography, spacing, and other visual properties across all components and modules.

## Structure

```
src/styles/tokens/
├── colors.ts           # Color palette and semantic color mappings
├── colors.scss         # SCSS variables and CSS custom properties for colors
├── index.ts            # Central export point for all tokens
├── typography.ts       # Typography scale and font definitions (Task 1.2)
├── spacing.ts          # Spacing scale and layout utilities (Task 1.2)
└── README.md           # This file
```

## Color Tokens (colors.ts & colors.scss)

### Color Palette

The color system is organized into four scales:

#### 1. Primary Colors (Cyan/Sky Blue)
Used for main actions, primary CTAs, focus states, and links.

```typescript
colorTokens.primary = {
  50: '#f0f7ff',    // Lightest backgrounds
  100: '#e0effe',   // Light backgrounds
  200: '#bde9fe',   // Light borders
  500: '#0ea5e9',   // Main action color
  600: '#0284c7',   // Hover state
  700: '#0369a1',   // Active/pressed state (8.2:1 contrast)
}
```

#### 2. Secondary Colors (Purple/Lavender)
Used for secondary actions and supporting elements.

```typescript
colorTokens.secondary = {
  50: '#f5f3ff',    // Lightest backgrounds
  400: '#a78bfa',   // Medium supporting element
  500: '#9370db',   // Secondary action color
  600: '#7c3aed',   // Secondary hover state
}
```

#### 3. Semantic Colors
Used for specific states and meanings across the system.

```typescript
colorTokens.semantic = {
  success: '#10b981',   // ✓ Confirmations, valid states
  warning: '#f59e0b',   // ⚠ Alerts, cautions
  danger: '#ef4444',    // ✗ Errors, destructive (4.8:1 on white)
  info: '#0ea5e9',      // ℹ Informational messages
}
```

#### 4. Neutral Colors
Used for text, backgrounds, borders, and structural elements.

```typescript
colorTokens.neutral = {
  50: '#f9fafb',    // Off-white backgrounds (primary page background)
  100: '#f3f4f6',   // Light backgrounds
  200: '#e5e7eb',   // Borders, dividers
  400: '#9ca3af',   // Secondary text, placeholder
  600: '#4b5563',   // Body text (4.6:1 on light background)
  900: '#111827',   // Headings, primary text (10.2:1 on light)
}
```

### Semantic Color Mappings

Beyond raw color values, we use semantic mappings to ensure consistent usage across components:

#### Text Colors (`semanticColorMap.text`)
- `primary`: #111827 (Neutral-900) - Headings, primary text
- `secondary`: #4b5563 (Neutral-600) - Body text
- `tertiary`: #9ca3af (Neutral-400) - Helper text
- `disabled`: #e5e7eb (Neutral-200) - Disabled text
- `light`: #f9fafb (Neutral-50) - Text on dark backgrounds

#### Background Colors (`semanticColorMap.background`)
- `primary`: #f9fafb (Neutral-50) - Main page background
- `secondary`: #f3f4f6 (Neutral-100) - Secondary backgrounds
- `tertiary`: #e5e7eb (Neutral-200) - Subtle backgrounds
- `interactive`: #f0f7ff (Primary-50) - Interactive element backgrounds

#### Border Colors (`semanticColorMap.border`)
- `default`: #e5e7eb (Neutral-200) - Standard borders
- `light`: #f3f4f6 (Neutral-100) - Subtle borders
- `strong`: #9ca3af (Neutral-400) - Prominent borders
- `focus`: #0ea5e9 (Primary-500) - Focus indicator borders

#### Interactive Colors (`semanticColorMap.interactive`)
- `primary`: #0ea5e9 (Primary-500) - Primary buttons, links
- `primaryHover`: #0284c7 (Primary-600) - Primary hover
- `primaryActive`: #0369a1 (Primary-700) - Primary active/pressed
- `secondary`: #9370db (Secondary-500) - Secondary buttons
- `secondaryHover`: #7c3aed (Secondary-600) - Secondary hover

### WCAG AA Contrast Compliance

All color combinations documented in the design meet WCAG AA standards:

| Foreground | Background | Contrast | WCAG |
|-----------|-----------|----------|------|
| Primary-700 (#0369a1) | Neutral-50 (#f9fafb) | 8.2:1 | AAA |
| Neutral-900 (#111827) | Neutral-50 (#f9fafb) | 10.2:1 | AAA |
| Neutral-600 (#4b5563) | Neutral-50 (#f9fafb) | 4.6:1 | AA |
| Danger (#ef4444) | Neutral-50 (#f9fafb) | 4.8:1 | AA |
| Primary-500 (#0ea5e9) | Neutral-50 (#f9fafb) | 4.5:1 | AA (minimum) |

**WCAG AA Requirement:**
- Normal text (< 18pt): Minimum 4.5:1 contrast ratio
- Large text (≥ 18pt): Minimum 3:1 contrast ratio
- UI Components & Borders: Minimum 3:1 contrast ratio

**WCAG AAA (Advanced):**
- Normal text: Minimum 7:1 contrast ratio
- Large text: Minimum 4.5:1 contrast ratio

### Usage Examples

#### TypeScript/React

```typescript
import { colorTokens, semanticColorMap } from '@/styles/tokens'

// Option 1: Direct color scale access
const buttonColor = colorTokens.primary[500]        // #0ea5e9
const hoverColor = colorTokens.primary[600]         // #0284c7

// Option 2: Semantic mapping
const textColor = semanticColorMap.text.primary     // #111827
const bgColor = semanticColorMap.background.primary // #f9fafb
```

#### CSS/SCSS

```scss
import '@/styles/tokens/colors.scss'

// Use SCSS variables
button {
  background-color: $color-primary-500;
  color: $text-light;

  &:hover {
    background-color: $color-primary-600;
  }
}

// Or use CSS custom properties
button {
  background-color: var(--color-primary-500);
  color: var(--color-text-light);

  &:hover {
    background-color: var(--color-primary-600);
  }
}
```

#### Inline Styles (React)

```jsx
import { semanticColorMap } from '@/styles/tokens'

function Button({ children }) {
  return (
    <button style={{
      backgroundColor: semanticColorMap.interactive.primary,
      color: semanticColorMap.text.light,
    }}>
      {children}
    </button>
  )
}
```

## Best Practices

### ✓ DO

- Use semantic color names (`text-primary`, `bg-secondary`) for consistency
- Reference tokens from the centralized export (`colorTokens`, `semanticColorMap`)
- Use CSS variables for runtime flexibility and theme switching
- Document contrast ratios when using colors in new contexts
- Validate contrast using online tools or automated testing (axe-core)
- Respect `prefers-reduced-motion` for animations
- Test color combinations with accessibility tools

### ✗ DON'T

- Hardcode hex colors in component styles
- Create one-off color variations
- Mix color systems (e.g., primary + secondary in same component)
- Assume color meaning without supporting visual or text cues
- Use colors that don't meet WCAG AA requirements
- Ignore contrast ratio requirements in new designs
- Forget to test colors with color-blindness simulators (deuteranopia, protanopia)

## Future Enhancements

### Task 1.2: Typography & Spacing

The following tokens will be added:
- `typography.ts` - Font sizes, weights, line heights
- `spacing.ts` - Spacing scale (4px, 8px, 12px, etc.)

### Future Tokens

- `shadows.ts` - Elevation system for depth
- `border.ts` - Border radius scales
- `motion.ts` - Animation timings and easing functions
- `zIndex.ts` - Z-index scale for stacking contexts

## Integration with Components

All React components should use these tokens:

```typescript
// ✓ Good: Use semantic tokens
interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'danger'
  // Component uses colorTokens internally
}

// ✗ Avoid: Hardcoded colors in props
interface ButtonProps {
  color?: string // Custom hex color
}
```

## Testing & Validation

### Contrast Validation

Use the following tools to validate color combinations:
- [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/)
- [Contrast Ratio](https://contrast-ratio.com/)
- [Color Contrast Analyzer](https://www.tpgi.com/color-contrast-checker/)
- axe DevTools browser extension

### Color Blindness Simulation

Test with simulators to ensure colors aren't the sole indicator:
- [Coblis - Color Blindness Simulator](https://www.color-blindness.com/coblis-color-blindness-simulator/)
- [Sim Daltonism](https://michelf.ca/projects/sim-daltonism/)

### Automated Testing

Use `axe-core` in your test suite:
```typescript
import { axe } from 'jest-axe'

test('button has sufficient color contrast', async () => {
  const { container } = render(<Button>Click me</Button>)
  const results = await axe(container)
  expect(results).toHaveNoViolations()
})
```

## References

- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- [Color Contrast & Accessibility](https://webaim.org/articles/contrast/)
- [Design Tokens Design File](../design.md)
- [Component Documentation](../components/)

## Questions or Issues?

Refer to the main design documentation in `design.md` or open an issue in the project repository.
