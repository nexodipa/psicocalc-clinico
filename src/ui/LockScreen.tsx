import React, { useRef, useState } from 'react';
import { MIN_PASSPHRASE_LENGTH, VaultError } from '../engine/vault';
import { Status } from './store';
import { buttonClass, Card, Field, ghostButtonClass, inputClass } from './parts';

interface Props {
  status: Exclude<Status, 'unlocked'>;
  onCreate: (pass: string) => Promise<void>;
  onUnlock: (pass: string) => Promise<void>;
  onImport: (file: File, pass: string) => Promise<void>;
}

export function LockScreen({ status, onCreate, onUnlock, onImport }: Props) {
  const [pass, setPass] = useState('');
  const [confirm, setConfirm] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);
  const [replaceOk, setReplaceOk] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const creating = status === 'empty' && !importing;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof VaultError || e instanceof Error ? e.message : 'Error inesperado.');
    } finally {
      setBusy(false);
    }
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (importing) {
      const file = fileRef.current?.files?.[0];
      if (!file) return setError('Elige el archivo .psicovault.');
      return void run(() => onImport(file, pass));
    }
    if (creating) {
      if (pass !== confirm) return setError('Las contraseñas no coinciden.');
      return void run(() => onCreate(pass));
    }
    void run(() => onUnlock(pass));
  };

  const canSubmit =
    !busy &&
    pass.length > 0 &&
    (!creating || (pass.length >= MIN_PASSPHRASE_LENGTH && confirm.length > 0 && understood)) &&
    (!importing || status === 'empty' || replaceOk);

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 px-4 py-10">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-[color:var(--accent)]">Nexo Digital Partners</p>
        <h1 className="mt-1 text-2xl font-semibold">PsicoCalc · Consulta</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Registro de cribado PHQ-9 y GAD-7 con historia por paciente. Los datos se cifran en este navegador y no
          se envían a ningún servidor.
        </p>
      </header>

      <aside className="mb-4 rounded border-2 border-amber-700 bg-amber-50 p-3 font-semibold text-neutral-900">Demostración técnica · Solo datos ficticios. No introducir datos reales. Sin validez clínica.</aside>

      <Card
        title={importing ? 'Restaurar desde una copia de seguridad' : creating ? 'Crear tu bóveda' : 'Desbloquear'}
      >
        <form onSubmit={submit} className="space-y-4">
          {importing && (
            <Field label="Archivo de copia (.psicovault)">
              <input ref={fileRef} type="file" accept=".psicovault,application/json" className={inputClass} />
            </Field>
          )}
          <Field
            label={importing ? 'Contraseña de esa copia' : creating ? 'Contraseña' : 'Contraseña de la bóveda'}
            hint={creating ? `Mínimo ${MIN_PASSPHRASE_LENGTH} caracteres. Una frase de varias palabras es mejor que una palabra con símbolos.` : undefined}
          >
            <input type="password" autoComplete={creating ? 'new-password' : 'current-password'} value={pass} onChange={(e) => setPass(e.target.value)} className={inputClass} autoFocus />
          </Field>
          {creating && (
            <>
              <Field label="Repite la contraseña">
                <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
              </Field>
              <label className="flex gap-2 text-sm">
                <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} className="mt-1" />
                <span>
                  Entiendo que <strong>no existe recuperación</strong>: si pierdo la contraseña, los datos no se pueden
                  abrir. Y que si el navegador borra sus datos, solo me queda mi copia de seguridad.
                </span>
              </label>
            </>
          )}
          {importing && status !== 'empty' && (
            <label className="flex gap-2 text-sm">
              <input type="checkbox" checked={replaceOk} onChange={(e) => setReplaceOk(e.target.checked)} className="mt-1" />
              <span>Entiendo que esto <strong>reemplaza</strong> la bóveda que hay ahora en este navegador.</span>
            </label>
          )}
          {error && <p role="alert" className="text-sm font-medium text-red-800">{error}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className={buttonClass} disabled={!canSubmit}>
              {busy ? 'Procesando…' : importing ? 'Restaurar' : creating ? 'Crear bóveda' : 'Desbloquear'}
            </button>
            {(status === 'locked' || status === 'empty') && (
              <button type="button" className={ghostButtonClass} onClick={() => { setImporting(!importing); setError(''); setPass(''); }}>
                {importing ? 'Volver' : 'Tengo una copia de seguridad'}
              </button>
            )}
          </div>
        </form>
      </Card>

      <aside className="text-xs leading-relaxed text-neutral-600">
        <p>
          <strong>Qué protege el cifrado:</strong> que alguien que obtenga el almacenamiento del navegador o tu archivo
          de copia no pueda leer los datos. <strong>Qué no protege:</strong> un equipo con software malicioso, alguien
          frente a la pantalla desbloqueada (se bloquea sola tras 10 minutos sin actividad) o una contraseña débil.
        </p>
        <p className="mt-2">
          Los datos de salud son datos sensibles bajo la Ley Orgánica de Protección de Datos Personales del Ecuador:
          consentimiento informado, finalidad y medidas de seguridad son responsabilidad de quien los trata. Esta
          herramienta no sustituye una revisión legal.
        </p>
      </aside>
    </main>
  );
}
