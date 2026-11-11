// Browser checks of the S6 Rutas journey on the built app (see README.md): fresh profile → welcome
// → the four Anclas lessons and its challenge, a failed exercise that comes back at the end,
// progress kept across reloads, an abandoned lesson that keeps its answers and completes nothing,
// "Ya me lo sé" failed → "Practicar estos", the section exam from the welcome screen, a skill
// practice, the way back to Arcade, phone layout and console errors.
//
//   npm run build && npm run preview   (other terminal)
//   node scripts/browser/path.mjs [outDir] [url]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { launch, sleep } from './cdp.mjs';

const [outDir = 'scripts/browser/out', base = 'http://localhost:4173/'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const d = read('../../src/data/europe.json');
const names = read('../../src/data/names.es.json').names;
const flags = read('../../src/data/flags.json').flags;
const capitals = read('../../src/data/capitals.json').capitals;
const idByName = Object.fromEntries(Object.entries(names).map(([id, n]) => [n, id]));
const idByFlag = Object.fromEntries(Object.entries(flags).map(([id, f]) => [f.file, id]));
const capitalOf = (id) => capitals[id]?.es;
const get = (id) => d.countries.find((c) => c.id === id);
const KEY = 'geo-app:progress';
/** Longest name of `list` contained in `text` (prompts embed one name). */
const findIn = (text, list) =>
  list.filter(([, n]) => n && text.includes(n)).sort((a, b) => b[1].length - a[1].length)[0]?.[0] ??
  null;
const countryIn = (text) => findIn(text, Object.entries(names));
const capitalIn = (text) =>
  findIn(
    text,
    Object.entries(capitals).map(([id, c]) => [id, c.es]),
  );
const flagIdOf = (src) => idByFlag[src?.replace(/^.*?(flags\/)/, '$1')] ?? null;

const b = await launch({ port: 9400 });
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
const text = (sel) => js(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? null`);
const has = (sel) => js(`!!document.querySelector(${JSON.stringify(sel)})`);
const shot = async (name) => {
  const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${outDir}/path-${name}.png`, Buffer.from(data, 'base64'));
};
const clickButton = (label, scope = 'document') =>
  js(
    `(() => { const el = [...((${scope}) ?? document).querySelectorAll('button')].find((el) => el.innerText.trim() === ${JSON.stringify(label)} || el.getAttribute('aria-label') === ${JSON.stringify(label)}); el?.click(); return !!el; })()`,
  );
const stored = () => js(`JSON.parse(localStorage.getItem('${KEY}') ?? 'null')`);
const waitFor = async (sel, ms = 15000) => {
  for (let t = 0; t < ms && !(await has(sel)); t += 200) await sleep(200);
  return has(sel);
};
const fresh = async () => {
  await b.send('Page.navigate', { url: base });
  await sleep(500);
  await js(`localStorage.clear()`);
  await b.send('Page.navigate', { url: base });
  await sleep(500);
};
const reload = async () => {
  await b.send('Page.reload');
  await sleep(500);
};

// --- Pointer input on a map (the lesson's own map or the embedded Place game's). ---
const camera = async (svg) => {
  const [t, left, top] = await js(`(() => {
    const svg = document.querySelector(${JSON.stringify(svg)}); const r = svg.getBoundingClientRect();
    return [svg.querySelector('g').getAttribute('transform'), r.left, r.top]; })()`);
  const [k, , , , x, y] = t
    .match(/matrix\(([^)]+)\)/)[1]
    .split(/[ ,]+/)
    .map(Number);
  return { k, x: x + left, y: y + top };
};
const mouse = (type, x, y, buttons = 0) =>
  b.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
