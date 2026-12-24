import { Link } from 'react-router-dom';
import {
  StandardMatrixRecord,
  type StandardMatrixExtraContext,
} from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('3.1.5');

const SAVE_SUCCESS_MESSAGES = {
  complete: 'IPS, contrato y custodia guardados como completos.',
  inProgress: 'Avance de IPS, contrato y custodia guardado.',
};

const CONTRACT_MODALITIES = [
  'Contrato',
  'Orden de servicio',
  'Convenio',
  'Otro',
];

const CONTRACT_STATUSES = [
  'Vigente',
  'Por vencer',
  'Vencido',
  'En trámite',
  'Sin contrato',
];

const CUSTODY_TYPES = [
  'IPS de salud ocupacional',
  'Médico evaluador',
  'Tercero autorizado',
  'Archivo digital certificado',
  'Otro',
];

type RegistrationPayload = Record<string, unknown>;

function payloadText(
  payload: RegistrationPayload,
  key: string,
  defaultValue = '',
): string {
  const value = payload[key];
  return value === null || value === undefined
    ? defaultValue
    : String(value);
}

function trimmedText(payload: RegistrationPayload, key: string): string {
  return payloadText(payload, key).trim();
}

interface RegistrationFieldProps {
  context: StandardMatrixExtraContext;
  fieldKey: string;
  label: string;
  type?: 'text' | 'email' | 'tel' | 'date' | 'textarea';
  placeholder?: string;
  required?: boolean;
  wide?: boolean;
  rows?: number;
  defaultValue?: string;
}

function RegistrationField({
  context,
  fieldKey,
  label,
  type = 'text',
  placeholder,
  required = false,
  wide = false,
  rows = 2,
  defaultValue = '',
}: RegistrationFieldProps) {
  const { form, canEdit } = context;
  const value = payloadText(form.payload, fieldKey, defaultValue);
  const labelContent = (
    <span>
      {label}
      {required ? ' *' : ''}
    </span>
  );
  const className = `field${wide ? ' field--wide' : ''}`;

  if (type === 'textarea') {
    return (
      <label className={className}>
        {labelContent}
        <textarea
          className="input"
          rows={rows}
          value={value}
          disabled={!canEdit}
          placeholder={placeholder}
          onChange={(event) => form.setField(fieldKey, event.target.value)}
        />
      </label>
    );
  }

  return (
    <label className={className}>
      {labelContent}
      <input
        className="input"
        type={type}
        value={value}
        disabled={!canEdit}
        placeholder={placeholder}
        onChange={(event) => form.setField(fieldKey, event.target.value)}
      />
    </label>
  );
}

interface RegistrationSelectProps {
  context: StandardMatrixExtraContext;
  fieldKey: string;
  label: string;
  options: readonly string[];
  wide?: boolean;
}

