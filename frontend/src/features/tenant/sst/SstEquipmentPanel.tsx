import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { Modal } from '../../../components/Modal';
import { queryErrorMessage } from '../../../lib/api';
import { formatDateOnly } from '../../../lib/format';
import { OpenFileButton } from '../OpenFileButton';
import {
  useCreateSstEquipmentEventMutation,
  useCreateSstEquipmentMutation,
  useDeleteSstEquipmentEventMutation,
  useGetAreasQuery,
  useGetSstEquipmentEventsQuery,
  useGetSstEquipmentQuery,
  useGetTenantSitesQuery,
  useUpdateSstEquipmentMutation,
  type SstEquipment,
  type SstEquipmentEvent,
  type SstEquipmentEventKind,
  type SstEquipmentRiskFactor,
  type SstEquipmentStatus,
} from '../../api/tenantApi';
import { useStandardEvidenceUpload } from './useStandardEvidenceUpload';

const RISK_FACTORS: Array<{
  value: SstEquipmentRiskFactor;
  label: string;
}> = [
  { value: 'vibration', label: 'Vibración' },
  { value: 'lighting', label: 'Iluminación' },
  { value: 'radiation', label: 'Radiación' },
  { value: 'temperature', label: 'Temperatura' },
  { value: 'noise', label: 'Ruido' },
  { value: 'electrical', label: 'Eléctrico' },
  { value: 'mechanical', label: 'Mecánico' },
  { value: 'chemical', label: 'Químico' },
  { value: 'biological', label: 'Biológico' },
  { value: 'ergonomic', label: 'Ergonómico' },
  { value: 'other', label: 'Otro' },
];

const STATUS_LABELS: Record<SstEquipmentStatus, string> = {
  active: 'Activo',
  in_maintenance: 'En mantenimiento',
  retired: 'De baja',
};

const STATUS_CLASSES: Record<SstEquipmentStatus, string> = {
  active: 'badge--self-compliant',
  in_maintenance: 'badge--self-partial',
  retired: 'badge--self-non-compliant',
};

const EVENT_LABELS: Record<SstEquipmentEventKind, string> = {
  inspection: 'Inspección',
  maintenance: 'Mantenimiento',
  movement: 'Traslado',
  retirement: 'Baja',
};

const RESULT_LABELS: Record<string, string> = {
  ok: 'Sin hallazgos',
  with_findings: 'Con hallazgos',
  critical: 'Crítico',
  not_applicable: 'No aplica',
};

function todayLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function riskLabel(value: SstEquipmentRiskFactor): string {
  return RISK_FACTORS.find((item) => item.value === value)?.label ?? value;
}

function isOverdue(value: string | null): boolean {
  return Boolean(value && value < todayLocal());
}

interface EquipmentDraft {
  name: string;
  code: string;
  category: string;
  brand: string;
  model: string;
  serialNumber: string;
  siteId: string;
  areaId: string;
  locationDetail: string;
  acquisitionDate: string;
  usefulLife: string;
  status: SstEquipmentStatus;
  riskLevel: string;
  riskFactors: SstEquipmentRiskFactor[];
  otherRisks: string;
  notes: string;
  technicalSheet: File | null;
  technicalSheetPath: string;
  technicalSheetName: string;
}

interface EventDraft {
  kind: SstEquipmentEventKind;
  eventDate: string;
  nextDate: string;
  result: string;
  inspectorName: string;
  provider: string;
  maintenanceType: string;
  cost: string;
  findings: string;
  actions: string;
  toSiteId: string;
  toAreaId: string;
  evidence: File | null;
}

function emptyEquipmentDraft(): EquipmentDraft {
  return {
    name: '',
    code: '',
    category: '',
    brand: '',
    model: '',
    serialNumber: '',
    siteId: '',
    areaId: '',
    locationDetail: '',
    acquisitionDate: '',
    usefulLife: '',
    status: 'active',
    riskLevel: '',
    riskFactors: [],
    otherRisks: '',
    notes: '',
    technicalSheet: null,
    technicalSheetPath: '',
    technicalSheetName: '',
  };
}

