import type {
  SstSelfAssessmentCycle,
  SstSelfAssessmentItem,
  SstSelfAssessmentItemStatus,
} from '../../api/tenantApi';
import { STANDARD_DEFINITIONS } from './standardDefinitions.generated';

export type SstDomainIconName =
  | 'direction'
  | 'risks'
  | 'people'
  | 'health'
  | 'operations'
  | 'emergency'
  | 'compliance'
  | 'improvement';

export interface SstDomainLink {
  to: string;
  label: string;
}

export interface SstDomain {
  id: string;
  title: string;
  description: string;
  icon: SstDomainIconName;
  links: SstDomainLink[];
  standards: string[];
}

export const SST_DOMAINS: SstDomain[] = [
  {
    id: 'direction',
    title: 'Dirección y gobierno',
    description:
      'Política, objetivos, responsabilidades, recursos, plan anual y rendición de cuentas.',
    icon: 'direction',
    links: [
      {
        to: '/app/sst?seccion=estandares&estandar=2.6.1&tab=registro',
        label: 'Rendición de cuentas',
      },
      { to: '/app/sst/comunicacion?vista=casos', label: 'Casos por áreas' },
      {
        to: '/app/sst/direccion?seccion=actividad-economica',
        label: 'Actividad económica',
      },
    ],
    standards: [
      '1.1.1',
      '1.1.2',
      '1.1.3',
      '1.1.4',
      '1.1.5',
      '2.1.1',
      '2.2.1',
      '2.4.1',
      '2.6.1',
      '2.11.1',
    ],
  },
  {
    id: 'risks',
    title: 'Riesgos y controles',
    description:
      'Identificación de peligros, valoración GTC 45, controles, mediciones y matrices propias.',
    icon: 'risks',
    links: [
      { to: '/app/sst/riesgos', label: 'Matriz GTC 45' },
      { to: '/app/sst/riesgos?seccion=matrices', label: 'Matrices flexibles' },
      { to: '/app/sst/riesgos?seccion=higiene', label: 'Higiene ocupacional' },
    ],
    standards: ['4.1.1', '4.1.2', '4.1.3', '4.1.4', '4.2.1', '4.2.2'],
  },
  {
    id: 'people',
    title: 'Personas y cultura',
    description:
      'Inducción, reinducción, capacitación, comités, participación y comunicación.',
    icon: 'people',
    links: [
      {
        to: '/app/sst/personas/induccion',
        label: 'Inducción y reinducción',
      },
      { to: '/app/comites', label: 'Comités y elecciones' },
      {
        to: '/app/sst?seccion=estandares&estandar=1.2.1&tab=registro',
        label: 'Programa de capacitación',
      },
      { to: '/app/sst/comunicacion?vista=casos', label: 'Casos por áreas' },
    ],
    standards: [
      '1.1.6',
      '1.1.7',
      '1.1.8',
      '1.2.1',
      '1.2.2',
      '1.2.3',
      '2.8.1',
    ],
  },
  {
    id: 'health',
    title: 'Salud ocupacional',
    description:
      'Caracterización, profesiograma, exámenes médicos, restricciones y reubicación laboral.',
    icon: 'health',
    links: [
      {
        to: '/app/sst/salud?seccion=sociodemografico',
        label: 'Perfil sociodemográfico',
      },
      { to: '/app/sst/salud?seccion=profesiograma', label: 'Profesiograma' },
      {
        to: '/app/sst/salud?seccion=emo',
        label: 'EMO y evaluaciones médicas',
      },
      {
        to: '/app/sst?seccion=mediciones',
        label: 'Indicadores 3.3 (resultados)',
      },
      { to: '/app/sst/salud?seccion=sve', label: 'SVE · Vigilancia epidemiológica' },
      { to: '/app/sst/salud?seccion=reubicaciones', label: 'Reubicación laboral' },
    ],
    standards: [
      '3.1.1',
      '3.1.2',
      '3.1.3',
      '3.1.4',
      '3.1.5',
      '3.1.6',
      '3.1.7',
      '3.1.8',
      '3.1.9',
      '3.2.1',
      '3.2.2',
      '3.2.3',
      '3.3.1',
      '3.3.2',
      '3.3.3',
      '3.3.4',
      '3.3.5',
      '3.3.6',
    ],
  },
  {
    id: 'operations',
    title: 'Operación y contratistas',
    description:
      'EPP, inventario, entregas, inspecciones, mantenimiento y control operacional.',
    icon: 'operations',
    links: [
      { to: '/app/sst/operacion/epp', label: 'EPP' },
      { to: '/app/sst/operacion/epp?tab=deliver', label: 'Entrega de EPP' },
    ],
    standards: ['2.9.1', '2.10.1', '4.2.3', '4.2.4', '4.2.5', '4.2.6'],
  },
  {
    id: 'emergency',
    title: 'Emergencias',
    description:
      'Plan de prevención, preparación y respuesta, brigada y simulacros.',
    icon: 'emergency',
    links: [
      { to: '/app/sst/emergencias', label: 'Plan de emergencias' },
      {
        to: '/app/sst?seccion=estandares&estandar=5.1.2&tab=registro',
        label: 'Brigada de emergencias',
      },
    ],
    standards: ['5.1.1', '5.1.2'],
  },
  {
    id: 'compliance',
    title: 'Cumplimiento y auditoría',
    description:
      'Matriz legal, archivo, autoevaluación, estándares 0312, evidencias y auditoría del Ministerio.',
    icon: 'compliance',
    links: [
      { to: '/app/sst?seccion=mapa', label: 'Mapa PHVA' },
      { to: '/app/sst?seccion=auditoria', label: 'Auditoría Ministerio' },
    ],
    standards: ['2.3.1', '2.5.1', '2.7.1', '6.1.1', '6.1.2', '6.1.4'],
  },
  {
    id: 'improvement',
    title: 'Mejora',
    description:
      'Acciones preventivas, correctivas, planes de mejora y revisión por la dirección.',
    icon: 'improvement',
    links: [
      { to: '/app/sst/mejora', label: 'Planes y mejora' },
      {
        to: '/app/sst?seccion=estandares&estandar=7.1.4&tab=registro',
        label: 'Plan de mejoramiento',
      },
      {
        to: '/app/sst?seccion=estandares&estandar=6.1.3&tab=registro',
        label: 'Revisión por la dirección',
      },
    ],
    standards: ['6.1.3', '7.1.1', '7.1.2', '7.1.3', '7.1.4'],
  },
];

