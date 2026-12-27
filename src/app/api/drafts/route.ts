import { NextResponse } from "next/server";
import {
  isValidUuid,
  parseValidatedBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";
import { draftCreateSchema } from "@/lib/validations";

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
    .from("reconnection_drafts")
    .select("*")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (relationshipId) {
    query = query.eq("relationship_id", relationshipId);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to load saved drafts." },
      { status: 500 }
    );
  }

  return NextResponse.json({ drafts: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseValidatedBody(request, draftCreateSchema);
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

  if (
    relationship.contact_status === "do_not_contact" &&
    parsed.data.style !== "reflection"
  ) {
    return NextResponse.json(
      {
        error:
          "Only private unsent reflections can be saved for contacts marked Do Not Contact.",
      },
      { status: 403 }
    );
  }

  const { data, error } = await auth.supabase
    .from("reconnection_drafts")
    .insert({
      user_id: auth.user.id,
      ...parsed.data,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to save draft." },
      { status: 500 }
    );
  }

  return NextResponse.json({ draft: data }, { status: 201 });
}
