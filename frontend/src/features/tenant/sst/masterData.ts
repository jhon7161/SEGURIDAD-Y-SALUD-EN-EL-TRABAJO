import humanThreats from './humanThreats.json';
import { extraCases } from './sectorLibrary';
import { suggestions, scenarios } from './prevention';
export type Blueprint = {
  code: string;
  title: string;
  risk: string;
  steps: string;
  threat: boolean;
  sector?: string;
  origin?: string;
};
const names: Record<string, string> = {
  'BIO-01': 'Virus',
  'BIO-02': 'Bacterias',
  'BIO-03': 'Hongos',
  'BIO-04': 'Parásitos',
  'BIO-05': 'Fluidos corporales',
  'BIO-06': 'Picaduras y mordeduras',
  'BIO-07': 'Objetos cortopunzantes contaminados',
  'BIO-08': 'Residuos biosanitarios',
  'BIO-M01': 'Postura forzada',
  'BIO-M02': 'Movimientos repetitivos',
  'BIO-M03': 'Manipulación manual de cargas',
  'BIO-M04': 'Fuerza excesiva',
  'BIO-M05': 'Movilización de pacientes',
  'BIO-M06': 'Postura estática prolongada',
  'FIS-01': 'Ruido',
  'FIS-02': 'Iluminación',
  'FIS-03': 'Temperatura extrema',
  'FIS-04': 'Vibración',
  'FIS-05': 'Radiaciones ionizantes',
  'FIS-06': 'Radiaciones no ionizantes',
  'FIS-07': 'Presión atmosférica',
  'FIS-08': 'Exposición solar',
  'NAT-01': 'Sismo',
  'NAT-02': 'Inundación',
  'NAT-03': 'Deslizamiento',
  'NAT-04': 'Tormentas eléctricas',
  'NAT-05': 'Vendaval',
  'NAT-06': 'Precipitación intensa o granizada',
  'NAT-07': 'Actividad volcánica',
  'NAT-08': 'Tsunami',
  'NAT-09': 'Incendio forestal',
  'PSI-01': 'Carga mental',
  'PSI-02': 'Acoso laboral',
  'PSI-03': 'Turnos y jornadas',
  'PSI-04': 'Relaciones interpersonales',
  'PSI-05': 'Violencia de terceros',
  'PSI-06': 'Demandas emocionales',
  'PSI-07': 'Ambigüedad de rol',
  'PSI-08': 'Acoso sexual',
  'QUI-01': 'Polvos',
  'QUI-02': 'Vapores',
  'QUI-03': 'Gases',
  'QUI-04': 'Humos',
  'QUI-05': 'Nieblas',
  'QUI-06': 'Sustancias corrosivas',
  'QUI-07': 'Sustancias carcinógenas',
  'QUI-08': 'Fibras respirables',
  'QUI-09': 'Medicamentos peligrosos',
  'QUI-10': 'Plaguicidas',
  'SEG-01': 'Riesgo mecánico',
  'SEG-02': 'Riesgo eléctrico',
  'SEG-03': 'Riesgo locativo',
  'SEG-04': 'Trabajo en alturas',
  'SEG-05': 'Espacios confinados',
  'SEG-06': 'Riesgo de tránsito',
  'SEG-07': 'Incendio y explosión',
  'SEG-08': 'Atraco o agresión',
  'SEG-09': 'Izaje de cargas',
  'SEG-10': 'Excavaciones',
  'SEG-11': 'Trabajos en caliente',
  'SEG-12': 'Derrame de sustancias',
  'SEG-13': 'Liberación de energía almacenada',
  'SEG-14': 'Caída de objetos',
  'SEG-15': 'Atropello por equipos móviles',
};
const exposures: Record<string, string[]> = {
  BIO: [
    'Infección viral por exposición ocupacional',
    'Infección bacteriana',
    'Alergia o infección por esporas',
    'Parasitosis',
    'Salpicadura e infección',
    'Lesión, reacción alérgica o zoonosis',
    'Punción e infección',
    'Corte o contacto con material contaminado',
  ],
  'BIO-M': [
    'Lesión de espalda y cuello',
    'Tendinopatía',
    'Sobrecarga lumbar',
    'Lesión muscular',
    'Lesión por transferencia o caída',
    'Fatiga muscular',
  ],
  FIS: [
    'Pérdida auditiva',
    'Fatiga visual o accidente',
    'Estrés térmico',
    'Daño vascular o musculoesquelético',
    'Daño tisular o cáncer',
    'Daño ocular o cutáneo',
    'Barotrauma',
    'Quemadura o daño por UV',
  ],
  NAT: [
    'Golpe por caída de objetos',
    'Atrapamiento o ahogamiento',
    'Sepultamiento',
    'Descarga atmosférica',
    'Impacto de elementos sueltos',
    'Caída o impacto',
    'Exposición a ceniza',
    'Arrastre o ahogamiento',
    'Inhalación de humo o quemaduras',
  ],
  PSI: [
    'Fatiga y errores',
    'Daño psicológico por hostigamiento',
    'Fatiga y alteración del sueño',
    'Conflicto y estrés',
    'Agresión o trauma psicológico',
    'Agotamiento emocional',
    'Estrés por instrucciones incompatibles',
    'Violencia y afectación psicológica',
  ],
  QUI: [
    'Daño respiratorio',
    'Intoxicación por inhalación',
    'Asfixia o intoxicación',
    'Lesión respiratoria',
    'Irritación ocular y respiratoria',
    'Quemadura química',
    'Cáncer ocupacional',
    'Enfermedad pulmonar',
    'Exposición accidental o dérmica',
    'Intoxicación aguda o crónica',
  ],
  SEG: [
    'Atrapamiento o corte',
    'Electrocución o arco eléctrico',
    'Caída al mismo nivel',
    'Caída a distinto nivel',
    'Asfixia o atrapamiento',
    'Colisión o atropello',
    'Quemadura o lesión por onda expansiva',
    'Lesión o trauma psicológico',
    'Aplastamiento por carga',
    'Sepultamiento o caída',
    'Quemadura o incendio',
    'Contacto o inhalación accidental',
    'Arranque inesperado o aplastamiento',
    'Impacto o traumatismo',
    'Colisión con peatones',
  ],
};
const labels: Record<string, string> = {
  eliminacion: 'Eliminación',
  sustitucion: 'Sustitución',
  ingenieria: 'Ingeniería',
  administrativo: 'Administrativo',
  epp: 'EPP',
};
const guidance: Record<string, string> = {
  BIO: 'Identificar vías de exposición, higiene y ruta de reporte tras contacto',
  'BIO-M': 'Observar ciclos reales y ajustar esfuerzos, pausas y rotaciones',
  FIS: 'Evaluar intensidad y duración y verificar la eficacia del control con mediciones pertinentes',
  QUI: 'Revisar fichas de seguridad, incompatibilidades, exposición y respuesta ante incidentes',
  SEG: 'Verificar condiciones antes de iniciar y definir criterios de suspensión y respuesta',
  NAT: 'Revisar mapas locales, alertas, accesibilidad y simulacros por turno',
  PSI: 'Evaluar condiciones organizacionales con participación del personal y seguimiento confidencial',
};
function controls(code: string, group: string) {
  const [kind, text] = suggestions[code];
  const lines = [
    labels[kind] + ': ' + text,
    'Administrativo: ' + guidance[group],
  ];
  if (group === 'QUI' && kind !== 'sustitucion')
    lines.unshift(
      'Sustitución: evaluar alternativas menos peligrosas antes de adquirir el producto',
    );
  if (group === 'BIO-M' && kind !== 'eliminacion')
    lines.unshift(
      'Eliminación: rediseñar la tarea para suprimir el esfuerzo innecesario',
    );
  if (group === 'QUI')
    lines.push(
      'EPP: seleccionar protección compatible según sustancia, concentración y vía de exposición',
    );
  if (group === 'BIO')
    lines.push(
      'EPP: seleccionar barreras según contacto, salpicadura o exposición respiratoria',
    );
  if (code === 'FIS-01')
    lines.push('EPP: comprobar atenuación y ajuste de protectores auditivos');
  if (code === 'SEG-04')
    lines.push(
      'Ingeniería: priorizar protección colectiva contra caídas',
      'Administrativo: validar autorización, competencia y rescate antes del trabajo',
    );
  return lines.join('\n');
}
export const sectors: Record<string, string> = {
  Salud:
    'BIO-01 BIO-02 BIO-03 BIO-05 BIO-07 BIO-08 BIO-M05 QUI-09 FIS-05 PSI-06',
  Construcción:
    'SEG-04 SEG-09 SEG-10 SEG-14 SEG-11 QUI-01 FIS-04 FIS-08 SEG-02',
  Minería: 'QUI-01 QUI-03 FIS-01 FIS-04 SEG-05 SEG-10 SEG-13 SEG-15 NAT-03',
  Ganadería: 'BIO-02 BIO-04 BIO-06 BIO-05 FIS-08 BIO-M04 SEG-01 QUI-10',
  'INPEC y custodia': 'PSI-05 SEG-08 PSI-06 PSI-03 BIO-01 BIO-02 BIO-07 SEG-06',
  Aeronáutica: 'FIS-01 FIS-07 FIS-04 SEG-15 PSI-03 BIO-M03 QUI-02 SEG-07',
  Agricultura: 'QUI-10 BIO-06 FIS-08 SEG-01 BIO-M01 FIS-03 NAT-04',
  Manufactura: 'SEG-01 SEG-13 SEG-11 FIS-01 BIO-M02 QUI-04 QUI-05',
  'Transporte y logística': 'SEG-06 SEG-15 SEG-09 BIO-M03 PSI-03 SEG-14',
  Hidrocarburos: 'QUI-03 QUI-02 SEG-07 SEG-05 SEG-12 SEG-13',
  Educación: 'BIO-01 PSI-05 PSI-06 BIO-M01 FIS-01',
  'Oficinas y teletrabajo': 'BIO-M06 BIO-M02 FIS-02 PSI-01 PSI-07',
  'Alimentos y comercio': 'FIS-03 SEG-01 BIO-02 BIO-M03 SEG-08 QUI-06',
  'Energía y servicios públicos': 'SEG-02 SEG-04 SEG-05 SEG-13 NAT-04',
  'Residuos y saneamiento': 'BIO-08 BIO-07 BIO-02 QUI-03 SEG-15 SEG-05',
  'Marítimo y pesca': 'FIS-07 NAT-08 NAT-04 SEG-01 BIO-M03',
};
const sectorCases = [
  [
    '1',
    'Salud',
    'BIO-07',
    'Punción durante atención clínica',
    'Sustitución: evaluar dispositivos de seguridad. Ingeniería: disponer contenedores en el punto de uso. Administrativo: activar protocolo posexposición.',
  ],
  [
    '2',
    'Construcción',
    'QUI-01',
    'Inhalación de sílice en corte de concreto',
    'Ingeniería: evaluar corte húmedo y extracción localizada. Administrativo: medir exposición y restringir acceso.',
  ],
  [
    '3',
    'Minería',
    'QUI-03',
    'Atmósfera peligrosa en labores subterráneas',
    'Ingeniería: validar ventilación y monitoreo de gases. Administrativo: definir alarmas, suspensión y evacuación con el responsable técnico.',
  ],
  [
    '4',
    'Ganadería',
    'SEG-01',
    'Aplastamiento durante manejo de bovinos',
    'Ingeniería: separar recorridos mediante mangas y barreras. Administrativo: revisar instalaciones y capacitar en manejo animal.',
  ],
  [
    '5',
    'INPEC y custodia',
    'PSI-05',
    'Agresión durante custodia o traslado',
    'Ingeniería: verificar medios de alerta. Administrativo: revisar acompañamiento, comunicaciones y apoyo posterior al evento.',
  ],
  [
    '6',
    'Aeronáutica',
    'SEG-15',
    'Atropello en plataforma aeroportuaria',
    'Ingeniería: separar tránsito peatonal y equipos de tierra. Administrativo: coordinar movimientos y permisos con el operador.',
  ],
  [
    '7',
    'Aeronáutica',
    'FIS-01',
    'Exposición a turbinas en plataforma',
    'Ingeniería: evaluar aislamiento acústico. Administrativo: delimitar zonas y medir exposición. EPP: verificar ajuste y atenuación.',
  ],
  [
    '8',
    'Ganadería',
    'BIO-02',
    'Zoonosis por contacto con animales',
    'Ingeniería: separar zonas de atención animal. Administrativo: coordinar vigilancia veterinaria e higiene. EPP: seleccionar barreras según contacto.',
  ],
  [
    '9',
    'Minería',
    'NAT-03',
    'Desprendimiento en talud de explotación',
    'Ingeniería: verificar estabilidad con especialista. Administrativo: inspeccionar cambios y excluir zonas inestables.',
  ],
  [
    '10',
    'INPEC y custodia',
    'BIO-01',
    'Transmisión respiratoria en espacios colectivos',
    'Ingeniería: evaluar ventilación. Administrativo: coordinar detección y atención con sanidad.',
  ],
  [
    '11',
    'Salud',
    'BIO-M05',
    'Sobreesfuerzo al transferir pacientes',
    'Ingeniería: disponer ayudas de transferencia. Administrativo: valorar movilidad y apoyos requeridos antes de cada traslado.',
  ],
  [
    '12',
    'Construcción',
    'SEG-04',
    'Caída desde borde de losa',
    'Eliminación: prefabricar a nivel de suelo cuando proceda. Ingeniería: proteger bordes. Administrativo: verificar el plan de rescate.',
  ],
];
export function hazardCode(item: Blueprint) {
  return item.code.split(':')[0];
}
const common =
  'SEG-03 SEG-02 PSI-01 PSI-02 PSI-03 PSI-04 PSI-08 SEG-07 NAT-01 NAT-02';
