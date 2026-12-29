# Auditoría de código y limpieza del 29 de diciembre de 2026

## Alcance y límites

La revisión partió de `4eed6b9` en `main`. Se inventariaron 1.266 archivos
versionados. El recorrido de dependencias analizó las importaciones,
reexportaciones, importaciones dinámicas con rutas literales y referencias CSS
desde los puntos de entrada del cliente y el servidor. También se contrastaron
los resultados con scripts, pruebas, rutas y documentación.

La revisión manual se concentró en los candidatos a eliminación y en los
flujos con referencias inconsistentes. El análisis estático puede omitir
nombres construidos en ejecución o usos externos. La revisión no certifica
el cumplimiento normativo ni el funcionamiento de cada flujo en producción.
Se usaron datos simulados y bases efímeras sin modificar empresas de Supabase.

## Cambios y comprobaciones

- Se retiraron 14 archivos de código y estilos sin uso. Incluían un prototipo
  de botón, pantallas antiguas de perfil, tallas y campaña y componentes
  reemplazados de estándares, indicadores y compras. Se conservaron las
  redirecciones y los controles automáticos sobre componentes obsoletos.
- Se retiraron cinco ilustraciones SVG sin referencias y 130 líneas de CSS
  exclusivas de los componentes retirados. El CSS compilado disminuyó 1.686
  bytes sin comprimir.
- Se quitó una propiedad duplicada de los datos simulados y se simplificó el
  generador del inventario. Ahora Node carga `tsx` desde el backend sin depender
  de la ruta interna del ejecutable.
- En el recorrido de fuentes quedaron 3 de los 17 archivos inicialmente sin
  importadores. No se detectaron importaciones locales sin resolver.
- Los 174 archivos JavaScript de producción coinciden con los de la versión
  anterior al normalizar las referencias con identificadores de compilación.
  El inventario generado antes y después conserva las 107 rutas, 485 endpoints
  del backend, 234 tablas identificadas en el código y 60 estándares.
  Son recuentos del repositorio y pueden diferir de una instalación en uso.

| Comprobación local | Resultado |
| --- | --- |
| Backend con TypeScript, ESLint y compilación | Correcto |
| Pruebas del backend | 368 aprobadas y 146 omitidas |
| Frontend con TypeScript y compilación Vite | Correcto, con advertencia por tamaño |
| Oxlint del frontend | 140 advertencias previas pendientes, 3 menos que al inicio, sin errores |
| Playwright de egresos y devolución de EPP | 8 aprobadas entre escritorio y móvil |
| Guía de módulos con respuestas simuladas | 7 de 7 escenarios aprobados |
| Estándares, prevención, borradores y seguimiento | 60 componentes de estándar, 64 peligros con propuesta, 15 escenarios y 125 fichas en los controles correspondientes |
| Aislamiento anual y controles de riesgos en PGlite | Ambos scripts aprobados con datos sintéticos |

Los controles de catálogo verifican estructura y cobertura de las muestras.
La cantidad de fichas por sí sola no acredita que se cubran todas las
profesiones. La integración con un proyecto real de pruebas y las pruebas
de extremo a extremo completas requieren un entorno aislado.

## Brechas por orden de intervención

| Prioridad | Evidencia del repositorio | Mejora y criterio para cerrarla |
| --- | --- | --- |
| Alta | En `backend/src/modules/tenant/epp/service.ts` el presupuesto usa el año actual. La consulta de entregas recorta a 200 filas antes del filtrado de año, mes, área y cargo en `TenantEppPage.tsx`. | Enviar la vigencia al servidor y validar allí los filtros antes de paginar. Calcular los totales sobre todo el conjunto filtrado. Probar dos vigencias, dos sedes y más de 200 entregas, incluida la más antigua. |
| Alta | En `useStandardRecordForm.ts` el guardado completa por separado los identificadores de usuario y de empleado. Un registro parcial podría combinar datos de dos responsables. | Resolver la designación como una sola persona. Conservar el registro explícito y comprobar su identidad antes de completar el dato faltante. Probar ambos identificadores parciales y cambio de responsable en 1.1.1. |
| Alta | En `InitialEvaluationTwoYearPanel`, `Standard321Accidents` y `Standard323` hay enlaces a `#analisis-atel`. `TenantSstMeasurementsPage` interpreta el destino como el grupo Resultado. | Definir una vista accesible desde los tres enlaces con la empresa, el año y los permisos originales. Vincular eventos por identificador y probar que adjuntar dos soportes al mismo caso no aumente el indicador. |
| Alta | Los controles de integración de `.github/workflows/ci.yml` necesitan un destino de prueba independiente. Las pruebas que preparan empresas temporales requieren aislamiento. | Validar el destino con `.github/scripts/check-sst-target.mjs`, usar secretos exclusivos del entorno de pruebas y ejecutar integración y E2E. Mantener el bloqueo del proyecto con empresas reales. |
| Media | El catálogo en TypeScript contiene `03.externos.population_type`. La migración inicial de `sst.sg_components` carece de ese campo. | Contrastar primero las definiciones instaladas, sin leer registros personales. Acordar la fuente única, versionar cambios con una migración nueva y verificar que se preserven los registros históricos. |
| Media | `NotificationsPanel.openExit` abre EMO o EPP sin indicar la vigencia. | Definir el año del egreso en el enlace y verificar la navegación desde un año anterior, también al usar Atrás. |
| Media | `enterprise-ux.spec.ts` espera una imagen WebP y la portada actual dibuja `SafetyScene` en SVG. | Comprobar la escena real, la accesibilidad, los botones y los márgenes en ambos tamaños de pantalla antes de retirar la imagen anterior. |
| Media | Dos scripts de pruebas importan PGlite sin declararlo en el paquete del backend. | Declarar la dependencia de desarrollo, actualizar el archivo de bloqueo y ejecutar ambos scripts desde una instalación limpia en CI. |
| Mantenimiento | Vite muestra 504,32 kB para el JavaScript de entrada. El CSS global suma 27.540 líneas. Los archivos de turnos y EPP superan 3.000 líneas cada uno. | Medir carga y cobertura CSS por pantalla. Separar por flujo empezando por el presupuesto y las entregas. Vigilar tamaño, tiempos y regresiones. Priorizar las advertencias de efectos y dependencias de React. |

## Archivos conservados deliberadamente

- `frontend/src/features/tenant/sst/components/AtelStatisticsPanel.tsx` contiene
  el análisis al que apuntan los enlaces. La lógica que infiere eventos a partir
  de evidencias FURAT y FUREL requiere validación antes de volver a mostrarla.
- `backend/src/modules/tenant/sgsst/componentCatalog.ts` sirve para conciliar
  la diferencia con la migración del catálogo. El servicio lee
  `sst.sg_components` en tiempo de ejecución.
- `backend/src/types/database.ts` es el destino de la generación de tipos
  documentada en `backend/docs/SUPABASE.md`.
