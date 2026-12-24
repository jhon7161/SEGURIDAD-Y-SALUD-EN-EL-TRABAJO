# Revisión de estándares SG-SST: experiencia de registro y base normativa

Fecha de corte: 21 de diciembre de 2026.

## Estado

- **Aplicado a los 60 estándares:** estado del registro con barra de progreso y saltos rápidos, base normativa desplegable, aviso de cambios sin guardar (sin falsos positivos en filas generadas automáticamente) y guardado con **Ctrl + S** (también dentro de vistas de pantalla completa).
- **Actualizado:** catálogo legal y referencias de los estándares 3.1.3 a 3.1.6 con la Resolución 1843 de 2025 (deroga las Resoluciones 2346 de 2007 y 1918 de 2009), PESV con Decreto 1252 de 2021 y Resolución 40595 de 2022, y clasificación de riesgo con Decreto 768 de 2022.
- **Pendiente:** confirmar en fuentes oficiales las novedades 2025-2026 reportadas (por ejemplo Resolución 610 de 2026 sobre Salas Amigas, Resolución 908 de 2025 sobre licencias SST y Decreto 1036 de 2026 sobre enfermedad laboral). No se cargan como vigentes hasta su verificación.
- **Asistente SST:** el agente local del módulo SST consulta este catálogo, las guías de los 60 estándares, los indicadores y el conocimiento funcional de la app. Ver `docs/SST-ASISTENTE-IA.md`.

## Mejoras compartidas aplicadas

1. **Estado del registro:** cinco pasos visibles (registro creado, responsable definido, PDF firmado cargado, plazo definido y marcado completo). El responsable definido se marca como automático cuando existe la designación vigente de 1.1.1. En 1.2.3 el paso de PDF se alimenta con los certificados aprobados de la lista de responsables y comités.
2. **Base normativa y criterio de verificación:** desplegable en la pestaña **Guía** con el criterio de verificación del estándar, las normas de referencia por tema y la periodicidad orientativa. El Registro abre con una franja concreta (qué pide, evidencia, frecuencia y responsable), el texto extenso plegado en «¿Qué pide este estándar?» y los **Datos del estándar** arriba.
3. **Cambios sin guardar:** aviso visible al editar y confirmación del navegador si se intenta cerrar o recargar la página con cambios pendientes.
4. **Ctrl + S:** guarda el avance en matrices y comités, que tienen un botón principal marcado. En formularios propios se usa el botón Guardar del estándar.
5. **Sin recortes visuales:** la barra de cambios y las secciones fijas ya no quedan recortadas por contenedores con desbordamiento oculto.

## Límites de esta versión

- Las normas de la tabla son **referencias de tema**. Se citan por nombre y no por artículo, porque los artículos no fueron verificados.
- La tabla no reemplaza la asesoría de un profesional SST o abogado laboral. Antes de una visita de inspección, confirmar vigencia y aplicabilidad.
- Los estándares con formularios propios (tipo *Especial* o *Formulario*) todavía no tienen Ctrl + S.

## Verificaciones normativas prioritarias (pendientes)

- **3.2.1:** plazo de reporte de accidentes y enfermedades a la ARL y formatos FURAT y FUREL (Ley 1562 de 2012, Decreto 472 de 2015 y Resolución 156 de 2005).
- **3.2.2:** plazo de investigación de accidentes y enfermedades (Resolución 1401 de 2007).
- **3.1.4:** tipos de evaluación médica ocupacional y conceptos de aptitud (Resolución 1843 de 2025, vigente desde el 7 de noviembre de 2025).
- **3.1.5:** custodia de la historia clínica ocupacional por 20 años (Resolución 1843 de 2025).
- **1.1.1 y 1.2.3:** requisitos del responsable del SG-SST según tamaño de la empresa y clase de riesgo (Resolución 0312 de 2019 y Resolución 4927 de 2016).
- **1.1.6 y 1.1.8:** periodo de conformación y renovación del COPASST y del Comité de Convivencia.
- **2.1.1:** contenido mínimo de la política y requisitos de divulgación.
- **3.3.1 a 3.3.6:** fórmulas, denominadores y periodicidad de los indicadores.
- **5.1.1 y 5.1.2:** contenido del plan de respuesta a emergencias y requisitos de la brigada.
- **6.1.2:** requisitos de competencia e independencia del auditor del SG-SST.

