"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Languages,
  Loader2,
  Phone,
  Share2,
  ShieldAlert,
  Volume2,
} from "lucide-react";
import {
  buildSafeTelHref,
  SUPPORTED_LANGUAGES,
} from "@/lib/validations/relationship";
import { BULBUL_SPEAKERS, MAYURA_MODES } from "@/lib/validations/reconnect";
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
import { Alert, AlertDescription } from "@/components/ui/alert";

interface VoiceStudioWorkspaceProps {
  relationships: Relationship[];
  drafts: ReconnectionDraft[];
  initialContactId?: string;
  initialDraftId?: string;
  initialText?: string;
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export function VoiceStudioWorkspace({
  relationships,
  drafts,
  initialContactId,
  initialDraftId,
  initialText,
}: VoiceStudioWorkspaceProps) {
  const matchedDraft = useMemo(
    () => drafts.find((d) => d.id === initialDraftId) ?? null,
    [drafts, initialDraftId]
  );

  const defaultContactId =
    matchedDraft?.relationship_id ??
    (initialContactId && relationships.some((r) => r.id === initialContactId)
      ? initialContactId
      : (relationships[0]?.id ?? ""));

  const [selectedContactId, setSelectedContactId] = useState(defaultContactId);
  const selectedContact = useMemo(
    () => relationships.find((r) => r.id === selectedContactId) ?? null,
    [relationships, selectedContactId]
  );

  const [sourceText, setSourceText] = useState(
    matchedDraft?.edited_text ?? initialText ?? ""
  );
  const [sourceLanguage, setSourceLanguage] = useState(
    matchedDraft?.source_language ?? "en-IN"
  );
  const [targetLanguage, setTargetLanguage] = useState(
    matchedDraft?.target_language ??
      selectedContact?.preferred_language ??
      "te-IN"
  );
  const [mayuraMode, setMayuraMode] =
    useState<(typeof MAYURA_MODES)[number]>("modern-colloquial");

  const [translatedText, setTranslatedText] = useState(
    matchedDraft?.translated_text ?? ""
  );
  const [translationReviewed, setTranslationReviewed] = useState(
    Boolean(matchedDraft?.translated_text)
  );
  const [speaker, setSpeaker] = useState<string>("");
  const [pace, setPace] = useState<number>(1.0);

  const [translating, setTranslating] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
    };
  }, []);

  const isDoNotContact = selectedContact?.contact_status === "do_not_contact";
  const telHref =
    selectedContact && !isDoNotContact
      ? buildSafeTelHref(selectedContact.phone_number)
      : null;

  function handleSelectDraft(draftId: string) {
    const found = drafts.find((d) => d.id === draftId);
    if (!found) return;
    setSelectedContactId(found.relationship_id);
    setSourceText(found.edited_text);
    setSourceLanguage(found.source_language);
    setTargetLanguage(found.target_language);
    setTranslatedText(found.translated_text);
    setTranslationReviewed(Boolean(found.translated_text));
    setError(null);
    setInfo(null);
  }

  function handleContactChange(nextId: string) {
    setSelectedContactId(nextId);
    const contact = relationships.find((r) => r.id === nextId);
    if (contact) {
      setTargetLanguage(contact.preferred_language);
    }
    setError(null);
  }

  async function handleTranslate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!sourceText.trim()) {
      setError("Enter a message to translate.");
      return;
    }

    setTranslating(true);
    try {
      const response = await fetch("/api/ai/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sourceText.trim(),
          source_language: sourceLanguage,
          target_language: targetLanguage,
          mode: mayuraMode,
          relationship_id: selectedContactId || undefined,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Translation failed.");
        return;
      }

      setTranslatedText(payload.translated_text ?? "");
      setTranslationReviewed(false);
      setInfo(
        "Mayura translation ready. Review names and phrasing below before generating speech."
      );
    } catch {
      setError("Network error while translating. You can write text directly.");
    } finally {
      setTranslating(false);
    }
  }

  async function handleGenerateSpeech() {
    setError(null);
    setInfo(null);

    const textToSpeak = (translatedText || sourceText).trim();
    if (!textToSpeak) {
      setError("Enter or translate text before generating speech.");
      return;
    }
    if (translatedText.trim() && !translationReviewed) {
      setError(
        "Please check the box confirming you reviewed the translated text."
      );
      return;
    }

    setSpeaking(true);
    try {
      const response = await fetch("/api/ai/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textToSpeak,
          language_code: translatedText.trim() ? targetLanguage : sourceLanguage,
          speaker: speaker || undefined,
          pace,
          relationship_id: selectedContactId || undefined,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(
          payload.error ??
            "Speech synthesis failed. You can still copy or download the text."
        );
        return;
      }

      const blob = base64ToBlob(
        payload.audio_base64,
        payload.mime_type ?? "audio/wav"
      );
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      setAudioBlob(blob);
      setAudioUrl(url);
      setInfo("Bulbul voice note ready. Listen, download, or share manually.");
    } catch {
      setError(
        "Network error while generating speech. You can still copy or download the text."
      );
    } finally {
      setSpeaking(false);
    }
  }

  async function handleCopyText() {
    const text = (translatedText || sourceText).trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function handleDownloadText() {
    const text = (translatedText || sourceText).trim();
    if (!text) return;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bandham-message-${targetLanguage}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleDownloadAudio() {
    if (!audioUrl) return;
    const a = document.createElement("a");
    a.href = audioUrl;
    a.download = `bandham-voice-${targetLanguage}.wav`;
    a.click();
  }

  async function handleShare() {
    const text = (translatedText || sourceText).trim();
    if (!navigator.share) {
      await handleCopyText();
      setInfo(
        "Browser Web Share is unavailable here—copied text instead, or use Download."
      );
      return;
    }

    try {
      if (audioBlob) {
        const file = new File([audioBlob], `bandham-voice-${targetLanguage}.wav`, {
          type: "audio/wav",
        });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            title: "BANDHAM Voice Message",
            text,
            files: [file],
          });
          return;
        }
      }
      await navigator.share({
        title: "BANDHAM Message",
        text,
      });
    } catch {
      // User cancelled native share sheet
    }
  }

  async function handleSaveTranslation() {
    if (!selectedContactId || !sourceText.trim()) return;
    setSavingDraft(true);
    setError(null);
    try {
      const endpoint = matchedDraft
        ? `/api/drafts/${matchedDraft.id}`
        : "/api/drafts";
      const method = matchedDraft ? "PATCH" : "POST";
      const body = matchedDraft
        ? {
            edited_text: sourceText.trim(),
            translated_text: translatedText.trim(),
            source_language: sourceLanguage,
            target_language: targetLanguage,
          }
        : {
            relationship_id: selectedContactId,
            style: "heartfelt",
            situation: "Voice Studio translation",
            original_text: sourceText.trim(),
            edited_text: sourceText.trim(),
            translated_text: translatedText.trim(),
            source_language: sourceLanguage,
            target_language: targetLanguage,
          };

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const payload = await res.json();
        setError(payload.error ?? "Failed to save draft.");
        return;
      }
      setInfo("Saved message & translation to your drafts.");
    } catch {
      setError("Network error while saving.");
    } finally {
      setSavingDraft(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Language Bridge &amp; Voice Studio
        </h1>
        <p className="text-sm text-muted-foreground">
          Translate warmly with Mayura v1, review every word yourself, and play
          or download natural speech with Bulbul v4 Flash.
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
          <CardTitle className="text-lg">1. Select contact &amp; message</CardTitle>
          <CardDescription>
            Load an existing draft or write a short note (up to 1,000 chars).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="vs_contact">Contact context</Label>
              <select
                id="vs_contact"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                value={selectedContactId}
                onChange={(e) => handleContactChange(e.target.value)}
              >
                <option value="">No specific contact</option>
                {relationships.map((rel) => (
                  <option key={rel.id} value={rel.id}>
                    {rel.name} ({rel.relationship_type})
                  </option>
                ))}
              </select>
            </div>

            {drafts.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="vs_draft">Load saved draft</Label>
                <select
                  id="vs_draft"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                  defaultValue={matchedDraft?.id ?? ""}
                  onChange={(e) => handleSelectDraft(e.target.value)}
                >
                  <option value="">Choose a saved draft...</option>
                  {drafts
                    .filter((d) => d.style !== "reflection")
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        [{d.style}] {d.edited_text.slice(0, 48)}
                      </option>
                    ))}
                </select>
              </div>
            )}
          </div>

          {isDoNotContact && (
            <Alert>
              <ShieldAlert className="h-4 w-4" />
              <AlertDescription>
                {selectedContact?.name} is marked <strong>Do Not Contact</strong>.
                Outreach voice generation and dialing are disabled.
              </AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleTranslate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="source_text">Your message</Label>
              <Textarea
                id="source_text"
                rows={3}
                maxLength={1000}
                placeholder="e.g., Amma, I was thinking about you today and would love to call this evening."
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="source_lang">From language</Label>
                <select
                  id="source_lang"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                  value={sourceLanguage}
                  onChange={(e) => setSourceLanguage(e.target.value)}
                >
                  <option value="auto">Auto-detect</option>
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="target_lang">To language</Label>
                <select
                  id="target_lang"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                  value={targetLanguage}
                  onChange={(e) => setTargetLanguage(e.target.value)}
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mayura_mode">Translation style</Label>
                <select
                  id="mayura_mode"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                  value={mayuraMode}
                  onChange={(e) =>
                    setMayuraMode(
                      e.target.value as (typeof MAYURA_MODES)[number]
                    )
                  }
                >
                  <option value="modern-colloquial">Natural / colloquial</option>
                  <option value="classic-colloquial">Respectful / balanced</option>
                  <option value="formal">Formal</option>
                  <option value="code-mixed">Code-mixed</option>
                </select>
              </div>
            </div>

            <Button type="submit" disabled={translating}>
              {translating ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Languages className="mr-1.5 h-4 w-4" />
              )}
              {translating ? "Translating..." : "Translate with Mayura v1"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            2. Review translation &amp; generate voice
          </CardTitle>
          <CardDescription>
            Check names and meaning before playing or sharing. Never clones or
            imitates a relative&apos;s voice.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="translated_text">
              Editable translated message (review required)
            </Label>
            <Textarea
              id="translated_text"
              rows={3}
              maxLength={1000}
              placeholder="Your Mayura translation will appear here (or type your own translated text)."
              value={translatedText}
              onChange={(e) => {
                setTranslatedText(e.target.value);
                setTranslationReviewed(false);
              }}
            />
          </div>

          {translatedText.trim() && (
            <div className="flex items-start gap-2">
              <input
                id="review_translation"
                type="checkbox"
                className="mt-1 h-4 w-4 rounded border-input"
                checked={translationReviewed}
                onChange={(e) => setTranslationReviewed(e.target.checked)}
              />
              <Label htmlFor="review_translation" className="font-normal text-sm">
                I reviewed the translation and confirmed names and meaning are
                accurate.
              </Label>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bulbul_speaker">Bulbul voice persona</Label>
              <select
                id="bulbul_speaker"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                value={speaker}
                onChange={(e) => setSpeaker(e.target.value)}
              >
                {BULBUL_SPEAKERS.map((sp) => (
                  <option key={sp.id || "default"} value={sp.id}>
                    {sp.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bulbul_pace">Speaking pace</Label>
              <select
                id="bulbul_pace"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                value={String(pace)}
                onChange={(e) => setPace(Number(e.target.value))}
              >
                <option value="0.85">Gentle (0.85x)</option>
                <option value="1">Natural (1.0x)</option>
                <option value="1.15">Brisk (1.15x)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              disabled={speaking || isDoNotContact}
              onClick={handleGenerateSpeech}
            >
              {speaking ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Volume2 className="mr-1.5 h-4 w-4" />
              )}
              {speaking ? "Synthesizing..." : "Listen with Bulbul v4"}
            </Button>

            <Button type="button" variant="outline" onClick={handleCopyText}>
              {copied ? (
                <>
                  <Check className="mr-1.5 h-4 w-4 text-emerald-600" />
                  Copied text
                </>
              ) : (
                <>
                  <Copy className="mr-1.5 h-4 w-4" />
                  Copy text
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleDownloadText}
            >
              <Download className="mr-1.5 h-4 w-4" />
              Download .txt
            </Button>

            {selectedContactId && (
              <Button
                type="button"
                variant="secondary"
                disabled={savingDraft || isDoNotContact}
                onClick={handleSaveTranslation}
              >
                {savingDraft ? "Saving..." : "Save to drafts"}
              </Button>
            )}
          </div>

          {audioUrl && (
            <div className="rounded-lg border bg-amber-50/40 p-4 space-y-3">
              <audio
                controls
                src={audioUrl}
                className="w-full h-10"
                aria-label="Bulbul voice playback"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadAudio}
                >
                  <Download className="mr-1.5 h-4 w-4" />
                  Download .wav
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleShare}
                >
                  <Share2 className="mr-1.5 h-4 w-4" />
                  Share manually
                </Button>
                {telHref && selectedContact && (
                  <a
                    href={telHref}
                    className={buttonVariants({ size: "sm" })}
                  >
                    <Phone className="mr-1.5 h-4 w-4" />
                    Call {selectedContact.name} instead
                  </a>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
