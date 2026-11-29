import { describe, expect, it } from "vitest";
import { checkConcern, concernText, type ConcernInput } from "@/lib/concern-meta";

const TODAY = "2026-11-27";
const base: ConcernInput = {
  action: "feedback",
  fullName: "",
  studentId: "S1",
  email: "",
  phone: "",
  role: "Current student",
  course: "CHC33021",
  contactBy: "",
  category: "Assessment",
  happenedOn: "",
  what: "The upload page timed out twice.",
  who: "",
  outcome: "",
  raisedBefore: "",
  raisedWith: "",
  urgent: "No",
  supportPerson: "",
  adjustments: "",
  declaration: true,
};
const err = (input: Partial<ConcernInput>) => {
  const r = checkConcern({ ...base, ...input }, TODAY);
  return r.ok ? null : r.error;
};

describe("checkConcern", () => {
  it("accepts a minimal piece of feedback", () => {
    expect(checkConcern(base, TODAY)).toMatchObject({ ok: true, action: "feedback", category: "Assessment" });
  });

  it("needs a type, a category, what happened, the urgent answer and the declaration", () => {
    expect(err({ action: "" })).toBe("Choose what you would like to do.");
    expect(err({ action: "rant" })).toBe("Choose what you would like to do.");
    expect(err({ category: "" })).toBe("Select a category.");
    expect(err({ category: "Made up" })).toBe("Select a category.");
    expect(err({ what: "   " })).toBe("Tell us what happened or what you would like us to know.");
    expect(err({ urgent: "" })).toBe("Tell us whether this is urgent or about someone’s safety.");
    expect(err({ declaration: false })).toBe("Tick the declaration to confirm your information is true and correct.");
  });

  it("needs a name for a concern or formal complaint, but not for a compliment or feedback", () => {
    expect(err({ action: "concern" })).toMatch(/full name/);
    expect(err({ action: "complaint" })).toMatch(/full name/);
    expect(err({ action: "complaint", fullName: "Riya Kaur" })).toBeNull();
    expect(err({ action: "compliment" })).toBeNull();
  });

  it("needs the email or phone for the chosen way to contact, and checks their format", () => {
    expect(err({ contactBy: "Email" })).toBe("Add your email so we can reply by email.");
    expect(err({ contactBy: "Phone" })).toBe("Add your phone number so we can call you.");
    expect(err({ contactBy: "Pigeon" })).toBe("Choose email or phone as the way to contact you.");
    expect(err({ email: "not-an-email" })).toBe("Enter a valid email address.");
    expect(err({ phone: "12" })).toBe("Enter a valid phone number.");
    expect(err({ contactBy: "Phone", phone: "0400 000 000" })).toBeNull();
  });

  it("rejects a date in the future or not a date, and unknown answers", () => {
    expect(err({ happenedOn: "2026-11-28" })).toBe("The date it happened can’t be in the future.");
    expect(err({ happenedOn: "yesterday" })).toBe("Enter a valid date.");
    expect(err({ happenedOn: TODAY })).toBeNull();
    expect(err({ role: "Alien" })).toBe("Choose who you are.");
    expect(err({ raisedBefore: "Maybe" })).toMatch(/already raised/);
    expect(err({ supportPerson: "Maybe" })).toMatch(/support person/);
  });

  it("trims and limits text, and drops who they spoke to unless they said Yes", () => {
    const r = checkConcern({ ...base, what: `  ${"x".repeat(5000)}  `, raisedBefore: "No", raisedWith: "Sarah, Monday" }, TODAY);
    expect(r.ok && r.what.length).toBe(4000);
    expect(r.ok && r.raisedWith).toBe("");
    const yes = checkConcern({ ...base, raisedBefore: "Yes", raisedWith: "Sarah, Monday" }, TODAY);
    expect(yes.ok && yes.raisedWith).toBe("Sarah, Monday");
  });
});

describe("concernText", () => {
  it("lists every answer in order and flags an urgent matter", () => {
    const r = checkConcern({ ...base, action: "complaint", fullName: "Riya Kaur", urgent: "Yes", raisedBefore: "Yes", raisedWith: "Sarah" }, TODAY);
    if (!r.ok) throw new Error(r.error);
    const text = concernText(r);
    expect(text.split("\n")[0]).toBe("Feedback and concerns — Lodge a formal complaint");
    expect(text).toContain("⚠ URGENT or about someone’s safety");
    expect(text).toContain("Full name: Riya Kaur");
    expect(text).toContain("What happened:\nThe upload page timed out twice.");
    expect(text).toContain("Raised with, and when: Sarah");
    expect(text).toContain("Who was involved: —");
    expect(text).not.toMatch(/\n\n\n/);
  });
});
