// Plays lessons on the built app by reading each exercise from the DOM (shared by path.mjs and
// lesson.mjs): names, flags by their file, capitals, highlighted countries by the order of
// europe.json; map taps wait for the camera to settle (a tap during a framing animation would
// interrupt it, as a user's would).
import { readFileSync } from 'node:fs';
import { sleep } from './cdp.mjs';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const d = read('../../src/data/europe.json');
const names = read('../../src/data/names.es.json').names;
const flags = read('../../src/data/flags.json').flags;
const capitals = read('../../src/data/capitals.json').capitals;
const idByName = Object.fromEntries(Object.entries(names).map(([id, n]) => [n, id]));
const idByFlag = Object.fromEntries(Object.entries(flags).map(([id, f]) => [f.file, id]));
const capitalOf = (id) => capitals[id]?.es;
const get = (id) => d.countries.find((c) => c.id === id);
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

export const data = { d, names, flags, capitals, idByName, idByFlag, capitalOf, get };

/** A lesson bot on the CDP connection `b`. `shot(name)` saves a screenshot when one gets stuck. */
export function createLessonBot(b, { shot = async () => {} } = {}) {
  const js = (expr) => b.evaluate(expr);
  const text = (sel) => js(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? null`);
  const has = (sel) => js(`!!document.querySelector(${JSON.stringify(sel)})`);
  const clickButton = (label, scope = 'document') =>
    js(
      `(() => { const el = [...((${scope}) ?? document).querySelectorAll('button')].find((el) => el.innerText.trim() === ${JSON.stringify(label)} || el.getAttribute('aria-label') === ${JSON.stringify(label)}); el?.click(); return !!el; })()`,
    );
  const waitFor = async (sel, ms = 15000) => {
    for (let t = 0; t < ms && !(await has(sel)); t += 200) await sleep(200);
    return has(sel);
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
      if (ex.prompt.startsWith('Toca '))
        return idByName[ex.prompt.slice(5)] ?? countryIn(ex.prompt);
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
      await sleep(320);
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
    await sleep(320); // like a person: the player ignores taps in the first 300 ms of an exercise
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
    // A lesson's end screen, or a stage's celebration (a passed challenge or exam).
    await waitFor('.ending, .celebration', 4000);
    return played;
  }

  return {
    exerciseNow,
    answerOf,
    playExercise,
    playLesson,
    continueFeedback,
    tapCountry,
    visibleOther,
    placePiece,
    settled,
    camera,
    click,
    LESSON_MAP,
    PLACE_MAP,
  };
}
