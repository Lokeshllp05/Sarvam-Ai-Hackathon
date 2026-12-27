"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { addDays, format } from "date-fns";
import {
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  Loader2,
  Phone,
  Plus,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { buildSafeTelHref } from "@/lib/validations/relationship";
import type {
  FollowUp,
  FollowUpStatus,
  Interaction,
  Relationship,
} from "@/types/database";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface CandidateFollowUp {
  id: string;
  topic: string;
  suggested_message: string;
  remind_date: string;
  saved?: boolean;
}

interface RemindersWorkspaceProps {
  relationships: Relationship[];
  interactions: Interaction[];
  initialFollowUps: FollowUp[];
  defaultContactId?: string;
  defaultInteractionId?: string;
}

function toDateInputValue(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

function dateInputToIso(dateStr: string): string {
  const parsed = new Date(`${dateStr}T09:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    return addDays(new Date(), 7).toISOString();
  }
  return parsed.toISOString();
}

export function RemindersWorkspace({
  relationships,
  interactions,
  initialFollowUps,
  defaultContactId,
  defaultInteractionId,
}: RemindersWorkspaceProps) {
  const initialInteraction = useMemo(
    () => interactions.find((i) => i.id === defaultInteractionId) ?? null,
    [interactions, defaultInteractionId]
  );

  const activeContacts = useMemo(
    () => relationships.filter((r) => r.contact_status !== "do_not_contact"),
    [relationships]
  );

  const initialContact =
    initialInteraction?.relationship_id ??
    (defaultContactId &&
    activeContacts.some((r) => r.id === defaultContactId)
      ? defaultContactId
      : (activeContacts[0]?.id ?? ""));

  const [selectedContactId, setSelectedContactId] = useState(initialContact);
  const [selectedInteractionId, setSelectedInteractionId] = useState(
    initialInteraction?.id ?? ""
  );
  const [approvedNotes, setApprovedNotes] = useState(
    initialInteraction?.notes ?? ""
  );
  const [notesApproved, setNotesApproved] = useState(
    Boolean(initialInteraction?.notes)
  );

  const [extracting, setExtracting] = useState(false);
  const [candidates, setCandidates] = useState<CandidateFollowUp[]>([]);
  const [savingCandidateId, setSavingCandidateId] = useState<string | null>(
    null
  );

  // Manual reminder state
  const [manualTopic, setManualTopic] = useState("");
  const [manualMessage, setManualMessage] = useState("");
  const [manualDate, setManualDate] = useState(
    toDateInputValue(addDays(new Date(), 7))
  );
  const [creatingManual, setCreatingManual] = useState(false);

  const [followUps, setFollowUps] = useState<FollowUp[]>(initialFollowUps);
  const [statusFilter, setStatusFilter] = useState<"all" | FollowUpStatus>(
    "pending"
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const relationshipMap = useMemo(() => {
    const map = new Map<string, Relationship>();
    for (const r of relationships) {
      map.set(r.id, r);
    }
    return map;
  }, [relationships]);

  const contactInteractions = useMemo(
    () =>
      interactions.filter(
        (i) => i.relationship_id === selectedContactId && i.notes.trim() !== ""
      ),
    [interactions, selectedContactId]
  );

  const filteredFollowUps = useMemo(() => {
    return followUps.filter((item) =>
      statusFilter === "all" ? true : item.status === statusFilter
    );
  }, [followUps, statusFilter]);

  function handleInteractionSelect(interactionId: string) {
    setSelectedInteractionId(interactionId);
    const match = interactions.find((i) => i.id === interactionId);
    if (match) {
      setApprovedNotes(match.notes);
      setNotesApproved(false);
    }
  }

  async function handleExtractFollowUps(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!selectedContactId) {
      setError("Select an active or paused contact first.");
      return;
    }
    if (approvedNotes.trim().length < 5) {
      setError("Enter at least 5 characters of post-call notes.");
      return;
    }
    if (!notesApproved) {
      setError(
        "Check the approval box confirming you reviewed the call notes."
      );
      return;
    }

    setExtracting(true);
    try {
      const response = await fetch("/api/ai/follow-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationship_id: selectedContactId,
          interaction_id: selectedInteractionId || undefined,
          approved_notes: approvedNotes.trim(),
          is_approved: true,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Unable to extract follow-up topics.");
        return;
      }

      const items: CandidateFollowUp[] = (payload.follow_ups ?? []).map(
        (
          item: {
            topic: string;
            suggested_message: string;
            days_from_now: number;
          },
          idx: number
        ) => ({
          id: `cand-${Date.now()}-${idx}`,
          topic: item.topic,
          suggested_message: item.suggested_message,
          remind_date: toDateInputValue(
            addDays(new Date(), item.days_from_now || 7)
          ),
        })
      );
      setCandidates(items);
      setInfo(
        "Review and edit candidate follow-ups below, then approve to save."
      );
    } catch {
      setError("Network error while extracting follow-up topics.");
    } finally {
      setExtracting(false);
    }
  }

  async function handleApproveCandidate(candidate: CandidateFollowUp) {
    if (!selectedContactId) return;
    setError(null);
    setSavingCandidateId(candidate.id);
    try {
      const res = await fetch("/api/follow-ups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationship_id: selectedContactId,
          interaction_id: selectedInteractionId || null,
          topic: candidate.topic.trim(),
          suggested_message: candidate.suggested_message.trim(),
          remind_at: dateInputToIso(candidate.remind_date),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error ?? "Failed to save reminder.");
        return;
      }

      setFollowUps((prev) =>
        [...prev, payload.follow_up].sort((a, b) =>
          a.remind_at.localeCompare(b.remind_at)
        )
      );
      setCandidates((prev) =>
        prev.map((c) => (c.id === candidate.id ? { ...c, saved: true } : c))
      );
      setInfo(`Saved reminder: "${candidate.topic}".`);
    } catch {
      setError("Network error while saving reminder.");
    } finally {
      setSavingCandidateId(null);
    }
  }

  async function handleCreateManual(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedContactId || manualTopic.trim().length < 2) {
      setError("Choose a contact and enter a follow-up topic.");
      return;
    }

    setError(null);
    setCreatingManual(true);
    try {
      const res = await fetch("/api/follow-ups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationship_id: selectedContactId,
          topic: manualTopic.trim(),
          suggested_message: manualMessage.trim(),
          remind_at: dateInputToIso(manualDate),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error ?? "Failed to create reminder.");
        return;
      }
      setFollowUps((prev) =>
        [...prev, payload.follow_up].sort((a, b) =>
          a.remind_at.localeCompare(b.remind_at)
        )
      );
      setManualTopic("");
      setManualMessage("");
      setInfo("Reminder created.");
    } catch {
      setError("Network error while creating reminder.");
    } finally {
      setCreatingManual(false);
    }
  }

  async function handleUpdateFollowUp(
    id: string,
    patch: { status?: FollowUpStatus; remind_at?: string }
  ) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/follow-ups/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error ?? "Failed to update reminder.");
        return;
      }
      setFollowUps((prev) =>
        prev.map((item) => (item.id === id ? payload.follow_up : item))
      );
    } catch {
      setError("Network error while updating reminder.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteFollowUp(id: string) {
    if (!window.confirm("Delete this reminder?")) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/follow-ups/${id}`, { method: "DELETE" });
      if (res.ok) {
        setFollowUps((prev) => prev.filter((item) => item.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Follow-up Intelligence &amp; Reminders
        </h1>
        <p className="text-sm text-muted-foreground">
          Turn approved post-call notes into gentle, optional reminders—or add
          your own. You approve every reminder before it is scheduled.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {info && (
        <Alert>
          <AlertDescription>{info}</AlertDescription>
        </Alert>
      )}

      {activeContacts.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center space-y-3">
            <p className="font-medium">No eligible contacts yet</p>
            <p className="text-sm text-muted-foreground">
              Add an active or paused contact (not Do Not Contact) to schedule
              follow-up reminders.
            </p>
            <Link href="/people" className={buttonVariants()}>
              Go to People
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-700" />
                Extract from post-call notes (Sarvam 105B)
              </CardTitle>
              <CardDescription>
                Pick a contact and confirm your notes to suggest follow-up
                topics.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleExtractFollowUps} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="fu_contact">Contact</Label>
                  <select
                    id="fu_contact"
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                    value={selectedContactId}
                    onChange={(e) => {
                      setSelectedContactId(e.target.value);
                      setSelectedInteractionId("");
                      setCandidates([]);
                    }}
                  >
                    {activeContacts.map((rel) => (
                      <option key={rel.id} value={rel.id}>
                        {rel.name} ({rel.relationship_type})
                      </option>
                    ))}
                  </select>
                </div>

                {contactInteractions.length > 0 && (
                  <div className="space-y-1.5">
                    <Label htmlFor="fu_interaction">
                      Load from confirmed call (optional)
                    </Label>
                    <select
                      id="fu_interaction"
                      className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                      value={selectedInteractionId}
                      onChange={(e) => handleInteractionSelect(e.target.value)}
                    >
                      <option value="">Write custom post-call notes</option>
                      {contactInteractions.map((inter) => (
                        <option key={inter.id} value={inter.id}>
                          {format(new Date(inter.occurred_at), "PP")} —{" "}
                          {inter.notes.slice(0, 48)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="fu_notes">Approved post-call notes</Label>
                  <Textarea
                    id="fu_notes"
                    rows={3}
                    maxLength={2000}
                    placeholder="e.g., Grandma planted a new mango sapling and has a routine eye checkup next Friday."
                    value={approvedNotes}
                    onChange={(e) => {
                      setApprovedNotes(e.target.value);
                      setNotesApproved(false);
                    }}
                  />
                </div>

                <div className="flex items-start gap-2">
                  <input
                    id="approve_notes"
                    type="checkbox"
                    className="mt-1 h-4 w-4 rounded border-input"
                    checked={notesApproved}
                    onChange={(e) => setNotesApproved(e.target.checked)}
                  />
                  <Label
                    htmlFor="approve_notes"
                    className="font-normal text-sm"
                  >
                    I reviewed these notes and want topic suggestions.
                  </Label>
                </div>

                <Button type="submit" disabled={extracting}>
                  {extracting ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="mr-1.5 h-4 w-4" />
                  )}
                  {extracting ? "Extracting..." : "Extract follow-up topics"}
                </Button>
              </form>

              {candidates.length > 0 && (
                <div className="space-y-3 pt-3 border-t">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Candidate reminders (approve to save)
                  </p>
                  {candidates.map((cand) => (
                    <div
                      key={cand.id}
                      className="rounded-lg border p-3 space-y-2"
                    >
                      <Input
                        aria-label="Candidate topic"
                        value={cand.topic}
                        onChange={(e) =>
                          setCandidates((prev) =>
                            prev.map((c) =>
                              c.id === cand.id
                                ? { ...c, topic: e.target.value }
                                : c
                            )
                          )
                        }
                      />
                      <Textarea
                        aria-label="Candidate message"
                        rows={2}
                        value={cand.suggested_message}
                        onChange={(e) =>
                          setCandidates((prev) =>
                            prev.map((c) =>
                              c.id === cand.id
                                ? { ...c, suggested_message: e.target.value }
                                : c
                            )
                          )
                        }
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Input
                          type="date"
                          aria-label="Reminder date"
                          className="w-auto"
                          value={cand.remind_date}
                          onChange={(e) =>
                            setCandidates((prev) =>
                              prev.map((c) =>
                                c.id === cand.id
                                  ? { ...c, remind_date: e.target.value }
                                  : c
                              )
                            )
                          }
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={
                            cand.saved || savingCandidateId === cand.id
                          }
                          onClick={() => handleApproveCandidate(cand)}
                        >
                          <Check className="mr-1.5 h-3.5 w-3.5" />
                          {cand.saved
                            ? "Approved & Saved"
                            : savingCandidateId === cand.id
                              ? "Saving..."
                              : "Approve & Save"}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Plus className="h-4 w-4 text-amber-700" />
                Add a reminder manually
              </CardTitle>
              <CardDescription>
                Schedule a calm, in-app follow-up without calling AI.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateManual} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="manual_topic">Follow-up topic</Label>
                  <Input
                    id="manual_topic"
                    maxLength={200}
                    placeholder="e.g., Ask how the mango tree sapling is doing"
                    value={manualTopic}
                    onChange={(e) => setManualTopic(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="manual_msg">
                    Opener note (optional)
                  </Label>
                  <Textarea
                    id="manual_msg"
                    rows={2}
                    maxLength={600}
                    placeholder="e.g., Grandma, how did the new mango sapling handle the rain?"
                    value={manualMessage}
                    onChange={(e) => setManualMessage(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="manual_date">Remind on</Label>
                  <Input
                    id="manual_date"
                    type="date"
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                  />
                </div>
                <Button type="submit" disabled={creatingManual}>
                  {creatingManual && (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  )}
                  Schedule reminder
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <BellRing className="h-4 w-4 text-amber-700" />
            Your reminders ({filteredFollowUps.length})
          </h2>
          <select
            aria-label="Filter reminders by status"
            className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | FollowUpStatus)
            }
          >
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="dismissed">Dismissed</option>
            <option value="all">All</option>
          </select>
        </div>

        {filteredFollowUps.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No reminders in this view.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {filteredFollowUps.map((item) => {
              const contact = relationshipMap.get(item.relationship_id);
              const isPausedOrDnc =
                contact?.contact_status !== "active" ||
                !contact?.reminders_enabled;
              const telHref =
                contact && contact.contact_status !== "do_not_contact"
                  ? buildSafeTelHref(contact.phone_number)
                  : null;

              return (
                <Card key={item.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">{item.topic}</CardTitle>
                        <CardDescription>
                          {contact?.name ?? "Contact"} •{" "}
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="h-3 w-3" />
                            {format(new Date(item.remind_at), "PP")}
                          </span>
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-1">
                        {isPausedOrDnc && (
                          <Badge variant="outline">Contact paused</Badge>
                        )}
                        <Badge
                          variant={
                            item.status === "completed"
                              ? "secondary"
                              : "outline"
                          }
                          className="capitalize"
                        >
                          {item.status}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    {item.suggested_message && (
                      <p className="text-sm text-muted-foreground">
                        {item.suggested_message}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.status === "pending" && (
                        <>
                          <Button
                            size="xs"
                            variant="secondary"
                            disabled={busyId === item.id}
                            onClick={() =>
                              handleUpdateFollowUp(item.id, {
                                status: "completed",
                              })
                            }
                          >
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Done
                          </Button>
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={busyId === item.id}
                            onClick={() =>
                              handleUpdateFollowUp(item.id, {
                                remind_at: addDays(
                                  new Date(item.remind_at),
                                  7
                                ).toISOString(),
                              })
                            }
                          >
                            +7 days
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            disabled={busyId === item.id}
                            onClick={() =>
                              handleUpdateFollowUp(item.id, {
                                status: "dismissed",
                              })
                            }
                          >
                            <XCircle className="h-3 w-3 mr-1" />
                            Dismiss
                          </Button>
                        </>
                      )}

                      {telHref && item.status === "pending" && (
                        <a
                          href={telHref}
                          className={buttonVariants({
                            variant: "outline",
                            size: "xs",
                          })}
                        >
                          <Phone className="h-3 w-3 mr-1" />
                          Call {contact?.name}
                        </a>
                      )}

                      <Button
                        size="xs"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        disabled={busyId === item.id}
                        onClick={() => handleDeleteFollowUp(item.id)}
                      >
                        <Trash2 className="h-3 w-3 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
