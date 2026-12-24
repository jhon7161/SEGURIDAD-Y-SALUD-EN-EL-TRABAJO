/* eslint-disable */
// Archivo generado desde Ecosistema_SGSST_Componentes.xlsx (guía, conexiones, RACI,
// paquetes sectoriales y plantillas). No editar a mano: regenerar con el extractor.
// Los componentes del libro NO se usan como rutas; solo metadatos de periodicidad,
// responsables, evidencias y conexiones entre estándares.

export interface SstEcosystemStandard {
  code: string;
  title: string;
  requirement: string;
  cycle: string;
  weight: number;
  periodicityType: string;
  periodicityDetail: string;
  monthlyFocus: string;
  annualFocus: string;
  evidence: string;
  evidenceHint: string;
  retention: string;
  responsible: string;
  whatToDo: string;
  howOften: string;
  when: string;
  legalNorm: string;
  receivesFrom: string[];
  feedsTo: string[];
  workbookRoute: string;
}

export interface SstEcosystemConnectionFlow {
  id: string;
  name: string;
  trigger: string;
  chainText: string;
  chain: string[];
  logic: string;
  expectedResult: string;
}

export interface SstEcosystemSectorPackage {
  id: string;
  name: string;
  triggeredWhen: string;
  norm: string;
  standards: string[];
  evidenceHint: string;
}

export interface SstEcosystemRaciRole {
  key: string;
  label: string;
}

export interface SstEcosystemRaciRow {
  process: string;
  assignments: Record<string, string>;
}

export interface SstEcosystemKeyDocument {
  name: string;
  standards: string;
}

export interface SstEcosystemModelRule {
  entity: string;
  key: string;
  relatesTo: string;
  automation: string;
  alertTo: string;
}

export interface SstEcosystemPlanTemplateItem {
  key: string;
  activity: string;
  standards: string[];
  responsible: string;
  resource: string;
  months: number[];
  status: 'planned' | 'executed';
}

export interface SstEcosystemTrainingTemplateItem {
  key: string;
  topic: string;
  population: string;
  standards: string[];
  facilitator: string;
  months: number[];
  status: 'planned' | 'executed';
}

