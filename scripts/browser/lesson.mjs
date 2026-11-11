// Browser checks of the S7 lesson player on the built app (see README.md): the map takes most of
// the screen (L1); right, wrong (answer, what was tapped, comes back) and retry read in light and
// dark (L2); every format works — locate with and without highlights, flag and capital multiple
// choice, flag/capital → map, matching, place — and leaving asks first (L3); Rumbo tones share one
// timbre and never overlap (L4, through an instrumented AudioContext); console errors.
// Screenshots: scripts/browser/out/lesson-*.png (iPhone SE, iPhone 15, dark).
//
//   npm run build && npm run preview   (other terminal)
//   node scripts/browser/lesson.mjs [outDir] [url]
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, sleep } from './cdp.mjs';
import { createLessonBot, data } from './lessonBot.mjs';

const [outDir = 'scripts/browser/out', base = 'http://localhost:4173/'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const { idByName } = data;

const b = await launch({ port: 9430 });
process.on('exit', () => b.close());
const results = [];
const check = (name, ok, info = '') => {
  const line = `${ok ? 'PASS' : 'FAIL'} ${name} ${info}`;
  results.push(line);
  console.log(line);
};
const errors = [];
await b.send('Runtime.enable');
await b.send('Page.enable');
b.on((m) => {
  if (m.method === 'Runtime.exceptionThrown')
    errors.push(String(m.params.exceptionDetails.exception?.description));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    errors.push(JSON.stringify(m.params.args).slice(0, 300));
});
const js = (expr) => b.evaluate(expr);
const has = (sel) => js(`!!document.querySelector(${JSON.stringify(sel)})`);
const text = (sel) => js(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? null`);
const waitFor = async (sel, ms = 15000) => {
  for (let t = 0; t < ms && !(await has(sel)); t += 200) await sleep(200);
  return has(sel);
};
const shot = async (name) => {
  const { data: png } = await b.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${outDir}/lesson-${name}.png`, Buffer.from(png, 'base64'));
};
const bot = createLessonBot(b, { shot });
const viewport = (width, height) =>
  b.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 3,
    mobile: true,
  });
const scheme = (value) =>
  b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] });

