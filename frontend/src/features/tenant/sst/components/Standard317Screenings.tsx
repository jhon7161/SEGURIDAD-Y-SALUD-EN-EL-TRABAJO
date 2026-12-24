import { confirmAction } from '../../../../lib/confirm';
import { useMemo, useRef, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { formatDateOnly } from '../../../../lib/format';
import {
  EmployeeSearchPicker,
  type EmployeeOption,
} from '../EmployeeSearchPicker';
import { newMatrixRowId } from '../matrices/matrixUtils';
import type { StandardMatrixExtraContext } from '../StandardMatrixRecord';

type Tone = 'ok' | 'warn' | 'danger' | 'info';

interface HealthScreening {
  id: string;
  employee_id: string;
  employee_name: string;
  document_number: string;
  position_name: string | null;
  area_name: string | null;
  site_name: string | null;
  screening_date: string;
  weight_kg: number | null;
  height_cm: number | null;
  bmi: number | null;
  systolic: number | null;
  diastolic: number | null;
  glucose: number | null;
  notes: string;
  created_at: string;
  updated_at: string | null;
}

interface ScreeningDraft {
  employee: EmployeeOption | null;
  screening_date: string;
  weight_kg: string;
  height_cm: string;
  systolic: string;
  diastolic: string;
  glucose: string;
  notes: string;
}

interface ChartSeries {
  key: string;
  label: string;
  color: string;
}

interface ChartDatum {
  key: string;
  label: string;
  title: string;
  values: Record<string, number | null>;
}

interface ChartBand {
  from: number;
  to: number;
  color: string;
}

interface ChartReference {
  value: number;
  label: string;
}

interface BarChartProps {
  title: string;
  subtitle: string;
  unit: string;
  series: ChartSeries[];
  data: ChartDatum[];
  max: number;
  bands?: ChartBand[];
  references?: ChartReference[];
  referenceLabel?: string;
  emptyMessage: string;
}

const TONE_BADGE: Record<Tone, string> = {
  ok: 'badge--self-compliant',
  warn: 'badge--self-partial',
  danger: 'badge--self-non-compliant',
  info: 'badge--self-na',
};

const TONE_CHART_COLORS: Record<Tone, string> = {
  ok: '#34d399',
  warn: '#fbbf24',
  danger: '#fb7185',
  info: '#60a5fa',
};

const numberFormatter = new Intl.NumberFormat('es-CO', {
  maximumFractionDigits: 1,
});

function todayInputValue(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function emptyDraft(): ScreeningDraft {
  return {
    employee: null,
    screening_date: todayInputValue(),
    weight_kg: '',
    height_cm: '',
    systolic: '',
    diastolic: '',
    glucose: '',
    notes: '',
  };
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function calculateBmi(
  weightKg: number | null,
  heightCm: number | null,
): number | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return null;
  const heightMeters = heightCm / 100;
  return Math.round((weightKg / (heightMeters * heightMeters)) * 10) / 10;
}

function readScreenings(
  payload: Record<string, unknown>,
): HealthScreening[] {
  const stored = Array.isArray(payload.screenings) ? payload.screenings : [];
  return stored
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object',
    )
    .map((item) => {
      const weight = toNumber(item.weight_kg);
      const height = toNumber(item.height_cm);
      return {
        id: toText(item.id),
        employee_id: toText(item.employee_id),
        employee_name: toText(item.employee_name),
        document_number: toText(item.document_number),
        position_name: toText(item.position_name) || null,
        area_name: toText(item.area_name) || null,
        site_name: toText(item.site_name) || null,
        screening_date: toText(item.screening_date),
        weight_kg: weight,
        height_cm: height,
        bmi: toNumber(item.bmi) ?? calculateBmi(weight, height),
        systolic: toNumber(item.systolic),
        diastolic: toNumber(item.diastolic),
        glucose: toNumber(item.glucose),
        notes: toText(item.notes),
        created_at: toText(item.created_at),
        updated_at: toText(item.updated_at) || null,
      };
    })
    .filter(
      (item) =>
        item.id &&
        item.employee_id &&
        item.employee_name &&
        item.screening_date,
    )
    .sort((a, b) => b.screening_date.localeCompare(a.screening_date));
}

function bmiTone(bmi: number | null): Tone {
  if (bmi === null) return 'info';
  if (bmi < 18.5) return 'info';
  if (bmi < 25) return 'ok';
  if (bmi < 30) return 'warn';
  return 'danger';
}

function bmiLabel(bmi: number | null): string {
  if (bmi === null) return 'Sin dato';
  if (bmi < 18.5) return 'Bajo peso';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Sobrepeso';
  return 'Obesidad';
}

function bloodPressureTone(
  systolic: number | null,
  diastolic: number | null,
): Tone {
  if (systolic === null || diastolic === null) return 'info';
  if (systolic >= 140 || diastolic >= 90) return 'danger';
  if (systolic >= 120 || diastolic >= 80) return 'warn';
  return 'ok';
}

function bloodPressureLabel(
  systolic: number | null,
  diastolic: number | null,
): string {
  if (systolic === null || diastolic === null) return 'Sin dato';
  if (systolic >= 140 || diastolic >= 90) return 'Alta';
  if (systolic >= 120 || diastolic >= 80) return 'Elevada';
  return 'Normal';
}

function glucoseTone(glucose: number | null): Tone {
  if (glucose === null) return 'info';
  if (glucose >= 126) return 'danger';
  if (glucose >= 100) return 'warn';
  return 'ok';
}

function glucoseLabel(glucose: number | null): string {
  if (glucose === null) return 'Sin dato';
  if (glucose >= 126) return 'Alterada';
  if (glucose >= 100) return 'Prediabetes';
  return 'Normal';
}

type RiskFilter = 'all' | 'critical' | 'warning' | 'normal';
type MetricFilter = 'all' | 'bmi' | 'pressure' | 'glucose';

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function worstTone(tones: Tone[]): Tone | null {
  if (tones.length === 0) return null;
  if (tones.includes('danger')) return 'danger';
  if (tones.includes('warn')) return 'warn';
  if (tones.includes('ok')) return 'ok';
  return 'info';
}

function metricTone(
  item: HealthScreening,
  metric: MetricFilter,
): Tone | null {
  if (metric === 'bmi') {
    return item.bmi === null ? null : bmiTone(item.bmi);
  }
  if (metric === 'pressure') {
    return item.systolic === null || item.diastolic === null
      ? null
      : bloodPressureTone(item.systolic, item.diastolic);
  }
  if (metric === 'glucose') {
    return item.glucose === null ? null : glucoseTone(item.glucose);
  }
  const tones: Tone[] = [];
  if (item.bmi !== null) tones.push(bmiTone(item.bmi));
  if (item.systolic !== null && item.diastolic !== null) {
    tones.push(bloodPressureTone(item.systolic, item.diastolic));
  }
  if (item.glucose !== null) tones.push(glucoseTone(item.glucose));
  return worstTone(tones);
}

function matchesScreeningFilters(
  item: HealthScreening,
  riskFilter: RiskFilter,
  metricFilter: MetricFilter,
  search: string,
): boolean {
  const text = normalizeSearchText(search.trim());
  if (text) {
    const haystack = normalizeSearchText(
      [
        item.employee_name,
        item.document_number,
        item.position_name ?? '',
        item.area_name ?? '',
        item.site_name ?? '',
        item.notes,
      ].join(' '),
    );
    if (!haystack.includes(text)) return false;
  }

  if (riskFilter === 'all' && metricFilter === 'all') return true;
  const tone = metricTone(item, metricFilter);
  if (tone === null) return false;
  if (riskFilter === 'all') return true;
  if (riskFilter === 'critical') return tone === 'danger';
  if (riskFilter === 'warning') return tone === 'warn';
  return tone === 'ok';
}

function employeeShortName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length > 2 ? `${parts[0]} ${parts[1]}` : name;
}

