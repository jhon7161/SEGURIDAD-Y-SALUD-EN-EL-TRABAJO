import { EppCoverage } from './sst/EppCoverage';
import { readYear, years } from './sst/prevention';
import { GuideSuggestions } from './sst/GuideSuggestions';
import { Subnav } from '../../components/Subnav';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import { EppReturnsPanel } from './EppReturnsPanel';
import { TenantEppDeliveryPage } from './TenantEppDeliveryPage';
import { EmployeeSizesList } from './EmployeeSizesList';
import { eppDeliveryReasonLabel } from './eppDeliveryReasons';
import { OpenFileButton } from './OpenFileButton';
import {
  useAdjustEppInventoryMutation,
  useCreateEppCatalogItemMutation,
  useCreateEppInspectionMutation,
  useCreateEppSpecialItemMutation,
  useCreatePurchaseRequestMutation,
  useCreateUploadUrlMutation,
  useGetEppDeliveriesQuery,
  useGetEppOverviewQuery,
  useGetEppSpecialHistoryQuery,
  useGetAreasQuery,
  useGetPositionsQuery,
  useGetRiskMatrixQuery,
  useGetTenantSitesQuery,
  useSetEppCatalogReturnableMutation,
  useUpdateEppSpecialItemMutation,
  useUpdatePurchaseStatusMutation,
  useUpsertEppBudgetMutation,
  useUpsertEppMatrixMutation,
  type EppCategory,
  type EppDelivery,
  type EppInventoryItem,
  type EppMatrixItem,
  type EppPurchase,
  type EppSpecialItem,
  type UpdateEppSpecialItemInput,
} from '../api/tenantApi';

const CATEGORY_LABELS: Record<EppCategory, string> = {
  cabeza: 'Cabeza',
  visual: 'Visual',
  auditivo: 'Auditivo',
  respiratorio: 'Respiratorio',
  manos: 'Manos',
  pies: 'Pies',
  cuerpo: 'Cuerpo',
  alturas: 'Trabajo en alturas',
  electrico: 'Eléctrico',
  radiacion: 'Radiación',
  otro: 'Otro',
};

const PURCHASE_LABELS: Record<string, string> = {
  solicitado: 'Solicitado',
  cotizado: 'Cotizado',
  aprobado: 'Aprobado',
  comprado: 'Comprado',
  en_bodega: 'En bodega',
  cancelado: 'Cancelado',
};

const PURCHASE_CLASSES: Record<string, string> = {
  solicitado: 'badge--pending',
  cotizado: 'badge--self-partial',
  aprobado: 'badge--approved',
  comprado: 'badge--active',
  en_bodega: 'badge--self-compliant',
  cancelado: 'badge--inactive',
};

const PURCHASE_ORDER = [
  'solicitado',
  'cotizado',
  'aprobado',
  'comprado',
  'en_bodega',
];

const INSPECTION_LABELS: Record<string, string> = {
  vigente: 'Vigente',
  inspeccion_por_vencer: 'Inspección por vencer',
  inspeccion_vencida: 'Inspección vencida',
  vencido: 'Vencido',
  retirado: 'Retirado',
};

const INSPECTION_CLASSES: Record<string, string> = {
  vigente: 'badge--self-compliant',
  inspeccion_por_vencer: 'badge--self-partial',
  inspeccion_vencida: 'badge--self-non-compliant',
  vencido: 'badge--self-non-compliant',
  retirado: 'badge--inactive',
};

const INVENTORY_CLASSES: Record<string, string> = {
  ok: 'badge--self-compliant',
  reorden: 'badge--self-partial',
  critico: 'badge--self-non-compliant',
};

const DELIVERY_STATUS_LABELS: Record<string, string> = {
  borrador: 'Borrador',
  pendiente_aceptacion: 'Pendiente de aceptación',
  completada: 'Completada',
  anulada: 'Anulada',
};

const INVENTORY_LABELS: Record<string, string> = {
  ok: 'Stock OK',
  reorden: 'Punto de reorden',
  critico: 'Stock crítico',
};

type TabId =
  | 'inventory'
  | 'matrix'
  | 'special'
  | 'deliveries'
  | 'returns'
  | 'sizes'
  | 'purchases';

function todayLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function currency(value: string | number | null | undefined): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

const emptySpecialForm = {
  epp_id: '',
  site_id: '',
  serial_number: '',
  asset_tag: '',
  manufacture_date: '',
  expiration_date: '',
  inspection_frequency_days: '180',
  next_inspection_at: '',
  notes: '',
  photo_file: null as File | null,
  certificate_file: null as File | null,
};

const EMPTY_LIST: never[] = [];

export function TenantEppPage() {
  const [params] = useSearchParams();
  return params.get('tab') === 'coverage' ? <EppCoverage /> : <EppOperations />;
}

