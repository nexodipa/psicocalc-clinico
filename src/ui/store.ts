import { useCallback, useEffect, useRef, useState } from 'react';
import {
  changePassphrase,
  createVault,
  Envelope,
  parseEnvelope,
  seal,
  unlock,
  VaultSession,
} from '../engine/vault';
import { assertVaultData, emptyVault, VaultData } from '../engine/records';

export const STORAGE_KEY = 'psicocalc-clinico:vault:v1';
const BACKUP_KEY = 'psicocalc-clinico:last-backup';
export const IDLE_LOCK_MINUTES = 10;

export type Status = 'empty' | 'locked' | 'unlocked';

function readEnvelope(): Envelope | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? parseEnvelope(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function lastBackup(): string | null {
  try {
    return localStorage.getItem(BACKUP_KEY);
  } catch {
    return null;
  }
}

export function useVault() {
  const [status, setStatus] = useState<Status>(() => (readEnvelope() ? 'locked' : 'empty'));
  const [data, setData] = useState<VaultData | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [backupAt, setBackupAt] = useState<string | null>(lastBackup());

  const session = useRef<VaultSession | null>(null);
  const latest = useRef<VaultData | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const persist = useCallback((next: VaultData) => {
    queue.current = queue.current.then(async () => {
      const s = session.current;
      if (!s) return;
      try {
        const env = await seal(s, next);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(env));
        setSaveError(null);
      } catch (err) {
        setSaveError(
          err instanceof Error && err.name === 'QuotaExceededError'
            ? 'El navegador no tiene espacio para guardar. Exporta una copia y libera espacio.'
            : 'No se pudo guardar el último cambio. Exporta una copia de seguridad ahora.',
        );
      }
    });
    return queue.current;
  }, []);

  const mutate = useCallback(
    (fn: (d: VaultData) => VaultData) => {
      const cur = latest.current;
      if (!cur) return;
      const next = fn(cur); // si lanza, el estado no cambia y el error llega a quien llamó
      latest.current = next;
      setData(next);
      void persist(next);
    },
    [persist],
  );

  const open = (d: VaultData, s: VaultSession) => {
    session.current = s;
    latest.current = d;
    setData(d);
    setStatus('unlocked');
  };

  const create = useCallback(async (passphrase: string) => {
    const fresh = emptyVault();
    const { envelope, session: s } = await createVault(passphrase, fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    open(fresh, s);
  }, []);

  const doUnlock = useCallback(async (passphrase: string) => {
    const env = readEnvelope();
    if (!env) throw new Error('No hay bóveda en este navegador.');
    const { data: raw, session: s } = await unlock<VaultData>(env, passphrase);
    open(assertVaultData(raw), s);
  }, []);

  const lock = useCallback(async () => {
    await queue.current;
    session.current = null;
    latest.current = null;
    setData(null);
    setStatus(readEnvelope() ? 'locked' : 'empty');
  }, []);

  const importBackup = useCallback(async (file: File, passphrase: string) => {
    const env = parseEnvelope(JSON.parse(await file.text()));
    const { data: raw, session: s } = await unlock<VaultData>(env, passphrase);
    const valid = assertVaultData(raw);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(env));
    open(valid, s);
  }, []);

  const exportBackup = useCallback(async () => {
    const s = session.current;
    const d = latest.current;
    if (!s || !d) return;
    await queue.current;
    const env = await seal(s, d);
    const blob = new Blob([JSON.stringify(env)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const day = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `psicocalc-copia-${day}.psicovault`;
    a.click();
    URL.revokeObjectURL(url);
    try {
      localStorage.setItem(BACKUP_KEY, new Date().toISOString());
    } catch {
      /* sin efecto: solo recordatorio */
    }
    setBackupAt(new Date().toISOString());
  }, []);

  const changePass = useCallback(async (current: string, next: string) => {
    const env = readEnvelope();
    if (!env || !latest.current) return;
    await queue.current;
    const { envelope, session: s } = await changePassphrase<VaultData>(env, current, next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    session.current = s;
    // Cualquier copia exportada antes sigue abriéndose con la contraseña anterior.
  }, []);

  const wipe = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(BACKUP_KEY);
    } catch {
      /* nada que borrar */
    }
    session.current = null;
    latest.current = null;
    setData(null);
    setBackupAt(null);
    setStatus('empty');
  }, []);

  // Bloqueo por inactividad.
  useEffect(() => {
    if (status !== 'unlocked') return;
    let timer = window.setTimeout(() => void lock(), IDLE_LOCK_MINUTES * 60_000);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void lock(), IDLE_LOCK_MINUTES * 60_000);
    };
    const events = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [status, lock]);

  return { status, data, saveError, backupAt, mutate, create, unlock: doUnlock, lock, importBackup, exportBackup, changePass, wipe };
}
