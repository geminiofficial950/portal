"use client";

import Link from "next/link";
import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import toast from "react-hot-toast";
import { BackIcon, CheckIcon, CloseIcon, FileIcon, PhoneIcon, PlusIcon } from "../../_components/icons";
import { submitConcernAction } from "../actions";
import {
  CONCERN_ACTIONS,
  CONCERN_CATEGORIES,
  CONCERN_FILES_MAX,
  CONCERN_ROLES,
  CONCERN_SHORT_MAX,
  CONCERN_TEXT_MAX,
  CONTACT_WAYS,
  checkConcern,
  type ConcernInput,
} from "@/lib/concern-meta";
import { FILE_RULES, type FileRef } from "@/lib/submission-meta";

type Me = { fullName: string; studentId: string; email: string; phone: string; course: string };

const field =
  "w-full rounded-xl border border-[var(--s-line)] bg-[var(--s-card)] px-4 text-base text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink/45 focus:border-[var(--s-dark)] focus:ring-4 focus:ring-[var(--s-dark)]/15";
const SECTIONS = ["What would you like to do?", "Your details", "What is it about?", "Support", "What happens next", "Privacy and declaration"] as const;

const melbourneToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

// The Student Feedback and Concerns Form (Complaint Policy and Procedure V2.0 2026). Nothing is saved until Submit:
// then the supporting documents are uploaded and the form becomes a Support ticket for the college.
// Layout: one form surface with its six sections, and beside it (laptop) the safety note and a progress rail.
export default function ConcernForm({ me }: { me: Me }) {
  const [f, setF] = useState<ConcernInput>({
    action: "",
    fullName: me.fullName,
    studentId: me.studentId,
    email: me.email,
    phone: me.phone,
    role: "Current student",
    course: me.course,
    contactBy: me.email ? "Email" : "",
    category: "",
    happenedOn: "",
    what: "",
    who: "",
    outcome: "",
    raisedBefore: "",
    raisedWith: "",
    urgent: "",
    supportPerson: "",
    adjustments: "",
    declaration: false,
  });
  const [files, setFiles] = useState<File[]>([]);
  const [sent, setSent] = useState<{ ticketId: string; formal: boolean } | null>(null);
  const [busy, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const set = <K extends keyof ConcernInput>(k: K, v: ConcernInput[K]) => setF((p) => ({ ...p, [k]: v }));
  const nameNeeded = f.action === "concern" || f.action === "complaint";

  // which sections have their required answers (for the progress rail); section 5 is reading only
  const done = [
    !!f.action,
    (!nameNeeded || !!f.fullName.trim()) && (f.contactBy !== "Email" || !!f.email.trim()) && (f.contactBy !== "Phone" || !!f.phone.trim()),
    !!f.category && !!f.what.trim(),
    !!f.urgent,
    null,
    f.declaration,
  ];

  const addFiles = (list: FileList | null) => {
    const picked = [...(list ?? [])];
    if (fileInput.current) fileInput.current.value = "";
    const room = CONCERN_FILES_MAX - files.length;
    if (picked.length > room) toast.error(`You can add up to ${CONCERN_FILES_MAX} documents.`);
    const ok = picked.slice(0, Math.max(room, 0)).filter((file) => {
      const ext = file.name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? "";
      if (!FILE_RULES.accept.split(",").includes(ext)) {
        toast.error(`${file.name}: use ${FILE_RULES.label.split(" · ")[0]}.`);
        return false;
      }
      if (file.size > FILE_RULES.maxBytes) {
        toast.error(`${file.name} is over 10 MB.`);
        return false;
      }
      return true;
    });
    setFiles((cur) => [...cur, ...ok]);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // check in the browser first, so nothing is uploaded for a form that can't be sent
    const check = checkConcern(f, melbourneToday());
    if (!check.ok) return void toast.error(check.error);
    start(async () => {
      const fileIds: string[] = [];
      for (const file of files) {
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
      const res = await submitConcernAction({ ...f, fileIds });
      if (!res.ok) return void toast.error(res.error);
      setSent({ ticketId: res.ticket.ticketId, formal: f.action === "complaint" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  };

  if (sent) return <Sent ticketId={sent.ticketId} formal={sent.formal} />;

  return (
    <div className="animate-fade-up space-y-6">
      {/* lg: pushed down a little so it sits clear of the Text Style / clock bar in the top-right corner */}
      <header className="max-w-3xl lg:pt-7">
        <Link href="/dashboard/tickets" className="inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-ink/80 transition-colors hover:text-ink">
          <BackIcon className="h-4 w-4" />
          Student support
        </Link>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">Student Feedback and Concerns Form</h1>
        <p className="mt-1.5 text-sm text-ink/65">Stella College | Training Practical Solutions Consultancy Pty Ltd | RTO 41290</p>
        <p className="mt-3 text-base leading-relaxed text-ink/80">
          We want to hear from you. Use this form to give feedback, raise a concern, or lodge a formal complaint about your training, assessment, our staff or
          our services. There is no cost at any stage, and you will not be disadvantaged for speaking up.
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        {/* the safety note comes first on a phone; on a laptop it stays in view beside the form */}
        <Safety className="lg:hidden" />

        <form onSubmit={submit} noValidate className="s-card overflow-hidden rounded-[1.75rem] backdrop-blur-xl backdrop-saturate-150">
          <Section n={1}>
            <fieldset>
              <legend className="mb-3 text-sm font-semibold text-ink">
                Choose one
                <Req />
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {CONCERN_ACTIONS.map((a) => (
                  <Choice key={a.id} name="action" checked={f.action === a.id} onChange={() => set("action", a.id)}>
                    {a.label}
                  </Choice>
                ))}
              </div>
            </fieldset>
            <p className="mt-3 text-sm leading-relaxed text-ink/70">
              Not sure? Choose “Raise a concern”. We aim to sort out concerns within 5 business days, and if that doesn’t work, we’ll help you lodge a formal
              complaint.
            </p>
          </Section>

          <Section n={2}>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name" required={nameNeeded} note="Optional for compliments and feedback, required for a concern or formal complaint" className="sm:col-span-2">
                <input value={f.fullName} onChange={(e) => set("fullName", e.target.value)} maxLength={120} autoComplete="name" className={`${field} h-12`} />
              </Field>
              <Field label="Student ID" note="If you are a current student">
                <input value={f.studentId} onChange={(e) => set("studentId", e.target.value)} maxLength={40} className={`${field} h-12`} />
              </Field>
              <Field label="I am a">
                <select value={f.role} onChange={(e) => set("role", e.target.value)} className={`${field} h-12`}>
                  {CONCERN_ROLES.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </Field>
              <Field label="Email" required={f.contactBy === "Email"} note="Required if you would like a reply">
                <input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} maxLength={200} autoComplete="email" className={`${field} h-12`} />
              </Field>
              <Field label="Phone" required={f.contactBy === "Phone"}>
                <input type="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} maxLength={30} autoComplete="tel" className={`${field} h-12`} />
              </Field>
              <Field label="Course or unit you are enrolled in" className="sm:col-span-2">
                <input value={f.course} onChange={(e) => set("course", e.target.value)} maxLength={200} className={`${field} h-12`} />
              </Field>
              <Group label="Preferred way to contact you" className="sm:col-span-2">
                <Segmented name="contactBy" options={CONTACT_WAYS} value={f.contactBy} onChange={(v) => set("contactBy", v)} />
              </Group>
            </div>
          </Section>

          <Section n={3}>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Category" required>
                <select value={f.category} onChange={(e) => set("category", e.target.value)} required className={`${field} h-12`}>
                  <option value="">Select a category</option>
                  {CONCERN_CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Date it happened" note="If it relates to a particular event">
                <input type="date" max={melbourneToday()} value={f.happenedOn} onChange={(e) => set("happenedOn", e.target.value)} className={`${field} h-12`} />
              </Field>
              <Field label="Tell us what happened or what you would like us to know" required className="sm:col-span-2" counter={`${f.what.length}/${CONCERN_TEXT_MAX}`}>
                <textarea value={f.what} onChange={(e) => set("what", e.target.value)} required rows={6} maxLength={CONCERN_TEXT_MAX} className={`${field} resize-y py-3 leading-relaxed`} />
              </Field>
              <Field label="Who was involved" note="If anyone" className="sm:col-span-2">
                <input value={f.who} onChange={(e) => set("who", e.target.value)} maxLength={CONCERN_SHORT_MAX} className={`${field} h-12`} />
              </Field>
              <Field label="What outcome would you like?" className="sm:col-span-2">
                <textarea value={f.outcome} onChange={(e) => set("outcome", e.target.value)} rows={3} maxLength={CONCERN_SHORT_MAX} className={`${field} resize-y py-3 leading-relaxed`} />
              </Field>
              <Group label="Have you already raised this with a staff member or trainer?" className="sm:col-span-2">
                <Segmented name="raisedBefore" options={["Yes", "No"]} value={f.raisedBefore} onChange={(v) => set("raisedBefore", v)} />
              </Group>
              <Field label="If yes, who did you speak to and when?" className="sm:col-span-2">
                <input
                  value={f.raisedWith}
                  onChange={(e) => set("raisedWith", e.target.value)}
                  disabled={f.raisedBefore === "No"}
                  maxLength={CONCERN_SHORT_MAX}
                  className={`${field} h-12 disabled:cursor-not-allowed disabled:opacity-50`}
                />
              </Field>
              <div className="sm:col-span-2">
                <p className="text-sm font-semibold text-ink">Supporting documents</p>
                <p className="mt-0.5 text-sm text-ink/65">Optional, for example emails, screenshots or photos (up to {CONCERN_FILES_MAX}, uploaded only when you submit)</p>
                <input ref={fileInput} type="file" multiple accept={FILE_RULES.accept} aria-label="Add supporting documents" className="sr-only" onChange={(e) => addFiles(e.target.files)} />
                {files.length > 0 && (
                  <ul className="mt-3 divide-y divide-[var(--s-line)] rounded-xl border border-[var(--s-line)] bg-[var(--s-card)]">
                    {files.map((file, i) => (
                      <li key={`${file.name}-${i}`} className="flex items-center gap-3 py-2 pl-4 pr-2 text-sm text-ink">
                        <FileIcon className="h-4 w-4 shrink-0 text-ink/60" />
                        <span className="min-w-0 flex-1 truncate">{file.name}</span>
                        <span className="shrink-0 tabular-nums text-ink/60">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
                        <button
                          type="button"
                          onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))}
                          aria-label={`Remove ${file.name}`}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink/70 transition-colors hover:bg-[var(--s-soft)] hover:text-ink"
                        >
                          <CloseIcon className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {files.length < CONCERN_FILES_MAX && (
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--s-line)] bg-[var(--s-card)] px-4 text-sm font-semibold text-ink transition-colors hover:bg-[var(--s-soft)]"
                  >
                    <PlusIcon className="h-4 w-4" />
                    Choose files
                  </button>
                )}
                <p className="mt-2 text-xs text-ink/60">{FILE_RULES.label}</p>
              </div>
            </div>
          </Section>

          <Section n={4}>
            <div className="space-y-5">
              <Group label="Is this urgent or about someone’s safety?" required>
                <Segmented name="urgent" options={["Yes", "No"]} value={f.urgent} onChange={(v) => set("urgent", v)} />
                {f.urgent === "Yes" && (
                  <p className="support-rise mt-3 rounded-xl border border-rose-300/70 bg-rose-50 px-4 py-3 text-sm text-rose-950">
                    If someone is in immediate danger, call 000 now. On campus, also tell your trainer or a staff member straight away.
                  </p>
                )}
              </Group>
              <Group label="Would you like a support person with you at any meeting about this?">
                <Segmented name="supportPerson" options={["Yes", "No"]} value={f.supportPerson} onChange={(v) => set("supportPerson", v)} />
              </Group>
              <Field label="Do you need any help or adjustments to take part, such as an interpreter or accessible format?">
                <input value={f.adjustments} onChange={(e) => set("adjustments", e.target.value)} maxLength={CONCERN_SHORT_MAX} className={`${field} h-12`} />
              </Field>
            </div>
          </Section>

          <Section n={5}>
            <NextSteps />
          </Section>

          <Section n={6}>
            <p className="text-sm leading-relaxed text-ink/80">
              Stella College collects this information to respond to your feedback or complaint and to improve our services. It is kept confidential, stored
              securely and shared only with the staff who need it to resolve the matter, or as required by law. Concerns about a person are handled fairly, and
              everyone involved has a chance to be heard.
            </p>
            <label
              className={`mt-4 flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition-colors ${
                f.declaration ? "border-emerald-500/50 bg-emerald-500/10" : "border-[var(--s-line)] bg-[var(--s-card)] hover:bg-[var(--s-soft)]"
              }`}
            >
              <input type="checkbox" checked={f.declaration} onChange={(e) => set("declaration", e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--s-dark)]" />
              <span className="text-sm font-semibold text-ink">
                I confirm the information I have given is true and correct to the best of my knowledge.
                <Req />
              </span>
            </label>
          </Section>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--s-line)] bg-[var(--s-soft)]/60 px-5 py-4 sm:px-7">
            <p className="text-sm text-ink/70">
              <span className="text-rose-700">*</span> Required
            </p>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-[var(--s-dark)] px-8 py-3 text-base font-semibold text-white transition-[opacity,transform] hover:opacity-90 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60 sm:w-auto"
            >
              {busy ? "Sending…" : "Submit"}
            </button>
          </div>
        </form>

        <aside className="hidden space-y-4 lg:sticky lg:top-4 lg:block">
          <Safety />
          <nav aria-label="Form sections" className="s-card rounded-[1.5rem] p-5">
            <p className="text-base font-semibold text-ink">Form progress</p>
            <ol className="relative mt-3 space-y-1">
              {/* the rail joining the numbers */}
              <span aria-hidden className="absolute bottom-4 left-[15px] top-4 w-px bg-[var(--s-line)]" />
              {SECTIONS.map((title, i) => (
                <li key={title}>
                  <a href={`#concern-s${i + 1}`} className="relative flex items-center gap-3 rounded-lg py-1.5 text-sm text-ink/80 transition-colors hover:text-ink">
                    <Marker n={i + 1} done={done[i]} />
                    {title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>
      </div>

      <p className="pb-2 text-xs text-ink/55">
        Stella College Student Feedback and Concerns Form | Version 0.2 DRAFT | 24 November 2026 | Aligned to Complaint Policy and Procedure V2.0 2026
      </p>
    </div>
  );
}

function Req() {
  return (
    <span className="text-rose-700" aria-hidden>
      {" "}
      *
    </span>
  );
}

// a section number: quiet ring, filled with a tick once the section has its required answers
function Marker({ n, done }: { n: number; done: boolean | null }) {
  return (
    <span
      className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full border text-sm font-semibold tabular-nums transition-colors ${
        done ? "border-[var(--s-dark)] bg-[var(--s-dark)] text-white" : "border-[var(--s-line)] bg-[var(--s-card)] text-ink/70"
      }`}
    >
      {done ? <CheckIcon className="h-4 w-4" /> : n}
    </span>
  );
}

function Section({ n, children }: { n: number; children: ReactNode }) {
  return (
    <section id={`concern-s${n}`} aria-labelledby={`concern-s${n}-title`} className="scroll-mt-6 border-t border-[var(--s-line)] px-5 py-6 first:border-t-0 sm:px-7 sm:py-7">
      <h2 id={`concern-s${n}-title`} className="mb-5 flex items-center gap-3 text-lg font-semibold text-ink">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[var(--s-line)] text-sm tabular-nums text-ink/70">{n}</span>
        {SECTIONS[n - 1]}
      </h2>
      {children}
    </section>
  );
}

// a labelled input: label on top, an optional note under it
function Field({ label, required, note, counter, className = "", children }: { label: string; required?: boolean; note?: string; counter?: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold text-ink">
          {label}
          {required && <Req />}
        </span>
        {counter && <span className="shrink-0 text-xs tabular-nums text-ink/55">{counter}</span>}
      </span>
      {children}
      {note && <span className="mt-1.5 block text-sm text-ink/60">{note}</span>}
    </label>
  );
}

// a labelled group of choices
function Group({ label, required, className = "", children }: { label: string; required?: boolean; className?: string; children: ReactNode }) {
  return (
    <fieldset className={className}>
      <legend className="mb-2 text-sm font-semibold text-ink">
        {label}
        {required && <Req />}
      </legend>
      {children}
    </fieldset>
  );
}

// A big tappable radio card
function Choice({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label
      className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-base font-medium text-ink transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-[var(--s-dark)]/20 ${
        checked ? "border-emerald-500/50 bg-emerald-500/10" : "border-[var(--s-line)] bg-[var(--s-card)] hover:bg-[var(--s-soft)]"
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition-colors ${checked ? "border-[var(--s-dark)] bg-[var(--s-dark)] text-white" : "border-ink/30"}`}>
        {checked && <CheckIcon className="h-3 w-3" />}
      </span>
      {children}
    </label>
  );
}

// Yes / No, Email / Phone: real radio buttons drawn as a segmented control
function Segmented({ name, options, value, onChange }: { name: string; options: readonly string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex gap-1 rounded-xl border border-[var(--s-line)] bg-[var(--s-soft)] p-1">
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

function Safety({ className = "" }: { className?: string }) {
  return (
    <div role="note" className={`rounded-[1.5rem] border border-rose-300/70 bg-rose-50 p-5 text-rose-950 ${className}`}>
      <p className="flex items-center gap-2 text-base font-semibold">
        <PhoneIcon className="h-5 w-5 shrink-0" />
        In danger? Call <a href="tel:000" className="underline underline-offset-2">000</a>
      </p>
      <p className="mt-1.5 text-sm leading-relaxed">
        If someone is in immediate danger, call 000. For an urgent safety matter on campus, tell your trainer or a staff member straight away as well as using
        this form.
      </p>
    </div>
  );
}

function NextSteps() {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-ink/80">
      <ol className="space-y-3">
        {[
          "We record your submission in our register and send you a written acknowledgement.",
          "For a formal complaint, we start working on it within 2 business days and give you the name of your contact person and the expected timeframe.",
          "You can present your case and bring a support person to any meeting.",
          "We aim to give you a written decision with reasons within 20 working days. If it will take longer, we will tell you why in writing and keep you updated.",
        ].map((t, i) => (
          <li key={i} className="flex gap-3">
            <span className="w-4 shrink-0 text-right font-semibold tabular-nums text-ink/55">{i + 1}</span>
            <span>{t}</span>
          </li>
        ))}
        <li className="flex gap-3">
          <span className="w-4 shrink-0 text-right font-semibold tabular-nums text-ink/55">5</span>
          <span>
            If you are not happy with the outcome, you can ask for a review by a senior person who was not involved, lodge an appeal under our Appeals Policy,
            or go to an independent body at no cost: the Resolution Institute (
            <a href="https://resolution.institute" target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline underline-offset-2">
              resolution.institute
            </a>
            ,{" "}
            <a href="tel:1800651650" className="font-semibold text-ink underline underline-offset-2">
              1800 651 650
            </a>
            ) or the Australian Skills Quality Authority (
            <a href="https://asqa.gov.au" target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline underline-offset-2">
              asqa.gov.au
            </a>
            ).
          </span>
        </li>
      </ol>
      <p className="pl-7">Full details are in the Stella College Complaint Policy and Procedure.</p>
    </div>
  );
}

function Sent({ ticketId, formal }: { ticketId: string; formal: boolean }) {
  return (
    <div className="animate-fade-up mx-auto max-w-2xl space-y-6 lg:pt-7">
      <div className="s-card rounded-[1.75rem] p-6 text-center sm:p-8">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-600 text-white">
          <CheckIcon className="h-7 w-7" />
        </span>
        <h1 className="mt-4 text-2xl font-bold text-ink sm:text-3xl">We’ve received it</h1>
        <p className="mt-2 text-base text-ink/80">
          Your reference is <span className="font-semibold tabular-nums text-ink">{ticketId}</span>.{" "}
          {formal
            ? "We’ll start working on your formal complaint within 2 business days and tell you who your contact person is."
            : "We’ll be in touch, and we aim to sort out concerns within 5 business days."}
        </p>
        <p className="mt-2 text-sm text-ink/65">You can follow it, and any replies, under Student support → Your bookings</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/dashboard/tickets" className="rounded-full bg-[var(--s-dark)] px-6 py-3 text-base font-semibold text-white transition-opacity hover:opacity-90">
            Back to Student support
          </Link>
          <Link href="/dashboard" className="rounded-full border border-[var(--s-line)] px-6 py-3 text-base font-semibold text-ink transition-colors hover:bg-[var(--s-soft)]">
            Go to Dashboard
          </Link>
        </div>
      </div>
      <section className="s-card rounded-[1.5rem] p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-ink">What happens next</h2>
        <NextSteps />
      </section>
    </div>
  );
}
