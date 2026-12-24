import { useState } from 'react';
import type { FormEvent } from 'react';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import { formatDateOnly } from '../../../lib/format';
import {
  useGetSstEquipmentExpirationsQuery,
  useUpdateSstEquipmentItemMutation,
  type SstEquipmentExpiration,
} from '../../api/tenantApi';

type ExpiryRange = '30' | '60' | '90' | 'all';

const RANGE_LABELS: Record<ExpiryRange, string> = {
  '30': 'Vencidos y próximos 30 días',
  '60': 'Vencidos y próximos 60 días',
  '90': 'Vencidos y próximos 90 días',
  all: 'Todo el inventario',
};

function expiryBadge(days: number) {
  if (days < 0) {
    return {
      className: 'badge badge--rejected',
      label: `Vencido ${Math.abs(days)} d`,
    };
  }
  if (days <= 30) {
    return {
      className: 'badge badge--rejected',
      label: `Vence en ${days} d`,
    };
  }
  if (days <= 60) {
    return {
      className: 'badge badge--pending',
      label: `Vence en ${days} d`,
    };
  }
  return { className: 'badge badge--approved', label: `Vence en ${days} d` };
}

function oneYearFromToday(): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 1);
  return date.toISOString().slice(0, 10);
}

function EquipmentExpirationsTable({
  items,
  canManage,
  onReplenish,
}: {
  items: SstEquipmentExpiration[];
  canManage: boolean;
  onReplenish: (item: SstEquipmentExpiration) => void;
}) {
  return (
    <div className="table-wrap" tabIndex={0}>
      <table className="data-table data-table--wide equipment-expirations__table">
        <thead>
          <tr>
            <th>Elemento</th>
            <th>Botiquín / kit</th>
            <th>Ubicación</th>
            <th>Cantidad</th>
            <th>Vence</th>
            <th>Alerta</th>
            {canManage && <th>Acciones</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const badge = expiryBadge(item.days_to_expire);
            return (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>
                  <strong>{item.equipment_name}</strong>
                  <div className="table-secondary">
                    {item.category ?? 'Sin categoría'}
                  </div>
                </td>
                <td>
                  {item.site_name ?? 'Sin sede'}
                  <div className="table-secondary">
                    {item.area_name ?? 'Sin área'}
                    {item.location_detail ? ` · ${item.location_detail}` : ''}
                  </div>
                </td>
                <td>
                  {item.quantity} {item.unit}
                </td>
                <td>{formatDateOnly(item.expires_on)}</td>
                <td>
                  <span className={badge.className}>{badge.label}</span>
                </td>
                {canManage && (
                  <td>
                    <button
                      type="button"
                      className="button button--primary button--small"
                      onClick={() => onReplenish(item)}
                    >
                      Reponer en botiquín
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

interface EquipmentExpirationsPanelProps {
  canManage?: boolean;
  defaultOpen?: boolean;
}

export function EquipmentExpirationsPanel({
  canManage = false,
  defaultOpen = false,
}: EquipmentExpirationsPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [range, setRange] = useState<ExpiryRange>('90');
  const [notice, setNotice] = useState<string | null>(null);
  const [replenish, setReplenish] =
    useState<SstEquipmentExpiration | null>(null);
  const [replenishQuantity, setReplenishQuantity] = useState('');
  const [replenishExpiry, setReplenishExpiry] = useState(oneYearFromToday);
  const [replenishNotes, setReplenishNotes] = useState('');
  const [replenishError, setReplenishError] = useState<string | null>(null);
  const [updateItem, updateState] = useUpdateSstEquipmentItemMutation();

  const query = useGetSstEquipmentExpirationsQuery(
    open
      ? range === 'all'
        ? { include_expired: true }
        : { within_days: Number(range), include_expired: true }
      : undefined,
    { skip: !open },
  );
  const items = query.data?.items ?? [];

  function openReplenish(item: SstEquipmentExpiration) {
    setReplenish(item);
    setReplenishQuantity(String(item.quantity));
    setReplenishExpiry(oneYearFromToday());
    setReplenishNotes(`Reposición de ${item.name}`);
    setReplenishError(null);
  }

  async function handleReplenish(event: FormEvent) {
    event.preventDefault();
    if (!replenish) return;
    setReplenishError(null);
    if (!replenishExpiry) {
      setReplenishError('Selecciona la nueva fecha de vencimiento.');
      return;
    }
    try {
      await updateItem({
        equipmentId: replenish.equipment_id,
        itemId: replenish.id,
        body: {
          quantity: Number(replenishQuantity) || 0,
          expires_on: replenishExpiry,
          notes: replenishNotes.trim() || null,
        },
      }).unwrap();
      setNotice(
        `${replenish.name} se actualizó en ${replenish.equipment_name}.`,
      );
      setReplenish(null);
    } catch (err) {
      setReplenishError(
        queryErrorMessage(err, 'No se pudo reponer el elemento.'),
      );
    }
  }

  return (
    <section className="equipment-expirations">
      <div className="equipment-expirations__head">
        <div>
          <h4>Vencimientos de botiquines y kits</h4>
          <p className="table-secondary">
            Consulta los elementos próximos a vencer y reponlos directamente en
            el botiquín o kit al que pertenecen.
          </p>
        </div>
        <div className="row-actions">
          {open && (
            <select
              className="input input--compact"
              value={range}
              onChange={(event) =>
                setRange(event.target.value as ExpiryRange)
              }
              aria-label="Rango de vencimiento"
            >
              {Object.entries(RANGE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => setOpen((current) => !current)}
          >
            {open ? 'Ocultar vencimientos' : 'Escanear vencimientos'}
          </button>
        </div>
      </div>

      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      {open && (
        <>
          {query.isLoading && (
            <p className="table-secondary">Buscando vencimientos…</p>
          )}
          {query.isError && (
            <p className="alert alert--error" role="alert">
              No se pudieron consultar los vencimientos.
            </p>
          )}
          {!query.isLoading && !query.isError && items.length === 0 && (
            <p className="table-secondary">
              No hay elementos próximos a vencer en este rango.
            </p>
          )}
          {!query.isLoading && !query.isError && items.length > 0 && (
            <EquipmentExpirationsTable
              items={items}
              canManage={canManage}
              onReplenish={openReplenish}
            />
          )}
        </>
      )}

      <FullScreenView
        open={Boolean(replenish)}
        title="Reponer elemento en el botiquín"
        eyebrow={replenish?.equipment_name ?? 'Botiquín / kit'}
        onClose={() => {
          setReplenish(null);
          setReplenishError(null);
        }}
      >
        {replenish && (
          <form className="form-section" onSubmit={handleReplenish}>
            {replenishError && (
              <Alert tone="error" onClose={() => setReplenishError(null)}>
                {replenishError}
              </Alert>
            )}
            <div className="form-section-heading">
              <div>
                <span className="eyebrow">Reposición de insumo</span>
                <h3>{replenish.name}</h3>
                <p>
                  El elemento se actualizará en{' '}
                  <strong>{replenish.equipment_name}</strong>
                  {replenish.location_detail
                    ? ` · ${replenish.location_detail}`
                    : ''}
                  . Dejará de aparecer como próximo a vencer.
                </p>
              </div>
            </div>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Botiquín / kit</span>
                <input
                  className="input"
                  value={replenish.equipment_name}
                  readOnly
                />
              </label>
              <label className="field">
                <span>Elemento</span>
                <input className="input" value={replenish.name} readOnly />
              </label>
              <label className="field">
                <span>Cantidad repuesta</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  step="0.01"
                  value={replenishQuantity}
                  onChange={(event) =>
                    setReplenishQuantity(event.target.value)
                  }
                />
              </label>
              <label className="field">
                <span>Nuevo vencimiento *</span>
                <input
                  className="input"
                  type="date"
                  required
                  value={replenishExpiry}
                  onChange={(event) => setReplenishExpiry(event.target.value)}
                />
              </label>
              <label className="field field--span-2">
                <span>Notas / lote</span>
                <input
                  className="input"
                  value={replenishNotes}
                  onChange={(event) => setReplenishNotes(event.target.value)}
                />
              </label>
            </div>
            <div className="form-actions">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setReplenish(null)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="button button--primary"
                disabled={updateState.isLoading}
              >
                {updateState.isLoading
                  ? 'Actualizando…'
                  : 'Reponer en este botiquín'}
              </button>
            </div>
          </form>
        )}
      </FullScreenView>
    </section>
  );
}
