import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";
import type { ReconnectionDraft, Relationship } from "@/types/database";
import { AppShell } from "@/components/layout/app-shell";
import { ReconnectWorkspace } from "@/components/reconnect/reconnect-workspace";

async function ReconnectContent({
  searchParams,
}: {
  searchParams: Promise<{ contact?: string }>;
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

  const [{ contact }, { data: relationships }, { data: drafts }] =
    await Promise.all([
      searchParams,
      supabase
        .from("relationships")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("reconnection_drafts")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

  return (
    <AppShell userEmail={user.email}>
      <ReconnectWorkspace
        relationships={(relationships ?? []) as Relationship[]}
        initialDrafts={(drafts ?? []) as ReconnectionDraft[]}
        defaultRelationshipId={contact}
      />
    </AppShell>
  );
}

export default function ReconnectPage({
  searchParams,
}: {
  searchParams: Promise<{ contact?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-8">
          <div className="h-48 rounded-xl bg-muted animate-pulse" />
        </div>
      }
    >
      <ReconnectContent searchParams={searchParams} />
    </Suspense>
  );
}
