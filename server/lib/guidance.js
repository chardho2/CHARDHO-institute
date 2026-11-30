/**
 * Course guidance engine.
 *
 * Pure functions that turn a short student profile into ranked program
 * recommendations, and answer common questions automatically. The public API
 * and the site's guidance assistant both use this file, so the advice a
 * student sees is always derived from the live catalog.
 */

export const PROFILE_OPTIONS = Object.freeze({
  interest: {
    software: 'Building apps and websites',
    'data-ai': 'Data, analytics and AI',
    security: 'Cyber security and ethical hacking',
    cloud: 'Cloud and DevOps',
    design: 'Design, UI/UX and animation',
    marketing: 'Digital marketing and content',
  },
  background: {
    school: 'School / pre-degree student',
    graduate: 'Recent graduate',
    working: 'Working professional',
    'non-tech': 'Switching from a non-tech job',
  },
  maths: {
    strong: 'Confident with maths and logic',
    average: 'Comfortable, with some practice',
    weak: 'Prefer creative, non-maths work',
  },
  goal: {
    'first-job': 'Land my first tech job',
    switch: 'Switch careers quickly',
    salary: 'Maximise salary growth',
    freelance: 'Freelance and build a portfolio',
    upskill: 'Upskill alongside studies/job',
  },
  budget: {
    value: 'Keep it under ₹10,000 (without placements)',
    standard: 'Around ₹30,000 for the placement track',
    premium: 'Premium budget for a specialist program',
    flexible: 'Flexible if the outcome is strong',
  },
});

export const MARKET_TRENDS = Object.freeze([
  {
    skill: 'Data & AI',
    demand: 'Very high',
    note: 'Analysts who can clean data, build dashboards and apply AI tools are the fastest-growing hire in AP and Bengaluru.',
  },
  {
    skill: 'Full-stack engineering',
    demand: 'Very high',
    note: 'React + Node continues to have the largest volume of entry-level openings and freelance work.',
  },
  {
    skill: 'Cyber security',
    demand: 'High',
    note: 'SOC analyst and VAPT roles are expanding as banks, hospitals and SaaS firms harden their systems.',
  },
  {
    skill: 'Cloud & DevOps',
    demand: 'High',
    note: 'AWS/Azure administration and CI/CD skills command a premium even at 1–2 years of experience.',
  },
]);

const DEFAULT_META = {
  tags: ['software'],
  demand: 72,
  roles: ['Junior Software Engineer', 'Application Support Engineer'],
  salaryBand: '₹3.0–5.5 LPA',
  trend: 'Steady demand for graduates who can ship working software and communicate clearly.',
};

