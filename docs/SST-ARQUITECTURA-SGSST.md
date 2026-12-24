# Arquitectura profesional del SG-SST

> **Actualización (ecosistema SG-SST):** la entrada canónica `/app/sst` abre el
> **Ciclo anual** del año (`?seccion=ciclo`), no el Mapa PHVA. El **Mapa PHVA**
> (`?seccion=mapa`) es el **espacio único de estándares**: una botonera fija con
> los 10 componentes de gestión permite abrir y cambiar de estándar sin salir de
> la página (el estándar se incrusta y `← Mapa PHVA` devuelve el mapa con su
> estado). El menú lateral conserva un único enlace, **Ciclo SG-SST**. El
> antiguo **Consolidado/Dashboard** y las páginas de **dominios** se retiraron:
> `?seccion=dashboard` redirige al Ciclo anual o al componente solicitado y
> `/app/sst/dominios/:id` redirige al mapa. Alertas y vencimientos viven en
> Ciclo anual; Documentos del SG-SST y Glosario SST en Mapa PHVA; y
> Responsabilidades por perfil en Diseño SG-SST. Ver
> `docs/SST-ECOSISTEMA-CICLO-ANUAL.md`.

## 1. Principio

La Resolución 0312 de 2019 es un **instrumento de evaluación**, no un modelo
de operación. Los 60 estándares sirven para verificar cumplimiento, pero el
SG-SST se organiza por **procesos y ciclos de gestión**.

Regla de diseño:

> Primero el proceso, después el estándar.

Cada dominio debe tener dueño, documentos, riesgos, controles, indicadores,
evidencias y acciones de mejora. Los estándares son la capa de verificación.

## 2. Dominios del SG-SST

| Dominio | Propósito | Incluye |
| --- | --- | --- |
| Dirección y gobierno | Definir el rumbo, roles y recursos | Política, objetivos, responsabilidades, recursos, plan anual, rendición de cuentas |
| Riesgos y controles | Identificar, valorar y controlar | GTC 45, metodología, peligros, controles, cambios, compras, contratistas, mediciones |
| Personas y cultura | Lograr adopción y participación | Inducción, reinducción, capacitación, comités, comunicación, auto reporte |
| Salud ocupacional | Proteger la salud de los trabajadores | Caracterización, profesiograma, EMO, restricciones, custodia, vigilancia, ausentismo |
| Operación y contratistas | Ejecutar controles en el día a día | EPP, entregas, inspecciones, mantenimiento, residuos, saneamiento |
| Emergencias | Preparar la respuesta | Plan de emergencias, brigada, simulacros |
| Cumplimiento y auditoría | Verificar el deber ser | Matriz legal, archivo, autoevaluación, estándares 0312, auditoría del Ministerio |
| Mejora | Convertir hallazgos en cambios | Acciones correctivas, preventivas, plan de mejora, revisión por la dirección |

## 3. Arquitectura documental

```text
Manual del SG-SST
  Políticas y objetivos
    Procedimientos
      Instructivos, protocolos y fichas
        Matrices y formatos
          Registros y evidencias
```

Cada documento debe tener código, versión, fecha, responsable, proceso, estado
y evidencia asociada.

## 4. Arquitectura de datos

- **Datos maestros:** empresa, sedes, áreas, cargos, trabajadores, contratistas,
  proveedores, peligros y requisitos legales.
- **Matrices:** riesgos, legal, EPP, profesiograma, plan de trabajo e
  indicadores.
- **Transacciones:** capacitaciones, inducciones, exámenes, inspecciones,
  mantenimientos, entregas, incidentes, actas y acciones.
- **Evidencias:** PDFs firmados y soportes por actividad.
- **Analítica:** indicadores, alertas, vencimientos y tableros.
- **Trazabilidad:** historial de cambios, responsables, fechas y auditoría.

## 5. Navegación en la aplicación

La aplicación tiene dos entradas en el grupo **SST · SG-SST** del menú:
**Mapa PHVA** (`/app/sst/cumplimiento/mapa`) y **Consolidado SG-SST**
(`/app/sst/consolidado`). El mapa es el índice único de los 60 estándares y de
la autoevaluación; desde allí se abren los componentes, el Consolidado, la
auditoría y los reportes. El menú principal ya no repite los módulos de SST en
varios grupos.

