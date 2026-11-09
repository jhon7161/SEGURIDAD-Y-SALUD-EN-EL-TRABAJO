import { useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import {
  useGetSstSelfAssessmentQuery,
  type SstSelfAssessmentCycle,
  type SstSelfAssessmentItem,
} from '../../api/tenantApi';

const CYCLE_ORDER: SstSelfAssessmentCycle[] = [
  'planear',
  'hacer',
  'verificar',
  'actuar',
];

const CYCLE_LABELS: Record<SstSelfAssessmentCycle, string> = {
  planear: 'I. Planear',
  hacer: 'II. Hacer',
  verificar: 'III. Verificar',
  actuar: 'IV. Actuar',
};

const CYCLE_DESCRIPTIONS: Record<SstSelfAssessmentCycle, string> = {
  planear:
    'Recursos, capacitación y gestión integral para establecer el SG-SST.',
  hacer:
    'Gestión de la salud, peligros, riesgos y amenazas para ejecutar los controles.',
  verificar:
    'Indicadores, auditoría y revisión para comprobar el desempeño del SG-SST.',
  actuar:
    'Acciones preventivas, correctivas y plan de mejoramiento para cerrar brechas.',
};

interface CycleGroup {
  key: string;
  name: string;
  items: SstSelfAssessmentItem[];
  weight: number;
  sortOrder: number;
}

interface CycleView {
  cycle: SstSelfAssessmentCycle;
  label: string;
  description: string;
  items: SstSelfAssessmentItem[];
  groups: CycleGroup[];
  weight: number;
}

function buildCycles(items: SstSelfAssessmentItem[]): CycleView[] {
  return CYCLE_ORDER.map((cycle) => {
    const cycleItems = items
      .filter((item) => item.cycle === cycle)
      .sort((a, b) => a.sort_order - b.sort_order);
    const groupMap = new Map<string, CycleGroup>();
    for (const item of cycleItems) {
      const existing = groupMap.get(item.group_name) ?? {
        key: item.group_name,
        name: item.group_name,
        items: [],
        weight: 0,
        sortOrder: item.sort_order,
      };
      existing.items.push(item);
      existing.weight += item.weight;
      existing.sortOrder = Math.min(existing.sortOrder, item.sort_order);
      groupMap.set(item.group_name, existing);
    }
    return {
      cycle,
      label: CYCLE_LABELS[cycle],
      description: CYCLE_DESCRIPTIONS[cycle],
      items: cycleItems,
      groups: [...groupMap.values()].sort(
        (a, b) => a.sortOrder - b.sortOrder,
      ),
      weight: cycleItems.reduce((sum, item) => sum + item.weight, 0),
    };
  });
}

export function SstStandardsMapPage() {
  const year = new Date().getFullYear();
  const location = useLocation();
  const { data, isLoading, isError } = useGetSstSelfAssessmentQuery({
    year,
  });

  const items = data?.items ?? [];
  const cycles = useMemo(() => buildCycles(items), [items]);
  const uniqueCodes = useMemo(
    () => new Set(items.map((item) => item.code)).size,
    [items],
  );
  const totalWeight = useMemo(
    () => items.reduce((sum, item) => sum + item.weight, 0),
    [items],
  );
  const expectedCount = data?.assessment.applicable_standard_count ?? 60;
  const isFullSet = expectedCount === 60;
  const complete =
    items.length === expectedCount && uniqueCodes === items.length;

  useEffect(() => {
    if (!location.hash) return;
    const element = document.getElementById(location.hash.slice(1));
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash, items.length]);

  if (isLoading) {
    return (
      <section className="panel panel--module">
        <div className="table-loading">Cargando el mapa PHVA…</div>
      </section>
    );
  }

  if (isError) {
    return (
      <section className="panel panel--module">
        <div style={{ padding: 16 }}>
          <Alert tone="error">
            No se pudo cargar el mapa PHVA. Revisa la autoevaluación del año.
          </Alert>
        </div>
      </section>
    );
  }

  return (
    <section className="panel panel--module sst-phva-map">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Mapa PHVA</span>
          <h2>
            {isFullSet
              ? 'Los 60 estándares por ciclo PHVA'
              : 'Estándares aplicables por ciclo PHVA'}
          </h2>
          <p>
            Planear, Hacer, Verificar y Actuar según la Tabla de Valores. Cada
            estándar aparece una sola vez y abre su componente dedicado.
          </p>
        </div>
        <Link
          to="/app/sst/cumplimiento/autoevaluacion"
          className="button button--ghost button--small"
        >
          Ver autoevaluación
        </Link>
      </div>

      <div className="sst-phva-summary">
        {cycles.map((cycle) => (
          <a key={cycle.cycle} href={`#${cycle.cycle}`} className="sst-phva-summary__item">
            <span>{cycle.label}</span>
            <strong>{cycle.items.length}</strong>
            <small>{cycle.weight.toFixed(2)}% del plan</small>
          </a>
        ))}
        <div className="sst-phva-summary__item sst-phva-summary__item--total">
          <span>Total</span>
          <strong>{items.length}</strong>
          <small>{totalWeight.toFixed(2)}% · {uniqueCodes} códigos únicos</small>
        </div>
      </div>

      {complete ? (
        <Alert tone="success">
          Validación: {isFullSet ? 'los 60 estándares' : `los ${expectedCount} estándares aplicables`} están presentes una sola vez, sin duplicados ni faltantes.
        </Alert>
      ) : (
        <Alert tone="warning">
          El mapa tiene {items.length} estándares y {uniqueCodes} códigos únicos.
          Se esperaban {expectedCount}. Revisa la configuración del año antes de
          usarlo como índice oficial.
        </Alert>
      )}

      <div className="sst-phva-cycles">
        {cycles.map((cycle) => (
          <section
            key={cycle.cycle}
            id={cycle.cycle}
            className="sst-phva-cycle"
            aria-labelledby={`phva-${cycle.cycle}`}
          >
            <div className="sst-phva-cycle__head">
              <div>
                <span className="eyebrow">Ciclo PHVA</span>
                <h3 id={`phva-${cycle.cycle}`}>{cycle.label}</h3>
                <p>{cycle.description}</p>
              </div>
              <span className="sst-phva-cycle__count">
                {cycle.items.length} estándares · {cycle.weight.toFixed(2)}%
              </span>
            </div>

            {cycle.groups.map((group) => (
              <div className="sst-phva-group" key={group.key}>
                <div className="sst-phva-group__head">
                  <h4>{group.name}</h4>
                  <span>
                    {group.items.length} estándares · {group.weight.toFixed(2)}%
                  </span>
                </div>
                <div className="table-wrap">
                  <table className="data-table sst-phva-table">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Estándar</th>
                        <th className="table-number">Valor</th>
                        <th>Componente</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.items.map((item) => (
                        <tr key={item.code}>
                          <td className="table-primary">{item.code}</td>
                          <td>
                            <div className="table-primary">{item.title}</div>
                            <div className="table-secondary">
                              {item.module_hint ?? 'Componente dedicado'}
                            </div>
                          </td>
                          <td className="table-number">{item.weight}</td>
                          <td className="table-actions">
                            <Link
                              to={`/app/sst/cumplimiento/estandares/${item.code}?year=${year}`}
                              className="button button--primary button--small"
                            >
                              Abrir componente
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </section>
        ))}
      </div>
    </section>
  );
}
