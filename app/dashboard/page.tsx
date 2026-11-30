import Link from "next/link";
import { Suspense } from "react";
import Calendar, { type CalendarDue } from "./_components/Calendar";
import Notification from "./_components/Notification";
import PortalPromotions from "./_components/PortalPromotions";
import SupportHub from "./_components/SupportHub";
import { ArrowRightIcon, BoxIcon, ClipboardIcon, HomeIcon, MailIcon, PhoneIcon, ShieldIcon, TicketIcon } from "./_components/icons";
import { listCourseAssessments } from "@/lib/assessments";
import { requireStudent } from "@/lib/auth";
import { getCourse } from "@/lib/courses";
import { listExtensionRequests, studentModuleDues } from "@/lib/deadlines";
import { listRequests } from "@/lib/documents";
import { listStudentDueDates } from "@/lib/due-dates";
import { listHiddenUnits } from "@/lib/hidden-units";
import { liveModules } from "@/lib/module-meta";
import { initials } from "@/lib/format";
import { getStudent, studyCodes } from "@/lib/students";
import { listTickets } from "@/lib/tickets";
import { listUnitRecords } from "@/lib/unit-records";
import { PRIORITY_LABEL, type StudentUpdateDTO, type UpdatePriority } from "@/lib/update-meta";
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

// The top of the dashboard: the student's card (ID and requests, the rest under "Show more") beside their
// latest announcements (two shown, the rest under "Show all")
async function Profile() {
  const session = await requireStudent();
  const [student, requests, announcements] = await Promise.all([
    getStudent(session.sub),
    listExtensionRequests({ studentId: session.sub }),
    listUpdatesForStudent(session.sub),
  ]);
  const main: ProfileDetail[] = [
    { label: "Student ID", value: session.sub, icon: ClipboardIcon },
    { label: "Student portal requests", value: requests.length, icon: TicketIcon, href: "/dashboard/requests" },
  ];
  const more: ProfileDetail[] = [
    { label: "Email", value: student?.email, icon: MailIcon },
    { label: "Phone", value: student?.phone, icon: PhoneIcon },
    { label: "State", value: student?.state, icon: HomeIcon },
    { label: "Account status", value: student?.status, icon: ShieldIcon },
  ];

  return (
    // side by side only when the centre column has room for both (a wide screen); otherwise one under the other
    <div className="@container">
      <div className="grid items-start gap-5 @[40rem]:grid-cols-2">
        <ProfileCard name={student?.name ?? session.name} main={main} more={more} />
        <AnnouncementsCard announcements={announcements} />
      </div>
    </div>
  );
}

type ProfileDetail = {
  label: string;
  value?: string | number;
  icon: typeof BoxIcon;
  className?: string;
  href?: string;
};

function ProfileField({ label, value, icon: Icon, className = "", href }: ProfileDetail) {
  if (value === undefined || value === "") return null;

  return (
    <div className={`grid min-w-0 grid-cols-[2rem_minmax(0,1fr)] gap-x-2.5 ${className}`}>
      <span aria-hidden="true" className="row-span-2 grid size-8 place-items-center rounded-lg bg-[var(--s-soft)]">
        <Icon className="size-4" />
      </span>
      <dt className="text-xs font-medium text-ink/75">{label}</dt>
      <dd className="wrap-anywhere text-sm font-semibold text-ink">
        {href ? <Link href={href} aria-label={`${label}: ${value}`} className="hover:underline">{value}</Link> : value}
      </dd>
    </div>
  );
}

// a "Show more" / "Show less" toggle for a <details> (no script needed)
const toggle =
  "inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-[var(--s-soft)] [&::-webkit-details-marker]:hidden";
const Chevron = () => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-4 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

