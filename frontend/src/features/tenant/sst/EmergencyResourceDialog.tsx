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

export type EmergencyResourceKind =
  | 'extintor'
  | 'gabinete'
  | 'camilla'
  | 'derrame'
  | 'especial';

interface SiteOption {
  id: string;
  name: string;
}

interface AreaOption {
  id: string;
  name: string;
  site_id: string | null;
}

interface ResourceDetails {
  extinguisher_type: string;
  capacity_kg: string;
  recharge_date: string;
  hydrostatic_test_date: string;
  collar_shape: string;
  collar_color: string;
  cabinet_type: string;
  pipe_gauge: string;
  water_points: string;
  has_axe: boolean;
  hose_length_m: string;
  hose_diameter: string;
  last_review_date: string;
  next_review_date: string;
  stretcher_type: string;
  has_spider: boolean;
  has_cervical_collar: boolean;
  has_limb_immobilizers: boolean;
  has_straps: boolean;
  special_type: string;
  battery_expiry: string;
  pad_expiry: string;
  last_test_date: string;
  next_test_date: string;
  description: string;
}

interface KitItemDraft {
  key: string;
  name: string;
  quantity: string;
  unit: string;
  expires_on: string;
  notes: string;
}

interface ResourceForm {
  name: string;
  code: string;
  brand: string;
  model: string;
  serialNumber: string;
  siteId: string;
  areaId: string;
  location: string;
  responsible: string;
  acquisitionDate: string;
  status: SstEquipmentStatus;
  notes: string;
  details: ResourceDetails;
}

const KIND_META: Record<
  EmergencyResourceKind,
  {
    title: string;
    category: string;
    eyebrow: string;
    description: string;
  }
> = {
  extintor: {
    title: 'extintor',
    category: 'Extintor',
    eyebrow: 'SST · Extintores',
    description:
      'Registra agente, capacidad, recarga, prueba hidrostática y collarín. Sin campos de maquinaria ni riesgos genéricos.',
  },
  gabinete: {
    title: 'gabinete',
    category: 'Gabinete',
    eyebrow: 'SST · Gabinetes e hidrantes',
    description:
      'Registra tipo de gabinete, calibre de tubos, puntos de agua, hacha, manguera y revisiones.',
  },
  camilla: {
    title: 'camilla',
    category: 'Camilla',
    eyebrow: 'SST · Camillas',
    description:
      'Registra tipo de camilla, araña, collarín cervical, inmovilizadores de extremidades y correas.',
  },
  derrame: {
    title: 'kit de derrames',
    category: 'Kit de derrames',
    eyebrow: 'SST · Kits de derrames',
    description:
      'Registra el kit y su contenido inicial con fechas de vencimiento, igual que un botiquín.',
  },
  especial: {
    title: 'equipo especial',
    category: 'Equipo especial',
    eyebrow: 'SST · Equipos especiales',
    description:
      'Detectores de humo, DEA y otros recursos especiales para atender emergencias.',
  },
};

const SPECIAL_TYPES = [
  { value: 'detector_humo', label: 'Detector de humo' },
  { value: 'dea', label: 'DEA / desfibrilador' },
  { value: 'otro', label: 'Otro equipo especial' },
];

const EMPTY_DETAILS: ResourceDetails = {
  extinguisher_type: '',
  capacity_kg: '',
  recharge_date: '',
  hydrostatic_test_date: '',
  collar_shape: '',
  collar_color: '',
  cabinet_type: '',
  pipe_gauge: '',
  water_points: '',
  has_axe: false,
  hose_length_m: '',
  hose_diameter: '',
  last_review_date: '',
  next_review_date: '',
  stretcher_type: '',
  has_spider: false,
  has_cervical_collar: false,
  has_limb_immobilizers: false,
  has_straps: false,
  special_type: 'detector_humo',
  battery_expiry: '',
  pad_expiry: '',
  last_test_date: '',
  next_test_date: '',
  description: '',
};

function textValue(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : '';
}

function boolValue(value: unknown): boolean {
  return value === true || value === 'true';
}

