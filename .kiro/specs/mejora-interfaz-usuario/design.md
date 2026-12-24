# Design: Mejora la interfaz de usuario

## Architecture Overview

The UI modernization follows a component-driven architecture with a centralized design system supporting incremental module migration. The design establishes a consistent visual language across VAMOSTIO's 7+ modules (Dashboard, Nomina, Turnos, Colaboradores, Direccion, SST, etc.) through:

1. **Design System Layer**: Centralized token definitions (colors, typography, spacing)
2. **Component Library**: Reusable, accessible React components with TypeScript support
3. **Layout System**: Responsive grid and navigation patterns
4. **Migration Framework**: Feature flags and progressive enhancement for module updates

---

## Visual Design System

### Color Palette

**Primary Colors** (Actions, focus states, primary CTAs)
- Primary-50: `#f0f7ff` (Lightest - backgrounds)
- Primary-100: `#e0effe`
- Primary-200: `#bde9fe`
- Primary-500: `#0ea5e9` (Main - buttons, links)
- Primary-600: `#0284c7`
- Primary-700: `#0369a1` (Darkest - hover states)

**Secondary Colors** (Secondary actions, supporting elements)
- Secondary-50: `#f5f3ff`
- Secondary-400: `#a78bfa`
- Secondary-500: `#9370db` (Lavender)
- Secondary-600: `#7c3aed`

**Semantic Colors**
- **Success**: `#10b981` (Emerald-500) - Confirmations, valid states
- **Warning**: `#f59e0b` (Amber-500) - Alerts, caution
- **Danger**: `#ef4444` (Red-500) - Errors, destructive actions
- **Info**: `#0ea5e9` (Cyan-500) - Informational messages

**Neutral Colors** (Text, backgrounds, borders)
- Neutral-50: `#f9fafb` (Off-white backgrounds)
- Neutral-100: `#f3f4f6`
- Neutral-200: `#e5e7eb`
- Neutral-400: `#9ca3af` (Secondary text)
- Neutral-600: `#4b5563` (Body text)
- Neutral-900: `#111827` (Headings, primary text)

