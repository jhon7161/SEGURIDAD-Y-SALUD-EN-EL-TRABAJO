import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { formatDateOnly } from '../../../lib/format';
import {
  useGetSstCampaignQuery,
  useSkipSstMissionMutation,
  type SstCampaignMission,
  type SstCampaignMissionStatus,
} from '../../api/tenantApi';
import { MonthlyActivityDialog } from './MonthlyActivityDialog';

const CURRENT_YEAR = new Date().getFullYear();
const CURRENT_MONTH = new Date().getMonth() + 1;

const ICONS: Record<string, string> = {
  building: '🏢',
  users: '👥',
  'users-round': '🤝',
  shield: '🛡️',
  'id-card': '🪪',
  'file-text': '📄',
  'alert-triangle': '⚠️',
  'heart-pulse': '🫀',
  helmet: '⛑️',
  'briefcase-medical': '🧰',
  'fire-extinguisher': '🧯',
  droplets: '💧',
  'building-2': '🏭',
  calendar: '📅',
  'calendar-clock': '⏳',
  'graduation-cap': '🎓',
  'chart-line': '📈',
  'list-checks': '✅',
  bed: '🛏️',
  'flask-round': '🧪',
};

const STATUS_LABELS: Record<SstCampaignMissionStatus, string> = {
  pending: 'Pendiente',
  in_progress: 'En curso',
  completed: 'Completada',
  not_applicable: 'No aplica',
  overdue: 'Vencida',
};

const STATUS_CLASSES: Record<SstCampaignMissionStatus, string> = {
  pending: 'badge badge--pending',
  in_progress: 'badge badge--info',
  completed: 'badge badge--approved',
  not_applicable: 'badge badge--none',
  overdue: 'badge badge--rejected',
};

const BADGES: Record<string, string> = {
  first_mission: 'Primer paso',
  onboarding_complete: 'Base lista',
  inspection_round: 'Ronda completa',
  monthly_complete: 'Mes al día',
  level_3: 'Nivel Cultura',
};

const LEVEL_THRESHOLDS = [0, 100, 250, 500, 1000];

function iconFor(mission: SstCampaignMission): string {
  return ICONS[mission.icon ?? ''] ?? '🎯';
}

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

