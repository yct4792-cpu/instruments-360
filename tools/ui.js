/* Drive the built app's pages in jsdom (no browser, no layout): node tools/ui.js
   WebGL and audio are stand-ins, so this checks behaviour, not looks. */
const path = require('path');
const fs = require('fs');
const { JSDOM, VirtualConsole } = require('/home/user/deps/node_modules/jsdom');
const APP = path.resolve(__dirname, '../app');
let html = fs.readFileSync(APP + '/index.html', 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
html = html.replace(/<script[\s\S]*?<\/script>/g, '');

const errs = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => errs.push('jsdom: ' + String((e.detail && e.detail.stack) || e.message).split('\n').slice(0, 3).join(' | ')));
vc.on('error', (...a) => errs.push('console: ' + a.map(x => (x && x.stack) || x).join(' ').slice(0, 300)));
const dom = new JSDOM(html, { url: 'https://example.test/app/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
const w = dom.window;
const d = w.document;

const ctx = () => new Proxy({}, {
  get: (t, k) => {
    if (k in t) return t[k];
    if (k === 'measureText') return () => ({ width: 100 });
    if (k === 'createImageData' || k === 'getImageData') return (a, b) => ({ data: new Uint8ClampedArray(4 * (a || 1) * (b || 1)) });
    if (/Gradient/.test(String(k))) return () => ({ addColorStop() {} });
    return () => {};
  },
  set: (t, k, v) => { t[k] = v; return true; }
});
w.HTMLCanvasElement.prototype.getContext = ctx;
Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return 390; } });
Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { get() { return 430; } });
w.Element.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, right: 390, bottom: 430, width: 390, height: 430 }; };
w.Element.prototype.scrollIntoView = () => {};
w.Element.prototype.setPointerCapture = () => {};
w.scrollTo = () => {};
w.fetch = () => Promise.resolve({ json: () => Promise.resolve({ query: { pages: { 1: { title: 'File:Test.ogg', index: 1, imageinfo: [{ url: 'x.ogg', mime: 'application/ogg', mediatype: 'AUDIO', descriptionurl: 'x', thumburl: 'x.jpg' }], videoinfo: [{ url: 'x.webm', derivatives: [], thumburl: 'x.jpg', descriptionurl: 'x' }] } } } }) });
w.HTMLCanvasElement.prototype.toDataURL = () => 'data:,';
let audioStarts = 0;
const node = () => ({ connect() {}, disconnect() {}, start() { audioStarts++; }, stop() {}, gain: { value: 1, setTargetAtTime() {} }, threshold: {}, ratio: {}, buffer: null });
w.AudioContext = function () {
  return { currentTime: 0, destination: {}, resume() {}, createGain: node, createDynamicsCompressor: node, createBufferSource: node, createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }) };
};

for (const s of scripts) {
  w.eval(fs.readFileSync(APP + '/' + s, 'utf8'));
  if (s === 'lib/three.min.js') {
    const T = w.THREE;
    T.WebGLRenderer = function () {
      const c = d.createElement('canvas');
      return { domElement: c, shadowMap: {}, setPixelRatio() {}, setSize() {}, setClearColor() {}, render(sc, cam) { sc.updateMatrixWorld(); cam.updateMatrixWorld(); } };
    };
    T.PMREMGenerator = function () { return { fromScene: () => ({ texture: null }), dispose() {} }; };
  }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; if (fails < 40) console.log('FAIL ' + m); } };
const $ = q => d.querySelector(q);
const $$ = q => [...d.querySelectorAll(q)];
const click = e => e.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const go = async h => { w.location.hash = h; await sleep(30); };
const H = w.H360;

