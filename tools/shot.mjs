#!/usr/bin/env node
// Screenshot of the local site at a real mobile or desktop viewport, to a PNG file.
// Headless Edge/Chrome cannot make a window narrower than about 500px, so this drives
// the browser over the DevTools protocol and emulates the viewport instead.
//
// Usage: node tools/shot.mjs --out shot.png [--width 390] [--height 844]
//          [--url http://localhost:8766/] [--scroll "#map"] [--full] [--wait 1500] [--screens 4] [--reduce-motion]
//   --scroll  CSS selector to scroll to the top of the view before the shot
//   --full    the whole page height instead of one screen
//   --reduce-motion  emulate prefers-reduced-motion: reduce (no smooth scroll, no fades), so --scroll
//             and --screens land where they should
// It also prints innerWidth, documentElement.clientWidth and scrollWidth: horizontal overflow is
// scrollWidth > clientWidth, and innerWidth > clientWidth means the layout viewport itself grew
// (a wide element can push all three up together, so checking scrollWidth - innerWidth alone misses it).
// Needs the local server (preview "hamishkan", port 8766; port 8765 is בוסתן הנחל) and Edge or Chrome.

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = { width: 390, height: 844, url: 'http://localhost:8766/', wait: 1500, full: false, scroll: null, out: null, screens: 1, reduceMotion: false };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--full') opt.full = true;
  else if (a === '--reduce-motion') opt.reduceMotion = true;
  else if (a.startsWith('--') && a.slice(2) in opt) opt[a.slice(2)] = args[++i];
  else { console.error(`shot: unknown argument ${a}`); process.exit(1); }
}
if (!opt.out) { console.error('usage: node tools/shot.mjs --out shot.png [--width 390] [--height 844] [--url URL] [--scroll SELECTOR] [--full] [--wait MS] [--screens N] [--reduce-motion]'); process.exit(1); }
const width = Number(opt.width), height = Number(opt.height), wait = Number(opt.wait);

const browsers = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
];
const exe = browsers.find(existsSync);
if (!exe) { console.error('shot: Edge or Chrome not found'); process.exit(1); }

const profile = mkdtempSync(join(tmpdir(), 'shot-'));
setTimeout(() => { console.error('shot: gave up after 60s'); cleanup(); process.exit(1); }, 60000).unref();
const proc = spawn(exe, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
  '--disable-sync', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function cleanup() { try { proc.kill(); } catch {} setTimeout(() => { try { rmSync(profile, { recursive: true, force: true }); } catch {} }, 500); }

try {
  let port = null;
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(100);
    const f = join(profile, 'DevToolsActivePort');
    if (existsSync(f)) port = readFileSync(f, 'utf8').split('\n')[0].trim() || null;
  }
  if (!port) throw new Error('browser did not open a DevTools port');
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = new Map(); const waiters = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.j(new Error(m.error.message)) : p.r(m.result); }
    else if (m.method) waiters.filter((w) => w.method === m.method).forEach((w) => w.r(m.params));
  };
  const send = (method, params = {}) => new Promise((r, j) => { const n = ++id; pending.set(n, { r, j }); ws.send(JSON.stringify({ id: n, method, params })); });
  const once = (method) => new Promise((r) => waiters.push({ method, r }));

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 });
  if (width < 768) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  if (opt.reduceMotion) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const loaded = once('Page.loadEventFired');
  await send('Page.navigate', { url: opt.url });
  await Promise.race([loaded, sleep(20000)]);
  await sleep(wait);
  if (opt.scroll) {
    const sel = JSON.stringify(opt.scroll);
    const r = await send('Runtime.evaluate', { expression: `(()=>{const e=document.querySelector(${sel});if(!e)return false;window.scrollTo(0,e.getBoundingClientRect().top+scrollY);return true})()`, returnByValue: true });
    if (!r.result.value) throw new Error(`no element matches ${opt.scroll}`);
    await sleep(600);
  }
  const out = resolve(opt.out);
  mkdirSync(dirname(out), { recursive: true });
  const widths = (await send('Runtime.evaluate', { expression: 'JSON.stringify({inner: innerWidth, client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth})', returnByValue: true })).result.value;
  const screens = Number(opt.screens) || 1;
  if (opt.full) {
    const m = await send('Page.getLayoutMetrics');
    const h = Math.ceil(m.cssContentSize.height);
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: h, scale: 1 } });
    writeFileSync(out, Buffer.from(shot.data, 'base64'));
    console.log(`wrote ${out} at ${width}x${h} (full page)`);
  } else {
    // --screens N: N consecutive screens from the current scroll position, out-1.png, out-2.png ...
    for (let i = 0; i < screens; i++) {
      if (i) { await send('Runtime.evaluate', { expression: `window.scrollBy(0, ${Math.round(height * 0.92)})` }); await sleep(700); }
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      const file = screens > 1 ? out.replace(/(\.png)?$/i, `-${i + 1}.png`) : out;
      writeFileSync(file, Buffer.from(shot.data, 'base64'));
      console.log(`wrote ${file} at ${width}x${height}`);
    }
  }
  const w = JSON.parse(widths);
  const ok = w.inner === width && w.client === width && w.scroll === width;
  console.log(`widths: viewport ${width}, innerWidth ${w.inner}, clientWidth ${w.client}, scrollWidth ${w.scroll}` +
    (ok ? ' (no horizontal overflow)' : `  ✗ horizontal overflow ${Math.max(w.scroll, w.inner) - width}px`));
  if (!ok) process.exitCode = 2;
  ws.close();
} catch (e) {
  console.error(`shot: ${e.message}`);
  process.exitCode = 1;
} finally {
  cleanup();
}
