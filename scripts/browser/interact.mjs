// Interaction checks of the built app in a headless Chromium browser (see README.md): mouse,
// wheel, trackpad pinch, keyboard, touch pinch, lifting a finger, touchcancel, microstate taps,
// contextual zoom and rotation. Prints PASS/FAIL per check and saves screenshots to outDir.
//
//   npm run build && npm run preview   (other terminal)
//   node scripts/browser/interact.mjs <outDir> [url]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { launch, openPlay, sleep } from './cdp.mjs';

const [outDir = 'scripts/browser/out', url = 'http://localhost:4173/'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const d = JSON.parse(readFileSync(new URL('../../src/data/europe.json', import.meta.url), 'utf8'));
const get = (id) => d.countries.find((c) => c.id === id);
const names = JSON.parse(
  readFileSync(new URL('../../src/data/names.es.json', import.meta.url), 'utf8'),
).names;
const nameOf = (id) => names[id];
const b = await launch();
const results = [];
const check = (name, ok, info = '') => {
  results.push(`${ok ? 'PASS' : 'FAIL'} ${name} ${info}`);
};

const camera = async () => {
  const t = await b.evaluate(`document.querySelector('.map__svg > g').getAttribute('transform')`);
  const [k, , , , x, y] = t
    .match(/matrix\(([^)]+)\)/)[1]
    .split(/[ ,]+/)
    .map(Number);
  return { k, x, y };
};
const toScreen = (c, [px, py]) => [px * c.k + c.x, py * c.k + c.y];
const selectedLabel = () =>
  b.evaluate(`document.querySelector('.map__label')?.textContent ?? null`);
