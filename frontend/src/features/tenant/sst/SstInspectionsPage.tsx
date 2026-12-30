import { currentYear } from '../../../lib/year';
import { DeadlineAccount } from './DeadlineAccount';
import { inspectionPlanUrl } from './InspectionPlan';
import { areaResultsApi } from './areaResultsApi';
import { useGuideContext } from './useGuideContext';
import { useGuides } from './guideApi';
import { Subnav } from '../../../components/Subnav';
import { RecordViews } from '../RecordViews';
import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import {
  tenantApi,
  useCreateSstManagementRecordMutation,
  useGetHygieneAreasQuery,
  useGetSstCampaignQuery,
  useUpdateHygieneCharacterizationMutation,
  type HygieneArea,
  type SstCampaignMission,
} from '../../api/tenantApi';
import { SstEquipmentPanel } from './SstEquipmentPanel';
import { useStandardEvidenceUpload } from './useStandardEvidenceUpload';

type RoundTab =
  | 'botiquines'
  | 'extintores'
  | 'gabinetes'
  | 'camillas'
  | 'derrames'
  | 'especiales'
  | 'areas';

const CURRENT_YEAR = currentYear;
const CURRENT_MONTH = new Date().getMonth() + 1;

interface RoundDefinition {
  id: RoundTab;
  label: string;
  shortLabel: string;
  icon: string;
  title: string;
  description: string;
  missionCode: string;
  categoryFilter?: string[];
  defaultCategory?: string;
}

const ROUND: RoundDefinition[] = [
  {
    id: 'botiquines',
    label: 'Botiquines',
    shortLabel: 'Botiquines',
    icon: '🧰',
    title: 'Inspección de botiquines',
    description:
      'Revisa que cada botiquín esté completo, vigente y accesible. Registra el resultado, la próxima fecha y la evidencia.',
    missionCode: 'monthly.inspection.botiquines',
    categoryFilter: ['botiquin', 'botiquín'],
    defaultCategory: 'Botiquín',
  },
  {
    id: 'extintores',
    label: 'Extintores',
    shortLabel: 'Extintores',
    icon: '🧯',
    title: 'Inspección de extintores',
    description:
      'Verifica presión, precinto, pasador, manguera, boquilla, acceso, señalización y vigencia de la recarga.',
    missionCode: 'monthly.inspection.extintores',
    categoryFilter: ['extintor'],
    defaultCategory: 'Extintor',
  },
  {
    id: 'gabinetes',
    label: 'Gabinetes e hidrantes',
    shortLabel: 'Gabinetes',
    icon: '💧',
    title: 'Inspección de gabinetes e hidrantes',
    description:
      'Comprueba acceso, manguera, boquilla, válvula, fugas y señalización de cada gabinete o hidrante.',
    missionCode: 'monthly.inspection.gabinetes',
    categoryFilter: ['gabinete', 'hidrante', 'manguera'],
    defaultCategory: 'Gabinete',
  },
  {
    id: 'camillas',
    label: 'Camillas',
    shortLabel: 'Camillas',
    icon: '🛏️',
    title: 'Inspección de camillas',
    description:
      'Verifica estado, limpieza, inmovilizadores, correas, ruedas y acceso. Registra próxima fecha y evidencia.',
    missionCode: 'monthly.inspection.camillas',
    categoryFilter: ['camilla'],
    defaultCategory: 'Camilla',
  },
  {
    id: 'derrames',
    label: 'Kits de derrames',
    shortLabel: 'Derrames',
    icon: '🧪',
    title: 'Inspección de kits de derrames',
    description:
      'Revisa que el kit tenga todos sus elementos, absorbentes vigentes, bolsas, guantes y señalización.',
    missionCode: 'monthly.inspection.derrames',
    categoryFilter: ['derrame', 'kit'],
    defaultCategory: 'Kit de derrames',
  },
  {
    id: 'especiales',
    label: 'Equipos especiales',
    shortLabel: 'Especiales',
    icon: '🫀',
    title: 'Inspección de equipos especiales',
    description:
      'Detectores de humo, DEA y otros recursos especiales para atender emergencias.',
    missionCode: 'monthly.inspection.especiales',
    categoryFilter: ['especial', 'detector', 'dea', 'desfibrilador'],
    defaultCategory: 'Equipo especial',
  },
  {
    id: 'areas',
    label: 'Áreas de trabajo',
    shortLabel: 'Áreas',
    icon: '🏭',
    title: 'Inspección de áreas',
    description:
      'Recorre cada área con una lista guiada. Si hay hallazgos, deja la acción correctiva y su responsable.',
    missionCode: 'monthly.inspection.areas',
  },
];

