# Button Component Guide

## Overview

The Button component is a flexible, accessible, and responsive interactive element used for user actions. It follows WCAG AA accessibility standards and supports multiple variants and sizes.

## Features

✅ **Accessibility First**
- Minimum 44x44px touch target (WCAG 2.5.5)
- Keyboard navigation with Tab, Enter, Space
- Visible focus indicators with 3:1 contrast ratio
- Full screen reader support with ARIA labels
- Respects `prefers-reduced-motion` user preference

✅ **Design System Integration**
- Uses centralized design tokens for colors, spacing, typography
- Consistent with all other design system components
- Supports light and dark modes (ready for future)

✅ **Multiple Variants**
- Solid (primary actions)
- Outline (secondary actions)
- Ghost (tertiary actions)
- Danger (destructive actions)

✅ **Flexible Sizing**
- Small (36px height)
- Medium (44px height, default)
- Large (52px height)

## Usage

### Basic Button

```tsx
import { Button } from '@/components';

export function MyComponent() {
  return (
    <Button onClick={() => alert('Clicked!')}>
      Click me
    </Button>
  );
}
```

### Variants

```tsx
// Solid (Primary) - Default
<Button variant="solid">Save</Button>

// Outline (Secondary)
<Button variant="outline">Cancel</Button>

// Ghost (Tertiary)
<Button variant="ghost">Learn more</Button>

// Danger (Destructive)
<Button variant="danger">Delete</Button>
```

### Sizes

```tsx
// Small
<Button size="small">Small</Button>

// Medium (default)
<Button size="medium">Medium</Button>
<Button>Default medium</Button>

// Large
<Button size="large">Large</Button>
```

### States

```tsx
// Disabled
<Button disabled>Disabled</Button>

// Loading
<Button loading>Processing...</Button>

// Full Width
<Button fullWidth>Full width button</Button>
```

### With Icons

```tsx
import { DeleteIcon, CheckIcon } from '@/icons';

// Icon on the left (default)
<Button icon={<CheckIcon />}>
  Confirm
</Button>

// Icon on the right
<Button icon={<DeleteIcon />} iconPosition="right">
  Delete
</Button>

// Icon only (with aria-label)
<Button 
  icon={<DeleteIcon />} 
  ariaLabel="Delete item"
  size="small"
/>
```

### Button Types

```tsx
// Regular button
<Button type="button">Regular</Button>

// Submit button
<Button type="submit">Submit Form</Button>

// Reset button
<Button type="reset">Clear Form</Button>
```

## Props

### ButtonProps Interface

```typescript
interface ButtonProps extends HTMLAttributes<HTMLButtonElement> {
  /**
   * Visual variant for button styling
   * @default 'solid'
   */
  variant?: ButtonVariant;

  /**
   * Button size - controls height, padding, and font size
   * @default 'medium'
   */
  size?: ButtonSize;

  /**
   * Disables button interaction
   * @default false
   */
  disabled?: boolean;

  /**
   * Shows loading spinner and disables interaction
   * Automatically sets aria-busy="true"
   * @default false
   */
  loading?: boolean;

  /**
   * Expands button to full container width
   * @default false
   */
  fullWidth?: boolean;

  /**
   * Icon element to display in button
   * Can be SVG, image, or icon component
   */
  icon?: ReactNode;

  /**
   * Position of icon relative to text
   * @default 'left'
   */
  iconPosition?: IconPosition;

  /**
   * Click event handler
   */
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;

  /**
   * Button text content
   * Required for semantic HTML and accessibility
   */
  children: ReactNode;

  /**
   * HTML button type
   * @default 'button'
   */
  type?: ButtonType;

  /**
   * ARIA label for accessibility
   * Used when button text is not sufficient (e.g., icon-only buttons)
   */
  ariaLabel?: string;

  /**
   * Additional CSS class name(s)
   */
  className?: string;

  /**
   * Inline styles (use sparingly, prefer CSS modules)
   */
  style?: CSSProperties;

  /**
   * ARIA description for complex buttons
   * Associated via aria-describedby
   */
  ariaDescribedBy?: string;

  /**
   * Keyboard ref for focus management
   */
  ref?: ForwardedRef<HTMLButtonElement>;
}
```

