# UI System Migration Guide

## Overview

This guide helps developers migrate modules from the old UI system to the new design system in VAMOSTIO. The migration is **non-breaking** through the use of feature flags, allowing parallel development and gradual rollout.

### Key Points

- **Backward compatible**: Old and new components coexist during migration
- **Feature flag controlled**: Enable/disable per-module via configuration
- **Incremental**: Migrate module by module, testing as you go
- **Design token-based**: All colors, spacing, and typography use centralized tokens
- **Accessibility-first**: WCAG AA compliance built into all components

---

## Getting Started

### 1. Understanding the Design System

Before migrating, familiarize yourself with:

- **Design Tokens**: Colors, typography, spacing, shadows (see [COMPONENT_API.md](./COMPONENT_API.md))
- **Component Library**: Button, Input, Card, Modal, Table, Badge, Select
- **Layout System**: Header, Sidebar, responsive grid
- **Accessibility**: ARIA attributes, keyboard navigation, focus management

### 2. Enable Feature Flags for Your Module

Create or update environment configuration:

```bash
# .env.local
VITE_UI_V2_ENABLED=true
VITE_UI_V2_DASHBOARD=true        # Enable for Dashboard
VITE_UI_V2_NOMINA=false          # Disable for Nomina (not yet migrated)
VITE_UI_V2_TURNOS=false          # Disable for Turnos
```

Or use runtime configuration in your module:

```typescript
// src/config/featureFlags.ts
export const featureFlags = {
  uiV2Enabled: import.meta.env.VITE_UI_V2_ENABLED === 'true',
  uiV2Dashboard: import.meta.env.VITE_UI_V2_DASHBOARD === 'true',
  uiV2Nomina: import.meta.env.VITE_UI_V2_NOMINA === 'true',
};
```

### 3. Import New Components

Replace old component imports with new ones:

```typescript
// OLD (v1)
import { Button as OldButton } from '@/legacy-ui/Button';

// NEW (v2)
import { Button } from '@/components';
```

---

## Before/After Examples

### Button Component Migration

#### Before (Old System)

```jsx
import React from 'react';
import { Button } from '@/legacy-ui/Button';

export function OldButtonExample() {
  return (
    <>
      <Button className="primary">
        Save Changes
      </Button>
      <Button className="secondary" disabled>
        Cancel
      </Button>
      <Button className="danger">
        Delete
      </Button>
    </>
  );
}
```

**Issues:**
- Manual class-based styling
- No built-in accessibility
- Inconsistent sizes and spacing
- Hard to maintain consistent appearance

#### After (New System)

```jsx
import React from 'react';
import { Button } from '@/components';

export function NewButtonExample() {
  return (
    <>
      <Button variant="solid" size="medium">
        Save Changes
      </Button>
      <Button variant="outline" disabled>
        Cancel
      </Button>
      <Button variant="danger" size="medium">
        Delete
      </Button>
    </>
  );
}
```

**Improvements:**
- Semantic variant and size props
- WCAG AA accessibility built-in
- Consistent sizing and spacing
- Automatic focus indicators and keyboard support

---

### Form Input Migration

#### Before (Old System)

```jsx
import React, { useState } from 'react';
import { TextField } from '@/legacy-ui/TextField';

export function OldFormExample() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const handleValidate = () => {
    if (!email.includes('@')) {
      setError('Invalid email');
    }
  };

  return (
    <div className="form-group">
      <label htmlFor="email">Email</label>
      <TextField
        id="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Enter email"
        className="form-input"
      />
      {error && <span className="error-text">{error}</span>}
    </div>
  );
}
```

**Issues:**
- Manual label management
- No built-in error state styling
- Inconsistent validation messaging
- Accessibility requires extra work

#### After (New System)

```jsx
import React, { useState } from 'react';
import { Input } from '@/components';

export function NewFormExample() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const handleValidate = () => {
    if (!email.includes('@')) {
      setError('Invalid email format');
    }
  };

  return (
    <Input
      id="email"
      type="email"
      label="Email"
      value={email}
      onChange={(e) => setEmail(e.target.value)}
      placeholder="Enter email"
      error={!!error}
      errorMessage={error}
      required
      ariaDescribedBy={error ? 'email-error' : undefined}
    />
  );
}
```

