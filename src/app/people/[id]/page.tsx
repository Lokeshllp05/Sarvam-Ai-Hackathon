import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";
import { isValidUuid } from "@/lib/api/helpers";
import type { Interaction, Memory, Relationship } from "@/types/database";
import { AppShell } from "@/components/layout/app-shell";
import { PersonDetailView } from "@/components/relationships/person-detail";

async function PersonDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!getSupabaseConfig().isConfigured) {
    redirect("/dashboard");
  }

  const { id } = await params;
  if (!isValidUuid(id)) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const [
    { data: relationship },
    { data: interactions },
    { data: memories },
  ] = await Promise.all([
    supabase
      .from("relationships")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("interactions")
      .select("*")
      .eq("relationship_id", id)
      .eq("user_id", user.id)
      .order("occurred_at", { ascending: false }),
    supabase
      .from("memories")
      .select("*")
      .eq("relationship_id", id)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (!relationship) {
    notFound();
  }

  return (
    <AppShell userEmail={user.email}>
      <PersonDetailView
        initialRelationship={relationship as Relationship}
        initialInteractions={(interactions ?? []) as Interaction[]}
        initialMemories={(memories ?? []) as Memory[]}
      />
    </AppShell>
  );
}

export default function PersonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-8">
          <div className="h-48 rounded-xl bg-muted animate-pulse" />
        </div>
      }
    >
      <PersonDetailContent params={params} />
    </Suspense>
  );
}
