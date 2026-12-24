// Generado desde standardDefinitions.generated.ts y el catálogo SST. No editar a mano.
export interface StandardGuidance {
  code: string;
  title: string;
  group: string;
  purpose: string;
  verificationCriteria: string;
  steps: string[];
  evidence: string[];
  responsible: string;
  frequency: string;
  requiredFields: string[];
  commonMistakes: string[];
  auditQuestions: string[];
}

export interface SgSstImplementationStep {
  title: string;
  description: string;
}

export const SST_IMPLEMENTATION_PATH: SgSstImplementationStep[] = [
  {
    "title": "1. Compromiso y responsable",
    "description": "La alta dirección designa al responsable del SG-SST, asigna recursos y define cómo se rendirán cuentas."
  },
  {
    "title": "2. Diagnóstico y plan",
    "description": "Identifica peligros, evalúa el riesgo, revisa el cumplimiento inicial y construye el plan anual de trabajo."
  },
  {
    "title": "3. Implementación",
    "description": "Ejecuta los controles, capacitaciones, EPP, EMO, comités, emergencias y controles documentales."
  },
  {
    "title": "4. Verificación",
    "description": "Mide indicadores, audita el SG-SST, revisa los resultados con la alta dirección y con el COPASST."
  },
  {
    "title": "5. Mejora",
    "description": "Convierte hallazgos e incidentes en acciones con causa, responsable, fecha y verificación de eficacia."
  }
];

