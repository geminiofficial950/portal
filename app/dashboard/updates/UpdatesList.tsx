"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FileIcon, PhoneIcon } from "../_components/icons";
import { messageParts, PRIORITY_LABEL, type StudentUpdateDTO, type UpdatePriority } from "@/lib/update-meta";
import { markUpdatesReadAction } from "./actions";
import AttachmentViewer from "./AttachmentViewer";
import ExpiryLabel from "../_components/ExpiryLabel";

const UPDATES_READ_EVENT = "stella:updates-read"; // the menu badge (UpdatesBadge) listens for this

// urgent and important get a small label; normal updates get none
const PILL: Record<UpdatePriority, string> = { normal: "", important: "bg-amber-100 text-amber-900", urgent: "bg-rose-100 text-rose-800" };

// Ways to narrow the list. Each shows how many updates it holds, so the panel also reads as a summary.
const FILTERS = [
  { id: "all", label: "All announcements", test: () => true },
  { id: "new", label: "New", test: (u: StudentUpdateDTO) => u.isNew },
  { id: "urgent", label: "Urgent", test: (u: StudentUpdateDTO) => u.priority === "urgent" },
  { id: "important", label: "Important", test: (u: StudentUpdateDTO) => u.priority === "important" },
  { id: "files", label: "With attachment", test: (u: StudentUpdateDTO) => !!u.attachment },
] as const;
type FilterId = (typeof FILTERS)[number]["id"];

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-AU", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Australia/Melbourne" }).format(new Date(iso));

