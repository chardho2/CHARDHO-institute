import { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Landmark, Smartphone } from 'lucide-react';
import { api } from '../lib/api';
import { cx, money } from '../lib/format';
import { POLICY_VERSION } from '../lib/policies';
import { Button, Field, Input, Modal } from './ui';
import PolicyConsent from './PolicyConsent';
import { useToast } from '../context/ToastProvider';

const paymentMethods = [
  { id: 'UPI / QR', label: 'UPI / QR', icon: Smartphone },
  { id: 'Card', label: 'Card', icon: CreditCard },
  { id: 'Bank / EMI', label: 'Bank / EMI', icon: Landmark },
];

export default function EnrollModal({ course, open, onClose, initialTrack = 'With Placements' }) {
  const { push } = useToast();
  const [track, setTrack] = useState(initialTrack);
  const [paymentMethod, setPaymentMethod] = useState('UPI / QR');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [accepted, setAccepted] = useState(false);
  const [consentError, setConsentError] = useState(null);

  useEffect(() => {
    if (!open) return;
    setTrack(initialTrack);
    setPaymentMethod('UPI / QR');
    setName('');
    setPhone('');
    setSubmitting(false);
    setError(null);
    setResult(null);
    setAccepted(false);
    setConsentError(null);
  }, [open, initialTrack, course?.id]);

  if (!course) return null;
  const fee = track === 'With Placements' ? course.withPlacements : course.withoutPlacements;

  const onSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Enter the student’s full name.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setError('Enter a reachable mobile number with at least 10 digits.');
      return;
    }
    if (!accepted) {
      setConsentError('Please accept the Terms, Fee Policy and Privacy notice to reserve a seat.');
      return;
    }
    setConsentError(null);
    setSubmitting(true);
    try {
      const payload = await api.post('/api/enrollments', {
        courseId: course.id,
        track,
        studentName: name.trim(),
        phone: phone.trim(),
        paymentMethod,
        acceptTerms: accepted,
      });
      setResult(payload.data);
      push(payload.message || 'Seat reserved. Our advisor will call you shortly.', 'success');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={result ? 'Seat reserved' : `Enroll · ${course.title}`}
      description={result ? 'Keep this reference for your campus visit.' : 'Hindupur admissions desk'}
    >
      {result ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                Thanks, {result.studentName.split(' ')[0]} — your seat is held.
              </p>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
                An advisor will confirm your batch timing on {result.phone}.
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Reference</dt>
              <dd className="mt-1 font-mono text-[11px] font-bold text-slate-900 dark:text-white">
                {result.reference}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Fee track</dt>
              <dd className="mt-1 font-bold text-slate-900 dark:text-white">{result.track}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Payable</dt>
              <dd className="mt-1 font-black text-slate-900 dark:text-white">{money(result.amount)}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</dt>
              <dd className="mt-1 font-bold capitalize text-amber-600 dark:text-amber-400">{result.status}</dd>
            </div>
          </dl>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button onClick={onClose} className="flex-1">
              Done
            </Button>
            <Button href="tel:+919492620142" variant="secondary" className="flex-1">
              Call the campus
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          <div>
            <p className="label">1 · Choose your fee track</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {['With Placements', 'Without Placements'].map((option) => {
                const selected = track === option;
                const amount = option === 'With Placements' ? course.withPlacements : course.withoutPlacements;
                return (
                  <button
                    type="button"
                    key={option}
                    onClick={() => setTrack(option)}
                    aria-pressed={selected}
                    className={cx(
                      'rounded-2xl border-2 p-3 text-left transition',
                      selected
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-slate-200 hover:border-slate-300 dark:border-white/10 dark:hover:border-white/20',
                    )}
                  >
                    <span className="block text-[10px] font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {option}
                    </span>
                    <span className="mt-1 block text-base font-black text-slate-900 dark:text-white">
                      {money(amount)}
                    </span>
                    <span className="mt-1 block text-[10px] text-slate-500 dark:text-slate-400">
                      {option === 'With Placements' ? 'Training + drives + certificate' : 'Training + notes + certificate'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Student full name" htmlFor="enroll-name">
              <Input
                id="enroll-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                placeholder="e.g. Anusha Reddy"
                required
              />
            </Field>
            <Field label="Mobile number" htmlFor="enroll-phone">
              <Input
                id="enroll-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+91 94926 20142"
                required
              />
            </Field>
          </div>

          <div>
            <p className="label">2 · Preferred payment</p>
            <div className="grid grid-cols-3 gap-2">
              {paymentMethods.map((method) => {
                const Icon = method.icon;
                const selected = paymentMethod === method.id;
                return (
                  <button
                    type="button"
                    key={method.id}
                    onClick={() => setPaymentMethod(method.id)}
                    aria-pressed={selected}
                    className={cx(
                      'flex flex-col items-center gap-1.5 rounded-xl border-2 px-2 py-3 text-[11px] font-bold transition',
                      selected
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:text-slate-300',
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {method.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              No payment is taken online. Fees are collected at the Hindupur campus after counselling.
            </p>
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 dark:bg-white/5">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total payable</span>
            <span className="font-display text-lg font-black text-brand-700 dark:text-accent-300">
              {money(fee)}
            </span>
          </div>

          <PolicyConsent
            id="enroll-consent"
            scope="enrollment"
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

          <Button type="submit" disabled={submitting} className="w-full" size="lg">
            {submitting ? 'Reserving your seat…' : 'Confirm enrollment'}
          </Button>
          <p className="text-center text-[10px] text-slate-400">
            Your acceptance is timestamped with policy version {POLICY_VERSION} for your records.
          </p>
        </form>
      )}
    </Modal>
  );
}