**Improvements:**
- Built-in label rendering
- Automatic error state styling
- Semantic error messaging
- ARIA attributes automatically applied
- Consistent spacing and typography

---

### Card Component Migration

#### Before (Old System)

```jsx
import React from 'react';
import './OldCard.css';

export function OldCardExample() {
  return (
    <div className="card card-shadow">
      <div className="card-header">
        <h3>User Activity</h3>
      </div>
      <div className="card-body">
        <p>10 new activities this week</p>
      </div>
      <div className="card-footer">
        <button onClick={() => console.log('View details')}>
          View Details
        </button>
      </div>
    </div>
  );
}

// OldCard.css
.card {
  background: white;
  padding: 16px;
  border-radius: 4px;
  border: 1px solid #ddd;
}
.card-header {
  border-bottom: 1px solid #ddd;
  padding-bottom: 12px;
  margin-bottom: 12px;
}
.card-body {
  margin-bottom: 12px;
}
```

**Issues:**
- Manual CSS management
- Inconsistent spacing
- No variant support
- Styling scattered across files

#### After (New System)

```jsx
import React from 'react';
import { Card, Button } from '@/components';

export function NewCardExample() {
  return (
    <Card
      variant="default"
      padding="lg"
      header={<h3>User Activity</h3>}
      footer={
        <Button variant="ghost" size="small">
          View Details
        </Button>
      }
    >
      <p>10 new activities this week</p>
    </Card>
  );
}
```

**Improvements:**
- Centralized component styling
- Semantic variant system
- Consistent padding using design tokens
- Composable header/footer sections
- Better semantic HTML

---

### Table Component Migration

#### Before (Old System)

```jsx
import React, { useState } from 'react';
import './OldTable.css';

export function OldTableExample({ data }) {
  const [sortBy, setSortBy] = useState(null);
  const [sortDir, setSortDir] = useState('asc');

  const handleSort = (column) => {
    // Manual sort logic
    setSortBy(column);
    setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
  };

  return (
    <table className="data-table">
      <thead>
        <tr>
          <th onClick={() => handleSort('name')}>
            Name {sortBy === 'name' && (sortDir === 'asc' ? '↑' : '↓')}
          </th>
          <th onClick={() => handleSort('email')}>Email</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {data.map((row) => (
          <tr key={row.id}>
            <td>{row.name}</td>
            <td>{row.email}</td>
            <td>
              <button onClick={() => console.log('Edit')}>Edit</button>
              <button onClick={() => console.log('Delete')}>Delete</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// OldTable.css - Complex, inconsistent styling
```

**Issues:**
- Manual sorting implementation
- No accessibility attributes
- Styling scattered across CSS files
- Poor keyboard navigation
- No pagination support

#### After (New System)

```jsx
import React, { useState } from 'react';
import { Table, Button } from '@/components';

export function NewTableExample({ data }) {
  const [sorting, setSorting] = useState(null);

  const columns = [
    { id: 'name', header: 'Name', accessorKey: 'name' },
    { id: 'email', header: 'Email', accessorKey: 'email' },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <>
          <Button variant="ghost" size="small">
            Edit
          </Button>
          <Button variant="danger" size="small">
            Delete
          </Button>
        </>
      ),
    },
  ];

  return (
    <Table
      columns={columns}
      data={data}
      sortable
      onSort={(column, direction) => setSorting({ column, direction })}
      pagination={{ pageSize: 10, pageIndex: 0 }}
    />
  );
}
```

**Improvements:**
- Built-in sorting logic
- Semantic HTML with ARIA attributes
- Automatic keyboard navigation
- Pagination support
- Consistent styling via design tokens
- Better screen reader support

---

### Modal Component Migration

#### Before (Old System)

