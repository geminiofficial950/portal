"use client";

import Link from "next/link";
import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import toast from "react-hot-toast";
import { CloseIcon, FileIcon, PlusIcon } from "../../_components/icons";
import { submitLmsFeedbackAction } from "../actions";
import {
  AFFECTED,
  AGREEMENT,
  DEVICES,
  FREQUENCIES,
  HANDLING,
  LMS_CONTACT_WAYS,
  LMS_FILES_MAX,
  LMS_SHORT_MAX,
  LMS_TEXT_MAX,
  SATISFACTION,
  STATEMENTS,
  STILL_HAPPENING,
  checkLmsFeedback,
  issueAsked,
  wantsResponse,
  type LmsFeedbackInput,
  type StatementId,
} from "@/lib/lms-feedback-meta";
import type { FileRef } from "@/lib/submission-meta";

const field =
  "w-full rounded-xl border border-[var(--s-line)] bg-[var(--s-card)] px-4 text-base text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink/45 focus:border-[var(--s-dark)] focus:ring-4 focus:ring-[var(--s-dark)]/15";
const SHOT_MAX_BYTES = 10 * 1024 * 1024;
// Every visible word on this page comes from the Stella College LMS Student Feedback Form document.
const SECTIONS = ["About your experience", "How is the portal working for you", "What should we improve", "Future updates and new features", "Would you like a response"] as const;

