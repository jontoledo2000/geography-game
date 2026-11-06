// Browser checks of the Locate Countries flow on the built app (see README.md): no hint markers,
// scoring, discarded answers, territories, reveal + Continue, single auto-advance, restart and
// abandon cancelling the timer, results review, invalid seeds, and taps through the feedback strip.
//
//   npm run build && npm run preview   (other terminal)
//   node scripts/browser/locate.mjs [outDir] [url]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { launch, sleep } from './cdp.mjs';

const [outDir = 'scripts/browser/out', base = 'http://localhost:4173/'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const d = read('../../src/data/europe.json');
const names = read('../../src/data/names.es.json').names;
const idByName = Object.fromEntries(Object.entries(names).map(([id, n]) => [n, id]));
const get = (id) => d.countries.find((c) => c.id === id);
const GAME_URL = `${base}?mode=locate&set=europe-extended&seed=1x9k2q`;
const MARKER_SPAN = 1500 / d.projection.kmPerUnit;

const b = await launch({ port: 9360 });
const results = [];
const check = (name, ok, info = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${name} ${info}`);
const errors = [];
await b.send('Runtime.enable');
b.on((m) => {
  if (m.method === 'Runtime.exceptionThrown')
    errors.push(String(m.params.exceptionDetails.exception?.description));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    errors.push(JSON.stringify(m.params.args));
});

const js = (expr) => b.evaluate(expr);
const text = (sel) => js(`document.querySelector('${sel}')?.innerText ?? null`);
const shot = async (name) => {
  const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${outDir}/locate-${name}.png`, Buffer.from(data, 'base64'));
};
/** Camera in page coordinates (map transform + svg offset). */
const camera = async () => {
  const [t, left, top] = await js(`(() => {
    const svg = document.querySelector('.map__svg'); const r = svg.getBoundingClientRect();
    return [svg.querySelector('g').getAttribute('transform'), r.left, r.top]; })()`);
  const [k, , , , x, y] = t
    .match(/matrix\(([^)]+)\)/)[1]
    .split(/[ ,]+/)
    .map(Number);
  return { k, x: x + left, y: y + top };
};
const mapSide = () =>
  js(`(() => { const r = document.querySelector('.map__svg').getBoundingClientRect();
    return Math.min(r.width, r.height); })()`);
const click = async (x, y) => {
  for (const type of ['mousePressed', 'mouseReleased']) {
    await b.send('Input.dispatchMouseEvent', {
      type,
      x,
      y,
      button: 'left',
      buttons: type === 'mousePressed' ? 1 : 0,
      clickCount: 1,
    });
  }
  await sleep(150);
};
const clickButton = (label) =>
  js(
    `[...document.querySelectorAll('button')].find((el) => el.innerText.trim() === ${JSON.stringify(label)} || el.getAttribute('aria-label') === ${JSON.stringify(label)})?.click()`,
  );
const question = async () => idByName[await text('.game__country')];
const progress = async () => Number((await text('.game__stats'))?.match(/(\d+)\//)?.[1]);
const score = async () => Number((await text('.game__score'))?.match(/\d+/)?.[0]);
const attempts = () => js(`document.querySelectorAll('.game__dot--on').length`);
const feedback = () => text('.game__feedback');

/** Fit Europe, then wheel-zoom over a small country until markers appear (like a player). */
const frame = async (id) => {
  await clickButton('Encuadrar Europa');
  await sleep(450);
  const [x0, y0, x1, y1] = get(id).bbox;
  if (Math.max(x1 - x0, y1 - y0) * (await camera()).k >= 12) return;
  const side = await mapSide();
  for (let n = 0; n < 30; n++) {
    const c = await camera();
    if (side / c.k <= MARKER_SPAN * 0.9) break;
    const [px, py] = get(id).labelPoint;
    await b.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x: px * c.k + c.x,
      y: py * c.k + c.y,
      deltaX: 0,
      deltaY: -120,
    });
    await sleep(40);
  }
  await sleep(200);
};
/** Tap 2 px off a country's label point (a finger never hits the exact point). */
const tap = async (id) => {
  const c = await camera();
  const [px, py] = get(id).labelPoint;
  await click(px * c.k + c.x + 2, py * c.k + c.y);
};
const startGame = async (url = GAME_URL) => {
  await b.send('Page.navigate', { url });
  await sleep(1500);
  await clickButton('Empezar');
  await sleep(1200);
};
const otherThan = (id, pool) => pool.find((x) => x !== id);

