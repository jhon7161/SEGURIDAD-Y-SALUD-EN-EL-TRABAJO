import { Link } from 'react-router-dom';
import { Alert } from '../../components/Alert';
import {
  useGetEmoExamsQuery,
  useGetEppOverviewQuery,
  useGetRiskMatrixQuery,
  useGetSstManagementRecordsQuery,
  useGetSstResponsibilitiesQuery,
  useGetSstSelfAssessmentQuery,
  type SstSelfAssessmentItemStatus,
} from '../api/tenantApi';
import { STANDARD_DEFINITIONS } from './sst/standardDefinitions.generated';
import { formatDate } from './sst/standardUi';

interface DomainLink {
  to: string;
  label: string;
}

interface SstDomain {
  id: string;
  title: string;
  description: string;
  links: DomainLink[];
  standards: string[];
}

const STATUS_META: Record<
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

const CYCLE_SHORT: Record<string, string> = {
  planear: 'P',
  hacer: 'H',
  verificar: 'V',
  actuar: 'A',
};

function complianceClass(pct: number): string {
  if (pct >= 80) return 'badge--self-compliant';
  if (pct >= 50) return 'badge--self-partial';
  return 'badge--self-non-compliant';
}

const DEFINITION_BY_CODE = new Map(
  STANDARD_DEFINITIONS.map((standard) => [standard.code, standard]),
);

