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

describe("Day 3 Reconnect & Voice API route contracts (mocked session)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("POST /api/ai/reconnect blocks outreach when contact is do_not_contact", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Kiran",
        relationship_type: "Cousin",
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

    const { POST } = await import("@/app/api/ai/reconnect/route");
    const res = await POST(
      new Request("http://localhost/api/ai/reconnect", {
        method: "POST",
        body: JSON.stringify({
          relationship_id: "11111111-1111-4111-8111-111111111111",
          situation: "Haven't talked in months.",
          desired_tone: "balanced",
          language_code: "en-IN",
        }),
      })
    );

    expect(res.status).toBe(403);
    const payload = await res.json();
    expect(payload.boundary).toBe("do_not_contact");
    expect(payload.reflection_allowed).toBe(true);
  });

  it("POST /api/drafts allows reflection but blocks outreach drafts for do_not_contact", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        contact_status: "do_not_contact",
      },
      error: null,
    });
    const insertSingle = vi.fn().mockResolvedValue({
      data: {
        id: "22222222-2222-4222-8222-222222222222",
        style: "reflection",
      },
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
                  eq: () => ({ maybeSingle }),
                }),
              }),
            };
          }
          return {
            insert: () => ({
              select: () => ({ single: insertSingle }),
            }),
          };
        },
      },
    });

    const { POST } = await import("@/app/api/drafts/route");

    const outreachRes = await POST(
      new Request("http://localhost/api/drafts", {
        method: "POST",
        body: JSON.stringify({
          relationship_id: "11111111-1111-4111-8111-111111111111",
          style: "casual",
          original_text: "Hey there",
          edited_text: "Hey there",
        }),
      })
    );
    expect(outreachRes.status).toBe(403);

    const reflectionRes = await POST(
      new Request("http://localhost/api/drafts", {
        method: "POST",
        body: JSON.stringify({
          relationship_id: "11111111-1111-4111-8111-111111111111",
          style: "reflection",
          original_text: "Wishing them well quietly.",
          edited_text: "Wishing them well quietly.",
        }),
      })
    );
    expect(reflectionRes.status).toBe(201);
  });

  it("POST /api/ai/translate rejects texts over 1000 chars and invalid target language", async () => {
    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1" },
      supabase: {},
    });

    const { POST } = await import("@/app/api/ai/translate/route");

    const res = await POST(
      new Request("http://localhost/api/ai/translate", {
        method: "POST",
        body: JSON.stringify({
          text: "a".repeat(1001),
          source_language: "en-IN",
          target_language: "te-IN",
        }),
      })
    );
    expect(res.status).toBe(400);
  });

  it("POST /api/ai/speak rejects outreach audio when contact is do_not_contact", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: "11111111-1111-4111-8111-111111111111",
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

    const { POST } = await import("@/app/api/ai/speak/route");
    const res = await POST(
      new Request("http://localhost/api/ai/speak", {
        method: "POST",
        body: JSON.stringify({
          text: "Hello",
          language_code: "te-IN",
          relationship_id: "11111111-1111-4111-8111-111111111111",
        }),
      })
    );
    expect(res.status).toBe(403);
  });
});