function emptyEventDraft(
  kind: SstEquipmentEventKind,
  equipment?: SstEquipment,
): EventDraft {
  return {
    kind,
    eventDate: todayLocal(),
    nextDate: '',
    result: kind === 'inspection' ? 'ok' : '',
    inspectorName: '',
    provider: '',
    maintenanceType: 'Preventivo',
    cost: '',
    findings: '',
    actions: '',
    toSiteId: equipment?.site_id ?? '',
    toAreaId: equipment?.area_id ?? '',
    evidence: null,
  };
}

function equipmentToDraft(equipment: SstEquipment): EquipmentDraft {
  return {
    name: equipment.name,
    code: equipment.code ?? '',
    category: equipment.category ?? '',
    brand: equipment.brand ?? '',
    model: equipment.model ?? '',
    serialNumber: equipment.serial_number ?? '',
    siteId: equipment.site_id ?? '',
    areaId: equipment.area_id ?? '',
    locationDetail: equipment.location_detail ?? '',
    acquisitionDate: equipment.acquisition_date ?? '',
    usefulLife:
      equipment.useful_life_years === null
        ? ''
        : String(equipment.useful_life_years),
    status: equipment.status,
    riskLevel: equipment.risk_level ?? '',
    riskFactors: equipment.risk_factors ?? [],
    otherRisks: equipment.other_risks ?? '',
    notes: equipment.notes ?? '',
    technicalSheet: null,
    technicalSheetPath: equipment.technical_sheet_path ?? '',
    technicalSheetName: equipment.technical_sheet_name ?? '',
  };
}