const click = async (x, y) => {
  await mouse('mousePressed', x, y, 1);
  await mouse('mouseReleased', x, y);
  await sleep(150);
};
const LESSON_MAP = '.lesson__map .map__svg';
const PLACE_MAP = '.lesson__panel--game .map__svg';
/** Waits until the camera of a map has stopped moving (a framing animation in progress). */
const settled = async (svg) => {
  // A framing animation starts one frame after the exercise appears: wait for it, then for three
  // equal readings in a row.
  await sleep(300);
  let last = null;
  let equal = 0;
  for (let i = 0; i < 40; i++) {
    const t = await js(
      `document.querySelector(${JSON.stringify(svg)})?.querySelector('g')?.getAttribute('transform') ?? null`,
    );
    equal = t !== null && t === last ? equal + 1 : 0;
    if (equal >= 2) return;
    last = t;
    await sleep(120);
  }
};
const tapCountry = async (id) => {
  await settled(LESSON_MAP);
  const c = await camera(LESSON_MAP);
  const [px, py] = get(id).labelPoint;
  await click(px * c.k + c.x + 1, py * c.k + c.y);
};
/** An active country other than `id` whose label point is on screen (a deliberate miss). */
const visibleOther = async (id) => {
  await settled(LESSON_MAP);
  const c = await camera(LESSON_MAP);
  const [box, active] = await js(`(() => {
    const r = document.querySelector('${LESSON_MAP}').getBoundingClientRect();
    const paths = [...document.querySelectorAll('.lesson__map .map__country')];
    return [[r.left, r.top, r.right, r.bottom], paths.map((el) => el.getAttribute('class') === 'map__country')];
  })()`);
  for (const [n, country] of d.countries.entries()) {
    if (country.id === id || !active[n]) continue;
    const [px, py] = country.labelPoint;
    const x = px * c.k + c.x;
    const y = py * c.k + c.y;
    if (x > box[0] + 30 && x < box[2] - 90 && y > box[1] + 30 && y < box[3] - 50)
      return [country.id, x, y];
  }
  return null;
};
/** Drags the Place piece of `id` onto its true position (offset 0, 0). */
const placePiece = async (id) => {
  await settled(PLACE_MAP);
  if (!(await has('.lesson__panel--game .piece'))) return;
  const [t, left, top, pt] = await js(`(() => {
    const svg = document.querySelector(${JSON.stringify(PLACE_MAP)}); const r = svg.getBoundingClientRect();
    return [svg.querySelector('g').getAttribute('transform'), r.left, r.top,
      document.querySelector('.lesson__panel--game .piece').getAttribute('transform')]; })()`);
  const [k, , , , x, y] = t
    .match(/matrix\(([^)]+)\)/)[1]
    .split(/[ ,]+/)
    .map(Number);
  const o = pt
    .match(/translate\(([^ ]+) ([^)]+)\)/)
    .slice(1)
    .map(Number);
  const [lx, ly] = get(id).labelPoint;
  const from = [(lx + o[0]) * k + x + left, (ly + o[1]) * k + y + top];
  const to = [from[0] - o[0] * k, from[1] - o[1] * k];
  await mouse('mouseMoved', ...from);
  await mouse('mousePressed', ...from, 1);
  for (let i = 1; i <= 12; i++) {
    await mouse(
      'mouseMoved',
      from[0] + ((to[0] - from[0]) * i) / 12,
      from[1] + ((to[1] - from[1]) * i) / 12,
      1,
    );
    await sleep(16);
  }
  await sleep(60);
  await mouse('mouseReleased', ...to);
  await sleep(150);
};

// --- Reading and answering the current exercise from the DOM. ---
const exerciseNow = () =>
  js(`(() => {
    const q = (s) => document.querySelector(s);
    if (!q('.lesson')) return { kind: 'none' };
    const bar = q('.lesson__progress');
    const base = { closed: Number(bar.getAttribute('aria-valuenow')), planned: Number(bar.getAttribute('aria-valuemax')),
      retry: !!q('.lesson__again') };
    if (q('.lesson__card')) return { ...base, kind: 'present' };
    if (q('.lesson__panel--game')) return { ...base, kind: 'place', country: q('.lesson__panel--game .game__country')?.innerText ?? null };
    if (q('.match')) {
      const left = [...document.querySelectorAll('.match__column:first-child .match__item')].map((el) => ({ text: el.innerText.trim(), done: el.disabled }));
      const right = [...document.querySelectorAll('.match__column:last-child .match__item')].map((el) => ({ text: el.innerText.trim(), src: el.querySelector('img')?.getAttribute('src') ?? null, done: el.disabled }));
      return { ...base, kind: 'match', left, right };
    }
    const prompt = q('.lesson__question')?.innerText ?? '';
    const options = [...document.querySelectorAll('.choice__option')].map((el) => ({ text: el.querySelector('.choice__text')?.innerText.trim() ?? '', src: el.querySelector('img')?.getAttribute('src') ?? null, disabled: el.disabled }));
    if (options.length > 0) {
      const flag = q('.choice__prompt-flag img')?.getAttribute('src') ?? null;
      const hl = q('.lesson__map .map__hl')?.getAttribute('d') ?? null;
      const index = hl ? [...document.querySelectorAll('.lesson__map .map__country')].findIndex((p) => p.getAttribute('d') === hl) : -1;
      return { ...base, kind: 'choice', prompt, options, flag, index };
    }
    const flag = q('.lesson__prompt-flag img')?.getAttribute('src') ?? null;
    return { ...base, kind: 'tap', prompt, flag, feedback: !!q('.lesson__feedback button') };
  })()`);

