"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft, MessageSquareHeart, Pencil, PhoneCall, Trash2 } from "lucide-react";
import type { Interaction, Relationship } from "@/types/database";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ContactFormDialog } from "@/components/relationships/contact-form-dialog";
import { CallHandoffActions } from "@/components/relationships/call-handoff-actions";
import {
  formatLanguageLabel,
  formatLastContacted,
  PulseBadge,
} from "@/components/relationships/pulse-badge";

export function PersonDetailView({
  initialRelationship,
  initialInteractions,
}: {
  initialRelationship: Relationship;
  initialInteractions: Interaction[];
}) {
  const router = useRouter();
  const [relationship, setRelationship] =
    useState<Relationship>(initialRelationship);
  const [interactions, setInteractions] =
    useState<Interaction[]>(initialInteractions);
  const [editOpen, setEditOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleInteractionLogged(interaction: Interaction) {
    setInteractions((prev) => [interaction, ...prev]);
    setRelationship((prev) => ({
      ...prev,
      last_contacted_at:
        prev.last_contacted_at &&
        prev.last_contacted_at > interaction.occurred_at
          ? prev.last_contacted_at
          : interaction.occurred_at,
    }));
  }

  async function handleDelete() {
    if (
      !window.confirm(
        `Delete ${relationship.name} and all recorded interactions? This cannot be undone.`
      )
    ) {
      return;
    }

    setError(null);
    setDeleting(true);
    try {
      const response = await fetch(`/api/relationships/${relationship.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const payload = await response.json();
        setError(payload.error ?? "Unable to delete contact.");
        return;
      }
      router.push("/people");
      router.refresh();
    } catch {
      setError("Network error while deleting contact.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/people"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to People
        </Link>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditOpen(true)}
          >
            <Pencil className="h-3.5 w-3.5 mr-1.5" />
            Edit
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-destructive hover:text-destructive"
            disabled={deleting}
            onClick={handleDelete}
          >
            <Trash2 className="h-3.5 w-3.5 mr-1.5" />
            Delete
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <CardTitle className="text-2xl">{relationship.name}</CardTitle>
              <CardDescription>
                {relationship.relationship_type} •{" "}
                {formatLanguageLabel(relationship.preferred_language)} • Cadence:
                every {relationship.contact_frequency_days} days
              </CardDescription>
            </div>
            <PulseBadge relationship={relationship} />
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {formatLastContacted(relationship.last_contacted_at)}
          </p>

          {relationship.notes && (
            <div className="rounded-lg bg-muted/50 p-3 text-sm">
              {relationship.notes}
            </div>
          )}

          <CallHandoffActions
            relationship={relationship}
            onInteractionLogged={handleInteractionLogged}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <PhoneCall className="h-4 w-4 text-amber-700" />
            Confirmed interaction history ({interactions.length})
          </CardTitle>
          <CardDescription>
            Only calls and conversations you manually confirmed are recorded.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {interactions.length === 0 ? (
            <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground space-y-1">
              <MessageSquareHeart className="h-5 w-5 mx-auto text-amber-700/70" />
              <p>No confirmed conversations logged yet.</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {interactions.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border p-3 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="secondary" className="capitalize">
                      {item.interaction_type.replace("_", " ")}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(item.occurred_at), "PPp")}
                    </span>
                  </div>
                  {item.notes ? (
                    <p className="text-sm">{item.notes}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground italic">
                      No notes added.
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <ContactFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        initialContact={relationship}
        onSaved={setRelationship}
      />
    </div>
  );
}
