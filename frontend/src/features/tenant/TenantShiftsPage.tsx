import { confirmAction } from '../../lib/confirm';
import { useEffect, useState } from 'react';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import { EmployeeSettlementDialog } from './EmployeeSettlementDialog';
import {
  useAssignShiftGroupMutation,
  useAssignShiftMutation,
  useAutoAssignShiftGroupsMutation,
  useFillAdministrativeMonthMutation,
  useFillAreaShiftSequencesMutation,
  useFillShiftSequenceMutation,
  useGetAreasQuery,
  useGetEmployeesQuery,
  useGetShiftGridQuery,
  useGetShiftGroupsQuery,
  useGetShiftSettingsQuery,
  useGetShiftsQuery,
  useGetShiftTemplatesQuery,
  usePublishShiftBoardMutation,
  useUpdateShiftGroupMutation,
  useUpdateShiftSettingsMutation,
  type IncapacityRule,
  type ShiftGridCode,
  type ShiftSettings,
  type ShiftTemplate,
} from '../api/tenantApi';

const DEFAULT_SETTINGS: ShiftSettings = {
  smmlv: 1_750_905,
  monthly_hours: 210,
  transport_allowance: 200_000,
  transport_salary_cap_smmlv: 2,
  eps_incapacity_pct: 66.67,
  eps_incapacity_alt_pct: 50,
  arl_pct: 100,
  license_pct: 100,
  employer_first_days: 3,
  employer_first_days_pct: 66.67,
  night_start_time: '19:00',
  night_end_time: '06:00',
  night_surcharge_pct: 35,
  extra_day_pct: 25,
  extra_night_pct: 75,
  sunday_day_pct: 90,
  sunday_night_pct: 125,
  extra_sunday_day_pct: 115,
  extra_sunday_night_pct: 165,
  ensure_minimum_wage: true,
  incapacity_rules: [
    { from_day: 1, to_day: 2, payer: 'Empleador', percentage: 66.67 },
    { from_day: 3, to_day: 90, payer: 'EPS', percentage: 66.67 },
    { from_day: 91, to_day: 180, payer: 'EPS', percentage: 50 },
    { from_day: 181, to_day: 540, payer: 'Fondo de pensiones', percentage: 50 },
    { from_day: 541, to_day: null, payer: 'EPS', percentage: 50 },
  ],
  notes: null,
};

const PAYMENT_RULE_LABELS: Record<string, string> = {
  eps_66: 'EPS 66%',
  eps_50: 'EPS 50%',
  arl_100: 'ARL 100%',
  license_100: 'Licencia 100%',
  license_unpaid: 'Licencia no remunerada',
};

const STATUS_LABELS: Record<string, string> = {
  scheduled: 'Programado',
  worked: 'Trabajado',
  incapacidad: 'Incapacidad',
  soat: 'Caso SOAT',
  licencia: 'Licencia',
  calamidad: 'Calamidad',
  vacaciones: 'Vacaciones',
  permiso: 'Permiso',
  canceled: 'Cancelado',
};

const STATUS_CLASSES: Record<string, string> = {
  scheduled: 'badge badge--self-compliant',
  worked: 'badge badge--self-compliant',
  incapacidad: 'badge badge--self-partial',
  soat: 'badge badge--self-partial',
  licencia: 'badge badge--self-partial',
  calamidad: 'badge badge--self-partial',
  vacaciones: 'badge badge--self-na',
  permiso: 'badge badge--self-na',
  canceled: 'badge badge--self-non-compliant',
};

const GRID_CODE_LABELS: Record<ShiftGridCode, string> = {
  M: 'Mañana',
  T: 'Tarde',
  N: 'Noche',
  ADM: 'Administrativo',
  L: 'Libre',
  A: 'Adicional',
  I: 'Incapacidad',
  LIC: 'Licencia',
  VAC: 'Vacaciones',
  PER: 'Permiso',
};

const GRID_CODE_CLASSES: Record<ShiftGridCode, string> = {
  M: 'shift-grid-cell--morning',
  T: 'shift-grid-cell--afternoon',
  N: 'shift-grid-cell--night',
  ADM: 'shift-grid-cell--admin',
  L: 'shift-grid-cell--free',
  A: 'shift-grid-cell--additional',
  I: 'shift-grid-cell--incapacity',
  LIC: 'shift-grid-cell--leave',
  VAC: 'shift-grid-cell--vacation',
  PER: 'shift-grid-cell--permit',
};

