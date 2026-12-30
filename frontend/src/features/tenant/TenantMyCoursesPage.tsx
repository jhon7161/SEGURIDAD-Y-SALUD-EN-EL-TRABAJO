import { currentYear } from '../../lib/year';
import { useRef, useState } from 'react';
import { Alert } from '../../components/Alert';
import { queryErrorMessage } from '../../lib/api';
import { formatDate, formatDateOnly } from '../../lib/format';
import {
  useCreateUploadUrlMutation,
  useGetMySstCoursesQuery,
  useRegisterMySstCourseEvidenceMutation,
  type SstCourseRosterItem,
  type SstCourseStatus,
} from '../api/tenantApi';
import { allowedMime, uploadFileToSignedUrl } from './files';
import { OpenFileButton } from './OpenFileButton';

const CURRENT_YEAR = currentYear;
const TODAY_ISO = new Date().toISOString().slice(0, 10);

const STATUS_LABELS: Record<SstCourseStatus, string> = {
  pending: 'Pendiente',
  uploaded: 'En revisión',
  approved: 'Aprobado',
  rejected: 'Rechazado',
};

const STATUS_CLASSES: Record<SstCourseStatus, string> = {
  pending: 'badge badge--pending',
  uploaded: 'badge badge--info',
  approved: 'badge badge--approved',
  rejected: 'badge badge--rejected',
};

