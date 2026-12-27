const SARVAM_BASE_URL = "https://api.sarvam.ai";
const DEFAULT_TIMEOUT_MS = 25_000;

export class SarvamApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number = 502, code: string = "sarvam_error") {
    super(message);
    this.name = "SarvamApiError";
    this.status = status;
    this.code = code;
  }
}

export function getSarvamApiKey(): string {
  if (typeof window !== "undefined") {
    throw new Error("SARVAM_API_KEY must never be accessed in client code.");
  }
  const key = process.env.SARVAM_API_KEY?.trim() ?? "";
  if (!key || key.includes("your-sarvam-api-key")) {
    throw new SarvamApiError(
      "Sarvam AI service is not configured on the server.",
      503,
      "sarvam_unconfigured"
    );
  }
  return key;
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sarvamFetch(
  path: string,
  init: RequestInit,
  options: { timeoutMs?: number; retries?: number } = {}
): Promise<Response> {
  const apiKey = getSarvamApiKey();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRetries = options.retries ?? 1;

  let lastError: unknown = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers = new Headers(init.headers);
      headers.set("api-subscription-key", apiKey);

      const response = await fetch(`${SARVAM_BASE_URL}${path}`, {
        ...init,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!response.ok) {
        if (isRetryableStatus(response.status) && attempt < maxRetries) {
          await sleep(400 * (attempt + 1));
          continue;
        }
        const detail = await response.text().catch(() => "");
        throw new SarvamApiError(
          `Sarvam API returned ${response.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`,
          response.status >= 500 ? 502 : response.status,
          "sarvam_upstream_error"
        );
      }

      return response;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;

      if (err instanceof SarvamApiError) {
        throw err;
      }
      if (err instanceof Error && err.name === "AbortError") {
        if (attempt < maxRetries) {
          continue;
        }
        throw new SarvamApiError(
          "Sarvam AI request timed out. Please try again or use typed text.",
          504,
          "sarvam_timeout"
        );
      }
      if (attempt < maxRetries) {
        await sleep(350 * (attempt + 1));
        continue;
      }
    }
  }

  throw new SarvamApiError(
    lastError instanceof Error ? lastError.message : "Failed to reach Sarvam AI.",
    502,
    "sarvam_network_error"
  );
}

export interface SaarasTranscribeResult {
  transcript: string;
  language_code: string;
  request_id?: string;
}

/**
 * Calls Sarvam Saaras v4 Speech-to-Text REST API (clips <= 30s).
 */
export async function transcribeWithSaaras(params: {
  file: Blob;
  filename: string;
  languageCode?: string;
  mode?: "transcribe" | "codemix";
}): Promise<SaarasTranscribeResult> {
  // Sarvam STT rejects MIME parameters like ";codecs=opus" (e.g. audio/webm;codecs=opus).
  const baseMime = params.file.type.split(";")[0]?.trim().toLowerCase();
  const normalizedBlob =
    baseMime && baseMime !== params.file.type
      ? new Blob([await params.file.arrayBuffer()], { type: baseMime })
      : params.file;

  const formData = new FormData();
  formData.append("file", normalizedBlob, params.filename);
  formData.append("model", "saaras:v4");
  formData.append("mode", params.mode ?? "transcribe");
  if (params.languageCode) {
    formData.append("language_code", params.languageCode);
  }

  const response = await sarvamFetch(
    "/speech-to-text",
    {
      method: "POST",
      body: formData,
    },
    { timeoutMs: 25_000, retries: 1 }
  );

  const data = (await response.json()) as Partial<SaarasTranscribeResult>;
  if (typeof data.transcript !== "string") {
    throw new SarvamApiError(
      "Saaras returned an unexpected response format.",
      502,
      "saaras_invalid_response"
    );
  }

  return {
    transcript: data.transcript,
    language_code: data.language_code ?? params.languageCode ?? "unknown",
    request_id: data.request_id,
  };
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * Calls Sarvam 105B V2 Chat Completions endpoint (`sarvam-105b`).
 */
export async function chatWithSarvam105B(params: {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}): Promise<string> {
  const body: Record<string, unknown> = {
    model: "sarvam-105b",
    messages: params.messages,
    temperature: params.temperature ?? 0.4,
    max_tokens: params.maxTokens ?? 2048,
  };

  if (params.jsonMode) {
    body.response_format = { type: "json_object" };
  }

  const response = await sarvamFetch(
    "/v2/chat/completions",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    { timeoutMs: 25_000, retries: 1 }
  );

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const content = data.choices?.[0]?.message?.content;

  if (typeof content !== "string" || !content.trim()) {
    throw new SarvamApiError(
      "Sarvam 105B returned an empty completion.",
      502,
      "llm_empty_response"
    );
  }

  return content;
}

export interface MayuraTranslateResult {
  translated_text: string;
  source_language_code?: string;
  request_id?: string;
}

/**
 * Calls Sarvam Mayura v1 Translation REST API (`mayura:v1`).
 */
export async function translateWithMayura(params: {
  input: string;
  sourceLanguageCode: string;
  targetLanguageCode: string;
  mode?: "modern-colloquial" | "classic-colloquial" | "formal" | "code-mixed";
}): Promise<MayuraTranslateResult> {
  const response = await sarvamFetch(
    "/translate",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input: params.input,
        source_language_code: params.sourceLanguageCode,
        target_language_code: params.targetLanguageCode,
        model: "mayura:v1",
        mode: params.mode ?? "modern-colloquial",
      }),
    },
    { timeoutMs: 20_000, retries: 1 }
  );

  const data = (await response.json()) as Partial<MayuraTranslateResult>;
  if (typeof data.translated_text !== "string") {
    throw new SarvamApiError(
      "Mayura returned an unexpected translation response.",
      502,
      "mayura_invalid_response"
    );
  }

  return {
    translated_text: data.translated_text,
    source_language_code: data.source_language_code,
    request_id: data.request_id,
  };
}

export interface BulbulSpeakResult {
  audioBase64: string;
  mimeType: string;
  request_id?: string;
}

/**
 * Calls Sarvam Bulbul v4 Flash Text-to-Speech API (`bulbul:v4-flash`).
 */
export async function speakWithBulbul(params: {
  text: string;
  languageCode: string;
  speaker?: string;
  pace?: number;
}): Promise<BulbulSpeakResult> {
  const body: Record<string, unknown> = {
    text: params.text,
    target_language_code: params.languageCode,
    model: "bulbul:v4-flash",
  };

  if (params.speaker && params.speaker.trim() !== "") {
    body.speaker = params.speaker.trim();
  }
  if (params.pace !== undefined) {
    body.pace = params.pace;
  }

  const response = await sarvamFetch(
    "/text-to-speech",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    { timeoutMs: 20_000, retries: 1 }
  );

  const data = (await response.json()) as {
    audios?: string[];
    request_id?: string;
  };
  const audioBase64 = data.audios?.[0];
  if (typeof audioBase64 !== "string" || !audioBase64) {
    throw new SarvamApiError(
      "Bulbul returned no audio output.",
      502,
      "bulbul_empty_response"
    );
  }

  return {
    audioBase64,
    mimeType: "audio/wav",
    request_id: data.request_id,
  };
}
