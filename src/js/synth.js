/* Instruments 360 — sound made from scratch (physical-model and additive synthesis). Runs in the browser and in Node (pitch tests). */
(function (root) {
  'use strict';
  var TAU = Math.PI * 2;

  function rand(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 * 2 - 1; }; }
  function midiHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* two-pole band-pass (constant peak gain) used for body resonances and noise colouring */
  function biquad(type, f, q, sr) {
    var w = TAU * Math.min(f, sr * 0.45) / sr, al = Math.sin(w) / (2 * q), cw = Math.cos(w), b0, b1, b2, a0 = 1 + al, a1 = -2 * cw, a2 = 1 - al;
    if (type === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; }
    else if (type === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; }
    else { b0 = al; b1 = 0; b2 = -al; }
    var x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return function (x) {
      var y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = x; y2 = y1; y1 = y; return y;
    };
  }
  function filterBuf(d, type, f, q, sr) { var F = biquad(type, f, q, sr); for (var i = 0; i < d.length; i++) d[i] = F(d[i]); return d; }
  /* wooden / skin body: dry signal plus resonances [freq, Q, gain] */
  function body(d, res, sr, dry) {
    if (!res || !res.length) return d;
    var out = new Float32Array(d.length), i, k;
    for (i = 0; i < d.length; i++) out[i] = d[i] * (dry == null ? 0.7 : dry);
    for (k = 0; k < res.length; k++) {
      var F = biquad('bp', res[k][0], res[k][1], sr), g = res[k][2];
      for (i = 0; i < d.length; i++) out[i] += F(d[i]) * g;
    }
    return out;
  }
  /* gain of the body resonances at one frequency (for additive voices) */
  function formant(f, res) {
    var g = 1;
    if (res) for (var i = 0; i < res.length; i++) { var x = (f - res[i][0]) / (res[i][0] / res[i][1]); g += res[i][2] / (1 + x * x * 4); }
    return g;
  }

  /* ---------- plucked and hammered strings: Karplus–Strong with a tuned fractional delay ---------- */
  function pluck(v, f, dur, sr, o) {
    var n = Math.floor(sr * dur), out = new Float32Array(n), R = rand(Math.round(f * 7) + 11);
    var strings = v.course ? [0, v.course, v.course > 6 ? -v.course / 2 : -v.course] : [0];
    var strikes = [0];
    if (v.roll) for (var t = 1 / v.roll; t < dur * 0.75; t += 1 / v.roll) strikes.push(Math.floor(t * sr));
    for (var si = 0; si < strings.length; si++) {
      var fs = f * Math.pow(2, strings[si] / 1200);
      var s = v.damp == null ? 0.3 : v.damp; /* loop low-pass mix, 0 = bright */
      var t60 = (v.decay || 3) * Math.pow(220 / fs, 0.45);
      var rho = Math.pow(10, -3 / (t60 * fs));
      var maxL = Math.ceil(sr / (fs * 0.5)) + 4, line = new Float32Array(maxL);
      var L = sr / fs, N = 0, C = 0, w = 0, ap_x = 0, ap_y = 0, last = 0;
      /* phase delay of the one-zero loop filter at the fundamental */
      var setLen = function (freq) {
        var om = TAU * freq / sr, pd = Math.atan2(s * Math.sin(om), (1 - s) + s * Math.cos(om)) / om;
        var D = sr / freq - pd; N = Math.floor(D - 0.3); var frac = D - N;
        C = Math.sin((1 - frac) * om / 2) / Math.sin((1 + frac) * om / 2);
      };
      var bend = v.bend; /* [start ratio, seconds] : pitch pushed or released after the pluck */
      setLen(bend ? fs * bend[0] : fs);
      /* excitation: one period of filtered noise, combed by pick position */
      var P = Math.max(4, Math.round(L)), ex = new Float32Array(P), bright = v.bright == null ? 0.6 : v.bright, lp = 0, i;
      var a = 0.05 + 0.9 * bright * bright + 0.05 * bright;
      for (i = 0; i < P; i++) { lp += a * (R() - lp); ex[i] = lp; }
      var pp = Math.max(1, Math.round(P * (v.pos || 0.18))), ex2 = new Float32Array(P), mean = 0;
      for (i = 0; i < P; i++) { ex2[i] = ex[i] - ex[(i + pp) % P]; mean += ex2[i]; }
      mean /= P;
      var peak = 0; for (i = 0; i < P; i++) { ex2[i] -= mean; peak = Math.max(peak, Math.abs(ex2[i])); }
      /* a little pure triangle keeps the fundamental strong and the pitch clear */
      for (i = 0; i < P; i++) { var u = i / P, q = Math.min(0.45, Math.max(0.05, v.pos || 0.18)); var tri = u < q ? u / q : (1 - u) / (1 - q); ex2[i] = ex2[i] / (peak || 1) * (0.55 + 0.45 * bright) + (tri - 0.5) * (1.1 - bright * 0.6); }
      var sk = 0, exi = -1, amp = 1;
      var buzz = v.buzz || 0;
      for (i = 0; i < n; i++) {
        if (sk < strikes.length && i >= strikes[sk] + si * Math.floor(sr * 0.004)) { exi = 0; amp = sk ? 0.45 : 1; sk++; }
        if (bend && i % 64 === 0) { var k = Math.min(1, i / (bend[1] * sr)); setLen(fs * (bend[0] + (1 - bend[0]) * k * k * (3 - 2 * k))); }
        if (v.vib && i % 64 === 0 && i > sr * 0.25) setLen(fs * Math.pow(2, Math.sin(TAU * v.vib[0] * i / sr) * v.vib[1] / 1200));
        var x = line[(w - N + maxL) % maxL];
        var y = C * x + ap_x - C * ap_y; ap_x = x; ap_y = y;           /* all-pass: fraction of a sample */
        var filt = ((1 - s) * y + s * last) * rho; last = y;
        if (exi >= 0 && exi < P) { filt = filt * (strikes.length > 1 ? 0.5 : 1) + ex2[exi] * amp; exi++; }
        /* buzzing bridge (sitar, veena): the string brushes a curved bridge and grows upper harmonics */
        if (buzz && filt < -0.12) filt = -0.12 + (filt + 0.12) * (1 - buzz * 0.35);
        line[w] = filt; w = (w + 1) % maxL;
        out[i] += filt / strings.length;
      }
    }
    if (buzz) { var hp = biquad('bp', 2600, 1.2, sr), env = 0; for (var j = 0; j < n; j++) { var z = out[j]; env += 0.002 * (Math.abs(z) - env); out[j] = z + hp(Math.max(0, z) * z * 9) * buzz * 1.6; } }
    var d = body(out, v.body, sr, v.dry);
    if (v.click) { var F = biquad('bp', v.clickF || 3200, 1.4, sr); for (var m = 0; m < sr * 0.012 && m < n; m++) d[m] += F(R()) * v.click * (1 - m / (sr * 0.012)); }
    return d;
  }

  /* ---------- bowed strings, winds, brass, reeds, organ: harmonics + breath/bow noise ---------- */
  function sustain(v, f, dur, sr, o) {
    var n = Math.floor(sr * dur), out = new Float32Array(n), R = rand(Math.round(f * 13) + 5);
    var vel = o.vel == null ? 0.8 : o.vel;
    var nh = Math.min(v.nh || 30, Math.floor(sr * 0.45 / f)), amps = [], h, i;
    var bright = (v.bright == null ? 0 : v.bright) + (v.brass ? (vel - 0.6) * 1.1 : (vel - 0.6) * 0.3);
    for (h = 1; h <= nh; h++) {
      var a = v.h ? (v.h[h - 1] != null ? v.h[h - 1] : v.h[v.h.length - 1] * Math.pow(v.h.length / h, 2)) : 1 / Math.pow(h, v.tilt || 1.2);
      if (v.odd && h % 2 === 0) a *= v.odd;
      a *= formant(h * f, v.formants) * Math.pow(h, bright * 0.5);
      if (v.roll && h * f > v.roll) a *= Math.pow(v.roll / (h * f), 2);
      amps.push(a);
    }
    var att = v.attack || 0.06, rel = v.release || 0.12, vib = v.vib || [0, 0, 0];
    var detunes = v.detune ? [0, v.detune] : [0];
    for (var dt = 0; dt < detunes.length; dt++) {
      var ratio = Math.pow(2, detunes[dt] / 1200), ph = new Float32Array(nh);
      for (h = 0; h < nh; h++) ph[h] = (R() + 1) * Math.PI;
      var base = 0, fm = 1;
      for (i = 0; i < n; i++) {
        var t = i / sr;
        if (i % 16 === 0) {
          var vd = vib[1] * Math.min(1, Math.max(0, (t - (vib[2] || 0)) / 0.35));
          fm = Math.pow(2, vd * Math.sin(TAU * vib[0] * t) / 1200);
          if (v.scoop && t < v.scoop[1]) fm *= Math.pow(2, -v.scoop[0] * (1 - t / v.scoop[1]) / 1200);
        }
        base += TAU * f * ratio * fm / sr;
        var envA = Math.min(1, t / att), s = 0;
        /* upper harmonics arrive a little later than the fundamental, as in real blown and bowed notes */
        for (h = 0; h < nh; h++) {
          var eh = h < 2 ? envA : Math.min(1, t / (att * (1 + h * (v.brass ? 0.22 : 0.08))));
          s += Math.sin(base * (h + 1) + ph[h]) * amps[h] * eh;
        }
        out[i] += s / detunes.length;
      }
    }
    var peak = 0; for (i = Math.floor(att * sr); i < n; i += 7) peak = Math.max(peak, Math.abs(out[i]));
    peak = peak || 1;
    var nz = v.noise || 0, NF = biquad('bp', v.noiseF || Math.min(f * 3, sr * 0.3), v.noiseQ || 0.8, sr), ch = v.chiff || 0, CF = biquad('bp', Math.min(f * 5, sr * 0.35), 2, sr);
    var trem = v.trem;
    for (i = 0; i < n; i++) {
      var tt = i / sr, env = Math.min(1, tt / att) * (tt > dur - rel ? Math.max(0, (dur - tt) / rel) : 1);
      var x = out[i] / peak * env;
      if (v.drive) x = Math.tanh(x * v.drive) / Math.tanh(v.drive);
      if (v.buzz) x += Math.tanh((x > 0.35 ? x - 0.35 : 0) * 8) * Math.sin(TAU * f * 7 * tt) * v.buzz; /* dizi membrane, kazoo-like edge */
      if (nz) x += NF(R()) * nz * env;
      if (ch && tt < 0.08) x += CF(R()) * ch * (1 - tt / 0.08);
      if (trem) x *= 1 - trem[1] * (0.5 + 0.5 * Math.sin(TAU * trem[0] * tt));
      out[i] = x;
    }
    return v.body ? body(out, v.body, sr, v.dry) : out;
  }

  /* ---------- struck bars, bells, gongs, drums: a handful of ringing modes ---------- */
  function modal(v, f, dur, sr, o) {
    var n = Math.floor(sr * dur), out = new Float32Array(n), R = rand(Math.round(f * 3) + (v.seed || 17));
    var parts = v.p || [[1, 1, 1]], i, k;
    for (k = 0; k < parts.length; k++) {
      var p = parts[k], fk = f * p[0];
      if (fk > sr * 0.45) continue;
      var dec = (p[2] || 1) * (v.decay || 1), twin = v.beat ? [0, v.beat] : [0];
      for (var t = 0; t < twin.length; t++) {
        var ff = fk + (k < 3 ? twin[t] : 0), ph = 0, env = 1, kd = Math.pow(10, -3 / (dec * sr)), mult = 1;
        for (i = 0; i < n; i++) {
          if (i % 32 === 0) {
            var ts = i / sr; mult = 1;
            if (v.drop) mult *= 1 + (v.drop[0] - 1) * Math.exp(-ts / v.drop[1]);   /* skin stretched by the hit: pitch falls */
            if (v.glide) { var u = Math.min(1, ts / v.glide[2]); mult *= v.glide[0] + (v.glide[1] - v.glide[0]) * u; }
            if (env < 0.0004) break;
          }
          ph += TAU * ff * mult / sr;
          var at = v.attack ? Math.min(1, i / (v.attack * sr)) : 1;
          out[i] += Math.sin(ph) * p[1] * env * at / twin.length;
          env *= kd;
        }
      }
    }
    var peak = 0; for (i = 0; i < Math.min(n, sr * 0.3); i++) peak = Math.max(peak, Math.abs(out[i]));
    peak = peak || 1; for (i = 0; i < n; i++) out[i] /= peak;
    var st = v.strike; /* [level, frequency, seconds, q] : the click of mallet, stick or hand */
    if (st) { var F = biquad(st[3] === 0 ? 'lp' : 'bp', st[1], st[3] || 1, sr), m = Math.floor(st[2] * sr); for (i = 0; i < m * 3 && i < n; i++) out[i] += F(R()) * st[0] * 3 * Math.exp(-i / m * 2); }
    if (v.wash) { /* cymbal / snare-wire hiss: [level, high-pass Hz, decay s, attack s] */
      var H = biquad('hp', v.wash[1], 0.7, sr), L = biquad('lp', 12000, 0.7, sr);
      for (i = 0; i < n; i++) { var tw = i / sr; out[i] += L(H(R())) * v.wash[0] * Math.pow(10, -3 * tw / v.wash[2]) * Math.min(1, tw / (v.wash[3] || 0.001)); }
    }
    if (v.trem) for (i = 0; i < n; i++) out[i] *= 1 - v.trem[1] * (0.5 + 0.5 * Math.sin(TAU * v.trem[0] * i / sr));
    if (v.rattle) { /* loose jingles or snare buzz that follow the head's movement */
      var J = biquad('bp', v.rattle[1], 3, sr), e = 0;
      for (i = 0; i < n; i++) { e += 0.004 * (Math.abs(out[i]) - e); out[i] += J(R()) * e * v.rattle[0] * 4; }
    }
    return v.body ? body(out, v.body, sr, v.dry) : out;
  }

  /* ---------- shakers, scrapers, cymbal crashes: shaped noise ---------- */
  function noise(v, f, dur, sr, o) {
    var n = Math.floor(sr * dur), out = new Float32Array(n), R = rand((v.seed || 9) * 991), i;
    var bands = v.bands || [[f, 2, 1]];
    var F = bands.map(function (b) { return biquad(b[3] || 'bp', b[0], b[1], sr); });
    var pulses = v.pulses || [[0, v.decay || 0.2, 1]]; /* [start s, decay s, level] */
    for (i = 0; i < n; i++) {
      var t = i / sr, env = 0, r = R(), s = 0, k;
      for (k = 0; k < pulses.length; k++) { var u = t - pulses[k][0]; if (u >= 0) env += pulses[k][2] * Math.min(1, u / (v.attack || 0.002)) * Math.exp(-u / pulses[k][1]); }
      if (v.grain) r = Math.abs(r) > 1 - v.grain ? r * 3 : 0; /* many small beads */
      for (k = 0; k < F.length; k++) s += F[k](r) * bands[k][2];
      out[i] = s * env;
    }
    var peak = 0; for (i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
    peak = peak || 1; for (i = 0; i < n; i++) out[i] /= peak;
    return out;
  }

  /* ---------- hammered piano strings (stiff strings: partials slightly sharp) ---------- */
  function piano(v, f, dur, sr, o) {
    var n = Math.floor(sr * dur), out = new Float32Array(n), R = rand(Math.round(f) + 3), i, h;
    var B = v.B == null ? 0.00035 * Math.pow(f / 261, 0.7) : v.B, vel = o.vel == null ? 0.8 : o.vel;
    var nh = Math.min(v.nh || 24, Math.floor(sr * 0.42 / f));
    for (h = 1; h <= nh; h++) {
      var fh = f * h * Math.sqrt(1 + B * h * h) / Math.sqrt(1 + B);
      if (fh > sr * 0.45) break;
      var amp = Math.pow(h, -(v.tilt || 1.1) - (1 - vel) * 0.7) * Math.abs(Math.sin(Math.PI * h * (v.pos || 0.12)) + 0.15) * formant(fh, v.body);
      var dec = (v.decay || 4) * Math.pow(261 / f, 0.5) / (1 + (h - 1) * 0.28);
      for (var s = 0; s < 2; s++) {
        var ff = fh * (s ? Math.pow(2, (v.detune == null ? 1.3 : v.detune) / 1200) : 1), ph = R(), e1 = 0.75, e2 = 0.25;
        var k1 = Math.pow(10, -3 / (dec * 0.35 * sr)), k2 = Math.pow(10, -3 / (dec * 1.4 * sr));
        for (i = 0; i < n; i++) { ph += TAU * ff / sr; out[i] += Math.sin(ph) * amp * (e1 + e2) * 0.5; e1 *= k1; e2 *= k2; if (e1 + e2 < 0.0004) break; }
      }
    }
    var peak = 0; for (i = 0; i < Math.min(n, sr * 0.2); i++) peak = Math.max(peak, Math.abs(out[i]));
    peak = peak || 1;
    var T = biquad(v.thumpHi ? 'bp' : 'lp', v.thumpHi || 420, 0.8, sr), th = v.thump == null ? 0.5 : v.thump;
    for (i = 0; i < n; i++) { var t = i / sr; out[i] = out[i] / peak * Math.min(1, t / 0.003); if (t < 0.05) out[i] += T(R()) * th * Math.exp(-t / 0.008); }
    return out;
  }

  /* ---------- electronic voices ---------- */
  function synth(v, f, dur, sr, o) {
    var n = Math.floor(sr * dur), out = new Float32Array(n), i;
    var cut = (o.filter || 1) * (v.cut || 2400), res = v.res || 1.5, env = v.env == null ? 2.5 : v.env;
    var ph1 = 0, ph2 = 0.3, ph3 = 0.6, low = 0, band = 0, att = v.attack || 0.01, rel = v.release || 0.2;
    var saw = function (p) { return 2 * (p - Math.floor(p + 0.5)); };
    var sq = function (p) { return (p - Math.floor(p)) < 0.5 ? 0.8 : -0.8; };
    var wave = v.wave === 'square' ? sq : saw, det = Math.pow(2, (v.detune == null ? 9 : v.detune) / 1200);
    for (i = 0; i < n; i++) {
      var t = i / sr;
      ph1 += f / sr; ph2 += f * det / sr; ph3 += f / det / sr;
      var x = (wave(ph1) * 1.0 + wave(ph2) * 0.6 + wave(ph3) * 0.6) / 2.2 + Math.sin(TAU * ph1) * (v.sub == null ? 0.35 : v.sub);
      var fc = Math.min(sr * 0.22, cut * (1 + env * Math.exp(-t / (v.fdecay || 0.25))));
      var g = 2 * Math.sin(Math.PI * fc / sr);
      low += g * band; var high = x - low - band / res; band += g * high;
      var e = Math.min(1, t / att) * (t > dur - rel ? Math.max(0, (dur - t) / rel) : 1) * (v.pluck ? Math.exp(-t / v.pluck) : 1);
      out[i] = Math.tanh(low * 1.2) * e;
    }
    return out;
  }
  function theremin(v, f, dur, sr, o) {
    var n = Math.floor(sr * dur), out = new Float32Array(n), ph = 0, i;
    var from = o.from || f * 0.94, gl = 0.22;
    for (i = 0; i < n; i++) {
      var t = i / sr, u = Math.min(1, t / gl), fr = from * Math.pow(f / from, u * u * (3 - 2 * u));
      fr *= Math.pow(2, Math.sin(TAU * 5.6 * t) * (v.vib == null ? 22 : v.vib) * Math.min(1, t / 0.5) / 1200);
      ph += TAU * fr / sr;
      var e = Math.min(1, t / 0.12) * Math.min(1, (dur - t) / 0.25);
      out[i] = (Math.sin(ph) + 0.18 * Math.sin(ph * 2 + 0.5) + 0.07 * Math.sin(ph * 3)) / 1.2 * e;
    }
    return out;
  }

  var TYPES = { pluck: pluck, sustain: sustain, modal: modal, noise: noise, piano: piano, synth: synth, theremin: theremin };

  /* ring-out length for each voice, when the caller gives none */
  function length(v) {
    if (v.len) return v.len;
    if (v.type === 'pluck') return Math.min(3.2, (v.decay || 3) * 0.8 + 0.3);
    if (v.type === 'piano') return 3;
    if (v.type === 'modal') { var m = 0; (v.p || [[1, 1, 1]]).forEach(function (p) { m = Math.max(m, p[2] || 1); }); return Math.min(4, Math.max(0.25, m * (v.decay || 1) * 0.8)); }
    if (v.type === 'noise') return v.dur || 0.7;
    return 1.2;
  }

  /* voice, frequency in Hz, options {dur, vel 0..1, filter, rate} -> {data, rate} */
  function render(v, f, o) {
    o = o || {};
    var sr = o.rate || 32000, dur = o.dur || length(v), vel = o.vel == null ? 0.8 : o.vel;
    var d = TYPES[v.type](v, f, dur, sr, o), i, n = d.length;
    if (v.mix) for (var k = 0; k < v.mix.length; k++) { /* extra layer, e.g. a second voice at a ratio */
      var x = v.mix[k], e = TYPES[x.v.type](x.v, f * (x.ratio || 1), dur, sr, o), at = Math.round((x.sync ? Math.round((x.at || 0) * f) / f : x.at || 0) * sr); /* sync: restrikes land on whole periods, so they add up instead of cancelling */
      for (i = 0; i + at < n && i < e.length; i++) d[i + at] += e[i] * x.g;
    }
    var peak = 0, rms = 0, cnt = 0;
    for (i = 0; i < n; i++) { var a = Math.abs(d[i]); if (a > peak) peak = a; if (a > 0.02) { rms += a * a; cnt++; } }
    rms = cnt ? Math.sqrt(rms / cnt) : 0.1; peak = peak || 1;
    var g = Math.min(0.9 / peak, (v.level || 0.22) / rms) * (0.15 + 0.85 * vel);
    var fade = Math.min(n, Math.floor(sr * 0.03));
    for (i = 0; i < n; i++) d[i] *= g;
    for (i = 0; i < fade; i++) d[n - 1 - i] *= i / fade;
    return { data: d, rate: sr };
  }

  var api = { render: render, length: length, midiHz: midiHz };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MSYNTH = api;
})(this);
