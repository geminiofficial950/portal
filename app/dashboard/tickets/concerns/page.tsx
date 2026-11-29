import type { Metadata } from "next";
import { requireStudent } from "@/lib/auth";
import { getCourse } from "@/lib/courses";
import { getStudent } from "@/lib/students";
import ConcernForm from "./ConcernForm";

export const metadata: Metadata = { title: "Feedback and concerns | Stella College" };

// Student Feedback and Concerns Form. The student's details start filled in from their login; they can change them.
export default async function ConcernsPage() {
  const session = await requireStudent();
  const student = await getStudent(session.sub);
  const courses = await Promise.all((student?.courses ?? []).map(async (c) => (await getCourse(c.code))?.name ?? c.code));
  return (
    <ConcernForm
      me={{
        fullName: student?.name ?? session.name,
        studentId: session.sub,
        email: student?.email ?? "",
        phone: student?.phone ?? "",
        course: courses.join(", "),
      }}
    />
  );
}
