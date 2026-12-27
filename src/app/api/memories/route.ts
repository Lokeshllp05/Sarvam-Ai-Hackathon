import { NextResponse } from "next/server";
import {
  isValidUuid,
  parseValidatedBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";
import { LANGUAGE_CODES, memoryCreateSchema } from "@/lib/validations";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const relationshipId = searchParams.get("relationship_id");
  const languageCode = searchParams.get("language_code");

  if (relationshipId && !isValidUuid(relationshipId)) {
    return NextResponse.json(
      { error: "Invalid relationship_id filter." },
      { status: 400 }
    );
  }

  if (languageCode && !LANGUAGE_CODES.includes(languageCode)) {
    return NextResponse.json(
      { error: "Invalid language_code filter." },
      { status: 400 }
    );
  }

  let query = auth.supabase
    .from("memories")
    .select("*")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (relationshipId) {
    query = query.eq("relationship_id", relationshipId);
  }
  if (languageCode) {
    query = query.eq("language_code", languageCode);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to load memories." },
      { status: 500 }
    );
  }

  return NextResponse.json({ memories: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseValidatedBody(request, memoryCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { data: relationship, error: relError } = await auth.supabase
    .from("relationships")
    .select("id")
    .eq("id", parsed.data.relationship_id)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (relError || !relationship) {
    return NextResponse.json({ error: "Contact not found." }, { status: 404 });
  }

  const { data, error } = await auth.supabase
    .from("memories")
    .insert({
      user_id: auth.user.id,
      relationship_id: parsed.data.relationship_id,
      original_transcript: parsed.data.original_transcript,
      edited_transcript: parsed.data.edited_transcript,
      is_approved: true,
      memory_summary: parsed.data.memory_summary,
      topics: parsed.data.topics,
      suggestions: parsed.data.suggestions,
      language_code: parsed.data.language_code,
      audio_storage_path: null,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to save memory." },
      { status: 500 }
    );
  }

  return NextResponse.json({ memory: data }, { status: 201 });
}
