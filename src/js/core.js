/* Instruments 360 — instrument registry, notes, pads, tunes, pitch control and audio playback. */
(function () {
  'use strict';
  var H = window.H360;

  var NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  H.noteName = function (m) { m = Math.round(m); return NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); };
  H.noteNum = function (s) {
    var x = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!x) return null;
    return { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[x[1]] + (x[2] === '#' ? 1 : x[2] === 'b' ? -1 : 0) + (+x[3] + 1) * 12;
  };

  /* pads = the things you can play. Percussion lists them (item.pads); pitched instruments get one per scale note. */
  H.padsOf = function (item) {
    if (item._pads) return item._pads;
    var pads;
    if (item.pads) pads = item.pads.map(function (p, i) { var o = {}; for (var k in p) o[k] = p[k]; o.i = i; if (!o.k) o.k = 'p' + i; return o; });
    else {
      var lo = item.range[0], hi = item.range[1], sc = item.scale || [0, 2, 4, 5, 7, 9, 11], key = item.key || 0, list = [];
      for (var m = lo; m <= hi; m++) if (sc.indexOf((((m - key) % 12) + 12) % 12) >= 0) list.push(m);
      var max = item.maxPads || 15;
      if (list.length > max) { /* keep a window of consecutive notes around the middle */
        var at = item.padFrom != null ? Math.max(0, list.findIndex(function (m) { return m >= item.padFrom; })) : Math.floor((list.length - max) / 2);
        list = list.slice(at, at + max);
      }
      pads = list.map(function (m, i) { return { i: i, m: m, n: H.noteName(m) }; });
    }
    return (item._pads = pads);
  };
  /* what a tapped 3D part refers to: a pad index, a pad key, or {m: midi note} */
  H.padFor = function (item, ref) {
    var pads = H.padsOf(item);
    if (typeof ref === 'number') return pads[((ref % pads.length) + pads.length) % pads.length];
    if (typeof ref === 'string') return pads.find(function (p) { return p.k === ref; }) || null;
    if (ref && ref.m != null) {
      var hit = pads.find(function (p) { return p.m === ref.m; });
      if (hit) return hit;
      return { i: 0, m: ref.m, n: H.noteName(ref.m) };
    }
    return null;
  };
  /* "E4 G4 A4:2 -:1" (notes) or "dum tak:.5 -" (pad keys) */
  H.tuneOf = function (item) {
    if (!item.tune || !item.tune.seq) return [];
    return item.tune.seq.trim().split(/\s+/).filter(function (t) { return t !== '|'; }).map(function (tok) {
      var p = tok.split(':'), beats = p[1] != null ? parseFloat(p[1]) : 1, name = p[0], pad = null;
      if (name !== '-') {
        var m = H.noteNum(name);
        pad = m != null && !item.pads ? H.padFor(item, { m: m }) : H.padFor(item, name);
      }
      return { beats: beats, pad: pad, rest: name === '-', tok: tok };
    });
  };

  /* the third control: how tension, length or size changes the pitch */
  var ADJ = {
    tension: { min: 0.6, max: 1.5, f: function (a) { return Math.sqrt(a); }, n: '张力|Tension', law: '频率 ∝ √张力|pitch ∝ √tension' },
    skin: { min: 0.6, max: 1.6, f: function (a) { return Math.sqrt(a); }, n: '鼓皮张力|Skin tension', law: '频率 ∝ √张力|pitch ∝ √tension' },
    length: { min: 0.75, max: 1.34, f: function (a) { return 1 / a; }, n: '长度|Length', law: '频率 ∝ 1/长度|pitch ∝ 1/length' },
    bar: { min: 0.85, max: 1.2, f: function (a) { return 1 / (a * a); }, n: '音条长度|Bar length', law: '频率 ∝ 1/长度²|pitch ∝ 1/length²' },
    size: { min: 0.75, max: 1.34, f: function (a) { return 1 / a; }, n: '大小|Size', law: '越大越低|bigger is lower' },
    filter: { min: 0.25, max: 3, f: function () { return 1; }, n: '滤波器（音色）|Filter (tone)', law: '只改音色，不改音高|changes tone, not pitch' }
  };
  H.adjOf = function (item) {
    var a = item.adj || { kind: 'tension' }, b = ADJ[a.kind] || ADJ.tension;
    return { kind: a.kind, min: a.min || b.min, max: a.max || b.max, f: b.f, n: a.n || b.n, law: a.law || b.law };
  };
  H.voiceOf = function (item, pad) { return (pad && pad.v) || item.voice; };
  H.freqOf = function (item, pad, adj) {
    var m = pad && pad.m != null ? pad.m : item.base != null ? item.base : 60;
    return 440 * Math.pow(2, (m - 69) / 12) * H.adjOf(item).f(adj == null ? 1 : adj);
  };
  H.sustains = function (item, pad) { var t = H.voiceOf(item, pad).type; return t === 'sustain' || t === 'theremin' || t === 'synth'; };
  H.tau = function (item, pad) {
    var v = H.voiceOf(item, pad);
    if (v.type === 'pluck') return (v.decay || 3) * 0.3;
    if (v.type === 'piano') return 1;
    if (v.type === 'modal') return Math.min(1.6, window.MSYNTH.length(v) * 0.3);
    if (v.type === 'noise') return (v.decay || 0.2) * 1.2;
    return 0.18;
  };

  /* ---------- audio ---------- */
  H.audio = (function () {
    var ac = null, master, on = false, cache = new Map(), live = [];
    function ctx() {
      if (ac) return ac;
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ac = new C();
      var comp = ac.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 6;
      master = ac.createGain(); master.gain.value = 0.95; master.connect(comp); comp.connect(ac.destination);
      return ac;
    }
    function render(item, pad, o) {
      var voice = H.voiceOf(item, pad), f = H.freqOf(item, pad, o.adj);
      var dur = H.sustains(item, pad) ? Math.round((o.dur || 1.1) * 10) / 10 : undefined;
      var vel = Math.round((o.vel == null ? 0.75 : o.vel) * 10) / 10;
      var filt = H.adjOf(item).kind === 'filter' ? o.adj : undefined;
      var key = [item.id, pad.k || pad.m, f.toFixed(2), dur, vel, filt].join('|');
      var r = cache.get(key);
      if (!r) {
        r = window.MSYNTH.render(voice, f, { dur: dur, vel: vel, filter: filt, rate: 32000 });
        cache.set(key, r);
        if (cache.size > 48) cache.delete(cache.keys().next().value);
      }
      return r;
    }
    function start(r, when) {
      var b = ac.createBuffer(1, r.data.length, r.rate); b.getChannelData(0).set(r.data);
      var s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.connect(g); g.connect(master);
      s.start(when || 0);
      var x = { s: s, g: g };
      live.push(x); s.onended = function () { var i = live.indexOf(x); if (i >= 0) live.splice(i, 1); g.disconnect(); };
      if (live.length > 8) fade(live.shift());
    }
    function fade(x) { try { x.g.gain.setTargetAtTime(0, ac.currentTime, 0.03); x.s.stop(ac.currentTime + 0.2); } catch (e) {} }
    var api = {
      get on() { return on; },
      set: function (v) { on = !!v; if (on && ctx()) ac.resume(); if (!on) api.stop(); return on; },
      render: render,
      note: function (item, pad, o) {
        if (!on || !ctx()) return;
        if (H.sustains(item, pad)) live.slice().forEach(fade);
        start(render(item, pad, o || {}));
      },
      /* schedule the first `max` notes of the demo tune (used by compare and the guessing game) */
      tune: function (item, max) {
        if (!ctx()) return 0;
        ac.resume(); api.stop();
        var t = ac.currentTime + 0.06, bpm = item.tune.bpm || 90, n = 0;
        H.tuneOf(item).slice(0, max || 8).forEach(function (x) {
          var sec = x.beats * 60 / bpm;
          if (x.pad) start(render(item, x.pad, { dur: Math.min(3, sec * 0.95 + 0.08), adj: 1, vel: 0.75 }), t);
          t += sec; n++;
        });
        return t - ac.currentTime;
      },
      one: function (r) { if (!ctx()) return; ac.resume(); api.stop(); start(r); },
      stop: function () { if (ac) live.splice(0).forEach(fade); }
    };
    document.addEventListener('visibilitychange', function () { if (document.hidden) api.stop(); });
    return api;
  })();

  /* ---------- registry ---------- */
  H.items = []; H.byId = {};
  H.item = function (o) {
    if (H.byId[o.id]) return;
    H.items.push(o); H.byId[o.id] = o;
  };
})();
