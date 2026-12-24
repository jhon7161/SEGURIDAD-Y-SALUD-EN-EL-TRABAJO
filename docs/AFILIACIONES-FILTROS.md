# Afiliaciones y desafiliaciones: filtros por estado

La página `/app/afiliaciones` permite separar a los colaboradores según el
estado de sus afiliaciones de seguridad social.

Los filtros trabajan sobre el colaborador, no sobre una entidad aislada. Así se
evita que al filtrar “ARL” desaparezcan las demás columnas de la misma persona.

## Filtros

| Filtro | Incluye |
|---|---|
| Todos | Colaboradores con al menos una afiliación registrada. |
| Afiliados | Al menos una afiliación activa o programada. |
| Desafiliados | Todas las afiliaciones registradas están terminadas. |
| Pendientes | Alguna afiliación está en `pending_disaffiliation`. |
| Mixtos | Tiene afiliaciones activas y terminadas al mismo tiempo. |

Cada filtro muestra el número de colaboradores que cumple la condición. Los
filtros se combinan con la búsqueda por nombre/documento y con la sede.

## Regla de estado

- **Activa o programada:** `active` o `scheduled`.
- **Terminada:** `terminated`.
- **Pendiente:** `pending_disaffiliation`.
- **Desafiliado:** el colaborador tiene registros y todos están terminados.
- **Mixto:** tiene al menos un registro activo/programado y otro terminado.

Las afiliaciones de los trabajadores se siguen leyendo de
`hr.social_security_affiliations`; no se creó una tabla, estado ni copia nueva.

## ARL de la empresa

La misma página incluye la tarjeta **ARL de la empresa**, independiente de la
ARL de cada colaborador:

- registra la ARL con la que la empresa tiene el contrato;
- guarda número de contrato, fecha de inicio, PDF y observaciones;
- al cambiar de ARL, la anterior queda como **Retirada** en el historial;
- la ARL vigente se usa como referencia al asignar la ARL de un trabajador;
- el estándar **1.1.4** lee esta misma fuente, sin duplicar datos.

Tabla: `sst.company_arl_contracts`. Migración:
`supabase/migrations/20261206000400_sst_company_arl_contracts.sql`. Endpoints:

- `GET /v1/tenant/affiliations/company-arl`
- `POST /v1/tenant/affiliations/company-arl`

Lectura permitida con `employee.read`, `sst.read` o `sst.manage`; escritura con
`employee.update` o `sst.manage`.

## Interfaz

- Fila de botones tipo píldora con conteo, encima de la matriz.
- Estado activo visible con `aria-pressed`.
- El botón **Limpiar filtros** restablece búsqueda, sede y estado.
- Encabezado con accesos directos a **Mapa PHVA** y **Consolidado SG-SST**.
- Las acciones **Asignar ARL a trabajador** y **Asignar ARL a empresa** comparten
  la misma fila del encabezado; el formulario de la ARL de empresa se abre desde
  allí y la tarjeta conserva el resumen y el historial.
- La tabla mantiene las columnas EPS, ARL, pensión y caja de compensación.

## Pruebas

```powershell
cd frontend
npx playwright test e2e/affiliations.spec.ts
```

La prueba verifica:

- que los filtros estén visibles y sean accesibles;
- que “Afiliados” y “Desafiliados” cambien el conjunto de filas;
- que “Todos” restablezca el estado;
- que la tarjeta **ARL de la empresa** abra el formulario de asignación;
- que no haya errores de consola;
- que Axe no reporte violaciones graves;
- que la página no desborde en 390 y 768 px.
