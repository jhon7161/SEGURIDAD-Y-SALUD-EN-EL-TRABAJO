import { confirmAction } from '../../../../lib/confirm';
import { useMemo, useRef, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { queryErrorMessage } from '../../../../lib/api';
import { formatDateOnly } from '../../../../lib/format';
import { OpenFileButton } from '../../OpenFileButton';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardMatrixExtraContext } from '../StandardMatrixRecord';
import { useStandardEvidenceUpload } from '../useStandardEvidenceUpload';

type ProcurementDocumentType = 'Contrato' | 'Factura';
type LegalStatus = 'Pendiente' | 'Verificado' | 'Rechazado';
type LegalDocKey = 'chamber' | 'rut' | 'sgsst' | 'arl' | 'other';
type ProviderType = 'Proveedor' | 'Contratista' | 'Proveedor y contratista';

interface LegalDocument {
  kind: LegalDocKey;
  label: string;
  path: string;
  name: string;
}

interface ProcurementDocument {
  id: string;
  document_type: ProcurementDocumentType;
  document_number: string;
  supplier: string;
  provider_legal_name: string;
  provider_tax_id: string;
  legal_rep: string;
  document_date: string;
  amount: number | null;
  file_path: string;
  file_name: string;
  notes: string;
  legal_status: LegalStatus;
  legal_verified_at: string;
  legal_notes: string;
  legal_documents: LegalDocument[];
  provider_type: ProviderType;
  work_plan_path: string;
  work_plan_name: string;
  social_security_path: string;
  social_security_name: string;
  product_registration_required: boolean;
  product_registration_path: string;
  product_registration_name: string;
  product_registration_number: string;
  product_registration_entity: string;
  product_registration_valid_until: string;
  technical_sheet_path: string;
  technical_sheet_name: string;
  created_at: string;
  updated_at: string | null;
}

interface LegalDocumentDraft extends LegalDocument {
  file: File | null;
}

interface DocumentDraft {
  document_type: ProcurementDocumentType;
  document_number: string;
  supplier: string;
  provider_legal_name: string;
  provider_tax_id: string;
  legal_rep: string;
  document_date: string;
  amount: string;
  notes: string;
  legal_status: LegalStatus;
  legal_verified_at: string;
  legal_notes: string;
  legal_documents: LegalDocumentDraft[];
  provider_type: ProviderType;
  work_plan_path: string;
  work_plan_name: string;
  social_security_path: string;
  social_security_name: string;
  product_registration_required: boolean;
  product_registration_path: string;
  product_registration_name: string;
  product_registration_number: string;
  product_registration_entity: string;
  product_registration_valid_until: string;
  technical_sheet_path: string;
  technical_sheet_name: string;
  file: File | null;
  work_plan_file: File | null;
  social_security_file: File | null;
  product_registration_file: File | null;
  technical_sheet_file: File | null;
}

const LEGAL_DOCUMENTS: Array<{ kind: LegalDocKey; label: string }> = [
  { kind: 'chamber', label: 'Cámara de Comercio' },
  { kind: 'rut', label: 'RUT' },
  { kind: 'sgsst', label: 'Certificado SG-SST' },
  { kind: 'arl', label: 'Certificado ARL' },
  { kind: 'other', label: 'Otros documentos' },
];

const REQUIRED_LEGAL_DOCUMENTS: LegalDocKey[] = ['chamber', 'rut', 'sgsst'];

const PROVIDER_TYPE_OPTIONS: ProviderType[] = [
  'Proveedor',
  'Contratista',
  'Proveedor y contratista',
];

function isContractor(type: ProviderType): boolean {
  return type === 'Contratista' || type === 'Proveedor y contratista';
}

function isSupplier(type: ProviderType): boolean {
  return type === 'Proveedor' || type === 'Proveedor y contratista';
}

function normalizeProviderType(
  value: unknown,
  documentType: ProcurementDocumentType,
): ProviderType {
  return PROVIDER_TYPE_OPTIONS.includes(value as ProviderType)
    ? (value as ProviderType)
    : documentType === 'Factura'
      ? 'Proveedor'
      : 'Contratista';
}

function toBoolean(value: unknown): boolean {
  return value === true || value === 'true';
}

/**
 * Requisitos estándar que debe cumplir un proveedor o contratista antes de ser
 * seleccionado. No todos los productos requieren registro sanitario; el usuario
 * puede desmarcar esa exigencia cuando no aplique, pero el sistema deja la
 * decisión explícita y documentada.
 */
function missingRequirements(document: ProcurementDocument): string[] {
  const missing: string[] = [];
  const legal = new Set(document.legal_documents.map((item) => item.kind));
  if (!legal.has('chamber')) missing.push('Cámara de Comercio');
  if (!legal.has('rut')) missing.push('RUT');
  if (!legal.has('sgsst')) missing.push('Certificado SG-SST');
  if (!document.provider_legal_name.trim()) missing.push('Razón social');
  if (!document.provider_tax_id.trim()) missing.push('NIT');
  if (isContractor(document.provider_type)) {
    if (!legal.has('arl')) missing.push('Certificado ARL');
    if (!document.work_plan_path) missing.push('Plan de trabajo');
    if (!document.social_security_path) {
      missing.push('Afiliaciones de seguridad social');
    }
  }
  if (
    isSupplier(document.provider_type) &&
    document.product_registration_required
  ) {
    if (!document.product_registration_path) {
      missing.push('Registro sanitario, permiso o certificado del producto');
    }
    if (!document.product_registration_number.trim()) {
      missing.push('Número de registro del producto');
    }
    if (!document.product_registration_entity.trim()) {
      missing.push('Entidad que expide el registro del producto');
    }
  }
  return missing;
}

