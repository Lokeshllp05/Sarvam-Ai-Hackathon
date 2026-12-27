import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";
import type { Memory, Relationship } from "@/types/database";
import { AppShell } from "@/components/layout/app-shell";
import { MemoryBridgeWorkspace } from "@/components/memories/memory-bridge-workspace";

async function MemoriesContent({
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

  const [{ contact }, { data: relationships }, { data: memories }] =
    await Promise.all([
      searchParams,
      supabase
        .from("relationships")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("memories")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

  return (
    <AppShell userEmail={user.email}>
      <MemoryBridgeWorkspace
        relationships={(relationships ?? []) as Relationship[]}
        initialMemories={(memories ?? []) as Memory[]}
        defaultRelationshipId={contact}
      />
    </AppShell>
  );
}

export default function MemoriesPage({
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
      <MemoriesContent searchParams={searchParams} />
    </Suspense>
  );
}
