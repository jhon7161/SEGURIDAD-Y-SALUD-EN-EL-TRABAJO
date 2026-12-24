import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import { formatDateOnly } from '../../../lib/format';
import { OpenFileButton } from '../OpenFileButton';
import {
  useCreateSstManagementRecordMutation,
  useGetSstManagementRecordsQuery,
  useUpdateSstManagementRecordMutation,
  type SstManagementRecord,
} from '../../api/tenantApi';
import { useStandardEvidenceUpload } from './useStandardEvidenceUpload';

type ConditionalKind = 'pesv' | 'major_industry' | 'upa' | 'accreditation';

interface ConditionalFieldDef {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'date' | 'select' | 'checkbox' | 'number';
  options?: string[];
  placeholder?: string;
  hint?: string;
  wide?: boolean;
}

interface ConditionalConfig {
  kind: ConditionalKind;
  title: string;
  eyebrow: string;
  description: string;
  legal: string;
  standardCodes: string[];
  fields: ConditionalFieldDef[];
}

interface ConditionalData {
  [key: string]: string | boolean;
}

const CONDITIONAL_CONFIGS: ConditionalConfig[] = [
  {
    kind: 'pesv',
    title: 'Plan Estratégico de Seguridad Vial (PESV)',
    eyebrow: 'Artículo 32 · Resolución 0312 de 2019',
    description:
      'Todo empleador o contratante obligado a implementar un PESV debe articularlo con el Sistema de Gestión de Seguridad y Salud en el Trabajo. Registra aquí el plan, su responsable, acciones, indicadores y evidencia.',
    legal:
      'Artículo 32 de la Resolución 0312 de 2019 · Ley 1503 de 2011 · Decreto 1252 de 2021 · Resolución 40595 de 2022 (metodología PESV).',
    standardCodes: ['2.4.1', '2.7.1', '6.1.1'],
    fields: [
      {
        key: 'required',
        label: '¿La empresa está obligada a implementar el PESV?',
        type: 'select',
        options: ['Por evaluar', 'Sí', 'No'],
      },
      {
        key: 'implemented',
        label: 'PESV formulado, aprobado y articulado con el SG-SST',
        type: 'checkbox',
      },
      {
        key: 'plan_name',
        label: 'Nombre o código del PESV',
        type: 'text',
        placeholder: 'Ej.: PESV Clínica Demo 2026',
      },
      {
        key: 'responsible',
        label: 'Responsable del PESV',
        type: 'text',
        placeholder: 'Nombre o cargo',
      },
      {
        key: 'date',
        label: 'Fecha de aprobación o actualización',
        type: 'date',
      },
      {
        key: 'actions',
        label: 'Actividades y plan de acción',
        type: 'textarea',
        wide: true,
        placeholder: 'Describe las acciones de seguridad vial, responsables y cronograma.',
      },
      {
        key: 'indicators',
        label: 'Indicadores y metas',
        type: 'textarea',
        wide: true,
        placeholder: 'Ej.: siniestralidad vial, uso de cinturón, capacitación y controles de velocidad.',
      },
      {
        key: 'notes',
        label: 'Observaciones',
        type: 'textarea',
        wide: true,
      },
    ],
  },
  {
    kind: 'major_industry',
    title: 'Prevención de accidentes en industrias mayores',
    eyebrow: 'Artículo 33 · Resolución 0312 de 2019',
    description:
      'Empresas fabricantes, importadoras, distribuidoras, comercializadoras o usuarias de productos químicos peligrosos deben contar con un programa de prevención de accidentes mayores, con actividades, recursos, responsables, metas e indicadores y clasificación/etiquetado SGA.',
    legal:
      'Artículo 33 de la Resolución 0312 de 2019 · Ley 320 de 1996 · Decreto 1496 de 2018 (SGA) · Decreto 1072 de 2015.',
    standardCodes: ['2.4.1', '2.7.1', '4.1.3', '6.1.1'],
    fields: [
      {
        key: 'required',
        label: '¿Aplica el programa de prevención de accidentes mayores?',
        type: 'select',
        options: ['Por evaluar', 'Sí', 'No'],
      },
      {
        key: 'implemented',
        label: 'Programa formulado, aprobado y en ejecución',
        type: 'checkbox',
      },
      {
        key: 'program_name',
        label: 'Nombre del programa',
        type: 'text',
        placeholder: 'Ej.: Programa de prevención de accidentes mayores',
      },
      {
        key: 'responsible',
        label: 'Responsable del programa',
        type: 'text',
        placeholder: 'Nombre o cargo',
      },
      {
        key: 'date',
        label: 'Fecha de aprobación o actualización',
        type: 'date',
      },
      {
        key: 'activities',
        label: 'Actividades',
        type: 'textarea',
        wide: true,
      },
      {
        key: 'resources',
        label: 'Recursos administrativos y financieros',
        type: 'textarea',
        wide: true,
      },
      {
        key: 'goals',
        label: 'Metas y objetivos',
        type: 'textarea',
        wide: true,
      },
      {
        key: 'indicators',
        label: 'Indicadores',
        type: 'textarea',
        wide: true,
      },
      {
        key: 'sga',
        label: 'Clasificación y etiquetado SGA / fichas de seguridad',
        type: 'textarea',
        wide: true,
        placeholder: 'Describe la clasificación SGA, etiquetado, FDS y condiciones de almacenamiento.',
      },
      {
        key: 'notes',
        label: 'Observaciones',
        type: 'textarea',
        wide: true,
      },
    ],
  },
  {
    kind: 'upa',
    title: 'Unidades de producción agropecuaria (UPA)',
    eyebrow: 'Artículo 7 · Resolución 0312 de 2019',
    description:
      'Las unidades de producción agropecuaria con diez (10) o menos trabajadores permanentes y riesgo I, II o III tienen tres estándares mínimos especiales. Registra aquí su verificación complementaria; el Mapa PHVA conserva la autoevaluación aplicable a la empresa.',
    legal:
      'Artículo 7 de la Resolución 0312 de 2019 · Artículo 3 (empresas de 10 o menos trabajadores) · Decreto 1072 de 2015.',
    standardCodes: ['2.4.1', '4.1.2', '4.2.1'],
    fields: [
      {
        key: 'required',
        label: '¿La empresa es una unidad de producción agropecuaria (UPA)?',
        type: 'select',
        options: ['Por evaluar', 'Sí', 'No'],
      },
      {
        key: 'implemented',
        label: 'Los tres estándares especiales de la UPA están verificados',
        type: 'checkbox',
      },
      {
        key: 'permanent_workers',
        label: 'Trabajadores permanentes de la UPA',
        type: 'number',
      },
      {
        key: 'risk_level',
        label: 'Clase de riesgo',
        type: 'select',
        options: ['I', 'II', 'III', 'IV', 'V'],
      },
      {
        key: 'responsible',
        label: 'Responsable',
        type: 'text',
        placeholder: 'Nombre o cargo',
      },
      {
        key: 'hazard_identification',
        label: '1. Identificación de peligros, evaluación y valoración de riesgos',
        type: 'textarea',
        wide: true,
        placeholder: 'Describe los peligros del proceso productivo y sus controles.',
      },
      {
        key: 'prevention_activities',
        label: '2. Actividades para prevenir accidentes de trabajo o enfermedades laborales',
        type: 'textarea',
        wide: true,
      },
      {
        key: 'protection_actions',
        label: '3. Protección de la seguridad y salud de todas las personas en la UPA',
        type: 'textarea',
        wide: true,
      },
      {
        key: 'notes',
        label: 'Observaciones',
        type: 'textarea',
        wide: true,
      },
    ],
  },
  {
    kind: 'accreditation',
    title: 'Acreditación en Seguridad y Salud en el Trabajo',
    eyebrow: 'Artículo 22 · Resolución 0312 de 2019',
    description:
      'La acreditación es voluntaria y reconoce la excelencia en SST. Registra aquí el avance de los requisitos: dos planes anuales al 100 %, programa de auditoría, bajos indicadores frente a dos años anteriores, programas de valor agregado y visita de verificación.',
    legal:
      'Artículo 22 de la Resolución 0312 de 2019 · Decreto 1072 de 2015.',
    standardCodes: ['2.4.1', '6.1.1', '6.1.2'],
    fields: [
      {
        key: 'required',
        label: '¿La empresa está interesada o en proceso de acreditación?',
        type: 'select',
        options: ['Por evaluar', 'Sí, en proceso', 'No'],
      },
      {
        key: 'implemented',
        label: 'Cumple todos los requisitos y cuenta con acreditación vigente',
        type: 'checkbox',
      },
      {
        key: 'responsible',
        label: 'Responsable del proceso',
        type: 'text',
        placeholder: 'Nombre o cargo',
      },
      {
        key: 'date',
        label: 'Fecha de solicitud o visita de verificación',
        type: 'date',
      },
      {
        key: 'two_plans',
        label: 'Dos o más planes anuales con cumplimiento del 100 %',
        type: 'textarea',
        wide: true,
        placeholder: 'Años, resultados y evidencias.',
      },
      {
        key: 'audit_program',
        label: 'Programa de auditoría con más de dos años de funcionamiento',
        type: 'textarea',
        wide: true,
      },
      {
        key: 'indicators',
        label: 'Indicadores bajos comparados con dos años anteriores',
        type: 'textarea',
        wide: true,
        placeholder: 'Frecuencia, severidad, mortalidad, prevalencia, incidencia y ausentismo.',
      },
      {
        key: 'value_added',
        label: 'Programas, planes y proyectos de valor agregado',
        type: 'textarea',
        wide: true,
      },
      {
        key: 'visit',
        label: 'Visita de verificación del Ministerio o de la ARL',
        type: 'textarea',
        wide: true,
      },
      {
        key: 'notes',
        label: 'Observaciones',
        type: 'textarea',
        wide: true,
      },
    ],
  },
];