export const SST_DOMAIN_BY_ID = new Map(
  SST_DOMAINS.map((domain) => [domain.id, domain]),
);

export const STANDARD_DEFINITION_BY_CODE = new Map(
  STANDARD_DEFINITIONS.map((standard) => [standard.code, standard]),
);

export const DOMAIN_STATUS_META: Record<
  SstSelfAssessmentItemStatus,
  { label: string; className: string }
> = {
  compliant: { label: 'Cumple', className: 'badge--self-compliant' },
  partial: { label: 'Parcial', className: 'badge--self-partial' },
  non_compliant: {
    label: 'No cumple',
    className: 'badge--self-non-compliant',
  },
  pending: { label: 'Pendiente', className: 'badge--self-pending' },
  not_applicable: { label: 'No aplica', className: 'badge--self-na' },
};

export const CYCLE_SHORT: Record<SstSelfAssessmentCycle, string> = {
  planear: 'P',
  hacer: 'H',
  verificar: 'V',
  actuar: 'A',
};

export const CYCLE_LABELS: Record<SstSelfAssessmentCycle, string> = {
  planear: 'Planear',
  hacer: 'Hacer',
  verificar: 'Verificar',
  actuar: 'Actuar',
};

export function complianceClass(pct: number): string {
  if (pct >= 80) return 'badge--self-compliant';
  if (pct >= 50) return 'badge--self-partial';
  return 'badge--self-non-compliant';
}

export interface DomainStats {
  total: number;
  evaluated: number;
  compliant: number;
  partial: number;
  nonCompliant: number;
  pending: number;
  notApplicable: number;
  pct: number;
  byCycle: Record<SstSelfAssessmentCycle, number>;
}

export function getDomainStats(
  domain: SstDomain,
  itemsByCode: Map<string, SstSelfAssessmentItem>,
): DomainStats {
  const items = domain.standards
    .map((code) => itemsByCode.get(code))
    .filter((item): item is SstSelfAssessmentItem => item !== undefined);
  const applicable = items.filter(
    (item) => item.status !== 'not_applicable',
  );
  const compliant = items.filter((item) => item.status === 'compliant').length;
  const partial = items.filter((item) => item.status === 'partial').length;
  const nonCompliant = items.filter(
    (item) => item.status === 'non_compliant',
  ).length;
  const pending = items.filter((item) => item.status === 'pending').length;
  const notApplicable = items.filter(
    (item) => item.status === 'not_applicable',
  ).length;
  const byCycle: Record<SstSelfAssessmentCycle, number> = {
    planear: 0,
    hacer: 0,
    verificar: 0,
    actuar: 0,
  };
  for (const item of items) {
    byCycle[item.cycle] += 1;
  }
  return {
    total: domain.standards.length,
    evaluated: items.length,
    compliant,
    partial,
    nonCompliant,
    pending,
    notApplicable,
    pct:
      applicable.length > 0
        ? Math.round((compliant / applicable.length) * 100)
        : 0,
    byCycle,
  };
}

const SUBGROUP_LABELS: Record<string, string> = {
  '1.1': 'Recursos y responsabilidades',
  '1.2': 'Capacitación e inducción',
  '2.1': 'Política',
  '2.2': 'Objetivos',
  '2.3': 'Evaluación inicial',
  '2.4': 'Plan anual',
  '2.5': 'Archivo documental',
  '2.6': 'Rendición de cuentas',
  '2.7': 'Matriz legal',
  '2.8': 'Comunicación',
  '2.9': 'Compras',
  '2.10': 'Proveedores y contratistas',
  '2.11': 'Gestión del cambio',
  '3.1': 'Medicina del trabajo y promoción',
  '3.2': 'Reporte e investigación AT/EL',
  '3.3': 'Indicadores y medición',
  '4.1': 'Identificación y valoración de riesgos',
  '4.2': 'Control operacional',
  '5.1': 'Emergencias',
  '6.1': 'Verificación y auditoría',
  '7.1': 'Mejoramiento',
};

export function subgroupPrefix(code: string): string {
  return code.split('.').slice(0, 2).join('.');
}

export function subgroupLabel(prefix: string): string {
  return SUBGROUP_LABELS[prefix] ?? `Estándares ${prefix}`;
}
