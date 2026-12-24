import { createContext, useContext, useEffect } from 'react';

export interface StandardDirtyReporter {
  report: (key: string, dirty: boolean) => void;
}

export const StandardDirtyContext = createContext<StandardDirtyReporter | null>(
  null,
);

export function useReportStandardDirty(key: string, dirty: boolean): void {
  const reporter = useContext(StandardDirtyContext);
  const report = reporter?.report;

  useEffect(() => {
    report?.(key, dirty);
  }, [report, key, dirty]);

  useEffect(() => {
    return () => report?.(key, false);
  }, [report, key]);
}
