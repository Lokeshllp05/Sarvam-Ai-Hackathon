import { z } from "zod";
import { chatWithSarvam105B, SarvamApiError } from "./client";
import {
  buildAnalyzeMemoryUserPrompt,
  buildSuggestionsUserPrompt,
  MEMORY_GROUNDING_SYSTEM_PROMPT,
} from "./prompts";
import {
  memoryAnalysisSchema,
  memorySuggestionsOutputSchema,
  type MemoryAnalysisOutput,
  type MemorySuggestionsOutput,
} from "@/lib/validations/memory";

/**
 * Extracts JSON even if a reasoning model wraps it in <think> blocks or code fences.
 */
export function extractJsonPayload(raw: string): unknown {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fenceMatch = withoutThink.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenceMatch ? fenceMatch[1] : withoutThink).trim();

  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new SarvamApiError(
      "Model output was not valid JSON.",
      502,
      "llm_invalid_json"
    );
  }
}

async function runValidatedJsonCompletion<T extends z.ZodTypeAny>(params: {
  userPrompt: string;
  schema: T;
}): Promise<z.infer<T>> {
  const raw = await chatWithSarvam105B({
    messages: [
      { role: "system", content: MEMORY_GROUNDING_SYSTEM_PROMPT },
      { role: "user", content: params.userPrompt },
    ],
    jsonMode: true,
    temperature: 0.35,
    maxTokens: 2048,
  });

  const parsedJson = extractJsonPayload(raw);
  const validated = params.schema.safeParse(parsedJson);
  if (validated.success) {
    return validated.data;
  }

  // One corrective retry if schema validation failed
  const retryRaw = await chatWithSarvam105B({
    messages: [
      { role: "system", content: MEMORY_GROUNDING_SYSTEM_PROMPT },
      { role: "user", content: params.userPrompt },
      { role: "assistant", content: raw },
      {
        role: "user",
        content: `Your JSON failed validation (${validated.error.issues
          .map((i) => i.message)
          .join("; ")}). Return ONLY corrected valid JSON.`,
      },
    ],
    jsonMode: true,
    temperature: 0.2,
    maxTokens: 2048,
  });

  const retryParsed = params.schema.safeParse(extractJsonPayload(retryRaw));
  if (!retryParsed.success) {
    throw new SarvamApiError(
      "Sarvam 105B output failed structured validation.",
      502,
      "llm_schema_validation_failed"
    );
  }
  return retryParsed.data;
}

export async function analyzeApprovedMemory(params: {
  contactName: string;
  relationshipType: string;
  languageCode: string;
  memoryText: string;
}): Promise<MemoryAnalysisOutput> {
  return runValidatedJsonCompletion({
    userPrompt: buildAnalyzeMemoryUserPrompt(params),
    schema: memoryAnalysisSchema,
  });
}

export async function generateGroundedSuggestions(params: {
  contactName: string;
  relationshipType: string;
  languageCode: string;
  memoryText: string;
  memorySummary?: string;
}): Promise<MemorySuggestionsOutput> {
  return runValidatedJsonCompletion({
    userPrompt: buildSuggestionsUserPrompt(params),
    schema: memorySuggestionsOutputSchema,
  });
}
