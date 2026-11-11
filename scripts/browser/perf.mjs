// Frame-rate measurement of the built app in a Chromium browser (see README.md).
// Every animation frame a synthetic wheel event moves the camera (zoom in/out with a moving
// anchor, so it also pans); a Chromium trace tells how many map updates reached the screen.
//
//   npm run build && npm run preview   (other terminal)
//   node scripts/browser/perf.mjs [url] [explorer|locate|place|lesson]
//
// lesson (S6 Rutas): on a fresh profile, the first lesson of the path. Measures the main-thread long
// tasks while it opens and moves between exercises, then the wheel pan/zoom on the lesson's map.
//
// place: instead of wheel zoom, a mouse drags the piece for 5 s (continuous circles), then holds
// it near the right edge for 3 s (edge auto-pan moves the camera every frame).
import { launch, sleep, openPlay } from './cdp.mjs';

const URL_ = process.argv[2] ?? 'http://localhost:4173/';
/** Screen to measure: the explorer, a Locate game, or a Place game (piece drag and auto-pan). */
const SCREEN = process.argv[3] ?? 'explorer';
const DURATION_MS = 5000;
// Diagnostics: PERF_HIDE='<css selector>' hides it before measuring (A/B per layer), PERF_CSS='<rules>'
// adds raw CSS;
// PERF_ONLY='<label part>' measures only the matching configurations.
const HIDE = process.env.PERF_HIDE ?? '';
const EXTRA_CSS = process.env.PERF_CSS ?? '';
const ONLY = process.env.PERF_ONLY ?? '';
// PERF_TRACE='<file>': also writes the raw trace events of the last configuration (for profiling).
const TRACE_FILE = process.env.PERF_TRACE ?? '';
// PERF_ZOOM=0: no "Acercar" before measuring (the whole continent in view); PERF_ZOOM=1 in a lesson:
// zoom in once like the other screens.
const ZOOM = process.env.PERF_ZOOM;
const b = await launch({ port: 9341 });
await b.send('Page.enable');

const traceEvents = [];
let traceDone;
b.on((m) => {
  if (m.method === 'Tracing.dataCollected') traceEvents.push(...m.params.value);
  if (m.method === 'Tracing.tracingComplete') traceDone?.();
});

async function trace(fn) {
  traceEvents.length = 0;
  await b.send('Tracing.start', {
    transferMode: 'ReportEvents',
    traceConfig: {
      includedCategories: [
        'cc',
        'benchmark',
        'devtools.timeline',
        'disabled-by-default-devtools.timeline.frame',
        ...(process.env.PERF_TRACE
          ? ['blink', 'gpu', 'viz', 'disabled-by-default-devtools.timeline']
          : []),
      ],
    },
  });
  await fn();
  const done = new Promise((r) => (traceDone = r));
  await b.send('Tracing.end');
  await done;
  if (TRACE_FILE) (await import('node:fs')).writeFileSync(TRACE_FILE, JSON.stringify(traceEvents));
  return [...traceEvents];
}

const quantile = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];

function analyse(events) {
  const pid = events.find(
    (e) => e.name === 'thread_name' && e.args?.name === 'CrRendererMain',
  )?.pid;
  const mine = events.filter((e) => e.pid === pid);
  // Map updates that reached the compositor: one commit per new camera, within the input window.
  const fires = mine
    .filter((e) => e.name === 'FireAnimationFrame' && e.ph === 'X')
    .map((e) => e.ts)
    .sort((a, b) => a - b);
  const [t0, t1] = [fires[0], fires.at(-1)];
  const commits = mine
    .filter((e) => e.name === 'ProxyImpl::Commit' && e.ph === 'X' && e.ts >= t0 && e.ts <= t1)
    .map((e) => e.ts)
    .sort((a, b) => a - b);
  const gaps = commits
    .slice(1)
    .map((t, i) => (t - commits[i]) / 1000)
    .sort((a, b) => a - b);
  // Frames the compositor dropped.
  const states = {};
  for (const e of mine) {
    if (e.name === 'PipelineReporter' && e.ph === 'b' && e.args?.frame_reporter) {
      const s = e.args.frame_reporter.state;
      states[s] = (states[s] ?? 0) + 1;
    }
  }
  const dropped = states.STATE_DROPPED ?? 0;
  const shown = (states.STATE_PRESENTED_ALL ?? 0) + (states.STATE_PRESENTED_PARTIAL ?? 0);
  // Main-thread time per frame (script, style, layout, paint recording).
  const main = mine
    .filter((e) => e.name === 'ProxyMain::BeginMainFrame' && e.ph === 'X')
    .map((e) => e.dur / 1000)
    .sort((a, b) => a - b);
  return {
    updatesPerS: +(commits.length / ((t1 - t0) / 1e6)).toFixed(1),
    intervalP50ms: +quantile(gaps, 0.5).toFixed(1),
    intervalP95ms: +quantile(gaps, 0.95).toFixed(1),
    intervalMaxms: +gaps.at(-1).toFixed(1),
    droppedPct: +((100 * dropped) / Math.max(1, shown + dropped)).toFixed(1),
    mainP50ms: +quantile(main, 0.5).toFixed(1),
    mainP95ms: +quantile(main, 0.95).toFixed(1),
    mainMaxms: +main.at(-1).toFixed(1),
  };
}

