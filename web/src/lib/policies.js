/**
 * Keep these in step with server/lib/policies.js. The version string is stored
 * with enrollment, enquiry and guidance consents so acceptances stay auditable.
 */
export const POLICY_VERSION = '2026-11-30';
export const POLICY_UPDATED = '30 November 2026';

export const POLICY_LINKS = [
  { slug: 'terms', title: 'Terms & Conditions', href: '/terms' },
  { slug: 'fee-policy', title: 'Fee & Refund Policy', href: '/fee-policy' },
  { slug: 'privacy', title: 'Privacy & Security', href: '/privacy' },
];
