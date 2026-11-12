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
import { pieceOf } from '../../src/core/geo/piece.ts';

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
      createGain() { const ctx = this; const g = { gain: { setValueAtTime() {}, linearRampToValueAtTime(v) { if (v === 0) g.fades = (g.fades || 0) + 1; } }, connect(to) { if (to === ctx.destination) g.master = true; } }; (window.__gains = window.__gains || []).push(g); return g; }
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
    // Masters only: a note's own gain also ramps to 0 when it ends.
    const fades = await js(
      `(() => { const m = (window.__gains || []).filter((g) => g.master); return m.length > 1 && m.slice(0, -1).every((g) => g.fades === 1) ? m.length - 1 : 0; })()`,
    );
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
await viewport(375, 667);
await sleep(300);
await shot('se-choice');
await viewport(390, 844);
await sleep(300);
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
// Review C1: one wrong pair, then the rest solved: «Continuar» must appear and move on.
await js(`document.querySelector('.match__column:first-child .match__item').click()`);
await sleep(80);
await js(`(() => { const first = document.querySelector('.match__column:first-child .match__item').innerText.trim();
  const rights = [...document.querySelectorAll('.match__column:last-child .match__item')];
  rights[rights.length - 1].click(); })()`);
await sleep(500);
await bot.playExercise();
await sleep(400);
const afterMatch = await bot.exerciseNow();
check(
  'review C1: after a match with a mistake, «Continuar» appears and the lesson moves on',
  afterMatch.kind !== 'match',
  afterMatch.kind,
);
await bot.playLesson();
check('L3 lesson 2 ends on its end screen', await waitFor('.ending', 4000));

// Review I1: right after «Continuar», a tap on the next exercise is ignored for a moment.
{
  const { idByName, idByFlag, capitalOf } = data;
  const flagOf = (src) => idByFlag[src?.replace(/^.*?(flags\/)/, '$1')] ?? null;
  let tested = false;
  // Walk the lesson until a choice follows a choice (reopen it only when it ends).
  for (let attempt = 0; attempt < 14 && !tested; attempt++) {
    if (attempt === 0 || !(await has('.lesson'))) await openLesson(1);
    const ex = await until((e) => e.kind === 'choice' && !e.retry);
    if (ex.kind !== 'choice') continue;
    const a = bot.answerOf(ex);
    const n = ex.options.findIndex((o) =>
      a.by === 'flag'
        ? flagOf(o.src) === a.id
        : a.by === 'capital'
          ? o.text === capitalOf(a.id)
          : idByName[o.text] === a.id,
    );
    await sleep(320); // a person's pace: past the player's 300 ms guard
    await js(`document.querySelectorAll('.choice__option')[${n}].click()`);
    await sleep(200);
    if (!(await has('.feedback__continue'))) continue;
    const before =
      (await js(`JSON.parse(localStorage.getItem('geo-app:progress')).sessions.at(-1).a.length`)) ??
      0;
    await js(`document.querySelector('.feedback__continue').click()`);
    await sleep(40); // the next exercise renders on the next frame (still inside the guard)
    const next = await js(`!!document.querySelector('.choice__option:not(:disabled)')`);
    if (!next) continue;
    await js(`document.querySelector('.choice__option:not(:disabled)').click()`);
    await sleep(500);
    const after = await js(
      `JSON.parse(localStorage.getItem('geo-app:progress')).sessions.at(-1).a.length`,
    );
    check(
      'review I1: a tap on the next question right after «Continuar» records nothing',
      after === before && !(await has('.feedback')),
      `${before} → ${after}`,
    );
    tested = true;
  }
  if (!tested) check('review I1: found a choice after a choice to test', false);
}

// Review I3: on a small screen, after a wrong country → flag, the revealed flag is above the sheet.
{
  await viewport(320, 568);
  let tested = false;
  for (let attempt = 0; attempt < 4 && !tested; attempt++) {
    await openLesson(1);
    const ex = await until(
      (e) => e.kind === 'choice' && e.options.length === 4 && e.options.every((o) => o.src),
    );
    if (ex.kind !== 'choice') continue;
    const a = bot.answerOf(ex);
    const { idByFlag } = data;
    const wrong = ex.options.findIndex(
      (o) => idByFlag[o.src.replace(/^.*?(flags\/)/, '$1')] !== a.id,
    );
    await js(`document.querySelectorAll('.choice__option')[${wrong}].click()`);
    await sleep(700);
    const g = await js(
      `(() => { const r = document.querySelector('.choice__option--revealed').getBoundingClientRect(); const s = document.querySelector('.feedback').getBoundingClientRect(); return [Math.round(r.bottom), Math.round(s.top)]; })()`,
    );
    check(
      'review I3 320×568: the revealed flag stays above the feedback sheet',
      g[0] <= g[1],
      g.join(' ≤ '),
    );
    await shot('320-flag-wrong');
    tested = true;
  }
  if (!tested) check('review I3: found a four-flag question to test', false);
  await viewport(390, 844);
}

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

// S7 corte 3: on small screens, a country revealed on the map after a miss is framed above the
// sheet. Every unaided tap of lesson 1 is missed on purpose; after the camera settles, the share of
// the country's main body (Place's rule: without remote islands) above the sheet is measured. At
// 320×568 Italy, at the bottom edge of the map, cannot clear the sheet whole (the map may not leave
// the screen): there its label point, inside the mainland, must be above the sheet and ≥ 80 % of
// the body visible; at 375×667 ≥ 95 % (Italy: 98 %).
const MAIN = { kind: 'main-cluster', maxGapKm: 400 };
for (const [w, h, min] of [
  [320, 568, 0.8],
  [375, 667, 0.95],
]) {
  await viewport(w, h);
  await openLesson(0);
  const seen = [];
  for (let i = 0; i < 40; i++) {
    const ex = await bot.exerciseNow();
    if (ex.kind === 'none') break;
    if (ex.kind !== 'tap' || ex.flag || ex.retry || /capital/i.test(ex.prompt)) {
      await bot.playExercise();
      continue;
    }
    const id = idByName[ex.prompt.slice(5)] ?? null;
    const miss = await bot.visibleOther(id);
    await sleep(320);
    await bot.click(miss[1], miss[2]);
    await sleep(200);
    await bot.settled(bot.LESSON_MAP);
    const country = data.d.countries.find((c) => c.id === id);
    const box = pieceOf(country, MAIN, data.d.projection.kmPerUnit).bbox;
    const c = await bot.camera(bot.LESSON_MAP);
    const [map, sheet] = await js(
      `[document.querySelector('.lesson__map').getBoundingClientRect().bottom, document.querySelector('.feedback')?.getBoundingClientRect().top ?? null]`,
    );
    if (sheet === null) continue;
    const y0 = box[1] * c.k + c.y;
    const y1 = Math.min(box[3] * c.k + c.y, map);
    const above = Math.max(0, Math.min(y1, sheet) - y0) / Math.max(1, y1 - y0);
    const label = country.labelPoint[1] * c.k + c.y < sheet;
    seen.push([ex.prompt.slice(5), +above.toFixed(2), label]);
    await bot.continueFeedback();
    await sleep(300);
  }
  check(
    `reveal ${w}×${h}: each country revealed after a miss is framed above the sheet (≥ ${min * 100} %)`,
    seen.length >= 3 && seen.every(([, a, label]) => a >= min && label),
    seen.map(([n, a, l]) => `${n} ${a}${l ? '' : ' (label hidden)'}`).join(', '),
  );
}
await viewport(390, 844);

check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
const failed = results.filter((r) => r.startsWith('FAIL'));
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length > 0 ? 1 : 0);