(async () => {
  await sleep(50);
  ok(H.items.length === 100, '100 instruments, got ' + H.items.length);
  ok($$('.rooms a').length === 7, '7 families on home');
  ok($$('.rooms small').reduce((a, b) => a + +b.textContent, 0) === 100, 'family counts add up');
  await go('#list');
  ok($$('.card').length === 100, '100 cards');
  const q = $('#q');
  for (const [term, min] of [['drum', 5], ['二胡', 1], ['malaysia', 3]]) { q.value = term; q.oninput(); ok($$('.card').length >= min, 'search ' + term + ': ' + $$('.card').length); }
  q.value = ''; q.oninput();
  await go('#list-perc'); ok($$('.card').length === 32, 'percussion 32: ' + $$('.card').length);
  await go('#list-r-sea'); ok($$('.card').length >= 5, 'South-East Asia: ' + $$('.card').length);

  const tapless = [];
  let n = 0;
  for (const it of H.items) {
    await go('#i-' + it.id);
    const sim = H.current;
    n++;
    if (!sim) { ok(false, it.id + ': no 3D scene'); continue; }
    const pads = $$('#pads button');
    ok(pads.length === H.padsOf(it).length && pads.length > 0, it.id + ': pad buttons');
    const before = sim.S.hits;
    for (const b of pads) click(b);
    ok(sim.S.hits >= before + pads.length, it.id + ': every pad plays');
    ok(sim.S.step >= 1, it.id + ': playing moves the story to the player');
    if (!it.pads) {
      const p = $('#pitch'); p.value = it.range[1]; p.oninput(); p.onchange();
      ok(sim.S.note === it.range[1], it.id + ': pitch slider');
      ok($('#nval').textContent === H.noteName(it.range[1]), it.id + ': note name');
    }
    const l = $('#loud'); l.value = 0.3; l.oninput(); l.onchange(); ok(Math.abs(sim.S.loud - 0.3) < 1e-6, it.id + ': loudness');
    const a = $('#adj'); const r0 = $('#reads').textContent; a.value = a.max; a.oninput(); a.onchange();
    ok(Math.abs(sim.S.adj - a.max) < 0.011, it.id + ': third slider');
    if (H.adjOf(it).kind !== 'filter' && !it.pads) ok($('#reads').textContent !== r0, it.id + ': third slider changes the readout');
    for (let s = 0; s < it.steps.length; s++) { sim.go(s, 0); ok($('#cap').textContent.startsWith((s + 1) + '/'), it.id + ': caption ' + (s + 1)); }
    for (const m of ['xray', 'real', 'auto']) { click($('#modes [data-m=' + m + ']')); await sleep(25); }
    click($('#slow')); ok(sim.st.speed === 0.25, it.id + ': slow motion'); click($('#slow'));
    if ($('#demo')) { const h = sim.S.hits; click($('#demo')); await sleep(260); ok(sim.S.hits > h, it.id + ': demo tune plays'); } else ok(false, it.id + ': no demo tune');
    click($('#pp')); ok(!sim.st.playing, it.id + ': pause'); click($('#pp'));
    click($('#re')); ok(sim.S.step === 0, it.id + ': replay');
    /* tap the model on a grid: some spot must play a note */
    await sleep(20);
    sim.seek(it.steps.length - 1, 0.2, 'real');
    const cv = $('#stage canvas');
    let hit = false;
    const h0 = sim.S.hits;
    for (let y = 40; y < 420 && !hit; y += 14) for (let x = 20; x < 380 && !hit; x += 14) {
      cv.onpointerdown({ pointerId: 1, clientX: x, clientY: y });
      cv.onpointerup({ pointerId: 1, clientX: x, clientY: y });
      if (sim.S.hits > h0) hit = true;
    }
    if (!hit) tapless.push(it.id);
    for (const qz of $$('.quiz')) click(qz.querySelector('button[data-ok="1"]'));
    ok($('#score').textContent.includes('3 / 3'), it.id + ': quiz');
    for (const t of ['rec', 'wiki', 'photo', 'video', 'map']) { click($('.media [data-t=' + t + ']')); ok(!$('#modal').hidden, it.id + ': pop-up ' + t); await sleep(1); if (t === 'rec') ok($$('#mbody audio').length > 0, it.id + ': recording list'); click($('#mclose')); }
    sim.view('auto');
    await sleep(5);
  }
  ok(!tapless.length, 'tapping the model plays nothing on: ' + tapless.join(', '));
  console.log('item pages driven:', n, '| sounds started:', audioStarts);

  await go('#compare'); ok($$('.cmp canvas').length === 2, 'compare has two pictures');
  for (const k of ['a', 'b']) { const s = $('#sel-' + k); s.value = k === 'a' ? 'tabla' : 'tuba'; s.onchange(); click($('#play-' + k)); click($('#tune-' + k)); ok($('#info-' + k).textContent.length > 3, 'compare info ' + k); }
  $('#cpitch').value = 40; $('#cpitch').oninput(); $('#cpitch').onchange(); ok($('#cnote').textContent === 'E2', 'compare note');
  await go('#compare-guzheng'); ok($('#sel-a').value === 'guzheng', 'compare preselect');
  await go('#guess');
  for (const mode of ['easy', 'hard']) {
    click($('#' + mode));
    for (let i = 0; i < 10; i++) {
      click($('#hear'));
      const c = $$('.choices button');
      ok(c.length === 4, mode + ' four choices');
      ok(new Set(c.map(b => b.dataset.id)).size === 4, mode + ' distinct choices');
      click(c[0]);
      ok($('#gscore').textContent.endsWith('/ ' + (i + 1)), 'score counts');
      click($('#next'));
    }
    ok(!!$('#again'), mode + ' round ends');
  }
  await go('#time'); ok($$('#line li').length === 100, 'timeline 100'); $('#map').onclick({ clientX: 300, clientY: 100 });
  await go('#quiz'); ok($$('.quiz').length === 10, 'big quiz');
  await go('#about'); ok($$('section').length >= 3, 'about');
  for (const l of ['zh', 'en', 'both']) { click($('#langs [data-l=' + l + ']')); ok(d.body.dataset.lang === l, 'language ' + l); }
  await go('#home'); ok(!H.current, '3D stops when leaving an item');
  console.log(errs.length ? [...new Set(errs)].slice(0, 20).join('\n') : 'no errors', '| fails', fails);
  process.exit(0);
})().catch(e => { console.log('test crashed', e.stack.split('\n').slice(0, 5).join(' | ')); console.log(errs.slice(0, 10).join('\n')); process.exit(1); });
