// Renders assets/og-image.png (1200x630) for iMessage/social link previews.
import { chromium } from 'playwright';

const html = `<!doctype html><html><head>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Barlow+Condensed:wght@600&display=swap" rel="stylesheet">
<style>
  body { margin:0; width:1200px; height:630px; background:#101418; overflow:hidden;
    display:flex; align-items:center; justify-content:center; position:relative; font-family:'Bebas Neue'; }
  body::before { content:''; position:absolute; inset:0;
    background: radial-gradient(90% 70% at 50% -10%, rgba(201,162,39,.22), transparent 60%),
                radial-gradient(70% 50% at 50% 115%, rgba(20,40,60,.6), transparent 70%); }
  .wrap { text-align:center; position:relative; }
  .kicker { font-family:'Barlow Condensed'; font-weight:600; font-size:26px; letter-spacing:12px; color:#c9a227; margin-bottom:10px; }
  h1 { margin:0; font-size:190px; line-height:.88; letter-spacing:8px;
    background:linear-gradient(180deg,#fff8e7 20%,#e8c14b 55%,#8a6d14 100%);
    -webkit-background-clip:text; color:transparent;
    filter:drop-shadow(0 6px 24px rgba(201,162,39,.3)); }
  .rule { width:260px; height:4px; margin:26px auto;
    background:linear-gradient(90deg,transparent,#c9a227,transparent); }
  .sub { font-family:'Barlow Condensed'; font-weight:600; font-size:30px; letter-spacing:5px; color:#8d97a1; }
  .sub b { color:#f2e9d8; }
  .grid { font-size:34px; letter-spacing:6px; margin-top:18px; }
</style></head><body>
<div class="wrap">
  <div class="kicker">DRAFT LEGENDS · SURVIVE HISTORY</div>
  <h1>THE GAUNTLET</h1>
  <div class="rule"></div>
  <div class="sub">DRAFT <b>8 ALL-TIME LEGENDS</b> · BEAT THE <b>17 GREATEST TEAMS EVER</b></div>
  <div class="grid">🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟥</div>
</div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.waitForTimeout(600); // fonts
await page.screenshot({ path: new URL('../assets/og-image.png', import.meta.url).pathname });
await browser.close();
console.log('og-image.png written');
