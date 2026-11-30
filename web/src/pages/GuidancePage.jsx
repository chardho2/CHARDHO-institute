import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  BrainCircuit,
  BriefcaseBusiness,
  CheckCircle2,
  Cloud,
  Code2,
  GraduationCap,
  Megaphone,
  MessageCircle,
  Palette,
  Phone,
  RefreshCw,
  School,
  Send,
  ShieldCheck,
  Sigma,
  Sparkles,
  Target,
  TrendingUp,
  UserRound,
  Wallet,
} from 'lucide-react';
import { api } from '../lib/api';
import { cx, money } from '../lib/format';
import { useToast } from '../context/ToastProvider';
import { Badge, Button, Field, Input, Spinner, Textarea } from '../components/ui';
import PolicyConsent from '../components/PolicyConsent';

const steps = [
  {
    key: 'interest',
    title: 'What kind of work excites you?',
    subtitle: 'Pick the one you would happily spend hours doing — not the one that sounds most impressive.',
    options: [
      { value: 'software', label: 'Build apps & websites', description: 'Full-stack, mobile and product engineering', icon: Code2 },
      { value: 'data-ai', label: 'Data, analytics & AI', description: 'Dashboards, SQL, insights and AI tooling', icon: BarChart3 },
      { value: 'security', label: 'Cyber security', description: 'Ethical hacking, SOC operations, VAPT', icon: ShieldCheck },
      { value: 'cloud', label: 'Cloud & DevOps', description: 'AWS/Azure, Linux, CI/CD, infrastructure', icon: Cloud },
      { value: 'design', label: 'Design & animation', description: 'UI/UX, Figma, motion, VFX', icon: Palette },
      { value: 'marketing', label: 'Marketing & content', description: 'Meta ads, brand, social and growth', icon: Megaphone },
    ],
  },
  {
    key: 'background',
    title: 'Where are you starting from?',
    subtitle: 'This changes the pace, prerequisites and which programs we recommend.',
    options: [
      { value: 'school', label: 'School / pre-degree', description: 'Still studying or just finished 12th', icon: School },
      { value: 'graduate', label: 'Recent graduate', description: 'Degree or diploma completed in the last few years', icon: GraduationCap },
      { value: 'working', label: 'Working professional', description: 'Need evening or weekend-compatible batches', icon: BriefcaseBusiness },
      { value: 'non-tech', label: 'Switching from non-tech', description: 'Sales, support, operations or another field', icon: UserRound },
    ],
  },
  {
    key: 'maths',
    title: 'How do you feel about maths and logic?',
    subtitle: 'There is no wrong answer — design and QA tracks need far less maths than data or cloud.',
    options: [
      { value: 'strong', label: 'Confident', description: 'I enjoy puzzles, logic and numbers', icon: Sigma },
      { value: 'average', label: 'Comfortable with practice', description: 'I can learn with good teaching', icon: BrainCircuit },
      { value: 'weak', label: 'Prefer creative, non-maths work', description: 'Show me portfolio-led options', icon: Palette },
    ],
  },
  {
    key: 'goal',
    title: 'What is the main goal for the next 12 months?',
    subtitle: 'This decides how much we weight placements, salary bands and portfolio work.',
    options: [
      { value: 'first-job', label: 'Land my first tech job', description: 'Recruiter drives and interview preparation', icon: Target },
      { value: 'switch', label: 'Switch careers quickly', description: 'Six months, then a new role', icon: BriefcaseBusiness },
      { value: 'salary', label: 'Maximise salary growth', description: 'Prioritise high-demand, high-pay skills', icon: TrendingUp },
      { value: 'freelance', label: 'Freelance & build a portfolio', description: 'Client-ready work while studying', icon: Sparkles },
      { value: 'upskill', label: 'Upskill alongside studies/job', description: 'Strengthen my current path', icon: GraduationCap },
    ],
  },
  {
    key: 'budget',
    title: 'What is your budget for the program?',
    subtitle: 'Both fee tracks include the same syllabus, labs and certificate. Only placement support differs.',
    options: [
      { value: 'value', label: 'Under ₹10,000', description: 'Without-placements track', icon: Wallet },
      { value: 'standard', label: 'Around ₹30,000', description: 'With placements and drives', icon: BadgeCheck },
      { value: 'premium', label: 'Premium specialist budget', description: 'Animation & VFX studio program', icon: Sparkles },
      { value: 'flexible', label: 'Flexible for the right outcome', description: 'Show me the strongest fit first', icon: Target },
    ],
  },
];

const STEP_LABELS = ['Interest', 'Background', 'Maths', 'Goal', 'Budget'];

