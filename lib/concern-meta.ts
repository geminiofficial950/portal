// Student Feedback and Concerns Form (Student support → Feedback and concerns → Open form).
// Aligned to the Complaint Policy and Procedure V2.0 2026. A submission becomes a Support ticket whose topic starts
// with CONCERN_TOPIC, so Admin → Support handles it like any other request.
// Shared by server code and client components (no server-only imports here).

export const CONCERN_TOPIC = "Feedback and concerns";
export const CONCERN_FILES_MAX = 5;
export const CONCERN_TEXT_MAX = 4000;
export const CONCERN_SHORT_MAX = 500;

export const CONCERN_ACTIONS = [
  { id: "compliment", label: "Give a compliment" },
  { id: "feedback", label: "Give feedback or a suggestion" },
  { id: "concern", label: "Raise a concern I would like resolved informally" },
  { id: "complaint", label: "Lodge a formal complaint" },
] as const;
export type ConcernAction = (typeof CONCERN_ACTIONS)[number]["id"];
/** Short names used in the ticket topic and title */
export const ACTION_SHORT: Record<ConcernAction, string> = {
  compliment: "Compliment",
  feedback: "Feedback",
  concern: "Concern",
  complaint: "Formal complaint",
};

export const CONCERN_ROLES = ["Current student", "Former student", "Prospective student", "Employer or industry partner", "Other"] as const;
export const CONTACT_WAYS = ["Email", "Phone"] as const;

export const CONCERN_CATEGORIES = [
  "Training and teaching",
  "Assessment",
  "Trainer or staff member",
  "Work placement",
  "Enrolment and admin",
  "Fees and refunds",
  "Student support and wellbeing",
  "Online learning portal",
  "Facilities and campus",
  "Discrimination, bullying or harassment",
  "Other",
] as const;

export type ConcernInput = {
  action: string;
  fullName: string;
  studentId: string;
  email: string;
  phone: string;
  role: string;
  course: string;
  contactBy: string;
  category: string;
  happenedOn: string; // YYYY-MM-DD or ""
  what: string;
  who: string;
  outcome: string;
  raisedBefore: string; // "Yes" | "No" | ""
  raisedWith: string;
  urgent: string; // "Yes" | "No"
  supportPerson: string; // "Yes" | "No" | ""
  adjustments: string;
  declaration: boolean;
};

export type CheckedConcern = Omit<ConcernInput, "action" | "declaration"> & { action: ConcernAction };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s()-]{8,20}$/;
const YES_NO = ["Yes", "No"];
const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/** Checks a submission. `today` is YYYY-MM-DD in Melbourne. */
export function checkConcern(input: Partial<ConcernInput>, today: string): ({ ok: true } & CheckedConcern) | { ok: false; error: string } {
  const action = CONCERN_ACTIONS.find((a) => a.id === input?.action)?.id;
  if (!action) return { ok: false, error: "Choose what you would like to do." };

  const fullName = text(input.fullName, 120);
  if ((action === "concern" || action === "complaint") && !fullName) return { ok: false, error: "Enter your full name — it’s needed for a concern or formal complaint." };

  const email = text(input.email, 200);
  if (email && !EMAIL.test(email)) return { ok: false, error: "Enter a valid email address." };
  const phone = text(input.phone, 30);
  if (phone && (!PHONE.test(phone) || phone.replace(/\D/g, "").length < 8)) return { ok: false, error: "Enter a valid phone number." };

  const contactBy = input.contactBy ? (CONTACT_WAYS as readonly string[]).find((c) => c === input.contactBy) : "";
  if (contactBy === undefined) return { ok: false, error: "Choose email or phone as the way to contact you." };
  if (contactBy === "Email" && !email) return { ok: false, error: "Add your email so we can reply by email." };
  if (contactBy === "Phone" && !phone) return { ok: false, error: "Add your phone number so we can call you." };

  const role = input.role ? (CONCERN_ROLES as readonly string[]).find((r) => r === input.role) : "";
  if (role === undefined) return { ok: false, error: "Choose who you are." };

  const category = (CONCERN_CATEGORIES as readonly string[]).find((c) => c === input.category);
  if (!category) return { ok: false, error: "Select a category." };

  const happenedOn = text(input.happenedOn, 10);
  if (happenedOn && (!/^\d{4}-\d{2}-\d{2}$/.test(happenedOn) || Number.isNaN(Date.parse(happenedOn)))) return { ok: false, error: "Enter a valid date." };
  if (happenedOn && happenedOn > today) return { ok: false, error: "The date it happened can’t be in the future." };

  const what = text(input.what, CONCERN_TEXT_MAX);
  if (!what) return { ok: false, error: "Tell us what happened or what you would like us to know." };

  const raisedBefore = input.raisedBefore ? YES_NO.find((v) => v === input.raisedBefore) : "";
  if (raisedBefore === undefined) return { ok: false, error: "Answer whether you’ve already raised this with a staff member." };
  const urgent = YES_NO.find((v) => v === input.urgent);
  if (!urgent) return { ok: false, error: "Tell us whether this is urgent or about someone’s safety." };
  const supportPerson = input.supportPerson ? YES_NO.find((v) => v === input.supportPerson) : "";
  if (supportPerson === undefined) return { ok: false, error: "Answer whether you’d like a support person." };

  if (input.declaration !== true) return { ok: false, error: "Tick the declaration to confirm your information is true and correct." };

  return {
    ok: true,
    action,
    fullName,
    studentId: text(input.studentId, 40),
    email,
    phone,
    role: role ?? "",
    course: text(input.course, 200),
    contactBy: contactBy ?? "",
    category,
    happenedOn,
    what,
    who: text(input.who, CONCERN_SHORT_MAX),
    outcome: text(input.outcome, CONCERN_SHORT_MAX),
    raisedBefore: raisedBefore ?? "",
    raisedWith: raisedBefore === "Yes" ? text(input.raisedWith, CONCERN_SHORT_MAX) : "",
    urgent,
    supportPerson: supportPerson ?? "",
    adjustments: text(input.adjustments, CONCERN_SHORT_MAX),
  };
}

/** The ticket's first message: every answer, in the form's order, for the staff member handling it */
export function concernText(c: CheckedConcern) {
  const line = (label: string, value: string) => `${label}: ${value || "—"}`;
  return [
    `${CONCERN_TOPIC} — ${CONCERN_ACTIONS.find((a) => a.id === c.action)!.label}`,
    c.urgent === "Yes" ? "⚠ URGENT or about someone’s safety" : "",
    "",
    "1. Your details",
    line("Full name", c.fullName),
    line("Student ID", c.studentId),
    line("Email", c.email),
    line("Phone", c.phone),
    line("I am a", c.role),
    line("Course or unit", c.course),
    line("Preferred contact", c.contactBy),
    "",
    "2. What it is about",
    line("Category", c.category),
    line("Date it happened", c.happenedOn),
    "What happened:",
    c.what,
    line("Who was involved", c.who),
    line("Outcome wanted", c.outcome),
    line("Already raised with staff", c.raisedBefore),
    c.raisedBefore === "Yes" ? line("Raised with, and when", c.raisedWith) : "",
    "",
    "3. Support",
    line("Urgent or about safety", c.urgent),
    line("Support person at meetings", c.supportPerson),
    line("Help or adjustments needed", c.adjustments),
    "",
    "Declaration: confirmed the information is true and correct.",
  ]
    .filter((l, i, all) => l !== "" || (all[i - 1] ?? "") !== "")
    .join("\n");
}
