import { z } from "zod";
import { LANGUAGE_CODES } from "./relationship";

export const MAX_AUDIO_DURATION_SECONDS = 30;
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB safety cap for <=30s clips

export const ALLOWED_AUDIO_MIME_TYPES = [
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/flac",
  "audio/aac",
] as const;

export const TRANSCRIBE_MODES = ["transcribe", "codemix"] as const;
export const SUGGESTION_STYLES = ["casual", "heartfelt", "curious"] as const;

export function normalizeMimeType(mimeType: string): string {
  return mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
}

export function validateAudioFileMeta(params: {
  size: number;
  type: string;
  durationSeconds?: number | null;
}): { ok: true; normalizedMime: string } | { ok: false; error: string } {
  if (!Number.isFinite(params.size) || params.size <= 0) {
    return { ok: false, error: "Audio clip is empty. Please record or upload audio." };
  }
  if (params.size > MAX_AUDIO_BYTES) {
    return {
      ok: false,
      error: "Audio file exceeds the 10 MB limit for short clips.",
    };
  }

  const normalizedMime = normalizeMimeType(params.type);
  const allowed = (ALLOWED_AUDIO_MIME_TYPES as readonly string[]).includes(
    normalizedMime
  );
  if (!allowed) {
    return {
      ok: false,
      error: `Unsupported audio format (${normalizedMime || "unknown"}). Use WebM, WAV, MP3, OGG, or M4A.`,
    };
  }

  if (
    params.durationSeconds !== undefined &&
    params.durationSeconds !== null &&
    (!Number.isFinite(params.durationSeconds) ||
      params.durationSeconds <= 0 ||
      params.durationSeconds > MAX_AUDIO_DURATION_SECONDS)
  ) {
    return {
      ok: false,
      error: `Audio clip must be ${MAX_AUDIO_DURATION_SECONDS} seconds or shorter for REST transcription.`,
    };
  }

  return { ok: true, normalizedMime };
}

export const memorySuggestionSchema = z.object({
  style: z.enum(SUGGESTION_STYLES),
  text: z
    .string()
    .trim()
    .min(10, "Suggestion must be a complete sentence")
    .max(320, "Suggestion must be 320 characters or fewer")
    .refine((val) => !/^\.{2,}$/.test(val), "Suggestion cannot be a placeholder"),
});

export const memoryAnalysisSchema = z.object({
  summary: z
    .string()
    .trim()
    .min(5, "Summary cannot be empty")
    .max(500, "Summary must be 500 characters or fewer"),
  topics: z
    .array(z.string().trim().min(1).max(60))
    .min(1, "Include at least one topic")
    .max(6, "At most 6 topics"),
});

export const memorySuggestionsOutputSchema = z.object({
  suggestions: z
    .array(memorySuggestionSchema)
    .length(3, "Must produce exactly three conversation suggestions")
    .refine(
      (items) => {
        const styles = new Set(items.map((i) => i.style));
        return (
          styles.has("casual") &&
          styles.has("heartfelt") &&
          styles.has("curious")
        );
      },
      { message: "Suggestions must include casual, heartfelt, and curious styles" }
    ),
});

export const memoryAiFullOutputSchema = memoryAnalysisSchema.merge(
  memorySuggestionsOutputSchema
);

export const analyzeMemoryRequestSchema = z.object({
  relationship_id: z.string().uuid("Invalid contact ID"),
  edited_transcript: z
    .string()
    .trim()
    .min(5, "Please enter or approve at least 5 characters of memory text")
    .max(5000, "Memory text must be 5000 characters or fewer"),
  language_code: z.enum(LANGUAGE_CODES).default("te-IN"),
  is_approved: z.literal(true, {
    error: "You must review and approve the memory before generating insights.",
  }),
});

export const suggestionsRequestSchema = z.object({
  relationship_id: z.string().uuid("Invalid contact ID"),
  edited_transcript: z
    .string()
    .trim()
    .min(5, "Memory text is required")
    .max(5000, "Memory text must be 5000 characters or fewer"),
  memory_summary: z.string().trim().max(1000).optional(),
  language_code: z.enum(LANGUAGE_CODES).default("te-IN"),
  is_approved: z.literal(true, {
    error: "You must review and approve the memory before generating starters.",
  }),
});

export const memoryCreateSchema = z.object({
  relationship_id: z.string().uuid("Invalid contact ID"),
  original_transcript: z
    .string()
    .trim()
    .min(1, "Original text is required")
    .max(5000),
  edited_transcript: z
    .string()
    .trim()
    .min(1, "Approved memory text is required")
    .max(5000),
  is_approved: z.literal(true, {
    error: "Memory must be approved by the user before saving.",
  }),
  memory_summary: z.string().trim().max(1000).default(""),
  topics: z.array(z.string().trim().min(1).max(60)).max(6).default([]),
  suggestions: z.array(memorySuggestionSchema).max(3).default([]),
  language_code: z.enum(LANGUAGE_CODES).default("te-IN"),
});

export type MemoryAiFullOutput = z.infer<typeof memoryAiFullOutputSchema>;
export type MemoryAnalysisOutput = z.infer<typeof memoryAnalysisSchema>;
export type MemorySuggestionsOutput = z.infer<typeof memorySuggestionsOutputSchema>;
