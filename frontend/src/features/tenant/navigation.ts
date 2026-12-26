export type Destination = { label: string; to: string };
export type Section = { label: string; items: Destination[] };
export type Area = { label: string; sections: Section[] };

interface Access {
  has: (permission: string) => boolean;
  employee: boolean;
  auditor: boolean;
  canReview: boolean;
  canHire: boolean;
  canStructure: boolean;
  committees: boolean;
  pesv: boolean;
}

export function buildNavigation({
  has,
  employee,
  auditor,
  canReview,
  canHire,
  canStructure,
  committees,
  pesv,
}: Access) {
  const modules: Area[] = [];
  function area(label: string) {
    const sections: Section[] = [];
    modules.push({ label, sections });
    return (label: string, ...entries: [string, string, boolean?][]) => {
      const items = entries
        .filter(([, , enabled]) => enabled !== false)
        .map(([name, route]) => ({ label: name, to: '/app' + route }));
      if (items.length) sections.push({ label, items });
    };
  }
  const sst = area('SG-SST');
  const read = has('sst.read'),
    manage = has('sst.manage'),
    people = has('employee.read'),
    settings = has('settings.read');
  const hub = '/sst?seccion=';
  if (auditor) {
    sst(
      'Auditoría',
      ['Panel de auditoría', hub + 'auditoria'],
      ['Cumplimiento anual', '/cumplimiento', has('compliance.read')],
    );
    return modules;
  }
  sst(
    'Inicio',
    ['Resumen', '', settings],
    ['Ciclo anual', hub + 'ciclo', read],
  );
  sst(
    'Dirección SST',
    ['Política', '/sst/direccion', read || employee || settings || people],
    ['Rendición de cuentas', '/sst/direccion/rendicion', read],
  );
  if (read) {
    sst('Planificación', ['Diseño anual', hub + 'diseno']);
    sst(
      'Gestión legal',
      ['Normas y prevención', hub + 'revision'],
      ['Requisitos condicionales', hub + 'condicionales'],
    );
  }
  sst('Comités', [
    committees ? 'Comités y convivencia' : 'Canal confidencial',
    committees ? '/comites' : '/comites?seccion=convivencia&vista=gestion',
    committees || employee || settings || people,
  ]);
  if (read) sst('Gestión de riesgos', ['Riesgos y matrices', '/sst/riesgos']);
  sst('Medicina laboral', [
    'Salud ocupacional',
    '/sst/salud',
    read || has('sst.medical.read'),
  ]);
  if (read) {
    sst(
      'Seguridad industrial',
      ['Inspecciones', '/sst/inspecciones'],
      ['EPP', '/sst/operacion/epp'],
    );
  }
  sst(
    'Capacitación',
    ['Plan anual', hub + 'diseno&paso=capacitacion', read],
    ['Inducción', '/sst/personas/induccion', manage],
  );
  if (read) sst('Emergencias', ['Plan de emergencias', '/sst/emergencias']);
  sst('Eventos laborales', [
    'Accidentes y enfermedades',
    '/sst/eventos',
    read || manage,
  ]);
  sst(
    'Comunicación',
    [
      'Canales y reportes',
      read ? '/sst/comunicacion' : '/sst/comunicacion?caso=nuevo',
      read || employee,
    ],
    ['Casos', '/sst/casos', read],
  );
  if (read) {
    sst('Indicadores', ['Indicadores', hub + 'mediciones']);
    sst('Auditorías', ['Panel de auditoría', hub + 'auditoria']);
    sst('Mejora continua', ['Acciones y seguimiento', '/sst/mejora']);
  }
  if (pesv) sst('Seguridad vial', ['PESV', '/pesv']);
  if (has('compliance.read'))
    sst('Cumplimiento', ['Cumplimiento anual', '/cumplimiento']);
  if (read)
    sst(
      'PHVA',
      ['Estándares mínimos', hub + 'mapa'],
      ['Guía por fases', '/sst/ruta'],
    );
  sst(
    'Administración',
    ['Configuración', '/configuracion', settings],
    ['Usuarios', '/usuarios', has('membership.read')],
    ['Roles', '/roles', has('role.read')],
  );
  const th = area('Talento Humano');
  th('Organización', ['Estructura y cargos', '/estructura', canStructure]);
  th('Selección', ['Reclutamiento', '/reclutamiento', has('recruitment.read')]);
  th(
    'Vinculación',
    ['Pendientes', '/onboarding', people],
    ['Afiliaciones', '/afiliaciones', people || employee],
    ['Vencimientos', '/vencimientos', people || employee],
  );
  th('Trabajadores', ['Directorio', '/colaboradores', people]);
  th('Novedades', [
    'Solicitudes',
    '/novedades',
    canReview || (employee && has('employee_request.read')),
  ]);
  th('Mi perfil', ['Mis datos', '/mi-perfil', employee]);
  const payroll = area('Nómina');
  if (has('nm.shift.manage'))
    payroll(
      'Turnos',
      ['Cuadro de turnos', '/turnos'],
      ['Plantillas', '/turnos#plantillas'],
      ['Asignación', '/turnos#asignacion'],
      ['Liquidación', '/turnos#liquidacion'],
    );
  if (has('nm.payroll.read') || has('nm.payroll.manage'))
    payroll(
      'Nómina mensual',
      ['Periodos', '/nomina'],
      ['Conceptos', '/nomina#payroll-concepts-title'],
    );
  const legal = area('Jurídica');
  if (has('contract.read'))
    legal(
      'Contratos',
      ['Resumen', '/juridica'],
      ['Pendientes de contrato', '/juridica#pendientes', canHire],
      ['Consulta y vencimientos', '/juridica#contratos'],
    );
  return modules.filter((m) => m.sections.length);
}

export function resolveNavigation(
  modules: Area[],
  pathname: string,
  search: string,
  hash: string,
) {
  const params = new URLSearchParams(search);
  if (['/app/sst/campana', '/app/sst/ronda-mensual'].includes(pathname))
    pathname = '/app/sst/ruta';
  if (pathname === '/app/sst') {
    if (params.get('seccion') === 'estandares') params.set('seccion', 'mapa');
    if (!params.has('seccion')) params.set('seccion', 'ciclo');
  }
  let best = -1;
  let result: { area: Area; section: Section; item: Destination } | undefined;
  for (const area of modules)
    for (const section of area.sections)
      for (const item of section.items) {
        const [url, anchor] = item.to.split('#');
        const [path, query] = url.split('?');
        if (
          path !== pathname &&
          !(
            path !== '/app' &&
            path !== '/app/sst' &&
            pathname.startsWith(path + '/')
          )
        )
          continue;
        if (anchor && hash !== '#' + anchor) continue;
        if (
          !Array.from(new URLSearchParams(query)).every(
            ([key, value]) => params.get(key) === value,
          )
        )
          continue;
        if (item.to.length > best) {
          best = item.to.length;
          result = { area, section, item };
        }
      }
  return result;
}

export function destination(to: string, year: string) {
  if (!/^20\d\d$/.test(year) || !to.startsWith('/app/sst')) return to;
  return to + (to.includes('?') ? '&' : '?') + 'year=' + year;
}
