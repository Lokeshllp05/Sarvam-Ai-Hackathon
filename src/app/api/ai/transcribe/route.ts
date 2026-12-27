import { NextResponse } from "next/server";
import { isValidUuid, requireAuthenticatedUser } from "@/lib/api/helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { SarvamApiError, transcribeWithSaaras } from "@/lib/sarvam/client";
import {
  LANGUAGE_CODES,
  TRANSCRIBE_MODES,
  validateAudioFileMeta,
} from "@/lib/validations";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const limit = checkRateLimit(`ai:transcribe:${auth.user.id}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many transcription requests. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data with an audio file." },
      { status: 400 }
    );
  }

  const fileEntry = formData.get("audio") ?? formData.get("file");
  if (!(fileEntry instanceof Blob)) {
    return NextResponse.json(
      { error: "Missing audio clip." },
      { status: 400 }
    );
  }

  const rawDuration = formData.get("duration_seconds");
  const durationSeconds =
    typeof rawDuration === "string" && rawDuration.trim() !== ""
      ? Number(rawDuration)
      : undefined;

  const validation = validateAudioFileMeta({
    size: fileEntry.size,
    type: fileEntry.type,
    durationSeconds,
  });

  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const relationshipId = formData.get("relationship_id");
  if (typeof relationshipId === "string" && relationshipId.trim() !== "") {
    if (!isValidUuid(relationshipId)) {
      return NextResponse.json(
        { error: "Invalid relationship_id." },
        { status: 400 }
      );
    }
    const { data: rel } = await auth.supabase
      .from("relationships")
      .select("id")
      .eq("id", relationshipId)
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (!rel) {
      return NextResponse.json(
        { error: "Contact not found." },
        { status: 404 }
      );
    }
  }

  const rawLang = formData.get("language_code");
  const languageCode =
    typeof rawLang === "string" &&
    (LANGUAGE_CODES.includes(rawLang) || rawLang === "unknown")
      ? rawLang
      : undefined;

  const rawMode = formData.get("mode");
  const mode =
    typeof rawMode === "string" &&
    (TRANSCRIBE_MODES as readonly string[]).includes(rawMode)
      ? (rawMode as "transcribe" | "codemix")
      : "transcribe";

  const filename =
    fileEntry instanceof File && fileEntry.name
      ? fileEntry.name
      : `memory.${validation.normalizedMime.split("/")[1] || "webm"}`;

  try {
    const result = await transcribeWithSaaras({
      file: fileEntry,
      filename,
      languageCode,
      mode,
    });

    return NextResponse.json({
      transcript: result.transcript,
      language_code: result.language_code,
      requires_approval: true,
    });
  } catch (err) {
    if (err instanceof SarvamApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Failed to transcribe audio. You can type your memory instead." },
      { status: 502 }
    );
  }
}
