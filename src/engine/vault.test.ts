// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  changePassphrase,
  createVault,
  DEFAULT_ITERATIONS,
  fromB64,
  parseEnvelope,
  seal,
  toB64,
  unlock,
  VaultError,
} from './vault';

const FAST = 100_000; // el mínimo aceptado; el valor por defecto se comprueba aparte
const PASS = 'correcto caballo bateria';
const DATA = { secreto: 'PACIENTE-CODIGO-XJ-9917', n: [1, 2, 3] };

describe('bóveda', () => {
  it('el valor por defecto de iteraciones es al menos 600 000', () => {
    expect(DEFAULT_ITERATIONS).toBeGreaterThanOrEqual(600_000);
  });

  it('cifra y descifra sin pérdida', async () => {
    const { envelope } = await createVault(PASS, DATA, FAST);
    const { data } = await unlock<typeof DATA>(envelope, PASS);
    expect(data).toEqual(DATA);
  });

  it('el sobre no contiene el texto en claro', async () => {
    const { envelope } = await createVault(PASS, DATA, FAST);
    expect(JSON.stringify(envelope)).not.toContain('XJ-9917');
    expect(new TextDecoder().decode(fromB64(envelope.ct))).not.toContain('XJ-9917');
  });

  it('contraseña incorrecta falla con el mismo error que un archivo alterado', async () => {
    const { envelope } = await createVault(PASS, DATA, FAST);
    await expect(unlock(envelope, 'otra contraseña larga')).rejects.toMatchObject({ code: 'bad-passphrase-or-corrupt' });
    const ct = fromB64(envelope.ct);
    ct[3] ^= 0x01;
    await expect(unlock({ ...envelope, ct: toB64(ct) }, PASS)).rejects.toMatchObject({ code: 'bad-passphrase-or-corrupt' });
  });

  it('alterar la sal, las iteraciones o el IV invalida el descifrado', async () => {
    const { envelope } = await createVault(PASS, DATA, FAST);
    const salt = fromB64(envelope.kdf.salt);
    salt[0] ^= 0x01;
    await expect(unlock({ ...envelope, kdf: { ...envelope.kdf, salt: toB64(salt) } }, PASS)).rejects.toBeInstanceOf(VaultError);
    await expect(
      unlock({ ...envelope, kdf: { ...envelope.kdf, iterations: FAST + 1 } }, PASS),
    ).rejects.toBeInstanceOf(VaultError);
    const iv = fromB64(envelope.cipher.iv);
    iv[0] ^= 0x01;
    await expect(unlock({ ...envelope, cipher: { ...envelope.cipher, iv: toB64(iv) } }, PASS)).rejects.toBeInstanceOf(VaultError);
  });

  it('cada guardado usa un IV distinto y misma sal', async () => {
    const { envelope, session } = await createVault(PASS, DATA, FAST);
    const e2 = await seal(session, DATA);
    const e3 = await seal(session, DATA);
    expect(new Set([envelope.cipher.iv, e2.cipher.iv, e3.cipher.iv]).size).toBe(3);
    expect(e2.kdf.salt).toBe(envelope.kdf.salt);
    expect(e2.ct).not.toBe(e3.ct);
  });

  it('dos bóvedas con la misma contraseña tienen sales distintas', async () => {
    const a = await createVault(PASS, DATA, FAST);
    const b = await createVault(PASS, DATA, FAST);
    expect(a.envelope.kdf.salt).not.toBe(b.envelope.kdf.salt);
  });

  it('rechaza contraseñas débiles (< 10 caracteres)', async () => {
    await expect(createVault('corta', DATA, FAST)).rejects.toMatchObject({ code: 'weak-passphrase' });
  });

  it('rechaza formatos ajenos, versiones desconocidas e iteraciones fuera de rango', async () => {
    const { envelope } = await createVault(PASS, DATA, FAST);
    expect(() => parseEnvelope({})).toThrow(VaultError);
    expect(() => parseEnvelope(null)).toThrow(VaultError);
    expect(() => parseEnvelope({ ...envelope, v: 2 })).toThrow(/no soportada/);
    expect(() => parseEnvelope({ ...envelope, kdf: { ...envelope.kdf, iterations: 1 } })).toThrow(VaultError);
    expect(() => parseEnvelope({ ...envelope, kdf: { ...envelope.kdf, iterations: 1e9 } })).toThrow(VaultError);
  });

  it('cambiar la contraseña recifra con sal nueva y la anterior deja de servir', async () => {
    const { envelope } = await createVault(PASS, DATA, FAST);
    const NEW = 'nueva contraseña segura';
    const changed = await changePassphrase<typeof DATA>(envelope, PASS, NEW, FAST);
    expect(changed.envelope.kdf.salt).not.toBe(envelope.kdf.salt);
    expect((await unlock<typeof DATA>(changed.envelope, NEW)).data).toEqual(DATA);
    await expect(unlock(changed.envelope, PASS)).rejects.toBeInstanceOf(VaultError);
  });

  it('cambiar la contraseña exige la actual', async () => {
    const { envelope } = await createVault(PASS, DATA, FAST);
    await expect(changePassphrase(envelope, 'no es la actual', 'nueva contraseña segura', FAST)).rejects.toBeInstanceOf(VaultError);
  });

  it('acepta acentos y normaliza Unicode (NFC y NFD equivalen)', async () => {
    const nfc = 'contraseña-ñandú-ñ';
    const nfd = nfc.normalize('NFD');
    const { envelope } = await createVault(nfc, DATA, FAST);
    expect((await unlock<typeof DATA>(envelope, nfd)).data).toEqual(DATA);
  });
});
