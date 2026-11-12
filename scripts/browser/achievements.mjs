// Browser checks of achievements wherever they happen (S7, pending issues of the end of stage), on
// the built app (see README.md). Each scenario seeds a progress log in which one Anclas item is a
// single right answer away from "Dominado" (every other item already there, on different days):
//
//   A. reopening the app with a gold never shown: the path shows the short banner, once;
//   B. gold reached in an Arcade game (Locate): the banner at its results, then never again;
//   C. gold reached in a practice (Banderas): the banner at its end;
//   D. gold reached in a normal lesson (Anclas lesson 1 replayed): the full celebration;
//      then a day change with the celebration open changes nothing and plays nothing;
//   E. a section exam that gilds Anclas but not the section: the section stamp with Anclas gold
//      beside it (several achievements in one session);
//   F. reduced motion with sound on: the stamp's thump starts at once.
//
//   npm run build && npm run preview   (other terminal)
//   node scripts/browser/achievements.mjs [outDir] [url]

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, sleep } from './cdp.mjs';
import { createLessonBot, data } from './lessonBot.mjs';

const [outDir = 'scripts/browser/out', base = 'http://localhost:4173/'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const b = await launch({ port: 9433 });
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
  writeFileSync(`${outDir}/${name}.png`, Buffer.from(png, 'base64'));
};
const bot = createLessonBot(b, { shot: async () => {} });
const clickButton = (label, scope = 'document') =>
  js(
    `(() => { const el = [...((${scope}) ?? document).querySelectorAll('button')].find((el) => el.innerText.replace(/\\s+/g, ' ').trim() === ${JSON.stringify(label)} || el.getAttribute('aria-label') === ${JSON.stringify(label)}); el?.click(); return !!el; })()`,
  );
await b.send('Emulation.setDeviceMetricsOverride', {
  width: 390,
  height: 844,
  deviceScaleFactor: 2,
  mobile: true,
});
const media = (reduced) =>
  b.send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: 'light' },
      { name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' },
    ],
  });
await media(false);

