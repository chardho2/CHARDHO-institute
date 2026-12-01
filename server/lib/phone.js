/**
 * Mobile-number normalisation for sign-in.
 *
 * Campus records store Indian mobiles as E.164 (`+919492620142`), but people
 * type them in every common local shape: `+91 94926 20142`, `9492620142`,
 * `09492620142` or `919492620142`. Reducing both sides to the same E.164 value
 * lets one indexed lookup behave predictably without caring about spaces,
 * dashes or brackets.
 */
const INDIA_COUNTRY_CODE = '91';
const INDIA_NATIONAL_LENGTH = 10;

export function normalizePhone(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;

  const digits = raw.replace(/\D/g, '');
  if (digits.length < INDIA_NATIONAL_LENGTH) return null;

  // Bare 10-digit Indian mobile (9492620142).
  if (digits.length === INDIA_NATIONAL_LENGTH) {
    return `+${INDIA_COUNTRY_CODE}${digits}`;
  }

  // Trunk-prefixed local mobile (09492620142).
  if (
    digits.length === INDIA_NATIONAL_LENGTH + 1 &&
    digits.startsWith('0')
  ) {
    return `+${INDIA_COUNTRY_CODE}${digits.slice(1)}`;
  }

  // Already in country-code form (919492620142).
  if (
    digits.length === INDIA_NATIONAL_LENGTH + 2 &&
    digits.startsWith(INDIA_COUNTRY_CODE)
  ) {
    return `+${digits}`;
  }

  // Other international numbers are kept as a best-effort E.164 value.
  return `+${digits}`;
}

export default normalizePhone;
