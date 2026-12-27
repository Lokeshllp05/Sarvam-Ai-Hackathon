# ❤️ BANDHAM AI

> **AI that brings people together, then gets out of the way.**

- **Live App:** https://bandham-ai.vercel.app
- **GitHub:** https://github.com/Lokeshllp05/Sarvam-Ai-Hackathon

A multilingual relationship-reconnection assistant built for the **Sarvam AI Year-End Hackathon 2026** (*Call Family More* track) by **A V S D Lokesh**.

---

## Problem

We can message or dial anyone in seconds, yet meaningful calls with family still get postponed:
- We forget when we last spoke and let weeks slip by.
- We do not know how to start a warm conversation after a long gap.
- Language differences across generations (such as English vs. Telugu) make quick check-ins harder.

## Solution

**BANDHAM AI** acts as a calm, human-first bridge—not an AI companion:
- Turns your own real voice or text memories into **three grounded conversation starters**.
- Helps break awkward silences with **respectful, non-coercive drafts** (while blocking outreach for `do_not_contact` boundaries).
- Translates messages between Indian languages and English (**Mayura v1**) and lets you review every word before generating speech (**Bulbul v4 Flash**).
- Hands the conversation back to **real human calls** via `tel:` dialer links and **manual call confirmation**.
- Extracts optional follow-up topics from approved post-call notes and celebrates real-world calls in a guilt-free **Connection Garden**.

---

## Core Product Loop

```text
Add Contact -> Record (<=30s) or Type Memory -> Saaras v4 Transcription
  -> Mandatory User Review & Approval -> Sarvam 105B Grounded Starters
  -> User-Initiated Call (tel:) -> Manual Call Confirmation (Atomic DB Update)
  -> Optional Post-Call Follow-up Extraction -> In-App Reminder & Garden Milestone
```

---

## Implemented Features

| Feature | Priority | Status | Behavior |
|---|---|---|---|
| **Relationship Pulse** | P0 | Implemented | Deterministic states (`due`, `connected`, `paused`, `not_started`) from user-set cadence; zero guilt scores. |
| **Memory Bridge** | P0 | Implemented | `<=30s` `MediaRecorder` + typed fallback, `saaras:v4` ASR, mandatory approval editor preserving original & edited transcripts, and `sarvam-105b` grounded summary + 3 starters (`casual`, `heartfelt`, `curious`). |
| **Human Handoff Dialer** | P0 | Implemented | RFC 3966 `tel:` link + copy fallback; opening the dialer never logs a call automatically; atomic `log_confirmed_interaction` Postgres RPC updates `interactions` and `relationships.last_contacted_at`. |
| **Awkward Silence Breaker** | P1 | Implemented | `sarvam-105b` generates `casual`, `heartfelt`, and `direct` drafts; `do_not_contact` contacts block outreach generation and offer private unsent reflections. |
| **Language Bridge & Voice Studio** | P1 | Implemented | `mayura:v1` translation across 11 Indian languages + English with mandatory user review, `bulbul:v4-flash` `.wav` playback, download, copy, and Web Share fallback. |
| **Follow-up Intelligence** | P1 | Implemented | `sarvam-105b` extracts optional follow-up reminders from approved post-call notes with full in-app CRUD and rescheduling. |
| **Connection Garden & Privacy** | P2 / P1 | Implemented | Positive milestone tiers (`0: Rich Soil`, `1: Sprout`, `3: Growing`, `5: Flowering`, `10: Garden`, `20+: Flourishing`) with zero inactivity penalty, plus scoped data deletion in `/settings`. |

---

## Sarvam AI Model Mapping

All AI inference runs strictly server-side using `SARVAM_API_KEY` (`api-subscription-key` header) with `AbortController` timeouts, retries on transient `429`/`5xx` errors, sliding-window per-user rate limiting, and Zod output validation:

| Model | Endpoint | Purpose | Guardrails |
|---|---|---|---|
| `saaras:v4` | `POST /speech-to-text` | Transcribe `<=30s` voice memories (`transcribe` / `codemix`) | Audio discarded immediately after transcription; user review mandatory. |
| `sarvam-105b` | `POST /v2/chat/completions` | Grounded memory summary/starters, reconnect drafts, follow-up extraction | Strict anti-fabrication & anti-guilt prompts; Zod schema validation; `do_not_contact` blocks outreach. |
| `mayura:v1` | `POST /translate` | Colloquial / formal / code-mixed translation (`<=1000` chars) | Mandatory user review checkbox before TTS; preserves names and meaning. |
| `bulbul:v4-flash` | `POST /text-to-speech` | Playable `.wav` voice notes in 11 languages | No voice cloning or relative impersonation; text copy/download fallback included. |

---

## Architecture

```mermaid
flowchart LR
  UI["Next.js 16 App Router UI\n(/dashboard, /people, /memories,\n/reconnect, /voice-studio,\n/reminders, /garden, /settings)"]
  Proxy["Next.js 16 Proxy\n(src/proxy.ts)"]
  API["Authenticated API Route Handlers\n(Zod validation + Rate Limiting)"]
  DB["Supabase Auth & Postgres\n(RLS on 6 tables + Atomic RPC)"]
  Sarvam["Sarvam AI REST APIs\n(Saaras v4, Sarvam 105B,\nMayura v1, Bulbul v4 Flash)"]
  Dialer["Device Phone Dialer (tel:)\n+ Manual Call Confirmation"]

  UI --> Proxy --> API
  API --> DB
  API --> Sarvam
  UI --> Dialer
  Dialer --> API
```