export const STANDARD_GUIDANCE: StandardGuidance[] = [
  {
    "code": "1.1.1",
    "title": "Responsable del SG-SST",
    "group": "recursos",
    "purpose": "Asignar una persona con licencia vigente en SST, curso virtual de 50 horas y experiencia certificada para diseñar e implementar el SG-SST.",
    "verificationCriteria": "Documento de asignación, licencia SST, certificado de 50 horas y soportes de experiencia.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Asignar una persona con licencia vigente en SST, curso virtual de 50 horas y experiencia certificada para diseñar e implementar el SG-SST.",
      "La alta dirección designa por escrito al responsable del SG-SST, verifica que tenga licencia y curso de 50 horas vigentes, y conserva el acto firmado y el historial de cambios.",
      "Diligencia el componente especializado con la información vigente.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Acto de designación firmado por el representante legal",
      "Licencia de seguridad y salud en el trabajo vigente",
      "Certificado del curso de 50 horas",
      "Historial de designaciones y causas de cambio"
    ],
    "responsible": "Representante legal o alta dirección",
    "frequency": "Al momento de la designación y cada vez que cambie el responsable.",
    "requiredFields": [],
    "commonMistakes": [
      "Designar a una persona sin licencia o sin curso vigente.",
      "No documentar la causa cuando cambia el responsable.",
      "No conservar el acto de designación firmado."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Responsable del SG-SST?",
      "¿El responsable tiene licencia y curso de 50 horas vigentes?",
      "¿El acto de designación está firmado y comunica sus funciones?",
      "¿El cambio de responsable conserva la causa y el historial?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "1.1.2",
    "title": "Responsabilidades en el SG-SST",
    "group": "recursos",
    "purpose": "Asignar y documentar responsabilidades específicas en SST a todos los niveles de la organización.",
    "verificationCriteria": "Documento vigente con responsables por nivel, cargo o proceso.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Asignar y documentar responsabilidades específicas en SST a todos los niveles de la organización.",
      "Designa por escrito al responsable, aprueba los recursos y verifica que la decisión cubra a todas las sedes y trabajadores.",
      "Diligencia los campos propios del componente: Niveles, cargos o procesos con responsabilidad asignada, Responsabilidades asignadas, Fecha de aprobación, Fecha de comunicación.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Niveles, cargos o procesos con responsabilidad asignada",
      "Responsabilidades asignadas",
      "Fecha de aprobación",
      "Fecha de comunicación",
      "Acto de designación, aprobación o asignación firmado",
      "Registro de comunicación a los trabajadores",
      "Soporte de recursos o afiliaciones cuando aplique"
    ],
    "responsible": "Gerencia o responsable del SG-SST",
    "frequency": "Anual y cada vez que cambie la designación, el presupuesto o la estructura.",
    "requiredFields": [
      "Niveles, cargos o procesos con responsabilidad asignada",
      "Responsabilidades asignadas",
      "Fecha de aprobación",
      "Fecha de comunicación"
    ],
    "commonMistakes": [
      "Designar verbalmente sin acta o documento firmado.",
      "No verificar que la decisión cubra a todas las sedes.",
      "No actualizar la designación cuando cambia la persona o la estructura."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Responsabilidades en el SG-SST?",
      "¿Quién tomó la decisión y dónde está la firma?",
      "¿Cómo se comprobó que la medida cubre a todos los trabajadores?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "1.1.3",
    "title": "Asignación de recursos para el SG-SST",
    "group": "recursos",
    "purpose": "Definir y asignar talento humano, recursos financieros, técnicos y tecnológicos para implementar y mantener el SG-SST.",
    "verificationCriteria": "Presupuesto aprobado y evidencias de asignación de recursos.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Definir y asignar talento humano, recursos financieros, técnicos y tecnológicos para implementar y mantener el SG-SST.",
      "La empresa identifica las necesidades del SG-SST, aprueba un presupuesto por rubros, ejecuta y controla los recursos, y proyecta el EPP del siguiente año con la matriz por cargo.",
      "Diligencia el componente especializado con la información vigente.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Presupuesto aprobado por la alta dirección",
      "Registro de ejecución y compromisos por rubro",
      "Proyección de EPP con cantidades y costos",
      "Soportes de compra, contrato o pago"
    ],
    "responsible": "Gerencia y responsable del SG-SST",
    "frequency": "Anual, con revisión trimestral de ejecución y proyección.",
    "requiredFields": [],
    "commonMistakes": [
      "Aprobar un presupuesto global sin rubros ni responsable.",
      "No ejecutar o no demostrar la ejecución.",
      "Proyectar EPP sin usar la matriz por cargo y los trabajadores activos."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Asignación de recursos para el SG-SST?",
      "¿El presupuesto está aprobado y se ejecutó?",
      "¿La proyección de EPP corresponde a la matriz y a los trabajadores activos?",
      "¿Quién controla el saldo y la ejecución?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "1.1.4",
    "title": "Afiliación al Sistema General de Riesgos Laborales",
    "group": "recursos",
    "purpose": "Garantizar que todos los trabajadores estén afiliados a salud, pensión y riesgos laborales.",
    "verificationCriteria": "Listado de trabajadores contrastado con afiliaciones y pagos de seguridad social.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Garantizar que todos los trabajadores estén afiliados a salud, pensión y riesgos laborales.",
      "Designa por escrito al responsable, aprueba los recursos y verifica que la decisión cubra a todas las sedes y trabajadores.",
      "Diligencia los campos propios del componente: Resumen de afiliaciones verificadas, ARL, Periodo de pago verificado, Observaciones de cobertura.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Resumen de afiliaciones verificadas",
      "ARL",
      "Periodo de pago verificado",
      "Observaciones de cobertura",
      "Acto de designación, aprobación o asignación firmado",
      "Registro de comunicación a los trabajadores",
      "Soporte de recursos o afiliaciones cuando aplique"
    ],
    "responsible": "Gerencia o responsable del SG-SST",
    "frequency": "Anual y cada vez que cambie la designación, el presupuesto o la estructura.",
    "requiredFields": [
      "Resumen de afiliaciones verificadas",
      "ARL",
      "Periodo de pago verificado"
    ],
    "commonMistakes": [
      "Designar verbalmente sin acta o documento firmado.",
      "No verificar que la decisión cubra a todas las sedes.",
      "No actualizar la designación cuando cambia la persona o la estructura."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Afiliación al Sistema General de Riesgos Laborales?",
      "¿Quién tomó la decisión y dónde está la firma?",
      "¿Cómo se comprobó que la medida cubre a todos los trabajadores?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "1.1.5",
    "title": "Trabajadores de alto riesgo y pensión especial",
    "group": "recursos",
    "purpose": "Identificar a los trabajadores en actividades de alto riesgo y cotizar la pensión especial cuando aplique.",
    "verificationCriteria": "Listado de trabajadores de alto riesgo y soportes de cotización especial.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Identificar a los trabajadores en actividades de alto riesgo y cotizar la pensión especial cuando aplique.",
      "Identifica las actividades críticas, registra a los trabajadores expuestos, verifica la pensión especial y programa las mediciones periódicas con sus vencimientos.",
      "Diligencia el componente especializado con la información vigente.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Registro de trabajadores de alto riesgo por actividad crítica",
      "Soporte de pensión especial cuando aplique",
      "Resultados de dosimetría u otras mediciones",
      "Programación y seguimiento de próximas mediciones"
    ],
    "responsible": "Responsable del SG-SST, médico ocupacional y Talento Humano",
    "frequency": "Mensual para dosimetría y según la frecuencia definida para cada actividad.",
    "requiredFields": [],
    "commonMistakes": [
      "Registrar el cargo pero no al trabajador expuesto.",
      "No cargar el soporte de pensión especial.",
      "Dejar mediciones vencidas sin plan de acción."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Trabajadores de alto riesgo y pensión especial?",
      "¿La lista de trabajadores expuestos está actualizada?",
      "¿Las mediciones están vigentes y dentro de los límites?",
      "¿La pensión especial está documentada?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "1.1.6",
    "title": "Conformación COPASST",
    "group": "recursos",
    "purpose": "Conformar y garantizar el funcionamiento del Comité Paritario de Seguridad y Salud en el Trabajo.",
    "verificationCriteria": "Convocatoria, elección, acta de constitución y actas de reunión.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Conformar y garantizar el funcionamiento del Comité Paritario de Seguridad y Salud en el Trabajo.",
      "Designa por escrito al responsable, aprueba los recursos y verifica que la decisión cubra a todas las sedes y trabajadores.",
      "Diligencia los campos propios del componente: Fecha de constitución, Integrantes y cargos, Inicio del periodo, Fin del periodo, Reuniones realizadas.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de constitución",
      "Integrantes y cargos",
      "Inicio del periodo",
      "Fin del periodo",
      "Reuniones realizadas",
      "Acto de designación, aprobación o asignación firmado",
      "Registro de comunicación a los trabajadores",
      "Soporte de recursos o afiliaciones cuando aplique"
    ],
    "responsible": "Gerencia o responsable del SG-SST",
    "frequency": "Anual y cada vez que cambie la designación, el presupuesto o la estructura.",
    "requiredFields": [
      "Fecha de constitución",
      "Integrantes y cargos",
      "Inicio del periodo",
      "Fin del periodo"
    ],
    "commonMistakes": [
      "Designar verbalmente sin acta o documento firmado.",
      "No verificar que la decisión cubra a todas las sedes.",
      "No actualizar la designación cuando cambia la persona o la estructura."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Conformación COPASST?",
      "¿Quién tomó la decisión y dónde está la firma?",
      "¿Cómo se comprobó que la medida cubre a todos los trabajadores?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "1.1.7",
    "title": "Capacitación COPASST",
    "group": "recursos",
    "purpose": "Capacitar a los integrantes del COPASST para el cumplimiento efectivo de sus responsabilidades.",
    "verificationCriteria": "Registros de capacitación y asistencia de los integrantes del COPASST.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Capacitar a los integrantes del COPASST para el cumplimiento efectivo de sus responsabilidades.",
      "Designa por escrito al responsable, aprueba los recursos y verifica que la decisión cubra a todas las sedes y trabajadores.",
      "Diligencia los campos propios del componente: Fecha de capacitación, Horas, Participantes, Temas tratados, Referencia de certificados.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de capacitación",
      "Horas",
      "Participantes",
      "Temas tratados",
      "Referencia de certificados",
      "Acto de designación, aprobación o asignación firmado",
      "Registro de comunicación a los trabajadores",
      "Soporte de recursos o afiliaciones cuando aplique"
    ],
    "responsible": "Gerencia o responsable del SG-SST",
    "frequency": "Anual y cada vez que cambie la designación, el presupuesto o la estructura.",
    "requiredFields": [
      "Fecha de capacitación",
      "Temas tratados"
    ],
    "commonMistakes": [
      "Designar verbalmente sin acta o documento firmado.",
      "No verificar que la decisión cubra a todas las sedes.",
      "No actualizar la designación cuando cambia la persona o la estructura."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Capacitación COPASST?",
      "¿Quién tomó la decisión y dónde está la firma?",
      "¿Cómo se comprobó que la medida cubre a todos los trabajadores?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "1.1.8",
    "title": "Conformación Comité de Convivencia Laboral",
    "group": "recursos",
    "purpose": "Conformar y garantizar el funcionamiento del Comité de Convivencia Laboral.",
    "verificationCriteria": "Acta de conformación, actas de reunión e informes de gestión.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Conformar y garantizar el funcionamiento del Comité de Convivencia Laboral.",
      "Designa por escrito al responsable, aprueba los recursos y verifica que la decisión cubra a todas las sedes y trabajadores.",
      "Diligencia los campos propios del componente: Fecha de constitución, Integrantes y cargos, Inicio del periodo, Fin del periodo, Reuniones realizadas.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de constitución",
      "Integrantes y cargos",
      "Inicio del periodo",
      "Fin del periodo",
      "Reuniones realizadas",
      "Acto de designación, aprobación o asignación firmado",
      "Registro de comunicación a los trabajadores",
      "Soporte de recursos o afiliaciones cuando aplique"
    ],
    "responsible": "Gerencia o responsable del SG-SST",
    "frequency": "Anual y cada vez que cambie la designación, el presupuesto o la estructura.",
    "requiredFields": [
      "Fecha de constitución",
      "Integrantes y cargos",
      "Inicio del periodo",
      "Fin del periodo"
    ],
    "commonMistakes": [
      "Designar verbalmente sin acta o documento firmado.",
      "No verificar que la decisión cubra a todas las sedes.",
      "No actualizar la designación cuando cambia la persona o la estructura."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Conformación Comité de Convivencia Laboral?",
      "¿Quién tomó la decisión y dónde está la firma?",
      "¿Cómo se comprobó que la medida cubre a todos los trabajadores?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "1.2.1",
    "title": "Programa de capacitación de promoción y prevención",
    "group": "capacitacion",
    "purpose": "Elaborar y ejecutar el programa anual de capacitación en promoción y prevención, alineado con los peligros prioritarios.",
    "verificationCriteria": "Programa anual, matriz de peligros y soportes de ejecución con firmas.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Elaborar y ejecutar el programa anual de capacitación en promoción y prevención, alineado con los peligros prioritarios.",
      "Programa la actividad, ejecútala con asistencia verificable, evalúa el aprendizaje y conserva los certificados o actas.",
      "Diligencia los campos propios del componente: Año del programa, Actividades programadas, Cobertura objetivo (%), Presupuesto, Responsable.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Año del programa",
      "Actividades programadas",
      "Cobertura objetivo (%)",
      "Presupuesto",
      "Responsable",
      "Programa o plan de capacitación aprobado",
      "Lista de asistencia y evaluación de aprendizaje",
      "Certificados o constancias de los participantes"
    ],
    "responsible": "Responsable del SG-SST con apoyo de Talento Humano",
    "frequency": "Anual, con registro por cada evento de capacitación o inducción.",
    "requiredFields": [
      "Actividades programadas",
      "Responsable"
    ],
    "commonMistakes": [
      "Presentar solo el programa sin evidencia de ejecución.",
      "No evaluar la eficacia de la capacitación.",
      "No conservar certificados o listas de asistencia."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Programa de capacitación de promoción y prevención?",
      "¿La capacitación se ejecutó o solo está programada?",
      "¿Cómo se verificó que los trabajadores comprendieron el contenido?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "1.2.2",
    "title": "Inducción y reinducción en SST",
    "group": "capacitacion",
    "purpose": "Realizar inducción y reinducción en SST antes del inicio de labores y de forma periódica.",
    "verificationCriteria": "Listas de asistencia y soportes de inducción/reinducción.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Realizar inducción y reinducción en SST antes del inicio de labores y de forma periódica.",
      "Programa la actividad, ejecútala con asistencia verificable, evalúa el aprendizaje y conserva los certificados o actas.",
      "Diligencia los campos propios del componente: Fecha de inducción o reinducción, Trabajadores cubiertos, Temas tratados, Resultado de la evaluación.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de inducción o reinducción",
      "Trabajadores cubiertos",
      "Temas tratados",
      "Resultado de la evaluación",
      "Programa o plan de capacitación aprobado",
      "Lista de asistencia y evaluación de aprendizaje",
      "Certificados o constancias de los participantes"
    ],
    "responsible": "Responsable del SG-SST con apoyo de Talento Humano",
    "frequency": "Anual, con registro por cada evento de capacitación o inducción.",
    "requiredFields": [
      "Fecha de inducción o reinducción",
      "Temas tratados"
    ],
    "commonMistakes": [
      "Presentar solo el programa sin evidencia de ejecución.",
      "No evaluar la eficacia de la capacitación.",
      "No conservar certificados o listas de asistencia."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Inducción y reinducción en SST?",
      "¿La capacitación se ejecutó o solo está programada?",
      "¿Cómo se verificó que los trabajadores comprendieron el contenido?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "1.2.3",
    "title": "Responsables del SG-SST con curso de 50 horas",
    "group": "capacitacion",
    "purpose": "Acreditar que los responsables del SG-SST aprobaron el curso virtual de 50 horas del Ministerio del Trabajo.",
    "verificationCriteria": "Certificado de aprobación del curso de 50 horas a nombre del responsable.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Acreditar que los responsables del SG-SST aprobaron el curso virtual de 50 horas del Ministerio del Trabajo.",
      "Programa la actividad, ejecútala con asistencia verificable, evalúa el aprendizaje y conserva los certificados o actas.",
      "Diligencia los campos propios del componente: Nombre del responsable, Fecha del curso, Horas del curso, Número de certificado, Vigencia.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Nombre del responsable",
      "Fecha del curso",
      "Horas del curso",
      "Número de certificado",
      "Vigencia",
      "Programa o plan de capacitación aprobado",
      "Lista de asistencia y evaluación de aprendizaje",
      "Certificados o constancias de los participantes"
    ],
    "responsible": "Responsable del SG-SST con apoyo de Talento Humano",
    "frequency": "Anual, con registro por cada evento de capacitación o inducción.",
    "requiredFields": [
      "Nombre del responsable",
      "Fecha del curso",
      "Número de certificado"
    ],
    "commonMistakes": [
      "Presentar solo el programa sin evidencia de ejecución.",
      "No evaluar la eficacia de la capacitación.",
      "No conservar certificados o listas de asistencia."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Responsables del SG-SST con curso de 50 horas?",
      "¿La capacitación se ejecutó o solo está programada?",
      "¿Cómo se verificó que los trabajadores comprendieron el contenido?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "2.1.1",
    "title": "Política del SG-SST",
    "group": "gestion_integral",
    "purpose": "Política escrita, fechada, firmada por el representante legal, comunicada y revisada al menos una vez al año.",
    "verificationCriteria": "Política vigente y evidencias de divulgación al COPASST y a los trabajadores.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Política escrita, fechada, firmada por el representante legal, comunicada y revisada al menos una vez al año.",
      "Documenta la decisión, apruébala con la alta dirección, comunícala a todos los niveles y conserva la versión vigente.",
      "Diligencia los campos propios del componente: Fecha de la política, Firmada por, Fecha de comunicación, Fecha de revisión, Resumen y alcance.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de la política",
      "Firmada por",
      "Fecha de comunicación",
      "Fecha de revisión",
      "Resumen y alcance",
      "Documento aprobado y firmado por la alta dirección",
      "Registro de comunicación o divulgación",
      "Versión vigente y control de cambios"
    ],
    "responsible": "Alta dirección y responsable del SG-SST",
    "frequency": "Anual, con revisión cuando cambie la empresa, el riesgo o la norma aplicable.",
    "requiredFields": [
      "Fecha de la política",
      "Firmada por",
      "Fecha de comunicación",
      "Fecha de revisión",
      "Resumen y alcance"
    ],
    "commonMistakes": [
      "Tener documentos desactualizados o sin firma.",
      "No demostrar que la decisión fue comunicada.",
      "No relacionar el documento con los riesgos y objetivos de la empresa."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Política del SG-SST?",
      "¿La alta dirección aprobó y conoce el documento?",
      "¿Cómo se asegura que la versión vigente es la que usa la empresa?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "2.2.1",
    "title": "Objetivos del SG-SST",
    "group": "gestion_integral",
    "purpose": "Objetivos claros, medibles, cuantificables, con metas, documentados, revisados y comunicados.",
    "verificationCriteria": "Documento de objetivos y evidencias de difusión y revisión.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Objetivos claros, medibles, cuantificables, con metas, documentados, revisados y comunicados.",
      "Documenta la decisión, apruébala con la alta dirección, comunícala a todos los niveles y conserva la versión vigente.",
      "Diligencia los campos propios del componente: Objetivo, Indicador, Meta, Periodo, Responsable.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Objetivo",
      "Indicador",
      "Meta",
      "Periodo",
      "Responsable",
      "Documento aprobado y firmado por la alta dirección",
      "Registro de comunicación o divulgación",
      "Versión vigente y control de cambios"
    ],
    "responsible": "Alta dirección y responsable del SG-SST",
    "frequency": "Anual, con revisión cuando cambie la empresa, el riesgo o la norma aplicable.",
    "requiredFields": [
      "Objetivo",
      "Indicador",
      "Meta",
      "Periodo",
      "Responsable"
    ],
    "commonMistakes": [
      "Tener documentos desactualizados o sin firma.",
      "No demostrar que la decisión fue comunicada.",
      "No relacionar el documento con los riesgos y objetivos de la empresa."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Objetivos del SG-SST?",
      "¿La alta dirección aprobó y conoce el documento?",
      "¿Cómo se asegura que la versión vigente es la que usa la empresa?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "2.3.1",
    "title": "Evaluación inicial del SG-SST",
    "group": "gestion_integral",
    "purpose": "Realizar la evaluación inicial para identificar prioridades y establecer o actualizar el plan anual.",
    "verificationCriteria": "Documento de evaluación inicial con matriz legal, peligros, controles, capacitaciones, EMO e indicadores.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Realizar la evaluación inicial para identificar prioridades y establecer o actualizar el plan anual.",
      "Documenta la decisión, apruébala con la alta dirección, comunícala a todos los niveles y conserva la versión vigente.",
      "Diligencia los campos propios del componente: Fecha de evaluación, Alcance, Hallazgos, Plan de acción.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de evaluación",
      "Alcance",
      "Hallazgos",
      "Plan de acción",
      "Documento aprobado y firmado por la alta dirección",
      "Registro de comunicación o divulgación",
      "Versión vigente y control de cambios"
    ],
    "responsible": "Alta dirección y responsable del SG-SST",
    "frequency": "Anual, con revisión cuando cambie la empresa, el riesgo o la norma aplicable.",
    "requiredFields": [
      "Fecha de evaluación",
      "Alcance",
      "Hallazgos",
      "Plan de acción"
    ],
    "commonMistakes": [
      "Tener documentos desactualizados o sin firma.",
      "No demostrar que la decisión fue comunicada.",
      "No relacionar el documento con los riesgos y objetivos de la empresa."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Evaluación inicial del SG-SST?",
      "¿La alta dirección aprobó y conoce el documento?",
      "¿Cómo se asegura que la versión vigente es la que usa la empresa?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "2.4.1",
    "title": "Plan Anual de Trabajo",
    "group": "gestion_integral",
    "purpose": "Plan anual firmado por el empleador y el responsable del SG-SST con objetivos, metas, responsabilidades, recursos y cronograma.",
    "verificationCriteria": "Plan anual vigente y evidencias de avance o planes de mejora.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Plan anual firmado por el empleador y el responsable del SG-SST con objetivos, metas, responsabilidades, recursos y cronograma.",
      "Documenta la decisión, apruébala con la alta dirección, comunícala a todos los niveles y conserva la versión vigente.",
      "Diligencia los campos propios del componente: Año, Actividades, Presupuesto, Responsable, Fecha de aprobación.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Año",
      "Actividades",
      "Presupuesto",
      "Responsable",
      "Fecha de aprobación",
      "Documento aprobado y firmado por la alta dirección",
      "Registro de comunicación o divulgación",
      "Versión vigente y control de cambios"
    ],
    "responsible": "Alta dirección y responsable del SG-SST",
    "frequency": "Anual, con revisión cuando cambie la empresa, el riesgo o la norma aplicable.",
    "requiredFields": [
      "Actividades",
      "Responsable",
      "Fecha de aprobación"
    ],
    "commonMistakes": [
      "Tener documentos desactualizados o sin firma.",
      "No demostrar que la decisión fue comunicada.",
      "No relacionar el documento con los riesgos y objetivos de la empresa."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Plan Anual de Trabajo?",
      "¿La alta dirección aprobó y conoce el documento?",
      "¿Cómo se asegura que la versión vigente es la que usa la empresa?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "2.5.1",
    "title": "Archivo y retención documental",
    "group": "gestion_integral",
    "purpose": "Sistema de archivo y retención documental para los registros y documentos que soportan el SG-SST.",
    "verificationCriteria": "Inventario documental, criterios de retención y muestreo de legibilidad y acceso.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Sistema de archivo y retención documental para los registros y documentos que soportan el SG-SST.",
      "Documenta la decisión, apruébala con la alta dirección, comunícala a todos los niveles y conserva la versión vigente.",
      "Diligencia los campos propios del componente: Ubicación del archivo, Política de retención, Responsable, Fecha de inventario.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Ubicación del archivo",
      "Política de retención",
      "Responsable",
      "Fecha de inventario",
      "Documento aprobado y firmado por la alta dirección",
      "Registro de comunicación o divulgación",
      "Versión vigente y control de cambios"
    ],
    "responsible": "Alta dirección y responsable del SG-SST",
    "frequency": "Anual, con revisión cuando cambie la empresa, el riesgo o la norma aplicable.",
    "requiredFields": [
      "Ubicación del archivo",
      "Política de retención",
      "Responsable",
      "Fecha de inventario"
    ],
    "commonMistakes": [
      "Tener documentos desactualizados o sin firma.",
      "No demostrar que la decisión fue comunicada.",
      "No relacionar el documento con los riesgos y objetivos de la empresa."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Archivo y retención documental?",
      "¿La alta dirección aprobó y conoce el documento?",
      "¿Cómo se asegura que la versión vigente es la que usa la empresa?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "2.6.1",
    "title": "Rendición de cuentas",
    "group": "gestion_integral",
    "purpose": "Realizar anualmente la rendición de cuentas del SG-SST e incluir a todos los niveles de la empresa.",
    "verificationCriteria": "Registros de la rendición de cuentas anual y mecanismos utilizados.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Realizar anualmente la rendición de cuentas del SG-SST e incluir a todos los niveles de la empresa.",
      "Documenta la decisión, apruébala con la alta dirección, comunícala a todos los niveles y conserva la versión vigente.",
      "Diligencia los campos propios del componente: Fecha del informe, Audiencia, Resultados presentados, Decisiones.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha del informe",
      "Audiencia",
      "Resultados presentados",
      "Decisiones",
      "Documento aprobado y firmado por la alta dirección",
      "Registro de comunicación o divulgación",
      "Versión vigente y control de cambios"
    ],
    "responsible": "Alta dirección y responsable del SG-SST",
    "frequency": "Anual, con revisión cuando cambie la empresa, el riesgo o la norma aplicable.",
    "requiredFields": [
      "Fecha del informe",
      "Audiencia",
      "Resultados presentados",
      "Decisiones"
    ],
    "commonMistakes": [
      "Tener documentos desactualizados o sin firma.",
      "No demostrar que la decisión fue comunicada.",
      "No relacionar el documento con los riesgos y objetivos de la empresa."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Rendición de cuentas?",
      "¿La alta dirección aprobó y conoce el documento?",
      "¿Cómo se asegura que la versión vigente es la que usa la empresa?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "2.7.1",
    "title": "Matriz legal",
    "group": "gestion_integral",
    "purpose": "Matriz legal actualizada con las normas aplicables en riesgos laborales y las normas técnicas según los peligros identificados.",
    "verificationCriteria": "Matriz legal vigente y evidencia de revisión.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Matriz legal actualizada con las normas aplicables en riesgos laborales y las normas técnicas según los peligros identificados.",
      "Documenta la decisión, apruébala con la alta dirección, comunícala a todos los niveles y conserva la versión vigente.",
      "Diligencia los campos propios del componente: Fecha de la matriz, Requisitos legales aplicables, Responsable de revisión, Última revisión.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de la matriz",
      "Requisitos legales aplicables",
      "Responsable de revisión",
      "Última revisión",
      "Documento aprobado y firmado por la alta dirección",
      "Registro de comunicación o divulgación",
      "Versión vigente y control de cambios"
    ],
    "responsible": "Alta dirección y responsable del SG-SST",
    "frequency": "Anual, con revisión cuando cambie la empresa, el riesgo o la norma aplicable.",
    "requiredFields": [
      "Fecha de la matriz",
      "Requisitos legales aplicables",
      "Responsable de revisión",
      "Última revisión"
    ],
    "commonMistakes": [
      "Tener documentos desactualizados o sin firma.",
      "No demostrar que la decisión fue comunicada.",
      "No relacionar el documento con los riesgos y objetivos de la empresa."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Matriz legal?",
      "¿La alta dirección aprobó y conoce el documento?",
      "¿Cómo se asegura que la versión vigente es la que usa la empresa?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "2.8.1",
    "title": "Mecanismos de comunicación y auto reporte",
    "group": "gestion_integral",
    "purpose": "Mecanismos eficaces para recibir y responder comunicaciones internas y externas en SST, incluido el auto reporte de condiciones de trabajo y salud.",
    "verificationCriteria": "Canales definidos, registros de comunicaciones y auto reportes.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Mecanismos eficaces para recibir y responder comunicaciones internas y externas en SST, incluido el auto reporte de condiciones de trabajo y salud.",
      "Documenta la decisión, apruébala con la alta dirección, comunícala a todos los niveles y conserva la versión vigente.",
      "Diligencia los campos propios del componente: Canales de comunicación, Mecanismo de auto reporte, Fecha de comunicación, Responsable.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Canales de comunicación",
      "Mecanismo de auto reporte",
      "Fecha de comunicación",
      "Responsable",
      "Documento aprobado y firmado por la alta dirección",
      "Registro de comunicación o divulgación",
      "Versión vigente y control de cambios"
    ],
    "responsible": "Alta dirección y responsable del SG-SST",
    "frequency": "Anual, con revisión cuando cambie la empresa, el riesgo o la norma aplicable.",
    "requiredFields": [
      "Canales de comunicación",
      "Mecanismo de auto reporte",
      "Fecha de comunicación",
      "Responsable"
    ],
    "commonMistakes": [
      "Tener documentos desactualizados o sin firma.",
      "No demostrar que la decisión fue comunicada.",
      "No relacionar el documento con los riesgos y objetivos de la empresa."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Mecanismos de comunicación y auto reporte?",
      "¿La alta dirección aprobó y conoce el documento?",
      "¿Cómo se asegura que la versión vigente es la que usa la empresa?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "2.9.1",
    "title": "Identificación y evaluación para adquisición de bienes y servicios",
    "group": "gestion_integral",
    "purpose": "Procedimiento para identificar y evaluar las especificaciones de SST en compras y adquisiciones.",
    "verificationCriteria": "Procedimiento de compras con criterios de SST y evidencias de aplicación.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Procedimiento para identificar y evaluar las especificaciones de SST en compras y adquisiciones.",
      "Documenta la decisión, apruébala con la alta dirección, comunícala a todos los niveles y conserva la versión vigente.",
      "Diligencia los campos propios del componente: Fecha del procedimiento, Criterios de SST para compras, Ejemplos de evaluación.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha del procedimiento",
      "Criterios de SST para compras",
      "Ejemplos de evaluación",
      "Documento aprobado y firmado por la alta dirección",
      "Registro de comunicación o divulgación",
      "Versión vigente y control de cambios"
    ],
    "responsible": "Alta dirección y responsable del SG-SST",
    "frequency": "Anual, con revisión cuando cambie la empresa, el riesgo o la norma aplicable.",
    "requiredFields": [
      "Fecha del procedimiento",
      "Criterios de SST para compras",
      "Ejemplos de evaluación"
    ],
    "commonMistakes": [
      "Tener documentos desactualizados o sin firma.",
      "No demostrar que la decisión fue comunicada.",
      "No relacionar el documento con los riesgos y objetivos de la empresa."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Identificación y evaluación para adquisición de bienes y servicios?",
      "¿La alta dirección aprobó y conoce el documento?",
      "¿Cómo se asegura que la versión vigente es la que usa la empresa?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "2.10.1",
    "title": "Evaluación y selección de proveedores y contratistas",
    "group": "gestion_integral",
    "purpose": "Criterios de SST y requisitos legales para evaluar y seleccionar proveedores y contratistas, incluido el plan de trabajo de los terceros y el registro legal de los productos.",
    "verificationCriteria": "Documento de criterios, evaluación de proveedores, verificación legal, plan de trabajo de contratistas y registro del producto cuando aplique.",
    "steps": [
      "Revisa qué debe demostrar la empresa: criterios de SST y requisitos legales para evaluar y seleccionar proveedores y contratistas.",
      "Verifica la existencia legal y el cumplimiento del proveedor: Cámara de Comercio, RUT, SG-SST, ARL y afiliaciones de seguridad social.",
      "Para contratistas, exige el plan de trabajo de las actividades que realizarán dentro de la empresa: riesgos, controles, responsables y cronograma.",
      "Para proveedores, verifica que la empresa vendedora sea legal y que el producto esté debidamente registrado cuando aplique: registro sanitario, permiso, certificado, número, entidad y vigencia.",
      "Evalúa el resultado, selecciona al tercero, firma el contrato y programa el seguimiento. Adjunta la evidencia y guarda la trazabilidad."
    ],
    "evidence": [
      "Fecha de evaluación",
      "Criterios de evaluación",
      "Proveedores evaluados",
      "Resultados",
      "Cámara de Comercio, RUT, certificado SG-SST y ARL",
      "Afiliaciones de seguridad social del contratista",
      "Plan de trabajo del contratista",
      "Registro sanitario, permiso o certificado del producto",
      "Ficha técnica del producto",
      "Contrato u orden de compra",
      "Documento aprobado y firmado por la alta dirección",
      "Registro de comunicación o divulgación",
      "Versión vigente y control de cambios"
    ],
    "responsible": "Alta dirección y responsable del SG-SST",
    "frequency": "Anual, con revisión cuando cambie la empresa, el riesgo o la norma aplicable.",
    "requiredFields": [
      "Fecha de evaluación",
      "Criterios de evaluación",
      "Resultados"
    ],
    "commonMistakes": [
      "Tener documentos desactualizados o sin firma.",
      "No exigir el plan de trabajo al contratista que realiza actividades dentro de la empresa.",
      "No verificar que el producto que se compra esté legalmente registrado cuando la norma lo exige.",
      "No demostrar que la decisión fue comunicada.",
      "No relacionar el documento con los riesgos y objetivos de la empresa."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Evaluación y selección de proveedores y contratistas?",
      "¿El contratista presentó el plan de trabajo de las actividades que realizará dentro de la empresa?",
      "¿El producto cuenta con registro sanitario, permiso o certificado vigente cuando aplica?",
      "¿La empresa vendedora es legal y los documentos están vigentes?",
      "¿La alta dirección aprobó y conoce el documento?",
      "¿Cómo se asegura que la versión vigente es la que usa la empresa?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "2.11.1",
    "title": "Gestión del cambio",
    "group": "gestion_integral",
    "purpose": "Identificar y evaluar el impacto de cambios internos o externos sobre la SST antes de implementarlos.",
    "verificationCriteria": "Procedimiento y registros de evaluación de cambios con tipo, origen, impacto, acciones, aprobación y cierre.",
    "steps": [
      "Clasifica el cambio con las listas desplegables: tipo, origen y nivel de impacto.",
      "Evalúa el impacto en SST sobre personas, instalaciones, equipos, procesos y emergencias.",
      "Define acciones y controles, responsables y fechas; los cambios de alto impacto requieren aprobación previa.",
      "Documenta la aprobación, comunica el cambio a todos los niveles y ejecútalo.",
      "Verifica la eficacia, cierra el cambio y conserva la evidencia y la trazabilidad."
    ],
    "evidence": [
      "Registro de evaluación del cambio",
      "Tipo, origen y nivel de impacto",
      "Impacto en SST y acciones y controles",
      "Acta de aprobación de la alta dirección",
      "Registro de comunicación o divulgación",
      "Evidencia de implementación y verificación de eficacia",
      "Versión vigente y control de cambios"
    ],
    "responsible": "Alta dirección y responsable del SG-SST",
    "frequency": "Anual, con revisión cuando cambie la empresa, el riesgo o la norma aplicable.",
    "requiredFields": [
      "Descripción del cambio",
      "Fecha",
      "Tipo de cambio",
      "Origen",
      "Nivel de impacto",
      "Impacto en SST",
      "Acciones y controles",
      "Aprobado por",
      "Estado de aprobación",
      "Estado del cambio"
    ],
    "commonMistakes": [
      "Implementar cambios de alto impacto sin evaluar el riesgo ni aprobarlos.",
      "No definir acciones, responsables o fechas para controlar el cambio.",
      "No comunicar el cambio ni verificar su eficacia.",
      "Tener documentos desactualizados o sin firma."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Gestión del cambio?",
      "¿El cambio fue clasificado y evaluado antes de implementarlo?",
      "¿Los cambios de alto impacto tienen acciones y aprobación previa?",
      "¿Cómo se verificó la eficacia y se cerró el cambio?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "3.1.1",
    "title": "Descripción sociodemográfica y diagnóstico de condiciones de salud",
    "group": "salud",
    "purpose": "Recolectar la descripción sociodemográfica y el diagnóstico de condiciones de salud de los trabajadores del último año.",
    "verificationCriteria": "Documento consolidado con variables sociodemográficas y diagnóstico de salud.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Recolectar la descripción sociodemográfica y el diagnóstico de condiciones de salud de los trabajadores del último año.",
      "Coordina la evaluación con la IPS o médico ocupacional, protege la confidencialidad y verifica conceptos, restricciones y seguimiento.",
      "Diligencia los campos propios del componente: Año del diagnóstico, Población evaluada, Variables analizadas, Hallazgos.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Año del diagnóstico",
      "Población evaluada",
      "Variables analizadas",
      "Hallazgos",
      "Concepto o certificado médico ocupacional",
      "Registro de restricciones y recomendaciones",
      "Soporte de seguimiento o reubicación cuando aplique"
    ],
    "responsible": "Responsable del SG-SST con la IPS o médico ocupacional",
    "frequency": "Anual y por cada evento, ingreso, retiro o cambio de cargo.",
    "requiredFields": [
      "Variables analizadas",
      "Hallazgos"
    ],
    "commonMistakes": [
      "Exponer diagnósticos o datos clínicos sin control de acceso.",
      "No implementar las restricciones o recomendaciones.",
      "No hacer seguimiento a los casos que lo requieren."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Descripción sociodemográfica y diagnóstico de condiciones de salud?",
      "¿La evaluación médica es vigente y corresponde al cargo?",
      "¿Cómo se implementaron las restricciones o recomendaciones?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "3.1.2",
    "title": "Actividades de medicina del trabajo y promoción de la salud",
    "group": "salud",
    "purpose": "Desarrollar las actividades básicas de medicina del trabajo, prevención y promoción exigidas por la ley, ajustadas al diagnóstico de salud y a los riesgos prioritarios de la empresa.",
    "verificationCriteria": "Programa de actividades básicas y propias, con población objetivo, frecuencia, base legal y evidencias de ejecución.",
    "steps": [
      "Revisa la lista de actividades básicas cargada por el sistema: EMO, seguimiento a recomendaciones, vigilancia epidemiológica, vacunación, promoción, salud mental, detección temprana, salud visual y auditiva, reincorporación laboral, primeros auxilios, salud sexual y lactancia.",
      "Ajusta la lista a la empresa: edita las actividades, elimina las que no apliquen y agrega las que necesite según el diagnóstico de salud y los riesgos.",
      "Define población objetivo, frecuencia, fecha, responsables, temas y base legal de cada actividad.",
      "Coordina la ejecución con la IPS o médico ocupacional, protege la confidencialidad y verifica conceptos, restricciones y seguimiento.",
      "Adjunta listas de asistencia, certificados, material divulgado y demás evidencias; guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Programa anual de medicina del trabajo, prevención y promoción",
      "Actividades básicas de ley y actividades propias de la empresa",
      "Población objetivo, frecuencia y base legal",
      "Listas de asistencia, actas y material divulgado",
      "Concepto o certificado médico ocupacional",
      "Registro de restricciones, recomendaciones y reincorporación laboral",
      "Resultados de tamizajes y seguimiento a casos"
    ],
    "responsible": "Responsable del SG-SST con la IPS o médico ocupacional",
    "frequency": "Anual y por cada evento, ingreso, retiro o cambio de cargo.",
    "requiredFields": [
      "Actividades",
      "Responsable"
    ],
    "commonMistakes": [
      "No incluir las actividades básicas de medicina del trabajo, prevención y promoción.",
      "Exponer diagnósticos o datos clínicos sin control de acceso.",
      "No implementar las restricciones o recomendaciones.",
      "No hacer seguimiento a los casos que lo requieren."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Actividades de medicina del trabajo y promoción de la salud?",
      "¿Están programadas y ejecutadas las actividades básicas de ley?",
      "¿La evaluación médica es vigente y corresponde al cargo?",
      "¿Cómo se implementaron las restricciones o recomendaciones?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "3.1.3",
    "title": "Información al médico de los perfiles de cargo",
    "group": "salud",
    "purpose": "Informar al médico evaluador los perfiles de cargo, tareas y medio en que se desarrolla la labor.",
    "verificationCriteria": "Perfiles de cargo y evidencia de remisión al médico evaluador.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Informar al médico evaluador los perfiles de cargo, tareas y medio en que se desarrolla la labor.",
      "Coordina la evaluación con la IPS o médico ocupacional, protege la confidencialidad y verifica conceptos, restricciones y seguimiento.",
      "Diligencia los campos propios del componente: Perfiles enviados, Médico o IPS, Fecha de envío, Observaciones.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Perfiles enviados",
      "Médico o IPS",
      "Fecha de envío",
      "Observaciones",
      "Concepto o certificado médico ocupacional",
      "Registro de restricciones y recomendaciones",
      "Soporte de seguimiento o reubicación cuando aplique"
    ],
    "responsible": "Responsable del SG-SST con la IPS o médico ocupacional",
    "frequency": "Anual y por cada evento, ingreso, retiro o cambio de cargo.",
    "requiredFields": [
      "Médico o IPS",
      "Fecha de envío"
    ],
    "commonMistakes": [
      "Exponer diagnósticos o datos clínicos sin control de acceso.",
      "No implementar las restricciones o recomendaciones.",
      "No hacer seguimiento a los casos que lo requieren."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Información al médico de los perfiles de cargo?",
      "¿La evaluación médica es vigente y corresponde al cargo?",
      "¿Cómo se implementaron las restricciones o recomendaciones?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "3.1.4",
    "title": "Evaluaciones médicas ocupacionales",
    "group": "salud",
    "purpose": "Realizar evaluaciones médicas ocupacionales según los peligros, la periodicidad y la normatividad, y comunicar los resultados al trabajador.",
    "verificationCriteria": "Conceptos de aptitud, definición de periodicidad y comunicación escrita de resultados.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Realizar evaluaciones médicas ocupacionales según los peligros, la periodicidad y la normatividad, y comunicar los resultados al trabajador.",
      "Coordina la evaluación con la IPS o médico ocupacional, protege la confidencialidad y verifica conceptos, restricciones y seguimiento.",
      "Diligencia los campos propios del componente: Año, Trabajadores evaluados, Conceptos de aptitud, Próximos exámenes.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Año",
      "Trabajadores evaluados",
      "Conceptos de aptitud",
      "Próximos exámenes",
      "Concepto o certificado médico ocupacional",
      "Registro de restricciones y recomendaciones",
      "Soporte de seguimiento o reubicación cuando aplique"
    ],
    "responsible": "Responsable del SG-SST con la IPS o médico ocupacional",
    "frequency": "Anual y por cada evento, ingreso, retiro o cambio de cargo.",
    "requiredFields": [
      "Conceptos de aptitud",
      "Próximos exámenes"
    ],
    "commonMistakes": [
      "Exponer diagnósticos o datos clínicos sin control de acceso.",
      "No implementar las restricciones o recomendaciones.",
      "No hacer seguimiento a los casos que lo requieren."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Evaluaciones médicas ocupacionales?",
      "¿La evaluación médica es vigente y corresponde al cargo?",
      "¿Cómo se implementaron las restricciones o recomendaciones?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "3.1.5",
    "title": "Custodia de historias clínicas",
    "group": "salud",
    "purpose": "Mantener la custodia de las historias clínicas a cargo de una IPS de SST o del médico evaluador.",
    "verificationCriteria": "Soportes de custodia de historias clínicas.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Mantener la custodia de las historias clínicas a cargo de una IPS de SST o del médico evaluador.",
      "Coordina la evaluación con la IPS o médico ocupacional, protege la confidencialidad y verifica conceptos, restricciones y seguimiento.",
      "Diligencia los campos propios del componente: Custodio, Fecha del acuerdo, Ubicación, Política de acceso.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Custodio",
      "Fecha del acuerdo",
      "Ubicación",
      "Política de acceso",
      "Concepto o certificado médico ocupacional",
      "Registro de restricciones y recomendaciones",
      "Soporte de seguimiento o reubicación cuando aplique"
    ],
    "responsible": "Responsable del SG-SST con la IPS o médico ocupacional",
    "frequency": "Anual y por cada evento, ingreso, retiro o cambio de cargo.",
    "requiredFields": [
      "Custodio",
      "Fecha del acuerdo",
      "Ubicación",
      "Política de acceso"
    ],
    "commonMistakes": [
      "Exponer diagnósticos o datos clínicos sin control de acceso.",
      "No implementar las restricciones o recomendaciones.",
      "No hacer seguimiento a los casos que lo requieren."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Custodia de historias clínicas?",
      "¿La evaluación médica es vigente y corresponde al cargo?",
      "¿Cómo se implementaron las restricciones o recomendaciones?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "3.1.6",
    "title": "Restricciones y recomendaciones médico-laborales",
    "group": "salud",
    "purpose": "Cumplir las restricciones y recomendaciones de EPS/ARL, adecuar el puesto, reubicar o readaptar cuando se requiera.",
    "verificationCriteria": "Recomendaciones emitidas y evidencias de adecuación, reubicación o readaptación.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Cumplir las restricciones y recomendaciones de EPS/ARL, adecuar el puesto, reubicar o readaptar cuando se requiera.",
      "Coordina la evaluación con la IPS o médico ocupacional, protege la confidencialidad y verifica conceptos, restricciones y seguimiento.",
      "Diligencia los campos propios del componente: Recomendaciones emitidas, Recomendaciones implementadas, Acciones implementadas, Fecha de verificación.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Recomendaciones emitidas",
      "Recomendaciones implementadas",
      "Acciones implementadas",
      "Fecha de verificación",
      "Concepto o certificado médico ocupacional",
      "Registro de restricciones y recomendaciones",
      "Soporte de seguimiento o reubicación cuando aplique"
    ],
    "responsible": "Responsable del SG-SST con la IPS o médico ocupacional",
    "frequency": "Anual y por cada evento, ingreso, retiro o cambio de cargo.",
    "requiredFields": [
      "Acciones implementadas",
      "Fecha de verificación"
    ],
    "commonMistakes": [
      "Exponer diagnósticos o datos clínicos sin control de acceso.",
      "No implementar las restricciones o recomendaciones.",
      "No hacer seguimiento a los casos que lo requieren."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Restricciones y recomendaciones médico-laborales?",
      "¿La evaluación médica es vigente y corresponde al cargo?",
      "¿Cómo se implementaron las restricciones o recomendaciones?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "3.1.7",
    "title": "Estilos de vida y entornos saludables",
    "group": "salud",
    "purpose": "Programa para promover estilos de vida y entornos de trabajo saludables, incluida la prevención de tabaquismo, alcoholismo y farmacodependencia.",
    "verificationCriteria": "Programa y registros de campañas y actividades.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Programa para promover estilos de vida y entornos de trabajo saludables, incluida la prevención de tabaquismo, alcoholismo y farmacodependencia.",
      "Coordina la evaluación con la IPS o médico ocupacional, protege la confidencialidad y verifica conceptos, restricciones y seguimiento.",
      "Diligencia los campos propios del componente: Año, Actividades, Participantes, Temas.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Año",
      "Actividades",
      "Participantes",
      "Temas",
      "Concepto o certificado médico ocupacional",
      "Registro de restricciones y recomendaciones",
      "Soporte de seguimiento o reubicación cuando aplique"
    ],
    "responsible": "Responsable del SG-SST con la IPS o médico ocupacional",
    "frequency": "Anual y por cada evento, ingreso, retiro o cambio de cargo.",
    "requiredFields": [
      "Actividades",
      "Temas"
    ],
    "commonMistakes": [
      "Exponer diagnósticos o datos clínicos sin control de acceso.",
      "No implementar las restricciones o recomendaciones.",
      "No hacer seguimiento a los casos que lo requieren."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Estilos de vida y entornos saludables?",
      "¿La evaluación médica es vigente y corresponde al cargo?",
      "¿Cómo se implementaron las restricciones o recomendaciones?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "3.1.8",
    "title": "Agua potable, servicios sanitarios y disposición de basuras",
    "group": "salud",
    "purpose": "Suministro permanente de agua potable, servicios sanitarios y mecanismos para disponer excretas y basuras.",
    "verificationCriteria": "Registro de inspección y soporte fotográfico.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Suministro permanente de agua potable, servicios sanitarios y mecanismos para disponer excretas y basuras.",
      "Coordina la evaluación con la IPS o médico ocupacional, protege la confidencialidad y verifica conceptos, restricciones y seguimiento.",
      "Diligencia los campos propios del componente: Fecha de inspección, Agua potable, Servicios sanitarios, Disposición de basuras, Hallazgos.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de inspección",
      "Agua potable",
      "Servicios sanitarios",
      "Disposición de basuras",
      "Hallazgos",
      "Concepto o certificado médico ocupacional",
      "Registro de restricciones y recomendaciones",
      "Soporte de seguimiento o reubicación cuando aplique"
    ],
    "responsible": "Responsable del SG-SST con la IPS o médico ocupacional",
    "frequency": "Anual y por cada evento, ingreso, retiro o cambio de cargo.",
    "requiredFields": [
      "Fecha de inspección",
      "Agua potable",
      "Servicios sanitarios",
      "Disposición de basuras",
      "Hallazgos"
    ],
    "commonMistakes": [
      "Exponer diagnósticos o datos clínicos sin control de acceso.",
      "No implementar las restricciones o recomendaciones.",
      "No hacer seguimiento a los casos que lo requieren."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Agua potable, servicios sanitarios y disposición de basuras?",
      "¿La evaluación médica es vigente y corresponde al cargo?",
      "¿Cómo se implementaron las restricciones o recomendaciones?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "3.1.9",
    "title": "Eliminación de residuos sólidos, líquidos o gaseosos",
    "group": "salud",
    "purpose": "Identificar, segregar, recolectar y disponer los residuos sólidos, líquidos y gaseosos, incluidos los peligrosos, sin poner en riesgo a los trabajadores, pacientes, la comunidad y el ambiente.",
    "verificationCriteria": "Inventario de residuos con color de caneca, tipo, empresa recolectora, contratos, manifiestos y certificados de disposición vigentes.",
    "steps": [
      "Identifica todos los residuos que produce la empresa por área, proceso y sede, incluidos los de clínica, oficina, mantenimiento y cafetería.",
      "Clasifica cada residuo por grupo (normal, especial o peligroso), clase, estado físico y color de caneca o bolsa.",
      "Define el manejo y la segregación, los responsables internos y la frecuencia de recolección.",
      "Selecciona la empresa o gestor autorizado que recoge cada residuo y verifica contrato, licencia, vigencia y cobertura.",
      "Conserva manifiestos, actas, pesajes y certificados de disposición final; verifica la trazabilidad y la eficacia del gestor."
    ],
    "evidence": [
      "Inventario de residuos por área, proceso y sede",
      "Registro de color de caneca, grupo, clase y estado físico",
      "Contratos, licencias y autorizaciones de los gestores",
      "Manifiestos, actas de entrega y certificados de disposición final",
      "Registros de pesaje, recolección y frecuencia",
      "Capacitación y señalización para la segregación",
      "Plan de contingencia por derrames, fugas o emergencias"
    ],
    "responsible": "Responsable del SG-SST, servicios generales, gestores autorizados y COPASST",
    "frequency": "Permanente, con recolección según la frecuencia definida y revisión anual del inventario y los contratos.",
    "requiredFields": [
      "Residuo",
      "Grupo",
      "Clase de residuo",
      "Estado físico",
      "Color de caneca o bolsa",
      "Empresa recolectora",
      "Manifiesto o acta",
      "Última recolección",
      "Evidencia"
    ],
    "commonMistakes": [
      "Mezclar residuos peligrosos con ordinarios o aprovechables.",
      "No definir el color de caneca ni la segregación por tipo de residuo.",
      "Contratar gestores sin licencia, autorización o vigencia.",
      "No conservar manifiestos, actas o certificados de disposición final.",
      "No capacitar al personal ni señalizar los puntos de recolección."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra la eliminación de residuos sólidos, líquidos o gaseosos?",
      "¿Cada residuo tiene grupo, clase, estado físico y color de caneca definido?",
      "¿Las empresas recolectoras tienen contrato, licencia y vigencia?",
      "¿Se conservan manifiestos y certificados de disposición final?",
      "¿La evidencia cubre todas las sedes, áreas y residuos aplicables?"
    ]
  },
  {
    "code": "3.2.1",
    "title": "Reporte de accidentes de trabajo y enfermedades laborales",
    "group": "salud",
    "purpose": "Reportar a la ARL, EPS y Dirección Territorial los accidentes y enfermedades laborales dentro de los dos días hábiles siguientes.",
    "verificationCriteria": "Muestreo de FURAT/FUREL y fechas de reporte.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Reportar a la ARL, EPS y Dirección Territorial los accidentes y enfermedades laborales dentro de los dos días hábiles siguientes.",
      "Coordina la evaluación con la IPS o médico ocupacional, protege la confidencialidad y verifica conceptos, restricciones y seguimiento.",
      "Diligencia los campos propios del componente: Fecha del evento, Tipo, Trabajador, Fecha de reporte, Número de reporte ARL.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha del evento",
      "Tipo",
      "Trabajador",
      "Fecha de reporte",
      "Número de reporte ARL",
      "Concepto o certificado médico ocupacional",
      "Registro de restricciones y recomendaciones",
      "Soporte de seguimiento o reubicación cuando aplique"
    ],
    "responsible": "Responsable del SG-SST con la IPS o médico ocupacional",
    "frequency": "Anual y por cada evento, ingreso, retiro o cambio de cargo.",
    "requiredFields": [
      "Fecha del evento",
      "Tipo",
      "Trabajador",
      "Fecha de reporte",
      "Número de reporte ARL"
    ],
    "commonMistakes": [
      "Exponer diagnósticos o datos clínicos sin control de acceso.",
      "No implementar las restricciones o recomendaciones.",
      "No hacer seguimiento a los casos que lo requieren."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Reporte de accidentes de trabajo y enfermedades laborales?",
      "¿La evaluación médica es vigente y corresponde al cargo?",
      "¿Cómo se implementaron las restricciones o recomendaciones?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "3.2.2",
    "title": "Investigación de incidentes, accidentes y enfermedades laborales",
    "group": "salud",
    "purpose": "Investigar incidentes y accidentes con participación del COPASST, causas básicas e inmediatas y acciones para evitar nuevos casos.",
    "verificationCriteria": "Informes de investigación dentro de los 15 días y participación del COPASST.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Investigar incidentes y accidentes con participación del COPASST, causas básicas e inmediatas y acciones para evitar nuevos casos.",
      "Coordina la evaluación con la IPS o médico ocupacional, protege la confidencialidad y verifica conceptos, restricciones y seguimiento.",
      "Diligencia los campos propios del componente: Fecha de investigación, Descripción del evento, Causas, Acciones, Participación COPASST.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de investigación",
      "Descripción del evento",
      "Causas",
      "Acciones",
      "Participación COPASST",
      "Concepto o certificado médico ocupacional",
      "Registro de restricciones y recomendaciones",
      "Soporte de seguimiento o reubicación cuando aplique"
    ],
    "responsible": "Responsable del SG-SST con la IPS o médico ocupacional",
    "frequency": "Anual y por cada evento, ingreso, retiro o cambio de cargo.",
    "requiredFields": [
      "Fecha de investigación",
      "Descripción del evento",
      "Causas",
      "Acciones",
      "Participación COPASST"
    ],
    "commonMistakes": [
      "Exponer diagnósticos o datos clínicos sin control de acceso.",
      "No implementar las restricciones o recomendaciones.",
      "No hacer seguimiento a los casos que lo requieren."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Investigación de incidentes, accidentes y enfermedades laborales?",
      "¿La evaluación médica es vigente y corresponde al cargo?",
      "¿Cómo se implementaron las restricciones o recomendaciones?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "3.2.3",
    "title": "Registro y análisis estadístico de AT/EL",
    "group": "salud",
    "purpose": "Llevar registro estadístico de accidentes y enfermedades laborales y usar sus conclusiones para mejorar el SG-SST.",
    "verificationCriteria": "Registro actualizado del año y del año anterior, análisis y conclusiones.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Llevar registro estadístico de accidentes y enfermedades laborales y usar sus conclusiones para mejorar el SG-SST.",
      "Coordina la evaluación con la IPS o médico ocupacional, protege la confidencialidad y verifica conceptos, restricciones y seguimiento.",
      "Diligencia los campos propios del componente: Año, Total de eventos, Análisis, Conclusiones.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Año",
      "Total de eventos",
      "Análisis",
      "Conclusiones",
      "Concepto o certificado médico ocupacional",
      "Registro de restricciones y recomendaciones",
      "Soporte de seguimiento o reubicación cuando aplique"
    ],
    "responsible": "Responsable del SG-SST con la IPS o médico ocupacional",
    "frequency": "Anual y por cada evento, ingreso, retiro o cambio de cargo.",
    "requiredFields": [
      "Análisis",
      "Conclusiones"
    ],
    "commonMistakes": [
      "Exponer diagnósticos o datos clínicos sin control de acceso.",
      "No implementar las restricciones o recomendaciones.",
      "No hacer seguimiento a los casos que lo requieren."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Registro y análisis estadístico de AT/EL?",
      "¿La evaluación médica es vigente y corresponde al cargo?",
      "¿Cómo se implementaron las restricciones o recomendaciones?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "3.3.1",
    "title": "Medición de la frecuencia de accidentalidad",
    "group": "salud",
    "purpose": "Medir la frecuencia de los accidentes de trabajo del periodo con la fórmula del artículo 30 y analizar su comportamiento por mes, sede y peligro.",
    "verificationCriteria": "Resultado del año y del año anterior, fórmula aplicada, número de trabajadores, AT reportados y análisis por peligro.",
    "steps": [
      "Confirma el periodo y el número de trabajadores de la autoevaluación (worker_count). Si falta, usa el máximo del cuadro de turnos.",
      "Verifica que todos los AT del periodo estén reportados e investigados en 3.2.1 y 3.2.2; excluye incidentes y registros cancelados.",
      "Aplica IF = (N.º de AT / N.º de trabajadores) × 100 y compara el resultado con la meta definida.",
      "Analiza la frecuencia por mes, sede y peligro; revisa si los controles redujeron los eventos.",
      "Adjunta el soporte del reporte, guarda la matriz y presenta el resultado al COPASST o a la alta dirección."
    ],
    "evidence": [
      "Reporte de AT del periodo",
      "Investigaciones AT de 3.2.1 y 3.2.2",
      "Número de trabajadores de la autoevaluación",
      "Cálculo del índice de frecuencia",
      "Análisis por mes, sede y peligro",
      "Acta de revisión con COPASST o alta dirección"
    ],
    "responsible": "Responsable del SG-SST",
    "frequency": "Mensual y consolidado anual, con revisión por cada accidente de trabajo.",
    "requiredFields": [
      "Periodo",
      "Fórmula",
      "Análisis"
    ],
    "commonMistakes": [
      "Incluir incidentes o casi accidentes como AT.",
      "Usar un número de trabajadores distinto al de la autoevaluación sin justificarlo.",
      "No analizar los AT por peligro ni verificar la eficacia de los controles."
    ],
    "auditQuestions": [
      "¿El número de trabajadores coincide con la autoevaluación o con el cuadro de turnos?",
      "¿Todos los AT del periodo están reportados e investigados?",
      "¿El resultado se compara con la meta y se analiza por peligro?",
      "¿Qué acciones se tomaron cuando el indicador superó la meta?"
    ]
  },
  {
    "code": "3.3.2",
    "title": "Medición de la severidad de accidentalidad",
    "group": "salud",
    "purpose": "Medir la severidad de los accidentes de trabajo con los días de incapacidad, los días cargados y el número de trabajadores, conforme al artículo 30.",
    "verificationCriteria": "Días de incapacidad y días cargados por AT, número de trabajadores, fórmula aplicada y análisis de los eventos.",
    "steps": [
      "Toma de 3.2.1 y 3.2.2 los AT del periodo, sus días de incapacidad y sus días cargados.",
      "Suma los días de incapacidad y los días cargados de todos los AT; no incluyas días de incapacidad común ni incidentes.",
      "Confirma el número de trabajadores de la autoevaluación o el máximo del cuadro de turnos.",
      "Aplica IS = ((días de incapacidad + días cargados) / N.º de trabajadores) × 100 y compara con la meta.",
      "Analiza los eventos de mayor severidad, las causas y las acciones de control."
    ],
    "evidence": [
      "Investigaciones AT con días de incapacidad y cargados",
      "Soportes de incapacidad o ARL",
      "Número de trabajadores",
      "Cálculo del índice de severidad",
      "Análisis de eventos y controles"
    ],
    "responsible": "Responsable del SG-SST",
    "frequency": "Mensual y consolidado anual.",
    "requiredFields": [
      "Periodo",
      "Fórmula",
      "Análisis"
    ],
    "commonMistakes": [
      "Sumar días de incapacidad común.",
      "Omitir los días cargados por muerte, invalidez o incapacidad permanente parcial.",
      "Contar dos veces el mismo AT por tener varios soportes.",
      "No actualizar los días de incapacidad o cargados del evento."
    ],
    "auditQuestions": [
      "¿Los días de incapacidad y cargados coinciden con las investigaciones y soportes de la ARL?",
      "¿Se excluyeron los incidentes y las incapacidades comunes?",
      "¿El denominador es el número de trabajadores vigente?",
      "¿Se analizaron los eventos de mayor severidad?"
    ]
  },
  {
    "code": "3.3.3",
    "title": "Medición de la mortalidad por accidentes de trabajo",
    "group": "salud",
    "purpose": "Medir la proporción de accidentes de trabajo mortales sobre el total de AT del periodo.",
    "verificationCriteria": "Número de AT mortales, total de AT, fórmula aplicada y análisis de los eventos mortales.",
    "steps": [
      "Identifica en 3.2.1 y 3.2.2 los AT cuya severidad registre mortalidad.",
      "Cuenta el total de AT del periodo, incluidos los mortales.",
      "Aplica PM = (AT mortales / total de AT) × 100. Si no hay AT, deja el resultado en 0 y explica la ausencia de eventos.",
      "Documenta la investigación, el reporte a la ARL y las acciones para evitar repetición.",
      "Presenta el resultado a la alta dirección y al COPASST."
    ],
    "evidence": [
      "Investigaciones de AT mortales",
      "Reporte a la ARL",
      "Registro del total de AT",
      "Cálculo de la proporción",
      "Plan de acción y acta de revisión"
    ],
    "responsible": "Responsable del SG-SST con la alta dirección",
    "frequency": "Por cada evento mortal y consolidado anual.",
    "requiredFields": [
      "Periodo",
      "Fórmula",
      "Análisis"
    ],
    "commonMistakes": [
      "Dividir entre el número de trabajadores en lugar del total de AT.",
      "Omitir AT mortales ocurridos en contratistas o sedes.",
      "No investigar el evento por considerarlo un caso aislado."
    ],
    "auditQuestions": [
      "¿Todos los AT mortales están investigados y reportados?",
      "¿El denominador es el total de AT del periodo?",
      "¿Se identificaron las causas y se definieron acciones?",
      "¿La alta dirección conoce el resultado y las medidas?"
    ]
  },
  {
    "code": "3.3.4",
    "title": "Medición de la prevalencia de enfermedad laboral",
    "group": "salud",
    "purpose": "Medir la prevalencia de enfermedad laboral: casos existentes en el periodo, incluidos los diagnosticados en años anteriores que siguen activos.",
    "verificationCriteria": "Casos EL existentes, promedio de trabajadores, fórmula aplicada y seguimiento de los casos.",
    "steps": [
      "Identifica los casos EL de 3.2.2 y los que vienen de años anteriores y siguen activos.",
      "Excluye los casos cerrados antes del periodo y los que no tengan diagnóstico de enfermedad laboral.",
      "Confirma el promedio de trabajadores del periodo con el cuadro de turnos; si no hay turnos, usa la autoevaluación.",
      "Aplica PE = (casos existentes / promedio de trabajadores) × 100.000 (por cada 100.000 trabajadores).",
      "Analiza la prevalencia por diagnóstico, área y peligro, y verifica el seguimiento con la ARL y el EMO."
    ],
    "evidence": [
      "Investigaciones EL de 3.2.2",
      "Conceptos de la ARL o EPS",
      "Seguimiento médico y restricciones",
      "Promedio de trabajadores",
      "Cálculo y análisis de prevalencia"
    ],
    "responsible": "Responsable del SG-SST con la ARL y el médico ocupacional",
    "frequency": "Anual, con actualización por cada caso nuevo o cierre.",
    "requiredFields": [
      "Periodo",
      "Fórmula",
      "Análisis"
    ],
    "commonMistakes": [
      "Contar solo los casos nuevos y confundirlos con la incidencia.",
      "Mantener casos cerrados como activos.",
      "No proteger la confidencialidad de los diagnósticos."
    ],
    "auditQuestions": [
      "¿Los casos existentes están soportados con diagnóstico de EL?",
      "¿Se excluyeron los casos cerrados antes del periodo?",
      "¿El denominador es el promedio de trabajadores del periodo?",
      "¿Los casos tienen seguimiento y restricciones vigentes?"
    ]
  },
  {
    "code": "3.3.5",
    "title": "Medición de la incidencia de enfermedad laboral",
    "group": "salud",
    "purpose": "Medir la incidencia de enfermedad laboral: casos nuevos diagnosticados en el periodo.",
    "verificationCriteria": "Casos EL nuevos, promedio de trabajadores, fórmula aplicada y análisis por peligro.",
    "steps": [
      "Identifica los casos EL diagnosticados por primera vez en el periodo.",
      "No incluyas casos de años anteriores que ya estaban activos; esos van en prevalencia.",
      "Confirma el promedio de trabajadores del periodo con el cuadro de turnos; si no hay turnos, usa la autoevaluación.",
      "Aplica IE = (casos nuevos / promedio de trabajadores) × 100.000 (por cada 100.000 trabajadores).",
      "Analiza la incidencia por área, cargo y peligro y refuerza los controles de exposición."
    ],
    "evidence": [
      "Investigaciones EL del periodo",
      "Concepto de la ARL o EPS",
      "Registro de casos nuevos",
      "Promedio de trabajadores",
      "Cálculo y análisis de incidencia"
    ],
    "responsible": "Responsable del SG-SST con la ARL y el médico ocupacional",
    "frequency": "Anual, con actualización por cada caso nuevo.",
    "requiredFields": [
      "Periodo",
      "Fórmula",
      "Análisis"
    ],
    "commonMistakes": [
      "Sumar casos antiguos como si fueran nuevos.",
      "No diferenciar incidencia de prevalencia.",
      "No investigar el origen de la enfermedad laboral."
    ],
    "auditQuestions": [
      "¿Los casos nuevos tienen fecha de diagnóstico dentro del periodo?",
      "¿Se excluyeron los casos existentes de años anteriores?",
      "¿El denominador es el promedio de trabajadores del periodo?",
      "¿Se reforzaron los controles del peligro asociado?"
    ]
  },
  {
    "code": "3.3.6",
    "title": "Medición del ausentismo por causa médica",
    "group": "salud",
    "purpose": "Medir el ausentismo por causa médica con los días de incapacidad de origen laboral (ARL) y común (EPS), y los días programados del cuadro de turnos.",
    "verificationCriteria": "Días de incapacidad laboral y común, días programados, fórmula aplicada y análisis por mes y causa.",
    "steps": [
      "Toma del cuadro de turnos los días de incapacidad de origen laboral (ARL) y común (EPS), y los días programados.",
      "Suma las incapacidades de origen laboral (ARL) y común (EPS) para el numerador del ausentismo.",
      "Aplica A = (días de incapacidad laboral o común / días programados) × 100.",
      "Analiza el ausentismo por mes, área, diagnóstico y causa.",
      "Revisa las acciones de promoción y prevención y su efecto en el indicador."
    ],
    "evidence": [
      "Reporte del cuadro de turnos",
      "Novedades de incapacidad laboral y común",
      "Días programados",
      "Cálculo del ausentismo",
      "Análisis y acciones"
    ],
    "responsible": "Responsable del SG-SST con Talento Humano",
    "frequency": "Mensual y consolidado anual.",
    "requiredFields": [
      "Periodo",
      "Análisis"
    ],
    "commonMistakes": [
      "Excluir las incapacidades de origen laboral (ARL) del ausentismo.",
      "Usar días calendario en lugar de días programados.",
      "No descontar los días sin programación."
    ],
    "auditQuestions": [
      "¿Los días de incapacidad ARL y común coinciden con las novedades aprobadas?",
      "¿Los días programados salen del cuadro de turnos?",
      "¿El numerador incluye tanto las incapacidades ARL como las comunes?",
      "¿Se analizaron las causas y las acciones de promoción?"
    ]
  },
  {
    "code": "4.1.1",
    "title": "Metodología de identificación de peligros y valoración de riesgos",
    "group": "peligros",
    "purpose": "Definir y aplicar una metodología con alcance a todos los procesos, actividades, maquinaria, equipos y centros de trabajo.",
    "verificationCriteria": "Documento metodológico, matriz aplicada y verificación en campo.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Definir y aplicar una metodología con alcance a todos los procesos, actividades, maquinaria, equipos y centros de trabajo.",
      "Identifica los peligros por proceso y área, valora el riesgo con la metodología de la empresa, define controles y verifica su eficacia.",
      "Diligencia los campos propios del componente: Metodología, Alcance, Fecha de aprobación, Responsable.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Metodología",
      "Alcance",
      "Fecha de aprobación",
      "Responsable",
      "Matriz de identificación de peligros y valoración de riesgos",
      "Registro de participación de los trabajadores",
      "Soporte de controles implementados y verificación"
    ],
    "responsible": "Responsable del SG-SST con participación del COPASST",
    "frequency": "Anual y cada vez que cambie el proceso, el equipo, el producto o la exposición.",
    "requiredFields": [
      "Metodología",
      "Alcance",
      "Fecha de aprobación",
      "Responsable"
    ],
    "commonMistakes": [
      "Actualizar la matriz sin participación de los trabajadores.",
      "Dejar los controles solo en el papel sin verificar su implementación.",
      "No actualizar la matriz cuando cambia el proceso o el cargo."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Metodología de identificación de peligros y valoración de riesgos?",
      "¿La matriz está actualizada y cubre todos los procesos?",
      "¿Cómo se verificó que los controles funcionan en el sitio de trabajo?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "4.1.2",
    "title": "Identificación de peligros con participación de todos los niveles",
    "group": "peligros",
    "purpose": "Identificar peligros y valorar riesgos con participación de trabajadores de todos los niveles, actualizando al menos una vez al año.",
    "verificationCriteria": "Evidencias de participación, actualización anual y revisión tras cambios o eventos.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Identificar peligros y valorar riesgos con participación de trabajadores de todos los niveles, actualizando al menos una vez al año.",
      "Identifica los peligros por proceso y área, valora el riesgo con la metodología de la empresa, define controles y verifica su eficacia.",
      "Diligencia los campos propios del componente: Fecha de la matriz, Participantes, Áreas cubiertas, Fecha de actualización, Hallazgos.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de la matriz",
      "Participantes",
      "Áreas cubiertas",
      "Fecha de actualización",
      "Hallazgos",
      "Matriz de identificación de peligros y valoración de riesgos",
      "Registro de participación de los trabajadores",
      "Soporte de controles implementados y verificación"
    ],
    "responsible": "Responsable del SG-SST con participación del COPASST",
    "frequency": "Anual y cada vez que cambie el proceso, el equipo, el producto o la exposición.",
    "requiredFields": [
      "Fecha de la matriz",
      "Participantes",
      "Fecha de actualización",
      "Hallazgos"
    ],
    "commonMistakes": [
      "Actualizar la matriz sin participación de los trabajadores.",
      "Dejar los controles solo en el papel sin verificar su implementación.",
      "No actualizar la matriz cuando cambia el proceso o el cargo."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Identificación de peligros con participación de todos los niveles?",
      "¿La matriz está actualizada y cubre todos los procesos?",
      "¿Cómo se verificó que los controles funcionan en el sitio de trabajo?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "4.1.3",
    "title": "Identificación de sustancias carcinógenas o de toxicidad aguda",
    "group": "peligros",
    "purpose": "Priorizar los riesgos de sustancias carcinógenas o de toxicidad aguda y ejecutar acciones de prevención e intervención.",
    "verificationCriteria": "Inventario de materias primas, clasificación IARC/SGA y acciones de control.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Priorizar los riesgos de sustancias carcinógenas o de toxicidad aguda y ejecutar acciones de prevención e intervención.",
      "Identifica los peligros por proceso y área, valora el riesgo con la metodología de la empresa, define controles y verifica su eficacia.",
      "Diligencia los campos propios del componente: Sustancias carcinógenas o tóxicas, Grupo IARC o toxicidad, Controles, Fecha de inventario.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Sustancias carcinógenas o tóxicas",
      "Grupo IARC o toxicidad",
      "Controles",
      "Fecha de inventario",
      "Matriz de identificación de peligros y valoración de riesgos",
      "Registro de participación de los trabajadores",
      "Soporte de controles implementados y verificación"
    ],
    "responsible": "Responsable del SG-SST con participación del COPASST",
    "frequency": "Anual y cada vez que cambie el proceso, el equipo, el producto o la exposición.",
    "requiredFields": [
      "Sustancias carcinógenas o tóxicas",
      "Grupo IARC o toxicidad",
      "Controles",
      "Fecha de inventario"
    ],
    "commonMistakes": [
      "Actualizar la matriz sin participación de los trabajadores.",
      "Dejar los controles solo en el papel sin verificar su implementación.",
      "No actualizar la matriz cuando cambia el proceso o el cargo."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Identificación de sustancias carcinógenas o de toxicidad aguda?",
      "¿La matriz está actualizada y cubre todos los procesos?",
      "¿Cómo se verificó que los controles funcionan en el sitio de trabajo?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "4.1.4",
    "title": "Mediciones ambientales, químicas, físicas y biológicas",
    "group": "peligros",
    "purpose": "Realizar mediciones ambientales de los riesgos prioritarios y remitir los resultados al COPASST.",
    "verificationCriteria": "Soportes de medición, comparación con límites y remisión al COPASST.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Realizar mediciones ambientales de los riesgos prioritarios y remitir los resultados al COPASST.",
      "Identifica los peligros por proceso y área, valora el riesgo con la metodología de la empresa, define controles y verifica su eficacia.",
      "Diligencia los campos propios del componente: Tipos de medición, Proveedor, Fecha de medición, Resultados, Remitido al COPASST.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Tipos de medición",
      "Proveedor",
      "Fecha de medición",
      "Resultados",
      "Remitido al COPASST",
      "Matriz de identificación de peligros y valoración de riesgos",
      "Registro de participación de los trabajadores",
      "Soporte de controles implementados y verificación"
    ],
    "responsible": "Responsable del SG-SST con participación del COPASST",
    "frequency": "Anual y cada vez que cambie el proceso, el equipo, el producto o la exposición.",
    "requiredFields": [
      "Tipos de medición",
      "Proveedor",
      "Fecha de medición",
      "Resultados",
      "Remitido al COPASST"
    ],
    "commonMistakes": [
      "Actualizar la matriz sin participación de los trabajadores.",
      "Dejar los controles solo en el papel sin verificar su implementación.",
      "No actualizar la matriz cuando cambia el proceso o el cargo."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Mediciones ambientales, químicas, físicas y biológicas?",
      "¿La matriz está actualizada y cubre todos los procesos?",
      "¿Cómo se verificó que los controles funcionan en el sitio de trabajo?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "4.2.1",
    "title": "Implementación de medidas de prevención y control",
    "group": "peligros",
    "purpose": "Ejecutar medidas de prevención y control según la jerarquización y la valoración de riesgos, priorizando la fuente y el medio.",
    "verificationCriteria": "Evidencias de ejecución, cronograma en el plan anual y priorización de riesgos.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Ejecutar medidas de prevención y control según la jerarquización y la valoración de riesgos, priorizando la fuente y el medio.",
      "Identifica los peligros por proceso y área, valora el riesgo con la metodología de la empresa, define controles y verifica su eficacia.",
      "Diligencia los campos propios del componente: Medidas implementadas, Jerarquía aplicada, Fecha de implementación, Verificación.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Medidas implementadas",
      "Jerarquía aplicada",
      "Fecha de implementación",
      "Verificación",
      "Matriz de identificación de peligros y valoración de riesgos",
      "Registro de participación de los trabajadores",
      "Soporte de controles implementados y verificación"
    ],
    "responsible": "Responsable del SG-SST con participación del COPASST",
    "frequency": "Anual y cada vez que cambie el proceso, el equipo, el producto o la exposición.",
    "requiredFields": [
      "Medidas implementadas",
      "Jerarquía aplicada",
      "Fecha de implementación",
      "Verificación"
    ],
    "commonMistakes": [
      "Actualizar la matriz sin participación de los trabajadores.",
      "Dejar los controles solo en el papel sin verificar su implementación.",
      "No actualizar la matriz cuando cambia el proceso o el cargo."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Implementación de medidas de prevención y control?",
      "¿La matriz está actualizada y cubre todos los procesos?",
      "¿Cómo se verificó que los controles funcionan en el sitio de trabajo?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "4.2.2",
    "title": "Verificación de medidas por parte de los trabajadores",
    "group": "peligros",
    "purpose": "Verificar que los trabajadores aplican las medidas de prevención y control definidas.",
    "verificationCriteria": "Registros de verificación y visita a las instalaciones.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Verificar que los trabajadores aplican las medidas de prevención y control definidas.",
      "Identifica los peligros por proceso y área, valora el riesgo con la metodología de la empresa, define controles y verifica su eficacia.",
      "Diligencia los campos propios del componente: Fecha de verificación, Trabajadores participantes, Hallazgos, Acciones.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de verificación",
      "Trabajadores participantes",
      "Hallazgos",
      "Acciones",
      "Matriz de identificación de peligros y valoración de riesgos",
      "Registro de participación de los trabajadores",
      "Soporte de controles implementados y verificación"
    ],
    "responsible": "Responsable del SG-SST con participación del COPASST",
    "frequency": "Anual y cada vez que cambie el proceso, el equipo, el producto o la exposición.",
    "requiredFields": [
      "Fecha de verificación",
      "Hallazgos",
      "Acciones"
    ],
    "commonMistakes": [
      "Actualizar la matriz sin participación de los trabajadores.",
      "Dejar los controles solo en el papel sin verificar su implementación.",
      "No actualizar la matriz cuando cambia el proceso o el cargo."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Verificación de medidas por parte de los trabajadores?",
      "¿La matriz está actualizada y cubre todos los procesos?",
      "¿Cómo se verificó que los controles funcionan en el sitio de trabajo?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "4.2.3",
    "title": "Procedimientos, instructivos, fichas y protocolos",
    "group": "peligros",
    "purpose": "Elaborar y entregar procedimientos, instructivos, fichas técnicas y protocolos de SST cuando se requieran.",
    "verificationCriteria": "Documentos vigentes y soportes de entrega a los trabajadores.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Elaborar y entregar procedimientos, instructivos, fichas técnicas y protocolos de SST cuando se requieran.",
      "Identifica los peligros por proceso y área, valora el riesgo con la metodología de la empresa, define controles y verifica su eficacia.",
      "Diligencia los campos propios del componente: Tipo, Código, Versión, Fecha de aprobación, Fecha de entrega.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Tipo",
      "Código",
      "Versión",
      "Fecha de aprobación",
      "Fecha de entrega",
      "Matriz de identificación de peligros y valoración de riesgos",
      "Registro de participación de los trabajadores",
      "Soporte de controles implementados y verificación"
    ],
    "responsible": "Responsable del SG-SST con participación del COPASST",
    "frequency": "Anual y cada vez que cambie el proceso, el equipo, el producto o la exposición.",
    "requiredFields": [
      "Tipo",
      "Código",
      "Versión",
      "Fecha de aprobación",
      "Fecha de entrega"
    ],
    "commonMistakes": [
      "Actualizar la matriz sin participación de los trabajadores.",
      "Dejar los controles solo en el papel sin verificar su implementación.",
      "No actualizar la matriz cuando cambia el proceso o el cargo."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Procedimientos, instructivos, fichas y protocolos?",
      "¿La matriz está actualizada y cubre todos los procesos?",
      "¿Cómo se verificó que los controles funcionan en el sitio de trabajo?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "4.2.4",
    "title": "Inspecciones sistemáticas a instalaciones, maquinaria o equipos",
    "group": "peligros",
    "purpose": "Realizar inspecciones sistemáticas con participación del COPASST y formatos de registro.",
    "verificationCriteria": "Formatos y evidencias de inspecciones con participación del COPASST.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Realizar inspecciones sistemáticas con participación del COPASST y formatos de registro.",
      "Identifica los peligros por proceso y área, valora el riesgo con la metodología de la empresa, define controles y verifica su eficacia.",
      "Diligencia los campos propios del componente: Fecha de inspección, Área, máquina o equipo, Lista de verificación, Hallazgos, Acciones.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de inspección",
      "Área, máquina o equipo",
      "Lista de verificación",
      "Hallazgos",
      "Acciones",
      "Matriz de identificación de peligros y valoración de riesgos",
      "Registro de participación de los trabajadores",
      "Soporte de controles implementados y verificación"
    ],
    "responsible": "Responsable del SG-SST con participación del COPASST",
    "frequency": "Anual y cada vez que cambie el proceso, el equipo, el producto o la exposición.",
    "requiredFields": [
      "Fecha de inspección",
      "Área, máquina o equipo",
      "Lista de verificación",
      "Hallazgos",
      "Acciones"
    ],
    "commonMistakes": [
      "Actualizar la matriz sin participación de los trabajadores.",
      "Dejar los controles solo en el papel sin verificar su implementación.",
      "No actualizar la matriz cuando cambia el proceso o el cargo."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Inspecciones sistemáticas a instalaciones, maquinaria o equipos?",
      "¿La matriz está actualizada y cubre todos los procesos?",
      "¿Cómo se verificó que los controles funcionan en el sitio de trabajo?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "4.2.5",
    "title": "Mantenimiento periódico de instalaciones, equipos, máquinas y herramientas",
    "group": "peligros",
    "purpose": "Realizar mantenimiento periódico según manuales, fichas técnicas e informes de inspección.",
    "verificationCriteria": "Plan de mantenimiento e historial de intervenciones.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Realizar mantenimiento periódico según manuales, fichas técnicas e informes de inspección.",
      "Identifica los peligros por proceso y área, valora el riesgo con la metodología de la empresa, define controles y verifica su eficacia.",
      "Diligencia los campos propios del componente: Equipo o instalación, Fecha de mantenimiento, Proveedor, Actividades, Próximo mantenimiento.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Equipo o instalación",
      "Fecha de mantenimiento",
      "Proveedor",
      "Actividades",
      "Próximo mantenimiento",
      "Matriz de identificación de peligros y valoración de riesgos",
      "Registro de participación de los trabajadores",
      "Soporte de controles implementados y verificación"
    ],
    "responsible": "Responsable del SG-SST con participación del COPASST",
    "frequency": "Anual y cada vez que cambie el proceso, el equipo, el producto o la exposición.",
    "requiredFields": [
      "Equipo o instalación",
      "Fecha de mantenimiento",
      "Proveedor",
      "Actividades",
      "Próximo mantenimiento"
    ],
    "commonMistakes": [
      "Actualizar la matriz sin participación de los trabajadores.",
      "Dejar los controles solo en el papel sin verificar su implementación.",
      "No actualizar la matriz cuando cambia el proceso o el cargo."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Mantenimiento periódico de instalaciones, equipos, máquinas y herramientas?",
      "¿La matriz está actualizada y cubre todos los procesos?",
      "¿Cómo se verificó que los controles funcionan en el sitio de trabajo?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "4.2.6",
    "title": "Entrega de EPP y verificación con contratistas",
    "group": "peligros",
    "purpose": "Suministrar y reponer EPP, capacitar en su uso y verificar su entrega por contratistas y subcontratistas.",
    "verificationCriteria": "Registros de entrega y reposición, capacitación y verificación a contratistas.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Suministrar y reponer EPP, capacitar en su uso y verificar su entrega por contratistas y subcontratistas.",
      "Identifica los peligros por proceso y área, valora el riesgo con la metodología de la empresa, define controles y verifica su eficacia.",
      "Diligencia los campos propios del componente: Entregas realizadas, Trabajadores cubiertos, Contratistas verificados, Fecha de verificación, Observaciones.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Entregas realizadas",
      "Trabajadores cubiertos",
      "Contratistas verificados",
      "Fecha de verificación",
      "Observaciones",
      "Matriz de identificación de peligros y valoración de riesgos",
      "Registro de participación de los trabajadores",
      "Soporte de controles implementados y verificación"
    ],
    "responsible": "Responsable del SG-SST con participación del COPASST",
    "frequency": "Anual y cada vez que cambie el proceso, el equipo, el producto o la exposición.",
    "requiredFields": [
      "Fecha de verificación"
    ],
    "commonMistakes": [
      "Actualizar la matriz sin participación de los trabajadores.",
      "Dejar los controles solo en el papel sin verificar su implementación.",
      "No actualizar la matriz cuando cambia el proceso o el cargo."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Entrega de EPP y verificación con contratistas?",
      "¿La matriz está actualizada y cubre todos los procesos?",
      "¿Cómo se verificó que los controles funcionan en el sitio de trabajo?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "5.1.1",
    "title": "Plan de prevención, preparación y respuesta ante emergencias",
    "group": "amenazas",
    "purpose": "Elaborar el plan con amenazas, vulnerabilidad, planos, señalización, simulacros anuales y divulgación.",
    "verificationCriteria": "Plan, planos, señalización, simulacros y análisis de resultados.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Elaborar el plan con amenazas, vulnerabilidad, planos, señalización, simulacros anuales y divulgación.",
      "Actualiza el plan de emergencias, conforma y capacita la brigada, realiza simulacros y documenta los ajustes.",
      "Diligencia los campos propios del componente: Fecha del plan, Amenazas identificadas, Análisis de vulnerabilidad, Simulacros realizados, Último simulacro, Fecha de revisión.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha del plan",
      "Amenazas identificadas",
      "Análisis de vulnerabilidad",
      "Simulacros realizados",
      "Último simulacro",
      "Fecha de revisión",
      "Plan de emergencias aprobado",
      "Acta de conformación y capacitación de la brigada",
      "Informe de simulacro con participantes y lecciones aprendidas"
    ],
    "responsible": "Responsable del SG-SST y coordinador de la brigada de emergencias",
    "frequency": "Anual, con simulacros y actualización después de cada emergencia o cambio de instalaciones.",
    "requiredFields": [
      "Fecha del plan",
      "Amenazas identificadas",
      "Análisis de vulnerabilidad",
      "Último simulacro",
      "Fecha de revisión"
    ],
    "commonMistakes": [
      "Tener un plan sin simulacros ni brigada activa.",
      "No actualizar rutas, puntos de encuentro o contactos.",
      "No documentar las lecciones aprendidas del simulacro."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Plan de prevención, preparación y respuesta ante emergencias?",
      "¿La brigada está conformada y capacitada?",
      "¿El último simulacro se evaluó y generó acciones de mejora?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "5.1.2",
    "title": "Brigada de prevención, preparación y respuesta ante emergencias",
    "group": "amenazas",
    "purpose": "Conformar, capacitar y dotar la brigada de emergencias según necesidades y tamaño de la empresa.",
    "verificationCriteria": "Documento de conformación, capacitación y dotación.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Conformar, capacitar y dotar la brigada de emergencias según necesidades y tamaño de la empresa.",
      "Actualiza el plan de emergencias, conforma y capacita la brigada, realiza simulacros y documenta los ajustes.",
      "Diligencia los campos propios del componente: Integrantes de la brigada, Fecha de capacitación, Dotación, Último simulacro.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Integrantes de la brigada",
      "Fecha de capacitación",
      "Dotación",
      "Último simulacro",
      "Plan de emergencias aprobado",
      "Acta de conformación y capacitación de la brigada",
      "Informe de simulacro con participantes y lecciones aprendidas"
    ],
    "responsible": "Responsable del SG-SST y coordinador de la brigada de emergencias",
    "frequency": "Anual, con simulacros y actualización después de cada emergencia o cambio de instalaciones.",
    "requiredFields": [
      "Fecha de capacitación",
      "Dotación",
      "Último simulacro"
    ],
    "commonMistakes": [
      "Tener un plan sin simulacros ni brigada activa.",
      "No actualizar rutas, puntos de encuentro o contactos.",
      "No documentar las lecciones aprendidas del simulacro."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Brigada de prevención, preparación y respuesta ante emergencias?",
      "¿La brigada está conformada y capacitada?",
      "¿El último simulacro se evaluó y generó acciones de mejora?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "6.1.1",
    "title": "Definición de indicadores del SG-SST",
    "group": "verificacion",
    "purpose": "Definir indicadores para evaluar el SG-SST y tener disponibles los resultados de acuerdo con los indicadores mínimos.",
    "verificationCriteria": "Indicadores definidos e informe de resultados.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Definir indicadores para evaluar el SG-SST y tener disponibles los resultados de acuerdo con los indicadores mínimos.",
      "Mide los indicadores, ejecuta la auditoría o revisión, documenta hallazgos y comunica las decisiones a la alta dirección y al COPASST.",
      "Diligencia los campos propios del componente: Indicadores definidos, Metas, Periodo, Responsable.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Indicadores definidos",
      "Metas",
      "Periodo",
      "Responsable",
      "Programa de auditoría o revisión aprobado",
      "Informe de auditoría o acta de revisión por la dirección",
      "Seguimiento a indicadores y acciones decididas"
    ],
    "responsible": "Alta dirección, responsable del SG-SST y auditor designado",
    "frequency": "Anual, con seguimiento a indicadores según la periodicidad definida.",
    "requiredFields": [
      "Indicadores definidos",
      "Metas",
      "Periodo",
      "Responsable"
    ],
    "commonMistakes": [
      "Hacer la auditoría sin alcance ni criterios definidos.",
      "No comunicar los resultados a la alta dirección o al COPASST.",
      "No convertir los hallazgos en acciones con responsable y fecha."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Definición de indicadores del SG-SST?",
      "¿La auditoría o revisión se ejecutó en el periodo definido?",
      "¿Los hallazgos tienen responsable, fecha y verificación de cierre?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "6.1.2",
    "title": "Auditoría anual del SG-SST",
    "group": "verificacion",
    "purpose": "Realizar una auditoría anual con alcance a todas las áreas, planificada y documentada.",
    "verificationCriteria": "Programa de auditoría, evidencia de ejecución e informes.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Realizar una auditoría anual con alcance a todas las áreas, planificada y documentada.",
      "Mide los indicadores, ejecuta la auditoría o revisión, documenta hallazgos y comunica las decisiones a la alta dirección y al COPASST.",
      "Diligencia los campos propios del componente: Fecha de auditoría, Alcance, Auditor, Hallazgos, Fecha del informe.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de auditoría",
      "Alcance",
      "Auditor",
      "Hallazgos",
      "Fecha del informe",
      "Programa de auditoría o revisión aprobado",
      "Informe de auditoría o acta de revisión por la dirección",
      "Seguimiento a indicadores y acciones decididas"
    ],
    "responsible": "Alta dirección, responsable del SG-SST y auditor designado",
    "frequency": "Anual, con seguimiento a indicadores según la periodicidad definida.",
    "requiredFields": [
      "Fecha de auditoría",
      "Alcance",
      "Auditor",
      "Hallazgos",
      "Fecha del informe"
    ],
    "commonMistakes": [
      "Hacer la auditoría sin alcance ni criterios definidos.",
      "No comunicar los resultados a la alta dirección o al COPASST.",
      "No convertir los hallazgos en acciones con responsable y fecha."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Auditoría anual del SG-SST?",
      "¿La auditoría o revisión se ejecutó en el periodo definido?",
      "¿Los hallazgos tienen responsable, fecha y verificación de cierre?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "6.1.3",
    "title": "Revisión por la alta dirección",
    "group": "verificacion",
    "purpose": "Revisar al menos una vez al año el SG-SST, sus resultados y el alcance de la auditoría.",
    "verificationCriteria": "Acta de revisión por la alta dirección y soportes de los aspectos revisados.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Revisar al menos una vez al año el SG-SST, sus resultados y el alcance de la auditoría.",
      "Mide los indicadores, ejecuta la auditoría o revisión, documenta hallazgos y comunica las decisiones a la alta dirección y al COPASST.",
      "Diligencia los campos propios del componente: Fecha de revisión, Participantes, Entradas revisadas, Decisiones.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de revisión",
      "Participantes",
      "Entradas revisadas",
      "Decisiones",
      "Programa de auditoría o revisión aprobado",
      "Informe de auditoría o acta de revisión por la dirección",
      "Seguimiento a indicadores y acciones decididas"
    ],
    "responsible": "Alta dirección, responsable del SG-SST y auditor designado",
    "frequency": "Anual, con seguimiento a indicadores según la periodicidad definida.",
    "requiredFields": [
      "Fecha de revisión",
      "Participantes",
      "Entradas revisadas",
      "Decisiones"
    ],
    "commonMistakes": [
      "Hacer la auditoría sin alcance ni criterios definidos.",
      "No comunicar los resultados a la alta dirección o al COPASST.",
      "No convertir los hallazgos en acciones con responsable y fecha."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Revisión por la alta dirección?",
      "¿La auditoría o revisión se ejecutó en el periodo definido?",
      "¿Los hallazgos tienen responsable, fecha y verificación de cierre?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "6.1.4",
    "title": "Planificación de auditorías con el COPASST",
    "group": "verificacion",
    "purpose": "Comunicar los resultados de la revisión anual al COPASST y al responsable del SG-SST.",
    "verificationCriteria": "Documento de revisión anual y comunicación al COPASST.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Comunicar los resultados de la revisión anual al COPASST y al responsable del SG-SST.",
      "Mide los indicadores, ejecuta la auditoría o revisión, documenta hallazgos y comunica las decisiones a la alta dirección y al COPASST.",
      "Diligencia los campos propios del componente: Fecha de comunicación, Participantes del COPASST, Temas, Evidencia.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Fecha de comunicación",
      "Participantes del COPASST",
      "Temas",
      "Evidencia",
      "Programa de auditoría o revisión aprobado",
      "Informe de auditoría o acta de revisión por la dirección",
      "Seguimiento a indicadores y acciones decididas"
    ],
    "responsible": "Alta dirección, responsable del SG-SST y auditor designado",
    "frequency": "Anual, con seguimiento a indicadores según la periodicidad definida.",
    "requiredFields": [
      "Fecha de comunicación",
      "Participantes del COPASST",
      "Temas",
      "Evidencia"
    ],
    "commonMistakes": [
      "Hacer la auditoría sin alcance ni criterios definidos.",
      "No comunicar los resultados a la alta dirección o al COPASST.",
      "No convertir los hallazgos en acciones con responsable y fecha."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Planificación de auditorías con el COPASST?",
      "¿La auditoría o revisión se ejecutó en el periodo definido?",
      "¿Los hallazgos tienen responsable, fecha y verificación de cierre?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "7.1.1",
    "title": "Acciones preventivas y correctivas",
    "group": "mejoramiento",
    "purpose": "Definir e implementar acciones preventivas y correctivas con base en la supervisión, inspecciones, indicadores y recomendaciones del COPASST.",
    "verificationCriteria": "Evidencia documental de acciones implementadas y su eficacia.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Definir e implementar acciones preventivas y correctivas con base en la supervisión, inspecciones, indicadores y recomendaciones del COPASST.",
      "Registra la acción, la causa, el responsable y la fecha; implementa el control y verifica su eficacia antes de cerrar.",
      "Diligencia los campos propios del componente: Acción, Causa, Responsable, Fecha compromiso, Estado, Verificación de eficacia.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Acción",
      "Causa",
      "Responsable",
      "Fecha compromiso",
      "Estado",
      "Verificación de eficacia",
      "Registro de la acción correctiva o de mejora",
      "Análisis de causa y plan de acción",
      "Verificación de eficacia y cierre"
    ],
    "responsible": "Responsable del SG-SST y dueño del proceso afectado",
    "frequency": "Cada vez que se identifique un hallazgo, incidente u oportunidad de mejora.",
    "requiredFields": [
      "Acción",
      "Causa",
      "Responsable",
      "Fecha compromiso",
      "Estado"
    ],
    "commonMistakes": [
      "Cerrar acciones sin verificar que el problema no se repite.",
      "No asignar responsable ni fecha de compromiso.",
      "Confundir la acción inmediata con la causa raíz."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Acciones preventivas y correctivas?",
      "¿La acción atiende la causa y no solo el síntoma?",
      "¿Cómo se verificó la eficacia antes de cerrar?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "7.1.2",
    "title": "Acciones de mejora por revisión de la alta dirección",
    "group": "mejoramiento",
    "purpose": "Tomar medidas correctivas, preventivas o de mejora cuando la revisión de la alta dirección detecte controles inadecuados o ineficaces.",
    "verificationCriteria": "Evidencia de acciones derivadas de la revisión por la alta dirección.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Tomar medidas correctivas, preventivas o de mejora cuando la revisión de la alta dirección detecte controles inadecuados o ineficaces.",
      "Registra la acción, la causa, el responsable y la fecha; implementa el control y verifica su eficacia antes de cerrar.",
      "Diligencia los campos propios del componente: Acción, Origen, Responsable, Fecha compromiso, Verificación.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Acción",
      "Origen",
      "Responsable",
      "Fecha compromiso",
      "Verificación",
      "Registro de la acción correctiva o de mejora",
      "Análisis de causa y plan de acción",
      "Verificación de eficacia y cierre"
    ],
    "responsible": "Responsable del SG-SST y dueño del proceso afectado",
    "frequency": "Cada vez que se identifique un hallazgo, incidente u oportunidad de mejora.",
    "requiredFields": [
      "Acción",
      "Origen",
      "Responsable",
      "Fecha compromiso",
      "Verificación"
    ],
    "commonMistakes": [
      "Cerrar acciones sin verificar que el problema no se repite.",
      "No asignar responsable ni fecha de compromiso.",
      "Confundir la acción inmediata con la causa raíz."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Acciones de mejora por revisión de la alta dirección?",
      "¿La acción atiende la causa y no solo el síntoma?",
      "¿Cómo se verificó la eficacia antes de cerrar?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "7.1.3",
    "title": "Acciones de mejora por investigaciones de AT/EL",
    "group": "mejoramiento",
    "purpose": "Definir e implementar acciones de mejora con base en las investigaciones de accidentes y enfermedades laborales.",
    "verificationCriteria": "Evidencia de acciones derivadas de las investigaciones y verificación de eficacia.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Definir e implementar acciones de mejora con base en las investigaciones de accidentes y enfermedades laborales.",
      "Registra la acción, la causa, el responsable y la fecha; implementa el control y verifica su eficacia antes de cerrar.",
      "Diligencia los campos propios del componente: Acción, Evento de origen, Responsable, Fecha compromiso, Verificación.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Acción",
      "Evento de origen",
      "Responsable",
      "Fecha compromiso",
      "Verificación",
      "Registro de la acción correctiva o de mejora",
      "Análisis de causa y plan de acción",
      "Verificación de eficacia y cierre"
    ],
    "responsible": "Responsable del SG-SST y dueño del proceso afectado",
    "frequency": "Cada vez que se identifique un hallazgo, incidente u oportunidad de mejora.",
    "requiredFields": [
      "Acción",
      "Evento de origen",
      "Responsable",
      "Fecha compromiso",
      "Verificación"
    ],
    "commonMistakes": [
      "Cerrar acciones sin verificar que el problema no se repite.",
      "No asignar responsable ni fecha de compromiso.",
      "Confundir la acción inmediata con la causa raíz."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Acciones de mejora por investigaciones de AT/EL?",
      "¿La acción atiende la causa y no solo el síntoma?",
      "¿Cómo se verificó la eficacia antes de cerrar?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  },
  {
    "code": "7.1.4",
    "title": "Plan de mejoramiento",
    "group": "mejoramiento",
    "purpose": "Implementar las medidas y acciones correctivas solicitadas por autoridades administrativas y administradoras de riesgos laborales.",
    "verificationCriteria": "Evidencias de acciones correctivas frente a requerimientos y recomendaciones.",
    "steps": [
      "Revisa qué debe demostrar la empresa: Implementar las medidas y acciones correctivas solicitadas por autoridades administrativas y administradoras de riesgos laborales.",
      "Registra la acción, la causa, el responsable y la fecha; implementa el control y verifica su eficacia antes de cerrar.",
      "Diligencia los campos propios del componente: Acción, Requerimiento, Autoridad, Fecha compromiso, Estado, Evidencia.",
      "Adjunta la evidencia firmada y verifica que cubra todas las sedes, cargos y trabajadores aplicables.",
      "Revisa el resultado con el COPASST o la alta dirección y guarda la trazabilidad antes de marcarlo completo."
    ],
    "evidence": [
      "Acción",
      "Requerimiento",
      "Autoridad",
      "Fecha compromiso",
      "Estado",
      "Evidencia",
      "Registro de la acción correctiva o de mejora",
      "Análisis de causa y plan de acción",
      "Verificación de eficacia y cierre"
    ],
    "responsible": "Responsable del SG-SST y dueño del proceso afectado",
    "frequency": "Cada vez que se identifique un hallazgo, incidente u oportunidad de mejora.",
    "requiredFields": [
      "Acción",
      "Requerimiento",
      "Autoridad",
      "Fecha compromiso",
      "Estado",
      "Evidencia"
    ],
    "commonMistakes": [
      "Cerrar acciones sin verificar que el problema no se repite.",
      "No asignar responsable ni fecha de compromiso.",
      "Confundir la acción inmediata con la causa raíz."
    ],
    "auditQuestions": [
      "¿Dónde está la evidencia que demuestra Plan de mejoramiento?",
      "¿La acción atiende la causa y no solo el síntoma?",
      "¿Cómo se verificó la eficacia antes de cerrar?",
      "¿La evidencia cubre a todos los trabajadores y sedes aplicables?"
    ]
  }
];

export const STANDARD_GUIDANCE_BY_CODE = new Map(
  STANDARD_GUIDANCE.map((guidanceItem) => [guidanceItem.code, guidanceItem]),
);
