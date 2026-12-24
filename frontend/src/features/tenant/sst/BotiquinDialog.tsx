import { useState } from 'react';
import type { FormEvent } from 'react';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import {
  useCreateSstEquipmentItemMutation,
  useCreateSstEquipmentMutation,
  useUpdateSstEquipmentMutation,
  type CreateSstEquipmentInput,
  type SstEquipment,
  type SstEquipmentStatus,
} from '../../api/tenantApi';

interface SiteOption {
  id: string;
  name: string;
}

interface AreaOption {
  id: string;
  name: string;
  site_id: string | null;
}

interface KitItemDraft {
  key: string;
  name: string;
  quantity: string;
  unit: string;
  expires_on: string;
  notes: string;
}

interface KitForm {
  name: string;
  code: string;
  kitType: string;
  responsible: string;
  siteId: string;
  areaId: string;
  location: string;
  acquisitionDate: string;
  status: SstEquipmentStatus;
  notes: string;
}

const KIT_TYPES = ['Fijo', 'Portátil', 'Vehículo', 'Obra', 'Otro'];

function textDetail(
  details: Record<string, unknown> | undefined,
  key: string,
): string {
  const value = details?.[key];
  return typeof value === 'string' ? value : '';
}

function emptyForm(equipment: SstEquipment | null): KitForm {
  return {
    name: equipment?.name ?? '',
    code: equipment?.code ?? '',
    kitType: textDetail(equipment?.details, 'kit_type') || 'Fijo',
    responsible: textDetail(equipment?.details, 'responsible'),
    siteId: equipment?.site_id ?? '',
    areaId: equipment?.area_id ?? '',
    location: equipment?.location_detail ?? '',
    acquisitionDate: equipment?.acquisition_date ?? '',
    status: equipment?.status ?? 'active',
    notes: equipment?.notes ?? '',
  };
}

function emptyItem(): KitItemDraft {
  return {
    key: crypto.randomUUID(),
    name: '',
    quantity: '1',
    unit: 'unidad',
    expires_on: '',
    notes: '',
  };
}

interface BotiquinDialogProps {
  equipment: SstEquipment | null;
  sites: SiteOption[];
  areas: AreaOption[];
  onClose: () => void;
  onSaved: (id: string) => void;
}

