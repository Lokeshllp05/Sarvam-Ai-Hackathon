import { describe, expect, it } from "vitest";
import {
  buildSafeTelHref,
  interactionCreateSchema,
  relationshipCreateSchema,
} from "@/lib/validations";

describe("relationshipCreateSchema", () => {
  it("accepts a valid contact payload with defaults", () => {
    const parsed = relationshipCreateSchema.parse({
      name: "Grandma",
      relationship_type: "Grandmother",
      phone_number: "+91 98765 43210",
    });

    expect(parsed.name).toBe("Grandma");
    expect(parsed.preferred_language).toBe("te-IN");
    expect(parsed.contact_frequency_days).toBe(7);
    expect(parsed.reminders_enabled).toBe(true);
    expect(parsed.contact_status).toBe("active");
  });

  it("rejects empty name and invalid phone numbers", () => {
    const result = relationshipCreateSchema.safeParse({
      name: "   ",
      relationship_type: "Grandmother",
      phone_number: "abc",
    });

    expect(result.success).toBe(false);
  });

  it("rejects out-of-range contact cadence", () => {
    const result = relationshipCreateSchema.safeParse({
      name: "Amma",
      relationship_type: "Mother",
      phone_number: "+919876543210",
      contact_frequency_days: 0,
    });

    expect(result.success).toBe(false);
  });
});

describe("buildSafeTelHref", () => {
  it("normalizes formatted phone numbers into tel: links", () => {
    expect(buildSafeTelHref("+91 (987) 654-3210")).toBe("tel:+919876543210");
    expect(buildSafeTelHref("98765 43210")).toBe("tel:9876543210");
  });

  it("returns null for short or non-dialable inputs", () => {
    expect(buildSafeTelHref("12")).toBeNull();
    expect(buildSafeTelHref("javascript:alert(1)")).toBeNull();
  });
});

describe("interactionCreateSchema", () => {
  it("validates a confirmed call payload", () => {
    const parsed = interactionCreateSchema.parse({
      relationship_id: "11111111-1111-4111-8111-111111111111",
      interaction_type: "call",
      notes: "Talked about mango season",
    });

    expect(parsed.interaction_type).toBe("call");
    expect(parsed.notes).toBe("Talked about mango season");
  });

  it("rejects non-UUID relationship_id", () => {
    const result = interactionCreateSchema.safeParse({
      relationship_id: "not-a-uuid",
      interaction_type: "call",
    });
    expect(result.success).toBe(false);
  });
});
