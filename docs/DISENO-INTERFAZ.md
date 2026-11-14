# Diseño de interfaz

Este documento describe el sistema visual de OPTIMUS y las reglas para mantener
la interfaz consistente en todos los módulos.

## 1. Principios

- **Claridad primero:** jerarquía tipográfica fuerte, espacios amplios y una sola
  acción principal por bloque.
- **Proceso antes que estándar:** el SG-SST se navega por dominios y cada dominio
  abre una vista completa con sus estándares.
- **Datos como protagonistas:** los indicadores, estados y avances usan números
  grandes, badges y colores semánticos.
- **Consistencia:** botones, formularios, tablas y tarjetas comparten radios,
  alturas y transiciones.
- **Accesibilidad:** contraste WCAG AA, foco visible y movimiento reducido.

## 2. Paleta

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#f4f7fb` | Fondo general |
| `--surface` | `#ffffff` | Paneles y tarjetas |
| `--surface-2` | `#f8fafc` | Filas, inputs y superficies suaves |
| `--line` | `#e3e9f2` | Bordes |
| `--text` | `#0b1b2b` | Texto principal |
| `--muted` | `#5b6b80` | Texto secundario |
| `--brand` | `#0d4c7a` | Marca y acciones principales |
| `--sst` | `#0e7490` | Módulo SST |
| `--ok` | `#0f9d76` | Cumple / activo |
| `--warn` | `#c2740a` | Parcial / pendiente |
| `--danger` | `#c02626` | No cumple / error |
| `--gold` | `#b58a2b` | Acento de marca |

Los colores por módulo se conservan en `--module` y `--module-soft` para que
cada área (TH, SST, nómina, jurídica) tenga identidad sin romper el sistema.

## 3. Tipografía

- Familia: `Segoe UI`, `Inter`, `system-ui`, sans-serif.
- `h1`: 28–44 px, peso 800, tracking negativo.
- `h2`: 20–26 px, peso 750.
- `h3`: 16 px, peso 700, sin mayúsculas forzadas.
- Etiquetas y `eyebrow`: 10–11 px, mayúsculas, tracking amplio.
- Números de indicadores: 32–44 px, peso 800.

## 4. Estructura

### Cabecera

Blanca translúcida, borde inferior suave y una línea superior con degradado
marca → teal → dorado. La marca usa un tile con degradado azul/teal.

### Navegación lateral

Panel blanco con radio 20 px, grupos colapsables y enlace activo con fondo suave
y acento izquierdo del color del módulo.

### Ancho fluido

La cabecera, el espacio de trabajo y las pantallas de dominio/estándar ocupan el
ancho disponible con un margen fluido de `clamp(16px, 2.4vw, 48px)`. El menú
lateral escala entre 240 y 300 px. Las tablas, tarjetas y formularios se
reorganizan con `auto-fit` para llenar la pantalla sin quedar pequeños en
monitores grandes ni desbordarse en móviles.

### Paneles y tarjetas

- Radio 16–24 px.
- Borde `1px` y sombra muy suave.
- Las tarjetas de módulo llevan un acento superior de 3 px.
- Las tarjetas de estadística elevan ligeramente al pasar el cursor.

### Botones

- Altura mínima 42 px; variante pequeña 34 px.
- Primario: color del módulo con texto blanco y sombra.
- Secundario: blanco con borde; hover con tinte del módulo.
- Peligro: rojo suave.
- Foco visible de 2 px.

### Formularios

- Inputs de 42 px, radio 11 px, borde `--line-strong`.
- Foco con borde de marca y halo de 4 px.
- Etiquetas en mayúsculas pequeñas y ayudas en `--muted`.

### Tablas

- Cabecera gris claro, mayúsculas de 10 px.
- Filas con borde superior y hover suave.
- Envoltura con borde y radio 16 px.

### Badges

Pastillas de 23 px, mayúsculas de 10 px, colores semánticos por estado.

## 5. SST

- El tablero `/app/sst` agrupa los 60 estándares en 8 dominios.
- Cada botón superior de dominio abre `/app/sst/dominios/:domainId`.
- La vista de dominio incluye hero oscuro, anillo de cumplimiento, métricas,
  chips PHVA, buscador, filtros y tarjetas por estándar.
- Los accesos del hero corresponden a los grupos de estándares que se muestran
  debajo (1.1, 2.1, 3.1, etc.). Los grupos y las herramientas del dominio
  (Política SST, EMO, EPP, etc.) quedan colapsados y se expanden con un clic,
  para que el dominio abra como un tablero compacto y no como una lista larga.
  El estado abierto se conserva por dominio al volver desde un componente.
- Los formularios con textos largos usan textareas de altura contenida y el
  campo principal ocupa todo el ancho para evitar columnas desbalanceadas.
- Las matrices editables se comportan como una hoja de cálculo: filtros por
  columna, contador de filas visibles, acción para limpiar filtros y celdas
  compactas sin radios ni separación entre cuadros.
- Los ejemplos de las matrices se agregan de a uno con el botón **Agregar
  ejemplo**, sin reemplazar ni borrar las filas existentes. Cada lote se marca
  como ejemplo y el usuario puede quitarlos todos o fijar el que le sirva y
  quitar los demás.
- Los canales de comunicación SST se muestran como tarjetas con enlaces directos
  a correo, WhatsApp o teléfono. El canal interno de auto reporte se destaca y el
  colaborador puede enviar y seguir sus reportes sin salir de Mi perfil.
- El submenú del dominio solo distingue **Estándares del dominio** y
  **Herramientas del dominio**; no mezcla el tablero global con las secciones
  internas.
- Al abrir un componente, el encabezado muestra migas **Tablero SST / Dominio /
  Estándar** y un botón **← Volver al tablero**.
- El módulo EMO usa un tablero único con pestañas **Exámenes**, **Alto riesgo**,
  **Recomendaciones** y **Custodia**. Las listas secundarias no se muestran como
  bloques fijos: cada pestaña concentra la consulta y sus acciones.
- El dominio SST funciona como espacio de trabajo: las tarjetas abren el
  componente del estándar dentro del mismo dominio, sin cambiar de ruta, y las
  herramientas de comités, higiene/mediciones e indicadores 3.3 se integran en
  ese espacio. Las materias de Dirección se consultan desde sus estándares
  inline para no repetir botones. El Mapa PHVA se conserva como vista transversal.

## 6. Accesibilidad

- Contraste verificado con Axe en login, panel, tablero SST, dominio, turnos,
  colaboradores, nómina, mapa PHVA e indicadores.
- Foco visible global.
- `prefers-reduced-motion` desactiva transiciones.
- Estados no dependen solo del color: siempre incluyen texto.

## 7. Mantenimiento

El refresco visual vive al final de `frontend/src/index.css`, en la sección
**“Refresco visual 2026”**. Los tokens están en `:root`; los componentes usan
variables para que un cambio de marca se propague sin tocar cada pantalla.
