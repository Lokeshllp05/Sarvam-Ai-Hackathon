import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRequireAuth = vi.fn();

vi.mock("@/lib/api/helpers", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/api/helpers")>(
      "@/lib/api/helpers"
    );
  return {
    ...actual,
    requireAuthenticatedUser: mockRequireAuth,
  };
});

describe("Day 4 Follow-ups, Duplicate Guard & Account APIs (mocked session)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("POST /api/ai/follow-up requires approved notes and blocks do_not_contact", async () => {
    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1" },
      supabase: {},
    });

    const { POST } = await import("@/app/api/ai/follow-up/route");
    const unapprovedRes = await POST(
      new Request("http://localhost/api/ai/follow-up", {
        method: "POST",
        body: JSON.stringify({
          relationship_id: "11111111-1111-4111-8111-111111111111",
          approved_notes: "Talked about her mango tree.",
          is_approved: false,
        }),
      })
    );
    expect(unapprovedRes.status).toBe(400);

    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Rao",
        relationship_type: "Cousin",
        preferred_language: "en-IN",
        contact_status: "do_not_contact",
      },
      error: null,
    });
    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1" },
      supabase: {
        from: () => ({
          select: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle }),
            }),
          }),
        }),
      },
    });

    const dncRes = await POST(
      new Request("http://localhost/api/ai/follow-up", {
        method: "POST",
        body: JSON.stringify({
          relationship_id: "11111111-1111-4111-8111-111111111111",
          approved_notes: "Talked about her mango tree.",
          is_approved: true,
        }),
      })
    );
    expect(dncRes.status).toBe(403);
  });

  it("POST /api/follow-ups rejects mismatched interaction_id", async () => {
    const relMaybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        contact_status: "active",
      },
      error: null,
    });
    const interMaybeSingle = vi.fn().mockResolvedValue({
      data: null,
      error: null,
    });

    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1" },
      supabase: {
        from: (table: string) => {
          if (table === "relationships") {
            return {
              select: () => ({
                eq: () => ({
                  eq: () => ({ maybeSingle: relMaybeSingle }),
                }),
              }),
            };
          }
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  eq: () => ({ maybeSingle: interMaybeSingle }),
                }),
              }),
            }),
          };
        },
      },
    });

    const { POST } = await import("@/app/api/follow-ups/route");
    const res = await POST(
      new Request("http://localhost/api/follow-ups", {
        method: "POST",
        body: JSON.stringify({
          relationship_id: "11111111-1111-4111-8111-111111111111",
          interaction_id: "99999999-9999-4999-8999-999999999999",
          topic: "Check on mango tree",
          remind_at: "2026-12-31T09:00:00.000Z",
        }),
      })
    );
    expect(res.status).toBe(404);
  });

  it("POST /api/interactions returns 409 on rapid duplicate call confirmation", async () => {
    const relMaybeSingle = vi.fn().mockResolvedValue({
      data: { id: "11111111-1111-4111-8111-111111111111" },
      error: null,
    });
    const dupMaybeSingle = vi.fn().mockResolvedValue({
      data: { id: "existing-interaction-id" },
      error: null,
    });
    const rpc = vi.fn();

    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1" },
      supabase: {
        from: (table: string) => {
          if (table === "relationships") {
            return {
              select: () => ({
                eq: () => ({
                  eq: () => ({ maybeSingle: relMaybeSingle }),
                }),
              }),
            };
          }
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    eq: () => ({
                      gte: () => ({
                        limit: () => ({ maybeSingle: dupMaybeSingle }),
                      }),
                    }),
                  }),
                }),
              }),
            }),
          };
        },
        rpc,
      },
    });

    const { POST } = await import("@/app/api/interactions/route");
    const res = await POST(
      new Request("http://localhost/api/interactions", {
        method: "POST",
        body: JSON.stringify({
          relationship_id: "11111111-1111-4111-8111-111111111111",
          interaction_type: "call",
          notes: "Spoke with Grandma",
        }),
      })
    );

    expect(res.status).toBe(409);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("DELETE /api/account requires exact DELETE confirmation string", async () => {
    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1" },
      supabase: {},
    });

    const { DELETE } = await import("@/app/api/account/route");
    const res = await DELETE(
      new Request("http://localhost/api/account", {
        method: "DELETE",
        body: JSON.stringify({
          scope: "memories",
          confirm_text: "yes",
        }),
      })
    );
    expect(res.status).toBe(400);
  });
});
