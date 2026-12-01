import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BadgeCheck,
  Download,
  FileWarning,
  Search,
  ShieldCheck,
  ShieldX,
  Sparkles,
} from 'lucide-react';
import { api, API_BASE } from '../lib/api';
import { formatDate } from '../lib/format';
import { downloadCertificate } from '../lib/pdf';
import { Badge, Button, Input, Spinner } from '../components/ui';
import { useToast } from '../context/ToastProvider';

const samples = [
  'CHARDHO-FS-2026-8841',
  'CHARDHO-AI-2026-4190',
  'CHARDHO-DA-2026-7311',
  'CHARDHO-CS-2026-4428',
  'CHARDHO-SAP-2026-6094',
];

export default function VerifyPage() {
  const [params, setParams] = useSearchParams();
  const { push } = useToast();
  const [code, setCode] = useState(params.get('credential') || params.get('serial') || '');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const verify = useCallback(
    async (credentialId) => {
      const clean = String(credentialId || '').trim();
      if (clean.length < 4) {
        setError('Enter the full credential ID or serial number printed on the certificate.');
        return;
      }
      setLoading(true);
      setError(null);
      setResult(null);
      try {
        const payload = await api.get(`/api/certificates/${encodeURIComponent(clean)}`);
        setResult(payload.data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    const initial = params.get('credential') || params.get('serial');
    if (initial) verify(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = (event) => {
    event.preventDefault();
    verify(code);
    const clean = code.trim().toUpperCase();
    if (clean) setParams({ credential: clean }, { replace: true });
  };

  const handleDownload = async () => {
    if (!result?.certificate) return;
    setDownloading(true);
    try {
      await downloadCertificate(result.certificate);
      push('Certificate downloaded.', 'success');
    } catch {
      push('Could not build the PDF in this browser.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const verified = result?.verified;
  const revoked = result && result.status && result.status !== 'active';
  const notFound = result && !result.status;

  return (
    <div className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-[radial-gradient(50%_60%_at_50%_0%,rgba(245,158,11,0.14),transparent_65%),radial-gradient(40%_50%_at_75%_10%,rgba(99,102,241,0.14),transparent_60%)]"
      />
      <div className="container-page relative space-y-8 py-12 sm:py-16">
        <div className="mx-auto max-w-3xl space-y-4 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-gold-500/10 px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold-700 dark:text-gold-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Public credential registry
          </span>
          <h1 className="text-balance font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Verify a Chardho certificate in seconds.
          </h1>
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Every certificate carries a serial number and a credential ID. Enter either one below,
            or scan the QR code printed on the certificate, to confirm the student, program, issue
            date and standing.
          </p>
        </div>

        <form onSubmit={onSubmit} className="mx-auto max-w-2xl">
          <div className="card flex flex-col gap-2 p-3 transition focus-within:ring-2 focus-within:ring-brand-500/60 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <label htmlFor="credential" className="sr-only">
                Credential ID or serial number
              </label>
              <Input
                id="credential"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                placeholder="CHARDHO-CERT-2026-000001"
                autoComplete="off"
                spellCheck="false"
                className="border-0 bg-transparent pl-10 font-mono text-sm font-bold uppercase focus:ring-0 dark:bg-transparent"
              />
            </div>
            <Button type="submit" size="md" disabled={loading} className="sm:px-6">
              {loading ? <Spinner /> : <BadgeCheck className="h-4 w-4" aria-hidden="true" />}
              {loading ? 'Checking…' : 'Verify'}
            </Button>
          </div>
        </form>

        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Try a sample</span>
          {samples.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setCode(sample);
                verify(sample);
                setParams({ credential: sample }, { replace: true });
              }}
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-mono text-[10px] font-bold text-slate-500 transition hover:border-gold-400 hover:text-gold-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:text-gold-300"
            >
              {sample}
            </button>
          ))}
        </div>

        {error && (
          <p
            role="alert"
            className="mx-auto max-w-2xl rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-center text-sm font-semibold text-rose-700 dark:text-rose-300"
          >
            {error}
          </p>
        )}

        <div className="mx-auto max-w-2xl" aria-live="polite">
          {loading && (
            <div className="card space-y-4 p-6">
              <div className="skeleton h-6 w-40" />
              <div className="skeleton h-4 w-64" />
              <div className="grid grid-cols-2 gap-3">
                <div className="skeleton h-16" />
                <div className="skeleton h-16" />
              </div>
            </div>
          )}

          {!loading && verified && (
            <div className="animate-fade-up card overflow-hidden">
              <div className="flex items-center gap-3 bg-gradient-to-r from-emerald-600 to-emerald-500 px-6 py-4 text-white">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
                  <BadgeCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-emerald-50">
                    Verified credential
                  </p>
                  <p className="font-display text-lg font-extrabold">Authentic Chardho certificate</p>
                </div>
              </div>
              <div className="space-y-5 p-6">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Student</dt>
                    <dd className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">{result.student}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Program</dt>
                    <dd className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">{result.course}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Serial number</dt>
                    <dd className="mt-1 font-mono text-xs font-bold text-gold-700 dark:text-gold-300">
                      {result.serialNumber || result.certificate?.serialNumber || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Credential ID</dt>
                    <dd className="mt-1 font-mono text-xs font-bold text-slate-900 dark:text-white">{result.certificateId}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Issued on</dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{formatDate(result.issuedOn)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Standing</dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{result.grade}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</dt>
                    <dd className="mt-1">
                      <Badge tone="success">{result.status}</Badge>
                    </dd>
                  </div>
                </dl>
                {result.certificate?.qrCodePath && (
                  <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-center sm:flex-row sm:text-left dark:border-white/10 dark:bg-white/[0.03]">
                    <img
                      src={`${API_BASE}${result.certificate.qrCodePath}?format=svg`}
                      alt={`Verification QR code for ${result.serialNumber || result.certificateId}`}
                      width="112"
                      height="112"
                      className="h-28 w-28 rounded-xl border border-slate-200 bg-white p-1.5"
                    />
                    <div className="space-y-1">
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">Scan to verify this certificate</p>
                      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        The QR code opens this registry record and is printed on every issued PDF.
                        Serial <span className="font-mono font-bold">{result.serialNumber || '—'}</span> is
                        allocated from the campus register.
                      </p>
                    </div>
                  </div>
                )}
                <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row dark:border-white/10">
                  <Button variant="secondary" size="sm" onClick={handleDownload} disabled={downloading}>
                    {downloading ? <Spinner /> : <Download className="h-4 w-4" aria-hidden="true" />}
                    {downloading ? 'Preparing…' : 'Download certificate (PDF)'}
                  </Button>
                  <p className="flex-1 text-[10px] leading-relaxed text-slate-400">
                    This record is served live from the Chardho registry. For employer confirmation,
                    write to admissions@chardho.com.
                  </p>
                </div>
              </div>
            </div>
          )}

          {!loading && revoked && (
            <div className="animate-fade-up card overflow-hidden">
              <div className="flex items-center gap-3 bg-gradient-to-r from-rose-600 to-rose-500 px-6 py-4 text-white">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
                  <ShieldX className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-rose-50">
                    Not valid
                  </p>
                  <p className="font-display text-lg font-extrabold">This credential is {result.status}</p>
                </div>
              </div>
              <div className="space-y-3 p-6 text-xs text-slate-600 dark:text-slate-400">
                <p>
                  <span className="font-bold text-slate-900 dark:text-white">{result.student}</span> ·{' '}
                  {result.course} · issued {formatDate(result.issuedOn)}.
                </p>
                <p>
                  A revoked credential is no longer endorsed by Chardho LLP. Serial{' '}
                  <span className="font-mono font-bold">{result.serialNumber || '—'}</span>. Contact
                  admissions@chardho.com if you believe this is an error.
                </p>
              </div>
            </div>
          )}

          {!loading && notFound && (
            <div className="animate-fade-up card flex items-start gap-4 p-6">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <FileWarning className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">No certificate found</p>
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {result.message} Check the serial or credential ID for typos — certificates use{' '}
                  <span className="font-mono font-bold">CHARDHO-CERT-YYYY-NNNNNN</span> serials and{' '}
                  <span className="font-mono font-bold">CHARDHO-XX-YYYY-NNNN</span> credential IDs.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="mx-auto grid max-w-2xl gap-3 pt-4 sm:grid-cols-3">
          {[
            { icon: ShieldCheck, title: 'Live registry', body: 'Checked against the institute database.' },
            { icon: Sparkles, title: 'Tamper evident', body: 'IDs are unique and never reused.' },
            { icon: BadgeCheck, title: 'Employer ready', body: 'Share the ID on any résumé.' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-2xl border border-slate-200 bg-white/60 p-4 text-center dark:border-white/10 dark:bg-white/[0.03]">
                <Icon className="mx-auto h-4 w-4 text-brand-600 dark:text-accent-400" aria-hidden="true" />
                <p className="mt-2 text-[11px] font-extrabold text-slate-900 dark:text-white">{item.title}</p>
                <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">{item.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
