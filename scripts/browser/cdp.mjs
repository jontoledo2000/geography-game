// Minimal Chrome DevTools Protocol driver (Node 24 global WebSocket, no dependencies).
// Browser: $BROWSER_PATH, or Edge / Chrome at their default Windows locations.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BROWSER =
  process.env.BROWSER_PATH ??
  [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ].find((p) => existsSync(p));

export async function launch({ port = 9333, headless = true } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'edge-cdp-'));
  const args = [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    'about:blank',
  ];
  if (headless) args.unshift('--headless=new');
  if (!BROWSER) throw new Error('No Chromium browser found: set BROWSER_PATH');
  const proc = spawn(BROWSER, args, { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 50; i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      if (targets.some((t) => t.type === 'page')) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    } else if (msg.method) listeners.forEach((l) => l(msg));
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const i = ++id;
      pending.set(i, { resolve, reject });
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  const close = () => {
    try {
      ws.close();
    } catch {}
    proc.kill();
  };
  return { send, evaluate, close, on: (fn) => listeners.push(fn) };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * S6: a fresh profile opens on the welcome screen and Hoy replaces the old home. To reach the
 * mode list (and the explorer) like before, store a minimal progress document, reload and go
 * Hoy → "Jugar libre". The stored answer is about a non-country entity, so no map tint changes.
 */
export async function openPlay(b, base) {
  await b.send('Page.navigate', { url: base });
  await sleep(800);
  await b.evaluate(`localStorage.setItem('geo-app:progress', JSON.stringify({ schema: 1, sessions: [
    { i: 'browsercheck01', t: Date.now(), z: new Date().getTimezoneOffset(), m: 'locate',
      g: 'europe-extended', s: '1', v: 1, x: 'free', o: 'play', a: [['test:browsercheck', 0, 0]] }] }))`);
  await b.send('Page.reload');
  // Aprender appears once the map dataset has loaded; Arcade is its tab (wait up to 15 s).
  const find = `[...document.querySelectorAll('nav.tabs button')].find((el) => el.innerText.trim() === 'Arcade')`;
  for (let i = 0; i < 75 && !(await b.evaluate(`!!${find}`)); i++) await sleep(200);
  await b.evaluate(`${find}.click()`);
  await sleep(500);
}
