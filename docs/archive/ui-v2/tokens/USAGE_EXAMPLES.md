# Design Tokens - Usage Examples

Ejemplos prácticos de cómo usar los tokens de tipografía y espaciado en la aplicación.

## Ejemplos de Tipografía

### 1. Componente React con estilos en línea

```typescript
import { typography, headings, body } from '@/styles/tokens';

function PageTitle() {
  const h1Style = typography.getTypographyCSS(headings.h1);
  
  return (
    <h1 style={h1Style}>
      Bienvenido a Optimus
    </h1>
  );
}
```

### 2. Componente con CSS Modules

```typescript
// Title.module.scss
@import '@/styles/tokens/typography.scss';

.pageTitle {
  @include heading-h1;
  margin-bottom: var(--spacing-lg);
}

.subtitle {
  @include heading-h2;
  color: var(--semantic-text-secondary);
}

.description {
  @include body-regular;
  margin-top: var(--spacing-md);
}
```

```typescript
// Title.tsx
import styles from './Title.module.scss';

export function Title() {
  return (
    <div>
      <h1 className={styles.pageTitle}>Página Principal</h1>
      <h2 className={styles.subtitle}>Subtítulo</h2>
      <p className={styles.description}>
        Descripción del contenido...
      </p>
    </div>
  );
}
```

### 3. Componente con Tailwind CSS (alternativa)

```html
<!-- Si se usa Tailwind en el futuro -->
<h1 class="text-3xl font-bold leading-10 text-black">Título</h1>
<p class="text-base font-normal leading-6 text-gray-700">Párrafo</p>
```

## Ejemplos de Espaciado

### 1. Componente Card con espaciado

```typescript
// Card.module.scss
@import '@/styles/tokens/spacing.scss';

.card {
  @include padding(var(--spacing-lg));
  border-radius: 8px;
  background-color: white;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.cardHeader {
  @include margin-bottom(var(--spacing-md));
  @include padding-bottom(var(--spacing-md));
  border-bottom: 1px solid var(--semantic-border-light);
}

.cardContent {
  @include margin(var(--spacing-md), 0);
}
```

```typescript
// Card.tsx
import { ReactNode } from 'react';
import styles from './Card.module.scss';

interface CardProps {
  title: string;
  children: ReactNode;
}

export function Card({ title, children }: CardProps) {
  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={styles.heading}>{title}</h2>
      </div>
      <div className={styles.cardContent}>
        {children}
      </div>
    </div>
  );
}
```

### 2. Layout con grid y gap

```scss
// Layout.module.scss
@import '@/styles/tokens/spacing.scss';

.gridContainer {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  @include gap(var(--spacing-lg));
  padding: var(--spacing-xl);
}

.flexContainer {
  display: flex;
  flex-direction: column;
  @include gap(var(--spacing-md));
}
```

### 3. Uso directo en TypeScript

```typescript
import { spacing, toSpacing, toSpacings } from '@/styles/tokens';

function FormField() {
  const containerStyle = {
    marginBottom: toSpacing('md'),
    padding: toSpacings('lg', 'md', 'lg', 'md'), // top right bottom left
  };
  
  return (
    <div style={containerStyle}>
      <input type="text" placeholder="Ingrese su nombre" />
    </div>
  );
}
```

## Combinación de Tipografía + Espaciado

### Componente Button

```typescript
// Button.module.scss
@import '@/styles/tokens/typography.scss';
@import '@/styles/tokens/spacing.scss';

.button {
  @include body-emphasis;
  @include padding(var(--spacing-md), var(--spacing-lg));
  @include gap(var(--spacing-sm));
  
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 6px;
  background-color: var(--semantic-interactive-primary);
  color: white;
  cursor: pointer;
  transition: background-color 150ms ease;
  
  &:hover {
    background-color: var(--semantic-interactive-primary-hover);
  }
}

.buttonSmall {
  @include body-regular;
  @include padding(var(--spacing-sm), var(--spacing-md));
}

.buttonLarge {
  @include heading-h5;
  @include padding(var(--spacing-lg), var(--spacing-xl));
}
```

### Componente Alert/Notification

```typescript
// Alert.module.scss
@import '@/styles/tokens/typography.scss';
@import '@/styles/tokens/spacing.scss';

.alert {
  @include padding(var(--spacing-lg));
  @include gap(var(--spacing-md));
  
  display: flex;
  align-items: flex-start;
  border-radius: 8px;
  background-color: var(--semantic-surface-secondary);
  border-left: 4px solid var(--semantic-interactive-primary);
}

.alertTitle {
  @include body-emphasis;
  @include margin-bottom(var(--spacing-sm));
}

.alertMessage {
  @include body-regular;
  color: var(--semantic-text-secondary);
}
```

## Patrones Reutilizables

### 1. Sistema de Cards en Grid

```scss
.gridCards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  @include gap(var(--spacing-lg));
  @include padding(var(--spacing-xl));
}

.cardContainer {
  @include padding(var(--spacing-lg));
  border-radius: 8px;
  background-color: white;
}
```

### 2. Sistema de Espaciado Vertical

```scss
.stackVertical {
  display: flex;
  flex-direction: column;
  @include gap(var(--spacing-md));
}

.stackVerticalLarge {
  @include gap(var(--spacing-lg));
}

.stackVerticalTight {
  @include gap(var(--spacing-sm));
}
```

### 3. Componente Hero Section

```scss
.heroSection {
  @include padding(var(--spacing-3xl), var(--spacing-xl));
  text-align: center;
  background-color: var(--semantic-surface-primary);
}

.heroTitle {
  @include heading-h1;
  @include margin-bottom(var(--spacing-lg));
  color: var(--semantic-text-primary);
}

.heroSubtitle {
  @include heading-h3;
  @include margin-bottom(var(--spacing-xl));
  color: var(--semantic-text-secondary);
}

.heroCTA {
  display: inline-block;
  @include padding(var(--spacing-lg), var(--spacing-2xl));
  @include heading-h4;
  background-color: var(--semantic-interactive-primary);
  color: white;
  text-decoration: none;
  border-radius: 6px;
}
```

## Tips y Mejores Prácticas

### ✓ DO - Hacer esto

1. Usar siempre tokens de espaciado en lugar de valores hardcodeados
   ```scss
   margin: var(--spacing-md); // ✓ Bien
   ```

2. Combinar mixins para código más limpio
   ```scss
   @include padding(var(--spacing-lg), var(--spacing-md)); // ✓ Bien
   ```

3. Usar tipos TypeScript para seguridad
   ```typescript
   import type { SpacingKey, HeadingLevel } from '@/styles/tokens';
   ```

### ✗ DON'T - No hacer esto

1. Hardcodear valores de espaciado
   ```scss
   margin: 16px; // ✗ Evitar
   ```

2. Mezclar unidades
   ```scss
   padding: 1rem 16px; // ✗ Evitar
   ```

3. Usar valores mágicos
   ```typescript
   const padding = 12; // ✗ Evitar, usar spacing.md en su lugar
   ```

## Requiere Documentación

- **5.1**: Tipografía coherente (familias, pesos, tamaños)
- **5.2**: Escala de espaciado consistente
- **5.3**: Variables CSS reutilizables
- **5.4**: Documentación de uso de tokens
- **8.1**: Tokens centralizados y exportables
