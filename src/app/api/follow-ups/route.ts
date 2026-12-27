import { NextResponse } from "next/server";
import {
  isValidUuid,
  parseValidatedBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";
import {
  FOLLOW_UP_STATUSES,
  followUpCreateSchema,
} from "@/lib/validations";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const relationshipId = searchParams.get("relationship_id");
  const status = searchParams.get("status");

  if (relationshipId && !isValidUuid(relationshipId)) {
    return NextResponse.json(
      { error: "Invalid relationship_id filter." },
      { status: 400 }
    );
  }
  if (
    status &&
    !(FOLLOW_UP_STATUSES as readonly string[]).includes(status)
  ) {
    return NextResponse.json(
      { error: "Invalid status filter." },
      { status: 400 }
    );
  }

  let query = auth.supabase
    .from("follow_ups")
    .select("*")
    .eq("user_id", auth.user.id)
    .order("remind_at", { ascending: true })
    .limit(100);

  if (relationshipId) {
    query = query.eq("relationship_id", relationshipId);
  }
  if (status) {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to load follow-up reminders." },
      { status: 500 }
    );
  }

  return NextResponse.json({ follow_ups: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseValidatedBody(request, followUpCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { data: relationship, error: relErr } = await auth.supabase
    .from("relationships")
    .select("id, contact_status")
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
          "Cannot schedule reminders for a contact marked Do Not Contact.",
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

  const { data, error } = await auth.supabase
    .from("follow_ups")
    .insert({
      user_id: auth.user.id,
      relationship_id: parsed.data.relationship_id,
      interaction_id: parsed.data.interaction_id ?? null,
      topic: parsed.data.topic,
      suggested_message: parsed.data.suggested_message,
      remind_at: parsed.data.remind_at,
      status: "pending",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to create follow-up reminder." },
      { status: 500 }
    );
  }

  return NextResponse.json({ follow_up: data }, { status: 201 });
}
