import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../../../app/hooks';
import { Alert } from '../../../../components/Alert';
import { formatDate, formatDateOnly } from '../../../../lib/format';
import {
  useGetSstCourseRosterQuery,
  useReviewSstCourseEvidenceMutation,
  type SstCourseRosterItem,
  type SstCourseStatus,
} from '../../../api/tenantApi';
import { OpenFileButton } from '../../OpenFileButton';
import type { StandardComponentProps } from '../standardComponentTypes';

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

export function Standard123({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const context = useAppSelector((state) => state.auth.context);
  const hasEmployee = Boolean(context?.employee_id);
  const canEdit = canManage && workspace.can_edit;
  const { data, isLoading, isError, refetch } = useGetSstCourseRosterQuery(
    { year: workspace.year },
    { refetchOnMountOrArgChange: true },
  );
  const [reviewCourse, reviewState] = useReviewSstCourseEvidenceMutation();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const items = data?.items ?? [];
  const summary = data?.summary;

  async function handleReview(
    item: SstCourseRosterItem,
    decision: 'approved' | 'rejected',
    note: string,
  ) {
    if (!item.course.id) return;
    setNotice(null);
    setError(null);
    try {
      await reviewCourse({
        id: item.course.id,
        decision,
        notes: note.trim() || null,
      }).unwrap();
      setNotice(
        decision === 'approved'
          ? `Certificado de ${item.employee_name} aprobado.`
          : `Certificado de ${item.employee_name} devuelto para corregir.`,
      );
      onChanged();
      void refetch();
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

  return (
    <section
      className="form-section standard-panel standard-courses"
      aria-labelledby="course-review-title"
    >
      <div className="form-section-heading">
        <div>
          <h3 id="course-review-title">
            Responsables del SG-SST con curso de 50 horas
          </h3>
          <p>
            La lista se llena con el responsable SST vigente (1.1.1), los
            integrantes de COPASST y del Comité de Convivencia y las demás
            responsabilidades. Cada persona carga su certificado desde{' '}
            <strong>Mi capacitación</strong> y el responsable SST lo aprueba o lo
            devuelve aquí.
            {hasEmployee && (
              <>
                {' '}
                <Link to="/app/mi-perfil?seccion=capacitacion">
                  Abrir Mi capacitación
                </Link>
                .
              </>
            )}
          </p>
        </div>
      </div>

      <Alert tone="info" title="Lista automática de personas">
        No se escribe a mano. Cada persona carga su certificado desde{' '}
        <strong>Mi capacitación</strong> y el responsable SST lo aprueba aquí;
        la matriz se actualiza con esa revisión. Solo se incluyen colaboradores
        activos.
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
        <table className="data-table data-table--wide standard-courses__table">
          <thead>
            <tr>
              <th>Persona</th>
              <th>Origen</th>
              <th>Curso</th>
              <th>Certificado</th>
              <th>Aprobación SST</th>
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
                  canEdit &&
                  Boolean(course.id) &&
                  course.status === 'uploaded';
                const reviewedBy =
                  course.reviewed_by_name ??
                  (course.origin === 'sst_designation'
                    ? 'Registro 1.1.1'
                    : null);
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
                      <div>
                        {course.issued_at
                          ? formatDateOnly(course.issued_at)
                          : 'Sin fecha'}
                      </div>
                      <div className="table-secondary">
                        {course.hours
                          ? `${course.hours} horas`
                          : 'Horas sin registrar'}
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
                      <span className={STATUS_CLASSES[course.status]}>
                        {STATUS_LABELS[course.status]}
                      </span>
                      {course.origin === 'sst_designation' && (
                        <div className="table-secondary">Cargado en 1.1.1</div>
                      )}
                    </td>
                    <td>
                      <div className="standard-course-review">
                        {canReview && course.id ? (
                          <div className="course-review-actions">
                            <input
                              className="input input--compact"
                              type="text"
                              value={notes[course.id] ?? ''}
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
                                disabled={reviewState.isLoading}
                                onClick={() =>
                                  void handleReview(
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
                                disabled={reviewState.isLoading}
                                onClick={() =>
                                  void handleReview(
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
                        ) : (
                          <>
                            {reviewedBy && (
                              <div className="table-secondary">
                                Revisado por: {reviewedBy}
                              </div>
                            )}
                            {course.approved_at && (
                              <div className="table-secondary">
                                Fecha de revisión: {formatDate(course.approved_at)}
                              </div>
                            )}
                            {course.review_notes && (
                              <div className="table-secondary">
                                Nota de revisión: {course.review_notes}
                              </div>
                            )}
                            {course.status === 'pending' && (
                              <div className="table-secondary">
                                Esperando que la persona cargue el certificado.
                              </div>
                            )}
                            {course.status === 'uploaded' && (
                              <div className="table-secondary">
                                Pendiente de aprobación por SST.
                              </div>
                            )}
                            {course.status === 'rejected' &&
                              !course.review_notes && (
                                <div className="table-secondary">
                                  Devuelto para corregir.
                                </div>
                              )}
                            {course.status === 'approved' &&
                              !reviewedBy &&
                              !course.review_notes && (
                                <div className="table-secondary">Aprobado.</div>
                              )}
                          </>
                        )}
                      </div>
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
