// Browser checks of Place Countries on the built app (see README.md): coastline map without
// markers or tap selection, mouse and touch drags, Check, neutral feedback, two-finger hand-off
// to a pinch, wheel during a drag, edge auto-pan (and its arming), lift of small pieces, reveal,
// "bring the piece", a resize during a drag and the results screen.
//
//   npm run build && npm run preview   (other terminal)
//   node scripts/browser/place.mjs [outDir] [url]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { launch, sleep } from './cdp.mjs';

const [outDir = 'scripts/browser/out', base = 'http://localhost:4173/'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const d = read('../../src/data/europe.json');
const names = read('../../src/data/names.es.json').names;
const idByName = Object.fromEntries(Object.entries(names).map(([id, n]) => [n, id]));
const K = d.projection.kmPerUnit;
const get = (id) => d.countries.find((c) => c.id === id);
// Seed 1x9k2q, europe-extended: MNE POL SWE GRC LVA HRV BLR MDA AND IRL (none omits geometry).
const GAME_URL = `${base}?mode=place&set=europe-extended&seed=1x9k2q`;

const ringArea = (r) => {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const [a, b] = r[i];
    const [c, e] = r[(i + 1) % r.length];
    s += a * e - c * b;
  }
  return Math.abs(s / 2);
};
const areaKm2 = (c) =>
  c.polygons.reduce(
    (s, p) => s + ringArea(p[0]) - p.slice(1).reduce((h, r) => h + ringArea(r), 0),
    0,
  ) *
  K *
  K;
const tolKm = (id) => Math.min(120, Math.max(25, 0.3 * Math.sqrt(areaKm2(get(id)))));
const centreOf = (id) => {
  const [x0, y0, x1, y1] = get(id).bbox;
  return [(x0 + x1) / 2, (y0 + y1) / 2];
};

const b = await launch({ port: 9390 });
const results = [];
const check = (name, ok, info = '') => {
  const line = `${ok ? 'PASS' : 'FAIL'} ${name} ${info}`;
  results.push(line);
  console.log(line);
};
const errors = [];
await b.send('Runtime.enable');
b.on((m) => {
  if (m.method === 'Runtime.exceptionThrown')
    errors.push(String(m.params.exceptionDetails.exception?.description));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    errors.push(JSON.stringify(m.params.args).slice(0, 300));
});

