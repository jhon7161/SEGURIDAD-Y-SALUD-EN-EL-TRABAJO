import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/Alert';
import { useGetRecruitmentMetricsQuery } from '../api/tenantApi';

function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatDays(value: number | null) {
  if (value === null || value === undefined) return '—';
  if (value < 1) return '< 1 día';
  return `${value.toLocaleString('es-CO', {
    maximumFractionDigits: 1,
  })} días`;
}

function monthLabel(value: string) {
  const date = new Date(`${value}-01T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    month: 'short',
    year: 'numeric',
  }).format(date);
}

const CURRENT_MONTH = new Date().toISOString().slice(0, 7);

export function TenantRecruitmentMetricsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [month, setMonth] = useState(CURRENT_MONTH);
  const { data, isLoading, isError } = useGetRecruitmentMetricsQuery({
    from: from || undefined,
    to: to || undefined,
    month,
  });

  const summary = data?.summary;
  const funnel = data?.funnel ?? [];
  const byPosition = data?.by_position ?? [];
  const interviews = data?.interviews;
  const recentHires = data?.recent_hires ?? [];
  const monthly = data?.monthly;
  const monthlySeries = data?.monthly_series ?? [];
  const resignationShare =
    monthly && monthly.terminated > 0
      ? Math.round((monthly.resignations / monthly.terminated) * 100)
      : 0;

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">Talento humano · Selección</span>
          <h2>Métricas de selección</h2>
          <p>
            Tiempo de contratación, conversión por etapa, desempeño por cargo,
            indicadores mensuales de ingresos y egresos, y áreas con renuncias.
          </p>
        </div>
        <div className="row-actions">
          <Link
            to="/app/reclutamiento"
            className="button button--ghost button--small"
          >
            Volver a reclutamiento
          </Link>
          <Link
            to="/app/reclutamiento?seccion=entrevistas"
            className="button button--ghost button--small"
          >
            Agenda de entrevistas
          </Link>
          <Link
            to="/app/onboarding"
            className="button button--ghost button--small"
          >
            Onboarding
          </Link>
        </div>
      </div>

      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">
            No se pudieron cargar las métricas de selección. Verifica tus
            permisos de reclutamiento.
          </Alert>
        </div>
      )}

      <div className="stats-grid" style={{ padding: '0 16px 16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Postulaciones</span>
          <strong className="stat-value">{summary?.applications ?? 0}</strong>
          <span className="stat-hint">
            {summary?.active ?? 0} activas · {summary?.rejected ?? 0} rechazadas
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Contratados</span>
          <strong className="stat-value">{summary?.hired ?? 0}</strong>
          <span className="stat-hint">
            {summary?.open_vacancies ?? 0} vacante(s) publicada(s)
          </span>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">Conversión a contratación</span>
          <strong className="stat-value">{summary?.conversion_rate ?? 0}%</strong>
          <span className="stat-hint">Contratados / postulaciones</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Tiempo promedio</span>
          <strong className="stat-value">
            {summary?.avg_time_to_hire_days === null ||
            summary?.avg_time_to_hire_days === undefined
              ? '—'
              : `${summary.avg_time_to_hire_days}d`}
          </strong>
          <span className="stat-hint">
            Mediana {summary?.median_time_to_hire_days ?? '—'} días
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Rango de contratación</span>
          <strong className="stat-value">
            {summary?.min_time_to_hire_days === null ||
            summary?.min_time_to_hire_days === undefined
              ? '—'
              : `${summary.min_time_to_hire_days}–${summary.max_time_to_hire_days}d`}
          </strong>
          <span className="stat-hint">Mínimo y máximo observado</span>
        </article>
      </div>

      <div className="form-section">
        <div className="form-section-heading form-section-heading--row">
          <div>
            <h3>Indicadores del mes</h3>
            <p>
              Postulaciones, selección, contratación y egresos del mes elegido.
              El porcentaje de áreas usa como base las áreas con personal
              vigente en el mes.
            </p>
          </div>
          <label className="field" style={{ minWidth: 180 }}>
            <span>Mes</span>
            <input
              className="input"
              type="month"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
            />
          </label>
        </div>
        <div className="stats-grid" style={{ padding: '0 0 16px' }}>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Postulaciones</span>
            <strong className="stat-value">
              {monthly?.applications ?? 0}
            </strong>
            <span className="stat-hint">Recibidas en el mes</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Seleccionados</span>
            <strong className="stat-value">{monthly?.selected ?? 0}</strong>
            <span className="stat-hint">Pasaron a selección</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Contratados</span>
            <strong className="stat-value">{monthly?.hired ?? 0}</strong>
            <span className="stat-hint">Ingresos del mes</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Egresados</span>
            <strong className="stat-value">{monthly?.terminated ?? 0}</strong>
            <span className="stat-hint">Salidas del mes</span>
          </article>
          <article className="stat-card stat-card--accent">
            <span className="stat-label">Por renuncia</span>
            <strong className="stat-value">
              {monthly?.resignations ?? 0}
            </strong>
            <span className="stat-hint">
              {resignationShare}% de los egresos del mes
            </span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Fin de contrato</span>
            <strong className="stat-value">{monthly?.contract_end ?? 0}</strong>
            <span className="stat-hint">Egresos por terminación</span>
          </article>
          <article className="stat-card stat-card--accent">
            <span className="stat-label">Áreas con renuncia</span>
            <strong className="stat-value">
              {monthly?.resignation_area_pct ?? 0}%
            </strong>
            <span className="stat-hint">
              {monthly?.areas_with_resignations ?? 0} de{' '}
              {monthly?.areas_with_employees ?? 0} áreas con personal
            </span>
          </article>
        </div>
      </div>

      <div className="form-section">
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Desde</span>
            <input
              className="input"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Hasta</span>
            <input
              className="input"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
          <div className="field">
            <span>Periodo</span>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => {
                setFrom('');
                setTo('');
              }}
            >
              Ver todo el histórico
            </button>
          </div>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Conversión por etapa</h3>
          <p>
            Personas que alcanzaron cada etapa y conversión frente a la etapa
            anterior.
          </p>
        </div>
        {isLoading && (
          <p className="table-secondary">Cargando métricas…</p>
        )}
        <div style={{ display: 'grid', gap: 10 }}>
          {funnel.map((step) => (
            <div
              key={step.key}
              style={{
                display: 'grid',
                gridTemplateColumns: '150px 1fr 90px 110px',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <strong>{step.label}</strong>
              <div className="progress-track">
                <span
                  className="progress-fill"
                  style={{ width: `${step.pct_of_total}%` }}
                />
              </div>
              <span>{step.count} personas</span>
              <span className="table-secondary">
                {step.conversion_from_previous}% vs. anterior
              </span>
            </div>
          ))}
          {!isLoading && funnel.length === 0 && (
            <p className="table-secondary">
              No hay postulaciones en el periodo seleccionado.
            </p>
          )}
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Desempeño por cargo</h3>
          <p>
            Volumen de postulaciones, contrataciones y tiempo promedio de
            contratación por cargo.
          </p>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Cargo</th>
                <th>Postulaciones</th>
                <th>Contratados</th>
                <th>Rechazados</th>
                <th>Conversión</th>
                <th>Tiempo promedio</th>
              </tr>
            </thead>
            <tbody>
              {byPosition.map((item) => (
                <tr key={item.position}>
                  <td>{item.position}</td>
                  <td>{item.applications}</td>
                  <td>{item.hired}</td>
                  <td>{item.rejected}</td>
                  <td>{item.conversion_pct}%</td>
                  <td>{formatDays(item.avg_days_to_hire)}</td>
                </tr>
              ))}
              {byPosition.length === 0 && (
                <tr>
                  <td colSpan={6} className="table-empty">
                    Sin datos por cargo para el periodo.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Indicadores mensuales</h3>
          <p>
            Comparativo de los últimos seis meses hasta el mes seleccionado.
          </p>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mes</th>
                <th>Postulaciones</th>
                <th>Seleccionados</th>
                <th>Contratados</th>
                <th>Egresados</th>
                <th>Renuncias</th>
                <th>Fin de contrato</th>
                <th>% áreas con renuncia</th>
              </tr>
            </thead>
            <tbody>
              {monthlySeries.map((item) => (
                <tr key={item.month}>
                  <td>
                    <strong>{monthLabel(item.month)}</strong>
                  </td>
                  <td>{item.applications}</td>
                  <td>{item.selected}</td>
                  <td>{item.hired}</td>
                  <td>{item.terminated}</td>
                  <td>{item.resignations}</td>
                  <td>{item.contract_end}</td>
                  <td>
                    {item.resignation_area_pct}%
                    <div className="table-secondary">
                      {item.areas_with_resignations} de{' '}
                      {item.areas_with_employees} áreas
                    </div>
                  </td>
                </tr>
              ))}
              {monthlySeries.length === 0 && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    Sin datos mensuales.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="form-grid form-grid--three" style={{ padding: '0 16px 16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Entrevistas agendadas</span>
          <strong className="stat-value">{interviews?.scheduled ?? 0}</strong>
          <span className="stat-hint">
            {interviews?.completed ?? 0} realizadas
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Canceladas</span>
          <strong className="stat-value">{interviews?.canceled ?? 0}</strong>
          <span className="stat-hint">Reagendar si sigue activo</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">No asistió</span>
          <strong className="stat-value">{interviews?.no_show ?? 0}</strong>
          <span className="stat-hint">Registrar motivo y seguimiento</span>
        </article>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Contrataciones recientes</h3>
          <p>Últimas personas contratadas y días transcurridos desde su postulación.</p>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Persona</th>
                <th>Cargo / vacante</th>
                <th>Sede</th>
                <th>Postulación</th>
                <th>Contratación</th>
                <th>Días</th>
              </tr>
            </thead>
            <tbody>
              {recentHires.map((hire) => (
                <tr key={hire.application_id}>
                  <td>
                    <div className="table-primary">{hire.full_name}</div>
                  </td>
                  <td>
                    <div>{hire.position_name ?? 'Sin cargo'}</div>
                    <div className="table-secondary">{hire.vacancy_title}</div>
                  </td>
                  <td>{hire.site_name ?? '—'}</td>
                  <td>{formatDate(hire.applied_at)}</td>
                  <td>{formatDate(hire.hired_at)}</td>
                  <td>{formatDays(hire.days_to_hire)}</td>
                </tr>
              ))}
              {recentHires.length === 0 && (
                <tr>
                  <td colSpan={6} className="table-empty">
                    Aún no hay contrataciones registradas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
