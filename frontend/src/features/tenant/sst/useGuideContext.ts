import { useLocation } from 'react-router-dom';
import { readYear } from './prevention';

export function useGuideContext() {
  const { search } = useLocation();
  const id = new URLSearchParams(search).get('guia');
  const year = readYear(search);
  const min = id ? year + '-01-01' : undefined;
  const max = id ? year + '-12-31' : undefined;
  const accepts = (date: string) => !id || date.startsWith(year + '-');
  return { id, year, min, max, accepts };
}
