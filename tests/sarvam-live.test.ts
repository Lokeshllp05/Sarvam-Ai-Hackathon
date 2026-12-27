import { describe, expect, it } from "vitest";
import {
  sarvamFetch,
  speakWithBulbul,
  transcribeWithSaaras,
  translateWithMayura,
} from "@/lib/sarvam/client";
import {
  analyzeApprovedMemory,
  generateGroundedSuggestions,
} from "@/lib/sarvam/memory-ai";
import { generateReconnectDrafts } from "@/lib/sarvam/reconnect-ai";
import { extractFollowUpsFromNotes } from "@/lib/sarvam/follow-up-ai";

const sarvamKey = process.env.SARVAM_API_KEY?.trim() ?? "";
const hasSarvamKey =
  sarvamKey.length > 10 && !sarvamKey.includes("your-sarvam-api-key");

describe.skipIf(!hasSarvamKey)("Live Sarvam AI Day 2 integration", () => {
  it("sarvam-105b produces grounded summary, topics, and 3 distinct starters", async () => {
    const memoryText =
      "Amma used to make hot pesarattu on rainy Sunday mornings and tell us childhood stories in Vijayawada.";

    const analysis = await analyzeApprovedMemory({
      contactName: "Amma",
      relationshipType: "Mother",
      languageCode: "te-IN",
      memoryText,
    });

    expect(analysis.summary.length).toBeGreaterThan(10);
    expect(analysis.topics.length).toBeGreaterThanOrEqual(1);

    const starters = await generateGroundedSuggestions({
      contactName: "Amma",
      relationshipType: "Mother",
      languageCode: "te-IN",
      memoryText,
      memorySummary: analysis.summary,
    });

    expect(starters.suggestions).toHaveLength(3);
    expect(starters.suggestions.map((s) => s.style).sort()).toEqual([
      "casual",
      "curious",
      "heartfelt",
    ]);
  }, 45_000);

  it("saaras:v4 transcribes real Telugu/English speech audio and rejects corrupt input", async () => {
    // Synthesize a real short speech clip via Sarvam TTS so Saaras gets valid audio
    const ttsRes = await sarvamFetch(
      "/text-to-speech",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Amma, I remember our evening tea and mango tree stories.",
          target_language_code: "en-IN",
          model: "bulbul:v4-flash",
        }),
      },
      { timeoutMs: 25_000, retries: 1 }
    );

    const ttsPayload = (await ttsRes.json()) as { audios?: string[] };
    const base64Audio = ttsPayload.audios?.[0];
    expect(base64Audio).toBeTruthy();

    const wavBuffer = Buffer.from(base64Audio!, "base64");
    const wavBlob = new Blob([wavBuffer], { type: "audio/wav" });

    const transcribed = await transcribeWithSaaras({
      file: wavBlob,
      filename: "sample.wav",
      languageCode: "en-IN",
      mode: "transcribe",
    });

    expect(transcribed.transcript.toLowerCase()).toContain("mango");

    // Corrupt audio should fail cleanly with SarvamApiError
    const badBlob = new Blob([Buffer.from("not-valid-audio")], {
      type: "audio/wav",
    });
    await expect(
      transcribeWithSaaras({
        file: badBlob,
        filename: "corrupt.wav",
        languageCode: "en-IN",
      })
    ).rejects.toThrow();
  }, 45_000);

  it("sarvam-105b generates casual, heartfelt, and direct reconnection drafts", async () => {
    const res = await generateReconnectDrafts({
      contactName: "Grandma",
      relationshipType: "Grandmother",
      situation:
        "I got busy with exams for three weeks and want to check in warmly.",
      desiredTone: "balanced",
      languageCode: "en-IN",
    });

    expect(res.drafts).toHaveLength(3);
    expect(res.drafts.map((d) => d.style).sort()).toEqual([
      "casual",
      "direct",
      "heartfelt",
    ]);
  }, 45_000);

  it("mayura:v1 translates English <-> Telugu and bulbul:v4-flash generates playable WAV audio", async () => {
    const enToTe = await translateWithMayura({
      input: "Grandma, I am thinking of you and will call this evening.",
      sourceLanguageCode: "en-IN",
      targetLanguageCode: "te-IN",
      mode: "modern-colloquial",
    });

    expect(enToTe.translated_text.trim().length).toBeGreaterThan(5);

    const teToEn = await translateWithMayura({
      input: enToTe.translated_text,
      sourceLanguageCode: "te-IN",
      targetLanguageCode: "en-IN",
      mode: "modern-colloquial",
    });

    expect(teToEn.translated_text.toLowerCase()).toMatch(/grandma|call|evening/);

    const tts = await speakWithBulbul({
      text: enToTe.translated_text,
      languageCode: "te-IN",
      pace: 1.0,
    });

    expect(tts.mimeType).toBe("audio/wav");
    const wavBytes = Buffer.from(tts.audioBase64, "base64");
    // RIFF header check confirms real WAV audio output
    expect(wavBytes.subarray(0, 4).toString("ascii")).toBe("RIFF");
  }, 45_000);

  it("sarvam-105b extracts grounded follow-up topics from approved post-call notes", async () => {
    const res = await extractFollowUpsFromNotes({
      contactName: "Grandma",
      relationshipType: "Grandmother",
      languageCode: "te-IN",
      approvedNotes:
        "Grandma planted a new mango sapling in the backyard and has a routine eye checkup next Friday.",
    });

    expect(res.follow_ups.length).toBeGreaterThanOrEqual(1);
    const combinedTopics = res.follow_ups
      .map((f) => `${f.topic} ${f.suggested_message}`.toLowerCase())
      .join(" ");
    expect(combinedTopics).toMatch(/mango|eye|checkup|sapling/);
  }, 45_000);

  it("saaras:v4 transcribes Telugu (te-IN) speech audio", async () => {
    const ttsRes = await sarvamFetch(
      "/text-to-speech",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "అమ్మమ్మ, నేను సాయంత్రం ఫోన్ చేస్తాను.",
          target_language_code: "te-IN",
          model: "bulbul:v4-flash",
        }),
      },
      { timeoutMs: 25_000, retries: 1 }
    );

    const ttsPayload = (await ttsRes.json()) as { audios?: string[] };
    const base64Audio = ttsPayload.audios?.[0];
    expect(base64Audio).toBeTruthy();

    const wavBlob = new Blob([Buffer.from(base64Audio!, "base64")], {
      type: "audio/wav",
    });

    const transcribed = await transcribeWithSaaras({
      file: wavBlob,
      filename: "telugu-sample.wav",
      languageCode: "te-IN",
      mode: "transcribe",
    });

    expect(transcribed.transcript.trim().length).toBeGreaterThan(2);
  }, 45_000);
});
