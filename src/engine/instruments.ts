/**
 * PHQ-9 y GAD-7: instrumentos de cribado de uso libre.
 * Desarrollados por Spitzer, Williams, Kroenke y colegas con una beca educativa de Pfizer Inc.
 * Pfizer indica en los formularios: «No se requiere permiso para reproducir, traducir, mostrar o distribuir».
 *
 * Los textos en español siguen la versión de Pfizer «Spanish for the USA», la misma que circula
 * en los formularios publicados por servicios de salud. Existen otras adaptaciones al español con
 * redacción distinta; si el centro usa una versión validada propia, hay que sustituir estos textos
 * y no mezclar versiones entre evaluaciones de un mismo paciente.
 */

export type InstrumentId = 'phq9' | 'gad7';
export type Answer = 0 | 1 | 2 | 3;

export interface Band {
  label: string;
  min: number;
  max: number;
}

export interface Instrument {
  id: InstrumentId;
  name: string;
  fullName: string;
  stem: string;
  items: readonly string[];
  maxScore: number;
  bands: readonly Band[];
  /** Punto de corte de cribado positivo (>= cutoff). */
  cutoff: number;
  functionalQuestion: string;
  source: string;
}

export const ANSWER_OPTIONS: ReadonlyArray<{ value: Answer; label: string }> = [
  { value: 0, label: 'Ningún día' },
  { value: 1, label: 'Varios días' },
  { value: 2, label: 'Más de la mitad de los días' },
  { value: 3, label: 'Casi todos los días' },
];

export const FUNCTIONAL_OPTIONS = [
  'No ha sido difícil',
  'Un poco difícil',
  'Muy difícil',
  'Extremadamente difícil',
] as const;

const FUNCTIONAL_QUESTION =
  'Si marcó cualquiera de los problemas, ¿qué tanta dificultad le han dado estos problemas para hacer su trabajo, encargarse de las tareas del hogar, o llevarse bien con otras personas?';

export const PHQ9: Instrument = {
  id: 'phq9',
  name: 'PHQ-9',
  fullName: 'Cuestionario sobre la salud del paciente (PHQ-9)',
  stem: 'Durante las últimas 2 semanas, ¿qué tan seguido ha tenido molestias debido a los siguientes problemas?',
  items: [
    'Poco interés o placer en hacer cosas',
    'Se ha sentido decaído(a), deprimido(a) o sin esperanzas',
    'Ha tenido dificultad para quedarse o permanecer dormido(a), o ha dormido demasiado',
    'Se ha sentido cansado(a) o con poca energía',
    'Sin apetito o ha comido en exceso',
    'Se ha sentido mal con usted mismo(a) – o que es un fracaso o que ha quedado mal con usted mismo(a) o con su familia',
    'Ha tenido dificultad para concentrarse en ciertas actividades, tales como leer el periódico o ver la televisión',
    '¿Se ha movido o hablado tan lento que otras personas podrían haberlo notado? o lo contrario – muy inquieto(a) o agitado(a) que ha estado moviéndose mucho más de lo normal',
    'Pensamientos de que estaría mejor muerto(a) o de lastimarse de alguna manera',
  ],
  maxScore: 27,
  bands: [
    { label: 'Mínima', min: 0, max: 4 },
    { label: 'Leve', min: 5, max: 9 },
    { label: 'Moderada', min: 10, max: 14 },
    { label: 'Moderadamente grave', min: 15, max: 19 },
    { label: 'Grave', min: 20, max: 27 },
  ],
  cutoff: 10,
  functionalQuestion: FUNCTIONAL_QUESTION,
  source: 'Kroenke, Spitzer y Williams (2001), J Gen Intern Med 16:606-613.',
};

export const GAD7: Instrument = {
  id: 'gad7',
  name: 'GAD-7',
  fullName: 'Escala de trastorno de ansiedad generalizada (GAD-7)',
  stem: 'Durante las últimas 2 semanas, ¿qué tan seguido ha tenido molestias debido a los siguientes problemas?',
  items: [
    'Se ha sentido nervioso(a), ansioso(a) o con los nervios de punta',
    'No ha sido capaz de parar o controlar su preocupación',
    'Se ha preocupado demasiado por motivos diferentes',
    'Ha tenido dificultad para relajarse',
    'Se ha sentido tan inquieto(a) que no ha podido quedarse quieto(a)',
    'Se ha molestado o irritado fácilmente',
    'Ha tenido miedo de que algo terrible fuera a pasar',
  ],
  maxScore: 21,
  bands: [
    { label: 'Mínima', min: 0, max: 4 },
    { label: 'Leve', min: 5, max: 9 },
    { label: 'Moderada', min: 10, max: 14 },
    { label: 'Grave', min: 15, max: 21 },
  ],
  cutoff: 10,
  functionalQuestion: FUNCTIONAL_QUESTION,
  source: 'Spitzer, Kroenke, Williams y Löwe (2006), Arch Intern Med 166:1092-1097.',
};

export const INSTRUMENTS: Record<InstrumentId, Instrument> = { phq9: PHQ9, gad7: GAD7 };
export const INSTRUMENT_LIST: readonly Instrument[] = [PHQ9, GAD7];