export const SST_ECOSYSTEM_STANDARDS: SstEcosystemStandard[] = [
  {
    "code": "1.1.1",
    "title": "Responsable SG-SST (licencia + 50h/20h)",
    "requirement": "Responsable SG-SST (licencia + 50h/20h)",
    "cycle": "Planear",
    "weight": 0.5,
    "periodicityType": "Permanente",
    "periodicityDetail": "Permanente / Vigencia",
    "monthlyFocus": "Validar vinculación y vigencia licencia",
    "annualFocus": "Renovar curso 50h/20h antes de vencer",
    "evidence": "Designación, licencia, certificado",
    "evidenceHint": "Designación, licencia, certificado",
    "retention": "20 años",
    "responsible": "Alta Dirección / SST",
    "whatToDo": "1) Designar por escrito. 2) Verificar perfil y licencia SST según tamaño y riesgo. 3) Verificar curso 50h/20h.",
    "howOften": "Al designar; revisar vigencias 1 vez al año",
    "when": "Antes de iniciar el sistema; revisión en enero",
    "legalNorm": "Res. 0312; D.1072 2.2.4.6.8",
    "receivesFrom": [
      "1.2.3"
    ],
    "feedsTo": [
      "1.1.2",
      "2.4.1",
      "2.6.1"
    ],
    "workbookRoute": "/settings/sst-lead"
  },
  {
    "code": "1.1.2",
    "title": "Responsabilidades SST por escrito",
    "requirement": "Responsabilidades SST por escrito",
    "cycle": "Planear",
    "weight": 0.5,
    "periodicityType": "Evento / Cambio",
    "periodicityDetail": "Por ingreso o cambio cargo",
    "monthlyFocus": "Asignar en inducción a ingresos nuevos",
    "annualFocus": "Revisar y re-firmar ante cambios",
    "evidence": "Perfiles, matriz roles, firmas",
    "evidenceHint": "Perfiles, matriz roles, firmas",
    "retention": "20 años",
    "responsible": "RR.HH. / SST",
    "whatToDo": "1) Definir funciones SST por nivel (gerencia, jefes, trabajadores, contratistas, comités). 2) Comunicar y firmar. 3) Incluirlas en perfiles de cargo.",
    "howOften": "Al ingreso o cambio de cargo; revisión anual",
    "when": "Inducción y enero",
    "legalNorm": "D.1072 2.2.4.6.8 y 2.2.4.6.10",
    "receivesFrom": [
      "1.1.1"
    ],
    "feedsTo": [
      "2.6.1",
      "1.2.2",
      "6.1.3"
    ],
    "workbookRoute": "/settings/roles"
  },
  {
    "code": "1.1.3",
    "title": "Recursos financieros, técnicos y humanos",
    "requirement": "Recursos financieros, técnicos y humanos",
    "cycle": "Planear",
    "weight": 0.5,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual (aprobación Dic)",
    "monthlyFocus": "Controlar ejecución presupuestal vs plan",
    "annualFocus": "Aprobar presupuesto 2027 en Dic",
    "evidence": "Presupuesto firmado, soportes",
    "evidenceHint": "Presupuesto firmado, soportes",
    "retention": "20 años",
    "responsible": "Gerencia / Finanzas",
    "whatToDo": "1) Costear el plan de trabajo (personas, dinero, equipos). 2) Aprobar presupuesto. 3) Controlar ejecución.",
    "howOften": "Aprobación anual; seguimiento mensual",
    "when": "Nov-Dic para el año siguiente",
    "legalNorm": "D.1072 2.2.4.6.8 num. 4",
    "receivesFrom": [
      "6.1.3"
    ],
    "feedsTo": [
      "2.4.1",
      "6.1.3"
    ],
    "workbookRoute": "/settings/budget"
  },
  {
    "code": "1.1.5",
    "title": "Alto riesgo pensión (Dec. 2090/2003)",
    "requirement": "Alto riesgo pensión (Dec. 2090/2003)",
    "cycle": "Planear",
    "weight": 0.5,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual / Ratificación anual",
    "monthlyFocus": "Verificar cotización adicional PILA",
    "annualFocus": "Ratificar cargos o acta no aplica",
    "evidence": "Matriz cargos, planillas PILA",
    "evidenceHint": "Matriz cargos, planillas PILA",
    "retention": "20 años",
    "responsible": "Nómina / RR.HH.",
    "whatToDo": "1) Identificar cargos de alto riesgo del D.2090. 2) Pagar cotización adicional. 3) Si no aplica, dejar acta.",
    "howOften": "Pago mensual; revisión anual y ante cambios",
    "when": "Enero",
    "legalNorm": "D.2090/2003",
    "receivesFrom": [],
    "feedsTo": [
      "4.1.2",
      "3.1.1"
    ],
    "workbookRoute": "/settings/high-risk-pension"
  },
  {
    "code": "1.2.3",
    "title": "Curso virtual 50h / actualización 20h",
    "requirement": "Curso virtual 50h / actualización 20h",
    "cycle": "Planear",
    "weight": 2,
    "periodicityType": "Multianual",
    "periodicityDetail": "Cada 3 años",
    "monthlyFocus": "Verificar vigencia certificado",
    "annualFocus": "Renovar según circular/vigencia",
    "evidence": "Certificado MinTrabajo",
    "evidenceHint": "Certificado MinTrabajo",
    "retention": "20 años",
    "responsible": "Responsable SST",
    "whatToDo": "1) Curso virtual de 50 horas. 2) Actualización de 20 horas.",
    "howOften": "Actualización cada 3 años",
    "when": "Alerta 3 meses antes del vencimiento",
    "legalNorm": "Res. 4927/2016",
    "receivesFrom": [],
    "feedsTo": [
      "1.1.1"
    ],
    "workbookRoute": "/settings/sst-course"
  },
  {
    "code": "1.1.4",
    "title": "Afiliación Seguridad Social Integral",
    "requirement": "Afiliación Seguridad Social Integral",
    "cycle": "Planear",
    "weight": 0.5,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual (PILA)",
    "monthlyFocus": "Subir PILA y cruzar nómina/contratistas",
    "annualFocus": "Consolidado anual paz y salvo",
    "evidence": "Planillas PILA, afiliaciones",
    "evidenceHint": "Planillas PILA, afiliaciones",
    "retention": "20 años",
    "responsible": "Nómina / RR.HH.",
    "whatToDo": "1) Afiliar antes de iniciar labores (EPS, pensión, ARL con clase de riesgo correcta). 2) Cruzar PILA contra nómina y contratistas.",
    "howOften": "Mensual y en cada ingreso",
    "when": "Con cada pago PILA",
    "legalNorm": "Ley 1562/2012",
    "receivesFrom": [
      "2.10.1"
    ],
    "feedsTo": [
      "2.10.1",
      "3.2.1"
    ],
    "workbookRoute": "/pila/monthly"
  },
  {
    "code": "1.1.6",
    "title": "COPASST (2+2 con suplentes, 2 años)",
    "requirement": "COPASST (2+2 con suplentes, 2 años)",
    "cycle": "Planear",
    "weight": 0.5,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual / Elección 2 años",
    "monthlyFocus": "Acta reunión mensual y compromisos",
    "annualFocus": "Evaluar gestión; renovar cada 2 años",
    "evidence": "Convocatoria, votación, 12 actas",
    "evidenceHint": "Convocatoria, votación, 12 actas",
    "retention": "20 años",
    "responsible": "COPASST / SST",
    "whatToDo": "1) Elegir y designar representantes (número según tamaño). 2) Reunión mensual con acta. 3) Seguimiento a compromisos.",
    "howOften": "Reunión mensual; periodo de 2 años",
    "when": "Día fijo de cada mes",
    "legalNorm": "Res. 2013/1986; D.1072",
    "receivesFrom": [
      "1.1.7"
    ],
    "feedsTo": [
      "4.2.4",
      "3.2.2",
      "6.1.4"
    ],
    "workbookRoute": "/committees/copasst"
  },
  {
    "code": "1.1.7",
    "title": "Capacitación COPASST",
    "requirement": "Capacitación COPASST",
    "cycle": "Planear",
    "weight": 0.5,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual",
    "monthlyFocus": "Reforzar funciones en actas",
    "annualFocus": "Capacitación anual funciones/investig.",
    "evidence": "Asistencia, material, evaluación",
    "evidenceHint": "Asistencia, material, evaluación",
    "retention": "20 años",
    "responsible": "SST / COPASST",
    "whatToDo": "1) Capacitar en funciones, inspecciones e investigación de AT. 2) Evaluar aprendizaje.",
    "howOften": "Al conformar y al menos anual",
    "when": "Primer trimestre",
    "legalNorm": "Plan de capacitación",
    "receivesFrom": [],
    "feedsTo": [
      "1.1.6",
      "3.2.2",
      "4.2.4"
    ],
    "workbookRoute": "/committees/copasst/training"
  },
  {
    "code": "1.1.8",
    "title": "Comité de Convivencia Laboral (2+2)",
    "requirement": "Comité de Convivencia Laboral (2+2)",
    "cycle": "Planear",
    "weight": 0.5,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual / Trimestral",
    "monthlyFocus": "Acta reunión y gestión de casos",
    "annualFocus": "Informe anual; renovar cada 2 años",
    "evidence": "Actas conformación, reuniones",
    "evidenceHint": "Actas conformación, reuniones",
    "retention": "20 años",
    "responsible": "CCL / RR.HH.",
    "whatToDo": "1) Conformar el comité. 2) Reunión ordinaria mensual. 3) Procedimiento confidencial de quejas. 4) Informes y recomendaciones.",
    "howOften": "Reunión mensual; periodo de 2 años",
    "when": "Día fijo de cada mes",
    "legalNorm": "Res. 3461/2025 (verificar nulidad parcial de oct-2026); Ley 1010/2006",
    "receivesFrom": [],
    "feedsTo": [
      "3.1.2",
      "6.1.3"
    ],
    "workbookRoute": "/committees/ccl"
  },
  {
    "code": "5.1.2",
    "title": "Brigada de emergencias",
    "requirement": "Brigada de emergencias",
    "cycle": "Hacer",
    "weight": 5,
    "periodicityType": "Trimestral",
    "periodicityDetail": "Trimestral",
    "monthlyFocus": "Verificar dotación y disponibilidad",
    "annualFocus": "Capacitación/entrenamiento periódico",
    "evidence": "Inventario dotación, actas",
    "evidenceHint": "Inventario dotación, actas",
    "retention": "20 años",
    "responsible": "SST / Brigada",
    "whatToDo": "1) Conformar brigada. 2) Capacitar en primeros auxilios, incendio y evacuación. 3) Dotar y revisar equipos.",
    "howOften": "Entrenamiento y revisión trimestral (práctica recomendada)",
    "when": "Mar, Jun, Sep, Dic",
    "legalNorm": "D.1072 2.2.4.6.25",
    "receivesFrom": [
      "5.1.1"
    ],
    "feedsTo": [
      "5.1.1"
    ],
    "workbookRoute": "/emergencies/brigade"
  },
  {
    "code": "1.2.1",
    "title": "Programa de capacitación anual SG-SST",
    "requirement": "Programa de capacitación anual SG-SST",
    "cycle": "Planear",
    "weight": 2,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual",
    "monthlyFocus": "Ejecutar capacitaciones y evaluar",
    "annualFocus": "Cerrar % cobertura anual",
    "evidence": "Cronograma, listas, evaluaciones",
    "evidenceHint": "Cronograma, listas, evaluaciones",
    "retention": "20 años",
    "responsible": "SST / Capacitación",
    "whatToDo": "1) Detectar necesidades (matriz de peligros, exámenes, AT, auditoría). 2) Programar temas por cargo. 3) Ejecutar, evaluar y medir cobertura.",
    "howOften": "Programa anual; ejecución mensual; revisión mínimo anual con COPASST y gerencia",
    "when": "Aprobar en enero",
    "legalNorm": "D.1072 2.2.4.6.11",
    "receivesFrom": [
      "2.3.1",
      "2.4.1",
      "2.11.1",
      "3.1.1",
      "3.2.2",
      "4.1.2",
      "4.2.2",
      "4.2.6",
      "7.1.3"
    ],
    "feedsTo": [
      "1.2.2",
      "2.4.1",
      "6.1.1"
    ],
    "workbookRoute": "/academy/program"
  },
  {
    "code": "1.2.2",
    "title": "Inducción y reinducción en SST",
    "requirement": "Inducción y reinducción en SST",
    "cycle": "Planear",
    "weight": 2,
    "periodicityType": "Evento / Anual",
    "periodicityDetail": "Ingreso / Reinducción anual",
    "monthlyFocus": "Inducción 100% a ingresos nuevos",
    "annualFocus": "Reinducción anual a todo el personal",
    "evidence": "Registros firmados",
    "evidenceHint": "Registros firmados",
    "retention": "20 años",
    "responsible": "RR.HH. / SST",
    "whatToDo": "1) Inducción antes de iniciar labores (peligros, controles, emergencias, política). 2) Reinducción. 3) Evaluar y firmar.",
    "howOften": "Cada ingreso; reinducción anual",
    "when": "Antes del primer día; reinducción 1er semestre",
    "legalNorm": "D.1072 2.2.4.6.11 par. 2",
    "receivesFrom": [
      "1.1.2",
      "1.2.1",
      "2.1.1",
      "4.2.3",
      "5.1.1"
    ],
    "feedsTo": [
      "4.2.2",
      "2.1.1",
      "5.1.1"
    ],
    "workbookRoute": "/academy/onboarding"
  },
  {
    "code": "2.1.1",
    "title": "Política de SST firmada y divulgada",
    "requirement": "Política de SST firmada y divulgada",
    "cycle": "Planear",
    "weight": 1,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual",
    "monthlyFocus": "Divulgar en inducción/carteleras",
    "annualFocus": "Revisar, fechar y firmar anualmente",
    "evidence": "Política firmada, divulgación",
    "evidenceHint": "Política firmada, divulgación",
    "retention": "20 años",
    "responsible": "Alta Dirección",
    "whatToDo": "1) Redactar con compromisos según peligros. 2) Fechar y firmar. 3) Divulgar a todos, contratistas incluidos, y al COPASST.",
    "howOften": "Revisión mínimo anual",
    "when": "Enero",
    "legalNorm": "D.1072 2.2.4.6.5 a 2.2.4.6.7",
    "receivesFrom": [
      "1.2.2"
    ],
    "feedsTo": [
      "2.2.1",
      "1.2.2"
    ],
    "workbookRoute": "/docs/policy"
  },
  {
    "code": "2.2.1",
    "title": "Objetivos del SG-SST medibles",
    "requirement": "Objetivos del SG-SST medibles",
    "cycle": "Planear",
    "weight": 1,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual",
    "monthlyFocus": "Seguir avance de metas en tablero",
    "annualFocus": "Evaluar cierre y actualizar",
    "evidence": "Documento objetivos, tablero",
    "evidenceHint": "Documento objetivos, tablero",
    "retention": "20 años",
    "responsible": "Gerencia / SST",
    "whatToDo": "1) Definir objetivos medibles con meta, plazo y responsable. 2) Ligarlos a política, evaluación inicial y prioridades.",
    "howOften": "Definición y revisión anual",
    "when": "Enero",
    "legalNorm": "D.1072 2.2.4.6.18",
    "receivesFrom": [
      "2.1.1",
      "2.3.1",
      "3.1.1",
      "6.1.3"
    ],
    "feedsTo": [
      "2.4.1",
      "6.1.1"
    ],
    "workbookRoute": "/docs/objectives"
  },
  {
    "code": "2.4.1",
    "title": "Plan de trabajo anual SG-SST",
    "requirement": "Plan de trabajo anual SG-SST",
    "cycle": "Planear",
    "weight": 2,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual",
    "monthlyFocus": "Actualizar % avance mensual",
    "annualFocus": "Aprobar plan año siguiente",
    "evidence": "Cronograma, actas seguimiento",
    "evidenceHint": "Cronograma, actas seguimiento",
    "retention": "20 años",
    "responsible": "SST / COPASST",
    "whatToDo": "1) Listar actividades con objetivo, meta, responsable, recursos y fecha. 2) Firmar (empleador y responsable SST). 3) Seguir avance.",
    "howOften": "Anual; seguimiento mensual",
    "when": "Listo en diciembre o enero",
    "legalNorm": "D.1072 2.2.4.6.8 num. 7",
    "receivesFrom": [
      "1.1.1",
      "1.1.3",
      "1.2.1",
      "2.2.1",
      "2.3.1",
      "2.7.1",
      "6.1.3",
      "7.1.1",
      "7.1.2",
      "7.1.4"
    ],
    "feedsTo": [
      "1.2.1",
      "2.6.1",
      "6.1.3"
    ],
    "workbookRoute": "/docs/annual-plan"
  },
  {
    "code": "2.5.1",
    "title": "Conservación documentación y archivo",
    "requirement": "Conservación documentación y archivo",
    "cycle": "Planear",
    "weight": 2,
    "periodicityType": "Permanente",
    "periodicityDetail": "Permanente (20 años)",
    "monthlyFocus": "Indexar actas, permisos y entregas",
    "annualFocus": "Auditoría documental (20 años)",
    "evidence": "Tablas retención, bóveda",
    "evidenceHint": "Tablas retención, bóveda",
    "retention": "20 años",
    "responsible": "Gestión Documental",
    "whatToDo": "1) Listado maestro de documentos y versiones. 2) Tabla de retención. 3) Respaldo y control de acceso.",
    "howOften": "Permanente; verificación anual",
    "when": "Todo el año",
    "legalNorm": "D.1072 2.2.4.6.12 y 2.2.4.6.13",
    "receivesFrom": [
      "3.1.5"
    ],
    "feedsTo": [
      "6.1.2"
    ],
    "workbookRoute": "/docs/archive"
  },
  {
    "code": "2.6.1",
    "title": "Rendición de cuentas",
    "requirement": "Rendición de cuentas",
    "cycle": "Planear",
    "weight": 1,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual",
    "monthlyFocus": "Recopilar métricas por área",
    "annualFocus": "Rendición anual a trabajadores",
    "evidence": "Informe, acta divulgación",
    "evidenceHint": "Informe, acta divulgación",
    "retention": "20 años",
    "responsible": "Gerencia / SST",
    "whatToDo": "1) Cada nivel con responsabilidades informa resultados. 2) Dejar acta. 3) Divulgar.",
    "howOften": "Mínimo anual",
    "when": "Diciembre",
    "legalNorm": "D.1072 2.2.4.6.8 num. 3",
    "receivesFrom": [
      "1.1.1",
      "1.1.2",
      "2.4.1"
    ],
    "feedsTo": [
      "6.1.3"
    ],
    "workbookRoute": "/docs/accountability"
  },
  {
    "code": "2.7.1",
    "title": "Matriz legal actualizada",
    "requirement": "Matriz legal actualizada",
    "cycle": "Planear",
    "weight": 2,
    "periodicityType": "Trimestral",
    "periodicityDetail": "Trimestral",
    "monthlyFocus": "Revisar normas del mes",
    "annualFocus": "Cierre y validación anual",
    "evidence": "Matriz legal vigente",
    "evidenceHint": "Matriz legal vigente",
    "retention": "20 años",
    "responsible": "Jurídica / SST",
    "whatToDo": "1) Identificar requisitos legales aplicables. 2) Evaluar cumplimiento de cada uno. 3) Crear acciones para brechas.",
    "howOften": "Revisión trimestral y ante norma nueva",
    "when": "Ene, Abr, Jul, Oct",
    "legalNorm": "D.1072 2.2.4.6.8 num. 5",
    "receivesFrom": [
      "2.11.1",
      "3.1.9"
    ],
    "feedsTo": [
      "2.4.1",
      "6.1.2",
      "2.11.1"
    ],
    "workbookRoute": "/docs/legal-matrix"
  },
  {
    "code": "2.8.1",
    "title": "Mecanismos de comunicación",
    "requirement": "Mecanismos de comunicación",
    "cycle": "Planear",
    "weight": 1,
    "periodicityType": "Permanente",
    "periodicityDetail": "Permanente",
    "monthlyFocus": "Atender buzón y difundir avisos",
    "annualFocus": "Evaluar eficacia de canales",
    "evidence": "Canales activos, respuestas",
    "evidenceHint": "Canales activos, respuestas",
    "retention": "20 años",
    "responsible": "Comunicaciones / SST",
    "whatToDo": "1) Canales de autorreporte de condiciones y salud. 2) Responder y registrar. 3) Comunicar interna y externamente.",
    "howOften": "Permanente; revisión mensual",
    "when": "Todo el año",
    "legalNorm": "D.1072 2.2.4.6.14",
    "receivesFrom": [],
    "feedsTo": [
      "4.1.2",
      "7.1.1"
    ],
    "workbookRoute": "/docs/communications"
  },
  {
    "code": "2.9.1",
    "title": "Adquisiciones y compras con SST",
    "requirement": "Adquisiciones y compras con SST",
    "cycle": "Planear",
    "weight": 1,
    "periodicityType": "Evento / Compra",
    "periodicityDetail": "Por compra",
    "monthlyFocus": "Validar criterios SST en órdenes",
    "annualFocus": "Actualizar fichas técnicas",
    "evidence": "Órdenes compra, fichas",
    "evidenceHint": "Órdenes compra, fichas",
    "retention": "20 años",
    "responsible": "Compras / SST",
    "whatToDo": "1) Procedimiento de compras con requisitos SST. 2) Fichas técnicas y FDS antes de comprar. 3) Verificar al recibir.",
    "howOften": "Cada compra",
    "when": "Antes de la orden",
    "legalNorm": "D.1072 2.2.4.6.27",
    "receivesFrom": [],
    "feedsTo": [
      "4.1.3",
      "4.2.6"
    ],
    "workbookRoute": "/docs/procurement"
  },
  {
    "code": "2.10.1",
    "title": "Contratación y control proveedores",
    "requirement": "Contratación y control proveedores",
    "cycle": "Planear",
    "weight": 2,
    "periodicityType": "Evento / Contrato",
    "periodicityDetail": "Por contrato",
    "monthlyFocus": "Validar PILA/SST contratistas",
    "annualFocus": "Evaluación anual críticos",
    "evidence": "Listas chequeo, soportes",
    "evidenceHint": "Listas chequeo, soportes",
    "retention": "20 años",
    "responsible": "Compras / SST",
    "whatToDo": "1) Criterios SST para seleccionar. 2) Verificar afiliación y SG-SST antes de ingresar. 3) Inducir y supervisar. 4) Evaluar desempeño.",
    "howOften": "Cada contrato; control mensual; evaluación anual",
    "when": "Antes de iniciar el contrato",
    "legalNorm": "D.1072 2.2.4.6.28",
    "receivesFrom": [
      "1.1.4"
    ],
    "feedsTo": [
      "1.1.4",
      "4.1.2",
      "5.1.1"
    ],
    "workbookRoute": "/vendors/contractors"
  },
  {
    "code": "2.11.1",
    "title": "Gestión del cambio",
    "requirement": "Gestión del cambio",
    "cycle": "Planear",
    "weight": 1,
    "periodicityType": "Evento / Cambio",
    "periodicityDetail": "Por cambio",
    "monthlyFocus": "Evaluar impacto SST antes cambio",
    "annualFocus": "Consolidar cambios en revisión",
    "evidence": "Formato gestión cambio",
    "evidenceHint": "Formato gestión cambio",
    "retention": "20 años",
    "responsible": "Operaciones / SST",
    "whatToDo": "1) Antes del cambio, evaluar peligros nuevos. 2) Definir controles. 3) Informar y capacitar.",
    "howOften": "Cada cambio interno o externo",
    "when": "Antes de implementar",
    "legalNorm": "D.1072 2.2.4.6.26",
    "receivesFrom": [
      "2.7.1"
    ],
    "feedsTo": [
      "4.1.2",
      "1.2.1",
      "2.7.1"
    ],
    "workbookRoute": "/vendors/change-mgmt"
  },
  {
    "code": "4.1.1",
    "title": "Metodología identificación peligros",
    "requirement": "Metodología identificación peligros",
    "cycle": "Hacer",
    "weight": 4,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual (GTC 45)",
    "monthlyFocus": "Aplicar en ATS/permisos diarios",
    "annualFocus": "Revisar metodología (GTC 45)",
    "evidence": "Documento metodología",
    "evidenceHint": "Documento metodología",
    "retention": "20 años",
    "responsible": "SST / COPASST",
    "whatToDo": "1) Definir metodología (ej. GTC 45). 2) Definir escala de valoración y criterios de aceptación.",
    "howOften": "Revisión anual",
    "when": "Primer trimestre",
    "legalNorm": "D.1072 2.2.4.6.15",
    "receivesFrom": [],
    "feedsTo": [
      "4.1.2"
    ],
    "workbookRoute": "/hazards/methodology"
  },
  {
    "code": "4.1.2",
    "title": "Identificación peligros c/ trabajadores",
    "requirement": "Identificación peligros c/ trabajadores",
    "cycle": "Hacer",
    "weight": 4,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual / Cambios",
    "monthlyFocus": "Recoger reportes actos/condiciones",
    "annualFocus": "Actualizar matriz con participación",
    "evidence": "Matriz IPERC, talleres",
    "evidenceHint": "Matriz IPERC, talleres",
    "retention": "20 años",
    "responsible": "SST / COPASST",
    "whatToDo": "1) Identificar peligros por proceso y tarea con trabajadores. 2) Valorar. 3) Definir controles con jerarquía. 4) Incluir riesgo psicosocial.",
    "howOften": "Mínimo anual; también ante AT mortal, evento catastrófico o cambios",
    "when": "Primer trimestre",
    "legalNorm": "D.1072 2.2.4.6.15 y 2.2.4.6.23",
    "receivesFrom": [
      "1.1.5",
      "2.3.1",
      "2.8.1",
      "2.10.1",
      "2.11.1",
      "3.1.6",
      "3.2.2",
      "4.1.1",
      "7.1.3"
    ],
    "feedsTo": [
      "4.2.1",
      "4.1.4",
      "3.1.3",
      "1.2.1",
      "5.1.1",
      "4.2.6"
    ],
    "workbookRoute": "/hazards/matrix"
  },
  {
    "code": "4.1.3",
    "title": "Sustancias cancerígenas o tóxicas",
    "requirement": "Sustancias cancerígenas o tóxicas",
    "cycle": "Hacer",
    "weight": 3,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual",
    "monthlyFocus": "Controlar inventarios y SGA",
    "annualFocus": "Ratificar o acta no aplica",
    "evidence": "Inventario, FDS SGA",
    "evidenceHint": "Inventario, FDS SGA",
    "retention": "20 años",
    "responsible": "Almacén / SST",
    "whatToDo": "1) Inventario de químicos y FDS. 2) Identificar cancerígenos o toxicidad aguda. 3) Controles SGA; priorizar.",
    "howOften": "Inventario anual y ante cada químico nuevo",
    "when": "Primer semestre",
    "legalNorm": "D.1072 2.2.4.6.15 par. 2; D.1496/2018",
    "receivesFrom": [
      "2.9.1"
    ],
    "feedsTo": [
      "4.1.4",
      "3.1.4",
      "4.2.3"
    ],
    "workbookRoute": "/hazards/chemicals"
  },
  {
    "code": "4.1.4",
    "title": "Mediciones ambientales / higiénicas",
    "requirement": "Mediciones ambientales / higiénicas",
    "cycle": "Hacer",
    "weight": 4,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual / Según riesgo",
    "monthlyFocus": "Verificar controles operativos",
    "annualFocus": "Ejecutar mediciones (ruido/luz)",
    "evidence": "Informes higiene",
    "evidenceHint": "Informes higiene",
    "retention": "20 años",
    "responsible": "SST / Lab. avalado",
    "whatToDo": "1) Definir mediciones según matriz. 2) Contratar proveedor idóneo. 3) Implementar recomendaciones. 4) Informar al COPASST.",
    "howOften": "Anual o según riesgo",
    "when": "Segundo trimestre",
    "legalNorm": "Matriz de peligros",
    "receivesFrom": [
      "4.1.2",
      "4.1.3"
    ],
    "feedsTo": [
      "4.2.1",
      "3.1.4",
      "7.1.1"
    ],
    "workbookRoute": "/hazards/hygiene"
  },
  {
    "code": "4.2.1",
    "title": "Medidas prevención y control",
    "requirement": "Medidas prevención y control",
    "cycle": "Hacer",
    "weight": 2.5,
    "periodicityType": "Diario / Tarea",
    "periodicityDetail": "Diario / Por tarea",
    "monthlyFocus": "Ejecutar controles y permisos",
    "annualFocus": "Evaluar eficacia controles",
    "evidence": "Permisos, ATS, registros",
    "evidenceHint": "Permisos, ATS, registros",
    "retention": "20 años",
    "responsible": "Operaciones / SST",
    "whatToDo": "1) Ejecutar controles: eliminación, sustitución, ingeniería, administrativos, EPP. 2) Permisos y ATS para tareas críticas.",
    "howOften": "Según cronograma; permisos diarios o por tarea",
    "when": "Todo el año",
    "legalNorm": "D.1072 2.2.4.6.24",
    "receivesFrom": [
      "4.1.2",
      "4.1.4"
    ],
    "feedsTo": [
      "4.2.2",
      "4.2.3",
      "4.2.4"
    ],
    "workbookRoute": "/hazards/controls"
  },
  {
    "code": "4.2.2",
    "title": "Verificación medidas trabajadores",
    "requirement": "Verificación medidas trabajadores",
    "cycle": "Hacer",
    "weight": 2.5,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual",
    "monthlyFocus": "Observaciones comportamiento",
    "annualFocus": "Informe anual cumplimiento",
    "evidence": "Listas verificación, charlas",
    "evidenceHint": "Listas verificación, charlas",
    "retention": "20 años",
    "responsible": "Supervisores / SST",
    "whatToDo": "1) Observar tareas y uso de controles. 2) Retroalimentar. 3) Registrar desviaciones.",
    "howOften": "Mensual",
    "when": "Cada mes",
    "legalNorm": "D.1072 2.2.4.6.10",
    "receivesFrom": [
      "1.2.2",
      "4.2.1",
      "4.2.3",
      "4.2.6"
    ],
    "feedsTo": [
      "7.1.1",
      "1.2.1"
    ],
    "workbookRoute": "/hazards/behavior"
  },
  {
    "code": "4.2.3",
    "title": "Procedimientos, instructivos y fichas",
    "requirement": "Procedimientos, instructivos y fichas",
    "cycle": "Hacer",
    "weight": 2.5,
    "periodicityType": "Semestral",
    "periodicityDetail": "Semestral",
    "monthlyFocus": "Divulgar antes tareas críticas",
    "annualFocus": "Actualizar PTS/instructivos",
    "evidence": "PTS/ATS, fichas técnicas",
    "evidenceHint": "PTS/ATS, fichas técnicas",
    "retention": "20 años",
    "responsible": "Operaciones / SST",
    "whatToDo": "1) Procedimientos e instructivos de tareas críticas. 2) Divulgar. 3) Actualizar.",
    "howOften": "Revisión semestral y tras AT o cambios",
    "when": "Jun y Dic",
    "legalNorm": "Matriz de peligros",
    "receivesFrom": [
      "4.1.3",
      "4.2.1",
      "7.1.3"
    ],
    "feedsTo": [
      "1.2.2",
      "4.2.2"
    ],
    "workbookRoute": "/hazards/procedures"
  },
  {
    "code": "4.2.4",
    "title": "Inspecciones con COPASST",
    "requirement": "Inspecciones con COPASST",
    "cycle": "Hacer",
    "weight": 2.5,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual",
    "monthlyFocus": "Inspeccionar extintores/botiquines",
    "annualFocus": "Consolidar cierre hallazgos",
    "evidence": "Formatos, fotos, cierres",
    "evidenceHint": "Formatos, fotos, cierres",
    "retention": "20 años",
    "responsible": "COPASST / SST",
    "whatToDo": "1) Cronograma y listas de chequeo. 2) Inspeccionar con COPASST. 3) Asignar responsable y fecha a cada hallazgo.",
    "howOften": "Mensual (rotando áreas y equipos)",
    "when": "Cada mes",
    "legalNorm": "D.1072 2.2.4.6.12",
    "receivesFrom": [
      "1.1.6",
      "1.1.7",
      "3.1.8",
      "4.2.1",
      "4.2.5"
    ],
    "feedsTo": [
      "7.1.1",
      "4.2.5"
    ],
    "workbookRoute": "/inspections/monthly"
  },
  {
    "code": "4.2.5",
    "title": "Mantenimiento periódico",
    "requirement": "Mantenimiento periódico",
    "cycle": "Hacer",
    "weight": 2.5,
    "periodicityType": "Evento / Programado",
    "periodicityDetail": "Programado",
    "monthlyFocus": "Ejecutar preventivos/correctivos",
    "annualFocus": "Auditoría hojas de vida",
    "evidence": "Órdenes trabajo, certificados",
    "evidenceHint": "Órdenes trabajo, certificados",
    "retention": "20 años",
    "responsible": "Mantenimiento",
    "whatToDo": "1) Inventario de equipos e instalaciones. 2) Programa preventivo. 3) Ejecutar correctivos. 4) Guardar certificados.",
    "howOften": "Según fabricante y riesgo",
    "when": "Cronograma anual",
    "legalNorm": "D.1072 2.2.4.6.24 par. 1",
    "receivesFrom": [
      "4.2.4"
    ],
    "feedsTo": [
      "4.2.4",
      "5.1.1"
    ],
    "workbookRoute": "/inspections/maintenance"
  },
  {
    "code": "4.2.6",
    "title": "Entrega y capacitación en EPP",
    "requirement": "Entrega y capacitación en EPP",
    "cycle": "Hacer",
    "weight": 2.5,
    "periodicityType": "Evento / Entrega",
    "periodicityDetail": "Por entrega / Reposición",
    "monthlyFocus": "Entregar con firma y reponer",
    "annualFocus": "Auditar matriz EPP y cobertura",
    "evidence": "Actas entrega, fichas",
    "evidenceHint": "Actas entrega, fichas",
    "retention": "20 años",
    "responsible": "Almacén / SST",
    "whatToDo": "1) Matriz EPP por cargo. 2) Entregar sin costo con firma. 3) Capacitar uso. 4) Reponer.",
    "howOften": "Al ingreso y por desgaste; revisión anual de la matriz",
    "when": "Cada entrega",
    "legalNorm": "D.1072 2.2.4.6.24",
    "receivesFrom": [
      "2.9.1",
      "4.1.2"
    ],
    "feedsTo": [
      "4.2.2",
      "1.2.1"
    ],
    "workbookRoute": "/epp/deliveries"
  },
  {
    "code": "5.1.1",
    "title": "Plan emergencias y simulacro",
    "requirement": "Plan emergencias y simulacro",
    "cycle": "Hacer",
    "weight": 5,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual (>=1 simulacro)",
    "monthlyFocus": "Revisar rutas, salidas y alarmas",
    "annualFocus": "Actualizar plan + >=1 simulacro",
    "evidence": "Plan emergencias, informe",
    "evidenceHint": "Plan emergencias, informe",
    "retention": "20 años",
    "responsible": "Brigada / SST",
    "whatToDo": "1) Análisis de amenazas y vulnerabilidad. 2) Plan, rutas y PON. 3) Simulacro y su informe.",
    "howOften": "Actualización anual; mínimo 1 simulacro al año",
    "when": "Plan en Q1; simulacro en octubre",
    "legalNorm": "D.1072 2.2.4.6.25",
    "receivesFrom": [
      "1.2.2",
      "2.10.1",
      "4.1.2",
      "4.2.5",
      "5.1.2"
    ],
    "feedsTo": [
      "5.1.2",
      "1.2.2",
      "7.1.1"
    ],
    "workbookRoute": "/emergencies/plan"
  },
  {
    "code": "3.1.1",
    "title": "Descripción sociodemográfica/diagnóstico",
    "requirement": "Descripción sociodemográfica/diagnóstico",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual",
    "monthlyFocus": "Actualizar censo y ausentismo",
    "annualFocus": "Consolidar informe anual salud",
    "evidence": "Diagnóstico salud, perfil",
    "evidenceHint": "Diagnóstico salud, perfil",
    "retention": "20 años",
    "responsible": "Médico / SST",
    "whatToDo": "1) Perfil sociodemográfico. 2) Diagnóstico de salud (con informe de exámenes). 3) Priorizar programas.",
    "howOften": "Anual",
    "when": "Primer trimestre",
    "legalNorm": "D.1072 2.2.4.6.16",
    "receivesFrom": [
      "1.1.5",
      "3.1.4"
    ],
    "feedsTo": [
      "3.1.2",
      "1.2.1",
      "2.2.1"
    ],
    "workbookRoute": "/health/profile"
  },
  {
    "code": "3.1.2",
    "title": "Medicina trabajo y promoción",
    "requirement": "Medicina trabajo y promoción",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual",
    "monthlyFocus": "Pausas activas, salud mental",
    "annualFocus": "Evaluar impacto programas",
    "evidence": "Registros, protocolos",
    "evidenceHint": "Registros, protocolos",
    "retention": "20 años",
    "responsible": "SST / CCL",
    "whatToDo": "1) Programas de medicina preventiva y vigilancia según prioridades, incluida salud mental y psicosocial. 2) Ejecutar y medir.",
    "howOften": "Programa anual; actividades mensuales",
    "when": "Cada mes",
    "legalNorm": "Res. 2764/2022; Ley 2460/2025",
    "receivesFrom": [
      "1.1.8",
      "3.1.1",
      "3.1.4",
      "3.3.3",
      "3.3.5",
      "3.3.6"
    ],
    "feedsTo": [
      "3.3.3",
      "3.3.6"
    ],
    "workbookRoute": "/health/promotion"
  },
  {
    "code": "3.1.3",
    "title": "Perfiles cargo entregados al médico",
    "requirement": "Perfiles cargo entregados al médico",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Evento / Cambio",
    "periodicityDetail": "Anual / Cambio cargo",
    "monthlyFocus": "Enviar profesiograma nuevos cargos",
    "annualFocus": "Actualizar según GTC 45",
    "evidence": "Profesiograma, acuse IPS",
    "evidenceHint": "Profesiograma, acuse IPS",
    "retention": "20 años",
    "responsible": "SST / IPS",
    "whatToDo": "1) Enviar al médico perfiles de cargo, tareas y peligros.",
    "howOften": "Antes de exámenes; al cambiar cargo o peligros",
    "when": "Antes de cada jornada médica",
    "legalNorm": "Res. 1843/2025",
    "receivesFrom": [
      "4.1.2"
    ],
    "feedsTo": [
      "3.1.4"
    ],
    "workbookRoute": "/health/profesiogram"
  },
  {
    "code": "3.1.4",
    "title": "Evaluaciones médicas ocupacionales",
    "requirement": "Evaluaciones médicas ocupacionales",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Evento",
    "periodicityDetail": "Ingreso/Retiro/Periódico",
    "monthlyFocus": "Ingreso/retiro/incapacidad/cambio",
    "annualFocus": "Programar periódicos (1843/2025)",
    "evidence": "Certificados aptitud",
    "evidenceHint": "Certificados aptitud",
    "retention": "20 años",
    "responsible": "IPS / SST",
    "whatToDo": "1) Profesiograma. 2) Exámenes de preingreso, periódicos, egreso, retorno, post incapacidad y seguimiento. 3) Comunicar resultados.",
    "howOften": "Según evento; periódicos según riesgo, máximo 3 años",
    "when": "Cronograma anual",
    "legalNorm": "Res. 1843/2025",
    "receivesFrom": [
      "3.1.3",
      "4.1.3",
      "4.1.4"
    ],
    "feedsTo": [
      "3.1.1",
      "3.1.6",
      "3.1.2"
    ],
    "workbookRoute": "/health/exams"
  },
  {
    "code": "3.1.5",
    "title": "Custodia historias clínicas",
    "requirement": "Custodia historias clínicas",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual",
    "monthlyFocus": "Verificar empresa no archive HC",
    "annualFocus": "Renovar certificación custodia",
    "evidence": "Certificación custodia IPS",
    "evidenceHint": "Certificación custodia IPS",
    "retention": "20 años",
    "responsible": "IPS / Médico",
    "whatToDo": "1) Historias clínicas en IPS o médico, nunca en la empresa. 2) Certificación de custodia.",
    "howOften": "Verificación anual y al cambiar de IPS",
    "when": "Enero",
    "legalNorm": "Res. 1843/2025",
    "receivesFrom": [],
    "feedsTo": [
      "2.5.1"
    ],
    "workbookRoute": "/health/custody"
  },
  {
    "code": "3.1.6",
    "title": "Restricciones y reubicación laboral",
    "requirement": "Restricciones y reubicación laboral",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Evento",
    "periodicityDetail": "Por caso",
    "monthlyFocus": "Seguimiento mensual restricciones",
    "annualFocus": "Evaluar cierre o continuidad",
    "evidence": "Actas seguimiento",
    "evidenceHint": "Actas seguimiento",
    "retention": "20 años",
    "responsible": "RR.HH. / Médico",
    "whatToDo": "1) Recibir recomendaciones. 2) Ajustar puesto o reubicar. 3) Capacitar y hacer seguimiento.",
    "howOften": "Cada caso; seguimiento mensual",
    "when": "Al recibir el concepto",
    "legalNorm": "Res. 1843/2025",
    "receivesFrom": [
      "3.1.4"
    ],
    "feedsTo": [
      "3.3.3",
      "4.1.2"
    ],
    "workbookRoute": "/health/restrictions"
  },
  {
    "code": "3.1.7",
    "title": "Estilos de vida saludables",
    "requirement": "Estilos de vida saludables",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual",
    "monthlyFocus": "Campañas hábitos y deporte",
    "annualFocus": "Balance anual participación",
    "evidence": "Piezas, asistencias",
    "evidenceHint": "Piezas, asistencias",
    "retention": "20 años",
    "responsible": "SST / ARL",
    "whatToDo": "1) Programa: actividad física, alimentación, tabaco, alcohol y drogas. 2) Medir participación.",
    "howOften": "Programa anual; actividades mensuales",
    "when": "Cada mes",
    "legalNorm": "D.1072; Ley 1566/2012",
    "receivesFrom": [],
    "feedsTo": [
      "3.3.3"
    ],
    "workbookRoute": "/health/lifestyles"
  },
  {
    "code": "3.1.8",
    "title": "Agua potable, sanitarios, residuos",
    "requirement": "Agua potable, sanitarios, residuos",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual",
    "monthlyFocus": "Inspección sanitaria y limpieza",
    "annualFocus": "Verificar cumplimiento locativo",
    "evidence": "Formatos saneamiento",
    "evidenceHint": "Formatos saneamiento",
    "retention": "20 años",
    "responsible": "Servicios Gen.",
    "whatToDo": "1) Verificar agua potable, sanitarios y disposición de basuras.",
    "howOften": "Inspección mensual",
    "when": "Cada mes (junto con 4.2.4)",
    "legalNorm": "Res. 2400/1979",
    "receivesFrom": [],
    "feedsTo": [
      "4.2.4"
    ],
    "workbookRoute": "/health/sanitation"
  },
  {
    "code": "3.1.9",
    "title": "Eliminación adecuada residuos",
    "requirement": "Eliminación adecuada residuos",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Evento / Entrega",
    "periodicityDetail": "Por entrega",
    "monthlyFocus": "Disposición con gestor autorizado",
    "annualFocus": "Consolidar certificados anuales",
    "evidence": "Certificados disposición",
    "evidenceHint": "Certificados disposición",
    "retention": "20 años",
    "responsible": "Gestor / SST",
    "whatToDo": "1) Clasificar residuos. 2) Entregar peligrosos a gestor autorizado. 3) Guardar certificados.",
    "howOften": "Cada entrega; consolidado anual",
    "when": "Según generación",
    "legalNorm": "D.1076/2015; Res. 2184/2019",
    "receivesFrom": [],
    "feedsTo": [
      "2.7.1"
    ],
    "workbookRoute": "/health/waste"
  },
  {
    "code": "3.2.1",
    "title": "Reporte AT y EL (<=2 días hábiles)",
    "requirement": "Reporte AT y EL (<=2 días hábiles)",
    "cycle": "Hacer",
    "weight": 2,
    "periodicityType": "Evento",
    "periodicityDetail": "Por evento (<=2d hábiles)",
    "monthlyFocus": "Reportar ARL/EPS <=2d; grave MinT",
    "annualFocus": "Auditar oportunidad reportes",
    "evidence": "FURAT/FUREL, radicados",
    "evidenceHint": "FURAT/FUREL, radicados",
    "retention": "20 años",
    "responsible": "SST / ARL",
    "whatToDo": "1) Reportar AT y EL a ARL y EPS. 2) Si es grave, mortal o EL, también a la Dirección Territorial de MinTrabajo.",
    "howOften": "Cada evento: máximo 2 días hábiles",
    "when": "Inmediato",
    "legalNorm": "D.1072 2.2.4.1.7",
    "receivesFrom": [
      "1.1.4"
    ],
    "feedsTo": [
      "3.2.2",
      "3.2.3"
    ],
    "workbookRoute": "/events/report"
  },
  {
    "code": "3.2.2",
    "title": "Investigación AT/EL (<=15 días)",
    "requirement": "Investigación AT/EL (<=15 días)",
    "cycle": "Hacer",
    "weight": 2,
    "periodicityType": "Evento",
    "periodicityDetail": "Por evento (<=15 días)",
    "monthlyFocus": "Investigar c/ COPASST <=15d",
    "annualFocus": "Verificar cierre planes acción",
    "evidence": "Actas investigación",
    "evidenceHint": "Actas investigación",
    "retention": "20 años",
    "responsible": "SST / COPASST",
    "whatToDo": "1) Equipo: jefe inmediato, COPASST, SST. 2) Causas básicas e inmediatas. 3) Plan de acción. 4) Lección aprendida.",
    "howOften": "Cada incidente o AT: máximo 15 días; grave o mortal se remite a ARL",
    "when": "Desde el día del evento",
    "legalNorm": "Res. 1401/2007",
    "receivesFrom": [
      "1.1.6",
      "1.1.7",
      "3.2.1"
    ],
    "feedsTo": [
      "7.1.3",
      "4.1.2",
      "1.2.1"
    ],
    "workbookRoute": "/events/investigation"
  },
  {
    "code": "3.2.3",
    "title": "Registro y análisis estadístico",
    "requirement": "Registro y análisis estadístico",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual",
    "monthlyFocus": "Consolidar accidentalidad/ausent.",
    "annualFocus": "Tendencia anual y comparativos",
    "evidence": "Tablero estadístico",
    "evidenceHint": "Tablero estadístico",
    "retention": "20 años",
    "responsible": "SST / RR.HH.",
    "whatToDo": "1) Registrar AT, EL, incidentes y ausentismo. 2) Analizar tendencias y causas.",
    "howOften": "Registro mensual; análisis anual",
    "when": "Primeros días del mes",
    "legalNorm": "Res. 0312 art. 30",
    "receivesFrom": [
      "3.2.1"
    ],
    "feedsTo": [
      "3.3.1",
      "3.3.2",
      "3.3.3",
      "6.1.3"
    ],
    "workbookRoute": "/indicators/stats"
  },
  {
    "code": "3.3.1",
    "title": "Frecuencia de accidentalidad",
    "requirement": "Frecuencia de accidentalidad",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual",
    "monthlyFocus": "Calcular IF mensual",
    "annualFocus": "Consolidado anual",
    "evidence": "Ficha y cálculo IF",
    "evidenceHint": "Ficha y cálculo IF",
    "retention": "20 años",
    "responsible": "SST",
    "whatToDo": "(Número de AT del mes / número de trabajadores del mes) x 100.",
    "howOften": "Mensual",
    "when": "Primeros días del mes siguiente",
    "legalNorm": "Res. 0312 art. 30",
    "receivesFrom": [
      "3.2.3",
      "6.1.1"
    ],
    "feedsTo": [
      "6.1.3",
      "7.1.1"
    ],
    "workbookRoute": "/indicators/if"
  },
  {
    "code": "3.3.2",
    "title": "Severidad de accidentalidad",
    "requirement": "Severidad de accidentalidad",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual",
    "monthlyFocus": "Calcular IS mensual",
    "annualFocus": "Consolidado anual",
    "evidence": "Ficha y cálculo IS",
    "evidenceHint": "Ficha y cálculo IS",
    "retention": "20 años",
    "responsible": "SST",
    "whatToDo": "(Días de incapacidad por AT + días cargados en el mes / trabajadores del mes) x 100.",
    "howOften": "Mensual",
    "when": "Primeros días del mes siguiente",
    "legalNorm": "Res. 0312 art. 30",
    "receivesFrom": [
      "3.2.3"
    ],
    "feedsTo": [
      "6.1.3",
      "7.1.1"
    ],
    "workbookRoute": "/indicators/is"
  },
  {
    "code": "3.3.3",
    "title": "Ausentismo por causa médica",
    "requirement": "Ausentismo por causa médica",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual",
    "monthlyFocus": "Calcular ausentismo mensual",
    "annualFocus": "Consolidado anual",
    "evidence": "Ficha y cálculo ausent.",
    "evidenceHint": "Ficha y cálculo ausent.",
    "retention": "20 años",
    "responsible": "SST / RR.HH.",
    "whatToDo": "(Días de ausencia por incapacidad laboral o común / días de trabajo programados) x 100.",
    "howOften": "Mensual",
    "when": "Primeros días del mes siguiente",
    "legalNorm": "Res. 0312 art. 30",
    "receivesFrom": [
      "3.1.2",
      "3.1.6",
      "3.1.7",
      "3.2.3"
    ],
    "feedsTo": [
      "6.1.3",
      "3.1.2"
    ],
    "workbookRoute": "/indicators/absenteeism"
  },
  {
    "code": "3.3.4",
    "title": "Proporción accidentes mortales",
    "requirement": "Proporción accidentes mortales",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual / Por evento",
    "monthlyFocus": "Monitoreo por evento",
    "annualFocus": "Consolidado anual",
    "evidence": "Registro mortalidad",
    "evidenceHint": "Registro mortalidad",
    "retention": "20 años",
    "responsible": "SST",
    "whatToDo": "(AT mortales del año / total de AT del año) x 100.",
    "howOften": "Anual",
    "when": "Diciembre / enero",
    "legalNorm": "Res. 0312 art. 30",
    "receivesFrom": [],
    "feedsTo": [
      "6.1.3"
    ],
    "workbookRoute": "/indicators/mortality"
  },
  {
    "code": "3.3.5",
    "title": "Prevalencia enfermedad laboral",
    "requirement": "Prevalencia enfermedad laboral",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual",
    "monthlyFocus": "Seguimiento casos diagnosticados",
    "annualFocus": "Consolidado anual",
    "evidence": "Registro prevalencia",
    "evidenceHint": "Registro prevalencia",
    "retention": "20 años",
    "responsible": "SST / Médico",
    "whatToDo": "(Casos nuevos y antiguos de EL en el periodo / promedio de trabajadores) x 100.000.",
    "howOften": "Anual",
    "when": "Diciembre / enero",
    "legalNorm": "Res. 0312 art. 30",
    "receivesFrom": [],
    "feedsTo": [
      "6.1.3",
      "3.1.2"
    ],
    "workbookRoute": "/indicators/prevalence"
  },
  {
    "code": "3.3.6",
    "title": "Incidencia enfermedad laboral",
    "requirement": "Incidencia enfermedad laboral",
    "cycle": "Hacer",
    "weight": 1,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual",
    "monthlyFocus": "Seguimiento casos nuevos",
    "annualFocus": "Consolidado anual",
    "evidence": "Registro incidencia",
    "evidenceHint": "Registro incidencia",
    "retention": "20 años",
    "responsible": "SST / Médico",
    "whatToDo": "(Casos nuevos de EL en el periodo / promedio de trabajadores) x 100.000.",
    "howOften": "Anual",
    "when": "Diciembre / enero",
    "legalNorm": "Res. 0312 art. 30",
    "receivesFrom": [
      "3.1.2"
    ],
    "feedsTo": [
      "6.1.3",
      "3.1.2"
    ],
    "workbookRoute": "/indicators/incidence"
  },
  {
    "code": "2.3.1",
    "title": "Evaluación inicial del SG-SST",
    "requirement": "Evaluación inicial del SG-SST",
    "cycle": "Planear",
    "weight": 1,
    "periodicityType": "Anual",
    "periodicityDetail": "Al implementar / actualización anual",
    "monthlyFocus": "Seguir prioridades identificadas",
    "annualFocus": "Actualizar línea base (Dic-Ene)",
    "evidence": "Informe de evaluación inicial",
    "evidenceHint": "Informe de evaluación inicial",
    "retention": "20 años",
    "responsible": "Responsable SST",
    "whatToDo": "EVALUACIÓN INICIAL (línea base): requisitos legales, peligros, amenazas, controles, capacitación, puestos, salud, accidentalidad. Sus prioridades pasan a objetivos y plan.",
    "howOften": "Al implementar el SG-SST; actualizar anualmente",
    "when": "Diciembre-enero, antes del plan",
    "legalNorm": "D.1072 2.2.4.6.16",
    "receivesFrom": [],
    "feedsTo": [
      "2.2.1",
      "2.4.1",
      "4.1.2",
      "1.2.1"
    ],
    "workbookRoute": "/audit/self-assessment"
  },
  {
    "code": "6.1.1",
    "title": "Definición indicadores SG-SST",
    "requirement": "Definición indicadores SG-SST",
    "cycle": "Verificar",
    "weight": 1.25,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual",
    "monthlyFocus": "Validar fórmulas en tablero",
    "annualFocus": "Revisar metas y fichas",
    "evidence": "Fichas técnicas",
    "evidenceHint": "Fichas técnicas",
    "retention": "20 años",
    "responsible": "SST",
    "whatToDo": "1) Ficha por indicador (estructura, proceso, resultado): definición, fórmula, meta, fuente, frecuencia, responsable.",
    "howOften": "Definición anual; medición según ficha",
    "when": "Enero",
    "legalNorm": "D.1072 2.2.4.6.19 a 2.2.4.6.22",
    "receivesFrom": [
      "1.2.1",
      "2.2.1"
    ],
    "feedsTo": [
      "3.3.1",
      "6.1.2",
      "6.1.3"
    ],
    "workbookRoute": "/audit/indicators-def"
  },
  {
    "code": "6.1.2",
    "title": "Auditoría anual SG-SST",
    "requirement": "Auditoría anual SG-SST",
    "cycle": "Verificar",
    "weight": 1.25,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual (Noviembre)",
    "monthlyFocus": "Levantar hallazgos preliminares",
    "annualFocus": "Ejecutar auditoría anual",
    "evidence": "Programa e informe",
    "evidenceHint": "Programa e informe",
    "retention": "20 años",
    "responsible": "Auditor / SST",
    "whatToDo": "1) Auditoría con auditor idóneo e independiente del proceso auditado. 2) Informe de hallazgos. 3) Comunicar resultados.",
    "howOften": "Mínimo anual",
    "when": "Noviembre",
    "legalNorm": "D.1072 2.2.4.6.29 y 2.2.4.6.30",
    "receivesFrom": [
      "2.5.1",
      "2.7.1",
      "6.1.1",
      "6.1.4"
    ],
    "feedsTo": [
      "6.1.3",
      "7.1.1"
    ],
    "workbookRoute": "/audit/annual"
  },
  {
    "code": "6.1.3",
    "title": "Revisión por alta dirección",
    "requirement": "Revisión por alta dirección",
    "cycle": "Verificar",
    "weight": 1.25,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual (Diciembre)",
    "monthlyFocus": "Preparar resumen ejecutivo",
    "annualFocus": "Revisión gerencial con acta",
    "evidence": "Acta revisión gerencial",
    "evidenceHint": "Acta revisión gerencial",
    "retention": "20 años",
    "responsible": "Alta Dirección",
    "whatToDo": "1) Gerencia revisa plan, objetivos, indicadores, auditoría, AT y recursos. 2) Decide y firma acta. 3) Comunica al COPASST.",
    "howOften": "Mínimo anual",
    "when": "Diciembre",
    "legalNorm": "D.1072 2.2.4.6.31",
    "receivesFrom": [
      "1.1.2",
      "1.1.3",
      "1.1.8",
      "2.4.1",
      "2.6.1",
      "3.2.3",
      "3.3.1",
      "3.3.2",
      "3.3.3",
      "3.3.4",
      "3.3.5",
      "3.3.6",
      "6.1.1",
      "6.1.2",
      "7.1.1",
      "7.1.2",
      "7.1.4"
    ],
    "feedsTo": [
      "7.1.2",
      "2.2.1",
      "2.4.1",
      "1.1.3"
    ],
    "workbookRoute": "/audit/management-review"
  },
  {
    "code": "6.1.4",
    "title": "Planificación auditoría COPASST",
    "requirement": "Planificación auditoría COPASST",
    "cycle": "Verificar",
    "weight": 1.25,
    "periodicityType": "Anual",
    "periodicityDetail": "Anual",
    "monthlyFocus": "Seguimiento compromisos previos",
    "annualFocus": "Acordar alcance y cronograma",
    "evidence": "Acta concertación",
    "evidenceHint": "Acta concertación",
    "retention": "20 años",
    "responsible": "COPASST / SST",
    "whatToDo": "1) Acordar con COPASST alcance, criterios, auditor y fecha.",
    "howOften": "Anual, antes de la auditoría",
    "when": "Septiembre-octubre",
    "legalNorm": "D.1072 2.2.4.6.29",
    "receivesFrom": [
      "1.1.6"
    ],
    "feedsTo": [
      "6.1.2"
    ],
    "workbookRoute": "/audit/copasst-plan"
  },
  {
    "code": "7.1.1",
    "title": "Acciones preventivas/correctivas",
    "requirement": "Acciones preventivas/correctivas",
    "cycle": "Actuar",
    "weight": 2.5,
    "periodicityType": "Mensual",
    "periodicityDetail": "Mensual",
    "monthlyFocus": "Cerrar acciones inspecciones/ind.",
    "annualFocus": "Evaluar eficacia cierre anual",
    "evidence": "Matriz ACAP, cierres",
    "evidenceHint": "Matriz ACAP, cierres",
    "retention": "20 años",
    "responsible": "SST / Líderes",
    "whatToDo": "1) Registrar hallazgos de cualquier fuente. 2) Causa, acción, responsable, fecha. 3) Verificar eficacia.",
    "howOften": "Cada hallazgo; seguimiento mensual",
    "when": "Cada mes",
    "legalNorm": "D.1072 2.2.4.6.33",
    "receivesFrom": [
      "2.8.1",
      "3.3.1",
      "3.3.2",
      "4.1.4",
      "4.2.2",
      "4.2.4",
      "5.1.1",
      "6.1.2"
    ],
    "feedsTo": [
      "6.1.3",
      "2.4.1"
    ],
    "workbookRoute": "/improvement/acap"
  },
  {
    "code": "7.1.2",
    "title": "Acciones revisión alta dirección",
    "requirement": "Acciones revisión alta dirección",
    "cycle": "Actuar",
    "weight": 2.5,
    "periodicityType": "Trimestral",
    "periodicityDetail": "Trimestral",
    "monthlyFocus": "Avance compromisos gerenciales",
    "annualFocus": "Cierre y reporte gerencia",
    "evidence": "Seguimiento gerencial",
    "evidenceHint": "Seguimiento gerencial",
    "retention": "20 años",
    "responsible": "Gerencia / SST",
    "whatToDo": "1) Convertir decisiones de gerencia en acciones con responsable y fecha.",
    "howOften": "Tras la revisión; seguimiento trimestral",
    "when": "Mar, Jun, Sep, Dic",
    "legalNorm": "D.1072 2.2.4.6.34",
    "receivesFrom": [
      "6.1.3"
    ],
    "feedsTo": [
      "2.4.1",
      "6.1.3"
    ],
    "workbookRoute": "/improvement/mgmt-actions"
  },
  {
    "code": "7.1.3",
    "title": "Acciones investigación AT/EL",
    "requirement": "Acciones investigación AT/EL",
    "cycle": "Actuar",
    "weight": 2.5,
    "periodicityType": "Evento",
    "periodicityDetail": "Por evento",
    "monthlyFocus": "Implementar controles accidente",
    "annualFocus": "Verificar no recurrencia",
    "evidence": "Planes intervención",
    "evidenceHint": "Planes intervención",
    "retention": "20 años",
    "responsible": "SST / COPASST",
    "whatToDo": "1) Implementar acciones de la investigación. 2) Divulgar. 3) Verificar que no se repita.",
    "howOften": "Cada investigación; seguimiento mensual",
    "when": "Según plan de acción",
    "legalNorm": "Res. 1401/2007",
    "receivesFrom": [
      "3.2.2"
    ],
    "feedsTo": [
      "4.1.2",
      "4.2.3",
      "1.2.1"
    ],
    "workbookRoute": "/improvement/event-actions"
  },
  {
    "code": "7.1.4",
    "title": "Plan de mejoramiento (ARL)",
    "requirement": "Plan de mejoramiento (ARL)",
    "cycle": "Actuar",
    "weight": 2.5,
    "periodicityType": "Evento / Anual",
    "periodicityDetail": "Según puntaje (3m/6m)",
    "monthlyFocus": "Reportar avance ARL (3m/6m)",
    "annualFocus": "Formular plan tras autoeval.",
    "evidence": "Plan, radicados ARL",
    "evidenceHint": "Plan, radicados ARL",
    "retention": "20 años",
    "responsible": "Gerencia / ARL",
    "whatToDo": "1) Plan según autoevaluación: menos de 60% crítico (avance a ARL a 3 meses); 60 a 85% moderado (avance a 6 meses); más de 85% aceptable (mantener e incluir mejoras). 2) Atender requerimientos de ARL y autoridades.",
    "howOften": "Anual, tras autoevaluación",
    "when": "Diciembre; registro según circular vigente",
    "legalNorm": "Res. 0312 art. 28",
    "receivesFrom": [],
    "feedsTo": [
      "2.4.1",
      "6.1.3"
    ],
    "workbookRoute": "/improvement/arl-plan"
  }
];

