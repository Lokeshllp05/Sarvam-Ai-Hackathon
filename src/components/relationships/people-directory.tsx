"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import type { Interaction, Relationship } from "@/types/database";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ContactFormDialog } from "@/components/relationships/contact-form-dialog";
import { CallHandoffActions } from "@/components/relationships/call-handoff-actions";
import {
  formatLanguageLabel,
  formatLastContacted,
  PulseBadge,
} from "@/components/relationships/pulse-badge";

export function PeopleDirectory({
  initialRelationships,
}: {
  initialRelationships: Relationship[];
}) {
  const [relationships, setRelationships] =
    useState<Relationship[]>(initialRelationships);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Relationship | null>(
    null
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return relationships.filter((rel) => {
      const matchesStatus =
        statusFilter === "all" || rel.contact_status === statusFilter;
      const matchesQuery =
        !query ||
        rel.name.toLowerCase().includes(query) ||
        rel.relationship_type.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  }, [relationships, search, statusFilter]);

  function handleSaved(saved: Relationship) {
    setRelationships((prev) => {
      const exists = prev.some((r) => r.id === saved.id);
      return exists
        ? prev.map((r) => (r.id === saved.id ? saved : r))
        : [saved, ...prev];
    });
  }

  function handleInteractionLogged(interaction: Interaction) {
    setRelationships((prev) =>
      prev.map((rel) =>
        rel.id === interaction.relationship_id
          ? { ...rel, last_contacted_at: interaction.occurred_at }
          : rel
      )
    );
  }

  async function handleDelete(contact: Relationship) {
    if (
      !window.confirm(
        `Delete ${contact.name} and all associated call history? This cannot be undone.`
      )
    ) {
      return;
    }

    setError(null);
    setDeletingId(contact.id);
    try {
      const response = await fetch(`/api/relationships/${contact.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const payload = await response.json();
        setError(payload.error ?? "Failed to delete contact.");
        return;
      }
      setRelationships((prev) => prev.filter((r) => r.id !== contact.id));
    } catch {
      setError("Network error while deleting contact.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">People</h1>
          <p className="text-sm text-muted-foreground">
            Manage loved ones, preferred languages, check-in cadence, and
            contact boundaries.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingContact(null);
            setDialogOpen(true);
          }}
          className="w-full sm:w-auto shrink-0"
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Add contact
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or relationship..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          aria-label="Filter by status"
          className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
          <option value="do_not_contact">Do not contact</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center space-y-2">
            <p className="font-medium">No matching contacts</p>
            <p className="text-sm text-muted-foreground">
              {relationships.length === 0
                ? "Add Grandma, parents, or close friends to begin."
                : "Try clearing your search or status filter."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((rel) => (
            <Card key={rel.id}>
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
                      {formatLanguageLabel(rel.preferred_language)} • Every{" "}
                      {rel.contact_frequency_days}d
                    </CardDescription>
                  </div>
                  <PulseBadge relationship={rel} />
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  {formatLastContacted(rel.last_contacted_at)}
                </p>

                <CallHandoffActions
                  relationship={rel}
                  onInteractionLogged={handleInteractionLogged}
                  compact
                />

                <div className="flex items-center justify-between pt-2 border-t">
                  <Link
                    href={`/people/${rel.id}`}
                    className="text-xs font-medium text-amber-900 hover:underline"
                  >
                    Open profile
                  </Link>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingContact(rel);
                        setDialogOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5 mr-1" />
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      disabled={deletingId === rel.id}
                      onClick={() => handleDelete(rel)}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" />
                      Delete
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ContactFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialContact={editingContact}
        onSaved={handleSaved}
      />
    </div>
  );
}
