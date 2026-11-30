import Link from "next/link";
import { Suspense } from "react";
import Calendar, { type CalendarDue } from "./_components/Calendar";
import Notification from "./_components/Notification";
import PortalPromotions from "./_components/PortalPromotions";
import SupportHub from "./_components/SupportHub";
import { ArrowRightIcon, BoxIcon, ClipboardIcon, TicketIcon } from "./_components/icons";
import DashboardTopCard from "./_components/DashboardTopCard";
import { listCourseAssessments } from "@/lib/assessments";
import { requireStudent } from "@/lib/auth";
import { getCourse } from "@/lib/courses";
import { listExtensionRequests, studentModuleDues } from "@/lib/deadlines";
import { listRequests } from "@/lib/documents";
import { listStudentDueDates } from "@/lib/due-dates";
import { listHiddenUnits } from "@/lib/hidden-units";
import { liveModules } from "@/lib/module-meta";
import { getStudent, studyCodes } from "@/lib/students";
import { listTickets } from "@/lib/tickets";
import { listUnitRecords } from "@/lib/unit-records";
import { listUpdatesForStudent } from "@/lib/updates";
import { unitAccess } from "@/lib/unit-status-meta";

// The three cards at the top, counted for the logged-in student
async function QuickLinks() {
  const session = await requireStudent();
  const [student, tickets, requests] = await Promise.all([
    getStudent(session.sub),
    listTickets({ studentId: session.sub }),
    listRequests(session.sub),
  ]);
  const courses = student?.courses ?? [];
  const needed = requests.filter((request) => !request.file).length;
  const open = tickets.filter((t) => t.status !== "Resolved");
  const inProgress = open.filter((t) => t.status === "In progress").length;
  const links = [
    {
      href: "/dashboard/course",
      label: "My courses",
      value: courses.length,
      hint: courses.length === 1 ? "1 course enrolled" : `${courses.length} courses enrolled`,
      icon: BoxIcon,
      tone: "bg-[var(--s-lime)]",
    },
    {
      href: "/dashboard/requests#requested-heading",
      label: "Document requests",
      value: needed,
      hint: needed ? "Awaiting your upload" : "No uploads pending",
      icon: ClipboardIcon,
      tone: "bg-[var(--s-teal)]",
    },
    {
      href: "/dashboard/tickets",
      label: "Support requests",
      value: open.length,
      hint: open.length ? `${inProgress} in progress` : "No open requests",
      icon: TicketIcon,
      tone: "bg-[var(--s-pink)]",
    },
  ];
  return <Cards links={links} />;
}

// Due dates for the calendar dots: every unit the student can see (not hidden) without a final result yet;
// a locked unit is marked "Not open yet" in the pop-up.
// Each module's date is the student's OWN deadline, the same one the unit page shows (studentModuleDues):
// their module deadline (an exception / extension), else a date Super Admin set for the whole unit, else the
// module's default. Modules of a unit due at the same time are one entry; a module moved to another date gets its own.
async function DueCalendar() {
  const session = await requireStudent();
  const student = await getStudent(session.sub);
  const dues: CalendarDue[] = (
    await Promise.all(
      (student ? studyCodes(student) : []).map(async (code) => {
        const [course, assessments, moduleDue, unitDue, hidden, records] = await Promise.all([
          getCourse(code),
          listCourseAssessments(code),
          studentModuleDues(session.sub, code),
          listStudentDueDates(session.sub, code),
          listHiddenUnits(session.sub, code),
          listUnitRecords(session.sub, code),
        ]);
        return (course?.units ?? []).flatMap((u) => {
          const rec = records[u.code] ?? null;
          if (hidden.has(u.code) || (rec?.status ?? "Active") !== "Active") return [];
          const note = unitAccess(rec).open ? undefined : "Not open yet";
          const modules = liveModules(assessments[u.code]?.modules ?? []);
          // a unit without modules yet can still have a date set for this student
          if (!modules.length) return unitDue[u.code] ? [{ id: `${code}/${u.code}`, iso: unitDue[u.code], label: `${u.code} - ${u.title}`, note }] : [];
          // this student's date for each module, grouped by date
          const byDate = new Map<string, string[]>();
          for (const m of modules) {
            const iso = moduleDue[`${u.code}/${m.id}`];
            if (iso) byDate.set(iso, [...(byDate.get(iso) ?? []), m.title]);
          }
          return [...byDate].map(([iso, titles]) => ({
            id: `${code}/${u.code}/${iso}`,
            iso,
            // name the modules only when the unit's modules are due on different dates
            label: byDate.size > 1 ? `${u.code} - ${u.title} · ${titles.join(", ")}` : `${u.code} - ${u.title}`,
            note,
          }));
        });
      }),
    )
  ).flat();
  return <Calendar dues={dues} />;
}

