import { InstrumentId, INSTRUMENTS } from './instruments';
import { score, ScoreResult } from './scoring';

export interface Profile {
  name: string;
  /** Número de registro profesional (SENESCYT / ACESS u otro). Se deja vacío hasta tenerlo. */
  registration: string;
  center: string;
}

export interface Patient {
  id: string;
  /** Código interno. Se recomienda un código y no el nombre completo. */
  code: string;
  name?: string;
  birthYear?: number;
  notes?: string;
  createdAt: string;
}

export interface Evaluation {
  id: string;
  patientId: string;
  instrument: InstrumentId;
  /** Fecha de aplicación, AAAA-MM-DD. */
  date: string;
  responses: number[];
  /** Pregunta de funcionamiento: índice 0-3 en FUNCTIONAL_OPTIONS. */
  functional?: number;
  note?: string;
}

export interface VaultData {
  version: 1;
  profile: Profile;
  patients: Patient[];
  evaluations: Evaluation[];
}

export const emptyVault = (): VaultData => ({
  version: 1,
  profile: { name: '', registration: '', center: '' },
  patients: [],
  evaluations: [],
});

export const newId = (): string => crypto.randomUUID();
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function addPatient(data: VaultData, p: Omit<Patient, 'id' | 'createdAt'>, now = new Date()): VaultData {
  const code = p.code.trim();
  if (!code) throw new Error('El paciente necesita un código.');
  if (data.patients.some((x) => x.code.toLowerCase() === code.toLowerCase())) {
    throw new Error(`Ya existe un paciente con el código «${code}».`);
  }
  const patient: Patient = { ...p, code, id: newId(), createdAt: now.toISOString() };
  return { ...data, patients: [...data.patients, patient] };
}

export function updatePatient(data: VaultData, id: string, patch: Partial<Omit<Patient, 'id' | 'createdAt'>>): VaultData {
  if (patch.code !== undefined) {
    const code = patch.code.trim();
    if (!code) throw new Error('El paciente necesita un código.');
    if (data.patients.some((x) => x.id !== id && x.code.toLowerCase() === code.toLowerCase())) {
      throw new Error(`Ya existe un paciente con el código «${code}».`);
    }
    patch = { ...patch, code };
  }
  return { ...data, patients: data.patients.map((p) => (p.id === id ? { ...p, ...patch } : p)) };
}

/** Borra el paciente y todas sus evaluaciones. */
export function deletePatient(data: VaultData, id: string): VaultData {
  return {
    ...data,
    patients: data.patients.filter((p) => p.id !== id),
    evaluations: data.evaluations.filter((e) => e.patientId !== id),
  };
}

export function addEvaluation(data: VaultData, e: Omit<Evaluation, 'id'>): VaultData {
  if (!data.patients.some((p) => p.id === e.patientId)) throw new Error('Paciente inexistente.');
  if (!ISO_DATE.test(e.date) || Number.isNaN(Date.parse(e.date))) throw new Error('Fecha inválida (AAAA-MM-DD).');
  score(e.instrument, e.responses); // lanza si las respuestas no son válidas
  return { ...data, evaluations: [...data.evaluations, { ...e, id: newId() }] };
}

export function deleteEvaluation(data: VaultData, id: string): VaultData {
  return { ...data, evaluations: data.evaluations.filter((e) => e.id !== id) };
}

export interface SeriesPoint {
  evaluation: Evaluation;
  result: ScoreResult;
  /** Diferencia con la evaluación anterior del mismo instrumento; null en la primera. */
  delta: number | null;
}

/** Evaluaciones de un paciente en un instrumento, de la más antigua a la más reciente. */
export function series(data: VaultData, patientId: string, instrument: InstrumentId): SeriesPoint[] {
  const evals = data.evaluations
    .filter((e) => e.patientId === patientId && e.instrument === instrument)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return evals.map((evaluation, i) => {
    const result = score(instrument, evaluation.responses);
    const prev = i > 0 ? score(instrument, evals[i - 1].responses).total : null;
    return { evaluation, result, delta: prev === null ? null : result.total - prev };
  });
}

/**
 * Lectura del cambio entre dos evaluaciones consecutivas.
 * Solo el PHQ-9 tiene un criterio publicado que aplicamos: un cambio de 5 o más puntos suele
 * considerarse clínicamente relevante (Löwe et al., 2004, Med Care 42:1194-1201).
 * Para el GAD-7 no se emite etiqueta: se muestra la diferencia sin interpretarla.
 */
export function changeLabel(instrument: InstrumentId, delta: number | null): string | null {
  if (delta === null) return null;
  if (instrument !== 'phq9') return null;
  if (delta <= -5) return 'Mejoría clínicamente relevante';
  if (delta >= 5) return 'Empeoramiento clínicamente relevante';
  return 'Sin cambio relevante';
}

export const instrumentName = (id: InstrumentId): string => INSTRUMENTS[id].name;

/** Valida la forma de unos datos descifrados antes de usarlos (copias manipuladas o de otra versión). */
export function assertVaultData(raw: unknown): VaultData {
  const d = raw as Partial<VaultData> | null;
  if (!d || d.version !== 1 || !Array.isArray(d.patients) || !Array.isArray(d.evaluations) || !d.profile) {
    throw new Error('Los datos de la bóveda no tienen el formato esperado.');
  }
  for (const e of d.evaluations) score(e.instrument, e.responses);
  return d as VaultData;
}
