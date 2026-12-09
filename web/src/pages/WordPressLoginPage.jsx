import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, GraduationCap, LockKeyhole, Mail, Phone, ShieldCheck, Sparkles, Users } from 'lucide-react';
import GoogleSignIn from '../components/GoogleSignIn';
import { useAuth } from '../context/AuthProvider';
import { useToast } from '../context/ToastProvider';
import { api } from '../lib/api';

const ROLES = [
  { id: 'student', label: 'Student', icon: GraduationCap },
  { id: 'faculty', label: 'Faculty', icon: Users },
  { id: 'admin', label: 'Admin', icon: ShieldCheck },
];
const INITIAL_REQUEST = { name: '', email: '', role: 'student', phone: '', rollNo: '', department: '' };
const inputClass = 'mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100';
const labelClass = 'block text-xs font-bold text-slate-700';

function destinationFor(role, pathname, search) {
  const requested = `${pathname || '/'}${search || ''}`;
  if (!requested || requested === '/' || requested === '/login') return role === 'student' ? '/' : `/portal/${role}/dashboard`;
  if (requested.startsWith('/portal/') && requested.split('/')[2] !== role) return `/portal/${role}/dashboard`;
  return requested;
}

export default function WordPressLoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [view, setView] = useState('signin');
  const [role, setRole] = useState('student');
  const [method, setMethod] = useState('google');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pin, setPin] = useState('');
  const [request, setRequest] = useState(INITIAL_REQUEST);
  const [manual, setManual] = useState(false);
  const [sent, setSent] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [googleAvailable, setGoogleAvailable] = useState(null);
  const reportGoogleAvailability = useCallback((available) => setGoogleAvailable(available), []);
  const running = useRef(false);
  const siteUrl = (window.CHARDHO_WP?.siteUrl || '').replace(/\/$/, '');
  const lostPasswordUrl = `${siteUrl}/wp-login.php?action=lostpassword`;

  useEffect(() => { document.title = 'Sign in | Chardho Aspire Institute'; }, []);

  const switchView = (next) => {
    setView(next);
    setError(null);
    setSent(null);
    setManual(false);
    setMethod('google');
    setRequest((previous) => ({ ...previous, role: role === 'admin' ? 'student' : role }));
  };
  const switchRole = (next) => {
    setRole(next);
    setError(null);
    setMethod(next === 'admin' ? 'password' : 'google');
    setPin('');
  };
  const completed = useCallback((user) => {
    push(`Welcome back, ${user?.name || 'friend'}.`, 'success');
    navigate(destinationFor(user?.role || role, location.pathname, location.search), { replace: true });
  }, [location.pathname, location.search, navigate, push, role]);

  const handleGoogleLogin = useCallback(async (credential) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try { completed(await loginWithGoogle(credential)); }
    catch (err) { setError(err.message); }
    finally { running.current = false; setBusy(false); }
  }, [completed, loginWithGoogle]);

  const handleGoogleRequest = useCallback(async (credential) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await api.post('/api/auth/google/access-request', { credential, role: request.role });
      setSent('google');
    } catch (err) { setError(err.message); }
    finally { running.current = false; setBusy(false); }
  }, [request.role]);

  const submitPassword = async (event) => {
    event?.preventDefault();
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try { completed(await login({ role, identifier: identifier.trim(), password, pin: pin.trim() })); }
    catch (err) { setError(err.message); }
    finally { running.current = false; setBusy(false); }
  };
  const submitRequest = async (event) => {
    event?.preventDefault();
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try { await api.post('/api/auth/access-request', request); setSent('manual'); }
    catch (err) { setError(err.message); }
    finally { running.current = false; setBusy(false); }
  };
  const onEnter = (handler) => (event) => {
    if (event.key === 'Enter' && !event.shiftKey && event.target.tagName !== 'BUTTON') {
      event.preventDefault();
      handler(event);
    }
  };
  const requestField = (field) => (event) => setRequest((prev) => ({ ...prev, [field]: event.target.value }));

  return (
    <main className="min-h-dvh bg-[#f4f5fa] text-slate-900 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(500px,0.92fr)]">
      <section className="relative overflow-hidden bg-[#10162f] px-6 py-7 text-white sm:px-10 lg:flex lg:min-h-dvh lg:flex-col lg:justify-between lg:px-[10%] lg:py-12">
        <div aria-hidden="true" className="pointer-events-none absolute -left-36 top-1/4 h-[34rem] w-[34rem] rounded-full border border-white/[0.07] shadow-[0_0_0_70px_rgba(255,255,255,0.018),0_0_0_140px_rgba(255,255,255,0.018)]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-[-10%] h-80 w-80 rounded-full bg-indigo-600/25 blur-[90px]" />
        <div className="relative flex items-center gap-3">
          <img src="/icon-192.png" alt="" className="h-11 w-11 rounded-2xl ring-1 ring-white/20" />
          <div><p className="font-display text-sm font-extrabold tracking-tight">CHARDHO <span className="text-indigo-300">ASPIRE</span></p><p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Institute · Hindupur</p></div>
        </div>
        <div className="relative hidden max-w-lg py-16 lg:block">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-300/20 bg-indigo-300/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-indigo-200"><Sparkles className="h-3.5 w-3.5" /> Your campus, connected</p>
          <h1 className="font-display text-5xl font-bold leading-[1.12] tracking-tight xl:text-6xl">A little closer to <span className="text-indigo-300">what’s next.</span></h1>
          <p className="mt-6 max-w-sm text-base leading-7 text-slate-300">Everything you need for your journey at Chardho, together in one place.</p>
          <div className="mt-12 grid gap-3">
            {[['01', 'Learn at your pace', 'Courses, notes and class schedules'], ['02', 'Stay in the loop', 'Updates from your campus'], ['03', 'See how far you’ve come', 'Attendance and certificates']].map(([number, title, detail]) => (
              <div key={number} className="flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.04] px-4 py-3.5"><span className="font-mono text-xs text-indigo-300">{number}</span><span><span className="block text-sm font-semibold">{title}</span><span className="mt-0.5 block text-xs text-slate-400">{detail}</span></span></div>
            ))}
          </div>
        </div>
        <p className="relative hidden text-xs text-slate-500 lg:block">© Chardho Aspire Institute · Built for your next chapter</p>
      </section>

      <section className="flex items-center justify-center px-5 py-8 sm:px-10 sm:py-12">
        <div className="w-full max-w-[460px]">
          <Link to="/" className="mb-5 inline-flex items-center gap-2 text-xs font-bold text-indigo-700 hover:underline"><ArrowLeft className="h-4 w-4" /> Back to website</Link>
          <div className="mb-7 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600"><span className="h-2 w-2 rounded-full bg-emerald-400" /> Secure campus access</div>
          <div className="rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-[0_18px_70px_-25px_rgba(32,41,78,0.25)] sm:p-9">
            {sent ? (
              <div className="py-3 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600"><Check className="h-7 w-7" /></span>
                <h2 className="mt-5 font-display text-2xl font-bold tracking-tight">Request received</h2>
                <p role="status" className="mt-3 text-sm leading-6 text-slate-500">Your request is waiting for the campus team’s approval. {sent === 'google' ? 'Once approved, return here and sign in with the same Google account.' : 'Once approved, check your email for a password setup link.'}</p>
                <button type="button" onClick={() => switchView('signin')} className="mt-7 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-500"><ArrowLeft className="h-4 w-4" /> Back to sign in</button>
              </div>
            ) : (
              <>
                <div className="flex rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Access options">
                  {[[ 'signin', 'Sign in' ], [ 'signup', 'Request access' ]].map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => switchView(key)} className={`min-h-10 flex-1 rounded-lg text-xs font-bold transition ${view === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}>{label}</button>)}
                </div>
                <div className="mt-7">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">{view === 'signin' ? 'Good to see you' : 'New to Chardho?'}</p>
                  <h2 className="mt-2 font-display text-[29px] font-bold leading-tight tracking-tight text-[#171d34]">{view === 'signin' ? 'Welcome back.' : 'Let’s get you started.'}</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-500">{view === 'signin' ? 'Sign in to continue to your campus.' : 'Request an account. The campus team will review it before you can sign in.'}</p>
                </div>

                {view === 'signin' ? (
                  <>
                    <p className="mt-7 text-xs font-bold text-slate-700">I’m signing in as</p>
                    <div className="mt-2 grid grid-cols-3 gap-2" role="tablist" aria-label="Choose your role">
                      {ROLES.map(({ id, label, icon: Icon }) => <button key={id} type="button" role="tab" aria-selected={role === id} onClick={() => switchRole(id)} className={`flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border text-[11px] font-bold transition sm:flex-row sm:gap-2 ${role === id ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-500 hover:border-indigo-300'}`}><Icon className="h-4 w-4" />{label}</button>)}
                    </div>
                    {role !== 'admin' && (method === 'google' || googleAvailable === false) && <div className="mt-5"><GoogleSignIn onCredential={handleGoogleLogin} onAvailability={reportGoogleAvailability} showDivider={false} />{googleAvailable !== false && <button type="button" onClick={() => { setMethod('password'); setError(null); }} className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700"><LockKeyhole className="h-4 w-4" /> Sign in with password</button>}</div>}
                    {(role === 'admin' || method === 'password' || googleAvailable === false) && <div className="mt-5 space-y-4" onKeyDown={onEnter(submitPassword)}>
                      {role === 'admin' && <p className="rounded-xl bg-indigo-50 px-4 py-3 text-xs leading-5 text-indigo-800">Administrator access requires your password and campus PIN.</p>}
                      <label className={labelClass} htmlFor="wp-login-identifier">{role === 'student' ? 'Email, mobile or roll number' : 'Email or mobile'}<input id="wp-login-identifier" className={inputClass} value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" placeholder="Enter your campus account" /></label>
                      <label className={labelClass} htmlFor="wp-login-password">Password<span className="relative block"><input id="wp-login-password" className={`${inputClass} pr-12`} type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="Enter your password" /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute bottom-0 right-1 flex h-11 w-11 items-center justify-center text-slate-400 hover:text-slate-700">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></span></label>
                      {role === 'admin' && <label className={labelClass} htmlFor="wp-login-pin">Campus PIN<input id="wp-login-pin" className={inputClass} type="password" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={pin} onChange={(e) => setPin(e.target.value)} placeholder="Enter your campus PIN" /></label>}
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">{role !== 'admin' && googleAvailable !== false ? <button type="button" onClick={() => { setMethod('google'); setError(null); }} className="text-indigo-600 hover:text-indigo-800">Use Google instead</button> : <span /> }<a href={lostPasswordUrl} className="text-indigo-600 hover:text-indigo-800">Forgot password?</a></div>
                      <button type="button" disabled={busy} onClick={submitPassword} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 disabled:opacity-60">{busy ? 'Signing in…' : 'Sign in'} <ArrowRight className="h-4 w-4" /></button>
                    </div>}
                  </>
                ) : (
                  <div className="mt-7">
                    <label className={labelClass} htmlFor="signup-role">I’m requesting access as<select id="signup-role" value={request.role} onChange={requestField('role')} className={inputClass}><option value="student">Student</option><option value="faculty">Faculty</option></select></label>
                    {(!manual || googleAvailable === false) && <><GoogleSignIn onCredential={handleGoogleRequest} onAvailability={reportGoogleAvailability} intent="signup" showDivider={false} />{googleAvailable !== false && <button type="button" onClick={() => { setManual(true); setError(null); }} className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"><Mail className="h-4 w-4" /> Request with email instead</button>}</>}
                    {(manual || googleAvailable === false) && <div className="mt-5 space-y-4" onKeyDown={onEnter(submitRequest)}>
                      <label className={labelClass} htmlFor="signup-name">Full name<input id="signup-name" value={request.name} onChange={requestField('name')} className={inputClass} autoComplete="name" maxLength={120} placeholder="Your full name" /></label>
                      <label className={labelClass} htmlFor="signup-email">Email address<input id="signup-email" value={request.email} onChange={requestField('email')} className={inputClass} type="email" autoComplete="email" maxLength={160} placeholder="you@example.com" /></label>
                      <label className={labelClass} htmlFor="signup-phone">Mobile number <span className="font-normal text-slate-400">(optional)</span><input id="signup-phone" value={request.phone} onChange={requestField('phone')} className={inputClass} type="tel" autoComplete="tel" maxLength={25} placeholder="Your mobile number" /></label>
                      {request.role === 'student' && <label className={labelClass} htmlFor="signup-roll">Roll number <span className="font-normal text-slate-400">(optional)</span><input id="signup-roll" value={request.rollNo} onChange={requestField('rollNo')} className={inputClass} maxLength={40} placeholder="If you have one" /></label>}
                      <label className={labelClass} htmlFor="signup-department">Programme / department <span className="font-normal text-slate-400">(optional)</span><input id="signup-department" value={request.department} onChange={requestField('department')} className={inputClass} maxLength={120} placeholder="Your programme" /></label>
                      <button type="button" disabled={busy} onClick={submitRequest} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-500 disabled:opacity-60">{busy ? 'Submitting…' : 'Send request'} <ArrowRight className="h-4 w-4" /></button>
                      {googleAvailable !== false && <button type="button" onClick={() => { setManual(false); setError(null); }} className="w-full py-2 text-center text-xs font-bold text-indigo-600">Use Google instead</button>}
                    </div>}
                    <div className="mt-5 flex gap-3 rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-500"><ShieldCheck className="h-4 w-4 shrink-0 text-indigo-500" />Approval is required. Choosing a Google account does not grant immediate access.</div>
                  </div>
                )}
                {busy && method === 'google' && <p role="status" className="mt-3 text-center text-xs text-slate-500">Please wait…</p>}
                {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold leading-5 text-rose-700">{error}</p>}
              </>
            )}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-500"><span>Need a hand?</span><a className="inline-flex items-center gap-1 font-bold text-indigo-600 hover:text-indigo-800" href="tel:+919492620142"><Phone className="h-3.5 w-3.5" /> Call us</a><a className="inline-flex items-center gap-1 font-bold text-indigo-600 hover:text-indigo-800" href="mailto:admissions@chardho.com"><Mail className="h-3.5 w-3.5" /> Email campus</a></div>
        </div>
      </section>
    </main>
  );
}
