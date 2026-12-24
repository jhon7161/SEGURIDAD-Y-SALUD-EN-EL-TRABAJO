import { useState } from 'react';
import type { FormEvent } from 'react';
import { Alert } from '../../../components/Alert';
import { confirmAction } from '../../../lib/confirm';
import { queryErrorMessage } from '../../../lib/api';
import { formatDateOnly } from '../../../lib/format';
import {
  useCreateSstEquipmentItemMutation,
  useDeleteSstEquipmentItemMutation,
  useGetSstEquipmentItemsQuery,
  useUpdateSstEquipmentItemMutation,
  type SstEquipment,
  type SstEquipmentItem,
} from '../../api/tenantApi';
const TODAY_ISO = new Date().toISOString().slice(0, 10);
const SOON_DAYS = 30;

interface ItemDraft {
  name: string;
  quantity: string;
  unit: string;
  expires_on: string;
  notes: string;
}

function emptyDraft(): ItemDraft {
  return {
    name: '',
    quantity: '1',
    unit: 'unidad',
    expires_on: '',
    notes: '',
  };
}

function itemToDraft(item: SstEquipmentItem): ItemDraft {
  return {
    name: item.name,
    quantity: String(item.quantity),
    unit: item.unit,
    expires_on: item.expires_on ?? '',
    notes: item.notes ?? '',
  };
}

function daysUntil(date: string): number {
  return Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${TODAY_ISO}T00:00:00Z`)) /
      86_400_000,
  );
}

function expiryBadge(date: string | null) {
  if (!date) {
    return { className: 'badge badge--none', label: 'Sin vencimiento' };
  }
  const days = daysUntil(date);
  if (days < 0) {
    return { className: 'badge badge--rejected', label: 'Vencido' };
  }
  if (days <= SOON_DAYS) {
    return {
      className: 'badge badge--pending',
      label: `Por vencer · ${days} día(s)`,
    };
  }
  return { className: 'badge badge--approved', label: 'Vigente' };
}

interface EquipmentItemsPanelProps {
  equipment: SstEquipment;
  canManage: boolean;
}

export function EquipmentItemsPanel({
  equipment,
  canManage,
}: EquipmentItemsPanelProps) {
  const { data, isLoading } = useGetSstEquipmentItemsQuery(equipment.id);
  const [createItem, createState] = useCreateSstEquipmentItemMutation();
  const [updateItem, updateState] = useUpdateSstEquipmentItemMutation();
  const [deleteItem] = useDeleteSstEquipmentItemMutation();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ItemDraft>(emptyDraft);
  const [error, setError] = useState<string | null>(null);

  const items = data?.items ?? [];
  const saving = createState.isLoading || updateState.isLoading;

  function openCreate() {
    setEditingId(null);
    setDraft(emptyDraft());
    setError(null);
    setOpen(true);
  }

  function openEdit(item: SstEquipmentItem) {
    setEditingId(item.id);
    setDraft(itemToDraft(item));
    setError(null);
    setOpen(true);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (draft.name.trim().length < 2) {
      setError('Escribe el nombre del elemento.');
      return;
    }
    const body = {
      name: draft.name.trim(),
      quantity: Number(draft.quantity) || 0,
      unit: draft.unit.trim() || 'unidad',
      expires_on: draft.expires_on || null,
      notes: draft.notes.trim() || null,
    };
    try {
      if (editingId) {
        await updateItem({
          equipmentId: equipment.id,
          itemId: editingId,
          body,
        }).unwrap();
      } else {
        await createItem({ equipmentId: equipment.id, body }).unwrap();
      }
      setOpen(false);
      setEditingId(null);
      setDraft(emptyDraft());
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar el elemento.'));
    }
  }

  async function remove(item: SstEquipmentItem) {
    if (
      !(await confirmAction(
        `¿Quitar "${item.name}" del contenido de ${equipment.name}?`,
      ))
    ) {
      return;
    }
    setError(null);
    try {
      await deleteItem({
        equipmentId: equipment.id,
        itemId: item.id,
      }).unwrap();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo quitar el elemento.'));
    }
  }

  const expiringSoon = items.filter((item) => {
    if (!item.expires_on) return false;
    const days = daysUntil(item.expires_on);
    return days <= SOON_DAYS;
  }).length;

  return (
    <div className="equipment-items">
      <div className="equipment-items__head">
        <div>
          <h5>Contenido y vencimientos</h5>
          <p className="table-secondary">
            {items.length} elemento(s)
            {expiringSoon > 0
              ? ` · ${expiringSoon} vencido(s) o por vencer en ${SOON_DAYS} días`
              : ' · sin vencimientos próximos'}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            className="button button--primary button--small"
            onClick={openCreate}
          >
            Agregar elemento
          </button>
        )}
      </div>

      {error && !open && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {isLoading ? (
        <p className="table-secondary">Cargando contenido…</p>
      ) : items.length === 0 ? (
        <p className="table-secondary">
          Aún no hay elementos. Agrega medicamentos, insumos o absorbentes con
          su fecha de vencimiento.
        </p>
      ) : (
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Elemento</th>
                <th>Cantidad</th>
                <th>Vencimiento</th>
                <th>Estado</th>
                <th>Notas</th>
                {canManage && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const badge = expiryBadge(item.expires_on);
                return (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>
                      {item.quantity} {item.unit}
                    </td>
                    <td>{formatDateOnly(item.expires_on)}</td>
                    <td>
                      <span className={badge.className}>{badge.label}</span>
                    </td>
                    <td>{item.notes ?? '—'}</td>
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
                            className="button button--ghost button--small button--danger"
                            onClick={() => void remove(item)}
                          >
                            Quitar
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <form className="equipment-item-form" onSubmit={submit}>
          {error && (
            <Alert tone="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          <div className="form-grid form-grid--three">
            <label className="field">
              <span>Elemento *</span>
              <input
                className="input"
                value={draft.name}
                onChange={(event) =>
                  setDraft({ ...draft, name: event.target.value })
                }
                placeholder="Ej.: Gasa estéril 10x10"
                required
              />
            </label>
            <label className="field">
              <span>Cantidad</span>
              <input
                className="input"
                type="number"
                min={0}
                step="0.01"
                value={draft.quantity}
                onChange={(event) =>
                  setDraft({ ...draft, quantity: event.target.value })
                }
              />
            </label>
            <label className="field">
              <span>Unidad</span>
              <input
                className="input"
                value={draft.unit}
                onChange={(event) =>
                  setDraft({ ...draft, unit: event.target.value })
                }
                placeholder="unidad, caja, par"
              />
            </label>
            <label className="field">
              <span>Fecha de vencimiento</span>
              <input
                className="input"
                type="date"
                value={draft.expires_on}
                onChange={(event) =>
                  setDraft({ ...draft, expires_on: event.target.value })
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Notas</span>
              <input
                className="input"
                value={draft.notes}
                onChange={(event) =>
                  setDraft({ ...draft, notes: event.target.value })
                }
                placeholder="Lote, presentación o ubicación dentro del kit"
              />
            </label>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setOpen(false);
                setEditingId(null);
                setError(null);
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
                : editingId
                  ? 'Guardar elemento'
                  : 'Agregar elemento'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
