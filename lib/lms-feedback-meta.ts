// LMS feedback form — "Help us improve your LMS" (Student support → Help us improve your LMS → Give feedback).
// From the Stella College LMS Student Feedback Form. A submission becomes a Support ticket whose topic starts with
// LMS_FEEDBACK_TOPIC, so Admin → Support handles it like any other request. Every question is optional, but a
// submission needs at least one rating or a written comment. Feedback is linked to the student's account, never anonymous.
// Shared by server code and client components (no server-only imports here).

export const LMS_FEEDBACK_TOPIC = "LMS feedback";
export const LMS_FEEDBACK_VERSION = "LMS feedback form v1.0 (1 December 2026)";
export const LMS_FILES_MAX = 3; // screenshots, PNG or JPG
export const LMS_TEXT_MAX = 4000;
export const LMS_SHORT_MAX = 500;
const COMMENT_MIN = 10; // a "meaningful" written comment

export const DEVICES = ["Mobile phone", "Tablet", "Laptop or desktop computer"] as const;
export const FREQUENCIES = ["Daily", "Several times a week", "About once a week", "Less often", "I have only just started"] as const;

export const STATEMENTS = [
  { id: "find", text: "I can easily find my course, units and learning materials." },
  { id: "instructions", text: "Instructions for activities and assessments are clear." },
  { id: "files", text: "Downloading files and uploading my work is straightforward." },
  { id: "deadlines", text: "I can clearly see deadlines, submission status and trainer feedback." },
  { id: "classes", text: "I can find class dates, times and meeting links." },
  { id: "reliable", text: "The portal works reliably on my device." },
  { id: "readable", text: "Text, buttons and documents are easy for me to read and use." },
  { id: "help", text: "I know how to ask for help, request an extension or raise a concern." },
] as const;
export type StatementId = (typeof STATEMENTS)[number]["id"];
export const AGREEMENT = ["Strongly disagree", "Disagree", "Neither agree nor disagree", "Agree", "Strongly agree", "Not used / not applicable"] as const;
export const SATISFACTION = ["Very dissatisfied", "Dissatisfied", "Neither satisfied nor dissatisfied", "Satisfied", "Very satisfied", "Not enough experience yet"] as const;

export const AFFECTED = ["Yes", "No", "Unsure"] as const;
export const STILL_HAPPENING = ["Yes", "No", "Sometimes"] as const;

export const HANDLING = [
  { id: "suggestion", label: "Suggestion only — I do not need an individual response", short: "Suggestion" },
  { id: "contact", label: "Please contact me about my feedback", short: "Contact me" },
  { id: "help", label: "I need help resolving a portal issue", short: "Portal issue" },
  { id: "complaint", label: "I would like this concern handled as a formal complaint", short: "Formal complaint" },
] as const;
export type HandlingId = (typeof HANDLING)[number]["id"];
// As in the form document. Note: the portal doesn't currently show staff replies, so "Portal message" relies on staff
// following up another way until it does.
export const LMS_CONTACT_WAYS = ["Portal message", "Email", "Phone"] as const;

export type LmsFeedbackInput = {
  course: string;
  devices: string[];
  frequency: string;
  ratings: Partial<Record<StatementId, string>>;
  satisfaction: string;
  workingWell: string;
  difficult: string;
  affected: string; // "Yes" | "No" | "Unsure" | ""
  affectedDetails: string;
  stillHappening: string;
  deadline: string;
  features: string;
  handling: string; // HandlingId | ""
  contactBy: string;
  contactDetail: string;
};

export type CheckedLmsFeedback = Omit<LmsFeedbackInput, "handling"> & { handling: HandlingId | "" };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s()-]{8,20}$/;
const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const oneOf = <T extends string>(list: readonly T[], v: unknown): T | "" | undefined => (v ? list.find((x) => x === v) : "");

/** Does this handling choice ask the college to get back to the student? */
export const wantsResponse = (h: string) => h === "contact" || h === "help" || h === "complaint";
/** Should the issue follow-up questions show? */
export const issueAsked = (affected: string) => affected === "Yes" || affected === "Unsure";

