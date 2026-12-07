import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import GuidanceAssistant from './GuidanceAssistant';

const pageMeta = {
  '/': [
    'Chardho Aspire Institute | Hindupur Career & Tech Academy',
    'Career-focused Full-Stack, AI, Data Analytics, Cyber Security, Cloud and Design programs in Hindupur — placement drives, verified digital certificates and transparent fees.',
  ],
  '/courses': [
    'Courses & Fees | Chardho Aspire Institute',
    'Compare 13 career programs with dual fee tracks, module lists and downloadable syllabi at the Hindupur campus.',
  ],
  '/guidance': [
    'Which Course Is Best for You? | Chardho Career Guidance',
    'Answer five quick questions and get a personalised course recommendation based on 2026 hiring demand, your background and budget.',
  ],
  '/terms': [
    'Terms & Conditions | Chardho Aspire Institute',
    'The rules for using the Chardho website, reserving a seat, enrolling, assessments, certificates and placement support at the Hindupur campus.',
  ],
  '/fee-policy': [
    'Fee & Refund Policy | Chardho Aspire Institute',
    'Published fees, dual fee tracks, instalment schedules, scholarships, batch transfers and the refund tiers at the Hindupur campus.',
  ],
  '/privacy': [
    'Privacy & Security | Chardho Aspire Institute',
    'What data the campus collects, the controls that protect it, retention periods, sharing rules and the rights students can exercise.',
  ],
  '/faculty': [
    'Faculty Directory | Chardho Aspire Institute',
    'Meet the practising engineers and mentors who teach in the Hindupur labs.',
  ],
  '/verify': [
    'Verify a Certificate | Chardho Aspire Institute',
    'Check any Chardho credential ID against the live public certificate registry.',
  ],
  '/timetable': [
    'Weekly Class Timetable | Chardho Aspire Institute',
    'Morning and evening batch timings for every Chardho program, with weekdays, class times and lab rooms at the Hindupur campus.',
  ],
  '/documents': [
    'Qualification & Document Verification | Chardho Aspire Institute',
    'Upload a government photo ID and highest qualification certificate, then track admissions verification online.',
  ],
  '/contact': [
    'Contact & Campus Visit | Chardho Aspire Institute',
    'Talk to the Hindupur admissions desk, book a free lab demo or request a counselling call.',
  ],
  '/portals': [
    'Student, Faculty & Admin Portals | Chardho Aspire Institute',
    'Secure sign-in for the Chardho campus portals.',
  ],
};

function RouteEffects() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const match = pageMeta[pathname];
    if (match) {
      document.title = match[0];
      const description = document.querySelector('meta[name="description"]');
      if (description) description.setAttribute('content', match[1]);
    }
  }, [pathname]);
  return null;
}

export default function Layout() {
  return (
    <div className="flex min-h-full flex-col">
      <RouteEffects />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <GuidanceAssistant />
    </div>
  );
}
