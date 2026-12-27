"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Phone,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  buildSafeTelHref,
  SUPPORTED_LANGUAGES,
} from "@/lib/validations/relationship";
import type {
  Memory,
  MemorySuggestion,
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { VoiceRecorder } from "@/components/memories/voice-recorder";
import { formatLanguageLabel } from "@/components/relationships/pulse-badge";

interface MemoryBridgeWorkspaceProps {
  relationships: Relationship[];
  initialMemories: Memory[];
  defaultRelationshipId?: string;
}

export function MemoryBridgeWorkspace({
  relationships,
  initialMemories,
  defaultRelationshipId,
}: MemoryBridgeWorkspaceProps) {
  const initialSelected =
    defaultRelationshipId &&
    relationships.some((r) => r.id === defaultRelationshipId)
      ? defaultRelationshipId
      : (relationships[0]?.id ?? "");

  const [selectedRelationshipId, setSelectedRelationshipId] =
    useState(initialSelected);
  const selectedContact = useMemo(
    () => relationships.find((r) => r.id === selectedRelationshipId) ?? null,
    [relationships, selectedRelationshipId]
  );

  const [languageCode, setLanguageCode] = useState(
    selectedContact?.preferred_language ?? "te-IN"
  );
  const [asrMode, setAsrMode] = useState<"transcribe" | "codemix">("codemix");

  const [originalTranscript, setOriginalTranscript] = useState("");
  const [editedTranscript, setEditedTranscript] = useState("");
  const [approvedChecked, setApprovedChecked] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftSummary, setDraftSummary] = useState("");
  const [draftTopics, setDraftTopics] = useState<string[]>([]);
  const [draftSuggestions, setDraftSuggestions] = useState<MemorySuggestion[]>(
    []
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const [memories, setMemories] = useState<Memory[]>(initialMemories);
  const [filterRelationshipId, setFilterRelationshipId] = useState<string>("all");
  const [filterLanguage, setFilterLanguage] = useState<string>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const relationshipMap = useMemo(() => {
    const map = new Map<string, Relationship>();
    for (const rel of relationships) {
      map.set(rel.id, rel);
    }
    return map;
  }, [relationships]);

  const filteredMemories = useMemo(() => {
    return memories.filter((mem) => {
      const matchRel =
        filterRelationshipId === "all" ||
        mem.relationship_id === filterRelationshipId;
      const matchLang =
        filterLanguage === "all" || mem.language_code === filterLanguage;
      return matchRel && matchLang;
    });
  }, [memories, filterRelationshipId, filterLanguage]);

  function handleSelectContact(nextId: string) {
    setSelectedRelationshipId(nextId);
    const contact = relationships.find((r) => r.id === nextId);
    if (contact) {
      setLanguageCode(contact.preferred_language);
    }
    setFormError(null);
  }

  function handleTranscribed(result: {
    transcript: string;
    languageCode: string;
  }) {
    setOriginalTranscript(result.transcript);
    setEditedTranscript(result.transcript);
    setApprovedChecked(false);
    setDraftSummary("");
    setDraftTopics([]);
    setDraftSuggestions([]);
    setFormError(null);
    setFormSuccess(
      "Transcript ready. Please review or edit the text below and approve it before generating starters."
    );
  }

  async function handleGenerateAndPreview(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!selectedContact) {
      setFormError("Please add or select a contact first.");
      return;
    }

    const cleanEdited = editedTranscript.trim();
    if (cleanEdited.length < 5) {
      setFormError("Please record or type at least a short memory (5+ chars).");
      return;
    }

    if (!approvedChecked) {
      setFormError(
        "Please check the approval box confirming you reviewed the memory text."
      );
      return;
    }

    const orig = originalTranscript.trim() || cleanEdited;
    setOriginalTranscript(orig);
    setGenerating(true);

    try {
      const analyzeRes = await fetch("/api/ai/analyze-memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationship_id: selectedContact.id,
          edited_transcript: cleanEdited,
          language_code: languageCode,
          is_approved: true,
        }),
      });
      const analyzePayload = await analyzeRes.json();
      if (!analyzeRes.ok) {
        setFormError(
          analyzePayload.error ?? "Unable to analyze memory right now."
        );
        return;
      }

      setDraftSummary(analyzePayload.summary);
      setDraftTopics(analyzePayload.topics ?? []);

      if (selectedContact.contact_status === "do_not_contact") {
        setDraftSuggestions([]);
        setFormSuccess(
          "Summary created. Conversation starters were skipped because this contact is marked Do Not Contact."
        );
        return;
      }

      const suggRes = await fetch("/api/ai/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationship_id: selectedContact.id,
          edited_transcript: cleanEdited,
          memory_summary: analyzePayload.summary,
          language_code: languageCode,
          is_approved: true,
        }),
      });
      const suggPayload = await suggRes.json();
      if (!suggRes.ok) {
        setFormError(
          suggPayload.error ?? "Unable to generate conversation starters."
        );
        return;
      }

      setDraftSuggestions(suggPayload.suggestions ?? []);
      setFormSuccess(
        "Grounded summary and 3 conversation starters are ready! Review and save to your memory timeline."
      );
    } catch {
      setFormError(
        "Network error while contacting Sarvam AI. Your typed text is preserved—please retry."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveMemory() {
    if (!selectedContact) return;
    setFormError(null);
    setSaving(true);

    const cleanEdited = editedTranscript.trim();
    const orig = originalTranscript.trim() || cleanEdited;

    try {
      const response = await fetch("/api/memories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationship_id: selectedContact.id,
          original_transcript: orig,
          edited_transcript: cleanEdited,
          is_approved: true,
          memory_summary: draftSummary,
          topics: draftTopics,
          suggestions: draftSuggestions,
          language_code: languageCode,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setFormError(payload.error ?? "Failed to save memory.");
        return;
      }

      setMemories((prev) => [payload.memory, ...prev]);
      setOriginalTranscript("");
      setEditedTranscript("");
      setApprovedChecked(false);
      setDraftSummary("");
      setDraftTopics([]);
      setDraftSuggestions([]);
      setFormSuccess("Memory saved to your timeline.");
    } catch {
      setFormError("Network error while saving memory.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  }

  async function handleDeleteMemory(memoryId: string) {
    if (!window.confirm("Delete this saved memory permanently?")) return;
    setDeletingId(memoryId);
    try {
      const res = await fetch(`/api/memories/${memoryId}`, { method: "DELETE" });
      if (res.ok) {
        setMemories((prev) => prev.filter((m) => m.id !== memoryId));
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          AI Memory Bridge
        </h1>
        <p className="text-sm text-muted-foreground">
          Share a real memory by voice or text. You approve every transcript,
          and Sarvam 105B turns it into 3 grounded conversation openers.
        </p>
      </div>

      {relationships.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center space-y-3">
            <p className="font-medium">Add a contact first</p>
            <p className="text-sm text-muted-foreground">
              Memories are linked to someone in your circle so starters stay
              personal and safe.
            </p>
            <Link href="/people" className={buttonVariants()}>
              Go to People
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Capture &amp; approve a memory</CardTitle>
            <CardDescription>
              Voice clips use Saaras v4 (max 30s). Typed text works anytime as a
              fallback.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="memory_contact">Who is this about?</Label>
                <select
                  id="memory_contact"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  value={selectedRelationshipId}
                  onChange={(e) => handleSelectContact(e.target.value)}
                >
                  {relationships.map((rel) => (
                    <option key={rel.id} value={rel.id}>
                      {rel.name} ({rel.relationship_type})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="memory_language">Language</Label>
                <select
                  id="memory_language"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  value={languageCode}
                  onChange={(e) => setLanguageCode(e.target.value)}
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="asr_mode">Speech mode</Label>
                <select
                  id="asr_mode"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  value={asrMode}
                  onChange={(e) =>
                    setAsrMode(e.target.value as "transcribe" | "codemix")
                  }
                >
                  <option value="codemix">Code-mixed (e.g., Telugu + English)</option>
                  <option value="transcribe">Native script / standard</option>
                </select>
              </div>
            </div>

            {selectedContact?.contact_status === "do_not_contact" && (
              <Alert>
                <ShieldAlert className="h-4 w-4" />
                <AlertDescription>
                  {selectedContact.name} is marked <strong>Do Not Contact</strong>.
                  You can summarize a private memory, but outreach conversation
                  starters will not be generated.
                </AlertDescription>
              </Alert>
            )}

            <VoiceRecorder
              relationshipId={selectedRelationshipId}
              languageCode={languageCode}
              mode={asrMode}
              onTranscribed={handleTranscribed}
            />

            <form onSubmit={handleGenerateAndPreview} className="space-y-4">
              {formError && (
                <Alert variant="destructive">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}
              {formSuccess && (
                <Alert>
                  <AlertDescription>{formSuccess}</AlertDescription>
                </Alert>
              )}

              {originalTranscript && (
                <div className="rounded-md bg-muted/50 p-3 text-xs space-y-1">
                  <span className="font-medium text-muted-foreground">
                    Original Saaras transcript (preserved):
                  </span>
                  <p>{originalTranscript}</p>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="edited_transcript">
                  Review &amp; edit memory text (mandatory approval)
                </Label>
                <Textarea
                  id="edited_transcript"
                  rows={4}
                  maxLength={5000}
                  placeholder="Type or edit the transcribed memory here, e.g., Amma used to tell us stories under the mango tree every summer evening..."
                  value={editedTranscript}
                  onChange={(e) => {
                    setEditedTranscript(e.target.value);
                    setApprovedChecked(false);
                  }}
                />
              </div>

              <div className="flex items-start gap-2">
                <input
                  id="approve_memory"
                  type="checkbox"
                  className="mt-1 h-4 w-4 rounded border-input"
                  checked={approvedChecked}
                  onChange={(e) => setApprovedChecked(e.target.checked)}
                />
                <Label htmlFor="approve_memory" className="font-normal text-sm">
                  I reviewed this memory and confirm it accurately reflects what
                  I want to remember.
                </Label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" disabled={generating || saving}>
                  {generating ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="mr-1.5 h-4 w-4" />
                  )}
                  {generating
                    ? "Generating grounded starters..."
                    : "Approve & generate starters"}
                </Button>

                {draftSummary && (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={saving || generating}
                    onClick={handleSaveMemory}
                  >
                    {saving ? (
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="mr-1.5 h-4 w-4" />
                    )}
                    Save memory
                  </Button>
                )}
              </div>
            </form>

            {draftSummary && (
              <div className="rounded-lg border bg-background p-4 space-y-3">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Grounded summary
                  </p>
                  <p className="text-sm font-medium">{draftSummary}</p>
                  {draftTopics.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {draftTopics.map((topic) => (
                        <Badge key={topic} variant="secondary">
                          {topic}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                {draftSuggestions.length > 0 && (
                  <div className="space-y-2 pt-2 border-t">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Three grounded conversation starters
                    </p>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {draftSuggestions.map((s) => (
                        <div
                          key={s.style}
                          className="rounded-md border p-3 text-sm space-y-1"
                        >
                          <Badge variant="outline" className="capitalize">
                            {s.style}
                          </Badge>
                          <p className="leading-snug">{s.text}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <section className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold">
            Saved memories ({filteredMemories.length})
          </h2>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter memories by contact"
              className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
              value={filterRelationshipId}
              onChange={(e) => setFilterRelationshipId(e.target.value)}
            >
              <option value="all">All contacts</option>
              {relationships.map((rel) => (
                <option key={rel.id} value={rel.id}>
                  {rel.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter memories by language"
              className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
              value={filterLanguage}
              onChange={(e) => setFilterLanguage(e.target.value)}
            >
              <option value="all">All languages</option>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredMemories.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No saved memories match this filter yet. Record or type a short
              memory above to get started.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredMemories.map((mem) => {
              const contact = relationshipMap.get(mem.relationship_id);
              const telHref = contact
                ? buildSafeTelHref(contact.phone_number)
                : null;
              const isDoNotContact =
                contact?.contact_status === "do_not_contact";

              return (
                <Card key={mem.id}>
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">
                          {contact ? (
                            <Link
                              href={`/people/${contact.id}`}
                              className="hover:underline"
                            >
                              {contact.name}
                            </Link>
                          ) : (
                            "Contact"
                          )}
                        </CardTitle>
                        <CardDescription>
                          {formatLanguageLabel(mem.language_code)} •{" "}
                          {format(new Date(mem.created_at), "PPp")}
                        </CardDescription>
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        disabled={deletingId === mem.id}
                        onClick={() => handleDeleteMemory(mem.id)}
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    {mem.memory_summary && (
                      <p className="text-sm font-medium">{mem.memory_summary}</p>
                    )}

                    <p className="text-sm text-muted-foreground rounded-md bg-muted/40 p-3">
                      {mem.edited_transcript}
                    </p>

                    {mem.topics.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {mem.topics.map((topic) => (
                          <Badge key={topic} variant="secondary">
                            {topic}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {Array.isArray(mem.suggestions) &&
                      mem.suggestions.length > 0 && (
                        <div className="grid gap-2 sm:grid-cols-3 pt-2 border-t">
                          {mem.suggestions.map((s) => {
                            const copyKey = `${mem.id}-${s.style}`;
                            return (
                              <div
                                key={copyKey}
                                className="rounded-md border p-3 flex flex-col justify-between gap-2 text-sm"
                              >
                                <div className="space-y-1">
                                  <Badge variant="outline" className="capitalize">
                                    {s.style}
                                  </Badge>
                                  <p>{s.text}</p>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="xs"
                                    onClick={() =>
                                      handleCopyText(copyKey, s.text)
                                    }
                                  >
                                    {copiedId === copyKey ? (
                                      <>
                                        <Check className="h-3 w-3 mr-1 text-emerald-600" />
                                        Copied
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3 w-3 mr-1" />
                                        Copy
                                      </>
                                    )}
                                  </Button>
                                  {telHref && !isDoNotContact && contact && (
                                    <a
                                      href={telHref}
                                      className={buttonVariants({
                                        variant: "outline",
                                        size: "xs",
                                      })}
                                    >
                                      <Phone className="h-3 w-3 mr-1" />
                                      Call {contact.name}
                                    </a>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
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
