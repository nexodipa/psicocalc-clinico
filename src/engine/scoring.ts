import { Answer, Band, Instrument, INSTRUMENTS, InstrumentId } from './instruments';

export class InvalidResponsesError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Respuestas inválidas: ${problems.join('; ')}`);
    this.name = 'InvalidResponsesError';
  }
}

export interface ScoreResult {
  instrument: InstrumentId;
  total: number;
  band: Band;
  /** Puntuación igual o superior al punto de corte de cribado positivo. */
  aboveCutoff: boolean;
  /** Solo PHQ-9: ítem 9 con cualquier respuesta distinta de «Ningún día». */
  item9Positive: boolean;
  /**
   * Solo PHQ-9: algoritmo de síndrome depresivo mayor del instrumento original
   * (≥5 ítems en «más de la mitad de los días» o más, contando el ítem 9 si es > 0,
   * y que uno de ellos sea el 1 o el 2). Es una ayuda de cribado, no un diagnóstico.
   */
  majorDepressionAlgorithm: boolean | null;
}

export function validateResponses(instrument: Instrument, responses: readonly number[]): string[] {
  const problems: string[] = [];
  if (responses.length !== instrument.items.length) {
    problems.push(`se esperaban ${instrument.items.length} respuestas y llegaron ${responses.length}`);
  }
  responses.forEach((r, i) => {
    if (!Number.isInteger(r) || r < 0 || r > 3) problems.push(`ítem ${i + 1}: valor ${String(r)} fuera de 0-3`);
  });
  return problems;
}

export function bandFor(instrument: Instrument, total: number): Band {
  const band = instrument.bands.find((b) => total >= b.min && total <= b.max);
  if (!band) throw new RangeError(`Puntuación ${total} fuera de rango para ${instrument.name}`);
  return band;
}

export function score(id: InstrumentId, responses: readonly number[]): ScoreResult {
  const instrument = INSTRUMENTS[id];
  const problems = validateResponses(instrument, responses);
  if (problems.length) throw new InvalidResponsesError(problems);

  const total = responses.reduce((a, b) => a + b, 0);
  const band = bandFor(instrument, total);

  let item9Positive = false;
  let majorDepressionAlgorithm: boolean | null = null;
  if (id === 'phq9') {
    item9Positive = responses[8] > 0;
    const symptomatic = responses.filter((r, i) => (i === 8 ? r >= 1 : r >= 2)).length;
    const coreSymptom = responses[0] >= 2 || responses[1] >= 2;
    majorDepressionAlgorithm = symptomatic >= 5 && coreSymptom;
  }

  return { instrument: id, total, band, aboveCutoff: total >= instrument.cutoff, item9Positive, majorDepressionAlgorithm };
}

/** Convierte una cadena de dígitos 0-3 («012301230») en respuestas. Ignora espacios y separadores. */
export function parseDigits(input: string, expected: number): { answers: Answer[]; invalid: string[] } {
  const cleaned = input.replace(/[\s,.;-]/g, '');
  const invalid = [...cleaned].filter((c) => !'0123'.includes(c));
  const answers = [...cleaned].filter((c) => '0123'.includes(c)).map((c) => Number(c) as Answer);
  return { answers: answers.slice(0, expected), invalid };
}
