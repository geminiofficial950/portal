import { ObjectId } from "mongodb";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ requireStudent: async () => ({ sub: "S1", name: "Riya Kaur", role: "student" }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const { getDb } = await import("@/lib/db");
const { submitConcernAction } = await import("@/app/dashboard/tickets/actions");

const form = {
  action: "complaint",
  fullName: "Riya Kaur",
  studentId: "S1",
  email: "riya@x.au",
  phone: "",
  role: "Current student",
  course: "CHC33021",
  contactBy: "Email",
  category: "Assessment",
  happenedOn: "",
  what: "My assessment was marked without feedback.",
  who: "",
  outcome: "A review of the marking.",
  raisedBefore: "No",
  raisedWith: "",
  urgent: "No",
  supportPerson: "Yes",
  adjustments: "",
  declaration: true,
};

describe("Student Feedback and Concerns Form", () => {
  it("saves nothing when the form is invalid", async () => {
    const db = await getDb();
    expect(await submitConcernAction({ ...form, declaration: false })).toEqual({ ok: false, error: "Tick the declaration to confirm your information is true and correct." });
    expect(await db.collection("tickets").countDocuments()).toBe(0);
  });

  it("becomes a Support ticket with every answer and the student's own documents", async () => {
    const db = await getDb();
    const mine = new ObjectId();
    const theirs = new ObjectId();
    await db.collection("uploads.files").insertMany([
      { _id: mine, filename: "email.pdf", length: 1200, chunkSize: 261120, uploadDate: new Date(), metadata: { ownerId: "S1", contentType: "application/pdf" } },
      { _id: theirs, filename: "other.pdf", length: 900, chunkSize: 261120, uploadDate: new Date(), metadata: { ownerId: "S2", contentType: "application/pdf" } },
    ]);

    // someone else's file can't be attached
    expect(await submitConcernAction({ ...form, fileIds: [theirs.toString()] })).toEqual({ ok: false, error: "A document couldn’t be added. Upload it again." });

    const res = await submitConcernAction({ ...form, fileIds: [mine.toString()] });
    if (!res.ok) throw new Error(res.error);
    expect(res.ticket).toMatchObject({
      topic: "Feedback and concerns · Formal complaint",
      subject: "Formal complaint: Assessment",
      priority: "Medium",
      status: "Open",
      studentId: "S1",
      attachments: [{ id: mine.toString(), name: "email.pdf" }],
    });
    expect(res.ticket.messages[0].text).toContain("Outcome wanted: A review of the marking.");
    expect(res.ticket.messages[0].text).toContain("Support person at meetings: Yes");
  });

  it("makes an urgent or safety matter High priority", async () => {
    const res = await submitConcernAction({ ...form, action: "concern", urgent: "Yes" });
    expect(res.ok && res.ticket.priority).toBe("High");
    expect(res.ok && res.ticket.topic).toBe("Feedback and concerns · Concern");
  });
});
