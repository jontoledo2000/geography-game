// Seam check for the coastline-only land style (S4 Place, risk R1): with inner borders hidden,
// no hairline may show where two countries meet. Samples points on shared land borders, renders
// them at several zooms, device pixel ratios and colour schemes, and compares the pixels with
// the land colour. A control run with the normal style must detect the borders (proves the check
// can fail).
//
//   npm run build && npm run preview   (other terminal)
//   node scripts/browser/seams.mjs [url]
import { readFileSync } from 'node:fs';
import { launch, sleep } from './cdp.mjs';

const [base = 'http://localhost:4173/'] = process.argv.slice(2);
const d = JSON.parse(readFileSync(new URL('../../src/data/europe.json', import.meta.url), 'utf8'));
const byId = new Map(d.countries.map((c) => [c.id, c]));
const PAIRS = [
  ['FRA', 'DEU'], ['POL', 'DEU'], ['ESP', 'PRT'], ['AUT', 'CHE'], ['BEL', 'NLD'],
  ['HUN', 'ROU'], ['FIN', 'SWE'], ['ITA', 'CHE'], ['CZE', 'SVK'], ['LTU', 'LVA'],
  ['FRA', 'ESP'], ['UKR', 'POL'],
]; // prettier-ignore
const VIEW = { width: 800, height: 600 };
const MAX_CHANNEL_DIFF = 6;
const NORMAL_PX = 3; // land must surround the sample this far away (screen px)

// ---------- Geometry (map units) ----------
const key = ([x, y]) => `${x},${y}`;
const pip = ([px, py], polygon) => {
  let inside = false;
  for (const ring of polygon)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
  return inside;
};
const inBox = ([x, y], [x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const onLand = (p) =>
  d.countries.some((c) => inBox(p, c.bbox) && c.polygons.some((poly) => pip(p, poly)));

/** Midpoints of segments of `a` whose both ends are also vertices of `b` (shared border). */
function borderSamples(a, b) {
  const bVerts = new Set(b.polygons.flatMap((poly) => poly.flatMap((r) => r.map(key))));
  const out = [];
  for (const poly of a.polygons)
    for (const ring of poly)
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i];
        const q = ring[(i + 1) % ring.length];
        if (!bVerts.has(key(p)) || !bVerts.has(key(q))) continue;
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (len === 0) continue;
        out.push({
          p: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2],
          n: [-(q[1] - p[1]) / len, (q[0] - p[0]) / len],
        });
      }
  return out;
}

const samples = PAIRS.map(([a, b]) => ({
  pair: `${a}-${b}`,
  pts: borderSamples(byId.get(a), byId.get(b)),
}));
const totalSamples = samples.reduce((s, x) => s + x.pts.length, 0);

