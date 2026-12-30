import { currentYear } from '../../lib/year';
import { useState } from 'react';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import {
  useGetMyInductionCertificatesQuery,
  useGetMyInductionCoursesQuery,
  useGetSstStandardWorkspaceQuery,
  useSubmitInductionAttemptMutation,
  type InductionAttemptResult,
  type MyInductionCourse,
  type SstMatrixRow,
} from '../api/tenantApi';
import { OpenFileButton } from './OpenFileButton';
import { TrainingProgramCards } from './TrainingProgramCards';

function today() {
  return new Date().toISOString().slice(0, 10);
}

const CURRENT_YEAR = currentYear;

export function TenantMyInductionPage() {
  const { data, isError } = useGetMyInductionCoursesQuery();
  const { data: certificatesData } = useGetMyInductionCertificatesQuery();
  const trainingQuery = useGetSstStandardWorkspaceQuery({
    code: '1.2.1',
    year: CURRENT_YEAR,
  });
  const trainingRows = Array.isArray(
    trainingQuery.data?.record?.payload.matrix_rows,
  )
    ? (trainingQuery.data.record.payload.matrix_rows as SstMatrixRow[])
    : [];
  const [submitAttempt, { isLoading: submitting }] =
    useSubmitInductionAttemptMutation();
  const [activeCourse, setActiveCourse] = useState<MyInductionCourse | null>(
    null,
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<InductionAttemptResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const courses = data?.items ?? [];
  const certificates = certificatesData?.items ?? [];

  function openCourse(course: MyInductionCourse) {
    setActiveCourse(course);
    setAnswers({});
    setResult(null);
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!activeCourse) return;
    if (activeCourse.questions.length === 0) {
      setError('El curso aún no tiene preguntas configuradas.');
      return;
    }
    if (activeCourse.questions.some((question) => answers[question.id] === undefined)) {
      setError('Responde todas las preguntas antes de enviar.');
      return;
    }
    setError(null);
    try {
      const attempt = await submitAttempt({
        courseId: activeCourse.id,
        answers: activeCourse.questions.map((question) => ({
          question_id: question.id,
          selected_index: answers[question.id]!,
        })),
      }).unwrap();
      setResult(attempt);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo enviar la prueba.'));
    }
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">Mi espacio · SST</span>
          <h2>Mi inducción y reinducción</h2>
          <p>
            Revisa el material, presenta la prueba y descarga tu certificado.
            El resultado queda guardado en tu perfil.
          </p>
        </div>
        <span className="count-pill">
          {certificates.length}{' '}
          {certificates.length === 1 ? 'certificado' : 'certificados'}
        </span>
      </div>

      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">No se pudo cargar tu inducción.</Alert>
        </div>
      )}

      <div className="form-section">
        <div className="form-section-heading">
          <div>
            <span className="eyebrow">SG-SST · Estándar 1.2.1</span>
            <h3>Programa de capacitación de promoción y prevención</h3>
            <p>
              Consulta las actividades programadas por la empresa, su fecha
              designada, público y responsable.
            </p>
          </div>
        </div>
        {trainingQuery.isLoading && (
          <p className="table-secondary">Cargando programa de capacitación…</p>
        )}
        {trainingQuery.isError && (
          <p className="alert alert--error" role="alert">
            No se pudo cargar el programa de capacitación.
          </p>
        )}
        {!trainingQuery.isLoading && !trainingQuery.isError && (
          <TrainingProgramCards rows={trainingRows} />
        )}
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Cursos asignados</h3>
          <p>Disponibles para todos los colaboradores activos.</p>
        </div>
        {courses.length === 0 ? (
          <p className="table-secondary">No hay cursos activos.</p>
        ) : (
          <div className="compliance-grid">
            {courses.map((course) => {
              const certificate = course.certificate;
              const valid =
                certificate &&
                (certificate.expires_at === null ||
                  certificate.expires_at >= today());
              return (
                <article className="compliance-card" key={course.id}>
                  <div className="compliance-head">
                    <div>
                      <span className="compliance-type">
                        {course.kind === 'reinduccion'
                          ? 'Reinducción'
                          : 'Inducción'}
                      </span>
                      <h3>{course.title}</h3>
                      <p className="compliance-employee">
                        {course.description ?? 'Sin descripción'}
                      </p>
                    </div>
                    <span
                      className={
                        valid
                          ? 'badge badge--approved'
                          : 'badge badge--pending'
                      }
                    >
                      {valid ? 'Certificado vigente' : 'Pendiente'}
                    </span>
                  </div>
                  <div className="compliance-meta">
                    <span>Aprobación: {course.passing_score}%</span>
                    <span>Vigencia: {course.validity_months} meses</span>
                    <span>{course.questions.length} preguntas</span>
                  </div>
                  {certificate && (
                    <div className="compliance-meta">
                      <span>Nota: {certificate.score}%</span>
                      <span>
                        Emitido: {certificate.issued_at}
                        {certificate.expires_at
                          ? ` · vence ${certificate.expires_at}`
                          : ''}
                      </span>
                    </div>
                  )}
                  <div className="compliance-actions">
                    {course.material_path && (
                      <OpenFileButton
                        bucket="employee-documents"
                        path={course.material_path}
                        label="Ver material"
                        onError={setError}
                      />
                    )}
                    <button
                      type="button"
                      className="button button--primary button--small"
                      onClick={() => openCourse(course)}
                      disabled={course.questions.length === 0}
                    >
                      {valid ? 'Volver a presentar' : 'Presentar prueba'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {certificates.length > 0 && (
        <div className="form-section">
          <div className="form-section-heading">
            <h3>Mis certificados</h3>
            <p>Guardados en tu perfil como evidencia de inducción.</p>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Certificado</th>
                  <th>Curso</th>
                  <th>Nota</th>
                  <th>Emisión</th>
                  <th>Vigencia</th>
                  <th>Archivo</th>
                </tr>
              </thead>
              <tbody>
                {certificates.map((certificate) => (
                  <tr key={certificate.id}>
                    <td>{certificate.certificate_number}</td>
                    <td>
                      {certificate.course_title}
                      <div className="table-secondary">
                        {certificate.kind === 'reinduccion'
                          ? 'Reinducción'
                          : 'Inducción'}
                      </div>
                    </td>
                    <td>{certificate.score}%</td>
                    <td>{certificate.issued_at}</td>
                    <td>{certificate.expires_at ?? 'Sin vencimiento'}</td>
                    <td>
                      {certificate.file_path ? (
                        <OpenFileButton
                          bucket="employee-documents"
                          path={certificate.file_path}
                          label="Ver certificado"
                          onError={setError}
                        />
                      ) : (
                        <span className="table-secondary">Registrado</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <FullScreenView
        open={Boolean(activeCourse)}
        title={activeCourse?.title ?? 'Prueba'}
        eyebrow={
          activeCourse?.kind === 'reinduccion' ? 'Reinducción' : 'Inducción'
        }
        wide
        onClose={() => {
          setActiveCourse(null);
          setResult(null);
          setAnswers({});
          setError(null);
        }}
      >
        {activeCourse && (
          <form className="form-section" onSubmit={handleSubmit}>
            {error && <Alert tone="error">{error}</Alert>}
            {result ? (
              <div>
                <Alert tone={result.passed ? 'success' : 'warning'}>
                  {result.passed
                    ? `Aprobaste con ${result.score}%. Tu certificado ${result.certificate?.certificate_number ?? ''} quedó registrado.`
                    : `Obtuviste ${result.score}%. La nota mínima es ${result.passing_score}%. Puedes intentarlo de nuevo.`}
                </Alert>
                {result.passed && result.certificate?.file_path && (
                  <OpenFileButton
                    bucket="employee-documents"
                    path={result.certificate.file_path}
                    label="Abrir certificado"
                    onError={setError}
                  />
                )}
                <div className="form-actions">
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => {
                      setResult(null);
                      setAnswers({});
                    }}
                  >
                    Intentar de nuevo
                  </button>
                  <button
                    type="button"
                    className="button button--primary"
                    onClick={() => setActiveCourse(null)}
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            ) : (
              <>
                {activeCourse.questions.map((question, index) => (
                  <fieldset className="form-section" key={question.id}>
                    <legend>
                      {index + 1}. {question.question}
                    </legend>
                    {question.options.map((option, optionIndex) => (
                      <label className="checkbox-field" key={optionIndex}>
                        <input
                          type="radio"
                          name={question.id}
                          checked={answers[question.id] === optionIndex}
                          onChange={() =>
                            setAnswers((current) => ({
                              ...current,
                              [question.id]: optionIndex,
                            }))
                          }
                        />
                        <span>{option}</span>
                      </label>
                    ))}
                  </fieldset>
                ))}
                <div className="form-actions">
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => setActiveCourse(null)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="button button--primary"
                    disabled={submitting}
                  >
                    {submitting ? 'Enviando…' : 'Enviar prueba'}
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </FullScreenView>
    </section>
  );
}
