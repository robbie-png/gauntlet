# THE GAUNTLET

Draft 8 all-time NFL legends from random franchises, then survive the 17 greatest teams in history. Go 17-0 or go home.

**Play:** https://robbie-png.github.io/gauntlet/

- Pure static site (no framework, no backend). Deployed on GitHub Pages.
- Player ratings are computed from real, Wikipedia-verified career honors (All-Pro selections, Pro Bowls, HOF, MVPs, championships) — see `build/build.mjs`.
- Daily puzzle: everyone gets the same 8 franchises each day. Seasons are deterministic per roster — no reroll spam.

## Dev

```
node build/build.mjs     # build data/players.json from build/source/
node build/balance.mjs   # Monte Carlo game-balance check
node test/sim.test.mjs   # engine tests
node tools/shoot.mjs     # Playwright E2E + screenshots
```
