// Pure season-simulation logic. No DOM. Unit-tested in test/sim.test.mjs.
import { rngFromString } from './rng.js';

export const SLOT_WEIGHTS = {
  QB: 0.20, DF: 0.14, COACH: 0.12, OL: 0.12, DB: 0.12, WR: 0.12, RB: 0.10, TE: 0.08,
};

export const SLOTS = ['QB', 'RB', 'WR', 'TE', 'OL', 'DF', 'DB', 'COACH'];

export const ELO_SCALE = 5;

// roster: { QB: player, RB: player, ... } with player.rating
export function composite(roster) {
  let sum = 0;
  for (const slot of SLOTS) sum += SLOT_WEIGHTS[slot] * roster[slot].rating;
  return sum;
}

export function winProb(teamRating, oppRating) {
  return 1 / (1 + Math.pow(10, -(teamRating - oppRating) / ELO_SCALE));
}

// Plausible final score for one game given win prob and rng.
// Winner lands ~20-45, loser scaled down by margin of dominance.
function gameScore(prob, won, rng) {
  const dominance = won ? prob : 1 - prob; // how expected the result was
  const base = 17 + Math.floor(rng() * 21); // 17..37 winner baseline
  const margin = 3 + Math.floor(rng() * 7 + dominance * 14); // 3..23
  const winPts = base + Math.floor(dominance * 8);
  const losePts = Math.max(0, winPts - margin);
  return won ? [winPts, losePts] : [losePts, winPts];
}

// Deterministic: seed derived from sorted roster ids + mode label.
export function simulateSeason(roster, opponents, seedLabel) {
  const ids = SLOTS.map((s) => roster[s].id).sort().join('|');
  const rng = rngFromString(`${ids}::${seedLabel}`);
  const teamRating = composite(roster);
  const games = opponents.map((opp) => {
    const p = winProb(teamRating, opp.rating);
    const won = rng() < p;
    const [us, them] = gameScore(p, won, rng);
    return { week: opp.week, opp, prob: p, won, us, them };
  });
  const wins = games.filter((g) => g.won).length;
  return { teamRating, games, wins, losses: games.length - wins, perfect: wins === games.length };
}

// Probability of going 17-0 with this roster (analytic, for display/balance)
export function perfectProb(teamRating, opponents) {
  return opponents.reduce((acc, opp) => acc * winProb(teamRating, opp.rating), 1);
}
