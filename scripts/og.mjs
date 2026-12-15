// Renders public/og.png (1200x630) and public/apple-touch-icon.png (180x180) with the app's fonts.
// Usage: node scripts/og.mjs   (needs Google Chrome; see scripts/shoot.mjs)
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const font = (pkg, file) =>
  readFileSync(new URL(`../node_modules/@fontsource-variable/${pkg}/files/${file}`, import.meta.url)).toString('base64');
const sans = font('geist', 'geist-latin-wght-normal.woff2');
const mono = font('geist-mono', 'geist-mono-latin-wght-normal.woff2');

const mark = (size) => `
<svg width="${size}" height="${size}" viewBox="0 0 24 24"><rect x="0.75" y="0.75" width="22.5" height="22.5" rx="5.25" fill="#12c6de"/><rect x="4.5" y="5.5" width="9" height="3" rx="1.5" fill="#031418"/><rect x="8" y="10.5" width="11.5" height="3" rx="1.5" fill="#031418"/><rect x="6" y="15.5" width="5.5" height="3" rx="1.5" fill="#031418"/><rect x="14.75" y="3" width="2" height="18" rx="1" fill="#06141a"/></svg>`;

const rows = [
  ['trip-planner', 0, 100, '#748994', 0.5, ''],
  ['llm.generate', 0, 8.8, '#299aff', 1, '1.30 s'],
  ['search_flights', 8.9, 20.3, '#fd255b', 1, 'UPSTREAM_TIMEOUT'],
  ['search_flights', 32.6, 20.3, '#fd255b', 1, 'UPSTREAM_TIMEOUT'],
  ['search_flights', 59.6, 5.5, '#fcf14a', 1, 'attempt 3'],
  ['llm.generate', 65.3, 8.4, '#299aff', 1, '1.24 s'],
  ['hold_seat', 73.8, 3.8, '#90dd93', 1, '560 ms'],
  ['search_hotels', 77.7, 5, '#90dd93', 1, '740 ms'],
];

const css = `
@font-face{font-family:G;src:url(data:font/woff2;base64,${sans}) format('woff2');font-weight:100 900}
@font-face{font-family:GM;src:url(data:font/woff2;base64,${mono}) format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0}
body{background:linear-gradient(160deg,#06141a,#0a1c23);color:#e4f0f2;font-family:G;-webkit-font-smoothing:antialiased}
`;

const og = `<!doctype html><html><head><style>${css}
.wrap{width:1200px;height:630px;display:grid;grid-template-columns:420px 1fr}
.left{padding:64px 40px 56px 64px;display:flex;flex-direction:column}
.brand{display:flex;gap:14px;align-items:center;font-size:24px;font-weight:600;letter-spacing:-.02em}
.brand span{color:#8fabb3}
h1{margin-top:64px;font-size:50px;line-height:1.06;font-weight:650;letter-spacing:-.035em}
p{margin-top:20px;font-size:20px;line-height:1.45;color:#a6bfc5}
.foot{margin-top:auto;font-family:GM;font-size:15px;color:#8fabb3}
.panel{margin:56px 56px 56px 0;border-radius:14px;background:#0d2129;overflow:hidden;position:relative;box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 24px 48px -16px rgba(0,0,0,.7)}
.ruler{height:40px;border-bottom:1px solid #1c3a45;position:relative;margin-left:186px;margin-right:20px}
.tick{position:absolute;bottom:0;width:1px;height:10px;background:#8fabb3}
.tick b{position:absolute;bottom:12px;left:5px;font:500 12px GM;color:#8fabb3}
.row{height:52px;display:flex;align-items:center;border-bottom:1px solid #16303a;padding-left:20px}
.name{width:166px;font:500 15px GM;color:#e4f0f2;white-space:nowrap;overflow:hidden}
.track{position:relative;flex:1;height:100%;margin-right:20px}
.bar{position:absolute;top:19px;height:14px;border-radius:4px;box-shadow:inset 0 1px 0 rgba(255,255,255,.3)}
.hatch{background-image:repeating-linear-gradient(-45deg,transparent 0 3px,rgba(0,0,0,.28) 3px 6px)}
.lab{position:absolute;top:17px;font:500 12px GM;color:#8fabb3;white-space:nowrap}
.ph{position:absolute;top:0;bottom:0;width:2px;background:#12c6de;box-shadow:0 0 10px #12c6de;left:calc(186px + (100% - 206px) * .62)}
</style></head><body><div class="wrap">
<div class="left">
  <div class="brand">${mark(34)}<div>Agent Trace <span>Lab</span></div></div>
  <h1>Debug agent runs like a trace.</h1>
  <p>Play back model turns, MCP tool calls, retries and guardrails. Compare runs. Import your own.</p>
  <div class="foot">demo traces · no live model calls</div>
</div>
<div class="panel">
  <div class="ruler">${[0, 33.8, 67.6].map((x, i) => `<div class="tick" style="left:${x}%"><b>${['0s', '5s', '10s'][i]}</b></div>`).join('')}</div>
  ${rows
    .map(
      ([n, l, w, c, o, lab]) => `<div class="row"><div class="name">${n}</div><div class="track">
      <div class="bar ${c === '#fd255b' ? 'hatch' : ''}" style="left:${l}%;width:${w}%;background-color:${c};opacity:${o}"></div>
      ${lab ? `<div class="lab" style="left:calc(${l + w}% + 8px)">${lab}</div>` : ''}</div></div>`,
    )
    .join('')}
  <div class="ph"></div>
</div></div></body></html>`;

const icon = `<!doctype html><html><head><style>${css} body{background:#06141a;display:grid;place-items:center;width:180px;height:180px}</style></head><body>${mark(150)}</body></html>`;

const dir = mkdtempSync(join(tmpdir(), 'og-'));
writeFileSync(join(dir, 'og.html'), og);
writeFileSync(join(dir, 'icon.html'), icon);
const shoot = new URL('./shoot.mjs', import.meta.url).pathname;
const env = { ...process.env, SCALE: '1' };
execFileSync('node', [shoot, `file://${dir}/og.html`, 'public/og.png', '1200', '630', 'dark'], { stdio: 'inherit', env });
execFileSync('node', [shoot, `file://${dir}/icon.html`, 'public/apple-touch-icon.png', '180', '180', 'dark'], { stdio: 'inherit', env });