const CURRENCY_FORMATTER = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

const LEGAL_STATUS_CLASS: Record<LegalStatus, string> = {
  Verificado: 'badge--self-compliant',
  Pendiente: 'badge--self-partial',
  Rechazado: 'badge--self-non-compliant',
};

function todayInputValue(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function emptyLegalDocuments(): LegalDocumentDraft[] {
  return LEGAL_DOCUMENTS.map((document) => ({
    ...document,
    path: '',
    name: '',
    file: null,
  }));
}

function emptyDraft(): DocumentDraft {
  return {
    document_type: 'Contrato',
    document_number: '',
    supplier: '',
    provider_legal_name: '',
    provider_tax_id: '',
    legal_rep: '',
    document_date: todayInputValue(),
    amount: '',
    notes: '',
    legal_status: 'Pendiente',
    legal_verified_at: '',
    legal_notes: '',
    legal_documents: emptyLegalDocuments(),
    provider_type: 'Proveedor',
    work_plan_path: '',
    work_plan_name: '',
    social_security_path: '',
    social_security_name: '',
    product_registration_required: true,
    product_registration_path: '',
    product_registration_name: '',
    product_registration_number: '',
    product_registration_entity: '',
    product_registration_valid_until: '',
    technical_sheet_path: '',
    technical_sheet_name: '',
    file: null,
    work_plan_file: null,
    social_security_file: null,
    product_registration_file: null,
    technical_sheet_file: null,
  };
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value.replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function normalizeLegalDocuments(value: unknown): LegalDocument[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object',
    )
    .map((item) => {
      const kind = LEGAL_DOCUMENTS.find(
        (document) => document.kind === item.kind,
      );
      if (!kind) return null;
      return {
        kind: kind.kind,
        label: kind.label,
        path: toText(item.path),
        name: toText(item.name),
      };
    })
    .filter((item): item is LegalDocument => Boolean(item?.path));
}

function readDocuments(
  payload: Record<string, unknown>,
): ProcurementDocument[] {
  const stored = Array.isArray(payload.procurement_documents)
    ? payload.procurement_documents
    : [];
  return stored
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object',
    )
    .map((item): ProcurementDocument => {
      const legalStatus = toText(item.legal_status);
      return {
        id: toText(item.id),
        document_type:
          item.document_type === 'Factura' ? 'Factura' : 'Contrato',
        document_number: toText(item.document_number),
        supplier: toText(item.supplier),
        provider_legal_name: toText(item.provider_legal_name),
        provider_tax_id: toText(item.provider_tax_id),
        legal_rep: toText(item.legal_rep),
        document_date: toText(item.document_date),
        amount: toNumber(item.amount),
        file_path: toText(item.file_path),
        file_name: toText(item.file_name),
        notes: toText(item.notes),
        legal_status:
          legalStatus === 'Verificado' || legalStatus === 'Rechazado'
            ? legalStatus
            : 'Pendiente',
        legal_verified_at: toText(item.legal_verified_at),
        legal_notes: toText(item.legal_notes),
        legal_documents: normalizeLegalDocuments(item.legal_documents),
        provider_type: normalizeProviderType(
          item.provider_type,
          item.document_type === 'Factura' ? 'Factura' : 'Contrato',
        ),
        work_plan_path: toText(item.work_plan_path),
        work_plan_name: toText(item.work_plan_name),
        social_security_path: toText(item.social_security_path),
        social_security_name: toText(item.social_security_name),
        product_registration_required:
          item.product_registration_required !== undefined
            ? toBoolean(item.product_registration_required)
            : item.document_type === 'Factura',
        product_registration_path: toText(item.product_registration_path),
        product_registration_name: toText(item.product_registration_name),
        product_registration_number: toText(
          item.product_registration_number,
        ),
        product_registration_entity: toText(
          item.product_registration_entity,
        ),
        product_registration_valid_until: toText(
          item.product_registration_valid_until,
        ),
        technical_sheet_path: toText(item.technical_sheet_path),
        technical_sheet_name: toText(item.technical_sheet_name),
        created_at: toText(item.created_at),
        updated_at: toText(item.updated_at) || null,
      };
    })
    .filter(
      (item) =>
        item.id &&
        item.document_number &&
        item.supplier &&
        item.file_path,
    )
    .sort((a, b) => b.document_date.localeCompare(a.document_date));
}

function documentTone(type: ProcurementDocumentType): string {
  return type === 'Contrato'
    ? 'badge--self-na'
    : 'badge--self-compliant';
}

