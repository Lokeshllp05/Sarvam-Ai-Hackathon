import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";
import type { ReconnectionDraft, Relationship } from "@/types/database";
import { AppShell } from "@/components/layout/app-shell";
import { VoiceStudioWorkspace } from "@/components/voice-studio/voice-studio-workspace";

async function VoiceStudioContent({
  searchParams,
}: {
  searchParams: Promise<{ contact?: string; draft?: string; text?: string }>;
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

  const [params, { data: relationships }, { data: drafts }] = await Promise.all([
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
      <VoiceStudioWorkspace
        relationships={(relationships ?? []) as Relationship[]}
        drafts={(drafts ?? []) as ReconnectionDraft[]}
        initialContactId={params.contact}
        initialDraftId={params.draft}
        initialText={params.text}
      />
    </AppShell>
  );
}

export default function VoiceStudioPage({
  searchParams,
}: {
  searchParams: Promise<{ contact?: string; draft?: string; text?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-8">
          <div className="h-48 rounded-xl bg-muted animate-pulse" />
        </div>
      }
    >
      <VoiceStudioContent searchParams={searchParams} />
    </Suspense>
  );
}
