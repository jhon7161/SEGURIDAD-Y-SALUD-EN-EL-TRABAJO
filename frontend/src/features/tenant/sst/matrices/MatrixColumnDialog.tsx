import { useEffect, useMemo, useState } from 'react';
import { FullScreenView } from '../../../../components/FullScreenView';
import { Alert } from '../../../../components/Alert';
import type {
  SstMatrixColumn,
  SstMatrixColumnType,
} from '../../../api/tenantApi';
import {
  MATRIX_COLUMN_TYPES,
  defaultColumnWidth,
  newColumnKey,
} from './matrixUtils';

interface MatrixColumnDialogProps {
  open: boolean;
  columns: SstMatrixColumn[];
  editing: SstMatrixColumn | null;
  onClose: () => void;
  onSave: (column: SstMatrixColumn) => void;
}

interface ColumnDraft {
  key: string;
  label: string;
  type: SstMatrixColumnType;
  width: string;
  optionsText: string;
  formula: string;
  required: boolean;
}

function draftFrom(
  column: SstMatrixColumn | null,
  columns: SstMatrixColumn[],
): ColumnDraft {
  return {
    key: column?.key ?? newColumnKey(columns),
    label: column?.label ?? '',
    type: column?.type ?? 'text',
    width: String(column?.width ?? defaultColumnWidth(column?.type ?? 'text')),
    optionsText: (column?.options ?? []).join('\n'),
    formula: column?.formula ?? '',
    required: column?.required ?? false,
  };
}

function parseOptions(text: string): string[] {
  const seen = new Set<string>();
  return text
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter((item) => {
      if (!item || seen.has(item)) return false;
      seen.add(item);
      return true;
    });
}

function formulaReferences(formula: string): string[] {
  return Array.from(formula.matchAll(/\{([A-Za-z][A-Za-z0-9_]*)\}/g)).map(
    (match) => match[1]!,
  );
}

export function MatrixColumnDialog({
  open,
  columns,
  editing,
  onClose,
  onSave,
}: MatrixColumnDialogProps) {
  const [draft, setDraft] = useState<ColumnDraft>(() =>
    draftFrom(editing, columns),
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(draftFrom(editing, columns));
      setError(null);
    }
    // Solo se reinicia al abrir o cambiar la columna en edición.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.key]);

  const availableColumns = useMemo(
    () => columns.filter((column) => column.key !== draft.key),
    [columns, draft.key],
  );

  function changeType(type: SstMatrixColumnType) {
    setDraft((current) => ({
      ...current,
      type,
      width: String(defaultColumnWidth(type)),
    }));
  }

  function save() {
    setError(null);
    const label = draft.label.trim();
    if (label.length < 2) {
      setError('Escribe un nombre de columna de al menos 2 caracteres.');
      return;
    }
    const options =
      draft.type === 'select' ? parseOptions(draft.optionsText) : undefined;
    if (draft.type === 'select' && (!options || options.length === 0)) {
      setError('Agrega al menos una opción para la lista.');
      return;
    }
    const formula = draft.type === 'formula' ? draft.formula.trim() : null;
    if (draft.type === 'formula') {
      if (!formula) {
        setError('Escribe la fórmula de la columna.');
        return;
      }
      const validKeys = new Set(availableColumns.map((column) => column.key));
      const unknown = formulaReferences(formula).filter(
        (key) => !validKeys.has(key),
      );
      if (unknown.length > 0) {
        setError(
          `La fórmula usa columnas que no existen: ${unknown.join(', ')}.`,
        );
        return;
      }
      const residual = formula.replace(/\{[A-Za-z][A-Za-z0-9_]*\}/g, '1');
      if (!/^[0-9+\-*/().\s]+$/.test(residual)) {
        setError(
          'La fórmula solo admite números, paréntesis, +, -, * y / con referencias {columna}.',
        );
        return;
      }
    }
    const width = Number(draft.width);
    onSave({
      key: draft.key,
      label,
      type: draft.type,
      width: Number.isFinite(width) && width > 0 ? width : defaultColumnWidth(draft.type),
      ...(options ? { options } : {}),
      ...(formula ? { formula } : {}),
      ...(draft.required ? { required: true } : {}),
    });
  }

  return (
    <FullScreenView
      open={open}
      title={editing ? 'Editar columna' : 'Nueva columna'}
      eyebrow="Matriz flexible"
      onClose={onClose}
    >
      <div className="form-grid form-grid--two">
        <label className="field">
          <span>Nombre de la columna *</span>
          <input
            className="input"
            value={draft.label}
            maxLength={140}
            placeholder="Ej.: Nivel de exposición"
            onChange={(event) =>
              setDraft((current) => ({ ...current, label: event.target.value }))
            }
          />
        </label>
        <label className="field">
          <span>Tipo de dato *</span>
          <select
            className="input"
            value={draft.type}
            onChange={(event) =>
              changeType(event.target.value as SstMatrixColumnType)
            }
          >
            {MATRIX_COLUMN_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
          <span className="table-secondary">
            {
              MATRIX_COLUMN_TYPES.find((type) => type.value === draft.type)
                ?.hint
            }
          </span>
        </label>
        <label className="field">
          <span>Ancho de la columna (px)</span>
          <input
            className="input"
            type="number"
            min={60}
            max={700}
            value={draft.width}
            onChange={(event) =>
              setDraft((current) => ({ ...current, width: event.target.value }))
            }
          />
        </label>
        <label className="field checkbox-field">
          <input
            type="checkbox"
            checked={draft.required}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                required: event.target.checked,
              }))
            }
          />
          <span>Marcar como obligatorio</span>
        </label>
      </div>

      {draft.type === 'select' && (
        <label className="field">
          <span>Opciones de la lista *</span>
          <textarea
            className="input"
            rows={4}
            value={draft.optionsText}
            placeholder={'Sí\nNo\nNo aplica'}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                optionsText: event.target.value,
              }))
            }
          />
          <span className="table-secondary">
            Una opción por línea. También puedes separarlas con comas.
          </span>
        </label>
      )}

      {draft.type === 'formula' && (
        <>
          <label className="field">
            <span>Fórmula *</span>
            <input
              className="input"
              value={draft.formula}
              placeholder="Ej.: {probabilidad} * {consecuencia}"
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  formula: event.target.value,
                }))
              }
            />
          </label>
          <div className="flex-matrix__reference">
            <span className="table-secondary">Columnas disponibles:</span>
            <div>
              {availableColumns.length === 0 && (
                <span className="table-secondary">Crea primero otras columnas.</span>
              )}
              {availableColumns.map((column) => (
                <button
                  key={column.key}
                  type="button"
                  className="flex-matrix__reference-chip"
                  onClick={() =>
                    setDraft((current) => ({
                      ...current,
                      formula: `${current.formula}${
                        current.formula.trim() ? ' ' : ''
                      }{${column.key}}`,
                    }))
                  }
                >
                  {`{${column.key}}`} · {column.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {error && <Alert tone="error">{error}</Alert>}

      <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="button button--ghost" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="button button--primary" onClick={save}>
          {editing ? 'Guardar columna' : 'Agregar columna'}
        </button>
      </div>
    </FullScreenView>
  );
}
