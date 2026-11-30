import { randomBytes } from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I to stay readable

function randomCode(length) {
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

/** e.g. CHARDHO-ENR-7F3K2M9Q */
export function reference(prefix = 'ENR') {
  return `CHARDHO-${prefix}-${randomCode(8)}`;
}

/** e.g. CHARDHO-FS-2026-8841 */
export function credentialId(certPrefix) {
  const digits = String(randomBytes(2).readUInt16BE(0) % 9000 + 1000);
  return `${certPrefix}-${digits}`;
}

export default { reference, credentialId };
