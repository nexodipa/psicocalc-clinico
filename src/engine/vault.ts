/**
 * Bóveda cifrada. Los datos clínicos solo existen en claro en memoria mientras la sesión está
 * desbloqueada; en disco (localStorage) y en las copias de seguridad solo hay el sobre cifrado.
 *
 *  - Derivación de clave: PBKDF2-HMAC-SHA-256, 600 000 iteraciones por defecto (recomendación OWASP 2023).
 *  - Cifrado: AES-256-GCM con IV aleatorio de 96 bits nuevo en cada guardado.
 *  - Los parámetros del sobre (formato, versión, hash, iteraciones, sal) van como datos adicionales
 *    autenticados: cambiarlos a mano invalida el descifrado.
 *
 * No hay recuperación: sin la contraseña los datos no se pueden leer, ni siquiera por quien escribió esto.
 */

export const VAULT_FORMAT = 'psicocalc-vault';
export const VAULT_VERSION = 1;
export const DEFAULT_ITERATIONS = 600_000;
const MIN_ITERATIONS = 100_000; // por debajo, el sobre se rechaza
const MAX_ITERATIONS = 5_000_000; // por encima, un archivo manipulado podría colgar el navegador
export const MIN_PASSPHRASE_LENGTH = 10;

export interface Envelope {
  format: typeof VAULT_FORMAT;
  v: number;
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string };
  cipher: { name: 'AES-GCM'; iv: string };
  ct: string;
}

export interface VaultSession {
  key: CryptoKey;
  kdf: Envelope['kdf'];
}

export class VaultError extends Error {
  constructor(
    public readonly code: 'bad-format' | 'bad-passphrase-or-corrupt' | 'weak-passphrase' | 'unsupported',
    message: string,
  ) {
    super(message);
    this.name = 'VaultError';
  }
}

const enc = new TextEncoder();
const dec = new TextDecoder();

export function toB64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromB64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function aad(kdf: Envelope['kdf'], v: number): Uint8Array {
  return enc.encode([VAULT_FORMAT, v, kdf.name, kdf.hash, kdf.iterations, kdf.salt].join('|'));
}

async function deriveKey(passphrase: string, kdf: Envelope['kdf']): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase.normalize('NFKC')), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: kdf.hash, iterations: kdf.iterations, salt: fromB64(kdf.salt) as BufferSource },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export function checkPassphrase(passphrase: string): void {
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
    throw new VaultError('weak-passphrase', `La contraseña debe tener al menos ${MIN_PASSPHRASE_LENGTH} caracteres.`);
  }
}

function newKdf(iterations: number): Envelope['kdf'] {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { name: 'PBKDF2', hash: 'SHA-256', iterations, salt: toB64(salt) };
}

/** Cifra los datos con la clave de la sesión. Genera un IV nuevo en cada llamada. */
export async function seal<T>(session: VaultSession, data: T): Promise<Envelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad(session.kdf, VAULT_VERSION) as BufferSource },
    session.key,
    enc.encode(JSON.stringify(data)),
  );
  return {
    format: VAULT_FORMAT,
    v: VAULT_VERSION,
    kdf: session.kdf,
    cipher: { name: 'AES-GCM', iv: toB64(iv) },
    ct: toB64(new Uint8Array(ct)),
  };
}

/** Crea una bóveda nueva con una sal nueva. */
export async function createVault<T>(
  passphrase: string,
  data: T,
  iterations = DEFAULT_ITERATIONS,
): Promise<{ envelope: Envelope; session: VaultSession }> {
  checkPassphrase(passphrase);
  const kdf = newKdf(iterations);
  const session: VaultSession = { key: await deriveKey(passphrase, kdf), kdf };
  return { envelope: await seal(session, data), session };
}

export function parseEnvelope(raw: unknown): Envelope {
  const e = raw as Partial<Envelope> | null;
  const ok =
    e &&
    typeof e === 'object' &&
    e.format === VAULT_FORMAT &&
    typeof e.v === 'number' &&
    e.kdf?.name === 'PBKDF2' &&
    e.kdf.hash === 'SHA-256' &&
    typeof e.kdf.salt === 'string' &&
    Number.isInteger(e.kdf.iterations) &&
    e.cipher?.name === 'AES-GCM' &&
    typeof e.cipher.iv === 'string' &&
    typeof e.ct === 'string';
  if (!ok) throw new VaultError('bad-format', 'El archivo no es una bóveda de PsicoCalc válida.');
  const env = e as Envelope;
  if (env.v !== VAULT_VERSION) throw new VaultError('unsupported', `Versión de bóveda no soportada: ${env.v}.`);
  if (env.kdf.iterations < MIN_ITERATIONS || env.kdf.iterations > MAX_ITERATIONS) {
    throw new VaultError('bad-format', 'Parámetros de derivación fuera de rango.');
  }
  return env;
}

/** Descifra. Una contraseña incorrecta y un archivo alterado dan el mismo error, a propósito. */
export async function unlock<T>(
  rawEnvelope: unknown,
  passphrase: string,
): Promise<{ data: T; session: VaultSession }> {
  const env = parseEnvelope(rawEnvelope);
  try {
    const key = await deriveKey(passphrase, env.kdf);
    const plain = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: fromB64(env.cipher.iv) as BufferSource,
        additionalData: aad(env.kdf, env.v) as BufferSource,
      },
      key,
      fromB64(env.ct) as BufferSource,
    );
    return { data: JSON.parse(dec.decode(plain)) as T, session: { key, kdf: env.kdf } };
  } catch {
    throw new VaultError('bad-passphrase-or-corrupt', 'Contraseña incorrecta o archivo alterado.');
  }
}

/** Cambia la contraseña: nueva sal, nueva clave, datos recifrados. Exige la contraseña actual. */
export async function changePassphrase<T>(
  envelope: Envelope,
  currentPassphrase: string,
  newPassphrase: string,
  iterations = DEFAULT_ITERATIONS,
): Promise<{ envelope: Envelope; session: VaultSession }> {
  checkPassphrase(newPassphrase);
  const { data } = await unlock<T>(envelope, currentPassphrase);
  return createVault(newPassphrase, data, iterations);
}
