import { useMemo, useState } from 'react';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import { confirmAction } from '../../../lib/confirm';
import {
  useCreatePesvDriverMutation,
  useDeletePesvDriverMutation,
  useGetEmployeesQuery,
  useGetPesvDriversQuery,
  useUpdatePesvDriverMutation,
  type PesvDriver,
} from '../../api/tenantApi';
import { OpenFileButton } from '../OpenFileButton';
import { PesvEmpty, PesvLoading, PesvQueryError, PesvReadOnlyNote } from './pesvShared';
import {
  DRIVER_STATUS_LABELS,
  DRIVER_TYPE_LABELS,
  EXPIRY_STATUS_LABELS,
  MEDICAL_CONCEPT_LABELS,
  daysText,
  formatDateShort,
  statusBadgeClass,
  usePesvUpload,
} from './pesvUi';

interface DriverForm {
  employee_id: string;
  full_name: string;
  document_type: string;
  document_number: string;
  phone: string;
  email: string;
  driver_type: PesvDriver['driver_type'];
  status: PesvDriver['status'];
  license_number: string;
  license_categories: string;
  license_issue_date: string;
  license_expiry_date: string;
  license_issuer: string;
  license_restrictions: string;
  medical_exam_date: string;
  medical_exam_expiry_date: string;
  medical_concept: string;
  medical_restrictions: string;
  arl_affiliation: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  notes: string;
}

const EMPTY_FORM: DriverForm = {
  employee_id: '',
  full_name: '',
  document_type: 'CC',
  document_number: '',
  phone: '',
  email: '',
  driver_type: 'interno',
  status: 'active',
  license_number: '',
  license_categories: '',
  license_issue_date: '',
  license_expiry_date: '',
  license_issuer: '',
  license_restrictions: '',
  medical_exam_date: '',
  medical_exam_expiry_date: '',
  medical_concept: '',
  medical_restrictions: '',
  arl_affiliation: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
  notes: '',
};

function driverToForm(driver: PesvDriver): DriverForm {
  return {
    employee_id: driver.employee_id ?? '',
    full_name: driver.full_name,
    document_type: driver.document_type ?? 'CC',
    document_number: driver.document_number ?? '',
    phone: driver.phone ?? '',
    email: driver.email ?? '',
    driver_type: driver.driver_type,
    status: driver.status,
    license_number: driver.license_number ?? '',
    license_categories: (driver.license_categories ?? []).join(', '),
    license_issue_date: driver.license_issue_date ?? '',
    license_expiry_date: driver.license_expiry_date ?? '',
    license_issuer: driver.license_issuer ?? '',
    license_restrictions: driver.license_restrictions ?? '',
    medical_exam_date: driver.medical_exam_date ?? '',
    medical_exam_expiry_date: driver.medical_exam_expiry_date ?? '',
    medical_concept: driver.medical_concept ?? '',
    medical_restrictions: driver.medical_restrictions ?? '',
    arl_affiliation: driver.arl_affiliation ?? '',
    emergency_contact_name: driver.emergency_contact_name ?? '',
    emergency_contact_phone: driver.emergency_contact_phone ?? '',
    notes: driver.notes ?? '',
  };
}

function nullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function PesvDriversTab({ canManage }: { canManage: boolean }) {
  const driversQuery = useGetPesvDriversQuery();
  const employeesQuery = useGetEmployeesQuery({}, { skip: !canManage });
  const [createDriver, createState] = useCreatePesvDriverMutation();
  const [updateDriver, updateState] = useUpdatePesvDriverMutation();
  const [deleteDriver, deleteState] = useDeletePesvDriverMutation();
  const uploadFile = usePesvUpload();

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PesvDriver | null>(null);
  const [form, setForm] = useState<DriverForm>(EMPTY_FORM);
  const [licenseFile, setLicenseFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const employees = useMemo(
    () =>
      (employeesQuery.data?.items ?? []).filter(
        (employee) =>
          employee.employment_status !== 'terminated' &&
          employee.employment_status !== 'inactive',
      ),
    [employeesQuery.data?.items],
  );

  const drivers = useMemo(() => {
    const list = driversQuery.data?.items ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return list;
    return list.filter((driver) =>
      [
        driver.full_name,
        driver.document_number,
        driver.license_number,
        driver.license_categories?.join(' '),
        driver.phone,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [driversQuery.data?.items, search]);

  function openCreate() {
    setNotice(null);
    setError(null);
    setEditing(null);
    setForm(EMPTY_FORM);
    setLicenseFile(null);
    setFormError(null);
    setOpen(true);
  }

  function openEdit(driver: PesvDriver) {
    setNotice(null);
    setError(null);
    setEditing(driver);
    setForm(driverToForm(driver));
    setLicenseFile(null);
    setFormError(null);
    setOpen(true);
  }

  function applyEmployee(employeeId: string) {
    setForm((prev) => {
      const next = { ...prev, employee_id: employeeId };
      const employee = employees.find((item) => item.id === employeeId);
      if (employee) {
        next.full_name =
          `${employee.first_name} ${employee.last_name ?? ''}`.trim();
        next.document_type = employee.document_type || 'CC';
        next.document_number = employee.document_number ?? '';
        next.phone = employee.phone ?? '';
        next.email = employee.email ?? '';
      }
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (form.full_name.trim().length < 3) {
      setFormError('Escribe el nombre completo del conductor (mínimo 3 caracteres).');
      return;
    }
    if (!form.license_expiry_date && form.status === 'active') {
      setFormError(
        'Registra la fecha de vencimiento de la licencia para controlar su vigencia.',
      );
      return;
    }
    try {
      let filePath = editing?.license_file_path ?? null;
      let fileName = editing?.license_file_name ?? null;
      if (licenseFile) {
        const uploaded = await uploadFile(licenseFile);
        filePath = uploaded.path;
        fileName = uploaded.name;
      }
      const categories = form.license_categories
        .split(',')
        .map((item) => item.trim().toUpperCase())
        .filter(Boolean);
      const payload = {
        employee_id: form.employee_id || null,
        full_name: form.full_name.trim(),
        document_type: form.document_type.trim() || 'CC',
        document_number: nullable(form.document_number),
        phone: nullable(form.phone),
        email: nullable(form.email),
        driver_type: form.driver_type,
        status: form.status,
        license_number: nullable(form.license_number),
        license_categories: categories,
        license_issue_date: form.license_issue_date || null,
        license_expiry_date: form.license_expiry_date || null,
        license_issuer: nullable(form.license_issuer),
        license_restrictions: nullable(form.license_restrictions),
        license_file_path: filePath,
        license_file_name: fileName,
        medical_exam_date: form.medical_exam_date || null,
        medical_exam_expiry_date: form.medical_exam_expiry_date || null,
        medical_concept: nullable(form.medical_concept),
        medical_restrictions: nullable(form.medical_restrictions),
        arl_affiliation: nullable(form.arl_affiliation),
        emergency_contact_name: nullable(form.emergency_contact_name),
        emergency_contact_phone: nullable(form.emergency_contact_phone),
        notes: nullable(form.notes),
      };
      if (editing) {
        await updateDriver({ id: editing.id, body: payload }).unwrap();
        setNotice(`Conductor ${payload.full_name} actualizado.`);
      } else {
        await createDriver(payload).unwrap();
        setNotice(`Conductor ${payload.full_name} registrado.`);
      }
      setOpen(false);
      setEditing(null);
    } catch (submitError) {
      setFormError(
        queryErrorMessage(submitError, 'No se pudo guardar el conductor.'),
      );
    }
  }

  async function handleDelete(driver: PesvDriver) {
    if (
      !(await confirmAction(
        `¿Eliminar al conductor "${driver.full_name}"? Se borrarán sus licencias y datos asociados en PESV.`,
      ))
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await deleteDriver(driver.id).unwrap();
      setNotice(`Conductor ${driver.full_name} eliminado.`);
    } catch (deleteError) {
      setError(
        queryErrorMessage(deleteError, 'No se pudo eliminar el conductor.'),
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
      <PesvReadOnlyNote canManage={canManage} resource="los conductores y sus licencias" />

      <section className="panel compliance-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Conductores y licencias</span>
            <h2>Habilitación de conductores</h2>
            <p>
              Controla licencias de conducción, categorías, restricciones, EMO
              ocupacional y contactos de emergencia. El servidor calcula
              vencimientos y alertas.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
            >
              Nuevo conductor
            </button>
          )}
        </div>

        <div className="pesv-toolbar">
          <label className="field field--compact compliance-search">
            <span>Buscar conductor</span>
            <input
              className="input"
              type="search"
              placeholder="Nombre, documento, placa de licencia…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <span className="count-pill">
            {drivers.length} de {driversQuery.data?.items.length ?? 0} conductores
          </span>
        </div>

        {driversQuery.isLoading ? (
          <PesvLoading label="Cargando conductores…" />
        ) : driversQuery.isError ? (
          <PesvQueryError
            error={driversQuery.error}
            title="No se pudieron cargar los conductores"
            onRetry={() => void driversQuery.refetch()}
          />
        ) : drivers.length === 0 ? (
          <PesvEmpty title="Sin conductores">
            {search
              ? 'Ningún conductor coincide con la búsqueda.'
              : 'Registra los conductores internos, externos o contratistas para controlar sus licencias y EMO.'}
          </PesvEmpty>
        ) : (
          <div className="table-wrap">
            <table className="data-table compliance-table pesv-table">
              <thead>
                <tr>
                  <th>Conductor</th>
                  <th>Tipo / estado</th>
                  <th>Licencia</th>
                  <th>EMO ocupacional</th>
                  <th>ARL / contacto</th>
                  {canManage && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {drivers.map((driver) => (
                  <tr key={driver.id}>
                    <td>
                      <div className="table-primary">{driver.full_name}</div>
                      <div className="table-secondary">
                        {driver.document_type} {driver.document_number ?? '—'}
                      </div>
                      {(driver.phone || driver.email) && (
                        <div className="table-secondary">
                          {[driver.phone, driver.email].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="badge badge--none">
                        {DRIVER_TYPE_LABELS[driver.driver_type] ?? driver.driver_type}
                      </span>
                      <div style={{ marginTop: 4 }}>
                        <span className={statusBadgeClass(driver.status)}>
                          {DRIVER_STATUS_LABELS[driver.status] ?? driver.status}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="table-primary">
                        {driver.license_number ?? 'Sin número'}
                      </div>
                      <div className="table-secondary">
                        {driver.license_categories?.length
                          ? driver.license_categories.join(' / ')
                          : 'Sin categorías'}
                      </div>
                      <div style={{ marginTop: 4 }}>
                        <span className={statusBadgeClass(driver.license_status)}>
                          {EXPIRY_STATUS_LABELS[driver.license_status]}
                        </span>{' '}
                        <span className="table-secondary">
                          {driver.license_status === 'missing'
                            ? 'Sin fecha'
                            : `${formatDateShort(driver.license_expiry_date)} · ${daysText(driver.license_days_remaining)}`}
                        </span>
                      </div>
                      {driver.license_restrictions && (
                        <div className="table-secondary">
                          Restricciones: {driver.license_restrictions}
                        </div>
                      )}
                      {driver.license_file_path && (
                        <div style={{ marginTop: 4 }}>
                          <OpenFileButton
                            bucket="sst-evidence"
                            path={driver.license_file_path}
                            label="Abrir licencia"
                            onError={setError}
                          />
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="table-secondary">
                        Último: {formatDateShort(driver.medical_exam_date)}
                      </div>
                      <div style={{ marginTop: 4 }}>
                        <span className={statusBadgeClass(driver.medical_status)}>
                          {EXPIRY_STATUS_LABELS[driver.medical_status]}
                        </span>{' '}
                        <span className="table-secondary">
                          {driver.medical_status === 'missing'
                            ? 'Sin fecha'
                            : `${formatDateShort(driver.medical_exam_expiry_date)} · ${daysText(driver.medical_days_remaining)}`}
                        </span>
                      </div>
                      {driver.medical_concept && (
                        <div className="table-secondary">
                          Concepto:{' '}
                          {MEDICAL_CONCEPT_LABELS[driver.medical_concept] ??
                            driver.medical_concept}
                        </div>
                      )}
                      {driver.medical_restrictions && (
                        <div className="table-secondary">
                          {driver.medical_restrictions}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="table-secondary">
                        {driver.arl_affiliation ?? 'Sin ARL registrada'}
                      </div>
                      {driver.emergency_contact_name && (
                        <div className="table-secondary">
                          {driver.emergency_contact_name}
                          {driver.emergency_contact_phone
                            ? ` · ${driver.emergency_contact_phone}`
                            : ''}
                        </div>
                      )}
                    </td>
                    {canManage && (
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => openEdit(driver)}
                            aria-label={`Editar conductor ${driver.full_name}`}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => void handleDelete(driver)}
                            disabled={deleteState.isLoading}
                            aria-label={`Eliminar conductor ${driver.full_name}`}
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
        title={editing ? 'Editar conductor' : 'Nuevo conductor'}
        eyebrow="PESV · Conductores"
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
            <legend>1. Identificación</legend>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Vincular a empleado (opcional)</span>
                <select
                  className="input"
                  value={form.employee_id}
                  onChange={(event) => applyEmployee(event.target.value)}
                >
                  <option value="">Conductor sin vínculo laboral</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.first_name} {employee.last_name ?? ''} ·{' '}
                      {employee.document_number}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Nombre completo *</span>
                <input
                  className="input"
                  value={form.full_name}
                  maxLength={240}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, full_name: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Tipo de documento</span>
                <input
                  className="input"
                  value={form.document_type}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      document_type: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Número de documento</span>
                <input
                  className="input"
                  value={form.document_number}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      document_number: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Teléfono</span>
                <input
                  className="input"
                  value={form.phone}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, phone: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Correo electrónico</span>
                <input
                  className="input"
                  type="email"
                  value={form.email}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, email: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Tipo de conductor</span>
                <select
                  className="input"
                  value={form.driver_type}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      driver_type: event.target.value as DriverForm['driver_type'],
                    }))
                  }
                >
                  {Object.entries(DRIVER_TYPE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Estado</span>
                <select
                  className="input"
                  value={form.status}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      status: event.target.value as DriverForm['status'],
                    }))
                  }
                >
                  {Object.entries(DRIVER_STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </fieldset>

          <fieldset className="pesv-fieldset" disabled={saving}>
            <legend>2. Licencia de conducción</legend>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Número de licencia</span>
                <input
                  className="input"
                  value={form.license_number}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      license_number: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Categorías (separadas por coma)</span>
                <input
                  className="input"
                  placeholder="A2, B1, C1"
                  value={form.license_categories}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      license_categories: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Fecha de expedición</span>
                <input
                  className="input"
                  type="date"
                  value={form.license_issue_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      license_issue_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Fecha de vencimiento</span>
                <input
                  className="input"
                  type="date"
                  value={form.license_expiry_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      license_expiry_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Organismo emisor</span>
                <input
                  className="input"
                  value={form.license_issuer}
                  placeholder="Ej. Secretaría de Movilidad"
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      license_issuer: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Restricciones de la licencia</span>
                <input
                  className="input"
                  value={form.license_restrictions}
                  placeholder="Ej. Uso de gafas, horario diurno"
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      license_restrictions: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Archivo de la licencia (PDF o imagen · máx. 10 MB)</span>
                <input
                  className="input"
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={(event) =>
                    setLicenseFile(event.target.files?.[0] ?? null)
                  }
                />
                <span className="form-note">
                  {editing?.license_file_name
                    ? `Archivo actual: ${editing.license_file_name}. Subir otro lo reemplaza.`
                    : 'Adjunta el documento de la licencia para trazabilidad.'}
                </span>
              </label>
            </div>
          </fieldset>

          <fieldset className="pesv-fieldset" disabled={saving}>
            <legend>3. EMO, ARL y contacto de emergencia</legend>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Fecha del último EMO</span>
                <input
                  className="input"
                  type="date"
                  value={form.medical_exam_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      medical_exam_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Vencimiento del EMO</span>
                <input
                  className="input"
                  type="date"
                  value={form.medical_exam_expiry_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      medical_exam_expiry_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Concepto médico</span>
                <select
                  className="input"
                  value={form.medical_concept}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      medical_concept: event.target.value,
                    }))
                  }
                >
                  <option value="">Sin registrar</option>
                  <option value="apto">Apto</option>
                  <option value="apto_con_restricciones">
                    Apto con restricciones
                  </option>
                  <option value="aplazado">Aplazado</option>
                  <option value="no_apto">No apto</option>
                </select>
              </label>
              <label className="field">
                <span>Restricciones médicas / recomendaciones</span>
                <input
                  className="input"
                  value={form.medical_restrictions}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      medical_restrictions: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>ARL</span>
                <input
                  className="input"
                  value={form.arl_affiliation}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      arl_affiliation: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Contacto de emergencia</span>
                <input
                  className="input"
                  value={form.emergency_contact_name}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      emergency_contact_name: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Teléfono de emergencia</span>
                <input
                  className="input"
                  value={form.emergency_contact_phone}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      emergency_contact_phone: event.target.value,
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
                  ? 'Guardar conductor'
                  : 'Registrar conductor'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </div>
  );
}
