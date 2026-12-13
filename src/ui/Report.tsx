import React from 'react';
import { ANSWER_OPTIONS, FUNCTIONAL_OPTIONS, INSTRUMENTS } from '../engine/instruments';
import { changeLabel, series, VaultData } from '../engine/records';
import { buttonClass, ghostButtonClass } from './parts';
import { EvolutionChart } from './EvolutionChart';

export function Report({ data, evaluationId, onClose }: { data: VaultData; evaluationId: string; onClose: () => void }) {
  const ev = data.evaluations.find((e) => e.id === evaluationId);
  const patient = ev && data.patients.find((p) => p.id === ev.patientId);
  if (!ev || !patient) return <div className="p-6"><button className={ghostButtonClass} onClick={onClose}>Volver</button><p className="mt-4">La evaluación ya no existe.</p></div>;

  const ins = INSTRUMENTS[ev.instrument];
  const all = series(data, patient.id, ev.instrument);
  const idx = all.findIndex((p) => p.evaluation.id === ev.id);
  const upTo = all.slice(0, idx + 1); // el informe refleja la historia hasta esa fecha
  const current = all[idx];
  const result = current.result;
  const label = changeLabel(ins.id, current.delta);
  const { profile } = data;
  const issued = new Date().toLocaleDateString('es-EC', { year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <div className="min-h-screen bg-neutral-100 print:bg-white">
      <div className="no-print flex items-center gap-3 border-b border-neutral-200 bg-white px-4 py-3">
        <button className={ghostButtonClass} onClick={onClose}>← Volver</button>
        <button className={buttonClass} onClick={() => window.print()}>Imprimir / guardar PDF</button>
        <p className="text-xs text-neutral-500">El PDF que guardes no está cifrado por la bóveda. Solo imprime o guarda datos ficticios.</p>
      </div>

      <article className="print-page mx-auto my-6 max-w-[210mm] bg-white p-10 shadow print:my-0 print:max-w-none print:p-0 print:shadow-none">
        <header className="border-b-2 border-[color:var(--ink)] pb-3">
          <p className="text-xs uppercase tracking-widest text-neutral-500">{profile.center || 'Consulta psicológica'}</p>
          <p className="my-2 border-2 border-neutral-900 p-2 text-sm font-bold">Demostración técnica · Solo datos ficticios. No introducir datos reales. Sin validez clínica.</p>
          <h1 className="mt-1 text-xl font-semibold">Informe de cribado · {ins.name}</h1>
          <p className="text-sm text-neutral-600">{ins.fullName}</p>
        </header>

        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
          <div><dt className="inline text-neutral-500">Paciente: </dt><dd className="inline font-medium">{patient.code}{patient.name ? ` · ${patient.name}` : ''}</dd></div>
          <div><dt className="inline text-neutral-500">Fecha de aplicación: </dt><dd className="inline font-medium tabular-nums">{ev.date}</dd></div>
          {patient.birthYear && <div><dt className="inline text-neutral-500">Año de nacimiento: </dt><dd className="inline font-medium">{patient.birthYear}</dd></div>}
          <div><dt className="inline text-neutral-500">Informe emitido: </dt><dd className="inline font-medium">{issued}</dd></div>
        </dl>

        <section className="avoid-break mt-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide">Resultado</h2>
          <p className="mt-2 text-lg"><strong className="tabular-nums">{result.total}</strong> de {ins.maxScore} puntos · <strong>{result.band.label}</strong></p>
          <p className="text-sm">{result.aboveCutoff ? `Igual o por encima del punto de corte de cribado (≥ ${ins.cutoff}).` : `Por debajo del punto de corte de cribado (≥ ${ins.cutoff}).`}</p>
          {result.majorDepressionAlgorithm !== null && (
            <p className="text-sm">Algoritmo de síndrome depresivo mayor del PHQ-9: {result.majorDepressionAlgorithm ? 'se cumple' : 'no se cumple'}.</p>
          )}
          {result.item9Positive && (
            <p className="mt-2 border-l-4 border-red-700 bg-red-50 p-2 text-sm"><strong>Ítem 9 positivo.</strong> Requiere valoración clínica del riesgo; la puntuación total no la sustituye.</p>
          )}
          {current.delta !== null && (
            <p className="mt-2 text-sm">Cambio respecto de la evaluación anterior: <strong className="tabular-nums">{current.delta > 0 ? '+' : ''}{current.delta}</strong>{label ? ` (${label.toLowerCase()})` : ''}.</p>
          )}
        </section>

        <section className="avoid-break mt-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide">Respuestas</h2>
          <p className="mt-1 text-xs text-neutral-600">{ins.stem}</p>
          <table className="mt-2 w-full border-collapse text-xs">
            <tbody>
              {ins.items.map((t, i) => (
                <tr key={i} className="border-t border-neutral-300">
                  <td className="w-6 py-1 pr-2 align-top tabular-nums">{i + 1}</td>
                  <td className="py-1 pr-3">{t}</td>
                  <td className="whitespace-nowrap py-1 text-right tabular-nums">{ev.responses[i]} · {ANSWER_OPTIONS[ev.responses[i]].label}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {ev.functional !== undefined && (
            <p className="mt-2 text-xs">Dificultad funcional referida: <strong>{FUNCTIONAL_OPTIONS[ev.functional]}</strong>.</p>
          )}
        </section>

        {upTo.length > 1 && (
          <section className="avoid-break mt-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide">Evolución</h2>
            <EvolutionChart instrument={ins} points={upTo} />
          </section>
        )}

        {ev.note && (
          <section className="avoid-break mt-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide">Nota clínica</h2>
            <p className="mt-1 whitespace-pre-wrap text-sm">{ev.note}</p>
          </section>
        )}

        <section className="avoid-break mt-12">
          <div className="w-72 border-t border-[color:var(--ink)] pt-1 text-sm">
            <p className="font-medium">{profile.name || ' '}</p>
            <p className="text-xs text-neutral-600">{profile.registration ? `Registro: ${profile.registration}` : 'Registro: ______________'}</p>
          </div>
        </section>

        <footer className="mt-8 border-t border-neutral-300 pt-2 text-[10px] leading-snug text-neutral-600">
          <p>
            Resultado de un instrumento de cribado autoaplicado; no constituye diagnóstico. La interpretación y las
            decisiones clínicas corresponden al profesional tratante. {ins.source} Instrumento desarrollado por Spitzer,
            Williams, Kroenke y colegas con una beca educativa de Pfizer Inc., de uso libre. Documento confidencial.
          </p>
        </footer>
      </article>
    </div>
  );
}
