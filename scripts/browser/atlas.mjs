// Browser checks of the S6 learning journey around storage on the built app (see README.md):
// welcome on a fresh profile, game links skip it, the first lesson presents at the user's pace,
// a tap outside the highlighted countries is a notice, answers are saved at once and kept across
// reloads (Aprender opens), abandoned games keep their answers, no duplicated answers, failing
// storage warns, import of a backup (and from the welcome screen), phone layout, keyboard focus,
// leaving a lesson before answering, console errors.
//
//   npm run build && npm run preview   (other terminal)
//   node scripts/browser/atlas.mjs [outDir] [url]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, sleep } from './cdp.mjs';

const [outDir = 'scripts/browser/out', base = 'http://localhost:4173/'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const d = read('../../src/data/europe.json');
const names = read('../../src/data/names.es.json').names;
const idByName = Object.fromEntries(Object.entries(names).map(([id, n]) => [n, id]));
const get = (id) => d.countries.find((c) => c.id === id);
const ANCHORS = ['ESP', 'FRA', 'ITA', 'DEU', 'GBR'];
const KEY = 'geo-app:progress';

const b = await launch({ port: 9380 });
const results = [];
const check = (name, ok, info = '') => {
  const line = `${ok ? 'PASS' : 'FAIL'} ${name} ${info}`;
  results.push(line);
  console.log(line);
};
const errors = [];
await b.send('Runtime.enable');
await b.send('Page.enable');
await b.send('DOM.enable');
b.on((m) => {
  if (m.method === 'Runtime.exceptionThrown')
    errors.push(String(m.params.exceptionDetails.exception?.description));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    errors.push(JSON.stringify(m.params.args).slice(0, 300));
});

const js = (expr) => b.evaluate(expr);
const text = (sel) => js(`document.querySelector('${sel}')?.innerText ?? null`);
const has = (sel) => js(`!!document.querySelector('${sel}')`);
const shot = async (name) => {
  const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${outDir}/atlas-${name}.png`, Buffer.from(data, 'base64'));
};
const clickButton = (label) =>
  js(
    `[...document.querySelectorAll('button')].find((el) => el.innerText.trim() === ${JSON.stringify(label)} || el.getAttribute('aria-label') === ${JSON.stringify(label)})?.click()`,
  );
const stored = () => js(`JSON.parse(localStorage.getItem('${KEY}') ?? 'null')`);
const waitFor = async (sel, ms = 15000) => {
  for (let t = 0; t < ms && !(await has(sel)); t += 200) await sleep(200);
  return has(sel);
};
/** Fresh profile: clear storage and open the app. */
const fresh = async (url = base) => {
  await b.send('Page.navigate', { url: base });
  await sleep(500);
  await js(`localStorage.clear()`);
  await b.send('Page.navigate', { url });
  await sleep(500);
};
const camera = async () => {
  const [t, left, top] = await js(`(() => {
    const svg = document.querySelector('.map__svg'); const r = svg.getBoundingClientRect();
    return [svg.querySelector('g').getAttribute('transform'), r.left, r.top]; })()`);
  const [k, , , , x, y] = t
    .match(/matrix\(([^)]+)\)/)[1]
    .split(/[ ,]+/)
    .map(Number);
  return { k, x: x + left, y: y + top };
};
const click = async (x, y) => {
  for (const type of ['mousePressed', 'mouseReleased']) {
    await b.send('Input.dispatchMouseEvent', {
      type,
      x,
      y,
      button: 'left',
      buttons: type === 'mousePressed' ? 1 : 0,
      clickCount: 1,
    });
  }
  await sleep(150);
};
const tapCountry = async (id) => {
  const c = await camera();
  const [px, py] = get(id).labelPoint;
  await click(px * c.k + c.x + 2, py * c.k + c.y);
};
/** A country on screen that is not highlighted (a tap outside the candidates). */
const onScreenOther = async () => {
  const c = await camera();
  const [box, hl] = await js(`(() => {
    const r = document.querySelector('.map__svg').getBoundingClientRect();
    const all = [...document.querySelectorAll('.map__country')].map((x) => x.getAttribute('d'));
    const hl = [...document.querySelectorAll('.map__hl')].map((x) => all.indexOf(x.getAttribute('d')));
    return [[r.left, r.top, r.right, r.bottom], hl];
  })()`);
  const skip = new Set(hl.map((n) => d.countries[n]?.id));
  return d.countries.find((x) => {
    if (skip.has(x.id) || x.status === 'territory') return false;
    const [px, py] = x.labelPoint;
    const sx = px * c.k + c.x;
    const sy = py * c.k + c.y;
    return sx > box[0] + 40 && sx < box[2] - 90 && sy > box[1] + 40 && sy < box[3] - 60;
  })?.id;
};
const key = async (k) => {
  for (const type of ['keyDown', 'keyUp']) {
    await b.send('Input.dispatchKeyEvent', {
      type,
      key: k,
      code: k,
      text: type === 'keyDown' && k === 'Enter' ? '\r' : undefined,
      windowsVirtualKeyCode: k === 'Enter' ? 13 : 0,
    });
  }
  await sleep(200);
};
const question = async () => idByName[await text('.game__country')];
const attempts = () => js(`document.querySelectorAll('.game__dot--on').length`);

await b.send('Emulation.setDeviceMetricsOverride', {
  width: 1280,
  height: 800,
  deviceScaleFactor: 1,
  mobile: false,
});

// 1. Fresh profile → welcome (A1).
await fresh();
check('1. fresh profile opens on the welcome screen', await waitFor('.learning--welcome'));
await shot('welcome');

// 2. A game link on a fresh profile goes to its game, no welcome (A1).
await fresh(`${base}?mode=locate&set=europe-extended&seed=1x9k2q`);
await sleep(1500);
check(
  '2. a game link skips the welcome screen',
  (await has('.game-setup')) && !(await has('.learning--welcome')),
);

let doc;
const seedProgress = () =>
  js(
    `localStorage.setItem('${KEY}', JSON.stringify({ schema: 1, sessions: [{ i: 'seedcheck00001', t: Date.now(), z: 0, m: 'locate', g: 'europe-extended', s: '1', v: 1, x: 'free', o: 'play', a: [['test:browsercheck', 0, 0]] }] }))`,
  );
// 3. The first lesson presents at the user's pace (A2, now inside the lesson).
await fresh();
await waitFor('.learning--welcome');
await clickButton('Empezar');
await waitFor('.lesson__ask');
// The words, not their rendering: the eyebrow is uppercased by CSS (S7) and innerText follows it.
const ask = () => js(`document.querySelector('.lesson__ask')?.textContent ?? null`);
const p0 = await ask();
await sleep(5000);
check('3. the presentation never advances by itself', (await ask()) === p0, p0);
await clickButton('Siguiente');
const p1 = await ask();
await key('Enter');
await sleep(300);
const p2 = (await text('.lesson__question')) ?? '';
check(
  '3. Next and Enter advance one country each, then the first question',
  p0 === 'Conoce · 1 de 2' && p1 === 'Conoce · 2 de 2' && p2.startsWith('Toca '),
  `${p0} → ${p1} → ${p2}`,
);
await shot('present');

// 4. A helped tap: tapping outside the highlighted countries is a notice, not an answer.
const asked = idByName[p2.slice(5)];
const progressNow = () =>
  js(`document.querySelector('.lesson__progress').getAttribute('aria-valuenow')`);
const bar0 = await progressNow();
await sleep(1200); // framing animation
const outside = await onScreenOther();
await tapCountry(outside);
await sleep(300);
check(
  '4. tapping outside the highlighted countries is a notice, not an answer',
  (await progressNow()) === bar0 &&
    /resaltados/.test((await text('.lesson__feedback')) ?? '') &&
    (await stored()) === null,
  `${outside}: ${(await text('.lesson__feedback')) ?? ''}`,
);
check('4. the lesson shows no score', !(await has('.game__score')));
await tapCountry(asked);
await sleep(400);
check(
  '4. the right answer is saved at once (schema 2, a lesson session)',
  (await stored())?.sessions?.[0]?.n === 'eu.anchors.1',
);

// 5. Reload keeps progress and opens Aprender (A4).
await b.send('Page.reload');
check('5. after reload the app opens on Aprender', await waitFor('.path'));
doc = await stored();
check(
  '5. the lesson session is kept after the reload',
  doc?.schema === 2 && doc.sessions.length === 1 && doc.sessions[0].a.length === 1,
  JSON.stringify(doc?.sessions?.map((x) => x.a.length)),
);
await shot('learn');

// 6. An abandoned free game keeps its answers (A5).
await b.send('Page.navigate', { url: `${base}?mode=flags&set=europe-extended&seed=abd` });
await waitFor('.game-setup');
await clickButton('Empezar');
await waitFor('.choice__option');
async function answerChoice() {
  for (let k = 0; k < 4; k++) {
    await js(`document.querySelectorAll('.choice__option:not(:disabled)')[0]?.click()`);
    await sleep(250);
    if (await has('.game__feedback button')) break;
  }
  await clickButton('Continuar');
  await sleep(400);
}
await answerChoice();
await answerChoice();
await b.send('Page.reload');
await sleep(2000);
doc = await stored();
const flags = doc?.sessions.filter((s) => s.m === 'flags') ?? [];
check('6. an abandoned game keeps its 2 answers', flags.length === 1 && flags[0].a.length === 2);

// 8. A complete free game stores exactly 10 answers, no duplicates.
await b.send('Page.navigate', { url: `${base}?mode=flags&set=europe-extended&seed=abe` });
await waitFor('.game-setup');
await clickButton('Empezar');
await waitFor('.choice__option');
for (let n = 0; n < 10; n++) await answerChoice();
await sleep(800);
doc = await stored();
const full = doc?.sessions.filter((s) => s.m === 'flags' && s.s === 'abe') ?? [];
check(
  '8. a complete Flags game stores exactly 10 answers',
  full.length === 1 && full[0].a.length === 10 && full[0].a.every((a) => a.length === 4),
);
check(
  '8. free results show the learning line',
  /Aprendizaje/.test((await text('.results__panel')) ?? ''),
);

// 11. Import a backup file (merge, report).
const backup = join(outDir, 'atlas-backup.json');
writeFileSync(
  backup,
  JSON.stringify({
    schema: 1,
    sessions: [
      {
        i: 'importcheck001',
        t: Date.now() - 86_400_000,
        z: 0,
        m: 'locate',
        g: 'europe-extended',
        s: '1',
        v: 1,
        x: 'free',
        o: 'play',
        a: [['POL', 0, 0]],
      },
    ],
  }),
);
await b.send('Page.navigate', { url: base });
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
await sleep(800);
const status = (await text('.learning__import-status')) ?? '';
doc = await stored();
check(
  '11. importing a backup merges it and reports it',
  /Datos fusionados: 1 partidas nuevas/.test(status) &&
    /Progreso guardado/.test(status) &&
    doc.sessions.some((s) => s.i === 'importcheck001'),
  status,
);
await b.send('DOM.setFileInputFiles', { nodeId, files: [join(process.cwd(), backup)] });
await sleep(800);
check(
  '11. importing it again adds nothing',
  /no añade nada/.test((await text('.learning__import-status')) ?? ''),
);

// 7. Failing storage: the game keeps working and warns (A13).
const { identifier } = await b.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };`,
});
await b.send('Page.navigate', { url: `${base}?mode=flags&set=europe-extended&seed=abf` });
await waitFor('.game-setup');
await clickButton('Empezar');
await waitFor('.choice__option');
await answerChoice();
for (let n = 0; n < 9; n++) await answerChoice();
await sleep(800);
check(
  '7. with storage failing the game finishes and warns that progress is not saved',
  (await has('.results__panel')) && /no se está guardando/.test((await text('.save-notice')) ?? ''),
  (await text('.save-notice')) ?? 'no notice',
);
await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });

// 9. Phone: no horizontal overflow, 44 px buttons, accessible names (welcome, lesson, Aprender).
await b.send('Emulation.setDeviceMetricsOverride', {
  width: 390,
  height: 844,
  deviceScaleFactor: 3,
  mobile: true,
});
const layoutOk = () =>
  js(`(() => {
    const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
    const buttons = [...document.querySelectorAll('main button, .lesson button, nav button')]
      .filter((x) => x.getBoundingClientRect().width > 0);
    const small = buttons.filter((x) => x.getBoundingClientRect().height < 44).map((x) => x.innerText);
    const unnamed = buttons.filter((x) => !(x.innerText.trim() || x.getAttribute('aria-label')));
    return { overflow, small, unnamed: unnamed.length };
  })()`);
await fresh();
await waitFor('.learning--welcome');
let l = await layoutOk();
check(
  '9. phone welcome: no overflow, ≥ 44 px, named buttons',
  !l.overflow && l.small.length === 0 && l.unnamed === 0,
  JSON.stringify(l),
);
await shot('phone-welcome');
await clickButton('Empezar');
await waitFor('.lesson__ask');
l = await layoutOk();
check(
  '9. phone lesson: no overflow, ≥ 44 px, named buttons',
  !l.overflow && l.small.length === 0 && l.unnamed === 0,
  JSON.stringify(l),
);
await shot('phone-lesson');
await b.send('Page.navigate', { url: base });
await sleep(500);
await seedProgress();
await b.send('Page.reload');
await waitFor('.path');
l = await layoutOk();
check(
  '9. phone Aprender: no overflow, ≥ 44 px, named buttons',
  !l.overflow && l.small.length === 0 && l.unnamed === 0,
  JSON.stringify(l),
);
await shot('phone-learn');
// Keyboard navigation (Tab), as a keyboard user would: the focused button shows its outline.
for (const type of ['keyDown', 'keyUp']) {
  await b.send('Input.dispatchKeyEvent', {
    type,
    key: 'Tab',
    code: 'Tab',
    windowsVirtualKeyCode: 9,
  });
}
await sleep(200);
const focusVisible = await js(`(() => { const el = document.activeElement;
  // The first stop may be the scrollable continent strip (focusable in Chromium); it shows an outline too.
  return !!el && el !== document.body && el.matches(':focus-visible') &&
    getComputedStyle(el).outlineStyle !== 'none'; })()`);