function defaultData(config: ConditionalConfig): ConditionalData {
  const data: ConditionalData = {};
  for (const field of config.fields) {
    if (field.type === 'checkbox') data[field.key] = false;
    else if (field.key === 'required') data[field.key] = field.options?.[0] ?? 'Por evaluar';
    else if (field.type === 'select') data[field.key] = field.options?.[0] ?? '';
    else data[field.key] = '';
  }
  return data;
}

function normalizeData(
  config: ConditionalConfig,
  record: SstManagementRecord | undefined,
): ConditionalData {
  const data = defaultData(config);
  const raw = record?.metadata?.conditional_data;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return data;
  const source = raw as Record<string, unknown>;
  for (const field of config.fields) {
    const value = source[field.key];
    if (field.type === 'checkbox') {
      if (typeof value === 'boolean') data[field.key] = value;
    } else if (value !== null && value !== undefined) {
      data[field.key] = String(value);
    }
  }
  return data;
}

interface ConditionalCardProps {
  config: ConditionalConfig;
  year: number;
  record: SstManagementRecord | undefined;
  canEdit: boolean;
  onChanged: () => void;
}

function ConditionalCard({
  config,
  year,
  record,
  canEdit,
  onChanged,
}: ConditionalCardProps) {
  const [data, setData] = useState<ConditionalData>(() =>
    normalizeData(config, record),
  );
  const [file, setFile] = useState<File | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [createRecord, { isLoading: creating }] =
    useCreateSstManagementRecordMutation();
  const [updateRecord, { isLoading: updating }] =
    useUpdateSstManagementRecordMutation();
  const { uploadPdf } = useStandardEvidenceUpload();

  useEffect(() => {
    setData(normalizeData(config, record));
    setFile(null);
  }, [config, record?.id, record?.updated_at, year]);

  const saving = creating || updating;
  const required = String(data.required ?? 'Por evaluar');
  const implemented = data.implemented === true;
  const badge =
    required === 'No'
      ? { label: 'No obligado / no aplica', className: 'badge--none' }
      : implemented
        ? { label: 'Implementado', className: 'badge--self-compliant' }
        : { label: 'Pendiente', className: 'badge--self-pending' };

  async function save() {
    setNotice(null);
    setError(null);
    try {
      let evidencePath = record?.evidence_path ?? null;
      let evidenceName = record?.evidence_name ?? null;
      if (file) {
        evidencePath = await uploadPdf(file);
        evidenceName = file.name;
      }
      const done = required === 'No' || implemented;
      const notes =
        typeof data.notes === 'string' ? data.notes.trim() : '';
      const metadata = {
        ...(record?.metadata ?? {}),
        conditional_requirement: config.kind,
        year,
        conditional_data: data,
        updated_at: new Date().toISOString(),
      };
      const body = {
        record_type: 'otro' as const,
        standard_codes: config.standardCodes,
        title: `${config.title} · ${year}`.slice(0, 240),
        description: notes || config.description,
        start_date:
          typeof data.date === 'string' && data.date ? data.date : null,
        due_date: null,
        status: done ? ('completed' as const) : ('in_progress' as const),
        progress: done ? 100 : 35,
        evidence_path: evidencePath,
        evidence_name: evidenceName,
        metadata,
      };
      if (record) {
        await updateRecord({ id: record.id, body }).unwrap();
        setNotice('Registro condicional actualizado.');
      } else {
        await createRecord(body).unwrap();
        setNotice('Registro condicional creado.');
      }
      setFile(null);
      onChanged();
    } catch (saveError) {
      setError(
        queryErrorMessage(
          saveError,
          'No se pudo guardar el registro condicional.',
        ),
      );
    }
  }

  return (
    <section
      className="form-section standard-panel"
      aria-labelledby={`conditional-${config.kind}`}
    >
      <div className="form-section-heading">
        <div>
          <span className="module-chip">{config.eyebrow}</span>
          <h3 id={`conditional-${config.kind}`}>{config.title}</h3>
          <p>{config.description}</p>
          <p className="table-secondary">{config.legal}</p>
        </div>
        <span className={`badge ${badge.className}`}>{badge.label}</span>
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
      {!canEdit && (
        <Alert tone="info">
          Tienes acceso de consulta. Para modificar este registro necesitas el
          permiso <code>sst.manage</code>.
        </Alert>
      )}

      <div className="form-grid form-grid--two">
        {config.fields.map((field) => {
          const value = data[field.key];
          if (field.type === 'checkbox') {
            return (
              <label
                key={field.key}
                className="checkbox-field"
                style={{ gridColumn: '1 / -1' }}
              >
                <input
                  type="checkbox"
                  checked={value === true}
                  disabled={!canEdit || saving}
                  onChange={(event) =>
                    setData((current) => ({
                      ...current,
                      [field.key]: event.target.checked,
                    }))
                  }
                />
                <span>{field.label}</span>
              </label>
            );
          }
          const shared = {
            className: 'input',
            value: typeof value === 'string' ? value : '',
            disabled: !canEdit || saving,
          };
          return (
            <label
              key={field.key}
              className="field"
              style={field.wide ? { gridColumn: '1 / -1' } : undefined}
            >
              <span>{field.label}</span>
              {field.type === 'textarea' ? (
                <textarea
                  {...shared}
                  rows={2}
                  placeholder={field.placeholder}
                  onChange={(event) =>
                    setData((current) => ({
                      ...current,
                      [field.key]: event.target.value,
                    }))
                  }
                />
              ) : field.type === 'select' ? (
                <select
                  {...shared}
                  onChange={(event) =>
                    setData((current) => ({
                      ...current,
                      [field.key]: event.target.value,
                    }))
                  }
                >
                  {(field.options ?? []).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  {...shared}
                  placeholder={field.placeholder}
                  type={
                    field.type === 'date'
                      ? 'date'
                      : field.type === 'number'
                        ? 'number'
                        : 'text'
                  }
                  min={field.type === 'number' ? 0 : undefined}
                  onChange={(event) =>
                    setData((current) => ({
                      ...current,
                      [field.key]: event.target.value,
                    }))
                  }
                />
              )}
              {field.hint && (
                <small className="table-secondary">{field.hint}</small>
              )}
            </label>
          );
        })}
      </div>

      <div className="form-grid form-grid--two" style={{ marginTop: 10 }}>
        <label className="field">
          <span>Evidencia PDF</span>
          <input
            className="input"
            type="file"
            accept="application/pdf"
            disabled={!canEdit || saving}
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
          {record?.evidence_name && !file && (
            <small className="table-secondary">
              Actual: {record.evidence_name}
            </small>
          )}
        </label>
        {record?.evidence_path && (
          <div className="field">
            <span>Evidencia registrada</span>
            <OpenFileButton
              bucket="sst-evidence"
              path={record.evidence_path}
              label="Ver PDF"
            />
          </div>
        )}
      </div>

      <div className="row-actions" style={{ marginTop: 12 }}>
        <button
          type="button"
          className="button button--primary"
          onClick={() => void save()}
          disabled={!canEdit || saving}
        >
          {saving ? 'Guardando…' : 'Guardar registro'}
        </button>
        {record && (
          <span className="table-secondary">
            Última actualización:{' '}
            {formatDateOnly(record.updated_at ?? record.created_at)}
          </span>
        )}
      </div>
    </section>
  );
}

export function SstConditionalRequirementsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const context = useAppSelector((state) => state.auth.context);
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;
  const currentYear = new Date().getFullYear();
  const requestedYear = Number(searchParams.get('year'));
  const year =
    Number.isInteger(requestedYear) &&
    requestedYear >= 2020 &&
    requestedYear <= 2100
      ? requestedYear
      : currentYear;
  const yearOptions = Array.from(
    new Set([year, currentYear, currentYear - 1, currentYear - 2]),
  ).sort((a, b) => b - a);
  const { data, isLoading, isError, refetch } =
    useGetSstManagementRecordsQuery({ record_type: 'otro' });
  const records = data?.items ?? [];
  const pesvEnabled = context?.enabled_features?.includes('pesv') ?? false;

  function changeYear(nextYear: number) {
    const next = new URLSearchParams(searchParams);
    next.set('year', String(nextYear));
    setSearchParams(next, { replace: true });
  }

  return (
    <section className="panel panel--module">
      <div className="module-heading">
        <div>
          <span className="module-chip">SST · Requisitos condicionales</span>
          <h2>Requisitos condicionales del SG-SST</h2>
          <p>
            Módulos de apoyo para obligaciones que aplican según la actividad,
            el tamaño o el interés de la empresa. Son complementarios a la
            autoevaluación de los estándares mínimos y conservan su trazabilidad
            en registros de gestión.
          </p>
        </div>
        <div className="row-actions">
          <label className="field field--compact">
            <span>Año</span>
            <select
              className="input input--compact"
              aria-label="Año de requisitos condicionales"
              value={year}
              onChange={(event) => changeYear(Number(event.target.value))}
            >
              {yearOptions.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <Link
            to={`/app/sst?seccion=ciclo&year=${year}`}
            className="button button--ghost button--small"
          >
            Volver al Ciclo SG-SST
          </Link>
          {pesvEnabled && (
            <Link
              to={`/app/pesv?year=${year}`}
              className="button button--ghost button--small"
            >
              Abrir módulo PESV
            </Link>
          )}
          <Link
            to={`/app/sst?seccion=mapa&year=${year}`}
            className="button button--ghost button--small"
          >
            Abrir Mapa PHVA
          </Link>
        </div>
      </div>

      <div style={{ padding: '0 16px 16px' }}>
        <Alert tone="info" title="Requisitos condicionales">
          Registra aquí el avance de industrias mayores, UPA y acreditación. El
          PESV se administra en su módulo especializado cuando el
          superadministrador lo habilita para la empresa. La autoevaluación
          oficial de la Resolución 0312 se mantiene en el Mapa PHVA y en los 60
          estándares.
          {!pesvEnabled && (
            <> El módulo PESV no está habilitado para esta empresa.</>
          )}
        </Alert>
      </div>

      {isError && (
        <div style={{ padding: '0 16px 16px' }}>
          <Alert tone="error" title="No se pudieron cargar los registros">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => void refetch()}
            >
              Reintentar
            </button>
          </Alert>
        </div>
      )}
      {isLoading && (
        <p className="table-secondary" style={{ padding: '0 16px 16px' }}>
          Cargando registros condicionales…
        </p>
      )}

      <div style={{ padding: '0 16px 16px', display: 'grid', gap: 16 }}>
        {CONDITIONAL_CONFIGS.filter((config) => config.kind !== 'pesv').map((config) => {
          const record = records.find(
            (item) =>
              item.metadata?.conditional_requirement === config.kind &&
              Number(item.metadata?.year ?? year) === year,
          );
          return (
            <ConditionalCard
              key={`${config.kind}-${year}`}
              config={config}
              year={year}
              record={record}
              canEdit={canManage}
              onChanged={() => {
                void refetch();
              }}
            />
          );
        })}
      </div>
    </section>
  );
}
