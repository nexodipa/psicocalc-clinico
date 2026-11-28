import React, { useMemo, useState } from 'react';
import { ANSWER_OPTIONS, FUNCTIONAL_OPTIONS, INSTRUMENT_LIST, InstrumentId, INSTRUMENTS } from '../engine/instruments';
import { parseDigits, score } from '../engine/scoring';
import { BandBadge, buttonClass, Card, Field, ghostButtonClass, inputClass, Item9Alert } from './parts';

export const todayLocal = (): string => new Date().toLocaleDateString('en-CA'); // AAAA-MM-DD en hora local

export interface Draft {
  instrument: InstrumentId;
  date: string;
  responses: number[];
  functional?: number;
  note?: string;
}

export function EvaluationForm({ onSave, onCancel }: { onSave: (d: Draft) => void; onCancel: () => void }) {
  const [instrumentId, setInstrumentId] = useState<InstrumentId>('phq9');
  const instrument = INSTRUMENTS[instrumentId];
  const [date, setDate] = useState(todayLocal());
  const [answers, setAnswers] = useState<Array<number | undefined>>(Array(9).fill(undefined));
  const [functional, setFunctional] = useState<number | undefined>();
  const [note, setNote] = useState('');
  const [quick, setQuick] = useState('');
  const [invalid, setInvalid] = useState<string[]>([]);

  const n = instrument.items.length;
  const cur = answers.slice(0, n);
  const complete = cur.every((a) => a !== undefined);
  const result = useMemo(() => (complete ? score(instrumentId, cur as number[]) : null), [complete, instrumentId, answers]);

  const switchInstrument = (id: InstrumentId) => {
    setInstrumentId(id);
    setAnswers(Array(9).fill(undefined));
    setQuick('');
    setInvalid([]);
  };

  const setQuickInput = (value: string) => {
    setQuick(value);
    const { answers: parsed, invalid } = parseDigits(value, n);
    setInvalid(invalid);
    setAnswers(Array(9).fill(undefined).map((_, i) => parsed[i]));
  };

  const setOne = (i: number, v: number) => {
    const next = [...answers];
    next[i] = v;
    setAnswers(next);
    setQuick('');
  };

  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date));

  return (
    <Card title="Nueva evaluación">
      <div className="space-y-5">
        <div className="flex flex-wrap items-end gap-4">
          <div role="tablist" aria-label="Instrumento" className="flex gap-2">
            {INSTRUMENT_LIST.map((ins) => (
              <button key={ins.id} role="tab" aria-selected={ins.id === instrumentId} onClick={() => switchInstrument(ins.id)}
                className={ins.id === instrumentId ? buttonClass : ghostButtonClass}>
                {ins.name}
              </button>
            ))}
          </div>
          <Field label="Fecha de aplicación">
            <input type="date" value={date} max={todayLocal()} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </Field>
        </div>

        <p className="text-sm text-neutral-700">{instrument.stem}</p>

        <Field label="Captura rápida" hint={`Escribe los ${n} dígitos de corrido (0 a 3), por ejemplo ${'0123012'.padEnd(n, '0').slice(0, n)}. Se ignoran espacios y comas.`}>
          <input value={quick} onChange={(e) => setQuickInput(e.target.value)} inputMode="numeric" className={`${inputClass} font-mono tracking-widest`} aria-label="Captura rápida de dígitos" />
        </Field>
        {invalid.length > 0 && <p role="alert" className="text-sm text-red-800">Se ignoraron dígitos fuera de 0–3: {invalid.join(' ')}</p>}

        <ol className="divide-y divide-neutral-200 rounded border border-neutral-200">
          {instrument.items.map((text, i) => (
            <li key={i} className="p-3">
              <fieldset>
                <legend className="mb-2 text-sm"><span className="mr-2 font-semibold tabular-nums">{i + 1}.</span>{text}</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {ANSWER_OPTIONS.map((o) => (
                    <label key={o.value} className={`flex cursor-pointer items-center gap-2 rounded border px-2 py-1.5 text-xs ${answers[i] === o.value ? 'border-[color:var(--accent)] bg-red-50 font-semibold' : 'border-neutral-300'}`}>
                      <input type="radio" name={`item-${i}`} checked={answers[i] === o.value} onChange={() => setOne(i, o.value)} />
                      <span><span className="tabular-nums">{o.value}</span> · {o.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </li>
          ))}
        </ol>

        <fieldset>
          <legend className="mb-2 text-sm text-neutral-700">{instrument.functionalQuestion} <span className="text-neutral-500">(opcional)</span></legend>
          <div className="flex flex-wrap gap-2">
            {FUNCTIONAL_OPTIONS.map((o, i) => (
              <label key={o} className={`cursor-pointer rounded border px-2 py-1.5 text-xs ${functional === i ? 'border-[color:var(--accent)] bg-red-50 font-semibold' : 'border-neutral-300'}`}>
                <input type="radio" name="functional" className="mr-1" checked={functional === i} onChange={() => setFunctional(i)} />{o}
              </label>
            ))}
            {functional !== undefined && <button type="button" className="text-xs underline" onClick={() => setFunctional(undefined)}>Quitar</button>}
          </div>
        </fieldset>

        <Field label="Nota clínica (opcional)">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className={inputClass} />
        </Field>

        <div aria-live="polite" className="rounded border border-neutral-200 bg-neutral-50 p-4">
          {result ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-2xl font-semibold tabular-nums">{result.total}<span className="text-sm font-normal text-neutral-500"> / {instrument.maxScore}</span></span>
                <BandBadge label={result.band.label} index={instrument.bands.indexOf(result.band)} count={instrument.bands.length} />
                <span className="text-sm text-neutral-700">{result.aboveCutoff ? `Igual o por encima del punto de corte (≥ ${instrument.cutoff})` : `Por debajo del punto de corte (≥ ${instrument.cutoff})`}</span>
              </div>
              {result.majorDepressionAlgorithm !== null && (
                <p className="text-sm text-neutral-700">Algoritmo de síndrome depresivo mayor del PHQ-9: <strong>{result.majorDepressionAlgorithm ? 'se cumple' : 'no se cumple'}</strong> (ayuda de cribado, no diagnóstico).</p>
              )}
              {result.item9Positive && <Item9Alert />}
            </div>
          ) : (
            <p className="text-sm text-neutral-600">Faltan ítems por responder ({cur.filter((a) => a === undefined).length}). No se calcula con ítems en blanco.</p>
          )}
        </div>

        <div className="flex gap-3">
          <button className={buttonClass} disabled={!complete || !dateOk}
            onClick={() => onSave({ instrument: instrumentId, date, responses: cur as number[], functional, note: note.trim() || undefined })}>
            Guardar evaluación
          </button>
          <button className={ghostButtonClass} onClick={onCancel}>Cancelar</button>
        </div>
      </div>
    </Card>
  );
}