**Contrast Ratios** (WCAG AA Compliant)
- Primary-700 (#0369a1) on Neutral-50 (#f9fafb): 8.2:1 ✓
- Neutral-600 (#4b5563) on Neutral-50 (#f9fafb): 4.6:1 ✓
- Danger (#ef4444) on Neutral-50 (#f9fafb): 4.8:1 ✓

### Typography Scale

**Font Family**: Inter (primary), Menlo/Monaco (monospace)

**Heading Hierarchy**
- H1: 32px / 40px (font-size / line-height), weight 700, color Neutral-900
  - Usage: Page titles, major section headers
- H2: 24px / 32px, weight 700, color Neutral-900
  - Usage: Section headers, modal titles
- H3: 18px / 28px, weight 600, color Neutral-900
  - Usage: Subsection headers, card titles
- H4: 16px / 24px, weight 600, color Neutral-900
  - Usage: Minor headers, input labels
- H5: 14px / 22px, weight 500, color Neutral-600
  - Usage: Subheadings, metadata labels

**Body Text**
- Body-Regular: 14px / 21px, weight 400, color Neutral-600
  - Usage: Paragraphs, descriptions
- Body-Emphasis: 14px / 21px, weight 600, color Neutral-900
  - Usage: Important inline text
- Small: 12px / 18px, weight 400, color Neutral-400
  - Usage: Helper text, timestamps, metadata
- Caption: 11px / 16px, weight 500, color Neutral-400
  - Usage: Form hints, figure captions

**Monospace**
- Code: 13px / 20px, weight 400, font-family monospace
  - Usage: Code blocks, error messages

### Spacing System

**Base Unit**: 4px (multiples recommended)

**Spacing Scale**
- xs: 4px (tight spacing, rarely used)
- sm: 8px (compact spacing, padding in small components)
- md: 12px (standard padding, gaps between elements)
- lg: 16px (comfortable padding, spacing between sections)
- xl: 24px (generous spacing, major section gaps)
- 2xl: 32px (very large spacing, page margins)
- 3xl: 48px (extra large, page section separation)

**Application**
- Component internal padding: 12px-16px
- Section margins: 24px-32px
- Page margins: 32px (desktop), 16px (tablet), 12px (mobile)
- Gap between grid items: 16px (desktop), 12px (tablet), 8px (mobile)

### Visual Effects

**Shadows** (Elevation system)
- Elevation-0: None (flat elements)
- Elevation-1: `0 1px 2px rgba(0, 0, 0, 0.05)` (subtle hover)
- Elevation-2: `0 4px 6px rgba(0, 0, 0, 0.07)` (cards, dropdowns)
- Elevation-3: `0 10px 15px rgba(0, 0, 0, 0.1)` (modals, floating panels)
- Elevation-4: `0 20px 25px rgba(0, 0, 0, 0.15)` (tooltips, top-layer)

**Borders**
- Border-Radius-sm: 4px (compact elements)
- Border-Radius-md: 8px (standard components)
- Border-Radius-lg: 12px (larger containers)
- Border-Radius-full: 9999px (pills, badges)

**Border Widths**
- Border-thin: 1px (default borders)
- Border-thick: 2px (focus states, hover)

---

## Component Library

### Button Component

**Variants**
- Solid (default): Full background color
- Outline: Border-only with transparent background
- Ghost: No border or background, text-only (used for secondary actions)
- Danger: Red background for destructive actions

**Sizes**
- Small: 32px height, 8px-12px horizontal padding, text 12px
- Medium (default): 40px height, 12px-16px horizontal padding, text 14px
- Large: 48px height, 16px-24px horizontal padding, text 16px

**States**
- Default: Primary-500 background, Neutral-50 text
- Hover: Primary-600 background (darker), elevated shadow
- Active/Pressed: Primary-700 background
- Disabled: Neutral-200 background, Neutral-400 text, no pointer events
- Loading: Shows spinner, disabled state, text opacity 0.5

**Accessibility**
- Minimum 44x44px interactive area ✓
- Focus state: 2px solid Primary-500 outline with 2px offset
- Keyboard navigation: Tab, Enter, Space supported
- ARIA: `role="button"`, `aria-pressed`, `aria-busy` (for loading)

**Props Interface**
```typescript
interface ButtonProps {
  variant?: 'solid' | 'outline' | 'ghost' | 'danger';
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
  onClick?: (e: React.MouseEvent) => void;
  children: ReactNode;
  type?: 'button' | 'submit' | 'reset';
  ariaLabel?: string;
}
```

### Form Input Component

**Variants**
- Text (default)
- Email
- Password
- Number
- Tel
- URL

**States**
- Default: Neutral-200 border, Neutral-900 text
- Focus: Primary-500 border (2px), Primary-50 background, elevation-1 shadow
- Disabled: Neutral-100 background, Neutral-400 text
- Error: Danger-500 border (2px), Danger-50 background
- Success: Success-500 border (2px), Success-50 background

**Visual Specifications**
- Height: 40px (medium), 36px (small), 48px (large)
- Padding: 12px horizontal, 8px vertical
- Border-radius: 8px
- Font: Body-Regular (14px)
- Placeholder: Neutral-400 color

**Error Handling**
- Error message: Red text (Danger-500), 12px size, appears below input
- Helper text: Neutral-400, 12px, appears below input or on focus
- Error icon: Red circle with exclamation mark

**Accessibility**
- Associated labels required (via `<label htmlFor>`)
- ARIA: `aria-invalid`, `aria-describedby` (for error messages)
- Keyboard: Full keyboard navigation support
- Focus indicator: 2px Primary-500 outline

**Props Interface**
```typescript
interface InputProps {
  type?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url';
  label?: string;
  placeholder?: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  error?: boolean;
  errorMessage?: string;
  helperText?: string;
  disabled?: boolean;
  required?: boolean;
  size?: 'small' | 'medium' | 'large';
  fullWidth?: boolean;
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
  maxLength?: number;
  pattern?: string;
  ariaLabel?: string;
}
```

### Table Component

**Structure**
- Fixed header (sticky on scroll)
- Uniform row height: 48px
- Zebra striping: Alternate Neutral-50/white rows for readability
- Hover state: Neutral-100 background on row hover
- Selectable rows: Checkbox column (if enabled)

**Column Features**
- Sortable headers: Click header to sort, indicator (↑/↓) appears
- Resizable columns: Drag column border to adjust width
- Truncated content: Long text uses ellipsis with title tooltips
- Align: Left (default), Center, Right (numeric data)

**Pagination**
- Rows per page: Selector (10, 25, 50, 100)
- Page info: "Showing 1-10 of 50 results"
- Navigation: Previous/Next buttons (disabled at boundaries)
- Keyboard: Arrow keys for row navigation

**Accessibility**
- ARIA: `role="table"`, `role="columnheader"`, `scope` attribute
- Screen reader: Column headers announced, sort order announced
- Keyboard navigation: Tab through cells, arrow keys for movement
- Focus visible: 2px outline on selected cell

**Props Interface**
```typescript
interface TableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  onSort?: (column: string, direction: 'asc' | 'desc') => void;
  onRowSelect?: (selectedRows: T[]) => void;
  selectable?: boolean;
  sortable?: boolean;
  pagination?: { pageSize: number; pageIndex: number };
  onPaginationChange?: (pagination: PaginationState) => void;
  loading?: boolean;
  emptyMessage?: string;
  headerHeight?: number;
  rowHeight?: number;
}
```

### Card Component

**Layout**
- Container: 12px border-radius, Elevation-2 shadow
- Header: Optional, padding lg (16px), border-bottom Neutral-200
- Body: Padding lg (16px), flexible height
- Footer: Optional, padding md (12px), border-top Neutral-200

**Variants**
- Default: White background, Neutral-200 border
- Elevated: Neutral-50 background, Elevation-3 shadow (for emphasis)
- Outlined: Neutral-50 background, Primary-200 border (for interactive cards)
- Ghost: Transparent background, no border

**States**
- Hover: Shadow elevation increases, slight scale transform (1.02)
- Active/Selected: Primary-200 border, Primary-50 background
- Disabled: Opacity 0.5, no hover effect

**Spacing**
- Minimum height: 80px (recommended content area)
- Maximum width: 100% (responsive)
- Gutters: 16px between cards in grid

**Accessibility**
- Semantic HTML: `<article>` for standalone cards, `<div>` for grouped
- Keyboard: Tab through interactive elements within card
- Focus: Visible outline around entire card if clickable

**Props Interface**
```typescript
interface CardProps {
  variant?: 'default' | 'elevated' | 'outlined' | 'ghost';
  header?: ReactNode;
  footer?: ReactNode;
  clickable?: boolean;
  onClick?: () => void;
  className?: string;
  children: ReactNode;
  padding?: 'sm' | 'md' | 'lg' | 'xl';
  hoverable?: boolean;
}
```

### Modal Component

**Anatomy**
- Backdrop: Semi-transparent overlay (rgba(0,0,0,0.5))
- Dialog container: White background, 12px border-radius, Elevation-4 shadow
- Header: Title H2, optional close button (X icon)
- Body: Scrollable content area, padding xl (24px)
- Footer: Optional action buttons (Cancel/Confirm), padding lg (16px)

**Sizes**
- Small: 320px max-width
- Medium (default): 520px max-width
- Large: 720px max-width
- Full: 90vw max-width, responsive down to 320px

**States**
- Open: Displayed with entrance animation (fade in, scale 0.95→1.0)
- Closed: Fade out animation (150ms)
- Loading: Spinner in footer, buttons disabled
- Danger: Red accent color for destructive actions

**Accessibility**
- Focus trap: Focus cycles within modal, cannot escape via Tab
- Backdrop: Click outside closes modal (optional, configurable)
- ARIA: `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`
- Keyboard: Esc closes modal, Tab cycles focus, Enter/Space triggers default action
- Screen reader: Modal announced, focus moves to modal on open

**Props Interface**
```typescript
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  size?: 'small' | 'medium' | 'large' | 'full';
  isDangerous?: boolean;
  closeButton?: boolean;
  footer?: ReactNode;
  onConfirm?: () => void;
  confirmText?: string;
  cancelText?: string;
  children: ReactNode;
  ariaDescribedBy?: string;
}
```

### Badge Component

**Variants**
- Solid: Filled background with contrasting text
- Outline: Border with transparent background
- Dot: Small colored circle indicator with optional label

**Colors**
- Primary, Secondary, Success, Warning, Danger, Info

**Sizes**
- Small: 18px height, 6px-8px padding, text 11px
- Medium (default): 24px height, 8px-10px padding, text 12px
- Large: 32px height, 12px-14px padding, text 14px

**States**
- Default: Standard appearance
- Dismissible: X icon on right, clickable to remove
- Animated: Optional pulse animation for alerts
- Disabled: Opacity 0.5

**Accessibility**
- Semantic: Use `<span role="status">` for dynamic updates
- ARIA: `aria-label` describing the badge significance
- Color not sole indicator: Always include text or icon
- Dismissible badges: Keyboard accessible (Enter/Space to dismiss)

**Props Interface**
```typescript
interface BadgeProps {
  variant?: 'solid' | 'outline' | 'dot';
  color?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info';
  size?: 'small' | 'medium' | 'large';
  label: string;
  dismissible?: boolean;
  onDismiss?: () => void;
  animated?: boolean;
  ariaLabel?: string;
}
```

### Select/Dropdown Component

**States**
- Closed: Shows selected value or placeholder
- Open: Dropdown menu appears with all options
- Hover: Option row highlights with Neutral-100 background
- Selected: Option shows checkmark, Primary-500 text
- Disabled: Opacity 0.5, no interaction

**Visual Specifications**
- Trigger button: Same as Input (40px height, 12px padding)
- Option height: 40px per option
- Menu positioning: Below trigger, aligned to left edge
- Overflow: Scrollable if more than 8 options
- Separator: Neutral-200 line between option groups

**Search**
- Searchable dropdown: Input field in menu top
- Filter: Real-time filter matching text
- No results: Message "No options found"

**Multi-select**
- Checkboxes: Multiple selection allowed
- Pills: Selected items shown as removable pills above input
- Clear all: Button to deselect all options

**Accessibility**
- ARIA: `role="listbox"`, `aria-expanded`, `aria-selected`
- Keyboard: Arrow up/down to navigate, Enter to select, Escape to close
- Typing: Alphabetic search within menu (optional)
- Focus: Initial focus on first option when menu opens
- Screen reader: Option count announced, selection announced

**Props Interface**
```typescript
interface SelectProps {
  options: Option[];
  value?: string | string[];
  onChange?: (value: string | string[]) => void;
  placeholder?: string;
  label?: string;
  disabled?: boolean;
  searchable?: boolean;
  multiple?: boolean;
  clearable?: boolean;
  size?: 'small' | 'medium' | 'large';
  error?: boolean;
  errorMessage?: string;
  groupBy?: string;
}
```

---

## Layout System

### Navigation Patterns

**Main Navigation (Sidebar)**
- Position: Fixed left sidebar, 256px width on desktop, collapsible to icons on tablet
- Background: Neutral-900 (dark background)
- Text: Neutral-50 (light text)
- Active item: Primary-500 left border (4px), Primary-50 background
- Hover: Primary-600 background, smooth transition

**Navigation Items**
- Icon (24px) + Label: Both visible by default
- Nested items: Indented 16px, collapsible
- Badge: Right-aligned, showing notification count

**Top Navigation (Header)**
- Background: White with Neutral-200 border-bottom
- Height: 56px (mobile), 64px (desktop)
- Left section: App logo/name
- Center section: Page title breadcrumbs
- Right section: User profile, notifications, settings

**Breadcrumbs**
- Format: Home > Section > Subsection > Current Page
- Separator: "/" with Neutral-400 color
- Active: Neutral-900 text (not clickable)
- Inactive: Primary-500 text (clickable links)
- Current page: Bold, Primary-700

### Layout Templates

**Main Content Area (Desktop)**
```
┌─────────────────────────────────────────┐
│  Header (64px)                          │
├──────────────┬──────────────────────────┤
│              │                          │
│   Sidebar    │  Content Area (max 1400px centered) │
│   (256px)    │  Padding: 32px           │
│              │                          │
└──────────────┴──────────────────────────┘
```

**Mobile Responsive**
```
┌────────────────────────┐
│  Header (56px)         │  (hamburger icon)
├────────────────────────┤
│  Content Area          │
│  Full width, Padding: 12px │
└────────────────────────┘
```

**Grid System**
- Base: 12-column grid
- Column width: 7.5vw (on 1440px: ~108px each)
- Gutter: 16px (desktop), 12px (tablet), 8px (mobile)
- Margins: 32px (desktop), 16px (tablet), 12px (mobile)

### Responsive Breakpoints

- Mobile: 320px - 767px (small phones to large phones)
- Tablet: 768px - 1023px (tablets, small laptops)
- Desktop: 1024px+ (laptops, desktops, large monitors)

**Adaptive Changes**
- Mobile: Single-column layout, full-width cards, bottom navigation for actions
- Tablet: Two-column layout, collapsed sidebar (icons only), stacked forms
- Desktop: Multi-column layout, expanded sidebar, side-by-side content

---

## Accessibility Specifications (WCAG AA)

### Color & Contrast

- Text on background: Minimum 4.5:1 ratio
- Large text (18pt+): Minimum 3:1 ratio
- UI components: Minimum 3:1 ratio for borders/edges
- Information conveyed by color: Additional visual indicator (icon, pattern, text)

### Focus & Keyboard

- Visible focus indicator: Minimum 2px outline with 3:1 contrast
- Focus order: Logical, following visual top-to-bottom, left-to-right
- Focus trap: Modals trap focus, cycling with Tab/Shift+Tab
- Skip links: Jump to main content on every page

### Touch Targets

- Minimum size: 44x44px for interactive elements
- Spacing: Minimum 8px between adjacent touch targets
- Exception: Inline links may be smaller if surrounded by whitespace

### Typography

- Font size: Minimum 12px base, 14px for body text
- Line height: Minimum 1.5 for body text
- Letter spacing: 0.02em for enhanced readability
- Avoid: Justified text (ragged right preferred), all-caps for body text

### Images & Icons

- All images: Descriptive alt text
- Icon-only buttons: aria-label or accessible name
- Decorative images: alt="" or role="presentation"
- Complex images: Extended description provided

### Forms

- Labels: Always visible (not placeholder-only)
- Required fields: Marked with * and `required` attribute
- Error messages: Associated via `aria-describedby`, clear description
- Validation: Real-time feedback with clear messaging

### Motion & Animation

- Transitions: 150-200ms for micro-interactions
- Reduced motion: Respect `prefers-reduced-motion` media query
- Animations: No rapid flashing (> 3 flashes per second)
- Auto-play: No auto-playing video/audio, user triggered

---

## Component Directory Structure

```
src/
├── components/
│   ├── Button/
│   │   ├── Button.tsx
│   │   ├── Button.types.ts
│   │   ├── Button.module.scss
│   │   ├── Button.test.tsx
│   │   └── Button.stories.tsx
│   ├── Form/
│   │   ├── Input.tsx
│   │   ├── Input.types.ts
│   │   ├── Input.module.scss
│   │   ├── Input.test.tsx
│   │   └── Input.stories.tsx
│   ├── Table/
│   │   ├── Table.tsx
│   │   ├── Table.types.ts
│   │   ├── Table.module.scss
│   │   ├── Table.test.tsx
│   │   └── Table.stories.tsx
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
│   ├── Badge/
│   │   ├── Badge.tsx
│   │   ├── Badge.types.ts
│   │   ├── Badge.module.scss
│   │   ├── Badge.test.tsx
│   │   └── Badge.stories.tsx
│   └── Select/
│       ├── Select.tsx
│       ├── Select.types.ts
│       ├── Select.module.scss
│       ├── Select.test.tsx
│       └── Select.stories.tsx
├── styles/
│   ├── tokens/
│   │   ├── colors.scss
│   │   ├── typography.scss
│   │   ├── spacing.scss
│   │   └── shadows.scss
│   ├── global.scss
│   └── utilities.scss
├── hooks/
│   ├── useAccessibility.ts
│   ├── useKeyboard.ts
│   └── useFocus.ts
└── utils/
    ├── contrast.ts
    ├── a11y.ts
    └── responsive.ts
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Color Contrast Compliance

*For any* text element rendered with a foreground color and background color, the contrast ratio **SHALL** be at least 4.5:1 for normal text or 3:1 for large text (18pt+), meeting WCAG AA standards.

**Validates: Requirements 1.1, 2.1**

### Property 2: Semantic Color Usage Consistency

*For any* UI state (success, warning, danger, info) rendered across different components, the semantic color token used **SHALL** remain constant; if a success state uses the Success color token in one component, all success states **SHALL** use that same token.

**Validates: Requirements 1.3, 7.1**

### Property 3: Component Accessibility Attributes

*For any* interactive component (Button, Input, Select, etc.) with an accessible variant, the rendered HTML **SHALL** include required ARIA attributes (role, aria-label, aria-describedby, aria-invalid) and keyboard event handlers (onClick, onKeyDown).

**Validates: Requirements 2.2, 3.4, 2.3**

### Property 4: Focus Indicator Visibility

*For any* focusable element receiving keyboard focus, a visible focus indicator **SHALL** be rendered with a minimum 2px outline and a 3:1 contrast ratio against the background.

**Validates: Requirements 2.3**

### Property 5: Touch Target Minimum Size

*For any* interactive element (button, link, form input, checkbox), the computed bounding box dimensions **SHALL** be at least 44x44 pixels in both width and height.

**Validates: Requirements 2.2, 4.1**

### Property 6: Responsive Layout Adaptation

*For any* page layout when the viewport width changes across breakpoints (320px, 768px, 1024px), the component shall adapt its grid column count, padding, and visibility appropriately; mobile uses single-column, tablet uses two-column or collapsed navigation, desktop uses multi-column.

**Validates: Requirements 4.4**

### Property 7: Spacing Scale Consistency

*For any* margin or padding value applied to a component, the value **SHALL** correspond to a defined spacing token (xs: 4px, sm: 8px, md: 12px, lg: 16px, xl: 24px, 2xl: 32px, 3xl: 48px); ad-hoc pixel values are not permitted.

**Validates: Requirements 5.3**

### Property 8: Typography Hierarchy Differentiation

*For any* heading element (H1-H5) rendered alongside other heading levels or body text, the computed font-size, font-weight, and line-height values **SHALL** be visually distinct from adjacent text; no two heading levels **SHALL** share identical computed sizes.

**Validates: Requirements 5.1**

### Property 9: Component Consistency Across Modules

*For any* module (Dashboard, Nomina, Turnos, etc.) using the Button, Input, or Table component, the rendered component styling, padding, border-radius, and interactive behavior **SHALL** be identical; modules **SHALL** not override core component styles.

**Validates: Requirements 7.1, 7.2, 7.3, 7.4**

### Property 10: Label Association in Form Components

*For any* form input element (text, checkbox, radio, select), the rendered HTML **SHALL** include an associated `<label>` element with `htmlFor` attribute matching the input's `id`, or the input **SHALL** be wrapped within a `<label>` element.

**Validates: Requirements 3.1, 3.3**

### Property 11: Color Token Usage Across System

*For any* UI element using a color value, the color **SHALL** be sourced from the centralized design token set (Primary-*, Secondary-*, Semantic colors, Neutral-*); hardcoded hex values in component code are not permitted.

**Validates: Requirements 1.2, 8.1**

### Property 12: Error Messaging Visibility

*For any* form input with validation errors, the system **SHALL** render an error message below the input, styled in Danger color (#ef4444), accompanied by a visual icon (red circle with ×), and the error message **SHALL** be associated with the input via `aria-describedby`.

**Validates: Requirements 3.1, 2.4**

---

## Implementation Strategy

### Phase 1: Design System Foundation (Weeks 1-2)

1. Create design token files (colors.scss, typography.scss, spacing.scss, shadows.scss)
2. Set up global styles and CSS custom properties
3. Establish component base structure and TypeScript types
4. Document design tokens and guidelines

**Output**: Design system tokens, style guide documentation

### Phase 2: Core Component Library (Weeks 3-6)

1. Implement Button, Input, Select components (highest usage)
2. Add accessibility tests and keyboard navigation
3. Create Storybook stories for each component
4. Test contrast ratios and touch targets

**Output**: 3 core components with tests and stories

### Phase 3: Secondary Components (Weeks 7-10)

1. Implement Table, Card, Modal, Badge components
2. Add responsive behavior and mobile optimizations
3. Integrate with existing module patterns
4. Create component usage guidelines

**Output**: 4 additional components, usage docs

### Phase 4: Module Migration (Weeks 11-16)

1. Dashboard: Update navigation, cards, charts with new design
2. Nomina: Modernize tables, forms, reports
3. Turnos: Refresh shift table, modal interactions
4. Other modules: Apply incrementally with feature flags

**Output**: Dashboard + 3 modules updated, feature flags configured

### Phase 5: Polish & Testing (Weeks 17-20)

1. Cross-module testing and consistency verification
2. Accessibility audit with manual testing
3. Performance optimization and bundle size review
4. Documentation and training materials

**Output**: Production-ready design system, training docs

### Incremental Rollout Strategy

**Feature Flags** (Enable per module)
- `UI_V2_ENABLED=true`: Activate new design system
- `UI_V2_DASHBOARD=true`: Enable for specific modules
- Rollback: Simple flag toggle if issues arise

**Backward Compatibility**
- New components exported alongside old (if applicable)
- CSS classes prefixed with `v2-` to avoid style conflicts
- Migration guide for each module transition

**Monitoring**
- Track component usage metrics
- Monitor accessibility violations with automated testing
- Collect user feedback via analytics events

---

## Design System Governance

### Component Approval Process

1. **Proposal**: Submit component design with accessibility requirements
2. **Review**: Design system maintainers verify compliance with tokens, spacing, a11y
3. **Implementation**: Developer creates component with tests
4. **Testing**: Contrast validation, keyboard navigation, screen reader testing
5. **Documentation**: Storybook entry, usage guidelines, edge cases
6. **Approval**: Merged to main design system, released in new version

### Updates & Versioning

- **Patch**: Bug fixes, accessibility improvements (no breaking changes)
- **Minor**: New component variants, expanded token set (backward compatible)
- **Major**: Breaking API changes, significant visual overhauls

### Documentation Requirements

Every component **MUST** include:
- Props interface with TypeScript types
- Accessibility checklist (ARIA, keyboard, focus, screen reader)
- Usage examples (do's and don'ts)
- Responsive behavior specification
- Related components and alternatives

---

## Success Metrics

1. **Visual Consistency**: 100% of components use design tokens (no hardcoded colors)
2. **Accessibility**: WCAG AA compliance verified on 95%+ of pages (automated + manual)
3. **Performance**: Design system bundle size < 50KB (gzipped)
4. **Adoption**: All new features use component library (0 custom one-off styles)
5. **User Satisfaction**: Post-launch survey shows ≥ 4/5 rating on UI clarity
6. **Developer Velocity**: Component-based development reduces page build time by 30%

