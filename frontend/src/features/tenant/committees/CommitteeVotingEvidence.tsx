import type { Committee } from '../../api/tenantApi';

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function downloadParticipation(committee: Committee): void {
  const evidence = committee.voting_evidence;
  if (!evidence) return;
  const rows = [
    ['Colaborador', 'Fecha de voto', 'Huella SHA-256'],
    ...evidence.participation.map((item) => [
      item.employee_name,
      new Date(item.voted_at).toLocaleString('es-CO'),
      evidence.integrity_hash ?? '',
    ]),
  ];
  const csv = rows
    .map((row) => row.map((value) => csvCell(value)).join(';'))
    .join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `evidencia-votacion-${committee.short_label}-${committee.year}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function CommitteeVotingEvidence({ committee }: { committee: Committee }) {
  const evidence = committee.voting_evidence;
  if (!evidence) return null;

  return (
    <section className="committee-section">
      <div className="committee-section-heading">
        <div>
          <span className="eyebrow">Evidencia</span>
          <h3>Registro de la votación</h3>
          <p>
            {evidence.votes_cast} voto(s) de {evidence.voter_roll_count}{' '}
            trabajador(es) activo(s) · {evidence.turnout_pct}% de participación.
            El voto es secreto: este registro no muestra por quién votó cada
            persona.
          </p>
        </div>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => downloadParticipation(committee)}
          disabled={evidence.participation.length === 0}
        >
          Descargar evidencia CSV
        </button>
      </div>

      <div className="committee-evidence-hash">
        <span className="stat-label">Huella SHA-256 del registro</span>
        <code>{evidence.integrity_hash ?? 'Sin votos registrados'}</code>
        <p className="committee-help">
          Esta huella se genera al cerrar la votación y queda en el acta de
          escrutinio. Si el registro cambia, la huella deja de coincidir.
        </p>
      </div>

      {evidence.participation.length === 0 ? (
        <div className="empty-state empty-state--compact">
          <h3>Sin votos registrados</h3>
          <p>El acta de escrutinio quedará con participación en 0%.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table committee-evidence-table">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Fecha y hora del voto</th>
              </tr>
            </thead>
            <tbody>
              {evidence.participation.map((item) => (
                <tr key={`${item.employee_id}-${item.voted_at}`}>
                  <td className="table-primary">{item.employee_name}</td>
                  <td>
                    {new Intl.DateTimeFormat('es-CO', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(item.voted_at))}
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