```text
/app/sst
├── Dirección
│   ├── Tablero SST
│   ├── Responsable SST e historial
│   ├── Política SST
│   └── Actividad económica
├── Riesgos y controles
│   ├── Matriz GTC 45
│   ├── Matrices flexibles
│   └── Higiene ocupacional
├── Personas y cultura
│   ├── Inducción y reinducción
│   └── Comités y elecciones
├── Salud ocupacional
│   ├── Perfil sociodemográfico
│   ├── Profesiograma
│   ├── Exámenes EMO
│   ├── SVE · Vigilancia epidemiológica
│   └── Reubicación laboral
├── Operación
│   ├── EPP
│   └── Entrega de EPP
├── Emergencias
│   └── Plan de emergencias
├── Cumplimiento
│   ├── Mapa PHVA
│   └── Auditoría Ministerio
├── Consolidado SG-SST
│   ├── Ruta SST integrada (Planear, Hacer, Verificar y Actuar)
│   └── Vista única por empresa o sede
└── Mejora
    └── Planes y mejora
```

El **Mapa PHVA** (`/app/sst/cumplimiento/mapa`) es la vista canónica de los
estándares y de la autoevaluación. Conserva los 60 componentes, sus evidencias y
el estado de cumplimiento. No hay páginas paralelas de autoevaluación o de
listado de estándares. El **Consolidado SG-SST** (`/app/sst/consolidado`) es una
vista de lectura que reutiliza los mismos registros y módulos, con alcance de
empresa o sede, e integra la **Ruta SST** por fases del Decreto 1072 de 2015.
No crea registros paralelos ni reemplaza el Mapa PHVA. Los módulos de
Inspecciones, Comunicación, Entorno saludable, Rendición de cuentas y Casos por
áreas siguen accesibles desde las tarjetas y acciones del Consolidado.

El tablero muestra el **responsable vigente del SG-SST** y el número de
designaciones anteriores. El componente 1.1.1 conserva el acto, la licencia, el
curso de 50 horas y el historial de cambios.

El colaborador consulta en **Mi perfil** sus responsabilidades SST personales y
las que aplican a todos los trabajadores, con el estándar asociado, la fecha de
asignación y el acta cuando existe. La consulta usa un endpoint propio
(`/sst/responsibilities/mine`) y no expone las responsabilidades de otros
colaboradores.

El **Profesiograma** mantiene los cinco tipos de EMO definidos por la norma y
permite agregar exámenes o paraclínicos propios de la empresa. Los exámenes
personalizados quedan en el catálogo de la empresa y se pueden asociar a
cualquier tipo de examen. La pantalla permite descargar el profesiograma de
todos los cargos en PDF para enviarlo a la IPS y en CSV/Excel para análisis;
los documentos no incluyen diagnósticos ni datos clínicos individuales.

La página **Vigilancia epidemiológica** (`/app/sst/salud/sve`) integra el SVE y
organiza los programas visual, cardiovascular, osteomuscular y psicosocial. Los candidatos se
detectan desde el profesiograma (paraclínicos y riesgos del cargo), el EMO y las
recomendaciones activas. Cada programa permite seguimiento, próxima evaluación,
hallazgos, restricciones y PDF de evidencia sin crear una lista paralela de
trabajadores. El programa psicosocial registra la batería de la Resolución 2764
de 2022 como control agregado por área o empresa, con periodicidad anual o
bianual y plan de intervención. La página abre con un panorama integral que
resume el perfil sociodemográfico (3.1.1), el personal expuesto (1.1.5), los
programas SVE y la batería psicosocial, y enlaza a cada módulo. El consolidado
incluye una tarjeta **Vigilancia epidemiológica** que agrupa estos accesos y
abre la página integrada. Las vistas de Vigilancia, Perfil sociodemográfico,
Alto riesgo, Batería psicosocial y EMO comparten una barra persistente con la
sección activa resaltada; así se navega entre módulos sin perder el contexto.
Ver `docs/SST-SVE.md` y `docs/SST-CONSOLIDADO-DIARIO.md`.

El estándar **6.1.1** sincroniza los indicadores de estructura (11),
proceso (18) y resultado (15: 6 mínimos de la Resolución 0312 y 9
complementarios del Decreto 1072), con ficha técnica completa y sin botones de
precarga. Las fórmulas de frecuencia, severidad y mortalidad siguen el artículo
30 de la Resolución 0312 de 2019 y se calculan sobre el número de trabajadores.
Se pueden editar metas, análisis y fichas o agregar indicadores propios, que se
reflejan automáticamente en el Dashboard y en Mediciones. Ver
`docs/SST-INDICADORES.md`.

