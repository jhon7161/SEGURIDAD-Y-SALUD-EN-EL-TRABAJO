import { Link, useParams } from 'react-router-dom';
import { useGetPublicVacanciesQuery } from '../api/tenantApi';

export function TenantPublicVacanciesPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data, isLoading, isError } = useGetPublicVacanciesQuery(slug ?? '', { skip: !slug });

  if (isLoading) return <div className="table-loading">Cargando vacantes…</div>;
  if (isError || !data) return <div className="panel empty-state"><h1>Vacantes no disponibles</h1></div>;

  return (
    <main className="app-shell public-company">
      <section className="panel public-vacancies">
      <header className="panel-header">
        <h1>Vacantes disponibles</h1>
        <Link className="button button--primary" to={`/empresa/${slug}`}>Ir a postulaciones</Link>
      </header>
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Título</th><th>Cierre</th></tr></thead>
          <tbody>
            {(data.items ?? []).map((v: Record<string, unknown>) => (
              <tr key={String(v.id)}><td>{String(v.title)}</td><td>{v.closes_at ? String(v.closes_at).slice(0, 10) : 'Abierta'}</td></tr>
            ))}
            {(data.items ?? []).length === 0 && (
              <tr><td colSpan={2} className="table-empty">No hay vacantes publicadas.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      </section>
    </main>
  );
}
