import { describe, expect, it } from "vitest";
import { encodeAudioBufferToWav } from "@/lib/audio/wav-encoder";
import { extractJsonPayload } from "@/lib/sarvam/memory-ai";
import {
  MAX_AUDIO_BYTES,
  memoryAiFullOutputSchema,
  normalizeMimeType,
  validateAudioFileMeta,
} from "@/lib/validations/memory";

describe("validateAudioFileMeta", () => {
  it("accepts valid WebM/Opus clips up to 30 seconds", () => {
    expect(
      validateAudioFileMeta({
        size: 48_000,
        type: "audio/webm;codecs=opus",
        durationSeconds: 18,
      })
    ).toEqual({ ok: true, normalizedMime: "audio/webm" });
  });

  it("rejects empty files, unsupported MIME types, oversized files, and >30s clips", () => {
    expect(
      validateAudioFileMeta({ size: 0, type: "audio/webm", durationSeconds: 5 })
        .ok
    ).toBe(false);

    expect(
      validateAudioFileMeta({
        size: 1024,
        type: "text/plain",
        durationSeconds: 5,
      }).ok
    ).toBe(false);

    expect(
      validateAudioFileMeta({
        size: MAX_AUDIO_BYTES + 1,
        type: "audio/webm",
        durationSeconds: 10,
      }).ok
    ).toBe(false);

    expect(
      validateAudioFileMeta({
        size: 10_000,
        type: "audio/webm",
        durationSeconds: 31,
      }).ok
    ).toBe(false);
  });
});

describe("memoryAiFullOutputSchema", () => {
  it("accepts grounded summary, topics, and 3 distinct styles", () => {
    const parsed = memoryAiFullOutputSchema.parse({
      summary: "The user remembers childhood stories told by Amma.",
      topics: ["childhood stories"],
      suggestions: [
        { style: "casual", text: "Amma, remember those stories?" },
        { style: "heartfelt", text: "I was thinking about our story times." },
        { style: "curious", text: "Which story was your favorite?" },
      ],
    });
    expect(parsed.suggestions).toHaveLength(3);
  });

  it("rejects duplicate styles or fewer than 3 suggestions", () => {
    const result = memoryAiFullOutputSchema.safeParse({
      summary: "Summary text.",
      topics: ["stories"],
      suggestions: [
        { style: "casual", text: "Opener one" },
        { style: "casual", text: "Opener two" },
        { style: "heartfelt", text: "Opener three" },
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe("extractJsonPayload", () => {
  it("parses JSON wrapped in <think> tags and markdown fences", () => {
    const raw = `<think>Reasoning about memory...</think>\n\`\`\`json\n{"summary":"Valid","topics":["garden"]}\n\`\`\``;
    expect(extractJsonPayload(raw)).toEqual({
      summary: "Valid",
      topics: ["garden"],
    });
  });
});

describe("normalizeMimeType & encodeAudioBufferToWav", () => {
  it("strips codec suffixes from MediaRecorder MIME types", () => {
    expect(normalizeMimeType("audio/webm;codecs=opus")).toBe("audio/webm");
    expect(normalizeMimeType("audio/ogg; codecs=opus")).toBe("audio/ogg");
  });

  it("encodes PCM audio into a valid RIFF WAVE blob", async () => {
    const samples = new Float32Array([0, 0.5, -0.5, 0.25]);
    const fakeBuffer = {
      sampleRate: 16000,
      getChannelData: () => samples,
    } as unknown as AudioBuffer;

    const wav = encodeAudioBufferToWav(fakeBuffer);
    expect(wav.type).toBe("audio/wav");
    const bytes = new Uint8Array(await wav.arrayBuffer());
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe("RIFF");
    expect(String.fromCharCode(...bytes.slice(8, 12))).toBe("WAVE");
    expect(bytes.length).toBe(44 + samples.length * 2);
  });
});