// "Help us improve your LMS". Every question is optional, but it needs at least one rating or a written comment.
// Nothing is saved until Submit feedback: then the screenshots are uploaded and the answers become a Support ticket.
// Layout: the form on the left; on a laptop the sections and "Need help now?" stay in view on the right.
export default function LmsFeedbackForm({ courses, email, phone }: { courses: string[]; email: string; phone: string }) {
  const [f, setF] = useState<LmsFeedbackInput>({
    // one enrolment: pick it; several: let the student choose (never guess)
    course: courses.length === 1 ? courses[0] : "",
    devices: [],
    frequency: "",
    ratings: {},
    satisfaction: "",
    workingWell: "",
    difficult: "",
    affected: "",
    affectedDetails: "",
    stillHappening: "",
    deadline: "",
    features: "",
    handling: "",
    contactBy: "",
    contactDetail: "",
  });
  const [shots, setShots] = useState<File[]>([]);
  const [sent, setSent] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const set = <K extends keyof LmsFeedbackInput>(k: K, v: LmsFeedbackInput[K]) => setF((p) => ({ ...p, [k]: v }));
  const rate = (id: StatementId, v: string) => setF((p) => ({ ...p, ratings: { ...p.ratings, [id]: v } }));
  const toggleDevice = (d: string) => set("devices", f.devices.includes(d) ? f.devices.filter((x) => x !== d) : [...f.devices, d]);
  // the student's existing details start filled in for the chosen method; they can change them
  const chooseContact = (way: string) => setF((p) => ({ ...p, contactBy: way, contactDetail: way === "Phone" ? phone : email }));

  // which sections have an answer (for the list on the right)
  const done = [
    !!f.course || f.devices.length > 0 || !!f.frequency,
    Object.values(f.ratings).some(Boolean) || !!f.satisfaction,
    !!(f.workingWell.trim() || f.difficult.trim() || f.affected || shots.length),
    !!f.features.trim(),
    !!f.handling,
  ];

  const addShots = (list: FileList | null) => {
    const picked = [...(list ?? [])];
    if (fileInput.current) fileInput.current.value = "";
    const room = LMS_FILES_MAX - shots.length;
    if (picked.length > room) toast.error(`You can add up to ${LMS_FILES_MAX} screenshots.`);
    const ok = picked.slice(0, Math.max(room, 0)).filter((file) => {
      if (!/^image\/(png|jpeg)$/.test(file.type)) {
        toast.error(`${file.name}: use a PNG or JPG screenshot.`);
        return false;
      }
      if (file.size > SHOT_MAX_BYTES) {
        toast.error(`${file.name} is over 10 MB.`);
        return false;
      }
      return true;
    });
    setShots((cur) => [...cur, ...ok]);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // check in the browser first, so nothing is uploaded for a form that can't be sent
    const check = checkLmsFeedback(f);
    if (!check.ok) return void toast.error(check.error);
    start(async () => {
      const fileIds: string[] = [];
      for (const file of shots) {
        try {
          const body = new FormData();
          body.append("file", file);
          const res = await fetch("/api/files", { method: "POST", body });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) return void toast.error(data.error ?? `${file.name} didn’t upload. Try again.`);
          fileIds.push((data as FileRef).id);
        } catch {
          return void toast.error(`${file.name} didn’t upload. Check your connection.`);
        }
      }
      const res = await submitLmsFeedbackAction({ ...f, fileIds });
      if (!res.ok) return void toast.error(res.error);
      setSent(res.ticket.ticketId);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  };

  if (sent) return <Sent ticketId={sent} />;
  const asked = issueAsked(f.affected);

  return (
    <div className="animate-fade-up space-y-6">
      {/* lg: pushed down a little so it sits clear of the Text Style / clock bar in the top-right corner */}
      <header className="max-w-4xl lg:pt-7">
        <p className="text-sm font-semibold text-ink/65">LMS feedback and feature suggestions</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">Help us improve your LMS</h1>
        <p className="mt-3 text-base leading-relaxed text-ink/80">
          Tell us what works, what needs improving and which new features would help you learn. This form takes approximately 3–5 minutes. Participation is
          voluntary, and honest feedback will not affect your assessment results.
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* on a phone "Need help now?" comes before the form; on a laptop it sits on the right */}
        <NeedHelp className="lg:hidden" />

        <form onSubmit={submit} noValidate className="s-card overflow-hidden rounded-[1.75rem] backdrop-blur-xl backdrop-saturate-150">
          <Section n={1}>
            <div className="grid gap-x-8 gap-y-6 xl:grid-cols-2">
              <Field label="Which course is this feedback about?" className="xl:col-span-2">
                {courses.length > 0 ? (
                  <select value={f.course} onChange={(e) => set("course", e.target.value)} className={`${field} h-12`}>
                    <option value="" />
                    {courses.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                ) : (
                  <input value={f.course} onChange={(e) => set("course", e.target.value)} maxLength={200} className={`${field} h-12`} />
                )}
              </Field>
              <Group label="What do you normally use to access the portal?" note="Select all that apply.">
                <div className="flex flex-wrap gap-2">
                  {DEVICES.map((d) => (
                    <Pill key={d} type="checkbox" name="devices" checked={f.devices.includes(d)} onChange={() => toggleDevice(d)}>
                      {d}
                    </Pill>
                  ))}
                </div>
              </Group>
              <Group label="How often do you use the portal?" note="Select one.">
                <div className="flex flex-wrap gap-2">
                  {FREQUENCIES.map((o) => (
                    <Pill key={o} name="frequency" checked={f.frequency === o} onChange={() => set("frequency", o)}>
                      {o}
                    </Pill>
                  ))}
                </div>
              </Group>
            </div>
          </Section>

          <Section n={2}>
            <p className="-mt-2 mb-4 text-sm leading-relaxed text-ink/65">
              For each statement, choose one response: Strongly disagree, Disagree, Neither agree nor disagree, Agree, Strongly agree, or Not used / not
              applicable.
            </p>
            {/* one row per statement with its own dropdown — no wide grid, so it reads the same on a phone */}
            <div className="overflow-hidden rounded-2xl border border-[var(--s-line)] bg-[var(--s-card)]">
              <div aria-hidden className="hidden grid-cols-[minmax(0,1fr)_17rem] gap-4 border-b border-[var(--s-line)] bg-[var(--s-soft)]/60 px-4 py-2.5 text-xs font-semibold text-ink/65 sm:grid">
                <span>Statement</span>
                <span>Your response</span>
              </div>
              <ul className="divide-y divide-[var(--s-line)]">
                {STATEMENTS.map((s) => (
                  <li key={s.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_17rem] sm:items-center sm:gap-4">
                    <label htmlFor={`rate-${s.id}`} className="text-sm font-medium text-ink">
                      {s.text}
                    </label>
                    <select
                      id={`rate-${s.id}`}
                      value={f.ratings[s.id] ?? ""}
                      onChange={(e) => rate(s.id, e.target.value)}
                      className={`${field} h-10 text-sm ${f.ratings[s.id] ? "" : "text-ink/50"}`}
                    >
                      <option value="">Select your response</option>
                      {AGREEMENT.map((a) => (
                        <option key={a} className="text-ink">
                          {a}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            </div>
            <Group label="Overall, how satisfied are you with the LMS?" note="Select one." className="mt-6">
              <div className="flex flex-wrap gap-2">
                {SATISFACTION.map((o) => (
                  <Pill key={o} name="satisfaction" checked={f.satisfaction === o} onChange={() => set("satisfaction", o)}>
                    {o}
                  </Pill>
                ))}
              </div>
            </Group>
          </Section>

          <Section n={3}>
            <div className="grid gap-x-8 gap-y-6 xl:grid-cols-2">
              <Field label="What is working well?" note="Optional written response." counter={`${f.workingWell.length}/${LMS_TEXT_MAX}`}>
                <textarea value={f.workingWell} onChange={(e) => set("workingWell", e.target.value)} rows={5} maxLength={LMS_TEXT_MAX} className={`${field} resize-y py-3 leading-relaxed`} />
              </Field>
              <Field
                label="What has been difficult, confusing or frustrating?"
                note="Tell us where it happened and what you were trying to do. Optional written response."
                counter={`${f.difficult.length}/${LMS_TEXT_MAX}`}
              >
                <textarea value={f.difficult} onChange={(e) => set("difficult", e.target.value)} rows={5} maxLength={LMS_TEXT_MAX} className={`${field} resize-y py-3 leading-relaxed`} />
              </Field>
              <Group label="Has a portal issue affected your learning or ability to submit work?" className="xl:col-span-2">
                <Segmented name="affected" options={AFFECTED} value={f.affected} onChange={(v) => set("affected", v)} />
              </Group>
              {asked && (
                <div className="support-rise grid gap-x-8 gap-y-5 rounded-2xl border border-[var(--s-line)] bg-[var(--s-soft)]/50 p-4 sm:p-5 xl:col-span-2 xl:grid-cols-2">
                  <Field label="If Yes or Unsure, tell us what happened and how it affected you." className="xl:col-span-2">
                    <textarea value={f.affectedDetails} onChange={(e) => set("affectedDetails", e.target.value)} rows={4} maxLength={LMS_TEXT_MAX} className={`${field} resize-y py-3 leading-relaxed`} />
                  </Field>
                  <Group label="Is this issue still happening?">
                    <Segmented name="stillHappening" options={STILL_HAPPENING} value={f.stillHappening} onChange={(v) => set("stillHappening", v)} />
                  </Group>
                  <Field label="Is there a deadline or upcoming class affected?" note="Date and details">
                    <input value={f.deadline} onChange={(e) => set("deadline", e.target.value)} maxLength={LMS_SHORT_MAX} className={`${field} h-12`} />
                  </Field>
                </div>
              )}
              <div className="xl:col-span-2">
                <p className="text-sm font-semibold text-ink">Would you like to attach a screenshot?</p>
                <p className="mt-0.5 text-sm text-ink/65">
                  Optional upload in the portal. Avoid passwords, identity documents, client information or another person’s private details.
                </p>
                <input ref={fileInput} type="file" multiple accept=".png,.jpg,.jpeg,image/png,image/jpeg" aria-label="Would you like to attach a screenshot?" className="sr-only" onChange={(e) => addShots(e.target.files)} />
                {shots.length > 0 && (
                  <ul className="mt-3 divide-y divide-[var(--s-line)] rounded-xl border border-[var(--s-line)] bg-[var(--s-card)]">
                    {shots.map((file, i) => (
                      <li key={`${file.name}-${i}`} className="flex items-center gap-3 py-2 pl-4 pr-2 text-sm text-ink">
                        <FileIcon className="h-4 w-4 shrink-0 text-ink/60" />
                        <span className="min-w-0 flex-1 truncate">{file.name}</span>
                        <button
                          type="button"
                          onClick={() => setShots((cur) => cur.filter((_, j) => j !== i))}
                          aria-label={`Remove ${file.name}`}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink/70 transition-colors hover:bg-[var(--s-soft)] hover:text-ink"
                        >
                          <CloseIcon className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {shots.length < LMS_FILES_MAX && (
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    aria-label="Would you like to attach a screenshot?"
                    className="mt-3 grid h-10 w-10 place-items-center rounded-xl border border-[var(--s-line)] bg-[var(--s-card)] text-ink transition-colors hover:bg-[var(--s-soft)]"
                  >
                    <PlusIcon className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </Section>

          <Section n={4}>
            <Field
              label="What new features or changes would you like us to add to the LMS?"
              note="Write your ideas below. Tell us how they would help you and which improvement matters most to you. This section is optional."
              counter={`${f.features.length}/${LMS_TEXT_MAX}`}
            >
              <textarea value={f.features} onChange={(e) => set("features", e.target.value)} rows={7} maxLength={LMS_TEXT_MAX} className={`${field} resize-y py-3 leading-relaxed`} />
            </Field>
          </Section>

          <Section n={5}>
            <Group label="How would you like us to handle your feedback?" note="Select one.">
              <div className="grid gap-2 xl:grid-cols-2">
                {HANDLING.map((h) => (
                  <Choice key={h.id} name="handling" checked={f.handling === h.id} onChange={() => set("handling", h.id)}>
                    {h.label}
                  </Choice>
                ))}
              </div>
            </Group>
            {wantsResponse(f.handling) && (
              <div className="support-rise mt-6 grid gap-x-8 gap-y-5 rounded-2xl border border-[var(--s-line)] bg-[var(--s-soft)]/50 p-4 sm:p-5 xl:grid-cols-2 xl:items-start">
                <Group label="If a response is requested, select your preferred contact method.">
                  <Segmented name="contactBy" options={LMS_CONTACT_WAYS} value={f.contactBy} onChange={chooseContact} />
                </Group>
                {f.contactBy && (
                  <Field label="Contact details">
                    <input
                      type={f.contactBy === "Phone" ? "tel" : "email"}
                      value={f.contactDetail}
                      onChange={(e) => set("contactDetail", e.target.value)}
                      maxLength={200}
                      autoComplete={f.contactBy === "Phone" ? "tel" : "email"}
                      className={`${field} h-12`}
                    />
                  </Field>
                )}
              </div>
            )}
          </Section>

          <section aria-labelledby="lms-privacy" className="border-t border-[var(--s-line)] px-5 py-6 sm:px-7">
            <h2 id="lms-privacy" className="text-base font-semibold text-ink">
              Privacy notice
            </h2>
            <p className="mt-2 max-w-4xl text-sm leading-relaxed text-ink/75">
              This feedback is linked to your student account. Authorised staff will use it to review the LMS, provide any requested assistance and identify
              improvements. Relevant details may be shared with staff responsible for resolving the issue. Feedback reports should avoid identifying individual
              students wherever practical.
            </p>
          </section>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--s-line)] bg-[var(--s-soft)]/60 px-5 py-4 sm:px-7">
            <Link href="/dashboard/tickets" className="rounded-full px-5 py-3 text-base font-semibold text-ink transition-colors hover:bg-[var(--s-soft)]">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={busy}
              aria-busy={busy}
              className="rounded-full bg-[var(--s-dark)] px-8 py-3 text-base font-semibold text-white transition-[opacity,transform] hover:opacity-90 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
            >
              Submit feedback
            </button>
          </div>
        </form>

        <aside className="hidden space-y-4 lg:sticky lg:top-4 lg:block">
          <nav aria-label="Help us improve your LMS" className="s-card rounded-[1.5rem] p-5">
            <ol className="relative space-y-1">
              {/* the rail joining the numbers */}
              <span aria-hidden className="absolute bottom-4 left-[15px] top-4 w-px bg-[var(--s-line)]" />
              {SECTIONS.map((title, i) => (
                <li key={title}>
                  <a href={`#lms-s${i + 1}`} className="relative flex items-center gap-3 rounded-lg py-1.5 text-sm text-ink/80 transition-colors hover:text-ink">
                    <span
                      className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full border text-sm font-semibold tabular-nums transition-colors ${
                        done[i] ? "border-[var(--s-dark)] bg-[var(--s-dark)] text-white" : "border-[var(--s-line)] bg-[var(--s-card)] text-ink/70"
                      }`}
                    >
                      {i + 1}
                    </span>
                    {title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <NeedHelp />
        </aside>
      </div>
    </div>
  );
}

function NeedHelp({ className = "" }: { className?: string }) {
  return (
    <div role="note" className={`s-card rounded-[1.5rem] p-5 text-sm leading-relaxed text-ink/80 ${className}`}>
      <p className="text-base font-semibold text-ink">Need help now?</p>
      <p className="mt-1.5">
        Select{" "}
        <Link href="/dashboard/tickets" className="font-semibold text-ink underline underline-offset-2">
          Get student support
        </Link>
        . To make a formal complaint or appeal a decision, select{" "}
        <Link href="/dashboard/tickets/concerns" className="font-semibold text-ink underline underline-offset-2">
          Complaints and appeals
        </Link>
        . You can also raise a concern through this form.
      </p>
    </div>
  );
}

function Section({ n, children }: { n: number; children: ReactNode }) {
  return (
    <section id={`lms-s${n}`} aria-labelledby={`lms-s${n}-title`} className="scroll-mt-6 border-t border-[var(--s-line)] px-5 py-6 first:border-t-0 sm:px-7 sm:py-7">
      <h2 id={`lms-s${n}-title`} className="mb-5 flex items-center gap-3 text-lg font-semibold text-ink">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[var(--s-line)] text-sm tabular-nums text-ink/70">{n}</span>
        {SECTIONS[n - 1]}
      </h2>
      {children}
    </section>
  );
}

// a labelled input: label on top, an optional note under it
function Field({ label, note, counter, className = "", children }: { label: string; note?: string; counter?: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold text-ink">{label}</span>
        {counter && <span className="shrink-0 text-xs tabular-nums text-ink/55">{counter}</span>}
      </span>
      {children}
      {note && <span className="mt-1.5 block text-sm text-ink/60">{note}</span>}
    </label>
  );
}

// a labelled group of choices
function Group({ label, note, className = "", children }: { label: string; note?: string; className?: string; children: ReactNode }) {
  return (
    <fieldset className={className}>
      <legend className="mb-2 text-sm font-semibold text-ink">
        {label}
        {note && <span className="ml-1.5 font-normal text-ink/60">{note}</span>}
      </legend>
      {children}
    </fieldset>
  );
}

// a choice drawn as a pill that wraps onto the next line — radio or checkbox underneath
function Pill({ type = "radio", name, checked, onChange, children }: { type?: "radio" | "checkbox"; name: string; checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label
      className={`inline-flex min-h-10 cursor-pointer items-center rounded-full border px-4 py-2 text-sm font-medium transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-[var(--s-dark)]/20 ${
        checked ? "border-[var(--s-dark)] bg-[var(--s-dark)] text-white" : "border-[var(--s-line)] bg-[var(--s-card)] text-ink hover:bg-[var(--s-soft)]"
      }`}
    >
      <input type={type} name={name} checked={checked} onChange={onChange} className="sr-only" />
      {children}
    </label>
  );
}

// a radio card for the longer handling choices
function Choice({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label
      className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium text-ink transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-[var(--s-dark)]/20 ${
        checked ? "border-[var(--s-dark)]/40 bg-[var(--s-soft)]" : "border-[var(--s-line)] bg-[var(--s-card)] hover:bg-[var(--s-soft)]"
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition-colors ${checked ? "border-[var(--s-dark)]" : "border-ink/30"}`}>
        {checked && <span className="h-2.5 w-2.5 rounded-full bg-[var(--s-dark)]" />}
      </span>
      {children}
    </label>
  );
}

// Yes / No / Unsure, contact method: real radio buttons drawn as a segmented control
function Segmented({ name, options, value, onChange }: { name: string; options: readonly string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[var(--s-line)] bg-[var(--s-soft)] p-1">
      {options.map((o) => (
        <label
          key={o}
          className={`min-w-20 cursor-pointer rounded-lg px-4 py-2 text-center text-sm font-semibold transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-[var(--s-dark)]/20 ${
            value === o ? "bg-[var(--s-dark)] text-white shadow-sm" : "text-ink/80 hover:text-ink"
          }`}
        >
          <input type="radio" name={name} value={o} checked={value === o} onChange={() => onChange(o)} className="sr-only" />
          {o}
        </label>
      ))}
    </div>
  );
}

// The confirmation, in the document's wording
function Sent({ ticketId }: { ticketId: string }) {
  return (
    <div className="animate-fade-up mx-auto max-w-2xl lg:pt-7">
      <div className="s-card rounded-[1.75rem] p-6 text-center sm:p-8">
        <p className="text-xl font-semibold text-ink sm:text-2xl">Thank you for helping us improve your learning experience.</p>
        <p className="mt-3 text-base leading-relaxed text-ink/80">
          Your reference is <span className="font-semibold tabular-nums text-ink">{ticketId}</span>. If you requested assistance or a response, we will contact you
          using your selected method. Feature suggestions will be considered when planning improvements; submitting a request does not guarantee it will be
          added.
        </p>
        <div className="mt-6 flex justify-center">
          <Link href="/dashboard/tickets" className="rounded-full bg-[var(--s-dark)] px-6 py-3 text-base font-semibold text-white transition-opacity hover:opacity-90">
            Get student support
          </Link>
        </div>
      </div>
    </div>
  );
}
