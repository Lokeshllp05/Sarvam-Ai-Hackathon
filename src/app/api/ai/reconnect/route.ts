import { NextResponse } from "next/server";
import {
  parseValidatedBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { SarvamApiError } from "@/lib/sarvam/client";
import { generateReconnectDrafts } from "@/lib/sarvam/reconnect-ai";
import { reconnectRequestSchema } from "@/lib/validations";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const limit = checkRateLimit(`ai:reconnect:${auth.user.id}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many reconnect draft requests. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  const parsed = await parseValidatedBody(request, reconnectRequestSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { data: relationship, error: relErr } = await auth.supabase
    .from("relationships")
    .select("id, name, relationship_type, contact_status")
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
          "Outreach drafts are disabled because this contact is marked Do Not Contact. You can save a private unsent reflection instead.",
        boundary: "do_not_contact",
        reflection_allowed: true,
      },
      { status: 403 }
    );
  }

  try {
    const result = await generateReconnectDrafts({
      contactName: relationship.name,
      relationshipType: relationship.relationship_type,
      situation: parsed.data.situation,
      desiredTone: parsed.data.desired_tone,
      languageCode: parsed.data.language_code,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof SarvamApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Unable to generate reconnection drafts right now." },
      { status: 502 }
    );
  }
}
