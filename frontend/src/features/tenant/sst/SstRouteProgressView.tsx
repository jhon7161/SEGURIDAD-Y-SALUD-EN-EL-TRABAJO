import { Link, useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { useGetSstCampaignQuery } from '../../api/tenantApi';

const LEVEL_THRESHOLDS = [0, 100, 250, 500, 1000];

const BADGES: Record<string, string> = {
  first_mission: 'Primer paso',
  onboarding_complete: 'Base lista',
  inspection_round: 'Ronda completa',
  monthly_complete: 'Mes al día',
  level_3: 'Nivel Cultura',
};

function xpProgress(xp: number, level: number) {
  const current = LEVEL_THRESHOLDS[Math.max(0, level - 1)] ?? 0;
  const next = LEVEL_THRESHOLDS[level] ?? null;
  if (!next) return { pct: 100, label: `${xp} XP · nivel máximo` };
  const pct = Math.min(
    100,
    Math.max(0, Math.round(((xp - current) / (next - current)) * 100)),
  );
  return { pct, label: `${xp} / ${next} XP` };
}

function isDone(status: string): boolean {
  return status === 'completed' || status === 'not_applicable';
}

export function SstRouteProgressView({
  year,
  month,
  embedded = false,
}: {
  year: number;
  month: number;
  embedded?: boolean;
}) {
  const [searchParams] = useSearchParams();
  const { data, isLoading, isError } = useGetSstCampaignQuery(
    { year, month },
    { refetchOnMountOrArgChange: true },
  );
  const phaseHref = (phase: 'planear' | 'hacer' | 'verificar' | 'actuar') => {
    const params = new URLSearchParams(searchParams);
    params.set('fase', phase);
    params.delete('vista');
    if (!params.has('year')) params.set('year', String(year));
    if (!params.has('month')) params.set('month', String(month));
    return `/app/sst?seccion=ciclo&${params.toString()}`;
  };

  if (isLoading && !data) {
    return (
      <section className="panel panel--module sst-progress-view">
        <div className="panel-header">
          <div>
            <span className="module-chip">
              Ruta SST · Verificar · Mi progreso
            </span>
            <h2>Mi progreso</h2>
            <p>Preparando el avance de la Ruta SST…</p>
          </div>
        </div>
      </section>
    );
  }

  if (isError || !data) {
    return (
      <section className="panel panel--module sst-progress-view">
        <div className="panel-header">
          <div>
            <span className="module-chip">
              Ruta SST · Verificar · Mi progreso
            </span>
            <h2>Mi progreso</h2>
          </div>
        </div>
        <div style={{ padding: 16 }}>
          <Alert tone="error">
            No se pudo cargar el progreso. Revisa tus permisos de SST.
          </Alert>
        </div>
      </section>
    );
  }

  const xp = xpProgress(data.progress.xp, data.progress.level);
  const onboardingDone = data.onboarding.filter((mission) =>
    isDone(mission.status),
  ).length;
  const monthlyDone = data.monthly.filter((mission) =>
    isDone(mission.status),
  ).length;

  return (
    <section className="panel panel--module sst-progress-view">
      <div className="panel-header">
        <div>
          <span className="module-chip">
            Ruta SST · Verificar · Mi progreso
          </span>
          <h2>Mi progreso</h2>
          <p>
            Avance de la Ruta SST. El cumplimiento legal se calcula con la
            autoevaluación y las obligaciones del Decreto 1072 de 2015; la
            gamificación es solo un refuerzo y no reemplaza las fases Planear,
            Hacer, Verificar y Actuar.
          </p>
        </div>
      </div>

      <div className="stats-grid sst-progress-stats">
        <article className="stat-card stat-card--module">
          <span className="stat-label">Nivel</span>
          <strong className="stat-value">{data.progress.level}</strong>
          <span className="stat-hint">{data.progress.level_label}</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Experiencia</span>
          <strong className="stat-value">{data.progress.xp}</strong>
          <span className="stat-hint">XP acumulados</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Racha</span>
          <strong className="stat-value">{data.progress.streak}</strong>
          <span className="stat-hint">
            {data.progress.streak === 1
              ? 'mes con ronda completa'
              : 'meses con ronda completa'}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Avance del mes</span>
          <strong className="stat-value">
            {monthlyDone}/{data.monthly.length}
          </strong>
          <span className="stat-hint">
            {onboardingDone}/{data.onboarding.length} pasos de preparación
          </span>
        </article>
      </div>

      <div className="sst-progress-panel">
        <div className="sst-progress-panel__head">
          <div>
            <h3>Avance de nivel</h3>
            <p>Completa misiones y cierra la ronda mensual para subir.</p>
          </div>
          <strong>{xp.label}</strong>
        </div>
        <div className="campaign-progress" aria-hidden="true">
          <span style={{ width: `${xp.pct}%` }} />
        </div>
      </div>

      <div className="sst-progress-panel">
        <div className="sst-progress-panel__head">
          <div>
            <h3>Insignias</h3>
            <p>Logros que se desbloquean al completar la operación.</p>
          </div>
          <span className="badge badge--none">
            {data.progress.badges.length} logro(s)
          </span>
        </div>
        <div className="campaign-badge-list">
          {data.progress.badges.length === 0 && (
            <span className="table-secondary">
              Aún no tienes insignias. Completa tu primera misión.
            </span>
          )}
          {data.progress.badges.map((badge) => (
            <span key={badge} className="campaign-badge">
              {BADGES[badge] ?? badge}
            </span>
          ))}
        </div>
      </div>

      <div className="sst-progress-panel">
        <div className="sst-progress-panel__head">
          <div>
            <h3>Siguiente paso</h3>
            <p>
              La gamificación no reemplaza las obligaciones. Vuelve a la fase
              Hacer para cerrar las actividades pendientes.
            </p>
          </div>
          <div className="row-actions">
            <Link
              to={phaseHref('hacer')}
              className="button button--primary button--small"
            >
              Ir a Hacer
            </Link>
            {!embedded && (
              <Link
                to={phaseHref('actuar')}
                className="button button--ghost button--small"
              >
                Ir a Actuar
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
