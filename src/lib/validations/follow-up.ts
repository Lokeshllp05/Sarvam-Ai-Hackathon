import { z } from "zod";
import { LANGUAGE_CODES } from "./relationship";

export const FOLLOW_UP_STATUSES = ["pending", "completed", "dismissed"] as const;

export const followUpExtractRequestSchema = z.object({
  relationship_id: z.string().uuid("Invalid contact ID"),
  interaction_id: z.string().uuid("Invalid interaction ID").optional(),
  approved_notes: z
    .string()
    .trim()
    .min(5, "Please enter at least 5 characters of approved call notes")
    .max(2000, "Notes must be 2000 characters or fewer"),
  is_approved: z.literal(true, {
    error: "Please confirm you reviewed the call notes before extracting follow-ups.",
  }),
});

export const followUpCandidateSchema = z.object({
  topic: z.string().trim().min(2).max(160),
  suggested_message: z.string().trim().min(4).max(400),
  days_from_now: z.number().int().min(1).max(90).default(7),
});

export const followUpAiOutputSchema = z.object({
  follow_ups: z.array(followUpCandidateSchema).min(1).max(3),
});

export const followUpCreateSchema = z.object({
  relationship_id: z.string().uuid("Invalid contact ID"),
  interaction_id: z.string().uuid("Invalid interaction ID").nullable().optional(),
  topic: z
    .string()
    .trim()
    .min(2, "Follow-up topic is required")
    .max(200, "Topic must be 200 characters or fewer"),
  suggested_message: z
    .string()
    .trim()
    .max(600, "Suggested message must be 600 characters or fewer")
    .default(""),
  remind_at: z.string().datetime({ offset: true }),
});

export const followUpUpdateSchema = z.object({
  topic: z.string().trim().min(2).max(200).optional(),
  suggested_message: z.string().trim().max(600).optional(),
  remind_at: z.string().datetime({ offset: true }).optional(),
  status: z.enum(FOLLOW_UP_STATUSES).optional(),
});

export const accountProfileUpdateSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(1, "Display name is required")
    .max(80, "Display name must be 80 characters or fewer"),
  preferred_language: z.enum(LANGUAGE_CODES),
});

export const accountDeleteDataSchema = z.object({
  scope: z.enum([
    "memories",
    "drafts",
    "follow_ups",
    "interactions",
    "all_data",
  ]),
  confirm_text: z.literal("DELETE", {
    error: 'Type "DELETE" to confirm permanent removal.',
  }),
});

export type FollowUpAiOutput = z.infer<typeof followUpAiOutputSchema>;
