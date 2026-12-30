import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { OpenFileButton } from '../../OpenFileButton';
import { formatDate } from '../../../../lib/format';
import {
  useGetInductionCertificatesQuery,
  useGetInductionCoursesQuery,
  type InductionKind,
} from '../../../api/tenantApi';
import { StandardRecordMeta } from '../StandardRecordMeta';
import type { StandardComponentProps } from '../standardComponentTypes';
import { useStandardRecordForm } from '../useStandardRecordForm';

const KIND_LABELS: Record<InductionKind, string> = {
  induccion: 'Inducción',
  reinduccion: 'Reinducción',
};

const EMPTY_LIST: never[] = [];

export function Standard122Induction({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const { data: coursesData, isLoading: loadingCourses, isError } =
    useGetInductionCoursesQuery();
  const [kindFilter, setKindFilter] = useState<InductionKind | ''>('');
  const {
    data: certificatesData,
    isLoading: loadingCertificates,
    isError: certificatesError,
  } = useGetInductionCertificatesQuery(
    undefined,
    {
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
      pollingInterval: 5 * 60 * 1000,
    },
  );
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canEdit = canManage && workspace.can_edit;
  const courses = coursesData?.items ?? [];
  const certificates = useMemo(() => (certificatesData?.items ?? EMPTY_LIST)
    .filter(cert => cert.issued_at.startsWith(`${workspace.year}-`)),
    [certificatesData, workspace.year]);
  const filteredCourses = kindFilter
    ? courses.filter((course) => course.kind === kindFilter)
    : courses;
  const filteredCertificates = useMemo(() => {
    const term = search.trim().toLowerCase();

    return certificates.filter(
      (certificate) => (!kindFilter || certificate.kind === kindFilter) && (!term ||
        certificate.employee_name.toLowerCase().includes(term) ||
        certificate.course_title.toLowerCase().includes(term) ||
        certificate.certificate_number.toLowerCase().includes(term)),
    );
  }, [certificates, search, kindFilter]);
  const certifiedWorkers = new Set(
    certificates.map((certificate) => certificate.employee_id),
  ).size;
  const latestCertificate = certificates[0] ?? null;
  const courseTitles = Array.from(
    new Set(courses.map((course) => course.title)),
  );
  const summary = [
    `${courses.length} curso(s) de inducción/reinducción configurado(s).`,
    `${certificates.length} certificado(s) emitido(s) a ${certifiedWorkers} trabajador(es).`,
    latestCertificate
      ? `Último certificado: ${formatDate(latestCertificate.issued_at)}.`
      : 'Aún no hay certificados emitidos.',
  ].join(' ');

  async function save(complete: boolean) {
    setError(null);
    setNotice(null);
    if (loadingCertificates || loadingCourses || certificatesError || isError) {
      setError('Espera a que se carguen los cursos y certificados antes de guardar.');
      return;
    }
    if (complete && (!certifiedWorkers || workspace.auto_evidence?.status !== 'compliant')) {
      setError(workspace.auto_evidence?.summary ?? 'Revisa la cobertura de certificados vigentes en este año.');
      return;
    }
    if (complete && courses.length === 0) {
      setError('Configura al menos un curso o cuestionario antes de marcar completo.');
      return;
    }
    try {
      await form.saveRecord({
        payload: {
          ...form.payload,
          topics: courseTitles.join(', ') || 'Sin temas configurados',
          workers: certifiedWorkers,
          evaluation: summary,
          induction_date: latestCertificate?.issued_at ?? null,
          matrix_summary: summary,
        },
        status: complete ? 'complete' : 'in_progress',
      });
      setNotice(
        complete
          ? 'Inducción y reinducción guardadas como completas.'
          : 'Avance de inducción guardado.',
      );
    } catch {
      // El hook conserva el mensaje del API.
    }
  }

  return (
    <>
      <StandardRecordMeta
        form={form}
        canEdit={canEdit}
        showSummary={false}
      />

      <section
        className="form-section standard-panel"
        aria-labelledby="standard-122-title"
      >
        <div className="form-section-heading">
          <h3 id="standard-122-title">Inducción y reinducción en SST</h3>
          <p>
            Sube el material en PDF, crea el cuestionario y revisa los
            certificados de los trabajadores que aprobaron. Las listas físicas
            firmadas se cargan como evidencia del estándar.
          </p>
        </div>

        <details className="policy-legal-checklist">
          <summary>Cobertura y oportunidad de la inducción (art. 2.2.4.6.11)</summary>
          <ul className="standard-doc-checklist">
            <li>Inducción antes del inicio de labores para todo trabajador nuevo.</li>
            <li>Cobertura de trabajadores dependientes, contratistas, cooperados, en misión y aprendices.</li>
            <li>Incluye identificación y control de peligros, riesgos y prevención de AT/EL.</li>
            <li>Registro documentado de asistencia, evaluación y certificado.</li>
            <li>Reinducción periódica y revisión anual con COPASST y alta dirección.</li>
          </ul>
        </details>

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
        {form.error && (
          <Alert tone="error" onClose={() => form.setError(null)}>
            {form.error}
          </Alert>
        )}
        {(isError || certificatesError) && (
          <Alert tone="error">
            No se pudieron cargar los cursos o certificados. Revisa el módulo de inducción.
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            Necesitas el permiso sst.manage para configurar cursos y certificados.
          </Alert>
        )}

        <p className="table-secondary">Resumen de {workspace.year}. Los filtros solo afectan las tablas.</p>
        {workspace.auto_evidence && <p>{workspace.auto_evidence.summary}</p>}
        <div className="induction-summary">
          <div>
            <span className="stat-label">Cursos configurados</span>
            <strong>{courses.length}</strong>
          </div>
          <div>
            <span className="stat-label">Certificados emitidos</span>
            <strong>{certificates.length}</strong>
          </div>
          <div>
            <span className="stat-label">Personas con certificado emitido</span>
            <strong>{certifiedWorkers}</strong>
          </div>
          <div>
            <span className="stat-label">Último certificado</span>
            <strong>
              {latestCertificate
                ? formatDate(latestCertificate.issued_at)
                : 'Sin certificados'}
            </strong>
          </div>
        </div>

        <div className="row-actions" style={{ marginBottom: 12 }}>
          <Link to="/app/sst/personas/induccion" className="button button--primary button--small">
            Crear o editar curso y cuestionario
          </Link>
          <span className="table-secondary">
            El trabajador responde desde su usuario. Si no alcanza el porcentaje,
            no se emite certificado y queda pendiente para el cuadro de turno.
          </span>
        </div>

        <div className="form-section-heading">
          <h4>Cursos y material de inducción</h4>
          <p>
            Cada curso tiene material PDF, porcentaje mínimo, vigencia y
            preguntas. El certificado se genera automáticamente al aprobar.
          </p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Curso</th>
                <th>Tipo</th>
                <th>Material</th>
                <th>Mínimo</th>
                <th>Vigencia</th>
                <th>Preguntas</th>
                <th>Certificados</th>
              </tr>
            </thead>
            <tbody>
              {loadingCourses && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    Cargando cursos…
                  </td>
                </tr>
              )}
              {!loadingCourses && filteredCourses.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    Aún no hay cursos configurados para este filtro.
                  </td>
                </tr>
              )}
              {filteredCourses.map((course) => (
                <tr key={course.id}>
                  <td>
                    <div className="table-primary">{course.title}</div>
                    <div className="table-secondary">
                      {course.description ?? 'Sin descripción'}
                    </div>
                  </td>
                  <td>{KIND_LABELS[course.kind]}</td>
                  <td>
                    {course.material_path ? (
                      <OpenFileButton
                        bucket="employee-documents"
                        path={course.material_path}
                        label="Ver PDF"
                      />
                    ) : (
                      <span className="table-secondary">Sin material</span>
                    )}
                  </td>
                  <td>{course.passing_score}%</td>
                  <td>{course.validity_months} meses</td>
                  <td>{course.questions.length}</td>
                  <td>{course.certificates_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="form-section-heading" style={{ marginTop: 18 }}>
          <h4>Certificados de trabajadores aprobados</h4>
          <p>
            Filtra por inducción o reinducción y busca por trabajador, cédula o
            número de certificado. Puedes abrir el PDF del certificado.
          </p>
        </div>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Buscar</span>
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre, cédula o número de certificado"
            />
          </label>
          <label className="field">
            <span>Filtro</span>
            <select
              className="input"
              value={kindFilter}
              onChange={(event) =>
                setKindFilter(event.target.value as InductionKind | '')
              }
            >
              <option value="">Inducción y reinducción</option>
              <option value="induccion">Solo inducción</option>
              <option value="reinduccion">Solo reinducción</option>
            </select>
          </label>
        </div>
        <p className="table-secondary" style={{ marginBottom: 10 }}>
          Incluye nombre, documento, cargo, sede/área y certificado del
          trabajador aprobado. La lista se actualiza automáticamente con los
          cursos y certificados emitidos.
        </p>
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Trabajador</th>
                <th>Curso</th>
                <th>Tipo</th>
                <th>Resultado</th>
                <th>Certificado</th>
                <th>Emitido</th>
                <th>Vence</th>
                <th>PDF</th>
              </tr>
            </thead>
            <tbody>
              {loadingCertificates && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    Cargando certificados…
                  </td>
                </tr>
              )}
              {!loadingCertificates && filteredCertificates.length === 0 && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    No hay certificados con ese criterio.
                  </td>
                </tr>
              )}
              {filteredCertificates.map((certificate) => (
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
                    </div>
                    <div className="table-secondary">
                      {[certificate.site_name, certificate.area_name]
                        .filter(Boolean)
                        .join(' · ') || 'Sin sede/área'}
                    </div>
                  </td>
                  <td>{certificate.course_title}</td>
                  <td>{KIND_LABELS[certificate.kind]}</td>
                  <td>{certificate.score}%</td>
                  <td>{certificate.certificate_number}</td>
                  <td>{formatDate(certificate.issued_at)}</td>
                  <td>{formatDate(certificate.expires_at)}</td>
                  <td>
                    {certificate.file_path ? (
                      <OpenFileButton
                        bucket="employee-documents"
                        path={certificate.file_path}
                        label="Abrir PDF"
                      />
                    ) : (
                      <span className="table-secondary">Sin PDF</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="standard-form-footer">
          <span className="table-secondary">{summary}</span>
          {canEdit && (
            <div className="row-actions">
              <button
                type="button"
                className="button button--ghost"
                disabled={form.saving || loadingCertificates || loadingCourses || isError || certificatesError}
                data-standard-save="primary"
                onClick={() => void save(false)}
              >
                Guardar avance
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={form.saving || loadingCertificates || loadingCourses || isError || certificatesError}
                data-standard-save="complete"
                onClick={() => void save(true)}
              >
                Guardar como completo
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
