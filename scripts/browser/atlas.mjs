// Browser checks of the S6 Atlas cut 1 journey on the built app (see README.md): welcome on a fresh
// profile, game links skip it, group presentation at the user's pace, guided practice restricted
// to the group, learning summary, progress kept across reloads, abandoned games keep their
// answers, no duplicated answers, failing storage warns, import of a backup, phone layout and
// basic accessibility, console errors.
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

// 3. Presentation at the user's pace (A2).
await fresh();
await waitFor('.learning--welcome');
await clickButton('Empezar');
await waitFor('.intro');
const p0 = await text('.intro__progress');
await sleep(5000);
check('3. the presentation never advances by itself', (await text('.intro__progress')) === p0, p0);
await clickButton('Siguiente');
const p1 = await text('.intro__progress');
await key('Enter');
const p2 = await text('.intro__progress');
check(
  '3. Next and Enter advance one country each',
  p0 === '1 de 5' && p1 === '2 de 5' && p2 === '3 de 5',
  `${p0} → ${p1} → ${p2}`,
);
await shot('intro');
await clickButton('Saltar');
await waitFor('.game');
await sleep(1200);

// 4. Practice restricted to the group; learning summary (A2, A3).
const q1 = await question();
check('4. the practice asks about a country of the group', ANCHORS.includes(q1), q1);
const before = await attempts();
await tapCountry('PRT');
await sleep(300);
check(
  '4. tapping outside the group is a notice, not an attempt',
  (await attempts()) === before && /no está|fuera/i.test((await text('.game__feedback')) ?? ''),
  (await text('.game__feedback')) ?? '',
);
for (let n = 0; n < 5; n++) {
  const q = await question();
  await tapCountry(q);
  await sleep(1500);
}
check('4. the session ends in the learning summary', await waitFor('.learning__changes', 5000));
const summary = (await text('.results__panel')) ?? '';
check(
  '4. the summary shows the five countries learning',
  ANCHORS.every((id) => summary.includes(`${names[id]}: Aprendiendo`)),
);
await shot('summary');

// 5. Reload keeps progress and opens Hoy (A4).
await b.send('Page.reload');
check('5. after reload the app opens on Hoy', await waitFor('.learning__card'));
let doc = await stored();
const guided = doc?.sessions.filter((s) => s.x === 'guided') ?? [];
check(
  '5. one guided session with 5 answers is stored',
  guided.length === 1 && guided[0].a.length === 5 && guided[0].g === 'group:anchors',
  JSON.stringify(guided.map((s) => s.a.length)),
);
await shot('today');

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
await waitFor('.learning__card');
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

// 9. Phone: no horizontal overflow, 44 px buttons, accessible names (welcome, intro, Hoy).
await b.send('Emulation.setDeviceMetricsOverride', {
  width: 390,
  height: 844,
  deviceScaleFactor: 3,
  mobile: true,
});
const layoutOk = () =>
  js(`(() => {
    const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
    const buttons = [...document.querySelectorAll('main button, .intro button')];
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
await waitFor('.intro');
l = await layoutOk();
check(
  '9. phone presentation: no overflow, ≥ 44 px, named buttons',
  !l.overflow && l.small.length === 0 && l.unnamed === 0,
  JSON.stringify(l),
);
await shot('phone-intro');
await b.send('Page.navigate', { url: base });
await sleep(500);
await js(
  `localStorage.setItem('${KEY}', JSON.stringify({ schema: 1, sessions: [{ i: 'phonecheck0001', t: Date.now(), z: 0, m: 'locate', g: 'europe-extended', s: '1', v: 1, x: 'free', o: 'play', a: [['ESP', 0, 0]] }] }))`,
);
await b.send('Page.reload');
await waitFor('.learning__card');
l = await layoutOk();
check(
  '9. phone Hoy: no overflow, ≥ 44 px, named buttons',
  !l.overflow && l.small.length === 0 && l.unnamed === 0,
  JSON.stringify(l),
);
await shot('phone-today');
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
  return !!el && el.tagName === 'BUTTON' && el.matches(':focus-visible') &&
    getComputedStyle(el).outlineStyle !== 'none'; })()`);
check('9. keyboard focus is visible on Hoy', focusVisible);

// ---------- Final review fixes ----------
await b.send('Emulation.setDeviceMetricsOverride', {
  width: 1280,
  height: 800,
  deviceScaleFactor: 1,
  mobile: false,
});
/** Plays the guided practice on screen (every question right at the first attempt). */
const playGuided = async () => {
  await waitFor('.intro');
  await clickButton('Saltar');
  await waitFor('.game');
  await sleep(1200);
  for (let n = 0; n < 6 && !(await has('.learning__changes')); n++) {
    await tapCountry(await question());
    await sleep(1500);
  }
  return waitFor('.learning__changes', 5000);
};

// 12. Restore a backup from the welcome screen, without playing first (review I2).
await fresh();
await waitFor('.learning--welcome');
await clickButton('Restaurar una copia');
const restoreOpen = await waitFor('input[type=file]', 3000);
if (restoreOpen) {
  const r = await b.send('DOM.getDocument');
  const q = await b.send('DOM.querySelector', {
    nodeId: r.root.nodeId,
    selector: 'input[type=file]',
  });
  await b.send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [join(process.cwd(), backup)] });
  await sleep(800);
  await clickButton('Volver a Hoy');
}
check(
  '12. a fresh browser can restore a backup from the welcome screen and land on Hoy',
  restoreOpen && (await waitFor('.learning__card', 3000)),
);

