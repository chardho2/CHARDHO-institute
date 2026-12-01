import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Download,
  FileCheck2,
  FileText,
  GraduationCap,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { getToken } from '../lib/api';
import {
  documentsApi,
  getDocumentToken,
  storeDocumentToken,
} from '../lib/documents';
import { formatDate } from '../lib/format';
import { Badge, Button, Field, Input, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthProvider';
import { useToast } from '../context/ToastProvider';

const STATUS_META = {
  not_started: { label: 'Not started', tone: 'slate' },
  pending: { label: 'In review', tone: 'gold' },
  action_required: { label: 'Action needed', tone: 'danger' },
  verified: { label: 'Verified', tone: 'success' },
  missing: { label: 'Not uploaded', tone: 'slate' },
  rejected: { label: 'Rejected', tone: 'danger' },
};

const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_BYTES = 5 * 1024 * 1024;

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.not_started;
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

function AccessForm({ onAccess, error, busy }) {
  const [reference, setReference] = useState('');
  const [phone, setPhone] = useState('');

  return (
    <div className="mx-auto max-w-xl">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onAccess({ reference, phone });
        }}
        className="card space-y-4 p-6"
      >
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Open your upload session
          </h2>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Use the enrollment reference from your confirmation message and the same phone number.
            If you have a student portal login, sign in and open this page instead.
          </p>
        </div>
        <Field label="Enrollment reference" htmlFor="document-reference">
          <Input
            id="document-reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="ENR-2026-0000"
            autoComplete="off"
            required
          />
        </Field>
        <Field label="Phone number used for enrollment" htmlFor="document-phone">
          <Input
            id="document-phone"
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="+91 94926 20142"
            autoComplete="tel"
            required
          />
        </Field>
        {error && (
          <p className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : <Lock className="h-4 w-4" aria-hidden="true" />}
          Continue securely
        </Button>
        <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
          Lost your reference?{' '}
          <Link to="/contact" className="font-bold text-brand-600 dark:text-accent-400">
            Contact admissions
          </Link>{' '}
          or call +91 94926 20142.
        </p>
      </form>
    </div>
  );
}