// ---------- Desktop ----------
await b.send('Emulation.setDeviceMetricsOverride', {
  width: 1280,
  height: 800,
  deviceScaleFactor: 1,
  mobile: false,
});
await startGame();
check(
  'no small-country markers at the initial view',
  (await js(`document.querySelectorAll('.map__marker').length`)) === 0,
);

// Q1: correct → +100, exactly one auto-advance.
const q1 = await question();
await frame(q1);
await tap(q1);
check(
  'correct answer scores 100',
  (await feedback())?.includes('+100') && (await score()) === 100,
  await feedback(),
);
await sleep(1600);
check('auto-advance after a correct answer', (await progress()) === 2);
await sleep(1600);
check('auto-advance happens only once', (await progress()) === 2);

// Q2: wrong, repeated wrong, territory, then reveal.
const q2 = await question();
const pool = ['FRA', 'ESP', 'ITA', 'DEU', 'POL'].filter((x) => x !== q2);
await frame(pool[0]);
await tap(pool[0]);
check('wrong answer leaves 2 attempts', (await attempts()) === 2, await feedback());
check(
  'wrong answer is highlighted',
  (await js(`document.querySelectorAll('.map__hl--wrong').length`)) === 1,
);
await tap(pool[0]);
check(
  'tapping the discarded country again costs nothing',
  (await attempts()) === 2 && /descartado/.test(await feedback()),
  await feedback(),
);
await frame('ALA');
await tap('ALA');
check(
  'a territory costs nothing and shows a notice',
  (await attempts()) === 2 && /Fuera de esta partida/.test(await feedback()),
  await feedback(),
);
await frame(pool[1]);
await tap(pool[1]);
await tap(pool[2]);
await sleep(600);
check(
  'third mistake reveals the answer',
  /^La respuesta era /.test(await feedback()) &&
    (await js(`document.querySelectorAll('.map__hl--revealed').length`)) === 1,
  await feedback(),
);
await shot('revealed');
// With the restart confirmation open, Enter must not continue (the dialog has priority).
await clickButton('Opciones de la partida');
await clickButton('Reiniciar');
await sleep(100);
await js(
  `document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`,
);
await sleep(200);
check(
  'Enter with a confirmation open does not continue',
  (await progress()) === 2 && (await text('.game__confirm')) !== null,
  `progress ${await progress()}`,
);
await clickButton('No');
await sleep(100);
await sleep(2000);
check('a revealed answer waits for Continue', (await progress()) === 2);
await js(
  `(() => { const btn = document.querySelector('.game__feedback .button'); btn.click(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); })()`,
);
await sleep(300);
check('Continue + Enter together advance only once', (await progress()) === 3);

// Restart right after a correct answer: the pending auto-advance must not touch the new game.
const q3 = await question();
await frame(q3);
await tap(q3);
await clickButton('Opciones de la partida');
await clickButton('Reiniciar');
await sleep(100);
await clickButton('Sí');
await sleep(1800);
check(
  'restart starts a fresh game and cancels the pending advance',
  (await progress()) === 1 && (await score()) === 0,
  `progress ${await progress()} score ${await score()}`,
);

/**
 * Makes progress with one wrong answer that must count. Europe is framed first: after zooming
 * in on a small country (San Marino, Vatican…) France and Germany can be off-screen, and a click
 * there would miss the map, count as nothing and leave the game without progress.
 */
async function wrongAttempt(id, label) {
  await clickButton('Encuadrar Europa');
  await sleep(450);
  const before = await attempts();
  const other = otherThan(id, ['FRA', 'DEU']);
  await tap(other);
  const fb = (await feedback()) ?? '';
  check(
    `${label}: the click before quitting counts as an attempt`,
    (await attempts()) === before - 1 && fb.includes(names[other]),
    `${before} → ${await attempts()} · ${fb}`,
  );
}

