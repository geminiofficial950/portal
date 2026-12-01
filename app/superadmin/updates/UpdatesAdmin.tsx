"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import toast from "react-hot-toast";
import { melbourneDay, PRIORITY_LABEL, PRIORITY_RANK, UPDATE_MESSAGE_MAX, UPDATE_PRIORITIES, UPDATE_TITLE_MAX, type AdminUpdateDTO, type UpdateAudience, type UpdatePriority } from "@/lib/update-meta";
import ExpiryLabel from "../../dashboard/_components/ExpiryLabel";
import type { FileRef } from "@/lib/submission-meta";
import { deleteUpdateAction, saveUpdateAction } from "./actions";

type Option = { id: string; name: string; detail: string };
type Draft = { id: string | null; title: string; message: string; priority: UpdatePriority; all: boolean; batchIds: string[]; studentIds: string[]; attachment: FileRef | null; file: File | null; expiresOn: string };

const empty: Draft = { id: null, title: "", message: "", priority: "normal", all: true, batchIds: [], studentIds: [], attachment: null, file: null, expiresOn: "" };
// what each priority does for students, shown under the dropdown
const PRIORITY_HELP: Record<UpdatePriority, string> = {
  normal: "Listed by date",
  important: "Pinned near the top with an Important label",
  urgent: "Shown first with a red Urgent label — for things students must act on now",
};
// a small label for the lists (normal updates get none)
const priorityPill: Record<UpdatePriority, string> = {
  normal: "",
  important: "bg-amber-100 text-amber-900",
  urgent: "bg-rose-100 text-rose-800",
};

const input = "mt-1 block w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-base text-ink outline-none transition-colors focus:border-plum focus:ring-4 focus:ring-plum/15";
const when = (iso: string) =>
  new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Australia/Melbourne" }).format(new Date(iso));