export const SST_ECOSYSTEM_STANDARD_BY_CODE = new Map(
  SST_ECOSYSTEM_STANDARDS.map((item) => [item.code, item]),
);

export const SST_ECOSYSTEM_CONNECTION_FLOWS: SstEcosystemConnectionFlow[] = [
  {
    "id": "1_ciclo_anual",
    "name": "Ciclo anual",
    "trigger": "Autoevaluación y evaluación inicial",
    "chainText": "2.3.1 → 2.2.1 → 2.4.1 → 1.1.3 → 6.1.1 → 6.1.2 → 6.1.3 → 7.1.2",
    "chain": [
      "2.3.1",
      "2.2.1",
      "2.4.1",
      "1.1.3",
      "6.1.1",
      "6.1.2",
      "6.1.3",
      "7.1.2"
    ],
    "logic": "El resultado de un año es el punto de partida del siguiente",
    "expectedResult": "Plan firmado con presupuesto e indicadores"
  },
  {
    "id": "2_peligros_como_eje",
    "name": "Peligros como eje",
    "trigger": "Matriz de peligros actualizada",
    "chainText": "4.1.2 → 4.2.1 → 4.2.3 → 4.2.6 → 1.2.1 → 3.1.3 → 3.1.4 → 5.1.1",
    "chain": [
      "4.1.2",
      "4.2.1",
      "4.2.3",
      "4.2.6",
      "1.2.1",
      "3.1.3",
      "3.1.4",
      "5.1.1"
    ],
    "logic": "Un peligro nuevo actualiza control, procedimiento, EPP, capacitación, profesiograma y emergencias",
    "expectedResult": "Un mismo ID de peligro en todos los registros"
  },
  {
    "id": "3_accidente_o_incidente",
    "name": "Accidente o incidente",
    "trigger": "Se reporta un evento",
    "chainText": "3.2.1 → 3.2.2 → 7.1.3 → 4.1.2 → 1.2.1 → 3.2.3 → 3.3.1 / 3.3.2",
    "chain": [
      "3.2.1",
      "3.2.2",
      "7.1.3",
      "4.1.2",
      "1.2.1",
      "3.2.3",
      "3.3.1",
      "3.3.2"
    ],
    "logic": "No se cierra hasta actualizar la matriz y verificar la eficacia",
    "expectedResult": "Investigación, acción, capacitación e indicador enlazados"
  },
  {
    "id": "4_salud_de_los_trabajadores",
    "name": "Salud de los trabajadores",
    "trigger": "Exámenes o incapacidad",
    "chainText": "3.1.3 → 3.1.4 → 3.1.6 → 3.1.1 → 3.1.2 → 3.3.3",
    "chain": [
      "3.1.3",
      "3.1.4",
      "3.1.6",
      "3.1.1",
      "3.1.2",
      "3.3.3"
    ],
    "logic": "El diagnóstico define programas y vigilancia",
    "expectedResult": "Restricciones con seguimiento"
  },
  {
    "id": "5_inspeccion_y_mantenimiento",
    "name": "Inspección y mantenimiento",
    "trigger": "Hallazgo en campo",
    "chainText": "4.2.4 → 7.1.1 → 4.2.5 → 4.2.2 → 6.1.3",
    "chain": [
      "4.2.4",
      "7.1.1",
      "4.2.5",
      "4.2.2",
      "6.1.3"
    ],
    "logic": "Todo hallazgo tiene responsable, fecha y cierre",
    "expectedResult": "Acción cerrada con evidencia"
  },
  {
    "id": "6_cambios_compras_y_contratistas",
    "name": "Cambios, compras y contratistas",
    "trigger": "Proyecto, químico, equipo o contrato nuevo",
    "chainText": "2.11.1 → 2.9.1 → 2.10.1 → 4.1.2 → 2.7.1 → 1.2.2",
    "chain": [
      "2.11.1",
      "2.9.1",
      "2.10.1",
      "4.1.2",
      "2.7.1",
      "1.2.2"
    ],
    "logic": "Se evalúa antes de ejecutar",
    "expectedResult": "Sin evaluación no se aprueba la compra o el ingreso"
  },
  {
    "id": "7_participacion",
    "name": "Participación",
    "trigger": "Reporte de trabajador o queja",
    "chainText": "2.8.1 → 1.1.6 / 1.1.8 → 7.1.1 → 2.6.1",
    "chain": [
      "2.8.1",
      "1.1.6",
      "1.1.8",
      "7.1.1",
      "2.6.1"
    ],
    "logic": "Los comités escalan y la gerencia responde",
    "expectedResult": "Actas con compromisos en la matriz de acciones"
  },
  {
    "id": "8_cierre_y_mejora",
    "name": "Cierre y mejora",
    "trigger": "Diciembre",
    "chainText": "6.1.2 → 6.1.3 → 7.1.4 → 2.4.1",
    "chain": [
      "6.1.2",
      "6.1.3",
      "7.1.4",
      "2.4.1"
    ],
    "logic": "Todas las brechas entran a un solo plan",
    "expectedResult": "Plan del año siguiente"
  }
];