check('9. keyboard focus is visible on Aprender', focusVisible);

await b.send('Emulation.setDeviceMetricsOverride', {
  width: 1280,
  height: 800,
  deviceScaleFactor: 1,
  mobile: false,
});
const setBackup = async () => {
  const r = await b.send('DOM.getDocument');
  const q = await b.send('DOM.querySelector', {
    nodeId: r.root.nodeId,
    selector: 'input[type=file]',
  });
  await b.send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [join(process.cwd(), backup)] });
  await sleep(800);
};

// 12. Restore a backup from the welcome screen, without playing first (review I2).
await fresh();
await waitFor('.learning--welcome');
await clickButton('Restaurar una copia');
const restoreOpen = await waitFor('input[type=file]', 3000);
if (restoreOpen) {
  await setBackup();
  await clickButton('Volver');
}
check(
  '12. a fresh browser can restore a backup from the welcome screen and lands in the app',
  restoreOpen && (await waitFor('.profile, .path', 3000)),
);

// 13. With storage failing, a lesson keeps working and Aprender warns (review I3).
const failing = await b.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };`,
});
await fresh();
await waitFor('.learning--welcome');
await clickButton('Empezar');
await waitFor('.lesson__ask');
await clickButton('Siguiente');
await clickButton('Siguiente');
await sleep(1500);
await tapCountry(idByName[((await text('.lesson__question')) ?? '').slice(5)]);
await sleep(400);
await clickButton('Salir');
await sleep(150);
await clickButton('Sí');
await waitFor('.path', 3000);
check(
  '13. with storage failing, the answer stays in the tab and Aprender warns it is not saved',
  (await has('.path')) && /no se está guardando/.test((await text('.save-notice')) ?? ''),
  (await text('.save-notice')) ?? 'no notice',
);
// 13b. Importing while storage fails never claims the progress was saved.
await clickButton('Perfil');
await waitFor('.profile');
await clickButton('Copia de seguridad');
await waitFor('input[type=file]');
await setBackup();
const failedImport = (await text('.learning__import-status')) ?? '';
check(
  '13b. an import whose save fails says so and never claims it was saved',
  /Archivo válido/.test(failedImport) &&
    /No se ha podido guardar/.test(failedImport) &&
    !/Progreso guardado/.test(failedImport),
  failedImport,
);
await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: failing.identifier });

// 16. Leaving a lesson before answering asks nothing and records nothing.
await fresh();
await waitFor('.learning--welcome');
await clickButton('Empezar');
await waitFor('.lesson__ask');
await clickButton('Salir');
const backToWelcome = await waitFor('.learning--welcome', 3000);
await seedProgress();
await b.send('Page.reload');
await waitFor('.path');
await js(`document.querySelector('.path__node--available').click()`);
await waitFor('.lesson');
await clickButton('Salir');
const backToLearn = await waitFor('.path', 3000);
doc = await stored();
check(
  '16. a lesson left before any answer goes back without asking and records nothing',
  backToWelcome && backToLearn && doc.sessions.length === 1,
  `welcome ${backToWelcome}, aprender ${backToLearn}, sessions ${doc.sessions.length}`,
);

// 17. Free games keep their score.
await b.send('Page.navigate', { url: `${base}?mode=locate&set=europe-extended&seed=1x9k2q` });
await waitFor('.game-setup');
await clickButton('Empezar');
await waitFor('.game');
check('17. free games keep their score', await has('.game__score'));

// 18. An unexpected error on a screen shows a recovery message, not a blank page; nothing is lost.
await b.send('Page.navigate', { url: base });
await sleep(500);
await seedProgress();
await b.send('Page.reload');
await waitFor('.path');
const errorsBefore = errors.length;
const storedBefore = JSON.stringify(await stored());
// The profile's map creates a ResizeObserver in an effect: make that throw.
await js(
  `window.__RealRO = window.ResizeObserver; window.ResizeObserver = class { constructor() { throw new Error('browser check: broken ResizeObserver'); } };`,
);
await clickButton('Perfil');
await sleep(800);
const crashText = (await text('.crash')) ?? '';
check(
  '18. a failing screen shows the recovery message instead of a blank page',
  /Algo ha fallado/.test(crashText) && /progreso está guardado/.test(crashText),
  crashText.slice(0, 80),
);
check('18. the stored progress is untouched', JSON.stringify(await stored()) === storedBefore);
check(
  '18. the tab bar and the backup button stay reachable',
  (await has('nav.tabs')) &&
    (await js(
      `[...document.querySelectorAll('.crash button')].some((b) => b.innerText.trim() === 'Copia de seguridad')`,
    )),
);
await js(`window.ResizeObserver = window.__RealRO`);
await clickButton('Volver a Aprender');
check('18. «Volver a Aprender» recovers the app', await waitFor('.path', 3000));

// 19. An error while computing a screen (in App's own render, e.g. the profile's stamps) is caught
// too: the user can go back to Aprender or open the backup, not only reload.
await js(
  `window.__realFlatMap = Array.prototype.flatMap; Array.prototype.flatMap = function () { throw new Error('browser check: broken flatMap'); };`,
);
await clickButton('Perfil');
await sleep(500);
const computeCrash = (await text('.crash')) ?? '';
await js(`Array.prototype.flatMap = window.__realFlatMap`);
check(
  '19. an error computing a screen shows the recovery message with «Volver a Aprender»',
  /Algo ha fallado/.test(computeCrash) && /Volver a Aprender/.test(computeCrash),
  computeCrash.slice(0, 80),
);
await clickButton('Copia de seguridad');
check('19. «Copia de seguridad» opens the backup screen', await waitFor('input[type=file]', 3000));
await clickButton('Aprender');
check('19. the app is back on Aprender', await waitFor('.path', 3000));
// The errors provoked on purpose are not console errors of the app.
errors.length = errorsBefore;

// 10. No console errors.
check('10. no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));

writeFileSync(`${outDir}/atlas-results.txt`, results.join('\n') + '\n');
const failed = results.filter((r) => r.startsWith('FAIL')).length;
console.log(`\n${results.length - failed}/${results.length} PASS`);
await b.close?.();
process.exit(failed ? 1 : 0);
