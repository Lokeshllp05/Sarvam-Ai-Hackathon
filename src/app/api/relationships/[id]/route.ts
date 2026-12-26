import { NextResponse } from "next/server";
import {
  isValidUuid,
  parseValidatedBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";
import { relationshipUpdateSchema } from "@/lib/validations/relationship";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid contact ID." }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("relationships")
    .select("*")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to fetch contact." },
      { status: 500 }
    );
  }
  if (!data) {
    return NextResponse.json({ error: "Contact not found." }, { status: 404 });
  }

  return NextResponse.json({ relationship: data });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid contact ID." }, { status: 400 });
  }

  const parsed = await parseValidatedBody(request, relationshipUpdateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  if (Object.keys(parsed.data).length === 0) {
    return NextResponse.json(
      { error: "No update fields provided." },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("relationships")
    .update(parsed.data)
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to update contact." },
      { status: 500 }
    );
  }
  if (!data) {
    return NextResponse.json({ error: "Contact not found." }, { status: 404 });
  }

  return NextResponse.json({ relationship: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid contact ID." }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("relationships")
    .delete()
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to delete contact." },
      { status: 500 }
    );
  }
  if (!data) {
    return NextResponse.json({ error: "Contact not found." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, id: data.id });
}