const trends = [
  { skill: 'Data & AI', note: 'Analysts who can clean data, build dashboards and apply AI tools are being hired fastest.' },
  { skill: 'Full-stack', note: 'React + Node still has the largest volume of entry-level openings and freelance work.' },
  { skill: 'Cyber security', note: 'SOC and VAPT roles are expanding across banks, hospitals and SaaS firms.' },
  { skill: 'Cloud & DevOps', note: 'AWS/Azure and CI/CD skills command a premium at 1–2 years of experience.' },
];

function LeadForm({ answers, course }) {
  const { push } = useToast();
  const [form, setForm] = useState({ name: '', phone: '', email: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(null);
  const [accepted, setAccepted] = useState(false);
  const [consentError, setConsentError] = useState(null);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    if (form.name.trim().length < 2) return setError('Please share your name.');
    if (form.phone.replace(/\D/g, '').length < 10) return setError('Enter a mobile number the advisor can reach.');
    if (!accepted) {
      setConsentError('Please accept the privacy notice so an advisor can call you.');
      return;
    }
    setConsentError(null);
    setBusy(true);
    try {
      const payload = await api.post('/api/guidance/leads', {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || undefined,
        notes: form.notes.trim() || undefined,
        answers,
        recommendedCourseId: course?.id,
        consent: accepted,
      });
      setSaved(payload.data);
      push('Your guidance plan is with the admissions desk.', 'success');
      return undefined;
    } catch (err) {
      setError(err.message);
      return undefined;
    } finally {
      setBusy(false);
    }
  };

  if (saved) {
    return (
      <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <p className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">Plan sent to the campus</p>
        </div>
        <p className="text-xs leading-relaxed text-emerald-800/80 dark:text-emerald-300/80">
          Reference <span className="font-mono font-bold">{saved.id}</span>. An admissions advisor will call{' '}
          {saved.phone} within one working day about{' '}
          <span className="font-bold">{saved.recommendedCourseTitle}</span>.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button href="tel:+919492620142" size="sm" variant="secondary">
            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
            Call now instead
          </Button>
          <Button to={`/courses/${saved.recommendedCourseId}`} size="sm" variant="ghost">
            View program
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-white/10 dark:bg-white/5">
      <div>
        <p className="text-sm font-extrabold text-slate-900 dark:text-white">Want an advisor to call you?</p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          We will keep this recommendation and your answers on file, then confirm the batch and fee at the Hindupur campus.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name" htmlFor="guide-name">
          <Input id="guide-name" value={form.name} onChange={update('name')} autoComplete="name" placeholder="Your name" required />
        </Field>
        <Field label="Mobile" htmlFor="guide-phone">
          <Input
            id="guide-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={update('phone')}
            placeholder="+91 94926 20142"
            required
          />
        </Field>
      </div>
      <Field label="Email (optional)" htmlFor="guide-email">
        <Input id="guide-email" type="email" inputMode="email" autoComplete="email" value={form.email} onChange={update('email')} placeholder="you@example.com" />
      </Field>
      <Field label="Anything the advisor should know? (optional)" htmlFor="guide-notes">
        <Textarea
          id="guide-notes"
          value={form.notes}
          onChange={update('notes')}
          placeholder="Preferred batch timing, degree background, relocation plans…"
          className="min-h-[80px]"
        />
      </Field>
      <PolicyConsent
        id="guide-consent"
        scope="guidance"
        checked={accepted}
        onChange={(value) => {
          setAccepted(value);
          if (value) setConsentError(null);
        }}
        error={consentError}
      />
      {error && (
        <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? <Spinner /> : <Send className="h-4 w-4" aria-hidden="true" />}
        {busy ? 'Sending…' : 'Send my plan to admissions'}
      </Button>
    </form>
  );
}

function ResultCard({ entry, index }) {
  const best = index === 0;
  return (
    <article
      className={cx(
        'card overflow-hidden',
        best && 'ring-2 ring-brand-500/60 dark:ring-accent-400/50',
      )}
    >
      {best && (
        <div className="flex items-center justify-between bg-gradient-to-r from-brand-600 to-accent-500 px-5 py-2 text-white">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em]">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Best fit for you
          </span>
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-black">{entry.matchPercent}% match</span>
        </div>
      )}
      <div className="space-y-4 p-5">
        <div className="flex items-start gap-3">
          <span
            className={cx(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black',
              best ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
            )}
          >
            #{index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-base font-bold leading-snug text-slate-900 dark:text-white">
              {entry.course.title}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {entry.course.category} · {entry.course.duration} · {entry.course.instructor}
            </p>
          </div>
          {!best && <Badge tone="slate">{entry.matchPercent}%</Badge>}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge tone="success">{entry.salaryBand}</Badge>
          {entry.roles.slice(0, 2).map((role) => (
            <Badge key={role} tone="brand">{role}</Badge>
          ))}
        </div>

        <ul className="space-y-1.5">
          {entry.reasons.slice(0, 3).map((reason) => (
            <li key={reason} className="flex gap-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
              {reason}
            </li>
          ))}
        </ul>

        <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500 dark:bg-white/5 dark:text-slate-400">
          <span className="font-bold text-slate-700 dark:text-slate-200">Market note: </span>
          {entry.marketNote}
        </p>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3 py-2">
            <p className="text-[9px] font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">With placements</p>
            <p className="text-sm font-black text-emerald-700 dark:text-emerald-300">{money(entry.course.withPlacements)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 px-3 py-2 dark:border-white/10">
            <p className="text-[9px] font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">Without placements</p>
            <p className="text-sm font-black text-slate-900 dark:text-white">{money(entry.course.withoutPlacements)}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button to={`/courses/${entry.course.id}`} size="sm">
            View program
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button to={`/courses/${entry.course.id}`} state={{ track: 'Without Placements' }} size="sm" variant="secondary">
            Reserve without placements
          </Button>
        </div>
      </div>
    </article>
  );
}

export default function GuidancePage() {
  const [params] = useSearchParams();
  const requestedInterest = params.get('interest');
  const initial = steps[0].options.some((option) => option.value === requestedInterest)
    ? { interest: requestedInterest }
    : {};
  const [answers, setAnswers] = useState(initial);
  const [step, setStep] = useState(initial.interest ? 1 : 0);
  const [status, setStatus] = useState('quiz');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const resultsRef = useRef(null);
  const current = steps[step];

  useEffect(() => {
    if (status !== 'results') return;
    const node = resultsRef.current;
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }, [status]);

  const run = async (profile) => {
    setStatus('loading');
    setError(null);
    try {
      const payload = await api.post('/api/guidance/recommend', profile);
      setResult(payload.data);
      setStatus('results');
    } catch (err) {
      setError(err.message);
      setStatus('quiz');
    }
  };

  const choose = (value) => {
    const next = { ...answers, [current.key]: value };
    setAnswers(next);
    setError(null);
    if (step < steps.length - 1) {
      setStep(step + 1);
      return;
    }
    run(next);
  };

  const restart = () => {
    setAnswers({});
    setStep(0);
    setResult(null);
    setStatus('quiz');
    setError(null);
  };

  const openAssistant = () => {
    window.dispatchEvent(new Event('chardho:open-assistant'));
  };

  return (
    <div className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(50%_60%_at_20%_0%,rgba(99,102,241,0.16),transparent_65%),radial-gradient(40%_50%_at_80%_10%,rgba(6,182,212,0.14),transparent_60%)] dark:bg-[radial-gradient(50%_60%_at_20%_0%,rgba(79,70,229,0.35),transparent_65%),radial-gradient(40%_50%_at_80%_10%,rgba(8,145,178,0.25),transparent_60%)]"
      />
      <div className="container-page relative space-y-8 py-10 sm:py-14">
        <div className="mx-auto max-w-3xl space-y-4 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-white/80 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-700 shadow-sm backdrop-blur dark:border-brand-500/30 dark:bg-white/5 dark:text-accent-300">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Free career guidance · updated for 2026 hiring
          </span>
          <h1 className="text-balance font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Not sure which course? Let the campus guide you.
          </h1>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Five quick questions. We match your interests, background and budget against the live
            Chardho catalog and 2026 market demand — then an advisor can call you with the plan.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 dark:bg-white/5">60 seconds</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 dark:bg-white/5">Live catalog + fees</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 dark:bg-white/5">No sign-up needed</span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            {status === 'quiz' && (
              <section className="card space-y-5 p-5 sm:p-7" aria-live="polite">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <span>
                      Question {step + 1} of {steps.length} · {STEP_LABELS[step]}
                    </span>
                    <span>{Math.round(((step + (answers[current.key] ? 1 : 0)) / steps.length) * 100)}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-brand-600 to-accent-500 transition-all duration-500"
                      style={{ width: `${((step + (answers[current.key] ? 1 : 0)) / steps.length) * 100}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <h2 className="font-display text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                    {current.title}
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{current.subtitle}</p>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {current.options.map((option) => {
                    const Icon = option.icon;
                    const selected = answers[current.key] === option.value;
                    return (
                      <button
                        type="button"
                        key={option.value}
                        onClick={() => choose(option.value)}
                        aria-pressed={selected}
                        className={cx(
                          'group flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition',
                          selected
                            ? 'border-brand-500 bg-brand-50 dark:border-accent-400/60 dark:bg-brand-500/10'
                            : 'border-slate-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md dark:border-white/10 dark:hover:border-brand-500/40',
                        )}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-accent-500 text-white shadow-md">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-extrabold text-slate-900 dark:text-white">{option.label}</span>
                          <span className="mt-0.5 block text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                            {option.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-white/10">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => (step > 0 ? setStep(step - 1) : null)}
                    disabled={step === 0}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Back
                  </Button>
                  <button
                    type="button"
                    onClick={openAssistant}
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-700 hover:underline dark:text-accent-300"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Ask the course assistant
                  </button>
                </div>

                {error && (
                  <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                    {error}
                  </p>
                )}
              </section>
            )}

            {status === 'loading' && (
              <section className="card space-y-4 p-8 text-center" aria-live="polite">
                <Spinner className="h-8 w-8 text-brand-600 dark:text-accent-400" />
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Matching you against the live catalog…
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Weighing your interests, background, maths comfort, goal and budget against current hiring demand.
                  </p>
                </div>
              </section>
            )}

            {status === 'results' && result && (
              <div ref={resultsRef} className="scroll-mt-28 space-y-5">
                <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-ink-900 via-brand-900 to-ink-900 p-6 text-white shadow-xl sm:p-7">
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 opacity-40"
                    style={{ background: 'radial-gradient(50% 70% at 85% 10%, rgba(34,211,238,0.35), transparent 60%)' }}
                  />
                  <div className="relative space-y-3">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-accent-300">
                      Your personalised plan
                    </p>
                    <h2 className="font-display text-xl font-extrabold leading-snug sm:text-2xl">
                      {result.top[0]?.course.title || 'Your best-fit program'}
                    </h2>
                    <p className="max-w-2xl text-xs leading-relaxed text-slate-200">{result.summary}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button variant="gold" size="sm" onClick={() => resultsRef.current?.scrollIntoView({ behavior: 'auto', block: 'start' })}>
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        Request the advisor call below
                      </Button>
                      <Button variant="secondary" size="sm" onClick={restart} className="border-white/20 bg-white/5 text-white hover:border-white/40 hover:text-white">
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Retake
                      </Button>
                    </div>
                  </div>
                </section>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Top matches</h2>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Ranked from the live catalog
                    </span>
                  </div>
                  {result.top.map((entry, index) => (
                    <ResultCard key={entry.course.id} entry={entry} index={index} />
                  ))}
                </div>

                <LeadForm
                  answers={result.answers}
                  course={result.top[0]?.course}
                />

                <section className="card space-y-3 p-5">
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Next steps</h2>
                  <ol className="space-y-2">
                    {result.nextSteps.map((item, index) => (
                      <li key={item} className="flex gap-3 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-500/10 text-[10px] font-black text-brand-700 dark:text-accent-300">
                          {index + 1}
                        </span>
                        {item}
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
            )}
          </div>

          <aside className="space-y-4 lg:col-span-4">
            <section className="card space-y-3 p-5">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">What is hiring in 2026</h2>
              </div>
              <ul className="space-y-3">
                {trends.map((trend) => (
                  <li key={trend.skill}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-extrabold text-slate-900 dark:text-white">{trend.skill}</p>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                        <span className="h-1 w-1 rounded-full bg-emerald-500" />
                        Hiring
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">{trend.note}</p>
                  </li>
                ))}
              </ul>
              <p className="border-t border-slate-100 pt-3 text-[10px] leading-relaxed text-slate-400 dark:border-white/10">
                Demand notes are based on the roles our 14+ hiring partners interviewed for this year, not paid rankings.
              </p>
            </section>

            <section className="rounded-3xl border border-brand-500/20 bg-gradient-to-br from-brand-50 to-accent-50 p-5 dark:from-brand-950/40 dark:to-ink-900">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-brand-600 dark:text-accent-400" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Prefer to just ask?</h2>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                The Chardho course assistant answers instantly about fees, placements, certificates and the best
                programs right now.
              </p>
              <Button type="button" size="sm" className="mt-3 w-full" onClick={openAssistant}>
                Ask the assistant
              </Button>
            </section>

            <section className="card space-y-3 p-5">
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Talk to admissions</h2>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                Weekdays 9 AM – 7 PM. Ask about batch timings, hostel support, fee payment or a free lab demo.
              </p>
              <Button href="tel:+919492620142" variant="secondary" size="sm" className="w-full">
                +91 94926 20142
              </Button>
              <Button to="/contact" variant="ghost" size="sm" className="w-full">
                Book a campus visit
              </Button>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