Las investigaciones de **AT/EL e incidentes** se cargan desde
**Planes y mejora → AT/EL** con el trabajador afectado, el reporte a la ARL, las
causas, las acciones y la participación del COPASST. El mismo registro se ve en
los estándares **3.2.1** y **3.2.2**, alimenta sus matrices y conserva el
informe firmado como evidencia descargable.

El estándar **4.1.1** muestra el resumen real de la matriz **GTC 45** (peligros,
niveles, controles y exposiciones de trabajadores) y siembra los pasos de la
metodología con esos datos, sin crear una metodología desde cero. El estándar
**7.1.3** toma las acciones de mejora de esas investigaciones y las lleva a la
matriz de acciones, con causa, responsable y verificación de eficacia.

El estándar **1.1.5** incorpora automáticamente a los trabajadores de alto riesgo
desde la actividad, el riesgo y la GTC 45. El módulo **EMO** muestra el programa
semestral de esos trabajadores y permite programar el examen periódico cada 6
meses. El estándar **1.2.1** presenta el programa de capacitación como tablero
por estados, con tema, fecha, responsable y PDF por fila.

El estándar **3.3.6** toma del cuadro de turnos los días de incapacidad de origen
común (EPS) y laboral (ARL), y los días programados; ambos orígenes suman en el
ausentismo por causa médica. La página **Mediciones de los estándares**
(`/app/sst/cumplimiento/mediciones`) resume qué indicadores se alimentan del
cuadro de turnos y cuáles registra el SST. El estándar **4.2.5** incorpora un
componente de seguridad industrial para el mantenimiento de instalaciones,
equipos, máquinas y herramientas. El estándar **4.2.3** permite crear PON
flexibles con versión, pasos, responsables, registros, aprobación, PDF e
impresión.

La vista **Exámenes EMO** muestra por trabajador el informe de la IPS y el PDF
de recomendaciones generado por SST. Ambos se pueden adjuntar, reemplazar y
abrir desde la columna **Documentos** de la fila del examen y desde la tabla de
recomendaciones.

El detalle clínico y los PDF están segmentados por permisos:
`sst.medical.read` para el responsable SST y el administrador,
`sst.medical.self` para el propio trabajador y `sst.medical.status` para el
resto de roles, que solo ven estado y fechas. Cada consulta o descarga queda en
`sst.medical_access_log`. Ver `docs/SST-PRIVACIDAD-EXPEDIENTE-MEDICO.md`.

La **matriz de EPP por cargo** se puede editar y guardar desde Operación → EPP.
Cada EPP especial permite cargar foto, ficha o certificado, PDFs de
mantenimiento o revisión en cada inspección y programar el próximo control.

El estándar **1.1.5** sugiere y agrega automáticamente trabajadores de alto
riesgo combinando la matriz GTC 45 con el cargo y el área del colaborador.

El panel lateral de empresa se puede ocultar para ampliar el área de trabajo y
la preferencia se conserva en el navegador. El componente del estándar ya no
repite la lista lateral de los 60 códigos: esa función la cumple el Mapa PHVA.

La **autoevaluación** aplica la Tabla de Valores del artículo 27: los ítems que
cumplen y los que no aplican reciben el valor máximo; los ítems parciales o que
no cumplen reciben cero. El **formato oficial 0312** imprimible incluye ciclos,
grupos, valores, pesos porcentuales, puntajes posibles, calificación, totales,
firmas y el resultado del artículo 28. Cuando el resultado es crítico o
moderadamente aceptable, la app muestra el plan de mejoramiento y la fecha
límite del reporte de avances a la ARL.

El **Mapa PHVA** es el índice único de los estándares: Planear (22), Hacer (30),
Verificar (4) y Actuar (4). Cada estándar aparece una sola vez, agrupado por el
subgrupo oficial, y abre su componente canónico. El mapa concentra el estado, el
puntaje, el método de evaluación, los filtros por estado, ciclo y fuente, el
selector de año, la autoevaluación, el formato oficial y el artículo 28. También
muestra el plan aplicable (7, 21 o 60 estándares), el riesgo, el número de
trabajadores, la actividad económica, el perfil y el cumplimiento de cada ciclo.
El componente abre en Registro y evidencias, permite navegar al estándar anterior
o siguiente y, al volver, el mapa conserva filtros y posición. El tablero muestra
los cuatro ciclos con su avance y enlaza al mapa, sin duplicar componentes.

