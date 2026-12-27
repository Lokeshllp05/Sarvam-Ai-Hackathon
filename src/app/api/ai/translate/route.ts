import { NextResponse } from "next/server";
import {
  parseValidatedBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { SarvamApiError, translateWithMayura } from "@/lib/sarvam/client";
import { translateRequestSchema } from "@/lib/validations";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const limit = checkRateLimit(`ai:translate:${auth.user.id}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many translation requests. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  const parsed = await parseValidatedBody(request, translateRequestSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  if (parsed.data.relationship_id) {
    const { data: rel } = await auth.supabase
      .from("relationships")
      .select("id")
      .eq("id", parsed.data.relationship_id)
      .eq("user_id", auth.user.id)
      .maybeSingle();

    if (!rel) {
      return NextResponse.json({ error: "Contact not found." }, { status: 404 });
    }
  }

  if (
    parsed.data.source_language !== "auto" &&
    parsed.data.source_language === parsed.data.target_language
  ) {
    return NextResponse.json({
      translated_text: parsed.data.text,
      source_language_code: parsed.data.source_language,
      target_language_code: parsed.data.target_language,
      requires_review: true,
    });
  }

  try {
    const result = await translateWithMayura({
      input: parsed.data.text,
      sourceLanguageCode: parsed.data.source_language,
      targetLanguageCode: parsed.data.target_language,
      mode: parsed.data.mode,
    });

    return NextResponse.json({
      translated_text: result.translated_text,
      source_language_code:
        result.source_language_code ?? parsed.data.source_language,
      target_language_code: parsed.data.target_language,
      requires_review: true,
    });
  } catch (err) {
    if (err instanceof SarvamApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Translation failed. You can edit or write your message directly." },
      { status: 502 }
    );
  }
}
