import { currentYear } from '../../../lib/year';
import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { supabase } from '../../../lib/supabase';
import { STANDARD_BY_CODE } from './standardDefinitions.generated';
import {
  PinnedStandardsContext,
  usePinnedSstStandards,
} from './SstPinnedStandardsContext';

const CURRENT_YEAR = currentYear;

function readCodes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value.filter(
        (code): code is string =>
          typeof code === 'string' && STANDARD_BY_CODE.has(code),
      ),
    ),
  ];
}

export function SstPinnedStandardsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const user = useAppSelector((state) => state.auth.session?.user);
  const tenantId = useAppSelector((state) => state.auth.context?.tenant_id);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const metadata: unknown = user?.user_metadata.sst_pinned_standards;
  const byTenant =
    metadata && typeof metadata === 'object' && !Array.isArray(metadata)
      ? (metadata as Record<string, unknown>)
      : {};
  const codes = readCodes(tenantId ? byTenant[tenantId] : null);

  async function toggle(code: string) {
    if (!user || !tenantId || saving || !STANDARD_BY_CODE.has(code)) return;
    const next = codes.includes(code)
      ? codes.filter((value) => value !== code)
      : [...codes, code];
    setSaving(true);
    setError(null);
    try {
      const { error: saveError } = await supabase.auth.updateUser({
        data: { sst_pinned_standards: { ...byTenant, [tenantId]: next } },
      });
      if (saveError) throw saveError;
    } catch {
      setError(
        'No se pudo guardar tu lista de estándares fijados. Intenta de nuevo.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <PinnedStandardsContext.Provider
      value={{ codes, saving, error, clearError: () => setError(null), toggle }}
    >
      {children}
    </PinnedStandardsContext.Provider>
  );
}

function PinIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m16 3 5 5-4 1-4 4-1 5-6-6 5-1 4-4 1-4Z" />
      <path d="m2 22 6-6" />
    </svg>
  );
}

export function SstPinButton({ code }: { code: string }) {
  const { codes, saving, toggle } = usePinnedSstStandards();
  const pinned = codes.includes(code);
  return (
    <button
      type="button"
      className={`button button--small sst-pin-button${pinned ? ' sst-pin-button--active' : ''}`}
      aria-label={
        pinned ? `Quitar estándar ${code} de fijados` : `Fijar estándar ${code}`
      }
      aria-pressed={pinned}
      disabled={saving}
      onClick={() => void toggle(code)}
    >
      <PinIcon />
      {pinned ? 'Fijado' : 'Fijar'}
    </button>
  );
}

export function SstPinnedStandardsList() {
  const { codes, saving, error, clearError, toggle } = usePinnedSstStandards();
  const [searchParams] = useSearchParams();
  const [collapsed, setCollapsed] = useState(false);
  const requestedYear = Number(searchParams.get('year'));
  const year =
    Number.isInteger(requestedYear) &&
    requestedYear >= 2020 &&
    requestedYear <= 2100
      ? requestedYear
      : CURRENT_YEAR;
  const empty = codes.length === 0;

  return (
    <section
      className={`sst-pinned-standards${empty ? ' sst-pinned-standards--empty' : ''}`}
      aria-labelledby="sst-pinned-title"
    >
      <div className="sst-pinned-standards__heading">
        <h2 id="sst-pinned-title">
          <PinIcon />
          Mis estándares fijados
        </h2>
        {empty ? (
          <p className="sst-pinned-standards__empty">
            Pulsa <strong>Fijar</strong> para tener un estándar a un clic.
          </p>
        ) : (
          <div className="sst-pinned-standards__heading-actions">
            <span className="table-secondary">
              Tu lista personal · {codes.length}
            </span>
            <button
              type="button"
              className="button button--ghost button--small sst-pinned-standards__toggle"
              aria-expanded={!collapsed}
              onClick={() => setCollapsed((current) => !current)}
            >
              {collapsed ? 'Mostrar' : 'Ocultar'}
            </button>
          </div>
        )}
      </div>
      {!empty && !collapsed && (
        <ul className="sst-pinned-standards__list">
          {codes.map((code) => (
            <li key={code}>
              <Link
                to={`/app/sst?seccion=estandares&estandar=${code}&year=${year}&tab=registro`}
              >
                <span className="sst-pinned-standards__code">{code}</span>
                <span>{STANDARD_BY_CODE.get(code)!.title}</span>
              </Link>
              <button
                type="button"
                className="sst-pinned-standards__remove"
                aria-label={`Quitar estándar ${code} de fijados`}
                disabled={saving}
                onClick={() => void toggle(code)}
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <span className="sr-only" role="status">
        {saving ? 'Guardando tu lista…' : `${codes.length} estándares fijados`}
      </span>
      {error && (
        <Alert tone="error" onClose={clearError}>
          {error}
        </Alert>
      )}
    </section>
  );
}
