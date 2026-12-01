import type { Metadata } from "next";
import { requireStudent } from "@/lib/auth";
import { listUpdatesForStudent } from "@/lib/updates";
import UpdatesList from "./UpdatesList";

export const metadata: Metadata = { title: "Announcements | Stella College" };

// The student's Updates: college news from the admin team, important first, then newest
export default async function StudentUpdatesPage() {
  const session = await requireStudent();
  const updates = await listUpdatesForStudent(session.sub);
  return <UpdatesList updates={updates} />;
}
