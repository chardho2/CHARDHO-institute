/**
 * Policy versions used for consent records.
 *
 * When the Terms, Fee Policy or Privacy & Security notice change materially,
 * bump POLICY_VERSION. New consents then record the version the student saw,
 * which keeps historical acceptances auditable.
 */
export const POLICY_VERSION = '2026-11-30';
export const POLICY_UPDATED_AT = '30 November 2026';

export const POLICIES = Object.freeze([
  {
    slug: 'terms',
    title: 'Terms & Conditions',
    href: '/terms',
    summary: 'Admissions, attendance, certification, conduct and placement support.',
  },
  {
    slug: 'fee-policy',
    title: 'Fee & Refund Policy',
    href: '/fee-policy',
    summary: 'Dual fee tracks, payment schedule, cancellation, refunds and scholarships.',
  },
  {
    slug: 'privacy',
    title: 'Privacy & Security',
    href: '/privacy',
    summary: 'What data the campus collects, how it is protected and your rights.',
  },
]);

export default { POLICY_VERSION, POLICY_UPDATED_AT, POLICIES };