const driveInPage = (ms) =>
  b.evaluate(`new Promise((resolve) => {
    const svg = document.querySelector('.map__svg');
    const r = svg.getBoundingClientRect();
    const t0 = performance.now();
    let n = 0;
    const step = (now) => {
      const t = (now - t0) / 1000;
      const x = r.left + r.width / 2 + r.width * 0.3 * Math.cos(t * 2);
      const y = r.top + r.height / 2 + r.height * 0.3 * Math.sin(t * 2);
      // Zoom in first, then out: stays within the camera limits, so every frame changes the camera.
      svg.dispatchEvent(new WheelEvent('wheel', { clientX: x, clientY: y, deltaY: -30 * Math.sin(t * 3), bubbles: true, cancelable: true }));
      n++;
      if (now - t0 < ${ms}) requestAnimationFrame(step); else resolve(n);
    };
    requestAnimationFrame(step);
  })`);

/**
 * Pointer events dispatched in the page, one per animation frame (like the wheel driver), as the
 * mouse pointer (id 1, so pointer capture works). `path(t)` gives the pointer position.
 */
const dragInPage = (ms, path) =>
  b.evaluate(`new Promise((resolve) => {
    const svg = document.querySelector('.map__svg');
    const r = svg.getBoundingClientRect();
    const p = document.querySelector('.piece__shape').getBoundingClientRect();
    const x0 = p.left + p.width / 2, y0 = p.top + p.height / 2;
    const ev = (type, x, y, buttons) => svg.dispatchEvent(new PointerEvent(type, {
      pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons,
      clientX: x, clientY: y, bubbles: true, cancelable: true }));
    const path = ${path};
    ev('pointerdown', x0, y0, 1);
    const t0 = performance.now();
    let n = 0, last = [x0, y0];
    const step = (now) => {
      const t = (now - t0) / 1000;
      last = path(t, x0, y0, r);
      ev('pointermove', last[0], last[1], 1);
      n++;
      if (now - t0 < ${ms}) requestAnimationFrame(step);
      else { ev('pointerup', last[0], last[1], 0); resolve(n); }
    };
    requestAnimationFrame(step);
  })`);

/** Drags the piece in continuous circles. */
const dragPiece = (ms) =>
  dragInPage(ms, `(t, x0, y0) => [x0 + 120 * Math.cos(t * 2) - 120, y0 + 80 * Math.sin(t * 2)]`);

/** Holds the piece 10 px from the right edge (after crossing the centre to arm auto-pan). */
const edgePan = (ms) =>
  dragInPage(ms, `(t, x0, y0, r) => t < 0.1 ? [x0 + 20, y0] : [r.left + r.width - 10, y0]`);

const GAME_URL = {
  locate: `${URL_}?mode=locate&set=europe-extended&seed=1x9k2q`,
  place: `${URL_}?mode=place&set=europe-extended&seed=1x9k2q`,
};

