import { NextResponse } from "next/server";
import {
  parseValidatedBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";
import { relationshipCreateSchema } from "@/lib/validations/relationship";

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { data, error } = await auth.supabase
    .from("relationships")
    .select("*")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Failed to load contacts." },
      { status: 500 }
    );
  }

  return NextResponse.json({ relationships: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseValidatedBody(request, relationshipCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  // Ensure profile exists even if an existing auth user pre-dated the trigger
  await auth.supabase.from("profiles").upsert(
    {
      id: auth.user.id,
      display_name:
        (auth.user.user_metadata?.display_name as string | undefined) ??
        auth.user.email?.split("@")[0] ??
        "",
    },
    { onConflict: "id", ignoreDuplicates: true }
  );

  const { data, error } = await auth.supabase
    .from("relationships")
    .insert({
      user_id: auth.user.id,
      ...parsed.data,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to save contact." },
      { status: 500 }
    );
  }

  return NextResponse.json({ relationship: data }, { status: 201 });
}
