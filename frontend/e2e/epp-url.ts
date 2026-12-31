/** La API selecciona la vigencia activa al abrir una ruta sin año. */
export function eppTab(tab: 'deliver' | 'sizes', year?: number) {
  return (url: URL) => {
    const raw = url.searchParams.get('year');
    if (!raw || !/^(20[2-9][0-9]|2100)$/.test(raw)) return false;
    return url.pathname === '/app/sst/operacion/epp' &&
      url.searchParams.get('tab') === tab &&
      url.searchParams.getAll('tab').length === 1 &&
      url.searchParams.getAll('year').length === 1 &&
      [...url.searchParams.keys()].every(key => key === 'year' || key === 'tab') &&
      (year === undefined || Number(raw) === year);
  };
}
