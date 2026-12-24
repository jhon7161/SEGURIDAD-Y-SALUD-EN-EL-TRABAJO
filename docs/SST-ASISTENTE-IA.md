# Asistente SST local (sin API externa)

El módulo SST incluye un **Asistente SST** flotante que responde preguntas sobre:

1. **Normativa vigente de SST y Talento Humano** (qué exige, artículo, responsable, evidencia, fuente oficial).
2. **Funcionamiento exacto de la app**: rutas, pasos, botones, permisos y errores frecuentes.
3. **Indicadores**: fórmulas, metas, fuente de datos y resultado actual de la empresa.
4. **Diagnóstico de brechas**: autoevaluación, plan anual, acciones, controles, alertas, auditoría e indicadores.
5. **Glosario y control de vigencia**: qué significa un término y qué normas están derogadas o pendientes de verificar.

Funciona **100 % local en el frontend**: no requiere API key, no tiene costo por consulta y no envía datos a proveedores externos de IA. Usa un motor determinista de búsqueda y reglas sobre una base de conocimiento curada.

## 1. Cómo se usa

- En cualquier pantalla del espacio de trabajo `/app` (SST, Talento Humano, Nómina, Administración, etc.) aparece el botón flotante **Asistente SST** (abajo a la derecha).
- Al abrirlo se muestra un panel lateral con:
  - preguntas sugeridas según la ruta actual y los datos de la empresa;
  - campo de texto (Enter envía, Shift + Enter hace salto de línea);
  - respuestas con secciones, enlaces internos a módulos/estándares, fuentes oficiales y botón **Copiar respuesta**;
  - botón **Nueva** para iniciar otra conversación.
- El historial vive en `sessionStorage` por empresa y usuario (se borra al cerrar la pestaña); se conservan los últimos 40 mensajes.
- `Esc` o el botón × cierran el panel; en móvil ocupa toda la pantalla y al abrir un enlace se cierra para mostrar el destino.
- El panel atrapa el foco mientras está abierto y lo devuelve al botón flotante al cerrarse.

## 2. Base de conocimiento

| Fuente | Archivo | Uso |
|---|---|---|
| Catálogo legal SST | `frontend/src/features/tenant/sst/sstLegalCatalog.ts` | Normas vigentes, alertas, glosario y obligaciones del Capítulo 6 |
| Fichas ampliadas y temas legales | `frontend/src/features/tenant/sst/assistant/legalKnowledge.ts` | Puntos clave, acciones por norma, novedades 2025-2026, normas derogadas y cola de verificación |
| Estándares 0312 | `standardDefinitions.generated.ts`, `standardGuidance.generated.ts` y `standardLegalBasis.ts` | Qué exige cada estándar, pasos, evidencia, errores frecuentes y base legal |
| Indicadores | `indicatorCatalog.ts` | Fórmulas, metas, definición, interpretación y fuente de estructura, proceso y resultado |
| Conocimiento funcional de la app | `assistant/appKnowledge.ts` | Fichas de módulos reales (ruta, pasos, permisos, datos, errores), incluidas Cumplimiento anual, Calendario, Cierre anual, PESV, AT/EL, Convivencia y plantillas de plataforma; preguntas frecuentes |
| Talento Humano | `assistant/hrKnowledge.ts` | Contratación, seguridad social, jornada, licencias, lactancia, acoso, teletrabajo, riesgo psicosocial, inclusión, privacidad, terminación y nómina |
| Contexto de la empresa | `assistant/useSstAssistantContext.ts` | Autoevaluación, Dashboard/alertas e indicadores agregados mediante los hooks existentes |

### Reglas de vigencia

- Las normas derogadas o reemplazadas **no están en el catálogo vigente** y se responden desde la ficha histórica `Normas derogadas o reemplazadas en SST`.
- Las novedades reportadas sin confirmación oficial (por ejemplo Resolución 610 de 2026, Resolución 908 de 2025 o Decreto 1036 de 2026) se responden desde la ficha **Novedades reportadas pendientes de verificación oficial** y nunca se presentan como vigentes.
- Cada respuesta normativa cita la fuente oficial (Gestor Normativo, Régimen Legal de Bogotá, Ministerio o entidad) y muestra un aviso de verificación.
- El **Ciclo anual SG-SST** (`/app/sst`) tiene ficha propia en `appKnowledge.ts`, con preguntas frecuentes sobre diseño guiado, puntaje verificado vs declarado y cierre. Los enlaces de las respuestas se normalizan a las rutas canónicas con `frontend/src/lib/canonicalAppPath.ts` y el contexto de pantalla se traduce con `legacyAssistantPath` en `TenantLayout.tsx`.

## 3. Arquitectura

