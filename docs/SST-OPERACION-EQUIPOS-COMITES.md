# SST · Operación de equipos de emergencia y comités

Actualizado: 2026-12-07.

## Equipos de emergencia

El inventario sigue usando una sola tabla (`sst.equipment`) y el mismo módulo de
inspecciones. No se crearon módulos paralelos.

- **Extintores:** tipo/agente (ABC, BC, CO2, agua, espuma, clase D, clase K),
  capacidad en kg o lb, serial, fecha de recarga, próxima recarga anual, prueba
  hidrostática y próxima prueba a 5 años, forma y color del collarín (convención
  NFPA 10).
- **Gabinetes e hidrantes:** tipo de gabinete, calibre de tubos, puntos de agua,
  hacha, longitud y diámetro de manguera, última y próxima revisión.
- **Camillas:** tipo, araña, collarín cervical, inmovilizadores de extremidades y
  correas.
- **Botiquines y kits de derrames:** contenido editable por elemento, cantidad,
  unidad, fecha de vencimiento y notas. El botón **Escanear vencimientos** lista
  todos los elementos próximos a vencer e indica a qué botiquín o kit pertenecen.
- **Gabinetes y camillas** también admiten elementos con vencimiento desde la
  misma ficha.

Migraciones:

- `20261207000300_sst_equipment_details_items.sql`: agrega `sst.equipment.details`
  y `sst.equipment_items`.
- `20261207000400_sst_campaign_inspection_missions.sql`: agrega las misiones
  mensuales de camillas y kits de derrames.

El botón **Entregar EPP** se retiró del panel compartido de equipos, por lo que
ya no aparece en `/app/sst/inspecciones`.

## Comités

La operación permanente del COPASST y del Comité de Convivencia Laboral se
gestiona dentro de la misma ficha del comité:

- reuniones con fecha, hora, lugar, orden del día, temas, conclusiones y
  asistentes;
- acta de reunión generada automáticamente y carga opcional del PDF firmado;
- capacitaciones con facilitador, modalidad, horas, participantes y soporte;
- inspecciones con alcance, hallazgos, riesgos, recomendaciones, seguimiento y
  soporte;
- cumplimiento legal calculado por periodicidad (COPASST mensual; Convivencia
  trimestral), con próxima reunión sugerida y checklist de requisitos.

Migración: `20261207000200_sst_committee_operations.sql`.

## Inducción y reinducción

La página `/app/sst/personas/induccion` muestra la lista de personas que
presentaron inducción o reinducción, con curso, tipo, nota, emisión, vigencia y
acceso al certificado. Reutiliza el endpoint existente
`GET /v1/tenant/induction/certificates`.

## Comunicación y casos por áreas

La bandeja de **Casos reportados por áreas** muestra la foto adjunta del caso
en la lista compacta y en la tabla completa. La foto se almacena en el bucket
`sst-evidence` con el propósito `case_evidence`.

## Trabajadores de alto riesgo

El estándar 1.1.5 incorpora las alertas de higiene del periodo con su registro
mensual (medición ambiental o dosimetría), severidad, estado y valor medido. Las
alertas se cruzan con cada trabajador por empleado o por área, y se conserva el
enlace a Higiene para atenderlas o cerrarlas.
