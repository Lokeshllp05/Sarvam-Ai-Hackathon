import { NextResponse } from "next/server";
import {
  parseValidatedBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";
import {
  accountDeleteDataSchema,
  accountProfileUpdateSchema,
} from "@/lib/validations";

export async function PATCH(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseValidatedBody(request, accountProfileUpdateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { data, error } = await auth.supabase
    .from("profiles")
    .upsert(
      {
        id: auth.user.id,
        display_name: parsed.data.display_name,
        preferred_language: parsed.data.preferred_language,
      },
      { onConflict: "id" }
    )
    .select()
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to update settings." },
      { status: 500 }
    );
  }

  return NextResponse.json({ profile: data });
}

export async function DELETE(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseValidatedBody(request, accountDeleteDataSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const uid = auth.user.id;
  const scope = parsed.data.scope;

  try {
    if (scope === "memories" || scope === "all_data") {
      const { error } = await auth.supabase
        .from("memories")
        .delete()
        .eq("user_id", uid);
      if (error) throw error;
    }

    if (scope === "drafts" || scope === "all_data") {
      const { error } = await auth.supabase
        .from("reconnection_drafts")
        .delete()
        .eq("user_id", uid);
      if (error) throw error;
    }

    if (scope === "follow_ups" || scope === "all_data") {
      const { error } = await auth.supabase
        .from("follow_ups")
        .delete()
        .eq("user_id", uid);
      if (error) throw error;
    }

    if (scope === "interactions" || scope === "all_data") {
      const { error } = await auth.supabase
        .from("interactions")
        .delete()
        .eq("user_id", uid);
      if (error) throw error;

      if (scope === "interactions") {
        await auth.supabase
          .from("relationships")
          .update({ last_contacted_at: null })
          .eq("user_id", uid);
      }
    }

    if (scope === "all_data") {
      const { error } = await auth.supabase
        .from("relationships")
        .delete()
        .eq("user_id", uid);
      if (error) throw error;
    }

    return NextResponse.json({ deleted: true, scope });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete selected account data." },
      { status: 500 }
    );
  }
}
