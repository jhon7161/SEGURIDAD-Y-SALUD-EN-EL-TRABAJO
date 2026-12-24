/**
 * Button Component Type Definitions
 * WCAG AA Compliant with Full Accessibility Support
 */

import type { ReactNode, CSSProperties, HTMLAttributes, ForwardedRef } from 'react';

/**
 * Button visual variants
 * @type {('solid' | 'outline' | 'ghost' | 'danger')}
 * solid - Primary action, filled background (default)
 * outline - Secondary action, border only
 * ghost - Tertiary action, minimal styling
 * danger - Destructive action, red background
 */
export type ButtonVariant = 'solid' | 'outline' | 'ghost' | 'danger';

/**
 * Button size variants
 * @type {('small' | 'medium' | 'large')}
 * small - 36px height, compact padding
 * medium - 44px height, standard button size (default)
 * large - 52px height, prominent button
 */
export type ButtonSize = 'small' | 'medium' | 'large';

/**
 * Standard HTML button types
 */
export type ButtonType = 'button' | 'submit' | 'reset';

/**
 * Icon position relative to button text
 */
export type IconPosition = 'left' | 'right';

/**
 * Button component props
 * Provides comprehensive accessibility support with WCAG AA compliance
 */
export interface ButtonProps extends HTMLAttributes<HTMLButtonElement> {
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
