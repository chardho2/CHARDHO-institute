import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';

const SCRIPT_ID = 'google-gsi-client';

/**
 * Google Identity Services button. The public client ID comes from the API so
 * the same build works on localhost, previews and production. Only ID tokens
 * are sent to the server; no Google access tokens or client secret are used.
 */
export default function GoogleSignIn({ onCredential, intent = 'signin', showDivider = true, onAvailability }) {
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
        if (!cancelled) {
          const next = payload?.data || { enabled: false };
          setConfig(next);
          if (!next.enabled || !next.clientId) onAvailability?.(false);
        }
      })
      .catch(() => {
        if (!cancelled) { setConfig({ enabled: false }); onAvailability?.(false); }
      });
    return () => {
      cancelled = true;
    };
  }, [onAvailability]);

  useEffect(() => {
    if (!config?.enabled || !config.clientId) return undefined;
    let cancelled = false;

    const init = () => {
      if (cancelled) return;
      const google = window.google;
      if (!google?.accounts?.id || !buttonRef.current) {
        setLoadIssue('Google sign-in is unavailable here. Continue with password or OTP.');
        onAvailability?.(false);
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
          text: intent === 'signup' ? 'signup_with' : 'signin_with',
          shape: 'pill',
          logo_alignment: 'left',
          width,
        });
        setReady(true);
        setLoadIssue(null);
        onAvailability?.(true);
      } catch {
        setLoadIssue('Google sign-in is unavailable here. Continue with password or OTP.');
        onAvailability?.(false);
      }
    };

    let script = document.getElementById(SCRIPT_ID);
    const onError = () => {
      script?.remove();
      if (!cancelled) {
        setLoadIssue('Google is unavailable here. Try again later or contact the campus office.');
        onAvailability?.(false);
      }
    };
    if (window.google?.accounts?.id) {
      init();
    } else {
      if (!script) {
        script = document.createElement('script');
        script.id = SCRIPT_ID;
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        // Remove failed scripts even if the component unmounts while loading.
        script.addEventListener('error', () => script.remove(), { once: true });
        script.addEventListener('load', init);
        script.addEventListener('error', onError);
        document.head.appendChild(script);
      } else {
        script.addEventListener('load', init);
        script.addEventListener('error', onError);
      }
    }

    return () => {
      cancelled = true;
      script?.removeEventListener('load', init);
      script?.removeEventListener('error', onError);
    };
  }, [config, onCredential, intent, onAvailability]);

  if (!config) return <p role="status" className="mt-3 text-center text-xs text-slate-500">Loading Google sign-in…</p>;
  if (!config.enabled || !config.clientId) return <p role="status" className="mt-3 rounded-xl bg-slate-100 p-3 text-center text-xs text-slate-600">Google sign-in is not configured yet. Contact the campus office or use another sign-in method.</p>;

  return (
    <div className="mt-4 space-y-2.5">
      {showDivider && <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">or</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>}
      {!loadIssue && (
        <div
          ref={buttonRef}
          className={`flex min-h-11 w-full items-center justify-center overflow-hidden rounded-full ${
            ready ? '' : 'skeleton'
          }`}
        />
      )}
      <p className="text-center text-[10px] leading-relaxed text-slate-500">
        {intent === 'signup' ? 'Choose your Google account to request access. A campus administrator must approve your request.' : 'Use the Google account that matches your campus email. Administrators still sign in with a password and campus PIN.'}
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
