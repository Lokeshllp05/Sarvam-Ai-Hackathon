import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";
import type { Interaction, Relationship } from "@/types/database";
import { AppShell } from "@/components/layout/app-shell";
import { GardenView } from "@/components/garden/garden-view";

async function GardenContent() {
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

  const [{ data: relationships }, { data: interactions }] = await Promise.all([
    supabase
      .from("relationships")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("interactions")
      .select("*")
      .eq("user_id", user.id)
      .order("occurred_at", { ascending: false }),
  ]);

  return (
    <AppShell userEmail={user.email}>
      <GardenView
        relationships={(relationships ?? []) as Relationship[]}
        interactions={(interactions ?? []) as Interaction[]}
      />
    </AppShell>
  );
}

export default function GardenPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-8">
          <div className="h-48 rounded-xl bg-muted animate-pulse" />
        </div>
      }
    >
      <GardenContent />
    </Suspense>
  );
}