export function SstEquipmentPanel({
  canManage,
}: {
  canManage: boolean;
}) {
  const { data, isLoading, isError, error } = useGetSstEquipmentQuery({});
  const { data: eventsData } = useGetSstEquipmentEventsQuery({});
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: areasData } = useGetAreasQuery();
  const [createEquipment, { isLoading: creating }] =
    useCreateSstEquipmentMutation();
  const [updateEquipment, { isLoading: updating }] =
    useUpdateSstEquipmentMutation();
  const [createEvent, { isLoading: creatingEvent }] =
    useCreateSstEquipmentEventMutation();
  const [deleteEvent] = useDeleteSstEquipmentEventMutation();
  const { uploadPdf } = useStandardEvidenceUpload();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SstEquipmentStatus>(
    'all',
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [equipmentModalOpen, setEquipmentModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<EquipmentDraft>(emptyEquipmentDraft);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventDraft, setEventDraft] = useState<EventDraft>(() =>
    emptyEventDraft('inspection'),
  );
  const [eventEquipmentId, setEventEquipmentId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const equipment = data?.items ?? [];
  const events = eventsData?.items ?? [];
  const sites = sitesData?.items ?? [];
  const areas = areasData?.items ?? [];

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return equipment.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!term) return true;
      return `${item.name} ${item.code ?? ''} ${item.serial_number ?? ''} ${
        item.category ?? ''
      }`
        .toLowerCase()
        .includes(term);
    });
  }, [equipment, search, statusFilter]);

  const selected = equipment.find((item) => item.id === selectedId) ?? null;
  const selectedEvents = useMemo(
    () =>
      events
        .filter((event) => event.equipment_id === selectedId)
        .sort((a, b) => b.event_date.localeCompare(a.event_date)),
    [events, selectedId],
  );

  const summary = useMemo(() => {
    const active = equipment.filter((item) => item.status === 'active').length;
    const inMaintenance = equipment.filter(
      (item) => item.status === 'in_maintenance',
    ).length;
    const retired = equipment.filter((item) => item.status === 'retired').length;
    const overdueInspections = equipment.filter((item) =>
      isOverdue(item.next_inspection_at),
    ).length;
    const overdueMaintenance = equipment.filter((item) =>
      isOverdue(item.next_maintenance_at),
    ).length;
    return {
      total: equipment.length,
      active,
      inMaintenance,
      retired,
      overdueInspections,
      overdueMaintenance,
    };
  }, [equipment]);

  const formAreas = useMemo(
    () =>
      draft.siteId
        ? areas.filter((area) => area.site_id === draft.siteId)
        : areas,
    [areas, draft.siteId],
  );

  const eventAreas = useMemo(
    () =>
      eventDraft.toSiteId
        ? areas.filter((area) => area.site_id === eventDraft.toSiteId)
        : areas,
    [areas, eventDraft.toSiteId],
  );

  function openCreate() {
    setEditingId(null);
    setDraft(emptyEquipmentDraft());
    setEquipmentModalOpen(true);
    setErrorMessage(null);
  }

  function openEdit(item: SstEquipment) {
    setEditingId(item.id);
    setDraft(equipmentToDraft(item));
    setEquipmentModalOpen(true);
    setErrorMessage(null);
  }

  function openEvent(kind: SstEquipmentEventKind, item: SstEquipment) {
    setEventEquipmentId(item.id);
    setEventDraft(emptyEventDraft(kind, item));
    setEventModalOpen(true);
    setErrorMessage(null);
  }

  async function saveEquipment() {
    setErrorMessage(null);
    setNotice(null);
    if (draft.name.trim().length < 2) {
      setErrorMessage('Escribe el nombre del equipo.');
      return;
    }
    try {
      let technicalSheetPath = draft.technicalSheetPath;
      let technicalSheetName = draft.technicalSheetName;
      if (draft.technicalSheet) {
        technicalSheetPath = await uploadPdf(draft.technicalSheet);
        technicalSheetName = draft.technicalSheet.name;
      }
      const body = {
        name: draft.name.trim(),
        code: draft.code.trim() || null,
        category: draft.category.trim() || null,
        brand: draft.brand.trim() || null,
        model: draft.model.trim() || null,
        serial_number: draft.serialNumber.trim() || null,
        site_id: draft.siteId || null,
        area_id: draft.areaId || null,
        location_detail: draft.locationDetail.trim() || null,
        acquisition_date: draft.acquisitionDate || null,
        useful_life_years: draft.usefulLife
          ? Number(draft.usefulLife)
          : null,
        status: draft.status,
        risk_level: draft.riskLevel || null,
        risk_factors: draft.riskFactors,
        other_risks: draft.otherRisks.trim() || null,
        notes: draft.notes.trim() || null,
        technical_sheet_path: technicalSheetPath || null,
        technical_sheet_name: technicalSheetName || null,
      };
      if (editingId) {
        await updateEquipment({ id: editingId, body }).unwrap();
        setNotice('Equipo actualizado.');
        setSelectedId(editingId);
      } else {
        const created = await createEquipment(body).unwrap();
        setNotice('Equipo creado. Ya puedes registrar inspecciones y mantenimientos.');
        setSelectedId(created.id);
      }
      setEquipmentModalOpen(false);
    } catch (saveError) {
      setErrorMessage(
        queryErrorMessage(saveError, 'No se pudo guardar el equipo.'),
      );
    }
  }

  async function saveEvent() {
    if (!eventEquipmentId) return;
    setErrorMessage(null);
    setNotice(null);
    if (eventDraft.kind === 'retirement' && !eventDraft.findings.trim()) {
      setErrorMessage('Escribe el motivo de la baja del equipo.');
      return;
    }
    if (
      eventDraft.kind === 'movement' &&
      !eventDraft.toSiteId &&
      !eventDraft.toAreaId
    ) {
      setErrorMessage('Selecciona la sede o el área de destino.');
      return;
    }
    try {
      let evidencePath: string | null = null;
      let evidenceName: string | null = null;
      if (eventDraft.evidence) {
        evidencePath = await uploadPdf(eventDraft.evidence);
        evidenceName = eventDraft.evidence.name;
      }
      await createEvent({
        equipmentId: eventEquipmentId,
        body: {
          kind: eventDraft.kind,
          event_date: eventDraft.eventDate,
          next_date: eventDraft.nextDate || null,
          result:
            eventDraft.kind === 'inspection'
              ? eventDraft.result || 'ok'
              : null,
          inspector_name:
            eventDraft.kind === 'inspection'
              ? eventDraft.inspectorName.trim() || 'SST'
              : null,
          provider:
            eventDraft.kind === 'maintenance'
              ? eventDraft.provider.trim() || null
              : null,
          cost:
            eventDraft.kind === 'maintenance' && eventDraft.cost
              ? Number(eventDraft.cost)
              : null,
          findings: eventDraft.findings.trim() || null,
          actions: eventDraft.actions.trim() || null,
          to_site_id:
            eventDraft.kind === 'movement' ? eventDraft.toSiteId || null : null,
          to_area_id:
            eventDraft.kind === 'movement' ? eventDraft.toAreaId || null : null,
          evidence_path: evidencePath,
          evidence_name: evidenceName,
          metadata:
            eventDraft.kind === 'maintenance'
              ? { maintenance_type: eventDraft.maintenanceType }
              : {},
        },
      }).unwrap();
      setNotice(
        eventDraft.kind === 'retirement'
          ? 'Equipo dado de baja. Puedes registrar la compra de reemplazo en 2.9.1.'
          : `${EVENT_LABELS[eventDraft.kind]} registrado y disponible para la matriz del estándar.`,
      );
      setEventModalOpen(false);
    } catch (saveError) {
      setErrorMessage(
        queryErrorMessage(saveError, 'No se pudo registrar el evento del equipo.'),
      );
    }
  }

  async function removeEvent(event: SstEquipmentEvent) {
    if (!window.confirm(`¿Eliminar el ${EVENT_LABELS[event.kind].toLowerCase()} del ${formatDateOnly(event.event_date)}?`)) {
      return;
    }
    try {
      await deleteEvent({
        equipmentId: event.equipment_id,
        eventId: event.id,
      }).unwrap();
      setNotice('Evento eliminado.');
    } catch (deleteError) {
      setErrorMessage(
        queryErrorMessage(deleteError, 'No se pudo eliminar el evento.'),
      );
    }
  }

  return (
    <section className="equipment-panel" aria-labelledby="equipment-panel-title">
      <div className="form-section-heading">
        <span className="module-chip">SST · Operación</span>
        <h3 id="equipment-panel-title">Equipos, inspecciones y mantenimiento</h3>
        <p>
          Crea equipos o instalaciones, asígnalos a una sede o área, registra su
          ficha técnica, riesgos de vibración, iluminación, radiación,
          temperatura y otros. Las inspecciones y mantenimientos registrados
          aquí se agregan automáticamente a las matrices 4.2.4 y 4.2.5.
        </p>
      </div>

      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {errorMessage && (
        <Alert tone="error" onClose={() => setErrorMessage(null)}>
          {errorMessage}
        </Alert>
      )}
      {isError && (
        <Alert tone="error">
          {queryErrorMessage(error, 'No se pudieron cargar los equipos.')}
        </Alert>
      )}

      <div className="equipment-panel__summary">
        <div>
          <span className="stat-label">Equipos</span>
          <strong>{summary.total}</strong>
        </div>
        <div>
          <span className="stat-label">Activos</span>
          <strong>{summary.active}</strong>
        </div>
        <div>
          <span className="stat-label">En mantenimiento</span>
          <strong>{summary.inMaintenance}</strong>
        </div>
        <div>
          <span className="stat-label">De baja</span>
          <strong>{summary.retired}</strong>
        </div>
        <div>
          <span className="stat-label">Inspecciones vencidas</span>
          <strong>{summary.overdueInspections}</strong>
        </div>
        <div>
          <span className="stat-label">Mantenimientos vencidos</span>
          <strong>{summary.overdueMaintenance}</strong>
        </div>
      </div>

      <div className="equipment-panel__actions">
        <div className="row-actions">
          {canManage && (
            <button
              type="button"
              className="button button--primary"
              onClick={openCreate}
            >
              + Nuevo equipo
            </button>
          )}
          <Link
            to="/app/sst/operacion/entrega-epp"
            className="button button--ghost"
          >
            Entregar EPP desde el teléfono
          </Link>
        </div>
        <div className="row-actions">
          <label className="field field--compact">
            <span>Buscar equipo</span>
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre, código o serial"
            />
          </label>
          <label className="field field--compact">
            <span>Estado</span>
            <select
              className="input"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as 'all' | SstEquipmentStatus)
              }
            >
              <option value="all">Todos</option>
              <option value="active">Activo</option>
              <option value="in_maintenance">En mantenimiento</option>
              <option value="retired">De baja</option>
            </select>
          </label>
        </div>
      </div>

      {isLoading && <p className="table-secondary">Cargando equipos…</p>}
      {!isLoading && filtered.length === 0 && (
        <Alert tone="info">
          Aún no hay equipos registrados. Crea el primero para programar
          inspecciones desde el teléfono.
        </Alert>
      )}
      {filtered.length > 0 && (
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Equipo</th>
                <th>Ubicación</th>
                <th>Estado</th>
                <th>Riesgos</th>
                <th>Inspección</th>
                <th>Mantenimiento</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr
                  key={item.id}
                  className={selectedId === item.id ? 'equipment-row--selected' : undefined}
                >
                  <td>
                    <button
                      type="button"
                      className="equipment-name-button"
                      onClick={() => setSelectedId(item.id)}
                    >
                      <strong>{item.name}</strong>
                      <span className="table-secondary">
                        {item.code ? `${item.code} · ` : ''}
                        {item.category ?? 'Sin categoría'}
                        {item.serial_number ? ` · ${item.serial_number}` : ''}
                      </span>
                    </button>
                  </td>
                  <td>
                    {item.site_name ?? 'Sin sede'}
                    <div className="table-secondary">
                      {item.area_name ?? 'Sin área'}
                      {item.location_detail ? ` · ${item.location_detail}` : ''}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${STATUS_CLASSES[item.status]}`}>
                      {STATUS_LABELS[item.status]}
                    </span>
                    {item.risk_level && (
                      <div className="table-secondary">
                        Riesgo {item.risk_level}
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="equipment-risks">
                      {item.risk_factors.length === 0 && (
                        <span className="table-secondary">Sin riesgos</span>
                      )}
                      {item.risk_factors.map((risk) => (
                        <span key={risk} className="badge badge--self-na">
                          {riskLabel(risk)}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td>
                    {item.last_inspection_at
                      ? formatDateOnly(item.last_inspection_at)
                      : 'Sin registro'}
                    <div className={isOverdue(item.next_inspection_at) ? 'equipment-overdue' : 'table-secondary'}>
                      Próxima: {item.next_inspection_at ?? 'sin programar'}
                    </div>
                  </td>
                  <td>
                    {item.last_maintenance_at
                      ? formatDateOnly(item.last_maintenance_at)
                      : 'Sin registro'}
                    <div className={isOverdue(item.next_maintenance_at) ? 'equipment-overdue' : 'table-secondary'}>
                      Próximo: {item.next_maintenance_at ?? 'sin programar'}
                    </div>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => setSelectedId(item.id)}
                      >
                        Ver
                      </button>
                      {canManage && item.status !== 'retired' && (
                        <>
                          <button
                            type="button"
                            className="button button--primary button--small"
                            onClick={() => openEvent('inspection', item)}
                          >
                            Inspeccionar
                          </button>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => openEvent('maintenance', item)}
                          >
                            Mantenimiento
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="equipment-detail">
          <div className="equipment-detail__head">
            <div>
              <h4>{selected.name}</h4>
              <p className="table-secondary">
                {selected.site_name ?? 'Sin sede'} ·{' '}
                {selected.area_name ?? 'Sin área'} ·{' '}
                {selected.category ?? 'Sin categoría'}
              </p>
            </div>
            <div className="row-actions">
              {canManage && selected.status !== 'retired' && (
                <>
                  <button
                    type="button"
                    className="button button--primary button--small"
                    onClick={() => openEvent('inspection', selected)}
                  >
                    Nueva inspección
                  </button>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => openEvent('maintenance', selected)}
                  >
                    Nuevo mantenimiento
                  </button>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => openEvent('movement', selected)}
                  >
                    Trasladar
                  </button>
                  <button
                    type="button"
                    className="button button--danger button--small"
                    onClick={() => openEvent('retirement', selected)}
                  >
                    Dar de baja
                  </button>
                </>
              )}
              {canManage && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => openEdit(selected)}
                >
                  Editar
                </button>
              )}
            </div>
          </div>

          <div className="equipment-detail__grid">
            <div>
              <span className="stat-label">Marca / modelo</span>
              <strong>
                {selected.brand ?? '—'} {selected.model ?? ''}
              </strong>
            </div>
            <div>
              <span className="stat-label">Serial</span>
              <strong>{selected.serial_number ?? '—'}</strong>
            </div>
            <div>
              <span className="stat-label">Adquisición</span>
              <strong>{formatDateOnly(selected.acquisition_date)}</strong>
            </div>
            <div>
              <span className="stat-label">Vida útil</span>
              <strong>
                {selected.useful_life_years
                  ? `${selected.useful_life_years} años`
                  : '—'}
              </strong>
            </div>
            <div>
              <span className="stat-label">Nivel de riesgo</span>
              <strong>{selected.risk_level ?? '—'}</strong>
            </div>
            <div>
              <span className="stat-label">Ficha técnica</span>
              {selected.technical_sheet_path ? (
                <OpenFileButton
                  bucket="sst-evidence"
                  path={selected.technical_sheet_path}
                  label="Ver ficha técnica"
                />
              ) : (
                <strong>Sin PDF</strong>
              )}
            </div>
          </div>

          <div className="equipment-detail__risks">
            <strong>Riesgos asociados:</strong>{' '}
            {selected.risk_factors.length > 0
              ? selected.risk_factors.map(riskLabel).join(' · ')
              : 'Sin riesgos registrados.'}
            {selected.other_risks ? ` · ${selected.other_risks}` : ''}
          </div>
          {selected.notes && (
            <p className="table-secondary">{selected.notes}</p>
          )}
          {selected.status === 'retired' && (
            <Alert tone="info">
              Equipo dado de baja el {formatDateOnly(selected.retired_at)}.
              Motivo: {selected.retirement_reason ?? 'Sin motivo registrado'}.
              Puedes registrar la compra del reemplazo en{' '}
              <Link to="/app/sst/cumplimiento/estandares/2.9.1?tab=registro">
                Contratos y facturas 2.9.1
              </Link>
              .
            </Alert>
          )}

          <div className="equipment-detail__events">
            <h5>Historial de inspecciones, mantenimientos y traslados</h5>
            {selectedEvents.length === 0 && (
              <p className="table-secondary">
                Aún no hay eventos para este equipo.
              </p>
            )}
            {selectedEvents.length > 0 && (
              <div className="table-wrap" tabIndex={0}>
                <table className="data-table data-table--wide">
                  <thead>
                    <tr>
                      <th>Evento</th>
                      <th>Fecha</th>
                      <th>Resultado</th>
                      <th>Responsable / proveedor</th>
                      <th>Hallazgos y acciones</th>
                      <th>Evidencia</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedEvents.map((event) => (
                      <tr key={event.id}>
                        <td>{EVENT_LABELS[event.kind]}</td>
                        <td>{formatDateOnly(event.event_date)}</td>
                        <td>
                          {event.kind === 'movement'
                            ? `${event.from_site_name ?? '—'} / ${
                                event.from_area_name ?? '—'
                              } → ${event.to_site_name ?? '—'} / ${
                                event.to_area_name ?? '—'
                              }`
                            : (RESULT_LABELS[event.result ?? ''] ??
                              event.result ??
                              '—')}
                        </td>
                        <td>
                          {event.inspector_name ??
                            event.provider ??
                            'SST'}
                        </td>
                        <td>
                          {event.findings ?? '—'}
                          {event.actions ? ` · ${event.actions}` : ''}
                        </td>
                        <td>
                          {event.evidence_path ? (
                            <OpenFileButton
                              bucket="sst-evidence"
                              path={event.evidence_path}
                              label="Ver PDF"
                            />
                          ) : (
                            <span className="table-secondary">Sin PDF</span>
                          )}
                        </td>
                        <td>
                          {canManage && (
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => void removeEvent(event)}
                            >
                              Eliminar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        open={equipmentModalOpen}
        wide
        title={editingId ? 'Editar equipo' : 'Nuevo equipo'}
        eyebrow="SST · Equipos e inspecciones"
        onClose={() => setEquipmentModalOpen(false)}
      >
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Nombre del equipo o instalación</span>
            <input
              className="input"
              value={draft.name}
              onChange={(event) =>
                setDraft((current) => ({ ...current, name: event.target.value }))
              }
              placeholder="Ej.: Montacargas eléctrico"
            />
          </label>
          <label className="field">
            <span>Código o placa</span>
            <input
              className="input"
              value={draft.code}
              onChange={(event) =>
                setDraft((current) => ({ ...current, code: event.target.value }))
              }
              placeholder="Ej.: EQ-001"
            />
          </label>
          <label className="field">
            <span>Categoría</span>
            <input
              className="input"
              value={draft.category}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  category: event.target.value,
                }))
              }
              placeholder="Ej.: Maquinaria, herramienta, instalación"
            />
          </label>
          <label className="field">
            <span>Marca</span>
            <input
              className="input"
              value={draft.brand}
              onChange={(event) =>
                setDraft((current) => ({ ...current, brand: event.target.value }))
              }
            />
          </label>
          <label className="field">
            <span>Modelo</span>
            <input
              className="input"
              value={draft.model}
              onChange={(event) =>
                setDraft((current) => ({ ...current, model: event.target.value }))
              }
            />
          </label>
          <label className="field">
            <span>Serial</span>
            <input
              className="input"
              value={draft.serialNumber}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  serialNumber: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Sede</span>
            <select
              className="input"
              value={draft.siteId}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  siteId: event.target.value,
                  areaId: '',
                }))
              }
            >
              <option value="">Sin sede</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Área</span>
            <select
              className="input"
              value={draft.areaId}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  areaId: event.target.value,
                }))
              }
            >
              <option value="">Sin área</option>
              {formAreas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Ubicación específica</span>
            <input
              className="input"
              value={draft.locationDetail}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  locationDetail: event.target.value,
                }))
              }
              placeholder="Ej.: Bodega 2, pasillo norte"
            />
          </label>
          <label className="field">
            <span>Fecha de adquisición</span>
            <input
              className="input"
              type="date"
              value={draft.acquisitionDate}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  acquisitionDate: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Vida útil (años)</span>
            <input
              className="input"
              type="number"
              min={0}
              step="0.1"
              value={draft.usefulLife}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  usefulLife: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              value={draft.status}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  status: event.target.value as SstEquipmentStatus,
                }))
              }
            >
              <option value="active">Activo</option>
              <option value="in_maintenance">En mantenimiento</option>
              <option value="retired">De baja</option>
            </select>
          </label>
          <label className="field">
            <span>Nivel de riesgo</span>
            <select
              className="input"
              value={draft.riskLevel}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  riskLevel: event.target.value,
                }))
              }
            >
              <option value="">Sin clasificar</option>
              <option value="bajo">Bajo</option>
              <option value="medio">Medio</option>
              <option value="alto">Alto</option>
              <option value="muy_alto">Muy alto</option>
            </select>
          </label>
          <label className="field">
            <span>Ficha técnica (PDF)</span>
            <input
              className="input"
              type="file"
              accept="application/pdf"
              aria-label="Ficha técnica del equipo"
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  technicalSheet: event.target.files?.[0] ?? null,
                }))
              }
            />
            {draft.technicalSheetName && !draft.technicalSheet && (
              <span className="table-secondary">
                Actual: {draft.technicalSheetName}
              </span>
            )}
          </label>
          <label className="field equipment-form__notes">
            <span>Otros riesgos u observaciones</span>
            <input
              className="input"
              value={draft.otherRisks}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  otherRisks: event.target.value,
                }))
              }
              placeholder="Ej.: atrapamiento, caída de objetos"
            />
          </label>
        </div>
        <fieldset className="equipment-risks-fieldset">
          <legend>Riesgos o factores presentes en el equipo</legend>
          <div className="equipment-risks-grid">
            {RISK_FACTORS.map((risk) => (
              <label key={risk.value} className="checkbox-field">
                <input
                  type="checkbox"
                  checked={draft.riskFactors.includes(risk.value)}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      riskFactors: event.target.checked
                        ? [...current.riskFactors, risk.value]
                        : current.riskFactors.filter(
                            (value) => value !== risk.value,
                          ),
                    }))
                  }
                />
                <span>{risk.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="field">
          <span>Notas del equipo</span>
          <textarea
            className="input"
            rows={2}
            value={draft.notes}
            onChange={(event) =>
              setDraft((current) => ({ ...current, notes: event.target.value }))
            }
          />
        </label>
        <div className="row-actions" style={{ marginTop: 14 }}>
          <button
            type="button"
            className="button button--primary"
            disabled={creating || updating}
            onClick={() => void saveEquipment()}
          >
            {creating || updating ? 'Guardando…' : 'Guardar equipo'}
          </button>
        </div>
      </Modal>

      <Modal
        open={eventModalOpen}
        wide
        title={`${EVENT_LABELS[eventDraft.kind]} del equipo`}
        eyebrow="SST · Inspecciones desde el teléfono"
        onClose={() => setEventModalOpen(false)}
      >
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Fecha</span>
            <input
              className="input"
              type="date"
              value={eventDraft.eventDate}
              onChange={(event) =>
                setEventDraft((current) => ({
                  ...current,
                  eventDate: event.target.value,
                }))
              }
            />
          </label>
          {eventDraft.kind === 'inspection' && (
            <>
              <label className="field">
                <span>Resultado</span>
                <select
                  className="input"
                  value={eventDraft.result}
                  onChange={(event) =>
                    setEventDraft((current) => ({
                      ...current,
                      result: event.target.value,
                    }))
                  }
                >
                  <option value="ok">Sin hallazgos</option>
                  <option value="with_findings">Con hallazgos</option>
                  <option value="critical">Crítico</option>
                  <option value="not_applicable">No aplica</option>
                </select>
              </label>
              <label className="field">
                <span>Inspector</span>
                <input
                  className="input"
                  value={eventDraft.inspectorName}
                  onChange={(event) =>
                    setEventDraft((current) => ({
                      ...current,
                      inspectorName: event.target.value,
                    }))
                  }
                  placeholder="Nombre del inspector"
                />
              </label>
            </>
          )}
          {eventDraft.kind === 'maintenance' && (
            <>
              <label className="field">
                <span>Tipo de mantenimiento</span>
                <select
                  className="input"
                  value={eventDraft.maintenanceType}
                  onChange={(event) =>
                    setEventDraft((current) => ({
                      ...current,
                      maintenanceType: event.target.value,
                    }))
                  }
                >
                  <option value="Preventivo">Preventivo</option>
                  <option value="Correctivo">Correctivo</option>
                  <option value="Predictivo">Predictivo</option>
                </select>
              </label>
              <label className="field">
                <span>Proveedor</span>
                <input
                  className="input"
                  value={eventDraft.provider}
                  onChange={(event) =>
                    setEventDraft((current) => ({
                      ...current,
                      provider: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Costo (COP)</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  step="0.01"
                  value={eventDraft.cost}
                  onChange={(event) =>
                    setEventDraft((current) => ({
                      ...current,
                      cost: event.target.value,
                    }))
                  }
                />
              </label>
            </>
          )}
          {eventDraft.kind === 'movement' && (
            <>
              <label className="field">
                <span>Sede destino</span>
                <select
                  className="input"
                  value={eventDraft.toSiteId}
                  onChange={(event) =>
                    setEventDraft((current) => ({
                      ...current,
                      toSiteId: event.target.value,
                      toAreaId: '',
                    }))
                  }
                >
                  <option value="">Mantener sede actual</option>
                  {sites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Área destino</span>
                <select
                  className="input"
                  value={eventDraft.toAreaId}
                  onChange={(event) =>
                    setEventDraft((current) => ({
                      ...current,
                      toAreaId: event.target.value,
                    }))
                  }
                >
                  <option value="">Sin área</option>
                  {eventAreas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {eventDraft.kind !== 'movement' && eventDraft.kind !== 'retirement' && (
            <label className="field">
              <span>Próxima fecha</span>
              <input
                className="input"
                type="date"
                value={eventDraft.nextDate}
                onChange={(event) =>
                  setEventDraft((current) => ({
                    ...current,
                    nextDate: event.target.value,
                  }))
                }
              />
            </label>
          )}
        </div>
        <label className="field">
          <span>
            {eventDraft.kind === 'retirement'
              ? 'Motivo de la baja'
              : 'Hallazgos'}
          </span>
          <textarea
            className="input"
            rows={2}
            value={eventDraft.findings}
            onChange={(event) =>
              setEventDraft((current) => ({
                ...current,
                findings: event.target.value,
              }))
            }
          />
        </label>
        <label className="field">
          <span>Acciones o plan de mejora</span>
          <textarea
            className="input"
            rows={2}
            value={eventDraft.actions}
            onChange={(event) =>
              setEventDraft((current) => ({
                ...current,
                actions: event.target.value,
              }))
            }
          />
        </label>
        <label className="field">
          <span>Evidencia o acta (PDF)</span>
          <input
            className="input"
            type="file"
            accept="application/pdf"
            aria-label="Evidencia del evento del equipo"
            onChange={(event) =>
              setEventDraft((current) => ({
                ...current,
                evidence: event.target.files?.[0] ?? null,
              }))
            }
          />
        </label>
        <div className="row-actions" style={{ marginTop: 14 }}>
          <button
            type="button"
            className="button button--primary"
            disabled={creatingEvent}
            onClick={() => void saveEvent()}
          >
            {creatingEvent
              ? 'Guardando…'
              : `Registrar ${EVENT_LABELS[eventDraft.kind].toLowerCase()}`}
          </button>
        </div>
      </Modal>
    </section>
  );
}
