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
import { createLessonBot } from './lessonBot.mjs';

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

const bot = createLessonBot(b, { shot });
const { exerciseNow, playExercise, playLesson, placePiece, PLACE_MAP } = bot;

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
  '4. challenge passed: the celebration stamps Anclas',
  (await waitFor('.celebration', 4000)) &&
    (await text('.celebration__title')) === '¡Etapa Anclas sellada!' &&
    (await js(
      `!!document.querySelector('.celebration svg[aria-label="Sello de Anclas: conseguido"]')`,
    )),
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
  await js(
    `[...document.querySelectorAll('.passport__stamp--earned')].some((li) => li.querySelector('.passport__name')?.innerText === 'Anclas' && li.querySelector('.passport__state')?.innerText === 'conseguido')`,
  ),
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
  '9. exam passed: the celebration stamps the section',
  (await waitFor('.celebration', 4000)) &&
    (await text('.celebration__title')) === '¡Sección Europa esencial sellada!',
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