export function BotiquinDialog({
  equipment,
  sites,
  areas,
  onClose,
  onSaved,
}: BotiquinDialogProps) {
  const isEditing = Boolean(equipment);
  const [form, setForm] = useState<KitForm>(() => emptyForm(equipment));
  const [items, setItems] = useState<KitItemDraft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [createEquipment, createState] = useCreateSstEquipmentMutation();
  const [updateEquipment, updateState] = useUpdateSstEquipmentMutation();
  const [createItem, createItemState] = useCreateSstEquipmentItemMutation();

  const saving =
    createState.isLoading || updateState.isLoading || createItemState.isLoading;

  const formAreas = form.siteId
    ? areas.filter((area) => !area.site_id || area.site_id === form.siteId)
    : areas;

  function updateItem(key: string, patch: Partial<KitItemDraft>) {
    setItems((current) =>
      current.map((item) =>
        item.key === key ? { ...item, ...patch } : item,
      ),
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (form.name.trim().length < 2) {
      setError('Escribe el nombre del botiquín.');
      return;
    }
    try {
      const body: CreateSstEquipmentInput = {
        name: form.name.trim(),
        code: form.code.trim() || null,
        category: 'Botiquín',
        site_id: form.siteId || null,
        area_id: form.areaId || null,
        location_detail: form.location.trim() || null,
        acquisition_date: form.acquisitionDate || null,
        status: form.status,
        notes: form.notes.trim() || null,
        details: {
          ...(equipment?.details ?? {}),
          kit_type: form.kitType,
          responsible: form.responsible.trim() || null,
        },
      };
      let equipmentId = equipment?.id ?? null;
      if (equipmentId) {
        await updateEquipment({ id: equipmentId, body }).unwrap();
      } else {
        const created = await createEquipment(body).unwrap();
        equipmentId = created.id;
        for (const item of items) {
          if (item.name.trim().length < 2) continue;
          await createItem({
            equipmentId: created.id,
            body: {
              name: item.name.trim(),
              quantity: Number(item.quantity) || 0,
              unit: item.unit.trim() || 'unidad',
              expires_on: item.expires_on || null,
              notes: item.notes.trim() || null,
            },
          }).unwrap();
        }
      }
      if (equipmentId) onSaved(equipmentId);
      onClose();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar el botiquín.'));
    }
  }

  return (
    <FullScreenView
      open
      title={isEditing ? 'Editar botiquín' : 'Nuevo botiquín'}
      eyebrow="SST · Botiquines"
      wide
      onClose={onClose}
    >
      <form className="form-section" onSubmit={handleSubmit}>
        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        <div className="form-section-heading">
          <div>
            <span className="eyebrow">Recurso de primeros auxilios</span>
            <h3>Datos del botiquín</h3>
            <p>
              Registra solo la información del botiquín y, si es nuevo, su
              contenido inicial con fechas de vencimiento.
            </p>
          </div>
        </div>

        {isEditing && (
          <Alert tone="info">
            El contenido y los vencimientos se editan desde la ficha del
            botiquín, en la sección <strong>Contenido y vencimientos</strong>.
          </Alert>
        )}

        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Nombre del botiquín *</span>
            <input
              className="input"
              required
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
              placeholder="Ej.: Botiquín recepción"
            />
          </label>
          <label className="field">
            <span>Código o placa</span>
            <input
              className="input"
              value={form.code}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  code: event.target.value,
                }))
              }
              placeholder="Ej.: BOT-001"
            />
          </label>
          <label className="field">
            <span>Tipo de botiquín</span>
            <select
              className="input"
              value={form.kitType}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  kitType: event.target.value,
                }))
              }
            >
              {KIT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Responsable</span>
            <input
              className="input"
              value={form.responsible}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  responsible: event.target.value,
                }))
              }
              placeholder="Persona o cargo responsable del botiquín"
            />
          </label>
          <label className="field">
            <span>Sede</span>
            <select
              className="input"
              value={form.siteId}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  siteId: event.target.value,
                  areaId: '',
                }))
              }
            >
              <option value="">Sin sede</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Área</span>
            <select
              className="input"
              value={form.areaId}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  areaId: event.target.value,
                }))
              }
            >
              <option value="">Sin área</option>
              {formAreas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Ubicación específica</span>
            <input
              className="input"
              value={form.location}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  location: event.target.value,
                }))
              }
              placeholder="Ej.: Pasillo 2, junto a recepción"
            />
          </label>
          <label className="field">
            <span>Fecha de dotación</span>
            <input
              className="input"
              type="date"
              value={form.acquisitionDate}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  acquisitionDate: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              value={form.status}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  status: event.target.value as SstEquipmentStatus,
                }))
              }
            >
              <option value="active">Activo</option>
              <option value="retired">De baja</option>
            </select>
          </label>
          <label className="field field--span-2">
            <span>Observaciones</span>
            <textarea
              className="input"
              rows={3}
              value={form.notes}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  notes: event.target.value,
                }))
              }
              placeholder="Ubicación, llave de acceso, responsable suplente u observaciones"
            />
          </label>
        </div>

        {!isEditing && (
          <div className="kit-initial-items">
            <div className="form-section-heading">
              <div>
                <span className="eyebrow">Contenido inicial</span>
                <h3>Elementos del botiquín</h3>
                <p>
                  Puedes dejar el contenido para después. Si lo agregas ahora,
                  cada elemento queda con su cantidad y vencimiento.
                </p>
              </div>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => setItems((current) => [...current, emptyItem()])}
              >
                Agregar elemento
              </button>
            </div>

            {items.length === 0 ? (
              <p className="table-secondary">
                Sin elementos iniciales. Podrás agregarlos desde la ficha del
                botiquín.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="data-table kit-initial-items__table">
                  <thead>
                    <tr>
                      <th>Elemento</th>
                      <th>Cantidad</th>
                      <th>Unidad</th>
                      <th>Vencimiento</th>
                      <th>Notas</th>
                      <th>Quitar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.key}>
                        <td>
                          <input
                            className="input"
                            value={item.name}
                            onChange={(event) =>
                              updateItem(item.key, {
                                name: event.target.value,
                              })
                            }
                            placeholder="Ej.: Gasa estéril 10x10"
                          />
                        </td>
                        <td>
                          <input
                            className="input kit-quantity-input"
                            type="number"
                            min={0}
                            step="0.01"
                            value={item.quantity}
                            onChange={(event) =>
                              updateItem(item.key, {
                                quantity: event.target.value,
                              })
                            }
                          />
                        </td>
                        <td>
                          <input
                            className="input"
                            value={item.unit}
                            onChange={(event) =>
                              updateItem(item.key, {
                                unit: event.target.value,
                              })
                            }
                          />
                        </td>
                        <td>
                          <input
                            className="input"
                            type="date"
                            value={item.expires_on}
                            onChange={(event) =>
                              updateItem(item.key, {
                                expires_on: event.target.value,
                              })
                            }
                          />
                        </td>
                        <td>
                          <input
                            className="input"
                            value={item.notes}
                            onChange={(event) =>
                              updateItem(item.key, {
                                notes: event.target.value,
                              })
                            }
                            placeholder="Lote o presentación"
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="button button--ghost button--small button--danger"
                            onClick={() =>
                              setItems((current) =>
                                current.filter(
                                  (candidate) => candidate.key !== item.key,
                                ),
                              )
                            }
                          >
                            Quitar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <div className="form-actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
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
              : isEditing
                ? 'Guardar cambios'
                : 'Crear botiquín'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
