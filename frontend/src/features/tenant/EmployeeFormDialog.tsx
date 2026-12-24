import { useEffect, useState } from 'react';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import {
  useCreateEmployeeMutation,
  useGetEmployeesQuery,
  useGetJobProfilesQuery,
  useGetTenantSitesQuery,
  useGetAreasQuery,
  useGetPositionsQuery,
  useUpdateEmployeeMutation,
  type DocumentType,
  type EmploymentStatus,
  type TenantEmployee,
} from '../api/tenantApi';
import {
  documentTypeLabels,
  employmentStatusLabels,
} from './labels';

interface EmployeeFormDialogProps {
  open: boolean;
  employee: TenantEmployee | null;
  onClose: () => void;
  onSaved: () => void;
}

const DOCUMENT_TYPES: DocumentType[] = [
  'CC',
  'CE',
  'NIT',
  'PASSPORT',
  'OTHER',
];

const EMPLOYMENT_STATUSES: EmploymentStatus[] = [
  'active',
  'on_leave',
  'suspended',
  'inactive',
  'terminated',
];

interface FormState {
  site_id: string;
  first_name: string;
  last_name: string;
  document_type: DocumentType;
  document_number: string;
  email: string;
  phone: string;
  hire_date: string;
  area_id: string;
  position_id: string;
  job_profile_id: string;
  coordinator_employee_id: string;
  employment_status: EmploymentStatus;
}

function emptyForm(): FormState {
  return {
    site_id: '',
    first_name: '',
    last_name: '',
    document_type: 'CC',
    document_number: '',
    email: '',
    phone: '',
    hire_date: '',
    area_id: '',
    position_id: '',
    job_profile_id: '',
    coordinator_employee_id: '',
    employment_status: 'active',
  };
}

