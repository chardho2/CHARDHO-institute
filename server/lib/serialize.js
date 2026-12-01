/** Row → public API shapes (camelCase, no secrets). */

export function parseModules(value) {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function serializeCourse(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    duration: row.duration,
    instructor: row.instructor,
    withPlacements: row.with_placements,
    withoutPlacements: row.without_placements,
    certPrefix: row.cert_prefix,
    image: row.image,
    summary: row.summary,
    modules: parseModules(row.modules),
    isPublished: Boolean(row.is_published),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    role: row.role,
    name: row.name,
    email: row.email,
    phone: row.phone,
    rollNo: row.roll_no,
    department: row.department,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  };
}

export function serializeFaculty(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    experience: row.experience,
    skills: row.skills,
  };
}

export function serializeAnnouncement(row) {
  if (!row) return null;
  return {
    id: row.id,
    tag: row.tag,
    title: row.title,
    body: row.body,
    createdAt: row.created_at,
  };
}

export function serializeClassSession(row) {
  if (!row) return null;
  return {
    id: row.id,
    courseId: row.course_id,
    courseTitle: row.course_title ?? null,
    instructor: row.instructor ?? null,
    batch: row.batch,
    dayOfWeek: row.day_of_week,
    startTime: row.start_time,
    endTime: row.end_time,
    room: row.room,
    title: row.title,
    isPublished: Boolean(row.is_published),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeEnrollment(row) {
  if (!row) return null;
  return {
    id: row.id,
    reference: row.id,
    studentName: row.student_name,
    phone: row.phone,
    email: row.email,
    courseId: row.course_id,
    courseTitle: row.course_title,
    track: row.track,
    amount: row.amount_inr,
    paymentMethod: row.payment_method,
    status: row.status,
    notes: row.notes,
    termsAcceptedAt: row.terms_accepted_at ?? null,
    policyVersion: row.policy_version ?? null,
    qualification: {
      level: row.qualification_level ?? null,
      institution: row.qualification_institution ?? null,
      year: row.qualification_year ?? null,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeEnquiry(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    course: row.course,
    message: row.message,
    status: row.status,
    consentAt: row.consent_at ?? null,
    policyVersion: row.policy_version ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeCertificate(row) {
  if (!row) return null;
  return {
    id: row.id,
    credentialId: row.id,
    serialNumber: row.serial_no ?? null,
    verificationPath: row.serial_no
      ? `/verify?serial=${encodeURIComponent(row.serial_no)}`
      : `/verify?credential=${encodeURIComponent(row.id)}`,
    qrCodePath: `/api/certificates/${encodeURIComponent(row.id)}/qr`,
    studentName: row.student_name,
    courseId: row.course_id,
    course: row.course_title,
    issuedOn: row.issued_on,
    grade: row.grade,
    status: row.status,
    createdAt: row.created_at,
  };
}

export function serializeNote(row) {
  if (!row) return null;
  return {
    id: row.id,
    facultyUserId: row.faculty_user_id,
    courseId: row.course_id,
    title: row.title,
    body: row.body,
    isPublished: Boolean(row.is_published),
    createdAt: row.created_at,
  };
}

export function serializeContact(row) {
  return serializeEnquiry(row);
}

function parseJsonObject(value) {
  try {
    const parsed = JSON.parse(value || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function serializeGuidanceLead(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    interest: row.interest,
    goal: row.goal,
    background: row.background,
    budget: row.budget,
    maths: row.maths,
    recommendedCourseId: row.recommended_course_id,
    recommendedCourseTitle: row.recommended_course_title,
    matchPercent: row.match_percent,
    answers: parseJsonObject(row.answers),
    notes: row.notes,
    status: row.status,
    consentAt: row.consent_at ?? null,
    policyVersion: row.policy_version ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
