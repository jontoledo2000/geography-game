// Captures real progress logs of a build (S8 corte 1, historical compatibility): the app is played
// by the lesson bot through the path's scenarios and each resulting progress document is saved as
// a test fixture. Run against a build of the version to capture (the S7 beta build, eb35260).
//
//   npm run build && npm run preview   (other terminal, serving the build to capture)
//   node scripts/browser/capture-history.mjs <outDir> [url] [prefix]

import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, sleep } from './cdp.mjs';
import { createLessonBot } from './lessonBot.mjs';

const [outDir, base = 'http://localhost:4173/', prefix = 's7'] = process.argv.slice(2);
if (!outDir) throw new Error('usage: capture-history.mjs <outDir> [url] [prefix]');
mkdirSync(outDir, { recursive: true });
const b = await launch({ port: 9434 });
process.on('exit', () => b.close());
const js = (expr) => b.evaluate(expr);
const has = (sel) => js(`!!document.querySelector(${JSON.stringify(sel)})`);
const waitFor = async (sel, ms = 15000) => {
  for (let t = 0; t < ms && !(await has(sel)); t += 200) await sleep(200);
  return has(sel);
};
const bot = createLessonBot(b, { shot: async () => {} });
const click = (label) =>
  js(
    `(() => { const el = [...document.querySelectorAll('button')].find((el) => el.innerText.replace(/\\s+/g, ' ').trim() === ${JSON.stringify(label)} || el.getAttribute('aria-label') === ${JSON.stringify(label)}); el?.click(); return !!el; })()`,
  );
await b.send('Emulation.setDeviceMetricsOverride', {
  width: 390,
  height: 844,
  deviceScaleFactor: 2,
  mobile: true,
});

const fresh = async () => {
  await b.send('Page.navigate', { url: base });
  await sleep(400);
  await js(`localStorage.clear(); localStorage.setItem('geo-app:settings', '{"muted":true}')`);
  await b.send('Page.reload');
  await sleep(900);
};
const save = async (name, note) => {
  const doc = await js(`JSON.parse(localStorage.getItem('geo-app:progress'))`);
  writeFileSync(
    `${outDir}/${prefix}-${name}.json`,
    `${JSON.stringify({ captured: `${prefix} build, scenario: ${note}`, doc }, null, 1)}\n`,
  );
  console.log(name, doc.sessions.length, 'sessions');
};
/** Plays the lesson on screen, missing the answers whose index `wrong` says. */
const play = async (wrong = () => false) => {
  await waitFor('.lesson');
  await sleep(320);
  await bot.playLesson(wrong);
};
const continueOn = async () => {
  await js(
    `document.querySelector('.celebration__next, .ending__actions .button--primary')?.click()`,
  );
  await sleep(500);
};

// 1. The whole guided route of Anclas: lessons 1–4 and its challenge, all right.
await fresh();
await click('Empezar');
for (let n = 0; n < 5; n++) {
  await play();
  await continueOn();
}
await save('route-anchors', 'lessons 1-4 and the challenge of Anclas, all right');

// 2. Then «Ya me lo sé» on Atlántico, missed on purpose often enough to fail, then passed.
await click('Volver a la ruta');
await waitFor('.path');
await click('Ya me lo sé: Atlántico');
await play((ex, i) => i % 3 === 0);
await save(
  'skip-atlantic-failed',
  'route-anchors + Atlántico challenge via skip, one in three missed',
);
await click('Reintentar');
await play();
await save('skip-atlantic-passed', 'the above + the Atlántico challenge retried and passed');

// 3. Boundary: a challenge with exactly the pass mark (3 misses of 18) and one below (4 misses).
await fresh();
await click('Empezar');
await play();
await click('Volver a la ruta');
await waitFor('.path');
await click('Ya me lo sé: Anclas');
let misses = 0;
await play(() => misses < 4 && ++misses > 0);
await save('anchors-four-misses', 'lesson 1 + Anclas challenge with its first 4 answers missed');
await click('Reintentar');
misses = 0;
await play(() => misses < 3 && ++misses > 0);
await save('anchors-three-misses', 'the above + Anclas challenge with its first 3 answers missed');

// 4. The section exam from the welcome screen, passed; and a fresh one failed.
await fresh();
await click('Ya sé geografía: ponme a prueba');
await play();
await save('exam-passed', 'section exam from the welcome screen, all right');
await fresh();
await click('Ya sé geografía: ponme a prueba');
await play((ex, i) => i % 2 === 0);
await save('exam-failed', 'section exam from the welcome screen, every other answer missed');

// 5. A challenge left halfway.
await fresh();
await click('Empezar');
await play();
await click('Volver a la ruta');
await waitFor('.path');
await click('Ya me lo sé: Anclas');
await waitFor('.lesson');
await sleep(320);
for (let i = 0; i < 5; i++) await bot.playExercise();
await js(`document.querySelector('.lesson__exit')?.click()`);
await sleep(300);
await click('Sí');
await waitFor('.path');
await save('challenge-abandoned', 'lesson 1 + Anclas challenge left after 5 answers');

process.exit(0);
