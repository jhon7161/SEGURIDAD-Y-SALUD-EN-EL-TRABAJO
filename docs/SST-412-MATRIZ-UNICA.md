# 4.1.2 · Una sola matriz GTC 45

> Vigente desde el **29 de noviembre de 2026**.

## Decisión

El estándar **4.1.2** ya no guarda una copia de la matriz de riesgos. Usa la
misma matriz operativa de `/app/sst/riesgos` y se actualiza sola.

```text
/app/sst/riesgos                        4.1.2
Matriz GTC 45 operativa         <-->     Misma matriz, embebida
sst.risk_assessments                    sst.standard_records
sst.risk_controls                       (solo metadatos y participantes)
```

## Qué es cada cosa

| Elemento | Función |
|---|---|
| `/app/sst/riesgos` | Matriz GTC 45 completa: peligros, probabilidad, consecuencia, nivel y controles. |
| `4.1.2` | La misma matriz, dentro del estándar, con el resumen de participación. |
| `sst.standard_records` 4.1.2 | Registro liviano del estándar: conteos, participantes y fecha de sincronización. **No guarda filas de matriz.** |
| `sst.risk_assessments` / `sst.risk_controls` | Única fuente de verdad de los peligros y controles. |

## Cómo se actualiza

- Al abrir `/app/sst/riesgos` o `4.1.2`, la matriz se lee de las mismas tablas.
- Al crear, editar o archivar un peligro desde cualquiera de las dos pantallas,
  se actualiza el mismo registro y ambas vistas se refrescan.
- Al crear o cambiar un control, también se actualiza el conteo del estándar.
- El registro de 4.1.2 se sincroniza en el backend:
  - `risk_count`: peligros activos.
  - `control_count`: controles de esos peligros.
  - `participants`: integrantes activos de comités y responsable SST vigente.
  - `matrix_date`, `update_date`, `areas_covered` y `findings`: se completan
    con la fecha de evaluación, la última actualización, las áreas cubiertas y
    el resumen de la matriz.
  - `auto_synced_at`: última sincronización.
- No hay botón **Cargar desde la matriz GTC 45**. Ya no existe la copia que
  había que recargar.

## Participación

La participación se detecta automáticamente desde:

- Integrantes activos de los comités (`sst.committee_members`).
- Responsable SST vigente (`sst.sst_responsibles`).

Si falta una persona, se agrega en **Comités** o en **Rendición de cuentas**.
El estándar 4.1.2 toma el cambio en la siguiente sincronización.

## Estado del estándar

| Condición | Estado |
|---|---|
| Sin peligros | `draft` |
| Peligros, sin participantes | `in_progress` |
| Peligros y participantes | `complete` |
| Marcado como verificado | `verified` (se conserva) |

El estado se actualiza solo. La empresa puede usar el ajuste manual del
estándar si necesita otra lectura.

## Evidencia

La matriz GTC 45 es la evidencia principal. El panel **Evidencias** del
estándar sigue disponible para adjuntar actas, listas de asistencia o PDF
firmados. Esos archivos se guardan como evidencia del estándar, no como una
matriz paralela.

## Migración y compatibilidad

- Migración: `supabase/migrations/20261129000200_sst_412_live_matrix.sql`.
- Limpia `matrix_rows` y `matrix_columns` del registro 4.1.2 existente.
- Crea el registro en empresas que ya tienen peligros y aún no tenían 4.1.2.
- El componente `Standard412.tsx` renderiza `TenantRisksPage` en modo
  embebido.
- El botón **Volver al estándar 4.1.2** del módulo de riesgos se conserva.
- El enlace **Abrir matriz GTC 45** del estándar lleva a la pantalla completa.

## Otros estándares con matrices

La misma lógica se aplicó a las matrices que se alimentan de otros módulos:

- Ya no existe el botón **Cargar desde…** en ningún estándar.
- Al abrir el estándar, las filas faltantes se agregan automáticamente por su
  `source_ref` o por la clave de coincidencia definida.
- Las filas existentes y los ajustes manuales se conservan.
- Si el usuario elimina una fila, no se vuelve a agregar en esa sesión.
  Para excluirla de forma permanente, desactívala en el módulo de origen
  (profesiograma, comité, brigada, medición o investigación).
- **3.1.3** importa automáticamente los perfiles del profesiograma, sin el botón
  **Importar perfiles**.
- **3.1.2** carga las actividades básicas de ley de forma automática.
- **2.6.1, 3.2.1, 3.2.2, 3.3.2 a 3.3.6, 4.1.1, 4.1.4, 5.1.1, 5.1.2 y 6.1.1**
  también completan sus filas solas.
- **4.2.1, 4.2.2, 4.2.4 y 4.2.5** ya lo hacían con sincronización automática y
  ahora comparten el mismo mecanismo.

## Pruebas

- `frontend/e2e/standard-workspaces.spec.ts`: **68/68**, incluida la prueba
  de 4.1.2 sin botón de recarga, el enlace a la matriz GTC 45 y el formulario
  **Nuevo peligro**.
- `backend`: **195/195** pruebas y typecheck.
- `frontend`: typecheck, build, cobertura de 60 estándares y lint sin errores.
- Verificación manual: crear un peligro en 4.1.2 y confirmar que aparece en
  `/app/sst/riesgos`, y viceversa.
