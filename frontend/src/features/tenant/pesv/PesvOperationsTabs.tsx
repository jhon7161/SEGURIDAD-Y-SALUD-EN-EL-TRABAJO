import { useEffect, useMemo, useState } from 'react';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import { confirmAction } from '../../../lib/confirm';
import {
  useCreatePesvIncidentMutation,
  useCreatePesvRouteAssignmentMutation,
  useCreatePesvRouteMutation,
  useCreatePesvTrainingMutation,
  useCreatePesvTripMutation,
  useDeletePesvIncidentMutation,
  useDeletePesvRouteAssignmentMutation,
  useDeletePesvRouteMutation,
  useDeletePesvTrainingMutation,
  useDeletePesvTripMutation,
  useGetPesvDriversQuery,
  useGetPesvIncidentsQuery,
  useGetPesvRoutesQuery,
  useGetPesvTrainingsQuery,
  useGetPesvTripsQuery,
  useGetPesvVehiclesQuery,
  useUpdatePesvIncidentMutation,
  useUpdatePesvRouteMutation,
  useUpdatePesvTrainingMutation,
  useUpdatePesvTripMutation,
  type PesvIncident,
  type PesvRoute,
  type PesvRouteAssignment,
  type PesvTraining,
  type PesvTrip,
} from '../../api/tenantApi';
import { OpenFileButton } from '../OpenFileButton';
import { PesvEmpty, PesvLoading, PesvQueryError, PesvReadOnlyNote } from './pesvShared';
import {
  APPROVAL_STATUS_LABELS,
  INCIDENT_STATUS_LABELS,
  INCIDENT_TYPE_LABELS,
  MODALITY_LABELS,
  RISK_LEVEL_LABELS,
  ROUTE_TYPE_LABELS,
  SEVERITY_LABELS,
  TRIP_STATUS_LABELS,
  daysText,
  formatDateShort,
  riskBadgeClass,
  statusBadgeClass,
  todayIso,
  usePesvUpload,
} from './pesvUi';

function nullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function numberOrNull(value: string): number | null {
  if (value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/* Rutas -------------------------------------------------------------------- */

interface RouteForm {
  code: string;
  name: string;
  origin: string;
  destination: string;
  route_type: PesvRoute['route_type'];
  distance_km: string;
  estimated_duration_min: string;
  risk_level: PesvRoute['risk_level'];
  road_conditions: string;
  security_conditions: string;
  speed_limits: string;
  rest_points: string;
  controls: string;
  emergency_contacts: string;
  approval_status: PesvRoute['approval_status'];
  approved_at: string;
  approved_by: string;
  review_date: string;
  notes: string;
}

const EMPTY_ROUTE: RouteForm = {
  code: '',
  name: '',
  origin: '',
  destination: '',
  route_type: 'urbana',
  distance_km: '',
  estimated_duration_min: '',
  risk_level: 'medio',
  road_conditions: '',
  security_conditions: '',
  speed_limits: '',
  rest_points: '',
  controls: '',
  emergency_contacts: '',
  approval_status: 'draft',
  approved_at: '',
  approved_by: '',
  review_date: '',
  notes: '',
};

function routeToForm(route: PesvRoute): RouteForm {
  return {
    code: route.code,
    name: route.name,
    origin: route.origin,
    destination: route.destination,
    route_type: route.route_type,
    distance_km: route.distance_km !== null ? String(route.distance_km) : '',
    estimated_duration_min:
      route.estimated_duration_min !== null
        ? String(route.estimated_duration_min)
        : '',
    risk_level: route.risk_level,
    road_conditions: route.road_conditions ?? '',
    security_conditions: route.security_conditions ?? '',
    speed_limits: route.speed_limits ?? '',
    rest_points: route.rest_points ?? '',
    controls: route.controls ?? '',
    emergency_contacts: route.emergency_contacts ?? '',
    approval_status: route.approval_status,
    approved_at: route.approved_at ?? '',
    approved_by: route.approved_by ?? '',
    review_date: route.review_date ?? '',
    notes: route.notes ?? '',
  };
}

export function PesvRoutesTab({ canManage }: { canManage: boolean }) {
  const routesQuery = useGetPesvRoutesQuery();
  const driversQuery = useGetPesvDriversQuery();
  const vehiclesQuery = useGetPesvVehiclesQuery();
  const [createRoute, createState] = useCreatePesvRouteMutation();
  const [updateRoute, updateState] = useUpdatePesvRouteMutation();
  const [deleteRoute, deleteState] = useDeletePesvRouteMutation();
  const [createAssignment, createAssignmentState] =
    useCreatePesvRouteAssignmentMutation();
  const [deleteAssignment] = useDeletePesvRouteAssignmentMutation();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PesvRoute | null>(null);
  const [form, setForm] = useState<RouteForm>(EMPTY_ROUTE);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [assignDriver, setAssignDriver] = useState('');
  const [assignVehicle, setAssignVehicle] = useState('');
  const [assignSchedule, setAssignSchedule] = useState('');
  const [assignFrom, setAssignFrom] = useState('');
  const [assignUntil, setAssignUntil] = useState('');
  const [assignError, setAssignError] = useState<string | null>(null);

  const drivers = driversQuery.data?.items ?? [];
  const vehicles = vehiclesQuery.data?.items ?? [];

  useEffect(() => {
    setNotice(null);
    setError(null);
  }, [routesQuery.data]);

  const routes = routesQuery.data?.items ?? [];
  const currentRoute = editing
    ? routes.find((item) => item.id === editing.id) ?? editing
    : null;
  const assignments = currentRoute?.assignments ?? [];

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_ROUTE);
    setFormError(null);
    setAssignError(null);
    setOpen(true);
  }

  function openEdit(route: PesvRoute) {
    setEditing(route);
    setForm(routeToForm(route));
    setFormError(null);
    setAssignError(null);
    setAssignDriver('');
    setAssignVehicle('');
    setAssignSchedule('');
    setAssignFrom('');
    setAssignUntil('');
    setOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (form.code.trim().length < 2) {
      setFormError('Escribe el código de la ruta (mínimo 2 caracteres).');
      return;
    }
    if (form.name.trim().length < 3) {
      setFormError('Escribe el nombre de la ruta.');
      return;
    }
    if (form.origin.trim().length < 2 || form.destination.trim().length < 2) {
      setFormError('Completa el origen y el destino de la ruta.');
      return;
    }
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        origin: form.origin.trim(),
        destination: form.destination.trim(),
        route_type: form.route_type,
        distance_km: numberOrNull(form.distance_km),
        estimated_duration_min: numberOrNull(form.estimated_duration_min),
        risk_level: form.risk_level,
        road_conditions: nullable(form.road_conditions),
        security_conditions: nullable(form.security_conditions),
        speed_limits: nullable(form.speed_limits),
        rest_points: nullable(form.rest_points),
        controls: nullable(form.controls),
        emergency_contacts: nullable(form.emergency_contacts),
        approval_status: form.approval_status,
        approved_at: form.approved_at || null,
        approved_by: nullable(form.approved_by),
        review_date: form.review_date || null,
        notes: nullable(form.notes),
      };
      if (editing) {
        await updateRoute({ id: editing.id, body: payload }).unwrap();
        setNotice(`Ruta ${payload.code} actualizada.`);
      } else {
        await createRoute(payload).unwrap();
        setNotice(`Ruta ${payload.code} registrada.`);
      }
      setOpen(false);
      setEditing(null);
    } catch (submitError) {
      setFormError(queryErrorMessage(submitError, 'No se pudo guardar la ruta.'));
    }
  }

  async function handleDelete(route: PesvRoute) {
    if (
      !(await confirmAction(
        `¿Eliminar la ruta ${route.code} — ${route.name}? Se eliminarán sus asignaciones.`,
      ))
    ) {
      return;
    }
    setError(null);
    try {
      await deleteRoute(route.id).unwrap();
      setNotice(`Ruta ${route.code} eliminada.`);
    } catch (deleteError) {
      setError(queryErrorMessage(deleteError, 'No se pudo eliminar la ruta.'));
    }
  }

  async function handleAddAssignment() {
    if (!editing) return;
    setAssignError(null);
    if (!assignDriver || !assignVehicle) {
      setAssignError('Selecciona conductor y vehículo para la asignación.');
      return;
    }
    try {
      await createAssignment({
        routeId: editing.id,
        body: {
          driver_id: assignDriver,
          vehicle_id: assignVehicle,
          schedule: nullable(assignSchedule),
          valid_from: assignFrom || null,
          valid_until: assignUntil || null,
          status: 'active',
        },
      }).unwrap();
      setAssignDriver('');
      setAssignVehicle('');
      setAssignSchedule('');
      setAssignFrom('');
      setAssignUntil('');
      setNotice('Asignación de ruta agregada.');
    } catch (assignSubmitError) {
      setAssignError(
        queryErrorMessage(
          assignSubmitError,
          'No se pudo agregar la asignación de ruta.',
        ),
      );
    }
  }

  async function handleDeleteAssignment(assignment: PesvRouteAssignment) {
    if (
      !(await confirmAction(
        `¿Eliminar la asignación de ${assignment.driver_name ?? 'conductor'} con ${assignment.vehicle_plate ?? 'vehículo'}?`,
      ))
    ) {
      return;
    }
    try {
      await deleteAssignment(assignment.id).unwrap();
      setNotice('Asignación de ruta eliminada.');
    } catch (deleteError) {
      setError(
        queryErrorMessage(deleteError, 'No se pudo eliminar la asignación.'),
      );
    }
  }

  const saving = createState.isLoading || updateState.isLoading;

  return (
    <div className="pesv-tab-stack">
      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {error && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      <PesvReadOnlyNote canManage={canManage} resource="las rutas y sus asignaciones" />

      <section className="panel compliance-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Rutas y matriz de riesgo</span>
            <h2>Rutas de operación</h2>
            <p>
              Documenta origen, destino, tipo de vía, nivel de riesgo,
              condiciones de la vía y controles. Asigna conductores y vehículos
              a cada ruta.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
            >
              Nueva ruta
            </button>
          )}
        </div>

        {routesQuery.isLoading ? (
          <PesvLoading label="Cargando rutas…" />
        ) : routesQuery.isError ? (
          <PesvQueryError
            error={routesQuery.error}
            title="No se pudieron cargar las rutas"
            onRetry={() => void routesQuery.refetch()}
          />
        ) : routes.length === 0 ? (
          <PesvEmpty title="Sin rutas">
            Registra las rutas de la empresa con su análisis de riesgo y
            asigna los conductores y vehículos habilitados.
          </PesvEmpty>
        ) : (
          <div className="table-wrap">
            <table className="data-table compliance-table pesv-table">
              <thead>
                <tr>
                  <th>Ruta</th>
                  <th>Recorrido</th>
                  <th>Tipo / distancia</th>
                  <th>Riesgo</th>
                  <th>Aprobación</th>
                  <th>Revisión</th>
                  <th>Asignaciones</th>
                  {canManage && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {routes.map((route) => (
                  <tr key={route.id}>
                    <td>
                      <div className="table-primary">{route.code}</div>
                      <div className="table-secondary">{route.name}</div>
                    </td>
                    <td>
                      <div>
                        {route.origin} → {route.destination}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge--none">
                        {ROUTE_TYPE_LABELS[route.route_type] ?? route.route_type}
                      </span>
                      <div className="table-secondary" style={{ marginTop: 4 }}>
                        {route.distance_km !== null
                          ? `${Number(route.distance_km).toLocaleString('es-CO')} km`
                          : 'Sin distancia'}
                        {route.estimated_duration_min !== null
                          ? ` · ${route.estimated_duration_min} min`
                          : ''}
                      </div>
                    </td>
                    <td>
                      <span className={riskBadgeClass(route.risk_level)}>
                        Riesgo {RISK_LEVEL_LABELS[route.risk_level] ?? route.risk_level}
                      </span>
                    </td>
                    <td>
                      <span className={statusBadgeClass(route.approval_status)}>
                        {APPROVAL_STATUS_LABELS[route.approval_status] ??
                          route.approval_status}
                      </span>
                      {route.approved_at && (
                        <div className="table-secondary" style={{ marginTop: 4 }}>
                          {formatDateShort(route.approved_at)}
                          {route.approved_by ? ` · ${route.approved_by}` : ''}
                        </div>
                      )}
                    </td>
                    <td>
                      {route.review_date ? (
                        formatDateShort(route.review_date)
                      ) : (
                        <span className="table-secondary">Sin programar</span>
                      )}
                    </td>
                    <td>
                      {route.assignments.length === 0 ? (
                        <span className="table-secondary">Sin asignar</span>
                      ) : (
                        <ul className="pesv-mini-list pesv-mini-list--plain">
                          {route.assignments.map((assignment) => (
                            <li key={assignment.id}>
                              {assignment.driver_name ?? 'Conductor'} ·{' '}
                              {assignment.vehicle_plate ?? 'Vehículo'}
                              {assignment.schedule ? ` · ${assignment.schedule}` : ''}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    {canManage && (
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => openEdit(route)}
                            aria-label={`Editar ruta ${route.code}`}
                          >
                            Editar / asignar
                          </button>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => void handleDelete(route)}
                            disabled={deleteState.isLoading}
                            aria-label={`Eliminar ruta ${route.code}`}
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <FullScreenView
        open={open}
        title={editing ? `Editar ruta ${editing.code}` : 'Nueva ruta'}
        eyebrow="PESV · Rutas"
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
      >
        <div className="form-section pesv-form">
          {formError && (
            <Alert tone="error" onClose={() => setFormError(null)}>
              {formError}
            </Alert>
          )}
          <form onSubmit={handleSubmit}>
            <fieldset className="pesv-fieldset" disabled={saving}>
              <legend>1. Identificación y recorrido</legend>
              <div className="form-grid form-grid--two">
                <label className="field">
                  <span>Código *</span>
                  <input
                    className="input"
                    value={form.code}
                    maxLength={40}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, code: event.target.value }))
                    }
                    placeholder="Ej. R-001"
                  />
                </label>
                <label className="field">
                  <span>Nombre *</span>
                  <input
                    className="input"
                    value={form.name}
                    maxLength={240}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, name: event.target.value }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Origen *</span>
                  <input
                    className="input"
                    value={form.origin}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, origin: event.target.value }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Destino *</span>
                  <input
                    className="input"
                    value={form.destination}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        destination: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Tipo de ruta</span>
                  <select
                    className="input"
                    value={form.route_type}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        route_type: event.target.value as RouteForm['route_type'],
                      }))
                    }
                  >
                    {Object.entries(ROUTE_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Nivel de riesgo</span>
                  <select
                    className="input"
                    value={form.risk_level}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        risk_level: event.target.value as RouteForm['risk_level'],
                      }))
                    }
                  >
                    {Object.entries(RISK_LEVEL_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Distancia (km)</span>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    step="0.1"
                    value={form.distance_km}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        distance_km: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Duración estimada (min)</span>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    value={form.estimated_duration_min}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        estimated_duration_min: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>
            </fieldset>

            <fieldset className="pesv-fieldset" disabled={saving}>
              <legend>2. Condiciones y controles</legend>
              <div className="form-grid form-grid--two">
                <label className="field">
                  <span>Condiciones de la vía</span>
                  <textarea
                    className="input"
                    rows={2}
                    value={form.road_conditions}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        road_conditions: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Condiciones de seguridad</span>
                  <textarea
                    className="input"
                    rows={2}
                    value={form.security_conditions}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        security_conditions: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Límites de velocidad</span>
                  <input
                    className="input"
                    value={form.speed_limits}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        speed_limits: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Puntos de descanso</span>
                  <input
                    className="input"
                    value={form.rest_points}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        rest_points: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field" style={{ gridColumn: '1 / -1' }}>
                  <span>Controles operativos</span>
                  <textarea
                    className="input"
                    rows={2}
                    value={form.controls}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        controls: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field" style={{ gridColumn: '1 / -1' }}>
                  <span>Contactos de emergencia</span>
                  <textarea
                    className="input"
                    rows={2}
                    value={form.emergency_contacts}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        emergency_contacts: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>
            </fieldset>

            <fieldset className="pesv-fieldset" disabled={saving}>
              <legend>3. Aprobación y revisión</legend>
              <div className="form-grid form-grid--two">
                <label className="field">
                  <span>Estado de aprobación</span>
                  <select
                    className="input"
                    value={form.approval_status}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        approval_status: event.target
                          .value as RouteForm['approval_status'],
                      }))
                    }
                  >
                    {Object.entries(APPROVAL_STATUS_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Aprobada por</span>
                  <input
                    className="input"
                    value={form.approved_by}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        approved_by: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Fecha de aprobación</span>
                  <input
                    className="input"
                    type="date"
                    value={form.approved_at}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        approved_at: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Próxima revisión</span>
                  <input
                    className="input"
                    type="date"
                    value={form.review_date}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        review_date: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field" style={{ gridColumn: '1 / -1' }}>
                  <span>Observaciones</span>
                  <textarea
                    className="input"
                    rows={2}
                    value={form.notes}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, notes: event.target.value }))
                    }
                  />
                </label>
              </div>
            </fieldset>

            <div className="compliance-step-actions">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => {
                  setOpen(false);
                  setEditing(null);
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="button button--primary"
                disabled={saving}
              >
                {saving
                  ? 'Guardando…'
                  : editing
                    ? 'Guardar ruta'
                    : 'Registrar ruta'}
              </button>
            </div>
          </form>

          {editing && (
            <section className="pesv-assignment-panel" aria-labelledby="pesv-assignments-title">
              <div className="panel-header">
                <div>
                  <span className="eyebrow">Asignaciones operativas</span>
                  <h3 id="pesv-assignments-title">
                    Conductores y vehículos en esta ruta
                  </h3>
                </div>
              </div>
              {assignError && (
                <Alert tone="error" onClose={() => setAssignError(null)}>
                  {assignError}
                </Alert>
              )}
              {assignments.length === 0 ? (
                <p className="table-secondary">
                  Sin asignaciones activas para esta ruta.
                </p>
              ) : (
                <ul className="pesv-mini-list">
                  {assignments.map((assignment) => (
                    <li key={assignment.id}>
                      <div>
                        <strong>
                          {assignment.driver_name ?? 'Conductor'} ·{' '}
                          {assignment.vehicle_plate ?? 'Vehículo'}
                        </strong>
                        <span className="table-secondary">
                          {assignment.schedule ?? 'Sin horario'}
                          {assignment.valid_from
                            ? ` · desde ${formatDateShort(assignment.valid_from)}`
                            : ''}
                          {assignment.valid_until
                            ? ` hasta ${formatDateShort(assignment.valid_until)}`
                            : ''}
                          {' · '}
                          {assignment.status === 'active' ? 'Activa' : 'Inactiva'}
                        </span>
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => void handleDeleteAssignment(assignment)}
                        >
                          Quitar
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {canManage && (
                <div className="form-grid form-grid--two" style={{ marginTop: 12 }}>
                  <label className="field">
                    <span>Conductor</span>
                    <select
                      className="input"
                      value={assignDriver}
                      onChange={(event) => setAssignDriver(event.target.value)}
                    >
                      <option value="">Selecciona conductor</option>
                      {drivers
                        .filter((driver) => driver.status !== 'inactive')
                        .map((driver) => (
                          <option key={driver.id} value={driver.id}>
                            {driver.full_name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Vehículo</span>
                    <select
                      className="input"
                      value={assignVehicle}
                      onChange={(event) => setAssignVehicle(event.target.value)}
                    >
                      <option value="">Selecciona vehículo</option>
                      {vehicles
                        .filter((vehicle) => vehicle.status !== 'retired')
                        .map((vehicle) => (
                          <option key={vehicle.id} value={vehicle.id}>
                            {vehicle.plate} · {vehicle.vehicle_type}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Horario</span>
                    <input
                      className="input"
                      value={assignSchedule}
                      placeholder="Ej. Lunes a viernes 06:00–14:00"
                      onChange={(event) => setAssignSchedule(event.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Vigente desde</span>
                    <input
                      className="input"
                      type="date"
                      value={assignFrom}
                      onChange={(event) => setAssignFrom(event.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Vigente hasta</span>
                    <input
                      className="input"
                      type="date"
                      value={assignUntil}
                      onChange={(event) => setAssignUntil(event.target.value)}
                    />
                  </label>
                  <div className="field" style={{ alignSelf: 'end' }}>
                    <button
                      type="button"
                      className="button button--primary button--small"
                      onClick={() => void handleAddAssignment()}
                      disabled={createAssignmentState.isLoading}
                    >
                      {createAssignmentState.isLoading
                        ? 'Agregando…'
                        : 'Agregar asignación'}
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </FullScreenView>
    </div>
  );
}

/* Viajes ------------------------------------------------------------------- */

interface TripForm {
  route_id: string;
  vehicle_id: string;
  driver_id: string;
  trip_date: string;
  departure_time: string;
  arrival_time: string;
  origin: string;
  destination: string;
  passengers: string;
  cargo: string;
  initial_odometer: string;
  final_odometer: string;
  status: PesvTrip['status'];
  incidents: string;
  notes: string;
}

function emptyTripForm(): TripForm {
  return {
    route_id: '',
    vehicle_id: '',
    driver_id: '',
    trip_date: todayIso(),
    departure_time: '',
    arrival_time: '',
    origin: '',
    destination: '',
    passengers: '0',
    cargo: '',
    initial_odometer: '',
    final_odometer: '',
    status: 'planned',
    incidents: '',
    notes: '',
  };
}

function tripToForm(trip: PesvTrip): TripForm {
  return {
    route_id: trip.route_id ?? '',
    vehicle_id: trip.vehicle_id,
    driver_id: trip.driver_id,
    trip_date: trip.trip_date,
    departure_time: trip.departure_time ?? '',
    arrival_time: trip.arrival_time ?? '',
    origin: trip.origin ?? '',
    destination: trip.destination ?? '',
    passengers: String(trip.passengers ?? 0),
    cargo: trip.cargo ?? '',
    initial_odometer:
      trip.initial_odometer !== null ? String(trip.initial_odometer) : '',
    final_odometer:
      trip.final_odometer !== null ? String(trip.final_odometer) : '',
    status: trip.status,
    incidents: trip.incidents ?? '',
    notes: trip.notes ?? '',
  };
}

export function PesvTripsTab({ canManage }: { canManage: boolean }) {
  const tripsQuery = useGetPesvTripsQuery();
  const routesQuery = useGetPesvRoutesQuery();
  const vehiclesQuery = useGetPesvVehiclesQuery();
  const driversQuery = useGetPesvDriversQuery();
  const [createTrip, createState] = useCreatePesvTripMutation();
  const [updateTrip, updateState] = useUpdatePesvTripMutation();
  const [deleteTrip, deleteState] = useDeletePesvTripMutation();

  const [statusFilter, setStatusFilter] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PesvTrip | null>(null);
  const [form, setForm] = useState<TripForm>(emptyTripForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const routes = routesQuery.data?.items ?? [];
  const vehicles = vehiclesQuery.data?.items ?? [];
  const drivers = driversQuery.data?.items ?? [];

  useEffect(() => {
    setNotice(null);
    setError(null);
  }, [tripsQuery.data]);

  const trips = useMemo(() => {
    const list = tripsQuery.data?.items ?? [];
    return statusFilter
      ? list.filter((trip) => trip.status === statusFilter)
      : list;
  }, [tripsQuery.data?.items, statusFilter]);

  function openCreate() {
    setEditing(null);
    setForm(emptyTripForm());
    setFormError(null);
    setOpen(true);
  }

  function openEdit(trip: PesvTrip) {
    setEditing(trip);
    setForm(tripToForm(trip));
    setFormError(null);
    setOpen(true);
  }

  function applyRoute(routeId: string) {
    setForm((prev) => {
      const route = routes.find((item) => item.id === routeId);
      const next = { ...prev, route_id: routeId };
      if (route) {
        next.origin = route.origin;
        next.destination = route.destination;
      }
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!form.vehicle_id || !form.driver_id) {
      setFormError('Selecciona el vehículo y el conductor del viaje.');
      return;
    }
    if (!form.trip_date) {
      setFormError('Indica la fecha del viaje.');
      return;
    }
    try {
      const payload = {
        route_id: form.route_id || null,
        vehicle_id: form.vehicle_id,
        driver_id: form.driver_id,
        trip_date: form.trip_date,
        departure_time: form.departure_time || null,
        arrival_time: form.arrival_time || null,
        origin: nullable(form.origin),
        destination: nullable(form.destination),
        passengers: Math.max(0, Math.trunc(Number(form.passengers) || 0)),
        cargo: nullable(form.cargo),
        initial_odometer: numberOrNull(form.initial_odometer),
        final_odometer: numberOrNull(form.final_odometer),
        status: form.status,
        incidents: nullable(form.incidents),
        notes: nullable(form.notes),
      };
      if (editing) {
        await updateTrip({ id: editing.id, body: payload }).unwrap();
        setNotice('Viaje actualizado.');
      } else {
        await createTrip(payload).unwrap();
        setNotice('Viaje programado.');
      }
      setOpen(false);
      setEditing(null);
    } catch (submitError) {
      setFormError(queryErrorMessage(submitError, 'No se pudo guardar el viaje.'));
    }
  }

  async function handleDelete(trip: PesvTrip) {
    if (
      !(await confirmAction(
        `¿Eliminar el viaje del ${formatDateShort(trip.trip_date)} con el vehículo ${trip.vehicle_plate ?? ''}?`,
      ))
    ) {
      return;
    }
    setError(null);
    try {
      await deleteTrip(trip.id).unwrap();
      setNotice('Viaje eliminado.');
    } catch (deleteError) {
      setError(queryErrorMessage(deleteError, 'No se pudo eliminar el viaje.'));
    }
  }

  const saving = createState.isLoading || updateState.isLoading;

  return (
    <div className="pesv-tab-stack">
      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {error && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      <PesvReadOnlyNote canManage={canManage} resource="los viajes" />

      <section className="panel compliance-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Operación de viajes</span>
            <h2>Programación y seguimiento de viajes</h2>
            <p>
              Registra cada viaje con ruta, vehículo, conductor, horarios,
              pasajeros, carga, kilometraje y novedades presentadas.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
            >
              Nuevo viaje
            </button>
          )}
        </div>

        <div className="pesv-toolbar">
          <label className="field field--compact">
            <span>Estado</span>
            <select
              className="input"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Todos</option>
              {Object.entries(TRIP_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <span className="count-pill">{trips.length} viajes</span>
        </div>

        {tripsQuery.isLoading ? (
          <PesvLoading label="Cargando viajes…" />
        ) : tripsQuery.isError ? (
          <PesvQueryError
            error={tripsQuery.error}
            title="No se pudieron cargar los viajes"
            onRetry={() => void tripsQuery.refetch()}
          />
        ) : trips.length === 0 ? (
          <PesvEmpty title="Sin viajes">
            Programa los viajes de la empresa y controla su estado, ocupantes y
            kilometraje.
          </PesvEmpty>
        ) : (
          <div className="table-wrap">
            <table className="data-table compliance-table pesv-table">
              <thead>
                <tr>
                  <th>Fecha / hora</th>
                  <th>Ruta / recorrido</th>
                  <th>Vehículo</th>
                  <th>Conductor</th>
                  <th>Ocupantes / carga</th>
                  <th>Kilometraje</th>
                  <th>Estado</th>
                  {canManage && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {trips.map((trip) => (
                  <tr key={trip.id}>
                    <td>
                      <div className="table-primary">
                        {formatDateShort(trip.trip_date)}
                      </div>
                      <div className="table-secondary">
                        {trip.departure_time ?? '—'}
                        {trip.arrival_time ? ` → ${trip.arrival_time}` : ''}
                      </div>
                    </td>
                    <td>
                      {trip.route_code && (
                        <div className="table-primary">
                          {trip.route_code}
                          {trip.route_name ? ` · ${trip.route_name}` : ''}
                        </div>
                      )}
                      <div className="table-secondary">
                        {[trip.origin, trip.destination]
                          .filter(Boolean)
                          .join(' → ') || 'Sin recorrido'}
                      </div>
                    </td>
                    <td>{trip.vehicle_plate ?? '—'}</td>
                    <td>{trip.driver_name ?? '—'}</td>
                    <td>
                      <div>{trip.passengers} pasajeros</div>
                      {trip.cargo && (
                        <div className="table-secondary">{trip.cargo}</div>
                      )}
                    </td>
                    <td>
                      <div className="table-secondary">
                        {trip.initial_odometer !== null
                          ? `${Number(trip.initial_odometer).toLocaleString('es-CO')} km`
                          : 'Sin inicial'}
                      </div>
                      <div>
                        {trip.final_odometer !== null
                          ? `${Number(trip.final_odometer).toLocaleString('es-CO')} km`
                          : 'Sin final'}
                      </div>
                    </td>
                    <td>
                      <span className={statusBadgeClass(trip.status)}>
                        {TRIP_STATUS_LABELS[trip.status] ?? trip.status}
                      </span>
                      {trip.incidents && (
                        <div className="table-secondary">{trip.incidents}</div>
                      )}
                    </td>
                    {canManage && (
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => openEdit(trip)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => void handleDelete(trip)}
                            disabled={deleteState.isLoading}
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <FullScreenView
        open={open}
        title={editing ? 'Editar viaje' : 'Nuevo viaje'}
        eyebrow="PESV · Viajes"
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
      >
        <form className="form-section pesv-form" onSubmit={handleSubmit}>
          {formError && (
            <Alert tone="error" onClose={() => setFormError(null)}>
              {formError}
            </Alert>
          )}
          <fieldset className="pesv-fieldset" disabled={saving}>
            <legend>Programación del viaje</legend>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Ruta (opcional)</span>
                <select
                  className="input"
                  value={form.route_id}
                  onChange={(event) => applyRoute(event.target.value)}
                >
                  <option value="">Viaje sin ruta registrada</option>
                  {routes.map((route) => (
                    <option key={route.id} value={route.id}>
                      {route.code} · {route.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Vehículo *</span>
                <select
                  className="input"
                  value={form.vehicle_id}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      vehicle_id: event.target.value,
                    }))
                  }
                >
                  <option value="">Selecciona vehículo</option>
                  {vehicles
                    .filter((vehicle) => vehicle.status !== 'retired')
                    .map((vehicle) => (
                      <option key={vehicle.id} value={vehicle.id}>
                        {vehicle.plate} · {vehicle.vehicle_type}
                      </option>
                    ))}
                </select>
              </label>
              <label className="field">
                <span>Conductor *</span>
                <select
                  className="input"
                  value={form.driver_id}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, driver_id: event.target.value }))
                  }
                >
                  <option value="">Selecciona conductor</option>
                  {drivers
                    .filter((driver) => driver.status !== 'inactive')
                    .map((driver) => (
                      <option key={driver.id} value={driver.id}>
                        {driver.full_name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="field">
                <span>Fecha del viaje *</span>
                <input
                  className="input"
                  type="date"
                  value={form.trip_date}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, trip_date: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Hora de salida</span>
                <input
                  className="input"
                  type="time"
                  value={form.departure_time}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      departure_time: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Hora de llegada</span>
                <input
                  className="input"
                  type="time"
                  value={form.arrival_time}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      arrival_time: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Origen</span>
                <input
                  className="input"
                  value={form.origin}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, origin: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Destino</span>
                <input
                  className="input"
                  value={form.destination}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      destination: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Pasajeros</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={500}
                  value={form.passengers}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      passengers: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Carga transportada</span>
                <input
                  className="input"
                  value={form.cargo}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, cargo: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Kilometraje inicial</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={form.initial_odometer}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      initial_odometer: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Kilometraje final</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={form.final_odometer}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      final_odometer: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Estado</span>
                <select
                  className="input"
                  value={form.status}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      status: event.target.value as TripForm['status'],
                    }))
                  }
                >
                  {Object.entries(TRIP_STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Novedades o incidentes del viaje</span>
                <textarea
                  className="input"
                  rows={2}
                  value={form.incidents}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, incidents: event.target.value }))
                  }
                />
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Observaciones</span>
                <textarea
                  className="input"
                  rows={2}
                  value={form.notes}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, notes: event.target.value }))
                  }
                />
              </label>
            </div>
          </fieldset>
          <div className="compliance-step-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setOpen(false);
                setEditing(null);
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={saving}
            >
              {saving
                ? 'Guardando…'
                : editing
                  ? 'Guardar viaje'
                  : 'Programar viaje'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </div>
  );
}

/* Capacitaciones ----------------------------------------------------------- */

interface TrainingForm {
  title: string;
  topic: string;
  training_date: string;
  hours: string;
  provider: string;
  modality: PesvTraining['modality'];
  expiry_date: string;
  driver_ids: string[];
  notes: string;
}

function emptyTrainingForm(): TrainingForm {
  return {
    title: '',
    topic: '',
    training_date: todayIso(),
    hours: '0',
    provider: '',
    modality: 'presencial',
    expiry_date: '',
    driver_ids: [],
    notes: '',
  };
}

function trainingToForm(training: PesvTraining): TrainingForm {
  return {
    title: training.title,
    topic: training.topic ?? '',
    training_date: training.training_date,
    hours: String(training.hours ?? 0),
    provider: training.provider ?? '',
    modality: training.modality,
    expiry_date: training.expiry_date ?? '',
    driver_ids: training.driver_ids ?? [],
    notes: training.notes ?? '',
  };
}

export function PesvTrainingsTab({ canManage }: { canManage: boolean }) {
  const trainingsQuery = useGetPesvTrainingsQuery();
  const driversQuery = useGetPesvDriversQuery();
  const [createTraining, createState] = useCreatePesvTrainingMutation();
  const [updateTraining, updateState] = useUpdatePesvTrainingMutation();
  const [deleteTraining, deleteState] = useDeletePesvTrainingMutation();
  const uploadFile = usePesvUpload();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PesvTraining | null>(null);
  const [form, setForm] = useState<TrainingForm>(emptyTrainingForm);
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const drivers = driversQuery.data?.items ?? [];
  const trainings = trainingsQuery.data?.items ?? [];

  useEffect(() => {
    setNotice(null);
    setError(null);
  }, [trainingsQuery.data]);

  function openCreate() {
    setEditing(null);
    setForm(emptyTrainingForm());
    setFile(null);
    setFormError(null);
    setOpen(true);
  }

  function openEdit(training: PesvTraining) {
    setEditing(training);
    setForm(trainingToForm(training));
    setFile(null);
    setFormError(null);
    setOpen(true);
  }

  function toggleDriver(driverId: string) {
    setForm((prev) => ({
      ...prev,
      driver_ids: prev.driver_ids.includes(driverId)
        ? prev.driver_ids.filter((id) => id !== driverId)
        : [...prev.driver_ids, driverId],
    }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (form.title.trim().length < 3) {
      setFormError('Escribe el título de la capacitación.');
      return;
    }
    if (!form.training_date) {
      setFormError('Indica la fecha de la capacitación.');
      return;
    }
    try {
      let certificatePath = editing?.certificate_path ?? null;
      let certificateName = editing?.certificate_name ?? null;
      if (file) {
        const uploaded = await uploadFile(file);
        certificatePath = uploaded.path;
        certificateName = uploaded.name;
      }
      const payload = {
        title: form.title.trim(),
        topic: nullable(form.topic),
        training_date: form.training_date,
        hours: Math.max(0, Number(form.hours) || 0),
        provider: nullable(form.provider),
        modality: form.modality,
        expiry_date: form.expiry_date || null,
        driver_ids: form.driver_ids,
        certificate_path: certificatePath,
        certificate_name: certificateName,
        notes: nullable(form.notes),
      };
      if (editing) {
        await updateTraining({ id: editing.id, body: payload }).unwrap();
        setNotice('Capacitación actualizada.');
      } else {
        await createTraining(payload).unwrap();
        setNotice('Capacitación registrada.');
      }
      setOpen(false);
      setEditing(null);
    } catch (submitError) {
      setFormError(
        queryErrorMessage(submitError, 'No se pudo guardar la capacitación.'),
      );
    }
  }

  async function handleDelete(training: PesvTraining) {
    if (
      !(await confirmAction(
        `¿Eliminar la capacitación "${training.title}"?`,
      ))
    ) {
      return;
    }
    setError(null);
    try {
      await deleteTraining(training.id).unwrap();
      setNotice('Capacitación eliminada.');
    } catch (deleteError) {
      setError(
        queryErrorMessage(deleteError, 'No se pudo eliminar la capacitación.'),
      );
    }
  }

  const saving = createState.isLoading || updateState.isLoading;

  return (
    <div className="pesv-tab-stack">
      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {error && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      <PesvReadOnlyNote canManage={canManage} resource="las capacitaciones" />

      <section className="panel compliance-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Capacitación vial</span>
            <h2>Formación de conductores</h2>
            <p>
              Registra capacitaciones en seguridad vial, manejo defensivo y
              protocolos de emergencia, con intensidad horaria, vigencia,
              asistentes y certificados.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
            >
              Nueva capacitación
            </button>
          )}
        </div>

        {trainingsQuery.isLoading ? (
          <PesvLoading label="Cargando capacitaciones…" />
        ) : trainingsQuery.isError ? (
          <PesvQueryError
            error={trainingsQuery.error}
            title="No se pudieron cargar las capacitaciones"
            onRetry={() => void trainingsQuery.refetch()}
          />
        ) : trainings.length === 0 ? (
          <PesvEmpty title="Sin capacitaciones">
            Registra las capacitaciones realizadas y su vigencia para mantener
            habilitados a los conductores.
          </PesvEmpty>
        ) : (
          <div className="table-wrap">
            <table className="data-table compliance-table pesv-table">
              <thead>
                <tr>
                  <th>Capacitación</th>
                  <th>Fecha / intensidad</th>
                  <th>Proveedor / modalidad</th>
                  <th>Conductores</th>
                  <th>Vigencia</th>
                  <th>Certificado</th>
                  {canManage && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {trainings.map((training) => (
                  <tr key={training.id}>
                    <td>
                      <div className="table-primary">{training.title}</div>
                      {training.topic && (
                        <div className="table-secondary">{training.topic}</div>
                      )}
                    </td>
                    <td>
                      <div>{formatDateShort(training.training_date)}</div>
                      <div className="table-secondary">
                        {training.hours} h
                      </div>
                    </td>
                    <td>
                      <div>{training.provider ?? 'Sin proveedor'}</div>
                      <span className="badge badge--none" style={{ marginTop: 4 }}>
                        {MODALITY_LABELS[training.modality] ?? training.modality}
                      </span>
                    </td>
                    <td>
                      {training.driver_names
                        ? training.driver_names
                        : 'Sin asistentes'}
                    </td>
                    <td>
                      {training.expiry_date ? (
                        <>
                          <span className={statusBadgeClass(training.expiry_status)}>
                            {training.expiry_status === 'expired'
                              ? 'Vencida'
                              : training.expiry_status === 'warning'
                                ? 'Por vencer'
                                : 'Vigente'}
                          </span>
                          <div className="table-secondary" style={{ marginTop: 4 }}>
                            {formatDateShort(training.expiry_date)} ·{' '}
                            {daysText(training.expiry_days_remaining)}
                          </div>
                        </>
                      ) : (
                        <span className="table-secondary">Sin vencimiento</span>
                      )}
                    </td>
                    <td>
                      {training.certificate_path ? (
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={training.certificate_path}
                          label="Abrir"
                          onError={setError}
                        />
                      ) : (
                        <span className="table-secondary">Sin archivo</span>
                      )}
                    </td>
                    {canManage && (
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => openEdit(training)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => void handleDelete(training)}
                            disabled={deleteState.isLoading}
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <FullScreenView
        open={open}
        title={editing ? 'Editar capacitación' : 'Nueva capacitación'}
        eyebrow="PESV · Capacitación"
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
      >
        <form className="form-section pesv-form" onSubmit={handleSubmit}>
          {formError && (
            <Alert tone="error" onClose={() => setFormError(null)}>
              {formError}
            </Alert>
          )}
          <fieldset className="pesv-fieldset" disabled={saving}>
            <legend>Datos de la capacitación</legend>
            <div className="form-grid form-grid--two">
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Título *</span>
                <input
                  className="input"
                  value={form.title}
                  maxLength={240}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, title: event.target.value }))
                  }
                  placeholder="Ej. Manejo defensivo y preventivo"
                />
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Tema / contenido</span>
                <textarea
                  className="input"
                  rows={2}
                  value={form.topic}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, topic: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Fecha *</span>
                <input
                  className="input"
                  type="date"
                  value={form.training_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      training_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Intensidad (horas)</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={500}
                  step="0.5"
                  value={form.hours}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, hours: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Proveedor / facilitador</span>
                <input
                  className="input"
                  value={form.provider}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, provider: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Modalidad</span>
                <select
                  className="input"
                  value={form.modality}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      modality: event.target.value as TrainingForm['modality'],
                    }))
                  }
                >
                  {Object.entries(MODALITY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Vigencia hasta (renovación)</span>
                <input
                  className="input"
                  type="date"
                  value={form.expiry_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      expiry_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Certificado (PDF o imagen · máx. 10 MB)</span>
                <input
                  className="input"
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
                <span className="form-note">
                  {editing?.certificate_name
                    ? `Archivo actual: ${editing.certificate_name}`
                    : 'Adjunta la evidencia de la capacitación.'}
                </span>
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Observaciones</span>
                <textarea
                  className="input"
                  rows={2}
                  value={form.notes}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, notes: event.target.value }))
                  }
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="pesv-fieldset" disabled={saving}>
            <legend>Conductores asistentes</legend>
            {drivers.length === 0 ? (
              <p className="table-secondary">
                Aún no hay conductores registrados para asociar.
              </p>
            ) : (
              <div className="pesv-checkbox-grid">
                {drivers.map((driver) => (
                  <label key={driver.id} className="field field--checkbox">
                    <input
                      type="checkbox"
                      checked={form.driver_ids.includes(driver.id)}
                      onChange={() => toggleDriver(driver.id)}
                    />
                    <span>
                      {driver.full_name}
                      {driver.document_number
                        ? ` · ${driver.document_number}`
                        : ''}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          <div className="compliance-step-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setOpen(false);
                setEditing(null);
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={saving}
            >
              {saving
                ? 'Guardando…'
                : editing
                  ? 'Guardar capacitación'
                  : 'Registrar capacitación'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </div>
  );
}

/* Siniestros viales -------------------------------------------------------- */

interface IncidentForm {
  vehicle_id: string;
  driver_id: string;
  route_id: string;
  incident_date: string;
  incident_time: string;
  location: string;
  incident_type: PesvIncident['incident_type'];
  severity: PesvIncident['severity'];
  description: string;
  injuries_count: string;
  fatalities: string;
  insurance_report_number: string;
  status: PesvIncident['status'];
  actions: string;
}

function emptyIncidentForm(): IncidentForm {
  return {
    vehicle_id: '',
    driver_id: '',
    route_id: '',
    incident_date: todayIso(),
    incident_time: '',
    location: '',
    incident_type: 'colision',
    severity: 'leve',
    description: '',
    injuries_count: '0',
    fatalities: '0',
    insurance_report_number: '',
    status: 'open',
    actions: '',
  };
}

function incidentToForm(incident: PesvIncident): IncidentForm {
  return {
    vehicle_id: incident.vehicle_id ?? '',
    driver_id: incident.driver_id ?? '',
    route_id: incident.route_id ?? '',
    incident_date: incident.incident_date,
    incident_time: incident.incident_time ?? '',
    location: incident.location ?? '',
    incident_type: incident.incident_type,
    severity: incident.severity,
    description: incident.description ?? '',
    injuries_count: String(incident.injuries_count ?? 0),
    fatalities: String(incident.fatalities ?? 0),
    insurance_report_number: incident.insurance_report_number ?? '',
    status: incident.status,
    actions: incident.actions ?? '',
  };
}

export function PesvIncidentsTab({ canManage }: { canManage: boolean }) {
  const incidentsQuery = useGetPesvIncidentsQuery();
  const vehiclesQuery = useGetPesvVehiclesQuery();
  const driversQuery = useGetPesvDriversQuery();
  const routesQuery = useGetPesvRoutesQuery();
  const [createIncident, createState] = useCreatePesvIncidentMutation();
  const [updateIncident, updateState] = useUpdatePesvIncidentMutation();
  const [deleteIncident, deleteState] = useDeletePesvIncidentMutation();
  const uploadFile = usePesvUpload();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PesvIncident | null>(null);
  const [form, setForm] = useState<IncidentForm>(emptyIncidentForm);
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const vehicles = vehiclesQuery.data?.items ?? [];
  const drivers = driversQuery.data?.items ?? [];
  const routes = routesQuery.data?.items ?? [];
  const incidents = incidentsQuery.data?.items ?? [];

  useEffect(() => {
    setNotice(null);
    setError(null);
  }, [incidentsQuery.data]);

  function openCreate() {
    setEditing(null);
    setForm(emptyIncidentForm());
    setFile(null);
    setFormError(null);
    setOpen(true);
  }

  function openEdit(incident: PesvIncident) {
    setEditing(incident);
    setForm(incidentToForm(incident));
    setFile(null);
    setFormError(null);
    setOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!form.incident_date) {
      setFormError('Indica la fecha del siniestro vial.');
      return;
    }
    if (form.description.trim().length < 3) {
      setFormError('Describe brevemente cómo ocurrió el siniestro.');
      return;
    }
    try {
      let evidencePath = editing?.evidence_path ?? null;
      let evidenceName = editing?.evidence_name ?? null;
      if (file) {
        const uploaded = await uploadFile(file);
        evidencePath = uploaded.path;
        evidenceName = uploaded.name;
      }
      const payload = {
        vehicle_id: form.vehicle_id || null,
        driver_id: form.driver_id || null,
        route_id: form.route_id || null,
        incident_date: form.incident_date,
        incident_time: form.incident_time || null,
        location: nullable(form.location),
        incident_type: form.incident_type,
        severity: form.severity,
        description: form.description.trim(),
        injuries_count: Math.max(0, Math.trunc(Number(form.injuries_count) || 0)),
        fatalities: Math.max(0, Math.trunc(Number(form.fatalities) || 0)),
        insurance_report_number: nullable(form.insurance_report_number),
        status: form.status,
        actions: nullable(form.actions),
        evidence_path: evidencePath,
        evidence_name: evidenceName,
      };
      if (editing) {
        await updateIncident({ id: editing.id, body: payload }).unwrap();
        setNotice('Siniestro vial actualizado.');
      } else {
        await createIncident(payload).unwrap();
        setNotice('Siniestro vial registrado.');
      }
      setOpen(false);
      setEditing(null);
    } catch (submitError) {
      setFormError(
        queryErrorMessage(submitError, 'No se pudo guardar el siniestro vial.'),
      );
    }
  }

  async function handleDelete(incident: PesvIncident) {
    if (
      !(await confirmAction(
        `¿Eliminar el siniestro vial del ${formatDateShort(incident.incident_date)}?`,
      ))
    ) {
      return;
    }
    setError(null);
    try {
      await deleteIncident(incident.id).unwrap();
      setNotice('Siniestro vial eliminado.');
    } catch (deleteError) {
      setError(
        queryErrorMessage(deleteError, 'No se pudo eliminar el siniestro.'),
      );
    }
  }

  const saving = createState.isLoading || updateState.isLoading;

  return (
    <div className="pesv-tab-stack">
      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {error && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      <PesvReadOnlyNote canManage={canManage} resource="los siniestros viales" />

      <section className="panel compliance-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Siniestros viales</span>
            <h2>Reporte e investigación de siniestros</h2>
            <p>
              Registra colisiones, atropellos, volcamientos y otras novedades
              viales con lesionados, fallecidos, número de reporte al seguro,
              acciones y evidencias.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
            >
              Nuevo siniestro
            </button>
          )}
        </div>

        {incidentsQuery.isLoading ? (
          <PesvLoading label="Cargando siniestros…" />
        ) : incidentsQuery.isError ? (
          <PesvQueryError
            error={incidentsQuery.error}
            title="No se pudieron cargar los siniestros viales"
            onRetry={() => void incidentsQuery.refetch()}
          />
        ) : incidents.length === 0 ? (
          <PesvEmpty title="Sin siniestros viales">
            Cuando ocurra un siniestro vial, regístralo aquí con sus lesionados,
            evidencias y acciones de seguimiento.
          </PesvEmpty>
        ) : (
          <div className="table-wrap">
            <table className="data-table compliance-table pesv-table">
              <thead>
                <tr>
                  <th>Fecha / lugar</th>
                  <th>Tipo / severidad</th>
                  <th>Vehículo / conductor</th>
                  <th>Ruta</th>
                  <th>Lesionados / fallecidos</th>
                  <th>Estado / acciones</th>
                  <th>Evidencia</th>
                  {canManage && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {incidents.map((incident) => (
                  <tr key={incident.id}>
                    <td>
                      <div className="table-primary">
                        {formatDateShort(incident.incident_date)}
                        {incident.incident_time
                          ? ` · ${incident.incident_time}`
                          : ''}
                      </div>
                      <div className="table-secondary">
                        {incident.location ?? 'Sin lugar registrado'}
                      </div>
                      {incident.insurance_report_number && (
                        <div className="table-secondary">
                          Reporte seguro: {incident.insurance_report_number}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="badge badge--none">
                        {INCIDENT_TYPE_LABELS[incident.incident_type] ??
                          incident.incident_type}
                      </span>{' '}
                      <span
                        className={
                          incident.severity === 'mortal' ||
                          incident.severity === 'grave'
                            ? 'badge badge--comp-overdue'
                            : 'badge badge--comp-soon'
                        }
                      >
                        {SEVERITY_LABELS[incident.severity] ?? incident.severity}
                      </span>
                      {incident.description && (
                        <div className="table-secondary" style={{ marginTop: 4 }}>
                          {incident.description}
                        </div>
                      )}
                    </td>
                    <td>
                      <div>{incident.vehicle_plate ?? 'Sin vehículo'}</div>
                      <div className="table-secondary">
                        {incident.driver_name ?? 'Sin conductor'}
                      </div>
                    </td>
                    <td>
                      {incident.route_code ? (
                        <>
                          <div>{incident.route_code}</div>
                          <div className="table-secondary">
                            {incident.route_name}
                          </div>
                        </>
                      ) : (
                        <span className="table-secondary">Sin ruta</span>
                      )}
                    </td>
                    <td>
                      <div>{incident.injuries_count} lesionados</div>
                      <div className="table-secondary">
                        {incident.fatalities} fallecidos
                      </div>
                    </td>
                    <td>
                      <span className={statusBadgeClass(incident.status)}>
                        {INCIDENT_STATUS_LABELS[incident.status] ?? incident.status}
                      </span>
                      {incident.actions && (
                        <div className="table-secondary" style={{ marginTop: 4 }}>
                          {incident.actions}
                        </div>
                      )}
                    </td>
                    <td>
                      {incident.evidence_path ? (
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={incident.evidence_path}
                          label="Abrir"
                          onError={setError}
                        />
                      ) : (
                        <span className="table-secondary">Sin soporte</span>
                      )}
                    </td>
                    {canManage && (
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => openEdit(incident)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => void handleDelete(incident)}
                            disabled={deleteState.isLoading}
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <FullScreenView
        open={open}
        title={editing ? 'Editar siniestro vial' : 'Nuevo siniestro vial'}
        eyebrow="PESV · Siniestros viales"
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
      >
        <form className="form-section pesv-form" onSubmit={handleSubmit}>
          {formError && (
            <Alert tone="error" onClose={() => setFormError(null)}>
              {formError}
            </Alert>
          )}
          <fieldset className="pesv-fieldset" disabled={saving}>
            <legend>Descripción del siniestro</legend>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Fecha *</span>
                <input
                  className="input"
                  type="date"
                  value={form.incident_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      incident_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Hora</span>
                <input
                  className="input"
                  type="time"
                  value={form.incident_time}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      incident_time: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Tipo de siniestro</span>
                <select
                  className="input"
                  value={form.incident_type}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      incident_type: event.target
                        .value as IncidentForm['incident_type'],
                    }))
                  }
                >
                  {Object.entries(INCIDENT_TYPE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Severidad</span>
                <select
                  className="input"
                  value={form.severity}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      severity: event.target.value as IncidentForm['severity'],
                    }))
                  }
                >
                  {Object.entries(SEVERITY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Lugar</span>
                <input
                  className="input"
                  value={form.location}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, location: event.target.value }))
                  }
                  placeholder="Dirección, vía, municipio"
                />
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Descripción *</span>
                <textarea
                  className="input"
                  rows={3}
                  value={form.description}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      description: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Vehículo</span>
                <select
                  className="input"
                  value={form.vehicle_id}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      vehicle_id: event.target.value,
                    }))
                  }
                >
                  <option value="">Sin vehículo asociado</option>
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.plate} · {vehicle.vehicle_type}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Conductor</span>
                <select
                  className="input"
                  value={form.driver_id}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      driver_id: event.target.value,
                    }))
                  }
                >
                  <option value="">Sin conductor asociado</option>
                  {drivers.map((driver) => (
                    <option key={driver.id} value={driver.id}>
                      {driver.full_name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Ruta</span>
                <select
                  className="input"
                  value={form.route_id}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      route_id: event.target.value,
                    }))
                  }
                >
                  <option value="">Sin ruta asociada</option>
                  {routes.map((route) => (
                    <option key={route.id} value={route.id}>
                      {route.code} · {route.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Reporte al seguro / número</span>
                <input
                  className="input"
                  value={form.insurance_report_number}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      insurance_report_number: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Lesionados</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={form.injuries_count}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      injuries_count: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Fallecidos</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={form.fatalities}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      fatalities: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Estado</span>
                <select
                  className="input"
                  value={form.status}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      status: event.target.value as IncidentForm['status'],
                    }))
                  }
                >
                  <option value="open">Abierto</option>
                  <option value="closed">Cerrado</option>
                </select>
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Acciones y seguimiento</span>
                <textarea
                  className="input"
                  rows={2}
                  value={form.actions}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, actions: event.target.value }))
                  }
                />
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Evidencia (PDF o imagen · máx. 10 MB)</span>
                <input
                  className="input"
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
                <span className="form-note">
                  {editing?.evidence_name
                    ? `Evidencia actual: ${editing.evidence_name}. Subir otra la reemplaza.`
                    : 'Adjunta el reporte, croquis, fotografías o soporte del siniestro.'}
                </span>
              </label>
            </div>
          </fieldset>
          <div className="compliance-step-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setOpen(false);
                setEditing(null);
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={saving}
            >
              {saving
                ? 'Guardando…'
                : editing
                  ? 'Guardar siniestro'
                  : 'Registrar siniestro'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </div>
  );
}