// ---------- Browser ----------
const b = await launch({ port: 9370 });
const results = [];
const check = (name, ok, info = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${name} ${info}`);
check('at least 200 shared-border samples', totalSamples >= 200, `${totalSamples}`);

const js = (expr) => b.evaluate(expr);
async function openExplorer() {
  await b.send('Page.navigate', { url: base });
  await sleep(1200);
  await js(
    `[...document.querySelectorAll('.home__mode')].find((el) => el.textContent.includes('Explorar')).click()`,
  );
  await sleep(1500);
  // Only the land matters: hide overlay markers, coverage fade and controls.
  await js(`(() => {
    const s = document.createElement('style');
    s.textContent = '.map__svg > g + g, .map__controls, .explorer__info, .explorer__panel { display: none !important; } .map__svg > g > rect, .map__svg > g > g { display: none; }';
    document.head.appendChild(s);
  })()`);
}

/** Renders the scene with camera (k, x, y) and returns pixel-check failures for `points`. */
async function sampleView(k, cx, cy, points, dpr) {
  const tx = VIEW.width / 2 - cx * k;
  const ty = VIEW.height / 2 - cy * k;
  const [left, top] = await js(`(() => {
    const svg = document.querySelector('.map__svg'); const r = svg.getBoundingClientRect();
    svg.querySelector('g').setAttribute('transform', 'matrix(${k} 0 0 ${k} ${tx} ${ty})');
    return [r.left, r.top]; })()`);
  await sleep(120);
  const vis = points
    .map((s) => ({ ...s, sx: s.p[0] * k + tx + left, sy: s.p[1] * k + ty + top }))
    .filter((s) => s.sx > 20 && s.sy > 20 && s.sx < VIEW.width - 20 && s.sy < VIEW.height - 20)
    .filter((s) => {
      const off = NORMAL_PX / k;
      // Land all around (not only across the border): points where a border meets a coast or a
      // lake are not testable, the sea there is real.
      return Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).every((t) =>
        onLand([s.p[0] + Math.cos(t) * off, s.p[1] + Math.sin(t) * off]),
      );
    });
  if (vis.length === 0) return { checked: 0, bad: [] };
  const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
  const bad = await js(`(async () => {
    const img = new Image(); img.src = 'data:image/png;base64,${data}'; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const land = getComputedStyle(document.documentElement).getPropertyValue('--map-land').trim();
    g.fillStyle = land; const probe = document.createElement('canvas').getContext('2d');
    probe.fillStyle = land; probe.fillRect(0, 0, 1, 1); const L = probe.getImageData(0, 0, 1, 1).data;
    const pts = ${JSON.stringify(vis.map((s) => [s.sx, s.sy]))};
    const bad = [];
    for (const [x, y] of pts) {
      const px = Math.round(x * ${dpr}), py = Math.round(y * ${dpr});
      const r = g.getImageData(px - 1, py - 1, 3, 3).data;
      let worst = 0;
      for (let i = 0; i < r.length; i += 4)
        worst = Math.max(worst, Math.abs(r[i] - L[0]), Math.abs(r[i + 1] - L[1]), Math.abs(r[i + 2] - L[2]));
      if (worst > ${MAX_CHANNEL_DIFF}) bad.push([Math.round(x), Math.round(y), worst]);
    }
    return bad; })()`);
  return { checked: vis.length, bad };
}

async function run(mode, dpr, scheme) {
  await b.send('Emulation.setDeviceMetricsOverride', {
    ...VIEW,
    deviceScaleFactor: dpr,
    mobile: false,
  });
  await b.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: scheme }],
  });
  await openExplorer();
  await js(
    `document.querySelector('.map').classList.toggle('map--coastline', ${mode === 'coastline'})`,
  );
  const k0 = Math.min(VIEW.width / d.width, VIEW.height / d.height);
  let checked = 0;
  const bad = [];
  const all = samples.flatMap((s) => s.pts);
  const overview = await sampleView(k0, d.width / 2, d.height / 2, all, dpr);
  checked += overview.checked;
  bad.push(...overview.bad.map((x) => ['overview', ...x]));
  for (const zoom of [4, 16]) {
    for (const { pair, pts } of samples) {
      const c = pts[Math.floor(pts.length / 2)].p;
      const r = await sampleView(k0 * zoom, c[0], c[1], pts, dpr);
      checked += r.checked;
      bad.push(...r.bad.map((x) => [`${pair}×${zoom}`, ...x]));
    }
  }
  return { checked, bad };
}

for (const scheme of ['light', 'dark']) {
  const control = await run('countries', 2, scheme);
  check(
    `control (${scheme}): borders are detected in the normal style`,
    control.bad.length > control.checked * 0.5,
    `${control.bad.length}/${control.checked}`,
  );
  for (const dpr of [1, 2, 3]) {
    const r = await run('coastline', dpr, scheme);
    check(
      `coastline ${scheme} dpr ${dpr}: no seams`,
      r.checked > 200 && r.bad.length === 0,
      `${r.bad.length}/${r.checked}${r.bad.length ? ' e.g. ' + JSON.stringify(r.bad.slice(0, 5)) : ''}`,
    );
  }
}

console.log(results.join('\n'));
b.close();
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