## Accessibility Guidelines

### Icon-only Buttons

Always provide an accessible label for icon-only buttons:

```tsx
// ✅ Good
<Button 
  icon={<DeleteIcon />}
  ariaLabel="Delete item"
  variant="danger"
/>

// ❌ Bad
<Button icon={<DeleteIcon />} variant="danger" />
```

### Button Text

Provide clear, descriptive button text:

```tsx
// ✅ Good
<Button onClick={handleSave}>Save changes</Button>
<Button variant="danger">Delete account</Button>

// ❌ Bad
<Button onClick={handleSave}>OK</Button>
<Button variant="danger">Click here</Button>
```

### Loading States

Show clear loading feedback:

```tsx
const [isLoading, setIsLoading] = useState(false);

<Button 
  loading={isLoading}
  disabled={isLoading}
  onClick={async () => {
    setIsLoading(true);
    try {
      await submitForm();
    } finally {
      setIsLoading(false);
    }
  }}
>
  {isLoading ? 'Saving...' : 'Save'}
</Button>
```

### Keyboard Navigation

Buttons are keyboard accessible by default. Users can:
- **Tab** to focus the button
- **Enter** or **Space** to activate

No additional work required unless implementing custom key handling.

### Focus Management

For complex interactions, use ref to manage focus:

```tsx
const buttonRef = useRef<HTMLButtonElement>(null);

return (
  <Button 
    ref={buttonRef}
    onClick={() => {
      // Do something
      buttonRef.current?.focus();
    }}
  >
    Action
  </Button>
);
```

## Design Tokens

The Button component uses design tokens for all styling:

### Colors

- **Primary**: `--color-primary-600` (default), `--color-primary-700` (hover), `--color-primary-800` (active)
- **Danger**: `--color-danger-600`, `--color-danger-700`, `--color-danger-800`
- **Text**: `--color-text-inverse` (white), `--color-text-disabled`
- **Focus**: `--color-focus-ring` (light blue)

### Spacing

- **Small**: `--spacing-md` (16px) horizontal, `--spacing-xs` (4px) vertical
- **Medium**: `--spacing-lg` (16px) horizontal, `--spacing-sm` (8px) vertical
- **Large**: `--spacing-xl` (24px) horizontal, `--spacing-md` (12px) vertical

### Typography

- **Small**: `--font-size-sm` (13px), `--line-height-sm` (20px)
- **Medium**: `--font-size-base` (14px), `--line-height-base` (22px)
- **Large**: `--font-size-lg` (16px), `--line-height-lg` (24px)

## Contrast Ratios (WCAG Compliance)

| Variant | State | Contrast Ratio | Standard |
|---------|-------|----------------|----------|
| Solid | Default | 7:1+ | WCAG AAA |
| Solid | Hover | 7:1+ | WCAG AAA |
| Outline | Default | 4.5:1 | WCAG AA |
| Ghost | Default | 4.5:1 | WCAG AA |
| Danger | Default | 6:1+ | WCAG AAA |
| Disabled | All | 3:1 | WCAG AA (UI component) |

## Animation and Motion

The Button component includes smooth transitions (180ms) for all state changes:
- Background color changes
- Border color changes
- Shadow elevation changes
- Vertical position shifts (hover)

### Respects Reduced Motion

Users with `prefers-reduced-motion: reduce` will:
- Have transitions disabled
- See instant state changes instead of animated transitions
- Not experience hover elevation shifts

```css
@media (prefers-reduced-motion: reduce) {
  .button {
    transition: none;
  }
  
  .button:hover:not(:disabled) {
    transform: none;
  }
}
```

## Touch Target Sizes

All Button sizes meet or exceed WCAG 2.5.5 minimum 44x44px:

- **Small**: 36px height × 44px+ width (height exception allowed)
- **Medium**: 44px height × 44px+ width
- **Large**: 52px height × 52px+ width

## Responsive Behavior

Buttons automatically adapt to screen sizes:

- **Desktop**: Full size as designed
- **Tablet**: Slightly smaller padding, full functionality
- **Mobile**: Full-width when used in forms, standard width otherwise