// An AudioContext that records every voice: type, frequency and when it starts (context time 0).
await b.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => {
    const log = (window.__tones = []);
    class FakeContext {
      constructor() { this.currentTime = 0; this.destination = {}; this.state = 'running'; }
      resume() {}
      createOscillator() {
        const v = { type: 'sine', f: 0, at: null };
        return { set type(t) { v.type = t; }, get type() { return v.type; }, frequency: { set value(f) { v.f = f; }, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start(when) { v.at = when; log.push({ ...v }); }, stop() {} };
      }
      createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} }; }
    }
    window.AudioContext = FakeContext;
    window.webkitAudioContext = FakeContext;
  })();`,
});
const tones = () => js(`window.__tones.slice()`);
const octave = (list) => list.some((v) => v.type === 'triangle' && Math.round(v.f) === 1568);

// ---------- Seeds ----------
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.now();
const ANCHORS = ['ESP', 'FRA', 'ITA', 'DEU', 'GBR'];
const DAYS = [34, 27, 19, 10, 2];
let k = 0;
const session = (n, x, t, a) => ({
  i: `seed${String(k++).padStart(8, '0')}`,
  t,
  z: new Date(t).getTimezoneOffset(),
  m: 'mixed',
  g: 'europe-extended',
  s: '1',
  v: 1,
  x,
  o: 'path',
  n,
  q: a.length,
  a,
});
/** Anclas lessons 1–4 and its challenge, passed a month ago. */
const completed = () => [
  ...[1, 2, 3, 4].map((n) =>
    session(`eu.anchors.${n}`, 'lesson', NOW - 34 * DAY - HOUR, [['ESP', 0, 0, 'tf', 0]]),
  ),
  session(
    'eu.anchors.c',
    'challenge',
    NOW - 34 * DAY - HOUR / 2,
    Array.from({ length: 15 }, () => ['ESP', 0, 0, 'tf', 0]),
  ),
];
/**
 * Every Anclas item right on five days a month apart (alternating which direction of flags and
 * capitals comes first: only the first answer of a day counts), except `short`: its skill only on
 * the first `days` of them, so one more right answer today makes it "Dominado" (location: 2 days,
 * strong evidence; flags: 3 days, medium).
 */
const mastery = (short) =>
  DAYS.map((days, i) =>
    session(
      'eu.practice.location',
      'practice',
      NOW - days * DAY,
      ANCHORS.flatMap((id) =>
        (i % 2 === 0 ? ['tf', 'fc', 'cf', 'kc', 'ck', 'pl'] : ['tf', 'cf', 'fc', 'ck', 'kc', 'pl'])
          .filter(
            (f) => !(short && id === short.id && short.formats.includes(f) && i >= short.days),
          )
          .map((f) => [id, 0, 0, f, 0]),
      ),
    ),
  );
const LOCATION = (id) => ({ id, formats: ['tf'], days: 2 });
const FLAG = (id) => ({ id, formats: ['fc', 'cf'], days: 3 });
const open = async (sessions, { seen, search = '' } = {}) => {
  await b.send('Page.navigate', { url: base });
  await sleep(400);
  const doc = { schema: 2, sessions };
  await js(
    `localStorage.clear(); localStorage.setItem('geo-app:progress', ${JSON.stringify(JSON.stringify(doc))}); localStorage.setItem('geo-app:settings', '{"muted":false}');` +
      (seen
        ? ` localStorage.setItem('geo-app:passport-seen', ${JSON.stringify(JSON.stringify({ v: 1, seen }))});`
        : ''),
  );
  await b.send('Page.navigate', { url: base + search });
  await sleep(900);
  await js(`document.fonts.ready`);
};
const seenNow = () => js(`JSON.parse(localStorage.getItem('geo-app:passport-seen'))?.seen ?? null`);

// ---------- A. Reopening with a gold never shown. ----------
await open([...completed(), ...mastery(null)], { seen: { 'unit:anchors': 'earned' } });
check('A the app opens on the path', await waitFor('.path'));
check(
  'A the gold never shown waits on the path, as the short banner',
  (await waitFor('.achievement', 3000)) &&
    (await text('.achievement__title')) === '¡Etapa Anclas dominada!',
  await text('.achievement'),
);
check('A its sound is gold (with the octave)', octave(await tones()));
await shot('achievement-reopen');
check(
  'A shown is recognised: the record has it before any button is pressed',
  (await seenNow())?.['unit:anchors'] === 'gold',
  JSON.stringify(await seenNow()),
);
// Ignoring the banner: to Perfil and back to the path, it does not come (nor sound) again.
const heard = (await tones()).length;
await clickButton('Perfil');
await waitFor('.profile');
await clickButton('Aprender');
await waitFor('.path');
await sleep(400);
check(
  'A ignored and back on the path: not shown nor heard again',
  !(await has('.achievement')) && (await tones()).length === heard,
);
await b.send('Page.reload');
await sleep(1200);
await js(
  `localStorage.setItem('geo-app:passport-seen', JSON.stringify({ v: 1, seen: { 'unit:anchors': 'earned' } }))`,
);
await b.send('Page.reload');
await sleep(1200);
await waitFor('.achievement', 3000);
await clickButton('Cerrar');
await sleep(200);
check('A «Cerrar» recognises it', (await seenNow())?.['unit:anchors'] === 'gold');
await b.send('Page.reload');
await sleep(1200);
check(
  'A reopened again: nothing to celebrate twice',
  (await waitFor('.path')) && !(await has('.achievement')),
);

// ---------- B. Gold in an Arcade game (Locate). ----------
// Find a seed whose first question is an Anclas country (games are reproducible by seed).
let seedFound = null;
let target = null;
for (let seed = 1; seed <= 60 && !seedFound; seed++) {
  await b.send('Page.navigate', { url: `${base}?mode=locate&seed=${seed}` });
  await sleep(900);
  await clickButton('Empezar');
  await sleep(700);
  const id = data.idByName[(await text('.game__country')) ?? ''];
  if (ANCHORS.includes(id)) [seedFound, target] = [seed, id];
}
check(
  'B found a Locate seed that asks an Anclas country first',
  !!seedFound,
  `${seedFound} ${target}`,
);
await open([...completed(), ...mastery(LOCATION(target))], {
  search: `?mode=locate&seed=${seedFound}`,
});
await clickButton('Empezar');
await sleep(900);
const view = async () => {
  const [t, r] = await js(`(() => {
    const svg = document.querySelector('.map__svg'); const r = svg.getBoundingClientRect();
    return [svg.querySelector('g').getAttribute('transform'), [r.left, r.top, r.right, r.bottom]]; })()`);
  const [kk, , , , x, y] = t
    .match(/matrix\(([^)]+)\)/)[1]
    .split(/[ ,]+/)
    .map(Number);
  const at = (id) => {
    const [px, py] = data.get(id).labelPoint;
    return [px * kk + x + r[0] + 1, py * kk + y + r[1]];
  };
  const visible = (id) => {
    const [px, py] = at(id);
    return px > r[0] + 30 && px < r[2] - 90 && py > r[1] + 30 && py < r[3] - 60;
  };
  return { at, visible };
};
const tapOn = async (id) => {
  const v = await view();
  const [px, py] = v.at(id);
  await bot.click(px, py);
};
/** A country on screen, not `q`, not of Anclas, not tried yet for this question. */
const missFor = async (q, tried) => {
  const v = await view();
  return data.d.countries
    .map((c) => c.id)
    .find((id) => id !== q && !ANCHORS.includes(id) && !tried.has(id) && v.visible(id));
};
const before = (await tones()).length;
// Anclas right (a miss would be a lapse); any other country missed on purpose, on a different
// country on screen at each attempt (the same one twice is not a new attempt).
let last = null;
let tried = new Set();
for (let i = 0; i < 80 && !(await has('.results')); i++) {
  const q = data.idByName[(await text('.game__country')) ?? ''];
  if (!q) {
    await js(`document.querySelector('.game__feedback .button')?.click()`);
    await sleep(500);
    continue;
  }
  if (q !== last) tried = new Set();
  last = q;
  if (ANCHORS.includes(q)) {
    // Like a player: back to the whole of Europe when the country is off screen.
    if (!(await view()).visible(q)) {
      await clickButton('Encuadrar Europa');
      await sleep(500);
    }
    await tapOn(q);
  } else {
    let miss = await missFor(q, tried);
    if (!miss) {
      // Zoomed in on a small country: back to Europe, where there is plenty to miss on.
      await clickButton('Encuadrar Europa');
      await sleep(500);
      miss = await missFor(q, tried);
    }
    if (miss) {
      tried.add(miss);
      await tapOn(miss);
    }
  }
  await sleep(600);
  await js(`document.querySelector('.game__feedback .button')?.click()`);
  await sleep(1300);
}
check(
  'B at the results of the game, the banner: «¡Etapa Anclas dominada!»',
  (await waitFor('.achievement', 4000)) &&
    (await text('.achievement__title')) === '¡Etapa Anclas dominada!',
  ((await text('body')) ?? '').replace(/\s+/g, ' ').slice(0, 160),
);
check('B the banner shows the Anclas emblem in gold', await has('.achievement .emblem--gold'));
check('B its sound has the octave', octave((await tones()).slice(before)));
await shot('achievement-arcade');
await clickButton('Ver pasaporte');
check(
  'B «Ver pasaporte» opens Perfil with Anclas gold',
  (await waitFor('.profile', 3000)) && (await has('.passport__stamp--gold')),
);
await clickButton('Aprender');
await sleep(500);
check(
  'B back on the path: not celebrated again',
  (await waitFor('.path')) && !(await has('.achievement')),
);

// ---------- C. Gold in a practice (Banderas). ----------
await open([...completed(), ...mastery(FLAG('ESP'))]);
await js(
  `[...document.querySelectorAll('.chips__chip')].find((el) => /Banderas/.test(el.innerText))?.click()`,
);
await waitFor('.practice');
await clickButton('Practicar');
await waitFor('.lesson');
await sleep(320);
await bot.playLesson();
check(
  'C at the end of the practice, the banner: «¡Etapa Anclas dominada!»',
  (await waitFor('.achievement', 4000)) &&
    (await text('.achievement__title')) === '¡Etapa Anclas dominada!' &&
    (await has('.ending')),
  ((await text('body')) ?? '').replace(/\s+/g, ' ').slice(0, 160),
);
await shot('achievement-practice');

// ---------- D. Gold in a normal lesson; then a day change with the celebration open. ----------
await open([...completed(), ...mastery(LOCATION('ESP'))]);
await waitFor('.path__node');
await js(`document.querySelector('.path__node').click()`); // Anclas lesson 1, replayed
await waitFor('.lesson');
await sleep(320);
await bot.playLesson();
check(
  'D a lesson that gilds Anclas ends on its full celebration, gold',
  (await waitFor('.celebration--gold', 4000)) &&
    (await text('.celebration__title')) === '¡Etapa Anclas dominada!',
  await text('.celebration__title'),
);
const figures = () =>
  js(
    `[...document.querySelectorAll('.celebration__figure')].map((f) => f.innerText.replace(/\\s+/g, ' ')).join(' | ')`,
  );
const shown = [await text('.celebration__title'), await figures()];
check('D not a challenge: no «a la primera» figure', !/a la primera/.test(shown[1]), shown[1]);
await sleep(1800);
const tonesBefore = (await tones()).length;
await js(`(() => {
  const D = Date, shift = 86_400_000;
  class Later extends D { constructor(...a) { if (a.length === 0) super(D.now() + shift); else super(...a); } static now() { return D.now() + shift; } }
  window.Date = Later;
  document.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new Event('focus'));
})()`);
await sleep(800);
check(
  'D a new local day with the celebration open: same content, no sound again',
  (await text('.celebration__title')) === shown[0] &&
    (await figures()) === shown[1] &&
    (await tones()).length === tonesBefore,
  `${await figures()} · tones ${tonesBefore}→${(await tones()).length}`,
);
await shot('achievement-lesson');

// ---------- E. A section exam that gilds Anclas but not the section. ----------
await open(mastery(null));
await waitFor('.path');
await js(`document.querySelector('.path__unit--exam .path__skip').click()`);
await waitFor('.lesson');
await sleep(320);
await bot.playLesson();
await waitFor('.celebration', 4000);
await sleep(1700);
const also = await text('.celebration__also');
check(
  'E the exam: the section stamped (not gold), Anclas gold beside it',
  (await text('.celebration__title')) === '¡Sección Europa esencial sellada!' &&
    !(await has('.celebration--gold')) &&
    /Etapa Anclas dominada/.test(also ?? ''),
  `${await text('.celebration__title')} · ${also}`,
);
const seenAfterExam = await seenNow();
check(
  'E every achievement of the exam is recognised at once',
  seenAfterExam?.['section:s1'] === 'earned' &&
    seenAfterExam?.['unit:anchors'] === 'gold' &&
    seenAfterExam?.['unit:central'] === 'earned',
  JSON.stringify(seenAfterExam),
);
await shot('achievement-exam');
await clickButton('Volver a la ruta');
check(
  'E on the path afterwards: no banner',
  (await waitFor('.path')) && !(await has('.achievement')),
);

// ---------- F. Reduced motion with sound on. ----------
await media(true);
await open([...completed(), ...mastery(LOCATION('ESP'))]);
await waitFor('.path__node');
await js(`document.querySelector('.path__node').click()`);
await waitFor('.lesson');
await sleep(320);
const mark = (await tones()).length;
await bot.playLesson();
await waitFor('.celebration', 4000);
await sleep(300);
const stampTones = (await tones()).slice(mark).filter((v) => v.type === 'sine');
check(
  'F reduced motion, sound on: the thump starts at once (no wait for a landing)',
  stampTones.length > 0 && stampTones.at(-1).at === 0,
  JSON.stringify(stampTones),
);
check(
  'F reduced motion: nothing animates',
  (await js(`document.getAnimations().filter((a) => a.playState === 'running').length`)) === 0,
);
await media(false);

// ---------- G. Importing a backup: what it brings was recognised where it was earned. ----------
const backup = `${outDir}/achievements-backup.json`;
writeFileSync(backup, JSON.stringify({ schema: 2, sessions: [...completed(), ...mastery(null)] }));
await open([session('eu.practice.flag', 'practice', NOW - HOUR, [['POL', 0, 0, 'fc', 0]])]);
await waitFor('.path');
await clickButton('Perfil');
await waitFor('.profile');
await clickButton('Copia de seguridad');
await waitFor('input[type=file]');
const { root } = await b.send('DOM.getDocument');
const { nodeId } = await b.send('DOM.querySelector', {
  nodeId: root.nodeId,
  selector: 'input[type=file]',
});
await b.send('DOM.setFileInputFiles', { nodeId, files: [join(process.cwd(), backup)] });
await sleep(900);
await clickButton('Aprender');
await waitFor('.path');
await sleep(500);
check(
  'G after importing a passport with Anclas gold: no banner, recognised as already seen',
  !(await has('.achievement')) && (await seenNow())?.['unit:anchors'] === 'gold',
  JSON.stringify(await seenNow()),
);

check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
const failed = results.filter((r) => r.startsWith('FAIL'));
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length > 0 ? 1 : 0);
