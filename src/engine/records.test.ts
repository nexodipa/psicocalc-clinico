import { describe, expect, it } from 'vitest';
import {
  addEvaluation,
  addPatient,
  assertVaultData,
  changeLabel,
  deleteEvaluation,
  deletePatient,
  emptyVault,
  series,
  updatePatient,
  VaultData,
} from './records';

const ok9 = [1, 1, 1, 1, 1, 1, 1, 1, 0];

function withPatient(): { data: VaultData; id: string } {
  const data = addPatient(emptyVault(), { code: 'P-001' });
  return { data, id: data.patients[0].id };
}

describe('pacientes', () => {
  it('rechaza código vacío y duplicado sin distinguir mayúsculas', () => {
    const { data } = withPatient();
    expect(() => addPatient(data, { code: '  ' })).toThrow(/código/);
    expect(() => addPatient(data, { code: 'p-001' })).toThrow(/Ya existe/);
  });
  it('actualizar respeta la unicidad del código', () => {
    let { data, id } = withPatient();
    data = addPatient(data, { code: 'P-002' });
    expect(() => updatePatient(data, id, { code: 'P-002' })).toThrow(/Ya existe/);
    expect(updatePatient(data, id, { code: 'P-001' }).patients[0].code).toBe('P-001');
  });
  it('borrar un paciente borra sus evaluaciones y no las de otros', () => {
    let { data, id } = withPatient();
    data = addPatient(data, { code: 'P-002' });
    const other = data.patients[1].id;
    data = addEvaluation(data, { patientId: id, instrument: 'phq9', date: '2026-01-10', responses: ok9 });
    data = addEvaluation(data, { patientId: other, instrument: 'gad7', date: '2026-01-11', responses: [1, 1, 1, 1, 1, 1, 1] });
    data = deletePatient(data, id);
    expect(data.patients).toHaveLength(1);
    expect(data.evaluations).toHaveLength(1);
    expect(data.evaluations[0].patientId).toBe(other);
  });
});

describe('evaluaciones', () => {
  it('rechaza fecha inválida, paciente inexistente y respuestas inválidas', () => {
    const { data, id } = withPatient();
    expect(() => addEvaluation(data, { patientId: id, instrument: 'phq9', date: '10/01/2026', responses: ok9 })).toThrow(/Fecha/);
    expect(() => addEvaluation(data, { patientId: id, instrument: 'phq9', date: '2026-13-45', responses: ok9 })).toThrow(/Fecha/);
    expect(() => addEvaluation(data, { patientId: 'x', instrument: 'phq9', date: '2026-01-10', responses: ok9 })).toThrow(/inexistente/);
    expect(() => addEvaluation(data, { patientId: id, instrument: 'phq9', date: '2026-01-10', responses: [1, 2] })).toThrow();
  });
  it('la serie sale ordenada por fecha aunque se carguen desordenadas, con diferencias', () => {
    let { data, id } = withPatient();
    const mk = (date: string, v: number) => ({ patientId: id, instrument: 'phq9' as const, date, responses: [v, v, v, 0, 0, 0, 0, 0, 0] });
    data = addEvaluation(data, mk('2026-03-01', 1)); // 3
    data = addEvaluation(data, mk('2026-01-01', 3)); // 9
    data = addEvaluation(data, mk('2026-02-01', 2)); // 6
    const s = series(data, id, 'phq9');
    expect(s.map((p) => p.result.total)).toEqual([9, 6, 3]);
    expect(s.map((p) => p.delta)).toEqual([null, -3, -3]);
  });
  it('la serie no mezcla instrumentos ni pacientes', () => {
    let { data, id } = withPatient();
    data = addPatient(data, { code: 'P-002' });
    data = addEvaluation(data, { patientId: id, instrument: 'phq9', date: '2026-01-01', responses: ok9 });
    data = addEvaluation(data, { patientId: id, instrument: 'gad7', date: '2026-01-01', responses: [1, 1, 1, 1, 1, 1, 1] });
    data = addEvaluation(data, { patientId: data.patients[1].id, instrument: 'phq9', date: '2026-01-02', responses: ok9 });
    expect(series(data, id, 'phq9')).toHaveLength(1);
    expect(series(data, id, 'gad7')).toHaveLength(1);
  });
  it('borrar una evaluación solo quita esa', () => {
    let { data, id } = withPatient();
    data = addEvaluation(data, { patientId: id, instrument: 'phq9', date: '2026-01-01', responses: ok9 });
    data = addEvaluation(data, { patientId: id, instrument: 'phq9', date: '2026-02-01', responses: ok9 });
    expect(deleteEvaluation(data, data.evaluations[0].id).evaluations).toHaveLength(1);
  });
});

describe('etiqueta de cambio', () => {
  it('PHQ-9: umbral de 5 puntos, simétrico', () => {
    expect(changeLabel('phq9', -5)).toMatch(/Mejoría/);
    expect(changeLabel('phq9', 5)).toMatch(/Empeoramiento/);
    expect(changeLabel('phq9', -4)).toBe('Sin cambio relevante');
    expect(changeLabel('phq9', 4)).toBe('Sin cambio relevante');
    expect(changeLabel('phq9', null)).toBeNull();
  });
  it('GAD-7: sin etiqueta interpretativa', () => {
    expect(changeLabel('gad7', -8)).toBeNull();
  });
});

describe('assertVaultData', () => {
  it('acepta datos válidos y rechaza forma inválida o puntuaciones imposibles', () => {
    const { data, id } = withPatient();
    const good = addEvaluation(data, { patientId: id, instrument: 'phq9', date: '2026-01-01', responses: ok9 });
    expect(assertVaultData(JSON.parse(JSON.stringify(good)))).toBeTruthy();
    expect(() => assertVaultData({})).toThrow();
    const bad = JSON.parse(JSON.stringify(good));
    bad.evaluations[0].responses[0] = 9;
    expect(() => assertVaultData(bad)).toThrow();
  });
});
