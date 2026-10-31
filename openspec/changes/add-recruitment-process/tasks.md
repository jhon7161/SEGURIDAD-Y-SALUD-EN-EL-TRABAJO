# Tasks

## 1. Base de datos
- [ ] 1.1 Crear migración con tablas `job_requisitions`, `vacancies`, `candidates`, `applications`, `selection_stages`, `selection_decisions`, `employment_contracts` y verificar `npx supabase db push` exitoso.
- [ ] 1.2 Crear vistas públicas `public.vacancies` con SECURITY DEFINER y verificar consulta como app_backend.
- [ ] 1.3 Crear RLS policies por tenant y verificar con tests de acceso.

## 2. Backend
- [ ] 2.1 Crear módulo `recruitment` (schemas, service, routes) para requisiciones y verificar typecheck.
- [ ] 2.2 Implementar endpoints de vacantes públicas y postulaciones y verificar con curl.
- [ ] 2.3 Implementar endpoints de selección y contratación y verificar integración con empleados.
- [ ] 2.4 Agregar guards y permisos y verificar 403 sin permiso.

## 3. Frontend
- [ ] 3.1 Crear páginas de requisiciones y vacantes en `/app/reclutamiento` y verificar navegación.
- [ ] 3.2 Crear página pública de vacantes `/empresa/:slug/vacantes` y verificar render.
- [ ] 3.3 Crear formularios de postulación y selección y verificar validación.
- [ ] 3.4 Crear vista de contratación y verificar creación de colaborador.

## 4. Integración y pruebas
- [ ] 4.1 Agregar tests backend para flujo completo y verificar `npm test`.
- [ ] 4.2 Verificar typecheck y build frontend.

## Workflow follow-up
- Archivar el change tras revisión.
- Verificar el resultado archivado.
