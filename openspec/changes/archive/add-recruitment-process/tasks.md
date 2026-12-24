# Tasks

## 1. Base de datos
- [x] 1.1 Crear migraciÃ³n con tablas `job_requisitions`, `vacancies`, `candidates`, `applications`, `selection_stages`, `selection_decisions`, `employment_contracts` y verificar `npx supabase db push` exitoso.
- [x] 1.2 Crear vistas pÃºblicas `public.vacancies` con SECURITY DEFINER y verificar consulta como app_backend.
- [x] 1.3 Crear RLS policies por tenant y verificar con tests de acceso.

## 2. Backend
- [x] 2.1 Crear mÃ³dulo `recruitment` (schemas, service, routes) para requisiciones y verificar typecheck.
- [x] 2.2 Implementar endpoints de vacantes pÃºblicas y postulaciones y verificar con curl.
- [x] 2.3 Implementar endpoints de selecciÃ³n y contrataciÃ³n y verificar integraciÃ³n con empleados.
- [x] 2.4 Agregar guards y permisos y verificar 403 sin permiso.

## 3. Frontend
- [x] 3.1 Crear pÃ¡ginas de requisiciones y vacantes en `/app/reclutamiento` y verificar navegaciÃ³n.
- [x] 3.2 Crear pÃ¡gina pÃºblica de vacantes `/empresa/:slug/vacantes` y verificar render.
- [x] 3.3 Crear formularios de postulaciÃ³n y selecciÃ³n y verificar validaciÃ³n.
- [x] 3.4 Crear vista de contrataciÃ³n y verificar creaciÃ³n de colaborador.

## 4. IntegraciÃ³n y pruebas
- [x] 4.1 Agregar tests backend para flujo completo y verificar `npm test`.
- [x] 4.2 Verificar typecheck y build frontend.

## Workflow follow-up
- Archivar el change tras revisiÃ³n.
- Verificar el resultado archivado.

