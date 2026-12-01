import { ObjectId } from "mongodb";
import { describe, expect, it, vi } from "vitest";

let admin = { sub: "superadmin", name: "Admin", label: "Admin", isSuper: true, role: "admin" };
vi.mock("@/lib/auth", () => ({ requireAdmin: async () => admin }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const { getDb } = await import("@/lib/db");
const { saveUpdateAction, deleteUpdateAction } = await import("@/app/superadmin/updates/actions");

const base = { title: "Exam week", message: "Exams start Monday.", priority: "normal" as const, audience: { all: true as const }, attachmentId: null };
const file = (owner: string, name: string) => ({ _id: new ObjectId(), filename: name, length: 100, chunkSize: 261120, uploadDate: new Date(), metadata: { ownerId: owner, contentType: "application/pdf" } });

describe("admin update actions", () => {
  it("posts an update for all students and counts the active ones", async () => {
    const db = await getDb();
    await db.collection("students").insertMany([
      { studentId: "S1", name: "One", email: "one@x.au", status: "Active", batchIds: ["B1"], createdAt: new Date() },
      { studentId: "S2", name: "Two", email: "two@x.au", status: "Active", batchIds: [], createdAt: new Date() },
    ]);
    await db.collection("studentGroups").insertOne({ groupId: "B1", name: "Jan C1", nameKey: "jan c1", courseCode: "C1", units: [], trainers: [], classes: [], createdAt: new Date() });
    const res = await saveUpdateAction(null, base);
    expect(res).toMatchObject({ ok: true, update: { title: "Exam week", postedBy: "Admin", total: 2, seen: 0 } });
  });

  it("refuses batches and students that don't exist", async () => {
    expect(await saveUpdateAction(null, { ...base, audience: { batchIds: ["NOPE"], studentIds: [] } })).toEqual({ ok: false, error: "A chosen batch no longer exists." });
    expect(await saveUpdateAction(null, { ...base, audience: { batchIds: ["B1"], studentIds: ["S9"] } })).toEqual({ ok: false, error: "A chosen student no longer exists." });
  });

  it("only attaches a PDF, JPG or PNG the admin uploaded", async () => {
    const db = await getDb();
    const theirs = file("S1", "notes.pdf");
    const doc = file("superadmin", "letter.docx");
    const pdf = file("superadmin", "timetable.pdf");
    await db.collection("uploads.files").insertMany([theirs, doc, pdf]);
    expect(await saveUpdateAction(null, { ...base, attachmentId: theirs._id.toString() })).toEqual({ ok: false, error: "The attachment couldn’t be added. Upload it again." });
    expect(await saveUpdateAction(null, { ...base, attachmentId: doc._id.toString() })).toEqual({ ok: false, error: "Attach a PDF, JPG or PNG." });
    const ok = await saveUpdateAction(null, { ...base, attachmentId: pdf._id.toString() });
    expect(ok.ok && ok.update.attachment).toMatchObject({ id: pdf._id.toString(), name: "timetable.pdf" });
  });

  it("edits keep the posted date, and delete removes it", async () => {
    const first = await saveUpdateAction(null, { ...base, title: "To edit" });
    if (!first.ok) throw new Error(first.error);
    const edited = await saveUpdateAction(first.update.id, { ...base, title: "Edited", audience: { batchIds: ["B1"], studentIds: [] } });
    expect(edited).toMatchObject({ ok: true, update: { title: "Edited", postedAt: first.update.postedAt, total: 1 } });
    expect(await deleteUpdateAction(first.update.id)).toEqual({ ok: true });
    expect(await deleteUpdateAction(first.update.id)).toEqual({ ok: false, error: "That announcement was already deleted." });
  });

  it("another admin can edit an update and keep its attachment", async () => {
    const db = await getDb();
    const pdf = file("superadmin", "rules.pdf");
    await db.collection("uploads.files").insertOne(pdf);
    const posted = await saveUpdateAction(null, { ...base, title: "With file", attachmentId: pdf._id.toString() });
    if (!posted.ok) throw new Error(posted.error);
    admin = { sub: "A2", name: "Riya", label: "Riya (Admin)", isSuper: false, role: "admin" };
    const edited = await saveUpdateAction(posted.update.id, { ...base, title: "With file, edited", attachmentId: pdf._id.toString() });
    expect(edited).toMatchObject({ ok: true, update: { title: "With file, edited", attachment: { id: pdf._id.toString() } } });
    // a different file that A2 didn't upload is still refused
    const other = file("superadmin", "other.pdf");
    await db.collection("uploads.files").insertOne(other);
    expect(await saveUpdateAction(posted.update.id, { ...base, attachmentId: other._id.toString() })).toEqual({ ok: false, error: "The attachment couldn’t be added. Upload it again." });
    admin = { sub: "superadmin", name: "Admin", label: "Admin", isSuper: true, role: "admin" };
  });
});
