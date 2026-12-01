"use client";

import Link from "next/link";
import { useState } from "react";
import { flushSync } from "react-dom";
import { initials } from "@/lib/format";
import { messageParts, PRIORITY_LABEL, type StudentUpdateDTO, type UpdatePriority } from "@/lib/update-meta";
import AttachmentViewer from "../updates/AttachmentViewer";
import ExpiryLabel from "./ExpiryLabel";
import { ArrowRightIcon, ClipboardIcon, CompressIcon, ExpandIcon, FileIcon, HomeIcon, MailIcon, PhoneIcon, ShieldIcon, TicketIcon } from "./icons";

export type TopCardStudent = {
  name: string;
  studentId: string;
  requests: number;
  email?: string;
  phone?: string;
  state?: string;
  status?: string;
};

type Mode = "split" | "profile" | "announcements";

const PILL: Record<UpdatePriority, string> = { normal: "", important: "bg-amber-100 text-amber-900", urgent: "bg-rose-100 text-rose-800" };
const day = (iso: string) => new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", timeZone: "Australia/Melbourne" }).format(new Date(iso));
const ghost =
  "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--s-line)] bg-[var(--s-soft)] px-3.5 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-[var(--s-badge-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--s-dark)]";
const textBtn = "-ml-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-ink top-card-press hover:bg-[var(--s-soft)]";