```jsx
import React, { useState } from 'react';
import './OldModal.css';

export function OldModalExample() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button onClick={() => setIsOpen(true)}>Open Modal</button>

      {isOpen && (
        <div className="modal-overlay" onClick={() => setIsOpen(false)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Confirm Action</h2>
              <button
                className="modal-close"
                onClick={() => setIsOpen(false)}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              Are you sure you want to delete this item?
            </div>
            <div className="modal-footer">
              <button onClick={() => setIsOpen(false)}>Cancel</button>
              <button className="btn-danger" onClick={() => {
                console.log('Delete');
                setIsOpen(false);
              }}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
```

**Issues:**
- Manual focus management (not trapped)
- No keyboard (Esc) support
- Accessibility not built-in
- Manual overlay click handling
- Inconsistent styling

#### After (New System)

```jsx
import React, { useState } from 'react';
import { Modal, Button } from '@/components';

export function NewModalExample() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>
        Open Modal
      </Button>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Confirm Action"
        isDangerous
        footer={
          <>
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                console.log('Delete');
                setIsOpen(false);
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        Are you sure you want to delete this item?
      </Modal>
    </>
  );
}
```

**Improvements:**
- Built-in focus trap
- Automatic Esc key handling
- ARIA attributes automatically set
- Semantic `isDangerous` prop
- Consistent styling
- Better accessibility

---

## Naming Conventions

### Component Naming

- **File names**: PascalCase matching component name
  ```
  Button.tsx
  Button.types.ts
  Button.module.scss
  Button.test.tsx
  Button.stories.tsx
  ```

- **Component exports**: Match file name
  ```typescript
  export function Button(props: ButtonProps) { ... }
  ```

- **Type exports**: Descriptive with `Props`, `Variant`, `Size` suffix
  ```typescript
  export interface ButtonProps { ... }
  export type ButtonVariant = 'solid' | 'outline' | ...
  export type ButtonSize = 'small' | 'medium' | 'large'
  ```

### CSS Classes (using CSS Modules)

- **Block naming**: Component name in lowercase with `v2-` prefix
  ```css
  .v2-button { ... }
  .v2-button--solid { ... }
  .v2-button--loading { ... }
  ```

- **State classes**: Lowercase with double dash separator
  ```css
  .v2-button--disabled { ... }
  .v2-button--hover { ... }
  .v2-button--focus { ... }
  ```

- **Utility classes**: Single purpose, prefixed with `u-`
  ```css
  .u-flex-center { ... }
  .u-text-truncate { ... }
  .u-sr-only { ... }
  ```

### Design Token Usage

- **Color tokens**: `${colors.primary[500]}`, `${colors.neutral[900]}`
- **Spacing tokens**: `$spacing-sm`, `$spacing-md`, `$spacing-lg`
- **Typography tokens**: `$font-size-body`, `$line-height-heading`
- **Shadow tokens**: `$shadow-elevation-1`, `$shadow-elevation-2`

---

## File Organization

### Directory Structure

```
src/
├── components/
│   ├── Button/
│   │   ├── Button.tsx              # Component implementation
│   │   ├── Button.types.ts         # Type definitions
│   │   ├── Button.module.scss      # Component styles
│   │   ├── Button.test.tsx         # Unit tests
│   │   └── Button.stories.tsx      # Storybook stories (optional)
│   ├── Input/
│   │   ├── Input.tsx
│   │   ├── Input.types.ts
│   │   ├── Input.module.scss
│   │   ├── Input.test.tsx
│   │   └── Input.stories.tsx
│   ├── Card/
│   │   ├── Card.tsx
│   │   ├── Card.types.ts
│   │   ├── Card.module.scss
│   │   ├── Card.test.tsx
│   │   └── Card.stories.tsx
│   ├── Modal/
│   │   ├── Modal.tsx
│   │   ├── Modal.types.ts
│   │   ├── Modal.module.scss
│   │   ├── Modal.test.tsx
│   │   └── Modal.stories.tsx
│   ├── Layout/
│   │   ├── AppLayout.tsx
│   │   ├── Header.tsx
│   │   ├── Sidebar.tsx
│   │   ├── Layout.types.ts
│   │   ├── Layout.module.scss
│   │   └── Layout.test.tsx
│   └── index.ts                    # Central exports
├── styles/
│   ├── tokens/
│   │   ├── colors.scss             # Color palette
│   │   ├── typography.scss         # Font sizes, weights
│   │   ├── spacing.scss            # Spacing scale
│   │   └── shadows.scss            # Shadow definitions
│   ├── global.scss                 # Global styles
│   └── utilities.scss              # Utility classes
└── hooks/
    ├── useTheme.ts                 # Theme context hook
    ├── useKeyboard.ts              # Keyboard events
    └── useFocus.ts                 # Focus management
```