function RegistrationSelect({
  context,
  fieldKey,
  label,
  options,
  wide = false,
}: RegistrationSelectProps) {
  const { form, canEdit } = context;
  const value = payloadText(form.payload, fieldKey);
  const selectOptions =
    value && !options.includes(value) ? [value, ...options] : options;

  return (
    <label className={`field${wide ? ' field--wide' : ''}`}>
      <span>{label}</span>
      <select
        className="input"
        value={value}
        disabled={!canEdit}
        onChange={(event) => form.setField(fieldKey, event.target.value)}
      >
        <option value="">Sin especificar</option>
        {selectOptions.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function buildRegistrationSummary(payload: RegistrationPayload): string {
  const parts: string[] = [];

  const ipsName = trimmedText(payload, 'ips_name');
  if (ipsName) {
    const nit = trimmedText(payload, 'ips_nit');
    parts.push(`IPS encargada: ${ipsName}${nit ? ` (NIT ${nit})` : ''}`);
  }

  const contractNumber = trimmedText(payload, 'contract_number');
  if (contractNumber) {
    const start = trimmedText(payload, 'contract_start_date');
    const end = trimmedText(payload, 'contract_end_date');
    const status = trimmedText(payload, 'contract_status');
    const term = [
      start ? `desde ${start}` : '',
      end ? `hasta ${end}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    parts.push(
      `Contrato ${contractNumber}${term ? ` ${term}` : ''}${
        status ? ` (${status})` : ''
      }`,
    );
  }

  const custodian = trimmedText(payload, 'custodian');
  if (custodian) {
    const location = trimmedText(payload, 'storage_location');
    const retention =
      trimmedText(payload, 'retention') || '20 años';
    parts.push(
      `Custodia: ${custodian}${location ? ` en ${location}` : ''}, retención ${retention}`,
    );
  }

  return parts.join('. ');
}

function buildSaveExtraPayload(
  payload: RegistrationPayload,
): Record<string, unknown> {
  return {
    retention: trimmedText(payload, 'retention') || '20 años',
    ips_contract_summary: buildRegistrationSummary(payload),
  };
}

function validateRegistrationComplete(
  payload: RegistrationPayload,
): string | null {
  const missing: string[] = [];

  if (!trimmedText(payload, 'ips_name')) {
    missing.push('nombre o razón social de la IPS');
  }
  if (!trimmedText(payload, 'contract_number')) {
    missing.push('número de contrato o acuerdo');
  }
  if (!trimmedText(payload, 'contract_start_date')) {
    missing.push('fecha de inicio del contrato');
  }
  if (!trimmedText(payload, 'custodian')) {
    missing.push('custodio de historias clínicas');
  }
  if (!trimmedText(payload, 'agreement_date')) {
    missing.push('fecha del acuerdo de custodia');
  }
  if (!trimmedText(payload, 'storage_location')) {
    missing.push('ubicación de custodia');
  }
  if (!trimmedText(payload, 'access_policy')) {
    missing.push('política de acceso');
  }

  if (missing.length > 0) {
    return `Completa los datos de IPS, contrato y custodia: ${missing.join(', ')}.`;
  }

  const contractStart = trimmedText(payload, 'contract_start_date');
  const contractEnd = trimmedText(payload, 'contract_end_date');
  if (contractStart && contractEnd && contractEnd < contractStart) {
    return 'La fecha de terminación del contrato no puede ser anterior a la fecha de inicio.';
  }

  return null;
}

function Standard315RegistrationPanel({
  context,
}: {
  context: StandardMatrixExtraContext;
}) {
  const { form, canEdit } = context;
  const payload = form.payload;
  const ipsReady = Boolean(trimmedText(payload, 'ips_name'));
  const contractReady =
    Boolean(trimmedText(payload, 'contract_number')) &&
    Boolean(trimmedText(payload, 'contract_start_date'));
  const custodyReady = [
    'custodian',
    'agreement_date',
    'storage_location',
    'access_policy',
  ].every((key) => Boolean(trimmedText(payload, key)));

  return (
    <section
      className="standard-315-registration"
      aria-labelledby="standard-315-registration-title"
    >
      <div className="standard-315-registration__head">
        <div>
          <h3 id="standard-315-registration-title">
            IPS encargada, contrato y custodia
          </h3>
          <p>
            Registra la IPS que realiza los exámenes ocupacionales, el contrato
            o acuerdo de servicios y la custodia de las historias clínicas. La
            matriz inferior detalla documentos, ubicaciones y evidencias. Los
            PDF del contrato y de la certificación de custodia se cargan en
            Evidencias del estándar o en EMO → Custodia.
          </p>
        </div>
        <Link
          to="/app/sst/salud?seccion=emo&tab=custody"
          className="button button--ghost button--small"
        >
          Custodia en EMO
        </Link>
      </div>

      {!canEdit && (
        <p className="form-note">
          Solo lectura: necesitas permiso sst.manage para editar estos datos.
        </p>
      )}

      <div
        className="standard-315-registration__summary"
        aria-label="Estado del registro"
      >
        <span
          className={`badge ${
            ipsReady ? 'badge--self-compliant' : 'badge--self-pending'
          }`}
        >
          IPS: {ipsReady ? 'registrada' : 'pendiente'}
        </span>
        <span
          className={`badge ${
            contractReady ? 'badge--self-compliant' : 'badge--self-pending'
          }`}
        >
          Contrato: {contractReady ? 'registrado' : 'pendiente'}
        </span>
        <span
          className={`badge ${
            custodyReady ? 'badge--self-compliant' : 'badge--self-pending'
          }`}
        >
          Custodia: {custodyReady ? 'registrada' : 'pendiente'}
        </span>
      </div>

      <div className="standard-315-registration__grid">
        <article
          className="standard-315-card"
          aria-labelledby="standard-315-ips-title"
        >
          <div className="standard-315-card__head">
            <span className="standard-315-card__num" aria-hidden="true">
              1
            </span>
            <h4 id="standard-315-ips-title">IPS encargada de exámenes</h4>
          </div>
          <div className="form-grid form-grid--two">
            <RegistrationField
              context={context}
              fieldKey="ips_name"
              label="Nombre o razón social de la IPS"
              required
              wide
              placeholder="Ej.: IPS Salud Ocupacional S.A.S."
            />
            <RegistrationField
              context={context}
              fieldKey="ips_nit"
              label="NIT"
              placeholder="Ej.: 900.123.456-7"
            />
            <RegistrationField
              context={context}
              fieldKey="ips_phone"
              label="Teléfono"
              type="tel"
              placeholder="Ej.: 601 123 4567"
            />
            <RegistrationField
              context={context}
              fieldKey="ips_contact"
              label="Persona de contacto"
              placeholder="Ej.: Dra. Laura Gómez"
            />
            <RegistrationField
              context={context}
              fieldKey="ips_email"
              label="Correo"
              type="email"
              placeholder="Ej.: coordinacion@ips.co"
            />
            <RegistrationField
              context={context}
              fieldKey="ips_address"
              label="Dirección o sede"
              wide
              placeholder="Ej.: Calle 45 # 20-15, Bogotá"
            />
            <RegistrationField
              context={context}
              fieldKey="ips_notes"
              label="Observaciones de la IPS"
              type="textarea"
              wide
            />
          </div>
        </article>

        <article
          className="standard-315-card"
          aria-labelledby="standard-315-contract-title"
        >
          <div className="standard-315-card__head">
            <span className="standard-315-card__num" aria-hidden="true">
              2
            </span>
            <h4 id="standard-315-contract-title">Contrato o acuerdo</h4>
          </div>
          <div className="form-grid form-grid--two">
            <RegistrationField
              context={context}
              fieldKey="contract_number"
              label="Número de contrato u orden"
              required
              placeholder="Ej.: CT-2026-015"
            />
            <RegistrationSelect
              context={context}
              fieldKey="contract_modality"
              label="Modalidad"
              options={CONTRACT_MODALITIES}
            />
            <RegistrationField
              context={context}
              fieldKey="contract_start_date"
              label="Inicio del contrato"
              type="date"
              required
            />
            <RegistrationField
              context={context}
              fieldKey="contract_end_date"
              label="Terminación o vigencia"
              type="date"
            />
            <RegistrationSelect
              context={context}
              fieldKey="contract_status"
              label="Estado del contrato"
              options={CONTRACT_STATUSES}
              wide
            />
            <RegistrationField
              context={context}
              fieldKey="contract_object"
              label="Objeto o alcance"
              type="textarea"
              wide
              placeholder="Exámenes médicos ocupacionales de ingreso, periódicos, egreso y seguimiento."
            />
            <RegistrationField
              context={context}
              fieldKey="contract_notes"
              label="Observaciones del contrato"
              type="textarea"
              wide
            />
          </div>
        </article>

        <article
          className="standard-315-card"
          aria-labelledby="standard-315-custody-title"
        >
          <div className="standard-315-card__head">
            <span className="standard-315-card__num" aria-hidden="true">
              3
            </span>
            <h4 id="standard-315-custody-title">Custodia de historias</h4>
          </div>
          <div className="form-grid form-grid--two">
            <RegistrationField
              context={context}
              fieldKey="custodian"
              label="Custodio o entidad responsable"
              required
              placeholder="Ej.: IPS Salud Ocupacional S.A.S."
            />
            <RegistrationSelect
              context={context}
              fieldKey="custody_type"
              label="Tipo de custodia"
              options={CUSTODY_TYPES}
            />
            <RegistrationField
              context={context}
              fieldKey="agreement_date"
              label="Fecha del acuerdo"
              type="date"
              required
            />
            <RegistrationField
              context={context}
              fieldKey="retention"
              label="Retención"
              defaultValue="20 años"
              placeholder="20 años"
            />
            <RegistrationField
              context={context}
              fieldKey="storage_location"
              label="Ubicación física o digital"
              required
              wide
              placeholder="Ej.: Archivo clínico confidencial de la IPS"
            />
            <RegistrationField
              context={context}
              fieldKey="access_policy"
              label="Política de acceso y confidencialidad"
              type="textarea"
              required
              wide
              rows={3}
              placeholder="Acceso restringido al médico ocupacional y personal autorizado."
            />
            <RegistrationField
              context={context}
              fieldKey="custody_notes"
              label="Observaciones de custodia"
              type="textarea"
              wide
            />
          </div>
        </article>
      </div>
    </section>
  );
}

export function Standard315(props: StandardComponentProps) {
  if (!template) return null;
  return (
    <StandardMatrixRecord
      {...props}
      template={template}
      allowCompleteWithoutRows
      validateComplete={validateRegistrationComplete}
      getSaveExtraPayload={buildSaveExtraPayload}
      saveSuccessMessages={SAVE_SUCCESS_MESSAGES}
      renderTopContent={(context) => (
        <Standard315RegistrationPanel context={context} />
      )}
    />
  );
}