export function Standard2101Documents({
  context,
}: {
  context: StandardMatrixExtraContext;
}) {
  const { form, canEdit, saveMatrix } = context;
  const { uploadPdf } = useStandardEvidenceUpload();
  const documents = useMemo(
    () => readDocuments(form.payload),
    [form.payload],
  );
  const [draft, setDraft] = useState<DocumentDraft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const summary = useMemo(() => {
    const contracts = documents.filter(
      (document) => document.document_type === 'Contrato',
    ).length;
    const invoices = documents.filter(
      (document) => document.document_type === 'Factura',
    ).length;
    const verified = new Set(
      documents
        .filter((document) => document.legal_status === 'Verificado')
        .map((document) =>
          (
            document.provider_legal_name ||
            document.supplier ||
            ''
          )
            .trim()
            .toLowerCase(),
        )
        .filter(Boolean),
    ).size;
    const total = documents.reduce(
      (sum, document) => sum + (document.amount ?? 0),
      0,
    );
    const contractors = documents.filter((document) =>
      isContractor(document.provider_type),
    ).length;
    const contractorsWithPlan = documents.filter(
      (document) =>
        isContractor(document.provider_type) && Boolean(document.work_plan_path),
    ).length;
    const suppliers = documents.filter((document) =>
      isSupplier(document.provider_type),
    ).length;
    const productsRegistered = documents.filter(
      (document) =>
        isSupplier(document.provider_type) &&
        (!document.product_registration_required ||
          Boolean(document.product_registration_path)),
    ).length;
    const requirementsComplete = documents.filter(
      (document) => missingRequirements(document).length === 0,
    ).length;
    return {
      contracts,
      invoices,
      verified,
      total,
      contractors,
      contractorsWithPlan,
      suppliers,
      productsRegistered,
      requirementsComplete,
    };
  }, [documents]);

  const editing = editingId
    ? documents.find((document) => document.id === editingId)
    : undefined;

  async function persist(next: ProcurementDocument[]): Promise<boolean> {
    if (!canEdit) return false;
    const sorted = [...next].sort((a, b) =>
      b.document_date.localeCompare(a.document_date),
    );
    const saved = await saveMatrix(
      false,
      { procurement_documents: sorted },
      null,
    );
    if (saved) {
      form.setField('procurement_documents', sorted);
    }
    return saved;
  }

  async function uploadLegalDocuments(): Promise<LegalDocument[]> {
    const uploaded: LegalDocument[] = [];
    for (const document of draft.legal_documents) {
      let path = document.path;
      let name = document.name;
      if (document.file) {
        path = await uploadPdf(document.file);
        name = document.file.name;
      }
      if (path) {
        uploaded.push({
          kind: document.kind,
          label: document.label,
          path,
          name,
        });
      }
    }
    return uploaded;
  }

  async function handleSave() {
    setError(null);
    setNotice(null);
    if (!draft.document_number.trim()) {
      setError('Escribe el número o referencia del contrato o la factura.');
      return;
    }
    if (!draft.supplier.trim()) {
      setError('Escribe el proveedor o contratista.');
      return;
    }
    if (!draft.document_date) {
      setError('Registra la fecha del documento.');
      return;
    }
    if (!editing && !draft.file) {
      setError('Adjunta el PDF del contrato o de la factura.');
      return;
    }
    if (draft.file && draft.file.type !== 'application/pdf') {
      setError('El documento debe ser un archivo PDF.');
      return;
    }
    const amount = toNumber(draft.amount);
    if (amount !== null && amount < 0) {
      setError('El valor del documento no puede ser negativo.');
      return;
    }
    if (draft.legal_status === 'Verificado') {
      if (!draft.provider_legal_name.trim() || !draft.provider_tax_id.trim()) {
        setError(
          'Para verificar el proveedor registra la razón social y el NIT.',
        );
        return;
      }
      if (!draft.legal_verified_at) {
        setError('Registra la fecha de verificación legal del proveedor.');
        return;
      }
      const available = new Set(
        draft.legal_documents
          .filter((document) => document.path || document.file)
          .map((document) => document.kind),
      );
      const missing = REQUIRED_LEGAL_DOCUMENTS.filter(
        (kind) => !available.has(kind),
      ).map(
        (kind) =>
          LEGAL_DOCUMENTS.find((document) => document.kind === kind)
            ?.label ?? kind,
      );
      if (isContractor(draft.provider_type)) {
        if (!available.has('arl')) missing.push('Certificado ARL');
        if (!draft.work_plan_file && !draft.work_plan_path) {
          missing.push('Plan de trabajo del contratista');
        }
        if (!draft.social_security_file && !draft.social_security_path) {
          missing.push('Afiliaciones de seguridad social');
        }
      }
      if (
        isSupplier(draft.provider_type) &&
        draft.product_registration_required
      ) {
        if (
          !draft.product_registration_file &&
          !draft.product_registration_path
        ) {
          missing.push('Registro sanitario, permiso o certificado del producto');
        }
        if (!draft.product_registration_number.trim()) {
          missing.push('Número de registro del producto');
        }
        if (!draft.product_registration_entity.trim()) {
          missing.push('Entidad que expide el registro del producto');
        }
        if (
          draft.product_registration_valid_until &&
          draft.product_registration_valid_until < todayInputValue()
        ) {
          setError(
            'El registro sanitario, permiso o certificado del producto está vencido. Actualízalo antes de verificar el proveedor.',
          );
          return;
        }
      }
      if (missing.length > 0) {
        setError(
          `Para marcar el tercero como verificado adjunta o registra: ${missing.join(
            ', ',
          )}.`,
        );
        return;
      }
    }

    setSaving(true);
    try {
      let filePath = editing?.file_path ?? '';
      let fileName = editing?.file_name ?? '';
      if (draft.file) {
        filePath = await uploadPdf(draft.file);
        fileName = draft.file.name;
      }
      if (!filePath) {
        setError('Adjunta el PDF del contrato o de la factura.');
        return;
      }
      const legalDocuments = await uploadLegalDocuments();
      let workPlanPath = editing?.work_plan_path ?? '';
      let workPlanName = editing?.work_plan_name ?? '';
      if (draft.work_plan_file) {
        workPlanPath = await uploadPdf(draft.work_plan_file);
        workPlanName = draft.work_plan_file.name;
      }
      let socialSecurityPath = editing?.social_security_path ?? '';
      let socialSecurityName = editing?.social_security_name ?? '';
      if (draft.social_security_file) {
        socialSecurityPath = await uploadPdf(draft.social_security_file);
        socialSecurityName = draft.social_security_file.name;
      }
      let productRegistrationPath =
        editing?.product_registration_path ?? '';
      let productRegistrationName =
        editing?.product_registration_name ?? '';
      if (draft.product_registration_file) {
        productRegistrationPath = await uploadPdf(
          draft.product_registration_file,
        );
        productRegistrationName = draft.product_registration_file.name;
      }
      let technicalSheetPath = editing?.technical_sheet_path ?? '';
      let technicalSheetName = editing?.technical_sheet_name ?? '';
      if (draft.technical_sheet_file) {
        technicalSheetPath = await uploadPdf(draft.technical_sheet_file);
        technicalSheetName = draft.technical_sheet_file.name;
      }
      const now = new Date().toISOString();
      const item: ProcurementDocument = {
        id: editing?.id ?? newMatrixRowId(),
        document_type: draft.document_type,
        document_number: draft.document_number.trim(),
        supplier: draft.supplier.trim(),
        provider_legal_name: draft.provider_legal_name.trim(),
        provider_tax_id: draft.provider_tax_id.trim(),
        legal_rep: draft.legal_rep.trim(),
        document_date: draft.document_date,
        amount,
        file_path: filePath,
        file_name: fileName,
        notes: draft.notes.trim(),
        legal_status: draft.legal_status,
        legal_verified_at: draft.legal_verified_at,
        legal_notes: draft.legal_notes.trim(),
        legal_documents: legalDocuments,
        provider_type: draft.provider_type,
        work_plan_path: workPlanPath,
        work_plan_name: workPlanName,
        social_security_path: socialSecurityPath,
        social_security_name: socialSecurityName,
        product_registration_required:
          draft.product_registration_required,
        product_registration_path: productRegistrationPath,
        product_registration_name: productRegistrationName,
        product_registration_number:
          draft.product_registration_number.trim(),
        product_registration_entity:
          draft.product_registration_entity.trim(),
        product_registration_valid_until:
          draft.product_registration_valid_until,
        technical_sheet_path: technicalSheetPath,
        technical_sheet_name: technicalSheetName,
        created_at: editing?.created_at ?? now,
        updated_at: editing ? now : null,
      };
      const next = editing
        ? documents.map((document) =>
            document.id === editing.id ? item : document,
          )
        : [item, ...documents];
      const saved = await persist(next);
      if (!saved) return;
      setNotice(
        editing
          ? 'Contrato o factura actualizado con su verificación legal.'
          : 'Contrato o factura guardado con su verificación legal.',
      );
      setDraft(emptyDraft());
      setEditingId(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (uploadError) {
      setError(
        queryErrorMessage(
          uploadError,
          'No se pudo cargar el PDF del contrato, la factura o los documentos legales.',
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(document: ProcurementDocument) {
    if (
      !await confirmAction(
        `¿Eliminar ${document.document_type.toLowerCase()} ${document.document_number} de ${document.supplier}? La matriz y los demás documentos no se modifican.`,
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    const saved = await persist(
      documents.filter((item) => item.id !== document.id),
    );
    if (!saved) return;
    setNotice('Documento eliminado. La matriz y los demás documentos se conservaron.');
    if (editingId === document.id) {
      setEditingId(null);
      setDraft(emptyDraft());
    }
  }

  function startEdit(document: ProcurementDocument) {
    const legalByKind = new Map(
      document.legal_documents.map((item) => [item.kind, item]),
    );
    setDraft({
      document_type: document.document_type,
      document_number: document.document_number,
      supplier: document.supplier,
      provider_legal_name: document.provider_legal_name,
      provider_tax_id: document.provider_tax_id,
      legal_rep: document.legal_rep,
      document_date: document.document_date,
      amount: document.amount === null ? '' : String(document.amount),
      notes: document.notes,
      legal_status: document.legal_status,
      legal_verified_at: document.legal_verified_at,
      legal_notes: document.legal_notes,
      legal_documents: LEGAL_DOCUMENTS.map((template) => {
        const existing = legalByKind.get(template.kind);
        return {
          ...template,
          path: existing?.path ?? '',
          name: existing?.name ?? '',
          file: null,
        };
      }),
      provider_type: document.provider_type,
      work_plan_path: document.work_plan_path,
      work_plan_name: document.work_plan_name,
      social_security_path: document.social_security_path,
      social_security_name: document.social_security_name,
      product_registration_required:
        document.product_registration_required,
      product_registration_path: document.product_registration_path,
      product_registration_name: document.product_registration_name,
      product_registration_number: document.product_registration_number,
      product_registration_entity: document.product_registration_entity,
      product_registration_valid_until:
        document.product_registration_valid_until,
      technical_sheet_path: document.technical_sheet_path,
      technical_sheet_name: document.technical_sheet_name,
      file: null,
      work_plan_file: null,
      social_security_file: null,
      product_registration_file: null,
      technical_sheet_file: null,
    });
    setEditingId(document.id);
    setError(null);
    setNotice(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function cancelEdit() {
    setEditingId(null);
    setDraft(emptyDraft());
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function updateLegalDocument(kind: LegalDocKey, file: File | null) {
    setDraft((current) => ({
      ...current,
      legal_documents: current.legal_documents.map((document) =>
        document.kind === kind ? { ...document, file } : document,
      ),
    }));
  }

  return (
    <section
      className="procurement-documents"
      aria-labelledby="standard-2101-documents-title"
      ref={formRef}
    >
      <div className="form-section-heading">
        <h3 id="standard-2101-documents-title">
          Contratos, facturas y verificación del proveedor
        </h3>
        <p>
          Registra los contratos y las facturas de los bienes o servicios
          adquiridos y verifica que el proveedor o contratista esté legalmente
          constituido y cumpla con el SG-SST: Cámara de Comercio, RUT,
          certificado SG-SST, ARL y demás documentos aplicables. La necesidad y
          la evaluación de la compra se registran en el estándar 2.9.1.
        </p>
      </div>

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

      <div className="procurement-documents__summary">
        <div>
          <span className="stat-label">Contratos</span>
          <strong>{summary.contracts}</strong>
        </div>
        <div>
          <span className="stat-label">Facturas</span>
          <strong>{summary.invoices}</strong>
        </div>
        <div>
          <span className="stat-label">Proveedores verificados</span>
          <strong>{summary.verified}</strong>
        </div>
        <div>
          <span className="stat-label">Valor registrado</span>
          <strong>
            {summary.total > 0
              ? CURRENCY_FORMATTER.format(summary.total)
              : '-'}
          </strong>
        </div>
        <div>
          <span className="stat-label">Contratistas con plan de trabajo</span>
          <strong>
            {summary.contractorsWithPlan} / {summary.contractors}
          </strong>
        </div>
        <div>
          <span className="stat-label">Productos con registro</span>
          <strong>
            {summary.productsRegistered} / {summary.suppliers}
          </strong>
        </div>
        <div>
          <span className="stat-label">Requisitos completos</span>
          <strong>{summary.requirementsComplete}</strong>
        </div>
      </div>

      {canEdit && (
        <div className="procurement-documents__form">
          <div className="form-grid form-grid--three">
            <label className="field">
              <span>Tipo de documento</span>
              <select
                className="input"
                value={draft.document_type}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    document_type: event.target
                      .value as ProcurementDocumentType,
                  }))
                }
              >
                <option value="Contrato">Contrato</option>
                <option value="Factura">Factura</option>
              </select>
            </label>
            <label className="field">
              <span>Número o referencia</span>
              <input
                className="input"
                type="text"
                value={draft.document_number}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    document_number: event.target.value,
                  }))
                }
                placeholder="Ej.: CT-2026-001 o FV-001"
              />
            </label>
            <label className="field">
              <span>Proveedor o contratista</span>
              <input
                className="input"
                type="text"
                value={draft.supplier}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    supplier: event.target.value,
                  }))
                }
                placeholder="Ej.: Proveedor de EPP"
              />
            </label>
            <label className="field">
              <span>Fecha del documento</span>
              <input
                className="input"
                type="date"
                value={draft.document_date}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    document_date: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Valor (COP, opcional)</span>
              <input
                className="input"
                type="number"
                min={0}
                step="0.01"
                value={draft.amount}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    amount: event.target.value,
                  }))
                }
                placeholder="Ej.: 1500000"
              />
            </label>
            <label className="field">
              <span>PDF del documento</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                ref={fileInputRef}
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  setDraft((current) => ({ ...current, file }));
                }}
                aria-label="PDF del contrato o factura"
              />
              {editing && (
                <span className="table-secondary">
                  PDF actual: {editing.file_name || 'documento cargado'}
                </span>
              )}
            </label>
            <label className="field procurement-documents__notes">
              <span>Notas u observaciones</span>
              <input
                className="input"
                type="text"
                value={draft.notes}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                placeholder="Ej.: Contrato de suministro anual"
              />
            </label>
          </div>

          <fieldset className="procurement-requirements">
            <legend>Tipo de tercero y requisitos específicos</legend>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Tipo de tercero</span>
                <select
                  className="input"
                  value={draft.provider_type}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      provider_type: event.target.value as ProviderType,
                    }))
                  }
                >
                  {PROVIDER_TYPE_OPTIONS.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {isContractor(draft.provider_type) && (
              <>
                <div className="form-grid form-grid--two">
                  <div className="field">
                    <span>Plan de trabajo del contratista (PDF)</span>
                    <input
                      className="input"
                      type="file"
                      accept="application/pdf"
                      aria-label="Plan de trabajo del contratista"
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          work_plan_file: event.target.files?.[0] ?? null,
                        }))
                      }
                    />
                    {draft.work_plan_path && (
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={draft.work_plan_path}
                        label={`Ver plan: ${draft.work_plan_name}`}
                      />
                    )}
                    {!draft.work_plan_path && draft.work_plan_file && (
                      <span className="table-secondary">
                        Seleccionado: {draft.work_plan_file.name}
                      </span>
                    )}
                  </div>
                  <div className="field">
                    <span>Afiliaciones de seguridad social (PDF)</span>
                    <input
                      className="input"
                      type="file"
                      accept="application/pdf"
                      aria-label="Afiliaciones de seguridad social"
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          social_security_file:
                            event.target.files?.[0] ?? null,
                        }))
                      }
                    />
                    {draft.social_security_path && (
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={draft.social_security_path}
                        label={`Ver afiliaciones: ${draft.social_security_name}`}
                      />
                    )}
                    {!draft.social_security_path &&
                      draft.social_security_file && (
                        <span className="table-secondary">
                          Seleccionado: {draft.social_security_file.name}
                        </span>
                      )}
                  </div>
                </div>
                <p className="table-secondary">
                  El plan de trabajo debe describir las actividades que el
                  contratista realizará dentro de la empresa, los riesgos, los
                  controles, los responsables y el cronograma. Adjunta también
                  las afiliaciones de seguridad social y el certificado ARL.
                </p>
              </>
            )}

            {isSupplier(draft.provider_type) && (
              <>
                <label className="checkbox-field">
                  <input
                    type="checkbox"
                    checked={draft.product_registration_required}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        product_registration_required: event.target.checked,
                      }))
                    }
                  />
                  <span>
                    El producto requiere registro sanitario, permiso o
                    certificado legal
                  </span>
                </label>

                {draft.product_registration_required && (
                  <div className="form-grid form-grid--three">
                    <div className="field">
                      <span>
                        Registro sanitario, permiso o certificado (PDF)
                      </span>
                      <input
                        className="input"
                        type="file"
                        accept="application/pdf"
                        aria-label="Registro sanitario o permiso del producto"
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            product_registration_file:
                              event.target.files?.[0] ?? null,
                          }))
                        }
                      />
                      {draft.product_registration_path && (
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={draft.product_registration_path}
                          label={`Ver registro: ${draft.product_registration_name}`}
                        />
                      )}
                      {!draft.product_registration_path &&
                        draft.product_registration_file && (
                          <span className="table-secondary">
                            Seleccionado: {draft.product_registration_file.name}
                          </span>
                        )}
                    </div>
                    <label className="field">
                      <span>Número de registro</span>
                      <input
                        className="input"
                        type="text"
                        value={draft.product_registration_number}
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            product_registration_number: event.target.value,
                          }))
                        }
                        placeholder="Ej.: INVIMA 2026M-000123"
                      />
                    </label>
                    <label className="field">
                      <span>Entidad que expide</span>
                      <input
                        className="input"
                        type="text"
                        value={draft.product_registration_entity}
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            product_registration_entity: event.target.value,
                          }))
                        }
                        placeholder="Ej.: INVIMA"
                      />
                    </label>
                    <label className="field">
                      <span>Vigencia del registro</span>
                      <input
                        className="input"
                        type="date"
                        value={draft.product_registration_valid_until}
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            product_registration_valid_until:
                              event.target.value,
                          }))
                        }
                      />
                    </label>
                  </div>
                )}

                <div className="field">
                  <span>Ficha técnica del producto (PDF, opcional)</span>
                  <input
                    className="input"
                    type="file"
                    accept="application/pdf"
                    aria-label="Ficha técnica del producto"
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        technical_sheet_file: event.target.files?.[0] ?? null,
                      }))
                    }
                  />
                  {draft.technical_sheet_path && (
                    <OpenFileButton
                      bucket="sst-evidence"
                      path={draft.technical_sheet_path}
                      label={`Ver ficha: ${draft.technical_sheet_name}`}
                    />
                  )}
                  {!draft.technical_sheet_path &&
                    draft.technical_sheet_file && (
                      <span className="table-secondary">
                        Seleccionado: {draft.technical_sheet_file.name}
                      </span>
                    )}
                </div>
                <p className="table-secondary">
                  Verifica que la empresa vendedora sea legal y que el producto
                  que vende esté legalmente registrado y cumpla la normativa
                  aplicable. Si el producto no requiere registro, desmarca la
                  casilla y deja la justificación en las notas.
                </p>
              </>
            )}
          </fieldset>

          <fieldset className="procurement-legal">
            <legend>Verificación legal y SG-SST del proveedor</legend>
            <div className="form-grid form-grid--three">
              <label className="field">
                <span>Razón social</span>
                <input
                  className="input"
                  type="text"
                  value={draft.provider_legal_name}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      provider_legal_name: event.target.value,
                    }))
                  }
                  placeholder="Nombre legal del proveedor"
                />
              </label>
              <label className="field">
                <span>NIT</span>
                <input
                  className="input"
                  type="text"
                  value={draft.provider_tax_id}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      provider_tax_id: event.target.value,
                    }))
                  }
                  placeholder="Ej.: 900123456-7"
                />
              </label>
              <label className="field">
                <span>Representante legal</span>
                <input
                  className="input"
                  type="text"
                  value={draft.legal_rep}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      legal_rep: event.target.value,
                    }))
                  }
                  placeholder="Nombre del representante"
                />
              </label>
              <label className="field">
                <span>Estado de verificación</span>
                <select
                  className="input"
                  value={draft.legal_status}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      legal_status: event.target.value as LegalStatus,
                    }))
                  }
                >
                  <option value="Pendiente">Pendiente</option>
                  <option value="Verificado">Verificado</option>
                  <option value="Rechazado">Rechazado</option>
                </select>
              </label>
              <label className="field">
                <span>Fecha de verificación</span>
                <input
                  className="input"
                  type="date"
                  value={draft.legal_verified_at}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      legal_verified_at: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Notas legales</span>
                <input
                  className="input"
                  type="text"
                  value={draft.legal_notes}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      legal_notes: event.target.value,
                    }))
                  }
                  placeholder="Observaciones de la verificación"
                />
              </label>
            </div>
            <div className="procurement-legal__files">
              {draft.legal_documents.map((document) => (
                <label className="field" key={document.kind}>
                  <span>{document.label}</span>
                  <input
                    className="input"
                    type="file"
                    accept="application/pdf"
                    aria-label={`PDF de ${document.label} del proveedor`}
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      updateLegalDocument(document.kind, file);
                    }}
                  />
                  {document.name && !document.file && (
                    <span className="table-secondary">
                      Cargado: {document.name}
                    </span>
                  )}
                </label>
              ))}
            </div>
            <p className="table-secondary">
              Para marcar el proveedor como verificado deben estar adjuntos la
              Cámara de Comercio, el RUT y el certificado de cumplimiento del
              SG-SST. El certificado ARL y otros documentos son opcionales.
            </p>
          </fieldset>

          <div className="procurement-documents__footer">
            <div className="row-actions">
              {editingId && (
                <button
                  type="button"
                  className="button button--ghost"
                  disabled={saving}
                  onClick={cancelEdit}
                >
                  Cancelar edición
                </button>
              )}
              <button
                type="button"
                className="button button--primary"
                disabled={saving}
                onClick={() => void handleSave()}
              >
                {saving
                  ? 'Guardando…'
                  : editingId
                    ? 'Actualizar documento'
                    : 'Guardar documento'}
              </button>
            </div>
          </div>
        </div>
      )}

      {!canEdit && (
        <Alert tone="info">
          La autoevaluación está finalizada o no tienes el permiso sst.manage:
          los contratos y las facturas quedaron en solo lectura.
        </Alert>
      )}

      <div className="procurement-documents__list">
        <div className="screening-block-heading">
          <h4>Documentos cargados</h4>
          <span className="table-secondary">
            {documents.length} documento(s)
          </span>
        </div>
        {documents.length === 0 ? (
          <Alert tone="info">
            Aún no hay contratos ni facturas adjuntos. Usa el formulario para
            cargar el primero.
          </Alert>
        ) : (
          <div className="table-wrap" tabIndex={0}>
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Número</th>
                  <th>Proveedor o contratista</th>
                  <th>Tercero</th>
                  <th>Requisitos</th>
                  <th>Verificación legal</th>
                  <th>Fecha</th>
                  <th>Valor</th>
                  <th>PDF</th>
                  <th>Notas</th>
                  {canEdit && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {documents.map((document) => (
                  <tr key={document.id}>
                    <td>
                      <span className={`badge ${documentTone(document.document_type)}`}>
                        {document.document_type}
                      </span>
                    </td>
                    <td>{document.document_number}</td>
                    <td>
                      <div>{document.supplier}</div>
                      <span className="table-secondary">
                        {document.provider_legal_name || 'Sin razón social'}
                        {document.provider_tax_id
                          ? ` · NIT ${document.provider_tax_id}`
                          : ''}
                      </span>
                    </td>
                    <td>
                      <span className="badge badge--none">
                        {document.provider_type}
                      </span>
                    </td>
                    <td>
                      <div className="procurement-requirement-badges">
                        {isContractor(document.provider_type) && (
                          <span
                            className={`badge ${
                              document.work_plan_path
                                ? 'badge--self-compliant'
                                : 'badge--self-partial'
                            }`}
                          >
                            {document.work_plan_path
                              ? 'Plan de trabajo'
                              : 'Falta plan de trabajo'}
                          </span>
                        )}
                        {isSupplier(document.provider_type) &&
                          document.product_registration_required && (
                            <span
                              className={`badge ${
                                document.product_registration_path
                                  ? 'badge--self-compliant'
                                  : 'badge--self-partial'
                              }`}
                            >
                              {document.product_registration_path
                                ? 'Producto registrado'
                                : 'Falta registro del producto'}
                            </span>
                          )}
                        {isSupplier(document.provider_type) &&
                          document.product_registration_required &&
                          document.product_registration_valid_until &&
                          document.product_registration_valid_until <
                            todayInputValue() && (
                            <span className="badge badge--self-non-compliant">
                              Registro vencido
                            </span>
                          )}
                        <span
                          className={`badge ${
                            missingRequirements(document).length === 0
                              ? 'badge--self-compliant'
                              : 'badge--self-partial'
                          }`}
                        >
                          {missingRequirements(document).length === 0
                            ? 'Requisitos completos'
                            : 'Requisitos incompletos'}
                        </span>
                      </div>
                      {document.product_registration_number && (
                        <div className="table-secondary">
                          Registro: {document.product_registration_number}
                          {document.product_registration_entity
                            ? ` · ${document.product_registration_entity}`
                            : ''}
                          {document.product_registration_valid_until
                            ? ` · Vigencia ${formatDateOnly(
                                document.product_registration_valid_until,
                              )}`
                            : ''}
                        </div>
                      )}
                      {isContractor(document.provider_type) &&
                        !document.work_plan_path && (
                          <div className="table-secondary">
                            Adjunta el plan de trabajo para completar el
                            requisito.
                          </div>
                        )}
                      {(document.work_plan_path ||
                        document.social_security_path ||
                        document.product_registration_path ||
                        document.technical_sheet_path) && (
                        <details>
                          <summary>Ver soportes específicos</summary>
                          <ul className="procurement-legal__links">
                            {document.work_plan_path && (
                              <li>
                                <OpenFileButton
                                  bucket="sst-evidence"
                                  path={document.work_plan_path}
                                  label="Plan de trabajo"
                                />
                                <span className="table-secondary">
                                  {document.work_plan_name}
                                </span>
                              </li>
                            )}
                            {document.social_security_path && (
                              <li>
                                <OpenFileButton
                                  bucket="sst-evidence"
                                  path={document.social_security_path}
                                  label="Afiliaciones"
                                />
                                <span className="table-secondary">
                                  {document.social_security_name}
                                </span>
                              </li>
                            )}
                            {document.product_registration_path && (
                              <li>
                                <OpenFileButton
                                  bucket="sst-evidence"
                                  path={document.product_registration_path}
                                  label="Registro del producto"
                                />
                                <span className="table-secondary">
                                  {document.product_registration_name}
                                </span>
                              </li>
                            )}
                            {document.technical_sheet_path && (
                              <li>
                                <OpenFileButton
                                  bucket="sst-evidence"
                                  path={document.technical_sheet_path}
                                  label="Ficha técnica"
                                />
                                <span className="table-secondary">
                                  {document.technical_sheet_name}
                                </span>
                              </li>
                            )}
                          </ul>
                        </details>
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${LEGAL_STATUS_CLASS[document.legal_status]}`}
                      >
                        {document.legal_status}
                      </span>
                      {document.legal_verified_at && (
                        <div className="table-secondary">
                          {formatDateOnly(document.legal_verified_at)}
                        </div>
                      )}
                      {document.legal_documents.length > 0 ? (
                        <details>
                          <summary>
                            Ver documentos ({document.legal_documents.length})
                          </summary>
                          <ul className="procurement-legal__links">
                            {document.legal_documents.map((legalDocument) => (
                              <li key={legalDocument.kind}>
                                <OpenFileButton
                                  bucket="sst-evidence"
                                  path={legalDocument.path}
                                  label={legalDocument.label}
                                />
                                <span className="table-secondary">
                                  {legalDocument.name}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : (
                        <div className="table-secondary">Sin documentos</div>
                      )}
                      {document.legal_notes && (
                        <div className="table-secondary">
                          {document.legal_notes}
                        </div>
                      )}
                    </td>
                    <td>{formatDateOnly(document.document_date)}</td>
                    <td>
                      {document.amount === null
                        ? '—'
                        : CURRENCY_FORMATTER.format(document.amount)}
                    </td>
                    <td>
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={document.file_path}
                        label="Ver PDF"
                      />
                      <div className="table-secondary">
                        {document.file_name}
                      </div>
                    </td>
                    <td>{document.notes || '—'}</td>
                    {canEdit && (
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            disabled={saving}
                            onClick={() => startEdit(document)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="button button--danger button--small"
                            disabled={saving}
                            onClick={() => void handleDelete(document)}
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
