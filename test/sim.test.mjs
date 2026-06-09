import test from 'node:test';
import assert from 'node:assert/strict';
import { composite, winProb, simulateSeason, perfectProb, SLOTS, SLOT_WEIGHTS } from '../js/sim.js';
import { rngFromString, seededShuffle, mulberry32 } from '../js/rng.js';

const mkRoster = (rating) =>
  Object.fromEntries(SLOTS.map((s, i) => [s, { id: `p${i}`, rating }]));

// mirrors data/opponents.json: 79 -> 91 in 0.75 steps
const opponents = Array.from({ length: 17 }, (_, i) => ({
  week: i + 1, team: `Opp ${i + 1}`, rating: 79 + i * 0.75,
}));

test('slot weights sum to 1', () => {
  const sum = Object.values(SLOT_WEIGHTS).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
});

test('composite of uniform roster equals the rating', () => {
  assert.ok(Math.abs(composite(mkRoster(90)) - 90) < 1e-9);
});

test('winProb is 0.5 at equal ratings and monotonic', () => {
  assert.equal(winProb(90, 90), 0.5);
  assert.ok(winProb(95, 90) > winProb(92, 90));
  assert.ok(winProb(85, 90) < 0.5);
});

test('balance curve: lucky-elite draft converts, average does not', () => {
  const elite = perfectProb(93, opponents); // best-case franchise luck + perfect picks
  assert.ok(elite > 0.2 && elite < 0.45, `93 -> ${elite}`);
  const great = perfectProb(91, opponents);
  assert.ok(great > 0.03 && great < 0.12, `91 -> ${great}`);
  assert.ok(perfectProb(87, opponents) < 0.001, 'mediocre must be hopeless');
});

test('season sim is deterministic for the same roster and seed', () => {
  const r = mkRoster(94);
  const a = simulateSeason(r, opponents, 'puzzle-3');
  const b = simulateSeason(r, opponents, 'puzzle-3');
  assert.deepEqual(a.games.map((g) => g.won), b.games.map((g) => g.won));
  assert.deepEqual(a.games.map((g) => [g.us, g.them]), b.games.map((g) => [g.us, g.them]));
});

test('season sim differs across seeds (almost surely)', () => {
  const r = mkRoster(92);
  const runs = ['s1', 's2', 's3', 's4'].map((s) =>
    simulateSeason(r, opponents, s).games.map((g) => g.won).join('')
  );
  assert.ok(new Set(runs).size > 1);
});

test('roster order does not change the seed (ids are sorted)', () => {
  const r1 = mkRoster(93);
  const a = simulateSeason(r1, opponents, 'x');
  // same players assigned in a different object insertion order
  const r2 = {};
  for (const s of [...SLOTS].reverse()) r2[s] = r1[s];
  const b = simulateSeason(r2, opponents, 'x');
  assert.deepEqual(a.games.map((g) => g.won), b.games.map((g) => g.won));
});

test('scores are plausible: winner > loser, non-negative, sane range', () => {
  const out = simulateSeason(mkRoster(95), opponents, 'scores');
  for (const g of out.games) {
    const [w, l] = g.won ? [g.us, g.them] : [g.them, g.us];
    assert.ok(w > l, `winner must outscore loser, got ${g.us}-${g.them}`);
    assert.ok(l >= 0 && w <= 60);
  }
});

test('seededShuffle deterministic + permutation', () => {
  const arr = Array.from({ length: 32 }, (_, i) => i);
  const a = seededShuffle(arr, mulberry32(7));
  const b = seededShuffle(arr, mulberry32(7));
  assert.deepEqual(a, b);
  assert.deepEqual([...a].sort((x, y) => x - y), arr);
});

test('rngFromString stable across calls', () => {
  assert.equal(rngFromString('abc')(), rngFromString('abc')());
  assert.notEqual(rngFromString('abc')(), rngFromString('abd')());
});
