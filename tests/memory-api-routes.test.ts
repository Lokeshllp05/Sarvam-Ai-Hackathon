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

describe("Day 2 Memory & AI API route contracts (mocked session)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("POST /api/ai/transcribe rejects unsupported audio MIME or >30s clips", async () => {
    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1" },
      supabase: {},
    });

    const { POST } = await import("@/app/api/ai/transcribe/route");

    const badMimeForm = new FormData();
    badMimeForm.append(
      "audio",
      new Blob(["hello"], { type: "text/plain" }),
      "bad.txt"
    );
    const badMimeRes = await POST(
      new Request("http://localhost/api/ai/transcribe", {
        method: "POST",
        body: badMimeForm,
      })
    );
    expect(badMimeRes.status).toBe(400);

    const tooLongForm = new FormData();
    tooLongForm.append(
      "audio",
      new Blob([new Uint8Array(128)], { type: "audio/webm" }),
      "long.webm"
    );
    tooLongForm.append("duration_seconds", "45");
    const tooLongRes = await POST(
      new Request("http://localhost/api/ai/transcribe", {
        method: "POST",
        body: tooLongForm,
      })
    );
    expect(tooLongRes.status).toBe(400);
  });

  it("POST /api/ai/suggestions requires mandatory user approval (is_approved: true)", async () => {
    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1" },
      supabase: {},
    });

    const { POST } = await import("@/app/api/ai/suggestions/route");
    const res = await POST(
      new Request("http://localhost/api/ai/suggestions", {
        method: "POST",
        body: JSON.stringify({
          relationship_id: "11111111-1111-4111-8111-111111111111",
          edited_transcript: "Amma told us stories under the mango tree.",
          language_code: "te-IN",
          is_approved: false,
        }),
      })
    );
    expect(res.status).toBe(400);
  });

  it("POST /api/ai/suggestions blocks outreach for do_not_contact relationships", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Rao",
        relationship_type: "Cousin",
        contact_status: "do_not_contact",
      },
      error: null,
    });
    const eqUser = vi.fn(() => ({ maybeSingle }));
    const eqId = vi.fn(() => ({ eq: eqUser }));
    const select = vi.fn(() => ({ eq: eqId }));
    const from = vi.fn(() => ({ select }));

    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1" },
      supabase: { from },
    });

    const { POST } = await import("@/app/api/ai/suggestions/route");
    const res = await POST(
      new Request("http://localhost/api/ai/suggestions", {
        method: "POST",
        body: JSON.stringify({
          relationship_id: "11111111-1111-4111-8111-111111111111",
          edited_transcript: "Thinking about our family trip.",
          language_code: "en-IN",
          is_approved: true,
        }),
      })
    );
    expect(res.status).toBe(403);
  });

  it("POST /api/memories preserves original & edited transcripts and sets audio_storage_path to null", async () => {
    const relMaybeSingle = vi.fn().mockResolvedValue({
      data: { id: "11111111-1111-4111-8111-111111111111" },
      error: null,
    });
    const insertSingle = vi.fn().mockResolvedValue({
      data: {
        id: "22222222-2222-4222-8222-222222222222",
        original_transcript: "Amma mango tree story",
        edited_transcript: "Amma told us stories under the mango tree.",
        is_approved: true,
        audio_storage_path: null,
      },
      error: null,
    });
    const insertSelect = vi.fn(() => ({ single: insertSingle }));
    const insertFn = vi.fn(() => ({ select: insertSelect }));

    const from = vi.fn((table: string) => {
      if (table === "relationships") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: relMaybeSingle }),
            }),
          }),
        };
      }
      return { insert: insertFn };
    });

    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1" },
      supabase: { from },
    });

    const { POST } = await import("@/app/api/memories/route");
    const res = await POST(
      new Request("http://localhost/api/memories", {
        method: "POST",
        body: JSON.stringify({
          relationship_id: "11111111-1111-4111-8111-111111111111",
          original_transcript: "Amma mango tree story",
          edited_transcript: "Amma told us stories under the mango tree.",
          is_approved: true,
          memory_summary: "The user remembers Amma's stories under the mango tree.",
          topics: ["mango tree", "stories"],
          suggestions: [
            { style: "casual", text: "Amma, remember those mango tree stories?" },
            { style: "heartfelt", text: "I miss our evenings under the mango tree." },
            { style: "curious", text: "Which story did you enjoy telling most?" },
          ],
          language_code: "te-IN",
        }),
      })
    );

    expect(res.status).toBe(201);
    expect(insertFn).toHaveBeenCalledWith(
      expect.objectContaining({
        original_transcript: "Amma mango tree story",
        edited_transcript: "Amma told us stories under the mango tree.",
        audio_storage_path: null,
      })
    );
  });
});
