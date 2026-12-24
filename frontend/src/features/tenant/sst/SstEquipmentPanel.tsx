import { confirmAction } from '../../../lib/confirm';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import { formatDateOnly } from '../../../lib/format';
import { OpenFileButton } from '../OpenFileButton';
import { BotiquinDialog } from './BotiquinDialog';
import {
  EmergencyResourceDialog,
  type EmergencyResourceKind,
} from './EmergencyResourceDialog';
import { EquipmentExpirationsPanel } from './EquipmentExpirationsPanel';
import { EquipmentItemsPanel } from './EquipmentItemsPanel';
import { supportsEquipmentItems } from './equipmentCategories';
import {
  useCreateSstEquipmentEventMutation,
  useCreateSstEquipmentMutation,
  useDeleteSstEquipmentEventMutation,
  useGetAreasQuery,
  useGetSstEquipmentEventsQuery,
  useGetSstEquipmentQuery,
  useGetTenantSitesQuery,
  useUpdateSstEquipmentMutation,
  type SstEquipment,
  type SstEquipmentEvent,
  type SstEquipmentEventKind,
  type SstEquipmentRiskFactor,
  type SstEquipmentStatus,
} from '../../api/tenantApi';
import { useStandardEvidenceUpload } from './useStandardEvidenceUpload';

const RISK_FACTORS: Array<{
  value: SstEquipmentRiskFactor;
  label: string;
}> = [
  { value: 'vibration', label: 'Vibración' },
  { value: 'lighting', label: 'Iluminación' },
  { value: 'radiation', label: 'Radiación' },
  { value: 'temperature', label: 'Temperatura' },
  { value: 'noise', label: 'Ruido' },
  { value: 'electrical', label: 'Eléctrico' },
  { value: 'mechanical', label: 'Mecánico' },
  { value: 'chemical', label: 'Químico' },
  { value: 'biological', label: 'Biológico' },
  { value: 'ergonomic', label: 'Ergonómico' },
  { value: 'other', label: 'Otro' },
];

const STATUS_LABELS: Record<SstEquipmentStatus, string> = {
  active: 'Activo',
  in_maintenance: 'En mantenimiento',
  retired: 'De baja',
};

const STATUS_CLASSES: Record<SstEquipmentStatus, string> = {
  active: 'badge--self-compliant',
  in_maintenance: 'badge--self-partial',
  retired: 'badge--self-non-compliant',
};

const EVENT_LABELS: Record<SstEquipmentEventKind, string> = {
  inspection: 'Inspección',
  maintenance: 'Mantenimiento',
  movement: 'Traslado',
  retirement: 'Baja',
};

const RESULT_LABELS: Record<string, string> = {
  ok: 'Sin hallazgos',
  with_findings: 'Con hallazgos',
  critical: 'Crítico',
  not_applicable: 'No aplica',
};

function todayLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function riskLabel(value: SstEquipmentRiskFactor): string {
  return RISK_FACTORS.find((item) => item.value === value)?.label ?? value;
}

function isOverdue(value: string | null): boolean {
  return Boolean(value && value < todayLocal());
}

interface EquipmentDetails {
  extinguisher_type?: string;
  capacity_kg?: string;
  recharge_date?: string;
  hydrostatic_test_date?: string;
  collar_shape?: string;
  collar_color?: string;
  cabinet_type?: string;
  pipe_gauge?: string;
  water_points?: string;
  has_axe?: boolean;
  hose_length_m?: string;
  hose_diameter?: string;
  last_review_date?: string;
  next_review_date?: string;
  stretcher_type?: string;
  has_spider?: boolean;
  has_cervical_collar?: boolean;
  has_limb_immobilizers?: boolean;
  has_straps?: boolean;
}

interface EquipmentDraft {
  name: string;
  code: string;
  category: string;
  brand: string;
  model: string;
  serialNumber: string;
  siteId: string;
  areaId: string;
  locationDetail: string;
  acquisitionDate: string;
  usefulLife: string;
  status: SstEquipmentStatus;
  riskLevel: string;
  riskFactors: SstEquipmentRiskFactor[];
  otherRisks: string;
  notes: string;
  details: EquipmentDetails;
  technicalSheet: File | null;
  technicalSheetPath: string;
  technicalSheetName: string;
}

interface EventDraft {
  kind: SstEquipmentEventKind;
  eventDate: string;
  nextDate: string;
  result: string;
  inspectorName: string;
  provider: string;
  maintenanceType: string;
  cost: string;
  findings: string;
  actions: string;
  toSiteId: string;
  toAreaId: string;
  evidence: File | null;
  checklist: Record<string, string>;
}

const BOTIQUIN_CHECKLIST = [
  'Stock completo según dotación',
  'Medicamentos e insumos vigentes',
  'Material estéril y curaciones completas',
  'Aseo, humedad y temperatura adecuados',
  'Acceso libre y señalización visible',
];

const EXTINTOR_CHECKLIST = [
  'Presión dentro del rango',
  'Precinto y pasador en su lugar',
  'Manguera y boquilla sin obstrucciones',
  'Cilindro sin golpes, corrosión o fugas',
  'Acceso libre y señalización visible',
  'Recarga y prueba hidrostática vigentes',
];

const GABINETE_CHECKLIST = [
  'Acceso libre y señalización visible',
  'Manguera extendida, seca y sin fugas',
  'Boquilla y acople completos',
  'Válvula opera sin dificultad',
  'Gabinete limpio y sin obstrucciones',
  'Hacha y elementos de dotación completos',
  'Puntos de agua y calibre de tubos según diseño',
  'Manguera con prueba hidrostática vigente',
];

const CAMILLA_CHECKLIST = [
  'Estructura, ruedas y seguros en buen estado',
  'Araña y correas de sujeción completas',
  'Collarín cervical e inmovilizadores de extremidades',
  'Limpieza y desinfección',
  'Acceso libre y señalización visible',
];

const DERRAME_CHECKLIST = [
  'Kit completo según dotación',
  'Absorbentes y paños vigentes',
  'Guantes, gafas y bolsas de residuos',
  'Señalización y ficha de sustancias',
  'Contenido con fecha de vencimiento vigente',
];

const ESPECIAL_CHECKLIST = [
  'Indicador de estado o señalización funcional',
  'Batería o fuente de energía vigente',
  'Accesorios y consumibles completos',
  'Prueba de funcionamiento registrada',
  'Acceso libre y ubicación visible',
];

const GENERIC_INSPECTION_CHECKLIST = [
  'Estado general del equipo',
  'Acceso libre y señalización visible',
  'Protecciones y partes móviles',
  'Fugas, ruidos o vibraciones anormales',
  'Documentación o mantenimiento vigente',
];

function checklistForEquipment(equipment?: SstEquipment): string[] {
  const value = `${equipment?.name ?? ''} ${equipment?.category ?? ''}`.toLowerCase();
  if (value.includes('botiqu')) return BOTIQUIN_CHECKLIST;
  if (value.includes('extintor')) return EXTINTOR_CHECKLIST;
  if (
    value.includes('gabinete') ||
    value.includes('hidrante') ||
    value.includes('manguera')
  ) {
    return GABINETE_CHECKLIST;
  }
  if (value.includes('camilla')) return CAMILLA_CHECKLIST;
  if (value.includes('derrame') || value.includes('kit')) {
    return DERRAME_CHECKLIST;
  }
  if (
    value.includes('especial') ||
    value.includes('detector') ||
    value.includes('dea') ||
    value.includes('desfibrilador')
  ) {
    return ESPECIAL_CHECKLIST;
  }
  return GENERIC_INSPECTION_CHECKLIST;
}

function oneMonthFromToday(): string {
  const date = new Date(`${todayLocal()}T12:00:00`);
  date.setMonth(date.getMonth() + 1);
  return date.toISOString().slice(0, 10);
}

const EMPTY_DETAILS: EquipmentDetails = {};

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
): EquipmentDetails {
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
  };
}

function detailsPayload(
  details: EquipmentDetails,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(details).filter(([, value]) => {
      if (typeof value === 'boolean') return true;
      return typeof value === 'string' && value.trim().length > 0;
    }),
  );
}