const js = (expr) => b.evaluate(expr);
const text = (sel) => js(`document.querySelector('${sel}')?.innerText ?? null`);
const shot = async (name) => {
  const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${outDir}/place-${name}.png`, Buffer.from(data, 'base64'));
};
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
const viewport = () =>
  js(`(() => { const r = document.querySelector('.map__svg').getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height }; })()`);
const offset = async () => {
  const t = await js(`document.querySelector('.piece').getAttribute('transform')`);
  return t
    ? t
        .match(/translate\(([^ ]+) ([^)]+)\)/)
        .slice(1)
        .map(Number)
    : null;
};
const question = async () => idByName[await text('.game__country')];
const progress = async () => Number((await text('.game__stats'))?.match(/(\d+)\//)?.[1]);
const score = async () => Number((await text('.game__score'))?.match(/\d+/)?.[0]);
const attempts = () => js(`document.querySelectorAll('.game__dot--on').length`);
const feedback = () => text('.game__feedback');
const checkDisabled = () => js(`document.querySelector('.place__check')?.disabled ?? null`);
const clickButton = (label) =>
  js(
    `[...document.querySelectorAll('button')].find((el) => el.innerText.trim() === ${JSON.stringify(label)} || el.getAttribute('aria-label') === ${JSON.stringify(label)})?.click()`,
  );
const toScreen = (c, [x, y]) => [x * c.k + c.x, y * c.k + c.y];
/** Screen position of a point inside the piece's shape (its label point + offset): where to grab. */
const pieceGrab = async (id) => {
  // Camera and piece read in one evaluation: during auto-pan the camera moves every frame, and
  // two separate reads could belong to different frames (one frame ≈ 7.5 px at full speed).
  const [t, left, top, pt] = await js(`(() => {
    const svg = document.querySelector('.map__svg'); const r = svg.getBoundingClientRect();
    return [svg.querySelector('g').getAttribute('transform'), r.left, r.top,
      document.querySelector('.piece').getAttribute('transform')]; })()`);
  const [k, , , , x, y] = t
    .match(/matrix\(([^)]+)\)/)[1]
    .split(/[ ,]+/)
    .map(Number);
  const o = pt
    .match(/translate\(([^ ]+) ([^)]+)\)/)
    .slice(1)
    .map(Number);
  const [lx, ly] = get(id).labelPoint;
  return toScreen({ k, x: x + left, y: y + top }, [lx + o[0], ly + o[1]]);
};
/** Screen position of the piece's centre (bbox centre + offset). */
const pieceCentre = async (id) => {
  const c = await camera();
  const o = await offset();
  const [cx, cy] = centreOf(id);
  return toScreen(c, [cx + o[0], cy + o[1]]);
};

const mouse = (type, x, y, buttons = 0, extra = {}) =>
  b.send('Input.dispatchMouseEvent', {
    type,
    x,
    y,
    button: 'left',
    buttons,
    clickCount: 1,
    ...extra,
  });
async function mouseDrag(from, to, steps = 16, release = true) {
  await mouse('mouseMoved', from[0], from[1]);
  await mouse('mousePressed', from[0], from[1], 1);
  for (let i = 1; i <= steps; i++) {
    await mouse(
      'mouseMoved',
      from[0] + ((to[0] - from[0]) * i) / steps,
      from[1] + ((to[1] - from[1]) * i) / steps,
      1,
    );
    await sleep(16);
  }
  await sleep(60);
  if (release) await mouse('mouseReleased', to[0], to[1]);
  await sleep(120);
}
const touch = (type, points) =>
  b.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: points.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 })),
  });

/** Drags the piece of `id` (mouse) so that its offset becomes `target` (map units). */
async function dropAt(id, target) {
  const c = await camera();
  const o = await offset();
  const from = await pieceGrab(id);
  const to = [from[0] + (target[0] - o[0]) * c.k, from[1] + (target[1] - o[1]) * c.k];
  await mouseDrag(from, to);
}
const kmEast = (km) => [km / K, 0];
/** In-page pointer event as the mouse (id 1): one task, no frame in between. */
const ptr = (type, [x, y], buttons) =>
  js(`document.querySelector('.map__svg').dispatchEvent(new PointerEvent('${type}', {
    pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: ${buttons},
    clientX: ${x}, clientY: ${y}, bubbles: true, cancelable: true }))`);
/** Enter with the focus nowhere in particular (the game's shortcut). */
const enterOnBody = () =>
  js(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`);
const near = (a, b) => a && b && Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;

const startGame = async () => {
  await b.send('Page.navigate', { url: GAME_URL });
  await sleep(1500);
  await clickButton('Empezar');
  await sleep(1300);
};

// ---------- Desktop (mouse) ----------
await b.send('Emulation.setDeviceMetricsOverride', {
  width: 1280,
  height: 800,
  deviceScaleFactor: 1,
  mobile: false,
});
await startGame();
check(
  '1. coastline map, no markers',
  (await js(
    `!!document.querySelector('.map.map--coastline') && document.querySelectorAll('.map__marker').length === 0`,
  )) === true,
);

// 2. A tap next to San Marino at regional scale changes nothing (no candidates, no zoom).
{
  const smr = get('SMR').labelPoint;
  for (let i = 0; i < 14; i++) {
    const c = await camera();
    const [sx, sy] = toScreen(c, smr);
    await mouse('mouseWheel', sx, sy, 0, { deltaX: 0, deltaY: -120 });
    await sleep(30);
  }
  await sleep(300);
  const c0 = await camera();
  const [sx, sy] = toScreen(c0, smr);
  await mouse('mousePressed', sx + 3, sy, 1);
  await mouse('mouseReleased', sx + 3, sy);
  await sleep(500);
  const c1 = await camera();
  check(
    '2. tap near San Marino: no candidates, no contextual zoom',
    c1.k === c0.k &&
      c1.x === c0.x &&
      c1.y === c0.y &&
      (await js(`!document.querySelector('.map__candidates')`)),
    `k ${c0.k.toFixed(2)}→${c1.k.toFixed(2)}`,
  );
  await clickButton('Encuadrar Europa');
  await sleep(600);
}

