# Tema editorial manga

La interfaz usa una capa visual **tipo manga editorial**: papel cálido, tinta
negra, acentos rojo/azul/amarillo y una escala tipográfica más grande. No es un
videojuego ni una estética infantil: es una lectura más cómoda y con más
contraste para una aplicación de gestión.

La capa está en:

```text
frontend/src/styles/manga-theme.css
```

Se importa después de `index.css` en `frontend/src/main.tsx`, por lo que afina el
tema enterprise sin tocar la estructura, los flujos ni los datos.

## 1. Objetivos

- Aumentar la legibilidad del texto pequeño: tablas, ayudas, etiquetas y menú.
- Dar jerarquía visual con bordes de tinta y sombras de cómic.
- Usar una paleta editorial viva sin perder la seriedad de SST, auditoría y
  privacidad médica.
- Mantener los colores de marca y los colores de estado existentes.
- Conservar accesibilidad, modo móvil y los layout compactos del dashboard.

## 2. Paleta

| Variable | Uso |
|---|---|
| `--manga-ink` | Bordes, tinta y texto fuerte. |
| `--manga-paper` | Fondo de papel cálido. |
| `--manga-red` | Riesgo, errores y alertas críticas. |
| `--manga-blue` | Talento humano, enlaces y acciones principales. |
| `--manga-yellow` | Advertencias y franja de cabecera. |
| `--manga-green` | Nómina, éxito y cumplimiento. |
| `--manga-violet` | SG-SST, selección y organización. |
| `--manga-brown` | Jurídica y administración. |
| `--manga-amber` | Indicadores y analítica. |
| `--manga-cyan` | Personas y vinculación. |
| `--manga-yellow-soft` | Apoyo para fondos y detalles. |

Cada módulo conserva su color: Talento Humano azul, SST violeta, Nómina
verde, Jurídica café, administración gris piedra y analítica ámbar. Las
métricas usan una secuencia de acentos azul, rojo, verde, café, violeta y
cian para que los tableros no se vean monocromáticos.

## 3. Tipografía

- Texto base: **17 px**, línea **1.6**.
- Párrafos: **15 px**.
- Títulos de panel: **21–26 px**.
- Etiquetas de formulario: **13 px**.
- Tablas: **14.5 px** en celdas y **12.5 px** en encabezados.
- Botones: **13.5 px**; botones pequeños **12.5 px**.
- Menú lateral: **14 px**.

En móvil el texto base baja a **16 px** para evitar desbordamientos.

## 4. Componentes

- **Cabecera:** franja multicolor rojo/naranja/amarillo/verde/azul/violeta,
  borde de tinta y fondo papel.
- **Paneles:** borde negro de 2 px, esquina suave y sombra desplazada.
- **Panel de módulo:** conserva el color del módulo en el borde superior.
- **Títulos:** subrayado rojo corto bajo el `h2` del panel.
- **Botones:** borde negro, sombra de 3 px y desplazamiento al pulsar.
- **Badges:** borde de tinta y texto en mayúscula.
- **Tablas:** encabezado con el color suave del módulo, texto del módulo y
  borde negro.
- **Formularios:** fondo marfil y borde de tinta.
- **Métricas:** fondo tintado y borde superior de color; cada tarjeta rota
  entre azul, rojo, verde, café, violeta y cian.
- **Navegación activa:** fondo sólido del color del módulo con texto blanco.
- **Alertas:** error rojo, advertencia amarilla, información azul y éxito verde,
  con texto de alto contraste.
- **Dashboard:** se compactan ligeramente los espacios para conservar el ajuste
  sin scroll a 1366 × 768.

## 5. Accesibilidad

La capa se validó con Axe en:

- `/app/sst/consolidado` (incluye la Ruta SST integrada)
- `/app/sst/cumplimiento/mapa`
- `/app/sst/cumplimiento/estandares/1.1.6`

También se probó el ancho móvil en 320, 390 y 768 px sin desbordamiento
horizontal, y los filtros de afiliaciones en escritorio y móvil.

Se corrigió además el buscador de responsables: el campo ahora expone
`role="combobox"`, `aria-autocomplete` y `aria-haspopup`, de modo que
`aria-expanded` es válido.

## 6. Cómo ajustar

- Cambiar la escala: editar `body`, `p`, `h2` y los tamaños de tabla en
  `manga-theme.css`.
- Suavizar el efecto: reducir el `box-shadow` de `.panel` y `.button`.
- Volver al tema anterior: quitar el import de `manga-theme.css` en
  `main.tsx`. `index.css` conserva el tema enterprise original.
- Añadir un modo claro/oscuro: encapsular las variables en
  `[data-theme="manga"]` y activar la clase desde el layout.

## 7. Pruebas

```powershell
cd frontend
npm run typecheck
npm run build
npx playwright test e2e/enterprise-ux.spec.ts
npx playwright test e2e/sst-route.spec.ts
npx playwright test e2e/affiliations.spec.ts
```

Las pruebas cubren dashboard sin scroll, navegación móvil, contraste, tablas,
consolidado, mapa PHVA, Ruta SST y filtros de afiliaciones.
