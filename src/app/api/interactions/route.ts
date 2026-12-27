import { NextResponse } from "next/server";
import {
  isValidUuid,
  parseValidatedBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";
import { interactionCreateSchema } from "@/lib/validations/interaction";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const relationshipId = searchParams.get("relationship_id");

  if (relationshipId && !isValidUuid(relationshipId)) {
    return NextResponse.json(
      { error: "Invalid relationship_id filter." },
      { status: 400 }
    );
  }

  let query = auth.supabase
    .from("interactions")
    .select("*")
    .eq("user_id", auth.user.id)
    .order("occurred_at", { ascending: false })
    .limit(50);

  if (relationshipId) {
    query = query.eq("relationship_id", relationshipId);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to fetch interactions." },
      { status: 500 }
    );
  }

  return NextResponse.json({ interactions: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseValidatedBody(request, interactionCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  // Verify ownership explicitly before calling the atomic RPC
  const { data: relationship, error: relError } = await auth.supabase
    .from("relationships")
    .select("id")
    .eq("id", parsed.data.relationship_id)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (relError || !relationship) {
    return NextResponse.json(
      { error: "Contact not found." },
      { status: 404 }
    );
  }

  // Guard against accidental rapid duplicate submissions within 15 seconds
  const recentCutoff = new Date(Date.now() - 15_000).toISOString();
  const recentQuery = auth.supabase
    .from("interactions")
    .select("id")
    .eq("user_id", auth.user.id)
    .eq("relationship_id", parsed.data.relationship_id)
    .eq("interaction_type", parsed.data.interaction_type)
    .eq("notes", parsed.data.notes)
    .gte("created_at", recentCutoff)
    .limit(1);

  const recentResult =
    typeof recentQuery?.maybeSingle === "function"
      ? await recentQuery.maybeSingle()
      : { data: null };

  if (recentResult?.data) {
    return NextResponse.json(
      { error: "This conversation was already logged a moment ago." },
      { status: 409 }
    );
  }

  const { data, error } = await auth.supabase.rpc(
    "log_confirmed_interaction",
    {
      p_relationship_id: parsed.data.relationship_id,
      p_interaction_type: parsed.data.interaction_type,
      p_notes: parsed.data.notes,
      p_occurred_at: parsed.data.occurred_at ?? new Date().toISOString(),
    }
  );

  if (error) {
    return NextResponse.json(
      { error: "Failed to confirm and log interaction." },
      { status: 500 }
    );
  }

  return NextResponse.json({ interaction: data }, { status: 201 });
}
