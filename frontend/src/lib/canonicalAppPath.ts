/**
 * Convierte enlaces históricos de la app a las rutas canónicas consolidadas.
 *
 * Las rutas antiguas siguen funcionando mediante <LegacyRedirect>, pero los
 * enlaces generados por el asistente (y cualquier consumidor que lo use) deben
 * apuntar directamente a la ruta canónica con su ?seccion= correspondiente.
 */
export function canonicalAppPath(to: string): string {
  if (!to.startsWith('/app')) return to;
  const hashIndex = to.indexOf('#');
  const hash = hashIndex >= 0 ? to.slice(hashIndex) : '';
  const withoutHash = hashIndex >= 0 ? to.slice(0, hashIndex) : to;
  const queryIndex = withoutHash.indexOf('?');
  const pathname = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
  const search = queryIndex >= 0 ? withoutHash.slice(queryIndex + 1) : '';
  const incoming = new URLSearchParams(search);

  let targetPath: string | null = null;
  const extra: Array<[string, string]> = [];

  const estado = pathname.match(/^\/app\/sst\/salud\/([a-z-]+)$/);
  const estandar = pathname.match(
    /^\/app\/sst\/cumplimiento\/estandares\/([0-9]+\.[0-9]+\.[0-9]+)$/,
  );
  const matriz = pathname.match(/^\/app\/sst\/riesgos\/matrices\/([^/]+)$/);
  const cargo = pathname.match(/^\/app\/th\/cargos\/([^/]+)$/);
  const caso = pathname.match(/^\/app\/sst\/casos\/([^/]+)$/);
  const obligacion = pathname.match(/^\/app\/cumplimiento\/obligaciones\/([^/]+)$/);

  if (estandar) {
    targetPath = '/app/sst';
    extra.push(['seccion', 'estandares'], ['estandar', estandar[1]!]);
  } else if (estado) {
    targetPath = '/app/sst/salud';
    extra.push(['seccion', estado[1]!]);
  } else if (matriz) {
    targetPath = '/app/sst/riesgos';
    extra.push(['seccion', 'matrices'], ['matriz', matriz[1]!]);
  } else if (pathname === '/app/sst/riesgos/matrices') {
    targetPath = '/app/sst/riesgos';
    extra.push(['seccion', 'matrices']);
  } else if (pathname === '/app/sst/riesgos/higiene') {
    targetPath = '/app/sst/riesgos';
    extra.push(['seccion', 'higiene']);
  } else if (pathname === '/app/sst/comunicacion') {
    targetPath = '/app/sst/comunicacion';
  } else if (pathname === '/app/sst/comunicacion/casos/nuevo') {
    targetPath = '/app/sst/comunicacion';
    extra.push(['caso', 'nuevo']);
  } else if (caso) {
    targetPath = '/app/sst/comunicacion';
    extra.push(['caso', caso[1]!]);
  } else if (pathname === '/app/sst/operacion/entrega-epp') {
    targetPath = '/app/sst/operacion/epp';
    extra.push(['tab', 'deliver']);
  } else if (pathname === '/app/sst/consolidado') {
    targetPath = '/app/sst';
    extra.push(['seccion', 'ciclo']);
  } else if (pathname === '/app/sst/cumplimiento/mapa' || pathname === '/app/sst/cumplimiento/autoevaluacion') {
    targetPath = '/app/sst';
    extra.push(['seccion', 'mapa']);
  } else if (pathname === '/app/sst/cumplimiento/mediciones') {
    targetPath = '/app/sst';
    extra.push(['seccion', 'mediciones']);
  } else if (pathname === '/app/sst/cumplimiento/auditoria') {
    targetPath = '/app/sst';
    extra.push(['seccion', 'auditoria']);
  } else if (pathname === '/app/sst/cumplimiento/condicionales') {
    targetPath = '/app/sst';
    extra.push(['seccion', 'condicionales']);
  } else if (pathname === '/app/sst/direccion/politica') {
    targetPath = '/app/sst/direccion';
    extra.push(['seccion', 'politica']);
  } else if (pathname === '/app/sst/direccion/actividad-economica') {
    targetPath = '/app/sst/direccion';
    extra.push(['seccion', 'actividad-economica']);
  } else if (pathname === '/app/sst/entorno-saludable') {
    targetPath = '/app/sst/salud';
    extra.push(['seccion', 'entorno']);
  } else if (pathname === '/app/sst/personas/comites') {
    targetPath = '/app/comites';
  } else if (pathname === '/app/convivencia') {
    targetPath = '/app/comites';
    extra.push(['seccion', 'convivencia']);
  } else if (pathname === '/app/mi-induccion') {
    targetPath = '/app/mi-perfil';
    extra.push(['seccion', 'induccion']);
  } else if (pathname === '/app/mi-capacitacion') {
    targetPath = '/app/mi-perfil';
    extra.push(['seccion', 'capacitacion']);
  } else if (pathname === '/app/estabilidad-laboral') {
    targetPath = '/app/colaboradores';
    extra.push(['seccion', 'estabilidad']);
  } else if (pathname === '/app/equipo/historial') {
    targetPath = '/app/colaboradores';
    extra.push(['seccion', 'historial']);
  } else if (pathname === '/app/sedes') {
    targetPath = '/app/estructura';
    extra.push(['seccion', 'sedes']);
  } else if (pathname === '/app/perfiles') {
    targetPath = '/app/estructura';
    extra.push(['seccion', 'perfiles']);
  } else if (pathname === '/app/th/estructura') {
    targetPath = '/app/estructura';
    extra.push(['seccion', 'estructura']);
  } else if (cargo) {
    targetPath = '/app/estructura';
    extra.push(['seccion', 'estructura'], ['cargo', cargo[1]!]);
  } else if (obligacion) {
    targetPath = '/app/cumplimiento';
    extra.push(['obligacion', obligacion[1]!]);
  } else if (pathname === '/app/cumplimiento/calendario') {
    targetPath = '/app/cumplimiento';
    extra.push(['seccion', 'calendario']);
  } else if (pathname === '/app/cumplimiento/cierre') {
    targetPath = '/app/cumplimiento';
    extra.push(['seccion', 'cierre']);
  } else if (pathname === '/app/reclutamiento/entrevistas') {
    targetPath = '/app/reclutamiento';
    extra.push(['seccion', 'entrevistas']);
  } else if (pathname === '/app/reclutamiento/metricas') {
    targetPath = '/app/reclutamiento';
    extra.push(['seccion', 'metricas']);
  }

  if (!targetPath) return to;

  const next = new URLSearchParams();
  for (const [key, value] of extra) {
    if (!next.has(key)) next.set(key, value);
  }
  for (const [key, value] of incoming.entries()) {
    if (!next.has(key)) next.set(key, value);
  }
  const query = next.toString();
  return `${targetPath}${query ? `?${query}` : ''}${hash}`;
}
