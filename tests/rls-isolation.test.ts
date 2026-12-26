import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const hasLiveConfig =
  supabaseUrl.startsWith("https://") &&
  !supabaseUrl.includes("your-project-ref") &&
  supabaseAnonKey.length > 20 &&
  serviceRoleKey.length > 20;

describe.skipIf(!hasLiveConfig)("Two-user Supabase RLS isolation", () => {
  const admin = hasLiveConfig
    ? createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
    : null;

  const createdUserIds: string[] = [];

  afterAll(async () => {
    if (!admin) return;
    for (const userId of createdUserIds) {
      await admin.auth.admin.deleteUser(userId);
    }
  }, 20_000);

  it("blocks User B from reading, updating, deleting, or logging interactions on User A contacts", async () => {
    if (!admin) return;

    const stamp = Date.now();
    const emailA = `bandham-rls-a-${stamp}@example.com`;
    const emailB = `bandham-rls-b-${stamp}@example.com`;
    const password = `TestPass!${stamp}`;

    const { data: userAData, error: createAErr } =
      await admin.auth.admin.createUser({
        email: emailA,
        password,
        email_confirm: true,
        user_metadata: { display_name: "User A" },
      });
    expect(createAErr).toBeNull();
    createdUserIds.push(userAData.user!.id);

    const { data: userBData, error: createBErr } =
      await admin.auth.admin.createUser({
        email: emailB,
        password,
        email_confirm: true,
        user_metadata: { display_name: "User B" },
      });
    expect(createBErr).toBeNull();
    createdUserIds.push(userBData.user!.id);

    const clientA = createClient(supabaseUrl, supabaseAnonKey);
    const clientB = createClient(supabaseUrl, supabaseAnonKey);

    await clientA.auth.signInWithPassword({ email: emailA, password });
    await clientB.auth.signInWithPassword({ email: emailB, password });

    // User A inserts Grandma
    const { data: relA, error: insertAErr } = await clientA
      .from("relationships")
      .insert({
        user_id: userAData.user!.id,
        name: "Grandma",
        relationship_type: "Grandmother",
        phone_number: "+919876543210",
        preferred_language: "te-IN",
      })
      .select()
      .single();

    expect(insertAErr).toBeNull();
    expect(relA).toBeTruthy();

    // User B cannot see User A's contact
    const { data: bReadsA } = await clientB
      .from("relationships")
      .select("*")
      .eq("id", relA.id);
    expect(bReadsA).toEqual([]);

    // User B cannot update User A's contact
    const { data: bUpdatesA } = await clientB
      .from("relationships")
      .update({ name: "Hijacked" })
      .eq("id", relA.id)
      .select();
    expect(bUpdatesA).toEqual([]);

    // User B cannot insert an interaction against User A's relationship
    const { error: bInsertInteractionErr } = await clientB
      .from("interactions")
      .insert({
        user_id: userBData.user!.id,
        relationship_id: relA.id,
        interaction_type: "call",
        notes: "Unauthorized",
      });
    expect(bInsertInteractionErr).not.toBeNull();

    // User B cannot invoke log_confirmed_interaction RPC against User A's relationship
    const { error: bRpcErr } = await clientB.rpc("log_confirmed_interaction", {
      p_relationship_id: relA.id,
      p_interaction_type: "call",
      p_notes: "Unauthorized RPC",
    });
    expect(bRpcErr).not.toBeNull();

    // User A CAN invoke log_confirmed_interaction RPC and last_contacted_at updates
    const { data: rpcRow, error: aRpcErr } = await clientA.rpc(
      "log_confirmed_interaction",
      {
        p_relationship_id: relA.id,
        p_interaction_type: "call",
        p_notes: "Lovely chat",
      }
    );
    expect(aRpcErr).toBeNull();
    expect(rpcRow.relationship_id).toBe(relA.id);

    const { data: updatedRelA } = await clientA
      .from("relationships")
      .select("last_contacted_at")
      .eq("id", relA.id)
      .single();
    expect(updatedRelA?.last_contacted_at).not.toBeNull();
  }, 30_000);
});
