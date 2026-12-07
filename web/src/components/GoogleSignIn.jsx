import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';

const SCRIPT_ID = 'google-gsi-client';

/**
 * Google Identity Services button. The public client ID comes from the API so
 * the same build works on localhost, previews and production. Only ID tokens
 * are sent to the server; no Google access tokens or client secret are used.
 */
export default function GoogleSignIn({ onCredential }) {
  const [config, setConfig] = useState(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const [loadIssue, setLoadIssue] = useState(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/api/auth/google/config')
      .then((payload) => {
        if (!cancelled) setConfig(payload?.data || { enabled: false });
      })
      .catch(() => {
        if (!cancelled) setConfig({ enabled: false });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!config?.enabled || !config.clientId) return undefined;
    let cancelled = false;

    const init = () => {
      if (cancelled) return;
      const google = window.google;
      if (!google?.accounts?.id || !buttonRef.current) {
        setLoadIssue('Google sign-in is unavailable here. Continue with password or OTP.');
        return;
      }
      try {
        google.accounts.id.initialize({
          client_id: config.clientId,
          auto_select: false,
          cancel_on_tap_outside: true,
          callback: (response) => {
            if (response?.credential) {
              setError(null);
              onCredential(response.credential);
            } else {
              setError('Google did not return a sign-in credential. Please try again.');
            }
          },
        });
        buttonRef.current.replaceChildren();
        const width = Math.max(
          220,
          Math.min(380, Math.round(buttonRef.current.offsetWidth || 320)),
        );
        google.accounts.id.renderButton(buttonRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          shape: 'pill',
          logo_alignment: 'left',
          width,
        });
        setReady(true);
        setLoadIssue(null);
      } catch {
        setLoadIssue('Google sign-in is unavailable here. Continue with password or OTP.');
      }
    };

    const existing = document.getElementById(SCRIPT_ID);
    if (window.google?.accounts?.id) {
      init();
    } else if (existing) {
      existing.addEventListener('load', init);
      if (window.google?.accounts?.id) init();
    } else {
      const script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.addEventListener('load', init);
      script.addEventListener('error', () => {
        if (!cancelled) {
          setLoadIssue('Google sign-in is unavailable here. Continue with password or OTP.');
        }
      });
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
      existing?.removeEventListener('load', init);
    };
  }, [config, onCredential]);

  if (!config?.enabled || !config.clientId) return null;

  return (
    <div className="mt-4 space-y-2.5">
      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">or</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      {!loadIssue && (
        <div
          ref={buttonRef}
          className={`flex min-h-11 w-full items-center justify-center overflow-hidden rounded-full ${
            ready ? '' : 'skeleton'
          }`}
        />
      )}
      <p className="text-center text-[10px] leading-relaxed text-slate-500">
        Use the Google account that matches your campus email. Administrators still sign in with a
        password and campus PIN.
      </p>
      {loadIssue && (
        <p role="status" className="rounded-xl bg-slate-100 px-3 py-2 text-center text-[10px] font-semibold text-slate-600">
          {loadIssue}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-amber-500/10 px-3 py-2 text-center text-[10px] font-semibold text-amber-800">
          {error}
        </p>
      )}
    </div>
  );
}
