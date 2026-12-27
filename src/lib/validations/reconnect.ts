import { z } from "zod";
import { LANGUAGE_CODES } from "./relationship";

export const RECONNECT_STYLES = ["casual", "heartfelt", "direct"] as const;
export const ALL_DRAFT_STYLES = [
  "casual",
  "heartfelt",
  "direct",
  "reflection",
] as const;

export const MAYURA_MODES = [
  "modern-colloquial",
  "classic-colloquial",
  "formal",
  "code-mixed",
] as const;

export const BULBUL_SPEAKERS = [
  { id: "", label: "Default warm voice (auto)" },
  { id: "simran_en_customer", label: "Simran (warm conversational)" },
  { id: "ishita_hi_devotional", label: "Ishita (calm gentle)" },
] as const;

export const reconnectRequestSchema = z.object({
  relationship_id: z.string().uuid("Invalid contact ID"),
  situation: z
    .string()
    .trim()
    .min(5, "Describe the situation in at least 5 characters")
    .max(1000, "Situation must be 1000 characters or fewer"),
  desired_tone: z
    .enum(["balanced", "casual", "heartfelt", "direct"])
    .default("balanced"),
  language_code: z.enum(LANGUAGE_CODES).default("en-IN"),
});

export const reconnectDraftItemSchema = z.object({
  style: z.enum(RECONNECT_STYLES),
  text: z
    .string()
    .trim()
    .min(10, "Draft must be a complete message")
    .max(600, "Draft must be 600 characters or fewer")
    .refine((val) => !/^\.{2,}$/.test(val), "Draft cannot be a placeholder"),
});

export const reconnectAiOutputSchema = z.object({
  drafts: z
    .array(reconnectDraftItemSchema)
    .length(3, "Must return exactly 3 drafts")
    .refine(
      (items) => {
        const set = new Set(items.map((i) => i.style));
        return set.has("casual") && set.has("heartfelt") && set.has("direct");
      },
      { message: "Drafts must include casual, heartfelt, and direct styles" }
    ),
});

export const translateRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Text to translate is required")
    .max(1000, "Mayura translation supports up to 1000 characters"),
  source_language: z.union([z.literal("auto"), z.enum(LANGUAGE_CODES)]),
  target_language: z.enum(LANGUAGE_CODES),
  mode: z.enum(MAYURA_MODES).default("modern-colloquial"),
  relationship_id: z.string().uuid().optional(),
});

export const speakRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Approved text is required for speech playback")
    .max(1000, "Speech synthesis supports up to 1000 characters"),
  language_code: z.enum(LANGUAGE_CODES).default("te-IN"),
  speaker: z
    .string()
    .trim()
    .max(64)
    .regex(/^[a-z0-9_]*$/i, "Invalid speaker ID")
    .optional(),
  pace: z.number().min(0.6).max(1.5).default(1.0),
  relationship_id: z.string().uuid().optional(),
});

export const draftCreateSchema = z.object({
  relationship_id: z.string().uuid("Invalid contact ID"),
  style: z.enum(ALL_DRAFT_STYLES),
  situation: z.string().trim().max(1000).default(""),
  original_text: z.string().trim().min(1).max(2000),
  edited_text: z.string().trim().min(1).max(2000),
  translated_text: z.string().trim().max(2000).default(""),
  source_language: z.enum(LANGUAGE_CODES).default("en-IN"),
  target_language: z.enum(LANGUAGE_CODES).default("te-IN"),
});

export const draftUpdateSchema = z.object({
  edited_text: z.string().trim().min(1).max(2000).optional(),
  translated_text: z.string().trim().max(2000).optional(),
  source_language: z.enum(LANGUAGE_CODES).optional(),
  target_language: z.enum(LANGUAGE_CODES).optional(),
});

export type ReconnectAiOutput = z.infer<typeof reconnectAiOutputSchema>;