const COURSE_META = {
  'fs-web': {
    tags: ['software', 'web'],
    demand: 96,
    roles: ['Full-Stack Developer', 'Frontend Engineer', 'Backend Engineer'],
    salaryBand: '₹4.5–8 LPA',
    trend: 'Full-stack is still the highest-volume entry-level tech role across Bengaluru and Hyderabad.',
  },
  'data-analytics': {
    tags: ['data-ai', 'analytics'],
    demand: 97,
    roles: ['Data Analyst', 'BI Analyst', 'MIS / Reporting Analyst'],
    salaryBand: '₹4.0–7 LPA',
    trend: 'Data + AI tooling is the fastest-growing skill cluster in 2026 hiring; dashboards and SQL remain interview staples.',
  },
  'cyber-security': {
    tags: ['security'],
    demand: 94,
    roles: ['SOC Analyst', 'VAPT Analyst', 'Security Associate'],
    salaryBand: '₹4.5–9 LPA',
    trend: 'Security spending keeps rising across banks, hospitals and SaaS companies; hands-on lab evidence matters more than certificates.',
  },
  'cloud-computing': {
    tags: ['cloud', 'software'],
    demand: 93,
    roles: ['Cloud Support Engineer', 'DevOps Engineer', 'Platform Associate'],
    salaryBand: '₹5–10 LPA',
    trend: 'AWS/Azure and CI/CD skills carry a salary premium even at one to two years of experience.',
  },
  'modern-web-design': {
    tags: ['design', 'web'],
    demand: 87,
    roles: ['UI/UX Designer', 'Web Designer', 'Product Design Associate'],
    salaryBand: '₹3.5–7 LPA',
    trend: 'Design systems and Figma fluency are in demand across product teams; a strong portfolio beats marks.',
  },
  'digital-marketing': {
    tags: ['marketing'],
    demand: 88,
    roles: ['Performance Marketer', 'Content Strategist', 'Social Media Executive'],
    salaryBand: '₹3.0–6 LPA',
    trend: 'Performance marketing and short-form content skills are hiring strongly across D2C and local businesses.',
  },
  'animation-vfx': {
    tags: ['design', 'animation'],
    demand: 77,
    roles: ['Motion Designer', 'VFX Artist', '3D Generalist'],
    salaryBand: '₹3.0–6.5 LPA',
    trend: 'Animation work is portfolio-led and increasingly remote; the specialist fee reflects studio-grade software and rigs.',
  },
  'sap-programming': {
    tags: ['enterprise', 'software'],
    demand: 85,
    roles: ['SAP ABAP Consultant', 'ERP Support Analyst'],
    salaryBand: '₹4.0–9 LPA',
    trend: 'Enterprise ERP roles are stable and pay well, especially for graduates open to Hyderabad or Pune relocation.',
  },
  'android-app': {
    tags: ['mobile', 'software'],
    demand: 82,
    roles: ['Android Developer', 'Mobile App Developer'],
    salaryBand: '₹4.0–8 LPA',
    trend: 'Kotlin and Jetpack Compose roles continue to grow in product companies and app studios.',
  },
  'software-testing': {
    tags: ['testing', 'software'],
    demand: 80,
    roles: ['QA Engineer', 'Automation Tester'],
    salaryBand: '₹3.5–6.5 LPA',
    trend: 'Automation-first QA is the easiest bridge into tech for non-CS graduates; Selenium/Playwright skills are interview favourites.',
  },
  'programming-software': {
    tags: ['core-cs', 'software'],
    demand: 74,
    roles: ['Software Trainee', 'Junior Developer'],
    salaryBand: '₹3.0–5 LPA',
    trend: 'A fundamentals-first route for school leavers and non-CS graduates before specialising.',
  },
  'core-java': {
    tags: ['core-cs', 'software'],
    demand: 73,
    roles: ['Java Developer', 'Backend Trainee'],
    salaryBand: '₹3.5–6 LPA',
    trend: 'Java remains the backbone of banking and services hiring in India.',
  },
  'data-structures-algorithms': {
    tags: ['core-cs'],
    demand: 84,
    roles: ['Product Company SDE (after a degree)', 'Interview-ready Developer'],
    salaryBand: '₹4–10 LPA',
    trend: 'DSA is the gate to product-company interviews; best combined with a build-focused program.',
  },
};

const INTEREST_AFFINITY = {
  software: { software: 1, web: 0.55, mobile: 0.4, testing: 0.3, 'core-cs': 0.3, cloud: 0.35, enterprise: 0.2 },
  'data-ai': { 'data-ai': 1, analytics: 0.9, 'core-cs': 0.35, software: 0.25, cloud: 0.3 },
  security: { security: 1, cloud: 0.4, 'core-cs': 0.3, software: 0.2 },
  cloud: { cloud: 1, security: 0.4, software: 0.3, 'core-cs': 0.3 },
  design: { design: 1, animation: 0.85, web: 0.55, marketing: 0.25 },
  marketing: { marketing: 1, design: 0.4, web: 0.2 },
};

const GOAL_LABEL = {
  'first-job': 'landing a first tech job',
  switch: 'switching careers quickly',
  salary: 'growing salary fast',
  freelance: 'freelancing with client-ready work',
  upskill: 'upskilling alongside work or studies',
};