function MissionCard({
  mission,
  onAction,
  compact = false,
  canManage = true,
  showXp = true,
}: {
  mission: SstCampaignMission;
  onAction: (mission: SstCampaignMission, action: 'complete' | 'skip') => void;
  compact?: boolean;
  canManage?: boolean;
  showXp?: boolean;
}) {
  const done = ['completed', 'not_applicable'].includes(mission.status);
  const automated = mission.target_type !== 'manual';
  const noData = automated && mission.target_count === 0;
  return (
    <article
      className={`campaign-mission${done ? ' campaign-mission--done' : ''}${compact ? ' campaign-mission--compact' : ''}`}
    >
      <div className="campaign-mission__icon" aria-hidden="true">
        {iconFor(mission)}
      </div>
      <div className="campaign-mission__body">
        <div className="campaign-mission__head">
          <div>
            <h4>{mission.title}</h4>
            {mission.description && <p>{mission.description}</p>}
          </div>
          <span className={STATUS_CLASSES[mission.status]}>
            {STATUS_LABELS[mission.status]}
          </span>
        </div>
        {mission.target_count > 0 && (
          <div className="campaign-mission__counts">
            <strong>
              {mission.completed_count} de {mission.target_count}
            </strong>
            <span>{mission.progress}%</span>
          </div>
        )}
        {noData && (
          <p className="campaign-mission__hint">
            Aún no hay datos para calcular esta misión. Abre el módulo para
            configurarla.
          </p>
        )}
        <div className="campaign-progress" aria-hidden="true">
          <span style={{ width: `${mission.progress}%` }} />
        </div>
        <div className="campaign-mission__footer">
          {showXp && <span className="campaign-mission__xp">+{mission.xp} XP</span>}
          {mission.due_date && (
            <span className="table-secondary">
              Vence {formatDateOnly(mission.due_date)}
            </span>
          )}
          <div className="row-actions">
            {mission.action_path && (
              <Link
                to={mission.action_path}
                className="button button--ghost button--small"
              >
                {noData ? 'Configurar' : 'Abrir módulo'}
              </Link>
            )}
            {!done && !automated && canManage && (
              <button
                type="button"
                className="button button--primary button--small"
                onClick={() => onAction(mission, 'complete')}
              >
                Completar
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export function SstCampaignPage() {
  const context = useAppSelector((state) => state.auth.context);
  const canManage = Boolean(
    context?.permissions.includes('sst.manage') && !context.read_only,
  );
  const [mode, setMode] = useState<'adventure' | 'classic'>(() => {
    try {
      return localStorage.getItem('vamostio.sst.campaign-mode') === 'classic'
        ? 'classic'
        : 'adventure';
    } catch {
      return 'adventure';
    }
  });
  const classic = mode === 'classic';
  useEffect(() => {
    try {
      localStorage.setItem('vamostio.sst.campaign-mode', mode);
    } catch {
      // La preferencia es solo local; si el navegador la bloquea, no afecta.
    }
  }, [mode]);
  const [year] = useState(CURRENT_YEAR);
  const [month] = useState(CURRENT_MONTH);
  const { data, isLoading, isError, isFetching } = useGetSstCampaignQuery(
    { year, month },
    { refetchOnMountOrArgChange: true },
  );
  const [skipMission, skipState] = useSkipSstMissionMutation();
  const [selected, setSelected] = useState<SstCampaignMission | null>(null);
  const [completeTarget, setCompleteTarget] =
    useState<SstCampaignMission | null>(null);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const inspectionMissions = data?.inspection_round.missions ?? [];
  const generalMonthly = useMemo(
    () =>
      (data?.monthly ?? []).filter(
        (mission) => mission.category !== 'inspection',
      ),
    [data?.monthly],
  );
  const monthlySummary = useMemo(() => {
    const missions = data?.monthly ?? [];
    const completed = missions.filter((mission) =>
      ['completed', 'not_applicable'].includes(mission.status),
    ).length;
    const overdue = missions.filter(
      (mission) => mission.status === 'overdue',
    ).length;
    return {
      total: missions.length,
      completed,
      pending: missions.length - completed,
      overdue,
      percent:
        missions.length > 0
          ? Math.round((completed / missions.length) * 100)
          : 0,
    };
  }, [data?.monthly]);
  const nextAutomated = Boolean(
    data?.next_mission && data.next_mission.target_type !== 'manual',
  );
  const xp = xpProgress(
    data?.progress.xp ?? 0,
    data?.progress.level ?? 1,
  );

  function openAction(
    mission: SstCampaignMission,
    nextAction: 'complete' | 'skip',
  ) {
    if (!canManage) return;
    if (nextAction === 'complete') {
      setCompleteTarget(mission);
      setNotice(null);
      return;
    }
    setSelected(mission);
    setNotes('');
    setError(null);
    setNotice(null);
  }

  async function submitSkip() {
    if (!selected) return;
    setError(null);
    try {
      await skipMission({
        id: selected.id,
        reason: notes.trim() || null,
      }).unwrap();
      setNotice('Misión marcada como no aplica.');
      setSelected(null);
    } catch (err) {
      const message =
        err && typeof err === 'object' && 'data' in err
          ? String(
              (err as { data?: { error?: { message?: string } } }).data?.error
                ?.message ?? 'No se pudo actualizar la misión.',
            )
          : 'No se pudo actualizar la misión.';
      setError(message);
    }
  }

  if (isLoading && !data) {
    return (
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <span className="module-chip">SST · Campaña</span>
            <h2>Mi campaña SST</h2>
            <p>Preparando tus misiones…</p>
          </div>
        </div>
        <p className="table-secondary" style={{ padding: 16 }}>
          Cargando la campaña y las obligaciones del mes.
        </p>
      </section>
    );
  }

  if (isError || !data) {
    return (
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <span className="module-chip">SST · Campaña</span>
            <h2>Mi campaña SST</h2>
          </div>
        </div>
        <div style={{ padding: 16 }}>
          <Alert tone="error">
            No se pudo cargar la campaña. Revisa tus permisos de SST.
          </Alert>
        </div>
      </section>
    );
  }

  return (
    <section className="panel panel--module campaign-page">
      <div className="campaign-hero">
        <div className="campaign-hero__copy">
          <span className="module-chip">
            SST · {classic ? 'Vista clásica' : 'Campaña guiada'}
          </span>
          <h2>Mi campaña SST</h2>
          <p>
            {classic
              ? 'Revisa las obligaciones del mes y abre el módulo donde se registra cada una. La vista clásica oculta niveles, XP e insignias, pero conserva el mismo seguimiento.'
              : 'Completa misiones reales, cierra la ronda mensual completa y sube de nivel. Cada misión abre el módulo donde se hace el trabajo; no hay formularios paralelos.'}
          </p>
          <div className="campaign-hero__actions">
            <Link
              to="/app/sst?seccion=ciclo&fase=planear"
              className="button button--ghost button--small"
            >
              Ver ruta de inicio
            </Link>
            <Link
              to="/app/sst?seccion=mapa"
              className="button button--ghost button--small"
            >
              Ir al mapa PHVA
            </Link>
            <Link
              to="/app/sst/ronda-mensual"
              className="button button--primary button--small"
            >
              Abrir ronda mensual
            </Link>
            <button
              type="button"
              className="button button--ghost button--small"
              aria-pressed={classic}
              onClick={() => setMode(classic ? 'adventure' : 'classic')}
            >
              {classic ? 'Volver al modo aventura' : 'Cambiar a modo clásico'}
            </button>
          </div>
        </div>
        {!classic ? (
          <div className="campaign-level">
            <span className="stat-label">Nivel {data.progress.level}</span>
            <strong>{data.progress.level_label}</strong>
            <div className="campaign-xp">
              <div className="campaign-progress">
                <span style={{ width: `${xp.pct}%` }} />
              </div>
              <span>{xp.label}</span>
            </div>
            <div className="campaign-streak">
              <span aria-hidden="true">🔥</span>
              <strong>{data.progress.streak}</strong>
              <span>
                {data.progress.streak === 1
                  ? 'mes con ronda completa'
                  : 'meses con ronda completa'}
              </span>
            </div>
          </div>
        ) : (
          <div className="campaign-level">
            <span className="stat-label">Avance del mes</span>
            <strong>{monthlySummary.percent}%</strong>
            <div className="campaign-xp">
              <div className="campaign-progress">
                <span style={{ width: `${monthlySummary.percent}%` }} />
              </div>
              <span>
                {monthlySummary.completed} de {monthlySummary.total} misiones
                cerradas
              </span>
            </div>
            <div className="campaign-streak">
              <span aria-hidden="true">📋</span>
              <strong>
                {data.onboarding.filter((m) => m.status === 'completed').length}
              </strong>
              <span>de {data.onboarding.length} pasos de puesta en marcha</span>
            </div>
          </div>
        )}
      </div>

      {notice && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        </div>
      )}
      {isFetching && (
        <div style={{ padding: '0 16px 12px' }}>
          <span className="table-secondary">Actualizando misiones…</span>
        </div>
      )}

      <div className="campaign-stats stats-grid">
        <article className="stat-card stat-card--module">
          <span className="stat-label">Misiones del mes</span>
          <strong className="stat-value">{monthlySummary.total}</strong>
          <span className="stat-hint">{monthlySummary.percent}% completado</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Completadas</span>
          <strong className="stat-value">{monthlySummary.completed}</strong>
          <span className="stat-hint">Incluye “No aplica”</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Pendientes</span>
          <strong className="stat-value">{monthlySummary.pending}</strong>
          <span className="stat-hint">Para cerrar el mes</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Vencidas</span>
          <strong className="stat-value">{monthlySummary.overdue}</strong>
          <span className="stat-hint">Requieren atención</span>
        </article>
      </div>

      {data.next_mission && (
        <div className="campaign-next">
          <div>
            <span className="eyebrow">
              {classic ? 'Prioridad del mes' : 'Siguiente misión'}
            </span>
            <h3>{data.next_mission.title}</h3>
            <p>{data.next_mission.description}</p>
          </div>
          <div className="row-actions">
            {data.next_mission.action_path && (
              <Link
                to={data.next_mission.action_path}
                className="button button--primary"
              >
                Empezar ahora
              </Link>
            )}
            {!nextAutomated && canManage && (
              <button
                type="button"
                className="button button--ghost"
                onClick={() => openAction(data.next_mission!, 'complete')}
              >
                Marcar completada
              </button>
            )}
          </div>
        </div>
      )}

      <div className="campaign-layout">
        <section className="campaign-act">
          <div className="campaign-act__head">
            <div>
              <span className="eyebrow">
                {classic ? 'Puesta en marcha' : 'Acto 0'}
              </span>
              <h3>{classic ? 'Primeros pasos' : 'Fundación'}</h3>
              <p>Lo mínimo para que la empresa tenga un SG-SST en marcha.</p>
            </div>
            <span className="badge badge--sst">
              {data.onboarding.filter((m) => m.status === 'completed').length}/
              {data.onboarding.length}
            </span>
          </div>
          <div className="campaign-path">
            {data.onboarding.map((mission, index) => (
              <div
                key={mission.id}
                className={`campaign-node${mission.status === 'completed' ? ' campaign-node--done' : ''}`}
              >
                <span className="campaign-node__number">
                  {mission.status === 'completed'
                    ? '✓'
                    : classic
                      ? '•'
                      : index + 1}
                </span>
                <MissionCard
                  mission={mission}
                  onAction={openAction}
                  compact
                  canManage={canManage}
                  showXp={!classic}
                />
              </div>
            ))}
          </div>
        </section>

        <div className="campaign-side">
          <section className="campaign-act campaign-act--inspection">
            <div className="campaign-act__head">
              <div>
                <span className="eyebrow">
                  {classic ? 'Inspecciones' : 'Acto 3 · Inspecciones'}
                </span>
                <h3>Inspecciones del mes</h3>
                <p>Botiquines, extintores, gabinetes e hidrantes, y áreas.</p>
              </div>
              <strong>{data.inspection_round.percent}%</strong>
            </div>
            <div className="campaign-progress" aria-hidden="true">
              <span style={{ width: `${data.inspection_round.percent}%` }} />
            </div>
            <div className="campaign-inspection-list">
              {inspectionMissions.map((mission) => (
                <div key={mission.id} className="campaign-inspection-row">
                  <div>
                    <strong>
                      {iconFor(mission)} {mission.title}
                    </strong>
                    <span className="table-secondary">
                      {mission.target_count > 0
                        ? `${mission.completed_count} de ${mission.target_count}`
                        : 'Sin equipos o áreas registradas'}
                    </span>
                  </div>
                  <span className={STATUS_CLASSES[mission.status]}>
                    {STATUS_LABELS[mission.status]}
                  </span>
                  <div className="row-actions">
                    {mission.action_path && (
                      <Link
                        to={mission.action_path}
                        className="button button--ghost button--small"
                      >
                        Inspeccionar
                      </Link>
                    )}
                    {!['completed', 'not_applicable'].includes(
                      mission.status,
                    ) &&
                      mission.target_count === 0 &&
                      canManage && (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => openAction(mission, 'skip')}
                        >
                          No aplica
                        </button>
                      )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="campaign-act">
            <div className="campaign-act__head">
              <div>
                <span className="eyebrow">
                  {classic ? 'Recurrente' : 'Acto 3'}
                </span>
                <h3>Actividades mensuales</h3>
                <p>Comités, EPP, EMO, capacitación, indicadores y más.</p>
              </div>
              <span className="badge badge--none">
                {generalMonthly.filter((m) => m.status === 'completed').length}/
                {generalMonthly.length}
              </span>
            </div>
            <div className="campaign-list">
              {generalMonthly.map((mission) => (
                <MissionCard
                  key={mission.id}
                  mission={mission}
                  onAction={openAction}
                  compact
                  canManage={canManage}
                  showXp={!classic}
                />
              ))}
            </div>
          </section>

          {!classic && (
            <section className="campaign-badges">
              <div className="campaign-act__head">
                <div>
                  <span className="eyebrow">Logros</span>
                  <h3>Insignias</h3>
                </div>
              </div>
              <div className="campaign-badge-list">
                {data.progress.badges.length === 0 && (
                  <span className="table-secondary">
                    Aún no tienes insignias. Completa tu primera misión.
                  </span>
                )}
                {data.progress.badges.map((badge) => (
                  <span key={badge} className="campaign-badge">
                    ★ {BADGES[badge] ?? badge}
                  </span>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      <FullScreenView
        open={Boolean(selected)}
        title="Marcar como no aplica"
        eyebrow={selected?.title}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="form-section">
            {error && (
              <Alert tone="error" onClose={() => setError(null)}>
                {error}
              </Alert>
            )}
            <Alert tone="warning" title={selected.title}>
              Explica por qué esta inspección no aplica. La misión quedará
              cerrada sin XP.
            </Alert>
            <label className="field">
              <span>Motivo *</span>
              <textarea
                className="input"
                rows={4}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Ej.: la empresa no tiene botiquines porque no hay sede física."
              />
            </label>
            <div className="form-actions">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setSelected(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={skipState.isLoading || notes.trim().length < 5}
                onClick={() => void submitSkip()}
              >
                {skipState.isLoading ? 'Guardando…' : 'Marcar no aplica'}
              </button>
            </div>
          </div>
        )}
      </FullScreenView>

      <MonthlyActivityDialog
        key={completeTarget?.id ?? 'closed'}
        open={Boolean(completeTarget)}
        mission={completeTarget}
        onClose={() => setCompleteTarget(null)}
        onCompleted={(mission) =>
          setNotice(
            mission.xp > 0
              ? `${mission.title}: actividad cerrada. Ganaste ${mission.xp} XP.`
              : `${mission.title}: actividad cerrada.`,
          )
        }
      />
    </section>
  );
}
