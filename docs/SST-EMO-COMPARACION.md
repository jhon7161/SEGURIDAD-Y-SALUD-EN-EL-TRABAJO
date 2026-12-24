# EMO y profesiograma: navegación, filtros y exportación

## Relación con los estándares

El módulo EMO es la pantalla operativa de exámenes, restricciones y
recomendaciones. No es una copia de los estándares:

| Pantalla | Uso |
| --- | --- |
| `/app/sst/salud/emo` | Consulta y gestión operativa de exámenes, restricciones y recomendaciones. |
| Estándar **3.1.4** | Evidencia y cumplimiento de evaluaciones médicas ocupacionales. |
| Estándar **3.1.6** | Evidencia y cumplimiento de restricciones y recomendaciones. |
| Indicadores **3.3** | Cálculo de resultados de accidentalidad, enfermedad laboral y ausentismo. |

Los encabezados de EMO incluyen accesos **Evidencia 3.1.4**, **Evidencia
3.1.6** e **Indicadores 3.3** para dejar clara la separación. En el dominio de
salud se muestra una nota explicativa.

## Navegación de salud ocupacional

El encabezado de EMO reúne en una sola fila **Volver al Dashboard**, **SVE**,
**Reubicaciones** y **Profesiograma**. Así los módulos relacionados quedan en un
punto único y el SVE no repite accesos. **SVE** y **Reubicaciones** solo se
muestran con `sst.medical.read`, porque sus rutas exponen información derivada
del EMO. Las acciones de gestión del EMO (**Evidencias**, **Avisar próximos
exámenes** y **Nuevo EMO**) permanecen en el encabezado del tablero.

Todas las pantallas del espacio de trabajo muestran un botón **Volver** en la
barra de contexto. El botón usa el historial del navegador y, si no hay una
página anterior dentro de la aplicación, regresa al consolidado `/app`. Las
pantallas con un flujo propio conservan además su enlace explícito, por ejemplo
**Volver al Dashboard** en el profesiograma.

## Exportación del profesiograma

El profesiograma se puede descargar completo, para todos los cargos, sin abrir
cada perfil:

- **Descargar PDF para IPS**: abre una vista de impresión con encabezado de la
  empresa, NIT, fecha de generación, resumen de cargos y una ficha por cargo con
  los EMO, paraclínicos y riesgos asociados. El documento está pensado para
  enviarse a la IPS y no incluye diagnósticos ni datos clínicos individuales.
- **Descargar Excel**: genera un CSV con BOM y separador `;` para abrirlo
  directamente en Excel. Incluye una fila por combinación de cargo, tipo de EMO
  y paraclínico; los cargos sin profesiograma también aparecen identificados.

Los cargos sin profesiograma vigente se listan como pendientes para que la IPS y
el responsable SST detecten brechas antes de programar exámenes. La consulta del
profesiograma incluye los datos públicos de la empresa (razón social, NIT y
contacto) sin exigir el permiso `settings.read`.

## Búsqueda sin cargar toda la planta

El formulario **Nuevo EMO** no descarga la lista completa de colaboradores. La
persona se busca por nombre o documento y el backend devuelve como máximo 50
coincidencias. La consulta solo se dispara desde 2 caracteres.

La búsqueda incluye dos tipos de persona:

- **Colaborador**: ficha existente, tenga o no cuenta activa.
- **Candidato**: postulación activa en el proceso de selección, aunque todavía
  no tenga ficha de colaborador ni usuario.

Los candidatos rechazados o ya contratados no aparecen. Cuando el candidato se
contrata, el EMO de ingreso que se programó durante la selección se vincula a la
nueva ficha del colaborador para conservar el historial.

## Filtros nuevos

Además de búsqueda, tipo, estado/resultado y sede, el listado permite filtrar
por:

- área;
- cargo;
- fecha desde;
- fecha hasta;
- diagnóstico o hallazgo (busca en el resultado, las notas y el concepto).

Los filtros se combinan y se aplican sobre los exámenes ya cargados. La lista
mantiene el comportamiento de mostrar 10 registros y **Ver todos**.

## Comparación por diagnóstico

Debajo de los filtros se muestra una tabla que agrupa los exámenes por el texto
de `result_summary` (diagnóstico o hallazgo) y cuenta:

- casos;
- aptos;
- aptos con restricciones;
- no aptos;
- última fecha.

Cada fila con hallazgo tiene un botón **Filtrar** para volver a la lista con ese
diagnóstico. La tabla de comparación usa los filtros de área, cargo y fechas,
pero no el filtro de diagnóstico, para que el usuario pueda comparar todos los
hallazgos mientras la lista está filtrada.

## Exportación

El CSV de EMO exporta la lista filtrada e incluye sede, área, cargo, tipo,
estado, concepto, diagnóstico/hallazgo, fechas y restricciones activas.

## API y base de datos

- `GET /v1/tenant/sst/occupational-exams/people?search=...` requiere
  `sst.manage`.
- `POST /v1/tenant/sst/occupational-exams` acepta `candidate_id` o
  `employee_id` (nunca ambos).
- `POST /v1/tenant/storage/upload-url` admite el propósito `emo_candidate` para
  adjuntar PDF de un candidato.
- Migración: `supabase/migrations/20261206000700_emo_candidate_scheduling.sql`.
- Funciones: `app.search_emo_people`, `app.emo_candidate_info` y
  `app.link_candidate_exams_to_employee`. Son `SECURITY DEFINER` porque SST no
  tiene permiso directo sobre reclutamiento; respetan la sede accesible y solo
  exponen identidad, cargo y vacante.

## Archivos

- `frontend/src/features/tenant/TenantEmoPage.tsx`
- `frontend/src/features/tenant/TenantProfesiogramPage.tsx`
- `frontend/src/features/tenant/profesiogramExport.ts`
- `frontend/src/features/tenant/TenantLayout.tsx`
- `backend/src/modules/tenant/profesiograms/service.ts`
- `backend/src/modules/tenant/emo/service.ts`
- `backend/src/routes/tenant/emo.ts`
- `backend/src/modules/tenant/storage/service.ts`
- `frontend/src/features/tenant/sst/TenantSstDomainPage.tsx`
- `frontend/src/features/tenant/sst/sstDomains.ts`
- `backend/test/integration/api-emo-people.test.ts`
- `frontend/e2e/sst-profesiograma.spec.ts`

## Prueba

```powershell
cd frontend
npx playwright test e2e/sst-profesiograma.spec.ts --project=chromium
```

```powershell
cd frontend
npx playwright test e2e/sgsst.spec.ts -g "candidato en selección"
```

```powershell
cd backend
$env:RUN_DB_INTEGRATION='1'
npx vitest run test/integration/api-emo-people.test.ts
```
