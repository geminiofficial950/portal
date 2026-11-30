import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { listBatches } from "@/lib/groups";
import { listStudents } from "@/lib/students";
import { listUpdatesForAdmin } from "@/lib/updates";
import UpdatesAdmin from "./UpdatesAdmin";

export const metadata: Metadata = { title: "Announcements | Stella College" };

// Admin → Updates: college news for students (all students, chosen batches or chosen students).
// Shown only in the student's Updates menu — never in Notifications or email.
export default async function UpdatesPage() {
  await requireAdmin();
  const [updates, batches, students] = await Promise.all([listUpdatesForAdmin(), listBatches(), listStudents()]);
  return (
    <UpdatesAdmin
      initialUpdates={updates}
      batches={batches.map((b) => ({ id: b.batchId, name: b.name, detail: [b.code, b.courseCode].filter(Boolean).join(" · ") }))}
      students={students.filter((s) => s.status === "Active").map((s) => ({ id: s.studentId, name: s.name, detail: `${s.studentId} · ${s.email}` }))}
    />
  );
}