// Q1 (MNE): 7. wheel during a drag keeps the piece under the cursor.
{
  const id = await question();
  const from = await pieceGrab(id);
  const mid = [from[0] + 40, from[1] + 20];
  await mouseDrag(from, mid, 8, false);
  const c0 = await camera();
  const p0 = await pieceGrab(id);
  const v = [p0[0] - mid[0], p0[1] - mid[1]];
  await mouse('mouseWheel', mid[0], mid[1], 1, { deltaX: 0, deltaY: -240 });
  await sleep(300);
  const c1 = await camera();
  const p1 = await pieceGrab(id);
  const ratio = c1.k / c0.k;
  const expected = [mid[0] + v[0] * ratio, mid[1] + v[1] * ratio];
  const err = Math.hypot(p1[0] - expected[0], p1[1] - expected[1]);
  check(
    '7. wheel during a drag: piece stays under the cursor',
    ratio > 1.05 && err <= 1,
    `zoom ×${ratio.toFixed(2)}, error ${err.toFixed(2)} px`,
  );
  await mouse('mouseReleased', mid[0], mid[1]);
  await sleep(150);
  await clickButton('Encuadrar Europa');
  await sleep(600);
}

// 3. Correct placement at 0.9 × tolerance, single auto-advance.
{
  const id = await question();
  await dropAt(id, kmEast(tolKm(id) * 0.9));
  // A press held on the piece (not moved) while Enter checks the placement.
  const held = await pieceGrab(id);
  await ptr('pointerdown', held, 1);
  await enterOnBody();
  await sleep(150);
  check(
    '3a. drop at 0.9 × tolerance + Check → +100',
    (await feedback())?.includes('+100') && (await score()) === 100,
    await feedback(),
  );
  await ptr('pointermove', [held[0] + 100, held[1] + 40], 1);
  await sleep(150);
  check(
    '14. a press held through Check cannot drag the accepted piece',
    near(await offset(), [0, 0]),
    `offset ${await offset()}`,
  );
  await sleep(1450);
  check('3b. auto-advance', (await progress()) === 2);
  const spawned = await offset();
  await ptr('pointermove', [held[0] + 160, held[1] + 80], 1);
  await sleep(150);
  check(
    '15. …nor the next question piece',
    near(await offset(), spawned),
    `${spawned} → ${await offset()}`,
  );
  await ptr('pointerup', [held[0] + 160, held[1] + 80], 0);
  await sleep(100);
  await sleep(1600);
  check('3c. auto-advance happens once', (await progress()) === 2);
}

// Q2 (POL): 4. dropping costs nothing; Check disabled after a failure until moved. 5. neutral text.
{
  const id = await question();
  await dropAt(id, kmEast(600));
  check(
    '4a. dropping without checking costs nothing',
    (await attempts()) === 3 && (await checkDisabled()) === false,
  );
  await clickButton('Comprobar');
  await sleep(150);
  const fb = (await feedback()) ?? '';
  check(
    '4b. wrong check costs one attempt and disables Check',
    (await attempts()) === 2 && (await checkDisabled()) === true,
  );
  const leaks = Object.values(names).filter((n) => fb.includes(n));
  check(
    '5. failure feedback names no country, no distance',
    leaks.length === 0 && !/km/.test(fb) && /No es ahí/.test(fb),
    fb,
  );

  // 18. With the quit confirmation open, Enter does not check the piece.
  await dropAt(id, kmEast(650));
  await clickButton('Opciones de la partida');
  await sleep(100);
  await clickButton('Abandonar');
  await sleep(150);
  await enterOnBody();
  await sleep(200);
  check(
    '18. Enter with a confirmation open does not check',
    (await attempts()) === 2 &&
      (await checkDisabled()) === false &&
      (await text('.game__confirm')) !== null,
    `attempts ${await attempts()}`,
  );
  await clickButton('No');
  await sleep(150);
}

