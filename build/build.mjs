// Build data/players.json from build/source/*.json.
// Validates the draft-deadlock invariant (>=3 candidates per slot per franchise),
// duplicate ids across franchises, and computes ratings from verified honors.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const SRC = path.join(ROOT, 'build', 'source');
const SLOTS = ['QB', 'RB', 'WR', 'TE', 'OL', 'DF', 'DB', 'COACH'];

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export function ratePlayer(p) {
  if (p.slot === 'COACH') {
    const r =
      62 +
      6 * Math.min(p.titles ?? 0, 4) +
      50 * ((p.winPct ?? 0.5) - 0.5) +
      4 * (p.hof ? 1 : 0) +
      (p.nudge ?? 0);
    return clamp(Math.round(r), 60, 99);
  }
  const r =
    62 +
    3.0 * Math.min(p.ap1 ?? 0, 8) +
    0.7 * Math.min(p.proBowls ?? 0, 10) +
    4 * (p.hof ? 1 : 0) +
    3 * Math.min(p.mvps ?? 0, 2) +
    1.5 * Math.min(p.titles ?? 0, 3) +
    (p.nudge ?? 0);
  return clamp(Math.round(r), 60, 99);
}

async function main() {
  const franchises = JSON.parse(await readFile(path.join(ROOT, 'data', 'franchises.json'), 'utf8'));
  const files = (await readdir(SRC)).filter((f) => f.endsWith('.json')).sort();
  const errors = [];
  const warnings = [];
  const out = {};
  const seenIds = new Map();

  const expected = Object.keys(franchises).sort();
  const got = files.map((f) => f.replace('.json', '')).sort();
  for (const id of expected) if (!got.includes(id)) errors.push(`missing source file: ${id}.json`);

  for (const file of files) {
    const fid = file.replace('.json', '');
    let doc;
    try {
      doc = JSON.parse(await readFile(path.join(SRC, file), 'utf8'));
    } catch (e) {
      errors.push(`${file}: invalid JSON — ${e.message}`);
      continue;
    }
    if (doc.franchise !== fid) errors.push(`${file}: franchise field "${doc.franchise}" != filename`);
    const bySlot = Object.fromEntries(SLOTS.map((s) => [s, []]));
    for (const p of doc.players ?? []) {
      if (!SLOTS.includes(p.slot)) { errors.push(`${file}: ${p.id} bad slot "${p.slot}"`); continue; }
      if (!p.id || !p.name) { errors.push(`${file}: player missing id/name`); continue; }
      if (seenIds.has(p.id)) errors.push(`duplicate id "${p.id}" in ${file} and ${seenIds.get(p.id)}`);
      seenIds.set(p.id, file);
      if (p.verified === false) warnings.push(`${file}: ${p.id} unverified`);
      const rating = ratePlayer(p);
      bySlot[p.slot].push({
        id: p.id, name: p.name, slot: p.slot, years: p.years,
        rating, hof: !!p.hof, ap1: p.ap1 ?? 0, proBowls: p.proBowls ?? 0,
        mvps: p.mvps ?? 0, titles: p.titles ?? 0,
        stats: p.stats ?? [], blurb: p.blurb ?? '',
      });
    }
    for (const s of SLOTS) {
      if (bySlot[s].length < 3) errors.push(`${file}: slot ${s} has ${bySlot[s].length} candidates (<3) — draft can deadlock`);
      bySlot[s].sort((a, b) => b.rating - a.rating);
    }
    out[fid] = bySlot;
  }

  if (warnings.length) console.warn(`WARNINGS (${warnings.length}):\n  ` + warnings.join('\n  '));
  if (errors.length) {
    console.error(`BUILD FAILED (${errors.length} errors):\n  ` + errors.join('\n  '));
    process.exit(1);
  }

  await writeFile(path.join(ROOT, 'data', 'players.json'), JSON.stringify(out));
  const total = Object.values(out).flatMap((f) => Object.values(f)).flat().length;
  const ratings = Object.values(out).flatMap((f) => Object.values(f)).flat().map((p) => p.rating);
  console.log(`OK: ${Object.keys(out).length} franchises, ${total} players -> data/players.json`);
  console.log(`ratings: min ${Math.min(...ratings)}, max ${Math.max(...ratings)}, mean ${(ratings.reduce((a, b) => a + b) / ratings.length).toFixed(1)}`);
}

main();