function EppOperations() {
  const context = useAppSelector((state) => state.auth.context);
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;
  const canSeeEmployeeProfile =
    context?.permissions.includes('employee.read') ?? false;

  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const tab: TabId =
    requestedTab === 'special' ||
    requestedTab === 'deliveries' ||
    requestedTab === 'returns' ||
    requestedTab === 'matrix' ||
    requestedTab === 'sizes' ||
    requestedTab === 'purchases'
      ? requestedTab
      : 'inventory';

  function selectTab(next: TabId) {
    const params = new URLSearchParams(searchParams);
    params.set('tab', next);
    params.delete('egreso');
    setSearchParams(params);
  }

  const [siteFilter, setSiteFilter] = useState('');
  const [deliveryMonth, setDeliveryMonth] = useState('');
  const requestedYear = Number(searchParams.get('year'));
  const yearParam = Number.isInteger(requestedYear) && requestedYear >= 2020 && requestedYear <= 2100
    ? requestedYear : undefined;
  function selectYear(value: string) {
    const params = new URLSearchParams(searchParams);
    params.set('year', value);
    setSearchParams(params);
  }
  const [deliveryArea, setDeliveryArea] = useState('');
  const [deliveryPosition, setDeliveryPosition] = useState('');
  const [deliverySearch, setDeliverySearch] = useState('');

  const { currentData: data, isLoading, isError } = useGetEppOverviewQuery({
    site_id: siteFilter || undefined,
    year: yearParam,
  });
  // La API elige el ciclo activo cuando se abre la ruta sin año.
  const selectedYear = yearParam ?? data?.year ?? readYear(searchParams.toString());
  useEffect(() => {
    if (yearParam || !data?.year) return;
    const params = new URLSearchParams(searchParams);
    params.set('year', String(data.year));
    setSearchParams(params, { replace: true });
  }, [data?.year, yearParam, searchParams, setSearchParams]);
  const deliveryYear = String(selectedYear);
  const yearOptions = years.includes(selectedYear)
    ? years : [selectedYear, ...years].sort((a, b) => b - a);
  const canEditPurchases = canManage && !isError && data?.year === selectedYear && !data.cycle_closed;
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: areasData } = useGetAreasQuery();
  const { data: positionsData } = useGetPositionsQuery();
  const { data: risksData } = useGetRiskMatrixQuery();

  const sites = sitesData?.items ?? [];
  const areas = areasData?.items ?? [];
  const positions = positionsData?.items ?? [];
  const catalog = data?.catalog ?? EMPTY_LIST;
  const inventory = data?.inventory ?? EMPTY_LIST;
  const matrix = data?.matrix ?? EMPTY_LIST;
  const specialItems = data?.special_items ?? EMPTY_LIST;
  const purchases = data?.purchases ?? EMPTY_LIST;
  const budget = data?.budget;
  const reconciliation = data?.reconciliation;
  const unconfirmedReceipts = purchases.filter(purchase =>
    purchase.status === 'en_bodega' && Number(purchase.total) > 0 && !purchase.budget_applied_at,
  );
  const filterKey = JSON.stringify([
    siteFilter, selectedYear, deliveryMonth, deliveryArea, deliveryPosition, deliverySearch,
  ]);
  const [pageState, setPageState] = useState({ filterKey, page: 1 });
  const deliveryPage = pageState.filterKey === filterKey ? pageState.page : 1;
  function setDeliveryPage(change: (page: number) => number) {
    setPageState({ filterKey, page: change(deliveryPage) });
  }
  const { currentData: deliveriesData, isFetching: deliveriesLoading } =
    useGetEppDeliveriesQuery(
      {
        site_id: siteFilter || undefined,
        year: selectedYear,
        month: deliveryMonth ? Number(deliveryMonth) : undefined,
        area_id: deliveryArea || undefined,
        position_id: deliveryPosition || undefined,
        search: deliverySearch.trim() || undefined,
        page: deliveryPage,
        page_size: 20,
      },
      { skip: tab !== 'deliveries' || (!yearParam && !data) },
    );
  const deliveries = deliveriesData?.items ?? (EMPTY_LIST as EppDelivery[]);
  const deliveriesTotal = deliveriesData?.total ?? deliveries.length;
  const deliveriesHasMore = deliveriesData?.has_more ?? false;
  const deliveriesPage = deliveriesData?.page ?? deliveryPage;
  const deliveriesPageSize = deliveriesData?.page_size ?? 20;
  const visibleDeliveries = deliveries;

  const [createCatalog, { isLoading: savingCatalog }] =
    useCreateEppCatalogItemMutation();
  const [setCatalogReturnable] = useSetEppCatalogReturnableMutation();
  const [adjustInventory, { isLoading: savingAdjust }] =
    useAdjustEppInventoryMutation();
  const [upsertMatrix, { isLoading: savingMatrix }] =
    useUpsertEppMatrixMutation();
  const [createSpecialItem, { isLoading: savingSpecial }] =
    useCreateEppSpecialItemMutation();
  const [updateSpecialItem] = useUpdateEppSpecialItemMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();
  const [createInspection, { isLoading: savingInspection }] =
    useCreateEppInspectionMutation();
  const [createPurchase, { isLoading: savingPurchase }] =
    useCreatePurchaseRequestMutation();
  const [updatePurchaseStatus, { isLoading: updatingPurchase }] =
    useUpdatePurchaseStatusMutation();
  const [upsertBudget, { isLoading: savingBudget }] =
    useUpsertEppBudgetMutation();

  const [catalogOpen, setCatalogOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [matrixOpen, setMatrixOpen] = useState(false);
  const [matrixEditing, setMatrixEditing] = useState<EppMatrixItem | null>(
    null,
  );
  const [specialOpen, setSpecialOpen] = useState(false);
  const [inspectionOpen, setInspectionOpen] = useState<EppSpecialItem | null>(
    null,
  );
  const [purchaseYear, setPurchaseYear] = useState<number | null>(null);
  const purchaseOpen = purchaseYear === selectedYear && canEditPurchases;
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [catalogForm, setCatalogForm] = useState({
    code: '',
    name: '',
    category: 'cabeza' as EppCategory,
    unit: 'unidad',
    is_special: false,
    is_returnable: false,
    requires_serial: false,
    requires_inspection: false,
    inspection_frequency_days: '',
    useful_life_days: '',
    min_stock: '0',
    reorder_point: '0',
    reference_unit_cost: '0',
    notes: '',
  });
  const [adjustForm, setAdjustForm] = useState({
    site_id: '',
    epp_id: '',
    quantity: '1',
    unit_cost: '0',
    movement_type: 'entrada' as 'entrada' | 'ajuste' | 'devolucion',
    notes: '',
  });
  const [matrixForm, setMatrixForm] = useState({
    position_id: '',
    area_id: '',
    epp_id: '',
    quantity: '1',
    is_required: true,
    replacement_frequency_days: '',
    risk_assessment_id: '',
    notes: '',
  });
  const [specialForm, setSpecialForm] = useState(emptySpecialForm);
  const [inspectionForm, setInspectionForm] = useState({
    inspection_type: 'visual',
    inspected_at: todayLocal(),
    inspector_name: '',
    result: 'aprobado',
    findings: '',
    next_inspection_at: '',
    certificate_number: '',
  });
  const [inspectionEvidenceFile, setInspectionEvidenceFile] =
    useState<File | null>(null);
  const [specialDocumentsItem, setSpecialDocumentsItem] =
    useState<EppSpecialItem | null>(null);
  const [specialPhotoFile, setSpecialPhotoFile] = useState<File | null>(null);
  const [specialCertificateFile, setSpecialCertificateFile] =
    useState<File | null>(null);
  const [specialNextInspection, setSpecialNextInspection] = useState('');
  const [specialFrequency, setSpecialFrequency] = useState('180');
  const [specialDocumentsError, setSpecialDocumentsError] = useState<
    string | null
  >(null);
  const [savingSpecialDocuments, setSavingSpecialDocuments] = useState(false);
  const [purchaseForm, setPurchaseForm] = useState({
    site_id: '',
    supplier: '',
    quote_number: '',
    expected_delivery: '',
    notes: '',
    items: [{ epp_id: '', quantity: '1', unit_cost: '0' }],
  });
  const [budgetForm, setBudgetForm] = useState({
    year: String(selectedYear),
    projected_amount: budget?.projected_amount ?? '0',
    notes: budget?.notes ?? '',
  });

  const specialCatalog = catalog.filter(
    (item) => item.is_special || item.requires_serial,
  );

  async function uploadEppFile(
    file: File,
    kind: 'photo' | 'pdf',
  ): Promise<string> {
    const isPhoto = kind === 'photo';
    const signed = await createUploadUrl({
      purpose: isPhoto ? 'epp_photo' : 'standard_evidence',
      file_name: file.name,
      mime_type: isPhoto
        ? (file.type as 'image/png' | 'image/jpeg' | 'image/webp')
        : 'application/pdf',
      size_bytes: file.size,
    }).unwrap();
    const response = await fetch(signed.signed_url, {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': file.type },
    });
    if (!response.ok) {
      throw new Error('No se pudo subir el archivo del EPP.');
    }
    return signed.path;
  }

  const {
    data: specialHistory,
    isLoading: specialHistoryLoading,
    isFetching: specialHistoryFetching,
    isError: specialHistoryError,
  } = useGetEppSpecialHistoryQuery(inspectionOpen?.id ?? '', {
    skip: !inspectionOpen,
  });
  const historyMatchesItem = Boolean(
    specialHistory &&
    inspectionOpen &&
    specialHistory.item.id === inspectionOpen.id,
  );
  const historyLoading =
    Boolean(inspectionOpen) &&
    !historyMatchesItem &&
    !specialHistoryError &&
    (specialHistoryLoading || specialHistoryFetching);

  const risks = risksData?.assessments ?? [];

  const totals = useMemo(() => {
    const stockUnits = inventory.reduce(
      (sum, item) => sum + item.quantity_on_hand,
      0,
    );
    const inventoryValue = inventory.reduce(
      (sum, item) => sum + item.quantity_on_hand * Number(item.unit_cost),
      0,
    );
    return {
      stockUnits,
      inventoryValue,
      critical: data?.alerts.stock.length ?? 0,
      specialAlerts: data?.alerts.inspections.length ?? 0,
      purchasePipeline: purchases
        .filter((purchase) => !['en_bodega', 'cancelado'].includes(purchase.status))
        .reduce((sum, purchase) => sum + Number(purchase.total), 0),
      executed: Number(budget?.executed_amount ?? 0),
      projected: Number(budget?.projected_amount ?? 0),
    };
  }, [inventory, purchases, data, budget]);

  function resetCatalogs() {
    setCatalogForm({
      code: '',
      name: '',
      category: 'cabeza',
      unit: 'unidad',
      is_special: false,
      is_returnable: false,
      requires_serial: false,
      requires_inspection: false,
      inspection_frequency_days: '',
      useful_life_days: '',
      min_stock: '0',
      reorder_point: '0',
      reference_unit_cost: '0',
      notes: '',
    });
    setFormError(null);
    setCatalogOpen(true);
  }

  async function submitCatalog() {
    setFormError(null);
    if (!catalogForm.code.trim() || !catalogForm.name.trim()) {
      setFormError('Indica el código y el nombre del EPP.');
      return;
    }
    try {
      await createCatalog({
        code: catalogForm.code.trim().toUpperCase(),
        name: catalogForm.name.trim(),
        category: catalogForm.category,
        unit: catalogForm.unit.trim() || 'unidad',
        is_special: catalogForm.is_special,
        is_returnable: catalogForm.is_returnable,
        requires_serial: catalogForm.requires_serial,
        requires_inspection: catalogForm.requires_inspection,
        inspection_frequency_days: catalogForm.inspection_frequency_days
          ? Number(catalogForm.inspection_frequency_days)
          : null,
        useful_life_days: catalogForm.useful_life_days
          ? Number(catalogForm.useful_life_days)
          : null,
        min_stock: Number(catalogForm.min_stock) || 0,
        reorder_point: Number(catalogForm.reorder_point) || 0,
        reference_unit_cost: Number(catalogForm.reference_unit_cost) || 0,
        notes: catalogForm.notes.trim() || null,
      }).unwrap();
      setCatalogOpen(false);
      setSuccess('Elemento agregado al catálogo de EPP.');
    } catch (err) {
      setFormError(queryErrorMessage(err, 'No se pudo crear el EPP.'));
    }
  }

  async function submitAdjust() {
    setFormError(null);
    if (!adjustForm.site_id || !adjustForm.epp_id) {
      setFormError('Selecciona la sede y el EPP.');
      return;
    }
    if (!Number(adjustForm.quantity)) {
      setFormError('La cantidad debe ser distinta de cero.');
      return;
    }
    try {
      await adjustInventory({
        site_id: adjustForm.site_id,
        epp_id: adjustForm.epp_id,
        quantity: Number(adjustForm.quantity),
        unit_cost: Number(adjustForm.unit_cost) || 0,
        movement_type: adjustForm.movement_type,
        notes: adjustForm.notes.trim() || null,
      }).unwrap();
      setAdjustOpen(false);
      setSuccess('Inventario actualizado con movimiento trazable.');
    } catch (err) {
      setFormError(queryErrorMessage(err, 'No se pudo ajustar el inventario.'));
    }
  }

  async function submitMatrix() {
    setFormError(null);
    if (!matrixForm.position_id || !matrixForm.epp_id) {
      setFormError('Selecciona el cargo y el EPP.');
      return;
    }
    try {
      await upsertMatrix({
        position_id: matrixForm.position_id,
        area_id: matrixForm.area_id || null,
        epp_id: matrixForm.epp_id,
        quantity: Number(matrixForm.quantity) || 1,
        is_required: matrixForm.is_required,
        replacement_frequency_days: matrixForm.replacement_frequency_days
          ? Number(matrixForm.replacement_frequency_days)
          : null,
        risk_assessment_id: matrixForm.risk_assessment_id || null,
        notes: matrixForm.notes.trim() || null,
      }).unwrap();
      setMatrixOpen(false);
      setMatrixEditing(null);
      setSuccess(
        matrixEditing
          ? 'EPP del cargo actualizado.'
          : 'Matriz de EPP actualizada para el cargo.',
      );
    } catch (err) {
      setFormError(
        queryErrorMessage(err, 'No se pudo guardar la matriz de EPP.'),
      );
    }
  }

  async function submitSpecial() {
    setFormError(null);
    if (
      !specialForm.epp_id ||
      !specialForm.site_id ||
      !specialForm.serial_number.trim()
    ) {
      setFormError('Selecciona el EPP, la sede e indica el serial.');
      return;
    }
    try {
      const photoPath = specialForm.photo_file
        ? await uploadEppFile(specialForm.photo_file, 'photo')
        : null;
      const certificatePath = specialForm.certificate_file
        ? await uploadEppFile(specialForm.certificate_file, 'pdf')
        : null;
      await createSpecialItem({
        epp_id: specialForm.epp_id,
        site_id: specialForm.site_id,
        serial_number: specialForm.serial_number.trim(),
        asset_tag: specialForm.asset_tag.trim() || null,
        manufacture_date: specialForm.manufacture_date || null,
        expiration_date: specialForm.expiration_date || null,
        inspection_frequency_days:
          Number(specialForm.inspection_frequency_days) || 180,
        next_inspection_at: specialForm.next_inspection_at || null,
        photo_path: photoPath,
        certificate_path: certificatePath,
        notes: specialForm.notes.trim() || null,
      }).unwrap();
      setSpecialOpen(false);
      setSpecialForm((prev) => ({
        ...prev,
        photo_file: null,
        certificate_file: null,
      }));
      setSuccess('EPP especial registrado con foto, documentos y control.');
    } catch (err) {
      setFormError(
        queryErrorMessage(err, 'No se pudo registrar el EPP especial.'),
      );
    }
  }

  async function submitInspection() {
    if (!inspectionOpen) return;
    setFormError(null);
    if (!inspectionForm.inspector_name.trim()) {
      setFormError('Indica el nombre del inspector.');
      return;
    }
    try {
      const evidencePath = inspectionEvidenceFile
        ? await uploadEppFile(inspectionEvidenceFile, 'pdf')
        : null;
      await createInspection({
        id: inspectionOpen.id,
        body: {
          inspection_type: inspectionForm.inspection_type,
          inspected_at: inspectionForm.inspected_at || undefined,
          inspector_name: inspectionForm.inspector_name.trim(),
          result: inspectionForm.result,
          findings: inspectionForm.findings.trim() || null,
          next_inspection_at: inspectionForm.next_inspection_at || null,
          evidence_path: evidencePath,
          certificate_number: inspectionForm.certificate_number.trim() || null,
        },
      }).unwrap();
      setInspectionOpen(null);
      setInspectionEvidenceFile(null);
      setSuccess('Inspección y evidencia registradas en el historial del EPP.');
    } catch (err) {
      setFormError(
        queryErrorMessage(err, 'No se pudo registrar la inspección.'),
      );
    }
  }

  function openInspection(item: EppSpecialItem) {
    setInspectionForm({
      inspection_type: 'visual',
      inspected_at: todayLocal(),
      inspector_name: '',
      result: 'aprobado',
      findings: '',
      next_inspection_at: '',
      certificate_number: '',
    });
    setFormError(null);
    setInspectionEvidenceFile(null);
    setInspectionOpen(item);
  }

  async function saveSpecialDocuments() {
    if (!specialDocumentsItem) return;
    setSpecialDocumentsError(null);
    setSavingSpecialDocuments(true);
    try {
      const body: UpdateEppSpecialItemInput = {};
      if (specialPhotoFile) {
        body.photo_path = await uploadEppFile(specialPhotoFile, 'photo');
      }
      if (specialCertificateFile) {
        body.certificate_path = await uploadEppFile(
          specialCertificateFile,
          'pdf',
        );
      }
      if (specialNextInspection) {
        body.next_inspection_at = specialNextInspection;
      }
      if (specialFrequency) {
        body.inspection_frequency_days = Number(specialFrequency) || 180;
      }
      await updateSpecialItem({
        id: specialDocumentsItem.id,
        body,
      }).unwrap();
      setSpecialDocumentsItem(null);
      setSpecialPhotoFile(null);
      setSpecialCertificateFile(null);
      setSuccess('Documentos y programación del EPP actualizados.');
    } catch (err) {
      setSpecialDocumentsError(
        queryErrorMessage(
          err,
          'No se pudieron guardar los documentos del EPP.',
        ),
      );
    } finally {
      setSavingSpecialDocuments(false);
    }
  }

  async function submitPurchase() {
    setFormError(null);
    if (!purchaseOpen) return;
    const items = purchaseForm.items.filter(
      (item) => item.epp_id && Number(item.quantity) > 0,
    );
    if (items.length === 0) {
      setFormError('Agrega al menos un ítem a la solicitud.');
      return;
    }
    try {
      const result = await createPurchase({
        site_id: purchaseForm.site_id || null,
        year: selectedYear,
        supplier: purchaseForm.supplier.trim() || null,
        quote_number: purchaseForm.quote_number.trim() || null,
        expected_delivery: purchaseForm.expected_delivery || null,
        notes: purchaseForm.notes.trim() || null,
        items: items.map((item) => ({
          epp_id: item.epp_id,
          quantity: Number(item.quantity),
          unit_cost: Number(item.unit_cost) || 0,
        })),
      }).unwrap();
      setPurchaseYear(null);
      setSuccess(
        `Solicitud ${result.request_number} creada por ${currency(result.total)}.`,
      );
      setPurchaseForm({
        site_id: '',
        supplier: '',
        quote_number: '',
        expected_delivery: '',
        notes: '',
        items: [{ epp_id: '', quantity: '1', unit_cost: '0' }],
      });
    } catch (err) {
      setFormError(queryErrorMessage(err, 'No se pudo crear la solicitud.'));
    }
  }

  async function submitBudget() {
    if (!canEditPurchases || budgetForm.year !== deliveryYear) return;
    setFormError(null);
    try {
      await upsertBudget({
        year: Number(budgetForm.year),
        projected_amount: Number(budgetForm.projected_amount) || 0,
        notes: budgetForm.notes.trim() || null,
      }).unwrap();
      setBudgetOpen(false);
      setSuccess('Presupuesto anual de EPP actualizado.');
    } catch (err) {
      setFormError(
        queryErrorMessage(err, 'No se pudo guardar el presupuesto.'),
      );
    }
  }

  async function advancePurchase(purchase: EppPurchase) {
    setFormError(null);
    const currentIndex = PURCHASE_ORDER.indexOf(purchase.status);
    const nextStatus = PURCHASE_ORDER[currentIndex + 1];
    if (!nextStatus) return;
    const siteId = purchase.site_id || siteFilter || sites[0]?.id || null;
    if (nextStatus === 'en_bodega' && !siteId) {
      setFormError('Selecciona una sede antes de recibir el inventario.');
      return;
    }
    try {
      await updatePurchaseStatus({
        id: purchase.id,
        status: nextStatus,
        site_id: siteId,
      }).unwrap();
      setSuccess(
        `Solicitud ${purchase.request_number} avanzó a ${PURCHASE_LABELS[nextStatus]}.`,
      );
    } catch (err) {
      setFormError(
        queryErrorMessage(err, 'No se pudo actualizar la solicitud.'),
      );
    }
  }

  if (requestedTab === 'deliver') {
    return <TenantEppDeliveryPage />;
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · EPP</span>
          <h2>EPP</h2>
          <p>
            Matriz por cargo, stock y punto de reorden, EPP especiales con
            serial e inspección, entregas con filtros por mes, año, área y
            cargo, compras y presupuesto ejecutado.
          </p>
        </div>
        <div
          className="row-actions"
          style={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}
        >
          {canSeeEmployeeProfile && (
            <Link className="button button--ghost button--small"
              to={'?' + new URLSearchParams({ ...Object.fromEntries(searchParams), tab: 'coverage', year: String(selectedYear) })}>
              Cobertura y reposiciones
            </Link>
          )}
          <Link
            to="/app/sst/operacion/epp?tab=deliver"
            className="button button--primary button--small"
          >
            Entregar EPP
          </Link>
          {canManage && (tab === 'inventory' || tab === 'matrix') && (
            <>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={resetCatalogs}
              >
                Nuevo EPP
              </button>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => {
                  setAdjustForm((prev) => ({
                    ...prev,
                    site_id: prev.site_id || siteFilter || sites[0]?.id || '',
                  }));
                  setFormError(null);
                  setAdjustOpen(true);
                }}
              >
                Movimiento de inventario
              </button>
            </>
          )}
        </div>
      </div>

      <div className="form-section" style={{ padding: '16px 16px 0' }}>
        <div
          className="row-actions"
          style={{ justifyContent: 'space-between' }}
        >
          <Subnav>
            <div className="row-actions epp-tabs">
              {(
                [
                  ['inventory', 'Inventario'],
                  ['matrix', 'Matriz por cargo'],
                  ['special', 'EPP especiales'],
                  ['deliveries', 'Entregas'],
                  ['returns', 'Devoluciones y paz y salvo'],
                  ['sizes', 'Lista de tallas y dotación'],
                  ['purchases', 'Compras y presupuesto'],
                ] as Array<[TabId, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`button button--small ${tab === id ? 'button--primary' : 'button--ghost'}`}
                  aria-pressed={tab === id}
                  onClick={() => selectTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </Subnav>
          <label className="field" style={{ maxWidth: 260 }}>
            <span>Sede</span>
            <select
              className="input"
              value={siteFilter}
              onChange={(event) => setSiteFilter(event.target.value)}
            >
              <option value="">Todas las sedes</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {(tab === 'inventory' ||
        tab === 'matrix' ||
        tab === 'special' ||
        tab === 'purchases') && (
        <div className="stats-grid" style={{ padding: '16px' }}>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Unidades en inventario</span>
            <strong className="stat-value">{totals.stockUnits}</strong>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Valor del inventario</span>
            <strong className="stat-value stat-value--text">
              {currency(totals.inventoryValue)}
            </strong>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Alertas de stock</span>
            <strong className="stat-value">{totals.critical}</strong>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Inspecciones por vencer</span>
            <strong className="stat-value">{totals.specialAlerts}</strong>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Presupuesto ejecutado</span>
            <strong className="stat-value stat-value--text">
              {currency(totals.executed)} / {currency(totals.projected)}
            </strong>
          </article>
        </div>
      )}

      {success && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">No se pudo cargar el módulo de EPP.</Alert>
        </div>
      )}
      {formError &&
        !catalogOpen &&
        !adjustOpen &&
        !matrixOpen &&
        !specialOpen &&
        !inspectionOpen &&
        !purchaseOpen &&
        !budgetOpen && (
          <div style={{ padding: '0 16px 12px' }}>
            <Alert tone="error" onClose={() => setFormError(null)}>
              {formError}
            </Alert>
          </div>
        )}

      {tab === 'returns' && <EppReturnsPanel />}

      {tab === 'inventory' && (
        <div className="table-wrap">
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>EPP</th>
                <th>Sede</th>
                <th>Stock</th>
                <th>Mínimo / reorden</th>
                <th>Costo unitario</th>
                <th>Alerta</th>
                <th>Uniforme retornable</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={7}>
                    <span className="table-secondary">
                      Cargando inventario…
                    </span>
                  </td>
                </tr>
              )}
              {!isLoading && inventory.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <span className="table-secondary">
                      Sin inventario. Registra una entrada o recibe una compra.
                    </span>
                  </td>
                </tr>
              )}
              {inventory.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="table-primary">{item.epp_name}</div>
                    <div className="table-secondary">
                      {item.epp_code} · lote {item.batch}
                    </div>
                  </td>
                  <td>{item.site_name}</td>
                  <td>
                    <strong>{item.quantity_on_hand}</strong>{' '}
                    <span className="table-secondary">{item.batch}</span>
                  </td>
                  <td>
                    {item.min_stock} / {item.reorder_point}
                  </td>
                  <td>{currency(item.unit_cost)}</td>
                  <td>
                    <span
                      className={`badge ${INVENTORY_CLASSES[item.alert_level] ?? 'badge--inactive'}`}
                    >
                      {INVENTORY_LABELS[item.alert_level] ?? item.alert_level}
                    </span>
                  </td>
                  <td>
                    <label className="checkbox-field">
                      <input
                        type="checkbox"
                        checked={item.is_returnable}
                        disabled={!canManage}
                        onChange={(event) => {
                          setFormError(null);
                          void setCatalogReturnable({
                            eppId: item.epp_id,
                            is_returnable: event.target.checked,
                          })
                            .unwrap()
                            .then(() => {
                              setSuccess(
                                event.target.checked
                                  ? `${item.epp_name} marcado como uniforme retornable.`
                                  : `${item.epp_name} ya no se controla como uniforme retornable.`,
                              );
                            })
                            .catch((err) => {
                              setFormError(
                                queryErrorMessage(
                                  err,
                                  'No se pudo actualizar el catálogo de EPP.',
                                ),
                              );
                            });
                        }}
                      />
                      <span>Devolver al egreso</span>
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'deliveries' && (
        <>
          <div className="form-section" style={{ padding: '0 16px 8px' }}>
            <div className="form-grid form-grid--three epp-delivery-filters">
              <label className="field">
                <span>Buscar trabajador o comprobante</span>
                <input
                  className="input"
                  type="search"
                  value={deliverySearch}
                  onChange={(event) => setDeliverySearch(event.target.value)}
                  placeholder="Nombre, documento o comprobante"
                />
              </label>
              <label className="field">
                <span>Mes</span>
                <select
                  className="input"
                  value={deliveryMonth}
                  onChange={(event) => setDeliveryMonth(event.target.value)}
                >
                  <option value="">Todos</option>
                  {[
                    '01',
                    '02',
                    '03',
                    '04',
                    '05',
                    '06',
                    '07',
                    '08',
                    '09',
                    '10',
                    '11',
                    '12',
                  ].map((month) => (
                    <option key={month} value={month}>
                      {new Date(2026, Number(month) - 1, 1).toLocaleDateString(
                        'es-CO',
                        { month: 'long' },
                      )}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Año</span>
                <select
                  className="input"
                  aria-label="Año de entregas"
                  value={deliveryYear}
                  onChange={(event) => selectYear(event.target.value)}
                >
                  {yearOptions.map(
                    (year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label className="field">
                <span>Área</span>
                <select
                  className="input"
                  value={deliveryArea}
                  onChange={(event) => setDeliveryArea(event.target.value)}
                >
                  <option value="">Todas</option>
                  {areas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Cargo</span>
                <select
                  className="input"
                  value={deliveryPosition}
                  onChange={(event) => setDeliveryPosition(event.target.value)}
                >
                  <option value="">Todos</option>
                  {positions.map((position) => (
                    <option key={position.id} value={position.id}>
                      {position.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="row-actions" style={{ marginTop: 8 }}>
              <span className="table-secondary">
                {deliveriesTotal} entrega
                {deliveriesTotal === 1 ? '' : 's'}
                {deliveriesTotal > 0
                  ? ` · mostrando ${
                      (deliveriesPage - 1) * deliveriesPageSize + 1
                    }–${Math.min(
                      deliveriesPage * deliveriesPageSize,
                      deliveriesTotal,
                    )}`
                  : ''}
              </span>
              <button
                type="button"
                className="button button--ghost button--small"
                disabled={deliveriesPage <= 1}
                onClick={() =>
                  setDeliveryPage((current) => Math.max(1, current - 1))
                }
              >
                Anterior
              </button>
              <button
                type="button"
                className="button button--ghost button--small"
                disabled={!deliveriesHasMore}
                onClick={() => setDeliveryPage((current) => current + 1)}
              >
                Siguiente
              </button>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => {
                  setDeliveryMonth('');
                  setDeliveryArea('');
                  setDeliveryPosition('');
                  setDeliverySearch('');
                  setSiteFilter('');
                }}
              >
                Limpiar filtros
              </button>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  <th>Comprobante</th>
                  <th>Trabajador</th>
                  <th>Área / cargo</th>
                  <th>Fecha</th>
                  <th>Ítems</th>
                  <th>Aceptación</th>
                  <th>Dispositivo</th>
                </tr>
              </thead>
              <tbody>
                {deliveriesLoading && (
                  <tr>
                    <td colSpan={7}>
                      <span className="table-secondary">
                        Cargando entregas…
                      </span>
                    </td>
                  </tr>
                )}
                {!deliveriesLoading && visibleDeliveries.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      <span className="table-secondary">
                        No hay entregas con los filtros seleccionados.
                      </span>
                    </td>
                  </tr>
                )}
                {visibleDeliveries.map((delivery) => (
                  <tr key={delivery.id}>
                    <td>{delivery.receipt_number ?? '—'}</td>
                    <td>
                      {canSeeEmployeeProfile ? (
                        <Link
                          to={`/app/colaboradores?colaborador=${delivery.employee_id}#epp-history`}
                          className="table-primary table-link"
                          title="Abrir perfil con historial de EPP"
                        >
                          {delivery.employee_name}
                        </Link>
                      ) : (
                        <div className="table-primary">
                          {delivery.employee_name}
                        </div>
                      )}
                      <div className="table-secondary">
                        {delivery.document_number} · {delivery.site_name}
                      </div>
                    </td>
                    <td>
                      <div>{delivery.area_name ?? 'Sin área'}</div>
                      <div className="table-secondary">
                        {delivery.position_name ?? 'Sin cargo'}
                      </div>
                    </td>
                    <td>
                      <div>
                        {delivery.delivered_at.slice(0, 16).replace('T', ' ')}
                      </div>
                      <div className="table-secondary">
                        {eppDeliveryReasonLabel(delivery.delivery_reason)}
                      </div>
                    </td>
                    <td>{delivery.item_count}</td>
                    <td>
                      {delivery.status === 'pendiente_aceptacion' ? (
                        <span className="badge badge--pending">
                          Pendiente de aceptación
                        </span>
                      ) : delivery.worker_acceptance_method === 'password' ? (
                        'Contraseña'
                      ) : delivery.worker_acceptance_method === 'biometric' ? (
                        'Huella'
                      ) : delivery.worker_acceptance_method === 'profile' ? (
                        'Aceptada en perfil'
                      ) : delivery.worker_acceptance_method === 'assisted' ? (
                        'Asistida por SST'
                      ) : (
                        'Sin registrar'
                      )}
                    </td>
                    <td>{delivery.device_id ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'matrix' && (
        <>
          {canManage && <GuideSuggestions kind="epp"
            accept={(id,l) => catalog.some(e => e.id === id) && positions.some(p => p.id === l.position_id) && areas.some(a => a.id === l.area_id) && risks.some(r => r.id === l.id) &&
              !matrix.some(m => m.epp_id === id && m.position_id === l.position_id && (!m.area_id || m.area_id === l.area_id))}
            choose={(id,l) => {
              setMatrixEditing(null);
              setFormError(null);
              setMatrixForm({position_id:l.position_id,area_id:l.area_id,epp_id:id,quantity:'1',is_required:true,replacement_frequency_days:'',risk_assessment_id:l.id,notes:''});
              setMatrixOpen(true);
            }} />}
          <div className="form-section" style={{ padding: '0 16px 8px' }}>
            {canManage && (
              <button
                type="button"
                className="button button--primary button--small"
                onClick={() => {
                  setFormError(null);
                  setMatrixEditing(null);
                  setMatrixForm({
                    position_id: '',
                    area_id: '',
                    epp_id: '',
                    quantity: '1',
                    is_required: true,
                    replacement_frequency_days: '',
                    risk_assessment_id: '',
                    notes: '',
                  });
                  setMatrixOpen(true);
                }}
              >
                Asignar EPP a cargo
              </button>
            )}
          </div>
          <div className="table-wrap">
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  <th>Cargo</th>
                  <th>Área</th>
                  <th>EPP</th>
                  <th>Cantidad</th>
                  <th>Reposición</th>
                  <th>Tipo</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {matrix.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      <span className="table-secondary">
                        Aún no hay EPP asignado por cargo.
                      </span>
                    </td>
                  </tr>
                )}
                {matrix.map((item) => (
                  <tr key={item.id}>
                    <td>{item.position_name}</td>
                    <td>{item.area_name ?? 'Todas'}</td>
                    <td>
                      <div className="table-primary">{item.epp_name}</div>
                      <div className="table-secondary">{item.epp_code}</div>
                    </td>
                    <td>{item.quantity}</td>
                    <td>
                      {item.replacement_frequency_days
                        ? `Cada ${item.replacement_frequency_days} días`
                        : '—'}
                    </td>
                    <td>
                      {item.is_special ? (
                        <span className="badge badge--sst">Especial</span>
                      ) : (
                        <span className="badge badge--none">Estándar</span>
                      )}
                    </td>
                    <td className="table-actions">
                      {canManage && (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => {
                            setFormError(null);
                            setMatrixEditing(item);
                            setMatrixForm({
                              position_id: item.position_id,
                              area_id: item.area_id ?? '',
                              epp_id: item.epp_id,
                              quantity: String(item.quantity),
                              is_required: item.is_required,
                              replacement_frequency_days:
                                item.replacement_frequency_days?.toString() ??
                                '',
                              risk_assessment_id: item.risk_assessment_id ?? '',
                              notes: item.notes ?? '',
                            });
                            setMatrixOpen(true);
                          }}
                        >
                          Editar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'special' && (
        <>
          <div className="form-section" style={{ padding: '0 16px 8px' }}>
            {canManage && (
              <button
                type="button"
                className="button button--primary button--small"
                disabled={specialCatalog.length === 0}
                onClick={() => {
                  setFormError(null);
                  setSpecialForm(emptySpecialForm);
                  setSpecialOpen(true);
                }}
              >
                Registrar EPP especial
              </button>
            )}
          </div>
          <div className="table-wrap">
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  <th>EPP / serial</th>
                  <th>Sede</th>
                  <th>Asignado</th>
                  <th>Vencimiento</th>
                  <th>Inspección</th>
                  <th>Estado</th>
                  <th>Documentos</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {specialItems.length === 0 && (
                  <tr>
                    <td colSpan={8}>
                      <span className="table-secondary">
                        Sin EPP especiales registrados.
                      </span>
                    </td>
                  </tr>
                )}
                {specialItems.map((item) => (
                  <tr
                    key={item.id}
                    className="epp-special-row"
                    onClick={(event) => {
                      if (
                        (event.target as HTMLElement).closest(
                          'button, a, input, select, textarea',
                        )
                      ) {
                        return;
                      }
                      openInspection(item);
                    }}
                  >
                    <td>
                      <button
                        type="button"
                        className="table-primary table-link"
                        onClick={() => openInspection(item)}
                        title="Ver inspecciones de este EPP"
                      >
                        {item.epp_name}
                      </button>
                      <div className="table-secondary">
                        {item.serial_number}
                        {item.asset_tag ? ` · ${item.asset_tag}` : ''}
                      </div>
                    </td>
                    <td>{item.site_name}</td>
                    <td>{item.assigned_employee_name ?? 'Disponible'}</td>
                    <td>{item.expiration_date ?? '—'}</td>
                    <td>
                      <div>{item.next_inspection_at ?? '—'}</div>
                      <span
                        className={`badge ${INSPECTION_CLASSES[item.inspection_status] ?? 'badge--inactive'}`}
                      >
                        {INSPECTION_LABELS[item.inspection_status] ??
                          item.inspection_status}
                      </span>
                    </td>
                    <td>{item.state}</td>
                    <td>
                      <div className="documents-cell">
                        {item.photo_path ? (
                          <OpenFileButton
                            bucket="sst-evidence"
                            path={item.photo_path}
                            label="Foto"
                          />
                        ) : (
                          <span className="table-secondary">Sin foto</span>
                        )}
                        {item.certificate_path ? (
                          <OpenFileButton
                            bucket="sst-evidence"
                            path={item.certificate_path}
                            label="Ficha PDF"
                          />
                        ) : null}
                        {canManage && (
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => {
                              setSpecialDocumentsItem(item);
                              setSpecialPhotoFile(null);
                              setSpecialCertificateFile(null);
                              setSpecialNextInspection(
                                item.next_inspection_at ?? '',
                              );
                              setSpecialFrequency(
                                String(item.inspection_frequency_days),
                              );
                              setSpecialDocumentsError(null);
                            }}
                          >
                            Documentos
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="table-actions">
                      {canManage && (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => openInspection(item)}
                        >
                          Inspección a EPP
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'sizes' && (
        <div style={{ padding: '0 16px 16px' }}>
          <div className="form-section-heading">
            <h3>Lista de tallas y dotación</h3>
            <p>
              Consulta las tallas registradas en el perfil sociodemográfico y
              expórtalas para solicitudes de dotación, compras de EPP o
              uniformes.
            </p>
          </div>
          <EmployeeSizesList />
        </div>
      )}

      {tab === 'purchases' && (
        <>
          <div className="form-section" style={{ padding: '0 16px 8px' }}>
            <div className="row-actions">
              <label className="field field--compact">
                <span>Vigencia</span>
                <select
                  className="input"
                  aria-label="Vigencia del presupuesto EPP"
                  value={deliveryYear}
                  onChange={(event) => selectYear(event.target.value)}
                >
                  {yearOptions.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </label>
              {canEditPurchases && (
                <>
                  <button
                    type="button"
                    className="button button--primary button--small"
                    onClick={() => {
                      setFormError(null);
                      setPurchaseYear(selectedYear);
                    }}
                  >
                    Nueva solicitud de compra
                  </button>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => {
                      setBudgetForm({
                        year: deliveryYear,
                        projected_amount: budget?.projected_amount ?? '0',
                        notes: budget?.notes ?? '',
                      });
                      setFormError(null);
                      setBudgetOpen(true);
                    }}
                  >
                    {budget ? 'Editar presupuesto' : 'Definir presupuesto'}
                  </button>
                </>
              )}
            </div>
          </div>

          {data?.cycle_closed && (
            <Alert tone="info">La vigencia {selectedYear} está en cierre o cerrada. El presupuesto y las compras son de solo lectura.</Alert>
          )}
          {reconciliation?.needs_review ? (
            <Alert tone="warning" title="Recepciones por conciliar">
              <p>Recibido en {selectedYear} · {currency(reconciliation.received)}.
                {' '}Con marca de imputación · {currency(reconciliation.marked)}.
                {' '}Ejecutado · {currency(reconciliation.executed)}.</p>
              <p>Diferencia entre recibido y ejecutado · {Number(reconciliation.difference).toLocaleString('es-CO', {style:'currency',currency:'COP'})}.
                {' '}Sin marca · {reconciliation.pending}. Con presupuesto inconsistente · {reconciliation.invalid_links}.</p>
              Revisa los comprobantes antes de ajustar el gasto. La consulta conserva los importes y el inventario.
            </Alert>
          ) : unconfirmedReceipts.length > 0 && (
            <Alert tone="warning" title="Recepciones por conciliar">
              {unconfirmedReceipts.length} sin confirmación de imputación por{' '}
              {currency(unconfirmedReceipts.reduce((sum, row) => sum + Number(row.total), 0))}.
              Revisa el gasto ya registrado antes de hacer ajustes para evitar un doble cobro.
            </Alert>
          )}
          {canEditPurchases && !budget && (
            <Alert tone="info">Define el presupuesto de {selectedYear} antes de recibir compras con costo en bodega.</Alert>
          )}
          <div className="form-section">
            <div className="form-section-heading">
              <h3>Presupuesto {budget?.year ?? selectedYear}</h3>
            </div>
            <div className="budget-grid">
              <div>
                <span className="stat-label">Proyectado</span>
                <strong>{currency(budget?.projected_amount ?? 0)}</strong>
              </div>
              <div>
                <span className="stat-label">Ejecutado</span>
                <strong>{currency(budget?.executed_amount ?? 0)}</strong>
              </div>
              <div>
                <span className="stat-label">Disponible</span>
                <strong>
                  {currency(
                    Number(budget?.projected_amount ?? 0) -
                      Number(budget?.executed_amount ?? 0),
                  )}
                </strong>
              </div>
              <div>
                <span className="stat-label">Comprometido en solicitudes</span>
                <strong>{currency(totals.purchasePipeline)}</strong>
              </div>
            </div>
            <div
              className="budget-bar"
              role="img"
              aria-label="Ejecución presupuestal"
            >
              <span
                style={{
                  width: `${Math.min(
                    100,
                    totals.projected > 0
                      ? (totals.executed / totals.projected) * 100
                      : 0,
                  )}%`,
                }}
              />
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  <th>Solicitud</th>
                  <th>Ítems</th>
                  <th>Proveedor</th>
                  <th>Total</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {purchases.length === 0 && (
                  <tr>
                    <td colSpan={6}>
                      <span className="table-secondary">
                        Sin solicitudes de compra.
                      </span>
                    </td>
                  </tr>
                )}
                {purchases.map((purchase) => {
                  const currentIndex = PURCHASE_ORDER.indexOf(purchase.status);
                  const nextStatus = PURCHASE_ORDER[currentIndex + 1];
                  return (
                    <tr key={purchase.id}>
                      <td>
                        <div className="table-primary">
                          {purchase.request_number}
                        </div>
                        <div className="table-secondary">
                          {purchase.site_name ?? 'Sin sede'} ·{' '}
                          {purchase.created_at.slice(0, 10)}
                        </div>
                      </td>
                      <td>
                        {purchase.items.map((item) => (
                          <div key={item.id} className="table-secondary">
                            {item.quantity} × {item.epp_name}
                          </div>
                        ))}
                      </td>
                      <td>
                        <div>{purchase.supplier ?? '—'}</div>
                        <div className="table-secondary">
                          {purchase.quote_number ?? 'Sin cotización'}
                        </div>
                      </td>
                      <td>{currency(purchase.total)}</td>
                      <td>
                        <span
                          className={`badge ${PURCHASE_CLASSES[purchase.status] ?? 'badge--inactive'}`}
                        >
                          {PURCHASE_LABELS[purchase.status] ?? purchase.status}
                        </span>
                        {purchase.status === 'en_bodega' && Number(purchase.total) > 0 && (!purchase.budget_applied_at || !budget || purchase.budget_id !== budget.id) && (
                          <div className="table-secondary">Por conciliar</div>
                        )}
                      </td>
                      <td className="table-actions">
                        {canEditPurchases &&
                          nextStatus &&
                          purchase.status !== 'cancelado' && (
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              disabled={updatingPurchase}
                              onClick={() => void advancePurchase(purchase)}
                            >
                              Pasar a {PURCHASE_LABELS[nextStatus]}
                            </button>
                          )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <FullScreenView
        open={catalogOpen}
        title="Nuevo elemento de EPP"
        eyebrow="SST · Catálogo"
        wide
        onClose={() => setCatalogOpen(false)}
      >
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Código *</span>
            <input
              className="input"
              placeholder="EPP-..."
              value={catalogForm.code}
              onChange={(event) =>
                setCatalogForm((prev) => ({
                  ...prev,
                  code: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Nombre *</span>
            <input
              className="input"
              value={catalogForm.name}
              onChange={(event) =>
                setCatalogForm((prev) => ({
                  ...prev,
                  name: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Categoría</span>
            <select
              className="input"
              value={catalogForm.category}
              onChange={(event) =>
                setCatalogForm((prev) => ({
                  ...prev,
                  category: event.target.value as EppCategory,
                }))
              }
            >
              {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Unidad</span>
            <input
              className="input"
              value={catalogForm.unit}
              onChange={(event) =>
                setCatalogForm((prev) => ({
                  ...prev,
                  unit: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Stock mínimo</span>
            <input
              className="input"
              type="number"
              min={0}
              value={catalogForm.min_stock}
              onChange={(event) =>
                setCatalogForm((prev) => ({
                  ...prev,
                  min_stock: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Punto de reorden</span>
            <input
              className="input"
              type="number"
              min={0}
              value={catalogForm.reorder_point}
              onChange={(event) =>
                setCatalogForm((prev) => ({
                  ...prev,
                  reorder_point: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Costo unitario de referencia</span>
            <input
              className="input"
              type="number"
              min={0}
              value={catalogForm.reference_unit_cost}
              onChange={(event) =>
                setCatalogForm((prev) => ({
                  ...prev,
                  reference_unit_cost: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Vida útil (días)</span>
            <input
              className="input"
              type="number"
              min={1}
              value={catalogForm.useful_life_days}
              onChange={(event) =>
                setCatalogForm((prev) => ({
                  ...prev,
                  useful_life_days: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Frecuencia de inspección (días)</span>
            <input
              className="input"
              type="number"
              min={1}
              value={catalogForm.inspection_frequency_days}
              onChange={(event) =>
                setCatalogForm((prev) => ({
                  ...prev,
                  inspection_frequency_days: event.target.value,
                }))
              }
            />
          </label>
        </div>
        <div className="row-actions" style={{ marginTop: 12 }}>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={catalogForm.is_special}
              onChange={(event) =>
                setCatalogForm((prev) => ({
                  ...prev,
                  is_special: event.target.checked,
                  requires_serial: event.target.checked || prev.requires_serial,
                }))
              }
            />
            <span>EPP especial</span>
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={catalogForm.is_returnable}
              onChange={(event) =>
                setCatalogForm((prev) => ({
                  ...prev,
                  is_returnable: event.target.checked,
                }))
              }
            />
            <span>Uniforme o dotación retornable</span>
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={catalogForm.requires_serial}
              onChange={(event) =>
                setCatalogForm((prev) => ({
                  ...prev,
                  requires_serial: event.target.checked,
                }))
              }
            />
            <span>Requiere serial</span>
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={catalogForm.requires_inspection}
              onChange={(event) =>
                setCatalogForm((prev) => ({
                  ...prev,
                  requires_inspection: event.target.checked,
                }))
              }
            />
            <span>Requiere inspección</span>
          </label>
        </div>
        <label className="field" style={{ marginTop: 12 }}>
          <span>Notas</span>
          <input
            className="input"
            value={catalogForm.notes}
            onChange={(event) =>
              setCatalogForm((prev) => ({ ...prev, notes: event.target.value }))
            }
          />
        </label>
        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setCatalogOpen(false)}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="button button--primary"
            disabled={savingCatalog}
            onClick={() => void submitCatalog()}
          >
            {savingCatalog ? 'Guardando…' : 'Crear EPP'}
          </button>
        </div>
      </FullScreenView>

      <FullScreenView
        open={adjustOpen}
        title="Movimiento de inventario"
        eyebrow="SST · Stock"
        onClose={() => setAdjustOpen(false)}
      >
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Sede *</span>
            <select
              className="input"
              value={adjustForm.site_id}
              onChange={(event) =>
                setAdjustForm((prev) => ({
                  ...prev,
                  site_id: event.target.value,
                }))
              }
            >
              <option value="">Selecciona…</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>EPP *</span>
            <select
              className="input"
              value={adjustForm.epp_id}
              onChange={(event) =>
                setAdjustForm((prev) => ({
                  ...prev,
                  epp_id: event.target.value,
                  unit_cost:
                    catalog.find((item) => item.id === event.target.value)
                      ?.reference_unit_cost ?? prev.unit_cost,
                }))
              }
            >
              <option value="">Selecciona…</option>
              {catalog.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.code})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Tipo de movimiento</span>
            <select
              className="input"
              value={adjustForm.movement_type}
              onChange={(event) =>
                setAdjustForm((prev) => ({
                  ...prev,
                  movement_type: event.target.value as
                    'entrada' | 'ajuste' | 'devolucion',
                }))
              }
            >
              <option value="entrada">Entrada</option>
              <option value="ajuste">Ajuste</option>
              <option value="devolucion">Devolución</option>
            </select>
          </label>
          <label className="field">
            <span>Cantidad (+/-) *</span>
            <input
              className="input"
              type="number"
              value={adjustForm.quantity}
              onChange={(event) =>
                setAdjustForm((prev) => ({
                  ...prev,
                  quantity: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Costo unitario</span>
            <input
              className="input"
              type="number"
              min={0}
              value={adjustForm.unit_cost}
              onChange={(event) =>
                setAdjustForm((prev) => ({
                  ...prev,
                  unit_cost: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Notas</span>
            <input
              className="input"
              value={adjustForm.notes}
              onChange={(event) =>
                setAdjustForm((prev) => ({
                  ...prev,
                  notes: event.target.value,
                }))
              }
            />
          </label>
        </div>
        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setAdjustOpen(false)}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="button button--primary"
            disabled={savingAdjust}
            onClick={() => void submitAdjust()}
          >
            {savingAdjust ? 'Aplicando…' : 'Aplicar movimiento'}
          </button>
        </div>
      </FullScreenView>

      <FullScreenView
        open={matrixOpen}
        title={matrixEditing ? 'Editar EPP del cargo' : 'Asignar EPP a cargo'}
        eyebrow="SST · Matriz EPP"
        wide
        onClose={() => {
          setMatrixOpen(false);
          setMatrixEditing(null);
        }}
      >
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Cargo *</span>
            <select
              className="input"
              value={matrixForm.position_id}
              onChange={(event) =>
                setMatrixForm((prev) => ({
                  ...prev,
                  position_id: event.target.value,
                  risk_assessment_id: '',
                }))
              }
            >
              <option value="">Selecciona…</option>
              {positions.map((position) => (
                <option key={position.id} value={position.id}>
                  {position.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Área</span>
            <select
              className="input"
              value={matrixForm.area_id}
              onChange={(event) =>
                setMatrixForm((prev) => ({
                  ...prev,
                  area_id: event.target.value,
                  risk_assessment_id: '',
                }))
              }
            >
              <option value="">Todas las áreas</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>EPP *</span>
            <select
              className="input"
              value={matrixForm.epp_id}
              onChange={(event) =>
                setMatrixForm((prev) => ({
                  ...prev,
                  epp_id: event.target.value,
                }))
              }
            >
              <option value="">Selecciona…</option>
              {catalog.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.code})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Cantidad</span>
            <input
              className="input"
              type="number"
              min={1}
              value={matrixForm.quantity}
              onChange={(event) =>
                setMatrixForm((prev) => ({
                  ...prev,
                  quantity: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Reposición cada (días)</span>
            <input
              className="input"
              type="number"
              min={1}
              value={matrixForm.replacement_frequency_days}
              onChange={(event) =>
                setMatrixForm((prev) => ({
                  ...prev,
                  replacement_frequency_days: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Riesgo GTC 45 asociado</span>
            <select
              className="input"
              value={matrixForm.risk_assessment_id}
              onChange={(event) =>
                setMatrixForm((prev) => ({
                  ...prev,
                  risk_assessment_id: event.target.value,
                }))
              }
            >
              <option value="">Sin riesgo específico</option>
              {risks.filter(risk =>
                (!risk.position_id || !matrixForm.position_id || risk.position_id === matrixForm.position_id) &&
                (!risk.area_id || !matrixForm.area_id || risk.area_id === matrixForm.area_id)
              ).map((risk) => (
                <option key={risk.id} value={risk.id}>
                  {risk.hazard_name} · {risk.position_name ?? 'Todas las áreas'}
                </option>
              ))}
            </select>
          </label>
          <label className="field checkbox-field checkbox-field--inline">
            <input
              type="checkbox"
              checked={matrixForm.is_required}
              onChange={(event) =>
                setMatrixForm((prev) => ({
                  ...prev,
                  is_required: event.target.checked,
                }))
              }
            />
            <span>EPP obligatorio para el cargo</span>
          </label>
        </div>
        <label className="field" style={{ marginTop: 12 }}>
          <span>Notas</span>
          <input
            className="input"
            value={matrixForm.notes}
            onChange={(event) =>
              setMatrixForm((prev) => ({ ...prev, notes: event.target.value }))
            }
          />
        </label>
        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => {
              setMatrixOpen(false);
              setMatrixEditing(null);
            }}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="button button--primary"
            disabled={savingMatrix}
            onClick={() => void submitMatrix()}
          >
            {savingMatrix
              ? 'Guardando…'
              : matrixEditing
                ? 'Guardar cambios'
                : 'Guardar en matriz'}
          </button>
        </div>
      </FullScreenView>

      <FullScreenView
        open={specialOpen}
        title="Registrar EPP especial"
        eyebrow="SST · Serial e inspección"
        wide
        onClose={() => {
          setSpecialOpen(false);
          setSpecialForm(emptySpecialForm);
        }}
      >
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>EPP especial *</span>
            <select
              className="input"
              value={specialForm.epp_id}
              onChange={(event) =>
                setSpecialForm((prev) => ({
                  ...prev,
                  epp_id: event.target.value,
                }))
              }
            >
              <option value="">Selecciona…</option>
              {specialCatalog.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.code})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Sede *</span>
            <select
              className="input"
              value={specialForm.site_id}
              onChange={(event) =>
                setSpecialForm((prev) => ({
                  ...prev,
                  site_id: event.target.value,
                }))
              }
            >
              <option value="">Selecciona…</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Serial *</span>
            <input
              className="input"
              value={specialForm.serial_number}
              onChange={(event) =>
                setSpecialForm((prev) => ({
                  ...prev,
                  serial_number: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Placa / activo</span>
            <input
              className="input"
              value={specialForm.asset_tag}
              onChange={(event) =>
                setSpecialForm((prev) => ({
                  ...prev,
                  asset_tag: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Fecha de fabricación</span>
            <input
              className="input"
              type="date"
              value={specialForm.manufacture_date}
              onChange={(event) =>
                setSpecialForm((prev) => ({
                  ...prev,
                  manufacture_date: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Fecha de vencimiento</span>
            <input
              className="input"
              type="date"
              value={specialForm.expiration_date}
              onChange={(event) =>
                setSpecialForm((prev) => ({
                  ...prev,
                  expiration_date: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Inspección cada (días)</span>
            <input
              className="input"
              type="number"
              min={1}
              value={specialForm.inspection_frequency_days}
              onChange={(event) =>
                setSpecialForm((prev) => ({
                  ...prev,
                  inspection_frequency_days: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Próximo control</span>
            <input
              className="input"
              type="date"
              value={specialForm.next_inspection_at}
              onChange={(event) =>
                setSpecialForm((prev) => ({
                  ...prev,
                  next_inspection_at: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Foto del EPP</span>
            <input
              className="input"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) =>
                setSpecialForm((prev) => ({
                  ...prev,
                  photo_file: event.target.files?.[0] ?? null,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Ficha o certificado (PDF)</span>
            <input
              className="input"
              type="file"
              accept="application/pdf"
              onChange={(event) =>
                setSpecialForm((prev) => ({
                  ...prev,
                  certificate_file: event.target.files?.[0] ?? null,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Notas</span>
            <input
              className="input"
              value={specialForm.notes}
              onChange={(event) =>
                setSpecialForm((prev) => ({
                  ...prev,
                  notes: event.target.value,
                }))
              }
            />
          </label>
        </div>
        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => {
              setSpecialOpen(false);
              setSpecialForm(emptySpecialForm);
            }}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="button button--primary"
            disabled={savingSpecial}
            onClick={() => void submitSpecial()}
          >
            {savingSpecial ? 'Registrando…' : 'Registrar EPP'}
          </button>
        </div>
      </FullScreenView>

      <FullScreenView
        open={Boolean(specialDocumentsItem)}
        title="Documentos y control del EPP"
        eyebrow={specialDocumentsItem?.epp_name}
        onClose={() => {
          setSpecialDocumentsItem(null);
          setSpecialPhotoFile(null);
          setSpecialCertificateFile(null);
          setSpecialDocumentsError(null);
        }}
      >
        <div className="form-section">
          <p className="form-note">
            Carga la foto del EPP, su ficha o certificado y programa la fecha
            del próximo control. Los PDF de mantenimiento o revisión se cargan
            desde Inspección a EPP, en cada inspección.
          </p>
          {specialDocumentsError && (
            <Alert tone="error">{specialDocumentsError}</Alert>
          )}
          <div className="documents-current">
            {specialDocumentsItem?.photo_path && (
              <OpenFileButton
                bucket="sst-evidence"
                path={specialDocumentsItem.photo_path}
                label="Ver foto actual"
              />
            )}
            {specialDocumentsItem?.certificate_path && (
              <OpenFileButton
                bucket="sst-evidence"
                path={specialDocumentsItem.certificate_path}
                label="Ver ficha actual"
              />
            )}
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Foto del EPP</span>
              <input
                className="input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) =>
                  setSpecialPhotoFile(event.target.files?.[0] ?? null)
                }
              />
            </label>
            <label className="field">
              <span>Ficha o certificado (PDF)</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                onChange={(event) =>
                  setSpecialCertificateFile(event.target.files?.[0] ?? null)
                }
              />
            </label>
            <label className="field">
              <span>Próximo control</span>
              <input
                className="input"
                type="date"
                value={specialNextInspection}
                onChange={(event) =>
                  setSpecialNextInspection(event.target.value)
                }
              />
            </label>
            <label className="field">
              <span>Inspección cada (días)</span>
              <input
                className="input"
                type="number"
                min={1}
                value={specialFrequency}
                onChange={(event) => setSpecialFrequency(event.target.value)}
              />
            </label>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setSpecialDocumentsItem(null);
                setSpecialPhotoFile(null);
                setSpecialCertificateFile(null);
                setSpecialDocumentsError(null);
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="button button--primary"
              disabled={savingSpecialDocuments}
              onClick={() => void saveSpecialDocuments()}
            >
              {savingSpecialDocuments ? 'Guardando…' : 'Guardar documentos'}
            </button>
          </div>
        </div>
      </FullScreenView>

      <FullScreenView
        open={Boolean(inspectionOpen)}
        title={
          inspectionOpen ? `Inspecciones de ${inspectionOpen.epp_name}` : ''
        }
        eyebrow="SST · Inspección a EPP"
        onClose={() => {
          setInspectionOpen(null);
          setInspectionEvidenceFile(null);
        }}
      >
        {historyLoading && (
          <div className="form-section">
            <p className="table-secondary">
              Cargando historial de inspecciones de este EPP…
            </p>
          </div>
        )}
        {inspectionOpen && specialHistoryError && (
          <div className="form-section">
            <Alert tone="error">
              No se pudo cargar el historial de inspecciones de este EPP.
              Intenta de nuevo.
            </Alert>
          </div>
        )}
        {historyMatchesItem && specialHistory && (
          <div className="form-section">
            <div className="form-section-heading">
              <h3>Datos del elemento</h3>
              <p>
                Trazabilidad del serial, inspecciones y entregas registradas.
              </p>
            </div>
            <div className="detail-grid">
              <div>
                <dt>EPP / serial</dt>
                <dd>
                  {specialHistory.item.epp_name} ·{' '}
                  {specialHistory.item.serial_number}
                </dd>
              </div>
              <div>
                <dt>Sede</dt>
                <dd>{specialHistory.item.site_name}</dd>
              </div>
              <div>
                <dt>Asignado a</dt>
                <dd>
                  {specialHistory.item.assigned_employee_name ?? 'Disponible'}
                </dd>
              </div>
              <div>
                <dt>Fabricación</dt>
                <dd>{specialHistory.item.manufacture_date ?? '—'}</dd>
              </div>
              <div>
                <dt>Vencimiento</dt>
                <dd>{specialHistory.item.expiration_date ?? '—'}</dd>
              </div>
              <div>
                <dt>Próxima inspección</dt>
                <dd>{specialHistory.item.next_inspection_at ?? '—'}</dd>
              </div>
            </div>

            <div className="form-section-heading" style={{ marginTop: 14 }}>
              <h3>Historial de inspecciones</h3>
              <p>
                Solo se muestran las inspecciones de{' '}
                {specialHistory.item.epp_name} ·{' '}
                {specialHistory.item.serial_number}.
              </p>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Tipo</th>
                    <th>Inspector</th>
                    <th>Resultado</th>
                    <th>Certificado</th>
                    <th>Evidencia</th>
                    <th>Próxima</th>
                  </tr>
                </thead>
                <tbody>
                  {specialHistory.inspections.length === 0 && (
                    <tr>
                      <td colSpan={7}>
                        <span className="table-secondary">
                          Sin inspecciones registradas.
                        </span>
                      </td>
                    </tr>
                  )}
                  {specialHistory.inspections.map((inspection) => (
                    <tr key={inspection.id}>
                      <td>{inspection.inspected_at}</td>
                      <td>{inspection.inspection_type}</td>
                      <td>{inspection.inspector_name}</td>
                      <td>
                        <span className="badge badge--none">
                          {inspection.result}
                        </span>
                      </td>
                      <td>{inspection.certificate_number ?? '—'}</td>
                      <td>
                        {inspection.evidence_path ? (
                          <OpenFileButton
                            bucket="sst-evidence"
                            path={inspection.evidence_path}
                            label="Abrir PDF"
                          />
                        ) : (
                          <span className="table-secondary">—</span>
                        )}
                      </td>
                      <td>{inspection.next_inspection_at ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="form-section-heading" style={{ marginTop: 14 }}>
              <h3>Entregas del serial</h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Trabajador</th>
                    <th>Comprobante</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {specialHistory.deliveries.length === 0 && (
                    <tr>
                      <td colSpan={4}>
                        <span className="table-secondary">
                          El serial aún no se ha entregado.
                        </span>
                      </td>
                    </tr>
                  )}
                  {specialHistory.deliveries.map((delivery) => (
                    <tr key={delivery.delivery_id}>
                      <td>{delivery.delivered_at.slice(0, 10)}</td>
                      <td>
                        {delivery.employee_name} · {delivery.document_number}
                      </td>
                      <td>{delivery.receipt_number ?? '—'}</td>
                      <td>
                        {DELIVERY_STATUS_LABELS[delivery.status] ??
                          delivery.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {canManage && (
          <div className="form-section">
            <div className="form-section-heading">
              <h3>Nueva inspección</h3>
            </div>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Tipo de inspección</span>
                <select
                  className="input"
                  value={inspectionForm.inspection_type}
                  onChange={(event) =>
                    setInspectionForm((prev) => ({
                      ...prev,
                      inspection_type: event.target.value,
                    }))
                  }
                >
                  <option value="visual">Visual</option>
                  <option value="funcional">Funcional</option>
                  <option value="radiologica">Radiológica</option>
                  <option value="electrica">Eléctrica</option>
                  <option value="calibracion">Calibración</option>
                </select>
              </label>
              <label className="field">
                <span>Fecha de inspección</span>
                <input
                  className="input"
                  type="date"
                  value={inspectionForm.inspected_at}
                  onChange={(event) =>
                    setInspectionForm((prev) => ({
                      ...prev,
                      inspected_at: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Inspector *</span>
                <input
                  className="input"
                  value={inspectionForm.inspector_name}
                  onChange={(event) =>
                    setInspectionForm((prev) => ({
                      ...prev,
                      inspector_name: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Resultado</span>
                <select
                  className="input"
                  value={inspectionForm.result}
                  onChange={(event) =>
                    setInspectionForm((prev) => ({
                      ...prev,
                      result: event.target.value,
                    }))
                  }
                >
                  <option value="aprobado">Aprobado</option>
                  <option value="aprobado_con_observaciones">
                    Aprobado con observaciones
                  </option>
                  <option value="rechazado">Rechazado</option>
                </select>
              </label>
              <label className="field">
                <span>Próxima inspección</span>
                <input
                  className="input"
                  type="date"
                  value={inspectionForm.next_inspection_at}
                  onChange={(event) =>
                    setInspectionForm((prev) => ({
                      ...prev,
                      next_inspection_at: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Certificado</span>
                <input
                  className="input"
                  value={inspectionForm.certificate_number}
                  onChange={(event) =>
                    setInspectionForm((prev) => ({
                      ...prev,
                      certificate_number: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>PDF de mantenimiento o revisión</span>
                <input
                  className="input"
                  type="file"
                  accept="application/pdf"
                  onChange={(event) =>
                    setInspectionEvidenceFile(event.target.files?.[0] ?? null)
                  }
                />
              </label>
            </div>
            <label className="field" style={{ marginTop: 12 }}>
              <span>Hallazgos</span>
              <textarea
                className="input"
                rows={2}
                value={inspectionForm.findings}
                onChange={(event) =>
                  setInspectionForm((prev) => ({
                    ...prev,
                    findings: event.target.value,
                  }))
                }
              />
            </label>
            {formError && <Alert tone="error">{formError}</Alert>}
            <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="button button--ghost"
                onClick={() => {
                  setInspectionOpen(null);
                  setInspectionEvidenceFile(null);
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={savingInspection}
                onClick={() => void submitInspection()}
              >
                {savingInspection ? 'Guardando…' : 'Registrar inspección'}
              </button>
            </div>
          </div>
        )}
      </FullScreenView>

      <FullScreenView
        open={purchaseOpen}
        title="Nueva solicitud de compra"
        eyebrow="SST · Compras"
        wide
        onClose={() => setPurchaseYear(null)}
      >
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Sede de entrega</span>
            <select
              className="input"
              value={purchaseForm.site_id}
              onChange={(event) =>
                setPurchaseForm((prev) => ({
                  ...prev,
                  site_id: event.target.value,
                }))
              }
            >
              <option value="">Selecciona…</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Proveedor</span>
            <input
              className="input"
              value={purchaseForm.supplier}
              onChange={(event) =>
                setPurchaseForm((prev) => ({
                  ...prev,
                  supplier: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Número de cotización</span>
            <input
              className="input"
              value={purchaseForm.quote_number}
              onChange={(event) =>
                setPurchaseForm((prev) => ({
                  ...prev,
                  quote_number: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Entrega esperada</span>
            <input
              className="input"
              type="date"
              value={purchaseForm.expected_delivery}
              onChange={(event) =>
                setPurchaseForm((prev) => ({
                  ...prev,
                  expected_delivery: event.target.value,
                }))
              }
            />
          </label>
        </div>

        <div className="form-section">
          <div className="form-section-heading">
            <h3>Ítems solicitados</h3>
          </div>
          {purchaseForm.items.map((item, index) => (
            <div key={index} className="purchase-item-row">
              <label className="field">
                <span>EPP</span>
                <select
                  className="input"
                  value={item.epp_id}
                  onChange={(event) =>
                    setPurchaseForm((prev) => ({
                      ...prev,
                      items: prev.items.map((current, currentIndex) =>
                        currentIndex === index
                          ? { ...current, epp_id: event.target.value }
                          : current,
                      ),
                    }))
                  }
                >
                  <option value="">Selecciona…</option>
                  {catalog.map((epp) => (
                    <option key={epp.id} value={epp.id}>
                      {epp.name} ({epp.code})
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Cantidad</span>
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={item.quantity}
                  onChange={(event) =>
                    setPurchaseForm((prev) => ({
                      ...prev,
                      items: prev.items.map((current, currentIndex) =>
                        currentIndex === index
                          ? { ...current, quantity: event.target.value }
                          : current,
                      ),
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Costo unitario</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={item.unit_cost}
                  onChange={(event) =>
                    setPurchaseForm((prev) => ({
                      ...prev,
                      items: prev.items.map((current, currentIndex) =>
                        currentIndex === index
                          ? { ...current, unit_cost: event.target.value }
                          : current,
                      ),
                    }))
                  }
                />
              </label>
              <button
                type="button"
                className="button button--ghost button--small"
                disabled={purchaseForm.items.length === 1}
                onClick={() =>
                  setPurchaseForm((prev) => ({
                    ...prev,
                    items: prev.items.filter(
                      (_current, currentIndex) => currentIndex !== index,
                    ),
                  }))
                }
              >
                Quitar
              </button>
            </div>
          ))}
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() =>
              setPurchaseForm((prev) => ({
                ...prev,
                items: [
                  ...prev.items,
                  { epp_id: '', quantity: '1', unit_cost: '0' },
                ],
              }))
            }
          >
            Agregar ítem
          </button>
          <p className="table-secondary">
            Total estimado:{' '}
            <strong>
              {currency(
                purchaseForm.items.reduce(
                  (sum, item) =>
                    sum + Number(item.quantity) * Number(item.unit_cost),
                  0,
                ),
              )}
            </strong>
          </p>
        </div>
        <label className="field">
          <span>Notas</span>
          <input
            className="input"
            value={purchaseForm.notes}
            onChange={(event) =>
              setPurchaseForm((prev) => ({
                ...prev,
                notes: event.target.value,
              }))
            }
          />
        </label>
        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setPurchaseYear(null)}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="button button--primary"
            disabled={savingPurchase}
            onClick={() => void submitPurchase()}
          >
            {savingPurchase ? 'Creando…' : 'Crear solicitud'}
          </button>
        </div>
      </FullScreenView>

      <FullScreenView
        open={budgetOpen && canEditPurchases && budgetForm.year === deliveryYear}
        title="Presupuesto anual de EPP"
        eyebrow="SST · Presupuesto"
        onClose={() => setBudgetOpen(false)}
      >
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Año</span>
            <input
              className="input"
              readOnly
              value={deliveryYear}
            />
          </label>
          <label className="field">
            <span>Monto proyectado</span>
            <input
              className="input"
              type="number"
              min={0}
              value={budgetForm.projected_amount}
              onChange={(event) =>
                setBudgetForm((prev) => ({
                  ...prev,
                  projected_amount: event.target.value,
                }))
              }
            />
          </label>
        </div>
        <label className="field" style={{ marginTop: 12 }}>
          <span>Notas</span>
          <input
            className="input"
            value={budgetForm.notes}
            onChange={(event) =>
              setBudgetForm((prev) => ({ ...prev, notes: event.target.value }))
            }
          />
        </label>
        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setBudgetOpen(false)}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="button button--primary"
            disabled={savingBudget}
            onClick={() => void submitBudget()}
          >
            {savingBudget ? 'Guardando…' : 'Guardar presupuesto'}
          </button>
        </div>
      </FullScreenView>

      <div className="epp-alerts">
        {(data?.alerts.stock ?? []).length > 0 && (
          <Alert tone="warning">
            Stock en alerta:{' '}
            {data?.alerts.stock
              .map(
                (item: EppInventoryItem) =>
                  `${item.epp_name} (${item.quantity_on_hand})`,
              )
              .join(', ')}
          </Alert>
        )}
        {(data?.alerts.inspections ?? []).length > 0 && (
          <Alert tone="warning">
            EPP especiales con inspección o vencimiento próximo:{' '}
            {data?.alerts.inspections
              .map((item: EppSpecialItem) => item.serial_number)
              .join(', ')}
          </Alert>
        )}
      </div>
    </section>
  );
}
