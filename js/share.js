// Share text + emoji grid. navigator.share -> clipboard -> legacy fallback.

export function emojiGrid(games) {
  return games.map((g) => (g.won ? '🟩' : '🟥')).join('');
}

export function shareText(state, result) {
  const title = state.mode === 'daily' ? `THE GAUNTLET #${state.puzzle}` : 'THE GAUNTLET';
  const record = `${result.wins}-${result.losses}`;
  const flair = result.perfect ? ' · PERFECT SEASON 🏆' : '';
  const url = shareUrl(state);
  return `${title} — ${record}${flair}\n${emojiGrid(result.games)}\n${url}`;
}

export function shareUrl(state) {
  const base = `${location.origin}${location.pathname}`;
  const r = state.picks.map((p) => p.flatIndex.toString(36)).join('');
  const key = state.mode === 'daily' ? `p=${state.puzzle}` : `s=${state.freeSeed}`;
  return `${base}?${key}&r=${r}`;
}

export async function doShare(text, toast) {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return; // user closed the sheet
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied — paste it in iMessage');
    return;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    toast('Copied — paste it in iMessage');
  }
}
