// Design-loop harness: serves the site, plays a full game on an iPhone-size
// viewport, and screenshots every screen into screenshots/.
// Usage: node tools/shoot.mjs [--desktop] [--url http://...]
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const desktop = process.argv.includes('--desktop');
const urlArg = process.argv.indexOf('--url');
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };

let base;
let server;
if (urlArg > -1) {
  base = process.argv[urlArg + 1];
} else {
  server = createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    const file = join(ROOT, path === '/' ? 'index.html' : path);
    try {
      const data = await readFile(file);
      res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404).end('nope');
    }
  }).listen(4173);
  base = 'http://localhost:4173/';
}

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: desktop ? { width: 1280, height: 900 } : { width: 390, height: 844 },
  deviceScaleFactor: 2,
});
const tag = desktop ? 'desktop' : 'iphone';
const shot = (name) => page.screenshot({ path: `${ROOT}screenshots/${tag}-${name}.png` });
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE ERROR:', m.text()); });
page.on('pageerror', (e) => console.log('PAGE ERROR:', e.message));

await page.goto(base, { waitUntil: 'networkidle' });
await shot('1-title');

await page.click('#btn-daily');
await page.waitForSelector('.slot-group', { timeout: 5000 });
await page.waitForTimeout(1200); // card flip settles
await shot('2-draft-r1');

// play 8 rounds: expand first group if needed, pick top candidate
for (let r = 0; r < 8; r++) {
  const open = page.locator('.slot-group.open .player-card').first();
  await open.waitFor({ timeout: 5000 });
  await open.click();
  if (r === 3) { await page.waitForTimeout(350); await shot('3-draft-mid'); }
  await page.click('#draft-confirm');
  await page.waitForTimeout(950);
}

await page.waitForSelector('#btn-run', { state: 'visible' });
await shot('4-season-intro');
await page.click('#btn-run');
await page.waitForTimeout(3500);
await shot('5-season-ticker');
await page.waitForSelector('#screen-result.active', { timeout: 30000 });
await page.waitForTimeout(400);
await shot('6-result');

const share = await page.evaluate(() => {
  const grid = document.getElementById('result-grid').textContent;
  const rec = document.getElementById('result-record').textContent;
  return rec + ' ' + grid;
});
console.log('RESULT:', share);
console.log(`screenshots/ updated (${tag})`);

await browser.close();
server?.close();
