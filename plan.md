# THE GAUNTLET — all-time 17-0 fantasy football game

## Context

Robbie wants a free, one-click-shareable (iMessage) web game inspired by firstdown.studio's "Build a 17-0 Team", but with **all-time rosters**, a **unique visual identity** (theirs is minimalist black/white with a slot-machine spin), and **realistic player rankings built from real historical NFL data**. He will not respond or pay for anything — fully autonomous build, free stack end-to-end. Added requirement: act as a designer — take screenshots throughout and iterate until visually pleasing.

**The game ("The Gauntlet"):** 8 rounds. Each round reveals a random NFL franchise (current 32 lineages, relocations merged, no repeats). You pick one all-time legend from that franchise to fill one open slot: **QB, RB, WR, TE, OL, DFRONT (DL+LB), DB, COACH**. Then your roster runs *the gauntlet*: a simulated 17-game season against the 17 greatest NFL teams ever ('72 Dolphins, '85 Bears, '07 Patriots…), ordered easiest→hardest. Goal: 17-0. Share = Wordle-style emoji W/L strip + link.

## Key decisions (research-backed)

- **Hosting:** new **public** repo `robbie-png/gauntlet` + GitHub Pages (free; `claude-personal` is private so Pages requires a new public repo). Project dir: `~/Claude/gauntlet` — *outside* `~/Claude/personal` to avoid a nested git repo inside the private claude-personal repo. `gh` CLI is authed with repo scope (verified).
- **Data source:** PFR blocks all non-browser fetches (403 verified); nflverse covers 1999+ only; Kaggle dumps are stale (2017) and need auth. → **Curated franchise source files** (32 JSON files, ~770 legends: 8 slots × ≥3 candidates each), written by fan-out agents, then **verified against Wikipedia infoboxes** (verified fetchable — infoboxes carry career stats, Pro Bowls, All-Pros, HOF, teams/years) by a build-time script.
- **Ratings from honors, not counting stats** — era-neutral by construction and works for OL/defense/coaches:
  `rating = clamp(62 + 3.0×AP1(cap8) + 0.7×ProBowls(cap10) + 4×HOF + 3×MVP/POY(cap2) + 1.5×titles(cap3) + nudge[-2,+2], 60, 99)`
  Coaches: `62 + 6×titles(cap4) + 50×(win%−.500) + 4×HOF`. Raw career stats are real and **display-only** (the flavor on the card).
- **Multi-franchise players** appear under exactly one franchise (where they earned most honors) — prevents duplicates.
- **Sim math:** composite = weighted mean (QB .20, DFRONT .14, COACH .12, OL .12, DB .12, WR .12, RB .10, TE .08). Opponents rated 85–95. Per game: `P(win) = 1/(1+10^(−(R_team−R_opp)/5))`. Dream team (~97.5) → ~34% chance of 17-0; good roster (93) → ~1-3%; mediocre (88) → ~0%. Tune with a Monte Carlo `balance.mjs` harness.
- **Deterministic seeding:** daily-puzzle franchise sequence seeded by date ("Gauntlet #N" — friends compare same 8 franchises) + free-play mode; sim seeded by `hash(roster + puzzle#)` so same roster ⇒ same season (no reroll-spam; results encodable in URL `?p=N&r=<picks>`). cyrb53 + mulberry32, no deps.
- **Visual identity (distinct from theirs):** dark cinematic **NFL Films / vintage trading-card** aesthetic — deep charcoal/navy, gold + cream accents, film-grain texture, condensed athletic display type (free Google Fonts: Bebas Neue / Oswald), franchise reveal as a **card flip** (not slot spin), player cards in team colors with real career stat lines, season plays out as a week-by-week scoreboard ticker building tension toward the hardest games. Mobile-first (375px) — friends open this from iMessage on phones.

## Architecture

```
~/Claude/gauntlet/
├── index.html            # single page, og:* meta with ABSOLUTE urls
├── css/style.css
├── js/main.js            # screen state machine: title → draft → season → share
├── js/draft.js           # franchise reveal, candidate cards, slot logic
├── js/sim.js             # pure seeded logistic sim
├── js/share.js           # emoji grid, navigator.share → clipboard fallback
├── js/rng.js             # cyrb53 + mulberry32
├── data/players.json     # built artifact (committed)
├── data/franchises.json  # 32 lineages: ids, names, colors
├── data/opponents.json   # 17 greatest teams + ratings
├── assets/og-image.png   # 1200×630 share card
└── build/                # not linked from site
    ├── source/*.json     # 32 curated franchise files (the big effort)
    ├── verify.mjs        # Wikipedia infobox verification, ~1 req/s
    ├── build.mjs         # validate ≥3-per-slot invariant, compute ratings → players.json
    └── balance.mjs       # Monte Carlo tuning
```

No framework, no build step for the site itself. Node-only repo.

## Task checklist

1. [x] Scaffold `~/Claude/gauntlet`, git init, create public repo `robbie-png/gauntlet`, copy this plan in as `plan.md` (maintain checkboxes per CLAUDE.md plan workflow)
2. [x] `franchises.json` (32 lineages + team colors) and `opponents.json` (17 greatest teams, rated 85–95, ordered easy→hard)
3. [x] Curate `build/source/*.json` via parallel fan-out agents (one per ~4 franchises): top legends per slot with honors + headline stats
4. [x] `build/verify.mjs` — Wikipedia spot-verification of honors (the rating inputs); fix flagged entries
5. [x] `build/build.mjs` — hard-fail unless every franchise has ≥3 candidates per slot; emit `data/players.json`
6. [x] `js/rng.js` + `js/sim.js` (pure functions) + node unit tests + `balance.mjs`; tune scale/weights/opponent ratings to hit 17-0 targets (optimal ~30-45%, random <0.5%)
7. [x] Draft UI + season-ticker UI + share flow, mobile-first
8. [x] **Design loop:** Playwright (npx, free — verified) iPhone-viewport + desktop screenshots at every UI milestone; review as a designer, iterate until polished; also scripted E2E click-through
9. [x] OG tags + generate `og-image.png` (1200×630, absolute URL); deploy GitHub Pages; verify live URL + `curl` the OG tags
10. [x] Delight extras: streak/localStorage, "Gauntlet #N" daily numbering, share text like `THE GAUNTLET #3 — 14-3 🟩🟩🟩🟥… <link>`
11. [x] Send the finished link to Robbie's own iMessage via Messages/AppleScript (one-click test of the preview card); if that fails, leave the ready-to-paste share text in the final summary

## Failure modes addressed

- **iMessage preview:** absolute `og:image` URL, 1200×630 <1MB; result payload travels in message *text* (emoji grid), preview card stays static.
- **GH Pages subpath:** all asset/fetch paths relative (`./data/…`); add `.nojekyll`.
- **iOS Safari:** `100dvh` with `100vh` fallback; `navigator.share` only from user gesture; clipboard fallback chain; `touch-action: manipulation`.
- **Draft deadlock:** ≥3-candidates-per-slot-per-franchise invariant enforced at build time, so any franchise order can fill any remaining slot.
- **Balance degenerates:** rating clamp 60–99, honor caps, Monte Carlo verification before lock.
- **Hallucinated stats:** ratings depend only on Wikipedia-verified honors; display stats spot-checked in the same pass.

## Verification

- `node --test` on sim/rng; `balance.mjs` distribution targets met
- Playwright E2E: full draft → season → share on iPhone viewport; screenshots reviewed each milestone
- `curl -s <live URL>` returns 200 + correct OG tags; play one full game on the deployed site via Playwright against the live URL
- iMessage send-to-self for real preview rendering
