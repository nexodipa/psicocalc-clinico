import { describe, expect, it } from 'vitest';
import { GAD7, INSTRUMENT_LIST, PHQ9 } from './instruments';
import { bandFor, InvalidResponsesError, parseDigits, score } from './scoring';

const fill = (n: number, v: number) => Array<number>(n).fill(v);

describe('estructura de los instrumentos', () => {
  it('PHQ-9 tiene 9 ítems y GAD-7 tiene 7', () => {
    expect(PHQ9.items).toHaveLength(9);
    expect(GAD7.items).toHaveLength(7);
  });
  it('las bandas son contiguas y cubren 0..máximo sin huecos ni solapes', () => {
    for (const ins of INSTRUMENT_LIST) {
      expect(ins.bands[0].min).toBe(0);
      expect(ins.bands[ins.bands.length - 1].max).toBe(ins.maxScore);
      for (let i = 1; i < ins.bands.length; i++) expect(ins.bands[i].min).toBe(ins.bands[i - 1].max + 1);
    }
  });
  it('maxScore = ítems × 3', () => {
    expect(PHQ9.maxScore).toBe(27);
    expect(GAD7.maxScore).toBe(21);
  });
});

describe('bandas en los bordes publicados', () => {
  const phq: Array<[number, string]> = [[0, 'Mínima'], [4, 'Mínima'], [5, 'Leve'], [9, 'Leve'], [10, 'Moderada'], [14, 'Moderada'], [15, 'Moderadamente grave'], [19, 'Moderadamente grave'], [20, 'Grave'], [27, 'Grave']];
  it.each(phq)('PHQ-9 %i -> %s', (t, label) => expect(bandFor(PHQ9, t).label).toBe(label));
  const gad: Array<[number, string]> = [[0, 'Mínima'], [4, 'Mínima'], [5, 'Leve'], [9, 'Leve'], [10, 'Moderada'], [14, 'Moderada'], [15, 'Grave'], [21, 'Grave']];
  it.each(gad)('GAD-7 %i -> %s', (t, label) => expect(bandFor(GAD7, t).label).toBe(label));
  it('rechaza puntuaciones fuera de rango', () => {
    expect(() => bandFor(PHQ9, 28)).toThrow(RangeError);
    expect(() => bandFor(GAD7, -1)).toThrow(RangeError);
  });
});

describe('puntuación', () => {
  it('suma y punto de corte >= 10', () => {
    expect(score('phq9', [1, 1, 1, 1, 1, 1, 1, 1, 1]).total).toBe(9);
    expect(score('phq9', [1, 1, 1, 1, 1, 1, 1, 1, 1]).aboveCutoff).toBe(false);
    expect(score('phq9', [2, 1, 1, 1, 1, 1, 1, 1, 1]).aboveCutoff).toBe(true);
    expect(score('gad7', [2, 2, 2, 2, 1, 1, 0]).total).toBe(10);
    expect(score('gad7', [2, 2, 2, 2, 1, 1, 0]).aboveCutoff).toBe(true);
  });
  it('extremos', () => {
    expect(score('phq9', fill(9, 3)).total).toBe(27);
    expect(score('gad7', fill(7, 3)).band.label).toBe('Grave');
    expect(score('phq9', fill(9, 0)).band.label).toBe('Mínima');
  });
  it('ítem 9 positivo con cualquier valor > 0 aunque el total sea mínimo', () => {
    const r = score('phq9', [0, 0, 0, 0, 0, 0, 0, 0, 1]);
    expect(r.item9Positive).toBe(true);
    expect(r.band.label).toBe('Mínima');
    expect(score('phq9', fill(9, 0)).item9Positive).toBe(false);
  });
  it('el GAD-7 no tiene bandera de ítem 9 ni algoritmo depresivo', () => {
    const r = score('gad7', fill(7, 3));
    expect(r.item9Positive).toBe(false);
    expect(r.majorDepressionAlgorithm).toBeNull();
  });
  it('algoritmo de síndrome depresivo mayor', () => {
    // 5 ítems en >=2 incluyendo el 1
    expect(score('phq9', [2, 0, 2, 2, 2, 2, 0, 0, 0]).majorDepressionAlgorithm).toBe(true);
    // 5 ítems pero sin el 1 ni el 2
    expect(score('phq9', [1, 1, 2, 2, 2, 2, 2, 0, 0]).majorDepressionAlgorithm).toBe(false);
    // 4 ítems en >=2 con el 2: no alcanza
    expect(score('phq9', [0, 2, 2, 2, 2, 0, 0, 0, 0]).majorDepressionAlgorithm).toBe(false);
    // el ítem 9 cuenta con 1
    expect(score('phq9', [0, 2, 2, 2, 2, 0, 0, 0, 1]).majorDepressionAlgorithm).toBe(true);
  });
});

describe('validación', () => {
  it('rechaza cantidad incorrecta de respuestas', () => {
    expect(() => score('phq9', fill(8, 1))).toThrow(InvalidResponsesError);
    expect(() => score('gad7', fill(8, 1))).toThrow(InvalidResponsesError);
  });
  it('rechaza valores fuera de 0-3, no enteros o NaN', () => {
    expect(() => score('gad7', [0, 1, 2, 3, 4, 0, 0])).toThrow(InvalidResponsesError);
    expect(() => score('gad7', [0, 1, 2, 3, -1, 0, 0])).toThrow(InvalidResponsesError);
    expect(() => score('gad7', [0, 1, 2, 3, 1.5, 0, 0])).toThrow(InvalidResponsesError);
    expect(() => score('gad7', [0, 1, 2, 3, NaN, 0, 0])).toThrow(InvalidResponsesError);
  });
  it('sin ítems en blanco: no se imputa nada', () => {
    expect(() => score('phq9', [])).toThrow(InvalidResponsesError);
  });
});

describe('captura por dígitos', () => {
  it('ignora separadores y reporta dígitos inválidos', () => {
    expect(parseDigits('0 1,2-3.0;1 2 3 0', 9).answers).toEqual([0, 1, 2, 3, 0, 1, 2, 3, 0]);
    expect(parseDigits('0124', 7).invalid).toEqual(['4']);
  });
  it('trunca al largo esperado', () => {
    expect(parseDigits('1111111111', 7).answers).toHaveLength(7);
  });
});
