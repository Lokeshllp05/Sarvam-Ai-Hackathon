import { z } from "zod";

export const INTERACTION_TYPES = [
  "call",
  "voice_note",
  "message",
  "in_person",
] as const;

export const interactionCreateSchema = z.object({
  relationship_id: z.string().uuid("Invalid contact ID"),
  interaction_type: z.enum(INTERACTION_TYPES).default("call"),
  notes: z
    .string()
    .trim()
    .max(2000, "Notes must be 2000 characters or fewer")
    .default(""),
  occurred_at: z
    .string()
    .datetime({ offset: true })
    .optional(),
});

export type InteractionCreateInput = z.infer<typeof interactionCreateSchema>;