function categoryKind(
  category: string | null | undefined,
):
  | 'extintor'
  | 'gabinete'
  | 'camilla'
  | 'botiquin'
  | 'derrame'
  | 'especial'
  | 'otro' {
  const value = (category ?? '').toLowerCase();
  if (value.includes('extintor')) return 'extintor';
  if (value.includes('gabinete') || value.includes('hidrante')) {
    return 'gabinete';
  }
  if (
    value.includes('detector') ||
    value.includes('dea') ||
    value.includes('desfibrilador') ||
    value.includes('especial')
  ) {
    return 'especial';
  }
  if (value.includes('camilla')) return 'camilla';
  if (value.includes('derrame')) return 'derrame';
  if (value.includes('botiqu')) return 'botiquin';
  return 'otro';
}

function entityLabel(category: string | null | undefined): string {
  switch (categoryKind(category)) {
    case 'extintor':
      return 'extintor';
    case 'gabinete':
      return 'gabinete';
    case 'camilla':
      return 'camilla';
    case 'botiquin':
      return 'botiquín';
    case 'derrame':
      return 'kit de derrames';
    case 'especial':
      return 'equipo especial';
    default:
      return 'equipo';
  }
}

function entityPlural(category: string | null | undefined): string {
  switch (categoryKind(category)) {
    case 'extintor':
      return 'extintores';
    case 'gabinete':
      return 'gabinetes';
    case 'camilla':
      return 'camillas';
    case 'botiquin':
      return 'botiquines';
    case 'derrame':
      return 'kits de derrames';
    case 'especial':
      return 'equipos especiales';
    default:
      return 'equipos';
  }
}

function specialTypeLabel(value: unknown): string {
  switch (textValue(value)) {
    case 'detector_humo':
      return 'Detector de humo';
    case 'dea':
      return 'DEA / desfibrilador';
    default:
      return 'Otro equipo especial';
  }
}

function fiveYearsAfter(value: string): string {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  date.setUTCFullYear(date.getUTCFullYear() + 5);
  return date.toISOString().slice(0, 10);
}

function oneYearAfter(value: string): string {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  date.setUTCFullYear(date.getUTCFullYear() + 1);
  return date.toISOString().slice(0, 10);
}

const COLLAR_COLOR_VALUES: Record<string, string> = {
  rojo: '#dc2626',
  amarillo: '#facc15',
  verde: '#16a34a',
  blanco: '#f8fafc',
  azul: '#2563eb',
  naranja: '#f97316',
  negro: '#111827',
};

function collarColorValue(color?: string): string {
  return COLLAR_COLOR_VALUES[(color ?? '').trim().toLowerCase()] ?? '#94a3b8';
}

function collarShapeStyle(shape?: string): CSSProperties {
  switch ((shape ?? '').trim().toLowerCase()) {
    case 'cuadrado':
      return { borderRadius: 4 };
    case 'rectangular':
      return { borderRadius: 4, width: 28, height: 16 };
    case 'hexagonal':
      return {
        borderRadius: 0,
        clipPath: 'polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)',
      };
    case 'triangular':
      return {
        borderRadius: 0,
        clipPath: 'polygon(50% 0, 100% 100%, 0 100%)',
      };
    case 'estrella':
      return {
        borderRadius: 0,
        clipPath:
          'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
      };
    case 'otro':
      return {
        borderRadius: 0,
        clipPath: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)',
      };
    case 'circular':
    default:
      return { borderRadius: '50%' };
  }
}

function CollarBadge({ shape, color }: { shape?: string; color?: string }) {
  const label = `${shape || 'Sin forma'} · ${color || 'Sin color'}`;
  return (
    <span className="collar-chip">
      <span
        className="collar-shape"
        style={{
          background: collarColorValue(color),
          ...collarShapeStyle(shape),
        }}
        aria-hidden="true"
      />
      <strong>{label}</strong>
    </span>
  );
}

const EQUIPMENT_CATEGORIES = [
  'Extintor',
  'Botiquín',
  'Kit de derrames',
  'Gabinete',
  'Hidrante',
  'Camilla',
  'Equipo especial',
  'Detector de humo',
  'DEA',
  'Maquinaria',
  'Herramienta',
  'Instalación',
];

function emptyEquipmentDraft(): EquipmentDraft {
  return {
    name: '',
    code: '',
    category: '',
    brand: '',
    model: '',
    serialNumber: '',
    siteId: '',
    areaId: '',
    locationDetail: '',
    acquisitionDate: '',
    usefulLife: '',
    status: 'active',
    riskLevel: '',
    riskFactors: [],
    otherRisks: '',
    notes: '',
    details: { ...EMPTY_DETAILS },
    technicalSheet: null,
    technicalSheetPath: '',
    technicalSheetName: '',
  };
}

function emptyEventDraft(
  kind: SstEquipmentEventKind,
  equipment?: SstEquipment,
): EventDraft {
  return {
    kind,
    eventDate: todayLocal(),
    nextDate: kind === 'inspection' ? oneMonthFromToday() : '',
    result: kind === 'inspection' ? 'ok' : '',
    inspectorName: '',
    provider: '',
    maintenanceType: 'Preventivo',
    cost: '',
    findings: '',
    actions: '',
    toSiteId: equipment?.site_id ?? '',
    toAreaId: equipment?.area_id ?? '',
    evidence: null,
    checklist:
      kind === 'inspection'
        ? Object.fromEntries(
            checklistForEquipment(equipment).map((item) => [item, 'ok']),
          )
        : {},
  };
}

function equipmentToDraft(equipment: SstEquipment): EquipmentDraft {
  return {
    name: equipment.name,
    code: equipment.code ?? '',
    category: equipment.category ?? '',
    brand: equipment.brand ?? '',
    model: equipment.model ?? '',
    serialNumber: equipment.serial_number ?? '',
    siteId: equipment.site_id ?? '',
    areaId: equipment.area_id ?? '',
    locationDetail: equipment.location_detail ?? '',
    acquisitionDate: equipment.acquisition_date ?? '',
    usefulLife:
      equipment.useful_life_years === null
        ? ''
        : String(equipment.useful_life_years),
    status: equipment.status,
    riskLevel: equipment.risk_level ?? '',
    riskFactors: equipment.risk_factors ?? [],
    otherRisks: equipment.other_risks ?? '',
    notes: equipment.notes ?? '',
    details: detailsFromRecord(equipment.details),
    technicalSheet: null,
    technicalSheetPath: equipment.technical_sheet_path ?? '',
    technicalSheetName: equipment.technical_sheet_name ?? '',
  };
}

const EMPTY_LIST: never[] = [];

interface SstEquipmentPanelProps {
  canManage: boolean;
  title?: string;
  description?: string;
  categoryFilter?: string[];
  defaultCategory?: string;
  focusEquipmentId?: string;
  showExpirations?: boolean;
  showEppLink?: boolean;
}

