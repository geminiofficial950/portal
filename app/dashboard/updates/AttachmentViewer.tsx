"use client";

import { useEffect, useRef } from "react";
import { CloseIcon, DownloadIcon } from "../_components/icons";
import type { FileRef } from "@/lib/submission-meta";

// An update's attachment in a pop-up: a picture shown in place, a PDF in a viewer, with Download and Close.
// The file comes from /api/updates/[id]/attachment, which checks the update is meant for this student.
export default function AttachmentViewer({ updateId, file, onClose }: { updateId: string; file: FileRef; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const src = `/api/updates/${updateId}/attachment`;
  const isImage = /\.(png|jpe?g)$/i.test(file.name);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={file.name}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && dialog.current?.close()} // click outside closes
      className="m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-4xl overflow-hidden rounded-[1.5rem] border border-[var(--s-line)] bg-[var(--s-card)] p-0 text-ink shadow-2xl backdrop:bg-[#0b1214]/60 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-center gap-3 border-b border-[var(--s-line)] px-4 py-3 sm:px-5">
        <p className="min-w-0 flex-1 truncate text-base font-semibold">{file.name}</p>
        <a
          href={src}
          download={file.name}
          className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[var(--s-line)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--s-soft)]"
        >
          <DownloadIcon className="h-4 w-4" />
          <span className="hidden sm:inline">Download</span>
        </a>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label="Close"
          autoFocus
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--s-soft)] transition-colors hover:bg-[var(--s-line)]"
        >
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>
      <div className="grid place-items-center bg-[var(--s-soft)] p-3 sm:p-4">
        {isImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- private file, served only to the update's audience
          <img src={`${src}?inline=1`} alt={file.name} className="max-h-[calc(100dvh-9rem)] w-auto max-w-full rounded-lg object-contain" />
        ) : (
          <iframe src={`${src}?inline=1`} title={file.name} className="h-[calc(100dvh-9rem)] w-full rounded-lg bg-white" />
        )}
      </div>
    </dialog>
  );
}
