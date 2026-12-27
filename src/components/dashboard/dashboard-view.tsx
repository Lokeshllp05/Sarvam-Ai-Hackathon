"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  HeartHandshake,
  Mic,
  Plus,
  Sprout,
  Users,
} from "lucide-react";
import { computeGardenMilestone } from "@/lib/garden";
import { computeRelationshipPulse } from "@/lib/pulse";
import type { FollowUp, Interaction, Relationship } from "@/types/database";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ContactFormDialog } from "@/components/relationships/contact-form-dialog";
import { CallHandoffActions } from "@/components/relationships/call-handoff-actions";
import {
  formatLanguageLabel,
  formatLastContacted,
  PulseBadge,
} from "@/components/relationships/pulse-badge";

interface DashboardViewProps {
  initialRelationships: Relationship[];
  initialInteractions: Interaction[];
  initialFollowUps: FollowUp[];
  displayName: string;
}

export function DashboardView({
  initialRelationships,
  initialInteractions,
  initialFollowUps,
  displayName,
}: DashboardViewProps) {
  const [relationships, setRelationships] =
    useState<Relationship[]>(initialRelationships);
  const [interactions, setInteractions] =
    useState<Interaction[]>(initialInteractions);
  const [createOpen, setCreateOpen] = useState(false);

  const summary = useMemo(() => {
    let due = 0;
    let connected = 0;
    let notStarted = 0;
    let paused = 0;

    for (const rel of relationships) {
      const { state } = computeRelationshipPulse(rel);
      if (state === "due") due += 1;
      else if (state === "connected") connected += 1;
      else if (state === "not_started") notStarted += 1;
      else paused += 1;
    }

    return { due, connected, notStarted, paused };
  }, [relationships]);

  const garden = useMemo(
    () => computeGardenMilestone(interactions.length),
    [interactions.length]
  );

  const activeFollowUps = useMemo(() => {
    const activeRelMap = new Map(
      relationships
        .filter((r) => r.contact_status === "active" && r.reminders_enabled)
        .map((r) => [r.id, r])
    );
    return initialFollowUps
      .filter((f) => f.status === "pending" && activeRelMap.has(f.relationship_id))
      .map((f) => ({
        followUp: f,
        contact: activeRelMap.get(f.relationship_id)!,
      }));
  }, [initialFollowUps, relationships]);

  function handleSaved(saved: Relationship) {
    setRelationships((prev) => {
      const exists = prev.some((r) => r.id === saved.id);
      return exists
        ? prev.map((r) => (r.id === saved.id ? saved : r))
        : [saved, ...prev];
    });
  }

  function handleInteractionLogged(interaction: Interaction) {
    setInteractions((prev) => [interaction, ...prev]);
    setRelationships((prev) =>
      prev.map((rel) =>
        rel.id === interaction.relationship_id
          ? {
              ...rel,
              last_contacted_at:
                rel.last_contacted_at &&
                rel.last_contacted_at > interaction.occurred_at
                  ? rel.last_contacted_at
                  : interaction.occurred_at,
            }
          : rel
      )
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight truncate">
            {displayName ? `Namaskaram, ${displayName}` : "Your Family Circle"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Pick someone to call today. Dialing never logs automatically—only
            conversations you confirm count.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/memories"
            className={buttonVariants({ variant: "outline" })}
          >
            <Mic className="mr-1.5 h-4 w-4" />
            Record memory
          </Link>
          <Button
            onClick={() => setCreateOpen(true)}
            className="shrink-0"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add contact
          </Button>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardDescription>Ready to call</CardDescription>
            <CardTitle className="text-2xl">{summary.due}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardDescription>Connected</CardDescription>
            <CardTitle className="text-2xl">{summary.connected}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardDescription>First hello</CardDescription>
            <CardTitle className="text-2xl">{summary.notStarted}</CardTitle>
          </CardHeader>
        </Card>
        <Link href="/garden" className="block">
          <Card className="h-full hover:border-emerald-300 transition-colors">
            <CardHeader className="pb-1 pt-4 px-4">
              <CardDescription className="flex items-center gap-1">
                <Sprout className="h-3.5 w-3.5 text-emerald-700" />
                Garden stage
              </CardDescription>
              <CardTitle className="text-xl flex items-baseline gap-2">
                <span>{garden.label}</span>
                <span className="text-xs font-normal text-muted-foreground">
                  ({interactions.length} calls)
                </span>
              </CardTitle>
            </CardHeader>
          </Card>
        </Link>
      </section>

      {activeFollowUps.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <BellRing className="h-4 w-4 text-amber-700" />
              Follow-up reminders ({activeFollowUps.length})
            </h2>
            <Link
              href="/reminders"
              className="text-xs font-medium text-amber-900 hover:underline inline-flex items-center gap-1"
            >
              Manage reminders
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {activeFollowUps.slice(0, 4).map(({ followUp, contact }) => (
              <Card key={followUp.id}>
                <CardContent className="py-3.5 px-4 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-medium truncate">
                      {followUp.topic}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {contact.name} •{" "}
                      {format(new Date(followUp.remind_at), "PP")}
                    </p>
                  </div>
                  <Link
                    href="/reminders"
                    className={buttonVariants({ variant: "outline", size: "xs" })}
                  >
                    Open
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {relationships.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center space-y-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-800">
              <HeartHandshake className="h-6 w-6" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="font-semibold text-lg">
                Start with one person you want to call more
              </h2>
              <p className="text-sm text-muted-foreground">
                Add Grandma, Amma, Appa, or a close friend with their preferred
                language and comfortable check-in rhythm.
              </p>
            </div>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add your first contact
            </Button>
          </CardContent>
        </Card>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Users className="h-4 w-4 text-amber-700" />
              Your people ({relationships.length})
            </h2>
            <Link
              href="/people"
              className="text-xs font-medium text-amber-900 hover:underline inline-flex items-center gap-1"
            >
              Manage all
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {relationships.map((rel) => (
              <Card key={rel.id} className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="text-lg truncate">
                        <Link
                          href={`/people/${rel.id}`}
                          className="hover:underline"
                        >
                          {rel.name}
                        </Link>
                      </CardTitle>
                      <CardDescription className="truncate">
                        {rel.relationship_type} •{" "}
                        {formatLanguageLabel(rel.preferred_language)}
                      </CardDescription>
                    </div>
                    <PulseBadge relationship={rel} />
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="h-3.5 w-3.5" />
                      {formatLastContacted(rel.last_contacted_at)}
                    </span>
                    <Badge variant="outline" className="font-normal">
                      Every {rel.contact_frequency_days}d
                    </Badge>
                  </div>

                  {rel.notes && (
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {rel.notes}
                    </p>
                  )}

                  <div className="pt-1 flex flex-col gap-2">
                    <CallHandoffActions
                      relationship={rel}
                      onInteractionLogged={handleInteractionLogged}
                      compact
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        href={`/people/${rel.id}`}
                        className="text-xs font-medium text-muted-foreground hover:text-foreground underline underline-offset-4"
                      >
                        View details &amp; call history
                      </Link>
                      <Link
                        href={`/memories?contact=${rel.id}`}
                        className="text-xs font-medium text-amber-900 hover:underline"
                      >
                        Add memory
                      </Link>
                      <Link
                        href={`/reconnect?contact=${rel.id}`}
                        className="text-xs font-medium text-amber-900 hover:underline"
                      >
                        Reconnect
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      <ContactFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSaved={handleSaved}
      />
    </div>
  );
}
