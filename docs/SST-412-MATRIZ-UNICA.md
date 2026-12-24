# 4.1.2 · Participación sin repetir la matriz GTC 45

> Actualizado el **24 de diciembre de 2026**.

## Decisión

El estándar **4.1.2** no guarda ni muestra una copia de la matriz de riesgos.
La matriz GTC 45 es única y se consulta directamente en **4.1.1** (integrada
en el estándar) o en `/app/sst/riesgos`. **4.1.2** se concentra en la
participación de todos los niveles y en la evidencia de que la identificación
de peligros se construyó con comités y responsable SST.

```text
4.1.1 / /app/sst/riesgos                4.1.2
Matriz GTC 45 única             <--      Participación, áreas, fechas y hallazgos
sst.risk_assessments                    sst.standard_records
sst.risk_controls                       (solo metadatos y participantes)
```

## Qué es cada cosa

| Elemento | Función |
|---|---|
| `4.1.1` | Metodología, alcance, fecha de aprobación y responsable + matriz GTC 45 embebida directamente. |
| `/app/sst/riesgos` | Matriz GTC 45 completa: peligros, probabilidad, consecuencia, nivel y controles. |
| `4.1.2` | Participantes detectados de comités y responsable SST, áreas cubiertas, última evaluación, próxima revisión y hallazgos. **No muestra filas de la matriz.** |
| `sst.standard_records` 4.1.2 | Registro liviano del estándar: conteos, participantes y fechas de sincronización. **No guarda filas de matriz.** |
| `sst.risk_assessments` / `sst.risk_controls` | Única fuente de verdad de los peligros y controles. |

## Cómo se actualiza

- Al abrir `/app/sst/riesgos` o `4.1.1`, la matriz se lee de las mismas tablas.
- Al crear, editar o archivar un peligro desde `4.1.1` o Riesgos, se actualiza
  el mismo registro y el backend sincroniza `4.1.2`.
- El registro de `4.1.2` se sincroniza con:
  - `risk_count`: peligros activos.
  - `control_count`: controles de esos peligros.
  - `participants`: integrantes activos de comités y responsable SST vigente.
  - `matrix_date`, `update_date`, `areas_covered` y `findings`: fecha de
    evaluación, última actualización, áreas cubiertas y resumen.
  - `auto_synced_at`: última sincronización.
- No hay botón **Cargar desde la matriz GTC 45** ni copia que recargar.

## Participación

La participación se detecta automáticamente desde:

- Integrantes activos de los comités (`sst.committee_members`): COPASST y
  Comité de Convivencia.
- Responsable SST vigente (`sst.sst_responsibles`).

La vista **Participantes en la identificación de peligros** muestra nombre,
fuente y rol o cargo. Si falta una persona, se agrega en **Comités** o en la
designación del responsable SST en **1.1.1** y el estándar lo refleja en la
siguiente sincronización.

## Estado del estándar

| Condición | Estado |
|---|---|
| Sin peligros | `draft` |
| Peligros, sin participantes | `in_progress` |
| Peligros y participantes | `complete` |
| Marcado como verificado | `verified` (se conserva) |

El estado se actualiza solo. La empresa puede usar el ajuste manual del
estándar si necesita otra lectura.

## Evidencia y enlaces

- El enlace **Abrir matriz GTC 45** lleva a la vista completa de Riesgos.
- En `4.1.2` no se incrusta nuevamente la tabla de peligros para evitar
  duplicidad y sobrecarga visual.
- El panel **Evidencias** del estándar sigue disponible para actas, listas de
  asistencia o PDF firmados.

## Compatibilidad

- Migración base: `supabase/migrations/20261129000200_sst_412_live_matrix.sql`.
- La sincronización del backend (`syncStandard412`) se conserva sin cambios.
- El componente `Standard412.tsx` reemplaza la matriz embebida por el panel de
  participación y resumen; ya no importa `TenantRisksPage`.
- El botón **Volver al estándar 4.1.2** del módulo de riesgos se conserva.
