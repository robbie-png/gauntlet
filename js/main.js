import { rngFromString, seededShuffle } from './rng.js';
import { SLOTS, composite, simulateSeason } from './sim.js';
import { renderRail, revealFranchise, renderCandidates, flatten } from './draft.js';
import { shareText, emojiGrid, doShare } from './share.js';

const EPOCH = new Date(2026, 5, 8); // #1 on June 9, 2026 (local time)
const ROUNDS = 8;

let FRANCHISES, PLAYERS, OPPONENTS;
const state = {
  mode: 'daily', puzzle: 1, freeSeed: 0, seq: [], round: 0,
  roster: {}, picks: [], result: null,
};

const $ = (id) => document.getElementById(id);
const show = (id) => {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  $(id).classList.add('active');
  window.scrollTo(0, 0);
};
const toast = (msg) => {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
};

function puzzleNumber() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(1, Math.round((today - EPOCH) / 86400000));
}

function sequenceFor(label) {
  return seededShuffle(Object.keys(FRANCHISES), rngFromString(label)).slice(0, ROUNDS);
}

function seedLabel() {
  return state.mode === 'daily' ? `puzzle-${state.puzzle}` : `free-${state.freeSeed}`;
}

// ---------- stats ----------
function loadStats() {
  try { return JSON.parse(localStorage.getItem('gauntlet_stats')) ?? {}; } catch { return {}; }
}
function saveStats(result) {
  const s = loadStats();
  s.plays = (s.plays ?? 0) + 1;
  s.perfects = (s.perfects ?? 0) + (result.perfect ? 1 : 0);
  s.bestWins = Math.max(s.bestWins ?? 0, result.wins);
  if (state.mode === 'daily') {
    const today = puzzleNumber();
    if (s.lastDaily === today - 1) s.streak = (s.streak ?? 0) + 1;
    else if (s.lastDaily !== today) s.streak = 1;
    s.lastDaily = today;
  }
  localStorage.setItem('gauntlet_stats', JSON.stringify(s));
  return s;
}

// ---------- draft flow ----------
async function startGame(mode) {
  state.mode = mode;
  state.puzzle = puzzleNumber();
  if (mode === 'free') state.freeSeed = Math.floor(Math.random() * 1679616); // 4 base36 chars
  state.seq = sequenceFor(mode === 'daily' ? `gauntlet-day-${state.puzzle}` : `gauntlet-free-${state.freeSeed}`);
  state.round = 0;
  state.roster = {};
  state.picks = [];
  show('screen-draft');
  nextRound();
}

async function nextRound() {
  if (state.round >= ROUNDS) return showSeasonIntro();
  const fid = state.seq[state.round];
  $('round-ind').textContent = `ROUND ${state.round + 1} OF ${ROUNDS}`;
  renderRail(state.roster);
  $('candidates').innerHTML = '';
  await revealFranchise(fid, FRANCHISES[fid]);
  const open = new Set(SLOTS.filter((s) => !state.roster[s]));
  renderCandidates(PLAYERS[fid], open, (slot, player, flatIndex) => {
    state.roster[slot] = player;
    state.picks.push({ fid, slot, id: player.id, flatIndex });
    state.round++;
    renderRail(state.roster);
    nextRound();
  });
}

// ---------- season ----------
function showSeasonIntro() {
  show('screen-season');
  $('season-ticker').innerHTML = '';
  $('season-intro').style.display = '';
  const c = composite(state.roster);
  $('team-rating').textContent = `TEAM RATING ${c.toFixed(1)}`;
  $('final-roster').innerHTML = SLOTS.map((s) => `
    <div class="fr-row">
      <span class="fr-pos">${s}</span>
      <span class="fr-name">${state.roster[s].name}</span>
      <span class="fr-rating">${state.roster[s].rating}</span>
    </div>`).join('');
  $('composite-line').innerHTML = `YOUR LEGENDS RATE <b>${c.toFixed(1)}</b> · 17 GAMES STAND BETWEEN YOU AND IMMORTALITY`;
}

async function runSeason() {
  $('season-intro').style.display = 'none';
  const result = simulateSeason(state.roster, OPPONENTS, seedLabel());
  state.result = result;
  const ticker = $('season-ticker');
  ticker.innerHTML = '';
  for (let i = 0; i < result.games.length; i++) {
    const g = result.games[i];
    const row = document.createElement('div');
    row.className = 'game-row' + (g.won ? '' : ' loss');
    row.innerHTML = `
      <span class="gr-week">WK ${g.week}</span>
      <div class="gr-opp">
        <div class="gr-team">${g.opp.team}</div>
        <div class="gr-tag">${g.opp.tag}</div>
      </div>
      <span class="gr-score">${g.us}–${g.them}</span>
      <span class="gr-stamp ${g.won ? 'w' : 'l'}">${g.won ? 'W' : 'L'}</span>`;
    ticker.appendChild(row);
    await new Promise((r) => setTimeout(r, 60));
    row.classList.add('shown');
    row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    // tension pacing: late-season and losses linger longer
    const wait = 240 + i * 28 + (g.won ? 0 : 420);
    await new Promise((r) => setTimeout(r, wait));
  }
  await new Promise((r) => setTimeout(r, 900));
  showResult(result, saveStats(result));
}