// An AudioContext that records every tone: oscillator types and the master gains' fades.
await b.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => {
    const log = (window.__tones = []);
    class FakeContext {
      constructor() { this.currentTime = 0; this.destination = {}; this.state = 'running'; }
      resume() {}
      createOscillator() { const o = { type: 'sine', frequency: { value: 0 }, connect() {}, start() { log.push({ osc: o.type, f: o.frequency.value, t: performance.now() }); }, stop() {} }; return o; }
      createGain() { const g = { gain: { setValueAtTime() {}, linearRampToValueAtTime(v) { if (v === 0) g.fades = (g.fades || 0) + 1; } }, connect() {} }; (window.__gains = window.__gains || []).push(g); return g; }
    }
    window.AudioContext = FakeContext;
    window.webkitAudioContext = FakeContext;
  })();`,
});

const T = Date.now() - 3_600_000;
const session = (n, x, k) => ({
  i: `lesson${String(k).padStart(8, '0')}`,
  t: T + k * 1000,
  z: new Date().getTimezoneOffset(),
  m: 'mixed',
  g: 'europe-extended',
  s: '1',
  v: 1,
  x,
  o: 'path',
  n,
  q: 1,
  a: [['ESP', 0, 0, 'tf', 0]],
});
/** Opens the app with lessons 1..done of Anclas completed and starts the next one. */
const openLesson = async (done) => {
  const doc = {
    schema: 2,
    sessions: Array.from({ length: done }, (_, i) => session(`eu.anchors.${i + 1}`, 'lesson', i)),
  };
  await b.send('Page.navigate', { url: base });
  await sleep(400);
  await js(
    `localStorage.clear(); localStorage.setItem('geo-app:progress', ${JSON.stringify(JSON.stringify(doc))}); localStorage.setItem('geo-app:settings', '{"muted":false}')`,
  );
  await b.send('Page.reload');
  if (done === 0) {
    await waitFor('.learning--welcome');
    await js(
      `[...document.querySelectorAll('button')].find((el) => el.innerText.trim() === 'Empezar').click()`,
    );
  } else {
    await waitFor('.path__cta');
    await js(`document.querySelector('.path__cta').click()`);
  }
  await waitFor('.lesson');
  await js(`document.fonts.ready`);
  await sleep(300);
};
/** Plays exercises until `want(ex)` holds for the current one (or the lesson ends). */
const until = async (want, max = 40) => {
  for (let i = 0; i < max; i++) {
    const ex = await bot.exerciseNow();
    if (ex.kind === 'none' || want(ex)) return ex;
    await bot.playExercise();
  }
  return bot.exerciseNow();
};
const skipPresent = () => until((ex) => ex.kind !== 'present');
/** Contrast of a sheet's title, detail and button against their backgrounds. */
const sheetContrast = () =>
  js(`(() => {
    const parse = (c) => c.match(/[\\d.]+/g).map(Number).slice(0, 3);
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const ratio = (a, b) => { const x = lum(parse(a)), y = lum(parse(b)); return +((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2); };
    const sheet = document.querySelector('.feedback'); const bg = getComputedStyle(sheet).backgroundColor;
    const c = (sel) => { const el = sheet.querySelector(sel); return el ? ratio(getComputedStyle(el).color, bg) : null; };
    const btn = sheet.querySelector('.feedback__continue');
    return { title: c('.feedback__title'), detail: c('.feedback__detail'), button: ratio(getComputedStyle(btn).color, getComputedStyle(btn).backgroundColor) };
  })()`);
const aa = (r) => r.title >= 4.5 && (r.detail === null || r.detail >= 4.5) && r.button >= 4.5;

// ---------- 1. Lesson 1 on three screens: locate with highlights, right, wrong, retry. ----------
for (const [w, h, label, dark] of [
  [375, 667, 'se', false],
  [390, 844, 'iphone', false],
  [390, 844, 'dark', true],
]) {
  await viewport(w, h);
  await scheme(dark ? 'dark' : 'light');
  await openLesson(0);
  const ex = await skipPresent();
  await bot.settled(bot.LESSON_MAP);
  const mapShare = await js(
    `document.querySelector('.lesson__map').getBoundingClientRect().height / innerHeight`,
  );
  check(`L1 ${label}: the map takes ≥ 70 % of the height`, mapShare >= 0.7, mapShare.toFixed(2));
  check(
    `L3 ${label}: lesson 1 asks to tap a country among highlighted ones`,
    ex.kind === 'tap' && /^Toca /.test(ex.prompt) && (await has('.lesson__map .map__hl--selected')),
    ex.prompt,
  );
  await shot(`${label}-question`);

  // Right: a short sheet with «Continuar», then the lesson moves on by itself.
  const asked = idByName[ex.prompt.slice(5)];
  await bot.tapCountry(asked);
  await sleep(260);
  const right = {
    title: await text('.feedback__title'),
    button: await has('.feedback--right .feedback__continue'),
  };
  const rc = await sheetContrast();
  check(
    `L2 ${label}: a right answer shows «¡Correcto!» with «Continuar»`,
    right.title === '¡Correcto!' && right.button,
    JSON.stringify(right),
  );
  check(`L2 ${label}: the right sheet reads AA`, aa(rc), JSON.stringify(rc));
  await shot(`${label}-right`);
  await sleep(1200);
  check(
    `L3 ${label}: after a right answer the lesson moves on by itself`,
    !(await has('.feedback')),
  );

  // Wrong: the first unaided tap, missed on purpose.
  const tf = await until((e) => e.kind === 'tap');
  const miss = await bot.visibleOther(idByName[tf.prompt.slice(5)] ?? null);
  await bot.click(miss[1], miss[2]);
  await sleep(300);
  const wrongTitle = await text('.feedback__title');
  const wrongDetail = (await text('.feedback__detail')) ?? '';
  const wc = await sheetContrast();
  check(
    `L2 ${label}: a wrong tap names the answer, the country tapped and says it comes back`,
    /^Era /.test(wrongTitle ?? '') &&
      /^Tocaste .+\. Volverá al final de la lección\.$/.test(wrongDetail),
    `${wrongTitle} · ${wrongDetail}`,
  );
  check(`L2 ${label}: the wrong sheet reads AA`, aa(wc), JSON.stringify(wc));
  await shot(`${label}-wrong`);
  await bot.continueFeedback();
  await sleep(300);
  const again = await until((e) => e.retry);
  check(
    `L3 ${label}: the missed exercise comes back marked «Otra vez»`,
    again.retry === true && (await text('.lesson__again')) === 'Otra vez',
  );
  if (label === 'iphone') {
    await bot.playLesson();
    const tones = await js(`window.__tones.map((t) => t.osc)`);
    check(
      'L4 lesson 1: every Rumbo tone is a triangle (one family)',
      tones.length > 0 && tones.every((t) => t === 'triangle'),
      `${tones.length} notes`,
    );
    const fades = await js(`(window.__gains || []).filter((g) => g.fades).length`);
    check(
      'L4 lesson 1: each new sound fades the previous one (no overlaps)',
      fades > 0,
      `${fades} fades`,
    );
    check('L3 lesson 1 ends on its end screen', await waitFor('.ending', 4000));
  }
}
await scheme('light');
await viewport(390, 844);

// ---------- 2. Lesson 2: flag multiple choice, flag → map, matching. ----------
await openLesson(1);
const mc = await until((e) => e.kind === 'choice' && !e.retry);
check(
  'L3 lesson 2: a flag multiple-choice question',
  mc.kind === 'choice' && mc.options.length >= 2,
  mc.prompt,
);
await shot('iphone-choice');
await scheme('dark');
await sleep(200);
await shot('dark-choice');
await scheme('light');
await bot.playExercise();
const fm = await until((e) => e.kind === 'tap' && !!e.flag);
check(
  'L3 lesson 2: flag → map shows the flag and is answered on the map',
  fm.kind === 'tap' && !!fm.flag,
);
await bot.playExercise();
const match = await until((e) => e.kind === 'match');
check('L3 lesson 2: matching flags', match.kind === 'match' && match.left.length >= 2);
await bot.playExercise();
await bot.playLesson();
check('L3 lesson 2 ends on its end screen', await waitFor('.ending', 4000));

// ---------- 3. Lesson 3: capital multiple choice and capital → map. ----------
await openLesson(2);
const kc = await until((e) => e.kind === 'choice' && /capital/i.test(e.prompt));
check('L3 lesson 3: a capital multiple-choice question', kc.kind === 'choice', kc.prompt);
await bot.playExercise();
const km = await until((e) => e.kind === 'tap' && /capital/.test(e.prompt));
check('L3 lesson 3: capital → map', km.kind === 'tap', km.prompt);
await bot.playLesson();
check('L3 lesson 3 ends on its end screen', await waitFor('.ending', 4000));

// ---------- 4. Lesson 4: Place inside the lesson, and leaving. ----------
for (const [w, h, label, dark] of [
  [375, 667, 'se', false],
  [390, 844, 'iphone', false],
  [390, 844, 'dark', true],
]) {
  await viewport(w, h);
  await scheme(dark ? 'dark' : 'light');
  await openLesson(3);
  const place = await bot.exerciseNow();
  check(`L3 ${label}: lesson 4 starts with Place inside the lesson`, place.kind === 'place');
  await bot.settled(bot.PLACE_MAP);
  await shot(`${label}-place`);
}
await scheme('light');
await viewport(390, 844);
await openLesson(3);
await bot.playExercise();
await js(`document.querySelector('.lesson__exit').click()`);
await sleep(200);
const confirm = (await text('.lesson__confirm')) ?? '';
check(
  'L3 leaving with answers asks first and says the lesson restarts',
  /queda guardado/.test(confirm) && /desde el principio/.test(confirm),
  confirm.slice(0, 80),
);
await js(
  `[...document.querySelectorAll('.lesson__confirm button')].find((el) => el.innerText.trim() === 'Sí').click()`,
);
check('L3 «Sí» goes back to the path', await waitFor('.path', 3000));

check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
const failed = results.filter((r) => r.startsWith('FAIL'));
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length > 0 ? 1 : 0);