// The student's Updates: the list on the left, and beside it (laptop) a filter that also counts what's there, plus who
// to ask about an update. Opening the page marks the new ones as read (they keep "New" for this visit) and tells the
// menu badge to refresh.
export default function UpdatesList({ updates }: { updates: StudentUpdateDTO[] }) {
  const unread = updates.filter((u) => u.isNew).map((u) => u.id);
  const unreadKey = unread.join(",");
  const [viewing, setViewing] = useState<StudentUpdateDTO | null>(null); // the update whose attachment is open
  const [filter, setFilter] = useState<FilterId>("all");

  useEffect(() => {
    if (!unreadKey) return;
    let live = true;
    markUpdatesReadAction(unreadKey.split(","))
      .then(() => live && window.dispatchEvent(new Event(UPDATES_READ_EVENT)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [unreadKey]);

  const counts = Object.fromEntries(FILTERS.map((f) => [f.id, updates.filter(f.test).length])) as Record<FilterId, number>;
  const active = FILTERS.find((f) => f.id === filter)!;
  const shown = updates.filter(active.test);

  return (
    <div className="animate-fade-up space-y-6">
      {/* lg: pushed down a little so it sits clear of the Text Style / clock bar in the top-right corner */}
      <header className="lg:pt-7">
        <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Announcements</h1>
        <p className="mt-1.5 text-base text-ink/80">
          News from Stella College{unread.length ? ` · ${unread.length} new` : ""}
        </p>
      </header>

      {updates.length === 0 ? (
        <div className="s-card max-w-2xl rounded-[1.5rem] p-8 text-center">
          <p className="text-lg font-semibold text-ink">No announcements yet</p>
          <p className="mt-1 text-sm text-ink/70">When the college shares news with you, it will appear here.</p>
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_288px]">
          <div className="min-w-0 space-y-4">
            {/* phone and tablet: the filters as one scrolling row */}
            <div role="group" aria-label="Filter announcements" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  aria-pressed={filter === f.id}
                  disabled={!counts[f.id] && f.id !== "all"}
                  className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-40 ${
                    filter === f.id ? "border-[var(--s-dark)] bg-[var(--s-dark)] text-white" : "border-[var(--s-line)] bg-[var(--s-card)] text-ink hover:bg-[var(--s-soft)]"
                  }`}
                >
                  {f.label} <span className="tabular-nums opacity-70">{counts[f.id]}</span>
                </button>
              ))}
            </div>

            {shown.length === 0 ? (
              <p className="s-card rounded-[1.5rem] p-6 text-center text-sm text-ink/70">No announcements match “{active.label}”.</p>
            ) : (
              <ol className="space-y-4">
                {shown.map((u) => (
                  <li key={u.id}>
                    <UpdateCard update={u} onView={() => setViewing(u)} />
                  </li>
                ))}
              </ol>
            )}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-4">
            <nav aria-label="Filter announcements" className="s-card hidden rounded-[1.5rem] p-3 backdrop-blur-xl backdrop-saturate-150 lg:block">
              <p className="px-3 pb-2 pt-1 text-base font-semibold text-ink">Show</p>
              <ul className="space-y-0.5">
                {FILTERS.map((f) => {
                  const on = filter === f.id;
                  const empty = !counts[f.id] && f.id !== "all";
                  return (
                    <li key={f.id}>
                      <button
                        type="button"
                        onClick={() => setFilter(f.id)}
                        aria-pressed={on}
                        disabled={empty}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors disabled:cursor-default disabled:opacity-40 ${
                          on ? "bg-[var(--s-dark)] text-white" : "text-ink hover:bg-[var(--s-soft)]"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Dot id={f.id} />
                          {f.label}
                        </span>
                        <span className={`tabular-nums ${on ? "text-white/80" : "text-ink/60"}`}>{counts[f.id]}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <section aria-labelledby="ask-heading" className="s-card rounded-[1.5rem] p-5 backdrop-blur-xl backdrop-saturate-150">
              <h2 id="ask-heading" className="text-base font-semibold text-ink">
                Questions about an announcement?
              </h2>
              <p className="mt-1 text-sm text-ink/70">Ask Student Services and we’ll help.</p>
              <Link
                href="/dashboard/tickets"
                className="mt-4 flex w-full items-center justify-center rounded-full bg-[var(--s-dark)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                Student support
              </Link>
              <a href="tel:1800069877" className="mt-3 flex items-center justify-center gap-2 text-sm font-semibold text-ink hover:underline">
                <PhoneIcon className="h-4 w-4" />
                1800 069 877
              </a>
            </section>
          </aside>
        </div>
      )}
      {viewing?.attachment && <AttachmentViewer key={viewing.id} updateId={viewing.id} file={viewing.attachment} onClose={() => setViewing(null)} />}
    </div>
  );
}

// a small colour key beside each filter, matching the labels on the cards
function Dot({ id }: { id: FilterId }) {
  const tone = { all: "bg-ink/30", new: "bg-emerald-500", urgent: "bg-rose-500", important: "bg-amber-500", files: "bg-sky-500" }[id];
  return <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${tone}`} />;
}

// urgent and important cards carry a badge on their top-left corner, with a dot that keeps a quiet pulse
// (urgent pings, important breathes; both stand still for people who ask for less motion)
const DOT: Record<UpdatePriority, { dot: string; wave: string }> = {
  normal: { dot: "", wave: "" },
  important: { dot: "bg-amber-500", wave: "bg-amber-400 motion-safe:animate-pulse" },
  urgent: { dot: "bg-rose-500", wave: "bg-rose-400 motion-safe:animate-ping" },
};

function PriorityBadge({ priority }: { priority: UpdatePriority }) {
  if (priority === "normal") return null;
  return (
    <span
      className={`absolute -top-3 left-5 inline-flex items-center gap-2 rounded-full py-1 pl-2.5 pr-3 text-xs font-semibold shadow-sm ring-2 ring-[var(--s-card)] sm:left-6 ${PILL[priority]}`}
    >
      <span aria-hidden className="relative flex h-2 w-2">
        <span className={`absolute inline-flex h-full w-full rounded-full opacity-70 ${DOT[priority].wave}`} />
        <span className={`relative inline-flex h-2 w-2 rounded-full ${DOT[priority].dot}`} />
      </span>
      {PRIORITY_LABEL[priority]}
    </span>
  );
}

function UpdateCard({ update: u, onView }: { update: StudentUpdateDTO; onView: () => void }) {
  return (
    <article
      aria-labelledby={`update-${u.id}`}
      className={`s-card relative rounded-[1.5rem] p-5 backdrop-blur-xl backdrop-saturate-150 sm:p-6 ${u.priority !== "normal" ? "mt-3 pt-7 sm:pt-8" : ""}`}
    >
      <PriorityBadge priority={u.priority} />
      {/* header: date and title on the left; on a laptop the attachment button sits on the right, level with them */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {u.isNew && <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">New</span>}
            <p className="text-sm text-ink/65">
              <time dateTime={u.postedAt}>{when(u.postedAt)}</time> · {u.postedBy}
              {u.editedAt ? " · Edited" : ""}
            </p>
            <ExpiryLabel expiresOn={u.expiresOn} />
          </div>
          <h2 id={`update-${u.id}`} className="mt-2 text-xl font-semibold leading-snug text-ink">
            {u.title}
          </h2>
        </div>
        {u.attachment && <ViewButton onView={onView} fileName={u.attachment.name} />}
      </div>
      <p className="mt-2 whitespace-pre-line text-base leading-relaxed text-ink/85">
        {messageParts(u.message).map((p, i) =>
          p.href ? (
            <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-ink underline underline-offset-2">
              {p.text}
            </a>
          ) : (
            <span key={i}>{p.text}</span>
          ),
        )}
      </p>
    </article>
  );
}

// the attachment opens in a pop-up; the file name shows on hover and in the pop-up's own header
function ViewButton({ onView, fileName }: { onView: () => void; fileName: string }) {
  return (
    <button
      type="button"
      onClick={onView}
      aria-haspopup="dialog"
      aria-label={`View attachment: ${fileName}`}
      title={fileName}
      className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[var(--s-dark)] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 sm:px-5 sm:py-2.5"
    >
      <FileIcon className="h-4 w-4 shrink-0" />
      <span className="sm:hidden">View</span>
      <span className="hidden sm:inline">View attachment</span>
    </button>
  );
}
