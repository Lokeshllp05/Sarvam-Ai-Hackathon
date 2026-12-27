import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";
import type { FollowUp, Interaction, Relationship } from "@/types/database";
import { AppShell } from "@/components/layout/app-shell";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";

function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 space-y-4">
      <div className="h-8 w-56 rounded bg-muted animate-pulse" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2].map((i) => (
          <div key={i} className="h-44 rounded-xl bg-muted animate-pulse" />
        ))}
      </div>
    </div>
  );
}

async function DashboardContent() {
  if (!getSupabaseConfig().isConfigured) {
    return (
      <AppShell>
        <Card>
          <CardContent className="py-8 space-y-3">
            <h1 className="text-xl font-semibold">Supabase Setup Required</h1>
            <p className="text-sm text-muted-foreground">
              Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
              <code>.env.local</code> and apply{" "}
              <code>supabase/migrations/001_foundation.sql</code>.
            </p>
            <Link
              href="/"
              className={buttonVariants({ variant: "outline" })}
            >
              Back home
            </Link>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const [
    { data: profile },
    { data: relationships },
    { data: interactions },
    { data: followUps },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle(),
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
      .limit(100),
    supabase
      .from("follow_ups")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "pending")
      .order("remind_at", { ascending: true })
      .limit(20),
  ]);

  const displayName =
    profile?.display_name ||
    (user.user_metadata?.display_name as string | undefined) ||
    "";

  return (
    <AppShell userEmail={user.email}>
      <DashboardView
        initialRelationships={(relationships ?? []) as Relationship[]}
        initialInteractions={(interactions ?? []) as Interaction[]}
        initialFollowUps={(followUps ?? []) as FollowUp[]}
        displayName={displayName}
      />
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
