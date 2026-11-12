// Browser checks of the end of a stage (S7 corte 3) on the built app (see README.md): passing the
// Anclas challenge stamps it «COMPLETADA» with its figures and no mastery counter (C1); the way on,
// the path and the passport (C2); a unit already mastered on different days lands gold, with the
// octave (C3); the section exam stamps the section (C4); AA contrast in light and dark, targets
// ≥ 44 px, no horizontal overflow at 320 px, no animation with reduced motion, no sound when muted
// (C5); the passport in Perfil (C6); console errors.
// Screenshots: scripts/browser/out/celebration-*.png and passport-*.png.
//
//   npm run build && npm run preview   (other terminal)
//   node scripts/browser/celebration.mjs [outDir] [url]

import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, sleep } from './cdp.mjs';
import { createLessonBot } from './lessonBot.mjs';

const [outDir = 'scripts/browser/out', base = 'http://localhost:4173/'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const b = await launch({ port: 9432 });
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
const viewport = (width, height) =>
  b.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 3,
    mobile: true,
  });
const media = (dark, reduced = false) =>
  b.send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' },
      { name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' },
    ],
  });
const clickButton = (label, scope = 'document') =>
  js(
    `(() => { const el = [...((${scope}) ?? document).querySelectorAll('button')].find((el) => el.innerText.replace(/\\s+/g, ' ').trim() === ${JSON.stringify(label)}); el?.click(); return !!el; })()`,
  );

