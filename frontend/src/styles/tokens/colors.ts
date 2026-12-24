/**
 * Design System - Color Tokens V2
 * WCAG AA Compliance validated
 * Modern, professional palette with expanded range
 */

export const colorTokens = {
  // Primary (Brand) - Professional Blue
  primary: {
    50: '#eff6ff',
    100: '#dbeafe',
    200: '#bfdbfe',
    300: '#93c5fd',
    400: '#60a5fa',
    500: '#3b82f6',  // Main brand color
    600: '#2563eb',
    700: '#1d4ed8',
    800: '#1e40af',
    900: '#1e3a8a',
  },
  
  // Secondary - Teal/Cyan for accents
  secondary: {
    50: '#ecfeff',
    100: '#cffafe',
    200: '#a5f3fc',
    300: '#67e8f9',
    400: '#22d3ee',
    500: '#06b6d4',  // Main secondary
    600: '#0891b2',
    700: '#0e7490',
    800: '#155e75',
    900: '#164e63',
  },
  
  // Success - Green
  success: {
    50: '#f0fdf4',
    100: '#dcfce7',
    200: '#bbf7d0',
    300: '#86efac',
    400: '#4ade80',
    500: '#22c55e',  // Main success
    600: '#16a34a',
    700: '#15803d',
    800: '#166534',
    900: '#14532d',
  },
  
  // Warning - Amber/Yellow
  warning: {
    50: '#fffbeb',
    100: '#fef3c7',
    200: '#fde68a',
    300: '#fcd34d',
    400: '#fbbf24',
    500: '#f59e0b',  // Main warning
    600: '#d97706',
    700: '#b45309',
    800: '#92400e',
    900: '#78350f',
  },
  
  // Danger/Error - Red
  danger: {
    50: '#fef2f2',
    100: '#fee2e2',
    200: '#fecaca',
    300: '#fca5a5',
    400: '#f87171',
    500: '#ef4444',  // Main danger
    600: '#dc2626',
    700: '#b91c1c',
    800: '#991b1b',
    900: '#7f1d1d',
  },
  
  // Info - Sky Blue
  info: {
    50: '#f0f9ff',
    100: '#e0f2fe',
    200: '#bae6fd',
    300: '#7dd3fc',
    400: '#38bdf8',
    500: '#0ea5e9',  // Main info
    600: '#0284c7',
    700: '#0369a1',
    800: '#075985',
    900: '#0c4a6e',
  },
  
  // Neutral/Gray - Warmer tone
  neutral: {
    50: '#fafafa',
    100: '#f5f5f5',
    200: '#e5e5e5',
    300: '#d4d4d4',
    400: '#a3a3a3',
    500: '#737373',
    600: '#525252',
    700: '#404040',
    800: '#262626',
    900: '#171717',
    950: '#0a0a0a',
  },
  
  // SST Specific (for safety/health modules)
  sst: {
    50: '#fff7ed',
    100: '#ffedd5',
    500: '#f97316',  // Orange for safety
    600: '#ea580c',
    700: '#c2410c',
  },
} as const;

export const semanticColorMap = {
  text: {
    primary: colorTokens.neutral[900],
    secondary: colorTokens.neutral[600],
    tertiary: colorTokens.neutral[500],
    disabled: colorTokens.neutral[400],
    light: colorTokens.neutral[50],
    inverse: '#ffffff',
  },
  
  background: {
    default: colorTokens.neutral[50],
    paper: '#ffffff',
    elevated: '#ffffff',
    secondary: colorTokens.neutral[100],
    tertiary: colorTokens.neutral[200],
    interactive: colorTokens.primary[50],
    hover: colorTokens.neutral[100],
  },
  
  border: {
    light: colorTokens.neutral[200],
    default: colorTokens.neutral[300],
    medium: colorTokens.neutral[400],
    strong: colorTokens.neutral[600],
    focus: colorTokens.primary[500],
  },
  
  interactive: {
    primary: colorTokens.primary[500],
    primaryHover: colorTokens.primary[600],
    primaryActive: colorTokens.primary[700],
    primaryDisabled: colorTokens.neutral[300],
    
    secondary: colorTokens.secondary[500],
    secondaryHover: colorTokens.secondary[600],
    secondaryActive: colorTokens.secondary[700],
    
    ghost: 'transparent',
    ghostHover: colorTokens.neutral[100],
    ghostActive: colorTokens.neutral[200],
  },
  
  state: {
    success: colorTokens.success[500],
    successLight: colorTokens.success[50],
    successBorder: colorTokens.success[300],
    
    warning: colorTokens.warning[500],
    warningLight: colorTokens.warning[50],
    warningBorder: colorTokens.warning[300],
    
    error: colorTokens.danger[500],
    errorLight: colorTokens.danger[50],
    errorBorder: colorTokens.danger[300],
    
    info: colorTokens.info[500],
    infoLight: colorTokens.info[50],
    infoBorder: colorTokens.info[300],
  },
  
  // Module-specific colors
  modules: {
    sst: colorTokens.sst[500],
    sstLight: colorTokens.sst[50],
    sstBorder: colorTokens.sst[600],
  },
} as const;

// CSS Custom Properties Export
export const cssVariables = `
  /* Primary Colors - Full Scale */
  --color-primary-50: ${colorTokens.primary[50]};
  --color-primary-100: ${colorTokens.primary[100]};
  --color-primary-200: ${colorTokens.primary[200]};
  --color-primary-300: ${colorTokens.primary[300]};
  --color-primary-500: ${colorTokens.primary[500]};
  --color-primary-600: ${colorTokens.primary[600]};
  --color-primary-700: ${colorTokens.primary[700]};
  --color-primary-800: ${colorTokens.primary[800]};
  
  /* Danger Colors */
  --color-danger-300: ${colorTokens.danger[300]};
  --color-danger-600: ${colorTokens.danger[600]};
  --color-danger-700: ${colorTokens.danger[700]};
  --color-danger-800: ${colorTokens.danger[800]};
  
  /* Text Colors */
  --color-text-primary: ${semanticColorMap.text.primary};
  --color-text-secondary: ${semanticColorMap.text.secondary};
  --color-text-tertiary: ${semanticColorMap.text.tertiary};
  --color-text-disabled: ${semanticColorMap.text.disabled};
  --color-text-inverse: ${semanticColorMap.text.inverse};
  
  /* Background Colors */
  --color-bg-default: ${semanticColorMap.background.default};
  --color-bg-paper: ${semanticColorMap.background.paper};
  --color-bg-elevated: ${semanticColorMap.background.elevated};
  
  /* Border Colors */
  --color-border-default: ${semanticColorMap.border.default};
  --color-border-light: ${semanticColorMap.border.light};
  --color-border-strong: ${semanticColorMap.border.strong};
  --color-border-medium: ${semanticColorMap.border.medium};
  --color-border-focus: ${semanticColorMap.border.focus};
  
  /* Focus Ring */
  --color-focus-ring: ${colorTokens.primary[300]};
  
  /* Surface States */
  --color-surface-disabled: ${colorTokens.neutral[100]};
  
  /* State Colors */
  --color-success: ${semanticColorMap.state.success};
  --color-warning: ${semanticColorMap.state.warning};
  --color-error: ${semanticColorMap.state.error};
  --color-info: ${semanticColorMap.state.info};
`;

export default colorTokens;
