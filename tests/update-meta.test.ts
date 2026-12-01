import { describe, expect, it } from "vitest";
import { checkUpdate, expiryLabel, meantFor, melbourneDay, messageParts, type UpdateInput } from "@/lib/update-meta";

const base: UpdateInput = { title: "Campus closed Friday", message: "The Melbourne campus is closed on Friday.", priority: "normal", audience: { all: true }, attachmentId: null };
const err = (input: Partial<UpdateInput>) => {
  const r = checkUpdate({ ...base, ...input });
  return r.ok ? null : r.error;
};

describe("checkUpdate", () => {
  it("accepts an update for all students", () => {
    expect(checkUpdate(base)).toMatchObject({ ok: true, title: "Campus closed Friday", audience: { all: true } });
  });

  it("needs a title of at most 120 characters", () => {
    expect(err({ title: "   " })).toBe("Add a title.");
    expect(err({ title: "x".repeat(121) })).toBe("Keep the title under 120 characters.");
    expect(err({ title: "x".repeat(120) })).toBeNull();
  });

  it("needs a message of at most 4,000 characters", () => {
    expect(err({ message: "" })).toBe("Write the announcement.");
    expect(err({ message: "x".repeat(4001) })).toBe("Keep the announcement under 4,000 characters.");
    expect(err({ message: "x".repeat(4000) })).toBeNull();
  });

  it("needs someone to show it to", () => {
    expect(err({ audience: { batchIds: [], studentIds: [] } })).toBe("Choose who should see this announcement.");
    expect(err({ audience: undefined })).toBe("Choose who should see this announcement.");
  });

  it("removes duplicate ids, trims text and defaults the priority to normal", () => {
    const r = checkUpdate({ ...base, title: "  Exam week  ", priority: undefined, audience: { batchIds: ["B1", "B1", " "], studentIds: ["S1", "S1"] } });
    expect(r).toMatchObject({ ok: true, title: "Exam week", priority: "normal", audience: { batchIds: ["B1"], studentIds: ["S1"] } });
  });

  it("takes a priority of normal, important or urgent, and nothing else", () => {
    expect(checkUpdate({ ...base, priority: "urgent" })).toMatchObject({ ok: true, priority: "urgent" });
    expect(checkUpdate({ ...base, priority: "important" })).toMatchObject({ ok: true, priority: "important" });
    expect(err({ priority: "panic" as never })).toBe("Choose a priority.");
  });
});

describe("meantFor", () => {
  const me = { studentId: "S1", batchIds: ["B1"] };
  it("matches all students, a chosen batch or a chosen student, and nothing else", () => {
    expect(meantFor({ all: true }, me)).toBe(true);
    expect(meantFor({ batchIds: ["B1"], studentIds: [] }, me)).toBe(true);
    expect(meantFor({ batchIds: [], studentIds: ["S1"] }, me)).toBe(true);
    expect(meantFor({ batchIds: ["B2"], studentIds: ["S2"] }, me)).toBe(false);
  });
});

describe("messageParts", () => {
  it("turns web addresses into links, leaving trailing punctuation as text", () => {
    expect(messageParts("See https://x.au/a. Thanks")).toEqual([{ text: "See " }, { text: "https://x.au/a", href: "https://x.au/a" }, { text: ". Thanks" }]);
  });
  it("keeps markup as plain text", () => {
    expect(messageParts("<script>alert(1)</script>")).toEqual([{ text: "<script>alert(1)</script>" }]);
  });
});

describe("announcement expiry", () => {
  it("accepts no expiry or a real day, and refuses anything else", () => {
    expect(checkUpdate({ ...base, expiresOn: null })).toMatchObject({ ok: true, expiresOn: null });
    expect(checkUpdate({ ...base, expiresOn: "2026-12-03" })).toMatchObject({ ok: true, expiresOn: "2026-12-03" });
    expect(err({ expiresOn: "2026-02-30" })).toMatch(/expiry date/);
    expect(err({ expiresOn: "next week" })).toMatch(/expiry date/);
  });

  it("says how long is left, then Expired after the last day", () => {
    const today = "2026-12-01";
    expect(expiryLabel(null, today)).toBeNull();
    expect(expiryLabel("2026-12-03", today)).toEqual({ expired: false, text: "Expires in 2 days" });
    expect(expiryLabel("2026-12-02", today)).toEqual({ expired: false, text: "Expires tomorrow" });
    expect(expiryLabel("2026-12-01", today)).toEqual({ expired: false, text: "Expires today" });
    expect(expiryLabel("2026-11-30", today)).toEqual({ expired: true, text: "Expired" });
    expect(expiryLabel("2027-01-01", today)?.text).toBe("Expires in 31 days");
  });

  it("counts days in Melbourne", () => {
    // 14:00 UTC on 30 Nov is already 1 Dec in Melbourne (UTC+11)
    expect(melbourneDay(new Date("2026-11-30T14:00:00Z"))).toBe("2026-12-01");
  });
});
