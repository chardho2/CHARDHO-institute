import { useMemo, useState } from 'react';
import {
  Archive,
  Award,
  BadgeCheck,
  CalendarCheck2,
  CalendarDays,
  Check,
  CircleDollarSign,
  Clock3,
  Database,
  Download,
  FileCheck2,
  Inbox,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api, API_BASE, getToken } from '../../lib/api';
import { useApi, useDebounced } from '../../lib/hooks';
import { formatDate, formatDateTime, money } from '../../lib/format';
import { downloadCertificate } from '../../lib/pdf';
import { BATCHES, DAYS, dayLabel, formatTime } from '../../lib/timetable';
import { useAuth } from '../../context/AuthProvider';
import { useToast } from '../../context/ToastProvider';
import PortalLogin from '../../components/PortalLogin';
import PortalShell from '../../components/PortalShell';
import AttendanceRegister from '../../components/AttendanceRegister';
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Spinner,
  Stat,
  Textarea,
} from '../../components/ui';
import { cx } from '../../lib/format';

const statuses = ['All', 'pending', 'verified', 'cancelled'];
const guidanceStatuses = ['All', 'new', 'contacted', 'closed'];
const documentStatuses = ['All', 'pending', 'verified', 'rejected'];
const EMPTY_SLOT = {
  courseId: '',
  batch: 'Morning',
  dayOfWeek: '1',
  startTime: '07:00',
  endTime: '09:00',
  room: 'Lab 1',
  title: 'Core concepts',
  isPublished: true,
};

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
const guidanceLabels = {
  interest: {
    software: 'Apps & websites',
    'data-ai': 'Data & AI',
    security: 'Cyber security',
    cloud: 'Cloud & DevOps',
    design: 'Design & animation',
    marketing: 'Marketing & content',
  },
  goal: {
    'first-job': 'First tech job',
    switch: 'Career switch',
    salary: 'Salary growth',
    freelance: 'Freelancing',
    upskill: 'Upskilling',
  },
  background: {
    school: 'School / pre-degree',
    graduate: 'Recent graduate',
    working: 'Working professional',
    'non-tech': 'Non-tech switcher',
  },
  budget: {
    value: 'Under ₹10k',
    standard: '₹30k placement track',
    premium: 'Premium budget',
    flexible: 'Flexible budget',
  },
  maths: { strong: 'Strong maths', average: 'Average maths', weak: 'Prefers creative' },
};

function EnrollmentActions({ row, onUpdate }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {row.status !== 'verified' && (
        <Button size="sm" variant="success" onClick={() => onUpdate(row, 'verified')}>
          <Check className="h-3 w-3" aria-hidden="true" />
          Verify
        </Button>
      )}
      {row.status !== 'cancelled' && (
        <Button size="sm" variant="ghost" onClick={() => onUpdate(row, 'cancelled')}>
          <X className="h-3 w-3 text-rose-500" aria-hidden="true" />
          Cancel
        </Button>
      )}
    </div>
  );
}

