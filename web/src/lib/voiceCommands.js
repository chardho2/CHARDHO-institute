/**
 * Small, deterministic command vocabulary for the voice course guide.
 *
 * Commands are intentionally conservative: only short, explicit phrases such as
 * "open courses" or "show the fee policy" navigate. Real questions ("which
 * course is best?", "fees and duration") fall through to the guidance API.
 */

const DIRECTIONS = [
  {
    path: '/courses',
    label: 'Courses & Fees',
    patterns: [
      /^(?:please\s+)?(?:open|show|go\s+to|take\s+me\s+to|navigate\s+to)\s+(?:the\s+)?(?:all\s+)?(?:courses|programs|catalog(?:ue)?|course\s+list)(?:\s+(?:page|section))?$/,
      /^(?:courses|programs|catalog(?:ue)?)$/,
    ],
  },
  {
    path: '/guidance',
    label: 'Course guidance',
    patterns: [
      /^(?:please\s+)?(?:open|show|go\s+to|take\s+me\s+to|start|run)\s+(?:the\s+)?(?:course\s+)?(?:guidance|fit\s+check|quiz)(?:\s+(?:page|quiz))?$/,
      /^(?:guidance|fit\s+check|course\s+quiz|help\s+me\s+choose)$/,
    ],
  },
  {
    path: '/faculty',
    label: 'Faculty directory',
    patterns: [
      /^(?:please\s+)?(?:open|show|go\s+to|take\s+me\s+to)\s+(?:the\s+)?(?:faculty|mentors|teachers)(?:\s+(?:page|directory))?$/,
      /^(?:faculty|mentors|teachers)$/,
    ],
  },
  {
    path: '/verify',
    label: 'Certificate verification',
    patterns: [
      /^(?:please\s+)?(?:open|show|go\s+to|take\s+me\s+to)\s+(?:the\s+)?(?:verify|certificate\s+verification|verify\s+certificate)(?:\s+page)?$/,
      /^(?:verify|verify\s+certificate|check\s+certificate|certificate\s+verification)$/,
    ],
  },
  {
    path: '/contact',
    label: 'Contact & campus visit',
    patterns: [
      /^(?:please\s+)?(?:open|show|go\s+to|take\s+me\s+to)\s+(?:the\s+)?(?:contact|contact\s+page|campus\s+visit|book\s+a\s+visit|admissions\s+desk)(?:\s+page)?$/,
      /^(?:contact|contact\s+page|campus\s+visit|book\s+a\s+visit|visit\s+the\s+campus|admissions\s+desk)$/,
    ],
  },
  {
    path: '/portals',
    label: 'Portals',
    patterns: [
      /^(?:please\s+)?(?:open|show|go\s+to|take\s+me\s+to)\s+(?:the\s+)?portals?(?:\s+page)?$/,
      /^portals?$/,
    ],
  },
  {
    path: '/portal/student',
    label: 'Student portal',
    patterns: [
      /^(?:please\s+)?(?:open|show|go\s+to|take\s+me\s+to)\s+(?:the\s+)?student\s+portal$/,
      /^student\s+portal$/,
      /^(?:log\s?in|sign\s?in)$/,
    ],
  },
  {
    path: '/fee-policy',
    label: 'Fee & Refund Policy',
    patterns: [
      /^(?:please\s+)?(?:open|show|go\s+to|take\s+me\s+to)\s+(?:the\s+)?(?:fee|fees|refund)\s+policy$/,
      /^(?:fee\s+policy|fees\s+policy|refund\s+policy|fee\s+and\s+refund\s+policy)$/,
    ],
  },
  {
    path: '/terms',
    label: 'Terms & Conditions',
    patterns: [
      /^(?:please\s+)?(?:open|show|go\s+to|take\s+me\s+to)\s+(?:the\s+)?terms(?:\s+(?:and\s+conditions|page))?$/,
      /^(?:terms|terms\s+and\s+conditions)$/,
    ],
  },
  {
    path: '/privacy',
    label: 'Privacy & Security',
    patterns: [
      /^(?:please\s+)?(?:open|show|go\s+to|take\s+me\s+to)\s+(?:the\s+)?(?:privacy|privacy\s+policy|security\s+policy)(?:\s+page)?$/,
      /^(?:privacy|privacy\s+policy|security\s+policy)$/,
    ],
  },
  {
    path: '/',
    label: 'Home',
    patterns: [
      /^(?:please\s+)?(?:open|show|go\s+to|take\s+me\s+to)\s+(?:the\s+)?(?:home|home\s+page|main\s+page)$/,
      /^(?:go|get)\s+home$/,
      /^(?:home|home\s+page|main\s+page)$/,
    ],
  },
];

const STOP = [
  /^(?:stop|cancel|quiet|silence|mute|stop\s+listening|stop\s+talking)$/,
];

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * @returns {{type: 'navigate', path: string, label: string, reply: string}
 *   | {type: 'stop', reply: string}
 *   | null}
 */
export function matchVoiceCommand(text) {
  const normalized = normalize(text);
  if (!normalized) return null;

  if (STOP.some((pattern) => pattern.test(normalized))) {
    return {
      type: 'stop',
      reply: 'Voice stopped. Tap the microphone whenever you want to speak again.',
    };
  }

  for (const direction of DIRECTIONS) {
    if (direction.patterns.some((pattern) => pattern.test(normalized))) {
      return {
        type: 'navigate',
        path: direction.path,
        label: direction.label,
        reply: `Opening ${direction.label} for you.`,
      };
    }
  }

  return null;
}

export const VOICE_EXAMPLES = [
  'Open courses',
  'Start the fit check',
  'Show the fee policy',
  'Contact the campus',
  'Verify a certificate',
];