export function relevant(item: Blueprint, sector: string) {
  if (!sector) return true;
  if (item.sector) return item.sector === sector;
  return (
    item.threat ||
    (common + ' ' + sectors[sector]).split(' ').includes(item.code)
  );
}
const extras = [
  [
    'Incendio forestal',
    'Coordinar alertas de humo y rutas con autoridades locales',
  ],
  [
    'Tsunami',
    'Validar mapas de inundación y puntos de evacuación con autoridades',
  ],
  [
    'Erupción volcánica',
    'Consultar alertas oficiales y prever continuidad ante caída de ceniza',
  ],
  ['Granizada', 'Evaluar cubiertas y refugios'],
  [
    'Emergencia médica',
    'Verificar acceso de ambulancias y disponibilidad de personal capacitado',
  ],
  ['Interrupción de comunicaciones', 'Probar medios alternos de alerta'],
  [
    'Derrumbe en mina',
    'Revisar rutas y coordinación con salvamento minero',
    'Minería',
  ],
  [
    'Estampida de ganado',
    'Verificar barreras, refugios y acceso de ayuda',
    'Ganadería',
  ],
  [
    'Alteración del orden en recinto penitenciario',
    'Coordinar protección y asistencia médica con la dirección del establecimiento',
    'INPEC y custodia',
  ],
  [
    'Emergencia en plataforma',
    'Verificar coordinación con el plan de emergencia del aeropuerto',
    'Aeronáutica',
  ],
  [
    'Falla de gases medicinales',
    'Validar respaldo y continuidad asistencial con ingeniería clínica',
    'Salud',
  ],
  [
    'Colapso de andamio',
    'Definir exclusión y coordinación con rescate especializado',
    'Construcción',
  ],
];
// Los códigos publicados se conservan al ampliar la biblioteca.
const response: Record<string, string> = {
  Sismo:
    'coordinar protección y recuento según el protocolo sísmico de la sede',
  Inundación:
    'activar rutas seguras definidas según las alertas y verificar personal aislado',
  Deslizamiento:
    'restringir accesos al área afectada y coordinar apoyo especializado',
  'Tormenta eléctrica':
    'aplicar el protocolo de suspensión y ubicación en refugios aprobados',
  Vendaval: 'activar el resguardo previsto y reportar daños en cubiertas',
  Incendio:
    'activar alarma y plan de evacuación, avisar a bomberos y realizar recuento',
  Explosión: 'activar ayuda externa y controlar el acceso a zonas afectadas',
  'Derrame químico':
    'avisar al equipo especializado y aplicar el plan específico de la sustancia',
  'Fuga de gas':
    'activar el protocolo de emergencia del gas y notificar a los servicios de respuesta',
  'Falla eléctrica':
    'activar continuidad operativa y solicitar atención del personal eléctrico autorizado',
  'Interrupción de agua':
    'activar suministro alternativo y priorizar los servicios críticos',
  'Brote infeccioso':
    'coordinar la atención con salud ocupacional y comunicar medidas validadas por salud pública',
  'Agresión o disturbios':
    'activar comunicación protegida y solicitar apoyo de las autoridades',
  'Accidente vial':
    'notificar ubicación a emergencias y activar el protocolo vial',
  'Colapso estructural':
    'solicitar rescate especializado e impedir reingresos no autorizados',
  'Incendio forestal':
    'coordinar con bomberos y aplicar instrucciones locales frente al humo',
  Tsunami: 'activar el plan costero y las rutas definidas por las autoridades',
  'Erupción volcánica':
    'coordinar protección ante ceniza y seguir alertas oficiales',
  Granizada: 'activar los refugios definidos y reportar daños',
  'Emergencia médica':
    'activar la cadena de asistencia y facilitar acceso del equipo de salud',
  'Interrupción de comunicaciones':
    'activar canales alternativos y confirmar recepción por turno',
  'Derrumbe en mina':
    'activar el plan minero y solicitar salvamento especializado',
  'Estampida de ganado':
    'activar la alerta y coordinar asistencia desde áreas protegidas',
  'Alteración del orden en recinto penitenciario':
    'activar coordinación institucional y asistencia humanitaria',
  'Emergencia en plataforma':
    'reportar al centro de operaciones y seguir las instrucciones del aeropuerto',
  'Falla de gases medicinales':
    'activar contingencia clínica y notificar a ingeniería y equipos asistenciales',
  'Colapso de andamio': 'activar rescate especializado y restringir el acceso',
};
export const library: Blueprint[] = [
  ...humanThreats,
  ...extraCases(names),
  // Los fenómenos naturales tienen su propia ficha de emergencia en scenarios y extras.
  ...Object.entries(names)
    .filter(([code]) => !code.startsWith('NAT-'))
    .map(([code, title]) => {
      const group = code.replace(/-?\d+$/, '');
      return {
        code,
        title,
        risk: exposures[group][Number(code.slice(-2)) - 1],
        steps: controls(code, group),
        threat: false,
      };
    }),
  ...sectorCases.map(([id, sector, base, risk, steps]) => ({
    code: base + ':' + id,
    sector,
    title: names[base],
    risk,
    steps: steps.replace(/\. (?=Ingeniería:|Administrativo:|EPP:)/g, '.\n'),
    threat: false,
  })),
  ...[...scenarios, ...extras].map((row, i) => {
    const [title, measure] = row;
    const origin =
      /Sismo|Inundación|Deslizamiento|Tormenta|Vendaval|forestal|Tsunami|volcánica|Granizada/.test(
        title,
      )
        ? 'natural'
        : /Brote|médica/.test(title)
          ? 'health'
          : /Agresión|penitenciario/.test(title)
            ? 'social'
            : 'technical';
    return {
      code: 'AME-' + (i + 1),
      title,
      risk: '',
      threat: true,
      origin,
      sector: row.length > 2 ? String(row[2]) : undefined,
      steps:
        'Antes: ' +
        measure +
        '.\nDurante: ' +
        (response[title] || 'activar el procedimiento específico de la sede') +
        '.\nDespués: verificar personas, daños y condiciones de retorno. Documentar y revisar el plan.',
    };
  }),
];