### Tech Stack
- **Web:** Next.js `16.5.3` (App Router, Turbopack, Cache Components), TypeScript, Tailwind CSS v4, `shadcn/ui`, Lucide Icons
- **Auth & Database:** Supabase Auth (`@supabase/ssr`), PostgreSQL, Row Level Security (`FORCE ROW LEVEL SECURITY`)
- **Validation & Forms:** Zod, React Hook Form, `@hookform/resolvers`, `date-fns`
- **AI:** Sarvam AI (`sarvam-105b`, `saaras:v4`, `mayura:v1`, `bulbul:v4-flash`)
- **Testing:** Vitest (unit, API contract, live Sarvam integration, and live two-user Supabase RLS isolation)

---

## Setup & Environment Variables

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Apply SQL migrations in Supabase SQL Editor in order:**
   - [`supabase/migrations/001_foundation.sql`](supabase/migrations/001_foundation.sql)
   - [`supabase/migrations/002_memories.sql`](supabase/migrations/002_memories.sql)
   - [`supabase/migrations/003_reconnection_drafts.sql`](supabase/migrations/003_reconnection_drafts.sql)
   - [`supabase/migrations/004_follow_ups.sql`](supabase/migrations/004_follow_ups.sql)
3. **Configure environment variables** (copy `.env.example` to `.env.local`):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   SARVAM_API_KEY=your-sarvam-api-key
   # Optional local test-only key for tests/rls-isolation.test.ts:
   # SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
   ```
   Never prefix `SARVAM_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_` or commit `.env.local`.
4. **Run locally:**
   ```bash
   npm run dev
   ```

---

## Privacy & Ethical Guardrails

- **No auto-calling or auto-sending:** `tel:` links only open the user's dialer; messages and audio require explicit user action to copy, download, or share.
- **No fabricated memories:** Prompts forbid inventing family history, guessing emotions, or asserting what the other person remembers.
- **Boundary enforcement:** `paused` contacts suppress reminders; `do_not_contact` contacts block outreach generation and offer private unsent reflection instead.
- **Audio privacy:** Voice recordings (`<=30s`) are transcribed and discarded immediately (`audio_storage_path` stays `null`).
- **Cross-user isolation:** All tables enforce `auth.uid() = user_id` and parent `relationship_id` (plus `interaction_id` for `follow_ups`) ownership in Postgres RLS.

---

## Measured Test Results

The following checks were executed directly against the codebase, live Supabase (`001`–`004` applied), and live Sarvam AI APIs:

- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors)
- `npm run lint` (`eslint`): **Passed** (0 errors, 0 warnings)
- `npm run build` (`next build`): **Passed** (29 routes compiled cleanly with Proxy middleware)
- `npm test` (`vitest run`): **42/42 passed across 10/10 files**
  - Unit & validation suites (`tests/pulse.test.ts`, `tests/garden.test.ts`, `tests/validations.test.ts`, `tests/memory-validations.test.ts`): **18/18 passed**
  - API route contract suites with mocked Supabase sessions (`tests/api-routes.test.ts`, `tests/memory-api-routes.test.ts`, `tests/reconnect-api-routes.test.ts`, `tests/followup-api-routes.test.ts`): **17/17 passed**
  - Live two-user Supabase RLS isolation (`tests/rls-isolation.test.ts` across `relationships`, `interactions`, `log_confirmed_interaction`, `memories`, `reconnection_drafts`, `follow_ups`): **1/1 passed (`7723 ms`)**
  - Live Sarvam AI integration (`tests/sarvam-live.test.ts`): **6/6 passed**
    - `sarvam-105b` grounded memory summary & 3 starters: `942 ms`
    - `saaras:v4` English speech transcription + corrupt audio rejection: `1017 ms`
    - `sarvam-105b` 3-style reconnection drafts: `456 ms`
    - `mayura:v1` English ↔ Telugu translation + `bulbul:v4-flash` WAV audio: `2078 ms`
    - `sarvam-105b` follow-up topic extraction: `318 ms`
    - `saaras:v4` Telugu (`te-IN`) speech transcription: `647 ms`

---

## Known Limitations & Future Roadmap

- **Browser/device audio & mobile QA:** Live microphone `MediaRecorder` permission and mobile viewport checks (`320px/375px/768px`) should be verified directly in Chrome/Safari over HTTPS after Vercel deployment (local Chrome DevTools remote debugging was not active during automated QA).
- **Clip duration limit:** Voice recording caps at `30 seconds` for single-request REST transcription; longer recordings would require Sarvam Batch/chunked transcription.
- **Future roadmap:** Optional encrypted private audio retention opt-in, push/calendar reminder sync, and multi-language family circle sharing with consent.

---

## Demo & Submission Guide

- **Live Production App:** https://bandham-ai.vercel.app
- **Submission & 3-Minute Demo Script:** [docs/SUBMISSION_AND_DEMO.md](docs/SUBMISSION_AND_DEMO.md)
