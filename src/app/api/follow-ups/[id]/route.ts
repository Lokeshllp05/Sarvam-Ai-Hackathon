import { NextResponse } from "next/server";
import {
  isValidUuid,
  parseValidatedBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";
import { followUpUpdateSchema } from "@/lib/validations";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json(
      { error: "Invalid follow-up ID." },
      { status: 400 }
    );
  }

  const parsed = await parseValidatedBody(request, followUpUpdateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  if (Object.keys(parsed.data).length === 0) {
    return NextResponse.json(
      { error: "No update fields provided." },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("follow_ups")
    .update(parsed.data)
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to update follow-up." },
      { status: 500 }
    );
  }
  if (!data) {
    return NextResponse.json(
      { error: "Follow-up not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ follow_up: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json(
      { error: "Invalid follow-up ID." },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("follow_ups")
    .delete()
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to delete follow-up." },
      { status: 500 }
    );
  }
  if (!data) {
    return NextResponse.json(
      { error: "Follow-up not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ deleted: true, id: data.id });
}
