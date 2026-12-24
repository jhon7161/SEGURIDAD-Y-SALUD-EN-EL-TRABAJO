import { useMemo, useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import {
  useCreateComplianceTemplateMutation,
  useGetComplianceTemplatesQuery,
  useUpdateComplianceTemplateMutation,
} from '../api/platformApi';
import type {
  ComplianceArea,
  ComplianceTemplate,
  ComplianceTemplateInput,
} from '../api/tenantApi';
import {
  AREA_LABELS,
  AREA_ORDER,
  MONTH_NAMES,
} from '../compliance/complianceUi';

const SOURCE_TYPES = [
  ['standard', 'Estándar'],
  ['legal', 'Legal'],
  ['sst', 'SST'],
  ['pesv', 'PESV'],
  ['convivencia', 'Convivencia'],
  ['th', 'Talento humano'],
  ['nm', 'Nómina'],
  ['jr', 'Jurídica'],
  ['general', 'General'],
  ['custom', 'Personalizada'],
] as const;

const RECURRENCE_LABELS: Record<string, string> = {
  annual: 'Anual',
  monthly: 'Mensual',
  one_time: 'Única',
};

interface TemplateForm {
  code: string;
  area: ComplianceArea;
  category: string;
  title: string;
  description: string;
  legal_norm: string;
  legal_article: string;
  legal_url: string;
  source_type: string;
  source_key: string;
  responsible_role: string;
  default_due_month: string;
  default_due_day: string;
  recurrence: 'annual' | 'monthly' | 'one_time';
  evidence_hint: string;
  action_path: string;
  stepsText: string;
  active: boolean;
  sort_order: string;
}

function emptyTemplate(): TemplateForm {
  return {
    code: '',
    area: 'general',
    category: '',
    title: '',
    description: '',
    legal_norm: '',
    legal_article: '',
    legal_url: '',
    source_type: 'custom',
    source_key: '',
    responsible_role: '',
    default_due_month: '12',
    default_due_day: '31',
    recurrence: 'annual',
    evidence_hint: '',
    action_path: '',
    stepsText: '',
    active: true,
    sort_order: '100',
  };
}

function formFromTemplate(template: ComplianceTemplate): TemplateForm {
  return {
    code: template.code,
    area: template.area,
    category: template.category ?? '',
    title: template.title,
    description: template.description ?? '',
    legal_norm: template.legal_norm ?? '',
    legal_article: template.legal_article ?? '',
    legal_url: template.legal_url ?? '',
    source_type: template.source_type,
    source_key: template.source_key ?? '',
    responsible_role: template.responsible_role ?? '',
    default_due_month:
      template.default_due_month === null
        ? ''
        : String(template.default_due_month),
    default_due_day:
      template.default_due_day === null ? '' : String(template.default_due_day),
    recurrence: template.recurrence,
    evidence_hint: template.evidence_hint ?? '',
    action_path: template.action_path ?? '',
    stepsText: template.steps.join('\n'),
    active: template.active,
    sort_order: String(template.sort_order),
  };
}

export function ComplianceTemplatesPanel() {
  const templatesQuery = useGetComplianceTemplatesQuery();
  const [createTemplate, createState] = useCreateComplianceTemplateMutation();
  const [updateTemplate, updateState] = useUpdateComplianceTemplateMutation();
  const [areaFilter, setAreaFilter] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ComplianceTemplate | null>(null);
  const [form, setForm] = useState<TemplateForm>(() => emptyTemplate());
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const templates = templatesQuery.data?.items ?? [];
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return templates.filter((template) => {
      if (areaFilter && template.area !== areaFilter) return false;
      if (
        term &&
        ![
          template.code,
          template.title,
          template.description ?? '',
          template.legal_norm ?? '',
          template.category ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(term)
      ) {
        return false;
      }
      return true;
    });
  }, [templates, areaFilter, search]);

  function openCreate() {
    setEditing(null);
    setForm(emptyTemplate());
    setModalError(null);
    setModalOpen(true);
  }

  function openEdit(template: ComplianceTemplate) {
    setEditing(template);
    setForm(formFromTemplate(template));
    setModalError(null);
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setModalError(null);
    if (form.title.trim().length < 3) {
      setModalError('El título debe tener al menos 3 caracteres.');
      return;
    }
    if (!/^[a-z0-9_:-]+$/i.test(form.code.trim())) {
      setModalError('El código solo admite letras, números, guion bajo, dos puntos y guion.');
      return;
    }
    if (form.legal_url.trim()) {
      try {
        new URL(form.legal_url.trim());
      } catch {
        setModalError('La URL de la norma no es válida. Debe iniciar por https://');
        return;
      }
    }
    const payload: ComplianceTemplateInput = {
      code: form.code.trim(),
      area: form.area,
      category: form.category.trim() || null,
      title: form.title.trim(),
      description: form.description.trim() || null,
      legal_norm: form.legal_norm.trim() || null,
      legal_article: form.legal_article.trim() || null,
      legal_url: form.legal_url.trim() || null,
      source_type: form.source_type,
      source_key: form.source_key.trim() || null,
      responsible_role: form.responsible_role.trim() || null,
      default_due_month: form.default_due_month
        ? Number(form.default_due_month)
        : null,
      default_due_day: form.default_due_day ? Number(form.default_due_day) : null,
      recurrence: form.recurrence,
      evidence_hint: form.evidence_hint.trim() || null,
      action_path: form.action_path.trim() || null,
      steps: form.stepsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 20),
      active: form.active,
      sort_order: Number(form.sort_order) || 0,
    };
    try {
      if (editing) {
        await updateTemplate({ id: editing.id, body: payload }).unwrap();
        setNotice('Plantilla de cumplimiento actualizada.');
      } else {
        await createTemplate(payload).unwrap();
        setNotice('Plantilla de cumplimiento creada.');
      }
      setModalOpen(false);
      setEditing(null);
    } catch (submitError) {
      setModalError(
        queryErrorMessage(submitError, 'No se pudo guardar la plantilla.'),
      );
    }
  }

  async function toggleActive(template: ComplianceTemplate) {
    setNotice(null);
    setError(null);
    try {
      await updateTemplate({
        id: template.id,
        body: { active: !template.active },
      }).unwrap();
      setNotice(
        template.active
          ? `Plantilla ${template.code} desactivada. No se materializará en nuevas vigencias.`
          : `Plantilla ${template.code} reactivada.`,
      );
    } catch (toggleError) {
      setError(
        queryErrorMessage(toggleError, 'No se pudo cambiar el estado de la plantilla.'),
      );
    }
  }

  const saving = createState.isLoading || updateState.isLoading;

  return (
    <section className="panel" aria-labelledby="platform-compliance-title">
      <div className="panel-header">
        <div>
          <h2 id="platform-compliance-title">Plantillas de cumplimiento anual</h2>
          <p>
            Catálogo normativo editable por el superadministrador. Los
            estándares mínimos (60) se generan automáticamente desde el
            catálogo oficial; aquí administras las plantillas curadas por área
            que se materializan como obligaciones anuales o mensuales.
          </p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="button button--secondary button--small"
            onClick={openCreate}
          >
            Nueva plantilla
          </button>
        </div>
      </div>

      {notice && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        </div>
      )}
      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}

      <div className="form-section">
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Área</span>
            <select
              className="input"
              value={areaFilter}
              onChange={(event) => setAreaFilter(event.target.value)}
            >
              <option value="">Todas las áreas</option>
              {AREA_ORDER.map((area) => (
                <option key={area} value={area}>
                  {AREA_LABELS[area]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Buscar</span>
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Código, título, norma…"
            />
          </label>
          <div className="field" style={{ justifyContent: 'flex-end' }}>
            <span>&nbsp;</span>
            <span className="table-secondary">
              {filtered.length} de {templates.length} plantillas
            </span>
          </div>
        </div>
      </div>

      {templatesQuery.isLoading ? (
        <div className="table-loading">
          <span className="spinner" aria-hidden="true" />
          Cargando plantillas…
        </div>
      ) : templatesQuery.isError ? (
        <div style={{ padding: '0 16px 16px' }}>
          <Alert tone="error" title="No se pudieron cargar las plantillas">
            <p>
              {queryErrorMessage(
                templatesQuery.error,
                'Verifica la conexión con la API.',
              )}
            </p>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => void templatesQuery.refetch()}
            >
              Reintentar
            </button>
          </Alert>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state empty-state--compact">
          <h3>Sin plantillas para mostrar</h3>
          <p>
            Ajusta los filtros o crea una nueva plantilla normativa para el
            catálogo de cumplimiento anual.
          </p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <caption className="sr-only">
              Plantillas curadas de cumplimiento anual
            </caption>
            <thead>
              <tr>
                <th>Código y plantilla</th>
                <th>Área</th>
                <th>Norma</th>
                <th>Programación</th>
                <th>Responsable</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((template) => (
                <tr key={template.id}>
                  <td>
                    <div className="table-primary">{template.title}</div>
                    <div className="table-secondary">
                      <code>{template.code}</code>
                      {template.category ? ` · ${template.category}` : ''}
                    </div>
                  </td>
                  <td>{AREA_LABELS[template.area] ?? template.area}</td>
                  <td>
                    <div>{template.legal_norm ?? '—'}</div>
                    {template.legal_article && (
                      <div className="table-secondary">{template.legal_article}</div>
                    )}
                  </td>
                  <td>
                    <div>{RECURRENCE_LABELS[template.recurrence] ?? template.recurrence}</div>
                    <div className="table-secondary">
                      {template.default_due_month
                        ? `${MONTH_NAMES[template.default_due_month - 1]}${
                            template.default_due_day
                              ? ` ${template.default_due_day}`
                              : ''
                          }`
                        : 'Sin fecha por defecto'}
                    </div>
                  </td>
                  <td>{template.responsible_role ?? '—'}</td>
                  <td>
                    <span
                      className={`badge ${
                        template.active ? 'badge--comp-done' : 'badge--comp-na'
                      }`}
                    >
                      {template.active ? 'Activa' : 'Inactiva'}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => openEdit(template)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => void toggleActive(template)}
                      >
                        {template.active ? 'Desactivar' : 'Reactivar'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <FullScreenView
        open={modalOpen}
        title={
          editing
            ? `Editar plantilla ${editing.code}`
            : 'Nueva plantilla de cumplimiento'
        }
        eyebrow="Plataforma · Catálogo normativo"
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
      >
        <form className="form-section" onSubmit={handleSubmit}>
          <Alert tone="info">
            Los cambios aplican a la materialización de nuevas obligaciones o
            vigencias. Las obligaciones ya generadas conservan su título,
            norma y fecha original para mantener la trazabilidad histórica.
          </Alert>
          {modalError && (
            <Alert tone="error" onClose={() => setModalError(null)}>
              {modalError}
            </Alert>
          )}

          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Código *</span>
              <input
                className="input"
                value={form.code}
                disabled={Boolean(editing)}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, code: event.target.value }))
                }
                placeholder="Ej. th_cuota_aprendices"
              />
              <span className="form-note">
                Identificador único. No se cambia al editar.
              </span>
            </label>
            <label className="field">
              <span>Área *</span>
              <select
                className="input"
                value={form.area}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    area: event.target.value as ComplianceArea,
                  }))
                }
              >
                {AREA_ORDER.map((area) => (
                  <option key={area} value={area}>
                    {AREA_LABELS[area]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Título *</span>
              <input
                className="input"
                value={form.title}
                maxLength={240}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, title: event.target.value }))
                }
                placeholder="Nombre visible de la obligación"
              />
            </label>
            <label className="field">
              <span>Categoría</span>
              <input
                className="input"
                value={form.category}
                maxLength={120}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, category: event.target.value }))
                }
                placeholder="Ej. Nómina, Inclusión laboral…"
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Descripción</span>
              <textarea
                className="input"
                rows={2}
                value={form.description}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, description: event.target.value }))
                }
                placeholder="Qué debe cumplir la empresa y alcance de la obligación."
              />
            </label>
            <label className="field">
              <span>Norma</span>
              <input
                className="input"
                value={form.legal_norm}
                maxLength={240}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, legal_norm: event.target.value }))
                }
                placeholder="Ej. Ley 361 de 1997"
              />
            </label>
            <label className="field">
              <span>Artículo o apartado</span>
              <input
                className="input"
                value={form.legal_article}
                maxLength={240}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, legal_article: event.target.value }))
                }
                placeholder="Ej. Artículo 31"
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>URL de la norma</span>
              <input
                className="input"
                type="url"
                value={form.legal_url}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, legal_url: event.target.value }))
                }
                placeholder="https://…"
              />
            </label>
            <label className="field">
              <span>Origen de la plantilla</span>
              <select
                className="input"
                value={form.source_type}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, source_type: event.target.value }))
                }
              >
                {SOURCE_TYPES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Clave de origen</span>
              <input
                className="input"
                value={form.source_key}
                maxLength={120}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, source_key: event.target.value }))
                }
                placeholder="Opcional. Ej. th-disability-quota"
              />
            </label>
            <label className="field">
              <span>Rol responsable sugerido</span>
              <input
                className="input"
                value={form.responsible_role}
                maxLength={80}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    responsible_role: event.target.value,
                  }))
                }
                placeholder="Ej. sst_manager, th_manager"
              />
            </label>
            <label className="field">
              <span>Recurrencia</span>
              <select
                className="input"
                value={form.recurrence}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    recurrence: event.target.value as TemplateForm['recurrence'],
                  }))
                }
              >
                <option value="annual">Anual</option>
                <option value="monthly">Mensual</option>
                <option value="one_time">Única</option>
              </select>
            </label>
            <label className="field">
              <span>Mes de vencimiento</span>
              <select
                className="input"
                value={form.default_due_month}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    default_due_month: event.target.value,
                  }))
                }
              >
                <option value="">Sin mes por defecto</option>
                {MONTH_NAMES.map((month, index) => (
                  <option key={month} value={String(index + 1)}>
                    {month}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Día de vencimiento</span>
              <input
                className="input"
                type="number"
                min={1}
                max={31}
                value={form.default_due_day}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    default_due_day: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Orden de visualización</span>
              <input
                className="input"
                type="number"
                min={0}
                max={9999}
                value={form.sort_order}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, sort_order: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Ruta de acción en la app</span>
              <input
                className="input"
                value={form.action_path}
                maxLength={400}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, action_path: event.target.value }))
                }
                placeholder="/app/…"
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Evidencia esperada</span>
              <input
                className="input"
                value={form.evidence_hint}
                maxLength={1000}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, evidence_hint: event.target.value }))
                }
                placeholder="Documento, acta, certificado o reporte que demuestra el cumplimiento."
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Pasos de cumplimiento (uno por línea)</span>
              <textarea
                className="input"
                rows={4}
                value={form.stepsText}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, stepsText: event.target.value }))
                }
                placeholder={'Revisa el requisito…\nCarga la evidencia…\nRegistra el resultado…'}
              />
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, active: event.target.checked }))
                }
              />
              <span>Plantilla activa para nuevas materializaciones</span>
            </label>
          </div>

          <div className="compliance-step-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setModalOpen(false);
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
              {saving ? 'Guardando…' : editing ? 'Guardar plantilla' : 'Crear plantilla'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </section>
  );
}
