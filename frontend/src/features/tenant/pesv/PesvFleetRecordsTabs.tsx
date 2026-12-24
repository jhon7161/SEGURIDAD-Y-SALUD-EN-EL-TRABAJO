import { useEffect, useMemo, useState } from 'react';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import { confirmAction } from '../../../lib/confirm';
import {
  useCreatePesvInspectionMutation,
  useCreatePesvMaintenanceMutation,
  useCreatePesvVehicleDocumentMutation,
  useDeletePesvInspectionMutation,
  useDeletePesvMaintenanceMutation,
  useDeletePesvVehicleDocumentMutation,
  useGetPesvDriversQuery,
  useGetPesvInspectionsQuery,
  useGetPesvMaintenanceQuery,
  useGetPesvVehiclesQuery,
  useGetPesvVehicleDocumentsQuery,
  useUpdatePesvInspectionMutation,
  useUpdatePesvMaintenanceMutation,
  useUpdatePesvVehicleDocumentMutation,
  type PesvInspection,
  type PesvMaintenance,
  type PesvVehicleDocument,
} from '../../api/tenantApi';
import { OpenFileButton } from '../OpenFileButton';
import { PesvEmpty, PesvLoading, PesvQueryError, PesvReadOnlyNote } from './pesvShared';
import {
  DOCUMENT_TYPE_LABELS,
  EXPIRY_STATUS_LABELS,
  INSPECTION_RESULT_LABELS,
  INSPECTION_TYPE_LABELS,
  MAINTENANCE_TYPE_LABELS,
  daysText,
  formatCurrency,
  formatDateShort,
  statusBadgeClass,
  todayIso,
  usePesvUpload,
} from './pesvUi';

function nullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/* Documentos vehiculares --------------------------------------------------- */

interface DocumentForm {
  vehicle_id: string;
  document_type: PesvVehicleDocument['document_type'];
  policy_number: string;
  issuer_name: string;
  coverage: string;
  start_date: string;
  expiry_date: string;
  notes: string;
}

function emptyDocumentForm(): DocumentForm {
  return {
    vehicle_id: '',
    document_type: 'soat',
    policy_number: '',
    issuer_name: '',
    coverage: '',
    start_date: '',
    expiry_date: '',
    notes: '',
  };
}

function documentToForm(doc: PesvVehicleDocument): DocumentForm {
  return {
    vehicle_id: doc.vehicle_id,
    document_type: doc.document_type,
    policy_number: doc.policy_number ?? '',
    issuer_name: doc.issuer_name ?? '',
    coverage: doc.coverage ?? '',
    start_date: doc.start_date ?? '',
    expiry_date: doc.expiry_date,
    notes: doc.notes ?? '',
  };
}