/** The id the current tap or choice exercise asks about. */
function answerOf(ex) {
  if (ex.kind === 'tap') {
    if (ex.flag) return flagIdOf(ex.flag);
    if (ex.prompt.startsWith('Toca ')) return idByName[ex.prompt.slice(5)] ?? countryIn(ex.prompt);
    return capitalIn(ex.prompt);
  }
  // choice: which option is right
  if (ex.flag) return { by: 'name', id: flagIdOf(ex.flag) };
  if (ex.index >= 0) return { by: 'name', id: d.countries[ex.index].id };
  if (ex.options.some((o) => o.src)) return { by: 'flag', id: countryIn(ex.prompt) };
  const country = countryIn(ex.prompt);
  const capital = capitalIn(ex.prompt);
  // "¿Cuál es la capital de X?" names a country; "¿De qué país es capital Y?" names a capital.
  if (ex.options.some((o) => Object.values(capitals).some((c) => c.es === o.text)) && country)
    return { by: 'capital', id: country };
  return { by: 'name', id: capital ?? country };
}

const continueFeedback = async () => {
  for (let i = 0; i < 10; i++) {
    // Only the lesson's own button: never the end screen's «Continuar» (it starts the next lesson).
    if (!(await has('.lesson__feedback'))) return;
    if (await clickButton('Continuar', `document.querySelector('.lesson__feedback')`)) return;
    await sleep(150);
  }
};

/**
 * Plays one exercise. `wrong` answers it wrongly on purpose (tap: another country; choice: a wrong
 * option; match/place are always solved). Returns what was played.
 */
async function playExercise({ wrong = false } = {}) {
  const ex = await exerciseNow();
  if (ex.kind === 'none') return ex;
  if (ex.kind === 'present') {
    await clickButton('Siguiente');
    await sleep(250);
    return ex;
  }
  if (ex.kind === 'place') {
    for (let i = 0; i < 12 && (await has('.lesson__panel--game')); i++) {
      const name = await text('.lesson__panel--game .game__country');
      const id = idByName[name];
      if (!id) {
        await sleep(300);
        continue;
      }
      await placePiece(id);
      await clickButton('Comprobar');
      await sleep(900);
      if (await has('.lesson__panel--game'))
        await clickButton('Continuar', `document.querySelector('.lesson__panel--game')`);
      await sleep(400);
    }
    return ex;
  }
  if (ex.kind === 'match') {
    const right = (l) =>
      ex.right.findIndex((r) =>
        r.src ? flagIdOf(r.src) === idByName[l.text] : r.text === capitalOf(idByName[l.text]),
      );
    for (const l of ex.left) {
      const ri = right(l);
      await js(`(() => {
        const L = [...document.querySelectorAll('.match__column:first-child .match__item')].find((el) => el.innerText.trim() === ${JSON.stringify(l.text)});
        L?.click(); })()`);
      await sleep(80);
      await js(
        `document.querySelectorAll('.match__column:last-child .match__item')[${ri}]?.click()`,
      );
      await sleep(120);
    }
    await sleep(900);
    await continueFeedback();
    return ex;
  }
  if (ex.kind === 'tap') {
    const id = answerOf(ex);
    const miss = wrong ? await visibleOther(id) : null;
    if (miss) await click(miss[1], miss[2]);
    else await tapCountry(id);
    await sleep(wrong ? 400 : 1300);
    if (wrong || (await has('.lesson__feedback button'))) await continueFeedback();
    await sleep(200);
    return { ...ex, id };
  }
  const a = answerOf(ex);
  const isRight = (o) =>
    a.by === 'flag'
      ? flagIdOf(o.src) === a.id
      : a.by === 'capital'
        ? o.text === capitalOf(a.id)
        : idByName[o.text] === a.id;
  let n = ex.options.findIndex((o) => (wrong ? !isRight(o) : isRight(o)));
  if (n < 0) n = 0;
  await js(`document.querySelectorAll('.choice__option')[${n}].click()`);
  await sleep(wrong ? 400 : 1300);
  if (wrong || (await has('.lesson__feedback button'))) await continueFeedback();
  await sleep(200);
  return { ...ex, answer: a };
}