function AdminDashboard({ user }) {
  const { logout } = useAuth();
  const { push } = useToast();
  const [tab, setTab] = useState('overview');
  const [statusFilter, setStatusFilter] = useState('All');
  const [guidanceFilter, setGuidanceFilter] = useState('All');
  const [documentFilter, setDocumentFilter] = useState('All');
  const [documentSearch, setDocumentSearch] = useState('');
  const debouncedDocumentSearch = useDebounced(documentSearch, 200);
  const [accountSearch, setAccountSearch] = useState('');
  const debouncedAccountSearch = useDebounced(accountSearch, 200);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search, 200);
  const [refreshKey, setRefreshKey] = useState(0);
  const [courseModal, setCourseModal] = useState(false);
  const [certificateModal, setCertificateModal] = useState(false);
  const [accountModal, setAccountModal] = useState(false);
  const [reviewAction, setReviewAction] = useState(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [slotForm, setSlotForm] = useState(EMPTY_SLOT);
  const [slotError, setSlotError] = useState(null);
  const [slotBusy, setSlotBusy] = useState(false);
  const [timetableCourse, setTimetableCourse] = useState('all');
  const [busy, setBusy] = useState(null);
  const [accountBusy, setAccountBusy] = useState(null);
  const [requestBusy, setRequestBusy] = useState(null);
  const isWordPress = typeof window !== 'undefined' && !!window.CHARDHO_WP;

  const summary = useApi('/api/admin/summary', { refreshKey });
  const enrollments = useApi('/api/admin/enrollments?limit=100', { refreshKey });
  const courses = useApi('/api/admin/courses', { refreshKey });
  const certificates = useApi('/api/admin/certificates?limit=100', { refreshKey });
  const enquiries = useApi('/api/admin/enquiries?limit=100', { refreshKey });
  const guidance = useApi('/api/admin/guidance?limit=100', { refreshKey });
  const documents = useApi('/api/admin/documents?limit=100', { refreshKey });
  const timetable = useApi('/api/admin/timetable?limit=100', { refreshKey });
  const database = useApi('/api/admin/database', { refreshKey });
  const accounts = useApi('/api/admin/users?limit=100', { refreshKey });
  const accessRequests = useApi('/api/admin/access-requests?limit=100', { refreshKey, enabled: isWordPress });

  const refreshAll = () => setRefreshKey((value) => value + 1);

  const enrollmentRows = enrollments.data || [];
  const filteredEnrollments = useMemo(() => {
    const needle = debouncedSearch.trim().toLowerCase();
    return enrollmentRows.filter((row) => {
      const matchesStatus = statusFilter === 'All' || row.status === statusFilter;
      const matchesSearch =
        !needle ||
        row.studentName.toLowerCase().includes(needle) ||
        row.courseTitle.toLowerCase().includes(needle) ||
        row.phone.toLowerCase().includes(needle) ||
        row.reference.toLowerCase().includes(needle);
      return matchesStatus && matchesSearch;
    });
  }, [enrollmentRows, statusFilter, debouncedSearch]);

  const courseRows = courses.data || [];
  const certificateRows = certificates.data || [];
  const enquiryRows = enquiries.data || [];
  const guidanceRows = guidance.data || [];
  const filteredGuidance = guidanceRows.filter((row) => guidanceFilter === 'All' || row.status === guidanceFilter);
  const documentRows = documents.data || [];
  const filteredDocuments = useMemo(() => {
    const needle = debouncedDocumentSearch.trim().toLowerCase();
    return documentRows
      .filter((row) => documentFilter === 'All' || row.status === documentFilter)
      .filter((row) => !needle || [
        row.studentName,
        row.enrollmentReference,
        row.courseTitle,
        row.originalName,
        row.qualificationInstitution,
        row.typeLabel,
      ].filter(Boolean).some((value) => String(value).toLowerCase().includes(needle)));
  }, [documentRows, documentFilter, debouncedDocumentSearch]);
  const pendingDocumentCount = documents.meta?.counts?.pending ?? 0;
  const timetableRows = timetable.data || [];
  const visibleTimetable = timetableCourse === 'all'
    ? timetableRows
    : timetableRows.filter((row) => row.courseId === timetableCourse);
  const stats = summary.data;
  const accountRows = accounts.data || [];
  const filteredAccounts = useMemo(() => {
    const needle = debouncedAccountSearch.trim().toLowerCase();
    if (!needle) return accountRows;
    return accountRows.filter((row) =>
      [row.name, row.email, row.phone, row.rollNo, row.role, row.department]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle)));
  }, [accountRows, debouncedAccountSearch]);

  const reviewAccessRequest = async (row, action) => {
    if (!window.confirm(action === 'approve'
      ? `Approve ${row.name} as ${row.role}? Verify their identity and email first.`
      : `Reject and remove the request from ${row.name}?`)) return;
    setRequestBusy(row.id);
    try {
      const result = await api.post(`/api/admin/access-requests/${row.id}`, { action });
      push(result.message || 'Request reviewed.', result.data?.emailSent === false ? 'error' : 'success');
      refreshAll();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setRequestBusy(null);
    }
  };

  const toggleAccount = async (row) => {
    setAccountBusy(row.id);
    try {
      await api.patch(`/api/admin/users/${row.id}`, { isActive: !row.isActive });
      push(`${row.name} can ${row.isActive ? 'no longer' : 'now'} sign in.`, 'success');
      refreshAll();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setAccountBusy(null);
    }
  };

  const updateEnrollment = async (row, status) => {
    setBusy(row.id);
    try {
      await api.patch(`/api/admin/enrollments/${row.id}`, { status });
      push(`${row.studentName} marked ${status}.`, 'success');
      refreshAll();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const updateGuidance = async (row, status) => {
    setBusy(row.id);
    try {
      await api.patch(`/api/admin/guidance/${row.id}`, { status });
      push(`${row.name} marked ${status}.`, 'success');
      refreshAll();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const updateEnquiry = async (row, status) => {
    setBusy(row.id);
    try {
      await api.patch(`/api/admin/enquiries/${row.id}`, { status });
      push(`Enquiry from ${row.name} marked ${status}.`, 'success');
      refreshAll();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const toggleCourse = async (course) => {
    setBusy(course.id);
    try {
      await api.patch(`/api/admin/courses/${course.id}`, { isPublished: !course.isPublished });
      push(`“${course.title}” ${course.isPublished ? 'archived from' : 'published to'} the catalog.`, 'success');
      refreshAll();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const archiveCourse = async (course) => {
    if (!window.confirm(`Archive “${course.title}”? It disappears from the public catalog.`)) return;
    setBusy(course.id);
    try {
      await api.del(`/api/admin/courses/${course.id}`);
      push('Course archived.', 'success');
      refreshAll();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const revokeCertificate = async (certificate) => {
    if (!window.confirm(`Revoke ${certificate.credentialId}? Public verification will fail.`)) return;
    setBusy(certificate.credentialId);
    try {
      await api.patch(`/api/admin/certificates/${certificate.credentialId}/revoke`);
      push('Certificate revoked.', 'success');
      refreshAll();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const downloadCertificatePdf = async (certificate) => {
    setBusy(`cert:${certificate.credentialId}`);
    try {
      await downloadCertificate(certificate);
      push('Certificate PDF with QR code downloaded.', 'success');
    } catch {
      push('Could not build the certificate PDF in this browser.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const viewDocument = async (document) => {
    setBusy(`doc:${document.id}`);
    try {
      const response = await fetch(`${API_BASE}/api/admin/documents/${document.id}/file`, {
        headers: {
          authorization: `Bearer ${getToken()}`,
          'x-chardho-token': getToken() || '',
        },
        credentials: 'same-origin',
      });
      if (!response.ok) throw new Error('Could not open that document.');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = document.originalName || 'admission-document';
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const openReview = (document, status) => {
    setReviewAction({ document, status });
    setReviewNotes(document.reviewNotes || '');
  };

  const submitReview = async () => {
    if (!reviewAction) return;
    if (reviewAction.status === 'rejected' && !reviewNotes.trim()) {
      push('Add a short note so the applicant knows what to fix.', 'error');
      return;
    }
    setReviewBusy(true);
    try {
      const payload = await api.patch(`/api/admin/documents/${reviewAction.document.id}`, {
        status: reviewAction.status,
        notes: reviewNotes.trim() || undefined,
      });
      push(payload.message || 'Document updated.', 'success');
      setReviewAction(null);
      setReviewNotes('');
      refreshAll();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setReviewBusy(false);
    }
  };

  const createSlot = async (event) => {
    event.preventDefault();
    setSlotError(null);
    if (!slotForm.courseId) {
      setSlotError('Choose the programme for this class.');
      return;
    }
    if (slotForm.endTime <= slotForm.startTime) {
      setSlotError('End time must be after start time.');
      return;
    }
    setSlotBusy(true);
    try {
      const payload = await api.post('/api/admin/timetable', {
        courseId: slotForm.courseId,
        batch: slotForm.batch,
        dayOfWeek: Number(slotForm.dayOfWeek),
        startTime: slotForm.startTime,
        endTime: slotForm.endTime,
        room: slotForm.room.trim(),
        title: slotForm.title.trim(),
        isPublished: slotForm.isPublished,
      });
      push(payload.message || 'Class added to the timetable.', 'success');
      setSlotForm((current) => ({ ...EMPTY_SLOT, courseId: current.courseId }));
      refreshAll();
    } catch (error) {
      setSlotError(error.message);
    } finally {
      setSlotBusy(false);
    }
  };

  const toggleSlot = async (slot) => {
    setBusy(`slot:${slot.id}`);
    try {
      await api.patch(`/api/admin/timetable/${slot.id}`, { isPublished: !slot.isPublished });
      push(`Class ${slot.isPublished ? 'hidden' : 'published'}.`, 'success');
      refreshAll();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const deleteSlot = async (slot) => {
    if (!window.confirm(`Delete ${slot.title} on ${dayLabel(slot.dayOfWeek)} at ${formatTime(slot.startTime)}?`)) return;
    setBusy(`slot:${slot.id}`);
    try {
      await api.del(`/api/admin/timetable/${slot.id}`);
      push('Class removed from the timetable.', 'success');
      refreshAll();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'enrollments', label: 'Enrollments', count: enrollmentRows.length },
    { id: 'documents', label: 'Documents', count: pendingDocumentCount },
    { id: 'timetable', label: 'Timetable', count: timetableRows.length },
    { id: 'attendance', label: 'Attendance', count: stats?.attendanceRecords || 0 },
    { id: 'guidance', label: 'Guidance', count: guidanceRows.length },
    { id: 'catalog', label: 'Catalog', count: courseRows.length },
    { id: 'certificates', label: 'Certificates', count: certificateRows.length },
    { id: 'enquiries', label: 'Enquiries', count: enquiryRows.length },
    { id: 'accounts', label: 'Accounts', count: accountRows.length },
    { id: 'database', label: 'Database' },
  ];

  return (
    <PortalShell
      user={user}
      eyebrow="Admin command"
      title="Campus control room"
      description={`${user.email} · full administrative access`}
      tabs={tabs}
      active={tab}
      onTab={setTab}
      onLogout={logout}
      actions={
        <Button variant="secondary" size="sm" onClick={refreshAll}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </Button>
      }
    >
      {summary.error && (
        <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-300">
          {summary.error.message}
        </p>
      )}

      {summary.loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="skeleton h-28" />
          ))}
        </div>
      )}

      {!summary.loading && stats && tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Verified revenue" value={money(stats.revenueInr)} hint="Confirmed enrollments" icon={CircleDollarSign} />
            <Stat label="Enrollments" value={stats.enrollments} hint={`${stats.pendingEnrollments} pending · ${stats.pendingDocuments ?? 0} docs to review`} icon={Users} />
            <Stat label="Guidance leads" value={stats.guidanceLeads} hint={`${stats.newGuidanceLeads} new · quiz completions`} icon={MessageCircle} />
            <Stat label="New enquiries" value={stats.newEnquiries} hint="Awaiting a call" icon={Inbox} />
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <section className="card space-y-3 p-5 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Recent enrollments</h2>
                <button
                  type="button"
                  onClick={() => setTab('enrollments')}
                  className="text-[11px] font-extrabold text-brand-600 dark:text-accent-400"
                >
                  Open queue
                </button>
              </div>
              {stats.recentEnrollments.length === 0 && (
                <EmptyState icon={Users} title="No enrollments yet" description="Public reservations will appear here in real time." />
              )}
              <ul className="divide-y divide-slate-100 dark:divide-white/5">
                {stats.recentEnrollments.map((row) => (
                  <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">{row.studentName}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {row.courseTitle} · {row.track} · {formatDateTime(row.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-black text-slate-900 dark:text-white">{money(row.amount)}</span>
                      <Badge tone={row.status === 'verified' ? 'success' : row.status === 'cancelled' ? 'danger' : 'gold'}>
                        {row.status}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <div className="space-y-4">
              <section className="card space-y-3 p-5">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Quick actions</h2>
                <Button className="w-full" size="sm" onClick={() => setCourseModal(true)}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add a course
                </Button>
                <Button variant="secondary" className="w-full" size="sm" onClick={() => setCertificateModal(true)}>
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  Issue a certificate
                </Button>
                <Button variant="ghost" className="w-full" size="sm" onClick={() => setAccountModal(true)}>
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Create an account
                </Button>
                <Button variant="ghost" className="w-full" size="sm" onClick={() => setTab('documents')}>
                  <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Review documents {pendingDocumentCount > 0 ? `(${pendingDocumentCount})` : ''}
                </Button>
                <Button variant="ghost" className="w-full" size="sm" onClick={() => setTab('timetable')}>
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  Manage class timetable
                </Button>
                <Button variant="ghost" className="w-full" size="sm" onClick={() => setTab('attendance')}>
                  <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Mark attendance
                </Button>
                <Button variant="ghost" className="w-full" size="sm" onClick={() => setTab('guidance')}>
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Review guidance leads
                </Button>
                <Button variant="ghost" className="w-full" size="sm" onClick={() => setTab('database')}>
                  <Database className="h-3.5 w-3.5" aria-hidden="true" />
                  Inspect the database
                </Button>
              </section>
              <section className="card space-y-2 p-5">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Attendance</h2>
                <p className="font-display text-2xl font-black text-brand-700 dark:text-accent-300">
                  {stats.attendanceRate == null ? '—' : `${stats.attendanceRate}%`}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  across {stats.attendanceRecords || 0} saved roll-call entries.
                </p>
              </section>
              <section className="card space-y-2 p-5">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Placement mix</h2>
                <p className="font-display text-2xl font-black text-brand-700 dark:text-accent-300">
                  {stats.placementRatio}%
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  of verified enrollments are on the With-Placements track.
                </p>
                <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-brand-600 to-accent-500"
                    style={{ width: `${stats.placementRatio}%` }}
                  />
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {tab === 'enrollments' && (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by status">
              {statuses.map((status) => (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === status}
                  onClick={() => setStatusFilter(status)}
                  className={cx(
                    'rounded-xl px-3 py-1.5 text-[11px] font-extrabold capitalize transition',
                    statusFilter === status
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-ink-950'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300',
                  )}
                >
                  {status}
                </button>
              ))}
            </div>
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <label htmlFor="admin-search" className="sr-only">Search enrollments</label>
              <Input
                id="admin-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, program, phone or reference"
                className="pl-9"
              />
            </div>
          </div>

          <div className="card overflow-hidden">
            {enrollments.loading ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div key={index} className="skeleton h-10" />
                ))}
              </div>
            ) : filteredEnrollments.length === 0 ? (
              <div className="p-5">
                <EmptyState icon={Users} title="No enrollments match" description="Change the status filter or clear the search." />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 dark:bg-white/5 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-extrabold">Student</th>
                      <th className="px-4 py-3 font-extrabold">Program</th>
                      <th className="px-4 py-3 font-extrabold">Amount</th>
                      <th className="px-4 py-3 font-extrabold">Status</th>
                      <th className="px-4 py-3 font-extrabold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {filteredEnrollments.map((row) => (
                      <tr key={row.id} className="align-top">
                        <td className="px-4 py-3">
                          <p className="font-extrabold text-slate-900 dark:text-white">{row.studentName}</p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">{row.phone}</p>
                          <p className="font-mono text-[10px] text-slate-400">{row.reference}</p>
                          <p className="mt-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            {row.qualification?.level
                              ? `${row.qualification.level}${row.qualification.year ? ` · ${row.qualification.year}` : ''}`
                              : 'Qualification not captured'}
                          </p>
                          {row.qualification?.institution && (
                            <p className="text-[10px] text-slate-400">{row.qualification.institution}</p>
                          )}
                          {row.termsAcceptedAt ? (
                            <p className="mt-1 inline-flex items-center gap-1 text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                              <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                              Terms v{row.policyVersion} · {formatDate(row.termsAcceptedAt)}
                            </p>
                          ) : (
                            <p className="mt-1 text-[9px] font-bold text-amber-600 dark:text-amber-400">No terms acceptance on record</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800 dark:text-slate-200">{row.courseTitle}</p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">{row.track}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-black text-slate-900 dark:text-white">{money(row.amount)}</p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">{row.paymentMethod}</p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={row.status === 'verified' ? 'success' : row.status === 'cancelled' ? 'danger' : 'gold'}>
                            {row.status}
                          </Badge>
                          <p className="mt-1 text-[10px] text-slate-400">{formatDate(row.createdAt)}</p>
                        </td>
                        <td className="px-4 py-3">
                          {busy === row.id ? <Spinner /> : <EnrollmentActions row={row} onUpdate={updateEnrollment} />}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {tab === 'documents' && (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Admission document review
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Government ID and qualification certificates uploaded by applicants. Rejections require a
                note the applicant can act on.
              </p>
            </div>
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <label htmlFor="document-search" className="sr-only">Search documents</label>
              <Input
                id="document-search"
                value={documentSearch}
                onChange={(event) => setDocumentSearch(event.target.value)}
                placeholder="Student, reference, file or qualification"
                className="pl-9"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter documents by status">
            {documentStatuses.map((status) => {
              const count = status === 'All'
                ? (documents.meta?.total ?? documentRows.length)
                : (documents.meta?.counts?.[status] ?? documentRows.filter((row) => row.status === status).length);
              return (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={documentFilter === status}
                  onClick={() => setDocumentFilter(status)}
                  className={cx(
                    'rounded-xl px-3 py-1.5 text-[11px] font-extrabold capitalize transition',
                    documentFilter === status
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-ink-950'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300',
                  )}
                >
                  {status} ({count})
                </button>
              );
            })}
          </div>

          {documents.loading && (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="skeleton h-32" />
              ))}
            </div>
          )}

          {!documents.loading && filteredDocuments.length === 0 && (
            <div className="card p-5">
              <EmptyState
                icon={FileCheck2}
                title="No documents in this view"
                description="Applicant uploads appear here as soon as they are submitted."
              />
            </div>
          )}

          {!documents.loading && filteredDocuments.map((document) => (
            <article key={document.id} className="card space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {document.studentName}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {document.enrollmentReference} · {document.courseTitle}
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    {document.qualificationLevel
                      ? `${document.qualificationLevel}${document.qualificationInstitution ? ` · ${document.qualificationInstitution}` : ''}${document.qualificationYear ? ` · ${document.qualificationYear}` : ''}`
                      : 'Qualification not captured'}
                  </p>
                </div>
                <Badge tone={document.status === 'verified' ? 'success' : document.status === 'rejected' ? 'danger' : 'gold'}>
                  {document.status}
                </Badge>
              </div>

              <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-3 dark:bg-white/5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-wide text-brand-700 dark:text-accent-300">
                    {document.typeLabel}
                  </p>
                  <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                    {document.originalName}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {formatBytes(document.sizeBytes)} · uploaded {formatDateTime(document.uploadedAt)}
                    {document.reviewedAt ? ` · reviewed ${formatDate(document.reviewedAt)}` : ''}
                  </p>
                  {document.reviewNotes && (
                    <p className="mt-1.5 rounded-lg bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                      Note: {document.reviewNotes}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => viewDocument(document)}
                    disabled={busy === `doc:${document.id}`}
                  >
                    {busy === `doc:${document.id}` ? <Spinner /> : <Download className="h-3.5 w-3.5" />}
                    Download
                  </Button>
                  <Button

                    size="sm"
                    variant="success"
                    onClick={() => openReview(document, 'verified')}
                    disabled={document.status === 'verified'}
                  >
                    <Check className="h-3.5 w-3.5" /> Verify
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => openReview(document, 'rejected')}
                    disabled={document.status === 'rejected'}
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {tab === 'timetable' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Weekly class timetable
            </h2>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Add recurring slots per programme and batch. Published classes appear on the public
              timetable, course page and student/faculty portals. Times are IST.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
            <form onSubmit={createSlot} className="card h-fit space-y-3 p-5">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-brand-600 dark:text-accent-400" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Add a weekly class
                </h3>
              </div>

              <Field label="Programme" htmlFor="slot-course">
                <Select
                  id="slot-course"
                  value={slotForm.courseId}
                  onChange={(event) => setSlotForm((current) => ({ ...current, courseId: event.target.value }))}
                  required
                >
                  <option value="">Select programme</option>
                  {courseRows.filter((course) => course.isPublished).map((course) => (
                    <option key={course.id} value={course.id}>{course.title}</option>
                  ))}
                </Select>
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Batch" htmlFor="slot-batch">
                  <Select
                    id="slot-batch"
                    value={slotForm.batch}
                    onChange={(event) => setSlotForm((current) => ({ ...current, batch: event.target.value }))}
                  >
                    {BATCHES.map((batch) => <option key={batch} value={batch}>{batch}</option>)}
                  </Select>
                </Field>
                <Field label="Day" htmlFor="slot-day">
                  <Select
                    id="slot-day"
                    value={slotForm.dayOfWeek}
                    onChange={(event) => setSlotForm((current) => ({ ...current, dayOfWeek: event.target.value }))}
                  >
                    {DAYS.map((day) => <option key={day.value} value={day.value}>{day.label}</option>)}
                  </Select>
                </Field>
              </div>

              <Field label="Class title" htmlFor="slot-title">
                <Input
                  id="slot-title"
                  value={slotForm.title}
                  onChange={(event) => setSlotForm((current) => ({ ...current, title: event.target.value }))}
                  placeholder="Core concepts / Guided lab"
                  maxLength={120}
                  required
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Starts" htmlFor="slot-start">
                  <Input
                    id="slot-start"
                    type="time"
                    value={slotForm.startTime}
                    onChange={(event) => setSlotForm((current) => ({ ...current, startTime: event.target.value }))}
                    required
                  />
                </Field>
                <Field label="Ends" htmlFor="slot-end">
                  <Input
                    id="slot-end"
                    type="time"
                    value={slotForm.endTime}
                    onChange={(event) => setSlotForm((current) => ({ ...current, endTime: event.target.value }))}
                    required
                  />
                </Field>
              </div>

              <Field label="Lab / room" htmlFor="slot-room">
                <Input
                  id="slot-room"
                  value={slotForm.room}
                  onChange={(event) => setSlotForm((current) => ({ ...current, room: event.target.value }))}
                  placeholder="Lab 1"
                  maxLength={60}
                  required
                />
              </Field>

              <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={slotForm.isPublished}
                  onChange={(event) => setSlotForm((current) => ({ ...current, isPublished: event.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 accent-brand-600"
                />
                Publish immediately
              </label>

              {slotError && (
                <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  {slotError}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={slotBusy}>
                {slotBusy ? <Spinner /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                {slotBusy ? 'Adding…' : 'Add class'}
              </Button>
            </form>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {visibleTimetable.length} class{visibleTimetable.length === 1 ? '' : 'es'} shown
                </p>
                <Select
                  aria-label="Filter timetable by programme"
                  value={timetableCourse}
                  onChange={(event) => setTimetableCourse(event.target.value)}
                  className="sm:w-72"
                >
                  <option value="all">All programmes</option>
                  {courseRows.map((course) => (
                    <option key={course.id} value={course.id}>{course.title}</option>
                  ))}
                </Select>
              </div>

              {timetable.loading && (
                <div className="space-y-2">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div key={index} className="skeleton h-24" />
                  ))}
                </div>
              )}

              {timetable.error && (
                <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {timetable.error.message}
                </p>
              )}

              {!timetable.loading && visibleTimetable.length === 0 && (
                <div className="card p-5">
                  <EmptyState
                    icon={CalendarDays}
                    title="No classes for this view"
                    description="Add a weekly slot on the left, or choose another programme."
                  />
                </div>
              )}

              <div className="space-y-2">
                {visibleTimetable.map((slot) => (
                  <article
                    key={slot.id}
                    className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                      slot.isPublished
                        ? 'border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.03]'
                        : 'border-dashed border-amber-400/50 bg-amber-500/[0.04]'
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-500/10 text-brand-700 dark:text-accent-300">
                        <span className="text-[9px] font-extrabold uppercase">{dayLabel(slot.dayOfWeek, true)}</span>
                        <span className="text-[10px] font-black">{formatTime(slot.startTime).replace(' ', '')}</span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white">{slot.title}</p>
                          <Badge tone={slot.batch === 'Morning' ? 'gold' : slot.batch === 'Evening' ? 'brand' : 'accent'}>
                            {slot.batch}
                          </Badge>
                          {!slot.isPublished && <Badge tone="gold">Draft</Badge>}
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          {slot.courseTitle} · {formatTime(slot.startTime)} – {formatTime(slot.endTime)}
                        </p>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-slate-400">
                          <MapPin className="h-3 w-3" aria-hidden="true" /> {slot.room}
                          <span className="mx-1">·</span>
                          <Clock3 className="h-3 w-3" aria-hidden="true" /> IST
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant={slot.isPublished ? 'ghost' : 'success'}
                        onClick={() => toggleSlot(slot)}
                        disabled={busy === `slot:${slot.id}`}
                      >
                        {busy === `slot:${slot.id}` ? <Spinner /> : slot.isPublished ? <X className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                        {slot.isPublished ? 'Hide' : 'Publish'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteSlot(slot)}
                        disabled={busy === `slot:${slot.id}`}
                        className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {tab === 'attendance' && (
        <AttendanceRegister
          basePath="/api/admin"
          courses={courseRows}
          showCourseFilter
          title="Campus attendance register"
          description="Every programme, every scheduled class. Mark or correct a roll call; students see their own percentage and history in the student portal."
        />
      )}

      {tab === 'guidance' && (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Automated guidance leads
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Students who completed the fit check or asked for a course recommendation. {guidanceRows.filter((row) => row.status === 'new').length} await a call.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter guidance leads">
              {guidanceStatuses.map((status) => (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={guidanceFilter === status}
                  onClick={() => setGuidanceFilter(status)}
                  className={cx(
                    'rounded-xl px-3 py-1.5 text-[11px] font-extrabold capitalize transition',
                    guidanceFilter === status
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-ink-950'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300',
                  )}
                >
                  {status}
                  {status !== 'All' && (
                    <span className="ml-1 opacity-70">{guidanceRows.filter((row) => row.status === status).length}</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {guidance.loading && (
            <div className="grid gap-3 md:grid-cols-2">
              {Array.from({ length: 2 }).map((_, index) => (
                <div key={index} className="skeleton h-48" />
              ))}
            </div>
          )}

          {!guidance.loading && filteredGuidance.length === 0 && (
            <EmptyState
              icon={MessageCircle}
              title="No guidance leads in this view"
              description="When a student completes the public fit check and asks for a callback, it appears here with their answers and recommended program."
              action={<Button to="/guidance" size="sm">Open the guidance quiz</Button>}
            />
          )}

          <div className="grid gap-3 md:grid-cols-2">
            {filteredGuidance.map((lead) => (
              <article key={lead.id} className="card space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">{lead.name}</h3>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {lead.phone}
                      {lead.email ? ` · ${lead.email}` : ''} · {formatDateTime(lead.createdAt)}
                    </p>
                    <p className={cx('mt-0.5 text-[9px] font-bold', lead.consentAt ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400')}>
                      {lead.consentAt
                        ? `Consent v${lead.policyVersion} · ${formatDateTime(lead.consentAt)}`
                        : 'Consent not recorded (legacy lead)'}
                    </p>
                  </div>
                  <Badge tone={lead.status === 'new' ? 'brand' : lead.status === 'contacted' ? 'gold' : 'slate'}>
                    {lead.status}
                  </Badge>
                </div>

                <div className="rounded-xl bg-brand-500/5 px-3 py-2">
                  <p className="text-[9px] font-extrabold uppercase tracking-wider text-brand-600 dark:text-accent-400">
                    Recommended program
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center justify-between gap-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{lead.recommendedCourseTitle || 'Not captured'}</p>
                    {lead.matchPercent && <Badge tone="success">{lead.matchPercent}% match</Badge>}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    guidanceLabels.interest[lead.interest],
                    guidanceLabels.goal[lead.goal],
                    guidanceLabels.background[lead.background],
                    guidanceLabels.budget[lead.budget],
                    guidanceLabels.maths[lead.maths],
                  ]
                    .filter(Boolean)
                    .map((label) => (
                      <span key={label} className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-600 dark:bg-white/5 dark:text-slate-300">
                        {label}
                      </span>
                    ))}
                </div>

                {lead.notes && (
                  <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600 dark:bg-white/5 dark:text-slate-400">
                    “{lead.notes}”
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {['new', 'contacted', 'closed'].map((status) => (
                    <Button
                      key={status}
                      size="sm"
                      variant={lead.status === status ? 'primary' : 'secondary'}
                      onClick={() => updateGuidance(lead, status)}
                      disabled={busy === lead.id || lead.status === status}
                    >
                      {status}
                    </Button>
                  ))}
                  <Button href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`} size="sm" variant="ghost">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    Call
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'catalog' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Catalog control</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {courseRows.filter((course) => course.isPublished).length} published · {courseRows.length} total
              </p>
            </div>
            <Button size="sm" onClick={() => setCourseModal(true)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add course
            </Button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {courseRows.map((course) => (
              <article key={course.id} className="card flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">{course.title}</h3>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {course.id} · {course.category} · {course.duration}
                    </p>
                  </div>
                  <Badge tone={course.isPublished ? 'success' : 'slate'}>
                    {course.isPublished ? 'Live' : 'Archived'}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>Placements <b className="text-slate-900 dark:text-white">{money(course.withPlacements)}</b></span>
                  <span>No placements <b className="text-slate-900 dark:text-white">{money(course.withoutPlacements)}</b></span>
                </div>
                <p className="line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">{course.summary}</p>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => toggleCourse(course)} disabled={busy === course.id}>
                    {course.isPublished ? 'Unpublish' : 'Publish'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => archiveCourse(course)} disabled={busy === course.id}>
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    Archive
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'certificates' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Credential registry</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {certificateRows.length} credentials · serial numbers, QR codes and public verification.
              </p>
            </div>
            <Button size="sm" onClick={() => setCertificateModal(true)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Issue certificate
            </Button>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 dark:bg-white/5 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-extrabold">Credential</th>
                    <th className="px-4 py-3 font-extrabold">Student</th>
                    <th className="px-4 py-3 font-extrabold">Program</th>
                    <th className="px-4 py-3 font-extrabold">Status</th>
                    <th className="px-4 py-3 font-extrabold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {certificateRows.map((certificate) => (
                    <tr key={certificate.credentialId}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {certificate.qrCodePath && (
                            <a
                              href={`${API_BASE}${certificate.qrCodePath}?format=png`}
                              target="_blank"
                              rel="noreferrer"
                              title="Open printable verification QR"
                              className="shrink-0 rounded-lg transition hover:ring-2 hover:ring-brand-400/60"
                            >
                              <img
                                src={`${API_BASE}${certificate.qrCodePath}?format=svg`}
                                alt={`Verification QR for serial ${certificate.serialNumber || certificate.credentialId}`}
                                width="48"
                                height="48"
                                loading="lazy"
                                className="h-12 w-12 rounded-lg border border-slate-200 bg-white p-0.5"
                              />
                            </a>
                          )}
                          <div>
                            <p className="font-mono text-[11px] font-extrabold text-slate-900 dark:text-white">
                              {certificate.serialNumber || 'Serial pending'}
                            </p>
                            <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                              {certificate.credentialId}
                            </p>
                            <p className="font-sans text-[10px] font-normal text-slate-400">{certificate.issuedOn}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">{certificate.studentName}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {certificate.course}
                        <p className="text-[10px] text-slate-400">{certificate.grade}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={certificate.status === 'active' ? 'success' : 'danger'}>{certificate.status}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => downloadCertificatePdf(certificate)}
                            disabled={busy === `cert:${certificate.credentialId}`}
                          >
                            {busy === `cert:${certificate.credentialId}` ? <Spinner /> : <Download className="h-3.5 w-3.5" />}
                            PDF
                          </Button>
                          {certificate.status === 'active' ? (
                            <Button size="sm" variant="ghost" onClick={() => revokeCertificate(certificate)} disabled={busy === certificate.credentialId}>
                              Revoke
                            </Button>
                          ) : (
                            <span className="text-[10px] text-slate-400">Closed</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {tab === 'enquiries' && (
        <section className="space-y-3">
          {enquiryRows.length === 0 && (
            <EmptyState icon={Inbox} title="No enquiries yet" description="Counselling requests from the contact page land here." />
          )}
          {enquiryRows.map((enquiry) => (
            <article key={enquiry.id} className="card space-y-2 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{enquiry.name}</h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {enquiry.phone}
                    {enquiry.email ? ` · ${enquiry.email}` : ''} · {formatDateTime(enquiry.createdAt)}
                  </p>
                  <p className={cx('mt-0.5 text-[9px] font-bold', enquiry.consentAt ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400')}>
                    {enquiry.consentAt
                      ? `Consent v${enquiry.policyVersion} · ${formatDateTime(enquiry.consentAt)}`
                      : 'Consent not recorded (legacy enquiry)'}
                  </p>
                </div>
                <Badge tone={enquiry.status === 'new' ? 'brand' : enquiry.status === 'contacted' ? 'gold' : 'slate'}>
                  {enquiry.status}
                </Badge>
              </div>
              {enquiry.course && (
                <p className="text-[11px] font-bold text-brand-700 dark:text-accent-300">{enquiry.course}</p>
              )}
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{enquiry.message}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {['new', 'contacted', 'closed'].map((status) => (
                  <Button
                    key={status}
                    size="sm"
                    variant={enquiry.status === status ? 'primary' : 'secondary'}
                    onClick={() => updateEnquiry(enquiry, status)}
                    disabled={busy === enquiry.id || enquiry.status === status}
                  >
                    {status}
                  </Button>
                ))}
                <Button href={`tel:${enquiry.phone.replace(/[^\d+]/g, '')}`} size="sm" variant="ghost">
                  Call
                </Button>
              </div>
            </article>
          ))}
        </section>
      )}

      {tab === 'accounts' && (
        <section className="space-y-4">
          {isWordPress && <div className="card space-y-3 p-5">
            <div><h3 className="font-display text-sm font-bold">Pending access requests</h3>
              <p className="text-xs text-slate-500">Verify the applicant's identity, email and requested role before approval. Disable Demo mode in WordPress settings first. Approval creates an account and emails a password setup link. The submitted phone is for contact only. Rejection removes the request.</p></div>
            {accessRequests.loading && <Spinner />}
            {accessRequests.error && <p role="alert" className="text-xs text-rose-600">{accessRequests.error.message}</p>}
            {!accessRequests.loading && !accessRequests.error && !(accessRequests.data || []).length && <p className="text-xs text-slate-500">No pending requests.</p>}
            {(accessRequests.data || []).map((row) => <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-white/10">
              <div className="text-xs"><p className="font-bold">{row.name} · {row.role}</p><p>{row.email}{row.phone ? ` · ${row.phone}` : ''}</p><p className="text-slate-500">{row.googleVerified ? 'Google-verified email' : 'Email not Google-verified'}</p><p className="text-slate-500">{row.rollNo || 'No roll number'}{row.department ? ` · ${row.department}` : ''}</p></div>
              <div className="flex gap-2"><Button size="sm" variant="success" disabled={requestBusy === row.id} onClick={() => reviewAccessRequest(row, 'approve')}>Approve</Button><Button size="sm" variant="ghost" disabled={requestBusy === row.id} onClick={() => reviewAccessRequest(row, 'reject')}>Reject</Button></div>
            </div>)}
          </div>}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Campus accounts
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Create student and faculty logins, then switch access on or off. Administrator
                accounts are provisioned from the server.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <label htmlFor="account-search" className="sr-only">Search accounts</label>
                <Input
                  id="account-search"
                  value={accountSearch}
                  onChange={(event) => setAccountSearch(event.target.value)}
                  placeholder="Name, email, mobile or roll"
                  className="pl-9"
                />
              </div>
              <Button size="sm" onClick={() => setAccountModal(true)}>
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Create account
              </Button>
            </div>
          </div>

          {accounts.error && (
            <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-300">
              {accounts.error.message}
            </p>
          )}

          <div className="card overflow-hidden">
            {accounts.loading ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="skeleton h-10" />
                ))}
              </div>
            ) : filteredAccounts.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={Users}
                  title="No accounts match"
                  description="Clear the search or create a student or faculty login."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 dark:bg-white/5 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-extrabold">Account</th>
                      <th className="px-4 py-3 font-extrabold">Role</th>
                      <th className="px-4 py-3 font-extrabold">Mobile</th>
                      <th className="px-4 py-3 font-extrabold">Roll / Department</th>
                      <th className="px-4 py-3 font-extrabold">Status</th>
                      <th className="px-4 py-3 font-extrabold">Access</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {filteredAccounts.map((row) => (
                      <tr key={row.id} className="align-top">
                        <td className="px-4 py-3">
                          <p className="font-extrabold text-slate-900 dark:text-white">{row.name}</p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">{row.email}</p>
                          <p className="text-[9px] text-slate-400">
                            Joined {formatDate(row.createdAt)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={row.role === 'admin' ? 'danger' : row.role === 'faculty' ? 'accent' : 'brand'}>
                            {row.role}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-200">
                          {row.phone || '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          <p className="font-mono text-[10px]">{row.rollNo || '—'}</p>
                          <p className="text-[10px] text-slate-400">{row.department || '—'}</p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={row.isActive ? 'success' : 'slate'}>
                            {row.isActive ? 'Active' : 'Disabled'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          {row.id === user.id ? (
                            <Badge tone="gold">You</Badge>
                          ) : accountBusy === row.id ? (
                            <Spinner />
                          ) : (
                            <Button
                              size="sm"
                              variant={row.isActive ? 'ghost' : 'success'}
                              onClick={() => toggleAccount(row)}
                            >
                              {row.isActive
                                ? <X className="h-3 w-3 text-rose-500" aria-hidden="true" />
                                : <Check className="h-3 w-3" aria-hidden="true" />}
                              {row.isActive ? 'Disable' : 'Enable'}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Passwords are securely hashed. Share the initial password with the account
            holder through a secure channel; disabling an account also revokes its sessions.
          </p>
        </section>
      )}

      {tab === 'database' && (
        <section className="space-y-4">
          <div className="card space-y-3 p-5">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-brand-600 dark:text-accent-400" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Installed database</h2>
            </div>
            {database.loading && <div className="skeleton h-20" />}
            {database.data && (
              <>
                <dl className="grid gap-3 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Engine</dt>
                    <dd className="mt-0.5 font-bold text-slate-900 dark:text-white">{database.data.engine}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Version</dt>
                    <dd className="mt-0.5 font-bold text-slate-900 dark:text-white">{database.data.version}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Size</dt>
                    <dd className="mt-0.5 font-bold text-slate-900 dark:text-white">
                      {database.data.sizeBytes ? `${Math.round(database.data.sizeBytes / 1024)} KB` : '—'}
                    </dd>
                  </div>
                  <div className="sm:col-span-1">
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tables</dt>
                    <dd className="mt-0.5 font-bold text-slate-900 dark:text-white">
                      {Object.keys(database.data.tables).length}
                    </dd>
                  </div>
                </dl>
                <p className="break-all rounded-lg bg-slate-50 px-3 py-2 font-mono text-[10px] text-slate-500 dark:bg-white/5 dark:text-slate-400">
                  {database.data.path}
                </p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {Object.entries(database.data.tables).map(([table, count]) => (
                    <div key={table} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-white/5">
                      <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">{table}</span>
                      <span className="text-xs font-black text-slate-900 dark:text-white">{count}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            The site runs on a real SQLite database (WAL mode) with hashed passwords, revocable
            sessions and hashed OTPs. Course, enrollment, certificate and enquiry records are durable
            across restarts.
          </p>
        </section>
      )}

      <Modal
        open={Boolean(reviewAction)}
        onClose={() => {
          setReviewAction(null);
          setReviewNotes('');
        }}
        title={reviewAction?.status === 'verified' ? 'Verify document' : 'Reject document'}
        description={
          reviewAction
            ? `${reviewAction.document.typeLabel} · ${reviewAction.document.studentName}`
            : undefined
        }
      >
        {reviewAction && (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-white/5">
              <p className="truncate font-bold text-slate-800 dark:text-slate-100">
                {reviewAction.document.originalName}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {reviewAction.document.enrollmentReference} · {reviewAction.document.courseTitle}
              </p>
            </div>
            <Field
              label={reviewAction.status === 'rejected' ? 'Reason for rejection' : 'Reviewer note (optional)'}
              htmlFor="document-review-notes"
              hint={reviewAction.status === 'rejected'
                ? 'Required. Tell the applicant exactly what to re-upload.'
                : 'Visible to the applicant.'}
            >
              <Textarea
                id="document-review-notes"
                value={reviewNotes}
                onChange={(event) => setReviewNotes(event.target.value)}
                maxLength={500}
                placeholder={reviewAction.status === 'rejected'
                  ? 'e.g. The certificate photo is blurred — upload a clear full-page scan.'
                  : 'e.g. Name and institution match the enrollment.'}
              />
            </Field>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant={reviewAction.status === 'verified' ? 'success' : 'danger'}
                className="flex-1"
                onClick={submitReview}
                disabled={reviewBusy}
              >
                {reviewBusy ? <Spinner /> : reviewAction.status === 'verified' ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                {reviewAction.status === 'verified' ? 'Confirm verification' : 'Confirm rejection'}
              </Button>
              <Button type="button" variant="secondary" className="flex-1" onClick={() => setReviewAction(null)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <AccountModal
        open={accountModal}
        onClose={() => setAccountModal(false)}
        onCreated={() => {
          setAccountModal(false);
          refreshAll();
        }}
      />
      <CourseModal
        open={courseModal}
        onClose={() => setCourseModal(false)}
        onCreated={() => {
          setCourseModal(false);
          refreshAll();
        }}
      />
      <CertificateModal
        open={certificateModal}
        onClose={() => setCertificateModal(false)}
        courses={courseRows}
        onCreated={() => {
          setCertificateModal(false);
          refreshAll();
        }}
      />
    </PortalShell>
  );
}

const EMPTY_ACCOUNT = {
  role: 'student',
  name: '',
  email: '',
  phone: '',
  password: '',
  rollNo: '',
  department: '',
};

function generatePassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
}

function AccountModal({ open, onClose, onCreated }) {
  const { push } = useToast();
  const [form, setForm] = useState(EMPTY_ACCOUNT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const close = () => {
    setForm(EMPTY_ACCOUNT);
    setError(null);
    onClose();
  };

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = await api.post('/api/admin/users', {
        role: form.role,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
        ...(form.role === 'student' ? { rollNo: form.rollNo.trim() } : {}),
        department: form.department.trim() || undefined,
      });
      push(payload.message || 'Account created.', 'success');
      setForm(EMPTY_ACCOUNT);
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Create a campus account"
      description="The new account can use the password, email, mobile number or (for students) roll number to sign in."
      size="lg"
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Role" htmlFor="account-role">
            <Select id="account-role" value={form.role} onChange={update('role')}>
              <option value="student">Student</option>
              <option value="faculty">Faculty</option>
            </Select>
          </Field>
          <Field label="Full name" htmlFor="account-name">
            <Input
              id="account-name"
              value={form.name}
              onChange={update('name')}
              autoComplete="off"
              placeholder="e.g. Ravi Teja"
              required
            />
          </Field>
          <Field label="Campus email" htmlFor="account-email">
            <Input
              id="account-email"
              type="email"
              value={form.email}
              onChange={update('email')}
              autoComplete="off"
              placeholder="name@chardho.com"
              required
            />
          </Field>
          <Field label="Mobile number" htmlFor="account-phone" hint="Optional, but enables mobile sign-in.">
            <Input
              id="account-phone"
              type="tel"
              value={form.phone}
              onChange={update('phone')}
              autoComplete="off"
              placeholder="+91 94926 20142"
            />
          </Field>
          {form.role === 'student' && (
            <Field label="Roll number" htmlFor="account-roll" hint="Used for student sign-in.">
              <Input
                id="account-roll"
                value={form.rollNo}
                onChange={update('rollNo')}
                autoComplete="off"
                placeholder="HDP-2026-141"
                required
              />
            </Field>
          )}
          <Field label="Department / programme" htmlFor="account-department">
            <Input
              id="account-department"
              value={form.department}
              onChange={update('department')}
              autoComplete="off"
              placeholder={form.role === 'faculty' ? 'Full-Stack Engineering' : 'Full-Stack Web Development'}
            />
          </Field>
          <Field
            label="Initial password"
            htmlFor="account-password"
            className="sm:col-span-2"
            hint="At least 8 characters. It is hashed immediately and never shown again."
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="account-password"
                type="text"
                value={form.password}
                onChange={update('password')}
                autoComplete="new-password"
                minLength={8}
                className="font-mono"
                placeholder="Set or generate a password"
                required
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => setForm((current) => ({ ...current, password: generatePassword() }))}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Generate
              </Button>
            </div>
          </Field>
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="submit" className="flex-1" disabled={busy}>
            {busy ? <Spinner /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}
            {busy ? 'Creating…' : 'Create account'}
          </Button>
          <Button type="button" variant="secondary" className="flex-1" onClick={close}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function CourseModal({ open, onClose, onCreated }) {
  const { push } = useToast();
  const [form, setForm] = useState({
    title: '',
    category: 'Development',
    duration: '6 Months',
    instructor: '',
    withPlacements: 29999,
    withoutPlacements: 7999,
    summary: '',
    modules: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = await api.post('/api/admin/courses', {
        title: form.title.trim(),
        category: form.category,
        duration: form.duration,
        instructor: form.instructor.trim(),
        withPlacements: Number(form.withPlacements),
        withoutPlacements: Number(form.withoutPlacements),
        summary: form.summary.trim(),
        modules: form.modules.split('\n').map((line) => line.trim()).filter(Boolean),
        isPublished: true,
      });
      push(payload.message || 'Course added.', 'success');
      setForm({
        title: '',
        category: 'Development',
        duration: '6 Months',
        instructor: '',
        withPlacements: 29999,
        withoutPlacements: 7999,
        summary: '',
        modules: '',
      });
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add a course" description="Publishes immediately to the public catalog." size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title" htmlFor="new-course-title">
            <Input id="new-course-title" value={form.title} onChange={update('title')} placeholder="Generative AI Engineering" required />
          </Field>
          <Field label="Category" htmlFor="new-course-category">
            <Select id="new-course-category" value={form.category} onChange={update('category')}>
              {['Development', 'Data', 'Core CS', 'Marketing', 'Animation', 'Security'].map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </Select>
          </Field>
          <Field label="Duration" htmlFor="new-course-duration">
            <Input id="new-course-duration" value={form.duration} onChange={update('duration')} placeholder="6 Months" required />
          </Field>
          <Field label="Lead mentor" htmlFor="new-course-instructor">
            <Input id="new-course-instructor" value={form.instructor} onChange={update('instructor')} placeholder="T. Divya" required />
          </Field>
          <Field label="Fee · with placements (₹)" htmlFor="new-course-fee-a">
            <Input id="new-course-fee-a" type="number" inputMode="numeric" min="0" value={form.withPlacements} onChange={update('withPlacements')} required />
          </Field>
          <Field label="Fee · without placements (₹)" htmlFor="new-course-fee-b">
            <Input id="new-course-fee-b" type="number" inputMode="numeric" min="0" value={form.withoutPlacements} onChange={update('withoutPlacements')} required />
          </Field>
        </div>
        <Field label="Summary" htmlFor="new-course-summary">
          <Textarea id="new-course-summary" value={form.summary} onChange={update('summary')} placeholder="What students will be able to do at the end." />
        </Field>
        <Field label="Modules" htmlFor="new-course-modules" hint="One module per line. These appear on the course page and in the syllabus PDF.">
          <Textarea id="new-course-modules" value={form.modules} onChange={update('modules')} placeholder={'Foundations of the web\nReact & state patterns\nAPIs and databases'} />
        </Field>
        {error && (
          <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? <Spinner /> : <Plus className="h-4 w-4" aria-hidden="true" />}
          {busy ? 'Publishing…' : 'Publish course'}
        </Button>
      </form>
    </Modal>
  );
}

function CertificateModal({ open, onClose, courses, onCreated }) {
  const { push } = useToast();
  const [form, setForm] = useState({
    studentName: '',
    courseId: '',
    grade: 'A+ (Distinction)',
    studentEmail: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    if (!form.courseId) return setError('Select the completed program.');
    setBusy(true);
    try {
      const payload = await api.post('/api/admin/certificates', {
        studentName: form.studentName.trim(),
        courseId: form.courseId,
        grade: form.grade.trim() || 'A+ (Distinction)',
        studentEmail: form.studentEmail.trim() || undefined,
      });
      push(payload.message || 'Certificate issued.', 'success');
      setForm({ studentName: '', courseId: '', grade: 'A+ (Distinction)', studentEmail: '' });
      onCreated();
      return undefined;
    } catch (err) {
      setError(err.message);
      return undefined;
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Issue a certificate" description="Creates a serial number, a publicly verifiable credential ID and a QR code.">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Student name" htmlFor="cert-student">
            <Input id="cert-student" value={form.studentName} onChange={update('studentName')} placeholder="Anusha Reddy" required />
          </Field>
          <Field label="Program" htmlFor="cert-course">
            <Select id="cert-course" value={form.courseId} onChange={update('courseId')} required>
              <option value="">Select program</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>{course.title}</option>
              ))}
            </Select>
          </Field>
          <Field label="Grade / standing" htmlFor="cert-grade">
            <Input id="cert-grade" value={form.grade} onChange={update('grade')} />
          </Field>
          <Field label="Student email (optional)" htmlFor="cert-email" hint="Links the credential to a student portal account.">
            <Input id="cert-email" type="email" value={form.studentEmail} onChange={update('studentEmail')} placeholder="anusha.reddy@chardho.com" />
          </Field>
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? <Spinner /> : <BadgeCheck className="h-4 w-4" aria-hidden="true" />}
          {busy ? 'Issuing…' : 'Issue credential'}
        </Button>
      </form>
    </Modal>
  );
}

export default function AdminPortal() {
  const { user, ready } = useAuth();
  if (!ready) {
    return (
      <div className="container-page flex min-h-[45vh] items-center justify-center">
        <Spinner className="h-6 w-6 text-brand-600 dark:text-accent-400" />
        <span className="sr-only">Restoring your campus session…</span>
      </div>
    );
  }
  if (ready && !user) {
    return (
      <PortalLogin
        role="admin"
        title="Full control of the Hindupur campus."
        subtitle="Administrator sign-in requires the campus password or OTP plus the director’s office PIN."
        icon={ShieldCheck}
        bullets={['Enrollment verification queue', 'Catalog & certificate control', 'Live revenue and database health']}
        demo={{ identifier: 'admin@chardho.com', password: 'admin123', pin: '5152' }}
        allowOtp
      />
    );
  }
  if (user && user.role !== 'admin') {
    return (
      <div className="container-page py-16 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          You are signed in as {user.role}. Administrative tools are restricted to admin accounts.
        </p>
        <Button to={`/portal/${user.role}/dashboard`} className="mt-4" size="sm">
          Go to your portal
        </Button>
      </div>
    );
  }
  return user ? <AdminDashboard user={user} /> : null;
}