// An AudioContext that records every voice: type, frequency, glide.
await b.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => {
    const log = (window.__tones = []);
    class FakeContext {
      constructor() { this.currentTime = 0; this.destination = {}; this.state = 'running'; }
      resume() {}
      createOscillator() {
        const v = { type: 'sine', f: 0, to: null };
        const o = { set type(t) { v.type = t; }, get type() { return v.type; }, frequency: { set value(f) { v.f = f; }, setValueAtTime(f) { v.f = f; }, exponentialRampToValueAtTime(f) { v.to = f; } }, connect() {}, start() { log.push({ ...v }); }, stop() {} };
        return o;
      }
      createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} }; }
    }
    window.AudioContext = FakeContext;
    window.webkitAudioContext = FakeContext;
  })();`,
});

// ---------- Seeds ----------
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.now();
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
const ANCHORS = ['ESP', 'FRA', 'ITA', 'DEU', 'GBR'];
/** Lessons 1–4 of Anclas done, a few hours ago. */
const anchorsLessons = () =>
  [1, 2, 3, 4].map((n) =>
    session(`eu.anchors.${n}`, 'lesson', NOW - 3 * HOUR + n * 1000, [['ESP', 0, 0, 'tf', 0]]),
  );
/**
 * Every Anclas item right and unaided on five days spread over a month, alternating which direction
 * of flags and capitals comes first (only the first answer of a day counts): enough for each to
 * reach "Dominado" by the path's own mastery rules (checked below, not assumed).
 */
const anchorsMastered = () =>
  [34, 27, 19, 10, 2].map((days, i) =>
    session(
      'eu.practice.location',
      'practice',
      NOW - days * DAY,
      ANCHORS.flatMap((id) =>
        (i % 2 === 0
          ? ['tf', 'fc', 'cf', 'kc', 'ck', 'pl']
          : ['tf', 'cf', 'fc', 'ck', 'kc', 'pl']
        ).map((f) => [id, 0, 0, f, 0]),
      ),
    ),
  );
const open = async (sessions, { muted = false } = {}) => {
  await b.send('Page.navigate', { url: base });
  await sleep(400);
  const doc = { schema: 2, sessions };
  await js(
    `localStorage.clear(); localStorage.setItem('geo-app:progress', ${JSON.stringify(JSON.stringify(doc))}); localStorage.setItem('geo-app:settings', '{"muted":${muted}}')`,
  );
  await b.send('Page.reload');
  await sleep(600);
  await js(`document.fonts.ready`);
};
/** Plays the Anclas challenge (lessons 1–4 already done) to its end. */
const playChallenge = async () => {
  await waitFor('.path__cta');
  await js(`document.querySelector('.path__cta').click()`);
  await waitFor('.lesson');
  await sleep(300);
  await bot.playLesson();
  return waitFor('.celebration', 4000);
};

// ---------- Contrast and layout probes ----------
const contrast = () =>
  js(`(() => {
    const parse = (c) => c.match(/[\\d.]+/g).map(Number).slice(0, 3);
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const ratio = (a, b) => { const x = lum(parse(a)), y = lum(parse(b)); return +((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2); };
    const bg = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (!/rgba\\(0, 0, 0, 0\\)|transparent/.test(c)) return c; } return 'rgb(255,255,255)'; };
    const of = (sel) => { const el = document.querySelector(sel); return el ? ratio(getComputedStyle(el).color, bg(el)) : null; };
    return {
      title: of('.celebration__title'), lead: of('.celebration__lead'), eyebrow: of('.celebration__eyebrow'),
      figure: of('.celebration__figure dt'), value: of('.celebration__figure dd'), note: of('.celebration__note'),
      badge: of('.celebration__badge'), next: of('.celebration__next'), link: of('.celebration__link'),
      replay: of('.celebration__replay'), page: of('.passport-page__head'),
    };
  })()`);
const layout = () =>
  js(`(() => {
    const small = [...document.querySelectorAll('.celebration button')].filter((el) => { const r = el.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map((el) => el.innerText.trim());
    const next = document.querySelector('.celebration__next').getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth - innerWidth, small, nextBottom: Math.round(next.bottom), height: innerHeight };
  })()`);
const tones = () => js(`window.__tones.slice()`);
const motif = (list) => list.filter((v) => v.type === 'triangle').map((v) => Math.round(v.f));

// ---------- 1. Completed: three screens, and each link. ----------
for (const [w, h, label, dark, link] of [
  [375, 667, 'se', false, 'next'],
  [390, 844, 'iphone', false, 'passport'],
  [390, 844, 'dark', true, 'path'],
]) {
  await viewport(w, h);
  await media(dark);
  await open(anchorsLessons());
  check(`C1 ${label}: passing the Anclas challenge opens its celebration`, await playChallenge());
  await sleep(1700);
  const body = await text('.celebration');
  const figures = await js(
    `[...document.querySelectorAll('.celebration__figure')].map((f) => f.querySelector('dd').innerText + ' ' + f.querySelector('dt').innerText)`,
  );
  check(
    `C1 ${label}: «¡Etapa Anclas sellada!», «Sección 1 · Etapa 1», stamp COMPLETADA`,
    (await text('.celebration__title')) === '¡Etapa Anclas sellada!' &&
      /^sección 1 · etapa 1$/i.test((await text('.celebration__eyebrow')) ?? '') &&
      (await js(
        `!!document.querySelector('.celebration__hero svg[aria-label="Sello de Anclas: conseguido"]')`,
      )) &&
      (await js(`document.querySelector('.celebration__hero .stamp__band')?.textContent`)) ===
        'COMPLETADA',
  );
  check(
    `C1 ${label}: three figures — 5 countries, first tries of the challenge, days`,
    figures.length === 3 &&
      figures[0] === '5 países' &&
      /^\d+\/\d+ a la primera$/.test(figures[1]) &&
      /^\d+ días?$/.test(figures[2]),
    figures.join(' | '),
  );
  check(
    `C1 ${label}: mastery is the next goal, with no «0/…» counter`,
    !/\b0\s*\/\s*\d+/.test(body) && /Siguiente meta: el sello dorado/.test(body),
    body.replace(/\s+/g, ' ').slice(0, 200),
  );
  const slots = await js(
    `[...document.querySelectorAll('.celebration__slots svg')].map((s) => s.getAttribute('aria-label'))`,
  );
  check(
    `C1 ${label}: the other stages wait on the page`,
    slots.join('|') === 'Sello de Atlántico: pendiente|Sello de Centro: pendiente',
    slots.join('|'),
  );
  const c = await contrast();
  check(
    `C5 ${label}: every text reads AA`,
    Object.values(c).every((r) => r === null || r >= 4.5),
    JSON.stringify(c),
  );
  const l = await layout();
  check(
    `C5 ${label}: targets ≥ 44 px, no horizontal overflow, «Siguiente etapa» on screen`,
    l.small.length === 0 && l.overflow <= 0 && l.nextBottom <= l.height,
    JSON.stringify(l),
  );
  const t = await tones();
  check(
    `C3/L4 ${label}: the stamp sounds — a thump falling in pitch, then G4–D5–G5, no octave`,
    t.some((v) => v.type === 'sine' && v.to !== null && v.to < v.f) &&
      motif(t).slice(-3).join() === '392,587,784' &&
      !motif(t).includes(1568),
    JSON.stringify(t.slice(-5)),
  );
  await shot(`celebration-${label}-completed`);

  // «Repetir sello»: the stamp lands again, with its sound.
  const before = (await tones()).length;
  await clickButton('Repetir sello');
  await sleep(120);
  check(
    `C1 ${label}: «Repetir sello» stamps again`,
    (await tones()).length > before &&
      (await js(`document.querySelector('.celebration__stamp').getAnimations().length`)) > 0,
  );
  await sleep(1500);

  if (link === 'next') {
    const next = (await text('.celebration__next'))?.replace(/\s+/g, ' ').trim();
    check(
      'C2 the main button is «Siguiente etapa · Atlántico»',
      next === 'Siguiente etapa · Atlántico',
      next,
    );
    await js(`document.querySelector('.celebration__next').click()`);
    const opened = await waitFor('.lesson', 4000);
    await sleep(320);
    await bot.playExercise();
    await sleep(300);
    const node = await js(
      `JSON.parse(localStorage.getItem('geo-app:progress')).sessions.at(-1)?.n ?? null`,
    );
    check(
      'C2 «Siguiente etapa» opens the first lesson of Atlántico',
      opened && node === 'eu.atlantic.1',
      node,
    );
  } else if (link === 'passport') {
    await clickButton('Ver pasaporte');
    check('C2 «Ver pasaporte» opens Perfil', await waitFor('.profile', 3000));
    const states = await js(
      `[...document.querySelectorAll('.passport__stamp')].map((li) => li.querySelector('.passport__name').innerText + ':' + li.querySelector('.passport__state').innerText)`,
    );
    check(
      'C6 the passport: Anclas earned, the rest pending, the section last',
      states.join('|') ===
        'Anclas:conseguido|Atlántico:pendiente|Centro:pendiente|Europa esencial:pendiente',
      states.join('|'),
    );
    await js(`document.querySelector('.passport').scrollIntoView({ block: 'start' })`);
    await sleep(200);
    await shot('passport-iphone');
  } else {
    await clickButton('Volver a la ruta');
    check('C2 «Volver a la ruta» goes back to the path', await waitFor('.path', 3000));
    await clickButton('Perfil');
    await waitFor('.profile');
    await js(`document.querySelector('.passport').scrollIntoView({ block: 'start' })`);
    await sleep(200);
    await shot('passport-dark');
  }
}

// ---------- 2. 320 px, reduced motion and muted. ----------
await viewport(320, 568);
await media(false, true);
await open(anchorsLessons(), { muted: true });
await playChallenge();
await sleep(100);
const anims = await js(`document.getAnimations().filter((a) => a.playState === 'running').length`);
const stampOpacity = await js(
  `getComputedStyle(document.querySelector('.celebration__stamp')).opacity`,
);
check(
  'C5 reduced motion: nothing animates, the stamp is already down',
  anims === 0 && stampOpacity === '1',
  `${anims} ${stampOpacity}`,
);
check('C5 muted: the stamp makes no sound', (await tones()).length === 0);
const small = await layout();
check(
  'C5 320×568: targets ≥ 44 px, no horizontal overflow, the main button on screen',
  small.small.length === 0 && small.overflow <= 0 && small.nextBottom <= small.height,
  JSON.stringify(small),
);
await shot('celebration-320-completed');
await clickButton('Ver pasaporte');
await waitFor('.profile');
await js(`document.querySelector('.passport').scrollIntoView({ block: 'start' })`);
await sleep(200);
await shot('passport-320');
await media(false);

// ---------- 3. Gold: Anclas mastered on different days before its challenge. ----------
await viewport(390, 844);
await open([...anchorsMastered(), ...anchorsLessons()]);
await clickButton('Perfil');
await waitFor('.profile');
const legends = [];
for (const lens of ['Ubicación', 'Banderas', 'Capitales', 'Formas']) {
  await clickButton(lens, `document.querySelector('.profile__lenses')`);
  await sleep(120);
  legends.push(await text('.profile .ending__muted'));
}
check(
  'C3 seed: the five Anclas countries are «dominados» in every skill',
  legends.every((l) => /^5 dominados/.test(l ?? '')),
  legends.join(' | '),
);
await clickButton('Aprender');
check('C3 the Anclas challenge, already mastered, opens its celebration', await playChallenge());
await sleep(2200);
const goldBody = await text('.celebration');
check(
  'C3 gold: «¡Etapa Anclas dominada!», stamp DOMINADA, «Dominada» card',
  (await text('.celebration__title')) === '¡Etapa Anclas dominada!' &&
    (await js(
      `!!document.querySelector('.celebration--gold .celebration__hero svg[aria-label="Sello de Anclas: dorado"]')`,
    )) &&
    /Dominada/.test(goldBody),
);
check(
  'C3 gold: the octave sounds',
  motif(await tones())
    .slice(-4)
    .join() === '392,587,784,1568',
);
const gc = await contrast();
check(
  'C5 gold: every text reads AA',
  Object.values(gc).every((r) => r === null || r >= 4.5),
  JSON.stringify(gc),
);
await shot('celebration-iphone-gold');
await clickButton('Ver pasaporte');
await waitFor('.profile');
await js(`document.querySelector('.passport').scrollIntoView({ block: 'start' })`);
await sleep(200);
check(
  'C6 the passport shows Anclas gold',
  await js(`!!document.querySelector('.passport__stamp--gold')`),
);
await shot('passport-iphone-gold');

// ---------- 4. The section exam. ----------
await open([]);
await waitFor('.learning--welcome');
await clickButton('Ya sé geografía: ponme a prueba');
await waitFor('.lesson');
await sleep(300);
await bot.playLesson();
check('C4 the passed exam opens the section’s celebration', await waitFor('.celebration', 4000));
await sleep(1700);
const sectionSlots = await js(
  `[...document.querySelectorAll('.celebration__slots svg')].map((s) => s.getAttribute('aria-label'))`,
);
check(
  'C4 «¡Sección Europa esencial sellada!», «Sección 1 · Examen», the three units stamped',
  (await text('.celebration__title')) === '¡Sección Europa esencial sellada!' &&
    /^sección 1 · examen$/i.test((await text('.celebration__eyebrow')) ?? '') &&
    sectionSlots.join('|') ===
      'Sello de Anclas: conseguido|Sello de Atlántico: conseguido|Sello de Centro: conseguido',
  sectionSlots.join('|'),
);
await shot('celebration-iphone-section');

check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
const failed = results.filter((r) => r.startsWith('FAIL'));
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length > 0 ? 1 : 0);