export function SstEquipmentPanel({
  canManage,
  title = 'Equipos, inspecciones y mantenimiento',
  description = 'Crea equipos o instalaciones, asígnalos a una sede o área, registra su ficha técnica, riesgos de vibración, iluminación, radiación, temperatura y otros. Las inspecciones y mantenimientos registrados aquí se agregan automáticamente a las matrices 4.2.4 y 4.2.5.',
  categoryFilter,
  defaultCategory,
  focusEquipmentId,
  showExpirations = true,
  showEppLink = true,
}: SstEquipmentPanelProps) {
  const { data, isLoading, isError, error } = useGetSstEquipmentQuery({});
  const { data: eventsData } = useGetSstEquipmentEventsQuery({});
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: areasData } = useGetAreasQuery();
  const [createEquipment, { isLoading: creating }] =
    useCreateSstEquipmentMutation();
  const [updateEquipment, { isLoading: updating }] =
    useUpdateSstEquipmentMutation();
  const [createEvent, { isLoading: creatingEvent }] =
    useCreateSstEquipmentEventMutation();
  const [deleteEvent] = useDeleteSstEquipmentEventMutation();
  const { uploadPdf } = useStandardEvidenceUpload();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SstEquipmentStatus>(
    'all',
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [equipmentModalOpen, setEquipmentModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<EquipmentDraft>(emptyEquipmentDraft);
  const [botiquinOpen, setBotiquinOpen] = useState(false);
  const [botiquinEditing, setBotiquinEditing] =
    useState<SstEquipment | null>(null);
  const [resourceOpen, setResourceOpen] = useState(false);
  const [resourceKind, setResourceKind] =
    useState<EmergencyResourceKind>('extintor');
  const [resourceEditing, setResourceEditing] =
    useState<SstEquipment | null>(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventDraft, setEventDraft] = useState<EventDraft>(() =>
    emptyEventDraft('inspection'),
  );
  const [eventEquipmentId, setEventEquipmentId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const equipment = data?.items ?? EMPTY_LIST;
  const events = eventsData?.items ?? EMPTY_LIST;
  const sites = sitesData?.items ?? [];
  const areas = areasData?.items ?? EMPTY_LIST;

  const scope = useMemo(() => {
    const patterns = (categoryFilter ?? [])
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean);
    if (patterns.length === 0) return equipment;
    return equipment.filter((item) => {
      const haystack = `${item.name} ${item.category ?? ''}`.toLowerCase();
      return patterns.some((pattern) => haystack.includes(pattern));
    });
  }, [categoryFilter, equipment]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return scope.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!term) return true;
      return `${item.name} ${item.code ?? ''} ${item.serial_number ?? ''} ${
        item.category ?? ''
      }`
        .toLowerCase()
        .includes(term);
    });
  }, [scope, search, statusFilter]);

  const selected = scope.find((item) => item.id === selectedId) ?? null;
  const draftKind = categoryKind(draft.category);
  const selectedKind = categoryKind(selected?.category);
  const panelEntity = entityLabel(defaultCategory);
  const panelEntityPlural = entityPlural(defaultCategory);
  const panelKind = categoryKind(defaultCategory);
  const isKitPanel = panelKind === 'botiquin' || panelKind === 'derrame';
  const isSpecialPanel = panelKind === 'especial';
  const focusedRef = useRef(false);

  useEffect(() => {
    if (focusedRef.current || !focusEquipmentId) return;
    const item = equipment.find((candidate) => candidate.id === focusEquipmentId);
    if (!item) return;
    focusedRef.current = true;
    setSelectedId(item.id);
    openEvent('inspection', item);
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [equipment, focusEquipmentId]);
  const selectedEvents = useMemo(
    () =>
      events
        .filter((event) => event.equipment_id === selectedId)
        .sort((a, b) => b.event_date.localeCompare(a.event_date)),
    [events, selectedId],
  );

  const summary = useMemo(() => {
    const active = scope.filter((item) => item.status === 'active').length;
    const inMaintenance = scope.filter(
      (item) => item.status === 'in_maintenance',
    ).length;
    const retired = scope.filter((item) => item.status === 'retired').length;
    const overdueInspections = scope.filter((item) =>
      isOverdue(item.next_inspection_at),
    ).length;
    const overdueMaintenance = scope.filter((item) =>
      isOverdue(item.next_maintenance_at),
    ).length;
    return {
      total: scope.length,
      active,
      inMaintenance,
      retired,
      overdueInspections,
      overdueMaintenance,
    };
  }, [scope]);

  const formAreas = useMemo(
    () =>
      draft.siteId
        ? areas.filter((area) => area.site_id === draft.siteId)
        : areas,
    [areas, draft.siteId],
  );
  const kitItemTotal = scope.reduce(
    (total, item) => total + (item.item_count ?? 0),
    0,
  );

  const eventAreas = useMemo(
    () =>
      eventDraft.toSiteId
        ? areas.filter((area) => area.site_id === eventDraft.toSiteId)
        : areas,
    [areas, eventDraft.toSiteId],
  );

  function openResource(
    kind: EmergencyResourceKind,
    equipment: SstEquipment | null,
  ) {
    setResourceKind(kind);
    setResourceEditing(equipment);
    setResourceOpen(true);
    setErrorMessage(null);
  }

  function openCreate() {
    const kind = categoryKind(defaultCategory);
    if (kind === 'botiquin') {
      setBotiquinEditing(null);
      setBotiquinOpen(true);
      setErrorMessage(null);
      return;
    }
    if (
      kind === 'extintor' ||
      kind === 'gabinete' ||
      kind === 'camilla' ||
      kind === 'derrame' ||
      kind === 'especial'
    ) {
      openResource(kind, null);
      return;
    }
    setEditingId(null);
    setDraft({ ...emptyEquipmentDraft(), category: defaultCategory ?? '' });
    setEquipmentModalOpen(true);
    setErrorMessage(null);
  }

  function openEdit(item: SstEquipment) {
    const kind = categoryKind(item.category);
    if (kind === 'botiquin') {
      setBotiquinEditing(item);
      setBotiquinOpen(true);
      setErrorMessage(null);
      return;
    }
    if (
      kind === 'extintor' ||
      kind === 'gabinete' ||
      kind === 'camilla' ||
      kind === 'derrame' ||
      kind === 'especial'
    ) {
      openResource(kind, item);
      return;
    }
    setEditingId(item.id);
    setDraft(equipmentToDraft(item));
    setEquipmentModalOpen(true);
    setErrorMessage(null);
  }

  function openEvent(kind: SstEquipmentEventKind, item: SstEquipment) {
    setEventEquipmentId(item.id);
    setEventDraft(emptyEventDraft(kind, item));
    setEventModalOpen(true);
    setErrorMessage(null);
  }

  async function saveEquipment() {
    setErrorMessage(null);
    setNotice(null);
    if (draft.name.trim().length < 2) {
      setErrorMessage('Escribe el nombre del equipo.');
      return;
    }
    try {
      let technicalSheetPath = draft.technicalSheetPath;
      let technicalSheetName = draft.technicalSheetName;
      if (draft.technicalSheet) {
        technicalSheetPath = await uploadPdf(draft.technicalSheet);
        technicalSheetName = draft.technicalSheet.name;
      }
      const body = {
        name: draft.name.trim(),
        code: draft.code.trim() || null,
        category: draft.category.trim() || null,
        brand: draft.brand.trim() || null,
        model: draft.model.trim() || null,
        serial_number: draft.serialNumber.trim() || null,
        site_id: draft.siteId || null,
        area_id: draft.areaId || null,
        location_detail: draft.locationDetail.trim() || null,
        acquisition_date: draft.acquisitionDate || null,
        useful_life_years: draft.usefulLife
          ? Number(draft.usefulLife)
          : null,
        status: draft.status,
        risk_level: draft.riskLevel || null,
        risk_factors: draft.riskFactors,
        other_risks: draft.otherRisks.trim() || null,
        notes: draft.notes.trim() || null,
        details: detailsPayload(draft.details),
        technical_sheet_path: technicalSheetPath || null,
        technical_sheet_name: technicalSheetName || null,
      };
      if (editingId) {
        await updateEquipment({ id: editingId, body }).unwrap();
        setNotice('Equipo actualizado.');
        setSelectedId(editingId);
      } else {
        const created = await createEquipment(body).unwrap();
        setNotice('Equipo creado. Ya puedes registrar inspecciones y mantenimientos.');
        setSelectedId(created.id);
      }
      setEquipmentModalOpen(false);
    } catch (saveError) {
      setErrorMessage(
        queryErrorMessage(saveError, 'No se pudo guardar el equipo.'),
      );
    }
  }

  async function saveEvent() {
    if (!eventEquipmentId) return;
    setErrorMessage(null);
    setNotice(null);
    const checklistItems = checklistForEquipment(
      equipment.find((item) => item.id === eventEquipmentId),
    );
    const checklistEntries = checklistItems.map((item) => ({
      item,
      status: eventDraft.checklist[item] ?? 'ok',
    }));
    const hasFinding = checklistEntries.some(
      (entry) => entry.status === 'finding',
    );
    const inspectionResult = hasFinding
      ? eventDraft.result === 'critical'
        ? 'critical'
        : 'with_findings'
      : eventDraft.result || 'ok';
    if (eventDraft.kind === 'inspection' && hasFinding && !eventDraft.findings.trim()) {
      setErrorMessage('Describe el hallazgo detectado en el checklist.');
      return;
    }
    if (eventDraft.kind === 'retirement' && !eventDraft.findings.trim()) {
      setErrorMessage('Escribe el motivo de la baja del equipo.');
      return;
    }
    if (
      eventDraft.kind === 'movement' &&
      !eventDraft.toSiteId &&
      !eventDraft.toAreaId
    ) {
      setErrorMessage('Selecciona la sede o el área de destino.');
      return;
    }
    try {
      let evidencePath: string | null = null;
      let evidenceName: string | null = null;
      if (eventDraft.evidence) {
        evidencePath = await uploadPdf(eventDraft.evidence);
        evidenceName = eventDraft.evidence.name;
      }
      await createEvent({
        equipmentId: eventEquipmentId,
        body: {
          kind: eventDraft.kind,
          event_date: eventDraft.eventDate,
          next_date: eventDraft.nextDate || null,
          result:
            eventDraft.kind === 'inspection' ? inspectionResult : null,
          inspector_name:
            eventDraft.kind === 'inspection'
              ? eventDraft.inspectorName.trim() || 'SST'
              : null,
          provider:
            eventDraft.kind === 'maintenance'
              ? eventDraft.provider.trim() || null
              : null,
          cost:
            eventDraft.kind === 'maintenance' && eventDraft.cost
              ? Number(eventDraft.cost)
              : null,
          findings: eventDraft.findings.trim() || null,
          actions: eventDraft.actions.trim() || null,
          to_site_id:
            eventDraft.kind === 'movement' ? eventDraft.toSiteId || null : null,
          to_area_id:
            eventDraft.kind === 'movement' ? eventDraft.toAreaId || null : null,
          evidence_path: evidencePath,
          evidence_name: evidenceName,
          metadata:
            eventDraft.kind === 'maintenance'
              ? { maintenance_type: eventDraft.maintenanceType }
              : eventDraft.kind === 'inspection'
                ? { checklist: checklistEntries }
                : {},
        },
      }).unwrap();
      setNotice(
        eventDraft.kind === 'retirement'
          ? 'Equipo dado de baja. Puedes registrar la compra de reemplazo en 2.9.1.'
          : `${EVENT_LABELS[eventDraft.kind]} registrado y disponible para la matriz del estándar.`,
      );
      setEventModalOpen(false);
    } catch (saveError) {
      setErrorMessage(
        queryErrorMessage(saveError, 'No se pudo registrar el evento del equipo.'),
      );
    }
  }

  async function removeEvent(event: SstEquipmentEvent) {
    if (!await confirmAction(`¿Eliminar el ${EVENT_LABELS[event.kind].toLowerCase()} del ${formatDateOnly(event.event_date)}?`)) {
      return;
    }
    try {
      await deleteEvent({
        equipmentId: event.equipment_id,
        eventId: event.id,
      }).unwrap();
      setNotice('Evento eliminado.');
    } catch (deleteError) {
      setErrorMessage(
        queryErrorMessage(deleteError, 'No se pudo eliminar el evento.'),
      );
    }
  }

  return (
    <section className="equipment-panel" aria-labelledby="equipment-panel-title">
      <div className="form-section-heading">
        <span className="module-chip">SST · Operación</span>
        <h3 id="equipment-panel-title">{title}</h3>
        <p>{description}</p>
      </div>

      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {errorMessage && (
        <Alert tone="error" onClose={() => setErrorMessage(null)}>
          {errorMessage}
        </Alert>
      )}
      {isError && (
        <Alert tone="error">
          {queryErrorMessage(error, 'No se pudieron cargar los equipos.')}
        </Alert>
      )}

      <div className="equipment-panel__summary">
        <div>
          <span className="stat-label">
            {isKitPanel
              ? panelKind === 'derrame'
                ? 'Kits de derrames'
                : 'Botiquines'
              : 'Equipos'}
          </span>
          <strong>{summary.total}</strong>
        </div>
        <div>
          <span className="stat-label">Activos</span>
          <strong>{summary.active}</strong>
        </div>
        {!isKitPanel && (
          <div>
            <span className="stat-label">En mantenimiento</span>
            <strong>{summary.inMaintenance}</strong>
          </div>
        )}
        <div>
          <span className="stat-label">De baja</span>
          <strong>{summary.retired}</strong>
        </div>
        <div>
          <span className="stat-label">Inspecciones vencidas</span>
          <strong>{summary.overdueInspections}</strong>
        </div>
        {isKitPanel ? (
          <div>
            <span className="stat-label">
              Elementos en {panelKind === 'derrame' ? 'kits' : 'botiquines'}
            </span>
            <strong>{kitItemTotal}</strong>
          </div>
        ) : (
          <div>
            <span className="stat-label">Mantenimientos vencidos</span>
            <strong>{summary.overdueMaintenance}</strong>
          </div>
        )}
      </div>

      {showExpirations && (
        <EquipmentExpirationsPanel
          canManage={canManage}
          defaultOpen={isKitPanel}
        />
      )}

      <div className="equipment-panel__actions">
        <div className="row-actions">
          {canManage && (
            <button
              type="button"
              className="button button--primary"
              onClick={openCreate}
            >
              + Nuevo {panelEntity}
            </button>
          )}
          {showEppLink && (
            <Link
              to="/app/sst/operacion/epp?tab=deliver"
              className="button button--ghost"
            >
              Entregar EPP
            </Link>
          )}
        </div>
        <div className="row-actions">
          <label className="field field--compact">
            <span>Buscar {panelEntity}</span>
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre, código o serial"
            />
          </label>
          <label className="field field--compact">
            <span>Estado</span>
            <select
              className="input"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as 'all' | SstEquipmentStatus)
              }
            >
              <option value="all">Todos</option>
              <option value="active">Activo</option>
              {!isKitPanel && (
                <option value="in_maintenance">En mantenimiento</option>
              )}
              <option value="retired">De baja</option>
            </select>
          </label>
        </div>
      </div>

      {isLoading && (
        <p className="table-secondary">
          {isKitPanel
            ? `Cargando ${panelKind === 'derrame' ? 'kits' : 'botiquines'}…`
            : 'Cargando equipos…'}
        </p>
      )}
      {!isLoading && filtered.length === 0 && (
        <Alert tone="info">
          Aún no hay {panelEntityPlural} registrados. Crea el primero para
          programar inspecciones desde el teléfono.
        </Alert>
      )}
      {filtered.length > 0 && (
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>
                  {isKitPanel
                    ? panelKind === 'derrame'
                      ? 'Kit'
                      : 'Botiquín'
                    : 'Equipo'}
                </th>
                <th>Ubicación</th>
                <th>Estado</th>
                {isKitPanel ? (
                  <>
                    <th>Contenido</th>
                    <th>Próximo vencimiento</th>
                  </>
                ) : isSpecialPanel ? (
                  <>
                    <th>Vencimiento batería</th>
                    <th>Próxima prueba</th>
                  </>
                ) : (
                  <>
                    <th>Riesgos</th>
                    <th>Inspección</th>
                    <th>Mantenimiento</th>
                  </>
                )}
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr
                  key={item.id}
                  className={selectedId === item.id ? 'equipment-row--selected' : undefined}
                >
                  <td>
                    <button
                      type="button"
                      className="equipment-name-button"
                      onClick={() => setSelectedId(item.id)}
                    >
                      <strong>{item.name}</strong>
                      <span className="table-secondary">
                        {item.code ? `${item.code} · ` : ''}
                        {item.category ?? 'Sin categoría'}
                        {isSpecialPanel
                          ? ` · ${specialTypeLabel(item.details?.special_type)}`
                          : ''}
                        {item.serial_number && !isKitPanel
                          ? ` · ${item.serial_number}`
                          : ''}
                      </span>
                    </button>
                  </td>
                  <td>
                    {item.site_name ?? 'Sin sede'}
                    <div className="table-secondary">
                      {item.area_name ?? 'Sin área'}
                      {item.location_detail ? ` · ${item.location_detail}` : ''}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${STATUS_CLASSES[item.status]}`}>
                      {STATUS_LABELS[item.status]}
                    </span>
                    {item.risk_level && !isKitPanel && !isSpecialPanel && (
                      <div className="table-secondary">
                        Riesgo {item.risk_level}
                      </div>
                    )}
                  </td>
                  {isKitPanel ? (
                    <>
                      <td>
                        <strong>{item.item_count}</strong> elemento(s)
                      </td>
                      <td>
                        {item.next_item_expiry ? (
                          formatDateOnly(item.next_item_expiry)
                        ) : (
                          <span className="table-secondary">
                            Sin vencimientos
                          </span>
                        )}
                      </td>
                    </>
                  ) : isSpecialPanel ? (
                    <>
                      <td>
                        {textValue(item.details?.battery_expiry)
                          ? formatDateOnly(
                              textValue(item.details?.battery_expiry),
                            )
                          : 'Sin registrar'}
                      </td>
                      <td>
                        {textValue(item.details?.next_test_date)
                          ? formatDateOnly(
                              textValue(item.details?.next_test_date),
                            )
                          : 'Sin programar'}
                      </td>
                    </>
                  ) : (
                    <>
                      <td>
                        <div className="equipment-risks">
                          {item.risk_factors.length === 0 && (
                            <span className="table-secondary">Sin riesgos</span>
                          )}
                          {item.risk_factors.map((risk) => (
                            <span key={risk} className="badge badge--self-na">
                              {riskLabel(risk)}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        {item.last_inspection_at
                          ? formatDateOnly(item.last_inspection_at)
                          : 'Sin registro'}
                        <div className={isOverdue(item.next_inspection_at) ? 'equipment-overdue' : 'table-secondary'}>
                          Próxima: {item.next_inspection_at ?? 'sin programar'}
                        </div>
                      </td>
                      <td>
                        {item.last_maintenance_at
                          ? formatDateOnly(item.last_maintenance_at)
                          : 'Sin registro'}
                        <div className={isOverdue(item.next_maintenance_at) ? 'equipment-overdue' : 'table-secondary'}>
                          Próximo: {item.next_maintenance_at ?? 'sin programar'}
                        </div>
                      </td>
                    </>
                  )}
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => setSelectedId(item.id)}
                      >
                        Ver
                      </button>
                      {canManage && item.status !== 'retired' && (
                        <>
                          <button
                            type="button"
                            className="button button--primary button--small"
                            onClick={() => openEvent('inspection', item)}
                          >
                            Inspeccionar
                          </button>
                          {!isKitPanel && !isSpecialPanel && (
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => openEvent('maintenance', item)}
                            >
                              Mantenimiento
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="equipment-detail">
          <div className="equipment-detail__head">
            <div>
              <h4>{selected.name}</h4>
              <p className="table-secondary">
                {selected.site_name ?? 'Sin sede'} ·{' '}
                {selected.area_name ?? 'Sin área'} ·{' '}
                {selected.category ?? 'Sin categoría'}
              </p>
            </div>
            <div className="row-actions">
              {canManage && selected.status !== 'retired' && (
                <>
                  <button
                    type="button"
                    className="button button--primary button--small"
                    onClick={() => openEvent('inspection', selected)}
                  >
                    Nueva inspección
                  </button>
                  {selectedKind !== 'botiquin' &&
                    selectedKind !== 'derrame' &&
                    selectedKind !== 'especial' && (
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => openEvent('maintenance', selected)}
                    >
                      Nuevo mantenimiento
                    </button>
                  )}
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => openEvent('movement', selected)}
                  >
                    Trasladar
                  </button>
                  <button
                    type="button"
                    className="button button--danger button--small"
                    onClick={() => openEvent('retirement', selected)}
                  >
                    Dar de baja
                  </button>
                </>
              )}
              {canManage && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => openEdit(selected)}
                >
                  Editar
                </button>
              )}
            </div>
          </div>

          {selectedKind === 'botiquin' || selectedKind === 'derrame' ? (
            <div className="equipment-detail__specific">
              <div>
                <span className="stat-label">
                  {selectedKind === 'derrame' ? 'Tipo de kit' : 'Tipo de botiquín'}
                </span>
                <strong>
                  {textValue(selected.details?.kit_type) ||
                    (selectedKind === 'derrame' ? 'Kit de derrames' : '—')}
                </strong>
              </div>
              <div>
                <span className="stat-label">Responsable</span>
                <strong>
                  {textValue(selected.details?.responsible) || '—'}
                </strong>
              </div>
              <div>
                <span className="stat-label">Dotación</span>
                <strong>{formatDateOnly(selected.acquisition_date)}</strong>
              </div>
              <div>
                <span className="stat-label">Contenido</span>
                <strong>{selected.item_count} elemento(s)</strong>
              </div>
              <div>
                <span className="stat-label">Próximo vencimiento</span>
                <strong>
                  {selected.next_item_expiry
                    ? formatDateOnly(selected.next_item_expiry)
                    : 'Sin vencimientos'}
                </strong>
              </div>
              <div>
                <span className="stat-label">Ubicación específica</span>
                <strong>{selected.location_detail ?? '—'}</strong>
              </div>
            </div>
          ) : (
            <div className="equipment-detail__grid">
              <div>
                <span className="stat-label">Marca / modelo</span>
                <strong>
                  {selected.brand ?? '—'} {selected.model ?? ''}
                </strong>
              </div>
              <div>
                <span className="stat-label">Serial</span>
                <strong>{selected.serial_number ?? '—'}</strong>
              </div>
              <div>
                <span className="stat-label">Adquisición</span>
                <strong>{formatDateOnly(selected.acquisition_date)}</strong>
              </div>
              <div>
                <span className="stat-label">Vida útil</span>
                <strong>
                  {selected.useful_life_years
                    ? `${selected.useful_life_years} años`
                    : '—'}
                </strong>
              </div>
              <div>
                <span className="stat-label">Nivel de riesgo</span>
                <strong>{selected.risk_level ?? '—'}</strong>
              </div>
              <div>
                <span className="stat-label">Ficha técnica</span>
                {selected.technical_sheet_path ? (
                  <OpenFileButton
                    bucket="sst-evidence"
                    path={selected.technical_sheet_path}
                    label="Ver ficha técnica"
                  />
                ) : (
                  <strong>Sin PDF</strong>
                )}
              </div>
            </div>
          )}

          {selectedKind === 'extintor' && (
            <div className="equipment-detail__specific">
              <div>
                <span className="stat-label">Tipo / agente</span>
                <strong>
                  {textValue(selected.details?.extinguisher_type) || '—'}
                </strong>
              </div>
              <div>
                <span className="stat-label">Capacidad</span>
                <strong>{textValue(selected.details?.capacity_kg) || '—'}</strong>
              </div>
              <div>
                <span className="stat-label">Última recarga</span>
                <strong>
                  {formatDateOnly(
                    textValue(selected.details?.recharge_date) || null,
                  )}
                </strong>
                <div className="table-secondary">
                  Próxima: {formatDateOnly(
                    oneYearAfter(
                      textValue(selected.details?.recharge_date),
                    ) || null,
                  )}
                </div>
              </div>
              <div>
                <span className="stat-label">Prueba hidrostática</span>
                <strong>
                  {formatDateOnly(
                    textValue(selected.details?.hydrostatic_test_date) || null,
                  )}
                </strong>
                <div className="table-secondary">
                  Próxima: {formatDateOnly(
                    fiveYearsAfter(
                      textValue(selected.details?.hydrostatic_test_date),
                    ) || null,
                  )}
                </div>
              </div>
              <div>
                <span className="stat-label">Collarín</span>
                {textValue(selected.details?.collar_shape) ||
                textValue(selected.details?.collar_color) ? (
                  <CollarBadge
                    shape={textValue(selected.details?.collar_shape)}
                    color={textValue(selected.details?.collar_color)}
                  />
                ) : (
                  <strong>—</strong>
                )}
              </div>
            </div>
          )}

          {selectedKind === 'gabinete' && (
            <div className="equipment-detail__specific">
              <div>
                <span className="stat-label">Tipo de gabinete</span>
                <strong>
                  {textValue(selected.details?.cabinet_type) || '—'}
                </strong>
              </div>
              <div>
                <span className="stat-label">Calibre de tubos</span>
                <strong>{textValue(selected.details?.pipe_gauge) || '—'}</strong>
              </div>
              <div>
                <span className="stat-label">Puntos de agua</span>
                <strong>
                  {textValue(selected.details?.water_points) || '—'}
                </strong>
              </div>
              <div>
                <span className="stat-label">Hacha</span>
                <strong>{selected.details?.has_axe ? 'Sí' : 'No'}</strong>
              </div>
              <div>
                <span className="stat-label">Manguera</span>
                <strong>
                  {textValue(selected.details?.hose_length_m)
                    ? `${textValue(selected.details?.hose_length_m)} m`
                    : '—'}
                  {textValue(selected.details?.hose_diameter)
                    ? ` · ${textValue(selected.details?.hose_diameter)}`
                    : ''}
                </strong>
              </div>
              <div>
                <span className="stat-label">Revisión</span>
                <strong>
                  {formatDateOnly(
                    textValue(selected.details?.last_review_date) || null,
                  )}
                </strong>
                <div className="table-secondary">
                  Próxima:{' '}
                  {formatDateOnly(
                    textValue(selected.details?.next_review_date) || null,
                  )}
                </div>
              </div>
            </div>
          )}

          {selectedKind === 'camilla' && (
            <div className="equipment-detail__specific">
              <div>
                <span className="stat-label">Tipo de camilla</span>
                <strong>
                  {textValue(selected.details?.stretcher_type) || '—'}
                </strong>
              </div>
              <div>
                <span className="stat-label">Araña</span>
                <strong>{selected.details?.has_spider ? 'Sí' : 'No'}</strong>
              </div>
              <div>
                <span className="stat-label">Inmovilizador cervical</span>
                <strong>
                  {selected.details?.has_cervical_collar ? 'Sí' : 'No'}
                </strong>
              </div>
              <div>
                <span className="stat-label">Inmovilizadores de extremidades</span>
                <strong>
                  {selected.details?.has_limb_immobilizers ? 'Sí' : 'No'}
                </strong>
              </div>
              <div>
                <span className="stat-label">Correas</span>
                <strong>{selected.details?.has_straps ? 'Sí' : 'No'}</strong>
              </div>
            </div>
          )}

          {selectedKind === 'especial' && (
            <div className="equipment-detail__specific">
              <div>
                <span className="stat-label">Tipo de equipo</span>
                <strong>
                  {textValue(selected.details?.special_type) === 'dea'
                    ? 'DEA / desfibrilador'
                    : textValue(selected.details?.special_type) ===
                        'detector_humo'
                      ? 'Detector de humo'
                      : 'Otro equipo especial'}
                </strong>
              </div>
              <div>
                <span className="stat-label">Vencimiento batería</span>
                <strong>
                  {formatDateOnly(
                    textValue(selected.details?.battery_expiry) || null,
                  )}
                </strong>
              </div>
              {textValue(selected.details?.special_type) === 'dea' && (
                <div>
                  <span className="stat-label">Vencimiento parches</span>
                  <strong>
                    {formatDateOnly(
                      textValue(selected.details?.pad_expiry) || null,
                    )}
                  </strong>
                </div>
              )}
              <div>
                <span className="stat-label">Última prueba</span>
                <strong>
                  {formatDateOnly(
                    textValue(selected.details?.last_test_date) || null,
                  )}
                </strong>
              </div>
              <div>
                <span className="stat-label">Próxima prueba</span>
                <strong>
                  {formatDateOnly(
                    textValue(selected.details?.next_test_date) || null,
                  )}
                </strong>
              </div>
              <div>
                <span className="stat-label">Descripción / cobertura</span>
                <strong>
                  {textValue(selected.details?.description) || '—'}
                </strong>
              </div>
            </div>
          )}

          {selectedKind !== 'botiquin' &&
            selectedKind !== 'derrame' &&
            selectedKind !== 'especial' && (
            <div className="equipment-detail__risks">
              <strong>Riesgos asociados:</strong>{' '}
              {selected.risk_factors.length > 0
                ? selected.risk_factors.map(riskLabel).join(' · ')
                : 'Sin riesgos registrados.'}
              {selected.other_risks ? ` · ${selected.other_risks}` : ''}
            </div>
          )}
          {selected.notes && (
            <p className="table-secondary">{selected.notes}</p>
          )}
          {selected.status === 'retired' && (
            <Alert tone="info">
              Equipo dado de baja el {formatDateOnly(selected.retired_at)}.
              Motivo: {selected.retirement_reason ?? 'Sin motivo registrado'}.
              Puedes registrar la compra del reemplazo en{' '}
              <Link to="/app/sst?seccion=estandares&estandar=2.9.1&tab=registro">
                Contratos y facturas 2.9.1
              </Link>
              .
            </Alert>
          )}

          {supportsEquipmentItems(selected.category) && (
            <EquipmentItemsPanel
              equipment={selected}
              canManage={canManage}
            />
          )}

          <div className="equipment-detail__events">
            <h5>Historial de inspecciones, mantenimientos y traslados</h5>
            {selectedEvents.length === 0 && (
              <p className="table-secondary">
                Aún no hay eventos para este equipo.
              </p>
            )}
            {selectedEvents.length > 0 && (
              <div className="table-wrap" tabIndex={0}>
                <table className="data-table data-table--wide">
                  <thead>
                    <tr>
                      <th>Evento</th>
                      <th>Fecha</th>
                      <th>Resultado</th>
                      <th>Responsable / proveedor</th>
                      <th>Hallazgos y acciones</th>
                      <th>Evidencia</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedEvents.map((event) => (
                      <tr key={event.id}>
                        <td>{EVENT_LABELS[event.kind]}</td>
                        <td>{formatDateOnly(event.event_date)}</td>
                        <td>
                          {event.kind === 'movement'
                            ? `${event.from_site_name ?? '—'} / ${
                                event.from_area_name ?? '—'
                              } → ${event.to_site_name ?? '—'} / ${
                                event.to_area_name ?? '—'
                              }`
                            : (RESULT_LABELS[event.result ?? ''] ??
                              event.result ??
                              '—')}
                        </td>
                        <td>
                          {event.inspector_name ??
                            event.provider ??
                            'SST'}
                        </td>
                        <td>
                          {event.findings ?? '—'}
                          {event.actions ? ` · ${event.actions}` : ''}
                        </td>
                        <td>
                          {event.evidence_path ? (
                            <OpenFileButton
                              bucket="sst-evidence"
                              path={event.evidence_path}
                              label="Ver PDF"
                            />
                          ) : (
                            <span className="table-secondary">Sin PDF</span>
                          )}
                        </td>
                        <td>
                          {canManage && (
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => void removeEvent(event)}
                            >
                              Eliminar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {botiquinOpen && (
        <BotiquinDialog
          key={botiquinEditing?.id ?? 'new'}
          equipment={botiquinEditing}
          sites={sites}
          areas={areas}
          onClose={() => {
            setBotiquinOpen(false);
            setBotiquinEditing(null);
          }}
          onSaved={(id) => {
            setSelectedId(id);
            setNotice(
              'Botiquín guardado. Administra su contenido y vencimientos desde la ficha.',
            );
          }}
        />
      )}

      {resourceOpen && (
        <EmergencyResourceDialog
          key={`${resourceKind}-${resourceEditing?.id ?? 'new'}`}
          kind={resourceKind}
          equipment={resourceEditing}
          sites={sites}
          areas={areas}
          onClose={() => {
            setResourceOpen(false);
            setResourceEditing(null);
          }}
          onSaved={(id) => {
            setSelectedId(id);
            setNotice('Recurso guardado. Administra su contenido desde la ficha.');
          }}
        />
      )}

      <FullScreenView
        open={equipmentModalOpen}
        wide
        title={
          editingId
            ? `Editar ${entityLabel(draft.category)}`
            : `Nuevo ${entityLabel(draft.category || defaultCategory)}`
        }
        eyebrow="SST · Equipos e inspecciones"
        onClose={() => setEquipmentModalOpen(false)}
      >
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>
              Nombre del{' '}
              {draftKind === 'otro'
                ? 'equipo o instalación'
                : entityLabel(draft.category)}
            </span>
            <input
              className="input"
              value={draft.name}
              onChange={(event) =>
                setDraft((current) => ({ ...current, name: event.target.value }))
              }
              placeholder={
                draftKind === 'extintor'
                  ? 'Ej.: Extintor ABC pasillo 2'
                  : draftKind === 'botiquin'
                    ? 'Ej.: Botiquín recepción'
                    : draftKind === 'gabinete'
                      ? 'Ej.: Gabinete hidrante lobby'
                      : draftKind === 'camilla'
                        ? 'Ej.: Camilla fija urgencias'
                        : draftKind === 'derrame'
                          ? 'Ej.: Kit de derrames laboratorio'
                          : 'Ej.: Montacargas eléctrico'
              }
            />
          </label>
          <label className="field">
            <span>Código o placa</span>
            <input
              className="input"
              value={draft.code}
              onChange={(event) =>
                setDraft((current) => ({ ...current, code: event.target.value }))
              }
              placeholder="Ej.: EQ-001"
            />
          </label>
          <label className="field">
            <span>Categoría</span>
            <input
              className="input"
              list="equipment-categories"
              value={draft.category}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  category: event.target.value,
                }))
              }
              placeholder="Ej.: Extintor, botiquín, gabinete, camilla"
            />
            <datalist id="equipment-categories">
              {EQUIPMENT_CATEGORIES.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span>Marca</span>
            <input
              className="input"
              value={draft.brand}
              onChange={(event) =>
                setDraft((current) => ({ ...current, brand: event.target.value }))
              }
            />
          </label>
          <label className="field">
            <span>Modelo</span>
            <input
              className="input"
              value={draft.model}
              onChange={(event) =>
                setDraft((current) => ({ ...current, model: event.target.value }))
              }
            />
          </label>
          <label className="field">
            <span>Serial</span>
            <input
              className="input"
              value={draft.serialNumber}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  serialNumber: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Sede</span>
            <select
              className="input"
              value={draft.siteId}
              onChange={(event) =>
                setDraft((current) => ({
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
              value={draft.areaId}
              onChange={(event) =>
                setDraft((current) => ({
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
              value={draft.locationDetail}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  locationDetail: event.target.value,
                }))
              }
              placeholder="Ej.: Bodega 2, pasillo norte"
            />
          </label>
          <label className="field">
            <span>Fecha de adquisición</span>
            <input
              className="input"
              type="date"
              value={draft.acquisitionDate}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  acquisitionDate: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Vida útil (años)</span>
            <input
              className="input"
              type="number"
              min={0}
              step="0.1"
              value={draft.usefulLife}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  usefulLife: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              value={draft.status}
              onChange={(event) =>
                setDraft((current) => ({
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
          <label className="field">
            <span>Nivel de riesgo</span>
            <select
              className="input"
              value={draft.riskLevel}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  riskLevel: event.target.value,
                }))
              }
            >
              <option value="">Sin clasificar</option>
              <option value="bajo">Bajo</option>
              <option value="medio">Medio</option>
              <option value="alto">Alto</option>
              <option value="muy_alto">Muy alto</option>
            </select>
          </label>
          <label className="field">
            <span>Ficha técnica (PDF)</span>
            <input
              className="input"
              type="file"
              accept="application/pdf"
              aria-label="Ficha técnica del equipo"
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  technicalSheet: event.target.files?.[0] ?? null,
                }))
              }
            />
            {draft.technicalSheetName && !draft.technicalSheet && (
              <span className="table-secondary">
                Actual: {draft.technicalSheetName}
              </span>
            )}
          </label>
          <label className="field equipment-form__notes">
            <span>Otros riesgos u observaciones</span>
            <input
              className="input"
              value={draft.otherRisks}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  otherRisks: event.target.value,
                }))
              }
              placeholder="Ej.: atrapamiento, caída de objetos"
            />
          </label>
        </div>
        {draftKind === 'extintor' && (
          <fieldset className="equipment-specific-fieldset">
            <legend>Ficha del extintor</legend>
            <div className="form-grid form-grid--three">
              <label className="field">
                <span>Tipo / agente extintor</span>
                <select
                  className="input"
                  value={draft.details.extinguisher_type ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        extinguisher_type: event.target.value,
                      },
                    }))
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
                  value={draft.details.capacity_kg ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        capacity_kg: event.target.value,
                      },
                    }))
                  }
                  placeholder="Ej.: 9 kg / 20 lb"
                />
              </label>
              <label className="field">
                <span>Última recarga</span>
                <input
                  className="input"
                  type="date"
                  value={draft.details.recharge_date ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        recharge_date: event.target.value,
                      },
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Última prueba hidrostática</span>
                <input
                  className="input"
                  type="date"
                  value={draft.details.hydrostatic_test_date ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        hydrostatic_test_date: event.target.value,
                      },
                    }))
                  }
                />
                {draft.details.hydrostatic_test_date && (
                  <span className="table-secondary">
                    Próxima prueba (cada 5 años):{' '}
                    {formatDateOnly(
                      fiveYearsAfter(draft.details.hydrostatic_test_date),
                    )}
                  </span>
                )}
              </label>
              <label className="field">
                <span>Forma del collarín</span>
                <select
                  className="input"
                  value={draft.details.collar_shape ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        collar_shape: event.target.value,
                      },
                    }))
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
                  value={draft.details.collar_color ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        collar_color: event.target.value,
                      },
                    }))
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
              {(draft.details.collar_shape ||
                draft.details.collar_color) && (
                <div className="equipment-collar-preview">
                  <span className="stat-label">Vista previa del collarín</span>
                  <CollarBadge
                    shape={draft.details.collar_shape}
                    color={draft.details.collar_color}
                  />
                </div>
              )}
              <p className="table-secondary equipment-specific-hint">
                Convención NFPA 10: A = triángulo verde, B = cuadrado rojo, C =
                círculo azul, D = estrella amarilla, K = hexágono negro.
              </p>
            </div>
          </fieldset>
        )}

        {draftKind === 'gabinete' && (
          <fieldset className="equipment-specific-fieldset">
            <legend>Ficha del gabinete o hidrante</legend>
            <div className="form-grid form-grid--three">
              <label className="field">
                <span>Tipo de gabinete</span>
                <select
                  className="input"
                  value={draft.details.cabinet_type ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        cabinet_type: event.target.value,
                      },
                    }))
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
                  value={draft.details.pipe_gauge ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        pipe_gauge: event.target.value,
                      },
                    }))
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
                <span>Puntos de agua dentro del gabinete</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={draft.details.water_points ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        water_points: event.target.value,
                      },
                    }))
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
                  value={draft.details.hose_length_m ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        hose_length_m: event.target.value,
                      },
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Diámetro de la manguera</span>
                <input
                  className="input"
                  value={draft.details.hose_diameter ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        hose_diameter: event.target.value,
                      },
                    }))
                  }
                  placeholder='Ej.: 1 1/2"'
                />
              </label>
              <label className="field">
                <span>Última revisión</span>
                <input
                  className="input"
                  type="date"
                  value={draft.details.last_review_date ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        last_review_date: event.target.value,
                      },
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Próxima revisión</span>
                <input
                  className="input"
                  type="date"
                  value={draft.details.next_review_date ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        next_review_date: event.target.value,
                      },
                    }))
                  }
                />
              </label>
              <label className="checkbox-field equipment-specific-check">
                <input
                  type="checkbox"
                  checked={Boolean(draft.details.has_axe)}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        has_axe: event.target.checked,
                      },
                    }))
                  }
                />
                <span>Incluye hacha</span>
              </label>
            </div>
          </fieldset>
        )}

        {draftKind === 'camilla' && (
          <fieldset className="equipment-specific-fieldset">
            <legend>Ficha de la camilla</legend>
            <div className="form-grid form-grid--three">
              <label className="field">
                <span>Tipo de camilla</span>
                <select
                  className="input"
                  value={draft.details.stretcher_type ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        stretcher_type: event.target.value,
                      },
                    }))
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
                  checked={Boolean(draft.details.has_spider)}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        has_spider: event.target.checked,
                      },
                    }))
                  }
                />
                <span>Araña / inmovilizador de cuerpo</span>
              </label>
              <label className="checkbox-field equipment-specific-check">
                <input
                  type="checkbox"
                  checked={Boolean(draft.details.has_cervical_collar)}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        has_cervical_collar: event.target.checked,
                      },
                    }))
                  }
                />
                <span>Collarín cervical</span>
              </label>
              <label className="checkbox-field equipment-specific-check">
                <input
                  type="checkbox"
                  checked={Boolean(draft.details.has_limb_immobilizers)}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        has_limb_immobilizers: event.target.checked,
                      },
                    }))
                  }
                />
                <span>Inmovilizadores de extremidades</span>
              </label>
              <label className="checkbox-field equipment-specific-check">
                <input
                  type="checkbox"
                  checked={Boolean(draft.details.has_straps)}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      details: {
                        ...current.details,
                        has_straps: event.target.checked,
                      },
                    }))
                  }
                />
                <span>Correas de sujeción</span>
              </label>
            </div>
          </fieldset>
        )}

        {supportsEquipmentItems(draft.category) && (
          <p className="table-secondary">
            Después de guardar el equipo, agrega o quita elementos con su fecha
            de vencimiento desde la ficha del botiquín, kit, gabinete o camilla.
          </p>
        )}

        <fieldset className="equipment-risks-fieldset">
          <legend>Riesgos o factores presentes en el equipo</legend>
          <div className="equipment-risks-grid">
            {RISK_FACTORS.map((risk) => (
              <label key={risk.value} className="checkbox-field">
                <input
                  type="checkbox"
                  checked={draft.riskFactors.includes(risk.value)}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      riskFactors: event.target.checked
                        ? [...current.riskFactors, risk.value]
                        : current.riskFactors.filter(
                            (value) => value !== risk.value,
                          ),
                    }))
                  }
                />
                <span>{risk.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="field">
          <span>Notas del equipo</span>
          <textarea
            className="input"
            rows={2}
            value={draft.notes}
            onChange={(event) =>
              setDraft((current) => ({ ...current, notes: event.target.value }))
            }
          />
        </label>
        <div className="row-actions" style={{ marginTop: 14 }}>
          <button
            type="button"
            className="button button--primary"
            disabled={creating || updating}
            onClick={() => void saveEquipment()}
          >
            {creating || updating ? 'Guardando…' : 'Guardar equipo'}
          </button>
        </div>
      </FullScreenView>

      <FullScreenView
        open={eventModalOpen}
        wide
        title={`${EVENT_LABELS[eventDraft.kind]} del equipo`}
        eyebrow="SST · Inspecciones desde el teléfono"
        onClose={() => setEventModalOpen(false)}
      >
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Fecha</span>
            <input
              className="input"
              type="date"
              value={eventDraft.eventDate}
              onChange={(event) =>
                setEventDraft((current) => ({
                  ...current,
                  eventDate: event.target.value,
                }))
              }
            />
          </label>
          {eventDraft.kind === 'inspection' && (
            <div
              className="equipment-checklist"
              style={{ gridColumn: '1 / -1' }}
            >
              <div className="equipment-checklist__head">
                <strong>Checklist de inspección</strong>
                <span>
                  Marca cada punto. Si hay un hallazgo, describe la acción en
                  “Hallazgos” y “Acciones”.
                </span>
              </div>
              {checklistForEquipment(
                equipment.find((item) => item.id === eventEquipmentId),
              ).map((item) => (
                <div key={item} className="equipment-checklist__row">
                  <span>{item}</span>
                  <div className="inspection-checklist__options">
                    {[
                      ['ok', 'Conforme'],
                      ['finding', 'Hallazgo'],
                      ['na', 'No aplica'],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        className={`inspection-choice inspection-choice--${value}${
                          (eventDraft.checklist[item] ?? 'ok') === value
                            ? ' is-active'
                            : ''
                        }`}
                        aria-pressed={
                          (eventDraft.checklist[item] ?? 'ok') === value
                        }
                        onClick={() =>
                          setEventDraft((current) => ({
                            ...current,
                            checklist: {
                              ...current.checklist,
                              [item]: value,
                            },
                          }))
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {eventDraft.kind === 'inspection' && (
            <>
              <label className="field">
                <span>Resultado</span>
                <select
                  className="input"
                  value={eventDraft.result}
                  onChange={(event) =>
                    setEventDraft((current) => ({
                      ...current,
                      result: event.target.value,
                    }))
                  }
                >
                  <option value="ok">Sin hallazgos</option>
                  <option value="with_findings">Con hallazgos</option>
                  <option value="critical">Crítico</option>
                  <option value="not_applicable">No aplica</option>
                </select>
              </label>
              <label className="field">
                <span>Inspector</span>
                <input
                  className="input"
                  value={eventDraft.inspectorName}
                  onChange={(event) =>
                    setEventDraft((current) => ({
                      ...current,
                      inspectorName: event.target.value,
                    }))
                  }
                  placeholder="Nombre del inspector"
                />
              </label>
            </>
          )}
          {eventDraft.kind === 'maintenance' && (
            <>
              <label className="field">
                <span>Tipo de mantenimiento</span>
                <select
                  className="input"
                  value={eventDraft.maintenanceType}
                  onChange={(event) =>
                    setEventDraft((current) => ({
                      ...current,
                      maintenanceType: event.target.value,
                    }))
                  }
                >
                  <option value="Preventivo">Preventivo</option>
                  <option value="Correctivo">Correctivo</option>
                  <option value="Predictivo">Predictivo</option>
                </select>
              </label>
              <label className="field">
                <span>Proveedor</span>
                <input
                  className="input"
                  value={eventDraft.provider}
                  onChange={(event) =>
                    setEventDraft((current) => ({
                      ...current,
                      provider: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Costo (COP)</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  step="0.01"
                  value={eventDraft.cost}
                  onChange={(event) =>
                    setEventDraft((current) => ({
                      ...current,
                      cost: event.target.value,
                    }))
                  }
                />
              </label>
            </>
          )}
          {eventDraft.kind === 'movement' && (
            <>
              <label className="field">
                <span>Sede destino</span>
                <select
                  className="input"
                  value={eventDraft.toSiteId}
                  onChange={(event) =>
                    setEventDraft((current) => ({
                      ...current,
                      toSiteId: event.target.value,
                      toAreaId: '',
                    }))
                  }
                >
                  <option value="">Mantener sede actual</option>
                  {sites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Área destino</span>
                <select
                  className="input"
                  value={eventDraft.toAreaId}
                  onChange={(event) =>
                    setEventDraft((current) => ({
                      ...current,
                      toAreaId: event.target.value,
                    }))
                  }
                >
                  <option value="">Sin área</option>
                  {eventAreas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {eventDraft.kind !== 'movement' && eventDraft.kind !== 'retirement' && (
            <label className="field">
              <span>Próxima fecha</span>
              <input
                className="input"
                type="date"
                value={eventDraft.nextDate}
                onChange={(event) =>
                  setEventDraft((current) => ({
                    ...current,
                    nextDate: event.target.value,
                  }))
                }
              />
            </label>
          )}
        </div>
        <label className="field">
          <span>
            {eventDraft.kind === 'retirement'
              ? 'Motivo de la baja'
              : 'Hallazgos'}
          </span>
          <textarea
            className="input"
            rows={2}
            value={eventDraft.findings}
            onChange={(event) =>
              setEventDraft((current) => ({
                ...current,
                findings: event.target.value,
              }))
            }
          />
        </label>
        <label className="field">
          <span>Acciones o plan de mejora</span>
          <textarea
            className="input"
            rows={2}
            value={eventDraft.actions}
            onChange={(event) =>
              setEventDraft((current) => ({
                ...current,
                actions: event.target.value,
              }))
            }
          />
        </label>
        <label className="field">
          <span>Evidencia o acta (PDF)</span>
          <input
            className="input"
            type="file"
            accept="application/pdf"
            aria-label="Evidencia del evento del equipo"
            onChange={(event) =>
              setEventDraft((current) => ({
                ...current,
                evidence: event.target.files?.[0] ?? null,
              }))
            }
          />
        </label>
        <div className="row-actions" style={{ marginTop: 14 }}>
          <button
            type="button"
            className="button button--primary"
            disabled={creatingEvent}
            onClick={() => void saveEvent()}
          >
            {creatingEvent
              ? 'Guardando…'
              : `Registrar ${EVENT_LABELS[eventDraft.kind].toLowerCase()}`}
          </button>
        </div>
      </FullScreenView>
    </section>
  );
}