export function checkLmsFeedback(input: Partial<LmsFeedbackInput>): ({ ok: true } & CheckedLmsFeedback) | { ok: false; error: string } {
  const devices = [...new Set((Array.isArray(input?.devices) ? input.devices : []).map(String))];
  if (devices.some((d) => !(DEVICES as readonly string[]).includes(d))) return { ok: false, error: "Choose the devices from the list." };

  const frequency = oneOf(FREQUENCIES, input?.frequency);
  if (frequency === undefined) return { ok: false, error: "Choose how often you use the portal." };

  const ratings: Partial<Record<StatementId, string>> = {};
  const given = input?.ratings && typeof input.ratings === "object" ? input.ratings : {};
  for (const s of STATEMENTS) {
    const r = oneOf(AGREEMENT, given[s.id]);
    if (r === undefined) return { ok: false, error: "Choose a response from the list for each statement." };
    if (r) ratings[s.id] = r;
  }

  const satisfaction = oneOf(SATISFACTION, input?.satisfaction);
  if (satisfaction === undefined) return { ok: false, error: "Choose how satisfied you are from the list." };

  const affected = oneOf(AFFECTED, input?.affected);
  if (affected === undefined) return { ok: false, error: "Answer whether a portal issue affected your learning." };
  const asked = issueAsked(affected);
  const stillHappening = asked ? oneOf(STILL_HAPPENING, input?.stillHappening) : "";
  if (stillHappening === undefined) return { ok: false, error: "Answer whether the issue is still happening." };

  const workingWell = text(input?.workingWell, LMS_TEXT_MAX);
  const difficult = text(input?.difficult, LMS_TEXT_MAX);
  const affectedDetails = asked ? text(input?.affectedDetails, LMS_TEXT_MAX) : "";
  const features = text(input?.features, LMS_TEXT_MAX);

  const anyRating = Object.keys(ratings).length > 0 || !!satisfaction;
  const anyComment = [workingWell, difficult, affectedDetails, features].some((t) => t.length >= COMMENT_MIN);
  if (!anyRating && !anyComment) return { ok: false, error: "Answer at least one rating, or write a comment of a sentence or more, before you submit." };

  const handling = oneOf(
    HANDLING.map((h) => h.id),
    input?.handling,
  );
  if (handling === undefined) return { ok: false, error: "Choose how you would like us to handle your feedback." };

  let contactBy = "";
  let contactDetail = "";
  if (wantsResponse(handling)) {
    const way = oneOf(LMS_CONTACT_WAYS, input?.contactBy);
    if (!way) return { ok: false, error: "Select your preferred contact method." };
    contactBy = way;
    contactDetail = text(input?.contactDetail, 200);
    if (way === "Email" && !EMAIL.test(contactDetail)) return { ok: false, error: "Enter a valid email address so we can reply." };
    if (way === "Phone" && (!PHONE.test(contactDetail) || contactDetail.replace(/\D/g, "").length < 8)) return { ok: false, error: "Enter a valid phone number so we can call you." };
  }

  return {
    ok: true,
    course: text(input?.course, 200),
    devices,
    frequency,
    ratings,
    satisfaction,
    workingWell,
    difficult,
    affected,
    affectedDetails,
    stillHappening,
    deadline: asked ? text(input?.deadline, LMS_SHORT_MAX) : "",
    features,
    handling,
    contactBy,
    contactDetail,
  };
}

/** Short name for the ticket topic and title */
export const handlingShort = (h: HandlingId | "") => HANDLING.find((x) => x.id === h)?.short ?? "Feedback";

/** High: a formal complaint, or an issue still stopping the student; Medium: they asked for a response; Low: the rest */
export function lmsPriority(c: CheckedLmsFeedback): "High" | "Medium" | "Low" {
  if (c.handling === "complaint" || (c.affected === "Yes" && c.stillHappening === "Yes")) return "High";
  return wantsResponse(c.handling) ? "Medium" : "Low";
}

/** The ticket's first message: every answer, in the form's order, for the staff member handling it */
export function lmsFeedbackText(c: CheckedLmsFeedback) {
  const line = (label: string, value: string) => `${label}: ${value || "—"}`;
  const block = (label: string, value: string) => (value ? `${label}:\n${value}` : line(label, ""));
  return [
    `${LMS_FEEDBACK_TOPIC} — ${HANDLING.find((h) => h.id === c.handling)?.label ?? "No response preference given"}`,
    c.handling === "complaint" ? "⚠ The student asked for this to be handled as a FORMAL COMPLAINT" : "",
    LMS_FEEDBACK_VERSION,
    "",
    "1. About your experience",
    line("Course", c.course),
    line("Devices", c.devices.join(", ")),
    line("How often", c.frequency),
    "",
    "2. How the portal is working",
    ...STATEMENTS.map((s) => line(s.text.replace(/\.$/, ""), c.ratings[s.id] ?? "")),
    line("Overall satisfaction", c.satisfaction),
    "",
    "3. What to improve",
    block("Working well", c.workingWell),
    block("Difficult, confusing or frustrating", c.difficult),
    line("A portal issue affected learning or submitting", c.affected),
    issueAsked(c.affected) ? block("What happened", c.affectedDetails) : "",
    issueAsked(c.affected) ? line("Still happening", c.stillHappening) : "",
    issueAsked(c.affected) ? line("Deadline or class affected", c.deadline) : "",
    "",
    "4. New features or changes",
    c.features || "—",
    "",
    "5. Response",
    line("Handling", handlingShort(c.handling)),
    wantsResponse(c.handling) ? line(`Contact by ${c.contactBy.toLowerCase()}`, c.contactDetail) : "",
  ]
    .filter((l, i, all) => l !== "" || (all[i - 1] ?? "") !== "")
    .join("\n");
}
