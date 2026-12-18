// Screenshot helper for the README (no dependencies; needs Node 22+ and Google Chrome).
// Usage: node scripts/shoot.mjs <url> <out.png> [width=1440] [height=900] [dark|light] [full]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url, out, w = '1440', h = '900', scheme = 'dark', full = ''] = process.argv.slice(2);
if (!url || !out) {
  console.error('usage: node scripts/shoot.mjs <url> <out.png> [width] [height] [dark|light] [full]');
  process.exit(1);
}
const width = Number(w);
const height = Number(h);
const chrome =
  process.env.CHROME_PATH ??
  (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), 'shoot-'));
const proc = spawn(chrome, [
  '--headless=new',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  '--hide-scrollbars',
  '--no-first-run',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      /* not up yet */
    }
    await sleep(200);
  }
  throw new Error('Chrome did not start');
}

const ws = new WebSocket(await target());
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
    ws.send(JSON.stringify({ id: n, method, params }));
  });

const mobile = width < 768;
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: Number(process.env.SCALE ?? 2), mobile });
// Phones and tablets are touch screens: no hover, coarse pointer
if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Emulation.setEmulatedMedia', {
  features: [
    { name: 'prefers-color-scheme', value: scheme },
    { name: 'prefers-reduced-motion', value: 'reduce' },
  ],
});
await send('Page.enable');
// The app opens dark unless a theme was saved, so save the one asked for
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `try { localStorage.setItem('agent-trace-lab:theme', ${JSON.stringify(scheme)}); } catch {}`,
});
await send('Page.navigate', { url });
await sleep(2500);
// Optional: PRESS="g,?" sends those keys to the page before capturing (e.g. graph view, dialogs).
for (const key of (process.env.PRESS ?? '').split(',').filter(Boolean)) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, text: key.length === 1 ? key : undefined });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key });
  await sleep(400);
}
let clip;
if (full) {
  const { cssContentSize } = await send('Page.getLayoutMetrics');
  clip = { x: 0, y: 0, width, height: Math.ceil(cssContentSize.height), scale: 1 };
}
const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: Boolean(full), clip });
writeFileSync(out, Buffer.from(data, 'base64'));
ws.close();
proc.kill();
await sleep(300);
rmSync(profile, { recursive: true, force: true });
console.log(`saved ${out} (${width}x${height} ${scheme}${full ? ', full page' : ''})`);
process.exit(0);
