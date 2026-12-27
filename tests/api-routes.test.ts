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

describe("Day 1 API route contracts (mocked Supabase session)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("POST /api/relationships returns 401 when unauthenticated", async () => {
    const { NextResponse } = await import("next/server");
    mockRequireAuth.mockResolvedValue({
      errorResponse: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    });

    const { POST } = await import("@/app/api/relationships/route");
    const req = new Request("http://localhost/api/relationships", {
      method: "POST",
      body: JSON.stringify({ name: "Grandma" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("POST /api/relationships returns 400 on invalid phone number", async () => {
    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1", email: "a@example.com", user_metadata: {} },
      supabase: {},
    });

    const { POST } = await import("@/app/api/relationships/route");
    const req = new Request("http://localhost/api/relationships", {
      method: "POST",
      body: JSON.stringify({
        name: "Grandma",
        relationship_type: "Grandmother",
        phone_number: "12",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("GET /api/relationships/[id] returns 400 on malformed UUID", async () => {
    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1" },
      supabase: {},
    });

    const { GET } = await import("@/app/api/relationships/[id]/route");
    const res = await GET(new Request("http://localhost/api/relationships/bad"), {
      params: Promise.resolve({ id: "not-a-uuid" }),
    });
    expect(res.status).toBe(400);
  });

  it("POST /api/interactions calls atomic RPC only when user owns contact", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { id: "11111111-1111-4111-8111-111111111111" },
      error: null,
    });
    const dupMaybeSingle = vi.fn().mockResolvedValue({
      data: null,
      error: null,
    });
    const from = vi.fn((table: string) => {
      if (table === "relationships") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle }),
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
    });
    const rpc = vi.fn().mockResolvedValue({
      data: {
        id: "22222222-2222-4222-8222-222222222222",
        relationship_id: "11111111-1111-4111-8111-111111111111",
        interaction_type: "call",
        notes: "Spoke with Grandma",
        occurred_at: "2026-12-25T18:00:00.000Z",
      },
      error: null,
    });

    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1" },
      supabase: { from, rpc },
    });

    const { POST } = await import("@/app/api/interactions/route");
    const req = new Request("http://localhost/api/interactions", {
      method: "POST",
      body: JSON.stringify({
        relationship_id: "11111111-1111-4111-8111-111111111111",
        interaction_type: "call",
        notes: "Spoke with Grandma",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(rpc).toHaveBeenCalledWith(
      "log_confirmed_interaction",
      expect.objectContaining({
        p_relationship_id: "11111111-1111-4111-8111-111111111111",
        p_interaction_type: "call",
        p_notes: "Spoke with Grandma",
      })
    );
  });

  it("POST /api/interactions returns 404 if contact is not owned by user", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const eqUser = vi.fn(() => ({ maybeSingle }));
    const eqId = vi.fn(() => ({ eq: eqUser }));
    const select = vi.fn(() => ({ eq: eqId }));
    const from = vi.fn(() => ({ select }));
    const rpc = vi.fn();

    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1" },
      supabase: { from, rpc },
    });

    const { POST } = await import("@/app/api/interactions/route");
    const req = new Request("http://localhost/api/interactions", {
      method: "POST",
      body: JSON.stringify({
        relationship_id: "11111111-1111-4111-8111-111111111111",
        interaction_type: "call",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(404);
    expect(rpc).not.toHaveBeenCalled();
  });
});