/** Lesson: opens the first lesson on a fresh profile; returns the long tasks of each transition. */
async function openLesson(cpuRate) {
  await b.send('Page.navigate', { url: URL_ });
  await sleep(500);
  await b.evaluate(`localStorage.clear()`);
  await b.send('Page.reload');
  for (
    let i = 0;
    i < 75 && !(await b.evaluate(`!!document.querySelector('.learning--welcome')`));
    i++
  )
    await sleep(200);
  await b.evaluate(
    `window.__long = []; new PerformanceObserver((l) => window.__long.push(...l.getEntries().map((e) => e.duration))).observe({ type: 'longtask', buffered: false });`,
  );
  await b.send('Emulation.setCPUThrottlingRate', { rate: cpuRate });
  const step = async (expr) => {
    await b.evaluate(`window.__long.length = 0`);
    await b.evaluate(expr);
    await sleep(2000);
    return b.evaluate(
      `Math.max(0, ...window.__long).toFixed(0) + ' ms (' + window.__long.length + ')'`,
    );
  };
  const click = (label) =>
    `[...document.querySelectorAll('button')].find((el) => el.innerText.trim() === '${label}').click()`;
  const transitions = {
    open: await step(click('Empezar')),
    present: await step(click('Siguiente')),
    question: await step(click('Siguiente')),
  };
  await b.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  return transitions;
}

async function run(label, viewport, cpuRate, drive = driveInPage, ms = DURATION_MS) {
  if (SCREEN === 'lesson') {
    await b.send('Emulation.setDeviceMetricsOverride', viewport);
    const t = await openLesson(cpuRate);
    if (ZOOM === '1') {
      await b.evaluate(`document.querySelector('.lesson__map [aria-label="Acercar"]').click()`);
      await sleep(800);
    }
    if (EXTRA_CSS)
      await b.evaluate(
        `document.head.insertAdjacentHTML('beforeend', ${JSON.stringify(`<style>${EXTRA_CSS}</style>`)})`,
      );
    if (HIDE)
      await b.evaluate(
        `document.head.insertAdjacentHTML('beforeend', '<style>${HIDE.replace(/'/g, "\'")} { display: none !important }</style>')`,
      );
    await b.send('Emulation.setCPUThrottlingRate', { rate: cpuRate });
    let n = 0;
    const events = await trace(async () => {
      n = await drive(ms);
    });
    await b.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    return {
      label,
      longOpen: t.open,
      longPresent: t.present,
      longQuestion: t.question,
      cameraInputs: n,
      ...analyse(events),
    };
  }
  await b.send('Emulation.setDeviceMetricsOverride', viewport);
  if (SCREEN in GAME_URL) {
    await b.send('Page.navigate', { url: GAME_URL[SCREEN] });
    await sleep(1200);
  } else await openPlay(b, URL_);
  // The app opens on home (or on a game's setup for a game link): enter the screen to measure.
  await b.evaluate(
    SCREEN in GAME_URL
      ? `document.querySelector('.button--primary').click()`
      : `[...document.querySelectorAll('.home__mode')].find((el) => el.textContent.includes('Explorar')).click()`,
  );
  await sleep(1500);
  if (ZOOM !== '0') {
    await b.evaluate(`document.querySelector('[aria-label="Acercar"]').click()`);
    await sleep(600);
  }
  // Place: more zoom, so edge auto-pan has room before the camera reaches the map bounds.
  for (let i = 0; SCREEN === 'place' && i < 2; i++) {
    await b.evaluate(`document.querySelector('[aria-label="Acercar"]').click()`);
    await sleep(500);
  }
  await b.send('Emulation.setCPUThrottlingRate', { rate: cpuRate });
  let inputs = 0;
  const events = await trace(async () => {
    inputs = await drive(ms);
  });
  await b.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  return { label, cameraInputs: inputs, ...analyse(events) };
}

const desktop = { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false };
const phone = { width: 390, height: 844, deviceScaleFactor: 3, mobile: true };
const gpu = await b.evaluate(
  `(() => { const gl = document.createElement('canvas').getContext('webgl'); const e = gl?.getExtension('WEBGL_debug_renderer_info'); return gl ? gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : 'no webgl'; })()`,
);
console.log(`GPU: ${gpu}`);
const configs = [
  ['desktop 1280×800, CPU ×1', desktop, 1],
  ['desktop 1280×800, CPU ×4', desktop, 4],
  ['phone emulation 390×844 @3x, CPU ×1', phone, 1],
  ['phone emulation 390×844 @3x, CPU ×4', phone, 4],
];
const results = [];
for (const [label, viewport, cpu] of configs.filter(([l]) => l.includes(ONLY))) {
  if (SCREEN === 'place') {
    results.push(await run(`drag: ${label}`, viewport, cpu, dragPiece, 5000));
    results.push(await run(`auto-pan: ${label}`, viewport, cpu, edgePan, 3000));
  } else {
    results.push(await run(label, viewport, cpu));
  }
}
console.table(results);
b.close();
process.exit(0);