// 8. Edge auto-pan follows the pointer; grabbing next to an edge without leaving it does not pan.
{
  const id = await question();
  // Zoomed in, so the camera has room to pan (the overview is almost clamped).
  await clickButton('Acercar');
  await sleep(450);
  await clickButton('Acercar');
  await sleep(450);
  const vp = await viewport();
  const from = await pieceGrab(id);
  const edge = [vp.left + vp.width - 10, from[1]];
  await mouseDrag(from, [vp.left + vp.width / 2, from[1]], 6, false); // leaves the zones: arms
  for (let i = 1; i <= 8; i++) {
    await mouse(
      'mouseMoved',
      vp.left + vp.width / 2 + ((edge[0] - vp.left - vp.width / 2) * i) / 8,
      edge[1],
      1,
    );
    await sleep(16);
  }
  const c0 = await camera();
  const p0 = await pieceGrab(id);
  const v = [p0[0] - edge[0], p0[1] - edge[1]];
  await sleep(1000);
  const c1 = await camera();
  const p1 = await pieceGrab(id);
  const err = Math.hypot(p1[0] - edge[0] - v[0], p1[1] - edge[1] - v[1]);
  check(
    '8a. auto-pan near the right edge, piece under the pointer',
    c1.x < c0.x - 250 && err <= 1.5,
    `camera dx ${(c1.x - c0.x).toFixed(0)} px, error ${err.toFixed(2)} px`,
  );
  await mouse('mouseReleased', edge[0], edge[1]);
  await sleep(150);
  // Pan the map (drag on empty sea) so the piece sits 15 px from the right edge.
  const pc = await pieceGrab(id);
  const seaStart = [vp.left + 60, vp.top + vp.height - 120];
  const dx = vp.left + vp.width - 15 - pc[0];
  await mouseDrag(seaStart, [seaStart[0] + dx, seaStart[1]], 10);
  const near = await pieceGrab(id);
  const cA = await camera();
  await mouseDrag(near, [near[0] - 8, near[1]], 4, false);
  await sleep(600);
  const cB = await camera();
  await mouse('mouseReleased', near[0] - 8, near[1]);
  await sleep(150);
  check(
    '8b. grabbing next to the edge without leaving it does not pan',
    Math.abs(cB.x - cA.x) < 0.5 && Math.abs(cB.y - cA.y) < 0.5,
    `near x ${near[0].toFixed(0)} of ${vp.left + vp.width}`,
  );
}

// 10b. "Bring the piece" after panning far away puts it back at the view centre.
{
  const id = await question();
  const vp = await viewport();
  await mouseDrag(
    [vp.left + 100, vp.top + vp.height - 120],
    [vp.left + 100 + 2000, vp.top + vp.height - 120],
    10,
  );
  await clickButton('Traer la pieza al centro');
  await sleep(300);
  const p = await pieceCentre(id);
  const err = Math.hypot(p[0] - (vp.left + vp.width / 2), p[1] - (vp.top + vp.height / 2));
  check('10b. bring the piece back to the view centre', err <= 2, `${err.toFixed(2)} px`);
}

// 10a. Two more failures reveal the answer; Continue moves on.
{
  const id = await question();
  await clickButton('Encuadrar Europa');
  await sleep(600);
  await clickButton('Traer la pieza al centro');
  await sleep(200);
  let heldAt = null;
  for (const km of [700, 800]) {
    await dropAt(id, kmEast(km));
    if (km === 800) {
      // A press held on the piece while another finger taps Check: the answer is revealed.
      heldAt = await pieceGrab(id);
      await ptr('pointerdown', heldAt, 1);
    }
    await clickButton('Comprobar');
    await sleep(200);
  }
  await sleep(500);
  await ptr('pointermove', [heldAt[0] - 120, heldAt[1] + 60], 1);
  await sleep(150);
  check(
    '16. a press held through a reveal cannot drag the revealed piece',
    near(await offset(), [0, 0]),
    `offset ${await offset()}`,
  );
  await ptr('pointerup', [heldAt[0] - 120, heldAt[1] + 60], 0);
  await sleep(100);
  check(
    '10a. third failure reveals with Continue',
    /^Era aquí: Polonia/.test((await feedback()) ?? '') &&
      (await offset())?.every((v) => Math.abs(v) < 1e-9),
    await feedback(),
  );
  await shot('revealed');
  await clickButton('Continuar');
  await sleep(400);
  check('10a. Continue moves on', (await progress()) === 3);
}

