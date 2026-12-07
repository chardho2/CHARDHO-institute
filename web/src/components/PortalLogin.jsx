import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, LockKeyhole, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthProvider';
import { useToast } from '../context/ToastProvider';
import { Button, Field, Input, Spinner } from './ui';
import { cx } from '../lib/format';

export default function PortalLogin({
  role,
  title,
  subtitle,
  bullets,
  demo,
  allowOtp = false,
  icon: Icon,
}) {
  const navigate = useNavigate();
  const { push } = useToast();
  const { user, login, requestOtp, loginWithOtp } = useAuth();
  const [mode, setMode] = useState('password');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [otpStep, setOtpStep] = useState('request');
  const [code, setCode] = useState('');
  const [demoCode, setDemoCode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (user && user.role !== role) {
      setError(`You are signed in as ${user.role}. Sign out first to use the ${role} portal.`);
    }
  }, [user, role]);

  if (user && user.role === role) {
    return <Navigate to={`/portal/${role}/dashboard`} replace />;
  }

  const completed = (signedInUser) => {
    push(`Welcome back, ${signedInUser?.name || 'friend'}.`, 'success');
    navigate(`/portal/${role}/dashboard`, { replace: true });
  };

  const handlePassword = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = await login({ role, identifier: identifier.trim(), password, pin: pin.trim() });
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

  const fillDemo = () => {
    setMode('password');
    setIdentifier(demo.identifier);
    setPassword(demo.password);
    if (demo.pin) setPin(demo.pin);
    setError(null);
  };

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl lg:grid-cols-5 dark:border-white/10 dark:bg-ink-900">
        <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-ink-900 via-brand-900 to-ink-900 p-8 text-white lg:col-span-2 lg:flex">
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-40"
            style={{
              background:
                'radial-gradient(60% 60% at 80% 10%, rgba(34,211,238,0.45), transparent 60%), radial-gradient(60% 60% at 10% 90%, rgba(245,158,11,0.35), transparent 60%)',
            }}
          />
          <div className="relative space-y-5">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
              <Icon className="h-6 w-6 text-accent-300" aria-hidden="true" />
            </span>
            <div className="space-y-2">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-accent-300">
                Chardho campus
              </p>
              <h2 className="font-display text-2xl font-extrabold leading-tight">{title}</h2>
              <p className="text-xs leading-relaxed text-slate-200">{subtitle}</p>
            </div>
          </div>
          <ul className="relative space-y-2.5 pt-8 text-[11px] font-semibold text-slate-200">
            {bullets.map((bullet) => (
              <li key={bullet} className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                {bullet}
              </li>
            ))}
          </ul>
        </div>

        <div className="p-6 sm:p-8 lg:col-span-3">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Sign in
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {role === 'admin' ? 'Password or OTP + campus PIN required' : 'Use your campus credentials'}
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500/10 text-brand-600 dark:text-accent-400">
              <LockKeyhole className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>

          {allowOtp && (
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/5" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'password'}
                onClick={() => setMode('password')}
                className={cx(
                  'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-extrabold transition',
                  mode === 'password'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-ink-800 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400',
                )}
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                Password
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'otp'}
                onClick={() => setMode('otp')}
                className={cx(
                  'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-extrabold transition',
                  mode === 'otp'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-ink-800 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400',
                )}
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                OTP login
              </button>
            </div>
          )}

          {mode === 'password' && (
            <form onSubmit={handlePassword} className="space-y-4" noValidate>
              <Field
                label={role === 'student' ? 'Email, mobile or roll number' : 'Campus email or mobile'}
                htmlFor="login-identifier"
              >
                <Input
                  id="login-identifier"
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  autoComplete="username"
                  inputMode="text"
                  placeholder={demo.identifier}
                  required
                />
              </Field>
              <Field label="Password" htmlFor="login-password">
                <Input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  required
                />
              </Field>
              {role === 'admin' && (
                <Field label="Campus PIN" htmlFor="login-pin" hint="Issued by the director’s office.">
                  <Input
                    id="login-pin"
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
                <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {error}
                </p>
              )}

              <Button type="submit" className="w-full" size="lg" disabled={busy}>
                {busy ? <Spinner /> : null}
                {busy ? 'Signing in…' : 'Sign in'}
                {!busy && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </Button>
            </form>
          )}

          {mode === 'otp' && otpStep === 'request' && (
            <form onSubmit={handleRequestOtp} className="space-y-4" noValidate>
              <Field
                label={role === 'student' ? 'Registered mobile, email or roll number' : 'Campus email or mobile'}
                htmlFor="otp-identifier"
                hint="Use the mobile number or email registered with the campus office. In demo mode the code is shown here."
              >
                <Input
                  id="otp-identifier"
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  autoComplete="username"
                  placeholder={demo.identifier}
                  required
                />
              </Field>
              {error && (
                <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {error}
                </p>
              )}
              <Button type="submit" className="w-full" size="lg" disabled={busy}>
                {busy ? <Spinner /> : <Smartphone className="h-4 w-4" aria-hidden="true" />}
                {busy ? 'Sending…' : 'Send OTP'}
              </Button>
            </form>
          )}

          {mode === 'otp' && otpStep === 'verify' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4" noValidate>
              <Field
                label="6-digit OTP"
                htmlFor="otp-code"
                hint={demoCode ? `Demo mode code: ${demoCode}` : 'Codes expire after 10 minutes.'}
              >
                <Input
                  id="otp-code"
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
              {role === 'admin' && (
                <Field label="Campus PIN" htmlFor="login-otp-pin" hint="Required for administrator OTP sign-in.">
                  <Input
                    id="login-otp-pin"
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
              {demoCode && (
                <button
                  type="button"
                  onClick={() => setCode(demoCode)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-brand-300 px-3 py-2 text-[11px] font-bold text-brand-700 transition hover:bg-brand-50 dark:border-brand-500/40 dark:text-accent-300 dark:hover:bg-white/5"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Use demo code {demoCode}
                </button>
              )}
              {error && (
                <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {error}
                </p>
              )}
              <Button type="submit" className="w-full" size="lg" disabled={busy}>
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
                className="w-full text-center text-[11px] font-bold text-slate-500 hover:text-brand-600 dark:text-slate-400"
              >
                Use a different account
              </button>
            </form>
          )}

          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3 dark:border-white/15 dark:bg-white/5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Demo access
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  {demo.identifier} · {demo.password}
                  {demo.pin ? ` · PIN ${demo.pin}` : ''}
                </p>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={fillDemo}>
                Autofill
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
