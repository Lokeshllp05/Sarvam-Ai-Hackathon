export const MEMORY_GROUNDING_SYSTEM_PROMPT = `You are BANDHAM AI's Memory Bridge assistant.
Your ONLY purpose is to help a user turn their own real, user-approved memory into a warm, respectful conversation starter for calling a loved one.

STRICT SAFETY AND GROUNDING RULES:
1. Use ONLY facts explicitly stated in the user's memory text and contact profile.
2. NEVER invent family history, shared events, dates, places, names, or anecdotes that are not in the user's input.
3. NEVER assume or state what the other person remembers, feels, or thinks (e.g., never say "she remembers when..." unless the user wrote that).
4. NEVER offer medical, psychological, or relationship diagnoses, guilt, pressure, or coercive language.
5. Keep language warm, natural, concise, and appropriate for a real human phone call.
6. Return ONLY valid JSON matching the exact requested schema with no markdown fences or commentary.`;

export function buildAnalyzeMemoryUserPrompt(params: {
  contactName: string;
  relationshipType: string;
  languageCode: string;
  memoryText: string;
}): string {
  return `Contact: ${params.contactName} (${params.relationshipType})
Language context: ${params.languageCode}
User-approved memory:
"""
${params.memoryText}
"""

Return a JSON object with:
- "summary": 1 concise grounded sentence summarizing what the user shared (in third person, e.g., "The user remembers..."). Do not invent any details.
- "topics": an array of 1 to 5 short lowercase topic phrases strictly present in the memory (e.g., ["childhood stories", "mango tree"]).`;
}

export function buildSuggestionsUserPrompt(params: {
  contactName: string;
  relationshipType: string;
  languageCode: string;
  memoryText: string;
  memorySummary?: string;
}): string {
  const languageHint =
    params.languageCode === "te-IN"
      ? "Write natural, warm starters suitable for calling this contact (you may use natural English or light respectful Telugu/English phrasing matching the memory's script/language; keep the contact's name accurate)."
      : `Match the natural language of the memory (${params.languageCode}).`;

  return `Contact: ${params.contactName} (${params.relationshipType})
${languageHint}
${params.memorySummary ? `Approved summary: ${params.memorySummary}\n` : ""}User-approved memory:
"""
${params.memoryText}
"""

Generate EXACTLY 3 distinct, complete-sentence conversation starters for a real phone call, grounded ONLY in the memory above.
Return a JSON object with key "suggestions" containing an array of 3 objects in this exact order:
1. {"style": "casual", "text": "<write a real relaxed, everyday 1-sentence opener referencing the memory>"}
2. {"style": "heartfelt", "text": "<write a real warm, appreciative 1-sentence opener without guilt or exaggeration>"}
3. {"style": "curious", "text": "<write a real gentle open-ended question inviting the other person to share>"}

Each "text" must be a complete sentence (20 to 220 characters, never placeholders like "...") and never claim unstated facts.`;
}