function CourseCard({
  item,
  onUploaded,
}: {
  item: SstCourseRosterItem;
  onUploaded: () => Promise<unknown>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [createUploadUrl] = useCreateUploadUrlMutation();
  const [register] = useRegisterMySstCourseEvidenceMutation();
  const [issuedAt, setIssuedAt] = useState(item.course.issued_at ?? '');
  const [expiresAt, setExpiresAt] = useState(item.course.expires_at ?? '');
  const [hours, setHours] = useState(
    item.course.hours ? String(item.course.hours) : '50',
  );
  const [certificateNumber, setCertificateNumber] = useState(
    item.course.certificate_number ?? '',
  );
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const course = item.course;

  async function handleFile(file: File) {
    setNotice(null);
    setError(null);
    const mime = allowedMime(file);
    if (mime !== 'application/pdf') {
      setError('El certificado debe ser un archivo PDF.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('El PDF supera el límite de 10 MB.');
      return;
    }
    if (!issuedAt) {
      setError('Indica la fecha del curso antes de cargar el certificado.');
      return;
    }
    if (expiresAt && expiresAt < issuedAt) {
      setError('La vigencia no puede ser anterior a la fecha del curso.');
      return;
    }
    const parsedHours = Number(hours);
    if (!Number.isFinite(parsedHours) || parsedHours <= 0) {
      setError('Indica las horas del curso.');
      return;
    }

    setUploading(true);
    try {
      const upload = await createUploadUrl({
        purpose: 'course_evidence',
        file_name: file.name,
        mime_type: 'application/pdf',
        size_bytes: file.size,
      }).unwrap();
      await uploadFileToSignedUrl(upload, file);
      await register({
        year: CURRENT_YEAR,
        file_name: file.name,
        storage_path: upload.path,
        issued_at: issuedAt || null,
        expires_at: expiresAt || null,
        certificate_number: certificateNumber.trim() || null,
        hours: parsedHours,
      }).unwrap();
      await onUploaded();
      setNotice(
        'Certificado cargado. El responsable SST lo revisará y aprobará.',
      );
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo cargar el certificado.'));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <article className="compliance-card">
      <div className="compliance-head">
        <div>
          <span className="compliance-type">Curso de 50 horas</span>
          <h3>Certificado de {item.employee_name}</h3>
          <p className="compliance-employee">
            {[item.document_number, item.position_name].filter(Boolean).join(' · ')}
          </p>
        </div>
        <span className={STATUS_CLASSES[course.status]}>
          {STATUS_LABELS[course.status]}
        </span>
      </div>

      <div className="compliance-meta">
        <span>Asignado por: {item.sources.join(' · ') || 'SG-SST'}</span>
        {course.issued_at && (
          <span>Curso: {formatDateOnly(course.issued_at)}</span>
        )}
        {course.expires_at && (
          <span>Vence: {formatDateOnly(course.expires_at)}</span>
        )}
        {course.hours && <span>{course.hours} horas</span>}
        {course.certificate_number && (
          <span>Certificado: {course.certificate_number}</span>
        )}
      </div>

      {course.origin === 'sst_designation' && (
        <Alert tone="info">
          Tu curso ya está registrado en el estándar 1.1.1. Si necesitas
          actualizarlo, carga un certificado nuevo y el responsable SST lo
          revisará.
        </Alert>
      )}
      {course.status === 'uploaded' && (
        <Alert tone="info">
          Tu certificado está en revisión. El responsable SST lo aprobará o lo
          devolverá con una nota.
        </Alert>
      )}
      {course.status === 'rejected' && (
        <Alert tone="warning">
          El certificado fue devuelto para corregir.
          {course.review_notes ? ` Motivo: ${course.review_notes}` : ''}
        </Alert>
      )}
      {course.status === 'approved' && (
        <Alert tone="success">
          Certificado aprobado
          {course.reviewed_by_name ? ` por ${course.reviewed_by_name}` : ''}
          {course.approved_at ? ` el ${formatDate(course.approved_at)}` : ''}.
        </Alert>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <div className="row-actions" style={{ marginBottom: 8 }}>
        {course.file_path ? (
          <OpenFileButton
            bucket="sst-evidence"
            path={course.file_path}
            label="Abrir certificado"
            onError={setError}
          />
        ) : (
          <span className="table-secondary">Aún no hay certificado cargado.</span>
        )}
      </div>

      <div className="form-section">
          <div className="form-section-heading">
            <h4>Cargar certificado</h4>
            <p>
              Sube el PDF del curso. Queda en revisión hasta que el responsable
              SST lo apruebe.
            </p>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Fecha del curso *</span>
              <input
                className="input"
                type="date"
                value={issuedAt}
                max={TODAY_ISO}
                onChange={(event) => setIssuedAt(event.target.value)}
                disabled={uploading}
              />
            </label>
            <label className="field">
              <span>Vigencia</span>
              <input
                className="input"
                type="date"
                value={expiresAt}
                onChange={(event) => setExpiresAt(event.target.value)}
                disabled={uploading}
              />
            </label>
            <label className="field">
              <span>Horas del curso</span>
              <input
                className="input"
                type="number"
                min={1}
                max={500}
                value={hours}
                onChange={(event) => setHours(event.target.value)}
                disabled={uploading}
              />
            </label>
            <label className="field">
              <span>Número de certificado</span>
              <input
                className="input"
                type="text"
                value={certificateNumber}
                onChange={(event) => setCertificateNumber(event.target.value)}
                disabled={uploading}
              />
            </label>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf"
            className="sr-only"
            aria-label="Certificado del curso en PDF"
            disabled={uploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleFile(file);
            }}
          />
          <div className="form-actions">
            <button
              type="button"
              className="button button--primary"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading
                ? 'Cargando…'
                : course.file_path
                  ? 'Reemplazar certificado'
                  : 'Cargar certificado'}
            </button>
          </div>
      </div>
    </article>
  );
}

export function TenantMyCoursesPage() {
  const { data, isLoading, isError, refetch } = useGetMySstCoursesQuery({
    year: CURRENT_YEAR,
  });
  const items = data?.items ?? [];

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">Mi espacio · SST</span>
          <h2>Mi capacitación</h2>
          <p>
            Aquí aparecen los cursos que te corresponden por ser responsable
            SST, integrante de un comité o responsable de un estándar. Sube tu
            certificado y consulta la revisión del responsable SST.
          </p>
        </div>
        <span className="count-pill">
          {items.length} {items.length === 1 ? 'curso' : 'cursos'}
        </span>
      </div>

      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">
            No se pudo cargar tu capacitación. Intenta de nuevo más tarde.
          </Alert>
        </div>
      )}

      <div className="form-section">
        {isLoading && (
          <p className="table-secondary">Cargando tus cursos…</p>
        )}
        {!isLoading && !isError && items.length === 0 && (
          <Alert tone="info">
            No tienes cursos asignados. Este espacio se activa cuando la empresa
            te designa como responsable SST, te elige para un comité o te asigna
            una responsabilidad dentro del SG-SST.
          </Alert>
        )}
        {!isLoading && items.length > 0 && (
          <div className="compliance-grid">
            {items.map((item) => (
              <CourseCard
                key={item.employee_id}
                item={item}
                onUploaded={() => refetch()}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