export function PesvDocumentsTab({ canManage }: { canManage: boolean }) {
  const docsQuery = useGetPesvVehicleDocumentsQuery();
  const vehiclesQuery = useGetPesvVehiclesQuery();
  const [createDoc, createState] = useCreatePesvVehicleDocumentMutation();
  const [updateDoc, updateState] = useUpdatePesvVehicleDocumentMutation();
  const [deleteDoc, deleteState] = useDeletePesvVehicleDocumentMutation();
  const uploadFile = usePesvUpload();

  const [vehicleFilter, setVehicleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PesvVehicleDocument | null>(null);
  const [form, setForm] = useState<DocumentForm>(emptyDocumentForm);
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const vehicles = vehiclesQuery.data?.items ?? [];

  useEffect(() => {
    setNotice(null);
    setError(null);
  }, [docsQuery.data]);

  const documents = useMemo(() => {
    const list = docsQuery.data?.items ?? [];
    return list.filter((doc) => {
      if (vehicleFilter && doc.vehicle_id !== vehicleFilter) return false;
      if (statusFilter && doc.status !== statusFilter) return false;
      return true;
    });
  }, [docsQuery.data?.items, vehicleFilter, statusFilter]);

  function openCreate() {
    setEditing(null);
    setForm(emptyDocumentForm());
    setFile(null);
    setFormError(null);
    setOpen(true);
  }

  function openEdit(doc: PesvVehicleDocument) {
    setEditing(doc);
    setForm(documentToForm(doc));
    setFile(null);
    setFormError(null);
    setOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!form.vehicle_id) {
      setFormError('Selecciona el vehículo al que pertenece el documento.');
      return;
    }
    if (!form.expiry_date) {
      setFormError('Registra la fecha de vencimiento del documento.');
      return;
    }
    try {
      let filePath = editing?.file_path ?? null;
      let fileName = editing?.file_name ?? null;
      if (file) {
        const uploaded = await uploadFile(file);
        filePath = uploaded.path;
        fileName = uploaded.name;
      }
      const payload = {
        vehicle_id: form.vehicle_id,
        document_type: form.document_type,
        policy_number: nullable(form.policy_number),
        issuer_name: nullable(form.issuer_name),
        coverage: nullable(form.coverage),
        start_date: form.start_date || null,
        expiry_date: form.expiry_date,
        file_path: filePath,
        file_name: fileName,
        notes: nullable(form.notes),
      };
      if (editing) {
        await updateDoc({ id: editing.id, body: payload }).unwrap();
        setNotice('Documento vehicular actualizado.');
      } else {
        await createDoc(payload).unwrap();
        setNotice('Documento vehicular registrado.');
      }
      setOpen(false);
      setEditing(null);
    } catch (submitError) {
      setFormError(
        queryErrorMessage(submitError, 'No se pudo guardar el documento.'),
      );
    }
  }

  async function handleDelete(doc: PesvVehicleDocument) {
    if (
      !(await confirmAction(
        `¿Eliminar el documento ${DOCUMENT_TYPE_LABELS[doc.document_type] ?? doc.document_type} del vehículo ${doc.vehicle_plate ?? ''}?`,
      ))
    ) {
      return;
    }
    setError(null);
    try {
      await deleteDoc(doc.id).unwrap();
      setNotice('Documento vehicular eliminado.');
    } catch (deleteError) {
      setError(
        queryErrorMessage(deleteError, 'No se pudo eliminar el documento.'),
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
      <PesvReadOnlyNote canManage={canManage} resource="los documentos vehiculares" />

      <section className="panel compliance-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Documentos vehiculares</span>
            <h2>SOAT, tecnomecánica y seguros</h2>
            <p>
              Controla pólizas, vigencias y soportes de la flota. Los documentos
              vencidos o por vencer en los próximos 30 días generan alertas.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
            >
              Nuevo documento
            </button>
          )}
        </div>

        <div className="pesv-toolbar">
          <label className="field field--compact">
            <span>Vehículo</span>
            <select
              className="input"
              value={vehicleFilter}
              onChange={(event) => setVehicleFilter(event.target.value)}
            >
              <option value="">Todos los vehículos</option>
              {vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.plate}
                </option>
              ))}
            </select>
          </label>
          <label className="field field--compact">
            <span>Estado</span>
            <select
              className="input"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Todos</option>
              <option value="expired">Vencidos</option>
              <option value="warning">Por vencer</option>
              <option value="valid">Vigentes</option>
            </select>
          </label>
          <span className="count-pill">
            {documents.length} documentos
          </span>
        </div>

        {docsQuery.isLoading ? (
          <PesvLoading label="Cargando documentos…" />
        ) : docsQuery.isError ? (
          <PesvQueryError
            error={docsQuery.error}
            title="No se pudieron cargar los documentos"
            onRetry={() => void docsQuery.refetch()}
          />
        ) : documents.length === 0 ? (
          <PesvEmpty title="Sin documentos">
            Registra SOAT, revisión técnico-mecánica, seguros y permisos de cada
            vehículo para controlar su vigencia.
          </PesvEmpty>
        ) : (
          <div className="table-wrap">
            <table className="data-table compliance-table pesv-table">
              <thead>
                <tr>
                  <th>Vehículo</th>
                  <th>Documento</th>
                  <th>Póliza / emisor</th>
                  <th>Vigencia</th>
                  <th>Estado</th>
                  <th>Soporte</th>
                  {canManage && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => (
                  <tr key={doc.id}>
                    <td>
                      <div className="table-primary">
                        {doc.vehicle_plate ?? 'Vehículo'}
                      </div>
                      <div className="table-secondary">
                        {[doc.vehicle_type, doc.brand, doc.model]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge--none">
                        {DOCUMENT_TYPE_LABELS[doc.document_type] ??
                          doc.document_type}
                      </span>
                    </td>
                    <td>
                      <div>{doc.policy_number ?? 'Sin póliza'}</div>
                      <div className="table-secondary">
                        {doc.issuer_name ?? 'Sin emisor'}
                      </div>
                      {doc.coverage && (
                        <div className="table-secondary">{doc.coverage}</div>
                      )}
                    </td>
                    <td>
                      <div>
                        {formatDateShort(doc.start_date)} →{' '}
                        {formatDateShort(doc.expiry_date)}
                      </div>
                      <div className="table-secondary">
                        {daysText(doc.days_remaining)}
                      </div>
                    </td>
                    <td>
                      <span className={statusBadgeClass(doc.status)}>
                        {EXPIRY_STATUS_LABELS[doc.status] ?? doc.status}
                      </span>
                    </td>
                    <td>
                      {doc.file_path ? (
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={doc.file_path}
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
                            onClick={() => openEdit(doc)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => void handleDelete(doc)}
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
        title={editing ? 'Editar documento vehicular' : 'Nuevo documento vehicular'}
        eyebrow="PESV · Documentos"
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
            <legend>Documento y vigencia</legend>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Vehículo *</span>
                <select
                  className="input"
                  value={form.vehicle_id}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, vehicle_id: event.target.value }))
                  }
                >
                  <option value="">Selecciona un vehículo</option>
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.plate} · {vehicle.vehicle_type}
                      {vehicle.brand ? ` · ${vehicle.brand}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Tipo de documento</span>
                <select
                  className="input"
                  value={form.document_type}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      document_type: event.target
                        .value as DocumentForm['document_type'],
                    }))
                  }
                >
                  {Object.entries(DOCUMENT_TYPE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Número de póliza</span>
                <input
                  className="input"
                  value={form.policy_number}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      policy_number: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Emisor / aseguradora</span>
                <input
                  className="input"
                  value={form.issuer_name}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      issuer_name: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Fecha de inicio</span>
                <input
                  className="input"
                  type="date"
                  value={form.start_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      start_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Fecha de vencimiento *</span>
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
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Cobertura</span>
                <input
                  className="input"
                  value={form.coverage}
                  placeholder="Ej. Responsabilidad civil, daños a terceros"
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, coverage: event.target.value }))
                  }
                />
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Archivo del documento (PDF o imagen · máx. 10 MB)</span>
                <input
                  className="input"
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
                <span className="form-note">
                  {editing?.file_name
                    ? `Archivo actual: ${editing.file_name}. Subir otro lo reemplaza.`
                    : 'Adjunta la póliza o soporte escaneado.'}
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
                  ? 'Guardar documento'
                  : 'Registrar documento'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </div>
  );
}

/* Mantenimientos ----------------------------------------------------------- */

interface MaintenanceForm {
  vehicle_id: string;
  maintenance_type: PesvMaintenance['maintenance_type'];
  performed_date: string;
  odometer_km: string;
  next_date: string;
  next_odometer_km: string;
  workshop: string;
  cost_cop: string;
  findings: string;
  actions: string;
}

function emptyMaintenanceForm(): MaintenanceForm {
  return {
    vehicle_id: '',
    maintenance_type: 'preventivo',
    performed_date: todayIso(),
    odometer_km: '',
    next_date: '',
    next_odometer_km: '',
    workshop: '',
    cost_cop: '0',
    findings: '',
    actions: '',
  };
}

function maintenanceToForm(item: PesvMaintenance): MaintenanceForm {
  return {
    vehicle_id: item.vehicle_id,
    maintenance_type: item.maintenance_type,
    performed_date: item.performed_date,
    odometer_km: item.odometer_km !== null ? String(item.odometer_km) : '',
    next_date: item.next_date ?? '',
    next_odometer_km:
      item.next_odometer_km !== null ? String(item.next_odometer_km) : '',
    workshop: item.workshop ?? '',
    cost_cop: String(item.cost_cop ?? 0),
    findings: item.findings ?? '',
    actions: item.actions ?? '',
  };
}

export function PesvMaintenanceTab({ canManage }: { canManage: boolean }) {
  const maintenanceQuery = useGetPesvMaintenanceQuery();
  const vehiclesQuery = useGetPesvVehiclesQuery();
  const [createMaintenance, createState] = useCreatePesvMaintenanceMutation();
  const [updateMaintenance, updateState] = useUpdatePesvMaintenanceMutation();
  const [deleteMaintenance, deleteState] = useDeletePesvMaintenanceMutation();
  const uploadFile = usePesvUpload();

  const [vehicleFilter, setVehicleFilter] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PesvMaintenance | null>(null);
  const [form, setForm] = useState<MaintenanceForm>(emptyMaintenanceForm);
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const vehicles = vehiclesQuery.data?.items ?? [];

  useEffect(() => {
    setNotice(null);
    setError(null);
  }, [maintenanceQuery.data]);

  const items = useMemo(() => {
    const list = maintenanceQuery.data?.items ?? [];
    return vehicleFilter
      ? list.filter((item) => item.vehicle_id === vehicleFilter)
      : list;
  }, [maintenanceQuery.data?.items, vehicleFilter]);

  function openCreate() {
    setEditing(null);
    setForm(emptyMaintenanceForm());
    setFile(null);
    setFormError(null);
    setOpen(true);
  }

  function openEdit(item: PesvMaintenance) {
    setEditing(item);
    setForm(maintenanceToForm(item));
    setFile(null);
    setFormError(null);
    setOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!form.vehicle_id) {
      setFormError('Selecciona el vehículo mantenido.');
      return;
    }
    if (!form.performed_date) {
      setFormError('Indica la fecha en que se realizó el mantenimiento.');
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
        vehicle_id: form.vehicle_id,
        maintenance_type: form.maintenance_type,
        performed_date: form.performed_date,
        odometer_km:
          form.odometer_km === '' ? null : Math.max(0, Number(form.odometer_km) || 0),
        next_date: form.next_date || null,
        next_odometer_km:
          form.next_odometer_km === ''
            ? null
            : Math.max(0, Number(form.next_odometer_km) || 0),
        workshop: nullable(form.workshop),
        cost_cop: Math.max(0, Number(form.cost_cop) || 0),
        findings: nullable(form.findings),
        actions: nullable(form.actions),
        evidence_path: evidencePath,
        evidence_name: evidenceName,
      };
      if (editing) {
        await updateMaintenance({ id: editing.id, body: payload }).unwrap();
        setNotice('Mantenimiento actualizado.');
      } else {
        await createMaintenance(payload).unwrap();
        setNotice('Mantenimiento registrado.');
      }
      setOpen(false);
      setEditing(null);
    } catch (submitError) {
      setFormError(
        queryErrorMessage(submitError, 'No se pudo guardar el mantenimiento.'),
      );
    }
  }

  async function handleDelete(item: PesvMaintenance) {
    if (
      !(await confirmAction(
        `¿Eliminar el mantenimiento del vehículo ${item.vehicle_plate ?? ''} del ${formatDateShort(item.performed_date)}?`,
      ))
    ) {
      return;
    }
    setError(null);
    try {
      await deleteMaintenance(item.id).unwrap();
      setNotice('Mantenimiento eliminado.');
    } catch (deleteError) {
      setError(
        queryErrorMessage(deleteError, 'No se pudo eliminar el mantenimiento.'),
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
      <PesvReadOnlyNote canManage={canManage} resource="los mantenimientos" />

      <section className="panel compliance-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Mantenimiento vehicular</span>
            <h2>Preventivos, correctivos e inspecciones</h2>
            <p>
              Programa y documenta los servicios de la flota. Las alertas
              consideran la fecha y el kilometraje próximo de cada vehículo.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
            >
              Nuevo mantenimiento
            </button>
          )}
        </div>

        <div className="pesv-toolbar">
          <label className="field field--compact">
            <span>Vehículo</span>
            <select
              className="input"
              value={vehicleFilter}
              onChange={(event) => setVehicleFilter(event.target.value)}
            >
              <option value="">Todos los vehículos</option>
              {vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.plate}
                </option>
              ))}
            </select>
          </label>
          <span className="count-pill">{items.length} mantenimientos</span>
        </div>

        {maintenanceQuery.isLoading ? (
          <PesvLoading label="Cargando mantenimientos…" />
        ) : maintenanceQuery.isError ? (
          <PesvQueryError
            error={maintenanceQuery.error}
            title="No se pudieron cargar los mantenimientos"
            onRetry={() => void maintenanceQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <PesvEmpty title="Sin mantenimientos">
            Registra los servicios preventivos y correctivos para programar el
            próximo mantenimiento por fecha o kilometraje.
          </PesvEmpty>
        ) : (
          <div className="table-wrap">
            <table className="data-table compliance-table pesv-table">
              <thead>
                <tr>
                  <th>Vehículo</th>
                  <th>Tipo</th>
                  <th>Realizado</th>
                  <th>Próximo servicio</th>
                  <th>Taller / costo</th>
                  <th>Hallazgos y acciones</th>
                  <th>Evidencia</th>
                  {canManage && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="table-primary">
                        {item.vehicle_plate ?? 'Vehículo'}
                      </div>
                      <div className="table-secondary">
                        {[item.vehicle_type, item.brand, item.model]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge--none">
                        {MAINTENANCE_TYPE_LABELS[item.maintenance_type] ??
                          item.maintenance_type}
                      </span>
                    </td>
                    <td>
                      <div>{formatDateShort(item.performed_date)}</div>
                      <div className="table-secondary">
                        {item.odometer_km !== null
                          ? `${Number(item.odometer_km).toLocaleString('es-CO')} km`
                          : 'Sin kilometraje'}
                      </div>
                    </td>
                    <td>
                      {item.next_date || item.next_odometer_km !== null ? (
                        <>
                          {item.next_date && (
                            <div>
                              {formatDateShort(item.next_date)}{' '}
                              <span
                                className={statusBadgeClass(item.next_status)}
                              >
                                {EXPIRY_STATUS_LABELS[item.next_status] ??
                                  item.next_status}
                              </span>
                            </div>
                          )}
                          {item.next_date && (
                            <div className="table-secondary">
                              {daysText(item.next_days_remaining)}
                            </div>
                          )}
                          {item.next_odometer_km !== null && (
                            <div className="table-secondary">
                              A los{' '}
                              {Number(item.next_odometer_km).toLocaleString(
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
                    <td>
                      <div>{item.workshop ?? 'Sin taller'}</div>
                      <div className="table-secondary">
                        {formatCurrency(item.cost_cop)}
                      </div>
                    </td>
                    <td>
                      <div className="table-secondary">
                        {item.findings ?? 'Sin hallazgos'}
                      </div>
                      {item.actions && (
                        <div className="table-secondary">{item.actions}</div>
                      )}
                    </td>
                    <td>
                      {item.evidence_path ? (
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={item.evidence_path}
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
                            onClick={() => openEdit(item)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => void handleDelete(item)}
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
        title={editing ? 'Editar mantenimiento' : 'Nuevo mantenimiento'}
        eyebrow="PESV · Mantenimiento"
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
            <legend>Servicio realizado y próxima programación</legend>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Vehículo *</span>
                <select
                  className="input"
                  value={form.vehicle_id}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, vehicle_id: event.target.value }))
                  }
                >
                  <option value="">Selecciona un vehículo</option>
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.plate} · {vehicle.vehicle_type}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Tipo de mantenimiento</span>
                <select
                  className="input"
                  value={form.maintenance_type}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      maintenance_type: event.target
                        .value as MaintenanceForm['maintenance_type'],
                    }))
                  }
                >
                  {Object.entries(MAINTENANCE_TYPE_LABELS).map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label className="field">
                <span>Fecha de realización *</span>
                <input
                  className="input"
                  type="date"
                  value={form.performed_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      performed_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Kilometraje al servicio (km)</span>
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
                <span>Próximo mantenimiento (fecha)</span>
                <input
                  className="input"
                  type="date"
                  value={form.next_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      next_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Próximo mantenimiento (kilometraje)</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={form.next_odometer_km}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      next_odometer_km: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Taller</span>
                <input
                  className="input"
                  value={form.workshop}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, workshop: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Costo (COP)</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={form.cost_cop}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, cost_cop: event.target.value }))
                  }
                />
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Hallazgos</span>
                <textarea
                  className="input"
                  rows={2}
                  value={form.findings}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, findings: event.target.value }))
                  }
                />
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Acciones realizadas</span>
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
                    : 'Adjunta la orden de trabajo, factura o certificado del servicio.'}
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
                  ? 'Guardar mantenimiento'
                  : 'Registrar mantenimiento'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </div>
  );
}

/* Inspecciones -------------------------------------------------------------- */

interface InspectionForm {
  vehicle_id: string;
  driver_id: string;
  inspection_date: string;
  inspection_type: PesvInspection['inspection_type'];
  result: PesvInspection['result'];
  odometer_km: string;
  findings: string;
  actions: string;
  inspected_by: string;
}

function emptyInspectionForm(): InspectionForm {
  return {
    vehicle_id: '',
    driver_id: '',
    inspection_date: todayIso(),
    inspection_type: 'preoperacional',
    result: 'approved',
    odometer_km: '',
    findings: '',
    actions: '',
    inspected_by: '',
  };
}

function inspectionToForm(item: PesvInspection): InspectionForm {
  return {
    vehicle_id: item.vehicle_id,
    driver_id: item.driver_id ?? '',
    inspection_date: item.inspection_date,
    inspection_type: item.inspection_type,
    result: item.result,
    odometer_km: item.odometer_km !== null ? String(item.odometer_km) : '',
    findings: item.findings ?? '',
    actions: item.actions ?? '',
    inspected_by: item.inspected_by ?? '',
  };
}

export function PesvInspectionsTab({ canManage }: { canManage: boolean }) {
  const inspectionsQuery = useGetPesvInspectionsQuery();
  const vehiclesQuery = useGetPesvVehiclesQuery();
  const driversQuery = useGetPesvDriversQuery();
  const [createInspection, createState] = useCreatePesvInspectionMutation();
  const [updateInspection, updateState] = useUpdatePesvInspectionMutation();
  const [deleteInspection, deleteState] = useDeletePesvInspectionMutation();
  const uploadFile = usePesvUpload();

  const [resultFilter, setResultFilter] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PesvInspection | null>(null);
  const [form, setForm] = useState<InspectionForm>(emptyInspectionForm);
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const vehicles = vehiclesQuery.data?.items ?? [];
  const drivers = driversQuery.data?.items ?? [];

  useEffect(() => {
    setNotice(null);
    setError(null);
  }, [inspectionsQuery.data]);

  const items = useMemo(() => {
    const list = inspectionsQuery.data?.items ?? [];
    return resultFilter
      ? list.filter((item) => item.result === resultFilter)
      : list;
  }, [inspectionsQuery.data?.items, resultFilter]);

  function openCreate() {
    setEditing(null);
    setForm(emptyInspectionForm());
    setFile(null);
    setFormError(null);
    setOpen(true);
  }

  function openEdit(item: PesvInspection) {
    setEditing(item);
    setForm(inspectionToForm(item));
    setFile(null);
    setFormError(null);
    setOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!form.vehicle_id) {
      setFormError('Selecciona el vehículo inspeccionado.');
      return;
    }
    if (!form.inspection_date) {
      setFormError('Indica la fecha de la inspección.');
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
        vehicle_id: form.vehicle_id,
        driver_id: form.driver_id || null,
        inspection_date: form.inspection_date,
        inspection_type: form.inspection_type,
        result: form.result,
        odometer_km:
          form.odometer_km === '' ? null : Math.max(0, Number(form.odometer_km) || 0),
        findings: nullable(form.findings),
        actions: nullable(form.actions),
        inspected_by: nullable(form.inspected_by),
        evidence_path: evidencePath,
        evidence_name: evidenceName,
      };
      if (editing) {
        await updateInspection({ id: editing.id, body: payload }).unwrap();
        setNotice('Inspección actualizada.');
      } else {
        await createInspection(payload).unwrap();
        setNotice('Inspección registrada.');
      }
      setOpen(false);
      setEditing(null);
    } catch (submitError) {
      setFormError(
        queryErrorMessage(submitError, 'No se pudo guardar la inspección.'),
      );
    }
  }

  async function handleDelete(item: PesvInspection) {
    if (
      !(await confirmAction(
        `¿Eliminar la inspección del vehículo ${item.vehicle_plate ?? ''} del ${formatDateShort(item.inspection_date)}?`,
      ))
    ) {
      return;
    }
    setError(null);
    try {
      await deleteInspection(item.id).unwrap();
      setNotice('Inspección eliminada.');
    } catch (deleteError) {
      setError(
        queryErrorMessage(deleteError, 'No se pudo eliminar la inspección.'),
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
      <PesvReadOnlyNote canManage={canManage} resource="las inspecciones vehiculares" />

      <section className="panel compliance-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Inspecciones</span>
            <h2>Preoperacionales y periódicas</h2>
            <p>
              Registra las inspecciones realizadas a los vehículos, sus
              hallazgos, acciones y evidencias. Los resultados con novedades
              quedan trazados para seguimiento.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
            >
              Nueva inspección
            </button>
          )}
        </div>

        <div className="pesv-toolbar">
          <label className="field field--compact">
            <span>Resultado</span>
            <select
              className="input"
              value={resultFilter}
              onChange={(event) => setResultFilter(event.target.value)}
            >
              <option value="">Todos</option>
              {Object.entries(INSPECTION_RESULT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <span className="count-pill">{items.length} inspecciones</span>
        </div>

        {inspectionsQuery.isLoading ? (
          <PesvLoading label="Cargando inspecciones…" />
        ) : inspectionsQuery.isError ? (
          <PesvQueryError
            error={inspectionsQuery.error}
            title="No se pudieron cargar las inspecciones"
            onRetry={() => void inspectionsQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <PesvEmpty title="Sin inspecciones">
            Programa y registra las inspecciones preoperacionales y periódicas de
            la flota.
          </PesvEmpty>
        ) : (
          <div className="table-wrap">
            <table className="data-table compliance-table pesv-table">
              <thead>
                <tr>
                  <th>Vehículo</th>
                  <th>Fecha / tipo</th>
                  <th>Resultado</th>
                  <th>Conductor</th>
                  <th>Hallazgos y acciones</th>
                  <th>Evidencia</th>
                  {canManage && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="table-primary">
                        {item.vehicle_plate ?? 'Vehículo'}
                      </div>
                      <div className="table-secondary">
                        {item.vehicle_type ?? ''}
                      </div>
                      {item.odometer_km !== null && (
                        <div className="table-secondary">
                          {Number(item.odometer_km).toLocaleString('es-CO')} km
                        </div>
                      )}
                    </td>
                    <td>
                      <div>{formatDateShort(item.inspection_date)}</div>
                      <div className="table-secondary">
                        {INSPECTION_TYPE_LABELS[item.inspection_type] ??
                          item.inspection_type}
                      </div>
                    </td>
                    <td>
                      <span className={statusBadgeClass(item.result)}>
                        {INSPECTION_RESULT_LABELS[item.result] ?? item.result}
                      </span>
                      {item.inspected_by && (
                        <div className="table-secondary">
                          Inspeccionó: {item.inspected_by}
                        </div>
                      )}
                    </td>
                    <td>{item.driver_name ?? 'Sin registrar'}</td>
                    <td>
                      <div className="table-secondary">
                        {item.findings ?? 'Sin hallazgos'}
                      </div>
                      {item.actions && (
                        <div className="table-secondary">{item.actions}</div>
                      )}
                    </td>
                    <td>
                      {item.evidence_path ? (
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={item.evidence_path}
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
                            onClick={() => openEdit(item)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => void handleDelete(item)}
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
        title={editing ? 'Editar inspección' : 'Nueva inspección'}
        eyebrow="PESV · Inspecciones"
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
            <legend>Datos de la inspección</legend>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Vehículo *</span>
                <select
                  className="input"
                  value={form.vehicle_id}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, vehicle_id: event.target.value }))
                  }
                >
                  <option value="">Selecciona un vehículo</option>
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
                    setForm((prev) => ({ ...prev, driver_id: event.target.value }))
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
                <span>Fecha *</span>
                <input
                  className="input"
                  type="date"
                  value={form.inspection_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      inspection_date: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Tipo de inspección</span>
                <select
                  className="input"
                  value={form.inspection_type}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      inspection_type: event.target
                        .value as InspectionForm['inspection_type'],
                    }))
                  }
                >
                  {Object.entries(INSPECTION_TYPE_LABELS).map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label className="field">
                <span>Resultado</span>
                <select
                  className="input"
                  value={form.result}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      result: event.target.value as InspectionForm['result'],
                    }))
                  }
                >
                  {Object.entries(INSPECTION_RESULT_LABELS).map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label className="field">
                <span>Kilometraje (km)</span>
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
                <span>Inspeccionado por</span>
                <input
                  className="input"
                  value={form.inspected_by}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      inspected_by: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Hallazgos</span>
                <textarea
                  className="input"
                  rows={2}
                  value={form.findings}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, findings: event.target.value }))
                  }
                />
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Acciones correctivas</span>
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
                    : 'Adjunta el formato de inspección firmado o fotografías.'}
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
                  ? 'Guardar inspección'
                  : 'Registrar inspección'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </div>
  );
}
