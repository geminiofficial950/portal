"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

const READ_EVENT = "stella:updates-read"; // sent by the Updates page after it marks updates read

// The unread number on the student's Updates menu item. Fetches its own count, so the layout doesn't change:
// on load, on every page change, about once a minute, and right after the Updates page marks them read.
// It reads the URL (usePathname), so it sits in its own Suspense boundary for prerendering.
export default function UpdatesBadge() {
  return (
    <Suspense fallback={null}>
      <Count />
    </Suspense>
  );
}

function Count() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);

  useEffect(() => {
    let live = true;
    const load = () =>
      fetch("/api/updates/unread", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : { count: 0 }))
        .then((d: { count?: number }) => live && setCount(Number(d.count) || 0))
        .catch(() => {});
    load();
    const timer = window.setInterval(load, 60_000);
    window.addEventListener(READ_EVENT, load);
    return () => {
      live = false;
      window.clearInterval(timer);
      window.removeEventListener(READ_EVENT, load);
    };
  }, [pathname]);

  if (!count) return null;
  return (
    <span className="relative ml-auto grid h-6 min-w-6 place-items-center" aria-label={`${count} unread update${count === 1 ? "" : "s"}`}>
      {/* a soft ring that keeps reminding — only for people who haven't asked for less motion */}
      <span aria-hidden className="absolute inset-0 rounded-full bg-rose-500/35 motion-safe:animate-ping" />
      <span aria-hidden className="relative grid h-6 min-w-6 place-items-center rounded-full bg-rose-600 px-1.5 text-xs font-bold tabular-nums text-white">
        {count > 9 ? "9+" : count}
      </span>
    </span>
  );
}
