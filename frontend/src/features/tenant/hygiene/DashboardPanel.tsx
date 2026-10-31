import { useMemo, useState } from 'react';
import { queryErrorMessage } from '../../../lib/api';
import { Modal } from '../../../components/Modal';
import { Alert } from '../../../components/Alert';
import {
  useAcknowledgeHygieneAlertMutation,
  useCloseHygieneAlertMutation,
  useGetHygieneAlertsQuery,
  useGetHygieneAreasQuery,
  useGetHygieneDashboardQuery,
  type HygieneAlert,
} from '../../api/tenantApi';
import { HygieneLineChart } from './HygieneChart';
import {
  ALERT_STATUS_LABELS,
  FACTOR_LABELS,
  FACTOR_UNITS,
  MONTHS,
  SEVERITY_LABELS,
  formatDate,
  formatNumber,
} from './utils';

interface DashboardPanelProps {
  canManage: boolean;
  enabledFactors: string[];
  radiationEnabled: boolean;
}

function alertStatusClass(status: string): string {
  if (status === 'open') return 'emo--no-apto';
  if (status === 'acknowledged') return 'emo--restricciones';
  return 'badge--active';
}

export function DashboardPanel({
  canManage,
  enabledFactors,
  radiationEnabled,
}: DashboardPanelProps) {
  const currentYear = new Date().getFullYear();
  const [areaFilter, setAreaFilter] = useState('');
  const [yearFilter, setYearFilter] = useState(String(currentYear));
  const [alertStatus, setAlertStatus] = useState('open');
  const [action, setAction] = useState<{
    type: 'acknowledge' | 'close';
    alert: HygieneAlert;
  } | null>(null);
  const [notes, setNotes] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const dashboardArgs = useMemo(
    () => ({
      year: Number(yearFilter),
      area_id: areaFilter || undefined,
    }),
    [yearFilter, areaFilter],
  );
  const { data: dashboard, isError } =
    useGetHygieneDashboardQuery(dashboardArgs);
  const { data: areasData } = useGetHygieneAreasQuery();
  const alertArgs = useMemo(
    () => ({
      status: alertStatus || undefined,
      area_id: areaFilter || undefined,
    }),
    [alertStatus, areaFilter],
  );
  const { data: alertsData } = useGetHygieneAlertsQuery(alertArgs);
  const [acknowledgeAlert, { isLoading: acknowledging }] =
    useAcknowledgeHygieneAlertMutation();
  const [closeAlert, { isLoading: closing }] =
    useCloseHygieneAlertMutation();

  const areas = areasData?.items ?? [];
  const alerts = alertsData?.items ?? [];
  const monthly = dashboard?.monthly ?? [];
  const annual = dashboard?.annual ?? [];
  const dosimetryMonthly = dashboard?.dosimetry_monthly ?? [];
  const dosimetryAnnual = dashboard?.dosimetry_annual ?? [];

  const monthlyValues = (
    factor: string,
    field: 'avg_value' | 'max_value' | 'min_value',
  ) =>
    MONTHS.map((_, index) => {
      const row = monthly.find(
        (item) => item.factor === factor && item.month === index + 1,
      );
      return row ? Number(row[field]) : null;
    });

  const doseMonthlyValues = (field: 'max_msv' | 'total_msv') =>
    MONTHS.map((_, index) => {
      const row = dosimetryMonthly.find((item) => item.month === index + 1);
      return row ? Number(row[field]) : null;
    });

  const yearLabels = useMemo(
    () =>
      [
        ...new Set([
          ...annual.map((item) => item.year),
          ...dosimetryAnnual.map((item) => item.year),
        ]),
      ].sort((a, b) => a - b),
    [annual, dosimetryAnnual],
  );

  const annualFactorValues = (factor: string) =>
    yearLabels.map((year) => {
      const row = annual.find(
        (item) => item.factor === factor && item.year === year,
      );
      return row ? Number(row.avg_value) : null;
    });

  const annualDoseValues = () =>
    yearLabels.map((year) => {
      const row = dosimetryAnnual.find((item) => item.year === year);
      return row ? Number(row.max_annual_msv) : null;
    });

  const totalDose = dosimetryMonthly.reduce(
    (sum, item) => sum + Number(item.total_msv),
    0,
  );
  const hasFactorData = (factor: string) =>
    monthly.some((item) => item.factor === factor);
  const showFactor = (factor: string) =>
    enabledFactors.includes(factor) || hasFactorData(factor);

  function openAction(type: 'acknowledge' | 'close', alert: HygieneAlert) {
    setAction({ type, alert });
    setNotes('');
    setActionError(null);
  }

  async function runAction() {
    if (!action) return;
    setActionError(null);
    try {
      if (action.type === 'acknowledge') {
        await acknowledgeAlert({
          id: action.alert.id,
          corrective_action: notes,
        }).unwrap();
      } else {
        await closeAlert({
          id: action.alert.id,
          resolution_notes: notes,
        }).unwrap();
      }
      setAction(null);
    } catch (err) {
      setActionError(
        queryErrorMessage(err, 'No se pudo actualizar la alerta.'),
      );
    }
  }

  return (
    <div>
      <div className="form-section" style={{ padding: '16px 16px 0' }}>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Área</span>
            <select
              className="input"
              value={areaFilter}
              onChange={(event) => setAreaFilter(event.target.value)}
            >
              <option value="">Todas</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Año del tablero</span>
            <select
              className="input"
              value={yearFilter}
              onChange={(event) => setYearFilter(event.target.value)}
            >
              {[currentYear, currentYear - 1, currentYear - 2].map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="stats-grid" style={{ padding: 16 }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Alertas abiertas</span>
          <strong className="stat-value">{dashboard?.alerts.open ?? 0}</strong>
          <span className="table-secondary">
            {dashboard?.alerts.critical_open ?? 0} críticas
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Áreas caracterizadas</span>
          <strong className="stat-value">
            {dashboard?.areas.characterized ?? 0}
          </strong>
          <span className="table-secondary">
            de {dashboard?.areas.total ?? 0} áreas
          </span>
        </article>
        {radiationEnabled && (
          <article className="stat-card stat-card--module">
            <span className="stat-label">Áreas radiológicas</span>
            <strong className="stat-value">
              {dashboard?.areas.radiation ?? 0}
            </strong>
          </article>
        )}
        {radiationEnabled && (
          <article className="stat-card stat-card--module">
            <span className="stat-label">Dosis registrada en {yearFilter}</span>
            <strong className="stat-value">{formatNumber(totalDose)}</strong>
            <span className="table-secondary">mSv (suma de registros)</span>
          </article>
        )}
      </div>

      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">No se pudo cargar el tablero.</Alert>
        </div>
      )}

      {enabledFactors.length === 0 &&
        !radiationEnabled &&
        monthly.length === 0 &&
        dosimetryMonthly.length === 0 && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="info" title="Sin factores configurados">
            Activa en Configuración de higiene los factores que apliquen a la
            empresa según su matriz de riesgos.
          </Alert>
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 16,
          padding: '0 16px 16px',
        }}
      >
        {showFactor('noise') && (
          <HygieneLineChart
            title="Ruido"
            subtitle={`Promedio y máximo mensual · ${yearFilter}`}
            labels={MONTHS}
            series={[
              {
                label: 'Promedio',
                color: '#60a5fa',
                values: monthlyValues('noise', 'avg_value'),
              },
              {
                label: 'Máximo',
                color: '#fb7185',
                values: monthlyValues('noise', 'max_value'),
              },
            ]}
            unit="dB(A)"
            limits={[
              { value: 85, label: 'Límite 85' },
              { value: 80, label: 'Preventivo 80', color: '#fbbf24' },
            ]}
          />
        )}
        {showFactor('illumination') && (
          <HygieneLineChart
            title="Iluminación"
            subtitle={`Promedio y mínimo mensual · ${yearFilter}`}
            labels={MONTHS}
            series={[
              {
                label: 'Promedio',
                color: '#fbbf24',
                values: monthlyValues('illumination', 'avg_value'),
              },
              {
                label: 'Mínimo',
                color: '#fb7185',
                values: monthlyValues('illumination', 'min_value'),
              },
            ]}
            unit="lux"
            limits={[
              { value: 300, label: 'Mínimo 300' },
              { value: 500, label: 'Preventivo 500', color: '#34d399' },
            ]}
          />
        )}
        {showFactor('temperature') && (
          <HygieneLineChart
            title="Confort térmico"
            subtitle={`Promedio mensual · ${yearFilter}`}
            labels={MONTHS}
            series={[
              {
                label: 'Promedio',
                color: '#c084fc',
                values: monthlyValues('temperature', 'avg_value'),
              },
            ]}
            unit="°C"
            limits={[
              { value: 26, label: 'Máx. 26' },
              { value: 18, label: 'Mín. 18' },
            ]}
          />
        )}
        {showFactor('vibration') && (
          <HygieneLineChart
            title="Vibración"
            subtitle={`Promedio y máximo mensual · ${yearFilter}`}
            labels={MONTHS}
            series={[
              {
                label: 'Promedio',
                color: '#fb923c',
                values: monthlyValues('vibration', 'avg_value'),
              },
              {
                label: 'Máximo',
                color: '#fb7185',
                values: monthlyValues('vibration', 'max_value'),
              },
            ]}
            unit="m/s²"
            limits={[
              { value: 5, label: 'Límite 5' },
              { value: 2.5, label: 'Preventivo 2.5', color: '#fbbf24' },
            ]}
          />
        )}
        {[
          'chemical',
          'ergonomic',
          'biological',
          'psychosocial',
          'non_ionizing',
          'thermal_stress',
        ]
          .filter((factor) => showFactor(factor))
          .map((factor) => (
            <HygieneLineChart
              key={factor}
              title={FACTOR_LABELS[factor] ?? factor}
              subtitle={`Promedio y máximo mensual · ${yearFilter}`}
              labels={MONTHS}
              series={[
                {
                  label: 'Promedio',
                  color: '#38bdf8',
                  values: monthlyValues(factor, 'avg_value'),
                },
                {
                  label: 'Máximo',
                  color: '#fb7185',
                  values: monthlyValues(factor, 'max_value'),
                },
              ]}
              unit={FACTOR_UNITS[factor] ?? ''}
            />
          ))}
        {radiationEnabled && (
          <HygieneLineChart
            title="Dosimetría mensual"
            subtitle={`Dosis máxima por trabajador · ${yearFilter}`}
            labels={MONTHS}
            series={[
              {
                label: 'Dosis máxima',
                color: '#34d399',
                values: doseMonthlyValues('max_msv'),
              },
            ]}
            unit="mSv"
            limits={[
              { value: 1.67, label: 'Límite 1.67' },
              { value: 1, label: 'Preventivo 1.0', color: '#fbbf24' },
            ]}
          />
        )}
        {showFactor('noise') && (
          <HygieneLineChart
            title="Tendencia anual de ruido"
            subtitle="Promedio por año"
            labels={yearLabels.map(String)}
            series={[
              {
                label: 'Promedio anual',
                color: '#60a5fa',
                values: annualFactorValues('noise'),
              },
            ]}
            unit="dB(A)"
            limits={[{ value: 85, label: 'Límite 85' }]}
          />
        )}
        {radiationEnabled && (
          <HygieneLineChart
            title="Dosis anual acumulada"
            subtitle="Máximo acumulado por trabajador"
            labels={yearLabels.map(String)}
            series={[
              {
                label: 'Máximo anual',
                color: '#34d399',
                values: annualDoseValues(),
              },
            ]}
            unit="mSv"
            limits={[{ value: 20, label: 'Límite 20' }]}
          />
        )}
      </div>

      <div className="panel-header" style={{ marginTop: 8 }}>
        <div>
          <h3>Motor de alertas</h3>
          <p>
            Alertas generadas por mediciones o dosimetría que alcanzaron los
            límites. Registra la medida correctiva y el cierre.
          </p>
        </div>
        <label className="field">
          <span>Estado</span>
          <select
            className="input"
            value={alertStatus}
            onChange={(event) => setAlertStatus(event.target.value)}
          >
            <option value="open">Abiertas</option>
            <option value="acknowledged">Atendidas</option>
            <option value="closed">Cerradas</option>
            <option value="">Todas</option>
          </select>
        </label>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Alerta</th>
              <th>Área</th>
              <th>Factor</th>
              <th>Severidad</th>
              <th>Estado</th>
              <th>Fecha</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {alerts.map((alert) => (
              <tr key={alert.id}>
                <td>
                  <div className="table-primary">{alert.title}</div>
                  <div className="table-secondary">
                    {alert.employee_name ? `${alert.employee_name} · ` : ''}
                    {alert.message}
                  </div>
                  {alert.corrective_action && (
                    <div className="table-secondary">
                      Medida: {alert.corrective_action}
                    </div>
                  )}
                </td>
                <td>{alert.area_name ?? '—'}</td>
                <td>{FACTOR_LABELS[alert.factor] ?? alert.factor}</td>
                <td>
                  <span
                    className={`badge ${alert.severity === 'critical' ? 'emo--no-apto' : 'emo--restricciones'}`}
                  >
                    {SEVERITY_LABELS[alert.severity] ?? alert.severity}
                  </span>
                </td>
                <td>
                  <span className={`badge ${alertStatusClass(alert.status)}`}>
                    {ALERT_STATUS_LABELS[alert.status] ?? alert.status}
                  </span>
                </td>
                <td>{formatDate(alert.created_at)}</td>
                <td className="table-actions">
                  {canManage && alert.status !== 'closed' && (
                    <div className="row-actions">
                      {alert.status === 'open' && (
                        <button
                          type="button"
                          className="button button--primary button--small"
                          onClick={() => openAction('acknowledge', alert)}
                        >
                          Atender
                        </button>
                      )}
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => openAction('close', alert)}
                      >
                        Cerrar
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {alerts.length === 0 && (
              <tr>
                <td colSpan={7} className="table-empty">
                  No hay alertas con el filtro seleccionado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(action)}
        title={
          action?.type === 'acknowledge'
            ? 'Atender alerta'
            : 'Cerrar alerta'
        }
        eyebrow={action?.alert.title}
        onClose={() => setAction(null)}
      >
        {action && (
          <div className="form-section">
            {actionError && (
              <Alert tone="error" onClose={() => setActionError(null)}>
                {actionError}
              </Alert>
            )}
            <Alert
              tone={action.alert.severity === 'critical' ? 'error' : 'warning'}
              title="Protocolo recomendado"
            >
              {action.alert.protocol}
            </Alert>
            <div className="detail-list">
              <div>
                <dt>Mensaje</dt>
                <dd>{action.alert.message}</dd>
              </div>
              <div>
                <dt>Valor / límite</dt>
                <dd>
                  {formatNumber(action.alert.measured_value)} /{' '}
                  {formatNumber(action.alert.limit_value)}
                </dd>
              </div>
            </div>
            <label className="field">
              <span>
                {action.type === 'acknowledge'
                  ? 'Medida preventiva o correctiva *'
                  : 'Notas de cierre *'}
              </span>
              <textarea
                className="input textarea"
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Describe la acción implementada y la evidencia de control."
              />
            </label>
            <div className="form-actions">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setAction(null)}
              >
                Volver
              </button>
              <button
                type="button"
                className="button button--primary"
                onClick={() => void runAction()}
                disabled={
                  acknowledging || closing || notes.trim().length < 5
                }
              >
                {acknowledging || closing
                  ? 'Guardando…'
                  : action.type === 'acknowledge'
                    ? 'Registrar medida'
                    : 'Cerrar alerta'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