type Card = { href: string; label: string; value: number | string; hint: string; icon: typeof BoxIcon; tone: string };

function Cards({ links }: { links: Card[] }) {
  return (
    <section aria-labelledby="summary-heading" className="s-card @container rounded-[1.75rem] p-5">
      <h2 id="summary-heading" className="text-xl font-semibold text-ink">My summary</h2>
      <div className="mt-4 grid gap-3 @[32rem]:grid-cols-3">
        {links.map(({ href, label, value, hint, icon: Icon, tone }) => (
          <Link
            key={label}
            href={href}
            className={`s-summary-tile group flex min-w-0 flex-col rounded-[1.5rem] p-4 text-[var(--s-tile-ink)] transition motion-safe:hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--s-dark)] ${tone}`}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--s-badge)]">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-current/15 transition group-hover:bg-[var(--s-badge-hover)]">
                <ArrowRightIcon aria-hidden="true" className="h-4 w-4 -rotate-45" />
              </span>
            </span>
            <span className="mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-2 pt-3">
              <span className="min-w-0 flex-1 basis-24">
                <span className="block text-base font-semibold leading-snug">{label}</span>
                <span className="mt-1 block text-xs leading-snug opacity-80">{hint}</span>
              </span>
              <span className="ml-auto grid min-h-10 min-w-10 shrink-0 place-items-center rounded-full bg-[var(--s-badge)] px-2 text-xl font-bold leading-none tabular-nums">{value}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

// The top of the dashboard: one card — the student's details on one side, their announcements on the other
// (either side can open to fill the card; see DashboardTopCard)
async function Profile() {
  const session = await requireStudent();
  const [student, requests, announcements] = await Promise.all([
    getStudent(session.sub),
    listExtensionRequests({ studentId: session.sub }),
    listUpdatesForStudent(session.sub),
  ]);
  return (
    <DashboardTopCard
      student={{
        name: student?.name ?? session.name,
        studentId: session.sub,
        requests: requests.length,
        email: student?.email,
        phone: student?.phone,
        state: student?.state,
        status: student?.status,
      }}
      announcements={announcements}
    />
  );
}

// Shown while the counts load
const placeholder: Card[] = [
  { href: "/dashboard/course", label: "My courses", value: "–", hint: "Loading…", icon: BoxIcon, tone: "bg-[var(--s-lime)]" },
  { href: "/dashboard/requests#requested-heading", label: "Document requests", value: "–", hint: "Loading…", icon: ClipboardIcon, tone: "bg-[var(--s-teal)]" },
  { href: "/dashboard/tickets", label: "Support requests", value: "–", hint: "Loading…", icon: TicketIcon, tone: "bg-[var(--s-pink)]" },
];

export default function DashboardPage() {
  return (
    <div className="animate-fade-up space-y-5">
      <h1 className="text-3xl font-semibold text-[var(--s-logo-gold)] sm:text-4xl">My Dashboard</h1>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
        <div className="s-dashboard-center min-w-0 space-y-5">
          <Suspense fallback={<div aria-hidden="true" className="s-card min-h-40 rounded-[1.75rem]" />}>
            <Profile />
          </Suspense>
          <Suspense fallback={<Cards links={placeholder} />}>
            <QuickLinks />
          </Suspense>
          <section className="s-card rounded-[1.75rem] p-5">
            <Suspense fallback={<Calendar />}>
              <DueCalendar />
            </Suspense>
          </section>
          <SupportHub />
        </div>
        <aside className="min-w-0 space-y-5">
          <div className="s-card rounded-[1.75rem] p-5">
            <Notification />
          </div>
          <Suspense>
            <PortalPromotions />
          </Suspense>
        </aside>
      </div>
    </div>
  );
}
