import { confirmAction } from '../../lib/confirm';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import {
  useCreateInductionCourseMutation,
  useCreateUploadUrlMutation,
  useDeleteInductionCourseMutation,
  useGetInductionCertificatesQuery,
  useGetInductionCoursesQuery,
  useUpdateInductionCourseMutation,
  type InductionCourse,
  type InductionKind,
} from '../api/tenantApi';
import { uploadFileToSignedUrl } from './files';
import { OpenFileButton } from './OpenFileButton';

interface QuestionDraft {
  key: string;
  id?: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
}

interface CourseDraft {
  title: string;
  description: string;
  kind: InductionKind;
  passingScore: string;
  validityMonths: string;
  isActive: boolean;
}

const EMPTY_COURSE: CourseDraft = {
  title: '',
  description: '',
  kind: 'induccion',
  passingScore: '80',
  validityMonths: '12',
  isActive: true,
};

const TODAY_ISO = new Date().toISOString().slice(0, 10);

function emptyQuestion(): QuestionDraft {
  return {
    key: crypto.randomUUID(),
    question: '',
    options: ['', '', '', ''],
    correctIndex: 0,
  };
}

export function TenantInductionPage() {
  const { data, isError } = useGetInductionCoursesQuery();
  const [kindFilter, setKindFilter] = useState<'' | InductionKind>('');
  const [certificateQuery, setCertificateQuery] = useState('');
  const certificatesQuery = useGetInductionCertificatesQuery(
    kindFilter ? { kind: kindFilter } : undefined,
  );
  const [createCourse, { isLoading: creating }] =
    useCreateInductionCourseMutation();
  const [updateCourse, { isLoading: updating }] =
    useUpdateInductionCourseMutation();
  const [deleteCourse] = useDeleteInductionCourseMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<InductionCourse | null>(null);
  const [draft, setDraft] = useState<CourseDraft>(EMPTY_COURSE);
  const [questions, setQuestions] = useState<QuestionDraft[]>([
    emptyQuestion(),
  ]);
  const [materialFile, setMaterialFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const courses = data?.items ?? [];
  const certificates = certificatesQuery.data?.items ?? [];
  const normalizedQuery = certificateQuery.trim().toLowerCase();
  const visibleCertificates = normalizedQuery
    ? certificates.filter((certificate) =>
        [
          certificate.employee_name,
          certificate.document_number,
          certificate.course_title,
          certificate.certificate_number,
          certificate.position_name,
          certificate.area_name,
        ]
          .filter(Boolean)
          .some((value) =>
            String(value).toLowerCase().includes(normalizedQuery),
          ),
      )
    : certificates;
  const busy = creating || updating;

  function openCreate() {
    setEditing(null);
    setDraft(EMPTY_COURSE);
    setQuestions([emptyQuestion()]);
    setMaterialFile(null);
    setError(null);
    setOpen(true);
  }

  function openEdit(course: InductionCourse) {
    setEditing(course);
    setDraft({
      title: course.title,
      description: course.description ?? '',
      kind: course.kind,
      passingScore: String(course.passing_score),
      validityMonths: String(course.validity_months),
      isActive: course.is_active,
    });
    setQuestions(
      course.questions.length > 0
        ? course.questions.map((question) => ({
            key: question.id ?? crypto.randomUUID(),
            id: question.id,
            question: question.question,
            options: [
              question.options[0] ?? '',
              question.options[1] ?? '',
              question.options[2] ?? '',
              question.options[3] ?? '',
            ],
            correctIndex: question.correct_index ?? 0,
          }))
        : [emptyQuestion()],
    );
    setMaterialFile(null);
    setError(null);
    setOpen(true);
  }

  function updateQuestion(
    key: string,
    patch: Partial<QuestionDraft>,
  ): void {
    setQuestions((current) =>
      current.map((question) =>
        question.key === key ? { ...question, ...patch } : question,
      ),
    );
  }

  async function uploadMaterial(courseId: string, file: File): Promise<string> {
    const upload = await createUploadUrl({
      purpose: 'induction_material',
      course_id: courseId,
      file_name: file.name,
      mime_type: 'application/pdf',
      size_bytes: file.size,
    }).unwrap();
    await uploadFileToSignedUrl(upload, file);
    return upload.path;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const title = draft.title.trim();
    if (title.length < 3) {
      setError('El título del curso es obligatorio.');
      return;
    }
    if (questions.length === 0) {
      setError('Agrega al menos una pregunta.');
      return;
    }
    const payloadQuestions = [];
    for (const question of questions) {
      if (question.question.trim().length < 5) {
        setError('Cada pregunta debe tener al menos 5 caracteres.');
        return;
      }
      if (question.options.some((option) => !option.trim())) {
        setError('Completa las cuatro opciones de cada pregunta.');
        return;
      }
      payloadQuestions.push({
        id: question.id,
        question: question.question.trim(),
        options: question.options.map((option) => option.trim()),
        correct_index: question.correctIndex,
      });
    }
    if (materialFile && materialFile.type !== 'application/pdf') {
      setError('El material debe ser un PDF.');
      return;
    }
    try {
      const body = {
        title,
        description: draft.description.trim() || null,
        kind: draft.kind,
        passing_score: Number(draft.passingScore) || 80,
        validity_months: Number(draft.validityMonths) || 12,
        is_active: draft.isActive,
        questions: payloadQuestions,
      };
      if (editing) {
        let materialPath = editing.material_path;
        let materialName = editing.material_file_name;
        if (materialFile) {
          materialPath = await uploadMaterial(editing.id, materialFile);
          materialName = materialFile.name;
        }
        await updateCourse({
          id: editing.id,
          ...body,
          material_path: materialPath,
          material_file_name: materialName,
        }).unwrap();
      } else {
        const created = await createCourse({
          ...body,
          material_path: null,
          material_file_name: null,
        }).unwrap();
        if (materialFile) {
          const materialPath = await uploadMaterial(created.id, materialFile);
          await updateCourse({
            id: created.id,
            material_path: materialPath,
            material_file_name: materialFile.name,
          }).unwrap();
        }
      }
      setOpen(false);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar el curso.'));
    }
  }

  async function handleDelete(course: InductionCourse) {
    if (!await confirmAction(`¿Eliminar el curso "${course.title}"?`)) return;
    setError(null);
    try {
      await deleteCourse(course.id).unwrap();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo eliminar el curso.'));
    }
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Inducción</span>
          <h2>Inducción y reinducción</h2>
          <p>
            Crea los cursos, sube el material y configura las preguntas. Los
            colaboradores presentan la prueba y reciben su certificado con el
            porcentaje obtenido.
          </p>
        </div>
        <div className="row-actions">
          <Link
            to="/app/sst?seccion=ciclo"
            className="button button--ghost button--small"
          >
            Volver al Ciclo SG-SST
          </Link>
          <button
            type="button"
            className="button button--primary button--small"
            onClick={openCreate}
          >
            Nuevo curso
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">No se pudieron cargar los cursos.</Alert>
        </div>
      )}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Curso</th>
              <th>Tipo</th>
              <th>Aprobación</th>
              <th>Vigencia</th>
              <th>Material</th>
              <th>Preguntas</th>
              <th>Resultados</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {courses.map((course) => (
              <tr key={course.id}>
                <td>
                  <div className="table-primary">{course.title}</div>
                  <div className="table-secondary">
                    {course.description ?? 'Sin descripción'}
                  </div>
                </td>
                <td>
                  {course.kind === 'reinduccion' ? 'Reinducción' : 'Inducción'}
                </td>
                <td>{course.passing_score}%</td>
                <td>{course.validity_months} meses</td>
                <td>
                  {course.material_path ? (
                    <OpenFileButton
                      bucket="employee-documents"
                      path={course.material_path}
                      label="Ver material"
                      onError={setError}
                    />
                  ) : (
                    <span className="table-secondary">Sin material</span>
                  )}
                </td>
                <td>{course.questions.length}</td>
                <td>
                  {course.certificates_count} certificados
                  <div className="table-secondary">
                    {course.attempts_count} intentos
                  </div>
                </td>
                <td>
                  <span
                    className={
                      course.is_active
                        ? 'badge badge--approved'
                        : 'badge badge--none'
                    }
                  >
                    {course.is_active ? 'Activo' : 'Inactivo'}
                  </span>
                </td>
                <td>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => openEdit(course)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="button button--ghost button--small button--danger"
                      onClick={() => void handleDelete(course)}
                    >
                      Eliminar
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {courses.length === 0 && (
              <tr>
                <td colSpan={9} className="table-empty">
                  Aún no hay cursos de inducción o reinducción.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <div>
            <span className="eyebrow">Evidencia 1.2.1</span>
            <h3>Personas con inducción o reinducción</h3>
            <p>
              Consulta quiénes presentaron la inducción o la reinducción, su
              nota, la vigencia y el certificado emitido.
            </p>
          </div>
          <span className="count-pill">
            {visibleCertificates.length}{' '}
            {visibleCertificates.length === 1
              ? 'certificado'
              : 'certificados'}
          </span>
        </div>

        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Buscar persona o certificado</span>
            <input
              className="input"
              value={certificateQuery}
              onChange={(event) => setCertificateQuery(event.target.value)}
              placeholder="Nombre, documento, área o número de certificado"
            />
          </label>
          <label className="field">
            <span>Tipo</span>
            <select
              className="input"
              value={kindFilter}
              onChange={(event) =>
                setKindFilter(event.target.value as '' | InductionKind)
              }
            >
              <option value="">Inducción y reinducción</option>
              <option value="induccion">Solo inducción</option>
              <option value="reinduccion">Solo reinducción</option>
            </select>
          </label>
        </div>

        {certificatesQuery.isError && (
          <Alert tone="error">
            No se pudo cargar la lista de certificados de inducción.
          </Alert>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Persona</th>
                <th>Curso</th>
                <th>Tipo</th>
                <th className="table-number">Nota</th>
                <th>Emisión</th>
                <th>Vigencia</th>
                <th>Certificado</th>
              </tr>
            </thead>
            <tbody>
              {visibleCertificates.map((certificate) => {
                const expired =
                  Boolean(certificate.expires_at) &&
                  certificate.expires_at! < TODAY_ISO;
                return (
                  <tr key={certificate.id}>
                    <td>
                      <div className="table-primary">
                        {certificate.employee_name}
                      </div>
                      <div className="table-secondary">
                        {certificate.document_number ?? 'Sin documento'}
                        {certificate.position_name
                          ? ` · ${certificate.position_name}`
                          : ''}
                        {certificate.area_name
                          ? ` · ${certificate.area_name}`
                          : ''}
                      </div>
                    </td>
                    <td>
                      <div className="table-primary">
                        {certificate.course_title}
                      </div>
                      <div className="table-secondary">
                        {certificate.certificate_number}
                      </div>
                    </td>
                    <td>
                      {certificate.kind === 'reinduccion'
                        ? 'Reinducción'
                        : 'Inducción'}
                    </td>
                    <td className="table-number">{certificate.score}%</td>
                    <td>{certificate.issued_at.slice(0, 10)}</td>
                    <td>
                      {certificate.expires_at ? (
                        <span
                          className={
                            expired
                              ? 'badge badge--rejected'
                              : 'badge badge--approved'
                          }
                        >
                          {expired ? 'Vencido' : 'Vigente'} ·{' '}
                          {certificate.expires_at.slice(0, 10)}
                        </span>
                      ) : (
                        <span className="table-secondary">
                          Sin vencimiento
                        </span>
                      )}
                    </td>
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
                );
              })}
              {visibleCertificates.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    {certificatesQuery.isLoading
                      ? 'Cargando certificados…'
                      : certificateQuery || kindFilter
                        ? 'No hay certificados que coincidan con el filtro.'
                        : 'Aún no hay personas con inducción o reinducción certificada.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <FullScreenView
        open={open}
        title={editing ? 'Editar curso' : 'Nuevo curso'}
        eyebrow="SST · Inducción y reinducción"
        wide
        onClose={() => setOpen(false)}
      >
        <form className="form-section" onSubmit={handleSubmit}>
          {error && <Alert tone="error">{error}</Alert>}
          <div className="form-grid form-grid--two">
            <label className="field field--span-2">
              <span>Título *</span>
              <input
                className="input"
                value={draft.title}
                onChange={(event) =>
                  setDraft({ ...draft, title: event.target.value })
                }
                required
              />
            </label>
            <label className="field">
              <span>Tipo</span>
              <select
                className="input"
                value={draft.kind}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    kind: event.target.value as InductionKind,
                  })
                }
              >
                <option value="induccion">Inducción</option>
                <option value="reinduccion">Reinducción</option>
              </select>
            </label>
            <label className="field">
              <span>Porcentaje mínimo de aprobación</span>
              <input
                className="input"
                type="number"
                min={1}
                max={100}
                value={draft.passingScore}
                onChange={(event) =>
                  setDraft({ ...draft, passingScore: event.target.value })
                }
              />
            </label>
            <label className="field">
              <span>Vigencia del certificado (meses)</span>
              <input
                className="input"
                type="number"
                min={1}
                max={120}
                value={draft.validityMonths}
                onChange={(event) =>
                  setDraft({ ...draft, validityMonths: event.target.value })
                }
              />
            </label>
            <label className="checkbox-field checkbox-field--inline">
              <input
                type="checkbox"
                checked={draft.isActive}
                onChange={(event) =>
                  setDraft({ ...draft, isActive: event.target.checked })
                }
              />
              <span>Curso activo para los colaboradores</span>
            </label>
            <label className="field field--span-2">
              <span>Descripción</span>
              <textarea
                className="input textarea"
                rows={2}
                value={draft.description}
                onChange={(event) =>
                  setDraft({ ...draft, description: event.target.value })
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Material del curso (PDF)</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                onChange={(event) =>
                  setMaterialFile(event.target.files?.[0] ?? null)
                }
              />
              <span className="field-hint">
                {editing?.material_file_name
                  ? `Material actual: ${editing.material_file_name}`
                  : 'Sube la presentación o guía que verá el colaborador.'}
              </span>
            </label>
          </div>

          <div className="form-section-heading form-section-heading--row">
            <div>
              <h3>Preguntas</h3>
              <p>Cada pregunta tiene cuatro opciones y una respuesta correcta.</p>
            </div>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() =>
                setQuestions((current) => [...current, emptyQuestion()])
              }
            >
              Agregar pregunta
            </button>
          </div>

          {questions.map((question, index) => (
            <div className="requirement-editor-row" key={question.key}>
              <span className="requirement-index">{index + 1}</span>
              <label className="field">
                <span>Pregunta *</span>
                <input
                  className="input"
                  value={question.question}
                  onChange={(event) =>
                    updateQuestion(question.key, {
                      question: event.target.value,
                    })
                  }
                />
              </label>
              {question.options.map((option, optionIndex) => (
                <label className="field" key={optionIndex}>
                  <span>Opción {optionIndex + 1}</span>
                  <input
                    className="input"
                    value={option}
                    onChange={(event) =>
                      updateQuestion(question.key, {
                        options: question.options.map((current, currentIndex) =>
                          currentIndex === optionIndex
                            ? event.target.value
                            : current,
                        ) as [string, string, string, string],
                      })
                    }
                  />
                </label>
              ))}
              <label className="field">
                <span>Correcta</span>
                <select
                  className="input"
                  value={question.correctIndex}
                  onChange={(event) =>
                    updateQuestion(question.key, {
                      correctIndex: Number(event.target.value),
                    })
                  }
                >
                  {[0, 1, 2, 3].map((optionIndex) => (
                    <option key={optionIndex} value={optionIndex}>
                      Opción {optionIndex + 1}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() =>
                  setQuestions((current) =>
                    current.filter((item) => item.key !== question.key),
                  )
                }
              >
                Quitar
              </button>
            </div>
          ))}

          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setOpen(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={busy}
            >
              {busy ? 'Guardando…' : 'Guardar curso'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </section>
  );
}
