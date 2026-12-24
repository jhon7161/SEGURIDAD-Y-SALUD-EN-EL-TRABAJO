/**
 * Button Component - WCAG AA Accessible
 * 
 * Accessible, responsive button component with multiple variants and sizes.
 * 
 * Features:
 * - Minimum 44x44px touch target (meets WCAG 2.5.5)
 * - Full keyboard navigation support
 * - Visible focus indicator (3:1 contrast ratio)
 * - Loading and disabled states
 * - Four visual variants with semantic color usage
 * - Responsive sizing
 * 
 * @component
 * @example
 * // Primary solid button
 * <Button variant="solid" size="medium">Click me</Button>
 * 
 * @example
 * // Icon button with accessible label
 * <Button ariaLabel="Delete item" variant="danger" icon={<DeleteIcon />} />
 * 
 * @example
 * // Full-width button in loading state
 * <Button fullWidth loading>Processing...</Button>
 */

import React, { forwardRef } from 'react';
import styles from './Button.module.css';
import type { ButtonProps } from './Button.types';

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'solid',
      size = 'medium',
      disabled = false,
      loading = false,
      fullWidth = false,
      icon,
      iconPosition = 'left',
      onClick,
      children,
      type = 'button',
      ariaLabel,
      className = '',
      style,
      ariaDescribedBy,
      ...rest
    },
    ref
  ) => {
    // Build class name list
    const buttonClasses = [
      styles.button,
      styles[variant],
      styles[size],
      fullWidth && styles.fullWidth,
      loading && styles.loading,
      disabled && styles.disabled,
      iconPosition === 'right' && styles.iconRight,
      className,
    ]
      .filter(Boolean)
      .join(' ');

    /**
     * Handle click events
     * Prevents execution if button is disabled or loading
     */
    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (!disabled && !loading && onClick) {
        onClick(e);
      }
    };

    /**
     * Handle keyboard events (optional but recommended for secondary buttons)
     * Enter and Space should trigger the button
     */
    const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if ((e.key === 'Enter' || e.key === ' ') && !disabled && !loading) {
        e.preventDefault();
        onClick?.(e as unknown as React.MouseEvent<HTMLButtonElement>);
      }
    };

    return (
      <button
        ref={ref}
        type={type}
        className={buttonClasses}
        disabled={disabled || loading}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        aria-label={ariaLabel}
        aria-busy={loading}
        aria-disabled={disabled || loading}
        aria-describedby={ariaDescribedBy}
        style={style}
        {...rest}
      >
        {/* Loading spinner - hidden from screen readers */}
        {loading && (
          <span 
            className={styles.spinner} 
            aria-hidden="true"
            role="status"
          />
        )}
        
        {/* Icon container */}
        {icon && (
          <span className={styles.icon} aria-hidden="true">
            {icon}
          </span>
        )}
        
        {/* Button text content */}
        <span className={styles.text}>
          {children}
        </span>
      </button>
    );
  }
);

// Display name for debugging and testing
Button.displayName = 'Button';

export default Button;
