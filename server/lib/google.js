import { ApiError } from './errors.js';

const TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo';

function invalid(message = 'That Google sign-in could not be verified. Please try again.') {
  return new ApiError(401, 'google_token_invalid', message);
}

/**
 * Verify a Google Identity Services ID token with Google's tokeninfo endpoint.
 *
 * Signature verification is delegated to Google; we then enforce that the
 * token was minted for this site's client ID, is unexpired, belongs to a
 * verified email address and carries a stable subject. No Google client secret
 * is required for the browser ID-token flow.
 *
 * `fetchImpl` is injectable so the contract can be tested without network I/O.
 */
export async function verifyGoogleIdToken(
  credential,
  { clientId, fetchImpl = fetch, timeoutMs = 5000 } = {},
) {
  if (!clientId) {
    throw new ApiError(
      503,
      'google_not_configured',
      'Google sign-in is not configured. Add GOOGLE_CLIENT_ID to the server environment.',
    );
  }
  if (typeof credential !== 'string' || credential.trim().length < 20 || credential.length > 8192) {
    throw invalid('Google did not return a valid sign-in credential.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetchImpl(`${TOKENINFO_URL}?id_token=${encodeURIComponent(credential.trim())}`, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: controller.signal,
    });
  } catch (error) {
    throw new ApiError(
      502,
      'google_unavailable',
      error?.name === 'AbortError'
        ? 'Google sign-in timed out. Please try again.'
        : 'Google sign-in is temporarily unavailable. Please try again.',
    );
  } finally {
    clearTimeout(timer);
  }

  if (response.status >= 500) {
    throw new ApiError(
      502,
      'google_unavailable',
      'Google sign-in is temporarily unavailable. Please try again.',
    );
  }
  if (!response.ok) throw invalid();

  let profile;
  try {
    profile = await response.json();
  } catch {
    throw invalid();
  }

  if (!profile || typeof profile !== 'object') throw invalid();
  if (profile.aud !== clientId) {
    throw invalid('That Google token was issued for a different application.');
  }
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(profile.iss)) {
    throw invalid('That Google token has an unexpected issuer.');
  }
  if (!(profile.email_verified === true || profile.email_verified === 'true')) {
    throw invalid('Google has not verified the email address on that account.');
  }
  const email = String(profile.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) throw invalid();
  const expiresAt = Number(profile.exp);
  if (!Number.isFinite(expiresAt) || expiresAt * 1000 <= Date.now()) {
    throw invalid('That Google sign-in has expired. Please try again.');
  }
  if (!profile.sub) throw invalid();

  return {
    email,
    subject: String(profile.sub),
    name: profile.name || null,
    picture: profile.picture || null,
    hostedDomain: profile.hd || null,
  };
}

export default { verifyGoogleIdToken };
