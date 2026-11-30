"use client";

import { useEffect, useState } from "react";
import { FileIcon } from "../_components/icons";
import { messageParts, PRIORITY_LABEL, type StudentUpdateDTO, type UpdatePriority } from "@/lib/update-meta";
import { markUpdatesReadAction } from "./actions";
import AttachmentViewer from "./AttachmentViewer";

const UPDATES_READ_EVENT = "stella:updates-read"; // the menu badge (UpdatesBadge) listens for this

// urgent and important get a small label; normal updates get none
const PILL: Record<UpdatePriority, string> = { normal: "", important: "bg-amber-100 text-amber-900", urgent: "bg-rose-100 text-rose-800" };

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-AU", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Australia/Melbourne" }).format(new Date(iso));

// The list of updates. Opening it marks the new ones as read (they keep their "New" tag for this visit) and tells
// the menu badge to refresh.
export default function UpdatesList({ updates }: { updates: StudentUpdateDTO[] }) {
  const unread = updates.filter((u) => u.isNew).map((u) => u.id);
  const unreadKey = unread.join(",");
  const [viewing, setViewing] = useState<StudentUpdateDTO | null>(null); // the update whose attachment is open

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

  return (
    <div className="animate-fade-up space-y-6">
      {/* lg: pushed down a little so it sits clear of the Text Style / clock bar in the top-right corner */}
      <header className="lg:pt-7">
        <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Updates</h1>
        <p className="mt-1.5 text-base text-ink/80">
          News from Stella College{unread.length ? ` · ${unread.length} new` : ""}
        </p>
      </header>

      {updates.length === 0 ? (
        <div className="s-card max-w-2xl rounded-[1.5rem] p-8 text-center">
          <p className="text-lg font-semibold text-ink">No updates yet</p>
          <p className="mt-1 text-sm text-ink/70">When the college shares news with you, it will appear here.</p>
        </div>
      ) : (
        <ol className="max-w-3xl space-y-4">
          {updates.map((u) => (
            <li key={u.id}>
              <article
                aria-labelledby={`update-${u.id}`}
                className="s-card rounded-[1.5rem] p-5 backdrop-blur-xl backdrop-saturate-150 sm:p-6"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {u.priority !== "normal" && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${PILL[u.priority]}`}>{PRIORITY_LABEL[u.priority]}</span>}
                  {u.isNew && <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">New</span>}
                  <p className="text-sm text-ink/65">
                    <time dateTime={u.postedAt}>{when(u.postedAt)}</time> · {u.postedBy}
                    {u.editedAt ? " · Edited" : ""}
                  </p>
                </div>
                <h2 id={`update-${u.id}`} className="mt-2 text-xl font-semibold leading-snug text-ink">
                  {u.title}
                </h2>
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
                {u.attachment && (
                  <div className="mt-4 flex max-w-full flex-wrap items-center gap-x-3 gap-y-2">
                    <button
                      type="button"
                      onClick={() => setViewing(u)}
                      aria-haspopup="dialog"
                      className="inline-flex items-center gap-2 rounded-full bg-[var(--s-dark)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                    >
                      <FileIcon className="h-4 w-4 shrink-0" />
                      View attachment
                    </button>
                    <span className="min-w-0 truncate text-sm text-ink/65">{u.attachment.name}</span>
                  </div>
                )}
              </article>
            </li>
          ))}
        </ol>
      )}
      {viewing?.attachment && <AttachmentViewer key={viewing.id} updateId={viewing.id} file={viewing.attachment} onClose={() => setViewing(null)} />}
    </div>
  );
}
