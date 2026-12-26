import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";
import type { Relationship } from "@/types/database";
import { AppShell } from "@/components/layout/app-shell";
import { PeopleDirectory } from "@/components/relationships/people-directory";

async function PeopleContent() {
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

  const { data: relationships } = await supabase
    .from("relationships")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <AppShell userEmail={user.email}>
      <PeopleDirectory
        initialRelationships={(relationships ?? []) as Relationship[]}
      />
    </AppShell>
  );
}

export default function PeoplePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-8">
          <div className="h-10 w-40 rounded bg-muted animate-pulse" />
        </div>
      }
    >
      <PeopleContent />
    </Suspense>
  );
}