export function EmployeeFormDialog({
  open,
  employee,
  onClose,
  onSaved,
}: EmployeeFormDialogProps) {
  const { data: sitesData, isLoading: sitesLoading } = useGetTenantSitesQuery(
    undefined,
    { skip: !open },
  );
  const { data: profilesData } = useGetJobProfilesQuery(undefined, {
    skip: !open,
  });
  const { data: employeesData } = useGetEmployeesQuery(undefined, {
    skip: !open,
  });
  const { data: areasData } = useGetAreasQuery(undefined, { skip: !open });
  const { data: positionsData } = useGetPositionsQuery(undefined, {
    skip: !open,
  });

  const [createEmployee, { isLoading: creating }] =
    useCreateEmployeeMutation();
  const [updateEmployee, { isLoading: updating }] =
    useUpdateEmployeeMutation();

  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);

  const sites = sitesData?.items ?? [];
  const profiles = (profilesData ?? []).filter(
    (profile) => profile.is_active || profile.id === employee?.job_profile_id,
  );
  const coordinators = (employeesData?.items ?? []).filter(
    (candidate) =>
      candidate.id !== employee?.id &&
      candidate.employment_status !== 'terminated',
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (employee) {
      setForm({
        site_id: employee.site_id,
        first_name: employee.first_name,
        last_name: employee.last_name ?? '',
        document_type: employee.document_type,
        document_number: employee.document_number,
        email: employee.email ?? '',
        phone: employee.phone ?? '',
        hire_date: employee.hire_date ?? '',
        area_id: employee.area_id ?? '',
        position_id: employee.position_id ?? '',
        job_profile_id: employee.job_profile_id ?? '',
        coordinator_employee_id: employee.coordinator_employee_id ?? '',
        employment_status: employee.employment_status,
      });
    } else {
      const initial = emptyForm();
      if (sites.length === 1) initial.site_id = sites[0]!.id;
      setForm(initial);
    }
    // Solo se reinicia al abrir o cambiar de colaborador; las sedes pueden
    // llegar después y no deben borrar lo que el usuario ya escribió.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, employee]);

  useEffect(() => {
    if (!open || employee) return;
    const items = sitesData?.items ?? [];
    if (items.length !== 1) return;
    setForm((current) =>
      current.site_id ? current : { ...current, site_id: items[0]!.id },
    );
  }, [open, employee, sitesData]);

  const busy = creating || updating;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;

    if (!form.site_id) {
      setError('Selecciona la sede del colaborador.');
      return;
    }
    if (form.first_name.trim().length < 2) {
      setError('El nombre debe tener al menos 2 caracteres.');
      return;
    }
    if (form.document_number.trim().length < 3) {
      setError('El número de documento debe tener al menos 3 caracteres.');
      return;
    }

    setError(null);
    const basePayload = {
      site_id: form.site_id,
      first_name: form.first_name.trim(),
      document_type: form.document_type,
      document_number: form.document_number.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      hire_date: form.hire_date || null,
      area_id: form.area_id || null,
      position_id: form.position_id || null,
      job_profile_id: form.job_profile_id || null,
      coordinator_employee_id: form.coordinator_employee_id || null,
      employment_status: form.employment_status,
    };
    const lastName = form.last_name.trim();

    try {
      if (employee) {
        await updateEmployee({
          id: employee.id,
          body: { ...basePayload, last_name: lastName || null },
        }).unwrap();
      } else {
        await createEmployee({
          ...basePayload,
          last_name: lastName || undefined,
        }).unwrap();
      }
      onSaved();
      onClose();
    } catch (submitError) {
      setError(
        queryErrorMessage(
          submitError,
          employee
            ? 'No se pudo actualizar el colaborador.'
            : 'No se pudo crear el colaborador.',
        ),
      );
    }
  }

  const statusOptions: EmploymentStatus[] =
    employee?.employment_status === 'terminated'
      ? ['terminated']
      : EMPLOYMENT_STATUSES.filter((status) => status !== 'terminated');

  return (
    <FullScreenView
      open={open}
      title={employee ? 'Editar colaborador' : 'Nuevo colaborador'}
      eyebrow="Colaboradores"
      wide
      onClose={onClose}
    >
      <form className="form" onSubmit={handleSubmit}>
        {error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}

        {!sitesLoading && sites.length === 0 && (
          <div className="alert alert--warning" role="status">
            La empresa todavía no tiene sedes. Crea una sede antes de registrar
            colaboradores.
          </div>
        )}

        <fieldset className="form-section" disabled={busy}>
          <div className="form-section-heading">
            <h3>Identificación</h3>
            <p>
              Datos básicos del colaborador. El documento es único dentro de la
              empresa.
            </p>
          </div>

          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Nombres *</span>
              <input
                className="input"
                value={form.first_name}
                onChange={(event) => update('first_name', event.target.value)}
                maxLength={120}
                autoFocus
                required
              />
            </label>
            <label className="field">
              <span>Apellidos</span>
              <input
                className="input"
                value={form.last_name}
                onChange={(event) => update('last_name', event.target.value)}
                maxLength={120}
              />
            </label>
            <label className="field">
              <span>Tipo de documento *</span>
              <select
                className="input select"
                value={form.document_type}
                onChange={(event) =>
                  update('document_type', event.target.value as DocumentType)
                }
              >
                {DOCUMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {documentTypeLabels[type]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Número de documento *</span>
              <input
                className="input"
                value={form.document_number}
                onChange={(event) =>
                  update('document_number', event.target.value)
                }
                maxLength={40}
                required
              />
            </label>
            <label className="field">
              <span>Correo electrónico</span>
              <input
                className="input"
                type="email"
                value={form.email}
                onChange={(event) => update('email', event.target.value)}
                maxLength={255}
                placeholder="Para crear su cuenta de acceso"
              />
            </label>
            <label className="field">
              <span>Teléfono</span>
              <input
                className="input"
                value={form.phone}
                onChange={(event) => update('phone', event.target.value)}
                maxLength={40}
              />
            </label>
          </div>
        </fieldset>

        <fieldset className="form-section" disabled={busy}>
          <div className="form-section-heading">
            <h3>Vinculación laboral</h3>
            <p>
              La sede determina el alcance de acceso. El perfil de cargo activa
              los requisitos documentales.
            </p>
          </div>

          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Sede *</span>
              <select
                className="input select"
                value={form.site_id}
                onChange={(event) => update('site_id', event.target.value)}
                required
              >
                <option value="">
                  {sitesLoading ? 'Cargando sedes…' : 'Selecciona una sede'}
                </option>
                {sites.map((site) => (
                  <option key={site.id} value={site.id}>
                    {site.name} ({site.code})
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Área</span>
              <select
                className="input select"
                value={form.area_id}
                onChange={(event) => update('area_id', event.target.value)}
              >
                <option value="">Sin área asignada</option>
                {(areasData?.items ?? []).map((area) => (
                  <option key={area.id} value={area.id}>{area.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Cargo</span>
              <select
                className="input select"
                value={form.position_id}
                onChange={(event) => update('position_id', event.target.value)}
              >
                <option value="">Sin cargo asignado</option>
                {(positionsData?.items ?? []).map((position) => (
                  <option key={position.id} value={position.id}>{position.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Fecha de ingreso</span>
              <input
                className="input"
                type="date"
                value={form.hire_date}
                onChange={(event) => update('hire_date', event.target.value)}
              />
            </label>
            <label className="field">
              <span>Perfil de cargo</span>
              <select
                className="input select"
                value={form.job_profile_id}
                onChange={(event) =>
                  update('job_profile_id', event.target.value)
                }
              >
                <option value="">Sin perfil asignado</option>
                {profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.name}
                  </option>
                ))}
              </select>
              <span className="field-hint">
                Al asignarlo, el colaborador verá los requisitos en Mi perfil.
              </span>
            </label>
            <label className="field">
              <span>Coordinador</span>
              <select
                className="input select"
                value={form.coordinator_employee_id}
                onChange={(event) =>
                  update('coordinator_employee_id', event.target.value)
                }
              >
                <option value="">Sin coordinador</option>
                {coordinators.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.first_name} {candidate.last_name ?? ''} —{' '}
                    {candidate.site_name}
                  </option>
                ))}
              </select>
              <span className="field-hint">
                Recibirá las alertas de novedades y podrá aprobarlas o
                rechazarlas.
              </span>
            </label>
            <label className="field field--span-2">
              <span>Estado laboral</span>
              <select
                className="input select"
                value={form.employment_status}
                disabled={employee?.employment_status === 'terminated'}
                onChange={(event) =>
                  update(
                    'employment_status',
                    event.target.value as EmploymentStatus,
                  )
                }
              >
                {statusOptions.map((status) => (
                  <option key={status} value={status}>
                    {employmentStatusLabels[status]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>

        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={busy || sites.length === 0}
          >
            {busy
              ? 'Guardando…'
              : employee
                ? 'Guardar cambios'
                : 'Crear colaborador'}
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
            disabled={busy}
          >
            Cancelar
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
