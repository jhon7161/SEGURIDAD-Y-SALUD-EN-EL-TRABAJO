# SST por actividad económica

## Alcance

La app adapta el SG-SST a la actividad económica de la empresa y de cada sede. Usa la tabla oficial del Sistema General de Riesgos Laborales y perfiles sectoriales configurables. No inventa clases de riesgo ni obligaciones legales.

## Fuente oficial

- **Actividades y clase de riesgo:** Anexo I del **Decreto 768 de 2022**, que actualiza la tabla de clasificación de actividades económicas del SGRL y adopta la CIIU Rev. 4 A.C. Contiene **1.104 actividades** de 7 dígitos.
- **Estructura CIIU:** DANE, estructura detallada CIIU Rev. 4 A.C. 2022. Se completan cinco clases que la publicación 2022 no lista pero que hacen parte de la CIIU 4 A.C. y de la tabla SGRL: 1030, 3210, 6514, 7110 y 8890.
- **URL de la tabla:** https://www.funcionpublica.gov.co/eva/gestornormativo/documentos/anexo_tecnico_decreto-768-2022.pdf
- **URL de la estructura:** https://www.dane.gov.co/files/sen/nomenclatura/ciiu/Estructura-detallada-CIIU-4AC-2022.xlsx

Cada actividad conserva `source_decreto`, `source_url`, `source_version` y `loaded_at`.

## Código de 7 dígitos

```
1 8610 01
│ │    └── código adicional de subactividad (2 dígitos)
│ └─────── clase CIIU Rev. 4 A.C. (4 dígitos)
└───────── clase de riesgo (1 = I, 2 = II, 3 = III, 4 = IV, 5 = V)
```

El nivel de riesgo se deriva de la clase: 1 → I, 2 → II, 3 → III, 4 → IV, 5 → V.

## Modelo de datos

| Tabla | Propósito |
|---|---|
| `sst.ciiu_sections` | 21 secciones CIIU. |
| `sst.ciiu_divisions` | 88 divisiones. |
| `sst.ciiu_groups` | 246 grupos. |
| `sst.ciiu_classes` | Clases CIIU de 4 dígitos. |
| `sst.sgrl_activities` | 1.104 actividades oficiales con clase de riesgo. |
| `sst.critical_activity_catalog` | Actividades críticas y mediciones sugeridas. |
| `sst.activity_profiles` | Perfiles sectoriales configurables. |
| `sst.activity_profile_rules` | Regla por sección, división, clase o actividad. |
| `sst.activity_profile_hazards` | Peligros prioritarios del perfil. |
| `sst.activity_profile_epp` | EPP sugerido por código. |
| `sst.activity_profile_exams` | EMO sugerido y frecuencia. |
| `sst.activity_profile_critical_activities` | Actividades críticas sugeridas. |
| `sst.activity_profile_standards` | Estándares prioritarios dentro del set aplicable. |
| `sst.tenant_activity_settings` | Actividad principal, uso del riesgo y ajuste manual. |
| `sst.tenant_secondary_activities` | Actividades secundarias. |
| `sst.site_activity_settings` | Actividad y ajuste por sede. |
| `sst.tenant_critical_activities` | Actividades críticas registradas por la empresa. |

## Resolución del perfil

La regla más específica gana:

```
actividad > clase CIIU > división > sección > sin perfil
```

La función `app.resolve_activity_profile(code)` devuelve el perfil aplicable. Si no hay perfil, la actividad sigue funcionando con el riesgo oficial y el set calculado por trabajadores/riesgo; la UI muestra “perfil pendiente”.

## Riesgo efectivo

`app.resolve_tenant_effective_risk(tenant_id)` aplica este orden:

1. Ajuste manual vigente (`risk_override`).
2. Riesgo de la actividad principal si `use_activity_risk` está activo.
3. Riesgo registrado en `core.tenants.risk_level`.

El riesgo efectivo se copia a `sst.tenant_profiles.risk_level` y a `core.tenants.risk_level` como actualización de sistema. Así el plan y la nómina usan el mismo riesgo.

