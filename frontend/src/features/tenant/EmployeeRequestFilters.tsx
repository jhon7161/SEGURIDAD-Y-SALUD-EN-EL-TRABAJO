import type {
  EmployeeRequestStatus,
  EmployeeRequestType,
} from '../api/tenantApi';
import {
  employeeRequestStatusLabels,
  employeeRequestTypeLabels,
} from './labels';

export type RequestTypeFilter = 'all' | 'absence' | EmployeeRequestType;

const STATUS_OPTIONS: EmployeeRequestStatus[] = [
  'pending',
  'approved',
  'rejected',
  'canceled',
];

const TYPE_OPTIONS: EmployeeRequestType[] = [
  'incapacidad',
  'licencia',
  'permiso',
  'vacaciones',
  'soat',
  'calamidad',
  'otro',
];

interface EmployeeRequestFiltersProps {
  month: string;
  onMonthChange: (value: string) => void;
  type: RequestTypeFilter;
  onTypeChange: (value: RequestTypeFilter) => void;
  status: 'all' | EmployeeRequestStatus;
  onStatusChange: (value: 'all' | EmployeeRequestStatus) => void;
  onPreviousMonth: () => void;
  onCurrentMonth: () => void;
  onAllMonths: () => void;
}

/**
 * Filtros de la bandeja de novedades. El mes actual es el periodo por defecto
 * para no ocultar las novedades recién aprobadas, con accesos rápidos al mes
 * anterior y a todos los meses. El preset "Incapacidades y licencias" agrupa
 * ambos tipos en una sola consulta.
 */
export function EmployeeRequestFilters({
  month,
  onMonthChange,
  type,
  onTypeChange,
  status,
  onStatusChange,
  onPreviousMonth,
  onCurrentMonth,
  onAllMonths,
}: EmployeeRequestFiltersProps) {
  return (
    <div className="toolbar toolbar--filters">
      <div className="field">
        <span>Periodo</span>
        <div className="row-actions">
          <input
            className="input"
            type="month"
            value={month}
            onChange={(event) => onMonthChange(event.target.value)}
            aria-label="Filtrar por mes"
          />
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={onPreviousMonth}
          >
            Mes anterior
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={onCurrentMonth}
          >
            Mes actual
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={onAllMonths}
            aria-pressed={!month}
          >
            Todos
          </button>
        </div>
      </div>

      <label className="field">
        <span>Tipo de novedad</span>
        <select
          className="input select toolbar-select"
          value={type}
          onChange={(event) =>
            onTypeChange(event.target.value as RequestTypeFilter)
          }
          aria-label="Filtrar por tipo"
        >
          <option value="all">Todos los tipos</option>
          <option value="absence">Incapacidades, licencias y casos</option>
          {TYPE_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {employeeRequestTypeLabels[option] ?? option}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Estado</span>
        <select
          className="input select toolbar-select"
          value={status}
          onChange={(event) =>
            onStatusChange(event.target.value as 'all' | EmployeeRequestStatus)
          }
          aria-label="Filtrar por estado"
        >
          <option value="all">Todos los estados</option>
          {STATUS_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {employeeRequestStatusLabels[option] ?? option}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        className="button button--ghost button--small"
        onClick={() => {
          onTypeChange('all');
          onStatusChange('all');
          onAllMonths();
        }}
      >
        Limpiar filtros
      </button>
    </div>
  );
}