function DocumentCard({ entry, document, busy, onUpload, onRemove, onView, optional }) {
  const inputRef = useRef(null);
  const [clientError, setClientError] = useState(null);
  const isPhoto = entry.type === 'photo';

  const handleFile = (file) => {
    setClientError(null);
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setClientError('Choose a PDF, JPEG or PNG file.');
      return;
    }
    if (isPhoto && file.type === 'application/pdf') {
      setClientError('A passport photo must be a JPEG or PNG image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setClientError('That file is larger than 5 MB.');
      return;
    }
    if (file.size === 0) {
      setClientError('That file is empty.');
      return;
    }
    onUpload(file);
  };

  return (
    <div
      className={`rounded-2xl border p-4 ${
        document
          ? 'border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.03]'
          : 'border-dashed border-slate-300 bg-slate-50/70 dark:border-white/15 dark:bg-white/[0.02]'
      }`}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-700 dark:text-accent-300">
          <FileText className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{entry.label}</h3>
            {entry.required ? <Badge tone="brand">Required</Badge> : <Badge tone="slate">Optional</Badge>}
            {document && <StatusBadge status={document.status} />}
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {entry.description}
          </p>

          {document ? (
            <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[11px] dark:bg-white/5">
              <p className="truncate font-semibold text-slate-700 dark:text-slate-200">
                {document.originalName}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                {formatBytes(document.sizeBytes)} · uploaded {formatDate(document.uploadedAt)}
              </p>
              {document.status === 'rejected' && document.reviewNotes && (
                <p className="mt-2 rounded-lg bg-rose-500/10 px-2.5 py-2 font-semibold text-rose-700 dark:text-rose-300">
                  Reviewer note: {document.reviewNotes}
                </p>
              )}
            </div>
          ) : (
            <p className="mt-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              PDF, JPG or PNG · up to 5 MB
            </p>
          )}

          {clientError && (
            <p className="mt-2 text-[11px] font-semibold text-rose-600 dark:text-rose-400">{clientError}</p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              className="sr-only"
              accept={isPhoto ? 'image/jpeg,image/png' : 'application/pdf,image/jpeg,image/png'}
              onChange={(event) => {
                handleFile(event.target.files?.[0]);
                event.target.value = '';
              }}
              aria-label={`Upload ${entry.label}`}
            />
            <Button
              type="button"
              size="sm"
              variant={document ? 'secondary' : 'primary'}
              onClick={() => inputRef.current?.click()}
              disabled={busy || document?.status === 'verified'}
            >
              {busy ? <Spinner className="h-3.5 w-3.5" /> : <UploadCloud className="h-3.5 w-3.5" />}
              {document ? 'Replace file' : 'Choose file'}
            </Button>
            {document && (
              <>
                <Button type="button" size="sm" variant="ghost" onClick={onView} disabled={busy}>
                  <Download className="h-3.5 w-3.5" /> Download
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={onRemove}
                  disabled={busy || document.status === 'verified'}
                  className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </Button>
              </>
            )}
          </div>
          {document?.status === 'verified' && (
            <p className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
              <Lock className="h-3 w-3" /> Locked after verification
            </p>
          )}
          {!optional && !document && (
            <p className="mt-2 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
              Needed before admission can be confirmed.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DocumentsPage() {
  const { user, ready } = useAuth();
  const { push } = useToast();
  const location = useLocation();
  const [accessToken, setAccessToken] = useState(() => {
    const fromEnrollment = location.state?.documentToken;
    return fromEnrollment || getDocumentToken();
  });
  const [data, setData] = useState(null);
  const [phase, setPhase] = useState('loading');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [accessError, setAccessError] = useState(null);
  const [accessBusy, setAccessBusy] = useState(false);

  const studentToken = user?.role === 'student' ? getToken() : null;
  const activeToken = studentToken || accessToken;

  useEffect(() => {
    if (location.state?.documentToken) {
      storeDocumentToken(location.state.documentToken);
    }
  }, [location.state]);

  const load = useCallback(
    async (token) => {
      setPhase('loading');
      setError(null);
      try {
        const payload = await documentsApi.state(token);
        setData(payload.data);
        setPhase('ready');
      } catch (err) {
        if (err.status === 401 || err.status === 403 || err.status === 404) {
          if (token === accessToken) {
            storeDocumentToken(null);
            setAccessToken(null);
          }
          setAccessError(
            err.status === 404
              ? 'No enrollment is linked to this sign-in yet. Open your upload session with the reference and phone used to enroll.'
              : 'That document session has expired. Open it again with your reference and phone.',
          );
          setPhase('access');
          return;
        }
        setError(err.message);
        setPhase('error');
      }
    },
    [accessToken],
  );

  useEffect(() => {
    if (!ready) return;
    if (!activeToken) {
      setPhase('access');
      return;
    }
    load(activeToken);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, activeToken]);

  const openSession = async ({ reference, phone }) => {
    setAccessBusy(true);
    setAccessError(null);
    try {
      const payload = await documentsApi.session(reference, phone);
      const token = payload.data.token;
      storeDocumentToken(token);
      setAccessToken(token);
      setPhase('loading');
    } catch (err) {
      setAccessError(err.message);
      setPhase('access');
    } finally {
      setAccessBusy(false);
    }
  };

  const upload = async (type, file) => {
    setBusy(type);
    try {
      const payload = await documentsApi.upload(activeToken, type, file);
      setData(payload.data);
      push(payload.message || 'Document uploaded.', 'success');
    } catch (err) {
      push(err.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const remove = async (document) => {
    if (!window.confirm(`Remove ${document.originalName}? You can upload a replacement.`)) return;
    setBusy(document.type);
    try {
      const payload = await documentsApi.remove(activeToken, document.id);
      setData(payload.data);
      push(payload.message || 'Document removed.', 'success');
    } catch (err) {
      push(err.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const view = async (document) => {
    setBusy(document.type);
    try {
      const blob = await documentsApi.file(activeToken, document.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = document.originalName || 'admission-document';
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      push(err.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const summary = data?.summary;
  const enrollment = data?.enrollment;
  const documentsByType = new Map((data?.documents || []).map((document) => [document.type, document]));

  return (
    <div className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[28rem] bg-[radial-gradient(50%_60%_at_50%_0%,rgba(14,165,233,0.13),transparent_65%),radial-gradient(40%_50%_at_80%_5%,rgba(245,158,11,0.12),transparent_60%)]"
      />
      <div className="container-page relative space-y-8 py-10 sm:py-14">
        <div className="mx-auto max-w-3xl space-y-4 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-500/25 bg-brand-500/10 px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-700 dark:text-accent-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Qualification & document verification
          </span>
          <h1 className="text-balance font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Upload once. Track verification online.
          </h1>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Applicants and students upload a government photo ID and their highest qualification
            certificate. The admissions desk reviews every file and records a clear verified or
            rejected status — no documents are ever posted publicly.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <span className="rounded-full bg-white/70 px-3 py-1.5 ring-1 ring-slate-200 dark:bg-white/5 dark:ring-white/10">
              1 · Upload
            </span>
            <span className="rounded-full bg-white/70 px-3 py-1.5 ring-1 ring-slate-200 dark:bg-white/5 dark:ring-white/10">
              2 · Admissions review
            </span>
            <span className="rounded-full bg-white/70 px-3 py-1.5 ring-1 ring-slate-200 dark:bg-white/5 dark:ring-white/10">
              3 · Verified
            </span>
          </div>
        </div>

        {phase === 'loading' && (
          <div className="mx-auto flex max-w-xl items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-10 text-sm font-semibold text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300">
            <Spinner className="h-5 w-5" /> Opening your secure document session…
          </div>
        )}

        {phase === 'access' && (
          <AccessForm onAccess={openSession} error={accessError} busy={accessBusy} />
        )}

        {phase === 'error' && (
          <div className="mx-auto max-w-xl space-y-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-6 text-center">
            <AlertTriangle className="mx-auto h-6 w-6 text-rose-600 dark:text-rose-400" />
            <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
              {error || 'Could not open your documents.'}
            </p>
            {activeToken && (
              <Button type="button" size="sm" variant="secondary" onClick={() => load(activeToken)}>
                <RefreshCw className="h-3.5 w-3.5" /> Try again
              </Button>
            )}
          </div>
        )}

        {phase === 'ready' && data && (
          <div className="mx-auto max-w-4xl space-y-5">
            <section className="card space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                    Enrollment {enrollment.reference}
                  </p>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    {enrollment.studentName}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {enrollment.courseTitle} · {enrollment.track}
                  </p>
                </div>
                <StatusBadge status={summary.status} />
              </div>

              <div className="grid gap-3 rounded-xl bg-slate-50 p-4 text-xs dark:bg-white/5 sm:grid-cols-2">
                <div className="flex items-start gap-2">
                  <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-accent-300" />
                  <div>
                    <p className="font-extrabold text-slate-800 dark:text-slate-100">Qualification on file</p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {enrollment.qualification?.level || 'Not captured'}
                      {enrollment.qualification?.institution
                        ? ` · ${enrollment.qualification.institution}`
                        : ''}
                      {enrollment.qualification?.year ? ` · ${enrollment.qualification.year}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-accent-300" />
                  <div>
                    <p className="font-extrabold text-slate-800 dark:text-slate-100">Required documents verified</p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {summary.verifiedCount} of {summary.requiredCount}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 px-4 py-3 text-xs leading-relaxed text-slate-600 dark:border-white/10 dark:text-slate-300">
                {summary.status === 'verified' && (
                  <p className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    All required documents are verified. Keep this reference for your admission file.
                  </p>
                )}
                {summary.status === 'pending' && (
                  <p className="flex items-start gap-2">
                    <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    Your files are in the admissions review queue. You can still replace a file until it is verified.
                  </p>
                )}
                {summary.status === 'action_required' && (
                  <p className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    One or more documents were rejected. Read the reviewer note under the file and upload a clearer copy.
                  </p>
                )}
                {summary.status === 'not_started' && (
                  <p className="flex items-start gap-2">
                    <UploadCloud className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-accent-300" />
                    Start with the two required documents below. Uploads go straight to the admissions desk.
                  </p>
                )}
              </div>
            </section>

            <section className="space-y-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Required documents
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Both are needed before an admission can be confirmed.
                </p>
              </div>
              <div className="grid gap-3">
                {data.types
                  .filter((entry) => entry.required)
                  .map((entry) => {
                    const document = documentsByType.get(entry.type);
                    return (
                      <DocumentCard
                        key={entry.type}
                        entry={entry}
                        document={document}
                        busy={busy === entry.type}
                        onUpload={(file) => upload(entry.type, file)}
                        onRemove={() => remove(document)}
                        onView={() => view(document)}
                      />
                    );
                  })}
              </div>
            </section>

            <section className="space-y-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Optional supporting files
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Helpful, but not required for verification.
                </p>
              </div>
              <div className="grid gap-3">
                {data.types
                  .filter((entry) => !entry.required)
                  .map((entry) => {
                    const document = documentsByType.get(entry.type);
                    return (
                      <DocumentCard
                        key={entry.type}
                        entry={entry}
                        document={document}
                        optional
                        busy={busy === entry.type}
                        onUpload={(file) => upload(entry.type, file)}
                        onRemove={() => remove(document)}
                        onView={() => view(document)}
                      />
                    );
                  })}
              </div>
            </section>

            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/60 px-5 py-4 text-[11px] leading-relaxed text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-2">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                Files are private to you and authorised admissions staff, stored outside the public
                website. Read the{' '}
                <Link to="/privacy" className="font-bold text-brand-600 dark:text-accent-400">
                  privacy notice
                </Link>
                .
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => load(activeToken)}
                disabled={phase !== 'ready'}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh status
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
