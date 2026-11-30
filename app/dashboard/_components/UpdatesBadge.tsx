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
    <span data-updates-badge className="relative ml-auto grid h-6 min-w-6 place-items-center" aria-label={`${count} unread announcement${count === 1 ? "" : "s"}`}>
      {/* While there are unread updates, the whole Updates menu row asks for attention:
          - the icon circle turns red with a white megaphone, and rings every few seconds
          - the row gets a red wash, a red label, and a soft red halo that swells and fades
          Scoped to the link that holds this badge, so no other menu item or stylesheet changes. People who ask for
          less motion get the same red highlight, standing still. */}
      <style>{`
        a:has(> [data-updates-badge]):not([aria-current="page"]) {
          background-color: rgb(244 63 94 / 0.12);
          color: rgb(190 18 60);
          font-weight: 600;
          box-shadow: 0 0 0 1px rgb(244 63 94 / 0.35);
        }
        a:has(> [data-updates-badge]):not([aria-current="page"]) > span:first-child {
          background-color: rgb(225 29 72);
          color: #fff;
        }
        html[data-theme="dark"] a:has(> [data-updates-badge]):not([aria-current="page"]) {
          background-color: rgb(244 63 94 / 0.18);
          color: rgb(253 164 175);
        }
        @keyframes updates-ring {
          0%, 70%, 100% { transform: rotate(0deg) scale(1); }
          74% { transform: rotate(-18deg) scale(1.12); }
          78% { transform: rotate(16deg) scale(1.12); }
          82% { transform: rotate(-12deg) scale(1.08); }
          86% { transform: rotate(8deg) scale(1.04); }
          90% { transform: rotate(-3deg) scale(1); }
        }
        @keyframes updates-halo {
          0% { box-shadow: 0 0 0 1px rgb(244 63 94 / 0.45), 0 0 0 0 rgb(244 63 94 / 0.40); }
          70% { box-shadow: 0 0 0 1px rgb(244 63 94 / 0.45), 0 0 0 10px rgb(244 63 94 / 0); }
          100% { box-shadow: 0 0 0 1px rgb(244 63 94 / 0.45), 0 0 0 0 rgb(244 63 94 / 0); }
        }
        @media (prefers-reduced-motion: no-preference) {
          a:has(> [data-updates-badge]):not([aria-current="page"]) { animation: updates-halo 2.4s ease-out infinite; }
          a:has(> [data-updates-badge]):not([aria-current="page"]) > span:first-child { animation: updates-ring 2.4s ease-in-out infinite; }
        }
      `}</style>
      {/* a soft ring that keeps reminding — only for people who haven't asked for less motion */}
      <span aria-hidden className="absolute inset-0 rounded-full bg-rose-500/35 motion-safe:animate-ping" />
      <span aria-hidden className="relative grid h-6 min-w-6 place-items-center rounded-full bg-rose-600 px-1.5 text-xs font-bold tabular-nums text-white">
        {count > 9 ? "9+" : count}
      </span>
    </span>
  );
}
