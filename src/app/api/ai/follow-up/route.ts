import { NextResponse } from "next/server";
import {
  parseValidatedBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { SarvamApiError } from "@/lib/sarvam/client";
import { extractFollowUpsFromNotes } from "@/lib/sarvam/follow-up-ai";
import { followUpExtractRequestSchema } from "@/lib/validations";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const limit = checkRateLimit(`ai:follow-up:${auth.user.id}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many follow-up requests. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  const parsed = await parseValidatedBody(request, followUpExtractRequestSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { data: relationship, error: relErr } = await auth.supabase
    .from("relationships")
    .select("id, name, relationship_type, preferred_language, contact_status")
    .eq("id", parsed.data.relationship_id)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (relErr || !relationship) {
    return NextResponse.json({ error: "Contact not found." }, { status: 404 });
  }

  if (relationship.contact_status === "do_not_contact") {
    return NextResponse.json(
      {
        error:
          "Follow-up reminders are disabled because this contact is marked Do Not Contact.",
      },
      { status: 403 }
    );
  }

  if (parsed.data.interaction_id) {
    const { data: interaction } = await auth.supabase
      .from("interactions")
      .select("id")
      .eq("id", parsed.data.interaction_id)
      .eq("relationship_id", parsed.data.relationship_id)
      .eq("user_id", auth.user.id)
      .maybeSingle();

    if (!interaction) {
      return NextResponse.json(
        { error: "Interaction does not belong to this contact." },
        { status: 404 }
      );
    }
  }

  try {
    const result = await extractFollowUpsFromNotes({
      contactName: relationship.name,
      relationshipType: relationship.relationship_type,
      languageCode: relationship.preferred_language,
      approvedNotes: parsed.data.approved_notes,
    });

    return NextResponse.json({
      follow_ups: result.follow_ups,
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
      { error: "Unable to extract follow-up topics right now." },
      { status: 502 }
    );
  }
}
