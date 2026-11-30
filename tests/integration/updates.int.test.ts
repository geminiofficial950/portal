import { describe, expect, it } from "vitest";

const { getDb } = await import("@/lib/db");
const { countUnread, createUpdate, deleteUpdate, editUpdate, listUpdatesForAdmin, listUpdatesForStudent, markRead, studentCanSee } = await import("@/lib/updates");

const now = Date.now();
const seed = async () => {
  const db = await getDb();
  const past = new Date(now - 864e5);
  await db.collection("students").insertMany([
    { studentId: "S1", name: "One", email: "1@x.au", status: "Active", courses: [], batchIds: ["B1"], createdAt: past },
    { studentId: "S2", name: "Two", email: "2@x.au", status: "Active", courses: [], batchIds: ["B2"], createdAt: past },
    { studentId: "S3", name: "Three", email: "3@x.au", status: "Active", courses: [], groupId: "B1", createdAt: past }, // older data: batch in groupId
    { studentId: "S4", name: "Four", email: "4@x.au", status: "Suspended", courses: [], batchIds: ["B1"], createdAt: past },
  ]);
};
const input = (over: object = {}) => ({ title: "T", message: "M", priority: "normal" as const, audience: { all: true as const }, attachmentId: null, attachment: null, ...over });

describe("updates", () => {
  it("shows a batch update only to students in that batch, including the older groupId field", async () => {
    await seed();
    const u = await createUpdate(input({ title: "B1 only", audience: { batchIds: ["B1"], studentIds: [] } }), "Admin");
    expect((await listUpdatesForStudent("S1")).map((x) => x.id)).toContain(u.id);
    expect((await listUpdatesForStudent("S3")).map((x) => x.id)).toContain(u.id);
    expect((await listUpdatesForStudent("S2")).map((x) => x.id)).not.toContain(u.id);
    expect(await studentCanSee(u.id, "S1")).toBe(true);
    expect(await studentCanSee(u.id, "S2")).toBe(false);
    await deleteUpdate(u.id);
  });

  it("lists updates from before a student joined, but doesn't count them as unread", async () => {
    const old = await createUpdate(input({ title: "Before S5 joined" }), "Admin");
    const db = await getDb();
    await db.collection("students").insertOne({ studentId: "S5", name: "Five", email: "5@x.au", status: "Active", courses: [], batchIds: [], createdAt: new Date(Date.now() + 1000) });
    const mine = await listUpdatesForStudent("S5");
    expect(mine.find((x) => x.id === old.id)).toMatchObject({ isNew: false });
    expect(await countUnread("S5")).toBe(0);
    await deleteUpdate(old.id);
  });

  it("counts unread until read, and an edit doesn't make it unread again", async () => {
    const u = await createUpdate(input({ audience: { batchIds: ["B1"], studentIds: [] } }), "Admin");
    expect(await countUnread("S1")).toBe(1);
    expect((await listUpdatesForStudent("S1")).find((x) => x.id === u.id)?.isNew).toBe(true);
    await markRead("S1", [u.id]);
    expect(await countUnread("S1")).toBe(0);
    const edited = await editUpdate(u.id, input({ title: "Changed", audience: { batchIds: ["B1"], studentIds: [] } }));
    expect(edited?.editedAt).not.toBeNull();
    expect(edited?.postedAt).toBe(u.postedAt);
    expect(await countUnread("S1")).toBe(0);
  });

  it("tells staff how many active students in the audience have seen it", async () => {
    const [u] = (await listUpdatesForAdmin()).filter((x) => x.title === "Changed");
    expect(u).toMatchObject({ total: 2, seen: 1 }); // S1 and S3 (S4 is suspended); S1 has read it
  });

  it("puts important updates first", async () => {
    const pinned = await createUpdate(input({ title: "Pinned", priority: "important" }), "Admin");
    await createUpdate(input({ title: "Newer, not pinned" }), "Admin");
    expect((await listUpdatesForAdmin())[0].id).toBe(pinned.id);
    expect((await listUpdatesForStudent("S2"))[0].id).toBe(pinned.id);
  });

  it("deleting an update removes who read it", async () => {
    const [u] = (await listUpdatesForAdmin()).filter((x) => x.title === "Changed");
    expect(await deleteUpdate(u.id)).toBe(true);
    const db = await getDb();
    expect(await db.collection("studentUpdateReads").countDocuments({ updateId: u.id })).toBe(0);
    expect((await listUpdatesForAdmin()).some((x) => x.id === u.id)).toBe(false);
  });

  it("can give staff the row for one update", async () => {
    const a = await createUpdate(input({ title: "One row" }), "Admin");
    const rows = await listUpdatesForAdmin(a.id);
    expect(rows.map((r) => r.id)).toEqual([a.id]);
    expect(rows[0]).toMatchObject({ total: 4, seen: 0 }); // S1, S2, S3 and S5 (added earlier) are active; S4 is suspended
  });

  it("orders urgent, then important, then the rest, newest first in each", async () => {
    const urgent = await createUpdate(input({ title: "Urgent one", priority: "urgent" }), "Admin");
    const order = (await listUpdatesForStudent("S2")).map((u) => u.priority);
    expect(order[0]).toBe("urgent");
    expect(order.indexOf("important")).toBeGreaterThan(order.lastIndexOf("urgent"));
    expect(order.indexOf("normal")).toBeGreaterThan(order.lastIndexOf("important"));
    expect((await listUpdatesForAdmin())[0].id).toBe(urgent.id);
  });

  it("reads an update saved before priorities existed (important: true) as important", async () => {
    const db = await getDb();
    const { insertedId } = await db.collection("studentUpdates").insertOne({ title: "Old", message: "M", important: true, audience: { all: true }, attachment: null, postedBy: "Admin", postedAt: new Date(), editedAt: null });
    const old = (await listUpdatesForStudent("S2")).find((u) => u.id === insertedId.toHexString());
    expect(old?.priority).toBe("important");
  });
});
