import { useState } from 'react';
import { CheckCircle2, Clock, Mail, MapPin, MessageSquare, Phone, Send } from 'lucide-react';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { Button, Field, Input, Select, Spinner, Textarea } from '../components/ui';
import PolicyConsent from '../components/PolicyConsent';
import { useToast } from '../context/ToastProvider';

const emptyForm = { name: '', phone: '', email: '', course: '', message: '' };

export default function ContactPage() {
  const { push } = useToast();
  const courses = useApi('/api/courses');
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(null);
  const [accepted, setAccepted] = useState(false);
  const [consentError, setConsentError] = useState(null);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const onSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    if (form.name.trim().length < 2) return setError('Please share your full name.');
    if (form.phone.replace(/\D/g, '').length < 10) return setError('Please enter a valid mobile number.');
    if (form.message.trim().length < 5) return setError('Tell us a little about what you want to learn.');
    if (!accepted) {
      setConsentError('Please accept the privacy notice so we can call you back.');
      return;
    }
    setConsentError(null);
    setSubmitting(true);
    try {
      const payload = await api.post('/api/contact', {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || undefined,
        course: form.course || undefined,
        message: form.message.trim(),
        consent: accepted,
      });
      setSent(payload.data);
      push(payload.message || 'Request received. Our advisor will call you.', 'success');
      setForm(emptyForm);
      setAccepted(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
    return undefined;
  };

  return (
    <div className="container-page space-y-10 py-10 sm:py-14">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
        <div className="space-y-3 lg:col-span-8">
          <p className="section-eyebrow">Admissions & counselling</p>
          <h1 className="text-balance font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Talk to a real advisor at the Hindupur campus.
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Ask about batch timings, fee tracks, hostel support or a free demo lab session. We reply
            within one working day.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="card p-5 sm:p-7">
            {sent ? (
              <div className="space-y-5 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                </span>
                <div className="space-y-2">
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    Request received
                  </h2>
                  <p className="mx-auto max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Your enquiry reference is{' '}
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{sent.id}</span>.
                    Our Hindupur advisor will call you shortly.
                  </p>
                </div>
                <div className="flex flex-col justify-center gap-2 sm:flex-row">
                  <Button href="tel:+919492620142" size="sm">
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    Call now
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setSent(null)}>
                    Send another enquiry
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="space-y-4" noValidate>
                <div className="flex items-center gap-2 pb-1">
                  <MessageSquare className="h-4 w-4 text-brand-600 dark:text-accent-400" aria-hidden="true" />
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Request a counselling call
                  </h2>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name" htmlFor="contact-name">
                    <Input
                      id="contact-name"
                      value={form.name}
                      onChange={update('name')}
                      autoComplete="name"
                      placeholder="Your name"
                      required
                    />
                  </Field>
                  <Field label="Mobile number" htmlFor="contact-phone">
                    <Input
                      id="contact-phone"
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

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Email (optional)" htmlFor="contact-email">
                    <Input
                      id="contact-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={update('email')}
                      placeholder="you@example.com"
                    />
                  </Field>
                  <Field label="Program of interest" htmlFor="contact-course">
                    <Select id="contact-course" value={form.course} onChange={update('course')}>
                      <option value="">Not sure yet</option>
                      {(courses.data || []).map((course) => (
                        <option key={course.id} value={course.title}>
                          {course.title}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>

                <Field
                  label="How can we help?"
                  htmlFor="contact-message"
                  hint="Mention your preferred batch (morning/evening) and whether you want the placement track."
                >
                  <Textarea
                    id="contact-message"
                    value={form.message}
                    onChange={update('message')}
                    placeholder="I completed my degree in 2025 and want to start the Full-Stack program…"
                    required
                  />
                </Field>

                <PolicyConsent
                  id="contact-consent"
                  scope="contact"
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

                <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                  {submitting ? <Spinner /> : <Send className="h-4 w-4" aria-hidden="true" />}
                  {submitting ? 'Sending request…' : 'Request my call back'}
                </Button>
                <p className="text-center text-[10px] text-slate-400">
                  We never sell your details. Calls come from the campus admissions desk only.
                </p>
              </form>
            )}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="card space-y-4 p-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Campus details</h2>
            <ul className="space-y-4 text-xs text-slate-600 dark:text-slate-400">
              <li className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-500/10 text-brand-600 dark:text-accent-400">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-extrabold text-slate-900 dark:text-white">Chardho Aspire Institute</span>
                  Lakshmi Nagar, Muddireddypalli, Hindupur, Sri Sathya Sai district, AP 515201
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-extrabold text-slate-900 dark:text-white">Admissions desk</span>
                  <a href="tel:+919492620142" className="transition hover:text-brand-600 dark:hover:text-accent-400">
                    +91 94926 20142
                  </a>
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gold-500/10 text-gold-600 dark:text-gold-400">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-extrabold text-slate-900 dark:text-white">Email</span>
                  <a href="mailto:admissions@chardho.com" className="transition hover:text-brand-600 dark:hover:text-accent-400">
                    admissions@chardho.com
                  </a>
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-500/10 text-slate-600 dark:text-slate-300">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-extrabold text-slate-900 dark:text-white">Campus hours</span>
                  Monday – Saturday, 9:00 AM – 7:00 PM
                </span>
              </li>
            </ul>
            <a
              href="https://maps.google.com/?q=Chardho+Aspire+Institute+Hindupur"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-slate-800 dark:bg-white dark:text-ink-950 dark:hover:bg-slate-200"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Open in Google Maps
            </a>
          </div>

          <div className="rounded-3xl border border-brand-500/20 bg-gradient-to-br from-brand-50 to-accent-50 p-5 dark:from-brand-950/40 dark:to-ink-900">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-700 dark:text-accent-400">
              Visiting the campus
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              We are 300 m from the Hindupur bus stand, opposite the Lakshmi Nagar water tank. Walk-in
              lab demos run every Saturday at 10:30 AM — no appointment needed.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