const AREA_CHECKLIST = [
  {
    key: 'order',
    label: 'Orden y aseo',
    hint: 'Pisos libres, sin derrames, residuos en su lugar.',
  },
  {
    key: 'lighting',
    label: 'Iluminación',
    hint: 'Niveles suficientes y luminarias en buen estado.',
  },
  {
    key: 'electrical',
    label: 'Instalaciones eléctricas',
    hint: 'Sin cables expuestos, tomas sobrecargadas ni tableros abiertos.',
  },
  {
    key: 'routes',
    label: 'Rutas de evacuación y señalización',
    hint: 'Rutas despejadas, salidas operativas y señalización visible.',
  },
  {
    key: 'chemicals',
    label: 'Sustancias químicas',
    hint: 'Almacenamiento, etiquetado y hojas de seguridad disponibles.',
  },
  {
    key: 'waste',
    label: 'Residuos',
    hint: 'Separación, contención y frecuencia de recolección.',
  },
  {
    key: 'guards',
    label: 'Guardas y partes móviles',
    hint: 'Protecciones instaladas y paradas de emergencia operativas.',
  },
  {
    key: 'ergonomics',
    label: 'Espacios y ergonomía',
    hint: 'Puestos con espacio suficiente, alturas y alcances adecuados.',
  },
] as const;

type ChecklistState = 'ok' | 'finding' | 'na';

const CHECKLIST_LABELS: Record<ChecklistState, string> = {
  ok: 'Conforme',
  finding: 'Hallazgo',
  na: 'No aplica',
};

function todayLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function addMonthLocal(value: string): string {
  const base = value ? new Date(`${value}T12:00:00`) : new Date();
  base.setMonth(base.getMonth() + 1);
  return base.toISOString().slice(0, 10);
}

function formatDate(value: string | null): string {
  if (!value) return 'Sin registro';
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

function inspectedThisMonth(value: string | null): boolean {
  if (!value) return false;
  const today = new Date();
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth()
  );
}

function missionForRound(
  missions: SstCampaignMission[],
  code: string,
): SstCampaignMission | undefined {
  return missions.find((mission) => mission.code === code);
}

function RoundSummary({
  mission,
  definition,
}: {
  mission?: SstCampaignMission;
  definition: RoundDefinition;
}) {
  const target = mission?.target_count ?? 0;
  const completed = mission?.completed_count ?? 0;
  const percent = mission?.progress ?? 0;
  return (
    <article className="inspection-summary-card">
      <span className="inspection-summary-card__icon" aria-hidden="true">
        {definition.icon}
      </span>
      <div>
        <span className="stat-label">{definition.shortLabel}</span>
        <strong>
          {target > 0 ? `${completed} de ${target}` : 'Sin elementos'}
        </strong>
        <div className="campaign-progress" aria-hidden="true">
          <span style={{ width: `${percent}%` }} />
        </div>
      </div>
    </article>
  );
}