export const SST_ECOSYSTEM_SECTOR_PACKAGES: SstEcosystemSectorPackage[] = [
  {
    "id": "trabajo_en_alturas",
    "name": "Trabajo en alturas",
    "triggeredWhen": "Hay tareas en alturas",
    "norm": "Res. 4272/2021",
    "standards": [
      "4.1.2",
      "1.2.1",
      "3.1.4",
      "4.2.6"
    ],
    "evidenceHint": ""
  },
  {
    "id": "espacios_confinados",
    "name": "Espacios confinados",
    "triggeredWhen": "Hay ingreso a espacios confinados",
    "norm": "Res. 0491/2020",
    "standards": [
      "4.1.2",
      "4.2.1",
      "5.1.1"
    ],
    "evidenceHint": ""
  },
  {
    "id": "riesgo_electrico",
    "name": "Riesgo eléctrico",
    "triggeredWhen": "Hay trabajos con electricidad",
    "norm": "Res. 5018/2019 y RETIE",
    "standards": [
      "4.2.3",
      "1.2.1"
    ],
    "evidenceHint": ""
  },
  {
    "id": "riesgo_quimico_sga",
    "name": "Riesgo químico (SGA)",
    "triggeredWhen": "Usa, almacena o transporta químicos",
    "norm": "Decreto 1496/2018; Res. 773/2021",
    "standards": [
      "4.1.3",
      "2.9.1"
    ],
    "evidenceHint": ""
  },
  {
    "id": "seguridad_vial_pesv",
    "name": "Seguridad vial (PESV)",
    "triggeredWhen": "Más de 10 vehículos o conductores",
    "norm": "Ley 2050/2020; Res. 40595/2022",
    "standards": [
      "2.4.1",
      "1.2.1",
      "3.2.2"
    ],
    "evidenceHint": ""
  },
  {
    "id": "riesgo_psicosocial",
    "name": "Riesgo psicosocial",
    "triggeredWhen": "Todas las empresas",
    "norm": "Res. 2764/2022; Ley 2460/2025",
    "standards": [
      "3.1.2",
      "1.1.8",
      "4.1.2"
    ],
    "evidenceHint": ""
  },
  {
    "id": "riesgo_biologico",
    "name": "Riesgo biológico",
    "triggeredWhen": "Salud, laboratorios, residuos, agro",
    "norm": "Según actividad y protocolos",
    "standards": [
      "4.1.2",
      "3.1.2"
    ],
    "evidenceHint": ""
  },
  {
    "id": "construccion",
    "name": "Construcción",
    "triggeredWhen": "Obras de construcción",
    "norm": "Res. 2413/1979",
    "standards": [
      "2.10.1",
      "4.2.4"
    ],
    "evidenceHint": ""
  },
  {
    "id": "mineria",
    "name": "Minería",
    "triggeredWhen": "Labores mineras",
    "norm": "Decretos 1886/2015 y 539/2022",
    "standards": [
      "4.1.2",
      "5.1.1"
    ],
    "evidenceHint": ""
  }
];