function detailsFromRecord(
  value: Record<string, unknown> | null | undefined,
): ResourceDetails {
  const source = value ?? {};
  return {
    extinguisher_type: textValue(source.extinguisher_type),
    capacity_kg: textValue(source.capacity_kg),
    recharge_date: textValue(source.recharge_date),
    hydrostatic_test_date: textValue(source.hydrostatic_test_date),
    collar_shape: textValue(source.collar_shape),
    collar_color: textValue(source.collar_color),
    cabinet_type: textValue(source.cabinet_type),
    pipe_gauge: textValue(source.pipe_gauge),
    water_points: textValue(source.water_points),
    has_axe: boolValue(source.has_axe),
    hose_length_m: textValue(source.hose_length_m),
    hose_diameter: textValue(source.hose_diameter),
    last_review_date: textValue(source.last_review_date),
    next_review_date: textValue(source.next_review_date),
    stretcher_type: textValue(source.stretcher_type),
    has_spider: boolValue(source.has_spider),
    has_cervical_collar: boolValue(source.has_cervical_collar),
    has_limb_immobilizers: boolValue(source.has_limb_immobilizers),
    has_straps: boolValue(source.has_straps),
    special_type: textValue(source.special_type),
    battery_expiry: textValue(source.battery_expiry),
    pad_expiry: textValue(source.pad_expiry),
    last_test_date: textValue(source.last_test_date),
    next_test_date: textValue(source.next_test_date),
    description: textValue(source.description),
  };
}

function detailsPayload(details: ResourceDetails): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(details).filter(([, value]) => {
      if (typeof value === 'boolean') return true;
      return typeof value === 'string' && value.trim().length > 0;
    }),
  );
}

