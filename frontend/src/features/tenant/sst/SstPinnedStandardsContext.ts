import { createContext, useContext } from 'react';

interface PinnedStandardsContextValue {
  codes: string[];
  saving: boolean;
  error: string | null;
  clearError: () => void;
  toggle: (code: string) => Promise<void>;
}

export const PinnedStandardsContext =
  createContext<PinnedStandardsContextValue | null>(null);

export function usePinnedSstStandards() {
  const context = useContext(PinnedStandardsContext);
  if (!context) throw new Error('Falta el contexto de estándares fijados');
  return context;
}