export const SST_ECOSYSTEM_RACI_ROLES: SstEcosystemRaciRole[] = [
  {
    "key": "alta_direccion",
    "label": "Alta dirección"
  },
  {
    "key": "responsable_sst",
    "label": "Responsable SST"
  },
  {
    "key": "rr_hh",
    "label": "RR.HH."
  },
  {
    "key": "jefes_supervisores",
    "label": "Jefes / supervisores"
  },
  {
    "key": "copasst",
    "label": "COPASST"
  },
  {
    "key": "ccl",
    "label": "CCL"
  },
  {
    "key": "brigada",
    "label": "Brigada"
  },
  {
    "key": "trabajadores_y_contratistas",
    "label": "Trabajadores y contratistas"
  }
];

export const SST_ECOSYSTEM_RACI_ROWS: SstEcosystemRaciRow[] = [
  {
    "process": "Política, objetivos y recursos",
    "assignments": {
      "alta_direccion": "A",
      "responsable_sst": "R",
      "rr_hh": "C",
      "jefes_supervisores": "I",
      "copasst": "C",
      "ccl": "I",
      "brigada": "I",
      "trabajadores_y_contratistas": "I"
    }
  },
  {
    "process": "Evaluación inicial y autoevaluación",
    "assignments": {
      "alta_direccion": "A",
      "responsable_sst": "R",
      "rr_hh": "C",
      "jefes_supervisores": "C",
      "copasst": "C",
      "ccl": "I",
      "brigada": "I",
      "trabajadores_y_contratistas": "I"
    }
  },
  {
    "process": "Plan de trabajo anual",
    "assignments": {
      "alta_direccion": "A",
      "responsable_sst": "R",
      "rr_hh": "C",
      "jefes_supervisores": "C",
      "copasst": "C",
      "ccl": "I",
      "brigada": "I",
      "trabajadores_y_contratistas": "I"
    }
  },
  {
    "process": "Plan de capacitación e inducción",
    "assignments": {
      "alta_direccion": "A",
      "responsable_sst": "R",
      "rr_hh": "R",
      "jefes_supervisores": "C",
      "copasst": "C",
      "ccl": "C",
      "brigada": "C",
      "trabajadores_y_contratistas": "I"
    }
  },
  {
    "process": "Peligros y controles",
    "assignments": {
      "alta_direccion": "A",
      "responsable_sst": "R",
      "rr_hh": "I",
      "jefes_supervisores": "R",
      "copasst": "C",
      "ccl": "I",
      "brigada": "I",
      "trabajadores_y_contratistas": "C"
    }
  },
  {
    "process": "Inspecciones",
    "assignments": {
      "alta_direccion": "I",
      "responsable_sst": "A",
      "rr_hh": "I",
      "jefes_supervisores": "R",
      "copasst": "R",
      "ccl": "I",
      "brigada": "C",
      "trabajadores_y_contratistas": "C"
    }
  },
  {
    "process": "Reporte de accidentes",
    "assignments": {
      "alta_direccion": "A",
      "responsable_sst": "R",
      "rr_hh": "R",
      "jefes_supervisores": "R",
      "copasst": "I",
      "ccl": "I",
      "brigada": "C",
      "trabajadores_y_contratistas": "R"
    }
  },
  {
    "process": "Investigación de accidentes",
    "assignments": {
      "alta_direccion": "A",
      "responsable_sst": "R",
      "rr_hh": "C",
      "jefes_supervisores": "R",
      "copasst": "R",
      "ccl": "I",
      "brigada": "C",
      "trabajadores_y_contratistas": "C"
    }
  },
  {
    "process": "Exámenes médicos y restricciones",
    "assignments": {
      "alta_direccion": "A",
      "responsable_sst": "R",
      "rr_hh": "R",
      "jefes_supervisores": "C",
      "copasst": "I",
      "ccl": "I",
      "brigada": "I",
      "trabajadores_y_contratistas": "C"
    }
  },
  {
    "process": "Entrega y uso de EPP",
    "assignments": {
      "alta_direccion": "A",
      "responsable_sst": "R",
      "rr_hh": "I",
      "jefes_supervisores": "R",
      "copasst": "C",
      "ccl": "I",
      "brigada": "I",
      "trabajadores_y_contratistas": "R"
    }
  },
  {
    "process": "Emergencias y simulacro",
    "assignments": {
      "alta_direccion": "A",
      "responsable_sst": "R",
      "rr_hh": "C",
      "jefes_supervisores": "C",
      "copasst": "C",
      "ccl": "I",
      "brigada": "R",
      "trabajadores_y_contratistas": "C"
    }
  },
  {
    "process": "Convivencia laboral",
    "assignments": {
      "alta_direccion": "A",
      "responsable_sst": "C",
      "rr_hh": "R",
      "jefes_supervisores": "C",
      "copasst": "I",
      "ccl": "R",
      "brigada": "I",
      "trabajadores_y_contratistas": "C"
    }
  },
  {
    "process": "Auditoría anual",
    "assignments": {
      "alta_direccion": "A",
      "responsable_sst": "R",
      "rr_hh": "I",
      "jefes_supervisores": "C",
      "copasst": "C",
      "ccl": "I",
      "brigada": "I",
      "trabajadores_y_contratistas": "I"
    }
  },
  {
    "process": "Revisión por la dirección",
    "assignments": {
      "alta_direccion": "A/R",
      "responsable_sst": "C",
      "rr_hh": "C",
      "jefes_supervisores": "I",
      "copasst": "I",
      "ccl": "I",
      "brigada": "I",
      "trabajadores_y_contratistas": "I"
    }
  },
  {
    "process": "Acciones de mejora",
    "assignments": {
      "alta_direccion": "A",
      "responsable_sst": "R",
      "rr_hh": "C",
      "jefes_supervisores": "R",
      "copasst": "C",
      "ccl": "C",
      "brigada": "C",
      "trabajadores_y_contratistas": "C"
    }
  }
];

