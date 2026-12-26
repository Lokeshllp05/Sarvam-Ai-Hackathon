import type { PulseState, Relationship } from "@/types/database";

/**
 * Computes whole UTC calendar days elapsed between `fromIso` and `now`.
 * Using UTC date boundaries avoids fractional-hour drift and DST shifts.
 */
export function calendarDaysSince(
  fromIso: string,
  now: Date = new Date()
): number {
  const parsed = new Date(fromIso);
  if (Number.isNaN(parsed.getTime())) return 0;

  const fromUtcDay = Date.UTC(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate()
  );
  const nowUtcDay = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const diffDays = Math.floor((nowUtcDay - fromUtcDay) / 86_400_000);
  return Math.max(0, diffDays);
}

/**
 * Deterministic Relationship Pulse state from user-set cadence & boundaries.
 * Never produces guilt scores or penalties.
 */
export function computeRelationshipPulse(
  relationship: Pick<
    Relationship,
    "reminders_enabled" | "contact_status" | "last_contacted_at" | "contact_frequency_days"
  >,
  now: Date = new Date()
): { state: PulseState; daysSince: number | null } {
  if (!relationship.reminders_enabled || relationship.contact_status !== "active") {
    return {
      state: "paused",
      daysSince: relationship.last_contacted_at
        ? calendarDaysSince(relationship.last_contacted_at, now)
        : null,
    };
  }

  if (!relationship.last_contacted_at) {
    return { state: "not_started", daysSince: null };
  }

  const daysSince = calendarDaysSince(relationship.last_contacted_at, now);
  const state: PulseState =
    daysSince >= relationship.contact_frequency_days ? "due" : "connected";

  return { state, daysSince };
}
