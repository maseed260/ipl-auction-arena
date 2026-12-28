# T20 Auction Arena

A colorful, rule-based multiplayer IPL-style cricket auction game built with **Next.js (App Router)**, **TypeScript**, **Vanilla CSS**, and **Supabase Realtime**.

## Features
- **Real-time Multiplayer Rooms** — Share a 6-letter room code or link (`?room=CODE`). Works solo vs. 3 smart bots out of the box when Supabase env vars aren't set.
- **Anti-Ruin Guardrail Rules**
  - Dynamic Max Bid formula (always reserves purse for remaining mandatory slots)
  - Marquee / Premium player cap (default max 2 per team)
  - Overseas player cap (default max 4 per squad)
  - Optional per-player price cap (stops purse dumps)
  - Mandatory role minimums (`BAT`, `BOWL`, `AR`, `WK`) with automatic slot protection
  - Smart bid increments (`+₹0.2 Cr` / `+₹0.5 Cr` / `+₹1.0 Cr`)
  - Customizable countdown timer (`5s` / `8s` / `10s`) driven by server timestamps + atomic Postgres RPCs (`place_bid`, `finalize_current_player`)
  - RTM (Right to Match) card & accelerated unsold round
- **135-Player Curated Database** — Organized into 6 sets (Marquee Stars, Capped Batters, Pace & Spin, All-Rounders, Wicketkeepers, Uncapped Gems) with real career stats and optional `imageUrl` support (auto-fallback to team-colored jersey cards).
- **Hidden Scoreboard & Final Reveal** — Team ratings, market values, steals, and rankings stay locked until the final hammer drops. Post-auction two-stage evaluation scores every team out of 100 and hands out awards (**Champion**, **Biggest Steal**, **Bidding War King**, **Smartest Purse**).
- **Broadcast UI & Celebrations** — Vibrant stadium backdrop, frosted-white cards, countdown ring, live emoji reactions, canvas fireworks, and role-specific `SOLD!` animations.

## Deploy on Vercel + Supabase
1. **Supabase**: Open the SQL Editor in your Supabase project and run [`supabase/schema.sql`](./supabase/schema.sql).
2. **Vercel**: Import this repository in Vercel and add the environment variables from [`.env.example`](./.env.example):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Deploy and share the room link with friends!

## Local Development
```bash
cp .env.example .env.local
# Fill in your Supabase credentials (optional for Solo vs Bots mode)
npm install
npm run dev
```
