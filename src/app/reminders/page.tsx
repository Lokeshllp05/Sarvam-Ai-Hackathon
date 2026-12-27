import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";
import type { FollowUp, Interaction, Relationship } from "@/types/database";
import { AppShell } from "@/components/layout/app-shell";
import { RemindersWorkspace } from "@/components/reminders/reminders-workspace";

async function RemindersContent({
  searchParams,
}: {
  searchParams: Promise<{ contact?: string; interaction?: string }>;
}) {
  if (!getSupabaseConfig().isConfigured) {
    redirect("/dashboard");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const [params, { data: relationships }, { data: interactions }, { data: followUps }] =
    await Promise.all([
      searchParams,
      supabase
        .from("relationships")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("interactions")
        .select("*")
        .eq("user_id", user.id)
        .order("occurred_at", { ascending: false })
        .limit(30),
      supabase
        .from("follow_ups")
        .select("*")
        .eq("user_id", user.id)
        .order("remind_at", { ascending: true })
        .limit(100),
    ]);

  return (
    <AppShell userEmail={user.email}>
      <RemindersWorkspace
        relationships={(relationships ?? []) as Relationship[]}
        interactions={(interactions ?? []) as Interaction[]}
        initialFollowUps={(followUps ?? []) as FollowUp[]}
        defaultContactId={params.contact}
        defaultInteractionId={params.interaction}
      />
    </AppShell>
  );
}

export default function RemindersPage({
  searchParams,
}: {
  searchParams: Promise<{ contact?: string; interaction?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-8">
          <div className="h-48 rounded-xl bg-muted animate-pulse" />
        </div>
      }
    >
      <RemindersContent searchParams={searchParams} />
    </Suspense>
  );
}