```
frontend/src/features/tenant/
├── TenantLayout.tsx                    # Botón flotante + monta el panel al abrir (toda la app /app)
└── sst/assistant/
    ├── types.ts                        # Contrato de respuestas, mensajes y contexto
    ├── appKnowledge.ts                 # Módulos/rutas/pasos + preguntas frecuentes
    ├── hrKnowledge.ts                  # Fichas de Talento Humano
    ├── legalKnowledge.ts               # Fichas ampliadas, derogadas, novedades y cola de verificación
    ├── engine.ts                       # Normalización, sinónimos, ranking, intención y renderizado
    ├── useSstAssistantContext.ts       # Contexto agregado de empresa con hooks existentes
    └── SstAssistantPanel.tsx           # UI accesible, historial de sesión, sugerencias y fuentes
```

### Flujo de una consulta

1. `parseQuery` normaliza tildes/mayúsculas, extrae códigos de estándar (`3.1.4`), referencias normativas (`Resolución 1843 de 2025`) y clasifica la intención (`help`, `diagnosis`, `standard`, `indicator`, `howto`, `norm`, `hr`, `general`).
2. `buildIndex` construye una sola vez el índice con estándares, catálogo legal, fichas legales, alertas, Talento Humano, módulos, preguntas frecuentes, indicadores, glosario y obligaciones.
3. `searchDocs` puntúa por coincidencia en título, palabras clave y cuerpo, con sinónimos, tallo simple, cobertura de términos, frase exacta, código de estándar y referencia normativa. Aplica un impulso según la intención.
4. Si la confianza es insuficiente, responde con honestidad que no encontró una respuesta verificada y sugiere temas; no inventa.
5. El renderizador correspondiente arma secciones, enlaces internos, fuentes y sugerencias. Para estándares, normas, Talento Humano, indicadores y diagnóstico añade el estado real de la empresa cuando el usuario tiene `sst.read`.

### Diagnóstico de la empresa

El asistente reutiliza la caché de:

- `useGetSstSelfAssessmentQuery` (autoevaluación y población);
- `useSstDashboardAttention` (plan anual, acciones, riesgos, controles, auditoría, capacitación, documentos y revisión);
- `useSstIndicatorFamilies` (indicadores de estructura, proceso, resultados oficiales y complementarios).

No consulta historias clínicas, diagnósticos ni datos personales individuales. Para los indicadores oficiales 3.3.4 y 3.3.5 muestra la meta y el umbral oficial del artículo 30 en “por cada 100.000”, aunque el registro 6.1.1 conserve metas antiguas.

## 4. Privacidad y límites

- Sin proveedor de IA, sin API key y sin llamadas de red del asistente.
- El contexto se limita a datos agregados y requiere `sst.read`; si no está disponible, responde en modo “Solo consulta”.
- No realiza diagnósticos médicos, no da asesoría jurídica vinculante y no reemplaza al médico laboral, abogado laboralista o asesor SST con licencia.
- Las respuestas normativas son orientativas y citan la fuente para verificación antes de una decisión o inspección.
- Los enlaces a fuentes oficiales abren en pestaña nueva con `rel="noreferrer noopener"`.

## 5. Cómo ampliar el conocimiento

- **Nueva norma vigente:** agrégala a `SST_LEGAL_CATALOG` (con estado, artículo, requisito, evidencia, URL y etiquetas). Si requiere detalle práctico, añade una entrada en `LEGAL_DEEP_DIVES` usando el mismo `id`.
- **Norma derogada:** elimínala del catálogo vigente y actualiza la ficha histórica en `legalKnowledge.ts` y las referencias de `standardLegalBasis.ts`.
- **Novedad por verificar:** añádela a la ficha `topic-por-verificar` con su estado “por verificar”; no la cargues en el catálogo hasta confirmar el texto oficial.
- **Nuevo módulo o cambio de ruta:** actualiza `APP_MODULES` en `appKnowledge.ts` y, si aplica, `suggestionsForPath`.
- **Pregunta frecuente:** añádela a `APP_FAQS` con respuesta, pasos, ruta y palabras clave.
- **Tema de Talento Humano:** añádelo a `HR_KNOWLEDGE` con puntos clave, pasos en la app, base legal, URL y palabras clave.

## 6. Verificación

- Typecheck: `cd frontend; npm run typecheck`.
- E2E del asistente: `cd frontend; npx playwright test e2e/sst-assistant.spec.ts --project=chromium` (con los servidores locales activos o `PLAYWRIGHT_SKIP_WEBSERVER=1` si ya están levantados).
- El E2E cubre apertura desde el Mapa PHVA, respuesta de uso de la app, norma vigente, norma derogada, novedad por verificar, indicador con resultado real, diagnóstico de brechas, nueva conversación, persistencia de sesión, móvil y cierre con `Esc`.
