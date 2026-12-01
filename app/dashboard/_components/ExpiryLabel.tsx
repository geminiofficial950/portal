"use client";

import { expiryLabel, melbourneDay } from "@/lib/update-meta";

// An announcement's expiry: "Expired" (grey pill) after its last day, otherwise "Expires in 5 days" — amber in its last
// 3 days. Counted in Melbourne days. Nothing when it has no expiry date.
export default function ExpiryLabel({ expiresOn, className = "" }: { expiresOn: string | null; className?: string }) {
  const label = expiryLabel(expiresOn, melbourneDay());
  if (!label) return null;
  const soon = !label.expired && /today|tomorrow|in [23] days/.test(label.text);
  const tone = label.expired ? "bg-ink/10 text-ink/70" : soon ? "bg-amber-100 text-amber-900" : "bg-[var(--s-soft,#f1f3f4)] text-ink/70";
  // the day can differ between server and browser right at midnight
  return (
    <span suppressHydrationWarning className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${tone} ${className}`}>
      {label.text}
    </span>
  );
}
