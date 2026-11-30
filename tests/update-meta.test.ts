import { describe, expect, it } from "vitest";
import { checkUpdate, meantFor, messageParts, type UpdateInput } from "@/lib/update-meta";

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
