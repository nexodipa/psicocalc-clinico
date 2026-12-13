import React, { useMemo, useState } from 'react';
import { addPatient } from '../engine/records';
import { LockScreen } from './LockScreen';
import { PatientView } from './PatientView';
import { Report } from './Report';
import { Settings } from './Settings';
import { buttonClass, Card, ghostButtonClass, inputClass } from './parts';
import { IDLE_LOCK_MINUTES, useVault } from './store';

const BACKUP_REMINDER_DAYS = 30;

export function App() {
  const v = useVault();
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<{ kind: 'main' } | { kind: 'settings' } | { kind: 'report'; id: string }>({ kind: 'main' });
  const [query, setQuery] = useState('');
  const [newCode, setNewCode] = useState('');
  const [error, setError] = useState('');

  const patients = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...(v.data?.patients ?? [])]
      .filter((p) => !q || p.code.toLowerCase().includes(q) || (p.name ?? '').toLowerCase().includes(q))
      .sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }));
  }, [v.data, query]);

  if (v.status !== 'unlocked' || !v.data) {
    return <LockScreen status={v.status === 'unlocked' ? 'locked' : v.status} onCreate={v.create} onUnlock={v.unlock} onImport={v.importBackup} />;
  }
  const data = v.data;

  if (view.kind === 'report') return <Report data={data} evaluationId={view.id} onClose={() => setView({ kind: 'main' })} />;

  const daysSinceBackup = v.backupAt ? (Date.now() - Date.parse(v.backupAt)) / 86_400_000 : Infinity;
  const needsBackup = data.evaluations.length > 0 && daysSinceBackup > BACKUP_REMINDER_DAYS;
  const patient = data.patients.find((p) => p.id === selected) ?? null;

  const create = () => {
    try {
      setError('');
      v.mutate((d) => addPatient(d, { code: newCode }));
      setNewCode('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado.');
    }
  };

  return (
    <div className="min-h-screen">
      <header className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-white px-4 py-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[color:var(--accent)]">Nexo Digital Partners</p>
          <h1 className="text-lg font-semibold leading-tight">PsicoCalc · Consulta</h1>
        </div>
        <div className="flex gap-2">
          <button className={ghostButtonClass} onClick={() => setView({ kind: view.kind === 'settings' ? 'main' : 'settings' })}>Ajustes</button>
          <button className={buttonClass} onClick={() => void v.lock()}>Bloquear</button>
        </div>
      </header>

      {(v.saveError || needsBackup) && (
        <div role="alert" className="no-print border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-950">
          {v.saveError ?? (v.backupAt ? `Hace más de ${BACKUP_REMINDER_DAYS} días que no exportas una copia de seguridad.` : 'Aún no has exportado ninguna copia de seguridad.')}
          {' '}<button className="underline" onClick={() => setView({ kind: 'settings' })}>Ir a Ajustes</button>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-6">
        <aside className="mb-4 rounded border-2 border-amber-700 bg-amber-50 p-3 font-semibold text-neutral-900">Demostración técnica · Solo datos ficticios. No introducir datos reales. Sin validez clínica.</aside>
        {view.kind === 'settings' ? (
          <Settings
            profile={data.profile}
            backupAt={v.backupAt}
            onProfile={(profile) => v.mutate((d) => ({ ...d, profile }))}
            onExport={v.exportBackup}
            onChangePass={v.changePass}
            onWipe={() => { v.wipe(); setSelected(null); setView({ kind: 'main' }); }}
            onClose={() => setView({ kind: 'main' })}
          />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[16rem_minmax(0,1fr)]">
            <aside className="space-y-3">
              <div className="flex gap-2">
                <input className={inputClass} placeholder="Código del paciente" value={newCode} onChange={(e) => setNewCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && newCode.trim() && create()} aria-label="Código del nuevo paciente" />
                <button className={buttonClass} disabled={!newCode.trim()} onClick={create}>Añadir</button>
              </div>
              {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
              <input className={inputClass} placeholder="Buscar" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar paciente" />
              <ul className="divide-y divide-neutral-200 rounded border border-neutral-200 bg-white">
                {patients.length === 0 && <li className="p-3 text-sm text-neutral-500">{data.patients.length ? 'Sin coincidencias.' : 'Aún no hay pacientes.'}</li>}
                {patients.map((p) => (
                  <li key={p.id}>
                    <button onClick={() => setSelected(p.id)} className={`w-full px-3 py-2 text-left text-sm hover:bg-neutral-50 ${p.id === selected ? 'bg-red-50 font-semibold' : ''}`}>
                      {p.code}{p.name ? <span className="block text-xs font-normal text-neutral-500">{p.name}</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-neutral-500">Se bloquea sola tras {IDLE_LOCK_MINUTES} min sin actividad.</p>
            </aside>

            <section>
              {patient ? (
                <PatientView key={patient.id} data={data} patient={patient} mutate={v.mutate} onReport={(id) => setView({ kind: 'report', id })} onDeleted={() => setSelected(null)} />
              ) : (
                <Card><p className="text-sm text-neutral-600">Elige un paciente de la lista o añade uno con su código.</p></Card>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
