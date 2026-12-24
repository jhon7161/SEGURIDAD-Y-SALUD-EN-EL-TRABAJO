# Tablero de higiene ocupacional

La pantalla `/app/sst/riesgos/higiene` conserva las mediciones, la dosimetría y
el motor de alertas, pero cambia la forma de leerlas.

## Tarjetas de medición

Cada factor se presenta en una tarjeta con:

- título y periodo;
- chips con promedio y máximo de cada serie;
- leyenda de series y límites;
- gráfica con ejes legibles en tema claro y oscuro;
- acción **Ver detalle**.

Al hacer clic en la tarjeta se abre una vista de pantalla completa con:

- la gráfica ampliada;
- los límites y la unidad;
- el resumen de promedios y máximos;
- una tabla mes a mes con los valores exactos de cada serie.

La cuadrícula usa una columna en celular y varias columnas en escritorio. Los
colores de ejes y textos usan los tokens del tema para que no queden casi
invisibles sobre el papel cálido.

## Áreas y evidencia

La tabla de áreas muestra directamente:

- proceso o descripción del área;
- horario o turnos;
- factores de riesgo identificados;
- trabajadores expuestos;
- última inspección;
- evidencias, mediciones y alertas.

El botón **Ver ficha** abre una vista de lectura con todos los datos del área y
accesos a evidencias y a la caracterización. **Caracterizar** sigue disponible
para quien tiene permiso de SST.

## Archivos

- `frontend/src/features/tenant/hygiene/DashboardPanel.tsx`
- `frontend/src/features/tenant/hygiene/HygieneChart.tsx`
- `frontend/src/features/tenant/hygiene/AreasPanel.tsx`
- `frontend/src/styles/manga-theme.css`

## Prueba

```powershell
cd frontend
npx playwright test e2e/sst-workspaces-ux.spec.ts -g "higiene"
```