function AreaInspectionRound({ canManage }: { canManage: boolean }) {
  const { data, isLoading, isError } = useGetHygieneAreasQuery();
  const [updateCharacterization, updateState] =
    useUpdateHygieneCharacterizationMutation();
  const [readActions] = tenantApi.useLazyGetSstManagementRecordsQuery();
  const [createRecord, createState] = useCreateSstManagementRecordMutation();
  const { uploadPdf } = useStandardEvidenceUpload();
  const [selected, setSelected] = useState<HygieneArea | null>(null);
  const guide = useGuideContext();
  const [params] = useSearchParams();
  const tenant = useAppSelector((s) => s.auth.context?.tenant_id) ?? '';
  const areaId = params.get('areaControl') ?? '';
  const controlId = params.get('control') ?? '';
  const focused = !!(areaId && controlId);
  const pending = areaResultsApi.useAreaPendingQuery(
    { tenant, year: guide.year, area: areaId },
    {
      skip: !tenant || !focused || !data?.items.some((a) => a.id === areaId),
      refetchOnMountOrArgChange: true,
    },
  );
  const control = pending.currentData?.items.find((c) => c.id === controlId);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState<null | (() => Promise<void>)>(null);
  const controlKey = 'control-' + controlId;
  const lockedYear = focused || !!guide.id;
  const [inspectionDate, setInspectionDate] = useState(todayLocal());
  const [nextDate, setNextDate] = useState(addMonthLocal(todayLocal()));
  const [checklist, setChecklist] = useState<Record<string, ChecklistState>>(
    {},
  );
  const [findings, setFindings] = useState('');
  const [actions, setActions] = useState('');
  const [notifyUser,setNotifyUser]=useState<string>();
  const [responsible, setResponsible] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planUrl, setPlanUrl] = useState<string>();
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const areas = useMemo(() => data?.items ?? [], [data?.items]);

  const summary = useMemo(() => {
    const inspected = areas.filter((area) =>
      inspectedThisMonth(area.last_inspection_at),
    ).length;
    const pending = areas.length - inspected;
    return {
      total: areas.length,
      inspected,
      pending,
      percent:
        areas.length > 0 ? Math.round((inspected / areas.length) * 100) : 0,
    };
  }, [areas]);

  function openInspection(area: HygieneArea) {
    setSelected(area);
    const date =
      !lockedYear || todayLocal().startsWith(guide.year + '-')
        ? todayLocal()
        : '';
    setInspectionDate(date);
    setNextDate(date ? addMonthLocal(date) : '');
    setChecklist({});
    setFindings('');
    setActions('');
    setNotifyUser(undefined);
    setResponsible(control?.responsible ?? '');
    setFile(null);
    setError(null);
    setPlanUrl(undefined);
    setNotice(null);
  }

  function setItem(key: string, value: ChecklistState) {
    setChecklist((current) => ({ ...current, [key]: value }));
  }

  const guideYear = lockedYear
    ? guide.year
    : Number(inspectionDate.slice(0, 4));
  const guides = useGuides(guideYear, (!selected && !guide.id) || !guideYear);
  const linked = guides.active.find((g) => g.item.id === guide.id);
  const areasForGuide = new Set(linked?.links.map((l) => l.area_id));
  const checks = [
    ...(focused && control
      ? [
          {
            key: controlKey,
            label: 'Verificar · ' + control.description,
            hint: [
              control.hazard_name,
              control.task,
              control.position_name,
              control.annual_nr == null
                ? 'Sin NR anual'
                : 'NR ' + control.annual_nr,
            ]
              .filter(Boolean)
              .join(' · '),
          },
        ]
      : []),
    ...AREA_CHECKLIST,
    ...guides.active.flatMap(({ item, data, links }) =>
      links.some((l) => l.area_id === selected?.id)
        ? data.inspection.map((label, index) => ({
            key: [guideYear, item.id, item.revision, index].join('-'),
            label,
            hint: 'GTC 45 · ' + item.label,
          }))
        : [],
    ),
  ];

  async function saveInspection() {
    if (!selected || !canManage || busy) return;
    if (
      focused &&
      (!control ||
        selected.id !== areaId ||
        pending.isFetching ||
        pending.isError)
    )
      return setError('El control no está disponible en esta área y vigencia.');
    setError(null);
    setPlanUrl(undefined);
    setNotice(null);
    if (
      !inspectionDate ||
      (lockedYear && !inspectionDate.startsWith(guide.year + '-'))
    )
      return setError(
        'Registra la fecha real de inspección de la vigencia ' +
          guideYear +
          '.',
      );
    if (guides.board && !guides.board.editable)
      return setError('La vigencia de la inspección no está abierta.');
    if (!guideYear || guides.q.isFetching || guides.q.isError)
      return setError(
        'Verifica la fecha y espera a que se consulten los puntos del tablero.',
      );
    if (checks.some((item) => !checklist[item.key]))
      return setError(
        'Responde todos los puntos antes de cerrar la inspección.',
      );
    const entries = checks.map((item) => ({
      key: item.key,
      label: item.label,
      status: checklist[item.key],
    }));
    const hasFindings = entries.some((entry) => entry.status === 'finding');
    if (hasFindings && !findings.trim()) {
      setError(
        'Describe el hallazgo encontrado para poder cerrar la inspección.',
      );
      return;
    }
    if (hasFindings && !actions.trim()) {
      setError('Registra la acción correctiva para el hallazgo.');
      return;
    }
    if (nextDate && nextDate <= inspectionDate)
      return setError(
        'La próxima inspección debe ser posterior a la fecha de inspección.',
      );
    if (focused && hasFindings && !responsible.trim())
      return setError('Indica el responsable de la acción correctiva.');
    const origin =
      focused && control
        ? {
            risk_control_id: control.id,
            risk_assessment_id: control.risk_assessment_id,
            hazard_name: control.hazard_name,
            control_description: control.description,
            control_result: checklist[controlKey],
            annual_nr: control.annual_nr,
            risk_year: guideYear,
          }
        : {};
    setBusy(true);
    try {
      let evidencePath: string | null = null;
      let evidenceName: string | null = null;
      if (file) {
        evidencePath = await uploadPdf(file);
        evidenceName = file.name;
      }
      const result = hasFindings
        ? entries.some((entry) => entry.status === 'finding')
          ? 'with_findings'
          : 'ok'
        : 'ok';
      const description = [
        `Inspección mensual del área ${selected.name}.`,
        `Resultado: ${result === 'ok' ? 'sin hallazgos' : 'con hallazgos'}.`,
        ...entries.map(
          (entry) =>
            `${entry.label}: ${CHECKLIST_LABELS[entry.status] ?? entry.status}.`,
        ),
        findings.trim() ? `Hallazgos: ${findings.trim()}` : '',
        actions.trim() ? `Acción correctiva: ${actions.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const inspection = await createRecord({
        record_type: 'inspeccion',
        standard_codes: ['3.1.8', '3.1.9', '4.2.4'],
        title: `Inspección de área · ${selected.name}`,
        description,
        site_id: selected.site_id,
        start_date: inspectionDate,
        due_date: nextDate || null,
        status: 'completed',
        progress: 100,
        evidence_path: evidencePath,
        evidence_name: evidenceName,
        metadata: {
          area_id: selected.id,
          area_name: selected.name,
          ...origin,
          inspection_date: inspectionDate,
          next_date: nextDate || null,
          result,
          checklist: entries,
          findings: findings.trim() || null,
          corrective_action: actions.trim() || null,
          responsible: responsible.trim() || null,
        },
      }).unwrap();

      let areaUpdated = false;
      let actionAttempted = false;
      const finish = async () => {
        if (!areaUpdated) {
          await updateCharacterization({
            areaId: selected.id,
            body: {
              is_radiation_area: selected.is_radiation_area,
              process_description: selected.process_description,
              worker_count: selected.worker_count,
              work_schedule: selected.work_schedule,
              hazards: selected.hazards,
              last_inspection_at: inspectionDate,
              status:
                selected.characterization_status === 'pending'
                  ? 'characterized'
                  : selected.characterization_status,
            },
          }).unwrap();

          areaUpdated = true;
        }
        if (hasFindings && actions.trim()) {
          const alreadyCreated =
            actionAttempted &&
            (
              await readActions(
                {
                  record_type: 'mejora',
                  site_id: selected.site_id ?? undefined,
                },
                false,
              ).unwrap()
            ).items.find(
              (row) => row.metadata?.inspection_record_id === inspection.id,
            );
          actionAttempted = true;
          const correction = alreadyCreated || await createRecord({
              responsible_user_id: notifyUser ?? null,
              record_type: 'mejora',
              standard_codes: ['7.1.1', '7.1.2'],
              title: `Acción correctiva · ${selected.name}`,
              description: `Origen: inspección de área del ${formatDate(
                inspectionDate,
              )}.\nHallazgo: ${findings.trim()}\nAcción: ${actions.trim()}`,
              site_id: selected.site_id,
              start_date: inspectionDate,
              due_date: nextDate || addMonthLocal(inspectionDate),
              status: 'planned',
              progress: 0,
              metadata: {
                source: 'area_inspection',
                ...(checklist[controlKey] === 'finding' ? origin : {}),
                inspection_record_id: inspection.id,
                corrective_action: actions.trim(),
                area_name: selected.name,
                area_id: selected.id,
                responsible: responsible.trim() || null,
              },
            }).unwrap();
          const due = nextDate || addMonthLocal(inspectionDate);
          setPlanUrl(inspectionPlanUrl(correction.id, Number(due.slice(0, 4))));
        }

        setRetry(null);
        setSelected(null);
        setNotice(
          hasFindings
            ? 'Inspección guardada. La acción correctiva quedó registrada en Mejora.'
            : 'Inspección guardada. El área quedó al día en la ronda mensual.',
        );
      };
      const complete = async () => {
        setBusy(true);
        try {
          await finish();
        } catch {
          setError(
            areaUpdated
              ? 'Inspección guardada. No se confirmó la acción correctiva en Mejora.'
              : 'Inspección guardada. Falta actualizar el seguimiento del área.',
          );
          setRetry(() => complete);
        } finally {
          setBusy(false);
        }
      };
      await complete();
    } catch (err) {
      setBusy(false);
      const message =
        err && typeof err === 'object' && 'data' in err
          ? String(
              (err as { data?: { error?: { message?: string } } }).data?.error
                ?.message ?? 'No se pudo guardar la inspección.',
            )
          : err instanceof Error
            ? err.message
            : 'No se pudo guardar la inspección.';
      setError(message);
    }
  }

  if (isLoading) {
    return (
      <div className="inspection-empty">
        <p>Cargando áreas de trabajo…</p>
      </div>
    );
  }

  if (isError) {
    return (
      <Alert tone="error">
        No se pudieron cargar las áreas. Revisa tus permisos de SST.
      </Alert>
    );
  }

  return (
    <div className="inspection-areas">
      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
          {planUrl && <p><Link to={planUrl}>Programar corrección en el plan anual</Link></p>}
        </Alert>
      )}
      <div className="inspection-areas__summary">
        <div>
          <span className="stat-label">Áreas inspeccionadas este mes</span>
          <strong>
            {summary.inspected} de {summary.total}
          </strong>
          <div className="campaign-progress" aria-hidden="true">
            <span style={{ width: `${summary.percent}%` }} />
          </div>
        </div>
        <p>
          La ronda cuenta cada área inspeccionada una vez al mes. Si un área no
          aplica, registra el motivo en la observación.
        </p>
      </div>

      {focused && (
        <div className="row-actions">
          <p role="status">
            {pending.isFetching
              ? 'Consultando control…'
              : pending.isError || !control
                ? 'Control no disponible en esta área y vigencia.'
                : [guide.year, control.hazard_name, control.description]
                    .filter(Boolean)
                    .join(' · ')}
          </p>
          <Link to={'/app/sst/inspecciones?type=areas&year=' + guide.year}>
            Todas las áreas
          </Link>
        </div>
      )}
      {guide.id && (
        <p role="status">
          Tablero maestro · {guide.year} ·{' '}
          {guides.q.isFetching
            ? 'Consultando áreas…'
            : guides.q.isError
              ? 'No se pudieron consultar los vínculos.'
              : linked
                ? linked.item.label +
                  ' · Áreas vinculadas en GTC 45 (' +
                  areasForGuide.size +
                  ')'
                : 'Sin ficha activa en esta vigencia.'}
        </p>
      )}
      {areas.length === 0 && (
        <div className="inspection-empty">
          <strong>Aún no hay áreas registradas.</strong>
          <p>
            Crea las áreas de trabajo en Higiene y seguridad para poder
            inspeccionarlas.
          </p>
          <Link
            to="/app/sst/riesgos?seccion=higiene"
            className="button button--primary"
          >
            Crear áreas
          </Link>
        </div>
      )}

      <RecordViews
        title="Inspecciones por área"
        grid="inspection-area-grid"
        columns={['Área y sede', 'Seguimiento', 'Acciones']}
      >
        {(matrix) =>
          areas
            .filter(
              (area) =>
                !focused ||
                (area.id === areaId &&
                  control &&
                  !pending.isError &&
                  !pending.isFetching),
            )
            .map((area) => {
              const done = inspectedThisMonth(area.last_inspection_at);
              const cellAreaysede = (
                <div className="inspection-area-card__head">
                  <div>
                    <strong>{area.name}</strong>
                    {areasForGuide.has(area.id) && (
                      <span className="module-chip">Vinculada al peligro</span>
                    )}
                    <span className="table-secondary">
                      {area.site_name ?? 'Sin sede'} · {area.worker_count ?? 0}{' '}
                      trabajadores
                    </span>
                  </div>
                  <span
                    className={
                      done ? 'badge badge--approved' : 'badge badge--pending'
                    }
                  >
                    {done ? 'Al día' : 'Pendiente'}
                  </span>
                </div>
              );
              const cellSeguimiento = (
                <p className="inspection-area-card__meta">
                  Última inspección: {formatDate(area.last_inspection_at)}
                </p>
              );
              const cellAcciones = (
                <div className="row-actions">
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => openInspection(area)}
                  >
                    Ver checklist
                  </button>
                  <button
                    type="button"
                    className={`button button--small ${done ? 'button--ghost' : 'button--primary'}`}
                    onClick={() => openInspection(area)}
                    disabled={!canManage}
                  >
                    {done ? 'Volver a inspeccionar' : 'Inspeccionar'}
                  </button>
                </div>
              );
              return matrix ? (
                <tr key={area.id}>
                  <td>{cellAreaysede}</td>
                  <td>{cellSeguimiento}</td>
                  <td>{cellAcciones}</td>
                </tr>
              ) : (
                <article
                  key={area.id}
                  className={`inspection-area-card${done ? ' inspection-area-card--done' : ''}`}
                >
                  {cellAreaysede}
                  {cellSeguimiento}
                  {cellAcciones}
                </article>
              );
            })
        }
      </RecordViews>

      <FullScreenView
        open={Boolean(selected)}
        title={`Inspección · ${selected?.name ?? 'Área'}`}
        eyebrow="SST · Hacer · Áreas de trabajo"
        onClose={() => {
          if (!busy && !retry) setSelected(null);
        }}
      >
        {selected && (
          <div className="form-section inspection-form">
            {error && (
              <Alert tone="error" onClose={() => setError(null)}>
                {error}
              </Alert>
            )}
            {retry && (
              <div className="row-actions">
                <button
                  className="button"
                  disabled={busy}
                  onClick={() => void retry()}
                >
                  Reintentar paso pendiente
                </button>
                <button
                  className="button"
                  disabled={busy}
                  onClick={() => {
                    setRetry(null);
                    setSelected(null);
                    setNotice('Inspección guardada con seguimiento pendiente.');
                  }}
                >
                  Cerrar con seguimiento pendiente
                </button>
              </div>
            )}
            <fieldset
              disabled={busy || !!retry}
              style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
            >
              <div className="inspection-form__grid">
                <label className="field">
                  <span>Fecha de inspección</span>
                  <input
                    className="input"
                    type="date"
                    min={lockedYear ? guide.year + '-01-01' : undefined}
                    max={lockedYear ? guide.year + '-12-31' : undefined}
                    value={inspectionDate}
                    onChange={(event) => {
                      setInspectionDate(event.target.value);
                      setNextDate(
                        event.target.value
                          ? addMonthLocal(event.target.value)
                          : '',
                      );
                      setChecklist({});
                    }}
                  />
                </label>
                <label className="field">
                  <span>Próxima inspección</span>
                  <input
                    className="input"
                    type="date"
                    value={nextDate}
                    onChange={(event) => setNextDate(event.target.value)}
                  />
                </label>
              </div>

              <div className="inspection-checklist">
                <div className="inspection-checklist__head">
                  <h4>Checklist del área</h4>
                  <p>Marca cada punto. Un hallazgo exige acción correctiva.</p>
                </div>
                {guides.q.isError && (
                  <button type="button" onClick={() => guides.q.refetch()}>
                    Reintentar consulta del tablero
                  </button>
                )}
                {checks.map((item) => (
                  <div key={item.key} className="inspection-checklist__item">
                    <div>
                      <strong>{item.label}</strong>
                      <span>{item.hint}</span>
                    </div>
                    <div
                      className="inspection-checklist__options"
                      role="group"
                      aria-label={item.label}
                    >
                      {(['ok', 'finding', 'na'] as ChecklistState[]).map(
                        (value) => (
                          <button
                            key={value}
                            type="button"
                            className={`inspection-choice inspection-choice--${value}${
                              checklist[item.key] === value ? ' is-active' : ''
                            }`}
                            aria-pressed={checklist[item.key] === value}
                            onClick={() => setItem(item.key, value)}
                          >
                            {CHECKLIST_LABELS[value]}
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <label className="field">
                <span>Hallazgos</span>
                <textarea
                  className="input"
                  rows={3}
                  value={findings}
                  onChange={(event) => setFindings(event.target.value)}
                  placeholder="Describe qué se encontró fuera de estándar."
                />
              </label>
              <label className="field">
                <span>Acción correctiva</span>
                <textarea
                  className="input"
                  rows={3}
                  value={actions}
                  onChange={(event) => setActions(event.target.value)}
                  placeholder="Qué se hará, cuándo y con qué evidencia de cierre."
                />
              </label>
              <DeadlineAccount value={notifyUser} change={setNotifyUser} />
              <label className="field">
                <span>Responsable de la acción</span>
                <input
                  className="input"
                  value={responsible}
                  onChange={(event) => setResponsible(event.target.value)}
                  placeholder="Nombre o cargo"
                />
              </label>

              <input
                ref={fileRef}
                type="file"
                accept="application/pdf"
                className="sr-only"
                aria-label="Evidencia de la inspección"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <div className="row-actions">
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => fileRef.current?.click()}
                >
                  {file ? `Cambiar ${file.name}` : 'Adjuntar evidencia (PDF)'}
                </button>
              </div>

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
                  onClick={() => void saveInspection()}
                  disabled={
                    updateState.isLoading || createState.isLoading || !canManage
                  }
                >
                  {updateState.isLoading || createState.isLoading
                    ? 'Guardando…'
                    : 'Guardar inspección'}
                </button>
              </div>
            </fieldset>
          </div>
        )}
      </FullScreenView>
    </div>
  );
}

export function SstInspectionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const context = useAppSelector((state) => state.auth.context);
  const canManage = Boolean(
    context?.permissions.includes('sst.manage') && !context.read_only,
  );
  const requested = searchParams.get('type');
  const tab: RoundTab = ROUND.some((item) => item.id === requested)
    ? (requested as RoundTab)
    : 'botiquines';
  const { data: campaign } = useGetSstCampaignQuery(
    {
      year: CURRENT_YEAR,
      month: CURRENT_MONTH,
    },
    { refetchOnMountOrArgChange: true },
  );
  const definition = ROUND.find((item) => item.id === tab) ?? ROUND[0]!;
  const missions = campaign?.inspection_round.missions ?? [];
  const activeMission = missionForRound(missions, definition.missionCode);

  function selectTab(next: RoundTab) {
    const params = new URLSearchParams(searchParams);
    params.set('type', next);
    setSearchParams(params, { replace: true });
  }

  return (
    <section className="panel panel--module inspection-page">
      <div className="inspection-hero">
        <div>
          <span className="module-chip">SST · Hacer</span>
          <h2>Inspecciones del mes</h2>
          <p>
            Cuatro frentes del mes, más camillas y recursos de emergencia. Cada
            inspección deja checklist, resultado, evidencia y próxima fecha. Los
            hallazgos generan una acción correctiva.
          </p>
        </div>
        {campaign && (
          <div className="inspection-hero__score">
            <span className="stat-label">Ronda del mes</span>
            <strong>{campaign.inspection_round.percent}%</strong>
            <span className="table-secondary">
              {campaign.inspection_round.completed} de{' '}
              {campaign.inspection_round.total} frentes cerrados
            </span>
          </div>
        )}
      </div>

      <div className="inspection-summary-grid">
        {ROUND.map((item) => (
          <RoundSummary
            key={item.id}
            definition={item}
            mission={missionForRound(missions, item.missionCode)}
          />
        ))}
      </div>

      <Subnav>
        <div
          className="inspection-tabs"
          role="tablist"
          aria-label="Frentes de inspección"
        >
          {ROUND.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`inspection-tab${tab === item.id ? ' is-active' : ''}`}
              onClick={() => selectTab(item.id)}
            >
              <span aria-hidden="true">{item.icon}</span>
              {item.label}
              {missionForRound(missions, item.missionCode)?.status ===
                'completed' && <span aria-label="Completada">✓</span>}
            </button>
          ))}
        </div>
      </Subnav>

      <div className="inspection-body">
        <div className="inspection-body__head">
          <div>
            <span className="eyebrow">
              Frente {ROUND.indexOf(definition) + 1} de {ROUND.length}
            </span>
            <h3>{definition.title}</h3>
            <p>{definition.description}</p>
          </div>
          {activeMission && (
            <span
              className={`badge ${
                activeMission.status === 'completed'
                  ? 'badge--approved'
                  : activeMission.status === 'overdue'
                    ? 'badge--rejected'
                    : 'badge--pending'
              }`}
            >
              {activeMission.completed_count} de {activeMission.target_count}
            </span>
          )}
        </div>

        {tab === 'areas' ? (
          <AreaInspectionRound canManage={canManage} />
        ) : (
          <SstEquipmentPanel
            canManage={canManage}
            categoryFilter={definition.categoryFilter}
            defaultCategory={definition.defaultCategory}
            title={definition.title}
            description={definition.description}
            showExpirations={
              definition.id === 'botiquines' || definition.id === 'derrames'
            }
            showEppLink={false}
          />
        )}
      </div>
    </section>
  );
}
