export type DiscDimension = 'D' | 'I' | 'S' | 'C';

export interface DiscOption {
  value: DiscDimension;
  label: string;
}

export interface DiscQuestion {
  id: number;
  prompt: string;
  options: DiscOption[];
}

export interface DiscAnswer {
  question_id: number;
  most: DiscDimension;
  least: DiscDimension;
}

export interface DiscScore {
  raw: Record<DiscDimension, number>;
  percentages: Record<DiscDimension, number>;
  profile_code: string;
  profile_name: string;
  score: number;
}

export const DISC_DIMENSIONS: Record<
  DiscDimension,
  { label: string; description: string }
> = {
  D: {
    label: 'Dominancia',
    description:
      'Orientación a resultados, decisión, iniciativa y manejo de desafíos.',
  },
  I: {
    label: 'Influencia',
    description:
      'Comunicación, persuasión, entusiasmo y construcción de relaciones.',
  },
  S: {
    label: 'Estabilidad',
    description:
      'Constancia, empatía, colaboración y búsqueda de armonía.',
  },
  C: {
    label: 'Concienzudo',
    description:
      'Análisis, precisión, método y cumplimiento de normas y estándares.',
  },
};

export const DISC_QUESTIONS: DiscQuestion[] = [
  {
    id: 1,
    prompt: 'Al iniciar un proyecto, mi primera reacción es...',
    options: [
      { value: 'D', label: 'Tomar el control y definir el rumbo' },
      { value: 'I', label: 'Contagiar entusiasmo y sumar al equipo' },
      { value: 'S', label: 'Escuchar y cuidar la estabilidad del grupo' },
      { value: 'C', label: 'Analizar datos, riesgos y detalles' },
    ],
  },
  {
    id: 2,
    prompt: 'Cuando hay un desacuerdo en el equipo...',
    options: [
      { value: 'D', label: 'Defiendo mi posición con firmeza' },
      { value: 'I', label: 'Busco convencer y mantener la energía' },
      { value: 'S', label: 'Procuro que todos se sientan escuchados' },
      { value: 'C', label: 'Aporto hechos y criterios objetivos' },
    ],
  },
  {
    id: 3,
    prompt: 'Mi ritmo natural de trabajo es...',
    options: [
      { value: 'D', label: 'Rápido, directo y orientado a resultados' },
      { value: 'I', label: 'Dinámico, social y conversado' },
      { value: 'S', label: 'Constante, tranquilo y sostenido' },
      { value: 'C', label: 'Metódico, ordenado y preciso' },
    ],
  },
  {
    id: 4,
    prompt: 'Lo que más me motiva es...',
    options: [
      { value: 'D', label: 'Alcanzar metas exigentes' },
      { value: 'I', label: 'Ser reconocido e influir en otros' },
      { value: 'S', label: 'Sentir estabilidad y pertenencia' },
      { value: 'C', label: 'Hacer las cosas con calidad y exactitud' },
    ],
  },
  {
    id: 5,
    prompt: 'Frente a un cambio inesperado...',
    options: [
      { value: 'D', label: 'Lo enfrento y tomo decisiones rápidas' },
      { value: 'I', label: 'Lo comunico y busco aliados' },
      { value: 'S', label: 'Lo asimilo con calma y apoyo al grupo' },
      { value: 'C', label: 'Lo analizo antes de actuar' },
    ],
  },
  {
    id: 6,
    prompt: 'Mi forma de comunicarme suele ser...',
    options: [
      { value: 'D', label: 'Breve, directa y al grano' },
      { value: 'I', label: 'Expresiva, cercana y persuasiva' },
      { value: 'S', label: 'Amable, pausada y conciliadora' },
      { value: 'C', label: 'Detallada, estructurada y precisa' },
    ],
  },
  {
    id: 7,
    prompt: 'Cuando hay presión o conflicto...',
    options: [
      { value: 'D', label: 'Me enfoco en resolver y avanzar' },
      { value: 'I', label: 'Busco apoyo y mantengo el ánimo' },
      { value: 'S', label: 'Mantengo la calma y protejo al equipo' },
      { value: 'C', label: 'Reviso el plan y los procedimientos' },
    ],
  },
  {
    id: 8,
    prompt: 'Mi mayor fortaleza es...',
    options: [
      { value: 'D', label: 'La determinación' },
      { value: 'I', label: 'La persuasión' },
      { value: 'S', label: 'La paciencia' },
      { value: 'C', label: 'La precisión' },
    ],
  },
  {
    id: 9,
    prompt: 'Lo que más me cuesta es...',
    options: [
      { value: 'D', label: 'Delegar y esperar resultados' },
      { value: 'I', label: 'Escuchar sin intervenir' },
      { value: 'S', label: 'Decir que no o generar tensión' },
      { value: 'C', label: 'Improvisar sin información' },
    ],
  },
  {
    id: 10,
    prompt: 'Dentro de un equipo, normalmente...',
    options: [
      { value: 'D', label: 'Lidero y marco el camino' },
      { value: 'I', label: 'Animo y conecto a las personas' },
      { value: 'S', label: 'Colaboro y sostengo al grupo' },
      { value: 'C', label: 'Organizo y cuido la calidad' },
    ],
  },
  {
    id: 11,
    prompt: 'Tomo decisiones...',
    options: [
      { value: 'D', label: 'Rápido, con foco en el resultado' },
      { value: 'I', label: 'Con intuición y sentido humano' },
      { value: 'S', label: 'Consultando y buscando consenso' },
      { value: 'C', label: 'Con datos y análisis previo' },
    ],
  },
  {
    id: 12,
    prompt: 'Mi enfoque principal es...',
    options: [
      { value: 'D', label: 'Lograr resultados' },
      { value: 'I', label: 'Las personas y las relaciones' },
      { value: 'S', label: 'La estabilidad y el trabajo en equipo' },
      { value: 'C', label: 'Las normas, el método y la calidad' },
    ],
  },
  {
    id: 13,
    prompt: 'Cuando debo aprender algo nuevo...',
    options: [
      { value: 'D', label: 'Voy directo a la práctica' },
      { value: 'I', label: 'Busco a alguien que me explique' },
      { value: 'S', label: 'Aprendo paso a paso y sin prisa' },
      { value: 'C', label: 'Estudio la teoría y los detalles' },
    ],
  },
  {
    id: 14,
    prompt: 'Mi espacio de trabajo suele ser...',
    options: [
      { value: 'D', label: 'Lo necesario para avanzar rápido' },
      { value: 'I', label: 'Cómodo y lleno de cosas que me gustan' },
      { value: 'S', label: 'Ordenado y tranquilo' },
      { value: 'C', label: 'Organizado y con cada cosa en su lugar' },
    ],
  },
  {
    id: 15,
    prompt: 'Al planear un viaje...',
    options: [
      { value: 'D', label: 'Decido el destino y reservo' },
      { value: 'I', label: 'Invito a otros y busco planes' },
      { value: 'S', label: 'Prefiero un plan tranquilo y flexible' },
      { value: 'C', label: 'Reviso rutas, presupuesto y detalles' },
    ],
  },
  {
    id: 16,
    prompt: 'Si un compañero comete un error...',
    options: [
      { value: 'D', label: 'Le digo directamente qué corregir' },
      { value: 'I', label: 'Lo animo y busco una solución juntos' },
      { value: 'S', label: 'Lo escucho y lo apoyo' },
      { value: 'C', label: 'Reviso el proceso para que no se repita' },
    ],
  },
  {
    id: 17,
    prompt: 'Mi relación con las reglas es...',
    options: [
      { value: 'D', label: 'Las uso si ayudan al resultado' },
      { value: 'I', label: 'Las flexibilizo según la persona' },
      { value: 'S', label: 'Las sigo para mantener la armonía' },
      { value: 'C', label: 'Las respeto y verifico su cumplimiento' },
    ],
  },
  {
    id: 18,
    prompt: 'Cuando tengo que hablar en público...',
    options: [
      { value: 'D', label: 'Voy al punto y busco convencer' },
      { value: 'I', label: 'Disfruto y conecto con la audiencia' },
      { value: 'S', label: 'Hablo con calma y cercanía' },
      { value: 'C', label: 'Preparo datos y una estructura clara' },
    ],
  },
  {
    id: 19,
    prompt: 'Frente al reconocimiento...',
    options: [
      { value: 'D', label: 'Lo veo como una meta cumplida' },
      { value: 'I', label: 'Me motiva y me gusta compartirlo' },
      { value: 'S', label: 'Me da tranquilidad y pertenencia' },
      { value: 'C', label: 'Prefiero que se reconozca la calidad del trabajo' },
    ],
  },
  {
    id: 20,
    prompt: 'En una crisis...',
    options: [
      { value: 'D', label: 'Asumo el mando y actúo' },
      { value: 'I', label: 'Mantengo el ánimo y coordino al grupo' },
      { value: 'S', label: 'Protejo a las personas y mantengo la calma' },
      { value: 'C', label: 'Sigo el protocolo y evalúo riesgos' },
    ],
  },
];

