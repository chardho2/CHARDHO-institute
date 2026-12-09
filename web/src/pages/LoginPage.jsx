import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  GraduationCap,
  KeyRound,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthProvider';
import { useToast } from '../context/ToastProvider';
import { Button, Field, Input, Spinner } from '../components/ui';
import GoogleSignIn from '../components/GoogleSignIn';
import WordPressLoginPage from './WordPressLoginPage';
import LoginBackdrop from '../components/LoginBackdrop';
import { cx } from '../lib/format';
import { api } from '../lib/api';

const roles = [
  {
    id: 'student',
    label: 'Student',
    icon: GraduationCap,
    hint: 'Email, mobile or roll number',
    blurb: 'Courses, notes, timetable & certificates',
  },
  {
    id: 'faculty',
    label: 'Faculty',
    icon: Users,
    hint: 'Campus email or mobile',
    blurb: 'Teaching schedule, notes & batch students',
  },
  {
    id: 'admin',
    label: 'Admin',
    icon: ShieldCheck,
    hint: 'Campus email or mobile',
    blurb: 'Admissions, documents & campus operations',
  },
];

function destinationFor(role, pathname, search) {
  const requested = `${pathname || '/'}${search || ''}`;
  if (!requested || requested === '/' || requested === '/login') {
    return role === 'student' ? '/' : `/portal/${role}/dashboard`;
  }
  if (requested.startsWith('/portal/')) {
    const requestedRole = requested.split('/')[2];
    if (requestedRole !== role) return `/portal/${role}/dashboard`;
  }
  return requested;
}

export default function LoginPage() {
  if (typeof window !== 'undefined' && window.CHARDHO_WP) return <WordPressLoginPage />;
  return <LegacyLoginPage />;
}

function LegacyLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { push } = useToast();
  const { login, loginWithGoogle, requestOtp, loginWithOtp } = useAuth();
  const [role, setRole] = useState('student');
  const [mode, setMode] = useState('password');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [otpStep, setOtpStep] = useState('request');
  const [code, setCode] = useState('');
  const [demoCode, setDemoCode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestSent, setRequestSent] = useState(false);
  const [googleRequestSent, setGoogleRequestSent] = useState(false);
  const [requestForm, setRequestForm] = useState({ name: '', email: '', role: 'student', phone: '', rollNo: '', department: '' });
  const isWordPress = typeof window !== 'undefined' && !!window.CHARDHO_WP;

  const activeRole = roles.find((entry) => entry.id === role) || roles[0];

  useEffect(() => {
    document.title = 'Sign in | Chardho Aspire Institute';
    const description = document.querySelector('meta[name="description"]');
    if (description) {
      description.setAttribute(
        'content',
        'Secure campus sign-in for Chardho students, faculty and administrators.',
      );
    }
  }, []);

  const switchRole = (nextRole) => {
    setRole(nextRole);
    setMode('password');
    setOtpStep('request');
    setCode('');
    setDemoCode(null);
    setError(null);
    setPin('');
  };

  const completed = useCallback(
    (signedInUser, effectiveRole = role) => {
      const target = destinationFor(effectiveRole, location.pathname, location.search);
      push(`Welcome back, ${signedInUser?.name || 'friend'}.`, 'success');
      navigate(target, { replace: true });
    },
    [role, location.pathname, location.search, navigate, push],
  );

  // Sandboxed preview iframes may block native form submission entirely
  // (Chrome logs "Blocked form submission... 'allow-forms' permission is not
  // set"). Treat the button click and the Enter key as ordinary actions so
  // signing in never depends on the iframe's allow-forms flag.
  const submitOnEnter = (handler) => (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handler(event);
    }
  };

  const handlePassword = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = await login({
        role,
        identifier: identifier.trim(),
        password,
        pin: pin.trim(),
      });
      completed(payload);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRequestOtp = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = await requestOtp({ identifier: identifier.trim(), role });
      setDemoCode(payload?.data?.demoCode || null);
      setOtpStep('verify');
      push(payload.message || 'If that account exists, an OTP has been sent.', 'info');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = await loginWithOtp({
        identifier: identifier.trim(),
        code: code.trim(),
        role,
        pin: pin.trim(),
      });
      completed(payload);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitRequest = async (event) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await api.post('/api/auth/access-request', requestForm);
      setRequestSent(true);
      setRequestForm({ name: '', email: '', role: 'student', phone: '', rollNo: '', department: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleRequest = useCallback(async (credential) => {
    setError(null);
    setBusy(true);
    try {
      await api.post('/api/auth/google/access-request', { credential, role: requestForm.role });
      setGoogleRequestSent(true);
      setRequestSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }, [requestForm.role]);

  const handleGoogle = useCallback(
    async (credential) => {
      setError(null);
      setBusy(true);
      try {
        const signedInUser = await loginWithGoogle(credential);
        completed(signedInUser, signedInUser?.role || role);
      } catch (err) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
    },
    [loginWithGoogle, completed, role],
  );

  return (
    <div className="relative min-h-dvh overflow-hidden bg-ink-950 text-white">
      <LoginBackdrop />
      <div className="relative z-10 mx-auto grid min-h-dvh w-full max-w-6xl items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:py-14">
        <section className="hidden lg:block">
          <div className="flex items-center gap-3">
            <img
              src="/icon-192.png"
              alt=""
              width="44"
              height="44"
              className="h-11 w-11 rounded-2xl shadow-lg ring-1 ring-white/20"
            />
            <div className="leading-tight">
              <p className="font-display text-base font-extrabold tracking-tight">
                CHARDHO <span className="gradient-text">ASPIRE</span>
              </p>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                Institute · Hindupur
              </p>
            </div>
          </div>

          <span className="mt-10 inline-flex items-center gap-2 rounded-full border border-accent-400/30 bg-accent-400/10 px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-accent-300">
            <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
            Private campus access
          </span>
          <h1 className="mt-4 max-w-xl text-balance font-display text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
            The entire campus, behind one secure door.
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-relaxed text-slate-300">
            Program details, batch timings, admissions documents and certificate verification are
            available only after sign-in. {isWordPress ? 'Request access for campus approval.' : 'Use the account issued by the campus office — there is no public sign-up.'}
          </p>

          <ul className="mt-8 grid max-w-lg gap-3 text-xs font-semibold text-slate-200">
            {[
              'Student, faculty and administrator accounts with role-based access',
              'Password, mobile OTP or Google sign-in; admin also needs the campus PIN',
              'Private admissions documents stay inside the authenticated session',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>

          <div className="mt-9 flex flex-wrap gap-2">
            {['Full-Stack', 'AI & Data', 'Cyber Security', 'Cloud', 'Design', 'Placements'].map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] font-bold text-slate-300"
              >
                {tag}
              </span>
            ))}
          </div>

          <div className="mt-7 inline-flex items-center gap-2 font-mono text-[9px] font-bold uppercase tracking-[0.22em] text-accent-300/70">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            Campus intranet · Role-based access · IST
          </div>
        </section>

        <section className="mx-auto w-full max-w-md lg:mx-0 lg:justify-self-end">
          <Link to="/" className="mb-5 inline-flex text-sm font-bold text-white hover:underline">← Back to website</Link>
          <div className="mb-5 flex items-center gap-3 lg:hidden">
            <img
              src="/icon-192.png"
              alt=""
              width="40"
              height="40"
              className="h-10 w-10 rounded-2xl ring-1 ring-white/20"
            />
            <div className="leading-tight">
              <p className="font-display text-sm font-extrabold">
                CHARDHO <span className="gradient-text">ASPIRE</span>
              </p>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                Institute · Hindupur
              </p>
            </div>
          </div>

          <div className="login-card rounded-[1.75rem] border border-white/10 bg-white p-5 text-slate-900 sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-700">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Secure sign-in
                </p>
                <h2 className="mt-1 font-display text-xl font-extrabold tracking-tight text-slate-900">
                  Sign in to open the website
                </h2>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  {isWordPress ? 'Choose your role and continue with Google, or use your campus credentials.' : 'Choose your campus role, then use the credentials issued to you.'}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-600">
                <LockKeyhole className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            {requestOpen ? (
              <div className="mt-5 space-y-3">
                <h3 className="font-display text-base font-bold">Request a campus account</h3>
                <p className="text-xs text-slate-500">Your request does not grant access. The campus office must verify and approve it first. Use an email you can access.</p>
                {requestSent ? (
                  <p role="status" className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">{googleRequestSent ? 'Request submitted. After the campus office approves it, return here and sign in with the same Google account.' : 'Request submitted. After approval, check your email for a password setup link. Contact the campus office if you need help.'}</p>
                ) : (
                  <div className="space-y-3">
                    <Field label="Request role" htmlFor="request-role"><select id="request-role" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" value={requestForm.role} onChange={(e) => setRequestForm({ ...requestForm, role: e.target.value })}><option value="student">Student</option><option value="faculty">Faculty</option></select></Field>
                    <GoogleSignIn onCredential={handleGoogleRequest} intent="signup" showDivider={false} />
                    {busy && <p role="status" className="text-center text-xs text-slate-500">Submitting request…</p>}
                    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
                    <details className="rounded-xl border border-slate-200 p-3">
                    <summary className="cursor-pointer text-xs font-bold text-brand-700">Request access without Google</summary>
                    <div className="mt-3 space-y-3" onKeyDown={submitOnEnter(submitRequest)}>
                    <Field label="Full name" htmlFor="request-name"><Input id="request-name" value={requestForm.name} onChange={(e) => setRequestForm({ ...requestForm, name: e.target.value })} autoComplete="name" maxLength={120} /></Field>
                    <Field label="Email address" htmlFor="request-email" hint="Use your Google email if you plan to sign in with Google."><Input id="request-email" type="email" value={requestForm.email} onChange={(e) => setRequestForm({ ...requestForm, email: e.target.value })} autoComplete="email" maxLength={160} /></Field>
                    <Field label="Mobile number (optional)" htmlFor="request-phone"><Input id="request-phone" type="tel" value={requestForm.phone} onChange={(e) => setRequestForm({ ...requestForm, phone: e.target.value })} maxLength={25} /></Field>
                    {requestForm.role === 'student' && <Field label="Roll number (optional)" htmlFor="request-roll"><Input id="request-roll" value={requestForm.rollNo} onChange={(e) => setRequestForm({ ...requestForm, rollNo: e.target.value })} maxLength={40} /></Field>}
                    <Field label="Programme or department (optional)" htmlFor="request-department"><Input id="request-department" value={requestForm.department} onChange={(e) => setRequestForm({ ...requestForm, department: e.target.value })} maxLength={120} /></Field>
                    <Button type="button" className="w-full" onClick={submitRequest} disabled={busy}>{busy ? 'Submitting…' : 'Submit access request'}</Button>
                    </div></details>
                  </div>
                )}
                <button type="button" onClick={() => { setRequestOpen(false); setRequestSent(false); setGoogleRequestSent(false); setError(null); }} className="w-full text-center text-xs font-bold text-brand-700">Back to sign in</button>
              </div>
            ) : <>
            <div className="mt-5 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Choose your role">
              {roles.map((entry) => {
                const Icon = entry.icon;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    role="tab"
                    aria-selected={role === entry.id}
                    onClick={() => switchRole(entry.id)}
                    className={cx(
                      'flex min-h-10 flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1.5 text-[10px] font-extrabold transition sm:flex-row sm:gap-1.5 sm:text-[11px]',
                      role === entry.id
                        ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200'
                        : 'text-slate-500 hover:text-slate-700',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {entry.label}
                  </button>
                );
              })}
            </div>

            <p className="mt-2 text-center text-[10px] text-slate-500">{activeRole.blurb}</p>
            {isWordPress && role !== 'admin' && <GoogleSignIn onCredential={handleGoogle} showDivider={false} />}

            <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1" role="tablist" aria-label="Sign-in method">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'password'}
                  onClick={() => { setMode('password'); setError(null); }}
                  className={cx(
                    'flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[10px] font-extrabold transition',
                    mode === 'password' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500',
                  )}
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  Password
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'otp'}
                  onClick={() => { setMode('otp'); setOtpStep('request'); setError(null); }}
                  className={cx(
                    'flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[10px] font-extrabold transition',
                    mode === 'otp' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500',
                  )}
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  OTP login
                </button>
            </div>

            {mode === 'password' && (
              <div className="mt-4 space-y-3.5" onKeyDown={submitOnEnter(handlePassword)}>
                <Field label={activeRole.hint} htmlFor="site-login-identifier">
                  <Input
                    id="site-login-identifier"
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    autoComplete="username"
                    inputMode="text"
                    placeholder={
                      role === 'student'
                        ? 'you@chardho.com, +91 94926 20142 or HDP-2026-104'
                        : 'you@chardho.com or +91 94926 20142'
                    }
                    required
                  />
                </Field>
                <Field label="Password" htmlFor="site-login-password">
                  <Input
                    id="site-login-password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    required
                  />
                </Field>
                {role === 'admin' && (
                  <Field label="Campus PIN" htmlFor="site-login-pin" hint="Issued by the director’s office.">
                    <Input
                      id="site-login-pin"
                      type="password"
                      inputMode="numeric"
                      value={pin}
                      onChange={(event) => setPin(event.target.value)}
                      autoComplete="one-time-code"
                      placeholder="4-digit PIN"
                      maxLength={8}
                      required
                    />
                  </Field>
                )}
                {error && (
                  <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-[11px] font-semibold text-rose-700">
                    {error}
                  </p>
                )}
                <Button type="button" onClick={handlePassword} size="lg" className="w-full" disabled={busy}>
                  {busy ? <Spinner /> : null}
                  {busy ? 'Signing in…' : 'Sign in'}
                  {!busy && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                </Button>
              </div>
            )}

            {mode === 'otp' && otpStep === 'request' && (
              <div className="mt-4 space-y-3.5" onKeyDown={submitOnEnter(handleRequestOtp)}>
                <Field
                  label={role === 'student' ? 'Registered mobile, email or roll number' : 'Campus email or mobile'}
                  htmlFor="site-otp-identifier"
                  hint="Use the mobile number or email registered with the campus office. The published demo code works in demo mode."
                >
                  <Input
                    id="site-otp-identifier"
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    autoComplete="username"
                    placeholder={
                      role === 'student'
                        ? 'student@chardho.com, +91 94926 20142 or HDP-2026-104'
                        : 'you@chardho.com or +91 94926 20142'
                    }
                    inputMode="text"
                    required
                  />
                </Field>
                {error && (
                  <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-[11px] font-semibold text-rose-700">
                    {error}
                  </p>
                )}
                <Button type="button" onClick={handleRequestOtp} size="lg" className="w-full" disabled={busy}>
                  {busy ? <Spinner /> : <Smartphone className="h-4 w-4" aria-hidden="true" />}
                  {busy ? 'Sending…' : 'Send OTP'}
                </Button>
              </div>
            )}

            {mode === 'otp' && otpStep === 'verify' && (
              <div className="mt-4 space-y-3.5" onKeyDown={submitOnEnter(handleVerifyOtp)}>
                <Field
                  label="6-digit OTP"
                  htmlFor="site-otp-code"
                  hint={demoCode ? `Demo mode code: ${demoCode}` : 'Codes expire after 10 minutes.'}
                >
                  <Input
                    id="site-otp-code"
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="\d{6}"
                    maxLength={6}
                    placeholder="••••••"
                    className="text-center font-mono text-lg tracking-[0.5em]"
                    required
                  />
                </Field>
                {demoCode && (
                  <button
                    type="button"
                    onClick={() => setCode(demoCode)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-brand-300 px-3 py-2 text-[11px] font-bold text-brand-700 transition hover:bg-brand-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Use demo code {demoCode}
                  </button>
                )}
                {role === 'admin' && (
                  <Field label="Campus PIN" htmlFor="site-otp-pin" hint="Required for administrator OTP sign-in.">
                    <Input
                      id="site-otp-pin"
                      type="password"
                      inputMode="numeric"
                      value={pin}
                      onChange={(event) => setPin(event.target.value)}
                      autoComplete="one-time-code"
                      placeholder="4-digit PIN"
                      maxLength={8}
                      required
                    />
                  </Field>
                )}
                {error && (
                  <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-[11px] font-semibold text-rose-700">
                    {error}
                  </p>
                )}
                <Button type="button" onClick={handleVerifyOtp} size="lg" className="w-full" disabled={busy}>
                  {busy ? <Spinner /> : null}
                  {busy ? 'Verifying…' : 'Verify & sign in'}
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep('request');
                    setCode('');
                    setDemoCode(null);
                    setError(null);
                  }}
                  className="w-full text-center text-[11px] font-bold text-slate-500 hover:text-brand-600"
                >
                  Use a different account
                </button>
              </div>
            )}

            {!isWordPress && role !== 'admin' && <GoogleSignIn onCredential={handleGoogle} />}

            {isWordPress && <Button type="button" variant="secondary" className="mt-4 w-full" onClick={() => { setError(null); setRequestOpen(true); }}>Create account / Request access</Button>}

            <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Access is issued by the campus office
              </p>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
                {isWordPress ? 'Requests need administrator approval. Forgot your password or need help? Call' : 'There is no public sign-up. Forgot your password or need an account? Call'}{' '}
                <a href="tel:+919492620142" className="inline-flex items-center gap-0.5 font-bold text-brand-700">
                  <Phone className="h-3 w-3" aria-hidden="true" /> +91 94926 20142
                </a>{' '}
                or email{' '}
                <a href="mailto:admissions@chardho.com" className="inline-flex items-center gap-0.5 font-bold text-brand-700">
                  <Mail className="h-3 w-3" aria-hidden="true" /> admissions@chardho.com
                </a>
                .
              </p>
            </div>
            </>}
          </div>

          <p className="mt-4 text-center text-[10px] font-semibold text-slate-500">
            Protected campus website · Chardho LLP, Lakshmi Nagar, Hindupur, AP 515201
          </p>
        </section>
      </div>
    </div>
  );
}