/** Plays the whole lesson; `policy(ex, i)` → true to answer that exercise wrongly. */
async function playLesson(policy = () => false, max = 80) {
  const played = [];
  let same = 0;
  for (let i = 0; i < max; i++) {
    const ex = await exerciseNow();
    if (ex.kind === 'none') break;
    const prev = played.at(-1);
    same =
      prev && prev.prompt === ex.prompt && prev.closed === ex.closed && prev.kind === ex.kind
        ? same + 1
        : 0;
    if (same >= 4) {
      await shot(`stuck-${Date.now()}`);
      console.log('STUCK', JSON.stringify(ex).slice(0, 300));
      break;
    }
    if (process.env.TRACE)
      console.log(
        'TRACE',
        JSON.stringify({
          k: ex.kind,
          p: ex.prompt,
          c: ex.closed,
          n: ex.planned,
          o: ex.options?.map((o) => o.text || o.src),
          l: ex.left?.map((x) => x.text),
          r: ex.right?.map((x) => x.text || x.src),
        }),
      );
    played.push(await playExercise({ wrong: policy(ex, i) }));
  }
  await waitFor('.ending', 4000);
  return played;
}

await b.send('Emulation.setDeviceMetricsOverride', {
  width: 1280,
  height: 800,
  deviceScaleFactor: 1,
  mobile: false,
});

// 1. Fresh profile → welcome → «Empezar» opens the first lesson of Anclas.
await fresh();
check('1. fresh profile opens on the welcome screen', await waitFor('.learning--welcome'));
check('1. review B-3: the welcome shows the tabs', await has('nav.tabs'));
await clickButton('Arcade');
check('1. review B-3: a new user reaches Arcade from the welcome', await waitFor('.home', 3000));
await clickButton('Aprender');
await waitFor('.learning--welcome');
// Review C-2: a brand-new user can practise a skill without starting the path.
const welcomeFlags = `[...document.querySelectorAll('.chips__chip')].find((el) => el.getAttribute('aria-label').startsWith('Banderas'))`;
check(
  '1. review C-2: the welcome shows the four skill chips',
  (await js(`document.querySelectorAll('.chips__chip').length`)) === 4,
);
await js(`${welcomeFlags}.click()`);
const practiceOpen = await waitFor('.practice', 3000);
await clickButton('Practicar');
check(
  '1. review C-2: Banderas → Practicar opens a lesson on a fresh profile',
  practiceOpen && (await waitFor('.lesson', 4000)),
);
await clickButton('Salir');
await waitFor('.practice', 3000);
await clickButton('Volver a la ruta');
await waitFor('.learning--welcome');
await clickButton('Empezar');
check('1. «Empezar» opens a lesson', await waitFor('.lesson'));
await shot('lesson-1');

// 2. Lesson 1, failing the first unaided tap on purpose: it comes back at the end and the bar
// does not fill until it is right.
let failedOnce = null;
let barAfterFail = null;
const played1 = [];
for (let i = 0; i < 80; i++) {
  const ex = await exerciseNow();
  if (ex.kind === 'none') break;
  const fail = !failedOnce && ex.kind === 'tap' && !(await has('.lesson__map .map__hl--selected'));
  const r = await playExercise({ wrong: fail });
  played1.push(r);
  if (fail) {
    failedOnce = r;
    const after = await exerciseNow();
    barAfterFail = { before: ex.closed, after: after.closed };
  }
}
check(
  '2. a failed unaided tap does not move the bar',
  failedOnce && barAfterFail && barAfterFail.after === barAfterFail.before,
  JSON.stringify(barAfterFail),
);
const retried = played1.filter((p) => p.retry);
check(
  '2. the failed exercise comes back at the end, marked "otra vez"',
  retried.length === 1 && played1.at(-1).retry === true && retried[0].id === failedOnce?.id,
  `${failedOnce?.id} retried=${retried.map((r) => r.id)}`,
);
check('2. lesson ends on its end screen', await waitFor('.ending'));
check('2. end screen title', (await text('.ending__title')) === 'Lección completada');
await shot('lesson-1-end');