### Module-Specific Organization

When migrating a module (e.g., Dashboard):

```
src/modules/Dashboard/
├── Dashboard.tsx                   # Main module component
├── hooks/
│   ├── useDashboardData.ts
│   └── useDashboardFilters.ts
├── components/                     # Module-specific components
│   ├── DashboardCard.tsx
│   └── DashboardTable.tsx
├── pages/
│   ├── Overview.tsx
│   ├── Reports.tsx
│   └── Analytics.tsx
└── styles/
    ├── Dashboard.module.scss
    └── cards.module.scss
```

---

## Troubleshooting Guide

### Issue: Styles not applying to new component

**Cause**: CSS Modules not imported or class name typo

**Solution**:
```typescript
import styles from './Button.module.scss';

export function Button(props: ButtonProps) {
  return (
    <button className={styles.v2Button}>
      {props.children}
    </button>
  );
}
```

Verify:
- CSS Module file exists and is named correctly
- Class names match exactly (case-sensitive)
- No global CSS overrides conflicting styles

---

### Issue: Button not responding to click

**Cause**: Component is disabled or loading state preventing interaction

**Solution**:
```typescript
// Check disabled and loading props
<Button
  disabled={false}        // ← Make sure this is false
  loading={false}         // ← Make sure this is false
  onClick={() => console.log('clicked')}
>
  Click Me
</Button>
```

Verify:
- `disabled={true}` intentionally set
- `loading={true}` preventing clicks (expected behavior)
- Event handler is properly bound

---

### Issue: Focus indicator not visible

**Cause**: CSS reset removing outline or incorrect z-index

**Solution**:
```scss
// Button.module.scss
.v2-button {
  &:focus {
    outline: 2px solid $primary-500;
    outline-offset: 2px;
    z-index: 1;  // Ensure visible above other elements
  }
}
```

Verify:
- Global CSS not removing all outlines (`outline: none`)
- Focus styles not hidden by overflow or transforms
- Sufficient contrast (minimum 3:1)

---

### Issue: Modal closing unexpectedly

**Cause**: Click handlers not stopping propagation

**Solution**:
```typescript
<Modal isOpen={isOpen} onClose={() => setIsOpen(false)}>
  <button
    onClick={(e) => {
      e.stopPropagation();  // ← Prevent modal from closing
      handleDelete();
    }}
  >
    Delete
  </button>
</Modal>
```

Verify:
- Child click handlers call `e.stopPropagation()`
- Backdrop click handler correctly mapped to `onClose`
- No accidental `onClick` on parent elements

---

### Issue: Accessibility violations in axe tests

**Common violations**:

1. **Missing form labels**
   ```typescript
   // ✗ Wrong
   <Input placeholder="Email" />

   // ✓ Correct
   <Input label="Email" required />
   ```

2. **Missing ARIA attributes**
   ```typescript
   // ✗ Wrong
   <button>{icons.close}</button>

   // ✓ Correct
   <button ariaLabel="Close dialog">{icons.close}</button>
   ```

3. **Insufficient color contrast**
   ```typescript
   // ✗ Wrong - custom color
   <Button style={{ color: '#CCCCCC' }}>Light Text</Button>

   // ✓ Correct - use design token
   <Button variant="ghost">Ghost Button</Button>
   ```

4. **Invalid focus order**
   - Ensure tabindex is not set to > 0 (breaks natural order)
   - Use `focusable={false}` for intentionally non-interactive elements

---

### Issue: Component not exported from index

**Cause**: New component not added to central exports

**Solution** (in `src/components/index.ts`):
```typescript
// Export component
export { Button } from './Button';

// Export types
export type { ButtonProps, ButtonVariant, ButtonSize } from './Button/Button.types';
```

