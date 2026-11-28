import React from 'react';

export function Card({ title, children, className = '' }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-neutral-200 bg-white p-5 shadow-sm ${className}`}>
      {title && <h2 className="mb-3 text-base font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

export const buttonClass =
  'rounded bg-[color:var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40';
export const ghostButtonClass =
  'rounded border border-neutral-300 bg-white px-3 py-2 text-sm font-medium hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40';
export const inputClass = 'w-full rounded border border-neutral-300 bg-white px-3 py-2 text-sm';

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-neutral-800">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-neutral-500">{hint}</span>}
    </label>
  );
}

const BAND_STYLE = [
  'bg-emerald-100 text-emerald-900 border-emerald-300',
  'bg-lime-100 text-lime-900 border-lime-300',
  'bg-amber-100 text-amber-900 border-amber-300',
  'bg-orange-100 text-orange-900 border-orange-300',
  'bg-red-100 text-red-900 border-red-300',
];

/** El color acompaña a la etiqueta; nunca es el único canal. */
export function BandBadge({ label, index, count }: { label: string; index: number; count: number }) {
  // GAD-7 tiene 4 bandas y PHQ-9 tiene 5: se reparte sobre la escala de 5 colores.
  const i = count === 5 ? index : [0, 1, 2, 4][index] ?? 4;
  return <span className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${BAND_STYLE[i]}`}>{label}</span>;
}

export function Item9Alert() {
  return (
    <div role="alert" className="rounded border-l-4 border-red-700 bg-red-50 p-4 text-sm text-red-950">
      <p className="font-semibold">Ítem 9 con respuesta positiva</p>
      <p className="mt-1">
        Hay respuesta distinta de «Ningún día» en pensamientos de estar mejor muerto(a) o de lastimarse. Requiere
        valoración clínica del riesgo en esta misma consulta y aplicar el protocolo de seguridad del centro. El
        cuestionario por sí solo no sustituye esa valoración, y la puntuación total puede ser baja aun con este ítem positivo.
      </p>
    </div>
  );
}
