import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  FileText,
  Mail,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { POLICY_LINKS, POLICY_UPDATED, POLICY_VERSION } from '../lib/policies';
import { Button } from '../components/ui';

const CONTENT = {
  terms: {
    eyebrow: 'Legal · Admissions',
    title: 'Terms & Conditions',
    summary:
      'The rules that apply when you use this website, reserve a seat or enrol in a Chardho Aspire Institute program at our Hindupur campus.',
    intro:
      'Chardho Aspire Institute is the training division of Chardho LLP. These terms are written in plain English so students and families know what to expect from us — and what we expect from you.',
    sections: [
      {
        id: 'who-we-are',
        title: '1. Who we are',
        paragraphs: [
          'Chardho Aspire Institute (“the Institute”, “we”, “us”) is operated by Chardho LLP at Lakshmi Nagar, Muddireddypalli, Hindupur, Sri Sathya Sai district, Andhra Pradesh 515201. The Institute provides classroom and laboratory training in software engineering, data, security, cloud, design and marketing.',
          'These terms govern your use of this website and the admission, enrollment and student relationship between you and the Institute. They should be read together with the Fee & Refund Policy and the Privacy & Security notice.',
        ],
      },
      {
        id: 'acceptance',
        title: '2. Accepting these terms',
        paragraphs: [
          'By using this website, submitting an enquiry, completing the course-guidance quiz, reserving a seat or paying a fee, you confirm that you have read and accept these terms and the policies linked on this page.',
          'If you are under 18, a parent or legal guardian must accept these terms and the Privacy & Security notice on your behalf, and remains responsible for fees and conduct until you turn 18.',
        ],
      },
      {
        id: 'programs',
        title: '3. Programs, batches and schedule',
        paragraphs: [
          'Programs run for approximately six months and combine classroom sessions, supervised laboratory work, assessments and a capstone project. Batch timings (morning or evening) and start dates are confirmed by the admissions desk at counselling.',
          'Labs are capped at 20 workstations per batch. We may combine, reschedule or move a batch when enrolment is low, a mentor is unavailable or a public holiday or emergency requires it; where possible we give advance notice and offer an alternative batch.',
          'Programs are delivered in person at the Hindupur campus. They are not online courses, although some revision material and faculty notes may be shared through the student portal.',
        ],
      },
      {
        id: 'admission',
        title: '4. Admission and seat reservation',
        paragraphs: [
          'Submitting the online reservation form records a request to join a program and the fee track you selected. It is not a confirmed admission.',
          'Admission is confirmed only after the admissions desk verifies your details, you accept these terms, and the applicable fee is paid or an approved instalment plan is in place. Seats are held for seven calendar days from reservation unless the desk agrees otherwise in writing.',
          'We may decline or cancel an admission where information supplied is false or incomplete, where fees are not paid, or where admitting the applicant would breach campus safety or capacity limits. Fees paid for a declined admission are refunded under the Fee & Refund Policy.',
          'Students must provide a valid government photo ID, proof of age and the highest qualification certificate at the time of joining. Original documents may be inspected.',
        ],
      },
      {
        id: 'fees',
        title: '5. Fees and payments',
        paragraphs: [
          'Program fees, fee tracks, instalments, scholarships, cancellation and refund rules are set out in the Fee & Refund Policy, which forms part of these terms.',
          'This website does not collect card numbers or process online payments. Fees are paid at the campus or through an approved bank/UPI transfer after counselling, and a receipt is issued for every payment.',
        ],
      },
      {
        id: 'attendance',
        title: '6. Attendance and assessments',
        paragraphs: [
          'Learning happens in the lab. Students are expected to attend at least 75% of scheduled sessions, complete weekly assignments and submit a capstone project.',
          'Assessments may include practical labs, quizzes, project reviews and viva-style discussions. A certificate is issued only when attendance, assessments and the capstone meet the program standard.',
          'Repeated absence without explanation, plagiarism or copying in assessments, or disruptive conduct may lead to a written warning, a repeat of the module or, in serious cases, withdrawal from the program.',
        ],
      },
      {
        id: 'certificates',
        title: '7. Certificates and public verification',
        paragraphs: [
          'On successful completion, the Institute issues a certificate carrying a unique Chardho credential ID. Certificates are issued by Chardho LLP and can be verified by anyone through the public verification page.',
          'A certificate confirms completion of the Institute’s program. It is not a university degree, a government licence, or a guarantee of employment or credit transfer. Recognition by an employer or another institution is at that party’s discretion.',
          'We may correct, suspend or revoke a credential if it was issued in error, obtained by misrepresentation, or is being misused. Revoked credentials stop verifying immediately.',
        ],
      },
      {
        id: 'placements',
        title: '8. Placement support',
        paragraphs: [
          'The “With Placements” track includes recruiter drives, mock interviews, resume reviews and coordination with hiring partners. The “Without Placements” track includes the same training and certification but not the placement programme.',
          'Placement support is a service, not a guarantee of a job, salary, interview or offer. Hiring decisions rest entirely with partner companies.',
          'To stay eligible for placement support, a student must maintain attendance, complete assessments and capstone work, share accurate marks and documents, and attend scheduled drives and interviews.',
        ],
      },
      {
        id: 'conduct',
        title: '9. Student conduct and intellectual property',
        paragraphs: [
          'Students must treat mentors, staff and other students with respect. Harassment, discrimination, violence, substance misuse, damage to lab equipment or unauthorised access to systems will lead to immediate disciplinary action, including withdrawal.',
          'Course notes, recordings, worksheets, slide decks and code examples are licensed to you for your personal learning only. You may not record classes, resell, republish or share them publicly without written permission.',
          'You retain ownership of your own project work. By submitting a capstone, you grant the Institute a non-exclusive licence to showcase it for teaching and promotion (for example, in a student portfolio or recruitment day) unless you ask us in writing not to.',
        ],
      },
      {
        id: 'withdrawal',
        title: '10. Cancellation and withdrawal',
        paragraphs: [
          'You may withdraw from a program by writing to admissions@chardho.com or visiting the campus desk. Refunds, transfers and deductions are governed by the Fee & Refund Policy.',
          'If the Institute cancels a program and cannot offer a suitable alternative, fees paid are refunded in full.',
        ],
      },
      {
        id: 'liability',
        title: '11. Liability',
        paragraphs: [
          'We will deliver training with reasonable skill and care. To the extent permitted by law, the Institute’s total liability arising from the training relationship is limited to the fees you have paid for the affected program.',
          'We are not responsible for indirect or consequential losses such as lost opportunities, expected salary or third-party decisions. Nothing in these terms excludes rights you have under applicable consumer law.',
          'Personal belongings brought to campus are your responsibility. Students should not leave valuables in labs.',
        ],
      },
      {
        id: 'privacy',
        title: '12. Privacy and security',
        paragraphs: [
          'We collect only the information needed to advise and enrol students, run the campus, issue certificates and meet legal obligations. How that data is stored, protected, shared and deleted is described in the Privacy & Security notice.',
          'Do not share your portal password or OTP with anyone. The Institute will never ask for your password, OTP or full card details by phone, WhatsApp or email.',
        ],
      },
      {
        id: 'changes',
        title: '13. Changes to these terms',
        paragraphs: [
          'We may update these terms when laws, programs or campus operations change. The current version and date are shown at the top of this page, and every consent records the version accepted.',
          'Material changes apply prospectively. They do not change the fee you already agreed for a program, unless you choose to switch programs or batches.',
        ],
      },
      {
        id: 'grievance',
        title: '14. Governing law and grievances',
        paragraphs: [
          'These terms are governed by the laws of India. Courts at Anantapur/Sri Sathya Sai district, Andhra Pradesh have jurisdiction over disputes, subject to any consumer forum rights.',
          'If something goes wrong, contact the admissions desk first. We aim to acknowledge complaints within three working days and resolve them within seven working days.',
        ],
      },
      {
        id: 'contact',
        title: '15. Contact',
        paragraphs: [
          'Admissions & Grievance Desk, Chardho Aspire Institute, Lakshmi Nagar, Muddireddypalli, Hindupur, AP 515201.',
          'Phone/WhatsApp: +91 94926 20142 · Email: admissions@chardho.com · Hours: Monday to Saturday, 9:00 AM – 7:00 PM.',
        ],
      },
    ],
  },
  'fee-policy': {
    eyebrow: 'Legal · Fees',
    title: 'Fee & Refund Policy',
    summary:
      'How the two fee tracks work, what is included, when fees are due, and exactly how refunds, transfers and scholarships are handled at the Hindupur campus.',
    intro:
      'We publish fees openly so families can plan. This policy applies to every program in the catalog and forms part of the Terms & Conditions.',
    sections: [
      {
        id: 'tracks',
        title: '1. Two fee tracks',
        paragraphs: [
          'Every program has two published fees:',
        ],
        bullets: [
          'With Placements — the full program plus recruiter drives, mock interviews, resume clinics and placement coordination.',
          'Without Placements — the full syllabus, lab access, study material, assessments and verified certificate, without the placement programme.',
        ],
        after: [
          'Both tracks are taught together in the same batch by the same mentors. Choosing the Without-Placements track never reduces teaching quality or certificate eligibility.',
        ],
      },
      {
        id: 'current-fees',
        title: '2. Current fees',
        paragraphs: [
          'The catalog and course detail pages always show the current fee for each program. At the time of publishing this policy:',
        ],
        table: {
          headers: ['Program', 'With Placements', 'Without Placements'],
          rows: [
            ['Most six-month programs (12 of 13)', '₹29,999', '₹7,999'],
            ['Animation & VFX (studio specialist)', '₹1,29,999', '₹99,999'],
          ],
        },
        after: [
          'Fees are in Indian Rupees and include applicable taxes. Where a scholarship or offer applies, the reduced amount is recorded on your receipt and in the enrollment record.',
        ],
      },
      {
        id: 'included',
        title: '3. What the fee includes — and excludes',
        paragraphs: ['Included in both tracks:'],
        bullets: [
          'All scheduled classroom and laboratory sessions for the program',
          'Study material, worksheets and access to faculty notes in the student portal',
          'Internal assessments, project reviews and the capstone evaluation',
          'The Chardho completion certificate and public credential listing',
        ],
        after: ['Not included:'],
        bullets2: [
          'Hostel, food, travel and daily living costs',
          'External certification exams, university or board fees',
          'Personal hardware, paid software subscriptions or third-party tools beyond campus licensing',
          'Optional add-on workshops announced separately',
        ],
      },
      {
        id: 'reservation',
        title: '4. Seat reservation and fee confirmation',
        paragraphs: [
          'Reserving a seat online is free and does not take a payment. The admissions desk calls you, confirms the batch and fee track, and explains the payment schedule.',
          'A reserved seat is held for seven calendar days. If fees or an approved instalment plan are not in place by then, the seat may be released to the waiting list.',
        ],
      },
      {
        id: 'payment',
        title: '5. Payment schedule and methods',
        paragraphs: [
          'Accepted methods: campus UPI/QR, debit or credit card at the campus terminal, bank transfer, or an approved bank EMI arrangement. We do not collect card numbers on this website.',
          'Standard schedule: at least 50% of the fee before the batch starts, and the balance within 30 days of the batch start date. Students on an approved instalment plan receive the dates in writing.',
          'Every payment receives a numbered receipt. Keep receipts for your records and for any scholarship or employer reimbursement. A ₹500 late fee applies when an instalment is more than seven days overdue, and access may be paused until it is cleared.',
        ],
      },
      {
        id: 'refunds',
        title: '6. Cancellation and refunds',
        paragraphs: [
          'Refund requests must be made in writing to admissions@chardho.com or at the campus desk. The date of the written request determines the tier:',
        ],
        table: {
          headers: ['When you withdraw', 'Refund of fees paid'],
          rows: [
            ['Before the batch starts', '100% minus a ₹1,000 administrative fee'],
            ['Within the first 7 days of the batch', '75%'],
            ['Days 8 to 30 of the batch', '50%'],
            ['After 30 days, or after 25% of sessions', 'No refund'],
            ['After a certificate is issued', 'No refund'],
            ['Institute cancels and no alternative is offered', '100%'],
          ],
        },
        after: [
          'Approved refunds are returned to the original payer through the original method (bank/UPI/card) within 10–14 working days of approval, or as required by the payment provider. Cash refunds are not issued.',
          'Books, kits or hardware already handed over must be returned in usable condition or their cost is deducted. Scholarship amounts are adjusted before calculating a refund.',
        ],
      },
      {
        id: 'transfers',
        title: '7. Batch transfers and program switches',
        paragraphs: [
          'One batch transfer (for example morning to evening) is free if requested before the batch starts. After the batch starts, a ₹1,000 administrative fee applies, subject to seat availability.',
          'A program switch within the first seven days is allowed where the student meets prerequisites. You pay any fee difference; where the new program is cheaper, the difference is refunded under the refund tiers above.',
        ],
      },
      {
        id: 'scholarships',
        title: '8. Scholarships and concessions',
        paragraphs: [
          'A limited number of merit and need-based concessions of up to 20% are available each intake. Applications are reviewed by the campus committee using marks, an interview and household circumstances.',
          'Scholarships cannot be combined with other offers, are tied to the named student and program, and may be withdrawn if attendance or conduct conditions are not met. The concession is applied before any refund calculation.',
        ],
      },
      {
        id: 'offers',
        title: '9. Offers and fee changes',
        paragraphs: [
          'Promotional offers apply only to the intake and dates stated, and are not retroactive. Announced fee changes apply to new admissions; students already enrolled keep the fee recorded at admission for that program.',
        ],
      },
      {
        id: 'disputes',
        title: '10. Payment disputes and chargebacks',
        paragraphs: [
          'If you believe a payment is wrong, contact the desk first — most issues are a receipt or reference mismatch and are resolved the same day. Raising a chargeback without contacting us may pause access while the bank investigates.',
          'Fees are non-transferable to another person.',
        ],
      },
      {
        id: 'grievance',
        title: '11. Fee grievances',
        paragraphs: [
          'Write to admissions@chardho.com with your enrollment reference and receipt number, or call +91 94926 20142. We acknowledge fee complaints within three working days and aim to resolve them within seven.',
        ],
      },
    ],
  },
  privacy: {
    eyebrow: 'Legal · Trust',
    title: 'Privacy & Security',
    summary:
      'What the campus collects, why it is needed, the technical controls that protect it, how long it is kept, and the rights you can exercise.',
    intro:
      'This notice covers this website, the student/faculty/admin portals, the course-guidance assistant and admissions records at the Hindupur campus. We collect the minimum needed to advise, teach and certify students.',
    sections: [
      {
        id: 'collect',
        title: '1. What we collect',
        bullets: [
          'Contact details you submit — name, phone, email, course of interest and message on enquiry, enrollment, guidance and callback forms.',
          'Admission and student records — roll number, department, batch, fee track, payment preference, instalment status, attendance, assessment and certificate records.',
          'Guidance answers — the five fit-check answers, the recommended program and the match score, so an advisor can continue the conversation.',
          'Questions you type or dictate into the course guide. They are used to generate an answer and are not saved unless you submit a callback plan.',
          'Portal account data — hashed password, session records, OTP issue/expiry metadata and account status.',
          'Technical logs — IP address, browser user-agent, request path and response time for security, rate limiting and troubleshooting.',
        ],
      },
      {
        id: 'why',
        title: '2. Why we use it',
        bullets: [
          'To respond to enquiries, run the fit check and arrange counselling or a campus visit.',
          'To confirm admissions, collect fees, issue receipts and maintain student records.',
          'To teach, assess, publish faculty notes, issue certificates and operate public credential verification.',
          'To protect the campus systems — detecting abuse, rate-limiting requests and investigating security incidents.',
          'To meet accounting, tax and legal obligations.',
        ],
      },
      {
        id: 'consent',
        title: '3. Consent and age',
        paragraphs: [
          'Enquiry, enrollment and guidance forms ask for explicit consent, and the version of the policies you accepted is stored with a timestamp. You can withdraw consent at any time, although we may still need to keep records required for fees, certificates or law.',
          'Applicants under 18 need a parent or guardian to accept the policies. We do not knowingly collect data from children under 13; contact us if you believe a child has submitted information.',
        ],
      },
      {
        id: 'payments',
        title: '4. Payments',
        paragraphs: [
          'This website does not process card payments and never stores card numbers, CVV codes or UPI PINs. Fees are collected at the campus terminal or through an approved bank/UPI transfer after counselling; the payment provider handles the transaction.',
          'The fee preference you select online (UPI, card, bank/EMI) is stored only as a preference so the desk can prepare your receipt.',
        ],
      },
      {
        id: 'security',
        title: '5. How we protect data',
        bullets: [
          'Passwords are stored only as bcrypt hashes; the plain password is never written to the database or returned by the API.',
          'Portal sessions use signed JWTs tied to revocable server-side session rows, with a 12-hour expiry. Logout and account deactivation revoke access immediately.',
          'Login OTPs are stored as HMAC hashes, expire in 10 minutes and are consumed on use.',
          'Role-based access control separates student, faculty and admin data; students can read only their own records and mentors only their own notes.',
          'All database access uses prepared statements with Zod validation on every write.',
          'Rate limits protect the API, login and public forms; authenticated API responses are marked no-store so shared proxies cannot cache them.',
          'A restrictive Content-Security-Policy limits scripts, styles and images to this origin and Google Fonts, and blocks plugins and cross-origin form posts. No-referrer, nosniff and a permissions policy (camera and geolocation off, microphone allowed only for this site\'s user-initiated voice input) are sent with every response. Production deployments serve the site over HTTPS.',
          'Every policy acceptance is written server-side with a timestamp and the policy version you saw; the browser cannot choose or backdate those values.',
          'Database files and the development JWT secret sit outside version control with restricted filesystem permissions; backups stay on campus-controlled storage.',
        ],
      },
      {
        id: 'retention',
        title: '6. How long we keep it',
        table: {
          headers: ['Record', 'Retention'],
          rows: [
            ['Enquiries and guidance leads', '24 months from last contact, unless you enrol'],
            ['Enrollment, fee and attendance records', '7 years after the program ends (financial and certification needs)'],
            ['Certificate and verification records', 'Permanent while the credential must remain verifiable; revoked records are kept as revoked'],
            ['Active sessions', '12 hours, then expired; revoked sessions are retained for audit'],
            ['OTP codes', '10 minutes, then unusable; expired rows are purged'],
            ['Technical request logs', 'Up to 30 days'],
          ],
        },
      },
      {
        id: 'sharing',
        title: '7. Sharing and disclosure',
        paragraphs: [
          'We do not sell personal data. We share it only with:',
        ],
        bullets: [
          'Hiring partners — but only the information a student chooses to include in a resume or share for a drive; public certificate verification exposes name, program, issue date and standing only.',
          'Service providers who help run payments, messaging or hosting, under confidentiality obligations.',
          'Authorities or advisers where required by law, a court order or to protect someone’s safety.',
        ],
      },
      {
        id: 'cookies',
        title: '8. Cookies and browser storage',
        bullets: [
          'sessionStorage keeps the portal Bearer token for the current tab; it clears when the tab closes or you sign out.',
          'localStorage remembers your light/dark theme choice.',
          'No advertising, profiling or third-party analytics cookies are used on this site.',
          'Pages load fonts from Google Fonts; that request shares your IP address with Google. Host the fonts locally if that is not acceptable for your environment.',
        ],
      },
      {
        id: 'voice',
        title: '9. Voice assistance',
        paragraphs: [
          'The course guide can listen to a question and read replies aloud using your browser’s built-in speech recognition and speech synthesis. Voice is optional: text input, the fit check and every form continue to work with the microphone denied.',
          'The guide may open automatically on the home page with a “Start voice” button, but the microphone opens only when you tap a microphone button. The browser stops listening when you tap Stop, send a question or close the guide. Your browser sends the audio to its own speech-recognition service (for example Google, Apple or Microsoft) under that provider’s terms; Chardho does not receive, record or store the audio.',
          'When the browser returns a transcript, it appears in the chat box and is sent as a normal text question to our API. Spoken replies are generated on your device from the text we return — no audio recording is made. Enquiry, enrollment and guidance callback forms never use the microphone; submitting one still requires the consent described above.',
        ],
      },
      {
        id: 'rights',
        title: '10. Your rights',
        paragraphs: [
          'You can ask for a copy of your data, correct inaccurate details, withdraw consent, or request deletion of enquiry and guidance records. Write to admissions@chardho.com from the phone/email on your record; we may ask for proof of identity.',
          'Some records cannot be deleted immediately — for example fee receipts required for tax, or certificate records needed to keep a credential verifiable. We will explain what is retained and why, and aim to respond within 30 days (or sooner where law requires).',
        ],
      },
      {
        id: 'incidents',
        title: '11. Security incidents',
        paragraphs: [
          'If we become aware of a breach affecting personal data, we contain it, assess the risk and notify affected students and the relevant authorities where required. We keep an internal incident record and fix the root cause.',
          'Report a suspected vulnerability to admissions@chardho.com with steps to reproduce. Please do not access other students’ data, run disruptive tests or test against the live database; we will acknowledge good-faith reports within three working days.',
        ],
      },
      {
        id: 'changes',
        title: '12. Changes to this notice',
        paragraphs: [
          'We update this notice when our systems or the law change. The version and date at the top of this page identify the current text, and new consents record that version. Material changes are announced on the campus noticeboard and by email or phone where we hold your details.',
        ],
      },
      {
        id: 'contact',
        title: '13. Contact',
        paragraphs: [
          'Privacy & Grievance Desk, Chardho Aspire Institute, Lakshmi Nagar, Muddireddypalli, Hindupur, AP 515201. Phone/WhatsApp +91 94926 20142 · admissions@chardho.com · Monday to Saturday, 9:00 AM – 7:00 PM.',
        ],
      },
    ],
  },
};

