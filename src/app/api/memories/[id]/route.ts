import { NextResponse } from "next/server";
import { isValidUuid, requireAuthenticatedUser } from "@/lib/api/helpers";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid memory ID." }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("memories")
    .delete()
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to delete memory." },
      { status: 500 }
    );
  }
  if (!data) {
    return NextResponse.json({ error: "Memory not found." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, id: data.id });
}