Then import from central location:
```typescript
import { Button } from '@/components';  // ✓ Works
```

---

### Issue: Feature flag not working

**Cause**: Environment variable not set or incorrect format

**Solution**:
```bash
# .env.local
VITE_UI_V2_ENABLED=true        # ✓ Correct
VITE_UI_V2_ENABLED=1           # ✗ Wrong - use string 'true'
VITE_UI_V2_ENABLED=false       # ✓ Correct for disabling
```

Access in code:
```typescript
// ✓ Correct
const isEnabled = import.meta.env.VITE_UI_V2_ENABLED === 'true';

// ✗ Wrong
const isEnabled = import.meta.env.VITE_UI_V2_ENABLED;  // Returns string 'true' or undefined
```

---

### Issue: TypeScript errors on component props

**Cause**: Missing or incorrect type imports

**Solution**:
```typescript
import { Button } from '@/components';
import type { ButtonProps } from '@/components';

const MyComponent = (props: ButtonProps) => {
  return <Button {...props}>Click</Button>;
};
```

Verify:
- Using `import type` for type-only imports
- Props interface correctly exported from component
- No missing required props (marked without `?`)

---

## Best Practices

### 1. Always Use Design Tokens

```typescript
// ✗ Avoid
import styles from './Component.module.scss';
.component { color: #0047AB; margin: 16px; }

// ✓ Recommended
import styles from './Component.module.scss';
import { colors, spacing } from '@/styles/tokens';
.component { color: $primary-500; margin: $spacing-lg; }
```

### 2. Semantic Component Usage

```typescript
// ✗ Avoid mixing styles
<Button variant="outline" className="custom-danger">Delete</Button>

// ✓ Use semantic variants
<Button variant="danger">Delete</Button>
```

### 3. Accessibility First

```typescript
// ✗ Avoid inaccessible patterns
<div onClick={handleClick}>Click me</div>

// ✓ Use accessible components
<Button onClick={handleClick}>Click me</Button>
```

### 4. Responsive Design

```typescript
// ✗ Avoid hardcoded breakpoints
<Card padding={isMobile ? 'sm' : 'lg'}>...</Card>

// ✓ Use CSS media queries
// Card.module.scss
.card {
  padding: $spacing-lg;
  @media (max-width: 768px) {
    padding: $spacing-sm;
  }
}
```

### 5. Type Safety

```typescript
// ✗ Avoid any types
const handleClick = (e: any) => { ... }

// ✓ Use specific types
const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => { ... }
```

### 6. Test Coverage

```typescript
// ✗ Insufficient tests
it('renders button', () => {
  render(<Button>Click</Button>);
});

// ✓ Comprehensive tests
describe('Button', () => {
  it('renders with correct text', () => {
    render(<Button>Click</Button>);
    expect(screen.getByText('Click')).toBeInTheDocument();
  });

  it('calls onClick handler when clicked', () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Click</Button>);
    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalled();
  });

  it('is accessible with ARIA attributes', () => {
    render(<Button ariaLabel="Save">💾</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });
});
```

---

## Migration Checklist

Use this checklist when migrating a module:

- [ ] Enable feature flag for module
- [ ] Replace old component imports with new ones
- [ ] Update component props to match new API
- [ ] Verify all styles apply correctly
- [ ] Test keyboard navigation (Tab, Enter, Escape)
- [ ] Run accessibility tests (axe-core)
- [ ] Update unit tests for new components
- [ ] Test responsive behavior (mobile, tablet, desktop)
- [ ] Verify focus indicators visible
- [ ] Check for color contrast (minimum 4.5:1)
- [ ] Test form validation and error messages
- [ ] Verify modal focus trap and keyboard handling
- [ ] Update documentation/comments
- [ ] Code review by team member
- [ ] Test in production environment with feature flag
- [ ] Disable old component imports
- [ ] Remove feature flag after full rollout

---

## Support & Questions

For questions or issues:

1. **Check COMPONENT_API.md** for detailed component documentation
2. **Review design.md** for design system specifications
3. **Run axe-core** to identify accessibility issues
4. **Search existing issues** in project repository
5. **Contact design system team** with reproducible examples