// Admin → Updates: post, edit and delete updates, and see how many of the audience have read each one
export default function UpdatesAdmin({ initialUpdates, batches, students }: { initialUpdates: AdminUpdateDTO[]; batches: Option[]; students: Option[] }) {
  const [updates, setUpdates] = useState(initialUpdates);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, start] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const names = useMemo(() => new Map([...batches, ...students].map((o) => [o.id, o.name])), [batches, students]);

  const audienceText = (a: UpdateAudience) => {
    if (a.all === true) return "All students";
    const parts = [...a.batchIds.map((id) => names.get(id) ?? "Removed batch")];
    if (a.studentIds.length === 1) parts.push(names.get(a.studentIds[0]) ?? "1 student");
    else if (a.studentIds.length > 1) parts.push(`${a.studentIds.length} students`);
    return parts.join(" · ");
  };

  const edit = (u: AdminUpdateDTO) => {
    setDraft({
      id: u.id,
      title: u.title,
      message: u.message,
      priority: u.priority,
      all: u.audience.all === true,
      batchIds: u.audience.all === true ? [] : u.audience.batchIds,
      studentIds: u.audience.all === true ? [] : u.audience.studentIds,
      attachment: u.attachment,
      file: null,
      expiresOn: u.expiresOn ?? "",
    });
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    start(async () => {
      // a new attachment is uploaded only now, when the update is saved
      let attachmentId = draft.attachment?.id ?? null;
      if (draft.file) {
        const body = new FormData();
        body.append("file", draft.file);
        const res = await fetch("/api/files", { method: "POST", body });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return void toast.error(data.error ?? "The attachment didn’t upload. Try again.");
        attachmentId = (data as FileRef).id;
      }
      const res = await saveUpdateAction(draft.id, {
        title: draft.title,
        message: draft.message,
        priority: draft.priority,
        audience: draft.all ? { all: true } : { batchIds: draft.batchIds, studentIds: draft.studentIds },
        attachmentId,
        expiresOn: draft.expiresOn || null,
      });
      if (!res.ok) return void toast.error(res.error);
      setUpdates((list) => {
        const rest = list.filter((u) => u.id !== res.update.id);
        return [res.update, ...rest].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || b.postedAt.localeCompare(a.postedAt));
      });
      toast.success(draft.id ? "Announcement saved" : "Announcement posted");
      setDraft(null);
    });
  };

  const remove = (u: AdminUpdateDTO) => {
    if (!window.confirm(`Delete “${u.title}”? Students will no longer see it.`)) return;
    start(async () => {
      const res = await deleteUpdateAction(u.id);
      if (!res.ok) return void toast.error(res.error);
      setUpdates((list) => list.filter((x) => x.id !== u.id));
      toast.success("Announcement deleted");
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Announcements</h1>
          <p className="mt-1 text-sm text-ink/75">College news for students. It shows only in their Announcements menu, never in Notifications or email.</p>
        </div>
        {!draft && (
          <button type="button" onClick={() => setDraft(empty)} className="rounded-full bg-plum px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-plum-light">
            New announcement
          </button>
        )}
      </div>

      {draft && (
        <form ref={formRef} onSubmit={save} className="scroll-mt-4 space-y-4 rounded-3xl border border-ink/10 bg-page p-5">
          <h2 className="text-xl font-semibold">{draft.id ? "Edit announcement" : "New announcement"}</h2>
          <label className="block text-sm font-semibold">
            Title
            <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={UPDATE_TITLE_MAX} required className={input} />
          </label>
          <label className="block text-sm font-semibold">
            <span className="flex justify-between gap-3">
              Message
              <span className="font-normal tabular-nums text-ink/60">
                {draft.message.length}/{UPDATE_MESSAGE_MAX}
              </span>
            </span>
            <textarea value={draft.message} onChange={(e) => setDraft({ ...draft, message: e.target.value })} maxLength={UPDATE_MESSAGE_MAX} required rows={6} className={`${input} resize-y`} />
            <span className="mt-1 block font-normal text-ink/60">Plain text. Web addresses become links.</span>
          </label>

          <fieldset>
            <legend className="text-sm font-semibold">Who should see it</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {[
                { all: true, label: "All students" },
                { all: false, label: "Chosen batches and students" },
              ].map((o) => (
                <label key={o.label} className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${draft.all === o.all ? "border-plum bg-plum text-white" : "border-ink/15 bg-white text-ink hover:bg-lilac"}`}>
                  <input type="radio" name="audience" checked={draft.all === o.all} onChange={() => setDraft({ ...draft, all: o.all })} className="sr-only" />
                  {o.label}
                </label>
              ))}
            </div>
            {!draft.all && (
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <Picker label="Batches" options={batches} chosen={draft.batchIds} onChange={(batchIds) => setDraft({ ...draft, batchIds })} />
                <Picker label="Students" options={students} chosen={draft.studentIds} onChange={(studentIds) => setDraft({ ...draft, studentIds })} />
              </div>
            )}
          </fieldset>

          <div className="text-sm">
            <p className="font-semibold">Attachment (optional)</p>
            {draft.attachment && !draft.file ? (
              <p className="mt-1 flex flex-wrap items-center gap-3">
                <span className="truncate">{draft.attachment.name}</span>
                <button type="button" onClick={() => setDraft({ ...draft, attachment: null })} className="font-semibold text-rose-700 underline underline-offset-2">
                  Remove
                </button>
              </p>
            ) : (
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => setDraft({ ...draft, file: e.target.files?.[0] ?? null })}
                className="mt-1 block text-sm file:mr-3 file:rounded-full file:border-0 file:bg-lilac file:px-4 file:py-2 file:font-semibold file:text-ink"
              />
            )}
            <p className="mt-1 text-ink/60">PDF, JPG or PNG, up to 10 MB</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold">
              Priority
              <select value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value as UpdatePriority })} className={input}>
                {UPDATE_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABEL[p]}
                  </option>
                ))}
              </select>
              <span className="mt-1 block font-normal text-ink/60">{PRIORITY_HELP[draft.priority]}</span>
            </label>
            <label className="block text-sm font-semibold">
              Expiry date (optional)
              <input
                type="date"
                value={draft.expiresOn}
                min={draft.id ? undefined : melbourneDay()}
                onChange={(e) => setDraft({ ...draft, expiresOn: e.target.value })}
                className={input}
              />
              <span className="mt-1 flex items-center gap-2 font-normal text-ink/60">
                {draft.expiresOn ? (
                  <>
                    Students will see <ExpiryLabel expiresOn={draft.expiresOn} />
                    <button type="button" onClick={() => setDraft({ ...draft, expiresOn: "" })} className="font-semibold text-rose-700 underline underline-offset-2">
                      Clear
                    </button>
                  </>
                ) : (
                  "Its last day. After it, students see it marked Expired."
                )}
              </span>
            </label>
          </div>

          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={busy} className="rounded-full bg-plum px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-plum-light disabled:opacity-60">
              {busy ? "Saving…" : draft.id ? "Save changes" : "Post announcement"}
            </button>
            <button type="button" onClick={() => setDraft(null)} className="rounded-full border border-ink/20 px-5 py-2.5 text-sm font-semibold hover:bg-ink/5">
              Cancel
            </button>
          </div>
        </form>
      )}

      <section className="space-y-3" aria-label="Posted announcements">
        {updates.map((u) => (
          <article key={u.id} className="space-y-2 rounded-3xl border border-ink/10 bg-page p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="wrap-anywhere text-lg font-semibold">
                  {u.priority !== "normal" && <span className={`mr-2 rounded-full px-2 py-0.5 align-middle text-xs font-semibold ${priorityPill[u.priority]}`}>{PRIORITY_LABEL[u.priority]}</span>}
                  {u.title}
                  <ExpiryLabel expiresOn={u.expiresOn} className="ml-2 align-middle" />
                </h2>
                <p className="text-sm text-ink/75">
                  {audienceText(u.audience)} · {when(u.postedAt)} · {u.postedBy}
                  {u.editedAt ? " · Edited" : ""}
                </p>
              </div>
              <p className="shrink-0 rounded-full bg-lilac px-3 py-1 text-sm font-semibold tabular-nums text-ink">
                Seen by {u.seen} of {u.total}
              </p>
            </div>
            <p className="line-clamp-3 whitespace-pre-line text-sm text-ink/85">{u.message}</p>
            {u.attachment && (
              <a href={`/api/updates/${u.id}/attachment?inline=1`} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold text-plum underline underline-offset-2">
                {u.attachment.name}
              </a>
            )}
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => edit(u)} disabled={busy} className="rounded-full border border-ink/20 px-4 py-1.5 text-sm font-semibold hover:bg-ink/5">
                Edit
              </button>
              <button type="button" onClick={() => remove(u)} disabled={busy} className="rounded-full border border-rose-200 px-4 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-50">
                Delete
              </button>
            </div>
          </article>
        ))}
        {updates.length === 0 && <p className="text-sm text-ink/75">No announcements yet. Post one and it will show in students’ Announcements menu.</p>}
      </section>
    </div>
  );
}

// A searchable checklist (batches or students)
function Picker({ label, options, chosen, onChange }: { label: string; options: Option[]; chosen: string[]; onChange: (ids: string[]) => void }) {
  const [q, setQ] = useState("");
  const shown = options.filter((o) => !q.trim() || `${o.name} ${o.detail}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 50);
  const toggle = (id: string) => onChange(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-3">
      <p className="flex justify-between text-sm font-semibold">
        {label}
        <span className="font-normal text-ink/60">{chosen.length} chosen</span>
      </p>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${label.toLowerCase()}`} aria-label={`Search ${label.toLowerCase()}`} className={`${input} py-2 text-sm`} />
      <ul className="mt-2 max-h-56 space-y-0.5 overflow-y-auto">
        {shown.map((o) => (
          <li key={o.id}>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-lilac/60">
              <input type="checkbox" checked={chosen.includes(o.id)} onChange={() => toggle(o.id)} className="mt-0.5 h-4 w-4 accent-plum" />
              <span className="min-w-0">
                <span className="block font-medium">{o.name}</span>
                <span className="block truncate text-xs text-ink/60">{o.detail}</span>
              </span>
            </label>
          </li>
        ))}
        {shown.length === 0 && <li className="px-2 py-1.5 text-sm text-ink/60">No matches</li>}
      </ul>
    </div>
  );
}
