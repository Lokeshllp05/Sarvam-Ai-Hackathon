import { chatWithSarvam105B, SarvamApiError } from "./client";
import { extractJsonPayload } from "./memory-ai";
import {
  reconnectAiOutputSchema,
  type ReconnectAiOutput,
} from "@/lib/validations/reconnect";

export const RECONNECT_SYSTEM_PROMPT = `You are BANDHAM AI's Awkward Silence Breaker assistant.
Your job is to help a user write respectful, natural, zero-pressure reconnection messages for someone they care about.

STRICT BOUNDARY AND SAFETY RULES:
1. NEVER guilt-trip, shame, pressure, or demand a reply (avoid phrases like "you never call" or "you owe me").
2. NEVER invent shared memories, past conversations, or facts not provided by the user.
3. NEVER impersonate another person or imply any relationship authority.
4. Keep every draft concise, warm, human, and respectful of the other person's time and space.
5. Return ONLY valid JSON matching the exact requested schema.`;

export function buildReconnectUserPrompt(params: {
  contactName: string;
  relationshipType: string;
  situation: string;
  desiredTone: string;
  languageCode: string;
}): string {
  return `Contact: ${params.contactName} (${params.relationshipType})
Language context: ${params.languageCode}
Desired emphasis: ${params.desiredTone}
User's situation:
"""
${params.situation}
"""

Generate EXACTLY 3 respectful reconnection drafts for the user to review and edit before deciding whether to share or call.
Return a JSON object with key "drafts" containing 3 objects in this exact order:
1. {"style": "casual", "text": "<write a real light, relaxed, low-pressure check-in message>"}
2. {"style": "heartfelt", "text": "<write a real warm and sincere message without guilt or drama>"}
3. {"style": "direct", "text": "<write a real clear, honest, and polite invitation to catch up>"}

Keep each draft between 20 and 320 characters (never placeholders like "...") and preserve the contact's name (${params.contactName}) accurately.`;
}

export async function generateReconnectDrafts(params: {
  contactName: string;
  relationshipType: string;
  situation: string;
  desiredTone: string;
  languageCode: string;
}): Promise<ReconnectAiOutput> {
  const userPrompt = buildReconnectUserPrompt(params);
  const raw = await chatWithSarvam105B({
    messages: [
      { role: "system", content: RECONNECT_SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
    jsonMode: true,
    temperature: 0.4,
    maxTokens: 2048,
  });

  const parsed = reconnectAiOutputSchema.safeParse(extractJsonPayload(raw));
  if (parsed.success) {
    return parsed.data;
  }

  const retryRaw = await chatWithSarvam105B({
    messages: [
      { role: "system", content: RECONNECT_SYSTEM_PROMPT },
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

  const retryParsed = reconnectAiOutputSchema.safeParse(
    extractJsonPayload(retryRaw)
  );
  if (!retryParsed.success) {
    throw new SarvamApiError(
      "Sarvam 105B returned invalid reconnection draft structure.",
      502,
      "llm_schema_validation_failed"
    );
  }
  return retryParsed.data;
}