// 3. Reload → Aprender with lesson 1 done; the log has one mixed session of eu.anchors.1.
await reload();
check('3. after a reload the app opens on Aprender', await waitFor('.path'));
check(
  '3. lesson 1 shows as done',
  await js(`!!document.querySelector('.path__node[aria-label="Anclas, Dónde están: hecha"]')`),
);
const buttonNames = await js(
  `[...document.querySelectorAll('.path button')].map((b) => b.getAttribute('aria-label') || b.innerText.trim())`,
);
check(
  '3. review B-6: no two buttons of the path share an accessible name',
  new Set(buttonNames).size === buttonNames.length,
  buttonNames.filter((n, i) => buttonNames.indexOf(n) !== i).join(' | '),
);
let log = await stored();
const s1 = log?.sessions?.filter((s) => s.n === 'eu.anchors.1') ?? [];
check(
  '3. one mixed lesson session of eu.anchors.1 with every answer',
  log?.schema === 2 &&
    s1.length === 1 &&
    s1[0].m === 'mixed' &&
    s1[0].x === 'lesson' &&
    s1[0].a.length === s1[0].q + 1,
  `q=${s1[0]?.q} a=${s1[0]?.a.length}`,
);

// 4. Lessons 2–4 and the challenge through «Continuar».
await clickButton('Continuar · Sus banderas');
for (const id of ['eu.anchors.2', 'eu.anchors.3', 'eu.anchors.4']) {
  let ok = await waitFor('.lesson', 4000);
  if (id === 'eu.anchors.4') {
    // Review B-2: one piece placed, then leave: it asks first and the piece is saved.
    await waitFor('.lesson__panel--game .game__country', 4000);
    await placePiece(idByName[await text('.lesson__panel--game .game__country')]);
    const placeHeight = await js(
      `document.querySelector('${PLACE_MAP}').getBoundingClientRect().height / innerHeight`,
    );
    check(
      '4. review B: the place block fills the lesson (map ≥ 70 % of the height)',
      placeHeight >= 0.7,
      placeHeight.toFixed(2),
    );
    await clickButton('Comprobar');
    // The piece's result is committed when the game moves on (about a second after the feedback).
    await sleep(2200);
    await clickButton('Salir');
    await sleep(150);
    const asked = await has('.lesson__confirm');
    await clickButton('Sí');
    await waitFor('.path');
    const saved = (await stored()).sessions.filter((s) => s.n === id);
    check(
      '4. review B-2: leaving after one piece asks first and keeps the piece',
      asked && saved.length === 1 && saved[0].a.length === 1 && saved[0].a[0][3] === 'pl',
      JSON.stringify(saved.map((s) => s.a)) + ` asked=${asked}`,
    );
    await clickButton('Continuar · Todo junto');
    ok = await waitFor('.lesson', 4000);
  }
  await playLesson();
  check(`4. ${id} played to its end`, ok && (await has('.ending')));
  await clickButton('Continuar');
}
check('4. «Continuar» after lesson 4 opens the challenge', await waitFor('.lesson', 4000));
await playLesson();
check(
  '4. challenge passed: unit completed with its stamp',
  (await text('.ending__title')) === 'Anclas: unidad completada' &&
    (await text('.ending__stamp')) === 'Sello conseguido: Anclas',
);
await shot('anchors-stamp');
log = await stored();
writeFileSync(`${outDir}/path-anchors-log.json`, JSON.stringify(log));
const anchors = ['1', '2', '3', '4', 'c'].map((k) => `eu.anchors.${k}`);
check(
  '4. log: one completed mixed session per node of Anclas (plus the abandoned lesson 4)',
  anchors.every(
    (n) =>
      log.sessions.filter((s) => s.m === 'mixed' && s.n === n).length ===
      (n === 'eu.anchors.4' ? 2 : 1),
  ) && log.sessions.length === 6,
  log.sessions.map((s) => s.n).join(','),
);
// Mastery after one day (DT C2): every Anclas item at most "Aprendiendo" — checked through the
// profile legend of each skill.
await clickButton('Volver a la ruta');
await waitFor('.path');
check(
  '4. path: Anclas completed, Atlántico open',
  (await js(`document.querySelectorAll('.path__unit--completed, .path__unit--gold').length`)) ===
    1 && (await js(`document.querySelectorAll('.path__unit--open').length`)) === 1,
);
await clickButton('Perfil');
await waitFor('.profile');
const legends = [];
for (const lens of ['Ubicación', 'Banderas', 'Capitales']) {
  await clickButton(lens, `document.querySelector('.profile__lenses')`);
  await sleep(150);
  legends.push(await text('.profile .ending__muted'));
}
check(
  '4. profile: 5 countries "aprendiendo" per skill, none known or mastered (same day)',
  legends.every((l) => /^0 dominados · 0 sabidos · 5 aprendiendo/.test(l)),
  legends.join(' | '),
);
check(
  '4. profile: the Anclas stamp is earned',
  await js(`!!document.querySelector('.profile__stamp--earned[aria-label="Anclas: conseguido"]')`),
);

