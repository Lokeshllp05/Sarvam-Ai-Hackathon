"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, CheckCircle2, Copy, Loader2, Phone, ShieldAlert, Sparkles } from "lucide-react";
import { buildSafeTelHref, INTERACTION_TYPES } from "@/lib/validations";
import type { Interaction, Relationship } from "@/types/database";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface CallHandoffActionsProps {
  relationship: Relationship;
  onInteractionLogged: (interaction: Interaction) => void;
  compact?: boolean;
}

export function CallHandoffActions({
  relationship,
  onInteractionLogged,
  compact = false,
}: CallHandoffActionsProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [interactionType, setInteractionType] = useState<string>("call");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastLoggedId, setLastLoggedId] = useState<string | null>(null);

  const telHref = buildSafeTelHref(relationship.phone_number);
  const isDoNotContact = relationship.contact_status === "do_not_contact";

  async function handleCopyNumber() {
    try {
      await navigator.clipboard.writeText(relationship.phone_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handleConfirmInteraction(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationship_id: relationship.id,
          interaction_type: interactionType,
          notes: notes.trim(),
          occurred_at: new Date().toISOString(),
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Failed to record conversation.");
        return;
      }

      setNotes("");
      setConfirmOpen(false);
      setLastLoggedId(
        payload.interaction?.notes?.trim() ? payload.interaction.id : null
      );
      onInteractionLogged(payload.interaction);
    } catch {
      setError("Network error while saving your conversation log.");
    } finally {
      setSubmitting(false);
    }
  }

  if (isDoNotContact) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-md border border-muted px-2.5 py-1.5 text-xs text-muted-foreground">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
        <span>Outreach disabled (Do not contact)</span>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {telHref ? (
          <a
            href={telHref}
            className={buttonVariants({ size: compact ? "sm" : "default" })}
          >
            <Phone className="mr-1.5 h-4 w-4" />
            Call {compact ? "" : relationship.name}
          </a>
        ) : (
          <Button
            type="button"
            variant="outline"
            size={compact ? "sm" : "default"}
            disabled
          >
            Invalid number
          </Button>
        )}

        <Button
          type="button"
          variant="outline"
          size={compact ? "sm" : "default"}
          onClick={handleCopyNumber}
          title="Copy phone number"
        >
          {copied ? (
            <>
              <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
              Copied
            </>
          ) : (
            <>
              <Copy className="mr-1.5 h-3.5 w-3.5" />
              {compact ? "Copy" : relationship.phone_number}
            </>
          )}
        </Button>

        <Button
          type="button"
          variant="secondary"
          size={compact ? "sm" : "default"}
          onClick={() => setConfirmOpen(true)}
        >
          <CheckCircle2 className="mr-1.5 h-4 w-4" />
          Log completed call
        </Button>

        {lastLoggedId && (
          <Link
            href={`/reminders?interaction=${lastLoggedId}&contact=${relationship.id}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Sparkles className="mr-1.5 h-3.5 w-3.5 text-amber-700" />
            Extract follow-up
          </Link>
        )}
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm conversation with {relationship.name}</DialogTitle>
            <DialogDescription>
              Opening your phone dialer never logs a call automatically. Save a
              record only after you actually connected.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmInteraction} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="interaction_type">How did you connect?</Label>
              <select
                id="interaction_type"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                value={interactionType}
                onChange={(e) => setInteractionType(e.target.value)}
              >
                {INTERACTION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type === "call"
                      ? "Phone call"
                      : type === "voice_note"
                        ? "Voice note"
                        : type === "message"
                          ? "Message"
                          : "In person"}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="interaction_notes">
                What did you talk about? (optional)
              </Label>
              <Textarea
                id="interaction_notes"
                rows={3}
                maxLength={2000}
                placeholder="e.g., Talked about her mango tree and planned a Sunday call."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Confirm &amp; save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
