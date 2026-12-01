import type { Metadata } from "next";
import { requireStudent } from "@/lib/auth";
import { getCourse } from "@/lib/courses";
import { getStudent } from "@/lib/students";
import LmsFeedbackForm from "./LmsFeedbackForm";

export const metadata: Metadata = { title: "Help us improve your LMS | Stella College" };

// LMS feedback form. The course list is the student's own enrolments; their email and phone start filled in for
// the contact question, and they can change them.
export default async function LmsFeedbackPage() {
  const session = await requireStudent();
  const student = await getStudent(session.sub);
  const courses = await Promise.all((student?.courses ?? []).map(async (c) => (await getCourse(c.code))?.name ?? c.code));
  return <LmsFeedbackForm courses={courses} email={student?.email ?? ""} phone={student?.phone ?? ""} />;
}
