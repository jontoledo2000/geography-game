// Browser checks of the Flags and Capitals modes on the built app (see README.md): home and
// setup, every direction, distinct options, flags loaded with their official proportions,
// accessible names that never give the answer away, scoring, discarded options, reveal and
// Continue, capital notes after answering, keys 1–4 and the dialog's priority, results with the
// map and a reproducible link.
//
//   npm run build && npm run preview   (other terminal)
//   node scripts/browser/choice.mjs [outDir] [url]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { launch, sleep } from './cdp.mjs';

const [outDir = 'scripts/browser/out', base = 'http://localhost:4173/'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const flagsJson = JSON.parse(read('../../src/data/flags.json')).flags;
/** Flags are published under neutral (hash) names: file name → flag entry. */
const flagByFile = Object.fromEntries(
  Object.values(flagsJson).map((e) => [e.file.split('/').pop(), e]),
);
const namesEs = JSON.parse(read('../../src/data/names.es.json')).names;

/** The reference games pinned in the core tests (seed 1x9k2q, europe-extended, mix). */
function reference(file, name) {
  const block = read(file).match(new RegExp(`const ${name}[^=]*= \\[([\\s\\S]*?)\\];`))[1];
  return [...block.matchAll(/'([^']+)'/g)].map((m) => {
    const [countryId, kind, ...options] = m[1].split(' ');
    return { countryId, kind, options };
  });
}
const REF = {
  flags: reference('../../src/core/game/flags.test.ts', 'FLAGS_REFERENCE'),
  capitals: reference('../../src/core/game/capitals.test.ts', 'CAPITALS_REFERENCE'),
};
const correctOf = (q) => (q.kind === 'country-to-capital' ? `cap:${q.countryId}` : q.countryId);
const url = (mode, q = 'mix') => `${base}?mode=${mode}&set=europe-extended&seed=1x9k2q&q=${q}`;

const b = await launch({ port: 9396 });
const results = [];
const check = (name, ok, info = '') => {
  const line = `${ok ? 'PASS' : 'FAIL'} ${name} ${info}`;
  results.push(line);
  console.log(line);
};
const errors = [];
await b.send('Runtime.enable');
b.on((m) => {
  if (m.method === 'Runtime.exceptionThrown')
    errors.push(String(m.params.exceptionDetails.exception?.description));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    errors.push(JSON.stringify(m.params.args).slice(0, 300));
});

