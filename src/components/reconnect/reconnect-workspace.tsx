"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  Check,
  Copy,
  Loader2,
  MessageSquareHeart,
  Phone,
  ShieldAlert,
  Sparkles,
  Trash2,
  Volume2,
} from "lucide-react";
import {
  buildSafeTelHref,
  SUPPORTED_LANGUAGES,
} from "@/lib/validations/relationship";
import type { ReconnectionDraft, Relationship } from "@/types/database";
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

interface GeneratedDraftCard {
  style: "casual" | "heartfelt" | "direct";
  originalText: string;
  editedText: string;
  savedId?: string;
}

interface ReconnectWorkspaceProps {
  relationships: Relationship[];
  initialDrafts: ReconnectionDraft[];
  defaultRelationshipId?: string;
}

export function ReconnectWorkspace({
  relationships,
  initialDrafts,
  defaultRelationshipId,
}: ReconnectWorkspaceProps) {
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

  const [situation, setSituation] = useState("");
  const [desiredTone, setDesiredTone] = useState<
    "balanced" | "casual" | "heartfelt" | "direct"
  >("balanced");
  const [languageCode, setLanguageCode] = useState("en-IN");

  const [generating, setGenerating] = useState(false);
  const [generatedDrafts, setGeneratedDrafts] = useState<GeneratedDraftCard[]>(
    []
  );
  const [reflectionText, setReflectionText] = useState("");
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [savedDrafts, setSavedDrafts] =
    useState<ReconnectionDraft[]>(initialDrafts);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const relationshipMap = useMemo(() => {
    const map = new Map<string, Relationship>();
    for (const rel of relationships) {
      map.set(rel.id, rel);
    }
    return map;
  }, [relationships]);

  const isDoNotContact = selectedContact?.contact_status === "do_not_contact";

  function handleSelectContact(nextId: string) {
    setSelectedRelationshipId(nextId);
    setGeneratedDrafts([]);
    setError(null);
    setInfo(null);
  }

  async function handleGenerateDrafts(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedContact || isDoNotContact) return;

    setError(null);
    setInfo(null);
    if (situation.trim().length < 5) {
      setError("Briefly describe the situation (at least 5 characters).");
      return;
    }

    setGenerating(true);
    try {
      const response = await fetch("/api/ai/reconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationship_id: selectedContact.id,
          situation: situation.trim(),
          desired_tone: desiredTone,
          language_code: languageCode,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Unable to generate drafts right now.");
        return;
      }

      const cards: GeneratedDraftCard[] = (payload.drafts ?? []).map(
        (d: { style: "casual" | "heartfelt" | "direct"; text: string }) => ({
          style: d.style,
          originalText: d.text,
          editedText: d.text,
        })
      );
      setGeneratedDrafts(cards);
      setInfo(
        "Review or edit any draft below. Nothing is ever sent automatically."
      );
    } catch {
      setError("Network error while contacting Sarvam 105B. Please retry.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveGeneratedDraft(card: GeneratedDraftCard) {
    if (!selectedContact) return;
    setError(null);
    setSavingKey(card.style);

    try {
      const response = await fetch("/api/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationship_id: selectedContact.id,
          style: card.style,
          situation: situation.trim(),
          original_text: card.originalText,
          edited_text: card.editedText.trim() || card.originalText,
          source_language: languageCode,
          target_language: selectedContact.preferred_language,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Failed to save draft.");
        return;
      }

      setSavedDrafts((prev) => [payload.draft, ...prev]);
      setGeneratedDrafts((prev) =>
        prev.map((item) =>
          item.style === card.style
            ? { ...item, savedId: payload.draft.id }
            : item
        )
      );
      setInfo(`Saved "${card.style}" draft.`);
    } catch {
      setError("Network error while saving draft.");
    } finally {
      setSavingKey(null);
    }
  }

  async function handleSaveReflection(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedContact) return;
    setError(null);
    setInfo(null);

    const text = reflectionText.trim();
    if (!text) {
      setError("Write a few words for your private reflection first.");
      return;
    }

    setSavingKey("reflection");
    try {
      const response = await fetch("/api/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationship_id: selectedContact.id,
          style: "reflection",
          situation: "Private unsent reflection",
          original_text: text,
          edited_text: text,
          source_language: languageCode,
          target_language: languageCode,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Failed to save private reflection.");
        return;
      }

      setSavedDrafts((prev) => [payload.draft, ...prev]);
      setReflectionText("");
      setInfo("Saved as a private unsent reflection.");
    } catch {
      setError("Network error while saving reflection.");
    } finally {
      setSavingKey(null);
    }
  }

  async function handleCopy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopiedKey(null);
    }
  }

  async function handleDeleteSavedDraft(id: string) {
    if (!window.confirm("Delete this saved draft?")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/drafts/${id}`, { method: "DELETE" });
      if (res.ok) {
        setSavedDrafts((prev) => prev.filter((d) => d.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Awkward Silence Breaker
        </h1>
        <p className="text-sm text-muted-foreground">
          Generate respectful, low-pressure drafts in casual, heartfelt, and
          direct tones—or keep a private unsent reflection when boundaries ask
          for space.
        </p>
      </div>

      {relationships.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center space-y-3">
            <p className="font-medium">Add a contact first</p>
            <Link href="/people" className={buttonVariants()}>
              Go to People
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Draft context</CardTitle>
            <CardDescription>
              BANDHAM never guilt-trips, pressures, or auto-sends messages.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="reconnect_contact">Contact</Label>
                <select
                  id="reconnect_contact"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                  value={selectedRelationshipId}
                  onChange={(e) => handleSelectContact(e.target.value)}
                >
                  {relationships.map((rel) => (
                    <option key={rel.id} value={rel.id}>
                      {rel.name} ({rel.relationship_type})
                      {rel.contact_status === "do_not_contact"
                        ? " [Do not contact]"
                        : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="desired_tone">Tone emphasis</Label>
                <select
                  id="desired_tone"
                  disabled={isDoNotContact}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs disabled:opacity-50"
                  value={desiredTone}
                  onChange={(e) =>
                    setDesiredTone(
                      e.target.value as
                        | "balanced"
                        | "casual"
                        | "heartfelt"
                        | "direct"
                    )
                  }
                >
                  <option value="balanced">Balanced (all 3 equally)</option>
                  <option value="casual">Lean casual</option>
                  <option value="heartfelt">Lean heartfelt</option>
                  <option value="direct">Lean direct</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="draft_language">Draft language</Label>
                <select
                  id="draft_language"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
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

            {isDoNotContact ? (
              <form
                onSubmit={handleSaveReflection}
                className="rounded-lg border bg-muted/40 p-4 space-y-3"
              >
                <div className="flex items-start gap-2 text-sm">
                  <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0 text-amber-800" />
                  <div>
                    <p className="font-medium">
                      Respecting {selectedContact?.name}&apos;s boundary (Do Not
                      Contact)
                    </p>
                    <p className="text-muted-foreground">
                      Outreach generation and call prompts are disabled. If it
                      helps you process your thoughts, write a private unsent
                      reflection just for yourself.
                    </p>
                  </div>
                </div>

                <Textarea
                  rows={4}
                  maxLength={2000}
                  placeholder="Write a private unsent reflection..."
                  value={reflectionText}
                  onChange={(e) => setReflectionText(e.target.value)}
                />

                <Button type="submit" disabled={savingKey === "reflection"}>
                  {savingKey === "reflection" && (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  )}
                  Save private reflection
                </Button>
              </form>
            ) : (
              <form onSubmit={handleGenerateDrafts} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="situation">What&apos;s the situation?</Label>
                  <Textarea
                    id="situation"
                    rows={3}
                    maxLength={1000}
                    placeholder="e.g., It has been two months since we spoke, and I want to check in warmly before the weekend."
                    value={situation}
                    onChange={(e) => setSituation(e.target.value)}
                  />
                </div>

                <Button type="submit" disabled={generating}>
                  {generating ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="mr-1.5 h-4 w-4" />
                  )}
                  {generating
                    ? "Drafting 3 respectful options..."
                    : "Generate 3 drafts"}
                </Button>
              </form>
            )}

            {generatedDrafts.length > 0 && !isDoNotContact && (
              <div className="grid gap-4 md:grid-cols-3 pt-2">
                {generatedDrafts.map((card) => {
                  const voiceHref = `/voice-studio?contact=${encodeURIComponent(
                    selectedRelationshipId
                  )}&text=${encodeURIComponent(card.editedText)}`;

                  return (
                    <Card key={card.style} className="flex flex-col">
                      <CardHeader className="pb-2">
                        <Badge variant="outline" className="w-fit capitalize">
                          {card.style}
                        </Badge>
                      </CardHeader>
                      <CardContent className="flex-1 flex flex-col justify-between gap-3">
                        <Textarea
                          rows={4}
                          value={card.editedText}
                          onChange={(e) => {
                            const val = e.target.value;
                            setGeneratedDrafts((prev) =>
                              prev.map((item) =>
                                item.style === card.style
                                  ? { ...item, editedText: val }
                                  : item
                              )
                            );
                          }}
                        />

                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            type="button"
                            size="xs"
                            variant="secondary"
                            disabled={savingKey === card.style}
                            onClick={() => handleSaveGeneratedDraft(card)}
                          >
                            {savingKey === card.style
                              ? "Saving..."
                              : card.savedId
                                ? "Saved"
                                : "Save"}
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            onClick={() =>
                              handleCopy(`gen-${card.style}`, card.editedText)
                            }
                          >
                            {copiedKey === `gen-${card.style}` ? (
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
                          <Link
                            href={voiceHref}
                            className={buttonVariants({
                              variant: "outline",
                              size: "xs",
                            })}
                          >
                            <Volume2 className="h-3 w-3 mr-1" />
                            Translate &amp; Voice
                          </Link>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <MessageSquareHeart className="h-4 w-4 text-amber-700" />
          Saved drafts &amp; reflections ({savedDrafts.length})
        </h2>

        {savedDrafts.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No saved drafts yet.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {savedDrafts.map((draft) => {
              const contact = relationshipMap.get(draft.relationship_id);
              const isReflection = draft.style === "reflection";
              const contactDnc = contact?.contact_status === "do_not_contact";
              const telHref =
                contact && !contactDnc && !isReflection
                  ? buildSafeTelHref(contact.phone_number)
                  : null;

              return (
                <Card key={draft.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base flex items-center gap-2">
                          <span>{contact?.name ?? "Contact"}</span>
                          <Badge variant="outline" className="capitalize">
                            {draft.style}
                          </Badge>
                        </CardTitle>
                        <CardDescription>
                          {format(new Date(draft.created_at), "PPp")}
                        </CardDescription>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        className="text-destructive hover:text-destructive"
                        disabled={deletingId === draft.id}
                        onClick={() => handleDeleteSavedDraft(draft.id)}
                        aria-label="Delete draft"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm">{draft.edited_text}</p>
                    {draft.translated_text && (
                      <p className="text-sm rounded-md bg-amber-50/70 border border-amber-200/60 p-2.5">
                        {draft.translated_text}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() =>
                          handleCopy(
                            `saved-${draft.id}`,
                            draft.translated_text || draft.edited_text
                          )
                        }
                      >
                        {copiedKey === `saved-${draft.id}` ? (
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

                      {!isReflection && !contactDnc && (
                        <>
                          <Link
                            href={`/voice-studio?draft=${draft.id}`}
                            className={buttonVariants({
                              variant: "outline",
                              size: "xs",
                            })}
                          >
                            <Volume2 className="h-3 w-3 mr-1" />
                            Voice Studio
                          </Link>
                          {telHref && (
                            <a
                              href={telHref}
                              className={buttonVariants({
                                variant: "outline",
                                size: "xs",
                              })}
                            >
                              <Phone className="h-3 w-3 mr-1" />
                              Call
                            </a>
                          )}
                        </>
                      )}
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
