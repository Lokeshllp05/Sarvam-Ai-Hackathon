import { NextResponse } from "next/server";
import {
  parseValidatedBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { SarvamApiError, speakWithBulbul } from "@/lib/sarvam/client";
import { speakRequestSchema } from "@/lib/validations";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const limit = checkRateLimit(`ai:speak:${auth.user.id}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many speech requests. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  const parsed = await parseValidatedBody(request, speakRequestSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  if (parsed.data.relationship_id) {
    const { data: rel } = await auth.supabase
      .from("relationships")
      .select("id, contact_status")
      .eq("id", parsed.data.relationship_id)
      .eq("user_id", auth.user.id)
      .maybeSingle();

    if (!rel) {
      return NextResponse.json({ error: "Contact not found." }, { status: 404 });
    }
    if (rel.contact_status === "do_not_contact") {
      return NextResponse.json(
        {
          error:
            "Outreach voice messages are disabled for contacts marked Do Not Contact.",
        },
        { status: 403 }
      );
    }
  }

  try {
    const result = await speakWithBulbul({
      text: parsed.data.text,
      languageCode: parsed.data.language_code,
      speaker: parsed.data.speaker,
      pace: parsed.data.pace,
    });

    return NextResponse.json({
      audio_base64: result.audioBase64,
      mime_type: result.mimeType,
    });
  } catch (err) {
    if (err instanceof SarvamApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      {
        error:
          "Speech generation failed. You can still copy or download your translated text.",
      },
      { status: 502 }
    );
  }
}
