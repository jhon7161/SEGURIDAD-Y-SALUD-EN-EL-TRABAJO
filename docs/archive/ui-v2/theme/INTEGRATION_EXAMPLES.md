# Theme Context Integration Examples

This document provides practical examples of integrating the ThemeContext into various component types across the VAMOSTIO platform.

## Table of Contents

1. [Basic Components](#basic-components)
2. [Layout Components](#layout-components)
3. [Form Components](#form-components)
4. [Module-Specific Examples](#module-specific-examples)
5. [Advanced Patterns](#advanced-patterns)

---

## Basic Components

### 1. Theme Toggle Button

```tsx
import { useTheme } from '../context/ThemeContext';

export function ThemeToggle() {
  const { mode, toggleTheme, isDark } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      className="theme-toggle"
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      title={`Current theme: ${mode}`}
      style={{
        backgroundColor: 'var(--color-primary-500)',
        color: 'var(--color-text-inverse)',
        border: 'none',
        padding: '8px 16px',
        borderRadius: '6px',
        cursor: 'pointer',
      }}
    >
      {isDark ? '☀️ Light' : '🌙 Dark'}
    </button>
  );
}
```

### 2. Status Badge

```tsx
import { useTheme } from '../context/ThemeContext';

export function StatusBadge({ status }: { status: 'success' | 'warning' | 'error' }) {
  const { config } = useTheme();

  const colors = {
    success: {
      bg: config.semantic.state.successLight,
      text: config.semantic.state.success,
      border: config.semantic.state.successBorder,
    },
    warning: {
      bg: config.semantic.state.warningLight,
      text: config.semantic.state.warning,
      border: config.semantic.state.warningBorder,
    },
    error: {
      bg: config.semantic.state.errorLight,
      text: config.semantic.state.error,
      border: config.semantic.state.errorBorder,
    },
  };

  const color = colors[status];

  return (
    <span
      style={{
        backgroundColor: color.bg,
        color: color.text,
        border: `1px solid ${color.border}`,
        padding: '4px 8px',
        borderRadius: '4px',
        fontSize: '12px',
        fontWeight: '500',
      }}
    >
      {status.toUpperCase()}
    </span>
  );
}
```

### 3. Card Component

```tsx
import { useTheme } from '../context/ThemeContext';
import { ReactNode } from 'react';

interface CardProps {
  title?: string;
  children: ReactNode;
  hoverable?: boolean;
  elevated?: boolean;
}

export function Card({ title, children, hoverable = false, elevated = false }: CardProps) {
  const { config } = useTheme();

  return (
    <div
      style={{
        backgroundColor: config.semantic.background.paper,
        color: config.semantic.text.primary,
        border: `1px solid ${config.semantic.border.default}`,
        borderRadius: '8px',
        padding: '16px',
        boxShadow: elevated ? 'var(--shadow-lg)' : 'var(--shadow-md)',
        transition: 'all 200ms ease-in-out',
        cursor: hoverable ? 'pointer' : 'auto',
        ...(hoverable && {
          '&:hover': {
            boxShadow: 'var(--shadow-lg)',
            borderColor: config.semantic.border.medium,
          },
        }),
      }}
    >
      {title && (
        <h3
          style={{
            margin: '0 0 12px 0',
            color: config.semantic.text.primary,
            fontSize: '18px',
            fontWeight: '600',
          }}
        >
          {title}
        </h3>
      )}
      {children}
    </div>
  );
}
```

---

## Layout Components

### 1. Sidebar Navigation

```tsx
import { useTheme } from '../context/ThemeContext';
import { ReactNode } from 'react';

interface NavItemProps {
  label: string;
  active?: boolean;
  icon?: ReactNode;
  onClick?: () => void;
}

export function Sidebar({ children }: { children: ReactNode }) {
  const { config } = useTheme();

  return (
    <aside
      style={{
        backgroundColor: config.colors.neutral[900],
        color: config.colors.neutral[50],
        width: '256px',
        padding: '16px',
        overflowY: 'auto',
      }}
    >
      {children}
    </aside>
  );
}

export function NavItem({ label, active = false, icon, onClick }: NavItemProps) {
  const { config } = useTheme();

  return (
    <button
      onClick={onClick}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '12px',
        marginBottom: '8px',
        backgroundColor: active ? config.colors.primary[500] : 'transparent',
        color: active ? config.colors.neutral[50] : config.colors.neutral[400],
        border: 'none',
        borderRadius: '6px',
        cursor: 'pointer',
        transition: 'all 150ms ease-in-out',
        fontSize: '14px',
        fontWeight: '500',
        borderLeft: active ? `4px solid ${config.colors.primary[300]}` : 'none',
        paddingLeft: active ? '8px' : '12px',
      }}
    >
      {icon && <span>{icon}</span>}
      <span>{label}</span>
    </button>
  );
}
```

### 2. Header Component

```tsx
import { useTheme } from '../context/ThemeContext';
import { ReactNode } from 'react';

interface HeaderProps {
  title?: string;
  actions?: ReactNode;
  children?: ReactNode;
}

export function Header({ title, actions, children }: HeaderProps) {
  const { config } = useTheme();

  return (
    <header
      style={{
        backgroundColor: config.semantic.background.paper,
        borderBottom: `1px solid ${config.semantic.border.default}`,
        padding: '16px 24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      <div>
        {title && (
          <h1
            style={{
              margin: 0,
              color: config.semantic.text.primary,
              fontSize: '24px',
              fontWeight: '700',
            }}
          >
            {title}
          </h1>
        )}
        {children}
      </div>
      {actions && (
        <div
          style={{
            display: 'flex',
            gap: '12px',
            alignItems: 'center',
          }}
        >
          {actions}
        </div>
      )}
    </header>
  );
}
```

---

## Form Components

### 1. Input Field

```tsx
import { useTheme } from '../context/ThemeContext';
import { InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export function Input({ label, error, helperText, ...props }: InputProps) {
  const { config } = useTheme();

  const inputStyle = {
    width: '100%',
    padding: '8px 12px',
    fontSize: '14px',
    border: `1px solid ${error ? config.semantic.state.errorBorder : config.semantic.border.default}`,
    borderRadius: '6px',
    backgroundColor: error ? config.semantic.state.errorLight : config.semantic.background.interactive,
    color: config.semantic.text.primary,
    transition: 'border-color 150ms ease-in-out',
    '&:focus': {
      outline: 'none',
      borderColor: config.semantic.border.focus,
      boxShadow: `0 0 0 3px ${config.semantic.border.focus}20`,
    },
  };

  return (
    <div style={{ marginBottom: '12px' }}>
      {label && (
        <label
          style={{
            display: 'block',
            marginBottom: '6px',
            color: config.semantic.text.primary,
            fontSize: '14px',
            fontWeight: '500',
          }}
        >
          {label}
        </label>
      )}
      <input
        {...props}
        style={inputStyle as any}
      />
      {error && (
        <p
          style={{
            margin: '4px 0 0 0',
            color: config.semantic.state.error,
            fontSize: '12px',
          }}
        >
          ❌ {error}
        </p>
      )}
      {helperText && !error && (
        <p
          style={{
            margin: '4px 0 0 0',
            color: config.semantic.text.tertiary,
            fontSize: '12px',
          }}
        >
          {helperText}
        </p>
      )}
    </div>
  );
}
```

### 2. Button Component

```tsx
import { useTheme } from '../context/ThemeContext';
import { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type ButtonSize = 'small' | 'medium' | 'large';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'medium',
  icon,
  loading = false,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const { config } = useTheme();

  const sizeStyles = {
    small: { padding: '6px 12px', fontSize: '12px', height: '32px' },
    medium: { padding: '8px 16px', fontSize: '14px', height: '40px' },
    large: { padding: '12px 24px', fontSize: '16px', height: '48px' },
  };

  const variantStyles = {
    primary: {
      backgroundColor: config.semantic.interactive.primary,
      color: config.semantic.text.inverse,
      border: 'none',
      '&:hover': {
        backgroundColor: config.semantic.interactive.primaryHover,
      },
      '&:active': {
        backgroundColor: config.semantic.interactive.primaryActive,
      },
      '&:disabled': {
        backgroundColor: config.semantic.interactive.primaryDisabled,
        color: config.semantic.text.disabled,
      },
    },
    secondary: {
      backgroundColor: config.semantic.interactive.secondary,
      color: config.semantic.text.inverse,
      border: 'none',
      '&:hover': {
        backgroundColor: config.semantic.interactive.secondaryHover,
      },
    },
    danger: {
      backgroundColor: config.semantic.state.error,
      color: config.semantic.text.inverse,
      border: 'none',
      '&:hover': {
        backgroundColor: config.semantic.state.error,
        opacity: 0.9,
      },
    },
    ghost: {
      backgroundColor: 'transparent',
      color: config.semantic.interactive.primary,
      border: `1px solid ${config.semantic.border.default}`,
      '&:hover': {
        backgroundColor: config.semantic.interactive.ghostHover,
      },
    },
  };

  return (
    <button
      {...props}
      disabled={disabled || loading}
      style={{
        ...sizeStyles[size],
        ...variantStyles[variant],
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        borderRadius: '6px',
        cursor: disabled || loading ? 'not-allowed' : 'pointer',
        transition: 'all 150ms ease-in-out',
        fontWeight: '500',
        ...(props.style as any),
      }}
    >
      {loading && <span>⏳</span>}
      {icon && !loading && icon}
      {children}
    </button>
  );
}
```

---

## Module-Specific Examples

### 1. SST Module - Risk Matrix Card

```tsx
import { useTheme } from '../context/ThemeContext';

interface RiskLevel {
  level: 'bajo' | 'medio' | 'alto' | 'crítico';
  probability: number;
  impact: number;
}

export function RiskMatrixCard({ risk }: { risk: RiskLevel }) {
  const { config } = useTheme();

  const riskColors = {
    bajo: config.colors.success[500],
    medio: config.colors.warning[500],
    alto: config.colors.danger[500],
    crítico: config.colors.danger[700],
  };

  return (
    <div
      style={{
        backgroundColor: config.semantic.background.paper,
        border: `2px solid ${riskColors[risk.level]}`,
        borderRadius: '8px',
        padding: '16px',
        color: config.semantic.text.primary,
      }}
    >
      <h4 style={{ margin: '0 0 8px 0' }}>Risk Level: {risk.level}</h4>
      <p style={{ margin: 0, color: config.semantic.text.secondary }}>
        Probability: {risk.probability}% | Impact: {risk.impact}%
      </p>
    </div>
  );
}
```

### 2. Nomina Module - Salary Summary

```tsx
import { useTheme } from '../context/ThemeContext';

export function SalarySummary({ gross, deductions, net }: Record<string, number>) {
  const { config } = useTheme();

  const summaryRows = [
    { label: 'Gross Salary', value: gross, color: config.colors.success[500] },
    { label: 'Deductions', value: -deductions, color: config.colors.danger[500] },
    { label: 'Net Salary', value: net, color: config.colors.primary[500] },
  ];

  return (
    <div style={{ backgroundColor: config.semantic.background.paper, borderRadius: '8px', overflow: 'hidden' }}>
      {summaryRows.map((row) => (
        <div
          key={row.label}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            padding: '12px 16px',
            borderBottom: `1px solid ${config.semantic.border.default}`,
            color: config.semantic.text.primary,
          }}
        >
          <span>{row.label}</span>
          <span style={{ color: row.color, fontWeight: '600' }}>
            ${row.value.toFixed(2)}
          </span>
        </div>
      ))}
    </div>
  );
}
```

### 3. Turnos Module - Shift Status Indicator

```tsx
import { useTheme } from '../context/ThemeContext';

type ShiftStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

interface ShiftIndicatorProps {
  status: ShiftStatus;
  date: string;
}

export function ShiftStatusIndicator({ status, date }: ShiftIndicatorProps) {
  const { config } = useTheme();

  const statusConfig = {
    pending: {
      icon: '⏳',
      color: config.colors.warning[500],
      label: 'Pending',
    },
    confirmed: {
      icon: '✅',
      color: config.colors.success[500],
      label: 'Confirmed',
    },
    completed: {
      icon: '✔️',
      color: config.colors.primary[500],
      label: 'Completed',
    },
    cancelled: {
      icon: '❌',
      color: config.colors.danger[500],
      label: 'Cancelled',
    },
  };

  const config_status = statusConfig[status];

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '8px 12px',
        backgroundColor: config.semantic.background.interactive,
        borderLeft: `4px solid ${config_status.color}`,
        borderRadius: '4px',
      }}
    >
      <span style={{ fontSize: '18px' }}>{config_status.icon}</span>
      <div>
        <p style={{ margin: 0, color: config_status.color, fontWeight: '600', fontSize: '14px' }}>
          {config_status.label}
        </p>
        <p style={{ margin: 0, color: config.semantic.text.tertiary, fontSize: '12px' }}>
          {date}
        </p>
      </div>
    </div>
  );
}
```

---

## Advanced Patterns

### 1. Conditional Rendering Based on Theme

```tsx
import { useTheme } from '../context/ThemeContext';

export function AdaptiveLayout() {
  const { isDark } = useTheme();

  if (isDark) {
    return (
      <div style={{ backgroundColor: '#0a0a0a', color: '#f5f5f5' }}>
        Dark mode layout with optimized contrast
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: '#fafafa', color: '#171717' }}>
      Light mode layout
    </div>
  );
}
```

### 2. Dynamic Style Generation

```tsx
import { useTheme } from '../context/ThemeContext';

export function createComponentStyles() {
  const { config } = useTheme();

  return {
    container: {
      backgroundColor: config.semantic.background.paper,
      color: config.semantic.text.primary,
      padding: '16px',
    },
    header: {
      borderBottom: `1px solid ${config.semantic.border.default}`,
      paddingBottom: '12px',
      marginBottom: '12px',
    },
    button: {
      backgroundColor: config.semantic.interactive.primary,
      color: config.semantic.text.inverse,
    },
  };
}

export function DynamicComponent() {
  const { config } = useTheme();
  const styles = createComponentStyles();

  return <div style={styles.container}>Styled content</div>;
}
```

### 3. Custom Theme Color Utilities

```tsx
import { useTheme } from '../context/ThemeContext';

export function useThemeColors() {
  const { config, isDark } = useTheme();

  return {
    primary: config.colors.primary[500],
    primaryLight: config.colors.primary[100],
    primaryDark: config.colors.primary[700],
    
    textPrimary: config.semantic.text.primary,
    textSecondary: config.semantic.text.secondary,
    
    bgPaper: config.semantic.background.paper,
    bgDefault: config.semantic.background.default,
    
    borderDefault: config.semantic.border.default,
    borderFocus: config.semantic.border.focus,
    
    success: config.semantic.state.success,
    error: config.semantic.state.error,
    warning: config.semantic.state.warning,
    info: config.semantic.state.info,
    
    isDark,
  };
}
```

---

## Summary

These examples demonstrate:
- ✅ Basic component integration with ThemeContext
- ✅ Layout component theming
- ✅ Form component accessibility and styling
- ✅ Module-specific theme applications
- ✅ Advanced patterns for complex scenarios

For more information, see [THEME_CONTEXT_GUIDE.md](./THEME_CONTEXT_GUIDE.md).
