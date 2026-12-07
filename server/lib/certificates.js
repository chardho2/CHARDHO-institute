import config from '../config.js';
import { all, run } from '../db.js';

export const CERTIFICATE_SERIAL_PREFIX = 'CHARDHO-CERT';

const SERIAL_PATTERN = /^CHARDHO-CERT-(\d{4})-(\d{6})$/;

/**
 * Next human-readable serial in the institute register, e.g.
 * `CHARDHO-CERT-2026-000001`. Serials run per calendar year and are allocated
 * before the certificate row is inserted, so a purchase order, admin issue and
 * student self-issue all share one sequence.
 */
export function nextCertificateSerial(year = new Date().getUTCFullYear()) {
  const prefix = `${CERTIFICATE_SERIAL_PREFIX}-${year}-`;
  const rows = all(
    'SELECT serial_no FROM certificates WHERE serial_no LIKE ?',
    `${prefix}%`,
  );
  let highest = 0;
  for (const row of rows) {
    const match = SERIAL_PATTERN.exec(String(row.serial_no || ''));
    if (match && Number(match[1]) === Number(year)) {
      highest = Math.max(highest, Number(match[2]));
    }
  }
  return `${prefix}${String(highest + 1).padStart(6, '0')}`;
}

/**
 * Give certificates created before serial numbers existed a stable register
 * number. Runs once per boot and is a no-op afterwards.
 */
export function backfillCertificateSerials() {
  const rows = all(
    `SELECT id, created_at FROM certificates
     WHERE serial_no IS NULL OR serial_no = ''
     ORDER BY created_at, id`,
  );
  const fallbackYear = new Date().getUTCFullYear();
  let updated = 0;
  for (const row of rows) {
    const match = /^(\d{4})/.exec(String(row.created_at || ''));
    const year = match ? match[1] : String(fallbackYear);
    run(
      'UPDATE certificates SET serial_no = ? WHERE id = ?',
      nextCertificateSerial(year),
      row.id,
    );
    updated += 1;
  }
  return updated;
}

/**
 * Absolute public verification URL that a certificate QR code should open. The
 * QR carries the human serial number when one exists, so scanning the printed
 * certificate looks up the register number rather than the internal ID.
 */
export function certificateVerificationUrl(req, credentialId, serialNumber = null) {
  const origin = config.publicSiteUrl || `${req.protocol}://${req.get('host')}`;
  const token = serialNumber || credentialId;
  const param = serialNumber ? 'serial' : 'credential';
  return `${origin}/verify?${param}=${encodeURIComponent(token)}`;
}

export default {
  CERTIFICATE_SERIAL_PREFIX,
  nextCertificateSerial,
  backfillCertificateSerials,
  certificateVerificationUrl,
};