export const SST_ECOSYSTEM_KEY_DOCUMENTS: SstEcosystemKeyDocument[] = [
  {
    "name": "Evaluación inicial (línea base)",
    "standards": "2.3.1"
  },
  {
    "name": "Autoevaluación de estándares mínimos",
    "standards": "Los 60 (art. 27 y 28)"
  },
  {
    "name": "Plan de mejoramiento",
    "standards": "7.1.4"
  },
  {
    "name": "Plan de trabajo anual",
    "standards": "2.4.1"
  },
  {
    "name": "Plan de capacitación",
    "standards": "1.2.1"
  },
  {
    "name": "Matriz de peligros y riesgos",
    "standards": "4.1.1, 4.1.2"
  },
  {
    "name": "Matriz legal",
    "standards": "2.7.1"
  },
  {
    "name": "Matriz de responsabilidades",
    "standards": "1.1.2, 2.6.1"
  },
  {
    "name": "Matriz de EPP",
    "standards": "4.2.6"
  },
  {
    "name": "Matriz de indicadores (fichas)",
    "standards": "6.1.1, 3.3.x"
  },
  {
    "name": "Matriz de acciones correctivas y preventivas",
    "standards": "7.1.1 a 7.1.3"
  },
  {
    "name": "Plan de emergencias",
    "standards": "5.1.1, 5.1.2"
  },
  {
    "name": "Política y objetivos",
    "standards": "2.1.1, 2.2.1"
  },
  {
    "name": "Informe de auditoría y revisión por dirección",
    "standards": "6.1.2, 6.1.3"
  }
];

