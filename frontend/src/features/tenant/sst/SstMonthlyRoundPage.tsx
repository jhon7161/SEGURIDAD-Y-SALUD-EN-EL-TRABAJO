import { currentYear } from '../../../lib/year';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import {
  useGetSstCampaignQuery,
  type SstCampaignMission,
} from '../../api/tenantApi';
import { MonthlyActivityDialog } from './MonthlyActivityDialog';
import {
  MONTHLY_ACTIVITY_ORDER,
  monthlyActivityDefinition,
} from './monthlyActivities';

const CURRENT_YEAR = currentYear;
const CURRENT_MONTH = new Date().getMonth() + 1;

const INSPECTIONS = [
  {
    code: 'monthly.inspection.botiquines',
    label: 'Botiquines',
    icon: '🧰',
    path: '/app/sst/inspecciones?type=botiquines',
  },
  {
    code: 'monthly.inspection.extintores',
    label: 'Extintores',
    icon: '🧯',
    path: '/app/sst/inspecciones?type=extintores',
  },
  {
    code: 'monthly.inspection.gabinetes',
    label: 'Gabinetes e hidrantes',
    icon: '💧',
    path: '/app/sst/inspecciones?type=gabinetes',
  },
  {
    code: 'monthly.inspection.camillas',
    label: 'Camillas',
    icon: '🛏️',
    path: '/app/sst/inspecciones?type=camillas',
  },
  {
    code: 'monthly.inspection.derrames',
    label: 'Kits de derrames',
    icon: '🧪',
    path: '/app/sst/inspecciones?type=derrames',
  },
  {
    code: 'monthly.inspection.especiales',
    label: 'Equipos especiales',
    icon: '🫀',
    path: '/app/sst/inspecciones?type=especiales',
  },
  {
    code: 'monthly.inspection.areas',
    label: 'Áreas de trabajo',
    icon: '🏭',
    path: '/app/sst/inspecciones?type=areas',
  },
];

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  in_progress: 'En curso',
  completed: 'Completada',
  not_applicable: 'No aplica',
  overdue: 'Vencida',
};

const STATUS_CLASSES: Record<string, string> = {
  pending: 'badge badge--pending',
  in_progress: 'badge badge--info',
  completed: 'badge badge--approved',
  not_applicable: 'badge badge--none',
  overdue: 'badge badge--rejected',
};

