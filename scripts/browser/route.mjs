// Visual and functional checks of the S7 Ruta (Aprender) on the built app (see README.md), on a
// realistic progress (Anclas completed, Atlántico 1 done): the current node and «Continuar» are in
// view without scrolling on small and regular iPhones (R1), node states differ by icon or shape
// and text contrast is AA in light and dark (R2), every access of the beta is there and works (R3),
// no horizontal overflow and ≥ 44 px targets (R4), reduced motion stops the animation (R5), the
// self-hosted fonts load, no console errors. Screenshots in scripts/browser/out/route-*.png.
//
//   npm run build && npm run preview   (other terminal)
//   node scripts/browser/route.mjs [outDir] [url]
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, sleep } from './cdp.mjs';

const [outDir = 'scripts/browser/out', base = 'http://localhost:4173/'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });

const b = await launch({ port: 9420 });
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
const waitFor = async (sel, ms = 15000) => {
  for (let t = 0; t < ms && !(await has(sel)); t += 200) await sleep(200);
  return has(sel);
};
const shot = async (name) => {
  const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${outDir}/route-${name}.png`, Buffer.from(data, 'base64'));
};
const viewport = (width, height, mobile = true) =>
  b.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: mobile ? 3 : 1,
    mobile,
  });
const media = (features) => b.send('Emulation.setEmulatedMedia', { features });

// Anclas completed (four lessons and a passed challenge) and the first lesson of Atlántico.
const T = Date.now() - 3_600_000;
const session = (n, x, k) => ({
  i: `route${String(k).padStart(9, '0')}`,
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
const DOC = {
  schema: 2,
  sessions: [
    ...['1', '2', '3', '4'].map((k, i) => session(`eu.anchors.${k}`, 'lesson', i)),
    session('eu.anchors.c', 'challenge', 5),
    session('eu.atlantic.1', 'lesson', 6),
  ],
};
const open = async () => {
  await b.send('Page.navigate', { url: base });
  await sleep(400);
  await js(`localStorage.setItem('geo-app:progress', ${JSON.stringify(JSON.stringify(DOC))})`);
  await b.send('Page.reload');
  await waitFor('.path [aria-current="step"]');
  await js(`document.fonts.ready`);
  await sleep(300);
};

/** Where the current node, «Continuar», the sticky top and the tab bar are. */
const geometry = () =>
  js(`(() => {
    const r = (el) => el && el.getBoundingClientRect();
    const node = r(document.querySelector('.path [aria-current="step"]'));
    const cta = r(document.querySelector('.path__cta'));
    const top = r(document.querySelector('.path__top'));
    const tabs = r(document.querySelector('nav.tabs'));
    return { node: node && [node.top, node.bottom], cta: cta && [cta.top, cta.bottom], top: top && top.bottom, tabs: tabs && tabs.top, h: innerHeight };
  })()`);

// R1 · the current stage is in view at once, on three phone sizes.
for (const [w, h, name] of [
  [375, 667, 'iphone-se'],
  [390, 844, 'iphone-15'],
  [430, 932, 'iphone-15-plus'],
]) {
  await viewport(w, h);
  await media([{ name: 'prefers-color-scheme', value: 'light' }]);
  await open();
  const g = await geometry();
  check(
    `R1 ${w}×${h}: the current node is fully visible between the top bar and «Continuar»`,
    g.node && g.node[0] >= g.top && g.node[1] <= g.cta[0],
    JSON.stringify(g),
  );
  check(
    `R1 ${w}×${h}: «Continuar» is visible above the tab bar`,
    g.cta && g.cta[0] >= 0 && g.cta[1] <= g.tabs,
  );
  await shot(name);
}

// R2 · states differ by icon or shape, not only by colour.
await viewport(390, 844);
await open();
const states = await js(`(() => {
  const icon = (el) => el.querySelector('svg path')?.getAttribute('d') ?? '';
  const of = (sel) => [...document.querySelectorAll(sel)];
  const done = of('.path__node--done'), locked = of('.path__node--locked');
  const current = of('.path__node--current'), available = of('.path__node--available:not(.path__node--current)');
  return {
    done: done.length, locked: locked.length, current: current.length, available: available.length,
    doneIcons: new Set(done.map(icon)).size, lockedIcons: new Set(locked.map(icon)).size,
    currentIcon: icon(current[0]), doneIcon: icon(done[0]), lockedIcon: icon(locked[0]),
    availableDiamond: available.every((el) => el.classList.contains('path__node--test')),
    sizes: [done[0], current[0], locked[0]].map((el) => Math.round(el.getBoundingClientRect().width)),
  };
})()`);
check(
  'R2 the four node states are present',
  states.done >= 5 && states.current === 1 && states.available >= 1 && states.locked >= 1,
  JSON.stringify({ d: states.done, c: states.current, a: states.available, l: states.locked }),
);
check(
  'R2 done shows a check, locked a lock, current its own icon',
  states.doneIcons === 1 &&
    states.lockedIcons === 1 &&
    new Set([states.doneIcon, states.lockedIcon, states.currentIcon]).size === 3,
);
check('R2 the other available nodes (tests) are diamonds', states.availableDiamond);
check(
  'R2 sizes differ: current > done > locked',
  states.sizes[1] > states.sizes[0] && states.sizes[0] > states.sizes[2],
  states.sizes.join(' / '),
);

/** Contrast ratio of each kind of text against what is painted behind it. */
const contrast = () =>
  js(`(() => {
    const parse = (c) => { const m = c.match(/[\\d.]+/g).map(Number); return m.length > 3 && m[3] === 0 ? null : m.slice(0, 3); };
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c) return c; } return [255, 255, 255]; };
    const ratio = (el) => { const a = lum(parse(getComputedStyle(el).color)), b = lum(bgOf(el)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
    const sels = ['.path__section-title', '.path__eyebrow', '.path__unit-title', '.path__unit-meta', '.path__node-name', '.path__skip', '.chips__name', '.chips__count', '.path__continent--current', '.path__continent--soon', '.path__cta', '.path__bubble strong', '.tabs__tab', '.tabs__tab--current', '.path__seal'];
    return sels.map((s) => { const el = document.querySelector(s); return el ? [s, +ratio(el).toFixed(2)] : [s, null]; });
  })()`);
for (const scheme of ['light', 'dark']) {
  await media([{ name: 'prefers-color-scheme', value: scheme }]);
  await sleep(200);
  const c = await contrast();
  const low = c.filter(([, r]) => r === null || r < 4.5);
  check(`R2 text contrast ≥ 4.5:1 in ${scheme}`, low.length === 0, JSON.stringify(low));
  await shot(`iphone-15-${scheme}`);
}
await media([{ name: 'prefers-color-scheme', value: 'light' }]);

// R4 · no horizontal overflow, ≥ 44 px targets, on the smallest phone.
await viewport(375, 667);
await open();
const layout = await js(`(() => {
  const content = document.querySelector('.shell__content');
  const small = [...document.querySelectorAll('.path button, nav.tabs button')].filter((el) => {
    const r = el.getBoundingClientRect(); return r.width > 0 && (r.width < 44 || r.height < 44);
  }).map((el) => el.getAttribute('aria-label') || el.innerText.trim());
  const chips = [...document.querySelectorAll('.chips__chip')].map((el) => Math.round(el.getBoundingClientRect().top));
  return { overflow: document.documentElement.scrollWidth > innerWidth || content.scrollWidth > content.clientWidth, small, oneRow: chips.length === 4 && new Set(chips).size === 1 };
})()`);
check('R4 375×667: no horizontal overflow', !layout.overflow);
check('R4 375×667: every button ≥ 44 px', layout.small.length === 0, layout.small.join(' | '));
check('R4 375×667: the four practices on one row', layout.oneRow);

// R3 · every access of the beta is there and works.
const access = await js(`(() => ({
  continents: document.querySelectorAll('.path__continent').length,
  soon: document.querySelectorAll('.path__continent--soon').length,
  chips: [...document.querySelectorAll('.chips__chip')].map((el) => el.getAttribute('aria-label').split(':')[0]),
  skips: document.querySelectorAll('.path__skip').length,
  nodes: document.querySelectorAll('.path__node').length,
  exam: !!document.querySelector('.path__unit--exam .path__node'),
  tabs: [...document.querySelectorAll('nav.tabs button')].map((el) => el.innerText.trim()),
  cta: document.querySelector('.path__cta')?.innerText.trim(),
  more: !!document.querySelector('.path__soon'),
}))()`);
check(
  'R3 continents (Europa + 4 coming soon), four practices, «Ya me lo sé», 18 nodes with the exam',
  access.continents === 5 &&
    access.soon === 4 &&
    access.chips.join() === 'Ubicación,Formas,Banderas,Capitales' &&
    access.skips === 3 &&
    access.nodes === 18 &&
    access.exam &&
    access.more,
  JSON.stringify(access),
);
check(
  'R3 tabs and «Continuar · Sus banderas»',
  access.tabs.join() === 'Aprender,Arcade,Perfil' && access.cta === 'Continuar · Sus banderas',
);
await js(`document.querySelector('.path__cta').click()`);
check('R3 «Continuar» opens the lesson', await waitFor('.lesson', 4000));
await open();
await js(`document.querySelectorAll('.chips__chip')[2].click()`);
check('R3 a practice chip opens its practice', await waitFor('.practice', 3000));
await open();
await js(
  `[...document.querySelectorAll('nav.tabs button')].find((el) => el.innerText.trim() === 'Arcade').click()`,
);
check('R3 the Arcade tab opens Arcade', await waitFor('.home', 3000));
await open();
await js(`document.querySelector('.path__unit--open .path__skip').click()`);
check('R3 «Ya me lo sé» opens the challenge', await waitFor('.lesson', 4000));

// R5 · reduced motion: the current node does not float.
await open();
const anim = () => js(`getComputedStyle(document.querySelector('.path__halo')).animationName`);
const moving = await anim();
await media([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await sleep(200);
const still = await anim();
check(
  'R5 the current node floats, and stops with reduced motion',
  moving === 'path-bob' && still === 'none',
  `${moving} → ${still}`,
);
await media([]);

// Review I-1, I-2 · non-text indicators ≥ 3:1 in both themes: the active tab's icon on its pill,
// and the check of a done node on its green.
const nonText = () =>
  js(`(() => {
    const parse = (c) => c.match(/[\\d.]+/g).map(Number).slice(0, 3);
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const ratio = (a, b) => { const x = lum(parse(a)), y = lum(parse(b)); return +((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2); };
    const pill = document.querySelector('.tabs__tab--current .tabs__icon');
    const done = document.querySelector('.path__node--done');
    return { tabIcon: ratio(getComputedStyle(pill).color, getComputedStyle(pill).backgroundColor), check: ratio(getComputedStyle(done).color, getComputedStyle(done).backgroundColor) };
  })()`);
for (const scheme of ['light', 'dark']) {
  await viewport(390, 844);
  await media([{ name: 'prefers-color-scheme', value: scheme }]);
  await open();
  const r = await nonText();
  check(
    `review I-1/I-2 ${scheme}: active tab icon and done check ≥ 3:1`,
    r.tabIcon >= 3 && r.check >= 3,
    JSON.stringify(r),
  );
}
await media([{ name: 'prefers-color-scheme', value: 'light' }]);

// Review I-3 · at 320 px, with the current node deeper in the stage, nothing leaves the column.
const DEEP = {
  schema: 2,
  sessions: [
    ...DOC.sessions,
    session('eu.atlantic.2', 'lesson', 7),
    session('eu.atlantic.3', 'lesson', 8),
  ],
};
await viewport(320, 640);
await b.send('Page.navigate', { url: base });
await sleep(400);
await js(`localStorage.setItem('geo-app:progress', ${JSON.stringify(JSON.stringify(DEEP))})`);
await b.send('Page.reload');
await waitFor('.path [aria-current="step"]');
await js(`document.fonts.ready`);
await sleep(300);
const out = await js(
  `[...document.querySelectorAll('.path__bubble, .path__node-name')].filter((el) => { const r = el.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; }).map((el) => el.innerText.trim())`,
);
check(
  'review I-3 320×640, current «Todo junto»: no bubble or name leaves the screen',
  out.length === 0,
  JSON.stringify(out),
);
await shot('320');

// Review I-4 · the welcome screen keeps its S6 chips (not redesigned in this cut).
await viewport(390, 844);
await b.send('Page.navigate', { url: base });
await sleep(400);
await js(`localStorage.clear()`);
await b.send('Page.reload');
await waitFor('.learning--welcome .chips__chip');
const welcome = await js(
  `(() => { const c = document.querySelector('.learning--welcome .chips__chip'); return { bar: !!c.querySelector('.chips__bar'), shadow: getComputedStyle(c).boxShadow }; })()`,
);
check(
  'review I-4 the welcome keeps its S6 chips (bar, no relief)',
  welcome.bar && welcome.shadow === 'none',
  JSON.stringify(welcome),
);

// Fonts: on the Ruta, each self-hosted face is actually loaded (not a fallback).
await viewport(390, 844);
await open();
const fonts = await js(
  `['Bricolage Grotesque', 'Figtree', 'DM Mono'].map((family) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === family && f.status === 'loaded'))`,
);
check(
  'fonts: Bricolage Grotesque, Figtree and DM Mono loaded',
  fonts.every(Boolean),
  JSON.stringify(fonts),
);

// Desktop: side rail and centred column.
await viewport(1280, 800, false);
await open();
await shot('desktop');
check(
  'desktop: no horizontal overflow',
  !(await js(`document.documentElement.scrollWidth > innerWidth`)),
);

check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));

const failed = results.filter((r) => r.startsWith('FAIL'));
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length > 0 ? 1 : 0);