const PROFILE_NAMES: Record<string, string> = {
  DI: 'Impulsor',
  DS: 'Ejecutor',
  DC: 'Estratega',
  ID: 'Comunicador',
  IS: 'Inspirador',
  IC: 'Consejero',
  SD: 'Colaborador',
  SI: 'Integrador',
  SC: 'Planificador',
  CD: 'Analista',
  CI: 'Especialista',
  CS: 'Organizador',
};

export class DiscValidationError extends Error {}

export function scoreDiscAnswers(answers: DiscAnswer[]): DiscScore {
  if (!Array.isArray(answers) || answers.length !== DISC_QUESTIONS.length) {
    throw new DiscValidationError(
      `La prueba DISC requiere responder las ${DISC_QUESTIONS.length} preguntas.`,
    );
  }

  const questions = new Map(DISC_QUESTIONS.map((question) => [question.id, question]));
  const seen = new Set<number>();
  const raw: Record<DiscDimension, number> = { D: 0, I: 0, S: 0, C: 0 };

  for (const answer of answers) {
    const question = questions.get(answer.question_id);
    if (!question) {
      throw new DiscValidationError('La prueba contiene una pregunta inválida.');
    }
    if (seen.has(answer.question_id)) {
      throw new DiscValidationError('No se puede responder dos veces la misma pregunta.');
    }
    const options = new Set(question.options.map((option) => option.value));
    if (!options.has(answer.most) || !options.has(answer.least)) {
      throw new DiscValidationError('Las opciones seleccionadas no son válidas.');
    }
    if (answer.most === answer.least) {
      throw new DiscValidationError(
        'Debes elegir una opción diferente para “más” y “menos” en cada pregunta.',
      );
    }
    seen.add(answer.question_id);
    raw[answer.most] += 2;
    raw[answer.least] -= 1;
  }

  if (seen.size !== DISC_QUESTIONS.length) {
    throw new DiscValidationError('Debes responder todas las preguntas de la prueba.');
  }

  const values = Object.values(raw);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const percentages: Record<DiscDimension, number> = { D: 0, I: 0, S: 0, C: 0 };
  for (const dimension of ['D', 'I', 'S', 'C'] as const) {
    percentages[dimension] =
      max === min
        ? 50
        : Math.round(((raw[dimension] - min) / (max - min)) * 100);
  }

  const order: DiscDimension[] = ['D', 'I', 'S', 'C'];
  const sorted = [...order].sort(
    (a, b) =>
      percentages[b] - percentages[a] || order.indexOf(a) - order.indexOf(b),
  );
  const profileCode = `${sorted[0]}${sorted[1]}`;
  return {
    raw,
    percentages,
    profile_code: profileCode,
    profile_name: PROFILE_NAMES[profileCode] ?? 'Perfil combinado',
    score: percentages[sorted[0]!] ?? 0,
  };
}