La sede resuelve su riesgo con `risk_override` → actividad de la sede → riesgo propio de la sede → riesgo de la empresa. Una sede sin actividad no fuerza por sí sola los 60 estándares; solo lo hace si tiene riesgo propio o actividad de riesgo IV–V.

## Set de estándares

La regla base se conserva:

| Trabajadores | Riesgo | Set |
|---|---|---|
| ≤ 10 | I–III | 7 |
| 11–50 | I–III | 21 |
| > 50 | cualquiera | 60 |
| cualquiera | IV–V | 60 |

Además, si la empresa tiene una actividad crítica activa y `force_full_set_on_critical` está activo, usa 60 y explica el motivo. Si una sede tiene riesgo IV–V, también usa 60. La regla es configurable y el motivo se guarda en `sst.tenant_profiles.rationale`.

## Perfiles sembrados

Se cargan 24 perfiles: 21 por sección CIIU y perfiles específicos para:

- Salud (división 86).
- Construcción (41–43).
- Minería (05–09).
- Fabricación química (20).
- Transporte (49).
- Educación (85).
- Alimentos (56).
- Agricultura (01–03).
- Tecnología (62).

Los perfiles incluyen peligros, EPP, EMO, actividades críticas y estándares prioritarios. Son **sugerencias configurables**; no crean entregas de EPP, EMO ni evidencias automáticamente.

## API

- `GET /v1/tenant/sst/economic-activities?search=&risk=&section=&division=&page=&page_size=`
- `GET /v1/tenant/sst/economic-activities/:code`
- `GET /v1/tenant/sst/economic-activity`
- `PUT /v1/tenant/sst/economic-activity`
- `PUT /v1/tenant/sst/economic-activity/sites/:siteId`
- `GET /v1/tenant/sst/economic-activity/preview/:code`
- `GET /v1/tenant/sst/critical-activities`
- `POST /v1/tenant/sst/critical-activities`
- `DELETE /v1/tenant/sst/critical-activities/:id`

Permisos: `sst.read` para consultar, `sst.manage` para modificar. El catálogo global es de solo lectura para las empresas.

## UI

`/app/sst/direccion/actividad-economica` permite:

- Buscar por código, clase CIIU o texto.
- Seleccionar actividad principal y secundarias.
- Ver riesgo efectivo, set y perfil sugerido.
- Ajustar el riesgo con motivo.
- Configurar la actividad y el riesgo de cada sede.
- Registrar o retirar actividades críticas.
- Ir a riesgos, EPP, EMO e higiene con el contexto del perfil.

La autoevaluación muestra la actividad, el perfil y el set aplicable, con enlace a la configuración.

## Datos demo

`demo-integral` (Clínica Demo Integral) tiene:

- Actividad principal `3861001` (CIIU 8610, hospitales y clínicas).
- Riesgo V con ajuste demo justificado.
- Perfil `Q_HEALTH`.
- Cuatro actividades críticas: radiaciones ionizantes, biológico, químicos y ergonomía.
- 60 estándares aplicables.

El seed es idempotente y no toca otras empresas.

## Pruebas

```powershell
cd backend
npx vitest run test/economic-activity.test.ts
$env:RUN_DB_INTEGRATION='1'; npx vitest run --config vitest.integration.config.ts test/integration/api-economic-activity.test.ts

cd ..\frontend
npx playwright test --reporter=list -g "actividad económica|guarda la actividad principal"
```

## Limitaciones de esta fase

- Los perfiles sectoriales son una configuración inicial; deben validarse con el responsable SST y la ARL.
- No se implementa todavía la edición de perfiles desde una pantalla de plataforma; se administran con permisos de plataforma.
- No se reemplaza la evaluación de riesgos GTC-45 ni la clasificación de la ARL.
- Las actividades críticas alimentan el set y el perfil, pero el módulo completo de trabajadores de alto riesgo y mediciones periódicas se implementa en el cambio `add-specific-sst-standard-modules`.