const DOMAINS: SstDomain[] = [
  {
    id: 'direction',
    title: 'Dirección y gobierno',
    description:
      'Política, objetivos, responsabilidades, recursos, plan anual y rendición de cuentas.',
    links: [
      { to: '/app/sst/direccion/politica', label: 'Política SST' },
      { to: '/app/sst/direccion/actividad-economica', label: 'Actividad económica' },
      {
        to: '/app/sst/cumplimiento/estandares/1.1.1?tab=registro',
        label: 'Responsable SST e historial',
      },
      {
        to: '/app/sst/cumplimiento/estandares/1.1.2?tab=registro',
        label: 'Responsabilidades SST',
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
    links: [
      { to: '/app/sst/riesgos', label: 'Matriz GTC 45' },
      { to: '/app/sst/riesgos/matrices', label: 'Matrices flexibles' },
      { to: '/app/sst/riesgos/higiene', label: 'Higiene ocupacional' },
    ],
    standards: ['4.1.1', '4.1.2', '4.1.3', '4.1.4', '4.2.1', '4.2.2'],
  },
  {
    id: 'people',
    title: 'Personas y cultura',
    description:
      'Inducción, reinducción, capacitación, comités, participación y comunicación.',
    links: [
      { to: '/app/sst/personas/induccion', label: 'Inducción y reinducción' },
      { to: '/app/sst/personas/comites', label: 'Comités y elecciones' },
      { to: '/app/sst/cumplimiento/estandares/1.2.1?tab=registro', label: 'Programa de capacitación' },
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
    links: [
      {
        to: '/app/sst/salud/sociodemografico',
        label: 'Perfil sociodemográfico',
      },
      { to: '/app/sst/salud/profesiograma', label: 'Profesiograma' },
      { to: '/app/sst/salud/emo', label: 'Exámenes EMO' },
      { to: '/app/sst/salud/sve', label: 'SVE · Vigilancia epidemiológica' },
      { to: '/app/sst/salud/reubicaciones', label: 'Reubicación laboral' },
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
    links: [
      { to: '/app/sst/operacion/epp', label: 'EPP e inventario' },
      { to: '/app/sst/operacion/entrega-epp', label: 'Entrega de EPP' },
    ],
    standards: ['2.9.1', '2.10.1', '4.2.3', '4.2.4', '4.2.5', '4.2.6'],
  },
  {
    id: 'emergency',
    title: 'Emergencias',
    description:
      'Plan de prevención, preparación y respuesta, brigada y simulacros.',
    links: [
      { to: '/app/sst/emergencias', label: 'Plan de emergencias' },
      { to: '/app/sst/cumplimiento/estandares/5.1.2?tab=registro', label: 'Brigada de emergencias' },
    ],
    standards: ['5.1.1', '5.1.2'],
  },
  {
    id: 'compliance',
    title: 'Cumplimiento y auditoría',
    description:
      'Matriz legal, archivo, autoevaluación, estándares 0312, evidencias y auditoría del Ministerio.',
    links: [
      { to: '/app/sst/cumplimiento/mapa', label: 'Mapa PHVA' },
      { to: '/app/sst/cumplimiento/auditoria', label: 'Auditoría Ministerio' },
    ],
    standards: ['2.3.1', '2.5.1', '2.7.1', '6.1.1', '6.1.2', '6.1.4'],
  },
  {
    id: 'improvement',
    title: 'Mejora',
    description:
      'Acciones preventivas, correctivas, planes de mejora y revisión por la dirección.',
    links: [
      { to: '/app/sst/mejora', label: 'Planes y mejora' },
      { to: '/app/sst/cumplimiento/estandares/7.1.4?tab=registro', label: 'Plan de mejoramiento' },
      { to: '/app/sst/cumplimiento/estandares/6.1.3?tab=registro', label: 'Revisión por la dirección' },
    ],
    standards: ['6.1.3', '7.1.1', '7.1.2', '7.1.3', '7.1.4'],
  },
];

export function TenantSstOverviewPage() {
  const year = new Date().getFullYear();
  const { data: assessment } = useGetSstSelfAssessmentQuery({ year });
  const { data: risks } = useGetRiskMatrixQuery();
  const { data: management } = useGetSstManagementRecordsQuery();
  const { data: epp } = useGetEppOverviewQuery();
  const { data: exams } = useGetEmoExamsQuery();
  const { data: responsibilities } = useGetSstResponsibilitiesQuery({
    audience: 'sst_responsible',
  });

  const compliance = assessment?.summary.compliance_pct ?? 0;
  const riskTotal = risks?.summary.total ?? 0;
  const highRisks =
    risks?.summary.by_level
      .filter(
        (level) =>
          level.level === 'importante' || level.level === 'intolerable',
      )
      .reduce((total, level) => total + level.count, 0) ?? 0;
  const openActions =
    management?.items.filter(
      (item) =>
        !item.metadata?.sve_program &&
        (item.status === 'planned' || item.status === 'in_progress'),
    ).length ?? 0;
  const eppAlerts =
    (epp?.alerts.stock.length ?? 0) + (epp?.alerts.inspections.length ?? 0);
  const pendingExams =
    exams?.items.filter((exam) => exam.status === 'pending').length ?? 0;
  const responsibilityItems = responsibilities?.items ?? [];
  const activeResponsible =
    responsibilityItems.find((item) => item.status === 'active') ?? null;
  const responsibleHistory = responsibilityItems.filter(
    (item) => item.status !== 'active',
  );
  const responsibleName =
    activeResponsible?.employee_name ??
    activeResponsible?.user_name ??
    'Sin responsable vigente';
  const phvaCycles =
    assessment?.cycles && assessment.cycles.length > 0
      ? assessment.cycles
      : [
          {
            cycle: 'planear' as const,
            label: 'I. Planear',
            total: 22,
            weight: 25,
            compliance_pct: 0,
          },
          {
            cycle: 'hacer' as const,
            label: 'II. Hacer',
            total: 30,
            weight: 60,
            compliance_pct: 0,
          },
          {
            cycle: 'verificar' as const,
            label: 'III. Verificar',
            total: 4,
            weight: 5,
            compliance_pct: 0,
          },
          {
            cycle: 'actuar' as const,
            label: 'IV. Actuar',
            total: 4,
            weight: 10,
            compliance_pct: 0,
          },
        ];

  const assessmentByCode = new Map(
    assessment?.items.map((item) => [item.code, item]) ?? [],
  );
  const domainSummaries: Record<
    string,
    { pct: number; hasData: boolean }
  > = {};
  for (const domain of DOMAINS) {
    const items = domain.standards
      .map((code) => assessmentByCode.get(code))
      .filter((item) => item !== undefined);
    const applicable = items.filter(
      (item) => item.status !== 'not_applicable',
    );
    const compliant = applicable.filter(
      (item) => item.status === 'compliant',
    ).length;
    domainSummaries[domain.id] = {
      pct:
        applicable.length > 0
          ? Math.round((compliant / applicable.length) * 100)
          : 0,
      hasData: items.length > 0,
    };
  }

  return (
    <section className="panel panel--module sst-overview">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Dirección</span>
          <h2>Tablero del SG-SST</h2>
          <p>
            Vista por procesos del Sistema de Gestión de Seguridad y Salud en
            el Trabajo. La Resolución 0312 se consulta como matriz de
            cumplimiento, no como menú principal.
          </p>
        </div>
        <div className="row-actions">
          <Link
            to="/app/sst/cumplimiento/mapa"
            className="button button--primary button--small"
          >
            Abrir mapa PHVA
          </Link>
          <Link
            to="/app/sst/cumplimiento/auditoria"
            className="button button--ghost button--small"
          >
            Panel de auditoría
          </Link>
        </div>
      </div>

      <div className="sst-overview__metrics">
        <div>
          <span className="stat-label">Cumplimiento 0312</span>
          <strong>{compliance}%</strong>
          <span className="table-secondary">
            {assessment?.summary.compliant ?? 0} de{' '}
            {assessment?.summary.total ?? 0} estándares
          </span>
        </div>
        <div>
          <span className="stat-label">Riesgos identificados</span>
          <strong>{riskTotal}</strong>
          <span className="table-secondary">
            {highRisks} de nivel alto o intolerable
          </span>
        </div>
        <div>
          <span className="stat-label">Acciones abiertas</span>
          <strong>{openActions}</strong>
          <span className="table-secondary">planes y mejora</span>
        </div>
        <div>
          <span className="stat-label">Alertas EPP</span>
          <strong>{eppAlerts}</strong>
          <span className="table-secondary">stock o inspecciones</span>
        </div>
        <div>
          <span className="stat-label">Exámenes pendientes</span>
          <strong>{pendingExams}</strong>
          <span className="table-secondary">EMO por gestionar</span>
        </div>
      </div>

      <div className="sst-overview__guide">
        <Alert tone="info">
          <strong>Regla de organización:</strong> primero el proceso, después el
          estándar. Cada dominio tiene dueño, documentos, riesgos, indicadores y
          evidencias. Los 60 estándares son la capa de verificación.
        </Alert>
      </div>

      <section
        className="sst-overview__responsible"
        aria-labelledby="sst-responsible-title"
      >
        <div>
          <span className="stat-label">Responsable del SG-SST</span>
          <h3 id="sst-responsible-title">{responsibleName}</h3>
          {activeResponsible ? (
            <>
              <p className="table-secondary">
                {activeResponsible.document_number ?? 'Sin documento'} ·{' '}
                {activeResponsible.position_name ?? 'Sin cargo'}
              </p>
              <p className="table-secondary">
                Designado desde {formatDate(activeResponsible.signed_date)} ·{' '}
                {activeResponsible.site_name ?? 'Toda la empresa'}
              </p>
            </>
          ) : (
            <p className="table-secondary">
              Registra el acto de designación para habilitar el estándar 1.1.1 y
              conservar el historial de cambios.
            </p>
          )}
        </div>
        <div className="sst-overview__responsible-actions">
          <span
            className={
              activeResponsible
                ? 'badge badge--self-compliant'
                : 'badge badge--self-pending'
            }
          >
            {activeResponsible ? 'Activo' : 'Pendiente'}
          </span>
          {responsibleHistory.length > 0 && (
            <span className="badge badge--none">
              {responsibleHistory.length} designación(es) en historial
            </span>
          )}
          <Link
            to="/app/sst/cumplimiento/estandares/1.1.1?tab=registro"
            className="button button--ghost button--small"
          >
            Ver responsable e historial
          </Link>
        </div>
      </section>

      <section className="sst-phva-overview" aria-labelledby="sst-phva-title">
        <div className="sst-phva-overview__head">
          <div>
            <span className="eyebrow">Organización oficial</span>
            <h3 id="sst-phva-title">Ciclos PHVA · 60 estándares</h3>
            <p className="table-secondary">
              Planear, Hacer, Verificar y Actuar. Cada estándar aparece una
              sola vez en el mapa.
            </p>
          </div>
          <Link
            to="/app/sst/cumplimiento/mapa"
            className="button button--primary button--small"
          >
            Ver mapa completo
          </Link>
        </div>
        <div className="sst-phva-overview__grid">
          {phvaCycles.map((cycle) => (
            <Link
              key={cycle.cycle}
              to={`/app/sst/cumplimiento/mapa#${cycle.cycle}`}
              className="sst-phva-overview__card"
            >
              <span className="stat-label">{cycle.label}</span>
              <strong>{cycle.total}</strong>
              <span className="table-secondary">
                {cycle.weight.toFixed(0)}% del plan ·{' '}
                {cycle.compliance_pct.toFixed(1)}% cumplimiento
              </span>
            </Link>
          ))}
        </div>
      </section>

      <div className="sst-domain-grid">
        {DOMAINS.map((domain) => (
          <article key={domain.id} className="sst-domain-card">
            <div>
              <span className="stat-label">{domain.id}</span>
              <h3>{domain.title}</h3>
              <p>{domain.description}</p>
            </div>
            <div className="sst-domain-card__links">
              {domain.links.map((link) => (
                <Link key={link.to} to={link.to}>
                  {link.label} →
                </Link>
              ))}
            </div>
            <details className="sst-domain-card__standards">
              <summary>
                <span>Ver {domain.standards.length} estándares del dominio</span>
                {domainSummaries[domain.id]?.hasData && (
                  <span
                    className={`badge ${complianceClass(
                      domainSummaries[domain.id]!.pct,
                    )}`}
                  >
                    {domainSummaries[domain.id]!.pct}% cumplimiento
                  </span>
                )}
              </summary>
              <ul>
                {domain.standards.map((code) => {
                  const item = assessmentByCode.get(code);
                  const definition = DEFINITION_BY_CODE.get(code);
                  const status = item?.status
                    ? STATUS_META[item.status]
                    : null;
                  return (
                    <li key={code}>
                      <Link
                        className="sst-domain-standard-link"
                        to={`/app/sst/cumplimiento/estandares/${code}?tab=registro`}
                      >
                        <span className="sst-domain-standard__code">
                          {code}
                        </span>
                        <span className="sst-domain-standard__title">
                          {item?.title ?? definition?.title ?? code}
                        </span>
                        {item?.cycle && (
                          <span
                            className="badge badge--none sst-domain-standard__cycle"
                            title={item.cycle}
                          >
                            {CYCLE_SHORT[item.cycle] ?? item.cycle}
                          </span>
                        )}
                        {status && (
                          <span className={`badge ${status.className}`}>
                            {status.label}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </details>
          </article>
        ))}
      </div>
    </section>
  );
}
