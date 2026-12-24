// Generado desde shared/sst-standard-definitions.json. No editar a mano.
export type StandardFieldType = 'text' | 'textarea' | 'date' | 'number' | 'select' | 'checkbox';

export interface StandardFieldDefinition {
  key: string;
  label: string;
  type: StandardFieldType;
  required: boolean;
  options?: string[];
}

export interface StandardDefinition {
  code: string;
  title: string;
  group: string;
  phase: number;
  workspaceType: 'record' | 'responsible' | 'resources' | 'high_risk';
  componentKey: string;
  fields: StandardFieldDefinition[];
  requiredFields: string[];
  evidenceKind: string;
  modulePath: string;
  autoRule: string | null;
}

export const STANDARD_DEFINITIONS: StandardDefinition[] = [
  {
    "code": "1.1.1",
    "title": "Responsable del SG-SST",
    "group": "recursos",
    "phase": 1,
    "workspaceType": "responsible",
    "componentKey": "Standard111Responsible",
    "fields": [],
    "requiredFields": [],
    "evidenceKind": "responsible",
    "modulePath": "/app/sst?seccion=estandares&estandar=1.1.1",
    "autoRule": null
  },
  {
    "code": "1.1.2",
    "title": "Responsabilidades en el SG-SST",
    "group": "recursos",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard112",
    "fields": [
      {
        "key": "levels",
        "label": "Niveles, cargos o procesos con responsabilidad asignada",
        "type": "textarea",
        "required": true
      },
      {
        "key": "responsibilities",
        "label": "Responsabilidades asignadas",
        "type": "textarea",
        "required": true
      },
      {
        "key": "approval_date",
        "label": "Fecha de aprobación",
        "type": "date",
        "required": true
      },
      {
        "key": "communication_date",
        "label": "Fecha de comunicación",
        "type": "date",
        "required": true
      }
    ],
    "requiredFields": [
      "levels",
      "responsibilities",
      "approval_date",
      "communication_date"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=1.1.2",
    "autoRule": null
  },
  {
    "code": "1.1.3",
    "title": "Asignación de recursos para el SG-SST",
    "group": "recursos",
    "phase": 1,
    "workspaceType": "resources",
    "componentKey": "Standard113Resources",
    "fields": [],
    "requiredFields": [],
    "evidenceKind": "resources",
    "modulePath": "/app/sst?seccion=estandares&estandar=1.1.3",
    "autoRule": null
  },
  {
    "code": "1.1.4",
    "title": "Afiliación al Sistema General de Riesgos Laborales",
    "group": "recursos",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard114",
    "fields": [
      {
        "key": "affiliation_summary",
        "label": "Resumen de afiliaciones verificadas",
        "type": "textarea",
        "required": true
      },
      {
        "key": "arl_name",
        "label": "ARL",
        "type": "text",
        "required": true
      },
      {
        "key": "payment_period",
        "label": "Periodo de pago verificado",
        "type": "text",
        "required": true
      },
      {
        "key": "coverage_notes",
        "label": "Observaciones de cobertura",
        "type": "textarea",
        "required": false
      }
    ],
    "requiredFields": [
      "affiliation_summary",
      "arl_name",
      "payment_period"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=1.1.4",
    "autoRule": null
  },
  {
    "code": "1.1.5",
    "title": "Trabajadores de alto riesgo y pensión especial",
    "group": "recursos",
    "phase": 1,
    "workspaceType": "high_risk",
    "componentKey": "Standard115HighRisk",
    "fields": [],
    "requiredFields": [],
    "evidenceKind": "high_risk",
    "modulePath": "/app/sst?seccion=estandares&estandar=1.1.5",
    "autoRule": "high_risk_workers"
  },
  {
    "code": "1.1.6",
    "title": "Conformación COPASST",
    "group": "recursos",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard116",
    "fields": [
      {
        "key": "constitution_date",
        "label": "Fecha de constitución",
        "type": "date",
        "required": true
      },
      {
        "key": "members",
        "label": "Integrantes y cargos",
        "type": "textarea",
        "required": true
      },
      {
        "key": "period_start",
        "label": "Inicio del periodo",
        "type": "date",
        "required": true
      },
      {
        "key": "period_end",
        "label": "Fin del periodo",
        "type": "date",
        "required": true
      },
      {
        "key": "meetings",
        "label": "Reuniones realizadas",
        "type": "textarea",
        "required": false
      }
    ],
    "requiredFields": [
      "constitution_date",
      "members",
      "period_start",
      "period_end"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=1.1.6",
    "autoRule": null
  },
  {
    "code": "1.1.7",
    "title": "Capacitación COPASST",
    "group": "recursos",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard117",
    "fields": [
      {
        "key": "training_date",
        "label": "Fecha de capacitación",
        "type": "date",
        "required": true
      },
      {
        "key": "hours",
        "label": "Horas",
        "type": "number",
        "required": false
      },
      {
        "key": "participants",
        "label": "Participantes",
        "type": "number",
        "required": false
      },
      {
        "key": "topics",
        "label": "Temas tratados",
        "type": "textarea",
        "required": true
      },
      {
        "key": "certificate_reference",
        "label": "Referencia de certificados",
        "type": "text",
        "required": false
      }
    ],
    "requiredFields": [
      "training_date",
      "topics"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=1.1.7",
    "autoRule": null
  },
  {
    "code": "1.1.8",
    "title": "Conformación Comité de Convivencia Laboral",
    "group": "recursos",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard118",
    "fields": [
      {
        "key": "constitution_date",
        "label": "Fecha de constitución",
        "type": "date",
        "required": true
      },
      {
        "key": "members",
        "label": "Integrantes y cargos",
        "type": "textarea",
        "required": true
      },
      {
        "key": "period_start",
        "label": "Inicio del periodo",
        "type": "date",
        "required": true
      },
      {
        "key": "period_end",
        "label": "Fin del periodo",
        "type": "date",
        "required": true
      },
      {
        "key": "meetings",
        "label": "Reuniones realizadas",
        "type": "textarea",
        "required": false
      }
    ],
    "requiredFields": [
      "constitution_date",
      "members",
      "period_start",
      "period_end"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=1.1.8",
    "autoRule": null
  },
  {
    "code": "1.2.1",
    "title": "Programa de capacitación de promoción y prevención",
    "group": "capacitacion",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard121",
    "fields": [
      {
        "key": "program_year",
        "label": "Año del programa",
        "type": "number",
        "required": false
      },
      {
        "key": "activities",
        "label": "Actividades programadas",
        "type": "textarea",
        "required": true
      },
      {
        "key": "coverage_target",
        "label": "Cobertura objetivo (%)",
        "type": "number",
        "required": false
      },
      {
        "key": "budget",
        "label": "Presupuesto",
        "type": "number",
        "required": false
      },
      {
        "key": "responsible",
        "label": "Responsable",
        "type": "text",
        "required": true
      }
    ],
    "requiredFields": [
      "activities",
      "responsible"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=1.2.1",
    "autoRule": null
  },
  {
    "code": "1.2.2",
    "title": "Inducción y reinducción en SST",
    "group": "capacitacion",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard122",
    "fields": [
      {
        "key": "induction_date",
        "label": "Fecha de inducción o reinducción",
        "type": "date",
        "required": true
      },
      {
        "key": "workers",
        "label": "Trabajadores cubiertos",
        "type": "number",
        "required": false
      },
      {
        "key": "topics",
        "label": "Temas tratados",
        "type": "textarea",
        "required": true
      },
      {
        "key": "evaluation",
        "label": "Resultado de la evaluación",
        "type": "textarea",
        "required": false
      }
    ],
    "requiredFields": [
      "induction_date",
      "topics"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=1.2.2",
    "autoRule": null
  },
  {
    "code": "1.2.3",
    "title": "Responsables del SG-SST con curso de 50 horas",
    "group": "capacitacion",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard123",
    "fields": [
      {
        "key": "responsible_name",
        "label": "Nombre del responsable",
        "type": "text",
        "required": true
      },
      {
        "key": "course_date",
        "label": "Fecha del curso",
        "type": "date",
        "required": true
      },
      {
        "key": "course_hours",
        "label": "Horas del curso",
        "type": "number",
        "required": false
      },
      {
        "key": "certificate_number",
        "label": "Número de certificado",
        "type": "text",
        "required": true
      },
      {
        "key": "expires_at",
        "label": "Vigencia",
        "type": "date",
        "required": false
      }
    ],
    "requiredFields": [
      "responsible_name",
      "course_date",
      "certificate_number"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=1.2.3",
    "autoRule": null
  },
  {
    "code": "2.1.1",
    "title": "Política del SG-SST",
    "group": "gestion_integral",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard211",
    "fields": [
      {
        "key": "policy_date",
        "label": "Fecha de la política",
        "type": "date",
        "required": true
      },
      {
        "key": "signed_by",
        "label": "Firmada por",
        "type": "text",
        "required": true
      },
      {
        "key": "communication_date",
        "label": "Fecha de comunicación",
        "type": "date",
        "required": true
      },
      {
        "key": "review_date",
        "label": "Fecha de revisión",
        "type": "date",
        "required": true
      },
      {
        "key": "policy_summary",
        "label": "Resumen y alcance",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "policy_date",
      "signed_by",
      "communication_date",
      "review_date",
      "policy_summary"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=2.1.1",
    "autoRule": null
  },
  {
    "code": "2.2.1",
    "title": "Objetivos del SG-SST",
    "group": "gestion_integral",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard221",
    "fields": [
      {
        "key": "objective",
        "label": "Objetivo",
        "type": "textarea",
        "required": true
      },
      {
        "key": "indicator",
        "label": "Indicador",
        "type": "text",
        "required": true
      },
      {
        "key": "target",
        "label": "Meta",
        "type": "text",
        "required": true
      },
      {
        "key": "period",
        "label": "Periodo",
        "type": "text",
        "required": true
      },
      {
        "key": "responsible",
        "label": "Responsable",
        "type": "text",
        "required": true
      }
    ],
    "requiredFields": [
      "objective",
      "indicator",
      "target",
      "period",
      "responsible"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=2.2.1",
    "autoRule": null
  },
  {
    "code": "2.3.1",
    "title": "Evaluación inicial del SG-SST",
    "group": "gestion_integral",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard231",
    "fields": [
      {
        "key": "assessment_date",
        "label": "Fecha de evaluación",
        "type": "date",
        "required": true
      },
      {
        "key": "scope",
        "label": "Alcance",
        "type": "textarea",
        "required": true
      },
      {
        "key": "findings",
        "label": "Hallazgos",
        "type": "textarea",
        "required": true
      },
      {
        "key": "action_plan",
        "label": "Plan de acción",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "assessment_date",
      "scope",
      "findings",
      "action_plan"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=2.3.1",
    "autoRule": null
  },
  {
    "code": "2.4.1",
    "title": "Plan Anual de Trabajo",
    "group": "gestion_integral",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard241",
    "fields": [
      {
        "key": "plan_year",
        "label": "Año",
        "type": "number",
        "required": false
      },
      {
        "key": "activities",
        "label": "Actividades",
        "type": "textarea",
        "required": true
      },
      {
        "key": "budget",
        "label": "Presupuesto",
        "type": "number",
        "required": false
      },
      {
        "key": "responsible",
        "label": "Responsable",
        "type": "text",
        "required": true
      },
      {
        "key": "approval_date",
        "label": "Fecha de aprobación",
        "type": "date",
        "required": true
      }
    ],
    "requiredFields": [
      "activities",
      "responsible",
      "approval_date"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=2.4.1",
    "autoRule": null
  },
  {
    "code": "2.5.1",
    "title": "Archivo y retención documental",
    "group": "gestion_integral",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard251",
    "fields": [
      {
        "key": "archive_location",
        "label": "Ubicación del archivo",
        "type": "text",
        "required": true
      },
      {
        "key": "retention_policy",
        "label": "Política de retención",
        "type": "textarea",
        "required": true
      },
      {
        "key": "responsible",
        "label": "Responsable",
        "type": "text",
        "required": true
      },
      {
        "key": "inventory_date",
        "label": "Fecha de inventario",
        "type": "date",
        "required": true
      }
    ],
    "requiredFields": [
      "archive_location",
      "retention_policy",
      "responsible",
      "inventory_date"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=2.5.1",
    "autoRule": null
  },
  {
    "code": "2.6.1",
    "title": "Rendición de cuentas",
    "group": "gestion_integral",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard261",
    "fields": [
      {
        "key": "report_date",
        "label": "Fecha del informe",
        "type": "date",
        "required": true
      },
      {
        "key": "audience",
        "label": "Audiencia",
        "type": "text",
        "required": true
      },
      {
        "key": "results",
        "label": "Resultados presentados",
        "type": "textarea",
        "required": true
      },
      {
        "key": "decisions",
        "label": "Decisiones",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "report_date",
      "audience",
      "results",
      "decisions"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=2.6.1",
    "autoRule": null
  },
  {
    "code": "2.7.1",
    "title": "Matriz legal",
    "group": "gestion_integral",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard271",
    "fields": [
      {
        "key": "matrix_date",
        "label": "Fecha de la matriz",
        "type": "date",
        "required": true
      },
      {
        "key": "legal_requirements",
        "label": "Requisitos legales aplicables",
        "type": "textarea",
        "required": true
      },
      {
        "key": "review_responsible",
        "label": "Responsable de revisión",
        "type": "text",
        "required": true
      },
      {
        "key": "last_review",
        "label": "Última revisión",
        "type": "date",
        "required": true
      }
    ],
    "requiredFields": [
      "matrix_date",
      "legal_requirements",
      "review_responsible",
      "last_review"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=2.7.1",
    "autoRule": null
  },
  {
    "code": "2.8.1",
    "title": "Mecanismos de comunicación y auto reporte",
    "group": "gestion_integral",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard281",
    "fields": [
      {
        "key": "channels",
        "label": "Canales de comunicación",
        "type": "textarea",
        "required": true
      },
      {
        "key": "auto_report",
        "label": "Mecanismo de auto reporte",
        "type": "textarea",
        "required": true
      },
      {
        "key": "communication_date",
        "label": "Fecha de comunicación",
        "type": "date",
        "required": true
      },
      {
        "key": "responsible",
        "label": "Responsable",
        "type": "text",
        "required": true
      }
    ],
    "requiredFields": [
      "channels",
      "auto_report",
      "communication_date",
      "responsible"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=2.8.1",
    "autoRule": null
  },
  {
    "code": "2.9.1",
    "title": "Identificación y evaluación para adquisición de bienes y servicios",
    "group": "gestion_integral",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard291",
    "fields": [
      {
        "key": "procedure_date",
        "label": "Fecha del procedimiento",
        "type": "date",
        "required": true
      },
      {
        "key": "criteria",
        "label": "Criterios de SST para compras",
        "type": "textarea",
        "required": true
      },
      {
        "key": "evaluation_examples",
        "label": "Ejemplos de evaluación",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "procedure_date",
      "criteria",
      "evaluation_examples"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=2.9.1",
    "autoRule": null
  },
  {
    "code": "2.10.1",
    "title": "Evaluación y selección de proveedores y contratistas",
    "group": "gestion_integral",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard2101",
    "fields": [
      {
        "key": "evaluation_date",
        "label": "Fecha de evaluación",
        "type": "date",
        "required": true
      },
      {
        "key": "criteria",
        "label": "Criterios de evaluación",
        "type": "textarea",
        "required": true
      },
      {
        "key": "providers_evaluated",
        "label": "Proveedores evaluados",
        "type": "number",
        "required": false
      },
      {
        "key": "results",
        "label": "Resultados",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "evaluation_date",
      "criteria",
      "results"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=2.10.1",
    "autoRule": null
  },
  {
    "code": "2.11.1",
    "title": "Gestión del cambio",
    "group": "gestion_integral",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard2111",
    "fields": [
      {
        "key": "change_description",
        "label": "Descripción del cambio",
        "type": "textarea",
        "required": true
      },
      {
        "key": "change_date",
        "label": "Fecha",
        "type": "date",
        "required": true
      },
      {
        "key": "risk_impact",
        "label": "Impacto en SST",
        "type": "textarea",
        "required": true
      },
      {
        "key": "actions",
        "label": "Acciones",
        "type": "textarea",
        "required": true
      },
      {
        "key": "approved_by",
        "label": "Aprobado por",
        "type": "text",
        "required": true
      }
    ],
    "requiredFields": [
      "change_description",
      "change_date",
      "risk_impact",
      "actions",
      "approved_by"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=2.11.1",
    "autoRule": null
  },
  {
    "code": "3.1.1",
    "title": "Descripción sociodemográfica y diagnóstico de condiciones de salud",
    "group": "salud",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard311",
    "fields": [
      {
        "key": "diagnosis_year",
        "label": "Año del diagnóstico",
        "type": "number",
        "required": false
      },
      {
        "key": "population",
        "label": "Población evaluada",
        "type": "number",
        "required": false
      },
      {
        "key": "variables",
        "label": "Variables analizadas",
        "type": "textarea",
        "required": true
      },
      {
        "key": "findings",
        "label": "Hallazgos",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "variables",
      "findings"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.1.1",
    "autoRule": null
  },
  {
    "code": "3.1.2",
    "title": "Actividades de medicina del trabajo y promoción de la salud",
    "group": "salud",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard312",
    "fields": [
      {
        "key": "program_year",
        "label": "Año",
        "type": "number",
        "required": false
      },
      {
        "key": "activities",
        "label": "Actividades",
        "type": "textarea",
        "required": true
      },
      {
        "key": "participants",
        "label": "Participantes",
        "type": "number",
        "required": false
      },
      {
        "key": "responsible",
        "label": "Responsable",
        "type": "text",
        "required": true
      }
    ],
    "requiredFields": [
      "activities",
      "responsible"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.1.2",
    "autoRule": null
  },
  {
    "code": "3.1.3",
    "title": "Información al médico de los perfiles de cargo",
    "group": "salud",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard313",
    "fields": [
      {
        "key": "profiles_shared",
        "label": "Perfiles enviados",
        "type": "number",
        "required": false
      },
      {
        "key": "medical_provider",
        "label": "Médico o IPS",
        "type": "text",
        "required": true
      },
      {
        "key": "shared_date",
        "label": "Fecha de envío",
        "type": "date",
        "required": true
      },
      {
        "key": "observations",
        "label": "Observaciones",
        "type": "textarea",
        "required": false
      }
    ],
    "requiredFields": [
      "medical_provider",
      "shared_date"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.1.3",
    "autoRule": null
  },
  {
    "code": "3.1.4",
    "title": "Evaluaciones médicas ocupacionales",
    "group": "salud",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard314",
    "fields": [
      {
        "key": "exam_year",
        "label": "Año",
        "type": "number",
        "required": false
      },
      {
        "key": "workers_evaluated",
        "label": "Trabajadores evaluados",
        "type": "number",
        "required": false
      },
      {
        "key": "aptitude_results",
        "label": "Conceptos de aptitud",
        "type": "textarea",
        "required": true
      },
      {
        "key": "next_exams",
        "label": "Próximos exámenes",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "aptitude_results",
      "next_exams"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.1.4",
    "autoRule": null
  },
  {
    "code": "3.1.5",
    "title": "Custodia de historias clínicas",
    "group": "salud",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard315",
    "fields": [
      {
        "key": "custodian",
        "label": "Custodio",
        "type": "text",
        "required": true
      },
      {
        "key": "agreement_date",
        "label": "Fecha del acuerdo",
        "type": "date",
        "required": true
      },
      {
        "key": "storage_location",
        "label": "Ubicación",
        "type": "text",
        "required": true
      },
      {
        "key": "access_policy",
        "label": "Política de acceso",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "custodian",
      "agreement_date",
      "storage_location",
      "access_policy"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.1.5",
    "autoRule": null
  },
  {
    "code": "3.1.6",
    "title": "Restricciones y recomendaciones médico-laborales",
    "group": "salud",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard316",
    "fields": [
      {
        "key": "recommendations_count",
        "label": "Recomendaciones emitidas",
        "type": "number",
        "required": false
      },
      {
        "key": "implemented_count",
        "label": "Recomendaciones implementadas",
        "type": "number",
        "required": false
      },
      {
        "key": "actions",
        "label": "Acciones implementadas",
        "type": "textarea",
        "required": true
      },
      {
        "key": "verification_date",
        "label": "Fecha de verificación",
        "type": "date",
        "required": true
      }
    ],
    "requiredFields": [
      "actions",
      "verification_date"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.1.6",
    "autoRule": null
  },
  {
    "code": "3.1.7",
    "title": "Estilos de vida y entornos saludables",
    "group": "salud",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard317",
    "fields": [
      {
        "key": "program_year",
        "label": "Año",
        "type": "number",
        "required": false
      },
      {
        "key": "activities",
        "label": "Actividades",
        "type": "textarea",
        "required": true
      },
      {
        "key": "participants",
        "label": "Participantes",
        "type": "number",
        "required": false
      },
      {
        "key": "topics",
        "label": "Temas",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "activities",
      "topics"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.1.7",
    "autoRule": null
  },
  {
    "code": "3.1.8",
    "title": "Agua potable, servicios sanitarios y disposición de basuras",
    "group": "salud",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard318",
    "fields": [
      {
        "key": "inspection_date",
        "label": "Fecha de inspección",
        "type": "date",
        "required": true
      },
      {
        "key": "water_supply",
        "label": "Agua potable",
        "type": "select",
        "required": true,
        "options": [
          "Cumple",
          "Parcial",
          "No cumple"
        ]
      },
      {
        "key": "sanitary_services",
        "label": "Servicios sanitarios",
        "type": "select",
        "required": true,
        "options": [
          "Cumple",
          "Parcial",
          "No cumple"
        ]
      },
      {
        "key": "waste_disposal",
        "label": "Disposición de basuras",
        "type": "select",
        "required": true,
        "options": [
          "Cumple",
          "Parcial",
          "No cumple"
        ]
      },
      {
        "key": "findings",
        "label": "Hallazgos",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "inspection_date",
      "water_supply",
      "sanitary_services",
      "waste_disposal",
      "findings"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.1.8",
    "autoRule": null
  },
  {
    "code": "3.1.9",
    "title": "Eliminación de residuos sólidos, líquidos o gaseosos",
    "group": "salud",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard319",
    "fields": [
      {
        "key": "waste_types",
        "label": "Tipos de residuos",
        "type": "textarea",
        "required": true
      },
      {
        "key": "manager",
        "label": "Gestor",
        "type": "text",
        "required": true
      },
      {
        "key": "manifest_number",
        "label": "Número de manifiesto",
        "type": "text",
        "required": true
      },
      {
        "key": "disposal_date",
        "label": "Fecha de disposición",
        "type": "date",
        "required": true
      },
      {
        "key": "evidence",
        "label": "Evidencia",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "waste_types",
      "manager",
      "manifest_number",
      "disposal_date",
      "evidence"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.1.9",
    "autoRule": null
  },
  {
    "code": "3.2.1",
    "title": "Reporte de accidentes de trabajo y enfermedades laborales",
    "group": "salud",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard321",
    "fields": [
      {
        "key": "event_date",
        "label": "Fecha del evento",
        "type": "date",
        "required": true
      },
      {
        "key": "event_type",
        "label": "Tipo",
        "type": "select",
        "required": true,
        "options": [
          "AT",
          "EL",
          "Incidente"
        ]
      },
      {
        "key": "worker",
        "label": "Trabajador",
        "type": "text",
        "required": true
      },
      {
        "key": "report_date",
        "label": "Fecha de reporte",
        "type": "date",
        "required": true
      },
      {
        "key": "arl_report_number",
        "label": "Número de reporte ARL",
        "type": "text",
        "required": true
      }
    ],
    "requiredFields": [
      "event_date",
      "event_type",
      "worker",
      "report_date",
      "arl_report_number"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.2.1",
    "autoRule": null
  },
  {
    "code": "3.2.2",
    "title": "Investigación de incidentes, accidentes y enfermedades laborales",
    "group": "salud",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard322",
    "fields": [
      {
        "key": "investigation_date",
        "label": "Fecha de investigación",
        "type": "date",
        "required": true
      },
      {
        "key": "event_description",
        "label": "Descripción del evento",
        "type": "textarea",
        "required": true
      },
      {
        "key": "causes",
        "label": "Causas",
        "type": "textarea",
        "required": true
      },
      {
        "key": "actions",
        "label": "Acciones",
        "type": "textarea",
        "required": true
      },
      {
        "key": "copasst_participation",
        "label": "Participación COPASST",
        "type": "select",
        "required": true,
        "options": [
          "Sí",
          "No",
          "Parcial"
        ]
      }
    ],
    "requiredFields": [
      "investigation_date",
      "event_description",
      "causes",
      "actions",
      "copasst_participation"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.2.2",
    "autoRule": null
  },
  {
    "code": "3.2.3",
    "title": "Registro y análisis estadístico de AT/EL",
    "group": "salud",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard323",
    "fields": [
      {
        "key": "year",
        "label": "Año",
        "type": "number",
        "required": false
      },
      {
        "key": "total_events",
        "label": "Total de eventos",
        "type": "number",
        "required": false
      },
      {
        "key": "analysis",
        "label": "Análisis",
        "type": "textarea",
        "required": true
      },
      {
        "key": "conclusions",
        "label": "Conclusiones",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "analysis",
      "conclusions"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.2.3",
    "autoRule": null
  },
  {
    "code": "3.3.1",
    "title": "Medición de la frecuencia de accidentalidad",
    "group": "salud",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard331",
    "fields": [
      {
        "key": "period",
        "label": "Periodo",
        "type": "text",
        "required": true
      },
      {
        "key": "formula",
        "label": "Fórmula",
        "type": "text",
        "required": true
      },
      {
        "key": "numerator",
        "label": "Numerador",
        "type": "number",
        "required": false
      },
      {
        "key": "denominator",
        "label": "Denominador",
        "type": "number",
        "required": false
      },
      {
        "key": "result",
        "label": "Resultado",
        "type": "number",
        "required": false
      },
      {
        "key": "analysis",
        "label": "Análisis",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "period",
      "formula",
      "analysis"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.3.1",
    "autoRule": null
  },
  {
    "code": "3.3.2",
    "title": "Medición de la severidad de accidentalidad",
    "group": "salud",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard332",
    "fields": [
      {
        "key": "period",
        "label": "Periodo",
        "type": "text",
        "required": true
      },
      {
        "key": "formula",
        "label": "Fórmula",
        "type": "text",
        "required": true
      },
      {
        "key": "numerator",
        "label": "Numerador",
        "type": "number",
        "required": false
      },
      {
        "key": "denominator",
        "label": "Denominador",
        "type": "number",
        "required": false
      },
      {
        "key": "result",
        "label": "Resultado",
        "type": "number",
        "required": false
      },
      {
        "key": "analysis",
        "label": "Análisis",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "period",
      "formula",
      "analysis"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.3.2",
    "autoRule": null
  },
  {
    "code": "3.3.3",
    "title": "Medición de la mortalidad por accidentes de trabajo",
    "group": "salud",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard333",
    "fields": [
      {
        "key": "period",
        "label": "Periodo",
        "type": "text",
        "required": true
      },
      {
        "key": "formula",
        "label": "Fórmula",
        "type": "text",
        "required": true
      },
      {
        "key": "numerator",
        "label": "Numerador",
        "type": "number",
        "required": false
      },
      {
        "key": "denominator",
        "label": "Denominador",
        "type": "number",
        "required": false
      },
      {
        "key": "result",
        "label": "Resultado",
        "type": "number",
        "required": false
      },
      {
        "key": "analysis",
        "label": "Análisis",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "period",
      "formula",
      "analysis"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.3.3",
    "autoRule": null
  },
  {
    "code": "3.3.4",
    "title": "Medición de la prevalencia de enfermedad laboral",
    "group": "salud",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard334",
    "fields": [
      {
        "key": "period",
        "label": "Periodo",
        "type": "text",
        "required": true
      },
      {
        "key": "formula",
        "label": "Fórmula",
        "type": "text",
        "required": true
      },
      {
        "key": "numerator",
        "label": "Numerador",
        "type": "number",
        "required": false
      },
      {
        "key": "denominator",
        "label": "Denominador",
        "type": "number",
        "required": false
      },
      {
        "key": "result",
        "label": "Resultado",
        "type": "number",
        "required": false
      },
      {
        "key": "analysis",
        "label": "Análisis",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "period",
      "formula",
      "analysis"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.3.4",
    "autoRule": null
  },
  {
    "code": "3.3.5",
    "title": "Medición de la incidencia de enfermedad laboral",
    "group": "salud",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard335",
    "fields": [
      {
        "key": "period",
        "label": "Periodo",
        "type": "text",
        "required": true
      },
      {
        "key": "formula",
        "label": "Fórmula",
        "type": "text",
        "required": true
      },
      {
        "key": "numerator",
        "label": "Numerador",
        "type": "number",
        "required": false
      },
      {
        "key": "denominator",
        "label": "Denominador",
        "type": "number",
        "required": false
      },
      {
        "key": "result",
        "label": "Resultado",
        "type": "number",
        "required": false
      },
      {
        "key": "analysis",
        "label": "Análisis",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "period",
      "formula",
      "analysis"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.3.5",
    "autoRule": null
  },
  {
    "code": "3.3.6",
    "title": "Medición del ausentismo por causa médica",
    "group": "salud",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard336",
    "fields": [
      {
        "key": "period",
        "label": "Periodo",
        "type": "text",
        "required": true
      },
      {
        "key": "lost_days",
        "label": "Días perdidos",
        "type": "number",
        "required": false
      },
      {
        "key": "worked_days",
        "label": "Días trabajados",
        "type": "number",
        "required": false
      },
      {
        "key": "result",
        "label": "Resultado",
        "type": "number",
        "required": false
      },
      {
        "key": "analysis",
        "label": "Análisis",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "period",
      "analysis"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=3.3.6",
    "autoRule": null
  },
  {
    "code": "4.1.1",
    "title": "Metodología de identificación de peligros y valoración de riesgos",
    "group": "peligros",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard411",
    "fields": [
      {
        "key": "methodology",
        "label": "Metodología",
        "type": "textarea",
        "required": true
      },
      {
        "key": "scope",
        "label": "Alcance",
        "type": "textarea",
        "required": true
      },
      {
        "key": "approval_date",
        "label": "Fecha de aprobación",
        "type": "date",
        "required": true
      },
      {
        "key": "responsible",
        "label": "Responsable",
        "type": "text",
        "required": true
      }
    ],
    "requiredFields": [
      "methodology",
      "scope",
      "approval_date",
      "responsible"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=4.1.1",
    "autoRule": null
  },
  {
    "code": "4.1.2",
    "title": "Identificación de peligros con participación de todos los niveles",
    "group": "peligros",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard412",
    "fields": [
      {
        "key": "matrix_date",
        "label": "Fecha de la matriz",
        "type": "date",
        "required": true
      },
      {
        "key": "participants",
        "label": "Participantes",
        "type": "textarea",
        "required": true
      },
      {
        "key": "areas_covered",
        "label": "Áreas cubiertas",
        "type": "number",
        "required": false
      },
      {
        "key": "update_date",
        "label": "Fecha de actualización",
        "type": "date",
        "required": true
      },
      {
        "key": "findings",
        "label": "Hallazgos",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "matrix_date",
      "participants",
      "update_date",
      "findings"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=4.1.2",
    "autoRule": null
  },
  {
    "code": "4.1.3",
    "title": "Identificación de sustancias carcinógenas o de toxicidad aguda",
    "group": "peligros",
    "phase": 4,
    "workspaceType": "record",
    "componentKey": "Standard413",
    "fields": [
      {
        "key": "substances",
        "label": "Sustancias carcinógenas o tóxicas",
        "type": "textarea",
        "required": true
      },
      {
        "key": "iarc_group",
        "label": "Grupo IARC o toxicidad",
        "type": "text",
        "required": true
      },
      {
        "key": "controls",
        "label": "Controles",
        "type": "textarea",
        "required": true
      },
      {
        "key": "inventory_date",
        "label": "Fecha de inventario",
        "type": "date",
        "required": true
      }
    ],
    "requiredFields": [
      "substances",
      "iarc_group",
      "controls",
      "inventory_date"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=4.1.3",
    "autoRule": null
  },
  {
    "code": "4.1.4",
    "title": "Mediciones ambientales, químicas, físicas y biológicas",
    "group": "peligros",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard414",
    "fields": [
      {
        "key": "measurement_types",
        "label": "Tipos de medición",
        "type": "textarea",
        "required": true
      },
      {
        "key": "provider",
        "label": "Proveedor",
        "type": "text",
        "required": true
      },
      {
        "key": "measurement_date",
        "label": "Fecha de medición",
        "type": "date",
        "required": true
      },
      {
        "key": "results",
        "label": "Resultados",
        "type": "textarea",
        "required": true
      },
      {
        "key": "copasst_shared",
        "label": "Remitido al COPASST",
        "type": "select",
        "required": true,
        "options": [
          "Sí",
          "No",
          "Parcial"
        ]
      }
    ],
    "requiredFields": [
      "measurement_types",
      "provider",
      "measurement_date",
      "results",
      "copasst_shared"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=4.1.4",
    "autoRule": null
  },
  {
    "code": "4.2.1",
    "title": "Implementación de medidas de prevención y control",
    "group": "peligros",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard421",
    "fields": [
      {
        "key": "controls",
        "label": "Medidas implementadas",
        "type": "textarea",
        "required": true
      },
      {
        "key": "hierarchy",
        "label": "Jerarquía aplicada",
        "type": "textarea",
        "required": true
      },
      {
        "key": "implementation_date",
        "label": "Fecha de implementación",
        "type": "date",
        "required": true
      },
      {
        "key": "verification",
        "label": "Verificación",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "controls",
      "hierarchy",
      "implementation_date",
      "verification"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=4.2.1",
    "autoRule": null
  },
  {
    "code": "4.2.2",
    "title": "Verificación de medidas por parte de los trabajadores",
    "group": "peligros",
    "phase": 4,
    "workspaceType": "record",
    "componentKey": "Standard422",
    "fields": [
      {
        "key": "verification_date",
        "label": "Fecha de verificación",
        "type": "date",
        "required": true
      },
      {
        "key": "workers_participating",
        "label": "Trabajadores participantes",
        "type": "number",
        "required": false
      },
      {
        "key": "findings",
        "label": "Hallazgos",
        "type": "textarea",
        "required": true
      },
      {
        "key": "actions",
        "label": "Acciones",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "verification_date",
      "findings",
      "actions"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=4.2.2",
    "autoRule": null
  },
  {
    "code": "4.2.3",
    "title": "Procedimientos, instructivos, fichas y protocolos",
    "group": "peligros",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard423",
    "fields": [
      {
        "key": "document_type",
        "label": "Tipo",
        "type": "select",
        "required": true,
        "options": [
          "Procedimiento",
          "Instructivo",
          "Ficha",
          "Protocolo"
        ]
      },
      {
        "key": "document_code",
        "label": "Código",
        "type": "text",
        "required": true
      },
      {
        "key": "version",
        "label": "Versión",
        "type": "text",
        "required": true
      },
      {
        "key": "approval_date",
        "label": "Fecha de aprobación",
        "type": "date",
        "required": true
      },
      {
        "key": "delivery_date",
        "label": "Fecha de entrega",
        "type": "date",
        "required": true
      }
    ],
    "requiredFields": [
      "document_type",
      "document_code",
      "version",
      "approval_date",
      "delivery_date"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=4.2.3",
    "autoRule": null
  },
  {
    "code": "4.2.4",
    "title": "Inspecciones sistemáticas a instalaciones, maquinaria o equipos",
    "group": "peligros",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard424",
    "fields": [
      {
        "key": "inspection_date",
        "label": "Fecha de inspección",
        "type": "date",
        "required": true
      },
      {
        "key": "area_equipment",
        "label": "Área, máquina o equipo",
        "type": "text",
        "required": true
      },
      {
        "key": "checklist",
        "label": "Lista de verificación",
        "type": "textarea",
        "required": true
      },
      {
        "key": "findings",
        "label": "Hallazgos",
        "type": "textarea",
        "required": true
      },
      {
        "key": "actions",
        "label": "Acciones",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "inspection_date",
      "area_equipment",
      "checklist",
      "findings",
      "actions"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=4.2.4",
    "autoRule": null
  },
  {
    "code": "4.2.5",
    "title": "Mantenimiento periódico de instalaciones, equipos, máquinas y herramientas",
    "group": "peligros",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard425",
    "fields": [
      {
        "key": "equipment",
        "label": "Equipo o instalación",
        "type": "text",
        "required": true
      },
      {
        "key": "maintenance_date",
        "label": "Fecha de mantenimiento",
        "type": "date",
        "required": true
      },
      {
        "key": "provider",
        "label": "Proveedor",
        "type": "text",
        "required": true
      },
      {
        "key": "activities",
        "label": "Actividades",
        "type": "textarea",
        "required": true
      },
      {
        "key": "next_date",
        "label": "Próximo mantenimiento",
        "type": "date",
        "required": true
      }
    ],
    "requiredFields": [
      "equipment",
      "maintenance_date",
      "provider",
      "activities",
      "next_date"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=4.2.5",
    "autoRule": null
  },
  {
    "code": "4.2.6",
    "title": "Entrega de EPP y verificación con contratistas",
    "group": "peligros",
    "phase": 2,
    "workspaceType": "record",
    "componentKey": "Standard426",
    "fields": [
      {
        "key": "deliveries",
        "label": "Entregas realizadas",
        "type": "number",
        "required": false
      },
      {
        "key": "workers",
        "label": "Trabajadores cubiertos",
        "type": "number",
        "required": false
      },
      {
        "key": "contractors",
        "label": "Contratistas verificados",
        "type": "number",
        "required": false
      },
      {
        "key": "verification_date",
        "label": "Fecha de verificación",
        "type": "date",
        "required": true
      },
      {
        "key": "observations",
        "label": "Observaciones",
        "type": "textarea",
        "required": false
      }
    ],
    "requiredFields": [
      "verification_date"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=4.2.6",
    "autoRule": null
  },
  {
    "code": "5.1.1",
    "title": "Plan de prevención, preparación y respuesta ante emergencias",
    "group": "amenazas",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard511",
    "fields": [
      {
        "key": "plan_date",
        "label": "Fecha del plan",
        "type": "date",
        "required": true
      },
      {
        "key": "threats",
        "label": "Amenazas identificadas",
        "type": "textarea",
        "required": true
      },
      {
        "key": "vulnerability",
        "label": "Análisis de vulnerabilidad",
        "type": "textarea",
        "required": true
      },
      {
        "key": "drills",
        "label": "Simulacros realizados",
        "type": "number",
        "required": false
      },
      {
        "key": "last_drill_date",
        "label": "Último simulacro",
        "type": "date",
        "required": true
      },
      {
        "key": "review_date",
        "label": "Fecha de revisión",
        "type": "date",
        "required": true
      }
    ],
    "requiredFields": [
      "plan_date",
      "threats",
      "vulnerability",
      "last_drill_date",
      "review_date"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=5.1.1",
    "autoRule": null
  },
  {
    "code": "5.1.2",
    "title": "Brigada de prevención, preparación y respuesta ante emergencias",
    "group": "amenazas",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard512",
    "fields": [
      {
        "key": "brigade_members",
        "label": "Integrantes de la brigada",
        "type": "number",
        "required": false
      },
      {
        "key": "training_date",
        "label": "Fecha de capacitación",
        "type": "date",
        "required": true
      },
      {
        "key": "equipment",
        "label": "Dotación",
        "type": "textarea",
        "required": true
      },
      {
        "key": "last_drill_date",
        "label": "Último simulacro",
        "type": "date",
        "required": true
      }
    ],
    "requiredFields": [
      "training_date",
      "equipment",
      "last_drill_date"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=5.1.2",
    "autoRule": null
  },
  {
    "code": "6.1.1",
    "title": "Definición de indicadores del SG-SST",
    "group": "verificacion",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard611",
    "fields": [
      {
        "key": "indicators",
        "label": "Indicadores definidos",
        "type": "textarea",
        "required": true
      },
      {
        "key": "targets",
        "label": "Metas",
        "type": "textarea",
        "required": true
      },
      {
        "key": "period",
        "label": "Periodo",
        "type": "text",
        "required": true
      },
      {
        "key": "responsible",
        "label": "Responsable",
        "type": "text",
        "required": true
      }
    ],
    "requiredFields": [
      "indicators",
      "targets",
      "period",
      "responsible"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=6.1.1",
    "autoRule": null
  },
  {
    "code": "6.1.2",
    "title": "Auditoría anual del SG-SST",
    "group": "verificacion",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard612",
    "fields": [
      {
        "key": "audit_date",
        "label": "Fecha de auditoría",
        "type": "date",
        "required": true
      },
      {
        "key": "scope",
        "label": "Alcance",
        "type": "textarea",
        "required": true
      },
      {
        "key": "auditor",
        "label": "Auditor",
        "type": "text",
        "required": true
      },
      {
        "key": "findings",
        "label": "Hallazgos",
        "type": "textarea",
        "required": true
      },
      {
        "key": "report_date",
        "label": "Fecha del informe",
        "type": "date",
        "required": true
      }
    ],
    "requiredFields": [
      "audit_date",
      "scope",
      "auditor",
      "findings",
      "report_date"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=6.1.2",
    "autoRule": null
  },
  {
    "code": "6.1.3",
    "title": "Revisión por la alta dirección",
    "group": "verificacion",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard613",
    "fields": [
      {
        "key": "review_date",
        "label": "Fecha de revisión",
        "type": "date",
        "required": true
      },
      {
        "key": "participants",
        "label": "Participantes",
        "type": "textarea",
        "required": true
      },
      {
        "key": "inputs",
        "label": "Entradas revisadas",
        "type": "textarea",
        "required": true
      },
      {
        "key": "decisions",
        "label": "Decisiones",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "review_date",
      "participants",
      "inputs",
      "decisions"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=6.1.3",
    "autoRule": null
  },
  {
    "code": "6.1.4",
    "title": "Planificación de auditorías con el COPASST",
    "group": "verificacion",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard614",
    "fields": [
      {
        "key": "communication_date",
        "label": "Fecha de comunicación",
        "type": "date",
        "required": true
      },
      {
        "key": "copasst_participants",
        "label": "Participantes del COPASST",
        "type": "textarea",
        "required": true
      },
      {
        "key": "topics",
        "label": "Temas",
        "type": "textarea",
        "required": true
      },
      {
        "key": "evidence",
        "label": "Evidencia",
        "type": "text",
        "required": true
      }
    ],
    "requiredFields": [
      "communication_date",
      "copasst_participants",
      "topics",
      "evidence"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=6.1.4",
    "autoRule": null
  },
  {
    "code": "7.1.1",
    "title": "Acciones preventivas y correctivas",
    "group": "mejoramiento",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard711",
    "fields": [
      {
        "key": "action",
        "label": "Acción",
        "type": "textarea",
        "required": true
      },
      {
        "key": "cause",
        "label": "Causa",
        "type": "textarea",
        "required": true
      },
      {
        "key": "responsible",
        "label": "Responsable",
        "type": "text",
        "required": true
      },
      {
        "key": "due_date",
        "label": "Fecha compromiso",
        "type": "date",
        "required": true
      },
      {
        "key": "status",
        "label": "Estado",
        "type": "select",
        "required": true,
        "options": [
          "Pendiente",
          "En ejecución",
          "Cerrada"
        ]
      },
      {
        "key": "effectiveness",
        "label": "Verificación de eficacia",
        "type": "textarea",
        "required": false
      }
    ],
    "requiredFields": [
      "action",
      "cause",
      "responsible",
      "due_date",
      "status"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=7.1.1",
    "autoRule": null
  },
  {
    "code": "7.1.2",
    "title": "Acciones de mejora por revisión de la alta dirección",
    "group": "mejoramiento",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard712",
    "fields": [
      {
        "key": "action",
        "label": "Acción",
        "type": "textarea",
        "required": true
      },
      {
        "key": "origin",
        "label": "Origen",
        "type": "text",
        "required": true
      },
      {
        "key": "responsible",
        "label": "Responsable",
        "type": "text",
        "required": true
      },
      {
        "key": "due_date",
        "label": "Fecha compromiso",
        "type": "date",
        "required": true
      },
      {
        "key": "verification",
        "label": "Verificación",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "action",
      "origin",
      "responsible",
      "due_date",
      "verification"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=7.1.2",
    "autoRule": null
  },
  {
    "code": "7.1.3",
    "title": "Acciones de mejora por investigaciones de AT/EL",
    "group": "mejoramiento",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard713",
    "fields": [
      {
        "key": "action",
        "label": "Acción",
        "type": "textarea",
        "required": true
      },
      {
        "key": "event",
        "label": "Evento de origen",
        "type": "text",
        "required": true
      },
      {
        "key": "responsible",
        "label": "Responsable",
        "type": "text",
        "required": true
      },
      {
        "key": "due_date",
        "label": "Fecha compromiso",
        "type": "date",
        "required": true
      },
      {
        "key": "verification",
        "label": "Verificación",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "action",
      "event",
      "responsible",
      "due_date",
      "verification"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=7.1.3",
    "autoRule": null
  },
  {
    "code": "7.1.4",
    "title": "Plan de mejoramiento",
    "group": "mejoramiento",
    "phase": 3,
    "workspaceType": "record",
    "componentKey": "Standard714",
    "fields": [
      {
        "key": "action",
        "label": "Acción",
        "type": "textarea",
        "required": true
      },
      {
        "key": "requirement",
        "label": "Requerimiento",
        "type": "text",
        "required": true
      },
      {
        "key": "authority",
        "label": "Autoridad",
        "type": "text",
        "required": true
      },
      {
        "key": "due_date",
        "label": "Fecha compromiso",
        "type": "date",
        "required": true
      },
      {
        "key": "status",
        "label": "Estado",
        "type": "select",
        "required": true,
        "options": [
          "Pendiente",
          "En ejecución",
          "Cerrada"
        ]
      },
      {
        "key": "evidence",
        "label": "Evidencia",
        "type": "textarea",
        "required": true
      }
    ],
    "requiredFields": [
      "action",
      "requirement",
      "authority",
      "due_date",
      "status",
      "evidence"
    ],
    "evidenceKind": "standard_record",
    "modulePath": "/app/sst?seccion=estandares&estandar=7.1.4",
    "autoRule": null
  }
];

export const STANDARD_BY_CODE = new Map(
  STANDARD_DEFINITIONS.map((definition) => [definition.code, definition]),
);
