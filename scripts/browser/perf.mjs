// Frame-rate measurement of the built app in a Chromium browser (see README.md).
// Every animation frame a synthetic wheel event moves the camera (zoom in/out with a moving
// anchor, so it also pans); a Chromium trace tells how many map updates reached the screen.
//
//   npm run build && npm run preview   (other terminal)
//   node scripts/browser/perf.mjs [url] [explorer|locate]
import { launch, sleep } from './cdp.mjs';

const URL_ = process.argv[2] ?? 'http://localhost:4173/';
/** Screen to measure: the explorer, or a Locate game (same map, game HUD and highlights). */
const SCREEN = process.argv[3] ?? 'explorer';
const DURATION_MS = 5000;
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
      ],
    },
  });
  await fn();
  const done = new Promise((r) => (traceDone = r));
  await b.send('Tracing.end');
  await done;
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

async function run(label, viewport, cpuRate) {
  await b.send('Emulation.setDeviceMetricsOverride', viewport);
  await b.send('Page.navigate', {
    url: SCREEN === 'locate' ? `${URL_}?mode=locate&set=europe-extended&seed=1x9k2q` : URL_,
  });
  await sleep(1200);
  // The app opens on home (or on the Locate setup for a game link): enter the screen to measure.
  await b.evaluate(
    SCREEN === 'locate'
      ? `document.querySelector('.button--primary').click()`
      : `[...document.querySelectorAll('.home__mode')].find((el) => el.textContent.includes('Explorar')).click()`,
  );
  await sleep(1500);
  await b.evaluate(`document.querySelector('[aria-label="Acercar"]').click()`);
  await sleep(600);
  await b.send('Emulation.setCPUThrottlingRate', { rate: cpuRate });
  let inputs = 0;
  const events = await trace(async () => {
    inputs = await driveInPage(DURATION_MS);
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
const results = [
  await run('desktop 1280×800, CPU ×1', desktop, 1),
  await run('desktop 1280×800, CPU ×4', desktop, 4),
  await run('phone emulation 390×844 @3x, CPU ×1', phone, 1),
  await run('phone emulation 390×844 @3x, CPU ×4', phone, 4),
];
console.table(results);
b.close();
process.exit(0);