const js = (expr) => b.evaluate(expr);
const text = (sel) => js(`document.querySelector('${sel}')?.innerText ?? null`);
const shot = async (name) => {
  const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${outDir}/choice-${name}.png`, Buffer.from(data, 'base64'));
};
const clickButton = (label) =>
  js(
    `[...document.querySelectorAll('button')].find((el) => el.innerText.trim() === ${JSON.stringify(label)} || el.getAttribute('aria-label') === ${JSON.stringify(label)})?.click()`,
  );
const clickOption = (i) => js(`document.querySelectorAll('.choice__option')[${i}].click()`);
const key = async (k) => {
  for (const type of ['keyDown', 'keyUp']) {
    await b.send('Input.dispatchKeyEvent', {
      type,
      key: k,
      code: /^\d$/.test(k) ? `Digit${k}` : k,
      text: type === 'keyDown' ? (k === 'Enter' ? String.fromCharCode(13) : k) : undefined,
      windowsVirtualKeyCode: k === 'Enter' ? 13 : k.charCodeAt(0),
    });
  }
  await sleep(150);
};
const progress = async () => Number((await text('.game__stats'))?.match(/(\d+)\//)?.[1]);
const score = async () => Number((await text('.game__score'))?.match(/\d+/)?.[0]);
const feedback = async () => (await text('.game__feedback')) ?? '';
/** What the current question shows: prompt text, flag in the prompt, option texts / flags. */
const view = () =>
  js(`(() => {
    const opts = [...document.querySelectorAll('.choice__option')];
    return {
      prompt: document.querySelector('.choice__prompt')?.innerText ?? '',
      promptFlag: document.querySelector('.choice__prompt-flag img')?.getAttribute('src')?.split('/').pop() ?? null,
      promptAlt: document.querySelector('.choice__prompt-flag img')?.getAttribute('alt') ?? null,
      texts: opts.map((o) => o.querySelector('.choice__text')?.innerText ?? null),
      flags: opts.map((o) => o.querySelector('img')?.getAttribute('src')?.split('/').pop() ?? null),
      labels: opts.map((o) => o.getAttribute('aria-label')),
      disabled: opts.map((o) => o.disabled),
    };
  })()`);
/** Every flag on screen: loaded, and drawn at its official proportion (±2 %). */
const flagsOk = () =>
  js(`(async () => {
    const imgs = [...document.querySelectorAll('img.flag')];
    await Promise.all(imgs.map((i) => i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })));
    return imgs.map((i) => ({ id: i.getAttribute('src').split('/').pop().replace('.svg', ''),
      ok: i.naturalWidth > 0, ratio: i.clientWidth / i.clientHeight }));
  })()`);
const startGame = async (mode, q) => {
  await b.send('Page.navigate', { url: url(mode, q) });
  await sleep(1500);
  await clickButton('Empezar');
  await sleep(700);
};
const COUNTRY_NAMES = Object.values(namesEs);

async function checkFlagsOnScreen(label) {
  const flags = await flagsOk();
  const bad = flags.filter(
    (f) => !f.ok || Math.abs(f.ratio / flagByFile[f.id + '.svg'].ratio - 1) > 0.02,
  );
  check(
    `${label}: flags loaded at their official proportion`,
    flags.length > 0 && bad.length === 0,
    bad.map((f) => `${f.id} ${f.ok ? f.ratio.toFixed(3) : 'broken'}`).join(', '),
  );
}

for (const [device, metrics] of [
  ['desktop', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }],
  ['phone', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true }],
]) {
  await b.send('Emulation.setDeviceMetricsOverride', metrics);

  // 1. Home and setup.
  await b.send('Page.navigate', { url: base });
  await sleep(1000);
  const modes = await js(
    `[...document.querySelectorAll('.home__mode-name')].map((e) => e.innerText)`,
  );
  check(
    `${device} 1. home offers Banderas and Capitales`,
    modes.includes('Banderas') && modes.includes('Capitales'),
  );
  await b.send('Page.navigate', { url: url('flags', 'from-country') });
  await sleep(1200);
  check(
    `${device} 1. setup reads the direction from the link`,
    (
      await js(`[...document.querySelectorAll('.game-setup select')].map((s) => s.value).join()`)
    ).includes('from-country'),
  );

  // 2–4. Every direction of each mode: the right kind of prompt and options, all distinct.
  for (const [mode, q, expect] of [
    ['flags', 'to-country', { promptFlag: true, optionFlags: false }],
    ['flags', 'from-country', { promptFlag: false, optionFlags: true }],
    ['capitals', 'to-country', { promptFlag: false, optionFlags: false, prompt: /capital/ }],
    ['capitals', 'from-country', { promptFlag: false, optionFlags: false, prompt: /capital de/ }],
  ]) {
    await startGame(mode, q);
    const v = await view();
    const shown = expect.optionFlags ? v.flags : v.texts;
    check(
      `${device} 2. ${mode} ${q}: prompt and 4 distinct options of the right kind`,
      !!v.promptFlag === expect.promptFlag &&
        shown.length === 4 &&
        shown.every(Boolean) &&
        new Set(shown).size === 4 &&
        (!expect.prompt || expect.prompt.test(v.prompt)),
      `${v.prompt} | ${shown.join(', ')}`,
    );
    if (mode === 'flags') {
      await sleep(500);
      const fetched = await js(
        `[...new Set(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/flags/')))].length`,
      );
      check(
        `${device} 3. ${mode} ${q}: only this question's and the next question's flags are downloaded`,
        fetched >= 1 && fetched <= 8,
        `${fetched} of 51`,
      );
      await checkFlagsOnScreen(`${device} 3. ${mode} ${q}`);
      const attrs = [v.promptAlt, ...v.labels].filter(Boolean);
      check(
        `${device} 4. ${mode} ${q}: accessible names never name a country`,
        attrs.every((a) => !COUNTRY_NAMES.some((n) => a.includes(n))) &&
          (!v.promptFlag || v.promptAlt === 'Bandera') &&
          (!expect.optionFlags || v.labels.every((l, i) => l === `Opción ${i + 1}`)),
        attrs.join(', '),
      );
    }
  }

  // 5–7. Mixed games played with the reference answers.
  for (const mode of ['flags', 'capitals']) {
    await startGame(mode, 'mix');
    const first = await view();
    const ref = REF[mode];
    const kinds = new Set(ref.map((q) => q.kind));
    check(
      `${device} 2. ${mode} mix mixes both directions`,
      kinds.size === 2,
      [...kinds].join(', '),
    );

    // Q1: a wrong option, then the same again (free), then the right one → 40.
    const q1 = ref[0];
    const right1 = q1.options.indexOf(correctOf(q1));
    const wrong1 = right1 === 0 ? 1 : 0;
    await clickOption(wrong1);
    const afterWrong = await view();
    check(
      `${device} 5. ${mode}: a wrong option is discarded and costs one attempt`,
      afterWrong.disabled[wrong1] && /intento/.test(await feedback()),
      await feedback(),
    );
    await clickOption(wrong1);
    check(
      `${device} 5. ${mode}: choosing it again costs nothing`,
      /queda 1 intento/.test(await feedback()),
    );
    // 6. Keys: the right option by its number.
    await key(String(right1 + 1));
    check(
      `${device} 6. ${mode}: key ${right1 + 1} chooses that option → +40`,
      (await score()) === 40,
      await feedback(),
    );
    await sleep(1400);
    check(`${device} 5. ${mode}: auto-advance after a correct answer`, (await progress()) === 2);
    await sleep(1400);
    check(`${device} 5. ${mode}: advances only once`, (await progress()) === 2);

    // Q2: dialog priority — with the quit confirmation open, keys and Enter do nothing.
    const q2 = ref[1];
    await clickButton('Opciones de la partida');
    await sleep(100);
    await clickButton('Abandonar');
    await sleep(150);
    await key(String(q2.options.indexOf(correctOf(q2)) + 1));
    await key('Enter');
    check(
      `${device} 6. ${mode}: keys do nothing while a confirmation is open; Enter there means No`,
      (await score()) === 40 && (await progress()) === 2 && (await text('.game__confirm')) === null,
      `score ${await score()}`,
    );
    await key(String(q2.options.indexOf(correctOf(q2)) + 1));
    check(
      `${device} 6. ${mode}: keys work again once it is closed → +100`,
      (await score()) === 140,
    );
    await sleep(1500);

    // Q3: two wrong options → revealed, waits for Continue.
    const q3 = ref[2];
    const wrong3 = q3.options
      .map((o, i) => [o, i])
      .filter(([o]) => o !== correctOf(q3))
      .map(([, i]) => i);
    await clickOption(wrong3[0]);
    await clickOption(wrong3[1]);
    await sleep(200);
    check(
      `${device} 5. ${mode}: two mistakes reveal the answer`,
      /^Era /.test(await feedback()),
      await feedback(),
    );
    await shot(`${device}-${mode}-revealed`);
    await sleep(1500);
    check(`${device} 5. ${mode}: a reveal waits for Continue`, (await progress()) === 3);
    await clickButton('Continuar');
    await sleep(300);

    // Q4 (VAT in both reference games): right answer; capital note only after answering.
    const q4 = ref[3];
    // Keep a handle on this question's prompt flag (Q4 and Q5 are both flag → country in Flags).
    await js(`void (window.__promptFlag = document.querySelector('.choice__prompt-flag img'))`);
    const noteBefore = await text('.choice__note');
    await clickOption(q4.options.indexOf(correctOf(q4)));
    await sleep(200);
    const noteAfter = await text('.choice__note');
    if (mode === 'capitals') {
      check(
        `${device} 5. capitals: the Vatican note appears only after answering`,
        noteBefore === null && /ciudad-estado/.test(noteAfter ?? ''),
        noteAfter ?? '',
      );
    } else {
      check(`${device} 5. flags: no capital notes`, noteBefore === null && noteAfter === null);
    }
    await sleep(1400);
    if (mode === 'flags') {
      // A new question gets a new <img>: the previous flag never stays on screen while the next
      // one loads.
      check(
        `${device} 3. flags: the previous prompt flag is replaced, not reused, on the next question`,
        (await js(
          `!!window.__promptFlag && !window.__promptFlag.isConnected && !!document.querySelector('.choice__prompt-flag img')`,
        )) === true,
      );
    }

    // Q5–Q10: right answers.
    for (let i = 4; i < 10; i++) {
      const q = ref[i];
      if (mode === 'flags')
        await checkFlagsOnScreen(`${device} 3. flags Q${i + 1}`).catch(() => {});
      await clickOption(q.options.indexOf(correctOf(q)));
      await sleep(1450);
    }
    await sleep(400);

    // 7. Results, map review and a reproducible link.
    const panel = (await text('.results__panel')) ?? '';
    check(
      `${device} 7. ${mode}: results 840 / 1000 with the mistakes`,
      panel.includes('840 / 1000') &&
        (await js(`document.querySelectorAll('.results__mistake').length`)) === 2,
      panel.split('\n').slice(0, 3).join(' | '),
    );
    await js(`document.querySelector('.results__mistake').click()`);
    await sleep(700);
    check(
      `${device} 7. ${mode}: tapping a mistake shows the country on the map`,
      (await js(`document.querySelectorAll('.map__hl--revealed').length`)) === 1,
    );
    await shot(`${device}-${mode}-results`);
    const link = await js(`document.querySelector('.results__link').value`);
    check(
      `${device} 7. ${mode}: replay link carries mode, set, seed and direction`,
      link.endsWith(`?mode=${mode}&set=europe-extended&seed=1x9k2q&q=mix`),
      link,
    );
    await b.send('Page.navigate', { url: link });
    await sleep(1500);
    await clickButton('Empezar');
    await sleep(700);
    const again = await view();
    check(
      `${device} 7. ${mode}: the link replays the same first question and options`,
      JSON.stringify(again) === JSON.stringify(first),
    );
  }
}

check('8. no runtime errors', errors.length === 0, errors.join(' | '));
console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} PASS`);
b.close();
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