const MATH_LABEL = {
  strong: 'strong maths and logic',
  average: 'comfortable logic',
  weak: 'a creative, non-maths preference',
};

function metaFor(course) {
  return COURSE_META[course.id] || {
    ...DEFAULT_META,
    tags: tagsForCategory(course.category),
  };
}

function tagsForCategory(category = '') {
  const value = category.toLowerCase();
  if (value.includes('data')) return ['data-ai', 'analytics'];
  if (value.includes('security')) return ['security'];
  if (value.includes('design') || value.includes('animation')) return ['design'];
  if (value.includes('marketing')) return ['marketing'];
  if (value.includes('core')) return ['core-cs'];
  return ['software'];
}

function affinityFor(course, interest) {
  const tags = metaFor(course).tags;
  const weights = INTEREST_AFFINITY[interest] || {};
  return Math.max(0, ...tags.map((tag) => weights[tag] || 0));
}

function adjustmentFor(course, answers) {
  const meta = metaFor(course);
  const tags = meta.tags;
  let score = 0;
  const reasons = [];

  switch (answers.goal) {
    case 'first-job':
      score += 4;
      if (['software', 'data-ai', 'security', 'cloud', 'testing'].some((tag) => tags.includes(tag))) score += 2;
      break;
    case 'switch':
      if (['software', 'data-ai', 'security', 'testing', 'marketing'].some((tag) => tags.includes(tag))) {
        score += 5;
        reasons.push('A six-month runway is designed for career switchers, with evening batches available.');
      }
      break;
    case 'salary':
      if (['data-ai', 'cloud', 'security', 'software'].some((tag) => tags.includes(tag))) {
        score += 6;
        reasons.push('This is one of the higher-paying skill tracks in the current market.');
      }
      break;
    case 'freelance':
      if (['design', 'marketing', 'web', 'animation'].some((tag) => tags.includes(tag))) {
        score += 8;
        reasons.push('The portfolio you build here converts directly into freelance and client work.');
      } else if (tags.includes('software')) {
        score += 2;
      }
      break;
    case 'upskill':
      if (['core-cs', 'data-ai', 'testing'].some((tag) => tags.includes(tag))) {
        score += 5;
        reasons.push('Fits neatly alongside a degree or job, with weekend doubt-clearing support.');
      } else if (tags.includes('software')) {
        score += 2;
      }
      break;
    default:
      break;
  }

  switch (answers.background) {
    case 'school':
      if (['programming-software', 'core-java', 'modern-web-design', 'animation-vfx'].includes(course.id)) score += 5;
      if (['data-structures-algorithms', 'sap-programming', 'data-analytics'].includes(course.id)) score -= 3;
      break;
    case 'graduate':
      if (['fs-web', 'data-analytics', 'cyber-security', 'cloud-computing'].some((tag) => tags.includes(tag))) score += 2;
      break;
    case 'working':
      if (['data-analytics', 'software-testing', 'sap-programming', 'digital-marketing', 'cloud-computing'].includes(course.id)) {
        score += 5;
        reasons.push('Evening batches are built around a working schedule.');
      }
      break;
    case 'non-tech':
      if (['modern-web-design', 'digital-marketing', 'animation-vfx', 'software-testing'].includes(course.id)) {
        score += 6;
        reasons.push('Most students joining this program come from a non-technical background.');
      }
      if (['core-java', 'data-structures-algorithms', 'sap-programming'].includes(course.id)) score -= 4;
      break;
    default:
      break;
  }

  switch (answers.maths) {
    case 'strong':
      if (['data-analytics', 'data-structures-algorithms', 'core-java', 'fs-web', 'cyber-security', 'cloud-computing'].includes(course.id)) {
        score += 4;
      }
      break;
    case 'weak':
      if (['modern-web-design', 'digital-marketing', 'animation-vfx', 'software-testing'].includes(course.id)) score += 5;
      if (['data-analytics', 'data-structures-algorithms', 'core-java', 'cloud-computing'].includes(course.id)) score -= 5;
      break;
    default:
      break;
  }

  switch (answers.budget) {
    case 'value':
      if (course.withoutPlacements <= 10000) score += 3;
      if (course.withoutPlacements > 50000) score -= 12;
      break;
    case 'premium':
      if (course.withoutPlacements > 50000) score += 8;
      break;
    case 'flexible':
      score += 1;
      break;
    default:
      break;
  }

  return { score, reasons };
}