// Abandon with confirmation → home (after a restart: the question is random).
const r1 = await question();
await frame(r1); // a player may have zoomed in on it
await wrongAttempt(r1, 'abandon after restart');
await clickButton('Opciones de la partida');
await clickButton('Abandonar');
await sleep(100);
check(
  'abandon asks for confirmation once there is progress',
  (await text('.game__confirm')) !== null,
);
await clickButton('Sí');
await sleep(500);
check('abandon returns to Hoy', (await js(`!!document.querySelector('.learning')`)) === true);

// The same with fixed seeds, including microstates as first question (zoomed-in camera).
for (const [seed, expected] of [
  ['5', 'SMR'],
  ['x', 'VAT'],
  ['n', 'POL'],
]) {
  await startGame(`${base}?mode=locate&set=europe-extended&seed=${seed}`);
  const id = await question();
  await frame(id);
  // No progress yet: quitting needs no confirmation and goes straight home.
  await clickButton('Opciones de la partida');
  await clickButton('Abandonar');
  await sleep(300);
  check(
    `seed ${seed} (${expected}): without progress, abandon leaves without asking`,
    id === expected &&
      (await text('.game__confirm')) === null &&
      (await js(`!!document.querySelector('.learning')`)) === true,
  );
  // With progress: the confirmation appears.
  await startGame(`${base}?mode=locate&set=europe-extended&seed=${seed}`);
  await frame(id);
  await wrongAttempt(id, `seed ${seed} (${expected})`);
  await clickButton('Opciones de la partida');
  await clickButton('Abandonar');
  await sleep(100);
  check(
    `seed ${seed} (${expected}): with progress, abandon asks for confirmation`,
    (await text('.game__confirm')) !== null,
  );
  await clickButton('No');
  await sleep(100);
}

// Full game (one mistake) → results → review → play again.
await startGame();
for (let q = 0; q < 10; q++) {
  const id = await question();
  if (q === 0) {
    for (const w of ['FRA', 'ESP', 'ITA', 'DEU'].filter((x) => x !== id).slice(0, 3)) {
      await frame(w);
      await tap(w);
    }
    await sleep(400);
    await clickButton('Continuar');
  } else {
    await frame(id);
    await tap(id);
    await sleep(1500);
  }
  await sleep(200);
}
await sleep(500);
const panel = (await text('.results__panel')) ?? '';
check(
  'results show 900 / 1000 and 90 % accuracy',
  panel.includes('900 / 1000') && panel.includes('90 %'),
  panel.split('\n').slice(0, 4).join(' | '),
);
await js(`document.querySelector('.results__mistake').click()`);
await sleep(700);
check(
  'reviewing a mistake highlights it on the map',
  (await js(`document.querySelectorAll('.map__hl--revealed').length`)) === 1,
);
await shot('results');
const link = await js(`document.querySelector('.results__link').value`);
check(
  'replay link carries set and seed only',
  /\?mode=locate&set=europe-extended&seed=1x9k2q$/.test(link),
  link,
);
await clickButton('Jugar otra vez');
await sleep(1200);
check('play again starts at 1/10', (await progress()) === 1);

// Invalid seed.
await b.send('Page.navigate', { url: `${base}?mode=locate&seed=ZZZZZZZZ` });
await sleep(1200);
check('invalid seed shows a notice', /Semilla no válida/.test((await text('.game-setup')) ?? ''));

// ---------- Phone ----------
await b.send('Emulation.setDeviceMetricsOverride', {
  width: 390,
  height: 844,
  deviceScaleFactor: 3,
  mobile: true,
});
await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await startGame();
check(
  'phone: no markers at the initial view',
  (await js(`document.querySelectorAll('.map__marker').length`)) === 0,
);
const p1 = await question();
await tap(otherThan(p1, ['FRA', 'DEU']));
await sleep(200);
// With the feedback pill visible, a point in the strip but outside the pill belongs to the map.
const passthrough = await js(`(() => {
  const strip = document.querySelector('.game__feedback').getBoundingClientRect();
  const el = document.elementFromPoint(8, strip.bottom - 20);
  return !!el && !!el.closest('.map__svg');
})()`);
check('phone: the feedback strip lets taps through to the map', passthrough === true);
await shot('phone');
const hud = await js(`document.querySelector('.game__hud').getBoundingClientRect().height`);
check('phone: the top bar stays compact', hud <= 110, `${hud.toFixed(0)} px`);

check('no runtime errors', errors.length === 0, errors.join(' | '));
console.log(results.join('\n'));
b.close();
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
