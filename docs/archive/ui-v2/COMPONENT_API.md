# Component API Reference

Complete API documentation for VAMOSTIO's new component library. This document specifies the props, behaviors, accessibility features, and usage patterns for each component.

---

## Table of Contents

1. [Button Component](#button-component)
2. [Input Component](#input-component)
3. [Card Component](#card-component)
4. [Modal Component](#modal-component)
5. [Select Component](#select-component)
6. [Badge Component](#badge-component)
7. [Layout Components](#layout-components)
8. [Design Tokens](#design-tokens)
9. [Common Props](#common-props)
10. [Accessibility Guidelines](#accessibility-guidelines)

---

## Button Component

### Overview

The Button component is a fundamental interactive element for triggering actions. It supports multiple variants, sizes, and states with full WCAG AA accessibility.

**File Location**: `src/components/Button/`

### Props

```typescript
interface ButtonProps extends HTMLAttributes<HTMLButtonElement> {
  // Visual appearance
  variant?: 'solid' | 'outline' | 'ghost' | 'danger';  // default: 'solid'
  size?: 'small' | 'medium' | 'large';                 // default: 'medium'
  
  // State management
  disabled?: boolean;                                   // default: false
  loading?: boolean;                                    // default: false
  fullWidth?: boolean;                                  // default: false
  
  // Content
  children: ReactNode;                                  // Required
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';                     // default: 'left'
  
  // Events & references
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  
  // HTML attributes
  type?: 'button' | 'submit' | 'reset';               // default: 'button'
  disabled?: boolean;
  
  // Accessibility
  ariaLabel?: string;                                   // For icon-only buttons
  ariaDescribedBy?: string;
  
  // Styling
  className?: string;
  style?: CSSProperties;
  
  // Reference
  ref?: ForwardedRef<HTMLButtonElement>;
}
```

### Variants

#### Solid (Default)
Primary action button with filled background

```jsx
<Button variant="solid" size="medium">
  Save Changes
</Button>
```

**Usage**: Primary CTAs, most important actions

**Colors**:
- Default: Primary-500 background, Neutral-50 text
- Hover: Primary-600 background, elevated shadow
- Disabled: Neutral-200 background, Neutral-400 text

#### Outline
Secondary action button with border only

```jsx
<Button variant="outline" size="medium">
  Cancel
</Button>
```

**Usage**: Secondary actions, less prominent but important

**Colors**:
- Default: Neutral-200 border, Neutral-900 text
- Hover: Primary-100 background, Primary-500 border
- Disabled: Neutral-100 border, Neutral-400 text

#### Ghost
Minimal button with text only

```jsx
<Button variant="ghost" size="small">
  Learn More
</Button>
```

**Usage**: Tertiary actions, links within content, minimal impact

**Colors**:
- Default: Transparent, Primary-500 text
- Hover: Primary-50 background
- Disabled: Neutral-200 background, Neutral-400 text

#### Danger
Destructive action button with warning styling

```jsx
<Button variant="danger" size="medium">
  Delete Forever
</Button>
```

**Usage**: Destructive actions (delete, remove, reset)

**Colors**:
- Default: Danger-500 background, Neutral-50 text
- Hover: Danger-600 background
- Disabled: Neutral-200 background, Neutral-400 text

### Sizes

| Size | Height | Padding | Font | Usage |
|------|--------|---------|------|-------|
| small | 36px | 8px-12px | 12px | Compact space, inline buttons |
| medium | 44px | 12px-16px | 14px | Default, most common |
| large | 52px | 16px-24px | 16px | Prominent, primary actions |

### States

#### Default
Button in normal state

```jsx
<Button>Click Me</Button>
```

#### Hover
Button when mouse hovers over it

- Elevation increases (shadow-elevation-2)
- Color slightly darkens or background lightens
- Cursor changes to pointer

#### Focus
Button receives keyboard focus

- 2px solid Primary-500 outline
- 2px outline offset
- Focus indicator visible at all times
- Keyboard accessible (Enter, Space)

#### Active/Pressed
Button is actively pressed

- Primary-700 background (for solid variant)
- Slightly lighter appearance (visual feedback)

#### Disabled
Button is disabled and not interactive

```jsx
<Button disabled>
  Disabled Button
</Button>
```

- 50% opacity or gray styling
- No pointer events
- Cursor: not-allowed
- aria-disabled="true"
- Not keyboard focusable

#### Loading
Button showing loading state

```jsx
<Button loading>
  Processing...
</Button>
```

- Spinner icon displayed
- Button disabled (no interaction)
- aria-busy="true"
- Text may be hidden or greyed

### Icons

#### Icon with Text

```jsx
<Button icon={<SaveIcon />} iconPosition="left">
  Save Changes
</Button>
```

**Best Practices**:
- Icon clarifies action intent
- Text always present for clarity
- Icon size: 20px for medium, 18px for small, 24px for large
- Spacing between icon and text: 8px

#### Icon-Only Button

```jsx
<Button
  icon={<CloseIcon />}
  ariaLabel="Close dialog"
  size="small"
/>
```

**Requirements**:
- MUST include `ariaLabel` for screen readers
- MUST be 44x44px minimum (except inline contexts)
- Tooltip recommended on hover (title attribute)

### Keyboard Navigation

| Key | Action |
|-----|--------|
| Tab | Move focus to button |
| Shift+Tab | Move focus to previous element |
| Enter | Activate button |
| Space | Activate button |

### Accessibility Checklist

- [ ] Minimum 44x44px touch target
- [ ] Visible focus indicator (2px outline, 3:1 contrast)
- [ ] Semantic `<button>` element
- [ ] Proper `type` attribute (button, submit, reset)
- [ ] Icon-only buttons have `ariaLabel`
- [ ] Disabled buttons have `aria-disabled="true"`
- [ ] Loading state has `aria-busy="true"`
- [ ] Color not sole indicator of function

### Examples

#### Submit Button
```jsx
<Button
  variant="solid"
  size="medium"
  type="submit"
>
  Submit Form
</Button>
```

#### Delete Confirmation
```jsx
<Button
  variant="danger"
  onClick={handleDelete}
  ariaLabel="Delete selected items"
>
  Delete
</Button>
```

#### Toggle Button with State
```jsx
const [isActive, setIsActive] = useState(false);

<Button
  variant={isActive ? 'solid' : 'outline'}
  onClick={() => setIsActive(!isActive)}
  aria-pressed={isActive}
>
  {isActive ? 'Active' : 'Inactive'}
</Button>
```

#### Loading Button
```jsx
const [isLoading, setIsLoading] = useState(false);

<Button
  loading={isLoading}
  onClick={async () => {
    setIsLoading(true);
    await saveData();
    setIsLoading(false);
  }}
>
  Save Changes
</Button>
```

---

## Input Component

### Overview

The Input component is a controlled form element for text entry. It supports multiple input types, validation states, and comprehensive error handling.

**File Location**: `src/components/Input/`

### Props

```typescript
interface InputProps {
  // Input type
  type?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url';  // default: 'text'
  
  // Content
  label?: string;
  placeholder?: string;
  helperText?: string;
  errorMessage?: string;
  
  // Value & change handling
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
  onFocus?: (e: React.FocusEvent<HTMLInputElement>) => void;
  
  // Validation
  error?: boolean;
  required?: boolean;
  pattern?: string;
  maxLength?: number;
  
  // State
  disabled?: boolean;
  size?: 'small' | 'medium' | 'large';                 // default: 'medium'
  fullWidth?: boolean;
  
  // Icon
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  
  // Accessibility
  ariaLabel?: string;
  ariaDescribedBy?: string;
  
  // HTML attributes
  id?: string;
  name?: string;
  className?: string;
  style?: CSSProperties;
}
```

### Input Types

| Type | Purpose | Validation | Example |
|------|---------|-----------|---------|
| text | General text entry | None | "Enter any text" |
| email | Email addresses | Format validation | user@example.com |
| password | Passwords | Usually masked | "••••••••" |
| number | Numeric values | Numbers only | "42" |
| tel | Phone numbers | Numbers, +, -, () | "+1-555-0123" |
| url | URLs | URL format | "https://example.com" |

### States

#### Default (Empty)
```jsx
<Input
  label="Email"
  type="email"
  placeholder="user@example.com"
/>
```

- Neutral-200 border
- Neutral-900 text
- Neutral-400 placeholder
- 40px height (medium size)

#### Focused
```jsx
<Input
  label="Email"
  autoFocus
/>
```

- Primary-500 border (2px)
- Primary-50 background
- Elevation-1 shadow
- Keyboard accessible

#### Filled
```jsx
<Input
  label="Email"
  value="user@example.com"
/>
```

- Input text visible
- Neutral-900 text color
- Neutral-200 border
- Ready for editing

#### Error
```jsx
<Input
  label="Email"
  type="email"
  value="invalid-email"
  error
  errorMessage="Invalid email format"
/>
```

- Danger-500 border (2px)
- Danger-50 background
- Red error icon
- Error message displayed below
- aria-invalid="true"

#### Success
```jsx
<Input
  label="Email"
  value="user@example.com"
  type="email"
  success
/>
```

- Success-500 border (2px)
- Success-50 background
- Green checkmark icon

#### Disabled
```jsx
<Input
  label="Email"
  disabled
/>
```

- Neutral-100 background
- Neutral-400 text
- Neutral-200 border
- No interaction
- cursor: not-allowed

### Label & Error Message

#### Label
```jsx
<Input
  id="email"
  label="Email Address"
  required
/>
```

**Requirements**:
- Always present (not placeholder-only)
- Associated via `htmlFor` attribute
- Required indicator: asterisk (*) or text "(required)"
- Visible even when field is empty

#### Error Message
```jsx
<Input
  label="Email"
  type="email"
  error
  errorMessage="Please enter a valid email address"
  errorIcon={<AlertIcon />}
/>
```

**Requirements**:
- Red text color (Danger-500)
- Positioned below input
- Associated via `aria-describedby`
- Specific and actionable
- Display only when error is true

#### Helper Text
```jsx
<Input
  label="Password"
  type="password"
  helperText="Minimum 8 characters, including uppercase, number, and symbol"
/>
```

**Usage**:
- Optional guidance text
- Smaller font size (12px)
- Neutral-400 color
- Displayed below input

### Icons

#### Leading Icon
```jsx
<Input
  icon={<SearchIcon />}
  iconPosition="left"
  placeholder="Search..."
/>
```

**Usage**: Visual indication of input purpose

#### Trailing Icon
```jsx
<Input
  type="password"
  icon={<EyeIcon />}
  iconPosition="right"
  onClick={() => togglePasswordVisibility()}
/>
```

**Usage**: Clear button, password visibility toggle, validation indicator

**Icon Size**: 18px (small), 20px (medium), 24px (large)

### Sizes

| Size | Height | Padding | Font | Usage |
|------|--------|---------|------|-------|
| small | 36px | 8px-12px | 12px | Compact forms |
| medium | 40px | 12px-14px | 14px | Default, most common |
| large | 48px | 14px-16px | 16px | Mobile-first, prominent |

### Keyboard Navigation

| Key | Action |
|-----|--------|
| Tab | Focus next field |
| Shift+Tab | Focus previous field |
| Enter | Submit form (if in form) |
| Ctrl+A | Select all text |

### Validation Patterns

```jsx
// Email validation
<Input
  type="email"
  pattern="[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$"
  errorMessage="Invalid email format"
/>

// Password with requirements
<Input
  type="password"
  pattern="^(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$"
  helperText="Min 8 chars, 1 uppercase, 1 number, 1 symbol"
/>

// Phone number
<Input
  type="tel"
  pattern="[\d\s\-\+\(\)]+"
  placeholder="(555) 123-4567"
/>
```

### Accessibility Checklist

- [ ] Label always visible
- [ ] Required fields marked with * or "(required)"
- [ ] Error messages associated via `aria-describedby`
- [ ] aria-invalid="true" when error state
- [ ] Helper text visible to screen readers
- [ ] Minimum 44px height for mobile (touch target)
- [ ] Focus indicator visible (2px outline, 3:1 contrast)
- [ ] Password fields allow toggling visibility
- [ ] Placeholder not sole label

### Examples

#### Email Field
```jsx
const [email, setEmail] = useState('');
const [error, setError] = useState('');

<Input
  id="email"
  type="email"
  label="Email Address"
  value={email}
  onChange={(e) => setEmail(e.target.value)}
  onBlur={() => {
    if (!email.includes('@')) {
      setError('Invalid email');
    }
  }}
  error={!!error}
  errorMessage={error}
  required
  placeholder="user@example.com"
/>
```

#### Password Field
```jsx
const [password, setPassword] = useState('');
const [showPassword, setShowPassword] = useState(false);

<Input
  type={showPassword ? 'text' : 'password'}
  label="Password"
  value={password}
  onChange={(e) => setPassword(e.target.value)}
  icon={showPassword ? <EyeOffIcon /> : <EyeIcon />}
  iconPosition="right"
  helperText="Min 8 chars, 1 uppercase, 1 number, 1 symbol"
/>
```

#### Search Field
```jsx
<Input
  type="text"
  placeholder="Search users..."
  icon={<SearchIcon />}
  iconPosition="left"
  onChange={(e) => handleSearch(e.target.value)}
/>
```

---

## Card Component

### Overview

The Card component is a container for grouped content. It provides consistent styling, padding options, and support for headers and footers.

**File Location**: `src/components/Card/`

### Props

```typescript
interface CardProps {
  // Appearance
  variant?: 'default' | 'elevated' | 'outlined' | 'ghost';  // default: 'default'
  padding?: 'sm' | 'md' | 'lg' | 'xl';                      // default: 'lg'
  
  // Content sections
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;                                       // Required
  
  // Interactive
  clickable?: boolean;
  hoverable?: boolean;
  onClick?: () => void;
  
  // Styling
  className?: string;
  style?: CSSProperties;
}
```

### Variants

#### Default
Standard card with subtle shadow and border

```jsx
<Card variant="default">
  <h3>Card Title</h3>
  <p>Card content goes here</p>
</Card>
```

**Styling**:
- White background
- Neutral-200 border (1px)
- Elevation-2 shadow
- 8px border-radius

**Usage**: Most common, general-purpose containers

#### Elevated
Card with stronger shadow for emphasis

```jsx
<Card variant="elevated">
  <h3>Important Content</h3>
  <p>This card stands out</p>
</Card>
```

**Styling**:
- Neutral-50 background
- Elevation-3 shadow (stronger)
- No border
- 8px border-radius

**Usage**: Featured content, emphasized sections

#### Outlined
Card with colored border for interactive content

```jsx
<Card variant="outlined" clickable>
  <h3>Selectable Item</h3>
  <p>Click to select this card</p>
</Card>
```

**Styling**:
- Neutral-50 background
- Primary-200 border (2px)
- Elevation-1 shadow (minimal)
- 8px border-radius

**Usage**: Interactive cards, selection lists, choice presentation

#### Ghost
Card with minimal styling for flexible layouts

```jsx
<Card variant="ghost">
  <h3>Simple Content</h3>
  <p>Minimal styling, full flexibility</p>
</Card>
```

**Styling**:
- Transparent background
- No border
- No shadow
- 8px border-radius

**Usage**: Content groups, layout organization, minimal hierarchy

### Padding

| Size | Value | Usage |
|------|-------|-------|
| sm | 8px | Compact spacing, nested cards |
| md | 12px | Reduced spacing, dense layouts |
| lg | 16px | Default, most common |
| xl | 24px | Generous spacing, emphasis |

### Structure

#### With Header and Footer
```jsx
<Card
  padding="lg"
  header={<h2>Card Title</h2>}
  footer={
    <div>
      <Button variant="outline">Cancel</Button>
      <Button variant="solid">Confirm</Button>
    </div>
  }
>
  <p>Card content</p>
</Card>
```

**Layout**:
```
┌─────────────────┐
│ Card Title      │  ← Header (border-bottom)
├─────────────────┤
│                 │
│ Card content    │  ← Body (scrollable if tall)
│                 │
├─────────────────┤
│ Cancel Confirm  │  ← Footer (border-top)
└─────────────────┘
```

#### Clickable Card
```jsx
<Card
  variant="outlined"
  clickable
  onClick={() => navigate('/details')}
>
  <h3>Click me</h3>
  <p>Navigate to details page</p>
</Card>
```

**Interactions**:
- Cursor changes to pointer
- Background highlights on hover
- onclick handler fired
- Keyboard: Enter/Space to activate
- aria-role="button"

#### Hoverable Card
```jsx
<Card
  hoverable
  variant="default"
>
  <h3>Hover me</h3>
  <p>Elevation increases on hover</p>
</Card>
```

**Interactions**:
- Shadow elevation increases (Elevation-3)
- Subtle scale transform (1.02)
- 150ms transition

### Responsive Behavior

```jsx
// Mobile: stacked single column
// Tablet: 2 columns
// Desktop: 3 columns

<div className="card-grid">
  <Card>Card 1</Card>
  <Card>Card 2</Card>
  <Card>Card 3</Card>
</div>
```

**CSS**:
```scss
.card-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: $spacing-lg;
  
  @media (min-width: 768px) {
    grid-template-columns: repeat(2, 1fr);
  }
  
  @media (min-width: 1024px) {
    grid-template-columns: repeat(3, 1fr);
  }
}
```

### Accessibility Checklist

- [ ] Clickable cards have proper keyboard support
- [ ] Focus indicator visible on clickable cards
- [ ] aria-role="button" on clickable cards
- [ ] Semantic content structure (headings, paragraphs)
- [ ] Sufficient color contrast for borders and text
- [ ] No information conveyed by color alone

### Examples

#### User Card
```jsx
<Card variant="outlined" padding="lg">
  <img src={user.avatar} alt={user.name} />
  <h3>{user.name}</h3>
  <p>{user.role}</p>
  <Button fullWidth>View Profile</Button>
</Card>
```

#### Stats Card
```jsx
<Card variant="default" padding="md">
  <h4>Total Users</h4>
  <p style={{ fontSize: '24px', fontWeight: 'bold' }}>1,234</p>
  <small>+12% from last month</small>
</Card>
```

#### Empty State
```jsx
<Card variant="ghost">
  <div style={{ textAlign: 'center' }}>
    <EmptyIcon />
    <h3>No data available</h3>
    <p>Create your first item to get started</p>
    <Button>Create Item</Button>
  </div>
</Card>
```

---

## Modal Component

### Overview

The Modal component displays content in a dialog box that overlays the main page. It includes focus trapping, keyboard handling, and full accessibility support.

**File Location**: `src/components/Modal/`

### Props

```typescript
interface ModalProps {
  // State
  isOpen: boolean;                                      // Required
  onClose: () => void;                                  // Required
  
  // Content
  title?: string;
  children: ReactNode;                                  // Required
  footer?: ReactNode;
  
  // Appearance
  size?: 'small' | 'medium' | 'large' | 'full';        // default: 'medium'
  isDangerous?: boolean;                                // default: false
  
  // Behavior
  closeButton?: boolean;                                // default: true
  onConfirm?: () => void;
  
  // Accessibility
  ariaDescribedBy?: string;
}
```

### Sizes

| Size | Max Width | Usage |
|------|-----------|-------|
| small | 320px | Confirmations, small forms |
| medium | 520px | Default, most common |
| large | 720px | Large forms, complex content |
| full | 90vw | Immersive experience, data tables |

```jsx
// Small modal
<Modal size="small" isOpen={isOpen} onClose={handleClose} title="Confirm">
  Delete this item?
</Modal>

// Large modal
<Modal size="large" isOpen={isOpen} onClose={handleClose} title="Edit Profile">
  <EditProfileForm />
</Modal>
```

### Structure

```jsx
<Modal
  isOpen={isOpen}
  onClose={() => setIsOpen(false)}
  title="Modal Title"
  footer={
    <>
      <Button variant="outline" onClick={() => setIsOpen(false)}>
        Cancel
      </Button>
      <Button variant="solid" onClick={handleConfirm}>
        Confirm
      </Button>
    </>
  }
>
  <p>Modal content goes here</p>
</Modal>
```

**Layout**:
```
┌──────────────────────────────┐
│ Modal Title            [X]   │  ← Header (close button right)
├──────────────────────────────┤
│                              │
│ Modal content (scrollable)   │  ← Body
│                              │
├──────────────────────────────┤
│        Cancel    Confirm     │  ← Footer
└──────────────────────────────┘
```

### States

#### Open
Modal is visible with backdrop

```jsx
<Modal isOpen={true} onClose={handleClose}>
  Content
</Modal>
```

**Behavior**:
- Backdrop (50% transparent overlay) visible
- Fade-in animation (150ms)
- Body scroll disabled (overflow: hidden)
- Focus moved to modal
- Focus trap active

#### Loading
Modal in loading state

```jsx
<Modal isOpen={isOpen} onClose={handleClose}>
  <Button loading>Processing...</Button>
</Modal>
```

**Behavior**:
- Buttons disabled
- Spinner visible
- aria-busy="true"

#### Danger
Modal for destructive actions

```jsx
<Modal
  isOpen={isOpen}
  onClose={handleClose}
  isDangerous
  title="Delete Item"
  footer={
    <Button variant="danger">Delete Forever</Button>
  }
>
  This action cannot be undone.
</Modal>
```

**Styling**:
- Red accent color
- Danger-colored buttons
- Clear warning tone

### Keyboard Navigation

| Key | Action |
|-----|--------|
| Tab | Focus next element (within modal) |
| Shift+Tab | Focus previous element (within modal) |
| Enter | Confirm / default button |
| Escape | Close modal |

**Focus Trap**: Tab cycles within modal, cannot escape via Tab alone

### Click Handling

#### Backdrop Click
```jsx
<Modal isOpen={isOpen} onClose={() => setIsOpen(false)}>
  Click outside to close
</Modal>
```

**Behavior**:
- Clicking overlay closes modal
- Clicking content inside does not close
- Used for non-critical modals

#### Button Click
```jsx
<Modal
  isOpen={isOpen}
  onClose={() => setIsOpen(false)}
  footer={
    <Button onClick={(e) => {
      e.stopPropagation();  // Prevent modal close
      handleDelete();
    }}>
      Delete
    </Button>
  }
>
  Content
</Modal>
```

**Best Practice**:
- Use `e.stopPropagation()` to prevent accidental modal close
- Handle async operations in button click handler

### Accessibility Checklist

- [ ] Focus automatically moves to modal on open
- [ ] Focus trapped within modal (cannot Tab out)
- [ ] Esc key closes modal
- [ ] Modal title present and meaningful
- [ ] aria-modal="true" set
- [ ] aria-labelledby points to title
- [ ] aria-describedby points to description (if present)
- [ ] Close button accessible via keyboard
- [ ] Body scroll disabled while modal open
- [ ] Return focus to trigger element on close

### Examples

#### Confirmation Modal
```jsx
const [isOpen, setIsOpen] = useState(false);

<>
  <Button onClick={() => setIsOpen(true)}>
    Delete Item
  </Button>

  <Modal
    isOpen={isOpen}
    onClose={() => setIsOpen(false)}
    title="Confirm Delete"
    footer={
      <>
        <Button variant="outline" onClick={() => setIsOpen(false)}>
          Cancel
        </Button>
        <Button variant="danger" onClick={() => {
          handleDelete();
          setIsOpen(false);
        }}>
          Delete
        </Button>
      </>
    }
  >
    Are you sure you want to delete this item? This action cannot be undone.
  </Modal>
</>
```

#### Form Modal
```jsx
<Modal
  size="large"
  isOpen={isOpen}
  onClose={() => setIsOpen(false)}
  title="Edit Profile"
>
  <form onSubmit={handleSubmit}>
    <Input label="Name" name="name" required />
    <Input label="Email" type="email" name="email" required />
    <Input label="Bio" name="bio" />
  </form>
</Modal>
```

---

## Select Component

### Overview

The Select component is a dropdown list for choosing from multiple options. It supports single/multiple selection, searching, and grouping.

**File Location**: `src/components/Select/` (if implemented)

### Common Pattern

```jsx
const [value, setValue] = useState('');
const [isOpen, setIsOpen] = useState(false);

<div className="select-wrapper">
  <button onClick={() => setIsOpen(!isOpen)}>
    {value || 'Select option...'}
  </button>
  {isOpen && (
    <ul role="listbox">
      {options.map((option) => (
        <li
          key={option.id}
          onClick={() => {
            setValue(option.id);
            setIsOpen(false);
          }}
        >
          {option.label}
        </li>
      ))}
    </ul>
  )}
</div>
```

### Keyboard Navigation

| Key | Action |
|-----|--------|
| Space | Open dropdown |
| ArrowDown | Next option |
| ArrowUp | Previous option |
| Enter | Select option |
| Escape | Close dropdown |
| Type | Jump to option (first letter) |

### Accessibility Requirements

- [ ] Trigger button is focusable
- [ ] aria-expanded indicates dropdown state
- [ ] aria-listbox role on options list
- [ ] aria-selected on selected option
- [ ] aria-label or title on trigger
- [ ] Keyboard navigation fully supported
- [ ] No page scroll when dropdown open

---

## Badge Component

### Overview

The Badge component is a small indicator for status, notifications, or labels.

**File Location**: `src/components/Badge/` (if implemented)

### Common Pattern

```jsx
<span
  className="badge badge--success"
  role="status"
>
  Active
</span>
```

### Usage Examples

#### Status Badge
```jsx
<Badge color="success">Active</Badge>
<Badge color="warning">Pending</Badge>
<Badge color="danger">Inactive</Badge>
```

#### Notification Badge
```jsx
<Button>
  Messages
  <Badge color="danger">3</Badge>
</Button>
```

#### Custom Badge
```jsx
<Badge
  color="primary"
  dismissible
  onDismiss={() => handleClose()}
>
  Alert
</Badge>
```

---

## Layout Components

### AppLayout

The main layout wrapper for application pages

```jsx
<AppLayout>
  <Header />
  <div className="content">
    <Sidebar />
    <main>{children}</main>
  </div>
</AppLayout>
```

### Header

Top navigation bar

**Props**:
- title: Page title
- logo: Logo element
- rightSlot: Actions (user menu, notifications, etc.)

### Sidebar

Side navigation menu

**Props**:
- items: Navigation items
- activeItem: Currently active item
- onNavigate: Click handler
- collapsed: Sidebar state

---

## Design Tokens

### Colors

#### Primary Colors
```scss
$primary-50: #f0f7ff;
$primary-100: #e0effe;
$primary-200: #bde9fe;
$primary-500: #0ea5e9;   // Main brand color
$primary-600: #0284c7;
$primary-700: #0369a1;   // Darkest (hover states)
```

#### Semantic Colors
```scss
$success: #10b981;       // Green - confirmations
$warning: #f59e0b;       // Amber - alerts
$danger: #ef4444;        // Red - errors
$info: #0ea5e9;          // Cyan - information
```

#### Neutral Colors
```scss
$neutral-50: #f9fafb;    // Off-white backgrounds
$neutral-100: #f3f4f6;
$neutral-200: #e5e7eb;
$neutral-400: #9ca3af;   // Secondary text
$neutral-600: #4b5563;   // Body text
$neutral-900: #111827;   // Headings, primary text
```

### Typography

```scss
// Font sizes
$font-size-xs: 11px;
$font-size-sm: 12px;
$font-size-base: 14px;
$font-size-lg: 16px;
$font-size-xl: 18px;
$font-size-2xl: 24px;
$font-size-3xl: 32px;

// Font weights
$font-weight-regular: 400;
$font-weight-medium: 500;
$font-weight-semibold: 600;
$font-weight-bold: 700;

// Line heights
$line-height-tight: 1.25;
$line-height-normal: 1.5;
$line-height-relaxed: 1.75;
```

### Spacing

```scss
$spacing-xs: 4px;
$spacing-sm: 8px;
$spacing-md: 12px;
$spacing-lg: 16px;
$spacing-xl: 24px;
$spacing-2xl: 32px;
$spacing-3xl: 48px;
```

### Shadows

```scss
$shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.05);
$shadow-md: 0 4px 6px rgba(0, 0, 0, 0.07);
$shadow-lg: 0 10px 15px rgba(0, 0, 0, 0.1);
$shadow-xl: 0 20px 25px rgba(0, 0, 0, 0.15);
```

---

## Common Props

### Disabled State
All interactive components support a `disabled` prop:
```jsx
<Button disabled>Disabled</Button>
<Input disabled />
<Select disabled />
```

### Size Props
Most components support `size` prop:
```jsx
<Button size="small" />
<Button size="medium" />
<Button size="large" />
```

### Full Width
Expandable components support `fullWidth`:
```jsx
<Button fullWidth>Full Width Button</Button>
<Input fullWidth />
```

### Custom Styling
All components accept standard React props:
```jsx
<Button
  className="custom-class"
  style={{ custom: 'style' }}
  data-testid="my-button"
/>
```

---

## Accessibility Guidelines

### Color Contrast

All text must have sufficient contrast:
- Normal text: 4.5:1 ratio minimum
- Large text (18pt+): 3:1 ratio minimum
- UI components: 3:1 ratio minimum

```jsx
// ✓ Good contrast
<Button variant="solid">High Contrast</Button>

// ✗ Avoid low contrast
<span style={{ color: '#CCCCCC', background: 'white' }}>
  Low contrast text
</span>
```

### Focus Management

All interactive components must have visible focus indicators:
```jsx
.component:focus {
  outline: 2px solid $primary-500;
  outline-offset: 2px;
}
```

### Touch Targets

All interactive elements must be at least 44x44 pixels:
```jsx
// ✓ Minimum 44x44px
<Button size="medium">44x44px minimum</Button>

// ✗ Too small for touch
<button style={{ padding: '2px 4px' }}>Too small</button>
```

### Semantic HTML

Use semantic HTML elements:
```jsx
// ✓ Semantic
<button>Click me</button>
<input type="email" />
<label htmlFor="email">Email</label>

// ✗ Non-semantic
<div onClick={handleClick}>Click me</div>
<div input />
<span>Email</span>
```

### ARIA Attributes

Use ARIA to enhance accessibility:
```jsx
// Icon-only button
<Button ariaLabel="Close dialog">✕</Button>

// Invalid input
<Input error ariaInvalid="true" />

// Loading state
<Button loading ariaLive="polite">
  Processing...
</Button>
```

### Keyboard Navigation

All interactive elements must be keyboard accessible:
```jsx
// Tab: Focus element
// Enter/Space: Activate button
// Escape: Close dialog
// ArrowUp/Down: Navigate list
```

---

## Testing Components

### Unit Testing

```typescript
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from '@/components';

describe('Button', () => {
  it('renders with correct text', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });

  it('calls onClick handler when clicked', () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Click</Button>);
    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalled();
  });

  it('disables when disabled prop is true', () => {
    render(<Button disabled>Disabled</Button>);
    expect(screen.getByRole('button')).toBeDisabled();
  });
});
```

### Accessibility Testing

```typescript
import { axe, toHaveNoViolations } from 'jest-axe';

expect.extend(toHaveNoViolations);

it('should not have accessibility violations', async () => {
  const { container } = render(<Button>Click</Button>);
  const results = await axe(container);
  expect(results).toHaveNoViolations();
});
```

---

## Migration Checklist

When adding a new component:

- [ ] Component file created with `.tsx` extension
- [ ] Props interface defined in `.types.ts`
- [ ] Component exported from `index.ts`
- [ ] SCSS module created with proper naming
- [ ] Unit tests written (70%+ coverage)
- [ ] Accessibility tested (axe-core)
- [ ] Keyboard navigation tested
- [ ] Focus indicators verified
- [ ] Responsive behavior tested
- [ ] WCAG AA compliance verified
- [ ] Documentation added
- [ ] Storybook story created (optional)

---

## Additional Resources

- [Design System Documentation](./design.md)
- [Migration Guide](./MIGRATION_GUIDE.md)
- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- [React Documentation](https://react.dev/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)

