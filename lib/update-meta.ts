// Updates: college news that Admin and Super Admin post for students (Admin → Updates, student menu → Updates).
// Never sent to Notifications or email. Shared by server code and client components (no server-only imports here).
import type { FileRef } from "./submission-meta";

export const UPDATE_TITLE_MAX = 120;
export const UPDATE_MESSAGE_MAX = 4000;

/** How much an update matters: urgent (top, red), important (pinned, amber) or normal */
export const UPDATE_PRIORITIES = ["normal", "important", "urgent"] as const;
export type UpdatePriority = (typeof UPDATE_PRIORITIES)[number];
export const PRIORITY_LABEL: Record<UpdatePriority, string> = { normal: "Normal", important: "Important", urgent: "Urgent" };
/** Sort order: urgent first, then important, then normal */
export const PRIORITY_RANK: Record<UpdatePriority, number> = { urgent: 0, important: 1, normal: 2 };

/** Who sees an update: every student, or anyone in a chosen batch, or a chosen student */
export type UpdateAudience = { all: true } | { all?: false; batchIds: string[]; studentIds: string[] };

export type UpdateInput = { title: string; message: string; priority: UpdatePriority; audience: UpdateAudience; attachmentId: string | null };

export type UpdateDTO = {
  id: string;
  title: string;
  message: string;
  priority: UpdatePriority;
  audience: UpdateAudience;
  attachment: FileRef | null;
  postedBy: string;
  postedAt: string; // ISO
  editedAt: string | null; // ISO
};
export type AdminUpdateDTO = UpdateDTO & { seen: number; total: number };
export type StudentUpdateDTO = UpdateDTO & { isNew: boolean };

const ids = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).map((x) => String(x).trim()).filter(Boolean))];

/** Checks and tidies an update. It doesn't check that the batches and students exist (the server does). */
export function checkUpdate(input: Partial<UpdateInput>): ({ ok: true } & UpdateInput) | { ok: false; error: string } {
  const title = String(input?.title ?? "").trim();
  if (!title) return { ok: false, error: "Add a title." };
  if (title.length > UPDATE_TITLE_MAX) return { ok: false, error: `Keep the title under ${UPDATE_TITLE_MAX} characters.` };
  const message = String(input?.message ?? "").trim();
  if (!message) return { ok: false, error: "Write the announcement." };
  if (message.length > UPDATE_MESSAGE_MAX) return { ok: false, error: "Keep the announcement under 4,000 characters." };

  const a = input?.audience;
  let audience: UpdateAudience;
  if (a?.all === true) audience = { all: true };
  else {
    const batchIds = ids(a && "batchIds" in a ? a.batchIds : []);
    const studentIds = ids(a && "studentIds" in a ? a.studentIds : []);
    if (!batchIds.length && !studentIds.length) return { ok: false, error: "Choose who should see this announcement." };
    audience = { batchIds, studentIds };
  }
  const priority = input?.priority ?? "normal";
  if (!UPDATE_PRIORITIES.includes(priority)) return { ok: false, error: "Choose a priority." };
  const attachmentId = input?.attachmentId ? String(input.attachmentId) : null;
  return { ok: true, title, message, priority, audience, attachmentId };
}

/** Is this update meant for this student (their current batches)? */
export function meantFor(audience: UpdateAudience, student: { studentId: string; batchIds: string[] }) {
  if (audience.all === true) return true;
  return audience.studentIds.includes(student.studentId) || audience.batchIds.some((b) => student.batchIds.includes(b));
}

/** The message as text with its web addresses as links (rendered as text by React, never as HTML) */
export function messageParts(message: string): { text: string; href?: string }[] {
  const parts: { text: string; href?: string }[] = [];
  let last = 0;
  for (const m of message.matchAll(/https?:\/\/\S+/g)) {
    const url = m[0].replace(/[.,)]+$/, "");
    if (m.index > last) parts.push({ text: message.slice(last, m.index) });
    parts.push({ text: url, href: url });
    last = m.index + url.length;
  }
  if (last < message.length) parts.push({ text: message.slice(last) });
  return parts;
}