// 11. A resize during a drag cancels it without validating.
{
  const id = await question();
  const from = await pieceGrab(id);
  await mouseDrag(from, [from[0] + 30, from[1]], 6, false);
  await b.send('Emulation.setDeviceMetricsOverride', {
    width: 1180,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await sleep(400);
  const o0 = await offset();
  await mouse('mouseMoved', from[0] + 200, from[1] + 100, 1);
  await sleep(100);
  await mouse('mouseReleased', from[0] + 200, from[1] + 100);
  await sleep(200);
  const o1 = await offset();
  check(
    '11. resize mid-drag: drag cancelled, nothing validated',
    o0[0] === o1[0] && o0[1] === o1[1] && (await attempts()) === 3 && (await progress()) === 3,
  );
  await b.send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await sleep(400);
}

// Finish the game: Q3–Q10 exactly in place → results with km for Poland.
for (let q = 3; q <= 10; q++) {
  const id = await question();
  await clickButton('Encuadrar Europa');
  await sleep(450);
  await dropAt(id, [0, 0]);
  await clickButton('Comprobar');
  await sleep(1500);
}
await sleep(600);
const panel = (await text('.results__panel')) ?? '';
check(
  '10c. results: 900 / 1000 and Poland reviewed in km',
  panel.includes('900 / 1000') && /Polonia: a \d+ km/.test(panel),
  panel.split('\n').slice(0, 8).join(' | '),
);
await js(`document.querySelector('.results__mistake').click()`);
await sleep(700);
check(
  '10c. reviewing a mistake shows the answer and its traces',
  (await js(
    `document.querySelectorAll('.map__hl--revealed').length === 1 && document.querySelectorAll('.piece__trace').length === 3`,
  )) === true,
);
await shot('results');
const link = await js(`document.querySelector('.results__link').value`);
check('10c. replay link', /\?mode=place&set=europe-extended&seed=1x9k2q$/.test(link), link);

// ---------- Phone (touch) ----------
await b.send('Emulation.setDeviceMetricsOverride', {
  width: 390,
  height: 844,
  deviceScaleFactor: 3,
  mobile: true,
});
await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await startGame();

// 9. Small piece (MNE at the overview) is lifted 48 px in a touch drag; Check uses the drawn place.
{
  const id = await question();
  const c = await camera();
  const size = Math.max(get(id).bbox[2] - get(id).bbox[0], get(id).bbox[3] - get(id).bbox[1]) * c.k;
  const from = await pieceGrab(id);
  const trueCentre = toScreen(c, get(id).labelPoint);
  const fingerTo = [trueCentre[0], trueCentre[1] + 48];
  await touch('touchStart', [from]);
  for (let i = 1; i <= 12; i++) {
    await touch('touchMove', [
      [from[0] + ((fingerTo[0] - from[0]) * i) / 12, from[1] + ((fingerTo[1] - from[1]) * i) / 12],
    ]);
    await sleep(20);
  }
  await sleep(300);
  const drawn = await pieceGrab(id);
  const lift = fingerTo[1] - drawn[1];
  await touch('touchEnd', [fingerTo]);
  await sleep(200);
  check(
    '9a. small piece lifted 48 px above the finger',
    size < 44 && Math.abs(lift - 48) <= 1.5 && Math.abs(drawn[0] - fingerTo[0]) <= 1.5,
    `piece ${size.toFixed(0)} px, lift ${lift.toFixed(1)} px`,
  );
  await clickButton('Comprobar');
  await sleep(200);
  check(
    '9b. Check evaluates the drawn (lifted) position',
    (await feedback())?.includes('+100'),
    await feedback(),
  );
  await sleep(1600);
}

// 6. Second finger on a grabbed piece: the piece keeps its place, the map pinches.
{
  const id = await question();
  await shot('phone-q2');
  const from = await pieceGrab(id);
  const o0 = await offset();
  const c0 = await camera();
  await touch('touchStart', [from]);
  await touch('touchMove', [[from[0] + 3, from[1]]]); // within the slop: pending
  await touch('touchStart', [
    [from[0] + 3, from[1]],
    [from[0] + 3, from[1] + 120],
  ]);
  for (let i = 1; i <= 10; i++) {
    await touch('touchMove', [
      [from[0] + 3, from[1] - i * 6],
      [from[0] + 3, from[1] + 120 + i * 6],
    ]);
    await sleep(20);
  }
  await touch('touchEnd', [
    [from[0] + 3, from[1] - 60],
    [from[0] + 3, from[1] + 180],
  ]);
  await sleep(200);
  const o1 = await offset();
  const c1 = await camera();
  check(
    '6a. pending grab + second finger: piece unmoved, map pinched',
    o1[0] === o0[0] && o1[1] === o0[1] && c1.k > c0.k * 1.3,
    `k ×${(c1.k / c0.k).toFixed(2)}`,
  );

  // While dragging: the piece stays where the drag left it.
  const p = await pieceGrab(id);
  await touch('touchStart', [p]);
  for (let i = 1; i <= 6; i++) {
    await touch('touchMove', [[p[0] + i * 5, p[1]]]);
    await sleep(20);
  }
  await sleep(100);
  const oDrag = await offset();
  await touch('touchStart', [
    [p[0] + 30, p[1]],
    [p[0] + 30, p[1] + 140],
  ]);
  for (let i = 1; i <= 8; i++) {
    await touch('touchMove', [
      [p[0] + 30, p[1] + i * 4],
      [p[0] + 30, p[1] + 140 - i * 4],
    ]);
    await sleep(20);
  }
  await touch('touchEnd', [
    [p[0] + 30, p[1] + 32],
    [p[0] + 30, p[1] + 108],
  ]);
  await sleep(200);
  const o2 = await offset();
  check(
    '6b. dragging + second finger: piece stays where it was, no jump',
    Math.abs(o2[0] - oDrag[0]) < 1e-9 && Math.abs(o2[1] - oDrag[1]) < 1e-9,
    `${oDrag.map((v) => v.toFixed(3))} → ${o2.map((v) => v.toFixed(3))}`,
  );
}
// 6c. A drag that ends before its first frame (cancel or second pointer in the same frame as the
// slop crossing) must still end cleanly: the game is not left "dragging", so Check works.
// Dispatched in one task so no frame can run in between.
{
  const id = await question();
  const p = await pieceGrab(id);
  await js(`(() => {
    const svg = document.querySelector('.map__svg');
    const ev = (type, x, y, buttons) => svg.dispatchEvent(new PointerEvent(type, {
      pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons,
      clientX: x, clientY: y, bubbles: true, cancelable: true }));
    ev('pointerdown', ${p[0]}, ${p[1]}, 1);
    ev('pointermove', ${p[0] + 12}, ${p[1]}, 1);
    ev('pointercancel', ${p[0] + 12}, ${p[1]}, 0);
  })()`);
  await sleep(250);
  check(
    '6c. drag ended before its first frame: Check still available',
    (await checkDisabled()) === false,
    `disabled=${await checkDisabled()}`,
  );
}

// 13. Leaving the game in the middle of a drag leaves no animation loop running.
{
  const id = await question();
  const p = await pieceGrab(id);
  await touch('touchStart', [p]);
  for (let i = 1; i <= 4; i++) {
    await touch('touchMove', [[p[0] + i * 6, p[1]]]);
    await sleep(20);
  }
  await clickButton('Opciones de la partida');
  await sleep(100);
  await clickButton('Abandonar');
  await sleep(100);
  await clickButton('Sí');
  await sleep(300);
  const rafPerHalfSecond = await js(`new Promise((resolve) => {
    let n = 0; const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = (cb) => { n++; return raf.call(window, cb); };
    setTimeout(() => { window.requestAnimationFrame = raf; resolve(n); }, 500);
  })`);
  await touch('touchEnd', [[p[0] + 24, p[1]]]);
  check(
    '13. leaving mid-drag stops the drag loop',
    (await js(`!!document.querySelector('.learning')`)) && rafPerHalfSecond === 0,
    `rAF calls in 0.5 s on Hoy: ${rafPerHalfSecond}`,
  );
  await startGame();
}

// 17. A press held on the piece while restarting cannot move the new game's piece.
{
  const id = await question();
  const held = await pieceGrab(id);
  await ptr('pointerdown', held, 1);
  await clickButton('Opciones de la partida');
  await sleep(100);
  await clickButton('Reiniciar');
  await sleep(100);
  await clickButton('Sí');
  await sleep(1300);
  const spawned = await offset();
  await ptr('pointermove', [held[0] + 90, held[1] + 50], 1);
  await sleep(150);
  check(
    '17. a press held through a restart cannot move the new piece',
    (await progress()) === 1 && near(await offset(), spawned),
    `${spawned} → ${await offset()}`,
  );
  await ptr('pointerup', [held[0] + 90, held[1] + 50], 0);
  await sleep(100);
}

const hud = await js(`document.querySelector('.game__hud').getBoundingClientRect().height`);
check('phone: top bar stays compact', hud <= 110, `${hud.toFixed(0)} px`);

check('12. no runtime errors', errors.length === 0, errors.join(' | '));
console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} PASS`);
b.close();
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