// 5. Abandoning a lesson keeps its answers and completes nothing.
await clickButton('Aprender');
await waitFor('.path');
await clickButton('Continuar · Dónde están');
await waitFor('.lesson');
for (let i = 0; i < 3; i++) await playExercise();
await clickButton('Salir');
await sleep(150);
check('5. leaving with answers asks first', await has('.lesson__confirm'));
check(
  '5. the confirmation says the answers are kept and the lesson starts again',
  /queda guardado/.test((await text('.lesson__confirm')) ?? '') &&
    /desde el principio/.test((await text('.lesson__confirm')) ?? ''),
  (await text('.lesson__confirm')) ?? '',
);
await clickButton('Sí');
await waitFor('.path');
log = await stored();
const atl = log.sessions.filter((s) => s.n === 'eu.atlantic.1');
check(
  '5. the abandoned lesson kept its answers and the node is not done',
  atl.length === 1 &&
    atl[0].a.length > 0 &&
    (await js(
      `!!document.querySelector('.path__node[aria-label="Atlántico, Dónde están: disponible"]')`,
    )),
  `answers=${atl[0]?.a.length}`,
);
// Double Enter on the feedback never skips an exercise.
await clickButton('Continuar · Dónde están');
await waitFor('.lesson');
let exA = await exerciseNow();
while (exA.kind === 'present') {
  await playExercise();
  exA = await exerciseNow();
}
const before = exA.closed;
await playExercise({ wrong: exA.kind === 'tap' || exA.kind === 'choice' ? false : false });
for (let i = 0; i < 2; i++) {
  for (const type of ['keyDown', 'keyUp'])
    await b.send('Input.dispatchKeyEvent', {
      type,
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
      text: type === 'keyDown' ? String.fromCharCode(13) : undefined,
    });
}
await sleep(300);
const exB = await exerciseNow();
check(
  '5. repeated Enter closes one exercise at most',
  exB.closed - before <= 1,
  `${before}→${exB.closed}`,
);
await clickButton('Salir');
await sleep(100);
await clickButton('Sí');
await waitFor('.path');

// 6. «Ya me lo sé» on Atlántico, failed → score, misses and «Practicar estos» → a fix lesson.
await js(`document.querySelectorAll('.path__unit')[1].querySelector('.path__skip').click()`);
await waitFor('.lesson');
const played6 = await playLesson(() => true);
check(
  '6. failed challenge: «Casi lo tienes»',
  (await text('.ending__title')) === 'Casi lo tienes',
  `${played6.length} played, last=${JSON.stringify(played6.at(-1))?.slice(0, 200)} screen=${(await js('document.body.innerText.slice(0, 160)')).replace(/\s+/g, ' ')}`,
);
const endButtons = await js(
  `[...document.querySelectorAll('.ending__actions button')].map((b) => b.innerText.trim()).join('|')`,
);
check(
  '6. failed challenge offers «Practicar estos» and «Reintentar»',
  endButtons === 'Practicar estos|Reintentar|Volver a la ruta',
  endButtons,
);
await shot('challenge-failed');
await clickButton('Practicar estos');
check('6. «Practicar estos» opens a fix lesson', await waitFor('.lesson', 4000));
await playLesson();
check('6. fix lesson ends as a practice', (await text('.ending__title')) === 'Práctica terminada');
log = await stored();
check(
  '6. the fix session completes nothing: Atlántico still open',
  log.sessions.some((s) => s.x === 'fix' && s.n === 'eu.atlantic.c'),
);
await clickButton('Volver a la ruta');
await waitFor('.path');
check(
  '6. Atlántico still open after the fix',
  (await js(`document.querySelectorAll('.path__unit--open').length`)) === 1,
);

