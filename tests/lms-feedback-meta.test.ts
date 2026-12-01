import { describe, expect, it } from "vitest";
import { checkLmsFeedback, lmsFeedbackText, lmsPriority, type LmsFeedbackInput } from "@/lib/lms-feedback-meta";

const base: LmsFeedbackInput = {
  course: "CHC33021 Certificate III in Individual Support",
  devices: ["Mobile phone"],
  frequency: "Daily",
  ratings: { find: "Agree" },
  satisfaction: "",
  workingWell: "",
  difficult: "",
  affected: "",
  affectedDetails: "",
  stillHappening: "",
  deadline: "",
  features: "",
  handling: "",
  contactBy: "",
  contactDetail: "",
};
const check = (input: Partial<LmsFeedbackInput>) => checkLmsFeedback({ ...base, ...input });
const err = (input: Partial<LmsFeedbackInput>) => {
  const r = check(input);
  return r.ok ? null : r.error;
};

describe("checkLmsFeedback", () => {
  it("accepts a single rating", () => {
    expect(err({})).toBeNull();
  });

  it("needs at least one rating or a meaningful comment", () => {
    expect(err({ ratings: {} })).toMatch(/at least one rating/);
    expect(err({ ratings: {}, features: "ok" })).toMatch(/at least one rating/);
    expect(err({ ratings: {}, features: "A dark mode for night study please" })).toBeNull();
    expect(err({ ratings: {}, satisfaction: "Satisfied" })).toBeNull();
  });

  it("rejects values that aren't on the form", () => {
    expect(err({ devices: ["Smart fridge"] })).toMatch(/devices/);
    expect(err({ frequency: "Hourly" })).toMatch(/how often/);
    expect(err({ ratings: { find: "Love it" } })).toMatch(/each statement/);
    expect(err({ satisfaction: "Meh" })).toMatch(/satisfied/);
    expect(err({ handling: "ignore" })).toMatch(/handle/);
  });

  it("drops the issue follow-ups unless the student said Yes or Unsure", () => {
    const r = check({ affected: "No", affectedDetails: "left over", stillHappening: "Yes", deadline: "Friday" });
    expect(r.ok && [r.affectedDetails, r.stillHappening, r.deadline]).toEqual(["", "", ""]);
    const y = check({ affected: "Unsure", affectedDetails: "Upload froze", stillHappening: "Sometimes", deadline: "Friday" });
    expect(y.ok && [y.affectedDetails, y.stillHappening, y.deadline]).toEqual(["Upload froze", "Sometimes", "Friday"]);
  });

  it("needs a valid contact only when a response is asked for", () => {
    expect(err({ handling: "suggestion" })).toBeNull();
    expect(err({ handling: "contact" })).toMatch(/contact method/);
    expect(err({ handling: "contact", contactBy: "Portal message", contactDetail: "" })).toBeNull();
    expect(err({ handling: "help", contactBy: "Email", contactDetail: "nope" })).toMatch(/valid email/);
    expect(err({ handling: "help", contactBy: "Phone", contactDetail: "123" })).toMatch(/valid phone/);
    expect(err({ handling: "complaint", contactBy: "Email", contactDetail: "s@example.com" })).toBeNull();
    const r = check({ handling: "suggestion", contactBy: "Email", contactDetail: "s@example.com" });
    expect(r.ok && [r.contactBy, r.contactDetail]).toEqual(["", ""]);
  });
});

describe("lmsPriority and lmsFeedbackText", () => {
  const ok = (input: Partial<LmsFeedbackInput>) => {
    const r = check(input);
    if (!r.ok) throw new Error(r.error);
    return r;
  };

  it("ranks complaints and live blocking issues first", () => {
    expect(lmsPriority(ok({ handling: "complaint", contactBy: "Email", contactDetail: "s@example.com" }))).toBe("High");
    expect(lmsPriority(ok({ affected: "Yes", stillHappening: "Yes" }))).toBe("High");
    expect(lmsPriority(ok({ handling: "help", contactBy: "Phone", contactDetail: "0400 000 000" }))).toBe("Medium");
    expect(lmsPriority(ok({}))).toBe("Low");
  });

  it("writes every answer for staff, flagging a formal complaint", () => {
    const t = lmsFeedbackText(ok({ handling: "complaint", contactBy: "Email", contactDetail: "s@example.com", features: "Offline downloads" }));
    expect(t).toContain("FORMAL COMPLAINT");
    expect(t).toContain("I can easily find my course, units and learning materials: Agree");
    expect(t).toContain("Offline downloads");
    expect(t).toContain("Contact by email: s@example.com");
    expect(t).not.toMatch(/\n\n\n/);
  });
});
