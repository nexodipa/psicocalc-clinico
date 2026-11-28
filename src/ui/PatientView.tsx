import React, { useState } from 'react';
import { INSTRUMENT_LIST } from '../engine/instruments';
import { addEvaluation, changeLabel, deleteEvaluation, deletePatient, Patient, series, updatePatient, VaultData } from '../engine/records';
import { BandBadge, buttonClass, Card, Field, ghostButtonClass, inputClass } from './parts';
import { EvolutionChart } from './EvolutionChart';
import { Draft, EvaluationForm } from './EvaluationForm';

interface Props {
  data: VaultData;
  patient: Patient;
  mutate: (fn: (d: VaultData) => VaultData) => void;
  onReport: (evaluationId: string) => void;
  onDeleted: () => void;
}

export function PatientView({ data, patient, mutate, onReport, onDeleted }: Props) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ code: patient.code, name: patient.name ?? '', birthYear: patient.birthYear?.toString() ?? '', notes: patient.notes ?? '' });

  const attempt = (fn: () => void) => {
    try {
      setError('');
      fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado.');
    }
  };

  const save = (d: Draft) =>
    attempt(() => {
      mutate((v) => addEvaluation(v, { patientId: patient.id, ...d }));
      setAdding(false);
    });

  const saveInfo = () =>
    attempt(() => {
      const year = form.birthYear ? Number(form.birthYear) : undefined;
      if (year !== undefined && (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear())) throw new Error('Año de nacimiento inválido.');
      mutate((v) => updatePatient(v, patient.id, { code: form.code, name: form.name.trim() || undefined, birthYear: year, notes: form.notes.trim() || undefined }));
      setEditing(false);
    });

  const remove = () => {
    const n = data.evaluations.filter((e) => e.patientId === patient.id).length;
    if (window.confirm(`¿Borrar a «${patient.code}» y sus ${n} evaluaciones? No se puede deshacer.`)) {
      mutate((v) => deletePatient(v, patient.id));
      onDeleted();
    }
  };

  return (
    <div className="space-y-5">
      <Card>
        {editing ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Código" hint="Mejor un código que el nombre completo."><input className={inputClass} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
            <Field label="Nombre (opcional)"><input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Año de nacimiento (opcional)"><input className={inputClass} inputMode="numeric" value={form.birthYear} onChange={(e) => setForm({ ...form, birthYear: e.target.value })} /></Field>
            <Field label="Notas (opcional)"><textarea className={inputClass} rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            <div className="flex gap-2 sm:col-span-2">
              <button className={buttonClass} onClick={saveInfo}>Guardar datos</button>
              <button className={ghostButtonClass} onClick={() => setEditing(false)}>Cancelar</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">{patient.code}</h2>
              <p className="text-sm text-neutral-600">{[patient.name, patient.birthYear ? `nac. ${patient.birthYear}` : null].filter(Boolean).join(' · ') || 'Sin más datos'}</p>
              {patient.notes && <p className="mt-2 max-w-prose whitespace-pre-wrap text-sm">{patient.notes}</p>}
            </div>
            <div className="flex gap-2">
              <button className={ghostButtonClass} onClick={() => setEditing(true)}>Editar</button>
              <button className={ghostButtonClass} onClick={remove}>Borrar paciente</button>
            </div>
          </div>
        )}
        {error && <p role="alert" className="mt-3 text-sm font-medium text-red-800">{error}</p>}
      </Card>

      {adding ? (
        <EvaluationForm onSave={save} onCancel={() => setAdding(false)} />
      ) : (
        <button className={buttonClass} onClick={() => setAdding(true)}>Nueva evaluación</button>
      )}

      {INSTRUMENT_LIST.map((ins) => {
        const pts = series(data, patient.id, ins.id);
        if (pts.length === 0) return null;
        return (
          <Card key={ins.id} title={`${ins.name} · evolución`}>
            <EvolutionChart instrument={ins} points={pts} />
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-neutral-500">
                  <tr><th className="py-1 pr-3">Fecha</th><th className="pr-3">Total</th><th className="pr-3">Nivel</th><th className="pr-3">Cambio</th><th className="pr-3">Ítem 9</th><th /></tr>
                </thead>
                <tbody>
                  {[...pts].reverse().map((p) => (
                    <tr key={p.evaluation.id} className="border-t border-neutral-200">
                      <td className="py-2 pr-3 tabular-nums">{p.evaluation.date}</td>
                      <td className="pr-3 font-semibold tabular-nums">{p.result.total}</td>
                      <td className="pr-3"><BandBadge label={p.result.band.label} index={ins.bands.indexOf(p.result.band)} count={ins.bands.length} /></td>
                      <td className="pr-3 text-xs">
                        {p.delta === null ? '—' : <>{p.delta > 0 ? '+' : ''}{p.delta}{changeLabel(ins.id, p.delta) ? ` · ${changeLabel(ins.id, p.delta)}` : ''}</>}
                      </td>
                      <td className="pr-3 text-xs">{ins.id === 'phq9' ? (p.result.item9Positive ? <strong className="text-red-800">Positivo</strong> : 'Negativo') : '—'}</td>
                      <td className="space-x-2 whitespace-nowrap text-right">
                        <button className="text-xs underline" onClick={() => onReport(p.evaluation.id)}>Informe</button>
                        <button className="text-xs underline" onClick={() => window.confirm('¿Borrar esta evaluación?') && mutate((v) => deleteEvaluation(v, p.evaluation.id))}>Borrar</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