// 7. A skill practice: Banderas chip → practice page → 10 countries → its chip goes up.
const FLAG_CHIP = `[...document.querySelectorAll('.chips__chip')].find((el) => el.getAttribute('aria-label').startsWith('Banderas'))`;
const chip = () => js(`${FLAG_CHIP}.innerText`);
await waitFor('.chips__chip');
const chipBefore = await chip();
await js(`${FLAG_CHIP}.click()`);
check('7. the Banderas chip opens its practice page', await waitFor('.practice'));
await clickButton('Practicar');
check(
  '7. «Practicar» opens a lesson',
  await waitFor('.lesson', 4000),
  errors.slice(-2).join(' | ') + ' ' + (await js(`document.body.innerText.slice(0, 200)`)),
);
await playLesson();
log = await stored();
const pr = log.sessions.find((s) => s.x === 'practice');
check(
  '7. the practice is a mixed session of origin skill, not on the path',
  pr && pr.m === 'mixed' && pr.o === 'skill' && pr.n === 'eu.practice.flag',
);
await clickButton('Volver a la ruta');
await waitFor('.path');
const chipAfter = await chip();
check(
  '7. the Banderas chip counts more countries after the practice',
  Number(chipAfter.match(/(\d+)\//)[1]) > Number(chipBefore.match(/(\d+)\//)[1]),
  `${chipBefore.replace(/\n/g, ' ')} → ${chipAfter.replace(/\n/g, ' ')}`,
);

// 8. Arcade is still there and the way back works.
await clickButton('Arcade');
check('8. the Arcade tab shows the four modes', await waitFor('.home'));
await js(`document.querySelector('.home__mode')?.click()`);
await sleep(300);
const setupOk = await has('.game-setup');
await clickButton('Inicio');
await sleep(300);
check('8. a mode setup opens from Arcade and goes back to it', setupOk && (await has('.home')));
await clickButton('Aprender');
check('8. the Aprender tab goes back to the path', await waitFor('.path'));

// 9. The section exam from the welcome screen: passed → the three units completed.
await fresh();
await waitFor('.learning--welcome');
await clickButton('Ya sé geografía: ponme a prueba');
check('9. «Ya sé geografía» opens the section exam', await waitFor('.lesson'));
const examPlanned = (await exerciseNow()).planned;
await playLesson();
check(
  '9. exam passed: section completed',
  (await text('.ending__title')) === 'Europa esencial: sección completada',
  `planned=${examPlanned}`,
);
await clickButton('Volver a la ruta');
await waitFor('.path');
check(
  '9. after the exam the three units are completed',
  (await js(`document.querySelectorAll('.path__unit--completed, .path__unit--gold').length`)) >= 3,
);

// 10. Phone (390×844): no horizontal overflow, the four chips on one row, targets ≥ 44 px.
await b.send('Emulation.setDeviceMetricsOverride', {
  width: 390,
  height: 844,
  deviceScaleFactor: 3,
  mobile: true,
});
await sleep(400);
const layout = await js(`(() => {
  const small = [...document.querySelectorAll('button')].filter((el) => { const r = el.getBoundingClientRect();
    return r.width > 0 && (r.height < 44 || r.width < 44); }).map((el) => el.innerText.trim() || el.getAttribute('aria-label'));
  const chips = [...document.querySelectorAll('.chips__chip')].map((el) => Math.round(el.getBoundingClientRect().top));
  return { overflow: document.documentElement.scrollWidth > innerWidth || document.querySelector('.shell__content').scrollWidth > innerWidth,
    small, oneRow: chips.length === 4 && new Set(chips).size === 1 };
})()`);
check('10. phone: no horizontal overflow on Aprender', !layout.overflow);
check('10. phone: the four skill chips fit on one row', layout.oneRow);
check('10. phone: every button ≥ 44 px', layout.small.length === 0, layout.small.join(','));
await shot('phone-path');
await clickButton('Continuar · Dónde están').catch(() => {});
await js(`document.querySelector('.path__node--available')?.click()`);
await waitFor('.lesson');
const lessonLayout = await js(`document.documentElement.scrollWidth > innerWidth`);
check('10. phone: a lesson has no horizontal overflow', !lessonLayout);
await shot('phone-lesson');

check('11. no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));

await b.close();
const failed = results.filter((r) => r.startsWith('FAIL'));
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length > 0 ? 1 : 0);
