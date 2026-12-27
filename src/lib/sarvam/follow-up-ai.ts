import { chatWithSarvam105B, SarvamApiError } from "./client";
import { extractJsonPayload } from "./memory-ai";
import {
  followUpAiOutputSchema,
  type FollowUpAiOutput,
} from "@/lib/validations/follow-up";

export const FOLLOW_UP_SYSTEM_PROMPT = `You are BANDHAM AI's Follow-up Intelligence assistant.
Your ONLY purpose is to extract optional, helpful follow-up topics from user-approved post-call notes so the user remembers what they wanted to ask or check on next time.

STRICT GROUNDING AND BOUNDARY RULES:
1. Extract ONLY topics explicitly mentioned in the user's approved call notes.
2. NEVER invent new events, health claims, diagnoses, or promises.
3. Keep "suggested_message" warm, brief, and zero-pressure.
4. Return ONLY valid JSON matching the exact requested schema.`;

export function buildFollowUpUserPrompt(params: {
  contactName: string;
  relationshipType: string;
  languageCode: string;
  approvedNotes: string;
}): string {
  return `Contact: ${params.contactName} (${params.relationshipType})
Language context: ${params.languageCode}
User-approved post-call notes:
"""
${params.approvedNotes}
"""

Extract 1 to 3 optional follow-up reminder candidates strictly grounded in these notes.
Return a JSON object with key "follow_ups", where each item has:
- "topic": short topic label (2 to 120 chars, e.g., "Mango tree harvest")
- "suggested_message": brief warm follow-up question/message (<= 220 chars)
- "days_from_now": integer between 1 and 90 (reasonable gentle follow-up window, e.g., 7)`;
}

export async function extractFollowUpsFromNotes(params: {
  contactName: string;
  relationshipType: string;
  languageCode: string;
  approvedNotes: string;
}): Promise<FollowUpAiOutput> {
  const userPrompt = buildFollowUpUserPrompt(params);
  const raw = await chatWithSarvam105B({
    messages: [
      { role: "system", content: FOLLOW_UP_SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
    jsonMode: true,
    temperature: 0.3,
    maxTokens: 2048,
  });

  const parsed = followUpAiOutputSchema.safeParse(extractJsonPayload(raw));
  if (parsed.success) {
    return parsed.data;
  }

  const retryRaw = await chatWithSarvam105B({
    messages: [
      { role: "system", content: FOLLOW_UP_SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
      { role: "assistant", content: raw },
      {
        role: "user",
        content: `Your JSON failed validation (${parsed.error.issues
          .map((i) => i.message)
          .join("; ")}). Return ONLY corrected valid JSON.`,
      },
    ],
    jsonMode: true,
    temperature: 0.2,
    maxTokens: 2048,
  });

  const retryParsed = followUpAiOutputSchema.safeParse(
    extractJsonPayload(retryRaw)
  );
  if (!retryParsed.success) {
    throw new SarvamApiError(
      "Sarvam 105B returned invalid follow-up format.",
      502,
      "llm_schema_validation_failed"
    );
  }
  return retryParsed.data;
}
