import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { formatDateOnly } from '../../lib/format';
import { useGetEmoExamsQuery } from '../api/tenantApi';
import { OpenFileButton } from './OpenFileButton';

const EXAM_TYPES: Record<string, string> = {
  ingreso: 'Ingreso',
  periodica: 'Periódico',
  post_incapacidad: 'Post-incapacidad',
  egreso: 'Egreso',
  reubicacion: 'Reubicación',
};

const CONCEPT_LABELS: Record<string, string> = {
  apto: 'Apto',
  apto_con_restricciones: 'Apto con restricciones',
  no_apto: 'No apto',
  aplazado: 'Aplazado',
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  scheduled: 'Programado',
  performed: 'Realizado',
  pending_result: 'Pendiente de resultado',
  finished: 'Finalizado',
  cancelled: 'Cancelado',
};

const CONCEPT_CLASS: Record<string, string> = {
  apto: 'emo--apto',
  apto_con_restricciones: 'emo--restricciones',
  no_apto: 'emo--no-apto',
  aplazado: 'emo--aplazado',
};

/**
 * Expediente propio del trabajador. El backend fuerza el alcance a su
 * employee_id y solo entrega detalle clínico con sst.medical.self.
 */
export function EmployeeMedicalSection() {
  const context = useAppSelector((state) => state.auth.context);
  const employeeId = context?.employee_id ?? null;
  const canSelf = context?.permissions.includes('sst.medical.self') ?? false;
  const canRead = context?.permissions.includes('sst.medical.read') ?? false;
  const enabled = Boolean(employeeId) && (canSelf || canRead);
  const { data, isLoading, isError } = useGetEmoExamsQuery(
    {
      employee_id: employeeId ?? undefined,
      track_access: 'true',
    },
    { skip: !enabled },
  );

  if (!enabled) return null;
  const exams = data?.items ?? [];

  return (
    <section className="panel" aria-labelledby="my-medical-exams-title">
      <div className="panel-header">
        <div>
          <span className="eyebrow">SST · EMO</span>
          <h2 id="my-medical-exams-title">Mis exámenes médicos</h2>
          <p>
            Solo tú y el responsable de SST pueden ver el detalle clínico.
            Descarga aquí tus informes y recomendaciones.
          </p>
        </div>
        <Link
          to="/app/sst/salud?seccion=emo"
          className="button button--ghost button--small"
        >
          Abrir mi tablero EMO
        </Link>
      </div>

      {isLoading && (
        <p className="table-secondary" style={{ padding: '0 16px 16px' }}>
          Cargando tus exámenes…
        </p>
      )}
      {isError && (
        <p className="alert alert--error" role="alert">
          No se pudieron cargar tus exámenes médicos.
        </p>
      )}
      {!isLoading && !isError && exams.length === 0 && (
        <div className="empty-state">
          <h3>Aún no tienes exámenes registrados</h3>
          <p>
            Cuando la empresa programe o cargue un examen, aparecerá en esta
            sección.
          </p>
        </div>
      )}
      {!isLoading && !isError && exams.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Examen</th>
                <th>Fecha</th>
                <th>Resultado</th>
                <th>Próximo</th>
                <th>Documentos</th>
              </tr>
            </thead>
            <tbody>
              {exams.map((exam) => (
                <tr key={exam.id}>
                  <td>
                    <div className="table-primary">
                      {EXAM_TYPES[exam.exam_type] ?? exam.exam_type}
                    </div>
                    <div className="table-secondary">
                      {exam.provider_name ?? 'IPS sin registrar'}
                    </div>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <div className="table-primary">
                      {formatDateOnly(exam.performed_date) || '—'}
                    </div>
                    <div className="table-secondary">
                      Programado: {formatDateOnly(exam.scheduled_date) || '—'}
                    </div>
                  </td>
                  <td>
                    {exam.concept ? (
                      <span
                        className={`badge ${CONCEPT_CLASS[exam.concept] ?? ''}`}
                      >
                        {CONCEPT_LABELS[exam.concept] ?? exam.concept}
                      </span>
                    ) : (
                      <span className="badge badge--pending">
                        {STATUS_LABELS[exam.status] ?? exam.status}
                      </span>
                    )}
                  </td>
                  <td>{formatDateOnly(exam.next_exam_date) || '—'}</td>
                  <td>
                    <div className="documents-cell">
                      {exam.document_path ? (
                        <OpenFileButton
                          bucket="employee-documents"
                          path={exam.document_path}
                          label="Ver informe"
                        />
                      ) : (
                        <span className="table-secondary">Sin informe</span>
                      )}
                      {exam.recommendations_document_path ? (
                        <OpenFileButton
                          bucket="employee-documents"
                          path={exam.recommendations_document_path}
                          label="Ver recomendaciones"
                        />
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
