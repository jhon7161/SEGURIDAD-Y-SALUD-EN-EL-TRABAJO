import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../../../app/hooks';
import { Alert } from '../../../../components/Alert';
import { formatDate, formatDateOnly } from '../../../../lib/format';
import {
  useGetSstCourseRosterQuery,
  useReviewSstCourseEvidenceMutation,
  type SstCourseRosterItem,
  type SstCourseStatus,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { OpenFileButton } from '../../OpenFileButton';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('1.2.3');
const EMPTY_COURSES: SstCourseRosterItem[] = [];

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

function localIsoDate(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

const SYNC_UPDATE_KEYS = [
  'responsible_name',
  'document_number',
  'position_name',
  'origin',
  'course_date',
  'course_hours',
  'certificate_number',
  'expires_at',
  'approval_status',
  'approved_by',
  'approval_date',
  'evidence',
];

function rosterRow(item: SstCourseRosterItem): SstMatrixRow {
  const course = item.course;
  return {
    id: `course-${item.employee_id}`,
    source_ref: `course:${item.employee_id}`,
    cells: {
      responsible_name: item.employee_name,
      document_number: item.document_number ?? '',
      position_name: item.position_name ?? '',
      origin: item.sources.join(' · '),
      course_date: course.issued_at ?? '',
      course_hours: course.hours,
      certificate_number: course.certificate_number ?? '',
      expires_at: course.expires_at ?? '',
      approval_status: STATUS_LABELS[course.status],
      approved_by:
        course.reviewed_by_name ??
        (course.origin === 'sst_designation' ? 'Registro 1.1.1' : ''),
      approval_date: localIsoDate(course.approved_at),
      evidence:
        course.origin === 'sst_designation'
          ? 'Certificado registrado en el estándar 1.1.1'
          : course.review_notes ?? '',
    },
    attachment: course.file_path
      ? {
          path: course.file_path,
          name: course.file_name ?? 'Certificado de curso',
          uploaded_at: course.uploaded_at,
        }
      : null,
  };
}

function CourseReviewPanel({
  items,
  summary,
  isLoading,
  isError,
  onReview,
  reviewing,
}: {
  items: SstCourseRosterItem[];
  summary:
    | {
        total: number;
        approved: number;
        uploaded: number;
        pending: number;
        rejected: number;
      }
    | undefined;
  isLoading: boolean;
  isError: boolean;
  onReview: (
    item: SstCourseRosterItem,
    decision: 'approved' | 'rejected',
    notes: string,
  ) => Promise<void>;
  reviewing: boolean;
}) {
  const [notes, setNotes] = useState<Record<string, string>>({});

  return (
    <section className="form-section standard-panel" aria-labelledby="course-review-title">
      <div className="form-section-heading">
        <div>
          <h4 id="course-review-title">Revisión de certificados</h4>
          <p>
            Cada persona carga su certificado desde <strong>Mi capacitación</strong>.
            Aquí el responsable SST lo aprueba o lo devuelve con una nota. La
            matriz de arriba se actualiza sola con esta revisión. Solo se
            incluyen colaboradores activos: si un integrante del comité fue
            retirado, no se le exige un curso nuevo.
          </p>
        </div>
      </div>

      {isError && (
        <Alert tone="error">
          No se pudo cargar la lista de personas que deben acreditar el curso.
        </Alert>
      )}

      <div className="stats-grid matrix-stat-grid">
        <article className="stat-card stat-card--module">
          <span className="stat-label">Personas requeridas</span>
          <strong className="stat-value">{summary?.total ?? items.length}</strong>
          <span className="stat-hint">Responsables y comités</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Aprobados</span>
          <strong className="stat-value">{summary?.approved ?? 0}</strong>
          <span className="stat-hint">Certificado válido</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">En revisión</span>
          <strong className="stat-value">{summary?.uploaded ?? 0}</strong>
          <span className="stat-hint">Esperando aprobación SST</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Pendientes o rechazados</span>
          <strong className="stat-value">
            {(summary?.pending ?? 0) + (summary?.rejected ?? 0)}
          </strong>
          <span className="stat-hint">Falta certificado o corregir</span>
        </article>
      </div>

      <div className="table-wrap" tabIndex={0}>
        <table className="data-table data-table--wide">
          <thead>
            <tr>
              <th>Persona</th>
              <th>Origen</th>
              <th>Estado</th>
              <th>Curso</th>
              <th>Certificado</th>
              <th>Revisión SST</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={6} className="table-empty">
                  Cargando personas y certificados…
                </td>
              </tr>
            )}
            {!isLoading && items.length === 0 && (
              <tr>
                <td colSpan={6} className="table-empty">
                  Aún no hay responsable SST, integrantes de comités ni
                  responsabilidades registradas para este año.
                </td>
              </tr>
            )}
            {!isLoading &&
              items.map((item) => {
                const course = item.course;
                const canReview =
                  Boolean(course.id) && course.status === 'uploaded';
                return (
                  <tr key={item.employee_id}>
                    <td>
                      <div className="table-primary">{item.employee_name}</div>
                      <div className="table-secondary">
                        {[item.document_number, item.position_name]
                          .filter(Boolean)
                          .join(' · ') || 'Sin documento o cargo'}
                      </div>
                    </td>
                    <td>{item.sources.join(' · ') || 'Sin origen'}</td>
                    <td>
                      <span className={STATUS_CLASSES[course.status]}>
                        {STATUS_LABELS[course.status]}
                      </span>
                      {course.origin === 'sst_designation' && (
                        <div className="table-secondary">Cargado en 1.1.1</div>
                      )}
                    </td>
                    <td>
                      <div>
                        {course.issued_at
                          ? formatDateOnly(course.issued_at)
                          : 'Sin fecha'}
                      </div>
                      <div className="table-secondary">
                        {course.hours ? `${course.hours} horas` : 'Horas sin registrar'}
                        {course.expires_at
                          ? ` · vence ${formatDateOnly(course.expires_at)}`
                          : ''}
                      </div>
                      {course.certificate_number && (
                        <div className="table-secondary">
                          Cert. {course.certificate_number}
                        </div>
                      )}
                    </td>
                    <td>
                      {course.file_path ? (
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={course.file_path}
                          label="Abrir PDF"
                        />
                      ) : (
                        <span className="table-secondary">Sin PDF</span>
                      )}
                    </td>
                    <td>
                      {canReview && (
                        <div className="course-review-actions">
                          <input
                            className="input input--compact"
                            type="text"
                            value={notes[course.id!] ?? ''}
                            onChange={(event) =>
                              setNotes((current) => ({
                                ...current,
                                [course.id!]: event.target.value,
                              }))
                            }
                            placeholder="Nota si rechazas"
                            aria-label={`Nota de revisión para ${item.employee_name}`}
                          />
                          <div className="row-actions">
                            <button
                              type="button"
                              className="button button--primary button--small"
                              disabled={reviewing}
                              onClick={() =>
                                void onReview(
                                  item,
                                  'approved',
                                  notes[course.id!] ?? '',
                                )
                              }
                            >
                              Aprobar
                            </button>
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              disabled={reviewing}
                              onClick={() =>
                                void onReview(
                                  item,
                                  'rejected',
                                  notes[course.id!] ?? '',
                                )
                              }
                            >
                              Rechazar
                            </button>
                          </div>
                        </div>
                      )}
                      {!canReview && course.status === 'approved' && (
                        <span className="table-secondary">
                          {course.reviewed_by_name
                            ? `Aprobado por ${course.reviewed_by_name}`
                            : 'Aprobado'}
                          {course.approved_at
                            ? ` · ${formatDate(course.approved_at)}`
                            : ''}
                        </span>
                      )}
                      {!canReview && course.status === 'rejected' && (
                        <span className="table-secondary">
                          {course.review_notes
                            ? `Motivo: ${course.review_notes}`
                            : 'Devuelto para corregir.'}
                        </span>
                      )}
                      {!canReview && course.status === 'pending' && (
                        <span className="table-secondary">
                          Esperando que la persona cargue el certificado.
                        </span>
                      )}
                      {!canReview && course.status === 'uploaded' && (
                        <span className="table-secondary">
                          La persona debe cargar el certificado de nuevo.
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function Standard123({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const context = useAppSelector((state) => state.auth.context);
  const hasEmployee = Boolean(context?.employee_id);
  const { data, isLoading, isError } = useGetSstCourseRosterQuery(
    { year: workspace.year },
    { refetchOnMountOrArgChange: true },
  );
  const [reviewCourse, reviewState] = useReviewSstCourseEvidenceMutation();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const items = data?.items ?? EMPTY_COURSES;
  const syncRows = useMemo(() => items.map(rosterRow), [items]);

  if (!template) return null;

  async function handleReview(
    item: SstCourseRosterItem,
    decision: 'approved' | 'rejected',
    notes: string,
  ) {
    if (!item.course.id) return;
    setNotice(null);
    setError(null);
    try {
      await reviewCourse({
        id: item.course.id,
        decision,
        notes: notes.trim() || null,
      }).unwrap();
      setNotice(
        decision === 'approved'
          ? `Certificado de ${item.employee_name} aprobado.`
          : `Certificado de ${item.employee_name} devuelto para corregir.`,
      );
      onChanged();
    } catch (err) {
      const message =
        err && typeof err === 'object' && 'data' in err
          ? String(
              (err as { data?: { error?: { message?: string } } }).data?.error
                ?.message ?? 'No se pudo revisar el certificado.',
            )
          : 'No se pudo revisar el certificado.';
      setError(message);
    }
  }

  const headerContent = (
    <>
      <Alert tone="info" title="Lista automática de personas">
        La lista se llena con el responsable SST vigente (1.1.1), los
        integrantes de COPASST y del Comité de Convivencia y las demás
        responsabilidades. No se escribe a mano. Cada persona carga su
        certificado desde <strong>Mi capacitación</strong> y el responsable SST
        lo aprueba aquí.
        {hasEmployee && (
          <>
            {' '}
            <Link to="/app/mi-perfil?seccion=capacitacion">Abrir Mi capacitación</Link>.
          </>
        )}
      </Alert>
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
    </>
  );

  return (
    <StandardMatrixRecord
      workspace={workspace}
      canManage={canManage}
      onChanged={onChanged}
      template={template}
      headerContent={headerContent}
      showExamples={false}
      syncRows={syncRows}
      syncLabel="la designación 1.1.1, los comités y las responsabilidades"
      syncUpdateKeys={SYNC_UPDATE_KEYS}
      syncUpdateAttachment
      attachmentLabel="PDF certificado"
      attachmentReadOnly
      renderExtraContent={() => (
        <CourseReviewPanel
          items={items}
          summary={data?.summary}
          isLoading={isLoading}
          isError={isError}
          onReview={handleReview}
          reviewing={reviewState.isLoading}
        />
      )}
    />
  );
}