// ---------- result ----------
function confetti() {
  for (let i = 0; i < 60; i++) {
    const d = document.createElement('div');
    d.className = 'confetti';
    d.style.left = Math.random() * 100 + 'vw';
    d.style.background = ['#e8c14b', '#c9a227', '#f2e9d8', '#4f9e63'][i % 4];
    d.style.animationDelay = Math.random() * 2.5 + 's';
    d.style.animationDuration = 2.6 + Math.random() * 2 + 's';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 6000);
  }
}

function showResult(result, stats, replay = null) {
  state.replayMode = !!replay;
  show('screen-result');
  if (result.perfect && !replay) confetti();
  const stamp = $('result-stamp');
  if (result.perfect) {
    stamp.className = 'result-stamp perfect';
    stamp.textContent = '🏆 PERFECT SEASON';
  } else {
    stamp.className = 'result-stamp fell';
    const firstLoss = result.games.find((g) => !g.won);
    stamp.textContent = `FELL IN WEEK ${firstLoss.week}`;
  }
  $('result-record').textContent = `${result.wins}–${result.losses}`;
  const slayer = result.perfect
    ? 'You beat the ’72 Dolphins, the ’07 Patriots and the ’85 Bears. Immortal.'
    : `The ${result.games.find((g) => !g.won).opp.team} ended it. ${result.wins >= 14 ? 'So close to forever.' : 'History is undefeated.'}`;
  $('result-line').textContent = replay
    ? `Your friend's legends went ${result.wins}–${result.losses}. Think you can do better?`
    : slayer;
  $('result-grid').textContent = emojiGrid(result.games);
  $('btn-share').style.display = replay ? 'none' : '';
  $('btn-again').textContent = replay ? 'TAKE THE CHALLENGE' : 'RUN IT BACK';
  $('result-stats').textContent = replay || !stats ? '' :
    `RUNS ${stats.plays} · BEST ${stats.bestWins}-${17 - stats.bestWins} · PERFECT SEASONS ${stats.perfects}${stats.streak ? ` · STREAK ${stats.streak}🔥` : ''}`;
}

// ---------- replay links (?p=N&r=... or ?s=N&r=...) ----------
function tryReplay() {
  const q = new URLSearchParams(location.search);
  const r = q.get('r');
  if (!r || r.length !== ROUNDS) return false;
  let label, mode, puzzle = 0, freeSeed = 0;
  if (q.get('p')) { mode = 'daily'; puzzle = parseInt(q.get('p'), 10); label = `gauntlet-day-${puzzle}`; }
  else if (q.get('s')) { mode = 'free'; freeSeed = parseInt(q.get('s'), 10); label = `gauntlet-free-${freeSeed}`; }
  else return false;
  try {
    const seq = sequenceFor(label);
    const roster = {};
    for (let i = 0; i < ROUNDS; i++) {
      const flat = flatten(PLAYERS[seq[i]]);
      const p = flat[parseInt(r[i], 36)];
      if (!p || roster[p.slot]) return false;
      roster[p.slot] = p;
    }
    if (SLOTS.some((s) => !roster[s])) return false;
    const result = simulateSeason(roster, OPPONENTS, mode === 'daily' ? `puzzle-${puzzle}` : `free-${freeSeed}`);
    showResult(result, null, true);
    return true;
  } catch {
    return false;
  }
}

// ---------- boot ----------
async function boot() {
  [FRANCHISES, PLAYERS, OPPONENTS] = await Promise.all([
    fetch('./data/franchises.json').then((r) => r.json()),
    fetch('./data/players.json').then((r) => r.json()),
    fetch('./data/opponents.json').then((r) => r.json()),
  ]);
  $('daily-num').textContent = `#${puzzleNumber()}`;
  const s = loadStats();
  if (s.streak && s.lastDaily >= puzzleNumber() - 1) {
    $('title-streak').textContent = `${s.streak}-DAY STREAK 🔥 · ${s.perfects ?? 0} PERFECT SEASONS`;
  }
  $('btn-daily').addEventListener('click', () => startGame('daily'));
  $('btn-free').addEventListener('click', () => startGame('free'));
  $('btn-run').addEventListener('click', runSeason);
  $('btn-share').addEventListener('click', () => doShare(shareText(state, state.result), toast));
  $('btn-again').addEventListener('click', () => {
    const wasReplay = state.replayMode;
    state.replayMode = false;
    history.replaceState(null, '', location.pathname);
    if (wasReplay) startGame('daily');
    else show('screen-title');
  });
  if (tryReplay()) return;
  show('screen-title');
}

boot();
