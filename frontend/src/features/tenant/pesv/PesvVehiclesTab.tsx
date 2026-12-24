import { useEffect, useMemo, useState } from 'react';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import { confirmAction } from '../../../lib/confirm';
import {
  useCreatePesvVehicleMutation,
  useDeletePesvVehicleMutation,
  useGetPesvDriversQuery,
  useGetPesvVehiclesQuery,
  useGetTenantSitesQuery,
  useUpdatePesvVehicleMutation,
  type PesvVehicle,
} from '../../api/tenantApi';
import { PesvEmpty, PesvLoading, PesvQueryError, PesvReadOnlyNote } from './pesvShared';
import {
  OWNERSHIP_LABELS,
  VEHICLE_STATUS_LABELS,
  formatDateShort,
  statusBadgeClass,
} from './pesvUi';

interface VehicleForm {
  site_id: string;
  plate: string;
  internal_code: string;
  vehicle_type: string;
  brand: string;
  model: string;
  model_year: string;
  color: string;
  vin: string;
  engine_number: string;
  ownership: PesvVehicle['ownership'];
  status: PesvVehicle['status'];
  odometer_km: string;
  capacity: string;
  default_driver_id: string;
  gps_provider: string;
  notes: string;
}

const EMPTY_FORM: VehicleForm = {
  site_id: '',
  plate: '',
  internal_code: '',
  vehicle_type: 'Camioneta',
  brand: '',
  model: '',
  model_year: '',
  color: '',
  vin: '',
  engine_number: '',
  ownership: 'propio',
  status: 'active',
  odometer_km: '0',
  capacity: '',
  default_driver_id: '',
  gps_provider: '',
  notes: '',
};

function vehicleToForm(vehicle: PesvVehicle): VehicleForm {
  return {
    site_id: vehicle.site_id ?? '',
    plate: vehicle.plate,
    internal_code: vehicle.internal_code ?? '',
    vehicle_type: vehicle.vehicle_type,
    brand: vehicle.brand ?? '',
    model: vehicle.model ?? '',
    model_year: vehicle.model_year ? String(vehicle.model_year) : '',
    color: vehicle.color ?? '',
    vin: vehicle.vin ?? '',
    engine_number: vehicle.engine_number ?? '',
    ownership: vehicle.ownership,
    status: vehicle.status,
    odometer_km: String(vehicle.odometer_km ?? 0),
    capacity: vehicle.capacity ?? '',
    default_driver_id: vehicle.default_driver_id ?? '',
    gps_provider: vehicle.gps_provider ?? '',
    notes: vehicle.notes ?? '',
  };
}

function nullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function PesvVehiclesTab({ canManage }: { canManage: boolean }) {
  const vehiclesQuery = useGetPesvVehiclesQuery();
  const driversQuery = useGetPesvDriversQuery();
  const sitesQuery = useGetTenantSitesQuery(undefined, { skip: !canManage });
  const [createVehicle, createState] = useCreatePesvVehicleMutation();
  const [updateVehicle, updateState] = useUpdatePesvVehicleMutation();
  const [deleteVehicle, deleteState] = useDeletePesvVehicleMutation();

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PesvVehicle | null>(null);
  const [form, setForm] = useState<VehicleForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const drivers = driversQuery.data?.items ?? [];
  const sites = sitesQuery.data?.items ?? [];

  useEffect(() => {
    setNotice(null);
    setError(null);
  }, [vehiclesQuery.data]);

  const vehicles = useMemo(() => {
    const list = vehiclesQuery.data?.items ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return list;
    return list.filter((vehicle) =>
      [
        vehicle.plate,
        vehicle.internal_code,
        vehicle.vehicle_type,
        vehicle.brand,
        vehicle.model,
        vehicle.default_driver_name,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [vehiclesQuery.data?.items, search]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setOpen(true);
  }

  function openEdit(vehicle: PesvVehicle) {
    setEditing(vehicle);
    setForm(vehicleToForm(vehicle));
    setFormError(null);
    setOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (form.plate.trim().length < 2) {
      setFormError('Escribe la placa del vehículo.');
      return;
    }
    if (form.vehicle_type.trim().length < 2) {
      setFormError('Escribe el tipo de vehículo (ej. camioneta, ambulancia, moto).');
      return;
    }
    const modelYear = form.model_year ? Number(form.model_year) : null;
    if (
      modelYear !== null &&
      (!Number.isInteger(modelYear) || modelYear < 1950 || modelYear > 2100)
    ) {
      setFormError('El año del modelo debe estar entre 1950 y 2100.');
      return;
    }
    try {
      const payload = {
        site_id: form.site_id || null,
        plate: form.plate.trim().toUpperCase(),
        internal_code: nullable(form.internal_code),
        vehicle_type: form.vehicle_type.trim(),
        brand: nullable(form.brand),
        model: nullable(form.model),
        model_year: modelYear,
        color: nullable(form.color),
        vin: nullable(form.vin),
        engine_number: nullable(form.engine_number),
        ownership: form.ownership,
        status: form.status,
        odometer_km: Math.max(0, Number(form.odometer_km) || 0),
        capacity: nullable(form.capacity),
        default_driver_id: form.default_driver_id || null,
        gps_provider: nullable(form.gps_provider),
        notes: nullable(form.notes),
      };
      if (editing) {
        await updateVehicle({ id: editing.id, body: payload }).unwrap();
        setNotice(`Vehículo ${payload.plate} actualizado.`);
      } else {
        await createVehicle(payload).unwrap();
        setNotice(`Vehículo ${payload.plate} registrado en la flota.`);
      }
      setOpen(false);
      setEditing(null);
    } catch (submitError) {
      setFormError(
        queryErrorMessage(submitError, 'No se pudo guardar el vehículo.'),
      );
    }
  }

  async function handleDelete(vehicle: PesvVehicle) {
    if (
      !(await confirmAction(
        `¿Eliminar el vehículo con placa ${vehicle.plate}? Se borrarán sus documentos, mantenimientos e inspecciones.`,
      ))
    ) {
      return;
    }
    setError(null);
    try {
      await deleteVehicle(vehicle.id).unwrap();
      setNotice(`Vehículo ${vehicle.plate} eliminado.`);
    } catch (deleteError) {
      setError(
        queryErrorMessage(deleteError, 'No se pudo eliminar el vehículo.'),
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
      <PesvReadOnlyNote canManage={canManage} resource="la flota vehicular" />

      <section className="panel compliance-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Flota vehicular</span>
            <h2>Vehículos y modelos</h2>
            <p>
              Registra los vehículos propios, arrendados, en leasing o de
              terceros, su kilometraje, conductor habitual y el estado de
              documentos y mantenimientos.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
            >
              Nuevo vehículo
            </button>
          )}
        </div>

        <div className="pesv-toolbar">
          <label className="field field--compact compliance-search">
            <span>Buscar vehículo</span>
            <input
              className="input"
              type="search"
              placeholder="Placa, marca, modelo, conductor…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <span className="count-pill">
            {vehicles.length} de {vehiclesQuery.data?.items.length ?? 0} vehículos
          </span>
        </div>

        {vehiclesQuery.isLoading ? (
          <PesvLoading label="Cargando vehículos…" />
        ) : vehiclesQuery.isError ? (
          <PesvQueryError
            error={vehiclesQuery.error}
            title="No se pudieron cargar los vehículos"
            onRetry={() => void vehiclesQuery.refetch()}
          />
        ) : vehicles.length === 0 ? (
          <PesvEmpty title="Sin vehículos">
            {search
              ? 'Ningún vehículo coincide con la búsqueda.'
              : 'Registra la flota para controlar SOAT, tecnomecánica, seguros, mantenimientos e inspecciones.'}
          </PesvEmpty>
        ) : (
          <div className="table-wrap">
            <table className="data-table compliance-table pesv-table">
              <thead>
                <tr>
                  <th>Vehículo</th>
                  <th>Tipo / marca / modelo</th>
                  <th>Tenencia / estado</th>
                  <th>Kilometraje</th>
                  <th>Conductor habitual</th>
                  <th>Documentos</th>
                  <th>Próximo mantenimiento</th>
                  {canManage && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {vehicles.map((vehicle) => {
                  const expired = vehicle.documents_expired ?? 0;
                  const warning = vehicle.documents_warning ?? 0;
                  return (
                    <tr key={vehicle.id}>
                      <td>
                        <div className="table-primary">{vehicle.plate}</div>
                        {vehicle.internal_code && (
                          <div className="table-secondary">
                            Código {vehicle.internal_code}
                          </div>
                        )}
                        {vehicle.site_name && (
                          <div className="table-secondary">{vehicle.site_name}</div>
                        )}
                      </td>
                      <td>
                        <div className="table-primary">{vehicle.vehicle_type}</div>
                        <div className="table-secondary">
                          {[vehicle.brand, vehicle.model, vehicle.model_year]
                            .filter(Boolean)
                            .join(' · ') || 'Sin marca / modelo'}
                        </div>
                        {vehicle.color && (
                          <div className="table-secondary">Color {vehicle.color}</div>
                        )}
                      </td>
                      <td>
                        <span className="badge badge--none">
                          {OWNERSHIP_LABELS[vehicle.ownership] ?? vehicle.ownership}
                        </span>
                        <div style={{ marginTop: 4 }}>
                          <span className={statusBadgeClass(vehicle.status)}>
                            {VEHICLE_STATUS_LABELS[vehicle.status] ?? vehicle.status}
                          </span>
                        </div>
                      </td>
                      <td className="table-number">
                        {Number(vehicle.odometer_km ?? 0).toLocaleString('es-CO')} km
                      </td>
                      <td>{vehicle.default_driver_name ?? 'Sin asignar'}</td>
                      <td>
                        {expired > 0 ? (
                          <span className="badge badge--comp-overdue">
                            {expired} vencidos
                          </span>
                        ) : warning > 0 ? (
                          <span className="badge badge--comp-soon">
                            {warning} por vencer
                          </span>
                        ) : (
                          <span className="badge badge--comp-done">Al día</span>
                        )}
                      </td>
                      <td>
                        {vehicle.next_maintenance_date ? (
                          <>
                            <div>{formatDateShort(vehicle.next_maintenance_date)}</div>
                            {vehicle.next_maintenance_km !== null &&
                              vehicle.next_maintenance_km !== undefined && (
                                <div className="table-secondary">
                                  o a los{' '}
                                  {Number(vehicle.next_maintenance_km).toLocaleString(
                                    'es-CO',
                                  )}{' '}
                                  km
                                </div>
                              )}
                          </>
                        ) : (
                          <span className="table-secondary">Sin programar</span>
                        )}
                      </td>
                      {canManage && (
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => openEdit(vehicle)}
                              aria-label={`Editar vehículo ${vehicle.plate}`}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => void handleDelete(vehicle)}
                              disabled={deleteState.isLoading}
                              aria-label={`Eliminar vehículo ${vehicle.plate}`}
                            >
                              Eliminar
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <FullScreenView
        open={open}
        title={editing ? 'Editar vehículo' : 'Nuevo vehículo'}
        eyebrow="PESV · Flota vehicular"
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
            <legend>1. Identificación del vehículo</legend>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Placa *</span>
                <input
                  className="input"
                  value={form.plate}
                  maxLength={20}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      plate: event.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="Ej. ABC123"
                />
              </label>
              <label className="field">
                <span>Código interno</span>
                <input
                  className="input"
                  value={form.internal_code}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      internal_code: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Tipo de vehículo *</span>
                <input
                  className="input"
                  value={form.vehicle_type}
                  placeholder="Camioneta, ambulancia, moto, camión…"
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      vehicle_type: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Sede</span>
                <select
                  className="input"
                  value={form.site_id}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, site_id: event.target.value }))
                  }
                >
                  <option value="">Sin sede específica</option>
                  {sites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Marca</span>
                <input
                  className="input"
                  value={form.brand}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, brand: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Modelo</span>
                <input
                  className="input"
                  value={form.model}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, model: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Año del modelo</span>
                <input
                  className="input"
                  type="number"
                  min={1950}
                  max={2100}
                  value={form.model_year}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      model_year: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Color</span>
                <input
                  className="input"
                  value={form.color}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, color: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>VIN</span>
                <input
                  className="input"
                  value={form.vin}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, vin: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Número de motor</span>
                <input
                  className="input"
                  value={form.engine_number}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      engine_number: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="pesv-fieldset" disabled={saving}>
            <legend>2. Operación y tenencia</legend>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Tenencia</span>
                <select
                  className="input"
                  value={form.ownership}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      ownership: event.target.value as VehicleForm['ownership'],
                    }))
                  }
                >
                  {Object.entries(OWNERSHIP_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Estado operativo</span>
                <select
                  className="input"
                  value={form.status}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      status: event.target.value as VehicleForm['status'],
                    }))
                  }
                >
                  {Object.entries(VEHICLE_STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Kilometraje actual (km)</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={form.odometer_km}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      odometer_km: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Capacidad</span>
                <input
                  className="input"
                  value={form.capacity}
                  placeholder="Ej. 5 pasajeros / 2 toneladas"
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, capacity: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Conductor habitual</span>
                <select
                  className="input"
                  value={form.default_driver_id}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      default_driver_id: event.target.value,
                    }))
                  }
                >
                  <option value="">Sin conductor asignado</option>
                  {drivers.map((driver) => (
                    <option key={driver.id} value={driver.id}>
                      {driver.full_name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Proveedor GPS / telemetría</span>
                <input
                  className="input"
                  value={form.gps_provider}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      gps_provider: event.target.value,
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
                  ? 'Guardar vehículo'
                  : 'Registrar vehículo'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </div>
  );
}