function formatMoney(value: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatTime(value: string) {
  return value.slice(0, 5);
}

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export function TenantShiftsPage() {
  const today = TODAY_ISO;
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [areaId, setAreaId] = useState('');
  const [settlementEmployee, setSettlementEmployee] = useState<{
    id: string;
    name: string;
    month: string;
  } | null>(null);
  const { data: areasData, isLoading: areasLoading } = useGetAreasQuery();
  const areas = areasData?.items ?? [];
  const effectiveAreaId =
    areaId && areas.some((area) => area.id === areaId)
      ? areaId
      : (areas[0]?.id ?? '');
  const areaFilter = effectiveAreaId ? { area_id: effectiveAreaId } : {};
  const { data, isError } = useGetShiftsQuery({ date, ...areaFilter });
  const { data: settingsData } = useGetShiftSettingsQuery();
  const { data: templatesData } = useGetShiftTemplatesQuery();
  const { data: employeesData } = useGetEmployeesQuery({});
  const { data: groupData } = useGetShiftGroupsQuery();
  const { data: gridData } = useGetShiftGridQuery({ month, ...areaFilter });
  const [assignShift, { isLoading }] = useAssignShiftMutation();
  const [updateSettings, { isLoading: savingSettings }] =
    useUpdateShiftSettingsMutation();
  const [autoAssignGroups, { isLoading: assigningGroups }] =
    useAutoAssignShiftGroupsMutation();
  const [assignShiftGroup] = useAssignShiftGroupMutation();
  const [updateShiftGroup, { isLoading: savingSequence }] =
    useUpdateShiftGroupMutation();
  const [fillSequence, { isLoading: fillingSequence }] =
    useFillShiftSequenceMutation();
  const [fillArea, { isLoading: fillingArea }] =
    useFillAreaShiftSequencesMutation();
  const [publishBoard] = usePublishShiftBoardMutation();
  const [fillAdministrative, { isLoading: fillingAdministrative }] =
    useFillAdministrativeMonthMutation();
  const [sequenceOpen, setSequenceOpen] = useState(false);
  const [groupDrafts, setGroupDrafts] = useState<
    Record<string, { sequence: string; startOffset: string }>
  >({});
  const [publishingEmployee, setPublishingEmployee] = useState<string | null>(
    null,
  );
  const [publishingArea, setPublishingArea] = useState(false);

  const [form, setForm] = useState({
    employee_id: '',
    shift_date: today,
    template_id: '',
    start_time: '08:00',
    end_time: '17:00',
    break_minutes: 60,
    shift_kind: 'oficina' as
      'oficina' | 'operativo' | 'especial' | 'administrativo',
    is_holiday: false,
    is_additional: false,
    extra_hours: 0,
    notes: '',
  });
  const [settingsForm, setSettingsForm] =
    useState<ShiftSettings>(DEFAULT_SETTINGS);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (settingsData?.settings) {
      setSettingsForm({
        ...settingsData.settings,
        night_start_time: settingsData.settings.night_start_time.slice(0, 5),
        night_end_time: settingsData.settings.night_end_time.slice(0, 5),
      });
    }
  }, [settingsData]);

  useEffect(() => {
    setForm((current) => ({ ...current, employee_id: '' }));
  }, [effectiveAreaId]);

  const employees = (employeesData?.items ?? []).filter(
    (employee) =>
      (!effectiveAreaId || employee.area_id === effectiveAreaId) &&
      employee.employment_status !== 'terminated' &&
      employee.employment_status !== 'inactive',
  );
  const selectedArea = areas.find((area) => area.id === effectiveAreaId);
  const selectedAreaName = selectedArea?.name ?? 'Sin área';
  const templates = templatesData?.items ?? [];
  const groups = groupData?.items ?? gridData?.groups ?? [];
  const gridRows = gridData?.rows ?? [];
  const gridDays = gridData?.days ?? [];
  const items = data?.items ?? [];
  const absences = data?.absences ?? [];
  const summary = data?.summary;

  function applyTemplate(template: ShiftTemplate) {
    setForm((current) => ({
      ...current,
      template_id: template.id,
      start_time: formatTime(template.start_time),
      end_time: formatTime(template.end_time),
      break_minutes: template.break_minutes,
      shift_kind: template.kind,
      ...(template.kind === 'administrativo'
        ? {
            is_holiday: false,
            is_additional: false,
            extra_hours: 0,
          }
        : {}),
    }));
  }

  function handleTemplateChange(templateId: string) {
    const template = templates.find((item) => item.id === templateId);
    if (template) {
      applyTemplate(template);
    } else {
      setForm((current) => ({ ...current, template_id: templateId }));
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      const result = await assignShift({
        employee_id: form.employee_id,
        shift_date: form.shift_date,
        template_id: form.template_id || null,
        start_time: form.start_time,
        end_time: form.end_time,
        break_minutes: form.break_minutes,
        shift_kind: form.shift_kind,
        is_holiday: form.is_holiday,
        is_additional: form.is_additional,
        extra_hours: form.extra_hours,
        notes: form.notes || null,
      }).unwrap();
      setSuccess(`Turno asignado: ${result.hours} horas.`);
      setForm((current) => ({ ...current, employee_id: '', notes: '' }));
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo asignar el turno.'));
    }
  }

  async function handleAutoAssignGroups() {
    setError(null);
    setSuccess(null);
    try {
      const result = await autoAssignGroups({
        area_id: effectiveAreaId || undefined,
      }).unwrap();
      setSuccess(
        `Se distribuyeron ${result.assigned} colaboradores en ${result.groups} grupos.`,
      );
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudieron distribuir los grupos.'));
    }
  }

  async function handleGroupChange(employeeId: string, groupId: string) {
    if (!groupId) return;
    setError(null);
    setSuccess(null);
    try {
      await assignShiftGroup({
        employee_id: employeeId,
        group_id: groupId,
        rotation_start_date: `${month}-01`,
      }).unwrap();
      const row = gridRows.find((item) => item.employee_id === employeeId);
      if (!row?.shift_ready || row.contract_blocked) {
        setSuccess(
          'Grupo de rotación actualizado. El colaborador aún no está habilitado para programar turnos.',
        );
        return;
      }
      const result = await fillSequence({
        employee_id: employeeId,
        month,
        replace_generated: true,
      }).unwrap();
      setSuccess(
        `Grupo ${result.group} actualizado. Se reprogramó el mes: ${result.created} turnos creados y ${result.replaced} reemplazados.`,
      );
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo asignar el grupo de rotación.'),
      );
    }
  }

  async function handleFillSequence(employeeId: string) {
    setError(null);
    setSuccess(null);
    try {
      const result = await fillSequence({
        employee_id: employeeId,
        month,
        replace_generated: true,
      }).unwrap();
      setSuccess(
        `Secuencia ${result.group}: ${result.created} turnos creados, ${result.replaced} reemplazados y ${result.skipped} días omitidos.`,
      );
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo programar la secuencia del mes.'),
      );
    }
  }

  async function handleFillArea() {
    if (!effectiveAreaId) {
      setError('Selecciona un área para programar la malla completa.');
      return;
    }
    if (
      !(await confirmAction(
        'Se reprogramará la malla del área para el mes seleccionado. Se reemplazarán los turnos generados automáticamente y se conservarán los turnos manuales y las novedades. ¿Continuar?',
      ))
    ) {
      return;
    }
    setError(null);
    setSuccess(null);
    try {
      const result = await fillArea({
        area_id: effectiveAreaId,
        month,
        replace_generated: true,
      }).unwrap();
      setSuccess(
        `Malla del área programada: ${result.employees} colaboradores, ${result.created} turnos creados y ${result.replaced} reemplazados.`,
      );
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo programar la malla del área.'),
      );
    }
  }

  async function handlePublishEmployee(employeeId: string) {
    setError(null);
    setSuccess(null);
    setPublishingEmployee(employeeId);
    try {
      await publishBoard({ month, employee_id: employeeId }).unwrap();
      setSuccess('Cuadro de turnos del colaborador publicado.');
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo publicar el cuadro de turnos.'),
      );
    } finally {
      setPublishingEmployee(null);
    }
  }

  async function handlePublishArea() {
    if (!effectiveAreaId) {
      setError('Selecciona un área para publicar la malla.');
      return;
    }
    setError(null);
    setSuccess(null);
    setPublishingArea(true);
    try {
      await publishBoard({ month, area_id: effectiveAreaId }).unwrap();
      setSuccess('Malla del área publicada para el mes seleccionado.');
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo publicar la malla del área.'),
      );
    } finally {
      setPublishingArea(false);
    }
  }

  function openSequences() {
    setGroupDrafts(
      Object.fromEntries(
        groups.map((group) => [
          group.id,
          {
            sequence: group.sequence,
            startOffset: String(group.start_offset),
          },
        ]),
      ),
    );
    setError(null);
    setSequenceOpen(true);
  }

  async function handleSaveSequences() {
    setError(null);
    setSuccess(null);
    try {
      for (const group of groups) {
        const draft = groupDrafts[group.id];
        if (!draft) continue;
        await updateShiftGroup({
          id: group.id,
          sequence: draft.sequence,
          start_offset: Number(draft.startOffset),
        }).unwrap();
      }
      setSequenceOpen(false);
      setSuccess('Secuencias de rotación actualizadas.');
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudieron guardar las secuencias.'),
      );
    }
  }

  async function handleFillAdministrative(employeeId: string) {
    setError(null);
    setSuccess(null);
    try {
      const result = await fillAdministrative({
        employee_id: employeeId,
        month,
        replace_generated: true,
      }).unwrap();
      setSuccess(
        `Turno administrativo: ${result.created} días creados, ${result.replaced} reemplazados y ${result.skipped} días omitidos (fines de semana, festivos o novedades).`,
      );
    } catch (err) {
      setError(
        queryErrorMessage(
          err,
          'No se pudo programar el turno administrativo del mes.',
        ),
      );
    }
  }

  function updateRule(index: number, patch: Partial<IncapacityRule>) {
    setSettingsForm((current) => ({
      ...current,
      incapacity_rules: current.incapacity_rules.map((rule, ruleIndex) =>
        ruleIndex === index ? { ...rule, ...patch } : rule,
      ),
    }));
  }

  function addRule() {
    setSettingsForm((current) => ({
      ...current,
      incapacity_rules: [
        ...current.incapacity_rules,
        {
          from_day: 1,
          to_day: null,
          payer: 'EPS',
          percentage: 50,
        },
      ],
    }));
  }

  function removeRule(index: number) {
    setSettingsForm((current) => ({
      ...current,
      incapacity_rules: current.incapacity_rules.filter(
        (_, ruleIndex) => ruleIndex !== index,
      ),
    }));
  }

  async function handleSaveSettings(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await updateSettings(settingsForm).unwrap();
      setSuccess('Parámetros de liquidación actualizados.');
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudieron guardar los parámetros.'),
      );
    }
  }

  function updateSetting<K extends keyof ShiftSettings>(
    key: K,
    value: ShiftSettings[K],
  ) {
    setSettingsForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">Nómina · Turnos</span>
          <h2>Cuadro de turnos y liquidación</h2>
          <p>
            Turnos M/T/N/L por área, jornadas de oficina de 6 y 8 horas,
            cobertura nocturna de 12 horas, liquidación con recargos, auxilio de
            transporte y afectación automática por incapacidades o licencias
            aprobadas. Los porcentajes de liquidación aplican a toda la empresa.
          </p>
        </div>
        <div className="panel-filters">
          <label className="field">
            <span>Área del cuadro</span>
            <select
              className="input"
              value={effectiveAreaId}
              onChange={(event) => setAreaId(event.target.value)}
              disabled={areas.length === 0}
            >
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.site_name
                    ? `${area.site_name} · ${area.name}`
                    : area.name}
                </option>
              ))}
              {areas.length === 0 && (
                <option value="">Sin áreas configuradas</option>
              )}
            </select>
          </label>
          <label className="field">
            <span>Fecha del cuadro</span>
            <input
              className="input"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px 16px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}
      {success && (
        <div style={{ padding: '12px 16px' }}>
          <Alert tone="success" onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '12px 16px' }}>
          <Alert tone="error">No se pudieron cargar los turnos.</Alert>
        </div>
      )}
      {!areasLoading && areas.length === 0 && (
        <div style={{ padding: '12px 16px' }}>
          <Alert tone="warning">
            El cuadro de turnos se organiza por área. Crea al menos un área en
            Administración › Sedes y áreas para programar turnos.
          </Alert>
        </div>
      )}

      <div className="stats-grid" style={{ padding: '0 16px 16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Turnos del día</span>
          <strong className="stat-value">{summary?.shifts ?? 0}</strong>
          <span className="stat-hint">
            {summary?.hours ?? 0} horas programadas
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Auxilio de transporte</span>
          <strong className="stat-value">
            {formatMoney(summary?.transport_total ?? 0)}
          </strong>
          <span className="stat-hint">
            Solo turnos que generan desplazamiento
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Liquidación estimada</span>
          <strong className="stat-value">
            {formatMoney(summary?.estimated_total ?? 0)}
          </strong>
          <span className="stat-hint">Salario proporcional + auxilio</span>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">Ausencias aprobadas</span>
          <strong className="stat-value">{summary?.absences ?? 0}</strong>
          <span className="stat-hint">
            Incapacidades, licencias, casos SOAT, calamidad, permisos o
            vacaciones
          </span>
        </article>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3 id="plantillas">Plantillas de jornada</h3>
          <p>
            Usa una plantilla para cargar horario, pausa y horas legales.
            Incluye jornadas de oficina de 6 y 8 horas, cobertura nocturna y
            turno administrativo fijo.
          </p>
        </div>
        <div className="content-grid">
          {templates.map((template) => (
            <div className="standards-action-card" key={template.id}>
              <div>
                <span className="module-chip">{template.code}</span>
                <strong style={{ display: 'block', marginTop: 8 }}>
                  {template.name}
                </strong>
                <span className="table-secondary">
                  {formatTime(template.start_time)}–
                  {formatTime(template.end_time)} · {template.hours} horas ·
                  pausa {template.break_minutes} min
                </span>
                {template.legal_basis && (
                  <p className="field-hint" style={{ marginTop: 6 }}>
                    {template.legal_basis}
                  </p>
                )}
              </div>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => applyTemplate(template)}
              >
                Usar plantilla
              </button>
            </div>
          ))}
          {templates.length === 0 && (
            <p className="table-secondary">No hay plantillas configuradas.</p>
          )}
        </div>
      </div>

      <form className="form-section" onSubmit={handleSubmit}>
        <div className="form-section-heading">
          <h3 id="asignacion">Asignar turno</h3>
          <p>
            Un colaborador con incapacidad o licencia aprobada no puede recibir
            turnos en las fechas cubiertas.
          </p>
        </div>
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Colaborador</span>
            <select
              className="input"
              value={form.employee_id}
              onChange={(event) =>
                setForm({ ...form, employee_id: event.target.value })
              }
              required
            >
              <option value="">Selecciona…</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.first_name} {employee.last_name ?? ''}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Fecha</span>
            <input
              className="input"
              type="date"
              value={form.shift_date}
              onChange={(event) =>
                setForm({ ...form, shift_date: event.target.value })
              }
              required
            />
          </label>
          <label className="field">
            <span>Plantilla</span>
            <select
              className="input"
              value={form.template_id}
              onChange={(event) => handleTemplateChange(event.target.value)}
            >
              <option value="">Turno personalizado</option>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Inicio</span>
            <input
              className="input"
              type="time"
              value={form.start_time}
              onChange={(event) =>
                setForm({
                  ...form,
                  start_time: event.target.value,
                  template_id: '',
                })
              }
              required
            />
          </label>
          <label className="field">
            <span>Fin</span>
            <input
              className="input"
              type="time"
              value={form.end_time}
              onChange={(event) =>
                setForm({
                  ...form,
                  end_time: event.target.value,
                  template_id: '',
                })
              }
              required
            />
          </label>
          <label className="field">
            <span>Pausa (minutos)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={240}
              value={form.break_minutes}
              onChange={(event) =>
                setForm({
                  ...form,
                  break_minutes: Number(event.target.value),
                  template_id: '',
                })
              }
            />
          </label>
          {form.shift_kind !== 'administrativo' && (
            <>
              <label className="field">
                <span>Horas extra (máx. 2)</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={2}
                  step="0.5"
                  value={form.extra_hours}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      extra_hours: Number(event.target.value),
                    })
                  }
                />
              </label>
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={form.is_holiday}
                  onChange={(event) =>
                    setForm({ ...form, is_holiday: event.target.checked })
                  }
                />
                Dominical o festivo
              </label>
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={form.is_additional}
                  onChange={(event) =>
                    setForm({ ...form, is_additional: event.target.checked })
                  }
                />
                Turno adicional
              </label>
            </>
          )}
          {form.shift_kind === 'administrativo' && (
            <>
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={form.is_additional}
                  onChange={(event) =>
                    setForm({ ...form, is_additional: event.target.checked })
                  }
                />
                Turno administrativo adicional (sábado, domingo o festivo)
              </label>
              <p className="field-hint field--span-2">
                El turno normal es fijo de lunes a viernes y no genera recargos.
                El adicional se puede programar sábado, domingo o festivo: el
                sábado se paga como día extra y el domingo o festivo con recargo
                dominical. Se liquida al salario base diario y descuenta los
                días de incapacidad, licencia o permiso.
              </p>
            </>
          )}
          <label className="field field--span-2">
            <span>Notas</span>
            <input
              className="input"
              value={form.notes}
              onChange={(event) =>
                setForm({ ...form, notes: event.target.value })
              }
              placeholder="Opcional"
            />
          </label>
        </div>
        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={isLoading}
          >
            {isLoading ? 'Asignando…' : 'Asignar turno'}
          </button>
        </div>
      </form>

      {absences.length > 0 && (
        <div className="form-section">
          <div className="form-section-heading">
            <h3>Ausencias que afectan el cuadro</h3>
            <p>
              Novedades aprobadas para la fecha seleccionada. El turno no se
              puede asignar mientras la ausencia esté vigente.
            </p>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Colaborador</th>
                  <th>Novedad</th>
                  <th>Periodo</th>
                  <th>Regla de pago</th>
                  <th>%</th>
                </tr>
              </thead>
              <tbody>
                {absences.map((absence) => (
                  <tr key={absence.id}>
                    <td>{absence.employee_name}</td>
                    <td>
                      {STATUS_LABELS[absence.request_type] ??
                        absence.request_type}
                    </td>
                    <td>
                      {absence.start_date}
                      {absence.end_date &&
                      absence.end_date !== absence.start_date
                        ? ` al ${absence.end_date}`
                        : ''}
                    </td>
                    <td>
                      {absence.payment_rule
                        ? (PAYMENT_RULE_LABELS[absence.payment_rule] ??
                          absence.payment_rule)
                        : 'Sin regla'}
                    </td>
                    <td>{absence.payment_percentage ?? '—'}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Turnos del día · {selectedAreaName}</h3>
          <p>
            Liquidación estimada con salario base del contrato activo, horas del
            turno, regla de pago y auxilio de transporte.
          </p>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Turno</th>
                <th>Horario</th>
                <th>Horas</th>
                <th>Estado</th>
                <th>Pago</th>
                <th>Auxilio</th>
                <th>Total estimado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {items.map((shift) => (
                <tr key={shift.id}>
                  <td>
                    <div className="table-primary">{shift.employee_name}</div>
                    {shift.absence_type && (
                      <div className="table-secondary">
                        {shift.absence_type}
                      </div>
                    )}
                  </td>
                  <td>{shift.template_name ?? 'Personalizado'}</td>
                  <td>
                    {formatTime(shift.start_time)}–{formatTime(shift.end_time)}
                    <div className="table-secondary">
                      Pausa {shift.break_minutes} min
                    </div>
                  </td>
                  <td>
                    {shift.hours}
                    <div className="table-secondary">
                      D {shift.day_hours} · N {shift.night_hours}
                      {shift.extra_hours > 0
                        ? ` · Extra ${shift.extra_hours}`
                        : ''}
                    </div>
                  </td>
                  <td>
                    <span
                      className={
                        STATUS_CLASSES[shift.status] ?? 'badge badge--none'
                      }
                    >
                      {STATUS_LABELS[shift.status] ?? shift.status}
                    </span>
                  </td>
                  <td>
                    <div>{shift.payment_percentage}%</div>
                    <div className="table-secondary">
                      {shift.payer}
                      {shift.payment_rule
                        ? ` · ${PAYMENT_RULE_LABELS[shift.payment_rule] ?? shift.payment_rule}`
                        : ''}
                    </div>
                    {shift.minimum_wage_floor_applied && (
                      <div className="table-secondary">Piso SMMLV aplicado</div>
                    )}
                  </td>
                  <td>{formatMoney(shift.transport_allowance)}</td>
                  <td>{formatMoney(shift.estimated_pay)}</td>
                  <td>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() =>
                        setSettlementEmployee({
                          id: shift.employee_id,
                          name: shift.employee_name,
                          month: shift.shift_date.slice(0, 7),
                        })
                      }
                    >
                      Ver liquidación
                    </button>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={9} className="table-empty">
                    Sin turnos para la fecha.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Programación mensual M / T / N / ADM / L · {selectedAreaName}</h3>
          <p>
            Cuadro tipo Excel para cubrir la agenda con cuatro grupos de
            rotación. Un clic programa la secuencia completa del colaborador y
            las incapacidades o licencias aprobadas se pintan automáticamente.
          </p>
        </div>
        <div className="row-actions" style={{ marginBottom: 12 }}>
          <label className="field">
            <span>Mes</span>
            <input
              className="input"
              type="month"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="button button--ghost"
            onClick={handleAutoAssignGroups}
            disabled={assigningGroups}
          >
            {assigningGroups ? 'Distribuyendo…' : 'Distribuir en 4 grupos'}
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={openSequences}
            disabled={groups.length === 0}
          >
            Secuencias
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => void handleFillArea()}
            disabled={fillingArea || !effectiveAreaId}
          >
            {fillingArea ? 'Programando…' : 'Programar mes del área'}
          </button>
          <button
            type="button"
            className="button button--primary"
            onClick={() => void handlePublishArea()}
            disabled={publishingArea || !effectiveAreaId}
          >
            {publishingArea ? 'Publicando…' : 'Publicar malla del área'}
          </button>
          {gridData?.area_published_at && (
            <span className="badge badge--approved">Malla publicada</span>
          )}
        </div>
        <div className="shift-grid-legend">
          {(
            [
              'M',
              'T',
              'N',
              'ADM',
              'L',
              'A',
              'I',
              'LIC',
              'VAC',
              'PER',
            ] as ShiftGridCode[]
          ).map((code) => (
            <span key={code} className="shift-grid-legend-item">
              <span
                className={`shift-grid-legend-swatch ${GRID_CODE_CLASSES[code]}`}
              >
                {code}
              </span>
              {GRID_CODE_LABELS[code]}
            </span>
          ))}
          <span className="shift-grid-legend-note">
            Si hay turno normal y adicional el mismo día se pintan los dos, por
            ejemplo N + A.
          </span>
        </div>
        {gridRows.filter((row) => row.contract_blocked).length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <Alert tone="warning">
              {gridRows.filter((row) => row.contract_blocked).length}{' '}
              colaborador(es) tienen contrato vencido sin corrección. Jurídica
              debe renovar o corregir el contrato para habilitar nuevos turnos.
            </Alert>
          </div>
        )}
        {gridRows.filter((row) => !row.shift_ready).length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <Alert tone="warning">
              {gridRows.filter((row) => !row.shift_ready).length}{' '}
              colaborador(es) aún no están habilitados para turnos. Revisa
              cargo, perfil, afiliaciones ARL/EPS/pensión y cursos vigentes.
            </Alert>
          </div>
        )}
        <div className="table-wrap shift-grid-wrap">
          <table className="data-table shift-grid-table">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Grupo</th>
                {gridDays.map((day) => (
                  <th key={day} title={day}>
                    {day.slice(8, 10)}
                  </th>
                ))}
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {gridRows.map((row) => (
                <tr key={row.employee_id}>
                  <td>
                    <div className="table-primary">{row.employee_name}</div>
                    <div className="table-secondary">
                      {row.position_name ?? 'Sin cargo'} ·{' '}
                      {row.job_profile_name ?? 'Sin perfil'} ·{' '}
                      {row.group_name ?? 'Sin grupo'}
                    </div>
                    {row.shift_ready ? (
                      <div
                        className="table-secondary"
                        style={{ color: '#15803d' }}
                      >
                        Habilitado para turnos
                      </div>
                    ) : (
                      <div style={{ marginTop: 4 }}>
                        <span className="badge badge--pending">
                          No habilitado para turnos
                        </span>
                        <ul
                          className="table-secondary"
                          style={{ margin: '4px 0 0 16px' }}
                        >
                          {row.shift_blockers.slice(0, 4).map((blocker) => (
                            <li key={blocker.code}>{blocker.label}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {row.contract_state === 'bloqueado' && (
                      <div
                        className="table-secondary"
                        style={{ color: '#b11226', fontWeight: 700 }}
                      >
                        Contrato vencido · bloquea turnos
                      </div>
                    )}
                    {row.contract_state === 'vencido_correccion' && (
                      <div
                        className="table-secondary"
                        style={{ color: '#9a6700' }}
                      >
                        Contrato vencido · en corrección
                      </div>
                    )}
                    {row.contract_state === 'proximo_vencer' && (
                      <div
                        className="table-secondary"
                        style={{ color: '#9a6700' }}
                      >
                        Contrato vence en {row.contract_days_remaining} días
                      </div>
                    )}
                  </td>
                  <td>
                    <select
                      className="input"
                      aria-label={`Grupo de rotación de ${row.employee_name}`}
                      value={row.group_id ?? ''}
                      onChange={(event) =>
                        handleGroupChange(row.employee_id, event.target.value)
                      }
                    >
                      <option value="">Sin grupo</option>
                      {groups.map((group) => (
                        <option key={group.id} value={group.id}>
                          {group.code}
                        </option>
                      ))}
                    </select>
                    {row.published_at && (
                      <div style={{ marginTop: 6 }}>
                        <span className="badge badge--approved">Publicado</span>
                      </div>
                    )}
                  </td>
                  {row.cells.map((cell) => {
                    const codes =
                      cell.codes && cell.codes.length > 0
                        ? cell.codes
                        : [cell.code];
                    return (
                      <td
                        key={cell.date}
                        className={`shift-grid-cell${
                          cell.holiday ? ' shift-grid-cell--holiday' : ''
                        }`}
                        title={`${cell.date} · ${codes
                          .map((code) => GRID_CODE_LABELS[code])
                          .join(' + ')}`}
                      >
                        <span className="shift-grid-cell-codes">
                          {codes.map((code) => (
                            <span
                              key={`${cell.date}-${code}`}
                              className={`shift-grid-chip ${GRID_CODE_CLASSES[code]}`}
                            >
                              {code}
                            </span>
                          ))}
                        </span>
                      </td>
                    );
                  })}
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => handleFillSequence(row.employee_id)}
                        disabled={
                          fillingSequence ||
                          !row.group_id ||
                          row.contract_blocked ||
                          !row.shift_ready
                        }
                      >
                        {fillingSequence ? 'Programando…' : 'Programar mes'}
                      </button>
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() =>
                          handleFillAdministrative(row.employee_id)
                        }
                        disabled={
                          fillingAdministrative ||
                          row.contract_blocked ||
                          !row.shift_ready
                        }
                      >
                        {fillingAdministrative
                          ? 'Programando…'
                          : 'Programar administrativo'}
                      </button>
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() =>
                          setSettlementEmployee({
                            id: row.employee_id,
                            name: row.employee_name,
                            month,
                          })
                        }
                      >
                        Ver liquidación
                      </button>
                      <button
                        type="button"
                        className="button button--primary button--small"
                        onClick={() =>
                          void handlePublishEmployee(row.employee_id)
                        }
                        disabled={publishingEmployee === row.employee_id}
                      >
                        {publishingEmployee === row.employee_id
                          ? 'Publicando…'
                          : row.published_at
                            ? 'Republicar'
                            : 'Publicar'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {gridRows.length === 0 && (
                <tr>
                  <td colSpan={gridDays.length + 3} className="table-empty">
                    Sin colaboradores para programar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <form className="form-section" onSubmit={handleSaveSettings}>
        <div className="form-section-heading">
          <h3 id="liquidacion">Parámetros de liquidación</h3>
          <p>
            Valores configurables para toda la empresa. Ajusta el SMMLV, las
            horas mensuales de la jornada legal, el auxilio de transporte y los
            porcentajes de EPS, ARL, licencias y recargos según el año vigente.
            Estos parámetros no cambian por área.
          </p>
        </div>
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>SMMLV</span>
            <input
              className="input"
              type="number"
              min={0}
              step="0.01"
              value={settingsForm.smmlv}
              onChange={(event) =>
                updateSetting('smmlv', Number(event.target.value))
              }
            />
          </label>
          <label className="field">
            <span>Horas mensuales</span>
            <input
              className="input"
              type="number"
              min={1}
              max={300}
              step="0.01"
              value={settingsForm.monthly_hours}
              onChange={(event) =>
                updateSetting('monthly_hours', Number(event.target.value))
              }
            />
            <span className="field-hint">
              210 horas para la jornada de 42 horas semanales de 2026.
            </span>
          </label>
          <label className="field">
            <span>Auxilio de transporte</span>
            <input
              className="input"
              type="number"
              min={0}
              step="0.01"
              value={settingsForm.transport_allowance}
              onChange={(event) =>
                updateSetting('transport_allowance', Number(event.target.value))
              }
            />
          </label>
          <label className="field">
            <span>Tope salarial (SMMLV)</span>
            <input
              className="input"
              type="number"
              min={0}
              step="0.1"
              value={settingsForm.transport_salary_cap_smmlv}
              onChange={(event) =>
                updateSetting(
                  'transport_salary_cap_smmlv',
                  Number(event.target.value),
                )
              }
            />
          </label>
          <label className="field">
            <span>ARL (%)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={settingsForm.arl_pct}
              onChange={(event) =>
                updateSetting('arl_pct', Number(event.target.value))
              }
            />
          </label>
          <label className="field">
            <span>Licencia (%)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={settingsForm.license_pct}
              onChange={(event) =>
                updateSetting('license_pct', Number(event.target.value))
              }
            />
          </label>
          <label className="field">
            <span>Inicio noche</span>
            <input
              className="input"
              type="time"
              value={settingsForm.night_start_time}
              onChange={(event) =>
                updateSetting('night_start_time', event.target.value)
              }
            />
          </label>
          <label className="field">
            <span>Fin noche</span>
            <input
              className="input"
              type="time"
              value={settingsForm.night_end_time}
              onChange={(event) =>
                updateSetting('night_end_time', event.target.value)
              }
            />
          </label>
          <label className="field">
            <span>Recargo nocturno (%)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={200}
              step="0.01"
              value={settingsForm.night_surcharge_pct}
              onChange={(event) =>
                updateSetting('night_surcharge_pct', Number(event.target.value))
              }
            />
          </label>
          <label className="field">
            <span>Hora extra diurna (%)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={200}
              step="0.01"
              value={settingsForm.extra_day_pct}
              onChange={(event) =>
                updateSetting('extra_day_pct', Number(event.target.value))
              }
            />
          </label>
          <label className="field">
            <span>Hora extra nocturna (%)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={200}
              step="0.01"
              value={settingsForm.extra_night_pct}
              onChange={(event) =>
                updateSetting('extra_night_pct', Number(event.target.value))
              }
            />
          </label>
          <label className="field">
            <span>Dominical/festivo diurno (%)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={200}
              step="0.01"
              value={settingsForm.sunday_day_pct}
              onChange={(event) =>
                updateSetting('sunday_day_pct', Number(event.target.value))
              }
            />
          </label>
          <label className="field">
            <span>Dominical/festivo nocturno (%)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={200}
              step="0.01"
              value={settingsForm.sunday_night_pct}
              onChange={(event) =>
                updateSetting('sunday_night_pct', Number(event.target.value))
              }
            />
          </label>
          <label className="field">
            <span>Extra diurna dominical (%)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={200}
              step="0.01"
              value={settingsForm.extra_sunday_day_pct}
              onChange={(event) =>
                updateSetting(
                  'extra_sunday_day_pct',
                  Number(event.target.value),
                )
              }
            />
          </label>
          <label className="field">
            <span>Extra nocturna dominical (%)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={200}
              step="0.01"
              value={settingsForm.extra_sunday_night_pct}
              onChange={(event) =>
                updateSetting(
                  'extra_sunday_night_pct',
                  Number(event.target.value),
                )
              }
            />
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={settingsForm.ensure_minimum_wage}
              onChange={(event) =>
                updateSetting('ensure_minimum_wage', event.target.checked)
              }
            />
            Garantizar piso de salario mínimo en la liquidación
          </label>
        </div>

        <div className="form-section">
          <div className="form-section-heading">
            <h3>Tabla de recargos aplicada</h3>
            <p>
              Factores usados por la liquidación. Los porcentajes se pueden
              ajustar arriba si cambia la ley.
            </p>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Concepto</th>
                  <th>Recargo</th>
                  <th>Factor de pago</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Hora ordinaria diurna</td>
                  <td>0%</td>
                  <td>1,00</td>
                </tr>
                <tr>
                  <td>Recargo nocturno ordinario</td>
                  <td>{settingsForm.night_surcharge_pct}%</td>
                  <td>
                    {(1 + settingsForm.night_surcharge_pct / 100).toFixed(2)}
                  </td>
                </tr>
                <tr>
                  <td>Hora extra diurna</td>
                  <td>{settingsForm.extra_day_pct}%</td>
                  <td>{(1 + settingsForm.extra_day_pct / 100).toFixed(2)}</td>
                </tr>
                <tr>
                  <td>Hora extra nocturna</td>
                  <td>{settingsForm.extra_night_pct}%</td>
                  <td>{(1 + settingsForm.extra_night_pct / 100).toFixed(2)}</td>
                </tr>
                <tr>
                  <td>Recargo dominical/festivo diurno</td>
                  <td>{settingsForm.sunday_day_pct}%</td>
                  <td>{(1 + settingsForm.sunday_day_pct / 100).toFixed(2)}</td>
                </tr>
                <tr>
                  <td>Recargo dominical/festivo nocturno</td>
                  <td>{settingsForm.sunday_night_pct}%</td>
                  <td>
                    {(1 + settingsForm.sunday_night_pct / 100).toFixed(2)}
                  </td>
                </tr>
                <tr>
                  <td>Hora extra diurna dominical/festiva</td>
                  <td>{settingsForm.extra_sunday_day_pct}%</td>
                  <td>
                    {(1 + settingsForm.extra_sunday_day_pct / 100).toFixed(2)}
                  </td>
                </tr>
                <tr>
                  <td>Hora extra nocturna dominical/festiva</td>
                  <td>{settingsForm.extra_sunday_night_pct}%</td>
                  <td>
                    {(1 + settingsForm.extra_sunday_night_pct / 100).toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-heading">
            <h3>Periodos de incapacidad</h3>
            <p>
              Reglas por día de incapacidad. El responsable y el porcentaje se
              aplican automáticamente al cuadro de turnos.
            </p>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Desde día</th>
                  <th>Hasta día</th>
                  <th>Responsable</th>
                  <th>% pago</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {settingsForm.incapacity_rules.map((rule, index) => (
                  <tr key={`${rule.from_day}-${index}`}>
                    <td>
                      <input
                        className="input"
                        type="number"
                        min={1}
                        aria-label={`Día desde del periodo ${index + 1}`}
                        value={rule.from_day}
                        onChange={(event) =>
                          updateRule(index, {
                            from_day: Number(event.target.value),
                          })
                        }
                      />
                    </td>
                    <td>
                      <input
                        className="input"
                        type="number"
                        min={1}
                        aria-label={`Día hasta del periodo ${index + 1}`}
                        value={rule.to_day ?? ''}
                        placeholder="Sin límite"
                        onChange={(event) =>
                          updateRule(index, {
                            to_day: event.target.value
                              ? Number(event.target.value)
                              : null,
                          })
                        }
                      />
                    </td>
                    <td>
                      <select
                        className="input"
                        aria-label={`Responsable del periodo ${index + 1}`}
                        value={rule.payer}
                        onChange={(event) =>
                          updateRule(index, {
                            payer: event.target
                              .value as IncapacityRule['payer'],
                          })
                        }
                      >
                        <option value="Empleador">Empleador</option>
                        <option value="EPS">EPS</option>
                        <option value="Fondo de pensiones">
                          Fondo de pensiones
                        </option>
                        <option value="ARL">ARL</option>
                      </select>
                    </td>
                    <td>
                      <input
                        className="input"
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        aria-label={`Porcentaje de pago del periodo ${index + 1}`}
                        value={rule.percentage}
                        onChange={(event) =>
                          updateRule(index, {
                            percentage: Number(event.target.value),
                          })
                        }
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => removeRule(index)}
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={addRule}
            >
              Agregar periodo
            </button>
          </div>
        </div>

        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={savingSettings}
          >
            {savingSettings ? 'Guardando…' : 'Guardar parámetros'}
          </button>
        </div>
      </form>

      <FullScreenView
        open={sequenceOpen}
        title="Secuencias de rotación"
        eyebrow="Turnos · Grupos A / B / C / D"
        wide
        onClose={() => setSequenceOpen(false)}
      >
        <div className="form-section">
          <p className="form-note">
            Define el patrón de cada grupo. Usa M (mañana), T (tarde), N (noche)
            y L (libre). La secuencia avanza día a día y continúa
            automáticamente en los meses siguientes desde la fecha de inicio de
            cada colaborador.
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Grupo</th>
                  <th>Secuencia</th>
                  <th>Desplazamiento inicial</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <tr key={group.id}>
                    <td>
                      <div className="table-primary">{group.code}</div>
                      <div className="table-secondary">{group.name}</div>
                    </td>
                    <td>
                      <input
                        className="input"
                        value={
                          groupDrafts[group.id]?.sequence ?? group.sequence
                        }
                        onChange={(event) =>
                          setGroupDrafts((current) => ({
                            ...current,
                            [group.id]: {
                              ...(current[group.id] ?? {
                                sequence: group.sequence,
                                startOffset: String(group.start_offset),
                              }),
                              sequence: event.target.value.toUpperCase(),
                              startOffset:
                                current[group.id]?.startOffset ??
                                String(group.start_offset),
                            },
                          }))
                        }
                        placeholder="M,T,N,L"
                      />
                    </td>
                    <td>
                      <input
                        className="input"
                        type="number"
                        min={0}
                        max={20}
                        value={
                          groupDrafts[group.id]?.startOffset ??
                          String(group.start_offset)
                        }
                        onChange={(event) =>
                          setGroupDrafts((current) => ({
                            ...current,
                            [group.id]: {
                              ...(current[group.id] ?? {
                                sequence: group.sequence,
                                startOffset: String(group.start_offset),
                              }),
                              sequence:
                                current[group.id]?.sequence ?? group.sequence,
                              startOffset: event.target.value,
                            },
                          }))
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setSequenceOpen(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="button button--primary"
              onClick={() => void handleSaveSequences()}
              disabled={savingSequence}
            >
              {savingSequence ? 'Guardando…' : 'Guardar secuencias'}
            </button>
          </div>
        </div>
      </FullScreenView>

      <EmployeeSettlementDialog
        open={Boolean(settlementEmployee)}
        employeeId={settlementEmployee?.id ?? ''}
        employeeName={settlementEmployee?.name}
        month={settlementEmployee?.month ?? month}
        areaId={effectiveAreaId || undefined}
        onClose={() => setSettlementEmployee(null)}
      />
    </section>
  );
}