function emptyForm(
  kind: EmergencyResourceKind,
  equipment: SstEquipment | null,
): ResourceForm {
  return {
    name: equipment?.name ?? '',
    code: equipment?.code ?? '',
    brand: equipment?.brand ?? '',
    model: equipment?.model ?? '',
    serialNumber: equipment?.serial_number ?? '',
    siteId: equipment?.site_id ?? '',
    areaId: equipment?.area_id ?? '',
    location: equipment?.location_detail ?? '',
    responsible:
      textValue(equipment?.details?.responsible) ??
      '',
    acquisitionDate: equipment?.acquisition_date ?? '',
    status: equipment?.status ?? 'active',
    notes: equipment?.notes ?? '',
    details: {
      ...EMPTY_DETAILS,
      ...detailsFromRecord(equipment?.details),
      special_type:
        textValue(equipment?.details?.special_type) ||
        (kind === 'especial' ? 'detector_humo' : ''),
    },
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

interface EmergencyResourceDialogProps {
  kind: EmergencyResourceKind;
  equipment: SstEquipment | null;
  sites: SiteOption[];
  areas: AreaOption[];
  onClose: () => void;
  onSaved: (id: string) => void;
}

export function EmergencyResourceDialog({
  kind,
  equipment,
  sites,
  areas,
  onClose,
  onSaved,
}: EmergencyResourceDialogProps) {
  const meta = KIND_META[kind];
  const isEditing = Boolean(equipment);
  const [form, setForm] = useState<ResourceForm>(() =>
    emptyForm(kind, equipment),
  );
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
  const showBrand = kind === 'extintor' || kind === 'especial';
  const showItems = kind === 'derrame' && !isEditing;

  function updateDetail<K extends keyof ResourceDetails>(
    key: K,
    value: ResourceDetails[K],
  ) {
    setForm((current) => ({
      ...current,
      details: { ...current.details, [key]: value },
    }));
  }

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
      setError(`Escribe el nombre del ${meta.title}.`);
      return;
    }
    try {
      const body: CreateSstEquipmentInput = {
        name: form.name.trim(),
        code: form.code.trim() || null,
        category: meta.category,
        brand: showBrand ? form.brand.trim() || null : null,
        model: showBrand ? form.model.trim() || null : null,
        serial_number: showBrand
          ? form.serialNumber.trim() || null
          : null,
        site_id: form.siteId || null,
        area_id: form.areaId || null,
        location_detail: form.location.trim() || null,
        acquisition_date: form.acquisitionDate || null,
        status: form.status,
        notes: form.notes.trim() || null,
        details: {
          ...(equipment?.details ?? {}),
          ...detailsPayload(form.details),
          ...(kind === 'derrame' ? { kit_type: 'Kit de derrames' } : {}),
          ...(form.responsible.trim()
            ? { responsible: form.responsible.trim() }
            : {}),
        },
      };
      let equipmentId = equipment?.id ?? null;
      if (equipmentId) {
        await updateEquipment({ id: equipmentId, body }).unwrap();
      } else {
        const created = await createEquipment(body).unwrap();
        equipmentId = created.id;
        if (showItems) {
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
      }
      if (equipmentId) onSaved(equipmentId);
      onClose();
    } catch (err) {
      setError(queryErrorMessage(err, `No se pudo guardar el ${meta.title}.`));
    }
  }

  const title = isEditing
    ? `Editar ${meta.title}`
    : `Nuevo ${meta.title}`;

  return (
    <FullScreenView
      open
      title={title}
      eyebrow={meta.eyebrow}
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
            <span className="eyebrow">Recurso de emergencia</span>
            <h3>{title}</h3>
            <p>{meta.description}</p>
          </div>
        </div>

        {isEditing && kind === 'derrame' && (
          <Alert tone="info">
            El contenido y los vencimientos se editan desde la ficha del kit, en
            la sección <strong>Contenido y vencimientos</strong>.
          </Alert>
        )}

        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Nombre del {meta.title} *</span>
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
              placeholder={`Ej.: ${meta.title} principal`}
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
              placeholder="Ej.: EXT-001"
            />
          </label>

          {kind === 'especial' && (
            <label className="field">
              <span>Tipo de equipo especial</span>
              <select
                className="input"
                value={form.details.special_type}
                onChange={(event) =>
                  updateDetail('special_type', event.target.value)
                }
              >
                {SPECIAL_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {showBrand && (
            <>
              <label className="field">
                <span>Marca</span>
                <input
                  className="input"
                  value={form.brand}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      brand: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Modelo</span>
                <input
                  className="input"
                  value={form.model}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      model: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Serial</span>
                <input
                  className="input"
                  value={form.serialNumber}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      serialNumber: event.target.value,
                    }))
                  }
                />
              </label>
            </>
          )}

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
          {(kind === 'derrame' || kind === 'especial') && (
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
                placeholder="Persona o cargo responsable"
              />
            </label>
          )}
          <label className="field">
            <span>Fecha de adquisición</span>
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
              <option value="in_maintenance">En mantenimiento</option>
              <option value="retired">De baja</option>
            </select>
          </label>
          <label className="field field--span-2">
            <span>Observaciones</span>
            <textarea
              className="input"
              rows={2}
              value={form.notes}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  notes: event.target.value,
                }))
              }
            />
          </label>
        </div>

        {kind === 'extintor' && (
          <fieldset className="equipment-specific-fieldset">
            <legend>Ficha del extintor</legend>
            <div className="form-grid form-grid--three">
              <label className="field">
                <span>Tipo / agente extintor</span>
                <select
                  className="input"
                  value={form.details.extinguisher_type}
                  onChange={(event) =>
                    updateDetail('extinguisher_type', event.target.value)
                  }
                >
                  <option value="">Selecciona el agente</option>
                  <option value="ABC">ABC · polvo químico seco</option>
                  <option value="BC">BC · polvo químico seco</option>
                  <option value="CO2">CO2 · dióxido de carbono</option>
                  <option value="Agua">Agua presurizada</option>
                  <option value="Espuma">Espuma AFFF</option>
                  <option value="Clase D">Clase D · metales combustibles</option>
                  <option value="Clase K">Clase K · grasas de cocina</option>
                </select>
              </label>
              <label className="field">
                <span>Capacidad (kg o lb)</span>
                <input
                  className="input"
                  value={form.details.capacity_kg}
                  onChange={(event) =>
                    updateDetail('capacity_kg', event.target.value)
                  }
                  placeholder="Ej.: 9 kg / 20 lb"
                />
              </label>
              <label className="field">
                <span>Última recarga</span>
                <input
                  className="input"
                  type="date"
                  value={form.details.recharge_date}
                  onChange={(event) =>
                    updateDetail('recharge_date', event.target.value)
                  }
                />
              </label>
              <label className="field">
                <span>Última prueba hidrostática</span>
                <input
                  className="input"
                  type="date"
                  value={form.details.hydrostatic_test_date}
                  onChange={(event) =>
                    updateDetail('hydrostatic_test_date', event.target.value)
                  }
                />
              </label>
              <label className="field">
                <span>Forma del collarín</span>
                <select
                  className="input"
                  value={form.details.collar_shape}
                  onChange={(event) =>
                    updateDetail('collar_shape', event.target.value)
                  }
                >
                  <option value="">Sin registrar</option>
                  <option value="Circular">Circular</option>
                  <option value="Rectangular">Rectangular</option>
                  <option value="Cuadrado">Cuadrado</option>
                  <option value="Hexagonal">Hexagonal</option>
                  <option value="Triangular">Triangular</option>
                  <option value="Estrella">Estrella</option>
                  <option value="Otro">Otro</option>
                </select>
              </label>
              <label className="field">
                <span>Color del collarín</span>
                <select
                  className="input"
                  value={form.details.collar_color}
                  onChange={(event) =>
                    updateDetail('collar_color', event.target.value)
                  }
                >
                  <option value="">Sin registrar</option>
                  <option value="Rojo">Rojo</option>
                  <option value="Amarillo">Amarillo</option>
                  <option value="Verde">Verde</option>
                  <option value="Blanco">Blanco</option>
                  <option value="Azul">Azul</option>
                  <option value="Naranja">Naranja</option>
                  <option value="Negro">Negro</option>
                </select>
              </label>
            </div>
          </fieldset>
        )}

        {kind === 'gabinete' && (
          <fieldset className="equipment-specific-fieldset">
            <legend>Ficha del gabinete o hidrante</legend>
            <div className="form-grid form-grid--three">
              <label className="field">
                <span>Tipo de gabinete</span>
                <select
                  className="input"
                  value={form.details.cabinet_type}
                  onChange={(event) =>
                    updateDetail('cabinet_type', event.target.value)
                  }
                >
                  <option value="">Selecciona el tipo</option>
                  <option value="Gabinete con manguera">Gabinete con manguera</option>
                  <option value="Hidrante">Hidrante</option>
                  <option value="Gabinete con extintor">Gabinete con extintor</option>
                  <option value="Gabinete mixto">Gabinete mixto</option>
                </select>
              </label>
              <label className="field">
                <span>Calibre de los tubos</span>
                <select
                  className="input"
                  value={form.details.pipe_gauge}
                  onChange={(event) =>
                    updateDetail('pipe_gauge', event.target.value)
                  }
                >
                  <option value="">Sin registrar</option>
                  <option value='1"'>1 pulgada</option>
                  <option value='1 1/2"'>1 1/2 pulgadas</option>
                  <option value='2"'>2 pulgadas</option>
                  <option value='2 1/2"'>2 1/2 pulgadas</option>
                  <option value='3"'>3 pulgadas</option>
                </select>
              </label>
              <label className="field">
                <span>Puntos de agua</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={form.details.water_points}
                  onChange={(event) =>
                    updateDetail('water_points', event.target.value)
                  }
                />
              </label>
              <label className="field">
                <span>Longitud de la manguera (m)</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  step="0.1"
                  value={form.details.hose_length_m}
                  onChange={(event) =>
                    updateDetail('hose_length_m', event.target.value)
                  }
                />
              </label>
              <label className="field">
                <span>Diámetro de la manguera</span>
                <input
                  className="input"
                  value={form.details.hose_diameter}
                  onChange={(event) =>
                    updateDetail('hose_diameter', event.target.value)
                  }
                  placeholder='Ej.: 1 1/2"'
                />
              </label>
              <label className="field">
                <span>Última revisión</span>
                <input
                  className="input"
                  type="date"
                  value={form.details.last_review_date}
                  onChange={(event) =>
                    updateDetail('last_review_date', event.target.value)
                  }
                />
              </label>
              <label className="field">
                <span>Próxima revisión</span>
                <input
                  className="input"
                  type="date"
                  value={form.details.next_review_date}
                  onChange={(event) =>
                    updateDetail('next_review_date', event.target.value)
                  }
                />
              </label>
              <label className="checkbox-field equipment-specific-check">
                <input
                  type="checkbox"
                  checked={form.details.has_axe}
                  onChange={(event) =>
                    updateDetail('has_axe', event.target.checked)
                  }
                />
                <span>Incluye hacha</span>
              </label>
            </div>
          </fieldset>
        )}

        {kind === 'camilla' && (
          <fieldset className="equipment-specific-fieldset">
            <legend>Ficha de la camilla</legend>
            <div className="form-grid form-grid--three">
              <label className="field">
                <span>Tipo de camilla</span>
                <select
                  className="input"
                  value={form.details.stretcher_type}
                  onChange={(event) =>
                    updateDetail('stretcher_type', event.target.value)
                  }
                >
                  <option value="">Selecciona el tipo</option>
                  <option value="Rígida">Rígida</option>
                  <option value="Canasta">Canasta</option>
                  <option value="Fija">Fija</option>
                  <option value="Plegable">Plegable</option>
                  <option value="Otra">Otra</option>
                </select>
              </label>
              <label className="checkbox-field equipment-specific-check">
                <input
                  type="checkbox"
                  checked={form.details.has_spider}
                  onChange={(event) =>
                    updateDetail('has_spider', event.target.checked)
                  }
                />
                <span>Araña / inmovilizador de cuerpo</span>
              </label>
              <label className="checkbox-field equipment-specific-check">
                <input
                  type="checkbox"
                  checked={form.details.has_cervical_collar}
                  onChange={(event) =>
                    updateDetail('has_cervical_collar', event.target.checked)
                  }
                />
                <span>Collarín cervical</span>
              </label>
              <label className="checkbox-field equipment-specific-check">
                <input
                  type="checkbox"
                  checked={form.details.has_limb_immobilizers}
                  onChange={(event) =>
                    updateDetail('has_limb_immobilizers', event.target.checked)
                  }
                />
                <span>Inmovilizadores de extremidades</span>
              </label>
              <label className="checkbox-field equipment-specific-check">
                <input
                  type="checkbox"
                  checked={form.details.has_straps}
                  onChange={(event) =>
                    updateDetail('has_straps', event.target.checked)
                  }
                />
                <span>Correas de sujeción</span>
              </label>
            </div>
          </fieldset>
        )}

        {kind === 'especial' && (
          <fieldset className="equipment-specific-fieldset">
            <legend>Ficha del equipo especial</legend>
            <div className="form-grid form-grid--three">
              <label className="field">
                <span>Vencimiento de batería</span>
                <input
                  className="input"
                  type="date"
                  value={form.details.battery_expiry}
                  onChange={(event) =>
                    updateDetail('battery_expiry', event.target.value)
                  }
                />
              </label>
              {form.details.special_type === 'dea' && (
                <label className="field">
                  <span>Vencimiento de parches / electrodos</span>
                  <input
                    className="input"
                    type="date"
                    value={form.details.pad_expiry}
                    onChange={(event) =>
                      updateDetail('pad_expiry', event.target.value)
                    }
                  />
                </label>
              )}
              <label className="field">
                <span>Última prueba</span>
                <input
                  className="input"
                  type="date"
                  value={form.details.last_test_date}
                  onChange={(event) =>
                    updateDetail('last_test_date', event.target.value)
                  }
                />
              </label>
              <label className="field">
                <span>Próxima prueba</span>
                <input
                  className="input"
                  type="date"
                  value={form.details.next_test_date}
                  onChange={(event) =>
                    updateDetail('next_test_date', event.target.value)
                  }
                />
              </label>
              <label className="field field--span-2">
                <span>Descripción / cobertura</span>
                <input
                  className="input"
                  value={form.details.description}
                  onChange={(event) =>
                    updateDetail('description', event.target.value)
                  }
                  placeholder="Zona cubierta, accesorio, ubicación o característica especial"
                />
              </label>
            </div>
          </fieldset>
        )}

        {showItems && (
          <div className="kit-initial-items">
            <div className="form-section-heading">
              <div>
                <span className="eyebrow">Contenido inicial</span>
                <h3>Elementos del kit</h3>
                <p>
                  Agrega absorbentes, guantes, bolsas y demás elementos con su
                  vencimiento.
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
                kit.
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
                : `Crear ${meta.title}`}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