function whyReasons(course, answers, meta) {
  const reasons = [];
  const interestLabel = PROFILE_OPTIONS.interest[answers.interest];
  if (interestLabel) {
    reasons.push(`You picked “${interestLabel.toLowerCase()}”, which is the core of ${course.title}.`);
  }
  reasons.push(...meta.reasons || []);
  reasons.push(`Roles after this program: ${meta.roles.slice(0, 2).join(', ')}.`);
  if (answers.budget === 'value' && course.withoutPlacements <= 10000) {
    reasons.push('The without-placements track keeps the fee under ₹10,000.');
  }
  if (answers.maths === 'weak' && ['modern-web-design', 'digital-marketing', 'animation-vfx'].includes(course.id)) {
    reasons.push(`No heavy maths — assessed through studio work and a portfolio.`);
  }
  if (answers.maths === 'strong' && ['data-analytics', 'data-structures-algorithms'].includes(course.id)) {
    reasons.push('Your comfort with maths and logic suits the analytical modules.');
  }
  return reasons.slice(0, 4);
}

/**
 * Rank the live catalog for a student profile.
 * @returns {{ answers, top, bestOverall, nextSteps, marketTrends }}
 */
export function recommend(courses, answers) {
  const scored = courses.map((course) => {
    const meta = metaFor(course);
    const affinity = affinityFor(course, answers.interest);
    const { score: adjustment, reasons } = adjustmentFor(course, answers);
    const raw = affinity * 55 + meta.demand * 0.3 + adjustment;
    return { course, meta: { ...meta, reasons }, raw, affinity };
  });

  scored.sort((a, b) => b.raw - a.raw || b.meta.demand - a.meta.demand || a.course.title.localeCompare(b.course.title));
  const topRaw = scored[0]?.raw || 1;

  const top = scored.slice(0, 3).map((entry, index) => ({
    course: {
      id: entry.course.id,
      title: entry.course.title,
      category: entry.course.category,
      duration: entry.course.duration,
      instructor: entry.course.instructor,
      image: entry.course.image,
      withPlacements: entry.course.withPlacements,
      withoutPlacements: entry.course.withoutPlacements,
    },
    matchPercent: index === 0 ? 96 : Math.max(52, Math.round((entry.raw / topRaw) * 96)),
    reasons: whyReasons(entry.course, answers, entry.meta),
    roles: entry.meta.roles,
    salaryBand: entry.meta.salaryBand,
    marketNote: entry.meta.trend,
  }));

  const demandLeader = [...scored].sort((a, b) => b.meta.demand - a.meta.demand)[0];
  const bestOverall = demandLeader
    ? {
      id: demandLeader.course.id,
      title: demandLeader.course.title,
      demand: demandLeader.meta.demand,
      salaryBand: demandLeader.meta.salaryBand,
      note: demandLeader.meta.trend,
    }
    : null;

  const goalLabel = GOAL_LABEL[answers.goal] || 'growing your career';
  const summary = top.length
    ? `For ${PROFILE_OPTIONS.background[answers.background]?.toLowerCase() || 'your background'} focused on ${goalLabel}, with ${MATH_LABEL[answers.maths] || 'your current level'}, ${top[0].course.title} is the strongest fit. ${top[1]?.course.title ? `${top[1].course.title} is a close second` : ''}${top[0].marketNote ? ` — ${top[0].marketNote}` : ''}`
    : 'The catalog is being updated. Please call the campus for current programs.';

  return {
    answers,
    summary,
    generatedAt: new Date().toISOString(),
    top,
    bestOverall,
    marketTrends: MARKET_TRENDS,
    nextSteps: [
      'Book a free lab demo at the Hindupur campus (Saturdays, 10:30 AM).',
      'Confirm your batch and fee track with the admissions desk on +91 94926 20142.',
      'If budget is tight, the Without-Placements track gives the same syllabus and certificate for under ₹10,000 on most programs.',
    ],
  };
}

