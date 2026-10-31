# Design

## Context

El módulo de empleados ya existe (colaboradores, perfiles de cargo, documentos). El reclutamiento se integra creando un colaborador y contrato al final del flujo. Ver proposal.md para motivación.

## Goals / Non-Goals

**Goals:**
- Modelo de datos para requisición, vacante, candidato, postulación, etapas y contratación.
- API backend y UI para cada etapa.
- Portal público de vacantes por empresa.

**Non-Goals:**
- Integración con portales externos de empleo (LinkedIn, etc.) en esta fase.
- Firma electrónica de contratos.
- Pruebas psicotécnicas automatizadas.

## Decisions

- **Tablas en schema `hr`**: `job_requisitions`, `vacancies`, `candidates`, `applications`, `selection_stages`, `selection_decisions`, `employment_contracts`.
- **Vacantes públicas**: reutilizar `public.tenant_pages` pattern; crear vista `public.vacancies` con SECURITY DEFINER.
- **Postulación**: candidatos sin cuenta de Auth; se crea usuario solo al contratar.
- **Contratación**: reutilizar `createEmployee` + nuevo `employment_contracts`.

## Risks / Trade-offs

- [Riesgo] Volumen de candidatos → paginación y filtros.
- [Riesgo] Datos sensibles de candidatos → RLS y permisos estrictos.

## Migration Plan

1. Migración de tablas.
2. Backend services/routes.
3. Frontend pages.
4. Pruebas.

## Open Questions

- ¿Se requiere aprobación multi-nivel de requisiciones? (asumido: un aprobador).
- ¿Se deben guardar archivos de hoja de vida en storage bucket existente? (asumido: sí, bucket `employee-documents`).
