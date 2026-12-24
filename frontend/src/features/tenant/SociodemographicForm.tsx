import { useEffect, useMemo, useState } from 'react';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import {
  useUpdateEmployeeSociodemographicMutation,
  useUpdateMySociodemographicMutation,
  type SociodemographicField,
  type SociodemographicProfile,
} from '../api/tenantApi';
import {
  LABOR_PROTECTION_FIELD_CODES,
  isQuestionnaireYes,
  normalizeQuestionnaireKey,
} from './sociodemographicProtection';

interface SociodemographicFormProps {
  employeeId?: string;
  profile: SociodemographicProfile;
  fields: SociodemographicField[];
  canEdit: boolean;
  onSaved?: (profile: SociodemographicProfile) => void;
  onError?: (message: string) => void;
}

interface CoreForm {
  birth_date: string;
  gender: '' | 'M' | 'F' | 'OTHER' | 'UNSPECIFIED';
  phone: string;
  home_address: string;
  city: string;
  department: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
}

interface SizeForm {
  shirt_size: string;
  pants_size: string;
  boot_size: string;
}

export function SociodemographicForm({
  employeeId,
  profile,
  fields,
  canEdit,
  onSaved,
  onError,
}: SociodemographicFormProps) {
  const [core, setCore] = useState<CoreForm>({
    birth_date: '',
    gender: '',
    phone: '',
    home_address: '',
    city: '',
    department: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
  });
  const [data, setData] = useState<Record<string, unknown>>({});
  const [sizes, setSizes] = useState<SizeForm>({
    shirt_size: '',
    pants_size: '',
    boot_size: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [updateMy, { isLoading: savingMy }] =
    useUpdateMySociodemographicMutation();
  const [updateEmployee, { isLoading: savingEmployee }] =
    useUpdateEmployeeSociodemographicMutation();
  const saving = savingMy || savingEmployee;

  useEffect(() => {
    setCore({
      birth_date: profile.birth_date ?? '',
      gender: profile.gender ?? '',
      phone: profile.phone ?? '',
      home_address: profile.home_address ?? '',
      city: profile.city ?? '',
      department: profile.department ?? '',
      emergency_contact_name: profile.emergency_contact_name ?? '',
      emergency_contact_phone: profile.emergency_contact_phone ?? '',
    });
    setData(profile.data ?? {});
    setSizes({
      shirt_size: profile.shirt_size ?? '',
      pants_size: profile.pants_size ?? '',
      boot_size: profile.boot_size ?? '',
    });
  }, [profile]);

  const activeFields = useMemo(
    () => fields.filter((field) => field.is_active),
    [fields],
  );
  const demographicFields = useMemo(
    () =>
      activeFields.filter(
        (field) => !LABOR_PROTECTION_FIELD_CODES.has(field.code),
      ),
    [activeFields],
  );
  const protectionFields = useMemo(
    () =>
      activeFields.filter((field) =>
        LABOR_PROTECTION_FIELD_CODES.has(field.code),
      ),
    [activeFields],
  );

  function reportError(message: string) {
    setError(message);
    onError?.(message);
  }

  function validateField(field: SociodemographicField, value: unknown): unknown {
    if (value === '' || value === null || value === undefined) return null;
    if (field.field_type === 'number') {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : null;
    }
    if (field.field_type === 'boolean') {
      return Boolean(value);
    }
    return value;
  }

  function shouldShowField(field: SociodemographicField): boolean {
    if (field.code === 'pregnancy_due_date') {
      return (
        isQuestionnaireYes(data.pregnancy) ||
        isQuestionnaireYes(data.breastfeeding) ||
        Boolean(data.pregnancy_due_date)
      );
    }
    if (field.code === 'pension_expected_date') {
      return (
        isQuestionnaireYes(data.prepensionado) ||
        Boolean(data.pension_expected_date)
      );
    }
    if (field.code === 'disability_type') {
      return (
        isQuestionnaireYes(data.disability) ||
        normalizeQuestionnaireKey(data.vulnerability_group) ===
          'discapacidad' ||
        Boolean(data.disability_type)
      );
    }
    return true;
  }

  function renderField(field: SociodemographicField) {
    if (!shouldShowField(field)) return null;
    const value = data[field.code];
    if (field.field_type === 'boolean') {
      return (
        <label key={field.id} className="field field--checkbox">
          <span>
            {field.label}
            {field.is_required ? ' *' : ''}
          </span>
          <input
            type="checkbox"
            checked={isQuestionnaireYes(value)}
            disabled={!canEdit}
            onChange={(event) =>
              setData((prev) => ({
                ...prev,
                [field.code]: event.target.checked,
              }))
            }
          />
          {field.help_text && (
            <span className="form-note">{field.help_text}</span>
          )}
        </label>
      );
    }
    if (field.field_type === 'select') {
      return (
        <label key={field.id} className="field">
          <span>
            {field.label}
            {field.is_required ? ' *' : ''}
          </span>
          <select
            className="input"
            value={String(value ?? '')}
            disabled={!canEdit}
            onChange={(event) =>
              setData((prev) => ({
                ...prev,
                [field.code]: event.target.value,
              }))
            }
          >
            <option value="">Sin especificar</option>
            {field.options.map((option) => (
              <option key={option} value={option}>
                {option.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
          {field.help_text && (
            <span className="form-note">{field.help_text}</span>
          )}
        </label>
      );
    }
    if (field.field_type === 'textarea') {
      return (
        <label key={field.id} className="field field--wide">
          <span>
            {field.label}
            {field.is_required ? ' *' : ''}
          </span>
          <textarea
            className="input"
            rows={2}
            value={String(value ?? '')}
            disabled={!canEdit}
            onChange={(event) =>
              setData((prev) => ({
                ...prev,
                [field.code]: event.target.value,
              }))
            }
          />
          {field.help_text && (
            <span className="form-note">{field.help_text}</span>
          )}
        </label>
      );
    }
    return (
      <label key={field.id} className="field">
        <span>
          {field.label}
          {field.is_required ? ' *' : ''}
        </span>
        <input
          className="input"
          type={
            field.field_type === 'number'
              ? 'number'
              : field.field_type === 'date'
                ? 'date'
                : 'text'
          }
          value={String(value ?? '')}
          disabled={!canEdit}
          onChange={(event) =>
            setData((prev) => ({
              ...prev,
              [field.code]: event.target.value,
            }))
          }
        />
        {field.help_text && <span className="form-note">{field.help_text}</span>}
      </label>
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const cleanedData: Record<string, unknown> = {};
    for (const field of activeFields) {
      cleanedData[field.code] = validateField(field, data[field.code]);
    }
    if (
      'pregnancy_due_date' in cleanedData &&
      !isQuestionnaireYes(data.pregnancy) &&
      !isQuestionnaireYes(data.breastfeeding)
    ) {
      cleanedData.pregnancy_due_date = null;
    }
    if (
      'pension_expected_date' in cleanedData &&
      !isQuestionnaireYes(data.prepensionado)
    ) {
      cleanedData.pension_expected_date = null;
    }
    if (
      'disability_type' in cleanedData &&
      !isQuestionnaireYes(data.disability) &&
      normalizeQuestionnaireKey(data.vulnerability_group) !== 'discapacidad'
    ) {
      cleanedData.disability_type = null;
    }
    const body = {
      core: {
        birth_date: core.birth_date || null,
        gender: core.gender || null,
        phone: core.phone.trim() || null,
        home_address: core.home_address.trim() || null,
        city: core.city.trim() || null,
        department: core.department.trim() || null,
        emergency_contact_name: core.emergency_contact_name.trim() || null,
        emergency_contact_phone: core.emergency_contact_phone.trim() || null,
      },
      data: cleanedData,
      shirt_size: sizes.shirt_size.trim() || null,
      pants_size: sizes.pants_size.trim() || null,
      boot_size: sizes.boot_size.trim() || null,
    };
    try {
      const updated = employeeId
        ? await updateEmployee({ employeeId, body }).unwrap()
        : await updateMy(body).unwrap();
      setNotice(
        updated.completion_pct === 100
          ? 'Perfil sociodemográfico completo.'
          : `Perfil guardado. Avance: ${updated.completion_pct}%.`,
      );
      onSaved?.(updated);
    } catch (err) {
      reportError(
        queryErrorMessage(err, 'No se pudo guardar el perfil sociodemográfico.'),
      );
    }
  }

  return (
    <form className="form-section" onSubmit={handleSubmit}>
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

      <div className="socio-completion">
        <div>
          <span className="eyebrow">Avance del perfil</span>
          <strong>{profile.completion_pct}%</strong>
        </div>
        <div className="progress-track" style={{ flex: 1 }}>
          <span
            className="progress-fill"
            style={{ width: `${profile.completion_pct}%` }}
          />
        </div>
        <span className="table-secondary">
          {profile.missing_fields.length === 0
            ? 'Perfil completo'
            : `${profile.missing_fields.length} dato(s) pendiente(s)`}
        </span>
      </div>

      <div className="form-section-heading">
        <h3>Datos personales y contacto</h3>
        <p>
          Esta información alimenta los indicadores sociodemográficos y los
          reportes de dotación.
        </p>
      </div>
      <div className="form-grid form-grid--three">
        <label className="field">
          <span>Fecha de nacimiento</span>
          <input
            className="input"
            type="date"
            value={core.birth_date}
            disabled={!canEdit}
            onChange={(event) =>
              setCore((prev) => ({ ...prev, birth_date: event.target.value }))
            }
          />
        </label>
        <label className="field">
          <span>Sexo</span>
          <select
            className="input"
            value={core.gender}
            disabled={!canEdit}
            onChange={(event) =>
              setCore((prev) => ({
                ...prev,
                gender: event.target.value as
                  | ''
                  | 'M'
                  | 'F'
                  | 'OTHER'
                  | 'UNSPECIFIED',
              }))
            }
          >
            <option value="">Sin especificar</option>
            <option value="F">Femenino</option>
            <option value="M">Masculino</option>
            <option value="OTHER">Otro</option>
            <option value="UNSPECIFIED">Prefiero no responder</option>
          </select>
        </label>
        <label className="field">
          <span>Teléfono</span>
          <input
            className="input"
            value={core.phone}
            disabled={!canEdit}
            onChange={(event) =>
              setCore((prev) => ({ ...prev, phone: event.target.value }))
            }
          />
        </label>
        <label className="field">
          <span>Dirección</span>
          <input
            className="input"
            value={core.home_address}
            disabled={!canEdit}
            onChange={(event) =>
              setCore((prev) => ({ ...prev, home_address: event.target.value }))
            }
          />
        </label>
        <label className="field">
          <span>Ciudad</span>
          <input
            className="input"
            value={core.city}
            disabled={!canEdit}
            onChange={(event) =>
              setCore((prev) => ({ ...prev, city: event.target.value }))
            }
          />
        </label>
        <label className="field">
          <span>Departamento</span>
          <input
            className="input"
            value={core.department}
            disabled={!canEdit}
            onChange={(event) =>
              setCore((prev) => ({ ...prev, department: event.target.value }))
            }
          />
        </label>
        <label className="field">
          <span>Contacto de emergencia</span>
          <input
            className="input"
            value={core.emergency_contact_name}
            disabled={!canEdit}
            onChange={(event) =>
              setCore((prev) => ({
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
            value={core.emergency_contact_phone}
            disabled={!canEdit}
            onChange={(event) =>
              setCore((prev) => ({
                ...prev,
                emergency_contact_phone: event.target.value,
              }))
            }
          />
        </label>
      </div>

      <div className="form-section-heading">
        <h3>Caracterización sociodemográfica</h3>
        <p>
          Variables de caracterización de la población trabajadora. La empresa
          puede ajustar las preguntas, opciones y obligatoriedad desde la
          administración del perfil.
        </p>
      </div>
      <div className="form-grid form-grid--two">
        {demographicFields.map(renderField)}
      </div>

      {protectionFields.length > 0 && (
        <>
          <div className="form-section-heading">
            <h3>
              Condiciones de salud, embarazo, lactancia y protección laboral
            </h3>
            <p>
              Información confidencial. Si reportas embarazo, lactancia,
              pre-pensión (fuero de pensión), discapacidad, un grupo de
              vulnerabilidad o una situación de estabilidad laboral reforzada,
              el sistema te incluirá en el grupo correspondiente y activará el
              seguimiento de protección laboral.
            </p>
          </div>
          <div className="form-grid form-grid--two">
            {protectionFields.map(renderField)}
          </div>
        </>
      )}

      <div className="form-section-heading">
        <h3>Tallas para dotación y EPP</h3>
        <p>
          Se usan para generar la lista de solicitud con colaborador, talla,
          cargo y sexo.
        </p>
      </div>
      <div className="form-grid form-grid--three">
        <label className="field">
          <span>Camisa</span>
          <input
            className="input"
            value={sizes.shirt_size}
            disabled={!canEdit}
            placeholder="Ej. M, L, 40"
            onChange={(event) =>
              setSizes((prev) => ({ ...prev, shirt_size: event.target.value }))
            }
          />
        </label>
        <label className="field">
          <span>Pantalón</span>
          <input
            className="input"
            value={sizes.pants_size}
            disabled={!canEdit}
            placeholder="Ej. 32, 34"
            onChange={(event) =>
              setSizes((prev) => ({ ...prev, pants_size: event.target.value }))
            }
          />
        </label>
        <label className="field">
          <span>Botas</span>
          <input
            className="input"
            value={sizes.boot_size}
            disabled={!canEdit}
            placeholder="Ej. 39, 42"
            onChange={(event) =>
              setSizes((prev) => ({ ...prev, boot_size: event.target.value }))
            }
          />
        </label>
      </div>

      {canEdit && (
        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={saving}
          >
            {saving ? 'Guardando…' : 'Guardar perfil sociodemográfico'}
          </button>
        </div>
      )}
    </form>
  );
}