/** Best programs by current market demand, used by the assistant. */
export function marketLeaders(courses, limit = 3) {
  return [...courses]
    .map((course) => ({ course, meta: metaFor(course) }))
    .sort((a, b) => b.meta.demand - a.meta.demand || a.course.title.localeCompare(b.course.title))
    .slice(0, limit)
    .map(({ course, meta }) => ({
      id: course.id,
      title: course.title,
      withPlacements: course.withPlacements,
      withoutPlacements: course.withoutPlacements,
      demand: meta.demand,
    }));
}

const QUICK_REPLIES = [
  'Which course is best now?',
  'Fees and duration',
  'Placement support?',
  'How do I verify a certificate?',
  'Book a campus visit',
];

function money(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`;
}

function suggestionsFor(courses, ids) {
  return ids
    .map((id) => courses.find((course) => course.id === id))
    .filter(Boolean)
    .map((course) => ({
      id: course.id,
      title: course.title,
      withPlacements: course.withPlacements,
      withoutPlacements: course.withoutPlacements,
    }));
}

const COURSE_KEYWORDS = [
  [/full[\s-]?stack|react|node|front[\s-]?end|back[\s-]?end|web dev/i, 'fs-web'],
  [/\bai\b|machine learning|\bml\b|data analy|analytics|power bi|sql|dashboard/i, 'data-analytics'],
  [/cyber|hack|security|vapt|soc\b/i, 'cyber-security'],
  [/cloud|devops|aws|azure/i, 'cloud-computing'],
  [/ui\/?ux|web design|design course|figma/i, 'modern-web-design'],
  [/animation|vfx|3d|motion design/i, 'animation-vfx'],
  [/marketing|meta ads|content creat|social media/i, 'digital-marketing'],
  [/sap|abap/i, 'sap-programming'],
  [/android|kotlin|mobile app/i, 'android-app'],
  [/testing|qa\b|selenium|playwright/i, 'software-testing'],
  [/core java|java program/i, 'core-java'],
  [/dsa|data structure|algorithm|placement prep/i, 'data-structures-algorithms'],
  [/programming|software dev|beginner coding/i, 'programming-software'],
];

const INTEREST_KEYWORDS = [
  [/data|\bai\b|machine learning|analytics/i, 'data-ai'],
  [/cyber|hack|security/i, 'security'],
  [/cloud|devops|aws|azure/i, 'cloud'],
  [/design|animat|vfx|ui\/?ux/i, 'design'],
  [/marketing|ads|content/i, 'marketing'],
  [/app|software|web|cod(e|ing)|developer|program|full[\s-]?stack/i, 'software'],
];

function findCoursesInMessage(courses, message) {
  const ids = [];
  for (const [pattern, id] of COURSE_KEYWORDS) {
    if (pattern.test(message) && courses.some((course) => course.id === id)) ids.push(id);
  }
  return ids;
}

function findInterest(message) {
  const found = INTEREST_KEYWORDS.find(([pattern]) => pattern.test(message));
  return found ? found[1] : null;
}

/**
 * Rule-based "automation" replies for the public guidance assistant.
 * @returns {{ intent: string, reply: string, suggestions: object[], quickReplies: string[] }}
 */
export function answerQuestion(courses, rawMessage = '') {
  const message = String(rawMessage || '').trim();
  const text = message.toLowerCase();
  const interest = findInterest(message);
  const matchedIds = findCoursesInMessage(courses, message);
  const base = { suggestions: [], quickReplies: QUICK_REPLIES };

  if (!message) {
    return {
      ...base,
      intent: 'empty',
      reply: 'Ask me anything about courses, fees, placements, certificates or visiting the Hindupur campus.',
    };
  }

  if (/^(hi|hello|hey|hai|namaste|good (morning|afternoon|evening))\b/i.test(text)) {
    return {
      ...base,
      intent: 'greeting',
      reply: 'Namaste! I am the Chardho course guide. I can compare programs, explain fees and placements, or run a 60-second fit check. What are you hoping to do after your course?',
      quickReplies: ['Which course is best now?', 'I like design', 'I want a job fast', 'Book a campus visit'],
      suggestions: suggestionsFor(courses, marketLeaders(courses, 2).map((item) => item.id)),
    };
  }

  const buildRecommendation = () => {
    if (interest) {
      const profile = {
        interest,
        background: 'graduate',
        maths: interest === 'design' || interest === 'marketing' ? 'weak' : 'average',
        goal: 'first-job',
        budget: 'standard',
      };
      const result = recommend(courses, profile);
      const leader = result.top[0];
      return {
        ...base,
        intent: 'recommendation',
        reply: `For someone drawn to ${PROFILE_OPTIONS.interest[interest].toLowerCase()}, ${leader.course.title} is the best fit at the moment (${leader.matchPercent}% match, ${leader.salaryBand}). ${leader.marketNote} The full program costs ${money(leader.course.withPlacements)} with placements or ${money(leader.course.withoutPlacements)} without.`,
        suggestions: result.top.map((entry) => ({
          id: entry.course.id,
          title: entry.course.title,
          withPlacements: entry.course.withPlacements,
          withoutPlacements: entry.course.withoutPlacements,
        })),
        quickReplies: ['Run the 60-second fit check', 'What are the fees?', 'Placement support?', 'Book a campus visit'],
      };
    }
    const leaders = marketLeaders(courses, 3);
    return {
      ...base,
      intent: 'recommendation',
      reply:
        `Right now the strongest bets in our catalog are ${leaders[0].title} and ${leaders[1].title}, followed by ${leaders[2].title}. ` +
        'Data/AI skills and full-stack development have the deepest entry-level demand; cyber security and cloud pay a premium but expect lab practice. Tell me what you enjoy — data, code, security, cloud, design or marketing — and I will narrow it down.',
      suggestions: suggestionsFor(courses, leaders.map((item) => item.id)),
      quickReplies: ['I enjoy data & AI', 'I enjoy coding', 'I enjoy design', 'I enjoy security', 'Run the fit check'],
    };
  };

  const strongAsk = /best course|which course|what course|course should|suggest|recommend|confus|choose|career path|fit for me|guid(e|ance)/i.test(text);
  if (strongAsk) return buildRecommendation();

  if (interest && /i like|i enjoy|i love|interested in|i want to (learn|study|become)/i.test(text)) {
    return buildRecommendation();
  }

  if (/fee|cost|price|afford|emi|scholarship|payment/i.test(text)) {
    return {
      ...base,
      intent: 'fees',
      reply:
        'Most six-month programs are ₹29,999 with placements and ₹7,999 without placements. Animation & VFX is the specialist exception at ₹1,29,999 / ₹99,999. Fees include lab access, study material and your verified certificate; payment is at the campus in UPI, card or bank/EMI.',
      suggestions: suggestionsFor(courses, ['fs-web', 'data-analytics', 'software-testing']),
      quickReplies: ['Which track should I pick?', 'Book a campus visit', 'Talk to admissions'],
    };
  }

  if (/placement|job|hiring|salary|package|recruit|interview|resume/i.test(text)) {
    return {
      ...base,
      intent: 'placements',
      reply:
        'The With-Placements track adds recruiter drives, mock interviews, resume clinics and coordination with 14+ hiring partners. Our published placement record is 95.2% with 480+ alumni placed. Without-Placements students get the same training and certificate but handle their own job search.',
      suggestions: suggestionsFor(courses, ['fs-web', 'data-analytics', 'cyber-security']),
      quickReplies: ['Fees and duration', 'Which course has best salary?', 'Talk to admissions'],
    };
  }

  if (/certificate|credential|verify|fake|valid/i.test(text)) {
    const sample = courses.length ? 'CHARDHO-FS-2026-8841' : '';
    return {
      ...base,
      intent: 'certificate',
      reply:
        'Every graduate receives a Chardho credential with a unique ID. Recruiters can confirm it on the Verify page in seconds' +
        (sample ? ` — try the sample ID ${sample}.` : '.') +
        ' Certificates are issued only for completed, enrolled programs and can be revoked if misused.',
      suggestions: [],
      quickReplies: ['Which course is best now?', 'Book a campus visit', 'What are the fees?'],
    };
  }

  if (/address|location|where|reach|campus|visit|map|hindupur/i.test(text)) {
    return {
      ...base,
      intent: 'campus',
      reply:
        'The campus is at Lakshmi Nagar, Muddireddypalli, Hindupur, AP 515201 — about 300 m from the bus stand. Walk-in lab demos run every Saturday at 10:30 AM, and the admissions desk answers +91 94926 20142 between 9 AM and 7 PM, Monday to Saturday.',
      suggestions: [],
      quickReplies: ['Book a campus visit', 'What are the fees?', 'Which course is best now?'],
    };
  }

  if (/batch|timing|time|morning|evening|duration|months|online|offline/i.test(text)) {
    return {
      ...base,
      intent: 'batches',
      reply:
        'Every program runs for six months with morning and evening batches, capped at 20 workstations per lab. Classes are in person at Hindupur — this is a lab-first campus, not an online course. New batches start most Mondays.',
      suggestions: suggestionsFor(courses, ['fs-web', 'data-analytics']),
      quickReplies: ['Book a campus visit', 'Fees and duration', 'Talk to admissions'],
    };
  }

  if (/human|advisor|counsel|call|contact|talk|phone|email|admission/i.test(text)) {
    return {
      ...base,
      intent: 'human',
      reply:
        'Happy to connect you with the admissions desk. Call or WhatsApp +91 94926 20142, email admissions@chardho.com, or submit the contact form and an advisor will call you back within one working day.',
      suggestions: [],
      quickReplies: ['Book a campus visit', 'What are the fees?', 'Which course is best now?'],
    };
  }

  if (interest && /i like|i enjoy|interested|what should i (study|learn|do)|guide me|career|study|learn/i.test(text)) {
    return buildRecommendation();
  }

  if (matchedIds.length) {
    const course = courses.find((item) => item.id === matchedIds[0]);
    const meta = metaFor(course);
    const modules = Array.isArray(course.modules) ? course.modules.slice(0, 3) : [];
    return {
      ...base,
      intent: 'course',
      reply:
        `${course.title} is a ${course.duration} program led by ${course.instructor}. Fees: ${money(course.withPlacements)} with placements or ${money(course.withoutPlacements)} without. Typical roles: ${meta.roles.slice(0, 2).join(', ')} (${meta.salaryBand}).` +
        (modules.length ? ` You will cover ${modules.join('; ')}.` : ''),
      suggestions: suggestionsFor(courses, matchedIds.slice(0, 2)),
      quickReplies: ['What are the fees?', 'Placement support?', 'Run the fit check'],
    };
  }

  return {
    ...base,
    intent: 'fallback',
    reply:
      'I can help with courses, fees, placements, certificates or a campus visit — but I did not catch that. Try naming a subject (data, cyber security, cloud, design, marketing, Java) or take the 60-second fit check and I will rank the programs for you.',
    suggestions: suggestionsFor(courses, marketLeaders(courses, 2).map((item) => item.id)),
    quickReplies: ['Which course is best now?', 'Fees and duration', 'Talk to admissions', 'Run the fit check'],
  };
}

export default { recommend, answerQuestion, marketLeaders };
