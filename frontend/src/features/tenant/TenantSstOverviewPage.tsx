import { Link } from 'react-router-dom';
import { Alert } from '../../components/Alert';
import {
  useGetEmoExamsQuery,
  useGetEppOverviewQuery,
  useGetRiskMatrixQuery,
  useGetSstManagementRecordsQuery,
  useGetSstResponsibilitiesQuery,
  useGetSstSelfAssessmentQuery,
} from '../api/tenantApi';
import { SstDomainIcon } from './sst/SstDomainIcon';
import {
  SST_DOMAINS,
  complianceClass,
  getDomainStats,
} from './sst/sstDomains';
import { formatDate } from './sst/standardUi';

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
  const domainStats = new Map(
    SST_DOMAINS.map((domain) => [
      domain.id,
      getDomainStats(domain, assessmentByCode),
    ]),
  );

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
        {SST_DOMAINS.map((domain) => {
          const stats = domainStats.get(domain.id);
          const domainHref = `/app/sst/dominios/${domain.id}`;
          return (
            <article key={domain.id} className="sst-domain-card">
              <div className="sst-domain-card__head">
                <span className="sst-domain-card__icon">
                  <SstDomainIcon name={domain.icon} size={22} />
                </span>
                <div>
                  <span className="stat-label">{domain.id}</span>
                  <h3>
                    <Link to={domainHref}>{domain.title}</Link>
                  </h3>
                </div>
              </div>
              <p>{domain.description}</p>
              <div className="sst-domain-card__links">
                {domain.links.map((link) => (
                  <Link key={link.to} to={link.to}>
                    {link.label} →
                  </Link>
                ))}
              </div>
              <Link className="sst-domain-card__standards-link" to={domainHref}>
                <span className="sst-domain-card__standards-count">
                  <strong>{domain.standards.length}</strong>
                  <span>estándares del dominio</span>
                </span>
                {stats && stats.evaluated > 0 && (
                  <span className={`badge ${complianceClass(stats.pct)}`}>
                    {stats.pct}% cumplimiento
                  </span>
                )}
                <span className="sst-domain-card__standards-cta">
                  Abrir dominio
                  <span aria-hidden="true">→</span>
                </span>
              </Link>
            </article>
          );
        })}
      </div>
    </section>
  );
}