## Tabla de los 60 estándares

| Código | Estándar | Tipo | Ctrl + S | Referencias de tema (verificar) | Revisión pendiente |
| --- | --- | --- | --- | --- | --- |
| 1.1.1 | Responsable del SG-SST | Especial | Sí | — | Revisión normativa específica |
| 1.1.2 | Responsabilidades en el SG-SST | Especial | Sí | — | Revisión normativa específica |
| 1.1.3 | Asignación de recursos para el SG-SST | Formulario | Sí | — | Revisión normativa específica |
| 1.1.4 | Afiliación al Sistema General de Riesgos Laborales | Especial | Sí | Ley 1562 de 2012 (Sistema General de Riesgos Laborales) | Revisión normativa específica |
| 1.1.5 | Trabajadores de alto riesgo y pensión especial | Formulario | Sí | Decreto 2090 de 2003 (actividades de alto riesgo y pensión especial) | Revisión normativa específica |
| 1.1.6 | Conformación COPASST | Comité | Sí | Decreto 1072 de 2015 (Comité Paritario de Seguridad y Salud en el Trabajo, COPASST) | Columnas, opciones y norma específica |
| 1.1.7 | Capacitación COPASST | Matriz | Sí | Decreto 1072 de 2015 (capacitación del COPASST) | Columnas, opciones y norma específica |
| 1.1.8 | Conformación Comité de Convivencia Laboral | Comité | Sí | Resolución 3461 de 2025 (Comité de Convivencia Laboral); Ley 1010 de 2006 (acoso laboral); Ley 2365 de 2024 (acoso sexual) | Columnas, opciones y norma específica |
| 1.2.1 | Programa de capacitación de promoción y prevención | Matriz | Sí | — | Columnas, opciones y norma específica |
| 1.2.2 | Inducción y reinducción en SST | Especial | Sí | — | Revisión normativa específica |
| 1.2.3 | Responsables del SG-SST con curso de 50 horas | Matriz | Sí | — | Columnas, opciones y norma específica |
| 2.1.1 | Política del SG-SST | Especial | Sí | Decreto 1072 de 2015, arts. 2.2.4.6.5 a 2.2.4.6.7 | Objetivos mínimos, publicación y checklist legal |
| 2.2.1 | Objetivos del SG-SST | Matriz | Sí | Decreto 1072 de 2015, arts. 2.2.4.6.7 y 2.2.4.6.18 | Objetivos mínimos, indicador, meta, responsable y relación con política/evaluación |
| 2.3.1 | Evaluación inicial del SG-SST | Formulario | Sí | Decreto 1072 de 2015, art. 2.2.4.6.16 | Línea base y conversión de brechas al plan anual |
| 2.4.1 | Plan Anual de Trabajo | Formulario | Sí | Decreto 1072 de 2015, arts. 2.2.4.6.8, 2.2.4.6.12 y 2.2.4.6.17 | Objetivos, metas, responsables, cronograma, recursos y aprobación del empleador |
| 2.5.1 | Archivo y retención documental | Matriz | Sí | Ley 594 de 2000 (Ley General de Archivos) | Columnas, opciones y norma específica |
| 2.6.1 | Rendición de cuentas | Matriz | Sí | — | Columnas, opciones y norma específica |
| 2.7.1 | Matriz legal | Matriz | Sí | - | Catálogo normativo, columnas, opciones y alertas de novedad |
| 2.8.1 | Mecanismos de comunicación y auto reporte | Matriz | Sí | — | Columnas, opciones y norma específica |
| 2.9.1 | Identificación y evaluación para adquisición de bienes y servicios | Matriz | Sí | — | Columnas, opciones y norma específica |
| 2.10.1 | Evaluación y selección de proveedores y contratistas | Matriz | Sí | — | Columnas, opciones y norma específica |
| 2.11.1 | Gestión del cambio | Matriz | Sí | — | Columnas, opciones y norma específica |
| 3.1.1 | Descripción sociodemográfica y diagnóstico de condiciones de salud | Especial | Sí | — | Revisión normativa específica |
| 3.1.2 | Actividades de medicina del trabajo y promoción de la salud | Matriz | Sí | — | Columnas, opciones y norma específica |
| 3.1.3 | Información al médico de los perfiles de cargo | Formulario | Sí | Resolución 1843 de 2025 (profesiograma y evaluaciones médicas ocupacionales) | Revisión normativa específica |
| 3.1.4 | Evaluaciones médicas ocupacionales | Especial | Sí | Resolución 1843 de 2025 (evaluaciones médicas ocupacionales, historia clínica y custodia); deroga las Resoluciones 2346 de 2007 y 1918 de 2009 | Revisión normativa específica |
| 3.1.5 | Custodia de historias clínicas | Formulario y matriz | Sí | Resolución 1843 de 2025 (custodia de la historia clínica ocupacional por 20 años); Ley 1581 de 2012 (protección de datos personales) | Panel de IPS, contrato y custodia + matriz de detalle |
| 3.1.6 | Restricciones y recomendaciones médico-laborales | Especial | Sí | Resolución 1843 de 2025 (recomendaciones y restricciones médico-laborales) | Revisión normativa específica |
| 3.1.7 | Estilos de vida y entornos saludables | Matriz | Sí | — | Columnas, opciones y norma específica |
| 3.1.8 | Agua potable, servicios sanitarios y disposición de basuras | Matriz | Sí | Ley 9 de 1979 (saneamiento); Resolución 2115 de 2007 (calidad del agua para consumo humano) | Columnas, opciones y norma específica |
| 3.1.9 | Eliminación de residuos sólidos, líquidos o gaseosos | Matriz | Sí | Decreto 4741 de 2005 (residuos o desechos peligrosos); Decreto 1076 de 2015 (Sector Ambiente y Desarrollo Sostenible) | Columnas, opciones y norma específica |
| 3.2.1 | Reporte de accidentes de trabajo y enfermedades laborales | Especial | Sí | Ley 1562 de 2012 (reporte de accidentes de trabajo y enfermedades laborales); Resolución 156 de 2005 (formatos FURAT y FUREL); Decreto 1477 de 2014 (tabla de enfermedades laborales) | Revisión normativa específica |
| 3.2.2 | Investigación de incidentes, accidentes y enfermedades laborales | Matriz | Sí | Resolución 1401 de 2007 (investigación de incidentes y accidentes de trabajo) | Columnas, opciones y norma específica |
| 3.2.3 | Registro y análisis estadístico de AT/EL | Matriz | Sí | Resolución 1401 de 2007 (investigación de incidentes y accidentes de trabajo) | Columnas, opciones y norma específica |
| 3.3.1 | Medición de la frecuencia de accidentalidad | Especial | Sí | Resolución 0312 de 2019, artículo 30 (indicadores del SG-SST) | Revisión normativa específica |
| 3.3.2 | Medición de la severidad de accidentalidad | Matriz | Sí | Resolución 0312 de 2019, artículo 30 (indicadores del SG-SST) | Columnas, opciones y norma específica |
| 3.3.3 | Medición de la mortalidad por accidentes de trabajo | Matriz | Sí | Resolución 0312 de 2019, artículo 30 (indicadores del SG-SST) | Columnas, opciones y norma específica |
| 3.3.4 | Medición de la prevalencia de enfermedad laboral | Matriz | Sí | Resolución 0312 de 2019, artículo 30 (indicadores del SG-SST) | Columnas, opciones y norma específica |
| 3.3.5 | Medición de la incidencia de enfermedad laboral | Matriz | Sí | Resolución 0312 de 2019, artículo 30 (indicadores del SG-SST) | Columnas, opciones y norma específica |
| 3.3.6 | Medición del ausentismo por causa médica | Matriz | Sí | Resolución 0312 de 2019, artículo 30 (indicadores del SG-SST) | Columnas, opciones y norma específica |
| 4.1.1 | Metodología de identificación de peligros y valoración de riesgos | Matriz | Sí | GTC 45 (identificación de peligros y valoración de riesgos) | Columnas, opciones y norma específica |
| 4.1.2 | Identificación de peligros con participación de todos los niveles | GTC 45 en vivo | No | GTC 45 (identificación de peligros y valoración de riesgos) | Reutiliza la matriz operativa; sin copia ni recarga |
| 4.1.3 | Identificación de sustancias carcinógenas o de toxicidad aguda | Matriz | Sí | GTC 45 (identificación de peligros y valoración de riesgos) | Columnas, opciones y norma específica |
| 4.1.4 | Mediciones ambientales, químicas, físicas y biológicas | Matriz | Sí | Resolución 2400 de 1979 (estatuto de seguridad industrial) | Columnas, opciones y norma específica |
| 4.2.1 | Implementación de medidas de prevención y control | Matriz | Sí | — | Columnas, opciones y norma específica |
| 4.2.2 | Verificación de medidas por parte de los trabajadores | Matriz | Sí | — | Columnas, opciones y norma específica |
| 4.2.3 | Procedimientos, instructivos, fichas y protocolos | Especial | Sí | — | Revisión normativa específica |
| 4.2.4 | Inspecciones sistemáticas a instalaciones, maquinaria o equipos | Matriz | Sí | Resolución 2400 de 1979 (estatuto de seguridad industrial) | Columnas, opciones y norma específica |
| 4.2.5 | Mantenimiento periódico de instalaciones, equipos, máquinas y herramientas | Matriz | Sí | Resolución 2400 de 1979 (estatuto de seguridad industrial) | Columnas, opciones y norma específica |
| 4.2.6 | Entrega de EPP y verificación con contratistas | Matriz | Sí | Resolución 2400 de 1979 (estatuto de seguridad industrial) | Columnas, opciones y norma específica |
| 5.1.1 | Plan de prevención, preparación y respuesta ante emergencias | Matriz | Sí | Ley 1523 de 2012 (gestión del riesgo de desastres); Decreto 2157 de 2017 (planes de gestión del riesgo en empresas) | Columnas, opciones y norma específica |
| 5.1.2 | Brigada de prevención, preparación y respuesta ante emergencias | Matriz | Sí | Ley 1523 de 2012 (gestión del riesgo de desastres); Decreto 2157 de 2017 (planes de gestión del riesgo en empresas) | Columnas, opciones y norma específica |
| 6.1.1 | Definición de indicadores del SG-SST | Matriz | Sí | — | Columnas, opciones y norma específica |
| 6.1.2 | Auditoría anual del SG-SST | Matriz | Sí | — | Columnas, opciones y norma específica |
| 6.1.3 | Revisión por la alta dirección | Matriz | Sí | — | Columnas, opciones y norma específica |
| 6.1.4 | Planificación de auditorías con el COPASST | Matriz | Sí | — | Columnas, opciones y norma específica |
| 7.1.1 | Acciones preventivas y correctivas | Especial | Sí | — | Revisión normativa específica |
| 7.1.2 | Acciones de mejora por revisión de la alta dirección | Especial | Sí | — | Revisión normativa específica |
| 7.1.3 | Acciones de mejora por investigaciones de AT/EL | Especial | Sí | — | Revisión normativa específica |
| 7.1.4 | Plan de mejoramiento | Especial | Sí | — | Revisión normativa específica |

Referencias comunes a todos los estándares: Resolución 0312 de 2019 y Decreto 1072 de 2015, Libro 2, Parte 2, Título 4, Capítulo 6.