export const SST_ECOSYSTEM_MODEL_RULES: SstEcosystemModelRule[] = [
  {
    "entity": "Empresa",
    "key": "NIT / sede",
    "relatesTo": "Todas",
    "automation": "Define 7, 21 o 60 estándares y paquetes de sector",
    "alertTo": "Responsable SST"
  },
  {
    "entity": "Trabajador",
    "key": "ID trabajador",
    "relatesTo": "Eventos, capacitación, EPP, exámenes",
    "automation": "Al ingresar: inducción, examen, afiliación y EPP",
    "alertTo": "RR.HH."
  },
  {
    "entity": "Peligro",
    "key": "ID peligro",
    "relatesTo": "Controles, EPP, capacitación, eventos",
    "automation": "Nivel I o II: crear acción y revisar controles",
    "alertTo": "SST / jefe"
  },
  {
    "entity": "Evento",
    "key": "ID evento",
    "relatesTo": "Trabajador, peligro, acciones",
    "automation": "Crear plazos de reporte e investigación; revisar peligro",
    "alertTo": "SST, COPASST"
  },
  {
    "entity": "Acción",
    "key": "ID acción",
    "relatesTo": "Origen, peligro, estándar",
    "automation": "Avisar antes del vencimiento; exigir eficacia",
    "alertTo": "Responsable"
  },
  {
    "entity": "Evidencia",
    "key": "Estándar + documento",
    "relatesTo": "Autoevaluación",
    "automation": "Sin evidencia vigente no cuenta como cumplido",
    "alertTo": "Responsable SST"
  },
  {
    "entity": "Estándar",
    "key": "Código",
    "relatesTo": "Evidencias, acciones, plan",
    "automation": "Calcula puntaje y genera plan de mejoramiento",
    "alertTo": "Gerencia"
  }
];

