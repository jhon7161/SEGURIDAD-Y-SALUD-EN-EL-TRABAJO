import { currentYear } from '../../../lib/year';
import type {
  SstSelfAssessmentCycle,
  SstSelfAssessmentItemStatus,
} from '../../api/tenantApi';

export const SST_MAP_STATE_KEY = 'sst-phva-map-return';

export interface SstMapViewState {
  year: number;
  search: string;
  statusFilter: 'all' | SstSelfAssessmentItemStatus;
  cycleFilter: 'all' | SstSelfAssessmentCycle;
  sourceFilter: 'all' | 'auto' | 'manual';
  scrollY?: number;
}

export function readSstMapState(): SstMapViewState | null {
  try {
    const raw = sessionStorage.getItem(SST_MAP_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SstMapViewState> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      year: typeof parsed.year === 'number' ? parsed.year : currentYear,
      search: typeof parsed.search === 'string' ? parsed.search : '',
      statusFilter: parsed.statusFilter ?? 'all',
      cycleFilter: parsed.cycleFilter ?? 'all',
      sourceFilter: parsed.sourceFilter ?? 'all',
      scrollY:
        typeof parsed.scrollY === 'number' && parsed.scrollY > 0
          ? parsed.scrollY
          : undefined,
    };
  } catch {
    return null;
  }
}

export function writeSstMapState(state: SstMapViewState): void {
  try {
    sessionStorage.setItem(SST_MAP_STATE_KEY, JSON.stringify(state));
  } catch {
    // Si el navegador bloquea el almacenamiento, el mapa sigue funcionando.
  }
}

export function clearSstMapState(): void {
  try {
    sessionStorage.removeItem(SST_MAP_STATE_KEY);
  } catch {
    // Sin almacenamiento disponible no hay estado que limpiar.
  }
}
