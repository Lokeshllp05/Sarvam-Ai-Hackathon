import { z } from "zod";

export const SUPPORTED_LANGUAGES = [
  { code: "en-IN", label: "English (India)" },
  { code: "te-IN", label: "Telugu (తెలుగు)" },
  { code: "hi-IN", label: "Hindi (हिन्दी)" },
  { code: "ta-IN", label: "Tamil (தமிழ்)" },
  { code: "kn-IN", label: "Kannada (ಕನ್ನಡ)" },
  { code: "ml-IN", label: "Malayalam (മലയാളം)" },
  { code: "mr-IN", label: "Marathi (मराठी)" },
  { code: "gu-IN", label: "Gujarati (ગુજરાતી)" },
  { code: "bn-IN", label: "Bengali (বাংলা)" },
  { code: "pa-IN", label: "Punjabi (ਪੰਜਾਬੀ)" },
  { code: "od-IN", label: "Odia (ଓଡ଼ିଆ)" },
] as const;

export const LANGUAGE_CODES = SUPPORTED_LANGUAGES.map((l) => l.code) as [
  string,
  ...string[],
];

export const CONTACT_STATUSES = ["active", "paused", "do_not_contact"] as const;

export const phoneRegex = /^\+?[0-9\s\-()]{4,24}$/;

export const relationshipCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(120, "Name must be 120 characters or fewer"),
  relationship_type: z
    .string()
    .trim()
    .min(1, "Relationship role is required (e.g., Grandma, Uncle, Friend)")
    .max(60, "Relationship role must be 60 characters or fewer"),
  phone_number: z
    .string()
    .trim()
    .regex(phoneRegex, "Enter a valid phone number (4-24 digits/symbols)"),
  preferred_language: z.enum(LANGUAGE_CODES).default("te-IN"),
  notes: z.string().trim().max(1000, "Notes must be 1000 characters or fewer").default(""),
  contact_frequency_days: z.coerce
    .number()
    .int()
    .min(1, "Cadence must be at least 1 day")
    .max(365, "Cadence cannot exceed 365 days")
    .default(7),
  reminders_enabled: z.boolean().default(true),
  contact_status: z.enum(CONTACT_STATUSES).default("active"),
});

export const relationshipUpdateSchema = relationshipCreateSchema.partial();

export type RelationshipCreateInput = z.infer<typeof relationshipCreateSchema>;
export type RelationshipUpdateInput = z.infer<typeof relationshipUpdateSchema>;

/**
 * Normalizes a display phone number into an RFC 3966 safe tel: URI target.
 * Rejects numbers without at least 4 digits.
 */
export function buildSafeTelHref(rawPhone: string): string | null {
  const trimmed = rawPhone.trim();
  const hasLeadingPlus = trimmed.startsWith("+");
  const digitsOnly = trimmed.replace(/\D/g, "");
  if (digitsOnly.length < 4 || digitsOnly.length > 15) {
    return null;
  }
  return `tel:${hasLeadingPlus ? "+" : ""}${digitsOnly}`;
}