function truncate(value: string, maxLength: number): string {
  return value.length > maxLength
    ? `${value.slice(0, maxLength - 1)}…`
    : value;
}

function BarChart({
  title,
  subtitle,
  unit,
  series,
  data,
  max,
  bands = [],
  references = [],
  referenceLabel,
  emptyMessage,
}: BarChartProps) {
  if (data.length === 0) {
    return (
      <figure className="screening-chart">
        <figcaption>
          <div>
            <strong>{title}</strong>
            <span>{subtitle}</span>
          </div>
          <span className="screening-chart__unit">{unit}</span>
        </figcaption>
        <p className="table-secondary">{emptyMessage}</p>
      </figure>
    );
  }

  const width = Math.max(
    420,
    data.length * (series.length * 24 + 34) + 64,
  );
  const height = 220;
  const padding = { top: 18, right: 14, bottom: 52, left: 44 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const groupWidth = plotWidth / Math.max(data.length, 1);
  const barWidth = Math.min(
    24,
    Math.max(8, (groupWidth - 16) / Math.max(series.length, 1)),
  );
  const values = data.flatMap((datum) =>
    series
      .map((item) => datum.values[item.key])
      .filter((value): value is number => value !== null && value !== undefined),
  );
  const scaleMax = Math.max(
    max,
    Math.ceil(Math.max(...values, 0) / 10) * 10,
  );
  const y = (value: number) =>
    padding.top +
    plotHeight -
    (Math.max(0, Math.min(scaleMax, value)) / scaleMax) * plotHeight;
  const ticks = [0, scaleMax / 2, scaleMax];

  const ariaLabel = `${title}. ${data
    .map(
      (datum) =>
        `${datum.label}: ${series
          .map((item) => {
            const value = datum.values[item.key];
            return `${item.label} ${
              value === null || value === undefined
                ? 'sin dato'
                : numberFormatter.format(value)
            }`;
          })
          .join(', ')}`,
    )
    .join('; ')}`;

  return (
    <figure className="screening-chart">
      <figcaption>
        <div>
          <strong>{title}</strong>
          <span>{subtitle}</span>
        </div>
        <span className="screening-chart__unit">{unit}</span>
      </figcaption>
      <div className="screening-chart__plot">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={ariaLabel}
          style={{ minWidth: `${width}px` }}
        >
          {bands.map((band) => (
            <rect
              key={`${band.from}-${band.to}`}
              x={padding.left}
              y={y(band.to)}
              width={plotWidth}
              height={Math.max(0, y(band.from) - y(band.to))}
              fill={band.color}
              opacity={0.1}
            />
          ))}
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="currentColor"
                strokeOpacity={0.12}
              />
              <text
                x={padding.left - 8}
                y={y(tick) + 4}
                textAnchor="end"
                fontSize="10"
                fill="currentColor"
                opacity={0.65}
              >
                {numberFormatter.format(tick)}
              </text>
            </g>
          ))}
          {references.map((reference) => (
            <g key={reference.value}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={y(reference.value)}
                y2={y(reference.value)}
                stroke="#fb7185"
                strokeDasharray="4 4"
                strokeOpacity={0.7}
              />
              <text
                x={width - padding.right - 2}
                y={y(reference.value) - 4}
                textAnchor="end"
                fontSize="9"
                fill="#fb7185"
              >
                {reference.label}
              </text>
            </g>
          ))}
          {data.map((datum, dataIndex) => {
            const groupCenter =
              padding.left + dataIndex * groupWidth + groupWidth / 2;
            const groupBarsWidth = series.length * barWidth;
            return (
              <g key={datum.key}>
                {series.map((item, seriesIndex) => {
                  const value = datum.values[item.key];
                  if (value === null || value === undefined) return null;
                  const barX =
                    groupCenter -
                    groupBarsWidth / 2 +
                    seriesIndex * barWidth;
                  const barY = y(value);
                  return (
                    <rect
                      key={item.key}
                      x={barX}
                      y={barY}
                      width={Math.max(4, barWidth - 2)}
                      height={Math.max(1, padding.top + plotHeight - barY)}
                      rx={3}
                      fill={item.color}
                    >
                      <title>
                        {`${datum.title}: ${item.label} ${numberFormatter.format(value)} ${unit}`}
                      </title>
                    </rect>
                  );
                })}
                <text
                  x={groupCenter}
                  y={height - padding.bottom + 18}
                  textAnchor="middle"
                  fontSize="10"
                  fill="currentColor"
                  opacity={0.75}
                >
                  {truncate(datum.label, 15)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="screening-chart__legend">
        {series.map((item) => (
          <span key={item.key}>
            <i style={{ background: item.color }} />
            {item.label}
          </span>
        ))}
      </div>
      {referenceLabel && (
        <p className="screening-chart__reference">{referenceLabel}</p>
      )}
    </figure>
  );
}

export function Standard317Screenings({
  context,
}: {
  context: StandardMatrixExtraContext;
}) {
  const { form, canEdit, saveMatrix } = context;
  const screenings = useMemo(
    () => readScreenings(form.payload),
    [form.payload],
  );
  const [draft, setDraft] = useState<ScreeningDraft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('all');
  const [metricFilter, setMetricFilter] = useState<MetricFilter>('all');
  const [search, setSearch] = useState('');
  const formRef = useRef<HTMLDivElement>(null);

  const latestByEmployee = useMemo(() => {
    const latest = new Map<string, HealthScreening>();
    for (const item of screenings) {
      const current = latest.get(item.employee_id);
      if (!current || item.screening_date > current.screening_date) {
        latest.set(item.employee_id, item);
      }
    }
    return [...latest.values()].sort((a, b) =>
      a.employee_name.localeCompare(b.employee_name, 'es'),
    );
  }, [screenings]);

  const filteredScreenings = useMemo(
    () =>
      screenings.filter((item) =>
        matchesScreeningFilters(item, riskFilter, metricFilter, search),
      ),
    [screenings, riskFilter, metricFilter, search],
  );

  const filteredLatestByEmployee = useMemo(
    () =>
      latestByEmployee.filter((item) =>
        matchesScreeningFilters(item, riskFilter, metricFilter, search),
      ),
    [latestByEmployee, riskFilter, metricFilter, search],
  );

  const criticalCount = useMemo(
    () =>
      filteredScreenings.filter(
        (item) => metricTone(item, metricFilter) === 'danger',
      ).length,
    [filteredScreenings, metricFilter],
  );

  const stats = useMemo(() => {
    const bmis = filteredLatestByEmployee
      .map((item) => item.bmi)
      .filter((value): value is number => value !== null);
    return {
      total: screenings.length,
      people: latestByEmployee.length,
      filteredPeople: filteredLatestByEmployee.length,
      averageBmi:
        bmis.length > 0
          ? bmis.reduce((total, value) => total + value, 0) / bmis.length
          : null,
      highBloodPressure: filteredLatestByEmployee.filter(
        (item) =>
          bloodPressureTone(item.systolic, item.diastolic) === 'danger',
      ).length,
      alteredGlucose: filteredLatestByEmployee.filter(
        (item) => item.glucose !== null && item.glucose >= 100,
      ).length,
    };
  }, [filteredLatestByEmployee, latestByEmployee.length, screenings.length]);

  const bmiData = filteredLatestByEmployee
    .filter((item) => item.bmi !== null)
    .map((item) => ({
      key: item.id,
      label: employeeShortName(item.employee_name),
      title: `${item.employee_name} · ${formatDateOnly(item.screening_date)}`,
      values: { bmi: item.bmi },
    }));
  const bmiMax = Math.max(
    35,
    Math.ceil(
      Math.max(...bmiData.map((item) => item.values.bmi ?? 0), 0) / 5,
    ) * 5,
  );

  const pressureData = filteredLatestByEmployee
    .filter((item) => item.systolic !== null && item.diastolic !== null)
    .map((item) => ({
      key: item.id,
      label: employeeShortName(item.employee_name),
      title: `${item.employee_name} · ${formatDateOnly(item.screening_date)}`,
      values: { systolic: item.systolic, diastolic: item.diastolic },
    }));
  const pressureMax = Math.max(
    160,
    Math.ceil(
      Math.max(
        ...pressureData.flatMap((item) => [
          item.values.systolic ?? 0,
          item.values.diastolic ?? 0,
        ]),
        0,
      ) / 20,
    ) * 20,
  );

  const glucoseData = filteredLatestByEmployee
    .filter((item) => item.glucose !== null)
    .map((item) => ({
      key: item.id,
      label: employeeShortName(item.employee_name),
      title: `${item.employee_name} · ${formatDateOnly(item.screening_date)}`,
      values: { glucose: item.glucose },
    }));
  const glucoseMax = Math.max(
    140,
    Math.ceil(
      Math.max(...glucoseData.map((item) => item.values.glucose ?? 0), 0) /
        20,
    ) * 20,
  );

  const draftBmi = calculateBmi(
    toNumber(draft.weight_kg),
    toNumber(draft.height_cm),
  );

  async function persist(next: HealthScreening[]): Promise<boolean> {
    if (!canEdit) return false;
    setSaving(true);
    try {
      const sorted = [...next].sort(
        (a, b) =>
          b.screening_date.localeCompare(a.screening_date) ||
          b.created_at.localeCompare(a.created_at),
      );
      const saved = await saveMatrix(
        false,
        { screenings: sorted },
        null,
      );
      if (saved) {
        form.setField('screenings', sorted);
      }
      return saved;
    } finally {
      setSaving(false);
    }
  }

  async function handleSave() {
    setError(null);
    setNotice(null);
    const employee = draft.employee;
    if (!employee) {
      setError('Selecciona el colaborador al que se le realizó el tamizaje.');
      return;
    }
    if (!draft.screening_date) {
      setError('Registra la fecha del tamizaje.');
      return;
    }
    const weight = toNumber(draft.weight_kg);
    const height = toNumber(draft.height_cm);
    if (weight === null || weight <= 0 || weight > 400) {
      setError('Registra un peso válido en kilogramos.');
      return;
    }
    if (height === null || height < 50 || height > 250) {
      setError('Registra una talla válida en centímetros.');
      return;
    }
    const bmi = calculateBmi(weight, height);
    if (bmi === null) {
      setError('No se pudo calcular el IMC con el peso y la talla.');
      return;
    }
    const systolic = toNumber(draft.systolic);
    const diastolic = toNumber(draft.diastolic);
    if ((systolic === null) !== (diastolic === null)) {
      setError(
        'Registra la tensión sistólica y la diastólica, o deja ambas vacías.',
      );
      return;
    }
    if (systolic !== null && (systolic < 50 || systolic > 300)) {
      setError('La tensión sistólica debe estar entre 50 y 300 mmHg.');
      return;
    }
    if (diastolic !== null && (diastolic < 30 || diastolic > 200)) {
      setError('La tensión diastólica debe estar entre 30 y 200 mmHg.');
      return;
    }
    if (
      systolic !== null &&
      diastolic !== null &&
      systolic <= diastolic
    ) {
      setError('La tensión sistólica debe ser mayor que la diastólica.');
      return;
    }
    const glucose = toNumber(draft.glucose);
    if (glucose !== null && (glucose < 20 || glucose > 800)) {
      setError('La glucometría debe estar entre 20 y 800 mg/dL.');
      return;
    }

    const existing = editingId
      ? screenings.find((item) => item.id === editingId)
      : undefined;
    const now = new Date().toISOString();
    const item: HealthScreening = {
      id: existing?.id ?? newMatrixRowId(),
      employee_id: employee.id,
      employee_name: employee.full_name,
      document_number: employee.document_number,
      position_name: employee.position_name,
      area_name: employee.area_name,
      site_name: employee.site_name,
      screening_date: draft.screening_date,
      weight_kg: weight,
      height_cm: height,
      bmi,
      systolic,
      diastolic,
      glucose,
      notes: draft.notes.trim(),
      created_at: existing?.created_at ?? now,
      updated_at: existing ? now : null,
    };
    const next = existing
      ? screenings.map((current) => (current.id === existing.id ? item : current))
      : [item, ...screenings];
    const saved = await persist(next);
    if (!saved) return;
    setNotice(
      existing
        ? 'Tamizaje actualizado. Los gráficos y el historial se actualizaron.'
        : 'Tamizaje guardado. Los gráficos y el historial se actualizaron.',
    );
    setDraft(emptyDraft());
    setEditingId(null);
  }

  async function handleDelete(item: HealthScreening) {
    if (
      !await confirmAction(
        `¿Eliminar el tamizaje de ${item.employee_name} del ${formatDateOnly(item.screening_date)}? Los demás registros no se modifican.`,
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    const saved = await persist(
      screenings.filter((current) => current.id !== item.id),
    );
    if (!saved) return;
    setNotice('Tamizaje eliminado. Los demás registros se conservaron.');
    if (editingId === item.id) {
      setEditingId(null);
      setDraft(emptyDraft());
    }
  }

  function startEdit(item: HealthScreening) {
    setDraft({
      employee: {
        id: item.employee_id,
        full_name: item.employee_name,
        document_number: item.document_number,
        position_id: null,
        position_name: item.position_name,
        area_id: null,
        area_name: item.area_name,
        site_name: item.site_name,
      },
      screening_date: item.screening_date,
      weight_kg: item.weight_kg?.toString() ?? '',
      height_cm: item.height_cm?.toString() ?? '',
      systolic: item.systolic?.toString() ?? '',
      diastolic: item.diastolic?.toString() ?? '',
      glucose: item.glucose?.toString() ?? '',
      notes: item.notes,
    });
    setEditingId(item.id);
    setError(null);
    setNotice(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function cancelEdit() {
    setEditingId(null);
    setDraft(emptyDraft());
    setError(null);
  }

  return (
    <section
      className="screening-panel"
      aria-labelledby="standard-317-screenings-title"
      ref={formRef}
    >
      <div className="form-section-heading">
        <h3 id="standard-317-screenings-title">Tamizajes de salud</h3>
        <p>
          Registra peso, talla, tensión arterial y glucometría al personal. Los
          gráficos muestran el último tamizaje de cada colaborador y se
          actualizan al guardar.
        </p>
      </div>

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

      <div className="screening-summary">
        <div>
          <span className="stat-label">Tamizajes registrados</span>
          <strong>{filteredScreenings.length}</strong>
          {filteredScreenings.length !== stats.total && (
            <span className="table-secondary">de {stats.total}</span>
          )}
        </div>
        <div>
          <span className="stat-label">Colaboradores tamizados</span>
          <strong>{stats.filteredPeople}</strong>
          {stats.filteredPeople !== stats.people && (
            <span className="table-secondary">de {stats.people}</span>
          )}
        </div>
        <div>
          <span className="stat-label">IMC promedio</span>
          <strong>
            {stats.averageBmi === null
              ? '—'
              : numberFormatter.format(stats.averageBmi)}
          </strong>
        </div>
        <div>
          <span className="stat-label">Tensión alta</span>
          <strong>{stats.highBloodPressure}</strong>
        </div>
        <div>
          <span className="stat-label">Glucometría alterada</span>
          <strong>{stats.alteredGlucose}</strong>
        </div>
      </div>

      {canEdit && (
        <div className="screening-form">
          <EmployeeSearchPicker
            selected={draft.employee}
            onSelect={(employee) =>
              setDraft((current) => ({ ...current, employee }))
            }
            disabled={saving}
            label="Colaborador del tamizaje"
          />
          <div className="form-grid form-grid--three">
            <label className="field">
              <span>Fecha del tamizaje</span>
              <input
                className="input"
                type="date"
                value={draft.screening_date}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    screening_date: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Peso (kg)</span>
              <input
                className="input"
                type="number"
                min={1}
                max={400}
                step="0.1"
                value={draft.weight_kg}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    weight_kg: event.target.value,
                  }))
                }
                placeholder="Ej.: 68,5"
              />
            </label>
            <label className="field">
              <span>Talla (cm)</span>
              <input
                className="input"
                type="number"
                min={50}
                max={250}
                step="0.1"
                value={draft.height_cm}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    height_cm: event.target.value,
                  }))
                }
                placeholder="Ej.: 170"
              />
            </label>
            <label className="field">
              <span>Tensión sistólica (mmHg)</span>
              <input
                className="input"
                type="number"
                min={50}
                max={300}
                value={draft.systolic}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    systolic: event.target.value,
                  }))
                }
                placeholder="Ej.: 120"
              />
            </label>
            <label className="field">
              <span>Tensión diastólica (mmHg)</span>
              <input
                className="input"
                type="number"
                min={30}
                max={200}
                value={draft.diastolic}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    diastolic: event.target.value,
                  }))
                }
                placeholder="Ej.: 80"
              />
            </label>
            <label className="field">
              <span>Glucometría (mg/dL)</span>
              <input
                className="input"
                type="number"
                min={20}
                max={800}
                value={draft.glucose}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    glucose: event.target.value,
                  }))
                }
                placeholder="Ej.: 95"
              />
            </label>
            <label className="field screening-form__notes">
              <span>Notas u observaciones</span>
              <input
                className="input"
                type="text"
                value={draft.notes}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                placeholder="Ej.: Tamizaje de la jornada de bienestar"
              />
            </label>
          </div>
          <div className="screening-form__footer">
            <div className="screening-form__bmi">
              <span className="stat-label">IMC calculado</span>
              <strong>
                {draftBmi === null
                  ? '—'
                  : `${numberFormatter.format(draftBmi)} · ${bmiLabel(draftBmi)}`}
              </strong>
            </div>
            <div className="row-actions">
              {editingId && (
                <button
                  type="button"
                  className="button button--ghost"
                  disabled={saving}
                  onClick={cancelEdit}
                >
                  Cancelar edición
                </button>
              )}
              <button
                type="button"
                className="button button--primary"
                disabled={saving}
                onClick={() => void handleSave()}
              >
                {saving
                  ? 'Guardando…'
                  : editingId
                    ? 'Actualizar tamizaje'
                    : 'Guardar tamizaje'}
              </button>
            </div>
          </div>
        </div>
      )}

      {!canEdit && (
        <Alert tone="info">
          La autoevaluación está finalizada o no tienes el permiso sst.manage:
          los tamizajes quedaron en solo lectura.
        </Alert>
      )}

      <div className="screening-filters">
        <div className="screening-filters__heading">
          <div>
            <h4>Filtrar tamizajes</h4>
            <p className="table-secondary">
              Filtra por riesgo o variable para revisar los datos críticos de
              los tamizajes. Los gráficos y los indicadores se recalculan con
              los filtros activos.
            </p>
          </div>
          <span className="table-secondary">
            {filteredScreenings.length} de {screenings.length} registro(s) ·{' '}
            {filteredLatestByEmployee.length} colaborador(es)
          </span>
        </div>
        <div className="screening-filters__grid">
          <label className="field">
            <span>Buscar colaborador</span>
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre, cédula, área, cargo o nota"
            />
          </label>
          <label className="field">
            <span>Riesgo</span>
            <select
              className="input"
              value={riskFilter}
              onChange={(event) =>
                setRiskFilter(event.target.value as RiskFilter)
              }
            >
              <option value="all">Todos</option>
              <option value="critical">Críticos</option>
              <option value="warning">En riesgo</option>
              <option value="normal">Normales</option>
            </select>
          </label>
          <label className="field">
            <span>Variable</span>
            <select
              className="input"
              value={metricFilter}
              onChange={(event) =>
                setMetricFilter(event.target.value as MetricFilter)
              }
            >
              <option value="all">Todas</option>
              <option value="bmi">IMC</option>
              <option value="pressure">Tensión arterial</option>
              <option value="glucose">Glucometría</option>
            </select>
          </label>
          <div className="screening-filters__actions">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => {
                setSearch('');
                setRiskFilter('all');
                setMetricFilter('all');
              }}
            >
              Limpiar filtros
            </button>
          </div>
        </div>
        {criticalCount > 0 && (
          <Alert tone="warning">
            {criticalCount} tamizaje(s) con datos críticos para los filtros
            seleccionados. Revisa el historial y define el seguimiento con el
            colaborador.
          </Alert>
        )}
      </div>

      <div className="screening-charts-block">
        <div className="screening-block-heading">
          <h4>Gráficos del último tamizaje</h4>
          <p className="table-secondary">
            Cada barra corresponde al tamizaje más reciente registrado para cada
            colaborador. Las franjas y líneas muestran los rangos de referencia.
          </p>
        </div>
        <div className="screening-charts">
          <BarChart
            title="IMC"
            subtitle="Índice de masa corporal · último tamizaje"
            unit="kg/m²"
            series={[
              { key: 'bmi', label: 'IMC', color: TONE_CHART_COLORS.info },
            ]}
            data={bmiData}
            max={bmiMax}
            bands={[
              { from: 0, to: 18.5, color: TONE_CHART_COLORS.info },
              { from: 18.5, to: 25, color: TONE_CHART_COLORS.ok },
              { from: 25, to: 30, color: TONE_CHART_COLORS.warn },
              {
                from: 30,
                to: bmiMax,
                color: TONE_CHART_COLORS.danger,
              },
            ]}
            referenceLabel="Bajo peso < 18,5 · Normal 18,5–24,9 · Sobrepeso 25–29,9 · Obesidad ≥ 30."
            emptyMessage="Aún no hay tamizajes con peso y talla para graficar el IMC."
          />
          <BarChart
            title="Tensión arterial"
            subtitle="Sistólica y diastólica · último tamizaje"
            unit="mmHg"
            series={[
              {
                key: 'systolic',
                label: 'Sistólica',
                color: TONE_CHART_COLORS.danger,
              },
              {
                key: 'diastolic',
                label: 'Diastólica',
                color: '#fda4af',
              },
            ]}
            data={pressureData}
            max={pressureMax}
            references={[
              { value: 140, label: '140' },
              { value: 90, label: '90' },
            ]}
            referenceLabel="Referencia: sistólica ≥ 140 mmHg o diastólica ≥ 90 mmHg se considera tensión alta."
            emptyMessage="Aún no hay tamizajes con tensión arterial para graficar."
          />
          <BarChart
            title="Glucometría"
            subtitle="Glucosa capilar · último tamizaje"
            unit="mg/dL"
            series={[
              {
                key: 'glucose',
                label: 'Glucometría',
                color: TONE_CHART_COLORS.ok,
              },
            ]}
            data={glucoseData}
            max={glucoseMax}
            bands={[
              { from: 0, to: 100, color: TONE_CHART_COLORS.ok },
              { from: 100, to: 126, color: TONE_CHART_COLORS.warn },
              {
                from: 126,
                to: glucoseMax,
                color: TONE_CHART_COLORS.danger,
              },
            ]}
            referenceLabel="Normal < 100 · Prediabetes 100–125 · Alterada ≥ 126 mg/dL."
            emptyMessage="Aún no hay tamizajes con glucometría para graficar."
          />
        </div>
      </div>

      <div className="screening-history">
        <div className="screening-block-heading">
          <h4>Historial de tamizajes</h4>
          <span className="table-secondary">
            {filteredScreenings.length} de {screenings.length} registro(s)
          </span>
        </div>
        {screenings.length === 0 ? (
          <Alert tone="info">
            Aún no hay tamizajes registrados. Usa el formulario para guardar el
            primero.
          </Alert>
        ) : filteredScreenings.length === 0 ? (
          <Alert tone="info">
            No hay tamizajes con estos filtros. Prueba con otro riesgo, otra
            variable o limpia los filtros.
          </Alert>
        ) : (
          <div className="table-wrap" tabIndex={0}>
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  <th>Colaborador</th>
                  <th>Fecha</th>
                  <th>Peso / talla</th>
                  <th>IMC</th>
                  <th>Tensión</th>
                  <th>Glucometría</th>
                  <th>Notas</th>
                  {canEdit && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {filteredScreenings.map((item) => {
                  const tone = bmiTone(item.bmi);
                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.employee_name}</strong>
                        <span className="table-secondary">
                          {item.document_number}
                          {item.position_name
                            ? ` · ${item.position_name}`
                            : ''}
                          {item.area_name ? ` · ${item.area_name}` : ''}
                        </span>
                      </td>
                      <td>{formatDateOnly(item.screening_date)}</td>
                      <td>
                        {item.weight_kg === null
                          ? '—'
                          : `${numberFormatter.format(item.weight_kg)} kg`}
                        {' / '}
                        {item.height_cm === null
                          ? '—'
                          : `${numberFormatter.format(item.height_cm)} cm`}
                      </td>
                      <td>
                        <span className={`badge ${TONE_BADGE[tone]}`}>
                          {item.bmi === null
                            ? 'Sin dato'
                            : `${numberFormatter.format(item.bmi)} · ${bmiLabel(item.bmi)}`}
                        </span>
                      </td>
                      <td>
                        {item.systolic === null || item.diastolic === null
                          ? '—'
                          : `${numberFormatter.format(item.systolic)}/${numberFormatter.format(item.diastolic)} mmHg`}
                        <span className="table-secondary">
                          {' '}
                          {bloodPressureLabel(item.systolic, item.diastolic)}
                        </span>
                      </td>
                      <td>
                        {item.glucose === null ? (
                          '—'
                        ) : (
                          <span
                            className={`badge ${TONE_BADGE[glucoseTone(item.glucose)]}`}
                          >
                            {numberFormatter.format(item.glucose)} mg/dL ·{' '}
                            {glucoseLabel(item.glucose)}
                          </span>
                        )}
                      </td>
                      <td>{item.notes || '—'}</td>
                      {canEdit && (
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              disabled={saving}
                              onClick={() => startEdit(item)}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="button button--danger button--small"
                              disabled={saving}
                              onClick={() => void handleDelete(item)}
                            >
                              Eliminar
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
