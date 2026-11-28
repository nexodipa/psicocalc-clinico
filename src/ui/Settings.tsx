import React, { useState } from 'react';
import { MIN_PASSPHRASE_LENGTH } from '../engine/vault';
import { Profile } from '../engine/records';
import { buttonClass, Card, Field, ghostButtonClass, inputClass } from './parts';

interface Props {
  profile: Profile;
  backupAt: string | null;
  onProfile: (p: Profile) => void;
  onExport: () => Promise<void>;
  onChangePass: (current: string, next: string) => Promise<void>;
  onWipe: () => void;
  onClose: () => void;
}

export function Settings({ profile, backupAt, onProfile, onExport, onChangePass, onWipe, onClose }: Props) {
  const [p, setP] = useState(profile);
  const [saved, setSaved] = useState(false);
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState('');
  const [wipeText, setWipeText] = useState('');

  const changePass = async () => {
    setMsg('');
    try {
      await onChangePass(cur, next);
      setCur('');
      setNext('');
      setMsg('Contraseña cambiada. Las copias exportadas antes siguen abriéndose con la contraseña anterior; exporta una nueva.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Error inesperado.');
    }
  };

  return (
    <div className="space-y-5">
      <button className={ghostButtonClass} onClick={onClose}>← Volver</button>

      <Card title="Perfil profesional (sale en los informes)">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nombre"><input className={inputClass} value={p.name} onChange={(e) => { setP({ ...p, name: e.target.value }); setSaved(false); }} /></Field>
          <Field label="N.º de registro profesional" hint="Déjalo vacío hasta tener el registro; el informe lo mostrará en blanco."><input className={inputClass} value={p.registration} onChange={(e) => { setP({ ...p, registration: e.target.value }); setSaved(false); }} /></Field>
          <Field label="Centro o consulta"><input className={inputClass} value={p.center} onChange={(e) => { setP({ ...p, center: e.target.value }); setSaved(false); }} /></Field>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <button className={buttonClass} onClick={() => { onProfile(p); setSaved(true); }}>Guardar perfil</button>
          {saved && <span className="text-sm text-emerald-800">Guardado</span>}
        </div>
      </Card>

      <Card title="Copia de seguridad">
        <p className="text-sm text-neutral-700">
          Exporta un archivo <code>.psicovault</code> cifrado. Es la única protección si el navegador borra sus datos o
          cambias de equipo. Guárdalo fuera de este equipo.
        </p>
        <p className="mt-1 text-xs text-neutral-500">{backupAt ? `Última copia: ${new Date(backupAt).toLocaleString('es-EC')}` : 'Aún no has exportado ninguna copia.'}</p>
        <button className={`${buttonClass} mt-3`} onClick={() => void onExport()}>Exportar copia cifrada</button>
      </Card>

      <Card title="Cambiar contraseña">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Contraseña actual"><input type="password" className={inputClass} value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></Field>
          <Field label="Contraseña nueva" hint={`Mínimo ${MIN_PASSPHRASE_LENGTH} caracteres.`}><input type="password" className={inputClass} value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" /></Field>
        </div>
        <button className={`${buttonClass} mt-3`} disabled={!cur || next.length < MIN_PASSPHRASE_LENGTH} onClick={() => void changePass()}>Cambiar</button>
        {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}
      </Card>

      <Card title="Borrar todo">
        <p className="text-sm text-neutral-700">Elimina la bóveda de este navegador. No toca tus copias exportadas.</p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <Field label="Escribe BORRAR para confirmar"><input className={inputClass} value={wipeText} onChange={(e) => setWipeText(e.target.value)} /></Field>
          <button className={buttonClass} disabled={wipeText !== 'BORRAR'} onClick={onWipe}>Borrar todo</button>
        </div>
      </Card>
    </div>
  );
}
