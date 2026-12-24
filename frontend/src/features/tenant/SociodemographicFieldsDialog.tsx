import { confirmAction } from '../../lib/confirm';
import { useState } from 'react';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import {
  useCreateSociodemographicFieldMutation,
  useDeleteSociodemographicFieldMutation,
  useGetSociodemographicFieldsQuery,
  useUpdateSociodemographicFieldMutation,
  type SociodemographicField,
  type SociodemographicFieldType,
} from '../api/tenantApi';

interface FieldForm {
  code: string;
  label: string;
  field_type: SociodemographicFieldType;
  options: string;
  help_text: string;
  is_required: boolean;
  is_active: boolean;
  sort_order: number;
}

function emptyForm(): FieldForm {
  return {
    code: '',
    label: '',
    field_type: 'text',
    options: '',
    help_text: '',
    is_required: false,
    is_active: true,
    sort_order: 0,
  };
}

interface SociodemographicFieldsDialogProps {
  open: boolean;
  onClose: () => void;
}

export function SociodemographicFieldsDialog({
  open,
  onClose,
}: SociodemographicFieldsDialogProps) {
  const { data } = useGetSociodemographicFieldsQuery(undefined, { skip: !open });
  const [createField, { isLoading: creating }] =
    useCreateSociodemographicFieldMutation();
  const [updateField, { isLoading: updating }] =
    useUpdateSociodemographicFieldMutation();
  const [deleteField] = useDeleteSociodemographicFieldMutation();
  const [editing, setEditing] = useState<SociodemographicField | null>(null);
  const [form, setForm] = useState<FieldForm>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fields = data?.items ?? [];

  function startCreate() {
    setEditing(null);
    setForm(emptyForm());
    setError(null);
    setNotice(null);
  }

  function startEdit(field: SociodemographicField) {
    setEditing(field);
    setForm({
      code: field.code,
      label: field.label,
      field_type: field.field_type,
      options: field.options.join(', '),
      help_text: field.help_text ?? '',
      is_required: field.is_required,
      is_active: field.is_active,
      sort_order: field.sort_order,
    });
    setError(null);
    setNotice(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const options = form.options
      .split(',')
      .map((option) => option.trim())
      .filter(Boolean);
    if (form.field_type === 'select' && options.length === 0) {
      setError('Agrega al menos una opción separada por comas.');
      return;
    }
    const body = {
      code: form.code.trim(),
      label: form.label.trim(),
      field_type: form.field_type,
      options,
      help_text: form.help_text.trim() || null,
      is_required: form.is_required,
      is_active: form.is_active,
      sort_order: form.sort_order,
    };
    try {
      if (editing) {
        await updateField({ id: editing.id, body }).unwrap();
        setNotice('Campo actualizado.');
      } else {
        await createField(body).unwrap();
        setNotice('Campo creado.');
      }
      setEditing(null);
      setForm(emptyForm());
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar el campo.'));
    }
  }

  async function handleDelete(field: SociodemographicField) {
    if (!await confirmAction(`¿Eliminar el campo "${field.label}"?`)) return;
    try {
      await deleteField(field.id).unwrap();
      setNotice('Campo eliminado.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo eliminar el campo.'));
    }
  }

  return (
    <FullScreenView
      open={open}
      title="Campos del perfil sociodemográfico"
      eyebrow="Configuración flexible por empresa"
      onClose={onClose}
      wide
    >
      <div className="form-section">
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
        <p className="form-note">
          Puedes agregar preguntas propias de tu sector, cambiar las opciones y
          definir cuáles son obligatorias. Los campos inactivos dejan de
          mostrarse, pero conservan los datos ya registrados.
        </p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Campo</th>
                <th>Código</th>
                <th>Tipo</th>
                <th>Obligatorio</th>
                <th>Activo</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {fields.map((field) => (
                <tr key={field.id}>
                  <td>
                    <div className="table-primary">{field.label}</div>
                    {field.help_text && (
                      <div className="table-secondary">{field.help_text}</div>
                    )}
                  </td>
                  <td>{field.code}</td>
                  <td>{field.field_type}</td>
                  <td>{field.is_required ? 'Sí' : 'No'}</td>
                  <td>
                    <span
                      className={
                        field.is_active ? 'badge badge--active' : 'badge badge--inactive'
                      }
                    >
                      {field.is_active ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="table-actions">
                    <div className="row-actions">
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => startEdit(field)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => void handleDelete(field)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {fields.length === 0 && (
                <tr>
                  <td colSpan={6} className="table-empty">
                    No hay campos configurados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <form className="form-section" onSubmit={handleSubmit}>
          <div className="form-section-heading">
            <h3>{editing ? 'Editar campo' : 'Nuevo campo'}</h3>
            <p>
              El código se usa para guardar el dato y no debería cambiar cuando
              ya hay información registrada.
            </p>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Etiqueta *</span>
              <input
                className="input"
                value={form.label}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, label: event.target.value }))
                }
                placeholder="Ej. ¿Practicas algún deporte?"
              />
            </label>
            <label className="field">
              <span>Código *</span>
              <input
                className="input"
                value={form.code}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, code: event.target.value }))
                }
                placeholder="ej. practica_deporte"
              />
            </label>
            <label className="field">
              <span>Tipo de campo</span>
              <select
                className="input"
                value={form.field_type}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    field_type: event.target.value as SociodemographicFieldType,
                  }))
                }
              >
                <option value="text">Texto corto</option>
                <option value="textarea">Texto largo</option>
                <option value="number">Número</option>
                <option value="date">Fecha</option>
                <option value="select">Lista de opciones</option>
                <option value="boolean">Sí / No</option>
              </select>
            </label>
            <label className="field">
              <span>Orden</span>
              <input
                className="input"
                type="number"
                min={0}
                value={form.sort_order}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    sort_order: Number(event.target.value),
                  }))
                }
              />
            </label>
            {form.field_type === 'select' && (
              <label className="field field--wide">
                <span>Opciones separadas por coma *</span>
                <input
                  className="input"
                  value={form.options}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, options: event.target.value }))
                  }
                  placeholder="opcion1, opcion2, opcion3"
                />
              </label>
            )}
            <label className="field field--wide">
              <span>Ayuda o descripción</span>
              <input
                className="input"
                value={form.help_text}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, help_text: event.target.value }))
                }
              />
            </label>
            <label className="field field--checkbox">
              <span>Obligatorio</span>
              <input
                type="checkbox"
                checked={form.is_required}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    is_required: event.target.checked,
                  }))
                }
              />
            </label>
            <label className="field field--checkbox">
              <span>Activo</span>
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    is_active: event.target.checked,
                  }))
                }
              />
            </label>
          </div>
          <div className="form-actions">
            {editing && (
              <button
                type="button"
                className="button button--ghost"
                onClick={startCreate}
              >
                Cancelar edición
              </button>
            )}
            <button
              type="submit"
              className="button button--primary"
              disabled={creating || updating}
            >
              {creating || updating
                ? 'Guardando…'
                : editing
                  ? 'Guardar cambios'
                  : 'Agregar campo'}
            </button>
          </div>
        </form>
      </div>
    </FullScreenView>
  );
}
