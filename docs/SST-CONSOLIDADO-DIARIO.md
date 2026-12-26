# Consolidado SG-SST · Dashboard

> **Documento histórico (Consolidado retirado).** El Dashboard por componentes
> ya no existe como pantalla. `/app/sst` abre el **Ciclo anual**; el trabajo con
> estándares y componentes vive en **Mapa PHVA** (`?seccion=mapa`) con una
> botonera fija de 10 componentes y el estándar incrustado en la misma página.
> `?seccion=dashboard` redirige al Ciclo anual o al componente solicitado
> (`?seccion=mapa&componente=NN`) y `/app/sst/consolidado` redirige a
> `?seccion=ciclo`. Lo propio del Dashboard se reubicó: **Alertas y
> vencimientos** en Ciclo anual, **Documentos del SG-SST** y **Glosario SST**
> en Mapa PHVA y **Responsabilidades por perfil** en Diseño SG-SST (paso
> Dirección y RACI). Ver `docs/SST-ECOSISTEMA-CICLO-ANUAL.md`.

El Consolidado es un **Dashboard SG-SST** para gestionar los 60 estándares
oficiales agrupados en 10 componentes de gestión. Ya no muestra la Ruta SST por
fases, etapas, avisos, configuración ni auditoría dentro de la página.

Ruta: `/app/sst/consolidado` (`?year=AAAA&componente=05`).

## Estructura

1. **Cabecera:** título Dashboard SG-SST, marco Resolución 0312 de 2019,
   selector de año y plan aplicable (7, 21 o 60 estándares).
2. **Indicadores superiores:** 60 estándares, 10 componentes y 4 fases PHVA.
3. **Estado general de cumplimiento:** porcentaje ponderado sobre los estándares
   aplicables únicos, estándares cumplidos y conteo de parciales, no cumplen y
   pendientes.
4. **Distribución por ciclo PHVA:** dona y leyenda por Planear, Hacer, Verificar
   y Actuar.
5. **Componente más crítico:** componente con menor cumplimiento ponderado,
   acciones recomendadas y acceso a su detalle.
6. **Componentes de gestión:** grid de 10 componentes; al seleccionar uno se
   abre el detalle con pestañas:
   - **Actividades:** ítems propios del componente y estándares aplicables con
     estado y próxima fecha.
   - **Documentos:** estándares con evidencia registrada y evidencias
     compartidas entre componentes.
   - **Seguimiento:** métricas, distribución por estado y listado de estándares.
7. **Regla clave:** una evidencia se registra una sola vez y puede vincularse a
   varios componentes; el cumplimiento global siempre se calcula sobre los
   estándares únicos con la ponderación oficial.

Los ítems del dashboard abren los módulos y estándares existentes. No se crean
tablas ni registros paralelos. Los parámetros antiguos (`fase`, `etapa`,
`vista` y hashes) se limpian al entrar y las rutas antiguas redirigen al
dashboard.

### Indicadores de estructura, proceso y resultado

El dashboard incluye el bloque **Indicadores del SG-SST** con tres pestañas
sincronizadas:

- **Estructura · 11:** batería de los 11 aspectos del artículo 2.2.4.6.20 del
  Decreto 1072, calculada con la autoevaluación.
- **Proceso · 18:** indicadores del artículo 2.2.4.6.21 y de apoyo,
  sincronizados con el estándar 6.1.1, incluidos los propios.
- **Resultado · 15:** 6 indicadores mínimos de la Resolución 0312 (3.3.1 a
  3.3.6) y 9 resultados complementarios del artículo 2.2.4.6.22 calculados en
  vivo con sus fuentes, la autoevaluación como respaldo y 6.1.1 para el
  registro manual.

Se alimentan de la autoevaluación, las investigaciones AT/EL, el cuadro de
turnos y el estándar 6.1.1, sin botones de precarga. Un único botón lleva a
`/app/sst/cumplimiento/mediciones#estructura`, `#proceso` o `#resultado`.

## Componentes y rutas