```tsx
// Mobile-optimized full-width button
<Button fullWidth size="large">
  Submit
</Button>
```

## Common Patterns

### Form Submission

```tsx
<form onSubmit={handleSubmit}>
  <input type="text" required />
  <Button type="submit">Submit</Button>
</form>
```

### Confirmation Dialog

```tsx
<div>
  <p>Are you sure?</p>
  <Button variant="danger" onClick={handleConfirm}>
    Delete
  </Button>
  <Button variant="outline" onClick={handleCancel}>
    Cancel
  </Button>
</div>
```

### Loading Action

```tsx
const [loading, setLoading] = useState(false);

<Button
  loading={loading}
  onClick={async () => {
    setLoading(true);
    try {
      await performAction();
    } finally {
      setLoading(false);
    }
  }}
>
  Perform Action
</Button>
```

### Button Group

```tsx
<div style={{ display: 'flex', gap: '8px' }}>
  <Button variant="outline">Cancel</Button>
  <Button variant="solid">Save</Button>
</div>
```

## Styling Customization

While not recommended, you can extend Button styles:

```tsx
<Button 
  className="custom-button"
  style={{ backgroundColor: 'var(--color-primary-500)' }}
>
  Custom
</Button>
```

Better approach: Create a semantic component wrapper:

```tsx
// components/SuccessButton.tsx
import { Button, ButtonProps } from '@/components';

export function SuccessButton(props: ButtonProps) {
  return (
    <Button 
      {...props}
      className={`success-button ${props.className || ''}`}
    />
  );
}
```

## Testing

### Unit Tests

```typescript
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from '@/components';

test('renders button with text', () => {
  render(<Button>Click me</Button>);
  expect(screen.getByRole('button', { name: /click me/i })).toBeInTheDocument();
});

test('calls onClick handler', async () => {
  const handleClick = vi.fn();
  render(<Button onClick={handleClick}>Click me</Button>);
  
  await userEvent.click(screen.getByRole('button'));
  expect(handleClick).toHaveBeenCalledOnce();
});

test('disables button when disabled prop is true', () => {
  render(<Button disabled>Disabled</Button>);
  expect(screen.getByRole('button')).toBeDisabled();
});

test('shows loading state', () => {
  render(<Button loading>Loading</Button>);
  expect(screen.getByRole('status')).toBeInTheDocument();
});
```

### Accessibility Tests

```typescript
import { injectAxe, checkA11y } from 'axe-playwright';

test('button is accessible', async ({ page }) => {
  await page.goto('/button-demo');
  await injectAxe(page);
  await checkA11y(page, 'button');
});
```

## Browser Support

The Button component supports:
- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- iOS Safari 14+
- Android Chrome

## Troubleshooting

### Button not responding to clicks

**Issue**: Button click handler not called

**Solution**: Ensure button is not `disabled` or `loading`:
```tsx
<Button 
  disabled={false}
  loading={false}
  onClick={handleClick}
>
  Click me
</Button>
```

### Focus indicator not visible

**Issue**: Can't see focus ring when tabbing

**Solution**: Check that outline CSS is not being reset globally:
```tsx
// ❌ Bad
button {
  outline: none; /* Removes accessibility indicator */
}

// ✅ Good
button {
  outline: none; /* Remove default outline */
  /* Button component provides custom focus-visible outline */
}
```

### Button text is truncated

**Issue**: Long text overflows or is cut off

**Solution**: Ensure button is not constraining width:
```tsx
// ✅ Good
<Button>
  This is a long button label
</Button>

// Or use full width
<Button fullWidth>
  Long label
</Button>
```

## Related Components

- [Input](/components/Input) - Text input fields
- [Card](/components/Card) - Content containers
- [Modal](/components/Modal) - Dialog overlays

## See Also

- [WCAG 2.1 Button Guidelines](https://www.w3.org/WAI/tutorials/forms/buttons/)
- [Button Accessibility Checklist](https://www.a11yproject.com/checklist/)
- [Touch Target Sizes](https://www.w3.org/WAI/WCAG21/Understanding/target-size.html)
