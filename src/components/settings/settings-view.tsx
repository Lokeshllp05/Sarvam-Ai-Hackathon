"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck, Trash2 } from "lucide-react";
import {
  CONTACT_STATUSES,
  SUPPORTED_LANGUAGES,
} from "@/lib/validations/relationship";
import type { ContactStatus, Profile, Relationship } from "@/types/database";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface SettingsViewProps {
  profile: Profile;
  initialRelationships: Relationship[];
}

export function SettingsView({
  profile,
  initialRelationships,
}: SettingsViewProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [preferredLanguage, setPreferredLanguage] = useState(
    profile.preferred_language
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [relationships, setRelationships] =
    useState<Relationship[]>(initialRelationships);
  const [updatingRelId, setUpdatingRelId] = useState<string | null>(null);

  const [deleteScope, setDeleteScope] = useState<
    "memories" | "drafts" | "follow_ups" | "interactions" | "all_data"
  >("memories");
  const [confirmText, setConfirmText] = useState("");
  const [deletingData, setDeletingData] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSavingProfile(true);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName.trim(),
          preferred_language: preferredLanguage,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error ?? "Failed to update settings.");
        return;
      }
      setInfo("Profile preferences saved.");
      router.refresh();
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleUpdateContactBoundary(
    relId: string,
    patch: {
      contact_status?: ContactStatus;
      reminders_enabled?: boolean;
      contact_frequency_days?: number;
    }
  ) {
    setUpdatingRelId(relId);
    setError(null);
    try {
      const res = await fetch(`/api/relationships/${relId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error ?? "Failed to update contact preference.");
        return;
      }
      setRelationships((prev) =>
        prev.map((r) => (r.id === relId ? payload.relationship : r))
      );
      setInfo("Updated contact preference.");
    } catch {
      setError("Network error while updating contact.");
    } finally {
      setUpdatingRelId(null);
    }
  }

  async function handleDeleteData(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (confirmText.trim() !== "DELETE") {
      setError('Please type "DELETE" to confirm permanent removal.');
      return;
    }

    setDeletingData(true);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope: deleteScope,
          confirm_text: "DELETE",
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error ?? "Failed to delete data.");
        return;
      }

      if (deleteScope === "all_data") {
        setRelationships([]);
      }
      setConfirmText("");
      setInfo(`Deleted ${deleteScope.replace("_", " ")} permanently.`);
      router.refresh();
    } catch {
      setError("Network error while deleting data.");
    } finally {
      setDeletingData(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Settings &amp; Privacy
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your language defaults, contact boundaries, and data
          deletion.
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

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your profile</CardTitle>
          <CardDescription>
            Used to personalize greetings and default speech/translation
            languages.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4 max-w-md">
            <div className="space-y-1.5">
              <Label htmlFor="settings_name">Display name</Label>
              <Input
                id="settings_name"
                required
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings_lang">Primary language</Label>
              <select
                id="settings_lang"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>

            <Button type="submit" disabled={savingProfile}>
              {savingProfile && (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              )}
              Save preferences
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            Contact cadence &amp; boundary controls
          </CardTitle>
          <CardDescription>
            Pause reminders or mark a contact Do Not Contact anytime. Paused
            contacts never trigger prompts.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {relationships.length === 0 ? (
            <p className="text-sm text-muted-foreground">No contacts yet.</p>
          ) : (
            <div className="space-y-3">
              {relationships.map((rel) => (
                <div
                  key={rel.id}
                  className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border p-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">{rel.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {rel.relationship_type} • Every{" "}
                      {rel.contact_frequency_days}d
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Boundary status for ${rel.name}`}
                      disabled={updatingRelId === rel.id}
                      className="flex h-8 rounded-md border border-input bg-background px-2.5 text-xs shadow-xs"
                      value={rel.contact_status}
                      onChange={(e) =>
                        handleUpdateContactBoundary(rel.id, {
                          contact_status: e.target.value as ContactStatus,
                        })
                      }
                    >
                      {CONTACT_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status === "active"
                            ? "Active"
                            : status === "paused"
                              ? "Paused"
                              : "Do not contact"}
                        </option>
                      ))}
                    </select>

                    <Button
                      type="button"
                      size="xs"
                      variant={rel.reminders_enabled ? "secondary" : "outline"}
                      disabled={updatingRelId === rel.id}
                      onClick={() =>
                        handleUpdateContactBoundary(rel.id, {
                          reminders_enabled: !rel.reminders_enabled,
                        })
                      }
                    >
                      {rel.reminders_enabled ? "Reminders on" : "Reminders off"}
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
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            Privacy &amp; data deletion
          </CardTitle>
          <CardDescription>
            Recorded voice clips are discarded immediately after Saaras
            transcription. All records are protected by Postgres Row Level
            Security.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleDeleteData} className="space-y-4 max-w-md">
            <div className="space-y-1.5">
              <Label htmlFor="delete_scope">What would you like to delete?</Label>
              <select
                id="delete_scope"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                value={deleteScope}
                onChange={(e) =>
                  setDeleteScope(
                    e.target.value as
                      | "memories"
                      | "drafts"
                      | "follow_ups"
                      | "interactions"
                      | "all_data"
                  )
                }
              >
                <option value="memories">All saved memories</option>
                <option value="drafts">All reconnection drafts</option>
                <option value="follow_ups">All follow-up reminders</option>
                <option value="interactions">All call logs</option>
                <option value="all_data">
                  Everything (contacts, memories, drafts, calls, reminders)
                </option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="delete_confirm">
                Type <code>DELETE</code> to confirm
              </Label>
              <Input
                id="delete_confirm"
                placeholder="DELETE"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              variant="destructive"
              disabled={deletingData}
            >
              {deletingData ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="mr-1.5 h-4 w-4" />
              )}
              Delete selected data
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
