import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { queryErrorMessage } from '../../../lib/api';
import { formatDateOnly, formatDateTime } from '../../../lib/format';
import {
  tenantApi,
  useGetTenantUsersQuery,
  type SstStandardEvidence,
} from '../../api/tenantApi';
import { OpenFileButton } from '../OpenFileButton';
import { documentStandardHref } from './documentaryDocumentRows';
type Review = {
  code: string;
  version: number;
  owner: string | null;
  status: 'verified' | 'in_progress' | 'cancelled';
  reviewer: string | null;
  note: string | null;
  decided_at: string | null;
};
type FileRow = SstStandardEvidence & { document_review?: Review | null };
const api = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    reviewDocument: b.mutation<
      { ok: boolean },
      {
        id: string;
        decision: string;
        code?: string;
        owner?: string;
        note?: string;
      }
    >({
      query: ({ id, ...body }) => ({
        url: '/v1/tenant/sst/standard-evidence/' + id + '/review',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstStandards', 'SstSelfAssessment', 'SstEcosystem', 'StandardWorkspace'],
    }),
  }),
});
const statuses = {
  verified: 'Aprobada',
  in_progress: 'En revisión',
  cancelled: 'Devuelta',
  none: 'Sin versionar',
};
const validity = {
  valid: 'Vigente',
  expiring: 'Vence en 30 días o menos',
  expired: 'Vencido',
  none: 'Sin vencimiento',
};
function expiry(f: FileRow) {
  return f.expires_at ? (f.validity ?? 'valid') : 'none';
}
function ReviewForm({ file }: { file: FileRow }) {
  const canList = useAppSelector((s) =>
    s.auth.context?.permissions.includes('membership.read'),
  );
  const users = useGetTenantUsersQuery(undefined, {
    skip: !canList || !!file.document_review,
  });
  const [send, state] = api.useReviewDocumentMutation();
  const [note, setNote] = useState('');
  const [code, setCode] = useState('');
  const [owner, setOwner] = useState('');
  const disabled = state.isLoading || state.isSuccess;
  return (
    <div className="form-grid">
      {!file.document_review ? (
        <>
          <label className="field">
            Código documental
            <input
              className="input"
              placeholder="Ej. SST-POL-01"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={40}
            />
          </label>
          {canList && (
            <label className="field">
              Responsable documental
              <select
                className="input"
                aria-label="Responsable documental"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
              >
                <option value="">Mi cuenta</option>
                {users.data?.items
                  .filter((u) => u.user_id && u.status === 'active')
                  .map((u) => (
                    <option key={u.user_id} value={u.user_id!}>
                      {u.full_name || u.email}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <p>
            Usa el mismo código y estándar para la siguiente versión. El archivo
            se conservará en el historial.
          </p>
          <button
            type="button"
            className="button button--primary"
            disabled={disabled || !/^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(code)}
            onClick={() =>
              void send({
                id: file.id,
                decision: 'submit',
                code,
                owner: owner || undefined,
              })
            }
          >
            Enviar a revisión
          </button>
        </>
      ) : (
        <>
          <label className="field">
            Concepto de revisión
            <textarea
              className="input"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Mínimo 5 caracteres. Omite información clínica."
            />
          </label>
          <div className="row-actions">
            {['approve', 'return'].map((decision) => (
              <button
                type="button"
                className="button button--ghost"
                key={decision}
                disabled={
                  disabled ||
                  note.trim().length < 5 ||
                  (decision === 'approve' && expiry(file) === 'expired')
                }
                onClick={() =>
                  void send({ id: file.id, decision, note: note.trim() })
                }
              >
                {decision === 'approve'
                  ? 'Aprobar versión'
                  : 'Devolver versión'}
              </button>
            ))}
          </div>
        </>
      )}
      {state.isError && (
        <p role="alert">
          {queryErrorMessage(state.error, 'No se guardó el cambio.')}
        </p>
      )}
    </div>
  );
}
export function DocumentRegister({
  files,
  year,
}: {
  files: FileRow[];
  year: number;
}) {
  const ctx = useAppSelector((s) => s.auth.context);
  const manage = ctx?.permissions.includes('sst.manage') && !ctx.read_only;
  const [text, search] = useState('');
  const [state, filter] = useState('');
  const [term, period] = useState('');
  const [valid, limit] = useState('');
  const [active, select] = useState('');
  const [history, setHistory] = useState<{
    standard: string;
    code: string;
  } | null>(null);
  const approved = new Map<string, number>();
  const family = (f: FileRow) =>
    JSON.stringify([f.standard_code, f.document_review?.code]);
  for (const f of files) {
    const r = f.document_review;
    if (r?.status === 'verified')
      approved.set(
        family(f),
        Math.max(approved.get(family(f)) ?? 0, r.version),
      );
  }
  const normalize = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  const latest = (f: FileRow) =>
    f.document_review?.status === 'verified' &&
    approved.get(family(f)) === f.document_review.version;
  const filtered = history
    ? files
        .filter(
          (f) =>
            f.standard_code === history.standard &&
            f.document_review?.code === history.code,
        )
        .sort(
          (a, b) =>
            (b.document_review?.version ?? 0) -
            (a.document_review?.version ?? 0),
        )
    : files.filter((f) => {
        const r = f.document_review;
        return (
          (!term || String(f.year ?? 'none') === term) &&
          (state === 'latest'
            ? latest(f)
            : state === 'historical'
              ? r?.status === 'verified' && !latest(f)
              : !state || state === (r?.status ?? 'none')) &&
          (!valid || expiry(f) === valid) &&
          normalize(
            [
              f.title,
              f.file_name,
              f.standard_code,
              ...(f.related_standard_codes ?? []),
              f.entity_name,
              r?.owner,
              r?.code,
            ].join(' '),
          ).includes(normalize(text))
        );
      });
  return (
    <section aria-label="Registro documental">
      {history ? (
        <div className="row-actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setHistory(null)}
          >
            Volver al registro
          </button>
          <strong role="status">
            Historial de {history.code} · Estándar {history.standard} ·{' '}
            {filtered.length} versiones
          </strong>
        </div>
      ) : (
        <>
          <div className="form-grid form-grid--three">
            <label className="field">
              Buscar documento
              <input
                type="search"
                className="input"
                value={text}
                placeholder="Código, título, responsable o estándar"
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <label className="field">
              Año documental
              <select
                className="input"
                aria-label="Año documental"
                value={term}
                onChange={(e) => period(e.target.value)}
              >
                <option value="">Todos los años</option>
                {[...new Set(files.map((f) => String(f.year ?? 'none')))]
                  .sort()
                  .reverse()
                  .map((y) => (
                    <option key={y} value={y}>
                      {y === 'none' ? 'Sin año' : y}
                    </option>
                  ))}
              </select>
            </label>
            <label className="field">
              Estado documental
              <select
                aria-label="Estado documental"
                className="input"
                value={state}
                onChange={(e) => filter(e.target.value)}
              >
                <option value="">Todos los estados</option>
                <option value="latest">Últimas aprobadas</option>
                <option value="historical">Aprobadas históricas</option>
                {Object.entries(statuses).map(([k, v]) => (
                  <option value={k} key={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Vigencia del PDF
              <select
                aria-label="Vigencia del PDF"
                className="input"
                value={valid}
                onChange={(e) => limit(e.target.value)}
              >
                <option value="">Todas</option>
                {Object.entries(validity).map(([k, v]) => (
                  <option value={k} key={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="row-actions">
            <strong>
              {filtered.length} de {files.length} documentos
            </strong>
            <button
              className="button button--ghost"
              type="button"
              onClick={() => {
                search('');
                period('');
                filter('');
                limit('');
              }}
            >
              Limpiar filtros
            </button>
          </div>
        </>
      )}
      <div className="table-wrap" tabIndex={0}>
        <table
          className="data-table data-table--wide"
          aria-label="Control de versiones"
        >
          <thead>
            <tr>
              {[
                'Documento',
                'Estándares',
                'Firma y vigencia',
                'Responsable',
                'Revisión',
                'Archivo',
              ].map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((f) => {
              const r = f.document_review;
              return (
                <tr key={f.id}>
                  <th scope="row">
                    {f.title}
                    <div>{f.file_name}</div>
                    <small>
                      {f.entity_name} {f.notes}
                    </small>
                    {r && (
                      <div>
                        {history ? (
                          <strong>
                            {r.code} · V{r.version}
                          </strong>
                        ) : (
                          <button
                            className="link-button"
                            type="button"
                            onClick={() =>
                              setHistory({
                                standard: f.standard_code,
                                code: r.code,
                              })
                            }
                          >
                            Historial · {r.code} · V{r.version}
                          </button>
                        )}
                      </div>
                    )}
                  </th>
                  <td>
                    {[
                      ...new Set([
                        f.standard_code,
                        ...(f.related_standard_codes ?? []),
                      ]),
                    ].map((code) => (
                      <div key={code}>
                        <Link
                          to={documentStandardHref(
                            code,
                            f.year ?? year,
                            'evidencias',
                          )}
                        >
                          {code}
                        </Link>
                      </div>
                    ))}
                  </td>
                  <td>
                    {formatDateOnly(f.signed_date)}
                    <div>
                      {validity[expiry(f)]}{' '}
                      {f.expires_at && formatDateOnly(f.expires_at)}
                    </div>
                    {f.retention_until && (
                      <small>
                        Conservar hasta {formatDateOnly(f.retention_until)}
                      </small>
                    )}
                  </td>
                  <td>
                    {r?.owner || 'Sin asignar'}
                    <div className="table-secondary">
                      Carga · {f.uploaded_by_name ?? '—'} ·{' '}
                      {formatDateTime(f.created_at)}
                    </div>
                  </td>
                  <td>
                    <strong>{statuses[r?.status ?? 'none']}</strong>
                    {r?.status === 'verified' && (
                      <div>{latest(f) ? 'Última aprobada' : 'Histórica'}</div>
                    )}
                    {r?.decided_at && (
                      <p>
                        {r.reviewer} · {formatDateTime(r.decided_at)} · {r.note}
                      </p>
                    )}
                    {manage && (!r || r.status === 'in_progress') && (
                      <>
                        <button
                          className="button button--ghost button--small"
                          type="button"
                          onClick={() => select(active === f.id ? '' : f.id)}
                        >
                          {active === f.id
                            ? 'Cerrar'
                            : r
                              ? 'Revisar'
                              : 'Versionar'}
                        </button>
                        {active === f.id && (
                          <ReviewForm key={r?.status ?? 'new'} file={f} />
                        )}
                      </>
                    )}
                  </td>
                  <td>
                    <OpenFileButton
                      bucket="sst-evidence"
                      path={f.file_path}
                      label="Abrir PDF"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!filtered.length && <p>Sin documentos para estos filtros.</p>}
    </section>
  );
}
