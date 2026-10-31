# Proposal

## Why

El sistema ya gestiona colaboradores y usuarios de la empresa, pero no cubre el ciclo previo de atracción y selección de talento. Falta un flujo estandarizado para solicitar personal, publicar vacantes, recibir postulaciones, evaluar candidatos y contratar, alineado con la normativa colombiana de selección (hoja de vida, verificación de referencias, pruebas, exámenes médicos y afiliación a seguridad social).

## What Changes

- Nueva capability `recruitment` con:
  - Requisición de personal (solicitud interna de vacante con perfil, sede, salario y justificación).
  - Publicación de vacantes en el portal público de la empresa.
  - Postulación de candidatos con carga de hoja de vida y datos básicos.
  - Selección: filtros, entrevistas, pruebas y registro de decisiones.
  - Contratación: conversión del candidato seleccionado en colaborador y contrato.
- Migraciones de base de datos para tablas de requisiciones, vacantes, candidatos, postulaciones, etapas de selección y contratos.
- Backend (rutas, servicios, guards) y frontend (páginas, formularios, vistas) para cada etapa.
- Integración con el módulo de empleados existente (creación de colaborador y contrato al contratar).
- Notificaciones a candidatos y revisores.

## Capabilities

### New Capabilities
- `recruitment`: flujo completo de selección de personal según normativa colombiana.

### Modified Capabilities
- (ninguna por ahora; la integración con empleados se hace vía servicio, sin cambio de requisitos existentes).

## Impact

- Nuevas tablas en schemas `hr` y `core`.
- Nuevas rutas backend `/v1/tenant/recruitment/*` y `/v1/public/vacancies/*`.
- Nuevas páginas frontend bajo `/app/reclutamiento/*` y `/empresa/:slug/vacantes`.
- Dependencias: módulo de empleados, documentos, notificaciones, storage.
