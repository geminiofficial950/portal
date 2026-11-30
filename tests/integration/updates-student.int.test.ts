import { describe, expect, it, vi } from "vitest";

let session: { sub: string; role: string; name: string } | null = { sub: "S1", role: "student", name: "One" };
vi.mock("@/lib/auth", () => ({ requireStudent: async () => session }));
vi.mock("@/lib/session", () => ({ getSession: async () => session }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const { getDb } = await import("@/lib/db");
const { createUpdate, countUnread, listUpdatesForStudent } = await import("@/lib/updates");
const { markUpdatesReadAction } = await import("@/app/dashboard/updates/actions");
const { GET } = await import("@/app/api/updates/unread/route");

const input = (audience: object) => ({ title: "T", message: "M", priority: "normal", audience, attachmentId: null, attachment: null }) as Parameters<typeof createUpdate>[0];

describe("student updates", () => {
  it("the unread count comes from the server for the signed-in student only", async () => {
    const db = await getDb();
    const past = new Date(Date.now() - 864e5);
    await db.collection("students").insertMany([
      { studentId: "S1", name: "One", email: "one@x.au", status: "Active", batchIds: ["B1"], createdAt: past },
      { studentId: "S2", name: "Two", email: "two@x.au", status: "Active", batchIds: ["B2"], createdAt: past },
    ]);
    await createUpdate(input({ batchIds: ["B1"], studentIds: [] }), "Admin");
    await createUpdate(input({ all: true }), "Admin");
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ count: 2 });
  });

  it("refuses anyone who isn't a signed-in student", async () => {
    session = null;
    expect((await GET()).status).toBe(401);
    session = { sub: "T1", role: "trainer", name: "Trainer" };
    expect((await GET()).status).toBe(401);
    session = { sub: "S1", role: "student", name: "One" };
  });

  it("marks read only the updates meant for the student", async () => {
    const theirs = await createUpdate(input({ batchIds: ["B2"], studentIds: [] }), "Admin");
    const mine = (await listUpdatesForStudent("S1")).map((u) => u.id);
    await markUpdatesReadAction([...mine, theirs.id]);
    expect(await countUnread("S1")).toBe(0);
    const db = await getDb();
    expect(await db.collection("studentUpdateReads").countDocuments({ studentId: "S1", updateId: theirs.id })).toBe(0);
    expect(await countUnread("S2")).toBe(2); // S2 still has the all-students one and their own batch one
  });
});
