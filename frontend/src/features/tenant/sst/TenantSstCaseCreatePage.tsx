import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import {
  useCreateSstCaseMutation,
  type CreateSstCaseInput,
  type SstCaseArea,
  type SstCaseCategory,
  type SstCasePriority,
} from '../../api/tenantApi';
import {
  CASE_AREA_ORDER,
  CASE_CATEGORY_LABELS,
  CASE_PRIORITY_LABELS,
  areaLabel,
} from './sstCaseLabels';
import { useCaseEvidenceUpload } from './useCaseEvidenceUpload';

function requestedArea(value: string | null): SstCaseArea {
  return CASE_AREA_ORDER.includes(value as SstCaseArea)
    ? (value as SstCaseArea)
    : 'sst';
}

export function TenantSstCaseCreatePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [createCase, createState] = useCreateSstCaseMutation();
  const { uploadCaseEvidence } = useCaseEvidenceUpload();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    current_area: requestedArea(searchParams.get('area')),
    category: 'otro' as SstCaseCategory,
    priority: 'medium' as SstCasePriority,
    asset_name: '',
    asset_tag: '',
  });

  function cancel() {
    const historyIndex =
      (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (historyIndex > 0) {
      navigate(-1);
      return;
    }
    navigate('/app/sst/comunicacion?vista=casos');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (form.title.trim().length < 3) {
      setError('Escribe un título de al menos 3 caracteres.');
      return;
    }
    if (form.description.trim().length < 5) {
      setError('Describe la situación con al menos 5 caracteres.');
      return;
    }
    setSaving(true);
    try {
      let photoPath: string | null = null;
      if (photoFile) {
        photoPath = await uploadCaseEvidence(photoFile);
      }
      const payload: CreateSstCaseInput = {
        title: form.title.trim(),
        description: form.description.trim(),
        current_area: form.current_area,
        category: form.category,
        priority: form.priority,
        asset_name: form.asset_name.trim() || null,
        asset_tag: form.asset_tag.trim() || null,
        photo_path: photoPath,
        photo_name: photoPath ? photoFile?.name ?? null : null,
      };
      const created = await createCase(payload).unwrap();
      navigate(`/app/sst/comunicacion?caso=${created.case.id}`, {
        state: {
          notice: `Caso ${created.case.case_number} creado en el área ${
            created.case.current_area
          }.`,
        },
      });
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo crear el caso.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel panel--module sst-case-page">
      <nav className="sst-case-page__breadcrumb" aria-label="Ruta de navegación">
        <span>Casos por áreas</span>
        <span aria-hidden="true">/</span>
        <span>Nuevo caso</span>
      </nav>

      <div className="sst-case-page__header">
        <div>
          <span className="eyebrow">GLPI · Mesa de ayuda por áreas</span>
          <h2>Nuevo caso</h2>
          <p>
            Describe la situación, adjunta una foto o PDF si aplica y elige el
            área inicial. El caso se abre en una página completa para que puedas
            revisar toda la información sin ventanas emergentes.
          </p>
        </div>
        <Link to="/app/sst/comunicacion?vista=casos" className="button button--ghost button--small">
          Volver a la bandeja
        </Link>
      </div>

      {error && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <div className="sst-case-create-layout">
        <form className="sst-case-form" onSubmit={submit}>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Título del caso</span>
              <input
                className="input"
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
                placeholder="Ej. Silla ergonómica dañada en recepción"
                required
              />
            </label>
            <label className="field">
              <span>Área inicial</span>
              <select
                className="input"
                value={form.current_area}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    current_area: event.target.value as SstCaseArea,
                  }))
                }
              >
                {CASE_AREA_ORDER.map((area) => (
                  <option key={area} value={area}>
                    {areaLabel(area)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Categoría</span>
              <select
                className="input"
                value={form.category}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    category: event.target.value as SstCaseCategory,
                  }))
                }
              >
                {Object.entries(CASE_CATEGORY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Prioridad</span>
              <select
                className="input"
                value={form.priority}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    priority: event.target.value as SstCasePriority,
                  }))
                }
              >
                {Object.entries(CASE_PRIORITY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Activo o ubicación</span>
              <input
                className="input"
                value={form.asset_name}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    asset_name: event.target.value,
                  }))
                }
                placeholder="Silla, computador, punto de red, área"
              />
            </label>
            <label className="field">
              <span>Placa o código</span>
              <input
                className="input"
                value={form.asset_tag}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    asset_tag: event.target.value,
                  }))
                }
                placeholder="Opcional"
              />
            </label>
          </div>

          <label className="field">
            <span>Descripción</span>
            <textarea
              className="input"
              rows={6}
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              placeholder="Describe qué pasó, dónde y qué necesita el solicitante."
              required
            />
          </label>

          <label className="field">
            <span>Foto o soporte (PNG, JPG, WEBP o PDF, máximo 10 MB)</span>
            <input
              className="input"
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              onChange={(event) =>
                setPhotoFile(event.target.files?.[0] ?? null)
              }
            />
          </label>
          {photoFile && (
            <p className="table-secondary">
              Archivo seleccionado: <strong>{photoFile.name}</strong>
            </p>
          )}

          <div className="row-actions">
            <button
              type="submit"
              className="button button--primary"
              disabled={saving || createState.isLoading}
            >
              {saving || createState.isLoading ? 'Creando caso…' : 'Crear caso'}
            </button>
            <button
              type="button"
              className="button button--ghost"
              onClick={cancel}
            >
              Cancelar
            </button>
          </div>
        </form>

        <aside className="sst-case-create-help">
          <h3>Cómo se gestiona</h3>
          <ol>
            <li>Reporta la situación y adjunta la foto o el PDF.</li>
            <li>El área inicial revisa el caso y define la atención.</li>
            <li>
              Si no puede resolverlo, lo remite al área correspondiente con
              motivo y notas.
            </li>
            <li>
              Cada movimiento conserva fecha, responsable, comentarios y
              notificación interna.
            </li>
          </ol>
          <h3>Ejemplo de ruta</h3>
          <p>
            Silla dañada reportada a SST → Mantenimiento evalúa la reparación →
            Activos fijos verifica inventario → Compras compra si no hay
            disponible.
          </p>
          <p className="table-secondary">
            El detalle del caso se abre en una página completa, no en una ventana
            emergente.
          </p>
        </aside>
      </div>
    </section>
  );
}
