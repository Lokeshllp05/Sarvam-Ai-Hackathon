"use client";

import { formatDistanceToNow } from "date-fns";
import { computeRelationshipPulse } from "@/lib/pulse";
import { SUPPORTED_LANGUAGES } from "@/lib/validations/relationship";
import type { Relationship } from "@/types/database";
import { Badge } from "@/components/ui/badge";

export function formatLanguageLabel(code: string): string {
  const match = SUPPORTED_LANGUAGES.find((l) => l.code === code);
  return match ? match.label.split(" ")[0] : code;
}

export function formatLastContacted(lastContactedAt: string | null): string {
  if (!lastContactedAt) return "No confirmed calls yet";
  const parsed = new Date(lastContactedAt);
  if (Number.isNaN(parsed.getTime())) return "No confirmed calls yet";
  return `Last connected ${formatDistanceToNow(parsed, { addSuffix: true })}`;
}

export function PulseBadge({ relationship }: { relationship: Relationship }) {
  const { state, daysSince } = computeRelationshipPulse(relationship);

  if (relationship.contact_status === "do_not_contact") {
    return (
      <Badge variant="outline" className="text-muted-foreground">
        Do not contact
      </Badge>
    );
  }

  switch (state) {
    case "due":
      return (
        <Badge className="bg-amber-100 text-amber-900 hover:bg-amber-100 border-amber-200">
          Ready to reconnect{daysSince !== null ? ` • ${daysSince}d` : ""}
        </Badge>
      );
    case "connected":
      return (
        <Badge className="bg-emerald-100 text-emerald-900 hover:bg-emerald-100 border-emerald-200">
          Recently connected{daysSince !== null ? ` • ${daysSince}d` : ""}
        </Badge>
      );
    case "paused":
      return (
        <Badge variant="secondary" className="text-muted-foreground">
          Paused
        </Badge>
      );
    case "not_started":
      return (
        <Badge variant="outline" className="text-amber-900 border-amber-200">
          Say hello first
        </Badge>
      );
  }
}
