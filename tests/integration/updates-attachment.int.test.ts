import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

let session: { sub: string; role: string; name: string } | null = null;
vi.mock("@/lib/session", () => ({ getSession: async () => session }));

const { getDb } = await import("@/lib/db");
const { saveUpload } = await import("@/lib/files");
const { createUpdate } = await import("@/lib/updates");
const { GET } = await import("@/app/api/updates/[id]/attachment/route");

const call = (id: string) => GET(new NextRequest(`http://localhost/api/updates/${id}/attachment?inline=1`), { params: Promise.resolve({ id }) });
const input = (over: object) => ({ title: "T", message: "M", priority: "normal", audience: { batchIds: ["B1"], studentIds: [] }, attachmentId: null, attachment: null, ...over }) as Parameters<typeof createUpdate>[0];

describe("update attachment download", () => {
  it("only the update's audience (and admins) can open it", async () => {
    const db = await getDb();
    await db.collection("students").insertMany([
      { studentId: "S1", name: "One", email: "one@x.au", status: "Active", batchIds: ["B1"], createdAt: new Date() },
      { studentId: "S2", name: "Two", email: "two@x.au", status: "Active", batchIds: ["B2"], createdAt: new Date() },
    ]);
    const pdf = await saveUpload(new File([new TextEncoder().encode("%PDF-1.4\n%test\n")], "timetable.pdf", { type: "application/pdf" }), "superadmin");
    const u = await createUpdate(input({ attachment: pdf }), "Admin");
    const bare = await createUpdate(input({}), "Admin");

    session = null;
    expect((await call(u.id)).status).toBe(401);

    session = { sub: "S1", role: "student", name: "One" };
    const ok = await call(u.id);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("Content-Type")).toBe("application/pdf");
    expect(ok.headers.get("Content-Disposition")).toContain("inline");
    expect(ok.headers.get("X-Content-Type-Options")).toBe("nosniff");

    session = { sub: "S2", role: "student", name: "Two" };
    expect((await call(u.id)).status).toBe(403);

    session = { sub: "T1", role: "trainer", name: "Trainer" };
    expect((await call(u.id)).status).toBe(403);

    session = { sub: "superadmin", role: "admin", name: "Admin" };
    expect((await call(u.id)).status).toBe(200);
    expect((await call(bare.id)).status).toBe(404);
    expect((await call("not-an-id")).status).toBe(404);
  });
});
