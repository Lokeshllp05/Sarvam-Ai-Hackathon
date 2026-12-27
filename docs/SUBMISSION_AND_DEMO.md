# BANDHAM AI — Submission, Demo Script & Launch Checklist

## 1. Official Submission Copy

### Short Submission Description
BANDHAM AI is a multilingual relationship-reconnection assistant for the Call Family More track. It turns user-provided voice memories into personalized conversation starters using Sarvam Saaras and 105B, supports translated voice messages through Mayura and Bulbul, and helps people remember important follow-up topics. Rather than replacing human relationships with AI companionship, BANDHAM encourages real conversations with family and friends.

### Innovation Statement
The Memory-to-Conversation Engine connects grounded personal context to an actual human call and a future follow-up. The AI is a bridge, not the destination.

---

## 2. Synthetic Demo Data (No Real Private Numbers)

Use only synthetic or permissioned data in screenshots, logs, and the demo video:

- **Contact 1:** `Grandma` (`Grandmother`, `+91 90000 00001`, Language: `te-IN`, Cadence: `7` days, Status: `active`)
- **Contact 2:** `Appa` (`Father`, `+91 90000 00002`, Language: `te-IN`, Cadence: `14` days, Status: `active`)
- **Contact 3 (Boundary demo):** `Kiran` (`Cousin`, `+91 90000 00003`, Language: `en-IN`, Status: `do_not_contact`)
- **Sample Telugu/English Memory:** `"Amma used to make hot pesarattu on rainy Sunday mornings and tell us childhood stories under the mango tree."`
- **Sample Reconnect Situation:** `"Got busy with work for three weeks and want to check in warmly without making it awkward."`
- **Sample Post-Call Note:** `"Grandma planted a new mango sapling in the backyard and has a routine eye checkup next Friday."`

---

## 3. Three-Minute Demo Script (Uninterrupted Live Journey)

| Time | Screen | Action & Narration Cue |
|---|---|---|
| `0:00–0:30` | Landing `/` | *"We can message anyone instantly, yet meaningful family calls still slip through the cracks—especially across busy weeks and different languages."* |
| `0:30–0:55` | Dashboard `/dashboard` | Show Pulse summary cards (Ready to call, Connected, Garden stage) and Grandma's card. *"BANDHAM is a multilingual AI bridge back to real human conversations—no guilt scores, no AI companionship."* |
| `0:55–1:30` | Memory Bridge `/memories` | Record a `<=30s` Telugu/English memory (or use typed fallback), show `saaras:v4` transcript review/approval checkbox, generate 3 grounded starters (`casual`, `heartfelt`, `curious`) via `sarvam-105b`, and save. |
| `1:30–1:55` | Reconnect `/reconnect` & Voice Studio `/voice-studio` | Generate 3 respectful drafts (note `do_not_contact` boundary offers private unsent reflection), translate English → Telugu with `mayura:v1`, check review box, and play `bulbul:v4-flash` `.wav` audio. |
| `1:55–2:20` | Contact `/people/[id]` & Reminders `/reminders` | Tap `Call Grandma` (`tel:` handoff—never auto-logged), then click **Log completed call**, enter the mango sapling note, click **Extract follow-up**, and approve the reminder. |
| `2:20–2:40` | Garden `/garden` & Settings `/settings` | Show Connection Garden milestone progress (without inactivity penalties) and privacy deletion controls. |
| `2:40–3:00` | Closing | *"The best AI conversation is sometimes the one AI helps two humans have."* |

---

## 4. Vercel Deployment & Final Release Gate Checklist

1. **Rotate keys before public submission:** Regenerate `SARVAM_API_KEY` and Supabase API keys if they were pasted into any chat/log during development.
2. **Push latest code to GitHub:**
   ```powershell
   git status --short   # confirm .env.local is NOT listed
   git add .
   git commit -m "feat(day2-5): complete Memory Bridge, Reconnect, Voice Studio, Continuity, and docs"
   git push origin main
   ```
3. **Deploy on Vercel:**
   - Import `Lokeshllp05/Sarvam-Ai-Hackathon` on [vercel.com/new](https://vercel.com/new).
   - Add Environment Variables in Vercel Project Settings:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `SARVAM_API_KEY`
   - Deploy over HTTPS (required for browser microphone `MediaRecorder`).
4. **Update Supabase Production Auth Redirects:**
   - In Supabase **Authentication → URL Configuration**, set **Site URL** to `https://<your-app>.vercel.app` and add `https://<your-app>.vercel.app/auth/callback` to **Redirect URLs**.
5. **Final Manual Checks on Live Vercel URL:**
   - Sign up with a clean demo account, test microphone `MediaRecorder` over HTTPS, verify mobile viewports (`320px/375px/768px`), capture 5–6 real screenshots, record the 2–3 minute demo video, and submit the official Sarvam Year-End Hackathon form.