function Section({ section }) {
  return (
    <article id={section.id} className="card scroll-mt-28 space-y-3 p-5 sm:p-6">
      <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-white">{section.title}</h2>
      {section.paragraphs?.map((paragraph) => (
        <p key={paragraph} className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {paragraph}
        </p>
      ))}
      {section.bullets && (
        <ul className="space-y-2">
          {section.bullets.map((item) => (
            <li key={item} className="flex gap-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
              {item}
            </li>
          ))}
        </ul>
      )}
      {section.after?.map((paragraph) => (
        <p key={paragraph} className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {paragraph}
        </p>
      ))}
      {section.bullets2 && (
        <ul className="space-y-2">
          {section.bullets2.map((item) => (
            <li key={item} className="flex gap-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
              {item}
            </li>
          ))}
        </ul>
      )}
      {section.table && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
          <table className="w-full min-w-[380px] text-left text-[11px]">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 dark:bg-white/5 dark:text-slate-400">
              <tr>
                {section.table.headers.map((header) => (
                  <th key={header} className="px-3 py-2 font-extrabold">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {section.table.rows.map((row) => (
                <tr key={row.join('|')}>
                  {row.map((cell) => (
                    <td key={cell} className="px-3 py-2 font-medium text-slate-700 dark:text-slate-300">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}

export default function LegalPage({ slug }) {
  const doc = CONTENT[slug];

  if (!doc) {
    return (
      <div className="container-page py-16 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">That policy page is not available.</p>
        <Button to="/terms" className="mt-4" size="sm">Read the terms</Button>
      </div>
    );
  }

  const others = POLICY_LINKS.filter((policy) => policy.slug !== slug);

  return (
    <div className="container-page space-y-8 py-8 sm:py-12">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition hover:text-brand-600 dark:text-slate-400 dark:hover:text-accent-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to the campus site
      </Link>

      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-ink-900 via-brand-900 to-ink-900 p-6 text-white shadow-xl sm:p-9">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-40"
          style={{
            background:
              'radial-gradient(50% 70% at 85% 10%, rgba(34,211,238,0.35), transparent 60%), radial-gradient(40% 60% at 5% 95%, rgba(245,158,11,0.2), transparent 60%)',
          }}
        />
        <div className="relative max-w-3xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-accent-300 ring-1 ring-white/15">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            {doc.eyebrow}
          </span>
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{doc.title}</h1>
          <p className="text-sm leading-relaxed text-slate-200">{doc.summary}</p>
          <div className="flex flex-wrap gap-2 pt-1 text-[10px] font-bold uppercase tracking-wider">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1">
              <CalendarDays className="h-3 w-3" aria-hidden="true" />
              Updated {POLICY_UPDATED}
            </span>
            <span className="rounded-full bg-white/10 px-2.5 py-1">Version {POLICY_VERSION}</span>
            <span className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-emerald-300">Plain-English policy</span>
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="space-y-4 lg:col-span-4">
          <nav className="card sticky top-28 hidden space-y-1 p-4 lg:block" aria-label="On this page">
            <p className="px-2 pb-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate-400">On this page</p>
            {doc.sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="block rounded-lg px-2 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-brand-700 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-accent-300"
              >
                {section.title}
              </a>
            ))}
          </nav>

          <div className="card space-y-3 p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate-400">Campus desk</p>
            <a href="tel:+919492620142" className="flex items-center gap-2 text-xs font-bold text-slate-800 transition hover:text-brand-600 dark:text-slate-200 dark:hover:text-accent-400">
              <Phone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              +91 94926 20142
            </a>
            <a href="mailto:admissions@chardho.com" className="flex items-center gap-2 text-xs font-bold text-slate-800 transition hover:text-brand-600 dark:text-slate-200 dark:hover:text-accent-400">
              <Mail className="h-3.5 w-3.5 text-gold-500" aria-hidden="true" />
              admissions@chardho.com
            </a>
            <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
              Monday to Saturday, 9 AM – 7 PM. Complaints are acknowledged within three working days.
            </p>
            <Button to="/contact" variant="secondary" size="sm" className="w-full">
              Contact the desk
            </Button>
          </div>

          <div className="card space-y-2 p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate-400">Other policies</p>
            {others.map((policy) => (
              <Link
                key={policy.slug}
                to={policy.href}
                className="flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 hover:text-brand-700 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-accent-300"
              >
                {policy.title}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </aside>

        <div className="space-y-4 lg:col-span-8">
          <div className="rounded-2xl border border-brand-500/20 bg-brand-50/60 p-4 text-xs leading-relaxed text-slate-700 dark:border-brand-500/25 dark:bg-brand-500/10 dark:text-slate-300">
            {doc.intro}
          </div>

          <details className="card p-4 lg:hidden">
            <summary className="cursor-pointer text-xs font-extrabold text-slate-900 dark:text-white">Jump to a section</summary>
            <div className="mt-3 grid gap-1">
              {doc.sections.map((section) => (
                <a key={section.id} href={`#${section.id}`} className="rounded-lg px-2 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {section.title}
                </a>
              ))}
            </div>
          </details>

          {doc.sections.map((section) => (
            <Section key={section.id} section={section} />
          ))}

          <div className="card space-y-3 p-5">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-brand-600 dark:text-accent-400" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Questions about this policy?</h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Ask at the campus desk or write to us. If your concern is about fees, include your enrollment
              reference; for credentials, include the credential ID.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button href="tel:+919492620142" size="sm">
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                Call the campus
              </Button>
              <Button to="/contact" variant="secondary" size="sm">
                Send a written request
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