const shot = async (name) => {
  const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${outDir}/${name}.png`, Buffer.from(data, 'base64'));
};
const mouse = (type, x, y, extra = {}) =>
  b.send('Input.dispatchMouseEvent', {
    type,
    x,
    y,
    button: 'left',
    buttons: type === 'mouseReleased' ? 0 : 1,
    clickCount: 1,
    pointerType: 'mouse',
    ...extra,
  });
const click = async (x, y) => {
  await mouse('mousePressed', x, y);
  await mouse('mouseReleased', x, y);
  await sleep(80);
};
const touch = (type, points) =>
  b.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: points.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 5, radiusY: 5, force: 1 })),
  });
const tap = async (x, y) => {
  await touch('touchStart', [[x, y]]);
  await touch('touchEnd', []);
  await sleep(80);
};
/** Hoy → Jugar libre → Explorar, like a user would (S6: Hoy replaces the old home). */
const openExplorer = async () => {
  await openPlay(b, url);
  await b.evaluate(
    `[...document.querySelectorAll('.home__mode')].find((el) => el.textContent.includes('Explorar')).click()`,
  );
  await sleep(1200);
};
const button = (label) => b.evaluate(`document.querySelector('[aria-label="${label}"]').click()`);

await b.send('Page.enable');
await b.send('Runtime.enable');
const errors = [];
b.on((m) => {
  if (m.method === 'Runtime.exceptionThrown')
    errors.push(String(m.params.exceptionDetails.exception?.description));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    errors.push(JSON.stringify(m.params.args));
});

// ---------- Desktop ----------
await b.send('Emulation.setDeviceMetricsOverride', {
  width: 1280,
  height: 800,
  deviceScaleFactor: 1,
  mobile: false,
});
await b.send('Page.navigate', { url });
await sleep(800);
await openExplorer();
await shot('desktop-initial');
let c = await camera();
check('desktop: initial camera', c.k > 1 && c.k < 1.5, JSON.stringify(c));

for (const id of ['DEU', 'FRA', 'ISL', 'CYP', 'XKX', 'GBR', 'NOR']) {
  await click(...toScreen(c, get(id).labelPoint));
  check(
    `desktop click ${id}`,
    (await selectedLabel()) === nameOf(id),
    String(await selectedLabel()),
  );
}
for (const id of ['ALA', 'XKX']) {
  await click(...toScreen(c, get(id).labelPoint));
  const panel = await b.evaluate(`document.querySelector('.explorer__info').innerText`);
  check(
    `desktop panel ${id}`,
    id === 'ALA'
      ? /Territorio dependiente · soberanía: Finlandia/.test(panel) && /no puntúan/.test(panel)
      : /Reconocimiento internacional limitado/.test(panel),
    JSON.stringify(panel),
  );
}
await click(...toScreen(c, [250, 560]));
check('desktop click Atlantic clears selection', (await selectedLabel()) === null);

const anchorMap = get('DEU').labelPoint;
const anchor = toScreen(c, anchorMap).map(Math.round);
const anchorMapExact = [(anchor[0] - c.x) / c.k, (anchor[1] - c.y) / c.k];
for (let i = 0; i < 5; i++) {
  await b.send('Input.dispatchMouseEvent', {
    type: 'mouseWheel',
    x: anchor[0],
    y: anchor[1],
    deltaX: 0,
    deltaY: -100,
  });
  await sleep(30);
}
await sleep(100);
const c2 = await camera();
const drift = Math.hypot(...toScreen(c2, anchorMapExact).map((v, i) => v - anchor[i]));
check(
  'desktop wheel zoom in, anchored',
  c2.k > c.k * 2 && drift < 0.5,
  `k ${c.k.toFixed(2)} → ${c2.k.toFixed(2)}, anchor drift ${drift.toFixed(2)} px`,
);
for (let i = 0; i < 10; i++) {
  await b.send('Input.dispatchMouseEvent', {
    type: 'mouseWheel',
    x: anchor[0],
    y: anchor[1],
    deltaX: 0,
    deltaY: 4,
    modifiers: 2,
  });
  await sleep(16);
}
await sleep(100);
const c3 = await camera();
check(
  'desktop trackpad pinch out (ctrl+wheel)',
  c3.k < c2.k,
  `k ${c2.k.toFixed(2)} → ${c3.k.toFixed(2)}`,
);

await mouse('mousePressed', 600, 400);
for (let i = 1; i <= 10; i++) await mouse('mouseMoved', 600 + i * 10, 400 + i * 5);
await mouse('mouseReleased', 700, 450);
await sleep(100);
const c4 = await camera();
check(
  'desktop drag pans and does not select',
  Math.abs(c4.x - c3.x - 100) < 0.5 &&
    Math.abs(c4.y - c3.y - 50) < 0.5 &&
    (await selectedLabel()) === null,
  `dx ${(c4.x - c3.x).toFixed(1)} dy ${(c4.y - c3.y).toFixed(1)}`,
);
await shot('desktop-zoomed');

// Wheel while dragging: the zoom must survive the next drag move (gesture re-anchoring).
await mouse('mousePressed', 500, 400);
await mouse('mouseMoved', 520, 400);
await b.send('Input.dispatchMouseEvent', {
  type: 'mouseWheel',
  x: 520,
  y: 400,
  deltaX: 0,
  deltaY: -200,
  buttons: 1,
});
await sleep(50);
const cw = await camera();
await mouse('mouseMoved', 540, 400);
await sleep(50);
const cw2 = await camera();
await mouse('mouseReleased', 540, 400);
await sleep(50);
check(
  'desktop wheel during drag keeps the zoom',
  cw.k > c4.k * 1.2 && Math.abs(cw2.k - cw.k) < 1e-9 && Math.abs(cw2.x - cw.x - 20) < 0.5,
  `k ${c4.k.toFixed(2)} → ${cw.k.toFixed(2)} → ${cw2.k.toFixed(2)}, dx ${(cw2.x - cw.x).toFixed(1)}`,
);

// Tap beyond the coverage edge (next to clipped Russia): nothing selected, no contextual zoom.
for (let i = 0; i < 3; i++) {
  await button('Alejar');
  await sleep(450);
}
const ce = await camera();
const beyond = toScreen(ce, [d.width + 3, 60]);
if (beyond[0] < 955) {
  await click(...beyond);
  await sleep(500);
  const ce2 = await camera();
  check(
    'desktop tap beyond coverage: no selection, no zoom',
    (await selectedLabel()) === null && ce2.k === ce.k,
    `k ${ce.k.toFixed(2)} → ${ce2.k.toFixed(2)}`,
  );
} else check('desktop tap beyond coverage: point visible', false, `x ${beyond[0].toFixed(0)}`);

await button('Encuadrar Europa');
await sleep(500);
const cFit = await camera();
check(
  'desktop fit button restores initial framing',
  Math.abs(cFit.k - c.k) < 1e-6,
  `${cFit.k} vs ${c.k}`,
);
await button('Acercar');
await sleep(500);
check('desktop + button zooms 1.6×', Math.abs((await camera()).k / c.k - 1.6) < 1e-3);
await b.evaluate(`document.querySelector('.map').focus()`);
await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: '-', text: '-' });
await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: '-' });
await sleep(500);
check('desktop keyboard − zooms out', Math.abs((await camera()).k - c.k) < 1e-3);

c = await camera();
const vat = toScreen(c, get('VAT').labelPoint);
await click(vat[0] + 15, vat[1]);
await sleep(600);
const cz = await camera();
check(
  'desktop tap 15 px from VAT → contextual zoom, no selection',
  cz.k > c.k * 2 && (await selectedLabel()) === null,
  `k ${c.k.toFixed(2)} → ${cz.k.toFixed(2)}`,
);
await shot('desktop-vatican-zoom');
await click(...toScreen(cz, get('VAT').labelPoint));
check(
  'desktop then click VAT marker',
  (await selectedLabel()) === nameOf('VAT'),
  String(await selectedLabel()),
);
await shot('desktop-vatican-selected');

// ---------- Phone ----------
await b.send('Emulation.setDeviceMetricsOverride', {
  width: 390,
  height: 844,
  deviceScaleFactor: 3,
  mobile: true,
});
await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await b.send('Page.navigate', { url });
await sleep(800);
await openExplorer();
await shot('phone-initial');
c = await camera();
for (const id of ['VAT', 'MCO', 'SMR', 'LIE', 'AND', 'MLT', 'ESP', 'UKR']) {
  await tap(...toScreen(c, get(id).labelPoint));
  check(`phone tap ${id}`, (await selectedLabel()) === nameOf(id), String(await selectedLabel()));
}
await shot('phone-selected');

const p1 = [150, 400];
const p2 = [250, 400];
await touch('touchStart', [p1, p2]);
for (let i = 1; i <= 10; i++)
  await touch('touchMove', [
    [p1[0] - i * 5, 400],
    [p2[0] + i * 5, 400],
  ]);
await sleep(50);
const cp = await camera();
check('phone pinch doubles k', Math.abs(cp.k / c.k - 2) < 0.02, `ratio ${(cp.k / c.k).toFixed(3)}`);
await b.send('Input.dispatchTouchEvent', {
  type: 'touchEnd',
  touchPoints: [{ x: 300, y: 400, id: 2 }],
});
await sleep(50);
const cl = await camera();
check(
  'phone lift one finger: no jump',
  Math.abs(cl.x - cp.x) < 0.5 && Math.abs(cl.y - cp.y) < 0.5,
  `Δ ${(cl.x - cp.x).toFixed(2)}, ${(cl.y - cp.y).toFixed(2)}`,
);
await b.send('Input.dispatchTouchEvent', {
  type: 'touchMove',
  touchPoints: [{ x: 130, y: 420, id: 1 }],
});
await sleep(50);
const cm = await camera();
check(
  'phone remaining finger pans',
  Math.abs(cm.x - cl.x - 30) < 0.5 && Math.abs(cm.y - cl.y - 20) < 0.5,
  `Δ ${(cm.x - cl.x).toFixed(2)}, ${(cm.y - cl.y).toFixed(2)}`,
);
await touch('touchEnd', []);

await touch('touchStart', [[200, 500]]);
await touch('touchMove', [[230, 500]]);
await b.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
await sleep(50);
const cc = await camera();
// A fresh single-finger drag must pan by its own delta only (nothing left over from the cancel).
await touch('touchStart', [[100, 300]]);
await touch('touchMove', [[120, 300]]);
await touch('touchEnd', []);
await sleep(50);
const cc2 = await camera();
check(
  'phone touchcancel leaves no stuck pan',
  Math.abs(cc2.x - cc.x - 20) < 0.5 && Math.abs(cc2.y - cc.y) < 0.5,
  `Δ ${(cc2.x - cc.x).toFixed(2)}, ${(cc2.y - cc.y).toFixed(2)}`,
);
const scrolled = await b.evaluate(
  '[window.scrollX, window.scrollY, document.scrollingElement.scrollTop]',
);
check(
  'page never scrolls',
  scrolled.every((v) => v === 0),
  JSON.stringify(scrolled),
);

await b.send('Emulation.setDeviceMetricsOverride', {
  width: 844,
  height: 390,
  deviceScaleFactor: 3,
  mobile: true,
});
await sleep(400);
const cr = await camera();
check('phone rotate keeps a valid camera', Number.isFinite(cr.k) && cr.k > 0, JSON.stringify(cr));
await shot('phone-landscape');

check('no runtime errors', errors.length === 0, errors.join(' | '));
console.log(results.join('\n'));
b.close();
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