| Componente | Ruta principal |
| --- | --- |
| EPP | `/app/sst/operacion/epp?tab=inventory` |
| Afiliaciones y desafiliaciones | `/app/afiliaciones` |
| EMO | `/app/sst/salud/emo` |
| Recomendaciones y restricciones | `/app/sst/salud/emo?tab=recommendations` |
| Personal potencialmente expuesto | `/app/sst/salud/emo?tab=highRisk` |
| Reubicaciones | `/app/sst/salud/reubicaciones` |
| Vigilancia epidemiológica · SVE | `/app/sst/salud/sve` |
| Batería psicosocial | `/app/sst/salud/sve?program=psicosocial` |
| Comités | `/app/sst/personas/comites` |
| Inducción | `/app/sst/personas/induccion` |
| Capacitación | `/app/sst/mejora?type=capacitacion` |
| Comunicación y casos | `/app/sst/comunicacion` |
| Casos por áreas (bandeja) | `/app/sst/comunicacion#casos`; `/app/sst/casos` redirige allí |
| Inspecciones | `/app/sst/inspecciones` (desde Hacer) |
| Emergencias | `/app/sst/emergencias` |
| Riesgos | `/app/sst/riesgos` |
| Higiene | `/app/sst/riesgos/higiene` |
| Entorno saludable | Estándares 3.1.8, 3.1.9 y 3.1.7 embebidos en `/app/sst/salud?seccion=entorno` y `/app/sst/entorno-saludable` sin saltar a PHVA |
| Rendición de cuentas | Estándar 2.6.1 cargado en línea en `/app/sst/direccion?seccion=rendicion`; `/app/sst/direccion/rendicion` redirige allí |
| Presupuesto | estándar 1.1.3 |
| Plan anual | `/app/sst/mejora?type=plan_anual` |
| Mejora | `/app/sst/mejora?type=mejora` |
| AT/EL | `/app/sst/mejora?type=atel` |
| Indicadores | `/app/sst/cumplimiento/mediciones` |
| Perfil sociodemográfico | `/app/sst/salud/sociodemografico` |

Todos los módulos principales incluyen **Volver al Dashboard**.

## ARL: asignar y cambiar

La página de afiliaciones ahora tiene el botón **Asignar / cambiar ARL** y
también abre el formulario directo con:

```text
/app/afiliaciones?action=arl
```

- Endpoint: `POST /v1/tenant/affiliations`.
- Tabla: `hr.social_security_affiliations`.
- Al cambiar ARL, la anterior queda terminada en el historial y se crea una
  nueva. No se borran soportes.
- El soporte PDF se guarda con el propósito `affiliation_certificate`.

## Emergencias, recursos y líneas

La página de emergencias incluye una sección **Recursos y líneas para atender la
emergencia**:

- Extintores, botiquines y camillas se leen de `sst.equipment`.
- Camillas se agregó como categoría de inspección en
  `/app/sst/inspecciones?type=camillas`.
- Las líneas de emergencia se guardan en `sst.emergency_contacts`.
- Migración: `supabase/migrations/20261206000100_sst_emergency_contacts.sql`.
- Endpoints: `GET/POST/PATCH/DELETE /v1/tenant/sst/emergency/contacts`.

Cada línea tiene tipo (ARL, EPS, ambulancia, bomberos, policía, defensa civil,
contacto interno u otro), teléfono, sede, disponibilidad 24 horas y notas.

## Entorno saludable

La captura paralela de `/app/sst/entorno-saludable` se retiró para no duplicar
los estándares:

- **3.1.8 Agua potable, servicios sanitarios y disposición de basuras.**
- **3.1.9 Eliminación de residuos sólidos, líquidos o gaseosos.**
- **3.1.7 Estilos de vida y entornos saludables.**

La pestaña **Entorno saludable** de Medicina laboral
(`/app/sst/salud?seccion=entorno`) y la ruta antigua
`/app/sst/entorno-saludable` cargan en línea los estándares 3.1.8, 3.1.9 y
3.1.7 con el mismo registro y sin redirigir al mapa PHVA. Los registros
históricos de `sst.management_records` se conservan; no se crean tablas nuevas.

## Comunicación y casos

Ruta única: `/app/sst/comunicacion`.

Reutiliza `SstCommunicationPanel` y `SstCasesPanel` en la misma página: canales,
reportes de colaboradores y bandeja completa de casos por áreas. La ruta
`/app/sst/casos` redirige a `/app/sst/comunicacion` conservando filtros;
`/app/sst/casos/nuevo` y `/app/sst/casos/:id` siguen siendo las pantallas de
creación y detalle.

## Reglas de uso

- Los 10 componentes agrupan los 60 estándares oficiales; cada estándar tiene un
  componente principal y relaciones de evidencia compartida.
- El cumplimiento global se calcula sobre estándares únicos y ponderación
  oficial; no se suman porcentajes de componentes.
- Una evidencia se registra una sola vez en su módulo o estándar de origen y se
  refleja en los componentes relacionados.
- El Consolidado no duplica datos ni formularios; cada ítem abre el módulo o
  estándar existente.
- Las acciones sensibles siguen protegidas por permisos (`sst.manage`,
  `employee.update`, `sst.read`, etc.).

## Pruebas

- `frontend/e2e/sgsst.spec.ts`: dashboard por componentes, KPIs, pestañas,
  evidencia compartida, regreso desde estándares y redirecciones.
- `frontend/e2e/sst-route.spec.ts`: el dashboard reemplaza la Ruta por fases y
  limpia parámetros antiguos.
- `frontend/e2e/sst-campaign.spec.ts`: dashboard, rutas antiguas e inicio.
- `frontend/e2e/sst-workspaces-ux.spec.ts`: componentes 09 y 03 abren sus
  módulos existentes.
