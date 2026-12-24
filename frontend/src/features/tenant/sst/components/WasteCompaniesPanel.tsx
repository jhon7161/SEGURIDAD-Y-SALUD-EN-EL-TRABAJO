import { useEffect, useRef, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { FullScreenView } from '../../../../components/FullScreenView';
import { confirmAction, notifyAction } from '../../../../lib/confirm';
import type { StandardMatrixExtraContext } from '../StandardMatrixRecord';
import { newMatrixRowId } from '../matrices/matrixUtils';

export interface CollectionCompany {
  id: string;
  name: string;
  nit: string;
  manager_type: string;
  waste_groups: string;
  waste_scope: string;
  contact: string;
  phone: string;
  email: string;
  contract: string;
  license: string;
  valid_until: string;
  coverage: string;
  status: string;
  notes: string;
}

export const MANAGER_TYPE_OPTIONS = [
  'Operador municipal de aseo',
  'Gestor de residuos peligrosos',
  'Gestor de residuos infecciosos',
  'Gestor de residuos anatomopatológicos',
  'Reciclador autorizado',
  'Gestor de RAEE',
  'Gestor de residuos especiales',
  'Otro',
];

const STATUS_OPTIONS = ['Activa', 'Inactiva', 'En evaluación'];
const WASTE_GROUPS = ['Normal', 'Especial', 'Peligroso'];

function groupList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function toggleGroup(value: string, group: string): string {
  const current = new Set(groupList(value));
  if (current.has(group)) {
    current.delete(group);
  } else {
    current.add(group);
  }
  return [...current].join(', ');
}

export const DEFAULT_COLLECTION_COMPANIES: CollectionCompany[] = [
  {
    id: 'company-aseo-municipal',
    name: 'Servicio de aseo municipal',
    nit: 'NIT municipal',
    manager_type: 'Operador municipal de aseo',
    waste_groups: 'Normal',
    waste_scope:
      'Residuos ordinarios, orgánicos y de barrido; recolección de zonas comunes.',
    contact: 'Línea de atención del operador',
    phone: '000 000 0000',
    email: 'atencion@aseo-municipal.gov.co',
    contract: 'Contrato de aseo municipal',
    license: 'Habilitación municipal',
    valid_until: '2026-12-31',
    coverage: 'Municipio y sedes urbanas',
    status: 'Activa',
    notes: 'Verificar horarios y puntos de recolección.',
  },
  {
    id: 'company-peligrosos',
    name: 'Gestor de residuos peligrosos',
    nit: 'NIT del gestor',
    manager_type: 'Gestor de residuos peligrosos',
    waste_groups: 'Peligroso, Especial',
    waste_scope:
      'Biosanitarios, cortopunzantes, guantes y EPP usado, químicos, farmacéuticos y luminarias.',
    contact: 'Coordinador de recolección',
    phone: '000 000 0000',
    email: 'recoleccion@gestor-peligrosos.com',
    contract: 'Contrato de recolección y disposición',
    license: 'Licencia ambiental y autorización sanitaria',
    valid_until: '2026-12-31',
    coverage: 'Todas las sedes',
    status: 'Activa',
    notes: 'Exigir manifiesto y certificado de disposición final.',
  },
  {
    id: 'company-anatomopatologico',
    name: 'Gestor de residuos anatomopatológicos',
    nit: 'NIT del gestor',
    manager_type: 'Gestor de residuos anatomopatológicos',
    waste_groups: 'Peligroso',
    waste_scope:
      'Restos anatómicos, partes del cuerpo humano, tejidos y piezas quirúrgicas.',
    contact: 'Patología y coordinación',
    phone: '000 000 0000',
    email: 'patologia@gestor-anatomopatologico.com',
    contract: 'Contrato de recolección especializada',
    license: 'Autorización sanitaria',
    valid_until: '2026-12-31',
    coverage: 'Sedes con cirugía y patología',
    status: 'Activa',
    notes: 'Mantener cadena de custodia y acta de entrega.',
  },
  {
    id: 'company-reciclador',
    name: 'Reciclador autorizado',
    nit: 'NIT del reciclador',
    manager_type: 'Reciclador autorizado',
    waste_groups: 'Normal',
    waste_scope:
      'Papel, cartón, plástico, vidrio, metal y residuos aprovechables limpios.',
    contact: 'Coordinador de aprovechables',
    phone: '000 000 0000',
    email: 'aprovechables@reciclador.com',
    contract: 'Acuerdo de aprovechamiento',
    license: 'Registro de reciclador',
    valid_until: '2026-12-31',
    coverage: 'Sedes urbanas',
    status: 'Activa',
    notes: 'Registrar pesaje y acta de entrega.',
  },
  {
    id: 'company-raee',
    name: 'Gestor de RAEE',
    nit: 'NIT del gestor',
    manager_type: 'Gestor de RAEE',
    waste_groups: 'Especial',
    waste_scope:
      'Pilas, baterías, computadores, monitores, impresoras, cables y luminarias.',
    contact: 'Gestión de RAEE',
    phone: '000 000 0000',
    email: 'raee@gestor-raee.com',
    contract: 'Contrato de recolección RAEE',
    license: 'Autorización de gestor RAEE',
    valid_until: '2026-12-31',
    coverage: 'Todas las sedes',
    status: 'Activa',
    notes: 'Separar pilas y baterías de los equipos.',
  },
  {
    id: 'company-especiales',
    name: 'Gestor de residuos especiales',
    nit: 'NIT del gestor',
    manager_type: 'Gestor de residuos especiales',
    waste_groups: 'Especial, Peligroso',
    waste_scope:
      'Residuos radiactivos, líquidos, gaseosos, construcción y demolición.',
    contact: 'Coordinación de residuos especiales',
    phone: '000 000 0000',
    email: 'especiales@gestor-residuos.com',
    contract: 'Contrato de disposición especial',
    license: 'Autorización ambiental',
    valid_until: '2026-12-31',
    coverage: 'Todas las sedes',
    status: 'Activa',
    notes: 'Coordinar con la autoridad ambiental cuando aplique.',
  },
];

const EMPTY_COMPANY: CollectionCompany = {
  id: '',
  name: '',
  nit: '',
  manager_type: 'Operador municipal de aseo',
  waste_groups: '',
  waste_scope: '',
  contact: '',
  phone: '',
  email: '',
  contract: '',
  license: '',
  valid_until: '',
  coverage: '',
  status: 'Activa',
  notes: '',
};

function text(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function inferWasteGroups(managerType: string, wasteScope: string): string {
  const haystack = `${managerType} ${wasteScope}`.toLowerCase();
  const groups = new Set<string>();
  if (
    haystack.includes('peligros') ||
    haystack.includes('infeccios') ||
    haystack.includes('anatom') ||
    haystack.includes('quím') ||
    haystack.includes('farmac')
  ) {
    groups.add('Peligroso');
  }
  if (
    haystack.includes('especial') ||
    haystack.includes('raee') ||
    haystack.includes('pila') ||
    haystack.includes('bater') ||
    haystack.includes('radiact') ||
    haystack.includes('líquid') ||
    haystack.includes('gaseos') ||
    haystack.includes('construcción')
  ) {
    groups.add('Especial');
  }
  if (
    haystack.includes('ordinari') ||
    haystack.includes('aprovech') ||
    haystack.includes('recicl') ||
    haystack.includes('aseo') ||
    haystack.includes('orgánic')
  ) {
    groups.add('Normal');
  }
  return [...groups].join(', ') || 'Normal';
}

export function readCollectionCompanies(
  payload: Record<string, unknown>,
): CollectionCompany[] {
  const stored = Array.isArray(payload.collection_companies)
    ? payload.collection_companies
    : [];
  return stored
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object',
    )
    .map((item) => ({
      id: text(item.id) || newMatrixRowId(),
      name: text(item.name),
      nit: text(item.nit),
      manager_type: text(item.manager_type) || 'Otro',
      waste_groups:
        text(item.waste_groups) ||
        inferWasteGroups(text(item.manager_type), text(item.waste_scope)),
      waste_scope: text(item.waste_scope),
      contact: text(item.contact),
      phone: text(item.phone),
      email: text(item.email),
      contract: text(item.contract),
      license: text(item.license),
      valid_until: text(item.valid_until),
      coverage: text(item.coverage),
      status: text(item.status) || 'Activa',
      notes: text(item.notes),
    }))
    .filter((item) => item.name);
}

export function companiesInitialized(
  payload: Record<string, unknown>,
): boolean {
  return payload.collection_companies_initialized === true;
}

function statusBadge(status: string): string {
  if (status === 'Activa') return 'badge badge--approved';
  if (status === 'Inactiva') return 'badge badge--inactive';
  return 'badge badge--pending';
}

function companyDraft(company: CollectionCompany | null): CollectionCompany {
  return company ? { ...company } : { ...EMPTY_COMPANY, id: newMatrixRowId() };
}

interface WasteCompaniesPanelProps {
  context: StandardMatrixExtraContext;
  companies: CollectionCompany[];
  onCompaniesChange: (companies: CollectionCompany[]) => void;
}

export function WasteCompaniesPanel({
  context,
  companies,
  onCompaniesChange,
}: WasteCompaniesPanelProps) {
  const { form, canEdit, saveMatrix } = context;
  const [draft, setDraft] = useState<CollectionCompany>(() =>
    companyDraft(null),
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const seededRef = useRef(false);

  useEffect(() => {
    if (!context.canEdit) return;
    if (seededRef.current) return;
    seededRef.current = true;
    if (companiesInitialized(form.payload)) return;
    const stored = readCollectionCompanies(form.payload);
    if (stored.length > 0) return;
    onCompaniesChange(DEFAULT_COLLECTION_COMPANIES);
    form.setField(
      'collection_companies',
      DEFAULT_COLLECTION_COMPANIES,
    );
    form.setField('collection_companies_initialized', true);
    setDirty(true);
    setNotice(
      'Se cargaron empresas de ejemplo. Edítalas, elimínalas o agrega las empresas reales de tu operación.',
    );
  }, [context.canEdit, companies, form, onCompaniesChange]);

  const activeCompanies = companies.filter(
    (company) => company.status === 'Activa',
  ).length;

  function applyCompanies(next: CollectionCompany[], message: string) {
    onCompaniesChange(next);
    form.setField('collection_companies', next);
    form.setField('collection_companies_initialized', true);
    setDirty(true);
    setNotice(message);
  }

  function openNewCompany() {
    setDraft(companyDraft(null));
    setEditingId(null);
    setFormError(null);
    setFormOpen(true);
  }

  function openEditCompany(company: CollectionCompany) {
    setDraft(companyDraft(company));
    setEditingId(company.id);
    setFormError(null);
    setFormOpen(true);
  }

  function saveCompany() {
    setFormError(null);
    const name = draft.name.trim();
    if (name.length < 3) {
      setFormError('Escribe el nombre de la empresa (mínimo 3 caracteres).');
      return;
    }
    if (groupList(draft.waste_groups).length === 0) {
      setFormError(
        'Selecciona al menos un grupo de residuos: Normal, Especial o Peligroso.',
      );
      return;
    }
    const nextCompany: CollectionCompany = {
      ...draft,
      name,
      id: draft.id || newMatrixRowId(),
    };
    const exists = companies.some((company) => company.id === nextCompany.id);
    const previous = companies.find(
      (company) => company.id === nextCompany.id,
    );
    const next = exists
      ? companies.map((company) =>
          company.id === nextCompany.id ? nextCompany : company,
        )
      : [...companies, nextCompany];
    applyCompanies(
      next,
      exists
        ? `Empresa ${name} actualizada. Guarda los cambios para conservarlos.`
        : `Empresa ${name} agregada. Guarda los cambios para conservarla.`,
    );
    if (previous && previous.name !== name) {
      const used = context.rows.filter(
        (row) =>
          String(row.cells.collection_company ?? '') === previous.name,
      ).length;
      if (used > 0) {
        setNotice(
          `La empresa cambió de nombre. ${used} fila(s) de la matriz aún usan "${previous.name}"; actualízalas en la columna Empresa recolectora.`,
        );
      }
    }
    setFormOpen(false);
  }

  async function removeCompany(company: CollectionCompany) {
    if (!canEdit) return;
    const used = context.rows.filter(
      (row) => String(row.cells.collection_company ?? '') === company.name,
    ).length;
    const confirmed = await confirmAction(
      used > 0
        ? `¿Eliminar ${company.name}? ${used} fila(s) de la matriz usan esta empresa y conservarán el nombre como valor actual.`
        : `¿Eliminar ${company.name} de las empresas responsables?`,
    );
    if (!confirmed) return;
    applyCompanies(
      companies.filter((item) => item.id !== company.id),
      `Empresa ${company.name} eliminada. Guarda los cambios para conservarlos.`,
    );
  }

  function loadExamples() {
    const existing = new Set(
      companies.map((company) => company.name.trim().toLowerCase()),
    );
    const missing = DEFAULT_COLLECTION_COMPANIES.filter(
      (company) => !existing.has(company.name.trim().toLowerCase()),
    );
    if (missing.length === 0) {
      void notifyAction('Las empresas de ejemplo ya están cargadas.');
      return;
    }
    applyCompanies(
      [...companies, ...missing],
      `Se agregaron ${missing.length} empresa(s) de ejemplo. Ajústalas a tu operación y guarda.`,
    );
  }

  async function saveCompanies() {
    if (!canEdit) return;
    setError(null);
    setSaving(true);
    try {
      const saved = await saveMatrix(
        false,
        {
          collection_companies: companies,
          collection_companies_initialized: true,
        },
        'Empresas de recolección guardadas.',
      );
      if (saved) {
        form.setField('collection_companies', companies);
        form.setField('collection_companies_initialized', true);
        setDirty(false);
        setNotice('Empresas de recolección guardadas.');
      }
    } catch {
      setError('No se pudieron guardar las empresas. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      className="waste-companies"
      aria-labelledby="waste-companies-title"
    >
      <div className="waste-panel-heading">
        <div>
          <h3 id="waste-companies-title">
            Empresas responsables de la recolección
          </h3>
          <p className="table-secondary">
            Registra los operadores de aseo, gestores de residuos peligrosos,
            anatomopatológicos, RAEE, recicladores y empresas de residuos
            especiales. La lista alimenta la columna <strong>Empresa
            recolectora</strong> de la matriz.
          </p>
          <span className="table-secondary">
            {companies.length} empresa(s) · {activeCompanies} activa(s)
          </span>
        </div>
        <div className="waste-panel-heading__actions">
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={loadExamples}
            disabled={!canEdit || saving}
          >
            Cargar empresas de ejemplo
          </button>
          <button
            type="button"
            className="button button--primary button--small"
            onClick={openNewCompany}
            disabled={!canEdit || saving}
          >
            Agregar empresa
          </button>
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => void saveCompanies()}
            disabled={!canEdit || saving}
          >
            {saving ? 'Guardando…' : 'Guardar empresas'}
          </button>
        </div>
      </div>

      {dirty && (
        <span className="matrix-editor__dirty">
          Empresas sin guardar
        </span>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="info">{notice}</Alert>}

      {companies.length === 0 ? (
        <Alert tone="info">
          Aún no hay empresas registradas. Agrega la empresa de aseo, el gestor
          de residuos peligrosos y los demás operadores que recogen los
          residuos de la empresa.
        </Alert>
      ) : (
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Empresa y tipo</th>
                <th>Residuos que recoge</th>
                <th>Contacto y cobertura</th>
                <th>Contrato, licencia y vigencia</th>
                <th>Estado</th>
                {canEdit && (
                  <th className="waste-companies__actions">Acciones</th>
                )}
              </tr>
            </thead>
            <tbody>
              {companies.map((company) => (
                <tr key={company.id}>
                  <td>
                    <strong>{company.name}</strong>
                    {company.nit && (
                      <div className="table-secondary">{company.nit}</div>
                    )}
                    <div className="table-secondary">{company.manager_type}</div>
                  </td>
                  <td>
                    <div>{company.waste_scope || '—'}</div>
                    {groupList(company.waste_groups).length > 0 && (
                      <div className="waste-company-groups-badges">
                        {groupList(company.waste_groups).map((group) => (
                          <span key={group} className="badge badge--none">
                            {group}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td>
                    <div>{company.contact || '—'}</div>
                    {company.phone && (
                      <div className="table-secondary">{company.phone}</div>
                    )}
                    {company.email && (
                      <div className="table-secondary">{company.email}</div>
                    )}
                    <div className="table-secondary">
                      Cobertura: {company.coverage || '—'}
                    </div>
                  </td>
                  <td>
                    <div>{company.contract || '—'}</div>
                    {company.license && (
                      <div className="table-secondary">
                        {company.license}
                      </div>
                    )}
                    <div className="table-secondary">
                      Vigente hasta: {company.valid_until || '—'}
                    </div>
                  </td>
                  <td>
                    <span className={statusBadge(company.status)}>
                      {company.status}
                    </span>
                  </td>
                  {canEdit && (
                    <td className="waste-companies__actions">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => openEditCompany(company)}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => void removeCompany(company)}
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

      {companies.some((company) => company.notes) && (
        <details className="waste-companies__notes">
          <summary>Observaciones de las empresas</summary>
          <ul>
            {companies
              .filter((company) => company.notes)
              .map((company) => (
                <li key={company.id}>
                  <strong>{company.name}:</strong> {company.notes}
                </li>
              ))}
          </ul>
        </details>
      )}

      <FullScreenView
        open={formOpen}
        title={
          editingId
            ? 'Editar empresa de recolección'
            : 'Agregar empresa de recolección'
        }
        eyebrow="Residuos · 3.1.9"
        wide
        onClose={() => setFormOpen(false)}
      >
        <form
          className="form-section"
          onSubmit={(event) => {
            event.preventDefault();
            saveCompany();
          }}
        >
          <div className="form-section-heading">
            <div>
              <h3>Datos de la empresa</h3>
              <p>
                Registra la empresa o gestor que recoge cada tipo de residuo.
                Puedes cambiar el nombre, el contacto, el contrato y la
                vigencia cuando cambie el operador.
              </p>
            </div>
          </div>
          {formError && <Alert tone="error">{formError}</Alert>}
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Nombre de la empresa *</span>
              <input
                className="input"
                value={draft.name}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="Ej.: Gestor de residuos peligrosos"
              />
            </label>
            <label className="field">
              <span>NIT o identificación</span>
              <input
                className="input"
                value={draft.nit}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    nit: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Tipo de gestor</span>
              <select
                className="input"
                value={draft.manager_type}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    manager_type: event.target.value,
                  }))
                }
              >
                {MANAGER_TYPE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Estado</span>
              <select
                className="input"
                value={draft.status}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    status: event.target.value,
                  }))
                }
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <div className="field field--full">
              <span>Grupos de residuos que recoge</span>
              <div className="waste-company-groups">
                {WASTE_GROUPS.map((group) => (
                  <label
                    key={group}
                    className="checkbox-field checkbox-field--inline"
                  >
                    <input
                      type="checkbox"
                      checked={groupList(draft.waste_groups).includes(group)}
                      onChange={() =>
                        setDraft((current) => ({
                          ...current,
                          waste_groups: toggleGroup(
                            current.waste_groups,
                            group,
                          ),
                        }))
                      }
                    />
                    <span>{group}</span>
                  </label>
                ))}
              </div>
            </div>
            <label className="field field--full">
              <span>Residuos que recoge</span>
              <textarea
                className="input"
                rows={3}
                value={draft.waste_scope}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    waste_scope: event.target.value,
                  }))
                }
                placeholder="Ej.: Ordinarios, aprovechables, biosanitarios, cortopunzantes, anatomopatológicos, medicamentos vencidos, pilas y RAEE."
              />
            </label>
            <label className="field">
              <span>Contacto</span>
              <input
                className="input"
                value={draft.contact}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    contact: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Teléfono</span>
              <input
                className="input"
                value={draft.phone}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    phone: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Correo electrónico</span>
              <input
                className="input"
                type="email"
                value={draft.email}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Contrato u orden de servicio</span>
              <input
                className="input"
                value={draft.contract}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    contract: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Licencia o autorización</span>
              <input
                className="input"
                value={draft.license}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    license: event.target.value,
                  }))
                }
                placeholder="Licencia ambiental, autorización sanitaria, registro"
              />
            </label>
            <label className="field">
              <span>Vigente hasta</span>
              <input
                className="input"
                type="date"
                value={draft.valid_until}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    valid_until: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Cobertura</span>
              <input
                className="input"
                value={draft.coverage}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    coverage: event.target.value,
                  }))
                }
                placeholder="Sedes, municipios o zonas"
              />
            </label>
            <label className="field field--full">
              <span>Observaciones</span>
              <textarea
                className="input"
                rows={3}
                value={draft.notes}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                placeholder="Horarios, requisitos de entrega, manifiestos, certificados, contactos alternos."
              />
            </label>
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setFormOpen(false)}
            >
              Cancelar
            </button>
            <button type="submit" className="button button--primary">
              Guardar empresa
            </button>
          </div>
        </form>
      </FullScreenView>
    </section>
  );
}
