import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";
import type { Profile, Relationship } from "@/types/database";
import { AppShell } from "@/components/layout/app-shell";
import { SettingsView } from "@/components/settings/settings-view";

async function SettingsContent() {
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

  const [{ data: profile }, { data: relationships }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("relationships")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const safeProfile: Profile = (profile as Profile | null) ?? {
    id: user.id,
    display_name:
      (user.user_metadata?.display_name as string | undefined) ?? "",
    preferred_language: "en-IN",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return (
    <AppShell userEmail={user.email}>
      <SettingsView
        profile={safeProfile}
        initialRelationships={(relationships ?? []) as Relationship[]}
      />
    </AppShell>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-8">
          <div className="h-48 rounded-xl bg-muted animate-pulse" />
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