function formatDate(value: string | null): string {
  if (!value) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

function active(mission: SstCampaignMission | undefined): boolean {
  return Boolean(mission && ['completed', 'not_applicable'].includes(mission.status));
}

interface SstMonthlyRoundPageProps {
  year?: number;
  month?: number;
  embedded?: boolean;
}

export function SstMonthlyRoundPage({
  year: yearProp,
  month: monthProp,
  embedded = false,
}: SstMonthlyRoundPageProps = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const context = useAppSelector((state) => state.auth.context);
  // La gamificación vive en Verificar. El mes se muestra siempre en modo
  // operativo para no mezclar XP con las obligaciones pendientes.
  const classicMode = true;
  const canManage = Boolean(
    context?.permissions.includes('sst.manage') && !context.read_only,
  );
  const [notice, setNotice] = useState<string | null>(null);
  const currentYear = yearProp ?? CURRENT_YEAR;
  const currentMonth =
    monthProp ?? (Number(searchParams.get('month')) || CURRENT_MONTH);
  const { data, isLoading, isError } = useGetSstCampaignQuery(
    { year: currentYear, month: currentMonth },
    { refetchOnMountOrArgChange: true },
  );

  const phaseHref = (phase: 'planear' | 'hacer' | 'verificar' | 'actuar') => {
    const params = new URLSearchParams(searchParams);
    params.set('fase', phase);
    params.delete('vista');
    if (!params.has('year')) params.set('year', String(currentYear));
    if (currentMonth !== CURRENT_MONTH && !params.has('month')) {
      params.set('month', String(currentMonth));
    }
    return `/app/sst?seccion=ciclo&${params.toString()}`;
  };

  const monthly = useMemo(() => data?.monthly ?? [], [data?.monthly]);
  const inspections = data?.inspection_round.missions ?? [];
  const general = useMemo(() => {
    const all = monthly.filter((mission) => mission.category !== 'inspection');
    const position = new Map(
      MONTHLY_ACTIVITY_ORDER.map((code, index) => [code, index]),
    );
    return all.sort(
      (a, b) =>
        (position.get(a.code) ?? 99) - (position.get(b.code) ?? 99),
    );
  }, [monthly]);
  const completed = monthly.filter(active).length;
  const total = monthly.length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  const completeId = searchParams.get('complete');
  const selected =
    general.find((mission) => mission.id === completeId) ?? null;

  function openComplete(mission: SstCampaignMission) {
    const params = new URLSearchParams(searchParams);
    params.set('complete', mission.id);
    setSearchParams(params, { replace: true });
  }

  function closeComplete() {
    const params = new URLSearchParams(searchParams);
    params.delete('complete');
    setSearchParams(params, { replace: true });
  }

  if (isLoading && !data) {
    return (
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <span className="module-chip">Ruta SST · Hacer</span>
            <h2>Mes actual</h2>
            <p>Preparando las actividades del mes…</p>
          </div>
        </div>
      </section>
    );
  }

  if (isError || !data) {
    return (
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <span className="module-chip">Ruta SST · Hacer</span>
            <h2>Mes actual</h2>
          </div>
        </div>
        <div style={{ padding: 16 }}>
          <Alert tone="error">
            No se pudo cargar la ronda mensual. Revisa tus permisos de SST.
          </Alert>
        </div>
      </section>
    );
  }

  return (
    <section
      className={`panel panel--module monthly-page${
        embedded ? ' monthly-page--embedded' : ''
      }`}
    >
      <div className="inspection-hero monthly-hero">
        <div>
          <span className="module-chip">Ruta SST · Hacer</span>
          <h2>Todo lo que debe quedar cerrado este mes</h2>
          <p>
            Fase Hacer del Decreto 1072 de 2015 (arts. 2.2.4.6.23 a
            2.2.4.6.28): aplica el plan, los controles y las obligaciones del
            mes. No es solo inspecciones: comités, EPP, EMO, capacitación,
            indicadores, afiliaciones, vencimientos y mejora también hacen parte
            de la ronda. Abre el módulo, verifica los datos y cierra la
            actividad con su checklist.
          </p>
          <div className="inspection-hero__actions">
            <Link
              to={phaseHref('planear')}
              className="button button--ghost button--small"
            >
              Ver Planear
            </Link>
          </div>
        </div>
        <div className="inspection-hero__score">
          <span className="stat-label">Avance del mes</span>
          <strong>{percent}%</strong>
          <div className="campaign-progress" aria-hidden="true">
            <span style={{ width: `${percent}%` }} />
          </div>
          <span className="table-secondary">
            {completed} de {total} actividades cerradas
          </span>
        </div>
      </div>

      {notice && (
        <div style={{ padding: '12px 16px 0' }}>
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        </div>
      )}

      <div className="inspection-summary-grid monthly-summary">
        <article className="inspection-summary-card">
          <span className="inspection-summary-card__icon" aria-hidden="true">
            ✅
          </span>
          <div>
            <span className="stat-label">Actividades del mes</span>
            <strong>{total}</strong>
            <span className="table-secondary">
              Inspecciones y obligaciones
            </span>
          </div>
        </article>
        <article className="inspection-summary-card">
          <span className="inspection-summary-card__icon" aria-hidden="true">
            🧯
          </span>
          <div>
            <span className="stat-label">Inspecciones</span>
            <strong>
              {data.inspection_round.completed} de{' '}
              {data.inspection_round.total}
            </strong>
            <span className="table-secondary">
              {data.inspection_round.percent}% de la ronda
            </span>
          </div>
        </article>
        <article className="inspection-summary-card">
          <span className="inspection-summary-card__icon" aria-hidden="true">
            📋
          </span>
          <div>
            <span className="stat-label">Obligaciones</span>
            <strong>
              {general.filter(active).length} de {general.length}
            </strong>
            <span className="table-secondary">
              Comités, EPP, EMO y más
            </span>
          </div>
        </article>
        {!classicMode && (
          <article className="inspection-summary-card">
            <span className="inspection-summary-card__icon" aria-hidden="true">
              🔥
            </span>
            <div>
              <span className="stat-label">Racha</span>
              <strong>{data.progress.streak}</strong>
              <span className="table-secondary">
                Meses con ronda completa
              </span>
            </div>
          </article>
        )}
      </div>

      <section className="monthly-section" aria-labelledby="monthly-inspections-title">
        <div className="monthly-section__head">
          <div>
            <span className="eyebrow">Parte 1</span>
            <h3 id="monthly-inspections-title">Inspecciones</h3>
            <p>
              Botiquines, extintores, gabinetes/hidrantes, camillas, kits de
              derrames, equipos especiales y áreas. Cada inspección tiene
              checklist y evidencia.
            </p>
          </div>
          <Link
            to="/app/sst/inspecciones"
            className="button button--ghost button--small"
          >
            Abrir hub de inspecciones
          </Link>
        </div>
        <div className="monthly-inspection-grid">
          {INSPECTIONS.map((item) => {
            const mission = inspections.find(
              (candidate) => candidate.code === item.code,
            );
            return (
              <article key={item.code} className="monthly-activity-card">
                <span className="monthly-activity-card__icon" aria-hidden="true">
                  {item.icon}
                </span>
                <div>
                  <span
                    className={
                      STATUS_CLASSES[mission?.status ?? 'pending'] ??
                      'badge badge--pending'
                    }
                  >
                    {STATUS_LABELS[mission?.status ?? 'pending'] ?? 'Pendiente'}
                  </span>
                  <h4>{item.label}</h4>
                  <p className="table-secondary">
                    {mission && mission.target_count > 0
                      ? `${mission.completed_count} de ${mission.target_count} elementos`
                      : 'Sin elementos registrados'}
                  </p>
                  <Link
                    to={item.path}
                    className="button button--ghost button--small"
                  >
                    {mission && mission.target_count > 0
                      ? 'Inspeccionar'
                      : 'Configurar'}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="monthly-section" aria-labelledby="monthly-activities-title">
        <div className="monthly-section__head">
          <div>
            <span className="eyebrow">Parte 2</span>
            <h3 id="monthly-activities-title">Actividades mensuales</h3>
            <p>
              Comités, EPP, EMO, capacitación, indicadores, afiliaciones,
              vencimientos y mejora. Se cierran en la campaña, pero el dato vive
              en su módulo.
            </p>
          </div>
        </div>
        <div className="monthly-activity-grid">
          {general.map((mission) => {
            const definition = monthlyActivityDefinition(mission.code);
            const done = active(mission);
            return (
              <article key={mission.id} className="monthly-activity-card">
                <span className="monthly-activity-card__icon" aria-hidden="true">
                  {definition?.icon ?? '📋'}
                </span>
                <div className="monthly-activity-card__body">
                  <div className="monthly-activity-card__head">
                    <div>
                      <span
                        className={
                          STATUS_CLASSES[mission.status] ??
                          'badge badge--pending'
                        }
                      >
                        {STATUS_LABELS[mission.status] ?? mission.status}
                      </span>
                      <h4>{mission.title}</h4>
                    </div>
                    {!classicMode && (
                      <span className="campaign-mission__xp">
                        +{mission.xp} XP
                      </span>
                    )}
                  </div>
                  <p>{mission.description}</p>
                  <div className="monthly-activity-card__checklist">
                    {(definition?.checklist ?? []).slice(0, 4).map((item) => (
                      <span key={item.key}>· {item.label}</span>
                    ))}
                  </div>
                  <div className="monthly-activity-card__footer">
                    <span className="table-secondary">
                      Vence {formatDate(mission.due_date)}
                    </span>
                    <div className="row-actions">
                      {mission.action_path && (
                        <Link
                          to={mission.action_path}
                          className="button button--ghost button--small"
                        >
                          Abrir módulo
                        </Link>
                      )}
                      {!done && canManage && (
                        <button
                          type="button"
                          className="button button--primary button--small"
                          onClick={() => openComplete(mission)}
                        >
                          Cerrar actividad
                        </button>
                      )}
                      {done && (
                        <span className="table-secondary">
                          Cierre registrado
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <MonthlyActivityDialog
        key={selected?.id ?? 'closed'}
        open={Boolean(selected)}
        mission={selected}
        onClose={closeComplete}
        onCompleted={(mission) =>
          setNotice(
            `${mission.title}: actividad cerrada. El checklist y la evidencia quedaron en la campaña.`,
          )
        }
      />
    </section>
  );
}