export const SST_ECOSYSTEM_WORK_PLAN_TEMPLATE: SstEcosystemPlanTemplateItem[] = [
  {
    "key": "plan-1",
    "activity": "Evaluación inicial actualizada y prioridades",
    "standards": [
      "2.3.1"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      1
    ],
    "status": "planned"
  },
  {
    "key": "plan-2",
    "activity": "Política y objetivos: revisar y firmar",
    "standards": [
      "2.1.1",
      "2.2.1"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      1
    ],
    "status": "planned"
  },
  {
    "key": "plan-3",
    "activity": "Responsable, roles y vigencias de cursos",
    "standards": [
      "1.1.1",
      "1.1.2",
      "1.2.3"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      1
    ],
    "status": "planned"
  },
  {
    "key": "plan-4",
    "activity": "Fichas de indicadores y metas",
    "standards": [
      "6.1.1"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      1
    ],
    "status": "planned"
  },
  {
    "key": "plan-5",
    "activity": "Matriz legal",
    "standards": [
      "2.7.1"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      1,
      4,
      7,
      10
    ],
    "status": "planned"
  },
  {
    "key": "plan-6",
    "activity": "Matriz de peligros con participación",
    "standards": [
      "4.1.1",
      "4.1.2"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      2,
      3
    ],
    "status": "planned"
  },
  {
    "key": "plan-7",
    "activity": "Inventario químico y FDS",
    "standards": [
      "4.1.3"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      3
    ],
    "status": "planned"
  },
  {
    "key": "plan-8",
    "activity": "Mediciones higiénicas",
    "standards": [
      "4.1.4"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      5
    ],
    "status": "planned"
  },
  {
    "key": "plan-9",
    "activity": "Perfil sociodemográfico y diagnóstico de salud",
    "standards": [
      "3.1.1"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      2
    ],
    "status": "planned"
  },
  {
    "key": "plan-10",
    "activity": "Profesiograma y exámenes periódicos",
    "standards": [
      "3.1.3",
      "3.1.4"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      3,
      4
    ],
    "status": "planned"
  },
  {
    "key": "plan-11",
    "activity": "Custodia de historias clínicas y alto riesgo pensión",
    "standards": [
      "3.1.5",
      "1.1.5"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      1
    ],
    "status": "planned"
  },
  {
    "key": "plan-12",
    "activity": "Programas de salud, psicosocial y estilos de vida",
    "standards": [
      "3.1.2",
      "3.1.7"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      10,
      11,
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-13",
    "activity": "Seguimiento a restricciones",
    "standards": [
      "3.1.6"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      10,
      11,
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-14",
    "activity": "Afiliaciones y PILA",
    "standards": [
      "1.1.4"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      10,
      11,
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-15",
    "activity": "Reuniones COPASST y CCL",
    "standards": [
      "1.1.6",
      "1.1.8"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      10,
      11,
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-16",
    "activity": "Inspecciones planeadas y saneamiento",
    "standards": [
      "4.2.4",
      "3.1.8"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      10,
      11,
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-17",
    "activity": "Observación de controles y EPP",
    "standards": [
      "4.2.2",
      "4.2.6"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      10,
      11,
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-18",
    "activity": "Mantenimiento preventivo",
    "standards": [
      "4.2.5"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      3,
      6,
      9,
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-19",
    "activity": "Procedimientos y fichas",
    "standards": [
      "4.2.3"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      6,
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-20",
    "activity": "Brigada: entrenamiento y dotación",
    "standards": [
      "5.1.2"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      3,
      6,
      9,
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-21",
    "activity": "Plan de emergencias",
    "standards": [
      "5.1.1"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      2
    ],
    "status": "planned"
  },
  {
    "key": "plan-22",
    "activity": "Simulacro e informe",
    "standards": [
      "5.1.1"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      10
    ],
    "status": "planned"
  },
  {
    "key": "plan-23",
    "activity": "Evaluación de contratistas y proveedores",
    "standards": [
      "2.10.1",
      "2.9.1"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      11
    ],
    "status": "planned"
  },
  {
    "key": "plan-24",
    "activity": "Indicadores mensuales",
    "standards": [
      "3.2.3",
      "3.3.1",
      "3.3.3"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      10,
      11,
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-25",
    "activity": "Indicadores anuales",
    "standards": [
      "3.3.4",
      "3.3.6"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-26",
    "activity": "Seguimiento a acciones de mejora",
    "standards": [
      "7.1.1",
      "7.1.3"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      10,
      11,
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-27",
    "activity": "Acciones de la revisión gerencial",
    "standards": [
      "7.1.2"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      3,
      6,
      9,
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-28",
    "activity": "Acordar auditoría con COPASST",
    "standards": [
      "6.1.4"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      9
    ],
    "status": "planned"
  },
  {
    "key": "plan-29",
    "activity": "Auditoría anual",
    "standards": [
      "6.1.2"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      11
    ],
    "status": "planned"
  },
  {
    "key": "plan-30",
    "activity": "Rendición de cuentas",
    "standards": [
      "2.6.1"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-31",
    "activity": "Revisión por la alta dirección",
    "standards": [
      "6.1.3"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-32",
    "activity": "Autoevaluación y plan de mejoramiento",
    "standards": [
      "7.1.4"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      12
    ],
    "status": "planned"
  },
  {
    "key": "plan-33",
    "activity": "Presupuesto y plan del año siguiente",
    "standards": [
      "1.1.3",
      "2.4.1"
    ],
    "responsible": "Responsable SG-SST / líder del proceso",
    "resource": "Definir meta, recursos y presupuesto aprobado",
    "months": [
      11,
      12
    ],
    "status": "planned"
  }
];

export const SST_ECOSYSTEM_TRAINING_TEMPLATE: SstEcosystemTrainingTemplateItem[] = [
  {
    "key": "training-1",
    "topic": "Inducción en SST",
    "population": "Ingresos nuevos",
    "standards": [
      "1.2.2"
    ],
    "facilitator": "Por asignar",
    "months": [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      10,
      11,
      12
    ],
    "status": "planned"
  },
  {
    "key": "training-2",
    "topic": "Reinducción: política, peligros, responsabilidades",
    "population": "Todos",
    "standards": [
      "1.2.2",
      "2.1.1"
    ],
    "facilitator": "Por asignar",
    "months": [
      2
    ],
    "status": "planned"
  },
  {
    "key": "training-3",
    "topic": "Funciones del COPASST e investigación de AT",
    "population": "COPASST",
    "standards": [
      "1.1.7",
      "3.2.2"
    ],
    "facilitator": "Por asignar",
    "months": [
      2
    ],
    "status": "planned"
  },
  {
    "key": "training-4",
    "topic": "Convivencia y prevención del acoso",
    "population": "CCL y líderes",
    "standards": [
      "1.1.8"
    ],
    "facilitator": "Por asignar",
    "months": [
      3
    ],
    "status": "planned"
  },
  {
    "key": "training-5",
    "topic": "Identificación de peligros y autorreporte",
    "population": "Todos",
    "standards": [
      "4.1.2",
      "2.8.1"
    ],
    "facilitator": "Por asignar",
    "months": [
      3
    ],
    "status": "planned"
  },
  {
    "key": "training-6",
    "topic": "Reporte de accidentes e incidentes",
    "population": "Todos",
    "standards": [
      "3.2.1"
    ],
    "facilitator": "Por asignar",
    "months": [
      4
    ],
    "status": "planned"
  },
  {
    "key": "training-7",
    "topic": "Uso y cuidado de EPP",
    "population": "Expuestos",
    "standards": [
      "4.2.6"
    ],
    "facilitator": "Por asignar",
    "months": [
      4,
      10
    ],
    "status": "executed"
  },
  {
    "key": "training-8",
    "topic": "Procedimientos de tareas críticas",
    "population": "Operativos",
    "standards": [
      "4.2.3"
    ],
    "facilitator": "Por asignar",
    "months": [
      5,
      11
    ],
    "status": "planned"
  },
  {
    "key": "training-9",
    "topic": "Riesgo químico y SGA (si aplica)",
    "population": "Expuestos",
    "standards": [
      "4.1.3"
    ],
    "facilitator": "Por asignar",
    "months": [
      5
    ],
    "status": "planned"
  },
  {
    "key": "training-10",
    "topic": "Riesgo biomecánico y psicosocial",
    "population": "Todos",
    "standards": [
      "3.1.2"
    ],
    "facilitator": "Por asignar",
    "months": [
      6
    ],
    "status": "planned"
  },
  {
    "key": "training-11",
    "topic": "Primeros auxilios, incendio y evacuación",
    "population": "Brigada",
    "standards": [
      "5.1.2"
    ],
    "facilitator": "Por asignar",
    "months": [
      3,
      6,
      9,
      12
    ],
    "status": "planned"
  },
  {
    "key": "training-12",
    "topic": "Preparación de simulacro",
    "population": "Todos",
    "standards": [
      "5.1.1"
    ],
    "facilitator": "Por asignar",
    "months": [
      9
    ],
    "status": "planned"
  },
  {
    "key": "training-13",
    "topic": "Estilos de vida saludables",
    "population": "Todos",
    "standards": [
      "3.1.7"
    ],
    "facilitator": "Por asignar",
    "months": [
      7
    ],
    "status": "planned"
  }
];
