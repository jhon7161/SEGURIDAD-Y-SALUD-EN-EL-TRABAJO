# Indicadores de estructura (Decreto 1072, artículo 2.2.4.6.20)

La sección `#estructura` de `/app/sst/cumplimiento/mediciones` y la pestaña
**Estructura** del Dashboard SG-SST muestran los **11 indicadores de estructura**
definidos en el catálogo del estándar 6.1.1. Se calculan automáticamente con el
estado de los estándares de la autoevaluación que alimentan cada aspecto; no
hay botones de precarga ni una segunda matriz.

## Qué muestra

- Barra de avance y badge con “X de Y cumplen · %”.
- Tarjetas de **Cumplen**, **Parciales**, **No cumplen**, **Pendientes** y
  **No aplica**.
- Tabla con indicador, código(s) de estándar fuente, estado, puntaje,
  responsable, fecha límite, última evaluación, evidencia y accesos.
- Botón **Exportar estructura CSV**.

## Batería de 11 indicadores

1. Política de SST comunicada → 2.1.1
2. Objetivos y metas de SST → 2.2.1
3. Plan de trabajo anual y cronograma → 2.4.1
4. Asignación de responsabilidades → 1.1.1, 1.1.2
5. Asignación de recursos humanos, físicos y financieros → 1.1.3
6. Método de identificación de peligros y reporte de condiciones peligrosas →
   4.1.1, 4.1.2
7. Conformación y funcionamiento del COPASST o Vigía → 1.1.6, 1.1.7
8. Documentos de soporte del SG-SST → 2.5.1
9. Procedimiento para el diagnóstico de condiciones de salud → 3.1.1
10. Plan para la prevención y atención de emergencias → 5.1.1, 5.1.2
11. Plan de capacitación en SST → 1.2.1, 1.2.2, 1.2.3

## Cálculo y sincronización

- Cada indicador calcula su resultado como `score / weight × 100` de los
  estándares fuente encontrados en la autoevaluación del año.
- El estado se agrega con la misma regla de la autoevaluación: si algún
  estándar fuente es `No cumple`, el indicador queda `No cumple`; si hay
  parciales, queda `Parcial`; si falta evaluar alguno, queda `Pendiente`.
- El porcentaje de avance es `indicadores que cumplen / indicadores aplicables × 100`
  (excluye `No aplica`).
- Los indicadores base aparecen en 6.1.1 y en el Dashboard sin necesidad de
  guardarlos. Si el usuario ajusta meta, análisis o agrega indicadores propios
  de estructura, esos cambios se conservan y se reflejan en todas las vistas.
- Si se actualiza la autoevaluación o el estándar fuente, el Dashboard,
  Mediciones y 6.1.1 se actualizan automáticamente al refrescar la consulta.

## Archivos

- `frontend/src/features/tenant/sst/indicatorCatalog.ts`
- `frontend/src/features/tenant/sst/useSstIndicatorFamilies.ts`
- `frontend/src/features/tenant/sst/TenantSstMeasurementsPage.tsx`
- `frontend/src/features/tenant/sst/SstConsolidatedPage.tsx`
- `frontend/src/index.css`

## Prueba

```powershell
cd frontend
npx playwright test e2e/sst-workspaces-ux.spec.ts -g "estructura"
npx playwright test e2e/sgsst.spec.ts -g "Dashboard SG-SST es un dashboard|sincronizan"
```