El **Mapa PHVA** incluye la lista completa de los 60 estándares con código,
título, ciclo PHVA y estado de cumplimiento. Cada estándar aparece una sola vez
y abre su componente canónico. La vista por dominio sigue disponible como ruta
directa en `/app/sst/dominios/:domainId` para enlaces antiguos: muestra el
avance del dominio, los conteos por estado y ciclo, los accesos rápidos a los
módulos y una tarjeta por estándar. No es una segunda entrada de navegación.

Las matrices de los estándares se alimentan de los datos existentes: comités y
licencia SST en 1.1.2; perfiles de cargo y profesiograma en 3.1.3; FURAT/FUREL e
investigaciones AT/EL en 3.2.1 y 3.2.2; `worker_count` de la autoevaluación y AT
en 3.3.1; días perdidos e investigaciones AT en 3.3.2; AT mortales en 3.3.3;
casos EL existentes y nuevos en 3.3.4 y 3.3.5; incapacidades comunes del cuadro
de turnos en 3.3.6; la misma matriz GTC 45 en vivo en 4.1.2, sin copia ni
recarga; metodología
y peligros reales de GTC 45 en 4.1.1; mediciones de Higiene ocupacional en 4.1.4;
plan y simulacros en 5.1.1; brigadas e integrantes en 5.1.2; indicadores de norma
y proceso en 6.1.1; acciones de mejora de investigaciones en 7.1.3; y el informe
de rendición de cuentas en 2.6.1. Así el encargado del SG-SST verifica y rinde
cuentas sin crear matrices desde cero. Las fórmulas y los resultados de los
indicadores se documentan en `docs/SST-INDICADORES-ARTICULO-30.md`.

Las rutas antiguas se conservan como redirecciones para no romper enlaces:

- `/app/comites` → `/app/sst/personas/comites`
- `/app/politica-sst` → `/app/sst/direccion/politica`
- `/app/perfil-sociodemografico` → `/app/sst/salud/sociodemografico`
- `/app/emo` → `/app/sst/salud/emo`
- `/app/reubicaciones` → `/app/sst/salud/reubicaciones`
- `/app/higiene` → `/app/sst/riesgos/higiene`
- `/app/sst/estandares` → `/app/sst/cumplimiento/mapa`
- `/app/sst/autoevaluacion` → `/app/sst/cumplimiento/mapa`
- `/app/sst/cumplimiento/estandares` → `/app/sst/cumplimiento/mapa`
- `/app/sst/cumplimiento/autoevaluacion` → `/app/sst/cumplimiento/mapa`
- `/app/sst/auditoria` → `/app/sst/cumplimiento/auditoria`

La única ruta que conserva un componente individual es
`/app/sst/cumplimiento/estandares/:code`.

## 6. Correspondencia con los 60 estándares

| Dominio | Estándares |
| --- | --- |
| Dirección y gobierno | 1.1.1, 1.1.2, 1.1.3, 1.1.4, 1.2.3, 2.1.1, 2.2.1, 2.4.1, 2.6.1, 6.1.3 |
| Riesgos y controles | 2.3.1, 2.9.1, 2.10.1, 2.11.1, 4.1.1–4.1.4, 4.2.1–4.2.6 |
| Personas y cultura | 1.1.6, 1.1.7, 1.1.8, 1.2.1, 1.2.2, 2.8.1, 3.1.7, 4.1.2 |
| Salud ocupacional | 1.1.5, 3.1.1–3.1.9, 3.2.1–3.2.3, 3.3.1–3.3.6 |
| Operación y contratistas | 3.1.8, 3.1.9, 4.2.3–4.2.6, 5.1.1, 5.1.2 |
| Emergencias | 5.1.1, 5.1.2 |
| Cumplimiento y auditoría | 2.5.1, 2.7.1, 6.1.1, 6.1.2, 6.1.4 |
| Mejora | 7.1.1–7.1.4 |

Algunos estándares aparecen en más de un dominio porque son transversales; el
dueño principal se define en la matriz de responsabilidades.

## 7. Cómo se evalúa

No se evalúa “si el menú tiene 60 códigos”. Se evalúa:

- ¿Cada proceso tiene dueño y documento?
- ¿Cada riesgo tiene control y evidencia?
- ¿Cada trabajador tiene inducción, EPP y EMO según aplique?
- ¿Cada comité tiene actas y participación?
- ¿Cada hallazgo tiene acción, responsable y verificación?
- ¿Cada estándar 0312 está cubierto por un proceso y una evidencia?

La vista 0312 responde la última pregunta. El tablero y los dominios responden
las anteriores.