function ProfileCard({ name, main, more }: { name: string; main: ProfileDetail[]; more: ProfileDetail[] }) {
  return (
    <section aria-label="My details" className="s-card @container h-full rounded-[1.75rem] p-5 sm:p-6">
      <div className="flex items-center gap-4">
        <span aria-hidden="true" className="s-profile-avatar grid size-16 shrink-0 place-items-center rounded-2xl text-2xl font-bold">
          {initials(name)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="s-student-name wrap-anywhere text-2xl font-semibold leading-tight">{name}</h2>
          <p className="mt-1 text-sm font-medium text-ink/75">Student</p>
        </div>
      </div>
      <dl className="mt-5 grid gap-x-5 gap-y-4 border-t border-[var(--s-line)] pt-4 @[20rem]:grid-cols-2">
        {main.map((detail) => <ProfileField key={detail.label} {...detail} />)}
      </dl>
      <details className="group mt-3">
        <summary className={`${toggle} -ml-3`}>
          <span className="group-open:hidden">Show more</span>
          <span className="hidden group-open:inline">Show less</span>
          <Chevron />
        </summary>
        <dl className="mt-3 grid gap-x-5 gap-y-4 @[20rem]:grid-cols-2">
          {more.map((detail) => <ProfileField key={detail.label} {...detail} />)}
        </dl>
        <Link
          href="/dashboard/course"
          className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--s-line)] bg-[var(--s-soft)] px-4 py-2 text-sm font-semibold text-ink transition hover:bg-[var(--s-badge-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--s-dark)]"
        >
          My Courses
          <ArrowRightIcon className="size-4 -rotate-45" />
        </Link>
      </details>
    </section>
  );
}

const PILL: Record<UpdatePriority, string> = { normal: "", important: "bg-amber-100 text-amber-900", urgent: "bg-rose-100 text-rose-800" };
const announced = (iso: string) =>
  new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", timeZone: "Australia/Melbourne" }).format(new Date(iso));

function AnnouncementItem({ a }: { a: StudentUpdateDTO }) {
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <p className="flex flex-wrap items-center gap-2 text-xs text-ink/65">
        {a.priority !== "normal" && <span className={`rounded-full px-2 py-0.5 font-semibold ${PILL[a.priority]}`}>{PRIORITY_LABEL[a.priority]}</span>}
        {a.isNew && <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">New</span>}
        <time dateTime={a.postedAt}>{announced(a.postedAt)}</time>
      </p>
      <p className="mt-1 text-base font-semibold leading-snug text-ink">{a.title}</p>
      <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-sm text-ink/75">{a.message}</p>
    </li>
  );
}

// the latest announcements; "Show all" opens the rest here, and "Open" goes to the full page.
// Seeing them here doesn't mark them read — only the Announcements page does.
function AnnouncementsCard({ announcements }: { announcements: StudentUpdateDTO[] }) {
  const fresh = announcements.filter((a) => a.isNew).length;
  const first = announcements.slice(0, 2);
  const rest = announcements.slice(2);
  return (
    <section aria-labelledby="dash-announcements" className="s-card h-full rounded-[1.75rem] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id="dash-announcements" className="flex flex-wrap items-center gap-2 text-lg font-semibold text-ink">
          Announcements
          {fresh > 0 && <span className="shrink-0 whitespace-nowrap rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold tabular-nums text-white">{fresh} new</span>}
        </h2>
        <Link
          href="/dashboard/updates"
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--s-line)] bg-[var(--s-soft)] px-3.5 py-1.5 text-sm font-semibold text-ink transition hover:bg-[var(--s-badge-hover)]"
        >
          Open
          <ArrowRightIcon className="size-4 -rotate-45" />
        </Link>
      </div>
      {announcements.length === 0 ? (
        <p className="mt-4 text-sm text-ink/70">No announcements yet. College news will show here.</p>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-[var(--s-line)] border-t border-[var(--s-line)] pt-3">
            {first.map((a) => <AnnouncementItem key={a.id} a={a} />)}
          </ul>
          {rest.length > 0 && (
            <details className="group mt-3">
              <summary className={`${toggle} -ml-3`}>
                <span className="group-open:hidden">Show all ({announcements.length})</span>
                <span className="hidden group-open:inline">Show less</span>
                <Chevron />
              </summary>
              <ul className="mt-3 divide-y divide-[var(--s-line)] border-t border-[var(--s-line)] pt-3">
                {rest.map((a) => <AnnouncementItem key={a.id} a={a} />)}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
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