// 13. With storage failing, the first-run summary warns and promises nothing (review I3).
const failing = await b.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };`,
});
await fresh();
await waitFor('.learning--welcome');
await clickButton('Empezar');
await playGuided();
const panel = (await text('.results__panel')) ?? '';
check(
  '13. first-run summary warns when nothing is saved and does not promise tomorrow',
  /no se está guardando/.test(panel) && !/Mañana comprobaremos/.test(panel),
  panel.slice(0, 120),
);
// 13b. Importing while storage fails never claims the progress was saved.
await clickButton('Ir a Hoy');
await waitFor('.learning__card');
await clickButton('Copia de seguridad');
await waitFor('input[type=file]');
{
  const r = await b.send('DOM.getDocument');
  const q = await b.send('DOM.querySelector', {
    nodeId: r.root.nodeId,
    selector: 'input[type=file]',
  });
  await b.send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [join(process.cwd(), backup)] });
  await sleep(800);
}
const failedImport = (await text('.learning__import-status')) ?? '';
check(
  '13b. an import whose save fails says so and never claims it was saved',
  /Archivo válido/.test(failedImport) &&
    /No se ha podido guardar/.test(failedImport) &&
    !/Progreso guardado/.test(failedImport),
  failedImport,
);
await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: failing.identifier });

// 14–15. Sessions chained from the first summary are 'today' (review M1); Hoy follows the clock (I1).
const clock = await b.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => { const Real = Date; let shift = 0;
    window.__shiftDays = (d) => { shift = d * 86400000; };
    class FakeDate extends Real {
      constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); }
      static now() { return Real.now() + shift; }
    }
    window.Date = FakeDate; })();`,
});
await fresh();
await waitFor('.learning--welcome');
await clickButton('Empezar');
await playGuided();
await js(`document.querySelector('.results__actions .button--primary').click()`);
await waitFor('.intro');
await clickButton('Saltar');
await waitFor('.game');
await sleep(1200);
await tapCountry(await question());
await sleep(800);
doc = await stored();
const chained = doc?.sessions.find((s) => s.g === 'group:atlantic');
check(
  '14. a session chained from the first summary is recorded with origin today',
  chained?.o === 'today',
  chained?.o ?? 'none',
);
await b.send('Page.navigate', { url: base });
await waitFor('.learning__card');
const beforeShift = await text('.learning__card-title');
await js(
  `window.__shiftDays(1); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus'));`,
);
await sleep(500);
const afterShift = await text('.learning__card-title');
check(
  '15. a tab left open overnight shows the next day’s review when it becomes visible again',
  beforeShift !== 'Comprueba lo que has visto' && afterShift === 'Comprueba lo que has visto',
  `${beforeShift} → ${afterShift}`,
);
await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clock.identifier });

// 16. Leave the presentation without practising, from the welcome screen and from Hoy.
await fresh();
await waitFor('.learning--welcome');
await clickButton('Empezar');
await waitFor('.intro');
await clickButton('Salir');
const backToWelcome = await waitFor('.learning--welcome', 3000);
await js(
  `localStorage.setItem('${KEY}', JSON.stringify({ schema: 1, sessions: [{ i: 'introcheck0001', t: Date.now(), z: 0, m: 'locate', g: 'europe-extended', s: '1', v: 1, x: 'free', o: 'play', a: [['test:browsercheck', 0, 0]] }] }))`,
);
await b.send('Page.reload');
await waitFor('.learning__card');
await clickButton('Jugar');
await waitFor('.intro');
await clickButton('Salir');
const backToToday = await waitFor('.learning__card', 3000);
doc = await stored();
check(
  '16. the presentation can be left to Welcome or Hoy without starting the practice',
  backToWelcome && backToToday && doc.sessions.length === 1,
  `welcome ${backToWelcome}, hoy ${backToToday}, sessions ${doc.sessions.length}`,
);

// 17. Guided practice shows no score and no points; free games keep them.
await clickButton('Jugar');
await waitFor('.intro');
await clickButton('Saltar');
await waitFor('.game');
await sleep(1200);
const guidedScore = await has('.game__score');
await tapCountry(await question());
await sleep(300);
const guidedFeedback = (await text('.game__feedback')) ?? '';
await b.send('Page.navigate', { url: `${base}?mode=locate&set=europe-extended&seed=1x9k2q` });
await waitFor('.game-setup');
await clickButton('Empezar');
await waitFor('.game');
const freeScore = await has('.game__score');
check(
  '17. guided practice hides the score and points; free games keep their score',
  !guidedScore && /Correcto/.test(guidedFeedback) && !/\+\d/.test(guidedFeedback) && freeScore,
  `guided score ${guidedScore}, feedback «${guidedFeedback}», free score ${freeScore}`,
);

// 10. No console errors.
check('10. no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));

writeFileSync(`${outDir}/atlas-results.txt`, results.join('\n') + '\n');
const failed = results.filter((r) => r.startsWith('FAIL')).length;
console.log(`\n${results.length - failed}/${results.length} PASS`);
await b.close?.();
process.exit(failed ? 1 : 0);
