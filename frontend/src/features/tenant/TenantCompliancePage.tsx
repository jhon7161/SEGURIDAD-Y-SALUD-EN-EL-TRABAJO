import { useMemo, useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { Modal } from '../../components/Modal';
import { Alert } from '../../components/Alert';
import { ComplianceTimer } from '../../components/ComplianceTimer';
import { OpenFileButton } from './OpenFileButton';
import {
  useCreateComplianceMutation,
  useCreateUploadUrlMutation,
  useGetComplianceQuery,
  useGetEmployeesQuery,
  useGetMyAffiliationsQuery,
  useGetTenantSitesQuery,
  useUnlockComplianceMutation,
  useUpdateComplianceMutation,
  useUploadOwnComplianceMutation,
  type ComplianceItem,
} from '../api/tenantApi';

const DOCUMENT_TYPES = [
  { value: 'contract', label: 'Contrato' },
  { value: 'commitment', label: 'Documento de compromiso' },
  { value: 'occupational_exam', label: 'Examen ocupacional' },
  { value: 'course', label: 'Curso' },
  { value: 'vaccine', label: 'Vacuna' },
  { value: 'recommendation', label: 'Recomendación ocupacional' },
  { value: 'restriction', label: 'Restricción laboral' },
  { value: 'arl', label: 'Afiliación ARL' },
  { value: 'eps', label: 'Afiliación EPS' },
  { value: 'pension', label: 'Afiliación pensión' },
  { value: 'compensation_fund', label: 'Caja de compensación' },
  { value: 'induction', label: 'Inducción de áreas' },
  { value: 'certificate', label: 'Certificado de vinculación' },
  { value: 'diploma', label: 'Diploma / certificado académico' },
  { value: 'acta_compromiso', label: 'Acta de compromiso' },
  { value: 'other', label: 'Otro' },
];

const SELF_UPLOAD_TYPES = new Set([
  'diploma',
  'course',
  'certificate',
  'vaccine',
  'other',
  'induction',
]);

const AFFILIATION_LABELS: Record<string, string> = {
  eps: 'EPS',
  arl: 'ARL',
  pension: 'Pensión',
  compensation_fund: 'Caja de compensación',
};

const AFFILIATION_STATUS_LABELS: Record<string, string> = {
  scheduled: 'Programada',
  active: 'Activa',
  pending_disaffiliation: 'Desafiliación pendiente',
  terminated: 'Terminada',
  rejected: 'Rechazada',
};

function areaForType(type: string): string {
  return ['arl', 'occupational_exam', 'recommendation', 'restriction'].includes(type)
    ? 'sst'
    : 'th';
}

const emptyCreate = {
  employee_id: '',
  document_type: 'commitment',
  responsible_area: 'th',
  is_required: false,
  title: '',
  expires_at: '',
  notes: '',
};

export function TenantCompliancePage() {
  const context = useAppSelector((state) => state.auth.context);
  const canManage =
    (context?.permissions.includes('document.create') ?? false) &&
    !context?.read_only;
  const isSelfService = Boolean(context?.employee_id) && !canManage;
  const { data, isError } = useGetComplianceQuery();
  const { data: employeesData } = useGetEmployeesQuery(
    {},
    { skip: !canManage },
  );
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: myAffiliationsData } = useGetMyAffiliationsQuery(undefined, {
    skip: !isSelfService,
  });
  const [createDoc, { isLoading: creating }] = useCreateComplianceMutation();
  const [updateDoc, { isLoading: updating }] = useUpdateComplianceMutation();
  const [unlockDoc, { isLoading: unlocking }] = useUnlockComplianceMutation();
  const [uploadOwnCompliance, { isLoading: uploadingOwn }] =
    useUploadOwnComplianceMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(emptyCreate);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState<ComplianceItem | null>(null);
  const [editExpires, setEditExpires] = useState('');
  const [editArea, setEditArea] = useState('th');
  const [editFile, setEditFile] = useState<File | null>(null);

  const [selfUploadItem, setSelfUploadItem] =
    useState<ComplianceItem | null>(null);
  const [selfUploadFile, setSelfUploadFile] = useState<File | null>(null);
  const [selfUploadIssuedAt, setSelfUploadIssuedAt] = useState('');

  const [unlockItem, setUnlockItem] = useState<ComplianceItem | null>(null);
  const [unlockDate, setUnlockDate] = useState('');
  const [unlockNotes, setUnlockNotes] = useState('');
  const [commitmentFile, setCommitmentFile] = useState<File | null>(null);
  const [search, setSearch] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [includeValid, setIncludeValid] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const employees = employeesData?.items ?? [];
  const sites = sitesData?.items ?? [];
  const myAffiliations = myAffiliationsData?.items ?? [];
  const employeeById = useMemo(
    () => new Map(employees.map((employee) => [employee.id, employee])),
    [employees],
  );
  const allItems = data?.items ?? [];
  const filteredItems = useMemo(
    () =>
      allItems.filter((item) => {
        const employee = employeeById.get(item.employee_id);
        const term = search.trim().toLowerCase();
        const matchesSearch =
          !term ||
          item.employee_name.toLowerCase().includes(term) ||
          item.title.toLowerCase().includes(term) ||
          (employee?.document_number ?? '').toLowerCase().includes(term);
        const matchesSite =
          !siteFilter || employee?.site_id === siteFilter;
        const isVisibleByDefault =
          ['blocked', 'grace', 'expiring', 'waived'].includes(item.status) ||
          Boolean(item.commitment_file_path);
        return (
          matchesSearch &&
          matchesSite &&
          (includeValid || isVisibleByDefault)
        );
      }),
    [allItems, employeeById, search, siteFilter, includeValid],
  );
  const visibleItems = showAll
    ? filteredItems
    : filteredItems.slice(0, 10);

  async function uploadPdf(
    purpose: 'compliance' | 'contract',
    employeeId: string,
    selected: File,
  ): Promise<string> {
    const signed = await createUploadUrl({
      purpose,
      employee_id: employeeId,
      file_name: selected.name,
      mime_type: 'application/pdf',
      size_bytes: selected.size,
    }).unwrap();
    const response = await fetch(signed.signed_url, {
      method: 'PUT',
      body: selected,
      headers: { 'Content-Type': 'application/pdf' },
    });
    if (!response.ok) throw new Error('No se pudo subir el PDF');
    return signed.path;
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      let path: string | null = null;
      if (file) path = await uploadPdf('compliance', form.employee_id, file);
      await createDoc({
        employee_id: form.employee_id,
        document_type: form.document_type,
        responsible_area: form.responsible_area,
        is_required: form.is_required,
        title: form.title,
        expires_at: form.expires_at || null,
        notes: form.notes || null,
        file_path: path,
      }).unwrap();
      setForm(emptyCreate);
      setFile(null);
      setCreateOpen(false);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo crear el documento.'));
    }
  }

  async function handleUpdate(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setError(null);
    try {
      const path = editFile
        ? await uploadPdf('compliance', editing.employee_id, editFile)
        : editing.file_path;
      await updateDoc({
        id: editing.id,
        file_path: path,
        expires_at: editExpires || null,
        responsible_area: editArea,
      }).unwrap();
      setEditing(null);
      setEditFile(null);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo actualizar el documento.'));
    }
  }

  async function handleUnlock(event: React.FormEvent) {
    event.preventDefault();
    if (!unlockItem) return;
    if (unlockItem.unlock_count >= 1 && !commitmentFile) {
      setError(
        'Este documento ya tuvo un desbloqueo. Sube el PDF del acta de compromiso firmada por el área responsable.',
      );
      return;
    }
    setError(null);
    try {
      let commitmentPath: string | null = null;
      if (commitmentFile) {
        commitmentPath = await uploadPdf(
          'compliance',
          unlockItem.employee_id,
          commitmentFile,
        );
      }
      await unlockDoc({
        id: unlockItem.id,
        expires_at: unlockDate,
        notes: unlockNotes || null,
        commitment_file_path: commitmentPath,
      }).unwrap();
      setUnlockItem(null);
      setCommitmentFile(null);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo desbloquear el documento.'));
    }
  }

  async function handleSelfUpload(event: React.FormEvent) {
    event.preventDefault();
    if (!selfUploadItem) return;
    if (!selfUploadFile) {
      setError('Selecciona el PDF del documento.');
      return;
    }
    if (selfUploadFile.type !== 'application/pdf') {
      setError('El documento debe ser un PDF.');
      return;
    }
    setError(null);
    try {
      const path = await uploadPdf(
        'compliance',
        selfUploadItem.employee_id,
        selfUploadFile,
      );
      await uploadOwnCompliance({
        id: selfUploadItem.id,
        file_path: path,
        issued_at: selfUploadIssuedAt || null,
      }).unwrap();
      setSelfUploadItem(null);
      setSelfUploadFile(null);
      setSelfUploadIssuedAt('');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo subir el documento.'));
    }
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">
            {isSelfService ? 'Mi espacio' : 'TH · Vencimientos'}
          </span>
          <h2>{isSelfService ? 'Mis documentos' : 'Documentos y cronómetros'}</h2>
          <p>
            {isSelfService
              ? 'Aquí aparecen únicamente los documentos que debes subir o actualizar.'
              : 'Contratos, compromisos, exámenes, cursos y vacunas. El cronómetro controla el vencimiento, la gracia de 30 días y el bloqueo de turnos. Cada documento se puede delegar al área responsable.'}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => setCreateOpen(true)}
          >
            Nuevo documento
          </button>
        )}
      </div>

      {error && <div style={{ padding: '12px 16px' }}><Alert tone="error" onClose={() => setError(null)}>{error}</Alert></div>}
      {isError && <div style={{ padding: '12px 16px' }}><Alert tone="error">No se pudieron cargar los documentos.</Alert></div>}

      {isSelfService && (
        <div className="form-section">
          <div className="form-section-heading">
            <h3>Mis afiliaciones</h3>
            <p>
              Solo lectura. La empresa gestiona EPS, ARL, pensión y caja; tú no
              debes subir estos documentos.
            </p>
          </div>
          {myAffiliations.length === 0 ? (
            <p className="table-secondary">Sin afiliaciones registradas.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Entidad</th>
                    <th>Número</th>
                    <th>Inicio</th>
                    <th>Estado</th>
                    <th>Certificado</th>
                  </tr>
                </thead>
                <tbody>
                  {myAffiliations.map((affiliation) => (
                    <tr key={affiliation.id}>
                      <td>
                        <div className="table-primary">
                          {AFFILIATION_LABELS[affiliation.entity_type] ??
                            affiliation.entity_type}
                        </div>
                        <div className="table-secondary">
                          {affiliation.entity_name ?? 'Sin entidad'}
                        </div>
                      </td>
                      <td>{affiliation.affiliation_number ?? '—'}</td>
                      <td>{affiliation.start_date ?? '—'}</td>
                      <td>
                        {AFFILIATION_STATUS_LABELS[affiliation.status] ??
                          affiliation.status}
                      </td>
                      <td>
                        {affiliation.document_path ? (
                          <OpenFileButton
                            bucket="employee-documents"
                            path={affiliation.document_path}
                            label="Ver certificado"
                            onError={setError}
                          />
                        ) : (
                          <span className="table-secondary">Pendiente</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="form-section" style={{ padding: '16px 16px 0' }}>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Buscar por nombre o documento</span>
            <input
              className="input"
              placeholder="Ej. 10101001 o Paola Martínez"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className="field">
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
        <div className="row-actions" style={{ marginTop: 8 }}>
          <span className="toolbar-summary">
            <strong>{filteredItems.length}</strong> documentos con cronómetro
            {!showAll && filteredItems.length > 10 ? ' · mostrando 10' : ''}
          </span>
          <button
            type="button"
            className={`button button--small ${includeValid ? 'button--primary' : 'button--ghost'}`}
            onClick={() => setIncludeValid((prev) => !prev)}
          >
            {includeValid ? 'Ocultar documentos al día' : 'Mostrar documentos al día'}
          </button>
          {filteredItems.length > 10 && (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setShowAll((prev) => !prev)}
            >
              {showAll
                ? 'Mostrar solo 10'
                : `Ver todos (${filteredItems.length})`}
            </button>
          )}
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => {
              setSearch('');
              setSiteFilter('');
              setIncludeValid(false);
              setShowAll(false);
            }}
          >
            Limpiar filtros
          </button>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="empty-state">
          <p>
            {allItems.length === 0
              ? 'No hay documentos con cronómetro registrados.'
              : 'No hay documentos pendientes con ese filtro. Usa “Mostrar documentos al día” para ver los vigentes.'}
          </p>
        </div>
      ) : (
        <div className="compliance-grid">
          {visibleItems.map((item) => (
            <ComplianceTimer
              key={item.id}
              item={item}
              canManage={canManage}
              canUpload={
                canManage ||
                (isSelfService && SELF_UPLOAD_TYPES.has(item.document_type))
              }
              readOnlyReason={
                isSelfService && !SELF_UPLOAD_TYPES.has(item.document_type)
                  ? 'Gestionado por la empresa; solo lectura.'
                  : undefined
              }
              onUpload={(doc) => {
                if (!canManage) {
                  setSelfUploadItem(doc);
                  setSelfUploadFile(null);
                  setSelfUploadIssuedAt(doc.issued_at ?? '');
                  return;
                }
                setEditing(doc);
                setEditExpires(doc.expires_at ?? '');
                setEditArea(doc.responsible_area);
                setEditFile(null);
              }}
              onUnlock={(doc) => {
                setUnlockItem(doc);
                const next = new Date();
                next.setMonth(next.getMonth() + 1);
                setUnlockDate(next.toISOString().slice(0, 10));
                setUnlockNotes('');
                setCommitmentFile(null);
              }}
            />
          ))}
        </div>
      )}

      <Modal open={createOpen} title="Nuevo documento con cronómetro" onClose={() => setCreateOpen(false)} wide>
        <form className="form-section" onSubmit={handleCreate}>
          <div className="form-grid form-grid--two">
            <label className="field"><span>Colaborador *</span>
              <select className="input" value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })} required>
                <option value="">Selecciona…</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.first_name} {emp.last_name ?? ''}</option>
                ))}
              </select>
            </label>
            <label className="field"><span>Tipo</span>
              <select
                className="input"
                value={form.document_type}
                onChange={(e) =>
                  setForm({
                    ...form,
                    document_type: e.target.value,
                    responsible_area: areaForType(e.target.value),
                  })
                }
              >
                {DOCUMENT_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </select>
            </label>
            <label className="field field--span-2"><span>Título *</span>
              <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            </label>
            <label className="field"><span>Área responsable</span>
              <select className="input" value={form.responsible_area} onChange={(e) => setForm({ ...form, responsible_area: e.target.value })}>
                <option value="th">TH · Talento Humano</option>
                <option value="sst">SST · Seguridad y Salud</option>
                <option value="nm">NM · Nómina</option>
                <option value="jr">JR · Jurídica</option>
              </select>
            </label>
            <label className="field checkbox-field checkbox-field--inline">
              <input type="checkbox" checked={form.is_required} onChange={(e) => setForm({ ...form, is_required: e.target.checked })} />
              <span>Obligatorio para vincular / turnos</span>
            </label>
            <label className="field"><span>Vence el</span>
              <input className="input" type="date" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} />
            </label>
            <label className="field"><span>PDF</span>
              <input className="input" type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
            <label className="field field--span-2"><span>Notas</span>
              <textarea className="input textarea" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </label>
          </div>
          <div className="form-actions">
            <button type="button" className="button button--ghost" onClick={() => setCreateOpen(false)}>Cancelar</button>
            <button type="submit" className="button button--primary" disabled={creating}>
              {creating ? 'Guardando…' : 'Crear documento'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(editing)} title="Actualizar documento" onClose={() => setEditing(null)}>
        <form className="form-section" onSubmit={handleUpdate}>
          <p className="form-note">{editing?.title} · {editing?.employee_name}</p>
          <label className="field"><span>Nuevo vencimiento</span>
            <input className="input" type="date" value={editExpires} onChange={(e) => setEditExpires(e.target.value)} />
          </label>
          <label className="field"><span>Área responsable</span>
            <select
              className="input"
              value={editArea}
              onChange={(event) => setEditArea(event.target.value)}
            >
              <option value="th">TH · Talento Humano</option>
              <option value="sst">SST · Seguridad y Salud</option>
              <option value="nm">NM · Nómina</option>
              <option value="jr">JR · Jurídica</option>
            </select>
            <span className="field-hint">
              El coordinador de esta área será quien vea y gestione el
              documento.
            </span>
          </label>
          <label className="field"><span>PDF actualizado</span>
            <input className="input" type="file" accept="application/pdf" onChange={(e) => setEditFile(e.target.files?.[0] ?? null)} />
          </label>
          <div className="form-actions">
            <button type="button" className="button button--ghost" onClick={() => setEditing(null)}>Cancelar</button>
            <button type="submit" className="button button--primary" disabled={updating}>
              {updating ? 'Guardando…' : 'Guardar actualización'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selfUploadItem)}
        title="Subir mi documento"
        onClose={() => {
          setSelfUploadItem(null);
          setSelfUploadFile(null);
          setSelfUploadIssuedAt('');
        }}
      >
        <form className="form-section" onSubmit={handleSelfUpload}>
          <p className="form-note">
            {selfUploadItem?.title} · {selfUploadItem?.employee_name}
          </p>
          <label className="field">
            <span>PDF del documento *</span>
            <input
              className="input"
              type="file"
              accept="application/pdf"
              onChange={(event) =>
                setSelfUploadFile(event.target.files?.[0] ?? null)
              }
              required
            />
          </label>
          <label className="field">
            <span>Fecha del documento</span>
            <input
              className="input"
              type="date"
              value={selfUploadIssuedAt}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(event) => setSelfUploadIssuedAt(event.target.value)}
            />
          </label>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setSelfUploadItem(null);
                setSelfUploadFile(null);
                setSelfUploadIssuedAt('');
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={uploadingOwn}
            >
              {uploadingOwn ? 'Subiendo…' : 'Subir documento'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(unlockItem)} title="Desbloquear y reiniciar cronómetro" onClose={() => setUnlockItem(null)}>
        <form className="form-section" onSubmit={handleUnlock}>
          <p className="form-note">
            {unlockItem?.title} · {unlockItem?.employee_name}. Al desbloquear, el
            colaborador podrá recibir turnos hasta la nueva fecha.
          </p>
          <label className="field"><span>Nuevo vencimiento</span>
            <input className="input" type="date" value={unlockDate} onChange={(e) => setUnlockDate(e.target.value)} required />
          </label>
          <label className="field"><span>Observación</span>
            <textarea className="input textarea" rows={2} value={unlockNotes} onChange={(e) => setUnlockNotes(e.target.value)} />
          </label>
          {unlockItem && unlockItem.unlock_count >= 1 && (
            <label className="field">
              <span>Acta de compromiso firmada (PDF) *</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                onChange={(e) => setCommitmentFile(e.target.files?.[0] ?? null)}
              />
              <span className="field-hint">
                Este es el segundo desbloqueo. Requiere acta firmada por el área
                responsable.
              </span>
            </label>
          )}
          <div className="form-actions">
            <button type="button" className="button button--ghost" onClick={() => setUnlockItem(null)}>Cancelar</button>
            <button type="submit" className="button button--primary" disabled={unlocking}>
              {unlocking ? 'Guardando…' : 'Desbloquear'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
