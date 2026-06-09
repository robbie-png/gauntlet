// Monte Carlo balance harness. Targets:
//   optimal draft  -> 17-0 chance ~30-45%
//   greedy draft   -> noticeably lower
//   random draft   -> < 0.5%
// Run after build.mjs: node build/balance.mjs
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { composite, perfectProb, SLOTS } from '../js/sim.js';
import { seededShuffle, mulberry32 } from '../js/rng.js';

const ROOT = new URL('..', import.meta.url).pathname;
const players = JSON.parse(await readFile(path.join(ROOT, 'data', 'players.json'), 'utf8'));
const opponents = JSON.parse(await readFile(path.join(ROOT, 'data', 'opponents.json'), 'utf8'));
const franchiseIds = Object.keys(players);

const N = 20000;
const rng = mulberry32(42);

// strategy(franchise sequence) -> roster
function draft(seq, pickFn) {
  const roster = {};
  const open = new Set(SLOTS);
  for (const fid of seq) {
    const { slot, player } = pickFn(players[fid], open, roster);
    roster[slot] = player;
    open.delete(slot);
  }
  return roster;
}

// random: random open slot, random candidate
const randomPick = (fr, open) => {
  const slots = [...open];
  const slot = slots[Math.floor(rng() * slots.length)];
  const cands = fr[slot];
  return { slot, player: cands[Math.floor(rng() * cands.length)] };
};

// greedy: best (rating - slot's franchise-average) marginal pick available
const greedyPick = (fr, open) => {
  let best = null;
  for (const slot of open) {
    const player = fr[slot][0]; // candidates pre-sorted by rating desc
    if (!best || player.rating > best.player.rating) best = { slot, player };
  }
  return best;
};

function run(label, pickFn) {
  let sumComposite = 0;
  let sumPerfect = 0;
  let count170 = 0;
  const compsByBucket = {};
  for (let i = 0; i < N; i++) {
    const seq = seededShuffle(franchiseIds, rng).slice(0, 8);
    const roster = draft(seq, pickFn);
    const c = composite(roster);
    const pp = perfectProb(c, opponents);
    sumComposite += c;
    sumPerfect += pp;
    if (rng() < pp) count170++;
    const b = Math.floor(c);
    compsByBucket[b] = (compsByBucket[b] ?? 0) + 1;
  }
  console.log(
    `${label.padEnd(8)} composite avg ${(sumComposite / N).toFixed(2)}  ` +
    `P(17-0) avg ${(100 * sumPerfect / N).toFixed(2)}%  empirical 17-0 ${(100 * count170 / N).toFixed(2)}%`
  );
  return { avgComposite: sumComposite / N, avgPerfect: sumPerfect / N };
}

console.log(`franchises: ${franchiseIds.length}, opponents mean rating ${(opponents.reduce((a, o) => a + o.rating, 0) / opponents.length).toFixed(1)}\n`);

// ceiling: absolute best roster ignoring draft constraints (8 distinct franchises, best at each slot)
{
  const roster = {};
  for (const slot of SLOTS) {
    let best = null;
    for (const fid of franchiseIds) {
      const p = players[fid][slot][0];
      if (!best || p.rating > best.rating) best = p;
    }
    roster[slot] = best;
  }
  const c = composite(roster);
  console.log(`CEILING  composite ${c.toFixed(2)}  P(17-0) ${(100 * perfectProb(c, opponents)).toFixed(1)}%  (${SLOTS.map((s) => roster[s].name).join(', ')})`);
}

run('random', randomPick);
run('greedy', greedyPick);