const Chevron = ({ up = false }: { up?: boolean }) => (
  <svg aria-hidden viewBox="0 0 24 24" className={`size-4 ${up ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

// The top of the student dashboard: ONE card. Normally it's split — the student's ID and requests on the left, their
// latest announcement on the right. "Show more" on either side lets that side take the whole card (the profile as
// it always looked, or every announcement in full); "Show less" splits it again. Seeing announcements here doesn't
// mark them read — only the Announcements page does.
export default function DashboardTopCard({ student, announcements }: { student: TopCardStudent; announcements: StudentUpdateDTO[] }) {
  const [mode, setModeRaw] = useState<Mode>("split");
  const [viewing, setViewing] = useState<StudentUpdateDTO | null>(null); // the announcement whose attachment is open
  const fresh = announcements.filter((a) => a.isNew).length;

  // Morph between layouts with a View Transition: the card resizes, the avatar / name / toggle / announcements
  // header glide to their new spots, the side that's going away slides off and the new details fade in.
  // Falls back to an instant swap (plus the CSS stagger) where unsupported or when reduced motion is on.
  const setMode = (next: Mode) => {
    if (typeof document.startViewTransition !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setModeRaw(next);
      return;
    }
    const root = document.documentElement;
    root.dataset.tc = `${mode}-${next}`;
    const vt = document.startViewTransition(() => flushSync(() => setModeRaw(next)));
    vt.finished.finally(() => {
      if (root.dataset.tc === `${mode}-${next}`) delete root.dataset.tc;
    });
  };

  return (
    <section aria-label="My details and announcements" style={{ viewTransitionName: "tc-card" }} className="s-card @container rounded-[1.75rem] p-5 sm:p-6">
      {mode === "split" && (
        <div key="split" style={{ viewTransitionName: "tc-body" }} className="grid gap-5 @[40rem]:grid-cols-2 @[40rem]:gap-0">
          <div style={{ viewTransitionName: "tc-me-col" }} className="min-w-0 @[40rem]:pr-6">
            <div className="flex items-start gap-3">
              <Identity name={student.name} />
              <IconToggle open={false} onClick={() => setMode("profile")} />
            </div>
            <dl className="mt-5 grid gap-x-5 gap-y-4 border-t border-[var(--s-line)] pt-4 @[26rem]:grid-cols-2">
              <Field label="Student ID" value={student.studentId} icon={ClipboardIcon} />
              <Field label="Student portal requests" value={student.requests} icon={TicketIcon} href="/dashboard/requests" />
            </dl>
          </div>
          <div style={{ viewTransitionName: "tc-ann-col" }} className="min-w-0 border-t border-[var(--s-line)] pt-5 @[40rem]:border-l @[40rem]:border-t-0 @[40rem]:pl-6 @[40rem]:pt-0">
            <AnnouncementsHeader fresh={fresh} />
            {announcements.length === 0 ? (
              <p className="mt-4 text-sm text-ink/70">No announcements yet. College news will show here.</p>
            ) : (
              <>
                <ul className="mt-4 divide-y divide-[var(--s-line)] border-t border-[var(--s-line)] pt-3">
                  {announcements.slice(0, 1).map((a) => (
                    <Item key={a.id} a={a} short onView={() => setViewing(a)} />
                  ))}
                </ul>
                <button type="button" onClick={() => setMode("announcements")} aria-expanded={false} className={`${textBtn} mt-3`}>
                  {announcements.length > 1 ? `Show all (${announcements.length})` : "Show more"} <Chevron />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {mode === "profile" && (
        <div key="profile" style={{ viewTransitionName: "tc-body" }}>
          <div className="flex flex-wrap items-center gap-4 @[26rem]:flex-nowrap">
            <Identity name={student.name} large />
            <div className="flex w-full items-center gap-2 @[26rem]:w-auto">
              <Link href="/dashboard/course" className={ghost}>
                My Courses
                <ArrowRightIcon className="size-4 -rotate-45" />
              </Link>
              <IconToggle open onClick={() => setMode("split")} />
            </div>
          </div>
          <dl className="tc-stagger mt-5 grid gap-x-5 gap-y-4 border-t border-[var(--s-line)] pt-4 @[23rem]:grid-cols-2 @[43rem]:grid-cols-3">
            <Field label="Student ID" value={student.studentId} icon={ClipboardIcon} />
            <Field label="Email" value={student.email} icon={MailIcon} />
            <Field label="Phone" value={student.phone} icon={PhoneIcon} />
            <Field label="State" value={student.state} icon={HomeIcon} />
            <Field label="Account status" value={student.status} icon={ShieldIcon} />
            <Field label="Student portal requests" value={student.requests} icon={TicketIcon} href="/dashboard/requests" />
          </dl>
        </div>
      )}

      {mode === "announcements" && (
        <div key="announcements" style={{ viewTransitionName: "tc-body" }}>
          <AnnouncementsHeader fresh={fresh} />
          <ul className="tc-stagger mt-4 divide-y divide-[var(--s-line)] border-t border-[var(--s-line)] pt-3">
            {announcements.map((a) => (
              <Item key={a.id} a={a} onView={() => setViewing(a)} />
            ))}
          </ul>
          <button type="button" onClick={() => setMode("split")} aria-expanded className={`${textBtn} mt-4`}>
            Show less <Chevron up />
          </button>
        </div>
      )}
      {viewing?.attachment && <AttachmentViewer key={viewing.id} updateId={viewing.id} file={viewing.attachment} onClose={() => setViewing(null)} />}
    </section>
  );
}

// the round expand / collapse button on the top-right of the profile side
function IconToggle({ open, onClick }: { open: boolean; onClick: () => void }) {
  const Icon = open ? CompressIcon : ExpandIcon;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={open ? "Show less details" : "Show all my details"}
      title={open ? "Show less" : "Show all details"}
      style={{ viewTransitionName: "tc-toggle" }}
      className="grid size-10 shrink-0 place-items-center rounded-full border border-[var(--s-line)] bg-[var(--s-soft)] text-ink top-card-press hover:bg-[var(--s-badge-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--s-dark)]"
    >
      <Icon className="size-4" />
    </button>
  );
}

function Identity({ name, large = false }: { name: string; large?: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-4">
      <span aria-hidden="true" style={{ viewTransitionName: "tc-avatar" }} className="s-profile-avatar grid size-16 shrink-0 place-items-center rounded-2xl text-2xl font-bold">
        {initials(name)}
      </span>
      <div style={{ viewTransitionName: "tc-name" }} className="min-w-0 flex-1">
        <h2 className={`s-student-name wrap-anywhere font-semibold leading-tight ${large ? "text-3xl" : "text-2xl"}`}>{name}</h2>
        <p className="mt-1 text-sm font-medium text-ink/75">Student</p>
      </div>
    </div>
  );
}

function Field({ label, value, icon: Icon, href }: { label: string; value?: string | number; icon: typeof MailIcon; href?: string }) {
  if (value === undefined || value === "") return null;
  return (
    <div className="grid min-w-0 grid-cols-[2rem_minmax(0,1fr)] gap-x-2.5">
      <span aria-hidden="true" className="row-span-2 grid size-8 place-items-center rounded-lg bg-[var(--s-soft)]">
        <Icon className="size-4" />
      </span>
      <dt className="text-xs font-medium text-ink/75">{label}</dt>
      <dd className="wrap-anywhere text-sm font-semibold text-ink">
        {href ? (
          <Link href={href} aria-label={`${label}: ${value}`} className="hover:underline">
            {value}
          </Link>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

function AnnouncementsHeader({ fresh }: { fresh: number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h2 style={{ viewTransitionName: "tc-ann-title" }} className="flex flex-wrap items-center gap-2 text-lg font-semibold text-ink">
        Announcements
        {fresh > 0 && <span className="shrink-0 whitespace-nowrap rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold tabular-nums text-white">{fresh} new</span>}
      </h2>
      <Link href="/dashboard/updates" style={{ viewTransitionName: "tc-open" }} className={ghost}>
        Open
        <ArrowRightIcon className="size-4 -rotate-45" />
      </Link>
    </div>
  );
}

// one announcement: label, date, title and message — two lines of it in the split view, all of it when expanded.
// If it has a file, "View attachment" sits beside the title and opens the same pop-up as the Announcements page.
function Item({ a, short = false, onView }: { a: StudentUpdateDTO; short?: boolean; onView: () => void }) {
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-xs text-ink/65">
            {a.priority !== "normal" && <span className={`rounded-full px-2 py-0.5 font-semibold ${PILL[a.priority]}`}>{PRIORITY_LABEL[a.priority]}</span>}
            {a.isNew && <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">New</span>}
            <time dateTime={a.postedAt}>{day(a.postedAt)}</time>
            <ExpiryLabel expiresOn={a.expiresOn} />
          </p>
          <p className="mt-1 text-base font-semibold leading-snug text-ink">{a.title}</p>
        </div>
        {a.attachment ? (
          <button
            type="button"
            onClick={onView}
            aria-haspopup="dialog"
            aria-label={`View attachment: ${a.attachment.name}`}
            title={a.attachment.name}
            className="top-card-press inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--s-dark)] px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--s-dark)]"
          >
            <FileIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="@[26rem]:hidden">View</span>
            <span className="hidden @[26rem]:inline">View attachment</span>
          </button>
        ) : (
          <span className="shrink-0 whitespace-nowrap pt-1 text-xs text-ink/55">No attachment</span>
        )}
      </div>
      <p className={`mt-0.5 whitespace-pre-line text-sm text-ink/75 ${short ? "line-clamp-2" : ""}`}>
        {messageParts(a.message).map((p, i) =>
          p.href && !short ? (
            <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-ink underline underline-offset-2">
              {p.text}
            </a>
          ) : (
            <span key={i}>{p.text}</span>
          ),
        )}
      </p>
    </li>
  );
}
