// Draft-screen rendering: franchise reveal card, roster rail, candidate accordion.
import { SLOTS } from './sim.js';

const SLOT_LABELS = {
  QB: 'Quarterback', RB: 'Running Back', WR: 'Wide Receiver', TE: 'Tight End',
  OL: 'Offensive Line', DF: 'Defensive Front', DB: 'Defensive Back', COACH: 'Head Coach',
};

export function renderRail(roster) {
  const rail = document.getElementById('roster-rail');
  rail.innerHTML = '';
  for (const slot of SLOTS) {
    const div = document.createElement('div');
    const p = roster[slot];
    div.className = 'rail-slot' + (p ? ' filled' : '');
    div.innerHTML = p
      ? `<span class="rs-num">${p.rating}</span><span class="rs-pos">${slot}</span>`
      : `<span class="rs-pos">${slot}</span>`;
    rail.appendChild(div);
  }
}

export function revealFranchise(fid, fr) {
  const card = document.getElementById('franchise-card');
  card.classList.remove('revealed');
  return new Promise((resolve) => {
    setTimeout(() => {
      document.getElementById('fc-city').textContent = fr.city.toUpperCase();
      document.getElementById('fc-name').textContent = fr.name.toUpperCase();
      document.getElementById('fc-lineage').textContent = fr.lineage;
      const front = card.querySelector('.fc-front');
      front.style.background = `linear-gradient(135deg, ${fr.c1} 0%, ${shade(fr.c1, -28)} 100%)`;
      front.style.color = pickText(fr.c1);
      card.querySelector('.fc-city').style.color = fr.c2;
      setTimeout(() => {
        card.classList.add('revealed');
        resolve();
      }, 120);
    }, 350);
  });
}

// flatIndex = position in the franchise's full candidate list (SLOTS order),
// used to encode picks compactly in share URLs.
export function flatten(franchisePlayers) {
  const out = [];
  for (const slot of SLOTS) for (const p of franchisePlayers[slot]) out.push({ ...p, slot });
  return out;
}

export function renderCandidates(franchisePlayers, openSlots, onPick) {
  const wrap = document.getElementById('candidates');
  wrap.innerHTML = '';
  const flat = flatten(franchisePlayers);
  const confirm = document.getElementById('draft-confirm');
  confirm.classList.remove('show');
  let selected = null;
  confirm.onclick = () => {
    if (!selected) return;
    confirm.classList.remove('show');
    onPick(selected.slot, selected.player, selected.flatIndex);
  };

  // open the strongest available slot by default
  let bestSlot = null;
  let bestRating = -1;
  for (const slot of openSlots) {
    const top = franchisePlayers[slot][0];
    if (top.rating > bestRating) { bestRating = top.rating; bestSlot = slot; }
  }

  for (const slot of SLOTS) {
    if (!openSlots.has(slot)) continue;
    const cands = franchisePlayers[slot];
    const group = document.createElement('div');
    group.className = 'slot-group' + (slot === bestSlot ? ' open' : '');

    const head = document.createElement('button');
    head.className = 'slot-head';
    head.innerHTML = `<span class="sh-name">${SLOT_LABELS[slot]}</span>
      <span class="sh-best">BEST <b>${cands[0].rating}</b> · ${cands[0].name}</span>`;
    head.addEventListener('click', () => {
      const was = group.classList.contains('open');
      wrap.querySelectorAll('.slot-group').forEach((g) => g.classList.remove('open'));
      if (!was) group.classList.add('open');
    });
    group.appendChild(head);

    const body = document.createElement('div');
    body.className = 'slot-body';
    for (const p of cands) {
      const flatIndex = flat.findIndex((f) => f.id === p.id);
      const btn = document.createElement('button');
      btn.className = 'player-card';
      btn.innerHTML = `
        <div class="pc-rating${p.rating >= 95 ? ' elite' : ''}">${p.rating}</div>
        <div class="pc-main">
          <div class="pc-name">${p.name}<span class="pc-years">${p.years ?? ''}</span></div>
          <div class="pc-stats">${(p.stats ?? []).slice(0, 2).join(' · ')}</div>
          <div class="pc-chips">${chips(p)}</div>
        </div>`;
      btn.addEventListener('click', () => {
        wrap.querySelectorAll('.player-card.selected').forEach((c) => c.classList.remove('selected'));
        btn.classList.add('selected');
        selected = { slot, player: p, flatIndex };
        confirm.innerHTML = `DRAFT <b>${p.name.toUpperCase()}</b> · ${slot}`;
        confirm.classList.add('show');
      });
      body.appendChild(btn);
    }
    group.appendChild(body);
    wrap.appendChild(group);
  }
}

function chips(p) {
  const c = [];
  if (p.hof) c.push('<span class="chip hof">HOF</span>');
  if (p.ap1) c.push(`<span class="chip">${p.ap1}× ALL-PRO</span>`);
  if (p.proBowls) c.push(`<span class="chip">${p.proBowls}× PRO BOWL</span>`);
  if (p.mvps) c.push(`<span class="chip">${p.mvps}× MVP/POY</span>`);
  if (p.titles) c.push(`<span class="chip">${p.titles}× CHAMP</span>`);
  return c.join('');
}

function shade(hex, pct) {
  const n = parseInt(hex.slice(1), 16);
  const f = (x) => Math.max(0, Math.min(255, Math.round(x * (1 + pct / 100))));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function pickText(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 150 ? '#101418' : '#f2e9d8';
}
