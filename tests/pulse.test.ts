import { describe, expect, it } from "vitest";
import { calendarDaysSince, computeRelationshipPulse } from "@/lib/pulse";

describe("calendarDaysSince", () => {
  it("computes UTC calendar day differences accurately", () => {
    const now = new Date("2026-12-25T23:00:00Z");
    expect(calendarDaysSince("2026-12-25T01:00:00Z", now)).toBe(0);
    expect(calendarDaysSince("2026-12-24T22:00:00Z", now)).toBe(1);
    expect(calendarDaysSince("2026-12-18T10:00:00Z", now)).toBe(7);
  });

  it("never returns negative days for future timestamps", () => {
    const now = new Date("2026-12-25T10:00:00Z");
    expect(calendarDaysSince("2026-12-26T10:00:00Z", now)).toBe(0);
  });
});

describe("computeRelationshipPulse", () => {
  const now = new Date("2026-12-25T12:00:00Z");

  it("returns paused when reminders are disabled or contact is paused/do_not_contact", () => {
    expect(
      computeRelationshipPulse(
        {
          reminders_enabled: false,
          contact_status: "active",
          last_contacted_at: "2026-12-01T10:00:00Z",
          contact_frequency_days: 7,
        },
        now
      ).state
    ).toBe("paused");

    expect(
      computeRelationshipPulse(
        {
          reminders_enabled: true,
          contact_status: "do_not_contact",
          last_contacted_at: "2026-12-01T10:00:00Z",
          contact_frequency_days: 7,
        },
        now
      ).state
    ).toBe("paused");
  });

  it("returns not_started when active with no confirmed interaction", () => {
    const res = computeRelationshipPulse(
      {
        reminders_enabled: true,
        contact_status: "active",
        last_contacted_at: null,
        contact_frequency_days: 7,
      },
      now
    );
    expect(res).toEqual({ state: "not_started", daysSince: null });
  });

  it("returns connected before cadence threshold and due at/after threshold", () => {
    const connected = computeRelationshipPulse(
      {
        reminders_enabled: true,
        contact_status: "active",
        last_contacted_at: "2026-12-19T12:00:00Z",
        contact_frequency_days: 7,
      },
      now
    );
    expect(connected).toEqual({ state: "connected", daysSince: 6 });

    const due = computeRelationshipPulse(
      {
        reminders_enabled: true,
        contact_status: "active",
        last_contacted_at: "2026-12-18T12:00:00Z",
        contact_frequency_days: 7,
      },
      now
    );
    expect(due).toEqual({ state: "due", daysSince: 7 });
  });
});
