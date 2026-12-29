/* Instruments 360 — set A: bowed (matouqin, violin family, rebab, sarangi, kamancheh) and Chinese plucked / struck strings. */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360, rnd = H.rnd, clamp = H.clamp;

  /* ================= shared shape helpers for this set ================= */
  /* a painted canvas used as a material map: draw(ctx, w, h) */
  function paint(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  /* straight wood grain along the canvas height */
  function grain(g, w, h, base, dark, light, n, wob, al) {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (var i = 0; i < n; i++) {
      var x = rnd(i * 3 + 1) * w, a = (rnd(i + 2) - 0.5) * wob, b = (rnd(i + 3) - 0.5) * wob;
      g.strokeStyle = rnd(i * 7) > 0.3 ? dark : light; g.globalAlpha = al * (0.35 + rnd(i * 11) * 0.65); g.lineWidth = 0.6 + rnd(i * 5) * 2;
      g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + a, h * 0.33, x + b, h * 0.66, x, h); g.stroke();
    }
    g.globalAlpha = 1;
  }
  function flame(g, w, h, a) {
    for (var y = 0; y < h; y += 13) {
      g.strokeStyle = rnd(y) > 0.5 ? 'rgba(255,205,130,' + a + ')' : 'rgba(60,22,4,' + a + ')'; g.lineWidth = 5 + rnd(y + 1) * 7;
      g.beginPath(); g.moveTo(0, y - w * 0.12); g.lineTo(w / 2, y + rnd(y) * 6); g.lineTo(w, y - w * 0.12); g.stroke();
    }
  }
  function varnish(map, o) { return new T.MeshPhysicalMaterial(Object.assign({ map: map, roughness: 0.3, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.12, side: T.DoubleSide }, o || {})); }

  /* a solid swept along a smooth path. sec(t) -> [half width along `side`, half thickness to the front, (to the back)]. pow 2 = oval, 4 = rounded box */
  function sweep(K, pts, sec, mat, o) {
    o = o || {};
    var cv = K.curve(pts), N = o.seg || Math.max(20, pts.length * 8), R = o.sides || 20, pw = 2 / (o.pow || 2);
    var side = H.V(o.side || [1, 0, 0]).normalize(), pos = [], uv = [], idx = [], P = new T.Vector3(), t3, n3 = new T.Vector3(), s3 = new T.Vector3();
    var len = cv.getLength(), k = o.uv || 0.55;
    for (var i = 0; i <= N; i++) {
      var t = i / N; cv.getPointAt(t, P); t3 = cv.getTangentAt(t);
      n3.crossVectors(side, t3).normalize(); s3.crossVectors(t3, n3).normalize();
      var q = sec(t), bb = q[2] == null ? q[1] : q[2];
      for (var j = 0; j <= R; j++) {
        var a = j / R * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        var x = Math.sign(c) * Math.pow(Math.abs(c), pw) * q[0], y = Math.sign(s) * Math.pow(Math.abs(s), pw) * (s > 0 ? q[1] : bb);
        pos.push(P.x + s3.x * x + n3.x * y, P.y + s3.y * x + n3.y * y, P.z + s3.z * x + n3.z * y);
        uv.push((x + y * 0.7) * k + 0.3, t * len * k);
      }
    }
    var W = R + 1;
    for (i = 0; i < N; i++) for (j = 0; j < R; j++) { var p = i * W + j; idx.push(p, p + 1, p + W, p + 1, p + W + 1, p + W); }
    /* flat ends */
    [0, N].forEach(function (r) {
      var b = pos.length / 3; cv.getPointAt(r / N, P); pos.push(P.x, P.y, P.z); uv.push(0.3, 0);
      for (var j = 0; j <= R; j++) { var z = (r * W + j) * 3; pos.push(pos[z], pos[z + 1], pos[z + 2]); uv.push(uv[(r * W + j) * 2], uv[(r * W + j) * 2 + 1]); }
      for (j = 0; j < R; j++) { if (r) idx.push(b, b + 1 + j, b + 2 + j); else idx.push(b, b + 2 + j, b + 1 + j); }
    });
    var g = new T.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    return K.mesh(g, mat, o.pos, o);
  }
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  /* table lookup with straight lines between rows: [[t, v...], ...] */
  function tab(rows) {
    return function (t) {
      for (var i = 1; i < rows.length; i++) if (t <= rows[i][0]) { var a = rows[i - 1], b = rows[i], u = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1); u = u * u * (3 - 2 * u); return a.slice(1).map(function (v, k) { return lerp(v, b[k + 1], u); }); }
      return rows[rows.length - 1].slice(1);
    };
  }
  /* half outline from smooth arcs that meet at sharp corners: arcs = [[[w,y],...], ...] bottom to top -> rows [w, y] with rising y */
  function halfOutline(arcs, n) {
    var out = [];
    arcs.forEach(function (a) {
      var c = new T.CatmullRomCurve3(a.map(function (p) { return new T.Vector3(p[0], p[1], 0); }), false, 'centripetal');
      c.getPoints(n || 26).forEach(function (p) { var l = out[out.length - 1]; if (!l || p.y > l[1] + 0.002) out.push([Math.max(0, p.x), p.y]); });
    });
    return out;
  }
  /* an arched plate: rows from halfOutline; zf(u -1..1, y, w) -> height. dir +1 bulges to the front, -1 to the back */
  function plate(K, rows, zf, mat, o) {
    o = o || {};
    var C = o.cols || 26, pos = [], uv = [], idx = [], wm = 0, L0 = rows[0][1], L1 = rows[rows.length - 1][1];
    rows.forEach(function (r) { wm = Math.max(wm, r[0]); });
    rows.forEach(function (r) {
      for (var j = 0; j <= C; j++) { var u = j / C * 2 - 1; u = Math.sin(u * Math.PI / 2) * 0.5 + u * 0.5; var x = u * r[0]; pos.push(x, r[1], zf(u, r[1], r[0])); uv.push(x / wm / 2 + 0.5, (r[1] - L0) / (L1 - L0)); }
    });
    for (var i = 0; i < rows.length - 1; i++) for (var j = 0; j < C; j++) { var p = i * (C + 1) + j, q = p + C + 1; if (o.back) idx.push(p, q, p + 1, p + 1, q, q + 1); else idx.push(p, p + 1, q, p + 1, q + 1, q); }
    var g = new T.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    return K.mesh(g, mat, o.pos, o);
  }
  /* the side wall that follows an outline, from z0 to z1 (numbers or functions of [w,y]) */
  function ribs(K, rows, z0, z1, mat, o) {
    o = o || {};
    var f = function (z, r) { return typeof z === 'function' ? z(r) : z; }, loop = rows.concat(rows.slice().reverse().map(function (r) { return [-r[0], r[1]]; })), pos = [], uv = [], idx = [], s = 0;
    loop.push(loop[0]);
    loop.forEach(function (r, i) { if (i) s += Math.hypot(r[0] - loop[i - 1][0], r[1] - loop[i - 1][1]); var a = f(z0, r), b = f(z1, r); pos.push(r[0], r[1], a, r[0], r[1], b); uv.push(a * 0.8, s * 0.6, b * 0.8, s * 0.6); });
    for (var i = 0; i < loop.length - 1; i++) { var p = i * 2; idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
    var g = new T.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    return K.mesh(g, mat, null, o);
  }
  function inset(rows, d) { return rows.map(function (r) { return [Math.max(0, r[0] - d), r[1]]; }); }
  /* a bow with the hair facing the strings (towards -z) and the grip at +x (side 1) or -x (side -1); hand included */
  function bowArm(K, p, o) {
    var arm = K.group(null, { p: p }), slide = K.group(null, { p: arm }), f = K.group(null, { p: slide }), s = o.s || 1, side = o.side || 1;
    f.rotation.x = Math.PI / 2;
    var fl = K.group(null, { p: f }); if (side > 0) fl.rotation.y = Math.PI; fl.scale.setScalar(s);
    if (o.make) o.make(fl, o.len / s); else { K.bow([0, 0, 0], { len: o.len / s, p: fl }); K.box(o.len / s * 0.96, 0.02, 0.045, K.mat.silk('#fbf7ea'), [0, 0.006, 0], { p: fl, r: 0 }); }
    var h = K.hand([side * (o.len / 2 - 0.2 * s), 0.08 * s, 0], { pose: 'pinch', p: f, s: o.hand || 1 });
    if (side < 0) h.rotation.y = Math.PI;
    if (o.under) h.rotation.x = Math.PI;
    var dir = 1, x = 0;
    return {
      g: arm, slide: slide, turn: function () { dir = -dir; },
      run: function (S, max, speed) {
        if (S.amp > 0.05) x += dir * S.dt * (speed || 1) * (0.3 + S.amp);
        if (x > max) { x = max; dir = -1; } if (x < -max) { x = -max; dir = 1; }
        slide.position.x = x;
      }
    };
  }
  /* choose the string for a note and stop it with the left hand. strings = K.string objects (nut end = A), opens = MIDI of the open strings.
     hand(): moves group lh so its fingertip sits on the string. returns st {cur, frac} */
  function stopping(K, S, strings, opens, lh, o) {
    o = o || {};
    var st = { cur: 0, frac: 0, m: opens[0] }, goal = new T.Vector3(), off = H.V(o.off || [0, 0, 0]);
    K.onHit(function (pad) {
      var m = pad.m != null ? pad.m : S.note, c = 0;
      opens.forEach(function (op, i) { if (op <= m + 0.01 && op >= opens[c] - 0.01) c = i; });
      if (o.pick) c = o.pick(m, c);
      st.cur = c; st.m = m; st.frac = 1 - Math.pow(2, -(m - opens[c]) / 12);
      strings.forEach(function (s, i) { if (i !== c) s.a = 0; if (o.bowed) s.sustain = i === c; });
      strings[c].stop(st.frac); if (!o.bowed) strings[c].pluck(1);
      if (o.then) o.then(st, pad);
    });
    if (o.bowed) strings.forEach(function (s) { s.sustain = false; });
    if (lh) K.on(function () {
      var s = strings[st.cur], f = Math.max(st.frac, o.rest || 0.04);
      if (o.fret) f = Math.max(0.01, f - o.fret);
      goal.copy(s.A).lerp(s.B, f).add(off); if (st.frac < 0.005) goal.add(H.V(o.open || [0.1, 0, 0.08]));
      lh.position.lerp(goal, S.force ? 1 : Math.min(1, S.dt * 14));
    });
    return st;
  }

  /* ================= the violin family: real arched plates, cut f-holes, scroll, bridge, sound post ================= */
  /* sizes are in units of 10 cm, so every instrument has its true proportions; o.all is scaled to fit the frame */
  function violinTex(o, rows, wm, L, front) {
    var W = 512, Hh = Math.round(512 * L / wm / 2), X = function (x) { return (x / wm / 2 + 0.5) * W; }, Y = function (y) { return (1 - y / L) * Hh; };
    return paint(W, 1024, function (g) {
      g.scale(1, 1024 / Hh);
      if (front) grain(g, W, Hh, o.top[0], o.top[1], o.top[2], 170, 5, 0.5); else { grain(g, W, Hh, o.back[0], o.back[1], o.back[2], 60, 12, 0.35); flame(g, W, Hh, 0.2); }
      /* golden middle, darker towards the edge like old varnish */
      var r = g.createRadialGradient(W / 2, Hh * 0.56, W * 0.12, W / 2, Hh * 0.56, Hh * 0.62); r.addColorStop(0, 'rgba(255,190,90,.22)'); r.addColorStop(0.55, 'rgba(120,40,5,.05)'); r.addColorStop(1, 'rgba(50,14,2,.5)');
      g.fillStyle = r; g.fillRect(0, 0, W, Hh);
      g.strokeStyle = 'rgba(40,14,4,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, Hh); g.stroke();
      /* purfling: the thin inlaid double line near the edge */
      [0.045, 0.062].forEach(function (d) {
        g.strokeStyle = '#1d0d06'; g.lineWidth = 1.8;
        [1, -1].forEach(function (s) { g.beginPath(); rows.forEach(function (q, i) { var y = clamp(q[1], d * o.k, L - d * o.k), x = Math.max(0, q[0] - d * o.k) * s; if (i) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y)); }); g.stroke(); });
      });
      if (!front) return;
      /* f-holes cut right through */
      var fp = new T.CatmullRomCurve3(o.f.pts.map(function (p) { return new T.Vector3(p[0], p[1], 0); }), false, 'centripetal').getPoints(60);
      var cut = function (s, grow) {
        fp.forEach(function (p, i) { var t = i / 60, w = o.f.w * (0.35 + 0.65 * Math.sin(Math.PI * t)) + grow; g.beginPath(); g.arc(X(p.x * s), Y(p.y), w / wm / 2 * W, 0, 7); g.fill(); });
        [[o.f.pts[0], o.f.r1], [o.f.pts[o.f.pts.length - 1], o.f.r2]].forEach(function (e) { g.beginPath(); g.arc(X(e[0][0] * s), Y(e[0][1]), (e[1] + grow) / wm / 2 * W, 0, 7); g.fill(); });
        var mid = fp[30]; g.fillRect(X(mid.x * s) - (o.f.w * 1.9 + grow) / wm / 2 * W, Y(mid.y) - 2, (o.f.w * 1.9 + grow) / wm * W, 4);
      };
      [1, -1].forEach(function (s) { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#3a1808'; cut(s, 0.012 * o.k); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; cut(s, 0); });
      g.globalCompositeOperation = 'source-over';
    });
  }
  function scroll(K, p, mat, y, z, s, eye) {
    /* spiral volute seen from the side, wider towards the eye like the real carving */
    var pts = [], n = 40;
    for (var i = 0; i <= n; i++) { var u = i / n, a = (215 - 640 * u) * Math.PI / 180, r = s * (1 - 0.86 * Math.pow(u, 0.75)); pts.push([0, y + Math.sin(a) * r, z + Math.cos(a) * r]); }
    sweep(K, pts, function (t) { return [s * (0.42 + 0.55 * t), s * lerp(0.3, 0.13, t)]; }, mat, { p: p, seg: 90, sides: 14, pow: 3.4 });
    K.rod([-s * 1.05, y, z], [s * 1.05, y, z], s * 0.17, eye || mat, { p: p });
  }
  function fiddle(K, S, o) {
    var W = K.mat, k = o.k, all = o.all;
    var rows = halfOutline(o.arcs), L = rows[rows.length - 1][1], wm = Math.max.apply(null, rows.map(function (r) { return r[0]; }));
    var hz = o.rib / 2, ah = o.arch;
    var arch = function (u, y) { var t = y / L * 2 - 1, e = 1 - Math.pow(Math.abs(t), 3.2); return ah * Math.pow(Math.max(0, 0.5 + 0.5 * Math.cos(Math.PI * Math.abs(u))), 0.8) * Math.min(1, e * 1.15) + 0.03 * k; };
    var top = varnish(violinTex(o, rows, wm, L, true), { alphaTest: 0.5 }), bk = varnish(violinTex(o, rows, wm, L, false));
    var side = varnish(paint(256, 256, function (g, w, h) { grain(g, w, h, o.back[0], o.back[1], o.back[2], 40, 8, 0.4); flame(g, w, h, 0.22); }));
    var mp = varnish(paint(256, 256, function (g, w, h) { grain(g, w, h, o.neck || '#a9642e', '#6a3312', '#cf8c4d', 60, 6, 0.4); }));
    var eb = W.ebony();
    plate(K, rows, function (u, y) { return hz + arch(u, y); }, top, { p: all, shell: true });
    /* dark inner lining, so the f-holes look into shadow */
    plate(K, inset(rows, 0.05 * k), function (u, y) { return hz + arch(u, y) - 0.05 * k; }, K.m.matte('#1a0c05', { side: T.DoubleSide }), { p: all, shell: true, cast: false });
    plate(K, rows, function (u, y) { return -hz - (o.flat ? 0.03 * k : arch(u, y)); }, bk, { p: all, back: true });
    ribs(K, rows, hz - 0.005, hz + 0.035 * k, side, { p: all, shell: true }); ribs(K, rows, -hz - 0.035 * k, -hz + 0.005, side, { p: all });
    ribs(K, inset(rows, 0.03 * k), -hz, hz, side, { p: all, shell: true });

    /* neck, fingerboard, pegbox, scroll */
    var BY = o.bridgeY, nut = o.nutY, zb = hz + ah + 0.03 * k + o.bridgeH, zn = o.nutZ, fe = o.fbEnd;
    var line = function (y) { return lerp(zb, zn, (y - BY) / (nut - BY)); };
    var fw = o.fbW, act = 0.05 * k;
    sweep(K, [[0, fe, line(fe) - act - 0.05 * k], [0, nut, zn - 0.012 * k - 0.05 * k]], function (t) { return [lerp(fw[0], fw[1], t), 0.055 * k, 0.03 * k]; }, eb, { p: all, seg: 8, pow: 2.6 });
    var heel = L - (o.heelIn || 0.06 * k);
    sweep(K, [[0, heel, 0], [0, heel + 0.12 * k, line(L) - 0.24 * k], [0, heel + 0.4 * k, line(L + 0.4 * k) - 0.2 * k], [0, nut, zn - 0.17 * k], [0, nut + 0.1 * k, zn - 0.18 * k]],
      tab([[0, 0.17 * k, hz * 1.02, hz * 1.02], [0.12, 0.165 * k, 0.12 * k, 0.17 * k], [0.3, fw[1] * 1.15, 0.1 * k, 0.12 * k], [1, fw[1] * 0.98, 0.1 * k, 0.1 * k]]), mp, { p: all, seg: 40, pow: 2.3 });
    K.box(fw[1] * 2, 0.05 * k, 0.09 * k, eb, [0, nut + 0.02 * k, zn - 0.045 * k], { p: all });
    var pb = o.pegbox, sz = zn - 0.18 * k, s0 = o.scroll, ey = nut + pb + s0 * 0.75, ez = sz - pb * 0.28;
    sweep(K, [[0, nut + 0.03 * k, sz], [0, nut + pb * 0.5, sz - pb * 0.1], [0, nut + pb, ez - s0 * 0.75]], tab([[0, fw[1] * 0.98, 0.12 * k], [1, s0 * 0.44, s0 * 0.36]]), mp, { p: all, pow: 5 });
    sweep(K, [[0, nut + 0.1 * k, sz + 0.075 * k], [0, nut + pb * 0.5, sz - pb * 0.1 + 0.07 * k], [0, nut + pb * 0.93, ez - s0 * 0.62 + 0.035 * k]], tab([[0, fw[1] * 0.62, 0.05 * k], [1, s0 * 0.24, 0.05 * k]]), K.m.matte('#1a0d06'), { p: all, pow: 5 });
    scroll(K, all, mp, ey, ez, s0);
    /* tuning pegs: two to each side */
    var pegAt = [0.2, 0.42, 0.62, 0.82], pegOf = [0, 2, 3, 1], pegY = [];
    pegAt.forEach(function (t, i) {
      var y = nut + 0.06 * k + (pb - 0.1 * k) * t, z = sz - (y - nut) * 0.22, sd = i % 2 ? 1 : -1, w = fw[1] + 0.1 * k; pegY[pegOf[i]] = [y, z];
      if (o.machine) {
        K.rod([-w * sd * 0.7, y, z], [w * sd * 1.5, y, z], 0.03 * k, W.brass(), { p: all }); K.rod([w * sd * 1.45, y, z - 0.1 * k], [w * sd * 1.45, y, z + 0.13 * k], 0.022 * k, W.brass(), { p: all });
        K.torus(0.07 * k, 0.025 * k, W.brass(), [w * sd * 1.45, y, z + 0.2 * k], { p: all, ry: Math.PI / 2 }); K.box(0.02 * k, 0.17 * k, 0.17 * k, W.brass(), [w * sd * 0.8, y, z], { p: all });
      } else {
        K.rod([-w * sd, y, z], [w * sd * 1.5, y, z], 0.034 * k, eb, { p: all });
        K.ball(0.05 * k, eb, [w * sd * 1.55, y, z], { p: all, s: [0.7, 1, 1] }); K.ball(0.1 * k, eb, [w * sd * 1.55 + sd * 0.13 * k, y, z], { p: all, s: [1.25, 0.55, 1.05] });
        K.ball(0.02 * k, W.gold(), [w * sd * 1.55 + sd * 0.26 * k, y, z], { p: all });
      }
    });

    /* bridge with its heart and feet */
    var bh = o.bridgeH, bw = o.bridgeW, q = function (a) { return a.map(function (p) { return [p[0] * bw, p[1] * bh]; }); };
    var br = K.body(K.mirror(q([[0, 0.25], [0.18, 0.27], [0.26, 0.02], [0.5, 0], [0.5, 0.1], [0.36, 0.25], [0.34, 0.38], [0.48, 0.5], [0.47, 0.68], [0.45, 0.82], [0.26, 0.95], [0, 1]])), 0.045 * k, W.spruce(), W.spruce(),
      [0, BY, zb - bh - 0.01 * k], { p: all, rx: Math.PI / 2, holes: [[0, bh * 0.6, bw * 0.075], [bw * 0.25, bh * 0.52, bw * 0.05, bh * 0.1], [-bw * 0.25, bh * 0.52, bw * 0.05, bh * 0.1]], uv: 1.2 });
    /* tailpiece, tail gut, end button */
    var tt = o.tail, tz = hz + 0.03 * k + ah * 0.55;
    sweep(K, [[0, tt[0], tz + 0.06 * k], [0, tt[1], lerp(tz, zb, 0.52)]], tab([[0, 0.09 * k, 0.05 * k, 0.03 * k], [0.7, 0.15 * k, 0.07 * k, 0.02 * k], [1, 0.2 * k, 0.07 * k, 0.02 * k]]), eb, { p: all, pow: 2.6 });
    [-1, 1].forEach(function (s) { K.tube([[s * 0.05 * k, tt[0] + 0.05 * k, tz + 0.03 * k], [s * 0.05 * k, 0.02 * k, hz + 0.07 * k], [s * 0.03 * k, -0.05 * k, hz * 0.3]], 0.012 * k, K.m.black(), { p: all }); });
    K.box(0.34 * k, 0.05 * k, 0.09 * k, eb, [0, 0.01 * k, hz + 0.03 * k], { p: all });

    /* strings */
    var xs = [-1.5, -0.5, 0.5, 1.5], R = bw * 1.05, mats = o.stringMats || [W.silver(), W.silver(), W.steelString(), W.steelString()];
    var strings = xs.map(function (q, i) {
      var xb = q * bw * 0.275, xn = q * fw[1] * 0.44, dz = -xb * xb / 2 / R, dn = -xn * xn / 2 / (fw[1] * 1.8);
      var B = [xb, BY, zb + dz], A = [xn, nut, zn + dn], r = o.sr[i];
      K.rod(B, [xb * 0.62, tt[1] - 0.07 * k, lerp(tz, zb, 0.52) + 0.065 * k], r, mats[i], { p: all, cast: false });
      K.rod(A, [xn * 0.6, pegY[i][0], pegY[i][1] + 0.05 * k], r, mats[i], { p: all, cast: false });
      return K.string(A, B, r, mats[i], { p: all, amp: o.amp || 0.05 * k, damp: o.damp || 3, sustain: !o.pizz, phase: i * 1.7, ref: { m: o.open[i] }, hit: bw * 0.13 });
    });
    /* inside: sound post, bass bar, corner blocks */
    var ins = K.group(null, { p: all });
    var yellow = K.m.plastic('#f0b64a'), px = bw * 0.36, z1 = hz + ah * 0.8;
    K.rod([px, BY - 0.12 * k, -z1], [px, BY - 0.12 * k, z1], 0.034 * k, yellow, { p: ins });
    K.box(0.055 * k, L * 0.72, 0.09 * k, yellow, [-px, L * 0.5, hz + ah * 0.55], { p: ins });
    K.box(0.4 * k, 0.12 * k, o.rib, yellow, [0, L - 0.1 * k, 0], { p: ins }); K.box(0.4 * k, 0.12 * k, o.rib, yellow, [0, 0.1 * k, 0], { p: ins });
    K.onlyXray(ins);
    /* the bridge rocks a little while it sounds */
    K.on(function (S) { br.rotation.y = 0.05 * S.amp * Math.sin(S.vib); });
    return { rows: rows, L: L, strings: strings, zb: zb, hz: hz, line: line, R: R, BY: BY, top: hz + ah, post: [px, BY - 0.12 * k, 0], bar: [-px, L * 0.68, hz], bw: bw };
  }
  /* bow across one string at a time: the arm tips round the curved bridge */
  function bowing(K, S, f, st, arm, y, max, speed) {
    var z = f.line(y);
    arm.g.position.set(0, y, z);
    K.onHit(function () { arm.turn(); });
    K.on(function () {
      var s = f.strings[st.cur], t = (y - f.BY) / (s.A.y - f.BY), x = lerp(s.B.x, s.A.x, t), zz = lerp(s.B.z, s.A.z, t), e = S.force ? 1 : Math.min(1, S.dt * 10);
      arm.g.position.x += (x - arm.g.position.x) * e; arm.g.position.z += (zz + 0.012 - arm.g.position.z) * e;
      arm.g.rotation.y += (x / f.R * 1.05 - arm.g.rotation.y) * e;
      arm.run(S, max, speed);
    });
  }

  var VARCS = [
    [[0, 0], [0.42, 0.025], [0.78, 0.17], [1.0, 0.46], [1.04, 0.76], [0.97, 1.04], [0.88, 1.2], [0.94, 1.33]],
    [[0.94, 1.33], [0.78, 1.4], [0.64, 1.55], [0.56, 1.78], [0.55, 1.98], [0.6, 2.14], [0.69, 2.27], [0.79, 2.32]],
    [[0.79, 2.32], [0.75, 2.44], [0.79, 2.62], [0.84, 2.86], [0.79, 3.14], [0.62, 3.36], [0.34, 3.5], [0, 3.55]]];
  var VF = { pts: [[0.25, 1.87], [0.255, 1.95], [0.31, 1.985], [0.36, 1.92], [0.368, 1.78], [0.38, 1.6], [0.395, 1.42], [0.42, 1.27], [0.475, 1.205], [0.53, 1.235], [0.545, 1.31]], w: 0.03, r1: 0.042, r2: 0.055 };
  var scaleArcs = function (a, sx, sy) { return a.map(function (r) { return r.map(function (p) { return [p[0] * sx, p[1] * sy]; }); }); };
  var scaleF = function (f, sx, sy, k) { return { pts: f.pts.map(function (p) { return [p[0] * sx, p[1] * sy]; }), w: f.w * k, r1: f.r1 * k, r2: f.r2 * k }; };

  H.item({
    id: 'violin', fam: 'bow', region: 'eu', e: '🎻', n: '小提琴|Violin',
    what: '提琴家族里最小、音最高的一员：四根弦，用弓拉响，夹在下巴和肩膀之间演奏。|The smallest and highest member of its family: four strings played with a bow, held between chin and shoulder.',
    how: '弓毛擦了松香，会抓住琴弦又让它滑开，每秒重复几百次，弦就持续振动。琴码把振动传到拱形的云杉面板，琴里的小木棍“音柱”再把它传到枫木背板。整个琴箱和里面的空气一起振动，声音从 f 形音孔和面板传出去。手指按弦让弦变短，音就变高。|Rosin makes the bow hair grab the string and let it slip, hundreds of times a second, so the string keeps vibrating. The bridge carries this to the arched spruce top, and a small stick inside, the sound post, passes it to the maple back. The whole box and its air vibrate, and sound leaves from the top and the f-holes. A finger shortens the string and raises the note.',
    nums: [['弦数|Strings', '4 根|4'], ['定弦|Tuning', 'G3、D4、A4、E5（各差五度）|G3, D4, A4, E5 (fifths apart)'], ['音域|Range', '约 G3–A7|about G3–A7'], ['琴身长|Body length', '约 35.5 cm|about 35.5 cm']],
    when: '约1550年|about 1550', year: 1550, place: ['克雷莫纳, 意大利|Cremona, Italy', 45.13, 10.02],
    hist: '小提琴十六世纪在意大利北部成形。克雷莫纳的阿马蒂、斯特拉迪瓦里和瓜奈里家族做出的琴，至今仍被演奏家珍爱。它后来成为管弦乐团的主角，也走进各地的民间音乐。|The violin took shape in northern Italy in the 1500s. Instruments by the Amati, Stradivari and Guarneri families of Cremona are still treasured by players. It became the heart of the orchestra and joined folk music around the world.',
    famous: ['《四季》（维瓦尔第）|The Four Seasons (Antonio Vivaldi)', '《恰空》，选自第二组曲（巴赫）|Chaconne from Partita No. 2 (J. S. Bach)', '《梁山伯与祝英台》小提琴协奏曲（何占豪、陈钢）|Butterfly Lovers Violin Concerto (He Zhanhao, Chen Gang)'],
    facts: ['一把小提琴约由七十多块木头组成，用动物胶粘合，方便以后拆开修理。|A violin is made of about seventy pieces of wood, held with animal glue so it can be opened for repair.', '法语把里面的音柱叫作“灵魂”（âme），挪动一点点，音色就变了。|French makers call the sound post the "soul" (âme): moving it a tiny bit changes the tone.'],
    care: '每次拉完用软布擦掉弦上和琴面上的松香粉，把弓毛放松，放回琴盒。不要放在太阳下或热车里。|After playing, wipe rosin dust off the strings and top with a soft cloth, loosen the bow and put the violin in its case. Never leave it in the sun or a hot car.',
    quiz: [
      ['弓毛上要擦什么才能拉出声音？|What is rubbed on the bow hair to make it sound?', ['松香|Rosin', '肥皂|Soap', '油|Oil'], 0, '松香让弓毛有黏性，能抓住琴弦。油和肥皂会让它打滑。|Rosin makes the hair grip the string. Oil or soap would make it slip.'],
      ['琴身里那根小木棍叫什么？|What is the small stick inside the body called?', ['琴轴|A peg', '音柱|The sound post', '弓杆|The bow stick'], 1, '它把振动从面板传到背板。|It passes the vibration from the top to the back.'],
      ['小提琴最粗的弦是哪一根？|Which is the lowest violin string?', ['E 弦|E', 'A 弦|A', 'G 弦|G'], 2, '四根弦从低到高是 G、D、A、E。|From low to high the strings are G, D, A and E.']
    ],
    wiki: ['Violin', '小提琴'], media: 'violin solo', rec: 'File:Partita No.2 J.S.Bach (Allemanda).ogg',
    voice: { type: 'sustain', tilt: 1.02, nh: 30, formants: [[290, 5, 0.9], [470, 5, 1.3], [1050, 4, 0.9], [2700, 3, 2.2]], roll: 5200, vib: [6, 20, 0.2], attack: 0.07, release: 0.13, noise: 0.012, noiseF: 4200, chiff: 0.04, scoop: [18, 0.05] },
    range: [55, 93], key: 2, maxPads: 15, padFrom: 62, base: 69, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '《欢乐颂》（贝多芬）|Ode to Joy (Beethoven)', bpm: 112, seq: 'F#5 F#5 G5 A5 A5 G5 F#5 E5 D5 D5 E5 F#5 F#5:1.5 E5:.5 E5:2 F#5 F#5 G5 A5 A5 G5 F#5 E5 D5 D5 E5 F#5 E5:1.5 D5:.5 D5:2' },
    chain: ['拉弓按弦|Bow & finger', '琴弦振动|String', '琴码、音柱|Bridge & post', '琴箱共鸣|Body & air', '声音传出|Sound'],
    view: { cam: [0.6, 2.35, 5.3], at: [0.05, 1.95, 0] },
    steps: [
      { c: '右手拿弓横着擦过琴弦，左手手指在黑色的指板上按弦。|The right hand draws the bow across the strings while the left fingers press them on the black fingerboard.', chain: 0 },
      { c: '弓毛抓住弦又滑开，每秒几百次，弦左右快速振动。|The hair grabs and slips hundreds of times a second and the string swings quickly from side to side.', chain: 1, cam: [0.75, 1.9, 3.3], at: [0.1, 1.5, 0.3] },
      { c: '琴码随着弦摇动。一只脚下有“低音梁”，另一只脚旁有“音柱”，把振动带到面板和背板。|The bridge rocks with the string. Under one foot is the bass bar, beside the other the sound post: together they drive the top and back.', chain: 2, xray: true, cam: [1.6, 1.75, 3.1], at: [0.1, 1.35, 0.1] },
      { c: '琴箱像会呼吸的木盒，里面的空气被推动，从两个 f 孔进进出出。|The box works like a breathing wooden chest: its air is pushed in and out through the two f-holes.', chain: 3, xray: true, cam: [-1.7, 2.0, 3.7], at: [0.1, 1.5, 0] },
      { c: '声音从面板和 f 孔飞出去。手指越靠近琴码，弦越短，音越高——点音符试试。|Sound flies out from the top and f-holes. Fingers nearer the bridge make a shorter string and a higher note: try the buttons.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat;
      K.stage({ paint: '#dfe5e3', floor: '#9c6a40', kind: 'wood' });
      var all = K.group([0.52, 0.36, 0]); all.scale.setScalar(0.62); all.rotation.set(-0.1, 0.1, 0.3);
      var f = fiddle(K, S, {
        all: all, k: 1, arcs: VARCS, f: VF, rib: 0.32, arch: 0.15, bridgeY: 1.6, bridgeH: 0.33, bridgeW: 0.42, nutY: 4.85, nutZ: 0.3, fbEnd: 2.2, fbW: [0.215, 0.12], pegbox: 0.66, scroll: 0.2, tail: [0.14, 1.2],
        top: ['#c9762c', '#8a4412', '#eaa656'], back: ['#a54c1c', '#5c2208', '#d1783a'], sr: [0.016, 0.014, 0.012, 0.009], open: [55, 62, 69, 76], amp: 0.045
      });
      /* chin rest with its silver clamp, and four fine tuners */
      K.ball(0.42, W.ebony(), [-0.5, 0.34, 0.33], { p: all, s: [1, 0.82, 0.16] }); K.ball(0.34, W.ebony(), [-0.5, 0.36, 0.385], { p: all, s: [0.95, 0.76, 0.05] });
      [-0.2, 0].forEach(function (x) { K.rod([x, -0.06, -0.2], [x, -0.06, 0.3], 0.018, W.silver(), { p: all }); });
      K.cyl(0.045, 0.06, 0.12, W.ebony(), [0, -0.1, 0], { p: all });
      [-1.5, -0.5, 0.5, 1.5].forEach(function (x) { K.cyl(0.018, 0.018, 0.09, W.silver(), [x * 0.075, 1.08, 0.57], { p: all, rx: 1.4 }); });
      /* small wooden display stand behind it */
      var tk = W.rosewood();
      K.cyl(0.6, 0.66, 0.08, tk, [0.45, 0.04, -0.12]); K.rod([0.5, 0.05, -0.42], [0.12, 1.75, -0.38], 0.04, tk);
      K.rod([0.52, 0.05, -0.1], [0.52, 0.27, -0.05], 0.05, tk); K.box(0.55, 0.06, 0.34, W.felt('#7a2430'), [0.55, 0.29, -0.02], { rz: 0.3 });
      var lh = K.hand([0, 0, 0], { pose: 'curl', p: all, s: 1.75 }); lh.rotation.set(Math.PI / 2 - 0.25, 0, -0.12);
      var st = stopping(K, S, f.strings, [55, 62, 69, 76], lh, { bowed: true, rest: 0.06, off: [0, 0, 0.05], open: [0.12, 0, 0.12] });
      var arm = bowArm(K, all, { len: 4.7, s: 1.5, hand: 1.75, side: 1 });
      bowing(K, S, f, st, arm, 1.92, 0.6, 1.5);
      K.air([[0.45, 0.4, 0], [0, 1.7, 0], [-0.2, 3.1, 0]], 0.5, { p: all, size: 0.09, n: 260 });
      K.sound([0, 1.6, 0.6], { p: all, move: [0, 0, 2.4], r0: 0.4, r1: 2.0 });
      K.hitBox(1.9, 1.1, 0.1, [0, 0.7, 0.2], { m: 69 }, { p: all });
      var L = function (x, y, z) { return all.localToWorld(new T.Vector3(x, y, z)).toArray(); }; all.updateMatrixWorld(true);
      K.label('琴弓|Bow', L(1.9, 2.05, 0.7), { to: 1 }); K.label('琴码|Bridge', L(0.3, 1.5, 0.7), { from: 1, to: 3 });
      K.label('f 孔|f-hole', L(0.6, 1.25, 0.2), { from: 3 }); K.label('音柱|Sound post', L(0.1, 1.3, -0.1), { xray: true, from: 2, to: 2 });
      K.label('低音梁|Bass bar', L(-0.18, 2.6, 0.2), { xray: true }); K.label('腮托|Chin rest', L(-0.6, 0.3, 0.4), { to: 0 }); K.label('琴头|Scroll', L(0, 5.7, 0.1));
    }
  });

  /* a sheet of handwritten-looking notes for the music stand */
  function sheetTex() {
    return paint(512, 512, function (g, w, h) {
      g.fillStyle = '#fbf6e8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6b6459'; g.fillStyle = '#2a2622';
      for (var r = 0; r < 6; r++) {
        var y = 50 + r * 76; g.lineWidth = 1.5; for (var l = 0; l < 5; l++) { g.beginPath(); g.moveTo(30, y + l * 9); g.lineTo(w - 30, y + l * 9); g.stroke(); }
        for (var i = 0; i < 13; i++) { var x = 60 + i * 33, q = y + 36 - Math.round((Math.sin(i * 0.8 + r * 1.7) * 0.5 + 0.5) * 8) * 4.5; g.beginPath(); g.ellipse(x, q, 6, 4.5, -0.3, 0, 7); g.fill(); g.lineWidth = 2; g.beginPath(); g.moveTo(x + 5, q); g.lineTo(x + 5, q - 28); g.stroke(); }
      }
    });
  }
  H.item({
    id: 'viola', fam: 'bow', region: 'eu', e: '🎻', n: '中提琴|Viola',
    what: '样子像小提琴，但更大、更低沉。它在乐队里站在小提琴和大提琴中间，声音温暖、略带沙哑。|It looks like a violin but is bigger and deeper. In the orchestra it sits between violin and cello, with a warm, slightly husky voice.',
    how: '弓毛让琴弦振动，琴码把振动传给面板、音柱和背板，琴箱里的空气一起共鸣。中提琴的弦更长更粗，所以音更低。可是它的琴箱比“理想大小”小一些——再大手臂就拿不动了——所以低音没那么响，却有特别柔和的味道。|The bow makes the string vibrate and the bridge drives the top, sound post, back and the air inside. Longer, thicker strings give lower notes. Yet the body is smaller than the ideal size for such low notes, because a larger one could not be held on the arm. That gives its soft, veiled colour.',
    nums: [['弦数|Strings', '4 根|4'], ['定弦|Tuning', 'C3、G3、D4、A4|C3, G3, D4, A4'], ['音域|Range', '约 C3–E6|about C3–E6'], ['琴身长|Body length', '约 38–43 cm|about 38–43 cm']],
    when: '约1550年|about 1550', year: 1551, place: ['布雷西亚, 意大利|Brescia, Italy', 45.54, 10.21],
    hist: '中提琴和小提琴差不多同时在十六世纪的意大利北部出现。很长时间里它只负责和声的中间声部。到了莫扎特、柏辽兹和二十世纪的作曲家，才常常让它当主角。|The viola appeared in northern Italy at about the same time as the violin, in the 1500s. For a long time it only filled the middle of the harmony. Mozart, Berlioz and twentieth-century composers gave it leading parts.',
    famous: ['《哈罗尔德在意大利》（柏辽兹）|Harold in Italy (Hector Berlioz)', '《交响协奏曲》K.364（莫扎特）|Sinfonia Concertante K. 364 (W. A. Mozart)', '《童话图景》（舒曼）|Märchenbilder (Robert Schumann)'],
    facts: ['中提琴没有统一的尺寸，演奏者会挑适合自己手臂长度的琴。|Violas have no single standard size: players choose one to suit their arms.', '它的乐谱用“中音谱号”，和小提琴的高音谱号不一样。|Its music is written in the alto clef, not the treble clef used by the violin.'],
    care: '拉完擦掉松香粉，放松弓毛。琴箱怕干也怕湿，天气很干时可以在琴盒里放加湿条。|Wipe off rosin and loosen the bow after playing. The wood dislikes very dry or damp air; use a case humidifier in dry weather.',
    quiz: [
      ['中提琴和小提琴比，怎么样？|How does a viola compare with a violin?', ['更大、更低|Bigger and lower', '更小、更高|Smaller and higher', '一模一样|Exactly the same'], 0, '它的最低弦是 C3，比小提琴低五度。|Its lowest string is C3, a fifth below the violin\'s.'],
      ['中提琴常用哪种谱号？|Which clef does the viola mostly use?', ['低音谱号|Bass clef', '中音谱号|Alto clef', '打击乐谱号|Percussion clef'], 1, '中音谱号的中间线就是中央 C。|The middle line of the alto clef is middle C.'],
      ['为什么不把中提琴做得更大？|Why are violas not made even bigger?', ['木头不够|Not enough wood', '颜色不好看|It would look bad', '手臂会拿不动、够不着|The arm could not hold or reach it'], 2, '它要夹在肩上演奏，太大就按不到弦。|It is played on the shoulder, so a huge one would be out of reach.']
    ],
    wiki: ['Viola', '中提琴'], media: 'viola instrument solo',
    voice: { type: 'sustain', tilt: 1.12, nh: 28, formants: [[220, 4, 0.8], [360, 4, 1.4], [820, 5, 1.2], [1500, 4, 0.8]], roll: 3400, vib: [5.6, 20, 0.22], attack: 0.09, release: 0.15, noise: 0.014, noiseF: 2600, chiff: 0.03, scoop: [16, 0.06] },
    range: [48, 88], key: 0, maxPads: 15, padFrom: 48, base: 57, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '《绿袖子》（英国民歌）|Greensleeves (English folk song)', bpm: 128, seq: 'A3 C4:2 D4 E4:1.5 F4:.5 E4 D4:2 B3 G3:1.5 A3:.5 B3 C4:2 A3 A3:1.5 G#3:.5 A3 B3:2 G#3 E3:2 A3 C4:2 D4 E4:1.5 F4:.5 E4 D4:2 B3 G3:1.5 A3:.5 B3 C4:1.5 B3:.5 A3 G#3:1.5 F#3:.5 G#3 A3:3' },
    chain: ['拉弓按弦|Bow & finger', '粗长的弦振动|Longer strings', '琴码与面板|Bridge & top', '大一号的琴箱|Larger body', '温暖的声音|Warm sound'],
    view: { cam: [-0.5, 2.5, 5.4], at: [0.08, 2.02, 0] },
    steps: [
      { c: '和小提琴一样夹在肩上演奏，不过琴更大，手指要张得更开。|It is held on the shoulder like a violin, but it is larger, so the fingers must stretch further.', chain: 0 },
      { c: '弦更粗更长，摆动比小提琴慢，音就更低。最低的 C 弦每秒约振动 131 次。|The strings are thicker and longer and swing more slowly, so the notes are lower. The open C string moves about 131 times a second.', chain: 1, cam: [-0.4, 2.1, 3.3], at: [0.15, 1.6, 0.3] },
      { c: '琴码把振动传给云杉面板，里面的音柱和低音梁把它分到整个琴箱。|The bridge passes the vibration to the spruce top; the sound post and bass bar inside share it round the body.', chain: 2, xray: true, cam: [-1.5, 1.9, 3.3], at: [0.15, 1.45, 0.1] },
      { c: '厚一点、宽一点的琴箱装着更多空气，低音因此更温暖。|A deeper, wider body holds more air and warms the low notes.', chain: 3, xray: true, cam: [2.0, 2.0, 3.9], at: [0.1, 1.6, 0] },
      { c: '声音从面板和 f 孔传出。换到不同的弦、按不同的位置，听听音高怎么变。|Sound leaves from the top and the f-holes. Try different strings and finger places and hear the pitch change.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat;
      K.stage({ paint: '#e6dccb', floor: '#7f5636', kind: 'rug', rug: '#4c5f58', trim: '#d9c48e' });
      var all = K.group([0.4, 0.3, 0.15]); all.scale.setScalar(0.56); all.rotation.set(-0.08, -0.06, 0.2);
      var kx = 1.17, k = 1.14;
      var f = fiddle(K, S, {
        all: all, k: k, arcs: scaleArcs(VARCS, kx, kx), f: scaleF(VF, kx, kx, k), rib: 0.42, arch: 0.18, bridgeY: 1.87, bridgeH: 0.4, bridgeW: 0.49, nutY: 5.65, nutZ: 0.38, fbEnd: 2.6, fbW: [0.24, 0.135], pegbox: 0.74, scroll: 0.225, tail: [0.16, 1.4],
        top: ['#9a4a1c', '#5a2208', '#bf6d2e'], back: ['#7c3012', '#3f1204', '#a5511f'], neck: '#8f4a20', sr: [0.022, 0.018, 0.015, 0.012], open: [48, 55, 62, 69], amp: 0.06
      });
      K.ball(0.46, W.rosewood(), [0, 0.3, 0.46], { p: all, s: [1.25, 0.7, 0.14] }); /* centre-mounted chin rest */
      K.cyl(0.05, 0.065, 0.12, W.ebony(), [0, -0.1, 0], { p: all });
      /* shoulder rest behind */
      K.tube([[-1.15, 0.8, -0.42], [-0.6, 0.72, -0.62], [0.1, 0.62, -0.55], [0.8, 0.72, -0.66], [1.16, 0.8, -0.42]], 0.07, K.m.black(), { p: all });
      /* music stand behind, holding the part */
      var bm = K.m.black(), ms = K.group([-0.72, 0, -1.25], { ry: 0.3 });
      K.cyl(0.035, 0.035, 2.2, bm, [0, 1.15, 0], { p: ms }); for (var i = 0; i < 3; i++) { var a = i * 2.094 + 0.5; K.rod([0, 0.4, 0], [Math.cos(a) * 0.65, 0.03, Math.sin(a) * 0.65], 0.022, bm, { p: ms }); }
      var desk = K.group([0, 2.55, 0.02], { p: ms, rx: -0.3 }); K.box(1.55, 1.05, 0.03, bm, [0, 0, 0], { p: desk }); K.box(1.55, 0.03, 0.16, bm, [0, -0.52, 0.07], { p: desk });
      var sh = K.m.matte('#ffffff', { map: sheetTex() }); [-0.36, 0.36].forEach(function (x) { K.box(0.7, 0.94, 0.012, sh, [x, -0.02, 0.03], { p: desk, r: 0 }); });
      /* simple floor stand */
      K.cyl(0.55, 0.6, 0.07, bm, [0.4, 0.035, -0.1]); K.rod([0.4, 0.05, -0.38], [0.1, 1.7, -0.3], 0.035, bm); K.box(0.6, 0.07, 0.36, W.felt('#333a45'), [0.42, 0.2, 0.12], { rz: 0.2 }); K.rod([0.4, 0.03, 0.1], [0.4, 0.2, 0.12], 0.04, bm);
      var lh = K.hand([0, 0, 0], { pose: 'curl', p: all, s: 1.8 }); lh.rotation.set(Math.PI / 2 - 0.25, 0, -0.1);
      var st = stopping(K, S, f.strings, [48, 55, 62, 69], lh, { bowed: true, rest: 0.05, off: [0, 0, 0.05], open: [0.14, 0, 0.14] });
      bowing(K, S, f, st, bowArm(K, all, { len: 5.0, s: 1.7, hand: 1.8, side: 1 }), 2.27, 0.65, 1.4);
      K.air([[0.5, 0.5, 0], [0, 2, 0], [-0.2, 3.7, 0]], 0.62, { p: all, size: 0.09, n: 280 });
      K.sound([0, 1.8, 0.7], { p: all, move: [0, 0, 2.4], r0: 0.5, r1: 2.3, color: '#b9552a' });
      K.hitBox(2.1, 1.2, 0.1, [0, 0.8, 0.2], { m: 57 }, { p: all });
      all.updateMatrixWorld(true); var L = function (x, y, z) { return all.localToWorld(new T.Vector3(x, y, z)).toArray(); };
      K.label('比小提琴大约大七分之一|About one-seventh bigger than a violin', L(0.7, 3.7, 0.3), { to: 0 }); K.label('C 弦（最低）|C string (lowest)', L(-0.2, 2.9, 0.7), { from: 1, to: 1 });
      K.label('音柱|Sound post', L(0.15, 1.6, -0.1), { xray: true }); K.label('低音梁|Bass bar', L(-0.2, 3.1, 0.25), { xray: true }); K.label('f 孔|f-hole', L(0.7, 1.5, 0.3), { from: 4 }); K.label('腮托|Chin rest', L(0.45, 0.3, 0.5), { to: 0 });
    }
  });

  H.item({
    id: 'cello', fam: 'bow', region: 'eu', e: '🎻', n: '大提琴|Cello',
    what: '坐着演奏的大型提琴，用一根金属尖脚立在地上，靠在胸前。音域和人的说话、唱歌声很接近。|A large member of the violin family, played sitting down with a metal spike on the floor and the body against the chest. Its range is close to the human voice.',
    how: '弓擦响粗而长的琴弦，高高的琴码像杠杆一样摇动，把振动压进面板。音柱和低音梁让面板和背板一起动，大琴箱里的空气跟着共鸣，所以声音又深又暖。尾脚也会把一点振动传到地板，木舞台好像也成了琴的一部分。|The bow sounds long, thick strings. The tall bridge rocks like a lever and presses the vibration into the top. The sound post and bass bar make top and back move together, and the big body of air resonates, so the tone is deep and warm. The spike passes a little vibration to the floor, so a wooden stage joins in.',
    nums: [['弦数|Strings', '4 根|4'], ['定弦|Tuning', 'C2、G2、D3、A3|C2, G2, D3, A3'], ['音域|Range', '约 C2–C6|about C2–C6'], ['琴身长|Body length', '约 75 cm|about 75 cm']],
    when: '约1550年|about 1550', year: 1552, place: ['克雷莫纳, 意大利|Cremona, Italy', 45.13, 10.03],
    hist: '大提琴十六世纪在意大利出现，早期比现在更大，多用来拉低音伴奏。巴赫在十八世纪初写了六首无伴奏组曲，后来被大提琴家卡萨尔斯重新带到舞台上，成为最有名的大提琴曲。|The cello appeared in Italy in the 1500s, at first larger than today and used mostly for bass lines. Bach wrote six suites for cello alone in the early 1700s; the cellist Pablo Casals later brought them back to the stage and they are now its best-loved works.',
    famous: ['《第一无伴奏大提琴组曲》前奏曲（巴赫）|Prelude from Cello Suite No. 1 (J. S. Bach)', '《天鹅》（圣-桑）|The Swan (Camille Saint-Saëns)', '《B 小调大提琴协奏曲》（德沃夏克）|Cello Concerto in B minor (Antonín Dvořák)'],
    facts: ['很早的大提琴没有尾脚，演奏者用小腿夹着琴。|Early cellos had no spike: players gripped the instrument with their calves.', '拉高音时，左手拇指会从琴颈后面绕到前面按弦，叫“拇指把位”。|For high notes the left thumb comes round to the front and presses the strings: "thumb position".'],
    care: '擦掉松香粉，放松弓毛。放下时让琴侧躺，不要面朝下；收好尾脚以免扎人。|Wipe off rosin and loosen the bow. Lay the cello on its side, never face down, and push the sharp spike in after playing.',
    quiz: [
      ['大提琴怎样演奏？|How is the cello played?', ['坐着，琴立在地上|Sitting, with it standing on the floor', '夹在下巴下|Under the chin', '横放在桌上|Flat on a table'], 0, '它用尾脚立在地上，靠着演奏者。|It stands on its spike and leans on the player.'],
      ['大提琴最低的弦是什么音？|What is the lowest string of the cello?', ['G3|G3', 'C2|C2', 'E5|E5'], 1, '四根弦是 C2、G2、D3、A3。|Its strings are C2, G2, D3 and A3.'],
      ['琴底那根尖脚的作用是？|What is the spike at the bottom for?', ['调音|Tuning', '发出高音|Making high notes', '把琴支在地上|Holding the cello up on the floor'], 2, '尾脚支撑琴的重量，也会传一点振动到地板。|It carries the weight and passes a little vibration to the floor.']
    ],
    wiki: ['Cello', '大提琴'], media: 'cello suite solo', rec: 'File:JOHN MICHEL CELLO-J S BACH CELLO SUITE 1 in G Allemande.ogg',
    voice: { type: 'sustain', tilt: 1.08, nh: 34, formants: [[110, 3, 0.9], [220, 4, 1.2], [420, 4, 1.0], [1000, 4, 0.8], [2100, 4, 0.7]], roll: 2800, vib: [5.3, 18, 0.2], attack: 0.1, release: 0.18, noise: 0.012, noiseF: 1800, chiff: 0.03, scoop: [14, 0.06] },
    range: [36, 76], key: 7, maxPads: 16, padFrom: 43, base: 43, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '《第一大提琴组曲》前奏曲开头（巴赫）|Opening of the Prelude, Cello Suite No. 1 (J. S. Bach)', bpm: 76, seq: 'G2:.5 D3:.5 B3:.5 A3:.5 B3:.5 D3:.5 B3:.5 D3:.5 G2:.5 D3:.5 B3:.5 A3:.5 B3:.5 D3:.5 B3:.5 D3:.5 G2:.5 E3:.5 C4:.5 B3:.5 C4:.5 E3:.5 C4:.5 E3:.5 G2:.5 E3:.5 C4:.5 B3:.5 C4:.5 E3:.5 C4:.5 E3:.5 G2:3' },
    chain: ['坐着拉弓|Bowing, seated', '长弦振动|Long strings', '高琴码摇动|Tall bridge rocks', '大琴箱共鸣|Big body', '传向大厅和地板|Out to hall & floor'],
    view: { cam: [-1.1, 2.3, 5.0], at: [0, 1.8, 0] },
    steps: [
      { c: '演奏者坐着，右手横着拉弓，左手在长长的指板上按弦。|The player sits, draws the bow across with the right hand and presses the long fingerboard with the left.', chain: 0 },
      { c: '粗弦慢慢地大幅摆动，低音 C 每秒只有约 65 次。|Thick strings swing widely and slowly: the low C moves only about 65 times a second.', chain: 1, cam: [-0.9, 1.75, 3.0], at: [0, 1.45, 0.2] },
      { c: '高高的琴码左右摇，像小锤子一样推动面板。音柱把振动送到背板。|The tall bridge rocks from side to side and pushes the top; the sound post carries it to the back.', chain: 2, xray: true, cam: [-1.9, 1.6, 2.9], at: [0, 1.25, 0.05] },
      { c: '宽大的琴箱装满空气，像一个会呼吸的大木箱，低音在里面变强。|The wide body is full of air, like a big breathing chest, and makes the low notes strong.', chain: 3, xray: true, cam: [2.2, 1.9, 3.8], at: [0, 1.4, 0] },
      { c: '声音从面板和 f 孔传出，尾脚让木地板也轻轻振动。换个音试试。|Sound leaves the top and f-holes, and the spike makes the wooden floor tremble too. Try other notes.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat;
      K.stage({ paint: '#d9dfe6', floor: '#b07a46', kind: 'wood' });
      var all = K.group([0, 0.6, 0.35]); all.scale.setScalar(0.25); all.rotation.set(-0.2, 0.05, 0);
      var kx = 2.12, k = 1.95;
      var f = fiddle(K, S, {
        all: all, k: k, arcs: scaleArcs(VARCS, kx, kx), f: scaleF(VF, kx * 0.98, kx, k), rib: 1.15, arch: 0.27, bridgeY: 3.42, bridgeH: 0.92, bridgeW: 0.92, nutY: 10.3, nutZ: 0.95, fbEnd: 4.5, fbW: [0.34, 0.18], pegbox: 1.3, scroll: 0.4, tail: [0.3, 2.45],
        top: ['#b4521c', '#74290a', '#dc8436'], back: ['#8e3514', '#4c1705', '#bb5e24'], neck: '#a2602e', sr: [0.05, 0.042, 0.033, 0.027], open: [36, 43, 50, 57], amp: 0.13
      });
      /* end pin into the floor */
      K.cyl(0.14, 0.2, 0.3, W.ebony(), [0, -0.16, 0], { p: all }); K.cyl(0.05, 0.05, 1.9, W.silver(), [0, -1.15, 0], { p: all }); K.lathe([[0.005, -2.4], [0.05, -2.05]], W.silver(), [0, 0, 0], { p: all });
      /* the player's chair */
      var ch = K.group([0.1, 0, -1.25], { ry: 0.15 }), wd = W.mahogany();
      K.box(1.5, 0.1, 1.1, wd, [0, 1.15, 0], { p: ch }); K.box(1.3, 0.09, 0.95, W.felt('#7b2f35'), [0, 1.23, 0], { p: ch, r: 0.04 });
      [[-0.66, 0.46], [0.66, 0.46], [-0.66, -0.46], [0.66, -0.46]].forEach(function (p) { K.rod([p[0], 0, p[1]], [p[0] * 0.95, 1.12, p[1] * 0.95], 0.055, wd, { p: ch }); });
      [-0.64, 0.64].forEach(function (x) { K.rod([x, 1.1, -0.46], [x, 2.75, -0.66], 0.055, wd, { p: ch }); }); K.box(1.42, 0.36, 0.07, wd, [0, 2.62, -0.65], { p: ch, rx: -0.12 }); K.box(1.3, 0.14, 0.05, wd, [0, 1.95, -0.57], { p: ch, rx: -0.12 });
      var lh = K.hand([0, 0, 0], { pose: 'curl', p: all, s: 3 }); lh.rotation.set(Math.PI / 2 - 0.15, 0, -0.2);
      var st = stopping(K, S, f.strings, [36, 43, 50, 57], lh, { bowed: true, rest: 0.07, off: [0, 0, 0.1], open: [0.25, 0, 0.25] });
      bowing(K, S, f, st, bowArm(K, all, { len: 8.6, s: 2.7, hand: 3, side: -1 }), 4.05, 1.1, 3);
      K.air([[0.9, 1, 0], [0, 3.6, 0], [-0.4, 6.6, 0]], 1.2, { p: all, size: 0.1, n: 320 });
      K.sound([0, 3.3, 1.3], { p: all, move: [0, 0, 5], r0: 0.9, r1: 5 });
      K.sound([0, 0.03, 0.78], { axis: 'y', r0: 0.08, r1: 0.9, color: '#c0567a', n: 3 });
      K.hitBox(3.6, 2.2, 0.2, [0, 1.4, 0.7], { m: 43 }, { p: all });
      all.updateMatrixWorld(true); var L = function (x, y, z) { return all.localToWorld(new T.Vector3(x, y, z)).toArray(); };
      K.label('琴弓|Bow', L(-2.6, 4.1, 1.8), { to: 1 }); K.label('高琴码|Tall bridge', L(0.6, 3.4, 1.4), { from: 1, to: 2 }); K.label('尾脚|Spike', L(0.1, -1.2, 0)); K.label('音柱|Sound post', L(0.35, 3.2, -0.3), { xray: true }); K.label('f 孔|f-hole', L(1.1, 2.9, 0.7), { from: 3 }); K.label('指板|Fingerboard', L(0.2, 8.5, 1.1), { to: 0 });
    }
  });

  var BARCS = [
    [[0, 0], [1.3, 0.06], [2.45, 0.5], [3.2, 1.45], [3.33, 2.4], [3.1, 3.3], [2.8, 3.85], [3.0, 4.2]],
    [[3.0, 4.2], [2.45, 4.45], [2.05, 5.0], [1.85, 5.7], [1.85, 6.3], [2.0, 6.8], [2.25, 7.1], [2.52, 7.22]],
    [[2.52, 7.22], [2.38, 7.55], [2.46, 8.1], [2.45, 8.7], [2.1, 9.5], [1.42, 10.35], [0.8, 10.9], [0.42, 11.2], [0, 11.26]]];
  H.item({
    id: 'double-bass', fam: 'bow', region: 'eu', e: '🎻', n: '低音提琴|Double bass',
    what: '管弦乐团里最大、最低的弦乐器，比大人还高，要站着或坐高凳演奏。可以用弓拉，也常用手指拨——这里就让你拨它。|The largest and lowest string instrument of the orchestra, taller than an adult. It can be bowed, but is often plucked with the fingers, and that is how you play it here.',
    how: '手指把又长又粗的弦拉到一边再放开，弦慢慢地大幅振动。大琴码把振动压进宽大的面板，琴箱里很多空气一起动，才能推出那么低的声音。弦包着金属线，更重，所以不用做得更长也能发出很低的音。|A finger pulls a long, thick string aside and lets go, and it swings slowly and widely. The big bridge presses this into the wide top, and the large volume of air inside moves too: only a big body can push out such low notes. Metal winding makes the strings heavy, so they sound low without being even longer.',
    nums: [['弦数|Strings', '4 根（有的 5 根）|4 (some have 5)'], ['定弦|Tuning', 'E1、A1、D2、G2（相差四度）|E1, A1, D2, G2 (fourths apart)'], ['音域|Range', '约 E1–G4|about E1–G4'], ['高度|Height', '约 180 cm|about 180 cm']],
    when: '十六至十七世纪|1500s–1600s', year: 1600, place: ['维也纳, 奥地利|Vienna, Austria', 48.21, 16.37],
    hist: '低音提琴的样子混合了小提琴家族和更早的维奥尔琴：肩膀向下斜，方便手够到高把位。古典乐团用它给大提琴“加底”，二十世纪它又成了爵士乐队走路般低音的心脏。|Its shape mixes the violin family with the older viols: sloping shoulders let the hand reach high notes. Orchestras used it to deepen the cello line, and in the 1900s its "walking" plucked notes became the heartbeat of jazz bands.',
    famous: ['《大象》，选自《动物狂欢节》（圣-桑）|The Elephant from The Carnival of the Animals (Saint-Saëns)', '第一交响曲第三乐章开头独奏（马勒）|Solo opening the third movement of Symphony No. 1 (Gustav Mahler)', '爵士乐里的“行走低音”|Walking bass lines in jazz'],
    facts: ['乐谱上写的音比实际发出的音高八度，不然加线太多看不清。|Its notes are written an octave higher than they sound, to avoid too many extra lines.', '它的弦相差四度，不像别的提琴相差五度，因为指距太大，手够不过来。|Its strings are tuned in fourths, not fifths like the others, because the stretches are so large.'],
    care: '搬动时抱住琴身，不要提琴颈。靠墙放很容易倒，请侧躺或放在琴架上。拉弓后擦掉松香粉。|Carry it by the body, not the neck. It falls easily from a wall: lay it on its side or use a stand. Wipe off rosin after bowing.',
    quiz: [
      ['低音提琴的声音为什么这么低？|Why does the double bass sound so low?', ['弦又长又重|Its strings are long and heavy', '它是金属做的|It is made of metal', '没有琴箱|It has no body'], 0, '长而重的弦振动得慢。|Long, heavy strings vibrate slowly.'],
      ['爵士乐里低音提琴最常怎么弹？|How is the bass usually played in jazz?', ['用锤子敲|With hammers', '用手指拨|Plucked with the fingers', '用嘴吹|Blown'], 1, '拨弦叫“pizzicato”，声音圆而有弹性。|Plucking, called pizzicato, gives a round, springy note.'],
      ['它的弦相差几度？|How far apart are its strings tuned?', ['五度|Fifths', '八度|Octaves', '四度|Fourths'], 2, 'E、A、D、G，每两根相差四度。|E, A, D, G: each a fourth above the last.']
    ],
    wiki: ['Double bass', '低音提琴'], media: 'double bass pizzicato',
    voice: { type: 'pluck', decay: 1.25, bright: 0.42, pos: 0.24, damp: 0.42, body: [[62, 2.5, 0.8], [105, 3, 1.0], [210, 3, 0.8], [520, 3, 0.5]], dry: 0.8, click: 0.12, clickF: 900, len: 2.2 },
    range: [28, 67], key: 2, scale: [0, 2, 3, 5, 7, 8, 10], maxPads: 16, padFrom: 28, base: 38, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '《雅克兄弟》小调版（民歌，马勒用过）|Frère Jacques in minor (folk tune, as used by Mahler)', bpm: 92, seq: 'D3 E3 F3 D3 D3 E3 F3 D3 F3 G3 A3:2 F3 G3 A3:2 A3:.75 A#3:.25 A3:.5 G3:.5 F3 D3 A3:.75 A#3:.25 A3:.5 G3:.5 F3 D3 D3 A2 D3:2 D3 A2 D3:2' },
    chain: ['手指拨弦|Finger plucks', '粗弦摆动|Heavy string swings', '大琴码、音柱|Bridge & post', '巨大琴箱|Huge body', '低音传开|Deep sound'],
    view: { cam: [-1.3, 2.4, 5.2], at: [0, 1.88, 0] },
    steps: [
      { c: '演奏者站在琴后，右手食指在指板末端拨弦，左手在琴颈上按弦。|The player stands behind it, plucks near the end of the fingerboard with the right hand and presses the neck with the left.', chain: 0 },
      { c: '最粗的 E 弦每秒只摆动约 41 次，眼睛都能看到它模糊的影子。|The thickest string, low E, swings only about 41 times a second: you can see the blur with your own eyes.', chain: 1, cam: [-0.9, 2.0, 2.9], at: [0, 1.75, 0.25] },
      { c: '大琴码把摆动压到面板上，音柱把它带到背板。|The big bridge presses the swinging into the top and the sound post takes it to the back.', chain: 2, xray: true, cam: [-2.0, 1.5, 3.0], at: [0, 1.2, 0.05] },
      { c: '琴箱里的空气很多，才能把这么低的声音“推”出来。|Only with this much air inside can such a low note be pushed out.', chain: 3, xray: true, cam: [2.3, 1.9, 4.2], at: [0, 1.45, 0] },
      { c: '低音从面板和 f 孔慢慢散开。试试高低不同的音。|The deep sound spreads from the top and f-holes. Try low and high notes.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat;
      K.stage({ paint: '#3f5061', floor: '#8a5a34', kind: 'wood' });
      var all = K.group([0, 0.3, 0.3]); all.scale.setScalar(0.198); all.rotation.set(-0.12, 0.1, 0);
      var ff = { pts: [[0.7, 5.9], [0.72, 6.12], [0.9, 6.22], [1.06, 6.0], [1.08, 5.5], [1.12, 4.9], [1.16, 4.3], [1.25, 3.85], [1.42, 3.66], [1.6, 3.76], [1.64, 4.0]], w: 0.085, r1: 0.13, r2: 0.17 };
      var f = fiddle(K, S, {
        all: all, k: 2.7, arcs: BARCS, f: ff, rib: 1.95, arch: 0.36, flat: true, bridgeY: 4.9, bridgeH: 1.5, bridgeW: 1.4, nutY: 15.2, nutZ: 1.7, fbEnd: 6.6, fbW: [0.5, 0.23], pegbox: 1.9, scroll: 0.52, tail: [0.4, 3.5], machine: true, heelIn: 0.75,
        top: ['#8a4a20', '#4d2009', '#b06a30'], back: ['#6d3214', '#341204', '#944c1e'], neck: '#80502a', sr: [0.06, 0.05, 0.042, 0.034], open: [28, 33, 38, 43], amp: 0.26, damp: 1.6, pizz: true
      });
      K.cyl(0.2, 0.26, 0.4, W.ebony(), [0, -0.2, 0], { p: all }); K.cyl(0.07, 0.07, 1.0, W.silver(), [0, -0.8, 0], { p: all }); K.ball(0.13, K.m.rubber(), [0, -1.3, 0], { p: all });
      /* tall stool behind, warm lamp glow on the wall like a small jazz stage */
      var sl = K.group([1.05, 0, -1.2]); K.cyl(0.42, 0.4, 0.1, W.felt('#8c2b2b'), [0, 1.75, 0], { p: sl }); K.cyl(0.43, 0.43, 0.05, W.brass(), [0, 1.68, 0], { p: sl });
      for (var i = 0; i < 4; i++) { var a = i * Math.PI / 2 + 0.6; K.rod([Math.cos(a) * 0.28, 1.68, Math.sin(a) * 0.28], [Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46], 0.035, W.ebony(), { p: sl }); } K.torus(0.38, 0.022, W.brass(), [0, 0.65, 0], { p: sl, rx: Math.PI / 2 });
      var lh = K.hand([0, 0, 0], { pose: 'curl', p: all, s: 3.4 }); lh.rotation.set(Math.PI / 2 - 0.15, 0, -0.15);
      var pl = { t: 9, x: 0, z: 0 }, rh = K.hand([0, 0, 0], { pose: 'point', p: all, s: 3.6 });
      rh.rotation.set(0, Math.PI, 0.35);
      rh.rotation.order = 'ZYX';
      var st = stopping(K, S, f.strings, [28, 33, 38, 43], lh, { rest: 0.05, off: [0, 0, 0.12], open: [0.3, 0, 0.35], then: function () { pl.t = 0; } });
      K.on(function () {
        pl.t += S.dt; var s = f.strings[st.cur], u = 0.22, x = lerp(s.B.x, s.A.x, u), y = lerp(s.B.y, s.A.y, u), z = lerp(s.B.z, s.A.z, u), w = Math.min(1, pl.t / 0.45), away = Math.sin(Math.PI * Math.min(1, w)) * 0.55;
        rh.position.set(x - 0.12 - away * 0.6, y, z + 0.08 + away);
      });
      K.air([[1.4, 1.5, 0], [0, 5, 0], [-0.4, 9.6, 0]], 1.9, { p: all, size: 0.11, n: 380 });
      K.sound([0, 4.6, 2], { p: all, move: [0, 0, 6], r0: 1.2, r1: 7, speed: 0.55, color: '#ffa64a' });
      K.hitBox(5.4, 3, 0.2, [0, 2, 1.1], { m: 38 }, { p: all });
      all.updateMatrixWorld(true); var L = function (x, y, z) { return all.localToWorld(new T.Vector3(x, y, z)).toArray(); };
      K.label('斜肩膀|Sloping shoulders', L(1.9, 9.8, 0.6), { to: 0 }); K.label('齿轮弦轴|Geared tuners', L(0.7, 16.4, 1)); K.label('拨弦的手|Plucking hand', L(-1.8, 7.3, 3), { to: 1 }); K.label('音柱|Sound post', L(0.5, 4.6, -0.6), { xray: true }); K.label('琴码|Bridge', L(0.8, 5, 2.4), { from: 1, to: 2 });
    }
  });

  /* ================= folk and court fiddles ================= */
  /* an old-style arched bow with a loose ribbon of horsehair; same layout as K.bow */
  function archBow(K, o) {
    return function (fl, L) {
      var W = K.mat, h = o.h || 0.32, st = o.stick || W.teak();
      K.tube([[-L / 2 - 0.12, 0.06, 0], [-L * 0.4, h * 0.55, 0], [-L * 0.12, h, 0], [L * 0.2, h * 0.92, 0], [L * 0.42, h * 0.5, 0], [L / 2, 0.0, 0]], o.r || 0.034, st, { p: fl, seg: 60 });
      K.box(L * 0.94, 0.022, 0.06, W.silk(o.hair || '#f3ecd9'), [0.02, 0.004, 0], { p: fl, r: 0 });
      K.rod([-L * 0.44, 0, 0], [-L * 0.44, h * 0.48, 0], 0.02, st, { p: fl }); K.ball(0.05, o.knob || W.ivory(), [-L / 2 - 0.13, 0.05, 0], { p: fl });
    };
  }
  /* bow that crosses flat-laid strings a fixed way up from the bridge */
  function flatBow(K, S, st, strings, arm, t, max, speed, tilt) {
    var p = strings[0].B.clone().lerp(strings[0].A, t); arm.g.position.copy(p);
    K.onHit(function () { arm.turn(); });
    K.on(function () {
      var s = strings[st.cur], e = S.force ? 1 : Math.min(1, S.dt * 10); p.copy(s.B).lerp(s.A, t); p.z += 0.012; arm.g.position.lerp(p, e);
      arm.g.rotation.y += ((st.cur - (strings.length - 1) / 2) * (tilt || 0.06) - arm.g.rotation.y) * e; arm.run(S, max, speed);
    });
  }

  H.item({
    id: 'matouqin', fam: 'bow', region: 'cn', e: '🐴', n: '马头琴|Morin khuur (horse-head fiddle)',
    what: '蒙古族的两弦琴，琴杆顶端雕着一个马头。声音宽厚、苍凉，能模仿马的嘶叫和奔跑。|The two-stringed fiddle of the Mongols, with a carved horse\'s head on top. Its broad, open sound can imitate a horse neighing and galloping.',
    how: '两根弦传统上各用一大束马尾毛做成，弓也是马尾。马尾毛擦过马尾弦，弦振动，经过琴码传到梯形琴箱的木面板（古时蒙皮），再由箱里的空气放大。手指不用把弦压到琴杆上，而是用指甲根或指尖从旁边顶住弦，让弦变短、音变高。|Each string was traditionally a thick bundle of horsehair, and so is the bow. Hair rubbing on hair makes the string vibrate; the bridge carries this to the wooden face (once skin) of the box-shaped body, whose air makes it louder. The fingers do not press the string to the neck: they push it from the side with nail or fingertip, making it shorter and higher.',
    nums: [['弦数|Strings', '2 束|2 bundles'], ['定弦|Tuning', '相差四度，常见 F 与降 B|a fourth apart, often F and B-flat'], ['这里可弹|Playable here', 'F3–G5|F3–G5'], ['高度|Height', '约 100–110 cm|about 100–110 cm']],
    when: '约八百年前或更早|about 800 years ago or earlier', year: 1200, place: ['内蒙古草原（锡林浩特）|Inner Mongolian grassland (Xilinhot)', 43.93, 116.08],
    hist: '草原上的拉弦琴历史很久，马头装饰的琴在近几百年流传开来。二十世纪音乐家把蒙皮琴箱改成木面板，声音更稳定。蒙古的马头琴传统音乐已列入联合国教科文组织的非物质文化遗产。|Bowed instruments have long been played on the steppe, and those with a horse\'s head spread over the last few centuries. In the 1900s makers replaced the skin face with wood for a steadier sound. UNESCO lists its traditional music as intangible heritage.',
    famous: ['《万马奔腾》（齐·宝力高）|Ten Thousand Galloping Horses (Qi Baolige)', '《嘎达梅林》（蒙古族民歌）|Gada Meiren (Mongolian folk song)', '为呼麦和长调民歌伴奏|Accompanying throat singing and long song'],
    facts: ['传说一个牧人失去了心爱的马，用它的骨、皮和尾毛做成了第一把马头琴。|A legend says a herder made the first one from the bones, skin and tail of the horse he had loved and lost.', '牧民会对着不肯喂奶的母骆驼拉琴，安抚它接受小骆驼。|Herders play it to calm a mother camel that refuses to feed her calf.'],
    care: '马尾弦怕潮湿，也要防虫。演奏后放松琴弦和弓，擦去松香。木箱不要靠近火炉。|Hair strings dislike damp and insects. Loosen strings and bow after playing, wipe off rosin and keep the box away from stoves.',
    quiz: [
      ['马头琴的弦传统上用什么做？|What were the strings traditionally made of?', ['马尾毛|Horsehair', '羊毛|Wool', '竹丝|Bamboo'], 0, '每根弦是一大束马尾毛。|Each string is a thick bundle of horsehair.'],
      ['琴杆顶上雕的是什么动物？|Which animal is carved on top?', ['龙|A dragon', '马|A horse', '鹰|An eagle'], 1, '所以叫“马头琴”。|That is how it got its name.'],
      ['手指怎样让音变高？|How do the fingers raise the note?', ['把弦拉松|By loosening the string', '敲琴箱|By tapping the box', '从旁边顶住弦|By pushing the string from the side'], 2, '顶住的地方到琴码之间才振动，弦就变短了。|Only the part from the finger to the bridge vibrates, so it is shorter.']
    ],
    wiki: ['Morin khuur', '马头琴'], media: 'morin khuur',
    voice: { type: 'sustain', tilt: 1.0, nh: 28, formants: [[260, 3, 1.4], [520, 4, 1.3], [1150, 5, 1.2], [1900, 4, 0.5]], roll: 2600, vib: [5, 26, 0.2], attack: 0.1, release: 0.16, noise: 0.035, noiseF: 1900, chiff: 0.07, scoop: [40, 0.1] },
    range: [53, 79], key: 10, scale: [0, 2, 4, 7, 9], maxPads: 13, base: 58, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '草原风格原创小段|Original phrase in steppe style', bpm: 84, seq: 'F4:2 G4:.5 F4:.5 D4 C4:.5 D4:.5 F4 A#3:2 C4:.5 D4:.5 F4:.5 G4:.5 A#4:2 G4:.5 F4:.5 D4 F4:.5 D4:.5 C4 A#3:.25 A#3:.25 F3:.5 A#3:.25 A#3:.25 F3:.5 A#3:.25 A#3:.25 F3:.5 A#3:2' },
    chain: ['拉弓顶弦|Bow & side-stop', '马尾弦振动|Hair strings', '琴码与面板|Bridge & face', '梯形琴箱|Box of air', '草原上回响|Out to the steppe'],
    view: { cam: [-0.8, 2.7, 5.5], at: [0.03, 2.02, 0] },
    steps: [
      { c: '演奏者坐着，把琴箱夹在两腿之间。右手从外面拉弓，左手从旁边顶弦。|The player sits with the box between the legs, bows from outside with the right hand and pushes the strings from the side with the left.', chain: 0 },
      { c: '弦是一大束马尾毛，不像金属弦那么光滑，所以声音带一点沙沙的“风声”。|The string is a thick bundle of hairs, less smooth than metal, so the sound has a breathy, windy edge.', chain: 1, cam: [-0.9, 2.0, 3.2], at: [0, 1.6, 0.2] },
      { c: '琴码把振动压进木面板；箱里也有音柱，把面板和背板连起来。|The bridge presses the vibration into the wooden face; a sound post inside joins face and back.', chain: 2, xray: true, cam: [-1.7, 1.5, 2.9], at: [0, 0.95, 0.05] },
      { c: '梯形琴箱里的空气一起共鸣，声音变得宽厚。|The air in the box resonates too and makes the tone broad.', chain: 3, xray: true, cam: [2.0, 1.6, 3.2], at: [0, 1.0, 0] },
      { c: '声音从面板和音孔传出去，像风吹过草原。点音符，看手指沿着弦移动。|Sound leaves through the face and sound holes, like wind over grass. Tap the notes and watch the hand move along the string.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m;
      K.stage({ paint: '#c9d9df', floor: '#94673f', kind: 'rug', rug: '#2f5d8c', trim: '#f0d68c' });
      /* folding lattice wall of a ger */
      var lat = W.lacquer('#b5552b', { roughness: 0.5 });
      for (var q = -7; q <= 7; q++) { K.rod([q * 0.62 - 1, 0, -2.9], [q * 0.62 + 1, 2.7, -2.9], 0.025, lat, { cast: false }); K.rod([q * 0.62 + 1, 0, -2.94], [q * 0.62 - 1, 2.7, -2.94], 0.025, lat, { cast: false }); }
      K.box(12, 0.13, 0.12, lat, [0, 2.75, -2.9]);
      var all = K.group([0, 0.2, 0.1]); all.rotation.set(-0.06, -0.5, 0);
      var dark = varnish(paint(256, 256, function (g, w, h) { grain(g, w, h, '#5d2414', '#2a0d06', '#8a4425', 60, 10, 0.5); }));
      /* the trapezoid box */
      var L = 1.2, wb = 0.6, wt = 0.44, D = 0.2, rows = [[wb, 0.02]]; for (var i = 1; i <= 12; i++) rows.push([lerp(wb, wt, i / 12) - 0.012 * Math.sin(Math.PI * i / 12), 0.02 + L * i / 12]);
      var face = paint(512, 512, function (g, w, h) {
        grain(g, w, h, '#d79a52', '#9c5f26', '#efc386', 120, 4, 0.5);
        g.fillStyle = 'rgba(110,45,10,.18)'; g.fillRect(0, 0, w, h);
        var at = function (u, v) { return [w / 2 + u * lerp(w / 2, w / 2 * wt / wb, v), h - v * h]; };
        var frame = function (d, col, lw) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); [[-1 + d, d], [1 - d, d], [1 - d, 1 - d], [-1 + d, 1 - d]].forEach(function (p, i) { var a = at(p[0], p[1]); if (i) g.lineTo(a[0], a[1]); else g.moveTo(a[0], a[1]); }); g.closePath(); g.stroke(); };
        frame(0.02, '#1f5a4a', 22); frame(0.055, '#e8c456', 4); frame(0.095, '#7c1f16', 3);
        /* small cloud flowers in the corners */
        [[-0.72, 0.17], [0.72, 0.17], [-0.7, 0.86], [0.7, 0.86]].forEach(function (c) { var a = at(c[0], c[1]); for (var i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#1f5a4a' : '#7c1f16'; g.beginPath(); g.arc(a[0] + Math.cos(i * Math.PI / 3) * 13, a[1] + Math.sin(i * Math.PI / 3) * 13, 7, 0, 7); g.fill(); } g.fillStyle = '#e8c456'; g.beginPath(); g.arc(a[0], a[1], 7, 0, 7); g.fill(); });
        /* sound holes: a pair of f shapes */
        [1, -1].forEach(function (s) { g.save(); g.translate(w / 2 + s * 118, h * 0.52); g.scale(s, 1); g.strokeStyle = g.fillStyle = '#120804'; g.lineWidth = 13; g.lineCap = 'round'; g.beginPath(); g.moveTo(-10, -58); g.bezierCurveTo(14, -92, 26, -40, 8, 0); g.bezierCurveTo(-8, 40, 0, 88, 26, 58); g.stroke(); g.beginPath(); g.arc(-12, -56, 11, 0, 7); g.arc(28, 56, 12, 0, 7); g.fill(); g.restore(); });
      });
      var box = K.group([0, 0.14, 0], { p: all });
      plate(K, rows, function (u) { return D + 0.02 * Math.cos(u * 1.57); }, varnish(face), { p: box, shell: true, cols: 12 }); plate(K, rows, function () { return -D; }, dark, { p: box, back: true, cols: 4 });
      ribs(K, rows, -D, D, dark, { p: box, shell: true });
      [D, -D].forEach(function (z) { K.tube([[-wb, 0.02, z], [wb, 0.02, z], [wt, 0.02 + L, z], [-wt, 0.02 + L, z], [-wb, 0.02, z]], 0.024, dark, { p: box, sharp: true, shell: z > 0 }); });
      K.cyl(0.05, 0.07, 0.16, dark, [0, 0.07, 0], { p: all });
      /* inside */
      var ins = K.group(null, { p: box }), yl = M.plastic('#f0b64a'); K.rod([0.12, 0.36, -D], [0.12, 0.36, D], 0.03, yl, { p: ins }); K.box(0.05, 0.85, 0.07, yl, [-0.12, 0.6, D - 0.04], { p: ins }); K.rod([0, 0.02, 0], [0, 1.18, 0], 0.035, yl, { p: ins }); K.onlyXray(ins);
      /* neck, two big pegs, carved head */
      var top0 = 0.16 + L;
      sweep(K, [[0, top0 - 0.05, 0.02], [0, 2.0, 0.02], [0, 2.78, 0.02], [0, 2.98, 0.0]], tab([[0, 0.085, 0.085, 0.1], [0.8, 0.065, 0.07, 0.08], [1, 0.085, 0.09, 0.09]]), dark, { p: all, pow: 2.6 });
      K.box(0.2, 0.42, 0.2, dark, [0, 2.86, 0], { p: all, r: 0.05 });
      [[1, 2.94], [-1, 2.78]].forEach(function (p) {
        K.rod([-p[0] * 0.12, p[1], 0], [p[0] * 0.3, p[1], 0], 0.034, dark, { p: all });
        K.lathe([[0, 0], [0.05, 0.01], [0.085, 0.1], [0.078, 0.24], [0.045, 0.31], [0.03, 0.34], [0, 0.345]], dark, [p[0] * 0.26, p[1], 0], { p: all, rz: -p[0] * Math.PI / 2, seg: 10 }); K.ball(0.026, W.ivory(), [p[0] * 0.61, p[1], 0], { p: all });
      });
      var hd = K.group([0, 3.04, 0], { p: all }), hm = varnish(paint(128, 128, function (g, w, h) { grain(g, w, h, '#7b3a1c', '#451b0b', '#a55a30', 40, 6, 0.4); })), mn = W.lacquer('#1e120c', { roughness: 0.5, clearcoat: 0.3 });
      sweep(K, [[0, 0, 0], [0, 0.18, -0.05], [0, 0.37, -0.03], [0, 0.5, 0.07]], tab([[0, 0.095, 0.1, 0.1], [0.5, 0.07, 0.11, 0.09], [1, 0.062, 0.1, 0.08]]), hm, { p: hd }); /* arched neck */
      sweep(K, [[0, 0.53, 0.0], [0, 0.5, 0.12], [0, 0.4, 0.27], [0, 0.3, 0.4], [0, 0.27, 0.44]], tab([[0, 0.04, 0.05, 0.05], [0.25, 0.082, 0.08, 0.12], [0.55, 0.064, 0.06, 0.085], [0.85, 0.056, 0.052, 0.06], [1, 0.03, 0.03, 0.035]]), hm, { p: hd, seg: 34 }); /* head and muzzle */
      [-1, 1].forEach(function (s) {
        sweep(K, [[s * 0.045, 0.55, 0.03], [s * 0.06, 0.64, 0.01], [s * 0.05, 0.71, 0.03]], tab([[0, 0.022, 0.016], [0.45, 0.03, 0.016], [1, 0.004, 0.004]]), hm, { p: hd, seg: 14 });
        K.ball(0.02, M.black(), [s * 0.074, 0.49, 0.16], { p: hd, s: [0.6, 1, 1.2] }); K.ball(0.011, M.black(), [s * 0.045, 0.315, 0.42], { p: hd }); K.torus(0.027, 0.005, hm, [s * 0.075, 0.49, 0.16], { p: hd, ry: Math.PI / 2 });
        K.tube([[s * 0.064, 0.335, 0.31], [s * 0.078, 0.42, 0.2], [s * 0.08, 0.47, 0.06], [s * 0.04, 0.56, 0.02]], 0.009, W.gold(), { p: hd });
      });
      K.torus(0.062, 0.01, W.gold(), [0, 0.355, 0.315], { p: hd, rx: 0.75 }); K.rod([-0.05, 0.3, 0.4], [0.05, 0.3, 0.4], 0.006, M.black(), { p: hd });
      for (i = 0; i < 9; i++) { var t = i / 8, my = 0.56 - t * 0.5, mz = -0.01 - Math.sin(t * 2.6) * 0.11; [-1, 1].forEach(function (s) { sweep(K, [[s * 0.01, my + 0.03, mz], [s * 0.05, my - 0.01, mz - 0.05], [s * (0.075 + 0.02 * rnd(i)), my - 0.13, mz - 0.035]], tab([[0, 0.02, 0.025], [0.5, 0.026, 0.024], [1, 0.004, 0.005]]), mn, { p: hd, seg: 10, sides: 8 }); }); }
      sweep(K, [[0, 0.6, 0.02], [0, 0.6, 0.1], [0, 0.53, 0.16]], tab([[0, 0.03, 0.02], [1, 0.006, 0.006]]), mn, { p: hd, seg: 10 }); /* forelock */
      /* bridges and hair strings */
      var BY = 0.62, zf = D + 0.02, zb = zf + 0.17, NY = 2.58, zn = 0.21;
      var br = K.body(K.mirror([[0, 0.05], [0.07, 0.05], [0.09, 0], [0.15, 0], [0.13, 0.1], [0.09, 0.17], [0, 0.17]]), 0.05, W.teak(), W.teak(), [0, BY, zf], { p: all, rx: Math.PI / 2 });
      K.body(K.mirror([[0, 0], [0.09, 0], [0.075, 0.12], [0, 0.12]]), 0.06, W.teak(), W.teak(), [0, NY, zn - 0.12], { p: all, rx: Math.PI / 2 });
      var hair = [W.nylon('#ded2b4'), W.nylon('#efe6cc')];
      var strings = [-0.052, 0.052].map(function (x, i) {
        var B = [x, BY, zb + 0.005], A = [x * 0.8, NY, zn + 0.005], r = i ? 0.0125 : 0.0165;
        K.rod(B, [x * 0.5, 0.2, zf], r, hair[i], { p: all, cast: false }); K.rod(A, [i ? 0.05 : -0.05, i ? 2.94 : 2.78, 0.11], r, hair[i], { p: all, cast: false });
        return K.string(A, B, r, hair[i], { p: all, amp: 0.06, damp: 3, sustain: true, phase: i * 2, ref: { m: i ? 58 : 53 }, hit: 0.05 });
      });
      K.box(0.16, 0.07, 0.06, dark, [0, 0.2, zf], { p: all });
      var lh = K.hand([0, 0, 0], { pose: 'curl', p: all, s: 0.95 }); lh.rotation.set(Math.PI / 2, 0, -0.15);
      var st = stopping(K, S, strings, [53, 58], lh, { bowed: true, rest: 0.06, off: [0.03, 0, 0.0], open: [0.1, 0, 0.05] });
      flatBow(K, S, st, strings, bowArm(K, all, { len: 2.5, s: 1, hand: 1, side: -1, under: true, make: archBow(K, { h: 0.2, stick: dark }) }), 0.24, 0.42, 0.9);
      K.on(function () { br.rotation.y = 0.06 * S.amp * Math.sin(S.vib); });
      K.air([[0.2, 0.3, 0], [0, 0.8, 0], [-0.1, 1.25, 0]], 0.36, { p: all, size: 0.08, n: 260 });
      K.sound([0, 0.75, 0.35], { p: all, move: [0, 0.1, 1.6], r0: 0.25, r1: 1.2 });
      K.hitBox(1.0, 1.1, 0.06, [0, 0.72, D - 0.05], { m: 58 }, { p: all });
      all.updateMatrixWorld(true); var LL = function (x, y, z) { return all.localToWorld(new T.Vector3(x, y, z)).toArray(); };
      K.label('雕刻的马头|Carved horse head', LL(0.1, 3.5, 0.3), { to: 0 }); K.label('马尾弦|Horsehair strings', LL(0.08, 2.0, 0.3), { from: 1, to: 1 }); K.label('琴码|Bridge', LL(0.16, BY, zb), { from: 1, to: 2 }); K.label('梯形琴箱|Trapezoid box', LL(0.45, 0.4, 0.2), { from: 3 }); K.label('音柱|Sound post', LL(0.12, 0.5, 0), { xray: true }); K.label('琴轴|Tuning peg', LL(0.55, 2.94, 0));
    }
  });

  H.item({
    id: 'rebab', fam: 'bow', region: 'sea', e: '👑', n: '马来列巴布琴|Malay rebab',
    what: '马来西亚吉兰丹的三弦拉弦琴，长颈、细脚，头上戴着华丽的“王冠”，像一个站着的小人。它带领玛咏舞剧的歌唱。|The three-stringed fiddle of Kelantan, Malaysia: a long neck, a slender foot and a splendid crown, like a little standing person. It leads the singing in the Mak Yong dance theatre.',
    how: '弓擦响弦，弦压在一个能移动的小琴码上，琴码站在绷紧的薄皮上，皮就像鼓面一样振动，带动木碗里的空气。皮上粘着一小团蜂蜡，叫“susu”，能压住刺耳的杂音；移动它，音色就会变。|The bow sounds the strings, which press on a small movable bridge. The bridge stands on a thin stretched skin that vibrates like a drum head and drives the air in the wooden bowl. A small lump of beeswax on the skin, called the "susu", calms harsh sounds; moving it changes the tone.',
    nums: [['弦数|Strings', '3 根（爪哇的是 2 根）|3 (Javanese ones have 2)'], ['大致定弦|Rough tuning', '约 C3、F3、♭B3，随歌手调整|about C3, F3, B-flat 3; adjusted to the singer'], ['音域|Range', '一个八度多一点|a little over one octave'], ['全长|Length', '约 100 cm|about 100 cm']],
    when: '几百年前随贸易传入|came with trade, centuries ago', year: 1500, place: ['哥打巴鲁, 吉兰丹, 马来西亚|Kota Bharu, Kelantan, Malaysia', 6.13, 102.24],
    hist: '“列巴布”这个名字来自阿拉伯世界，随着贸易和伊斯兰文化传到东南亚。在吉兰丹，它成为玛咏舞剧、主布特里治疗仪式和说唱故事的主要乐器。玛咏已列入联合国教科文组织的非物质文化遗产名录。|The name comes from the Arab world and travelled to Southeast Asia with trade and Islamic culture. In Kelantan it became the leading instrument of Mak Yong theatre, the Main Puteri healing ritual and storytelling. Mak Yong is on UNESCO\'s intangible heritage list.',
    famous: ['玛咏舞剧开场曲《Menghadap Rebab》（向列巴布致敬）|Menghadap Rebab, the opening of Mak Yong ("facing the rebab")', '主布特里治疗仪式音乐|Music for the Main Puteri healing ritual', '说唱故事 Tarik Selampit|Tarik Selampit storytelling'],
    facts: ['玛咏演出开始时，演员们会面向列巴布坐下行礼，表示尊敬。|A Mak Yong performance opens with the dancers seated facing the rebab in respect.', '它的各部分用身体命名：头、颈、耳朵（弦轴）和脚。|Its parts are named like a body: head, neck, ears (the pegs) and foot.'],
    care: '皮面又薄又怕潮，雨季要放在干燥通风的地方。不拉时把琴码放松或取下，免得压坏皮。|The thin skin dislikes damp: keep it dry and airy in the rainy season. Take the bridge down when not playing so it does not dent the skin.',
    quiz: [
      ['吉兰丹的列巴布有几根弦？|How many strings has the Kelantan rebab?', ['三根|Three', '一根|One', '十二根|Twelve'], 0, '爪哇甘美兰里的列巴布是两根弦。|The rebab of the Javanese gamelan has two.'],
      ['琴身正面蒙的是什么？|What covers the front of the body?', ['玻璃|Glass', '薄薄的动物皮|Thin animal skin', '铁皮|Sheet iron'], 1, '传统上用水牛的肠膜或膀胱膜。|Traditionally buffalo intestine or bladder.'],
      ['皮上那一小团蜂蜡做什么用？|What does the lump of beeswax do?', ['装饰|Decoration only', '粘住琴码|Glues the bridge', '减少杂音|Calms harsh sounds'], 2, '它像一个小小的消音器。|It works like a tiny damper.']
    ],
    wiki: ['Rebab', '拉巴布琴'], media: 'rebab Malaysia Kelantan',
    voice: { type: 'sustain', tilt: 0.95, nh: 26, formants: [[330, 4, 1.8], [760, 5, 1.8], [1500, 5, 1.5], [2600, 4, 0.8]], roll: 3200, vib: [5.2, 34, 0.15], attack: 0.08, release: 0.12, noise: 0.03, noiseF: 2400, chiff: 0.06, scoop: [70, 0.12] },
    range: [48, 67], key: 5, scale: [0, 2, 4, 5, 7, 9, 10], maxPads: 12, base: 58, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '吉兰丹风格原创小段|Original phrase in Kelantan style', bpm: 80, seq: 'A#3:2 C4:.5 A#3:.5 A3 A#3:.5 C4:.5 D4:2 D#4:.5 D4:.5 C4:.5 A#3:.5 C4:2 A3:.5 A#3:.5 G3 F3:2 G3:.5 A3:.5 A#3:.5 C4:.5 A#3:.5 A3:.5 G3 F3:3' },
    chain: ['拉弓按弦|Bow & finger', '三根弦振动|Three strings', '小琴码压皮|Bridge on skin', '木碗里的空气|Air in the bowl', '带领歌声|Leads the singer'],
    view: { cam: [-0.7, 2.4, 5.4], at: [0, 1.95, 0] },
    steps: [
      { c: '琴用细长的脚立在席子上，像大提琴那样竖着拉。它没有指板，手指只轻轻碰弦。|It stands on its slender foot on a mat and is bowed upright like a cello. There is no fingerboard: the fingers only touch the strings.', chain: 0 },
      { c: '三根金属弦轮流被弓擦响。装饰音很多，像歌手在转音。|The bow sounds the three metal strings in turn, with many ornaments, like a singer decorating a melody.', chain: 1, cam: [-0.6, 1.8, 3.1], at: [0, 1.4, 0.15] },
      { c: '小琴码把振动压到薄皮上，皮一鼓一陷。旁边的蜂蜡团让声音不刺耳。|The little bridge presses on the thin skin, which moves in and out. The lump of beeswax beside it keeps the tone from being harsh.', chain: 2, xray: true, cam: [-1.3, 1.3, 2.3], at: [0, 0.95, 0.1] },
      { c: '皮后面是挖空的木碗，里面的空气一起振动，声音变响。|Behind the skin is a hollow wooden bowl; the air inside vibrates and makes it louder.', chain: 3, xray: true, cam: [2.2, 1.5, 2.2], at: [0, 0.95, 0] },
      { c: '声音跟着歌手走。手指往下移，弦变短，音变高——试一试。|The sound follows the singer. Fingers lower down make the string shorter and the note higher: try it.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m;
      K.stage({ paint: '#e9dcc0', floor: '#8c5c38', kind: 'wood' });
      /* woven pandanus mat */
      var mat = paint(512, 512, function (g, w, h) { for (var y = 0; y < 32; y++) for (var x = 0; x < 32; x++) { var c = (x + y) % 2, r = Math.abs((x % 16) - 8) + Math.abs((y % 16) - 8); g.fillStyle = r === 5 || r === 6 ? (c ? '#a93a2c' : '#c65a3e') : r === 2 ? (c ? '#2f6b4f' : '#3f8262') : c ? '#d9bd84' : '#c9a96c'; g.fillRect(x * 16, y * 16, 16, 16); g.fillStyle = 'rgba(60,30,0,.13)'; if (c) g.fillRect(x * 16, y * 16, 16, 2); else g.fillRect(x * 16, y * 16, 2, 16); } });
      K.box(4.6, 0.02, 3, new T.MeshStandardMaterial({ map: mat, roughness: 0.9 }), [0, 0.01, 0.1], { r: 0 });
      var all = K.group([0, 0.03, 0.15]); all.rotation.set(-0.05, -0.22, 0.02);
      var red = W.lacquer('#7d1712'), gold = W.gold(), jack = varnish(paint(256, 256, function (g, w, h) { grain(g, w, h, '#b9752f', '#7a4212', '#dda458', 70, 10, 0.5); }));
      /* foot, turned like a chair leg */
      K.lathe([[0.03, 0], [0.05, 0.02], [0.045, 0.12], [0.075, 0.18], [0.045, 0.23], [0.06, 0.36], [0.1, 0.42], [0.07, 0.46], [0.09, 0.5]], red, [0, 0, 0], { p: all, seg: 28 });
      [0.18, 0.42].forEach(function (y) { K.torus(y > 0.3 ? 0.1 : 0.075, 0.012, gold, [0, y, 0], { p: all, rx: Math.PI / 2 }); });
      /* rounded heart-shaped bowl, wider at the shoulders */
      var rows = halfOutline([[[0, 0.46], [0.2, 0.49], [0.4, 0.62], [0.55, 0.86], [0.61, 1.1], [0.57, 1.32], [0.42, 1.47], [0.2, 1.53], [0, 1.54]]], 34);
      var bowl = function (u, y) { var t = (y - 1.02) / 0.56, e = Math.sqrt(Math.max(0, 1 - t * t)); return 0.02 - 0.44 * Math.pow(Math.max(0, 1 - u * u), 0.55) * Math.pow(e, 0.8); };
      plate(K, rows, bowl, jack, { p: all, back: true, shell: true });
      ribs(K, rows, 0.015, 0.09, jack, { p: all, shell: true });
      /* the skin, with its cloth trim */
      var skinT = paint(256, 256, function (g, w, h) { g.fillStyle = '#e7d3a6'; g.fillRect(0, 0, w, h); for (var i = 0; i < 200; i++) { var x = rnd(i) * w, y = rnd(i + 1) * h, r = 6 + rnd(i + 2) * 30, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, i % 2 ? 'rgba(170,120,60,.12)' : 'rgba(255,246,220,.16)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } });
      var sk = plate(K, inset(rows, 0.02), function (u, y) { return 0.095; }, new T.MeshStandardMaterial({ map: skinT, roughness: 0.5, side: T.DoubleSide }), { p: all });
      var sp = sk.geometry.attributes.position, s0 = sp.array.slice(), moved = false;
      K.on(function (S) { var a = S.amp * 0.035 * (S.slow ? 1.8 : 1); if (!a && !moved) return; moved = !!a; for (var i = 0; i < sp.count; i++) { var x = s0[i * 3], y = s0[i * 3 + 1] - 1.0, r = 1 - (x * x / 0.33 + y * y / 0.27); sp.array[i * 3 + 2] = s0[i * 3 + 2] + (r > 0 ? r * a * Math.sin(S.vib) : 0); } sp.needsUpdate = true; });
      var edge = rows.concat(rows.slice().reverse().map(function (r) { return [-r[0], r[1]]; })).filter(function (p, i) { return i % 3 === 0; }).map(function (p) { return [p[0], p[1], 0.09]; }); edge.push(edge[0]);
      K.tube(edge, 0.03, W.felt('#a3201c'), { p: all, seg: 120 }); K.tube(edge.map(function (p) { return [p[0] * 0.945, 1.02 + (p[1] - 1.02) * 0.945, 0.105]; }), 0.011, gold, { p: all, seg: 120 });
      /* slender neck with turned rings */
      K.lathe([[0.1, 1.5], [0.075, 1.56], [0.09, 1.6], [0.058, 1.66], [0.052, 2.1], [0.05, 2.45], [0.075, 2.5], [0.055, 2.54], [0.085, 2.6], [0.085, 2.98], [0.06, 3.03], [0.1, 3.08], [0.06, 3.12]], red, [0, 0, 0], { p: all, seg: 28 });
      [1.6, 2.5, 3.08].forEach(function (y) { K.torus(y > 3 ? 0.1 : y > 2 ? 0.075 : 0.09, 0.013, gold, [0, y, 0], { p: all, rx: Math.PI / 2 }); });
      /* long pegs, the "ears" */
      [[1, 2.9], [-1, 2.8], [1, 2.68]].forEach(function (p) { K.rod([-p[0] * 0.12, p[1], 0], [p[0] * 0.3, p[1], 0], 0.026, jack, { p: all }); K.lathe([[0.026, 0], [0.05, 0.03], [0.03, 0.07], [0.062, 0.17], [0.05, 0.3], [0.02, 0.36], [0.03, 0.39], [0, 0.42]], jack, [p[0] * 0.24, p[1], 0], { p: all, rz: -p[0] * Math.PI / 2, seg: 16 }); });
      /* the crown (kecopong): a carved, painted leaf-shaped headdress */
      var cr = halfOutline([[[0.09, 3.1], [0.3, 3.16], [0.4, 3.27]], [[0.4, 3.27], [0.31, 3.3], [0.27, 3.38], [0.33, 3.46]], [[0.33, 3.46], [0.24, 3.49], [0.19, 3.57], [0.22, 3.64]], [[0.22, 3.64], [0.14, 3.68], [0.08, 3.78], [0, 3.93]]], 10);
      var ct = paint(256, 256, function (g, w, h) {
        g.fillStyle = '#8f1a14'; g.fillRect(0, 0, w, h);
        for (var r = 0; r < 5; r++) for (var c = -4; c <= 4; c++) { var x = w / 2 + c * 30 + (r % 2) * 15, y = h - 26 - r * 46; g.fillStyle = r % 2 ? '#1e6b4a' : '#e6b53c'; g.beginPath(); g.moveTo(x - 13, y + 18); g.quadraticCurveTo(x - 10, y - 8, x, y - 22); g.quadraticCurveTo(x + 10, y - 8, x + 13, y + 18); g.fill(); g.fillStyle = '#f7e2a0'; g.beginPath(); g.ellipse(x, y + 4, 4, 9, 0, 0, 7); g.fill(); }
      });
      var cm = W.gold({ map: ct, metalness: 0.25, roughness: 0.3, side: T.DoubleSide, color: '#ffffff' });
      plate(K, cr, function (u) { return 0.05 + 0.045 * (1 - u * u); }, cm, { p: all, cols: 10 }); plate(K, cr, function (u) { return -0.02 - 0.045 * (1 - u * u); }, cm, { p: all, back: true, cols: 10 }); ribs(K, cr, -0.02, 0.05, gold, { p: all });
      [1, -1].forEach(function (s) { K.tube(cr.map(function (p) { return [p[0] * s, p[1], 0.055]; }), 0.014, gold, { p: all, sharp: true, seg: 90 }); }); K.ball(0.03, gold, [0, 3.95, 0.015], { p: all });
      K.ball(0.05, W.lacquer('#1e6b4a'), [0, 3.33, 0.1], { p: all, s: [1, 1.4, 0.5] });
      /* bridge, beeswax, strings */
      var BY = 0.98, zb = 0.23, NY = 2.42, zn = 0.13;
      var br = K.body(K.mirror([[0, 0.04], [0.09, 0.04], [0.11, 0], [0.15, 0], [0.13, 0.08], [0.1, 0.13], [0, 0.135]]), 0.035, jack, jack, [0, BY, 0.095], { p: all, rx: Math.PI / 2 });
      K.ball(0.055, M.plastic('#3a2412', { roughness: 0.5 }), [-0.27, 1.22, 0.1], { p: all, s: [1, 1, 0.6] }); K.ball(0.02, gold, [-0.27, 1.22, 0.135], { p: all });
      K.torus(0.068, 0.014, W.felt('#e6b53c'), [0, NY, 0.02], { p: all, rx: Math.PI / 2 }); K.box(0.13, 0.03, 0.09, jack, [0, NY, 0.085], { p: all });
      var opens = [48, 53, 58], cop = W.bronzeString(), pegs = [[0, 2.68], [0, 2.8], [0, 2.9]];
      var strings = [-0.07, 0, 0.07].map(function (x, i) {
        var B = [x, BY, zb + (i === 1 ? 0.006 : 0)], A = [x * 0.55, NY, zn], r = 0.0105 - i * 0.0018;
        K.rod(B, [x * 0.3, 0.52, 0.12], r, cop, { p: all, cast: false }); K.rod(A, [x * 0.5, pegs[i][1], 0.075], r, cop, { p: all, cast: false });
        return K.string(A, B, r, cop, { p: all, amp: 0.05, damp: 3, sustain: true, phase: i * 2, ref: { m: opens[i] }, hit: 0.035 });
      });
      var lh = K.hand([0, 0, 0], { pose: 'curl', p: all, s: 0.92 }); lh.rotation.set(Math.PI / 2, 0, -0.1);
      var st = stopping(K, S, strings, opens, lh, { bowed: true, rest: 0.06, off: [0, 0, 0.03], open: [0.1, 0, 0.06] });
      flatBow(K, S, st, strings, bowArm(K, all, { len: 2.5, s: 1, hand: 0.98, side: -1, under: true, make: archBow(K, { h: 0.3, stick: red, hair: '#e9dcb8' }) }), 0.36, 0.42, 0.95, 0.12);
      K.on(function () { br.rotation.y = 0.07 * S.amp * Math.sin(S.vib); });
      K.air([[0, 0.65, -0.08], [0.02, 1.0, -0.14], [0, 1.4, -0.08]], 0.34, { p: all, size: 0.08, n: 220 });
      K.sound([0, 1.0, 0.25], { p: all, move: [0, 0.1, 1.6], r0: 0.25, r1: 1.15 });
      K.hitBox(1, 0.9, 0.04, [0, 1.0, 0.06], { m: 58 }, { p: all });
      all.updateMatrixWorld(true); var L = function (x, y, z) { return all.localToWorld(new T.Vector3(x, y, z)).toArray(); };
      K.label('王冠 Kecopong|Crown (kecopong)', L(0.2, 3.6, 0.1), { to: 0 }); K.label('弦轴“耳朵”|Pegs, the "ears"', L(0.6, 2.9, 0)); K.label('蜂蜡 Susu|Beeswax (susu)', L(-0.27, 1.22, 0.15), { from: 1, to: 2 }); K.label('薄皮面|Thin skin', L(0.35, 0.95, 0.1), { from: 2 }); K.label('脚 Kaki|Foot (kaki)', L(0.05, 0.25, 0.05), { to: 0 }); K.label('木碗|Wooden bowl', L(0.1, 1.0, -0.35), { xray: true, from: 3 });
    }
  });

  H.item({
    id: 'sarangi', fam: 'bow', region: 'in', e: '🎻', n: '萨朗吉琴|Sarangi',
    what: '用一整块木头挖成的印度拉弦琴：三根粗肠弦由弓来拉，下面藏着三十多根细钢弦，会自己跟着“回响”。|An Indian fiddle carved from one block of wood. The bow plays three thick gut strings, while more than thirty thin steel strings underneath ring by themselves in sympathy.',
    how: '弓拉响主弦，象牙色的琴码把振动压进肚子上的羊皮。每根细钢弦都调到一个音阶音：主弦发出同样的音，那根细弦就被带动，自己响起来，这叫“共鸣”。所以每个音后面都拖着一片闪光的余音。左手用指甲根部顶住弦的侧面，可以滑出歌声一样的转音。|The bow sounds a main string and the bridge presses its shaking into the goatskin belly. Each thin steel string is tuned to one note of the scale: when a main string makes that note, the matching thin string starts to ring too. This is sympathetic resonance, and it leaves a shimmering trail behind each note. The left hand pushes the strings sideways with the base of the nails and slides like a singer.',
    nums: [['主弦|Main strings', '3 根肠弦|3, of gut'], ['共鸣弦|Sympathetic strings', '约 35–37 根|about 35–37'], ['音域|Range', '约三个八度|about 3 octaves'], ['高度|Height', '约 65 cm|about 65 cm']],
    when: '约十七世纪起常见|common from about the 1600s', year: 1650, place: ['拉贾斯坦（焦特布尔）, 印度|Jodhpur, Rajasthan, India', 26.24, 73.02],
    hist: '萨朗吉起初是印度北部民间歌手的伴奏琴，后来进入宫廷，为古典声乐伴奏。二十世纪手风琴（印度小风琴）比较好学，抢走了它不少工作；拉姆·纳拉扬等大师则把它变成了独奏乐器。|The sarangi began with folk singers of northern India and later accompanied classical singing at court. In the 1900s the easier harmonium took over much of its work, but masters such as Ram Narayan made it a solo instrument for the concert hall.',
    famous: ['拉姆·纳拉扬的拉格独奏|Solo ragas by Ram Narayan', '为“卡雅尔”古典声乐伴奏|Accompanying khyal classical singing', '拉贾斯坦民歌伴奏|Accompanying Rajasthani folk songs'],
    facts: ['常有人把它的名字解释成“一百种颜色”，因为它的音色变化太多了，不过来源并不确定。|Its name is often explained as "a hundred colours", for its many shades of tone, though the true origin is uncertain.', '演奏者不用指尖，而是用指甲根部的皮肤碰弦，老乐手的指甲上会有沟痕。|Players touch the strings with the skin at the base of the nails, not the fingertips, and get grooves there over the years.'],
    care: '羊皮和肠弦都怕潮气。用布盖好，放在干燥的地方；三十多根弦要常常重新调音。|Goatskin and gut both dislike damp. Keep it covered and dry, and retune its many strings often.',
    quiz: [
      ['细钢弦是怎么响起来的？|How do the thin steel strings sound?', ['被主弦的振动带动|Shaken by the main strings', '用电|By electricity', '用锤子敲|By little hammers'], 0, '音高一样的弦会互相带动，这叫共鸣。|Strings tuned to the same note set each other ringing: that is resonance.'],
      ['琴身是怎么做的？|How is the body made?', ['用铁皮卷成|Rolled from sheet iron', '一整块木头挖空|Carved from one block of wood', '用竹条编|Woven from bamboo'], 1, '里面挖空，下半部分蒙上羊皮。|It is hollowed out and the lower part is covered with goatskin.'],
      ['它最常为什么伴奏？|What did it mostly accompany?', ['足球比赛|Football matches', '军队行进|Marching soldiers', '歌唱|Singing'], 2, '它能跟着歌手滑音，声音很像人。|It can slide along with the singer and sounds very human.']
    ],
    wiki: ['Sarangi', '萨朗吉'], media: 'sarangi Indian instrument',
    voice: { type: 'sustain', tilt: 0.92, nh: 28, formants: [[420, 4, 1.7], [900, 5, 1.9], [1650, 5, 1.6], [2900, 4, 1.2]], roll: 4200, vib: [5.4, 26, 0.18], attack: 0.09, release: 0.22, noise: 0.018, noiseF: 3000, chiff: 0.04, scoop: [90, 0.14], mix: [{ v: { type: 'pluck', decay: 4, bright: 0.7, pos: 0.12, damp: 0.1, course: 5 }, ratio: 1, g: 0.16, at: 0.05 }] },
    range: [48, 84], key: 0, scale: [0, 2, 4, 6, 7, 9, 11], maxPads: 15, padFrom: 53, base: 60, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '拉格风格原创小段（带升 F 的音阶）|Original phrase in raga style (scale with F sharp)', bpm: 72, seq: 'B3:.5 D4:.5 E4:2 F#4:.5 E4:.5 D4 B3:.5 D4:.5 C4:2 B3:.5 D4:.5 E4:.5 F#4:.5 G4:2 F#4:.5 A4:.5 G4:.5 F#4:.5 E4 F#4:.5 E4:.5 D4 B3:.5 D4:.5 C4:3' },
    chain: ['拉弓、指甲顶弦|Bow & nail-stop', '主弦振动|Main strings', '共鸣弦跟着响|Sympathetic strings', '琴码与羊皮|Bridge & skin', '闪光的余音|Shimmering sound'],
    view: { cam: [-0.9, 2.3, 5.2], at: [0.02, 1.83, 0] },
    steps: [
      { c: '演奏者盘腿坐在地上，琴靠着肩竖起来。右手掌心向上握弓，左手用指甲根顶弦。|The player sits cross-legged with it upright against the shoulder, holds the bow palm-up and stops the strings with the base of the nails.', chain: 0 },
      { c: '三根粗肠弦由弓拉响，摆动的那一根就是现在发声的弦。|The bow plays the three thick gut strings; the one that swings is the one you hear.', chain: 1, cam: [-0.8, 1.75, 3.0], at: [0, 1.4, 0.2] },
      { c: '看下面的细钢弦：没有人碰它们，却跟着振动。音高相同的弦被“叫醒”了。|Look at the thin steel strings below: nobody touches them, yet they tremble. Strings tuned to the same note have been woken up.', chain: 2, xray: true, cam: [1.5, 1.8, 2.7], at: [0.05, 1.35, 0.1] },
      { c: '高琴码把所有弦的振动压到羊皮上，挖空的木腔把声音放大。|The tall bridge presses all this into the goatskin, and the hollow wooden chamber makes it louder.', chain: 3, xray: true, cam: [-1.6, 1.2, 2.5], at: [0, 0.85, 0.05] },
      { c: '每个音都拖着一片闪光的回声。慢慢点几个音，听它们混在一起。|Each note leaves a shimmering trail. Tap a few notes slowly and hear them blend.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m;
      K.stage({ paint: '#ecd3b4', floor: '#a1693d', kind: 'rug', rug: '#8c2f4a', trim: '#f2c46d' });
      /* round bolster cushion on the floor */
      K.cyl(0.32, 0.32, 1.9, W.felt('#c9762b'), [0.2, 0.32, -1.25], { rz: Math.PI / 2 }); [-0.76, 1.16].forEach(function (x) { K.torus(0.3, 0.03, W.gold(), [x, 0.32, -1.25], { ry: Math.PI / 2 }); });
      var all = K.group([0, 0.05, 0.1]); all.rotation.set(-0.06, -0.3, 0);
      var tun = function (w, h, extra) { return paint(w, h, function (g) { grain(g, w, h, '#7a3d1c', '#3d1808', '#a5602f', 110, 12, 0.55); if (extra) extra(g, w, h); }); };
      var side = varnish(tun(256, 256)), D = 0.27;
      /* one solid block, waisted for the bow; rows = [half width, y] */
      var rows = [[0, 0]].concat(halfOutline([[[0.4, 0.001], [0.47, 0.05], [0.49, 0.3], [0.46, 0.62], [0.37, 0.92], [0.355, 1.08], [0.4, 1.28], [0.47, 1.44], [0.485, 1.6], [0.47, 2.3], [0.46, 2.6], [0.45, 2.9], [0.4, 3.12]], [[0.4, 3.12], [0.3, 3.26], [0.16, 3.34], [0, 3.37]]], 40));
      var Ht = 3.37, wm = 0.49;
      var ft = tun(256, 1024, function (g, w, h) {
        var X = function (x) { return w / 2 + x / wm * w / 2; }, Y = function (y) { return h - y / Ht * h; };
        /* bone inlay lines and rosettes */
        g.strokeStyle = '#f1e4c4'; g.lineWidth = 3;
        [1, -1].forEach(function (s) { g.beginPath(); rows.forEach(function (r, i) { if (r[1] < 1.5) return; g.lineTo(X((r[0] - 0.035) * s), Y(Math.min(r[1], 3.32))); }); g.stroke(); });
        [1.52, 2.06, 2.62].forEach(function (y) { g.fillStyle = '#f1e4c4'; for (var i = -7; i <= 7; i++) { g.beginPath(); g.arc(X(i * 0.056), Y(y), 3.4, 0, 7); g.fill(); } });
        [-0.33, 0.33].forEach(function (x) { for (var k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#2f7a6d' : '#f1e4c4'; g.beginPath(); g.ellipse(X(x) + Math.cos(k * 1.047) * 9, Y(1.8) + Math.sin(k * 1.047) * 9, 6, 6, 0, 0, 7); g.fill(); } });
        /* arched niches in the head */
        g.fillStyle = '#150904'; [-0.17, 0.17].forEach(function (x) { g.beginPath(); g.moveTo(X(x - 0.1), Y(2.72)); g.lineTo(X(x - 0.1), Y(2.98)); g.quadraticCurveTo(X(x - 0.08), Y(3.09), X(x), Y(3.14)); g.quadraticCurveTo(X(x + 0.08), Y(3.09), X(x + 0.1), Y(2.98)); g.lineTo(X(x + 0.1), Y(2.72)); g.fill(); });
      });
      plate(K, rows, function (u) { return D + 0.012 * (1 - u * u); }, varnish(ft), { p: all, shell: true, cols: 12 }); plate(K, rows, function (u) { return -D + 0.05 * u * u; }, side, { p: all, back: true, cols: 10 });
      ribs(K, rows, function () { return -D + 0.05; }, D, side, { p: all, shell: true });
      /* goatskin belly, laced over the waist, with a leather strap that carries the bridge */
      var sr = rows.filter(function (r) { return r[1] < 1.4; }), last = sr[sr.length - 1]; sr = inset(sr, -0.012).concat([[last[0], 1.42]]); sr[0] = [0.05, -0.004];
      var skm = new T.MeshStandardMaterial({ map: paint(256, 256, function (g, w, h) { g.fillStyle = '#ecdcb4'; g.fillRect(0, 0, w, h); for (var i = 0; i < 160; i++) { var x = rnd(i) * w, y = rnd(i + 1) * h, r = 8 + rnd(i + 2) * 30, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, i % 2 ? 'rgba(160,110,55,.14)' : 'rgba(255,250,232,.18)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } }), roughness: 0.55, side: T.DoubleSide });
      var sk = plate(K, sr, function () { return D + 0.026; }, skm, { p: all, cols: 22 }); ribs(K, sr, 0.03, D + 0.026, skm, { p: all, shell: true });
      var sp = sk.geometry.attributes.position, s0 = sp.array.slice(), moved = false;
      K.on(function (S) { var a = S.amp * 0.03 * (S.slow ? 1.8 : 1); if (!a && !moved) return; moved = !!a; for (var i = 0; i < sp.count; i++) { var x = s0[i * 3], y = s0[i * 3 + 1] - 0.62, r = 1 - (x * x / 0.15 + y * y / 0.32); sp.array[i * 3 + 2] = s0[i * 3 + 2] + (r > 0 ? r * a * Math.sin(S.vib) : 0); } sp.needsUpdate = true; });
      for (var i = 0; i < 12; i++) [1, -1].forEach(function (s) { K.ball(0.014, W.brass(), [s * lerp(0.05, 0.36, i / 11), 1.385, D + 0.03], { p: all }); });
      K.box(0.86, 0.12, 0.012, W.felt('#6b2a1c'), [0, 0.6, D + 0.034], { p: all, r: 0 });
      /* tall bone bridge shaped like a little elephant, and the tail block */
      var BY = 0.6, zb = D + 0.34, NY = 2.66, zn = D + 0.14, bone = W.ivory();
      var br = K.body(K.mirror([[0, 0.09], [0.1, 0.09], [0.12, 0], [0.22, 0], [0.21, 0.09], [0.16, 0.16], [0.17, 0.22], [0.14, 0.31], [0, 0.31]]), 0.05, bone, bone, [0, BY, D + 0.035], { p: all, rx: Math.PI / 2, holes: [[-0.06, 0.18, 0.02], [0.06, 0.18, 0.02], [0, 0.18, 0.02]] });
      K.box(0.3, 0.07, 0.09, side, [0, 0.03, D + 0.05], { p: all }); K.box(0.4, 0.035, 0.13, bone, [0, NY, D + 0.075], { p: all });
      /* pegs: rows of small ones along the right side, big ones on the head */
      var peg = function (x, y, z, d, s) { K.rod([x - d * 0.1, y, z], [x + d * 0.12 * s, y, z], 0.012 * s, side, { p: all, cast: false }); K.ball(0.034 * s, side, [x + d * (0.12 * s + 0.045 * s), y, z], { p: all, s: [1.5, 1, 0.55], cast: s > 1 }); };
      for (i = 0; i < 26; i++) peg(0.475, 1.56 + (i % 13) * 0.083, i < 13 ? 0.13 : -0.05, 1, 1);
      for (i = 0; i < 6; i++) peg(-0.24 + (i % 3) * 0.24, 2.76 + (i > 2 ? 0.2 : 0), D + 0.02, 1, 0.8);
      [[1, 2.82], [-1, 2.95], [-1, 2.75], [1, 3.02]].forEach(function (p) { peg(0.43 * p[0], p[1], 0.02, p[0], 2.1); });
      /* thin steel sympathetic strings: fanned out under the main ones */
      var steel = W.steelString(), sym = [];
      for (i = 0; i < 15; i++) {
        var x = lerp(-0.16, 0.16, i / 14), B = [x * 0.85, BY, D + 0.2], A = [lerp(-0.3, 0.42, i / 14), 2.6 - i * 0.068, D + 0.025];
        if (i % 3 === 1) sym.push(K.string(A, B, 0.0042, steel, { p: all, amp: 0.022, damp: 1.0, phase: i, glow: '#4aa3e0' })); else K.rod(A, B, 0.0036, steel, { p: all, cast: false });
        K.rod(B, [x * 0.8, 0.05, D + 0.06], 0.0036, steel, { p: all, cast: false }); K.ball(0.012, bone, A, { p: all, cast: false });
      }
      /* three thick gut strings */
      var opens = [48, 55, 60], gut = W.nylon('#efd9a4');
      var strings = [-0.1, 0, 0.1].map(function (x, i) {
        var B = [x, BY, zb + 0.008], A = [x * 0.95, NY, zn], r = 0.0165 - i * 0.003;
        K.rod(B, [x * 0.8, 0.05, D + 0.1], r, gut, { p: all, cast: false }); K.rod(A, [x * 2.2, 2.95, D + 0.02], r, gut, { p: all, cast: false });
        return K.string(A, B, r, gut, { p: all, amp: 0.055, damp: 3, sustain: true, phase: i * 2, ref: { m: opens[i] }, hit: 0.05 });
      });
      K.onHit(function (pad) { var m = pad.m != null ? pad.m : 60; sym.forEach(function (s, i) { s.pluck([1, 0.45, 0.75, 0.35, 0.6][(i + m) % 5]); }); });
      /* hollow chamber behind the neck (X-ray) */
      var ins = K.group(null, { p: all }), yl = M.plastic('#f0b64a'); K.box(0.6, 0.04, 0.42, yl, [0, 1.47, 0], { p: ins }); K.box(0.07, 0.03, 0.4, yl, [0, 0.62, 0.02], { p: ins }); K.onlyXray(ins);
      var lh = K.hand([0, 0, 0], { pose: 'curl', p: all, s: 0.98 }); lh.rotation.set(Math.PI / 2, 0, -0.1);
      var st = stopping(K, S, strings, opens, lh, { bowed: true, rest: 0.05, off: [0.03, 0, 0.0], open: [0.1, 0, 0.06] });
      flatBow(K, S, st, strings, bowArm(K, all, { len: 2.3, s: 1.05, hand: 1, side: -1, under: true, make: archBow(K, { h: 0.24, stick: W.rosewood(), r: 0.045, hair: '#26211d' }) }), 0.26, 0.38, 0.9, 0.12);
      K.on(function () { br.rotation.y = 0.05 * S.amp * Math.sin(S.vib); });
      K.air([[0.1, 0.12, 0], [0, 0.7, 0], [0, 1.38, 0]], 0.3, { p: all, size: 0.08, n: 240 });
      K.sound([0, 0.75, 0.5], { p: all, move: [0, 0.15, 1.6], r0: 0.25, r1: 1.2 });
      K.sound([0.1, 1.7, 0.4], { p: all, move: [0, 0.2, 1.2], r0: 0.15, r1: 0.9, color: '#2a94d6', n: 3 });
      K.hitBox(0.85, 1.2, 0.04, [0, 0.7, D - 0.02], { m: 60 }, { p: all });
      all.updateMatrixWorld(true); var LL = function (x, y, z) { return all.localToWorld(new T.Vector3(x, y, z)).toArray(); };
      K.label('主弦（肠弦）|Main strings (gut)', LL(-0.08, 2.1, zn + 0.05), { to: 1 }); K.label('共鸣弦|Sympathetic strings', LL(0.28, 1.95, D + 0.05), { from: 1, to: 2 }); K.label('共鸣弦的小弦轴|Pegs of the sympathetic strings', LL(0.6, 2.3, 0.1), { from: 2 }); K.label('琴码|Bridge', LL(0.2, BY, zb), { from: 2, to: 3 }); K.label('羊皮|Goatskin', LL(-0.35, 0.35, D + 0.04), { from: 3 });
    }
  });

  H.item({
    id: 'kamancheh', fam: 'bow', region: 'me', e: '🎻', n: '卡曼切琴|Kamancheh',
    what: '波斯的古老拉弦琴：小小的圆球形木身，蒙一层薄皮，细长的琴颈，底下一根尖脚。声音细腻、略带鼻音。|The old bowed fiddle of Persia: a small round wooden bowl covered with thin skin, a slim neck and a spike below. Its voice is fine and slightly nasal.',
    how: '弓擦响四根弦，琴码站在薄皮上，把振动交给皮，皮再推动木球里的空气。最特别的是换弦的方法：弓几乎一直在同一个平面上走，左手把整把琴转一点点，让想要的那根弦去碰弓。|The bow sounds one of four strings. The bridge stands on the thin skin and hands it the vibration, and the skin drives the air inside the wooden ball. The special trick is changing strings: the bow stays in almost the same plane, and the left hand turns the whole fiddle a little so that the wanted string meets the bow.',
    nums: [['弦数|Strings', '4 根（古时 3 根）|4 (3 in older times)'], ['常见定弦|Common tuning', 'G3、D4、A4、E5 等|G3, D4, A4, E5 and others'], ['音域|Range', '约 G3–D7|about G3–D7'], ['全长|Length', '约 80–90 cm|about 80–90 cm']],
    when: '约一千年前起|from about 1,000 years ago', year: 950, place: ['伊斯法罕, 伊朗|Isfahan, Iran', 32.65, 51.67],
    hist: '“卡曼切”在波斯语里是“小弓”的意思。古书和细密画里常能看到它。它也是阿塞拜疆、亚美尼亚等地音乐的重要乐器。伊朗和阿塞拜疆的卡曼切制作和演奏技艺已列入联合国教科文组织的非物质文化遗产。|Kamancheh means "little bow" in Persian. Old books and miniature paintings often show it. It is also important in Azerbaijan, Armenia and neighbouring lands. UNESCO lists the art of making and playing it in Iran and Azerbaijan as intangible heritage.',
    famous: ['波斯古典音乐“达斯特加赫”独奏|Solos in the Persian classical dastgah system', '阿塞拜疆木卡姆合奏|Azerbaijani mugham ensembles', '凯汉·卡尔霍尔的即兴演奏|Improvisations by Kayhan Kalhor'],
    facts: ['弓毛是松的，演奏者用右手手指现场勒紧它，一边拉一边改变松紧。|The bow hair is loose: the player tightens it with the fingers of the right hand while playing.', '木球常用一条条弯木片拼成，像橘子瓣一样。|The ball is often built from bent strips of wood, like the segments of an orange.'],
    care: '皮面很薄，不要碰尖物，也不要受潮或暴晒。天气变化时先慢慢调音，不要一下子拧紧。|The skin is very thin: keep it from sharp things, damp and hot sun. Retune slowly when the weather changes.',
    quiz: [
      ['演奏者怎样换到另一根弦？|How does the player change strings?', ['转动整把琴|By turning the whole fiddle', '换一把弓|By changing bows', '用脚踩踏板|With a foot pedal'], 0, '弓几乎不变方向，琴来“迎”弓。|The bow keeps its plane and the fiddle turns to meet it.'],
      ['它的琴身是什么形状？|What shape is its body?', ['长方形|A rectangle', '圆球形|A ball', '三角形|A triangle'], 1, '圆木球开一个口，蒙上薄皮。|A wooden ball with an opening covered by thin skin.'],
      ['名字“卡曼切”是什么意思？|What does the name mean?', ['大鼓|Big drum', '长笛|Long flute', '小弓|Little bow'], 2, '波斯语 kaman 是“弓”，-che 表示“小”。|In Persian kaman is "bow" and -che means "little".']
    ],
    wiki: ['Kamancheh', '卡曼切'], media: 'kamancheh',
    voice: { type: 'sustain', tilt: 0.98, nh: 28, formants: [[480, 5, 1.8], [980, 5, 2.0], [1800, 5, 1.1], [3300, 4, 1.4]], roll: 4600, vib: [6, 28, 0.18], attack: 0.07, release: 0.13, noise: 0.024, noiseF: 3400, chiff: 0.05, scoop: [45, 0.08] },
    range: [55, 86], key: 2, scale: [0, 1, 3, 5, 7, 8, 10], maxPads: 15, padFrom: 62, base: 69, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '波斯风格原创小段|Original phrase in Persian style', bpm: 88, seq: 'A4:1.5 A#4:.5 A4 G4:.5 A4:.5 F4:2 G4:.5 A4:.5 A#4:.5 A4:.5 G4 F4 D#4:.5 F4:.5 D4:2 D5:1.5 C5:.5 A#4:.5 C5:.5 A4:2 G4:.5 F4:.5 G4:.5 F4:.5 D#4 D#4:.5 F4:.5 D4:3' },
    chain: ['拉弓、转琴|Bow & turn', '弦振动|String', '琴码与薄皮|Bridge & skin', '木球里的空气|Air in the ball', '声音传出|Sound'],
    view: { cam: [-0.7, 2.35, 5.3], at: [0, 1.88, 0] },
    steps: [
      { c: '琴用尖脚立着，可以像陀螺一样左右转。右手掌心向上握弓。|It stands on its spike and can turn left and right like a top. The bow is held palm-up.', chain: 0 },
      { c: '弓在同一个平面来回走，琴一转，另一根弦就迎上来被擦响。|The bow moves to and fro in one plane; when the fiddle turns, another string meets it and sounds.', chain: 1, cam: [-0.6, 1.8, 3.0], at: [0, 1.45, 0.15] },
      { c: '小琴码压着薄皮，皮像小鼓面一样振动。|The little bridge presses the thin skin, which moves like a tiny drum head.', chain: 2, xray: true, cam: [-1.2, 1.35, 2.2], at: [0, 0.95, 0.1] },
      { c: '皮推动木球里的空气。空间小，所以声音明亮、集中。|The skin pushes the air in the wooden ball. The space is small, so the tone is bright and focused.', chain: 3, xray: true, cam: [2.0, 1.4, 1.7], at: [0, 0.93, 0] },
      { c: '声音从薄皮传出来。点不同的音，看琴怎样转向弓、手指怎样移动。|Sound leaves from the skin. Tap different notes and watch the fiddle turn to the bow and the hand move.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m;
      K.stage({ paint: '#7fb0ae', floor: '#9a6b42', kind: 'rug', rug: '#7a1f2b', trim: '#e9c77f' });
      /* a pointed tiled arch on the wall */
      var ar = [[-1.35, 0], [-1.35, 2.5], [-1.1, 3.25], [-0.55, 3.8], [0, 4.15], [0.55, 3.8], [1.1, 3.25], [1.35, 2.5], [1.35, 0]];
      K.extrude(ar, 0.04, M.matte('#e7dcc0'), [0, 0, -3.14], { cast: false }); K.tube(ar.map(function (p) { return [p[0], p[1], -3.1]; }), 0.06, W.lacquer('#1f5f8b'), { cast: false });
      var spin = K.group([0, 0, 0.1]); spin.rotation.x = -0.03; var all = K.group([0, 0, 0], { p: spin });
      /* spike */
      K.lathe([[0.008, 0], [0.022, 0.06], [0.03, 0.3], [0.05, 0.34], [0.03, 0.38], [0.05, 0.42], [0.06, 0.48]], W.silver(), [0, 0, 0], { p: all, seg: 20 });
      /* ball built from strips of two woods, open at the front */
      var R = 0.56, cy = 0.98, zf = 0.36, zbk = -0.05, prof = []; for (var i = 0; i <= 26; i++) { var a = -Math.PI / 2 + (Math.PI / 2 + Math.asin((zf - zbk) / R)) * i / 26; prof.push([Math.max(0.001, Math.cos(a) * R), Math.sin(a) * R + zbk]); }
      var strip = paint(1024, 256, function (g, w, h) {
        grain(g, w, h, '#8a4f28', '#54290f', '#b0713d', 200, 4, 0.35); var n = 16; for (var i = 0; i < n; i++) { if (i % 2) { g.fillStyle = 'rgba(226,170,98,.75)'; g.fillRect(i * w / n, 0, w / n, h); } g.fillStyle = '#f0dfba'; g.fillRect(i * w / n - 2, 0, 4, h); g.fillStyle = '#23120a'; g.fillRect(i * w / n + 2, 0, 2, h); }
        g.fillStyle = '#2a140a'; g.fillRect(0, 0, w, 26); for (i = 0; i < 90; i++) { g.fillStyle = i % 2 ? '#f0dfba' : '#c23b2f'; g.beginPath(); g.moveTo(i * w / 90, 22); g.lineTo((i + 0.5) * w / 90, 5); g.lineTo((i + 1) * w / 90, 22); g.fill(); }
      });
      K.lathe(prof, varnish(strip), [0, cy, 0], { p: all, rx: Math.PI / 2, seg: 48, shell: true });
      var rf = prof[prof.length - 1][0]; K.torus(rf, 0.026, W.rosewood(), [0, cy, zf], { p: all, shell: true });
      var skin = K.membrane([0, cy, zf + 0.012], rf * 0.99, W.skin('#efe0bf'), { face: 'z', p: all, amp: 0.035, damp: 1.8 });
      K.onlyXray(K.cyl(0.035, 0.035, 1.1, W.silver(), [0, 0.98, -0.02], { p: all }));
      /* neck: a slim cone with bands of inlay */
      var inl = paint(256, 512, function (g, w, h) {
        grain(g, w, h, '#4a2110', '#240d05', '#6f3a1c', 60, 4, 0.5);
        [30, 120, 210, 330, 450].forEach(function (y) { g.fillStyle = '#1a0a05'; g.fillRect(0, y, w, 34); for (var i = 0; i < 12; i++) { var x = i * w / 12; g.fillStyle = '#f0dfba'; g.beginPath(); g.moveTo(x, y + 17); g.lineTo(x + w / 24, y + 4); g.lineTo(x + w / 12, y + 17); g.lineTo(x + w / 24, y + 30); g.fill(); g.fillStyle = i % 2 ? '#2f7a6d' : '#c23b2f'; g.beginPath(); g.arc(x + w / 24, y + 17, 4, 0, 7); g.fill(); } g.fillStyle = '#d9b25a'; g.fillRect(0, y - 3, w, 3); g.fillRect(0, y + 34, w, 3); });
      });
      K.lathe([[0.1, 1.46], [0.12, 1.52], [0.082, 1.58], [0.075, 1.7], [0.1, 2.72], [0.115, 2.76]], varnish(inl), [0, 0, 0], { p: all, seg: 32 });
      var rw = W.rosewood(); K.lathe([[0.115, 2.76], [0.13, 2.8], [0.12, 2.86], [0.125, 3.3], [0.15, 3.36], [0.09, 3.42], [0.06, 3.46], [0.1, 3.53], [0.09, 3.61], [0.03, 3.7], [0.0, 3.76]], rw, [0, 0, 0], { p: all, seg: 32 });
      [[0.135, 2.8], [0.152, 3.36], [0.098, 1.5]].forEach(function (r) { K.torus(r[0], 0.012, W.ivory(), [0, r[1], 0], { p: all, rx: Math.PI / 2 }); });
      K.box(0.1, 0.34, 0.06, M.matte('#160a05'), [0, 3.07, 0.105], { p: all, r: 0.01 });
      [[-1, 2.94], [1, 3.02], [-1, 3.13], [1, 3.22]].forEach(function (p) { K.rod([0, p[1], 0.06], [p[0] * 0.3, p[1], 0.06], 0.024, rw, { p: all }); K.lathe([[0.024, 0], [0.05, 0.03], [0.036, 0.07], [0.07, 0.15], [0.055, 0.21], [0.015, 0.24], [0, 0.245]], rw, [p[0] * 0.26, p[1], 0.06], { p: all, rz: -p[0] * Math.PI / 2, seg: 16 }); K.ball(0.02, W.ivory(), [p[0] * 0.52, p[1], 0.06], { p: all }); });
      /* bridge, strings, tail hook */
      var BY = 0.9, zb = zf + 0.21, NY = 2.7, zn = 0.145;
      var br = K.body(K.mirror([[0, 0.05], [0.06, 0.05], [0.09, 0], [0.15, 0], [0.15, 0.03], [0.1, 0.08], [0.11, 0.17], [0, 0.19]]), 0.032, W.maple(), W.maple(), [0, BY, zf + 0.018], { p: all, rx: Math.PI / 2, rz: 0 });
      K.box(0.15, 0.03, 0.07, W.ivory(), [0, NY, 0.115], { p: all }); K.box(0.12, 0.05, 0.05, W.silver(), [0, 0.46, 0.13], { p: all });
      var opens = [55, 62, 69, 76], pg = [2.94, 3.13, 3.22, 3.02], R0 = 0.16;
      var strings = [-1.5, -0.5, 0.5, 1.5].map(function (q, i) {
        var x = q * 0.056, B = [x, BY, zb - x * x / 2 / R0], A = [q * 0.034, NY, zn - q * q * 0.002], r = 0.0098 - i * 0.0014, m = i < 2 ? W.silver() : W.steelString();
        K.tube([B, [x * 0.8, 0.56, zf + 0.05], [x * 0.5, 0.46, 0.16]], r, m, { p: all, cast: false, sharp: true, sides: 6 }); K.rod(A, [q * 0.02, pg[i], 0.1], r, m, { p: all, cast: false });
        return K.string(A, B, r, m, { p: all, amp: 0.045, damp: 3, sustain: true, phase: i * 2, ref: { m: opens[i] }, hit: 0.03 });
      });
      var lh = K.hand([0, 0, 0], { pose: 'curl', p: all, s: 0.95 }); lh.rotation.set(Math.PI / 2, 0, -0.1);
      var st = stopping(K, S, strings, opens, lh, { bowed: true, rest: 0.06, off: [0, 0, 0.03], open: [0.1, 0, 0.06] });
      /* the bow keeps its plane; the instrument turns to it */
      var arm = bowArm(K, spin, { len: 2.4, s: 1, hand: 1, side: -1, under: true, make: archBow(K, { h: 0.2, stick: rw, r: 0.026 }) }), t = 0.36, sw = 0, w = new T.Vector3();
      K.onHit(function () { arm.turn(); });
      K.on(function () {
        var e = S.force ? 1 : Math.min(1, S.dt * 9), goal = -(st.cur - 1.5) * 0.3; sw += (goal - sw) * e; all.rotation.y = sw - 0.0;
        var s = strings[st.cur]; w.copy(s.B).lerp(s.A, t).applyAxisAngle(new T.Vector3(0, 1, 0), sw); w.z += 0.012; arm.g.position.lerp(w, e); arm.run(S, 0.42, 0.95);
        skin.a = S.amp; br.rotation.y = 0.06 * S.amp * Math.sin(S.vib);
      });
      K.air([[0, cy, 0.28], [0, cy, -0.5]], 0.42, { p: all, size: 0.08, n: 220 });
      K.sound([0, cy, 0.45], { p: spin, move: [0, 0.1, 1.6], r0: 0.22, r1: 1.1 });
      K.hitBox(0.8, 0.8, 0.04, [0, cy, zf - 0.02], { m: 69 }, { p: all });
      K.label('木球琴身|Wooden ball body', [0.5, 0.8, 0.2], { to: 0 }); K.label('琴弓|Bow', [-0.9, 1.62, 0.6], { to: 1 }); K.label('薄皮|Thin skin', [-0.25, 0.75, 0.5], { from: 2 }); K.label('琴码|Bridge', [0.14, BY, 0.6], { from: 1, to: 2 }); K.label('尖脚：琴绕着它转|Spike: the fiddle turns on it', [0.03, 0.2, 0.1]); K.label('镶嵌花纹|Inlaid pattern', [0.1, 2.3, 0.15], { to: 0 });
    }
  });

  /* ================= zithers and lutes ================= */
  /* long zithers are built lying down: local x = across, y = along (head at -y, near the viewer), z = up.
     The player sits on the -x side, so the right hand is near the head and the left hand further along. */
  function lying(K, h, yaw, tilt) { var g = K.group([0, h, 0]); g.rotation.y = yaw; return { yaw: g, all: K.group([0, 0, 0], { p: g, rx: -Math.PI / 2 + (tilt || 0) }) }; }
  /* a hand coming in from the player's side (-x), palm down over the strings */
  function sideHand(K, p, pose, s, turn, side) { var g = K.group(null, { p: p }), t = K.group(null, { p: g }); t.rotation.z = (side > 0 ? 0 : Math.PI) + (turn || 0); var h = K.hand([0, 0, 0], { pose: pose, p: t, s: s }); h.rotation.x = Math.PI / 2; g.inner = h; return g; }
  /* plucking motion: dips to the string, then lifts away. where() gives the point on the string */
  function plucking(K, hand, where, lift, dx) {
    var t = 9, goal = new T.Vector3();
    K.onHit(function () { t = 0; });
    K.on(function (S) { t += S.dt; where(goal); var u = Math.min(1, t / 0.4), a = Math.sin(Math.PI * u); hand.position.lerp(goal, S.force ? 1 : Math.min(1, S.dt * 20)); hand.position.z = goal.z + lift * (0.35 * (u >= 1 ? 1 : 0) + a); hand.position.x = goal.x + (dx || 0) * a; });
  }
  function pearl(K) { return new T.MeshPhysicalMaterial({ color: '#f4f1ea', roughness: 0.18, clearcoat: 1, metalness: 0.1 }); }

  H.item({
    id: 'guzheng', fam: 'pluck', region: 'cn', e: '🎶', n: '古筝|Guzheng',
    what: '中国的长木筝：二十一根弦绷在拱形的琴面上，每根弦下有一个可以移动的小琴码。声音像流水。|The long Chinese zither: twenty-one strings over an arched wooden top, each on its own small movable bridge. It sounds like flowing water.',
    how: '右手戴着假指甲拨弦，弦在琴头和琴码之间振动。人字形的小琴码把振动传到桐木面板，长长的空琴箱把声音放大，从底板的音孔传出去。琴码移动，弦长就变，音高也变。左手在琴码另一边按弦，把弦拉得更紧，音就往上滑。|The right hand, wearing finger picks, plucks the string between the head and its bridge. The little A-shaped bridge passes the vibration to the paulownia top, and the long hollow body makes it louder; sound also leaves from holes underneath. Moving a bridge changes the string length and the note. Pressing on the far side of the bridge tightens the string so the note slides up.',
    nums: [['弦数|Strings', '21 根（现代）|21 (modern)'], ['定弦|Tuning', 'D 调五声音阶|D pentatonic scale'], ['音域|Range', 'D2–D6（四个八度）|D2–D6 (4 octaves)'], ['长度|Length', '约 163 cm|about 163 cm']],
    when: '两千多年前|over 2,000 years ago', year: -250, place: ['陕西（古代秦地）|Shaanxi (the ancient state of Qin)', 34.34, 108.94],
    hist: '战国时期秦国一带已经流行筝，所以也叫“秦筝”。唐代的筝多为十三弦，后来弦越来越多，二十世纪定型为二十一弦。日本筝、韩国伽倻琴等都是它的亲戚。|Zhengs were popular in the state of Qin more than two thousand years ago, so it is also called the "Qin zheng". In the Tang dynasty many had thirteen strings; the number grew, and twenty-one became standard in the 1900s. The Japanese koto and Korean gayageum are relatives.',
    famous: ['《渔舟唱晚》|Yu Zhou Chang Wan, Fishing Boats Singing at Dusk', '《高山流水》（传统筝曲）|High Mountains, Flowing Water (traditional)', '《战台风》（王昌元）|Fighting the Typhoon (Wang Changyuan)'],
    facts: ['每隔五根弦有一根绿色的弦，帮演奏者快速找到位置。|One string in every five is green, to help the player find the way.', '用右手一抹而过，二十一根弦连着响，就像瀑布，叫“刮奏”。|Sweeping a finger over all the strings makes a waterfall of notes, called a glissando.'],
    care: '用软刷扫去琴码间的灰尘，盖上布罩。不要暴晒或靠近空调口；搬动时小心琴码会倒。|Brush dust from between the bridges and cover it with a cloth. Keep it from sun and air-conditioner vents, and take care that bridges do not fall over when you move it.',
    quiz: [
      ['现代古筝通常有几根弦？|How many strings has a modern guzheng?', ['21 根|21', '7 根|7', '4 根|4'], 0, '七根弦的是古琴。|The one with seven strings is the guqin.'],
      ['弦下面那些小“人”字形的东西叫什么？|What are the little A-shaped pieces under the strings?', ['琴轴|Tuning pegs', '琴码|Bridges', '品|Frets'], 1, '琴码可以移动，用来调音和传振动。|Bridges can be moved to tune the string, and they carry its vibration.'],
      ['左手按琴码左边的弦，音会怎样？|What happens when the left hand presses beyond the bridge?', ['变低|It drops', '消失|It stops', '向上滑|It slides up'], 2, '按下去弦绷得更紧，音就升高。|Pressing tightens the string, so the note rises.']
    ],
    wiki: ['Guzheng', '古筝'], media: 'guzheng performance',
    voice: { type: 'pluck', decay: 3.6, bright: 0.72, pos: 0.13, damp: 0.2, body: [[180, 3, 0.5], [420, 3, 0.6], [1100, 3, 0.4]], dry: 0.8, click: 0.28, clickF: 3600 },
    range: [38, 86], key: 2, scale: [0, 2, 4, 7, 9], maxPads: 21, base: 62, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '《茉莉花》（民歌）|Jasmine Flower (folk song)', bpm: 80, seq: 'F#4 F#4:.5 A4:.5 B4:.5 D5:.5 D5:.5 B4:.5 A4 A4:.5 B4:.5 A4:2 F#4 F#4:.5 A4:.5 B4:.5 D5:.5 D5:.5 B4:.5 A4 A4:.5 B4:.5 A4:2 A4 A4 A4 F#4:.5 A4:.5 B4 B4 A4:2 F#4 E4:.5 F#4:.5 A4 F#4:.5 E4:.5 D4 D4:.5 E4:.5 D4:2' },
    chain: ['右手拨弦|Right hand plucks', '弦振动|String', '人字琴码|A-shaped bridge', '长琴箱共鸣|Long hollow body', '声音传出|Sound'],
    view: { cam: [-0.9, 3.55, 4.35], at: [0.0, 0.98, 0.1] },
    steps: [
      { c: '右手戴着假指甲在靠近琴头的一边拨弦，左手在琴码的另一边按弦、揉弦。|The right hand, with finger picks, plucks near the head; the left presses and shakes the strings beyond the bridges.', chain: 0 },
      { c: '被拨的弦在琴头和琴码之间左右摆动。琴码离得越远，弦越长，音越低。|The plucked string swings between the head and its bridge. The further the bridge, the longer the string and the lower the note.', chain: 1, cam: [-1.5, 2.7, 3.2], at: [-0.1, 1.1, 0.4] },
      { c: '每个琴码像一个小人站在桐木面板上，把振动传进长长的空琴箱。|Each bridge stands like a tiny person on the paulownia top and passes the vibration into the long hollow box.', chain: 2, xray: true, cam: [-2.4, 2.4, 2.8], at: [0, 0.98, 0.1] },
      { c: '琴箱里的空气一起共鸣，声音从面板和底下的音孔传出来。|The air in the box resonates, and sound comes from the top and from holes underneath.', chain: 3, xray: true, cam: [1.9, 2.1, 4.3], at: [0, 0.85, 0] },
      { c: '点一根弦试试！弦短音高，弦长音低；再拉动“张力”滑块听变化。|Tap a string! Short strings are high, long ones low. Then move the tension slider and listen.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m;
      K.stage({ paint: '#dfe6da', floor: '#8a5c3a', kind: 'wood' });
      /* a hanging ink painting: mountains and water */
      var ink = paint(256, 512, function (g, w, h) {
        g.fillStyle = '#f5eedb'; g.fillRect(0, 0, w, h);
        for (var l = 0; l < 4; l++) { g.fillStyle = 'rgba(50,70,75,' + (0.16 + l * 0.14) + ')'; g.beginPath(); g.moveTo(0, h); for (var x = 0; x <= w; x += 6) g.lineTo(x, 170 + l * 70 - Math.abs(Math.sin(x * 0.017 + l * 1.9)) * (110 - l * 18) - Math.sin(x * 0.07 + l) * 9); g.lineTo(w, h); g.fill(); }
        g.fillStyle = '#c2412d'; g.beginPath(); g.arc(188, 70, 20, 0, 7); g.fill(); g.fillRect(24, 440, 20, 20); g.fillStyle = 'rgba(245,238,219,.75)'; g.fillRect(0, 400, w, 24); g.fillRect(0, 452, w, 60);
      });
      K.box(1.25, 2.5, 0.03, M.matte('#ffffff', { map: ink }), [-0.75, 2.1, -3.12], { r: 0 }); [0.82, 3.38].forEach(function (y) { K.cyl(0.05, 0.05, 1.5, W.rosewood(), [-0.75, y, -3.08], { rz: Math.PI / 2 }); });
      var ly = lying(K, 0.92, -0.62), all = ly.all;
      var Lh = 1.95, rows = halfOutline([[[0.0, -Lh], [0.4, -Lh + 0.005], [0.425, -Lh + 0.05], [0.42, -1], [0.405, 0.6], [0.395, 1.6], [0.36, Lh - 0.05], [0.3, Lh - 0.004], [0, Lh]]], 90);
      var arch = function (u) { return 0.1 + 0.075 * (1 - u * u); }, tz = function (x) { return arch(x / 0.41); };
      var topT = paint(256, 1024, function (g, w, h) {
        grain(g, w, h, '#a9703a', '#5e3312', '#c99355', 90, 26, 0.7);
        /* dark ends: carved rosewood head and tail with a pearl inlay */
        [[0, 128], [h - 150, 150]].forEach(function (r) { g.fillStyle = '#35160c'; g.fillRect(0, r[0], w, r[1]); g.fillStyle = '#d9b25a'; g.fillRect(0, r[0] ? r[0] - 4 : r[1], w, 4); });
        var y0 = h - 62; for (var i = 0; i < 5; i++) { var x = 40 + i * 44; for (var k = 0; k < 5; k++) { g.fillStyle = i % 2 ? '#f0c9cf' : '#eff3ec'; g.beginPath(); g.ellipse(x + Math.cos(k * 1.257) * 9, y0 + Math.sin(k * 1.257) * 9, 7, 7, 0, 0, 7); g.fill(); } g.fillStyle = '#d9a63a'; g.beginPath(); g.arc(x, y0, 4, 0, 7); g.fill(); if (i < 4) { g.strokeStyle = '#7fb08a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 14, y0 + 6); g.quadraticCurveTo(x + 22, y0 - 14, x + 30, y0 - 4); g.stroke(); } }
      });
      plate(K, rows, function (u) { return arch(u); }, varnish(topT), { p: all, shell: true, cols: 16 }); plate(K, rows, function () { return -0.1; }, W.paulownia(), { p: all, back: true, cols: 4 });
      var sd = W.rosewood({ side: T.DoubleSide }); ribs(K, rows, -0.1, 0.104, sd, { p: all, shell: true });
      var rim = rows.concat(rows.slice().reverse().map(function (r) { return [-r[0], r[1]]; })).filter(function (p, i) { return i % 4 === 0; }).map(function (p) { return [p[0], p[1], 0.1]; }); rim.push(rim[0]); K.tube(rim, 0.014, W.gold(), { p: all, seg: 160 });
      /* inside: curved braces and sound holes in the bottom */
      var ins = K.group(null, { p: all }), yl = M.plastic('#f0b64a'); [-1.3, -0.45, 0.45, 1.3].forEach(function (y) { K.box(0.78, 0.04, 0.12, yl, [0, y, 0.0], { p: ins }); }); [-0.9, 0.9].forEach(function (y) { K.torus(0.12, 0.012, M.glow('#e8740c', 0.6), [0, y, -0.1], { p: ins }); }); K.onlyXray(ins);
      /* the two fixed end rests */
      var N = 21, sx = function (i) { return lerp(0.335, -0.335, i / (N - 1)); }, headY = function (i) { return -1.47 + 0.05 * Math.sin(i / 20 * Math.PI); }, tailY = function (i) { return 1.5 + 0.13 * Math.sin((i / 20 - 0.5) * Math.PI * 1.6); };
      var a1 = [], a2 = []; for (var i = -1; i <= N; i++) { a1.push([sx(i), headY(clamp(i, 0, 20)), tz(sx(i)) + 0.02]); a2.push([sx(i), tailY(clamp(i, 0, 20)), tz(sx(i)) + 0.02]); }
      K.tube(a1, 0.026, W.ivory(), { p: all, seg: 50 }); K.tube(a2, 0.026, W.ivory(), { p: all, seg: 50 });
      /* 21 strings and their bridges, low strings far from the player with the longest sounding part */
      var notes = []; for (var m = 38; m <= 86; m++) if ([2, 4, 6, 9, 11].indexOf(m % 12) >= 0) notes.push(m);
      var green = W.nylon('#3f9d62'), white = W.nylon('#f6f2e6'), strings = [], bMat = W.rosewood(), bg = null, brs = [];
      notes.forEach(function (m, i) {
        var x = sx(i), by = lerp(1.22, -0.62, Math.pow(i / 20, 0.92)), z = tz(x), bz = z + 0.13, A = [x, by, bz], B = [x, headY(i), z + 0.045], r = 0.0066 - i * 0.00016, mt = m % 12 === 9 ? green : white;
        if (!bg) { var tmp = K.body(K.mirror([[0, 0.045], [0.018, 0.04], [0.032, 0], [0.047, 0], [0.012, 0.118], [0, 0.12]]), 0.05, bMat, bMat, [0, 0, 0], { p: all, bevel: 0.008, rx: Math.PI / 2, rz: 0 }); bg = tmp.geometry; all.remove(tmp); }
        var b = K.mesh(bg, bMat, [x, by, z], { p: all, rx: Math.PI / 2 }); brs.push(b); K.ball(0.012, W.ivory(), [x, by, z + 0.122], { p: all, s: [1, 2, 0.8], cast: false });
        K.rod(A, [x, tailY(i), z + 0.045], r, mt, { p: all, cast: false }); K.rod(B, [x * 0.93, -1.74, z + 0.012], r, mt, { p: all, cast: false }); K.rod([x, tailY(i), z + 0.045], [x * 0.93, 1.76, z + 0.0], r, mt, { p: all, cast: false });
        K.ball(0.011, W.gold(), [x * 0.93, 1.77, z], { p: all, cast: false });
        strings.push(K.string(A, B, r, mt, { p: all, amp: 0.045, damp: 1.3, phase: i, ref: { m: m }, hit: 0.018, dir: [0.5, 0, 1] }));
      });
      /* two folding wooden stands */
      [-1.35, 1.35].forEach(function (z) {
        [-1, 1].forEach(function (s) { K.tube([[s * 0.36, 0.8, -z], [s * 0.3, 0.45, -z], [s * 0.42, 0.03, -z]].map(function (p) { return [p[0], p[1] - 0.92, p[2]]; }), 0.045, W.rosewood(), { p: ly.yaw }); });
        K.box(0.9, 0.07, 0.12, W.rosewood(), [0, -0.135, -z], { p: ly.yaw }); K.box(0.66, 0.06, 0.05, W.rosewood(), [0, -0.52, -z], { p: ly.yaw });
      });
      var cur = 10, rh = sideHand(K, all, 'point', 0.8, 0.35), lh = sideHand(K, all, 'flat', 0.8, -0.2), ps = { t: 9 };
      [[0, 0, 0], [0.16, -0.02, 0.09], [0.2, -0.015, 0.175]].forEach(function (p) { K.ball(0.03, W.nylon('#c98d3c'), [p[0] - 0.02, p[1] - 0.015, p[2]], { p: rh.inner.hand, s: [1.4, 0.6, 1] }); });
      K.onHit(function (pad) { var m = pad.m != null ? pad.m : 62, b = 0; notes.forEach(function (n, i) { if (n <= m) b = i; }); cur = b; strings[b].pluck(1); ps.t = 0; });
      plucking(K, rh, function (v) { var s = strings[cur]; v.copy(s.B).lerp(s.A, Math.min(0.3, 0.34 / s.len)); v.z += 0.02; }, 0.14, -0.06);
      var g2 = new T.Vector3(); K.on(function (S) { ps.t += S.dt; var s = strings[cur]; g2.set(s.A.x, s.A.y + 0.32, tz(s.A.x) + 0.12 - (ps.t < 0.9 ? 0.03 * Math.sin(ps.t * 22) * Math.exp(-ps.t * 2) : -0.05)); lh.position.lerp(g2, S.force ? 1 : Math.min(1, S.dt * 9)); brs[cur].rotation.y = 0.07 * strings[cur].a * Math.sin(S.vib); });
      K.air([[0, -1.7, 0], [0, 0, 0], [0, 1.7, 0]], 0.2, { p: all, size: 0.08, n: 300, waves: 3 });
      K.sound([0, -0.1, 0.3], { p: all, move: [0, 0, 1.4], r0: 0.3, r1: 1.4 }); K.sound([0, -0.9, -0.2], { p: all, move: [0, 0, -0.55], r0: 0.12, r1: 0.6, color: '#c0567a', n: 3 });
      ly.yaw.updateMatrixWorld(true); var L = function (x, y, z) { return all.localToWorld(new T.Vector3(x, y, z)).toArray(); };
      K.label('琴码（雁柱）|Movable bridges', L(0.1, 0.55, 0.32), { from: 1, to: 2 }); K.label('假指甲|Finger picks', L(-0.2, -1.2, 0.35), { to: 1 }); K.label('绿弦：找位置|Green strings: a guide', L(0.2, -0.3, 0.3), { from: 4 }); K.label('音孔（在底下）|Sound hole (underneath)', L(0, -0.9, -0.12), { xray: true, from: 2 }); K.label('弦钉与花饰|Inlaid head', L(0.1, -1.75, 0.2), { to: 0 });
    }
  });

  H.item({
    id: 'guqin', fam: 'pluck', region: 'cn', e: '📜', n: '古琴|Guqin',
    what: '中国最受文人珍爱的七弦琴，没有品也没有琴码，放在桌上弹。声音小而深，像在自言自语。|The seven-stringed zither most treasured by China\'s scholars. It has no frets and no movable bridges, and lies on a table. Its voice is quiet and deep, like someone thinking aloud.',
    how: '右手拨弦，左手把弦按在漆面上，按哪里，振动的弦就从哪里开始。手指按着弦滑动，音就跟着滑。面板是桐木，底板是梓木，中间挖空，声音从底板的两个音孔（龙池、凤沼）传到桌面再散开。琴面上十三个小圆点叫“徽”，标出弦长的简单分数，在那里轻轻一碰，就发出像铃一样的泛音。|The right hand plucks while the left presses the string onto the lacquered top; the sounding part starts where it presses. Sliding the finger slides the note. The top is paulownia, the base catalpa, with a hollow between; sound leaves through two openings underneath, the Dragon Pool and Phoenix Pond, and spreads from the table. Thirteen dots called hui mark simple fractions of the string: touch lightly there and you get a bell-like harmonic.',
    nums: [['弦数|Strings', '7 根|7'], ['常见定弦|Usual tuning', 'C2 D2 F2 G2 A2 C3 D3|C2 D2 F2 G2 A2 C3 D3'], ['音域|Range', '约四个八度|about 4 octaves'], ['长度|Length', '约 120 cm|about 120 cm']],
    when: '约三千年前|about 3,000 years ago', year: -1000, place: ['曲阜, 山东|Qufu, Shandong', 35.6, 116.99],
    hist: '古琴在周代已经有了，孔子也弹琴。早期的琴弦数和形状不同，约在汉晋之间定型为七弦十三徽。琴、棋、书、画是古代文人的四种修养。唐代的名琴至今还能弹。古琴艺术已列入联合国教科文组织的非物质文化遗产。|The qin was already known in the Zhou period, and Confucius played it. Early ones varied; the form with seven strings and thirteen markers settled roughly between the Han and Jin dynasties. Qin, chess, calligraphy and painting were the four arts of a scholar. Some Tang dynasty instruments can still be played. UNESCO lists guqin art as intangible heritage.',
    famous: ['《流水》（传统琴曲）|Liu Shui, Flowing Water (traditional)', '《广陵散》（传统琴曲）|Guangling San (traditional)', '《阳关三叠》（传统琴曲）|Yangguan San Die, Three Refrains on the Yang Pass (traditional)'],
    facts: ['1977 年，管平湖弹的《流水》随旅行者号探测器飞向太空。|In 1977 a recording of Liu Shui played by Guan Pinghu was sent into space on the Voyager probes.', '古琴谱不写音高，而是用拼起来的字写“哪根手指、哪根弦、怎样弹”，叫减字谱。|Its scores do not show pitch: combined characters tell which finger, which string and which stroke to use.'],
    care: '琴要常弹。平放或竖直悬挂，避开暴晒和潮湿的墙。用软布擦漆面，不要用酒精。|A qin should be played often. Lay it flat or hang it upright, away from strong sun and damp walls. Wipe the lacquer with a soft cloth, never with alcohol.',
    quiz: [
      ['古琴有几根弦？|How many strings has the guqin?', ['七根|Seven', '二十一根|Twenty-one', '两根|Two'], 0, '二十一根弦的是古筝。|The one with twenty-one is the guzheng.'],
      ['琴面上的十三个小圆点叫什么？|What are the thirteen dots called?', ['品|Frets', '徽|Hui', '扣子|Buttons'], 1, '它们标出弦长的分数位置，用来找音和弹泛音。|They mark fractions of the string for finding notes and harmonics.'],
      ['古琴的音孔在哪里？|Where are its sound openings?', ['在琴头正面|On the front of the head', '在琴弦上|On the strings', '在底板上|In the base'], 2, '底下有“龙池”和“凤沼”两个开口。|Underneath are two openings, the Dragon Pool and the Phoenix Pond.']
    ],
    wiki: ['Guqin', '古琴'], media: 'guqin', rec: ['File:Guqin-Yangguan Sandie.ogg', 'File:Pingsha Luoyan.ogg'],
    voice: { type: 'pluck', decay: 4.2, bright: 0.4, pos: 0.16, damp: 0.34, body: [[110, 3, 0.8], [230, 3, 0.7], [520, 3, 0.4]], dry: 0.75, click: 0.1, clickF: 1500, vib: [4.5, 9], bend: [0.985, 0.09] },
    range: [36, 74], key: 5, scale: [0, 2, 4, 7, 9], maxPads: 16, padFrom: 36, base: 48, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '古意原创小段|Original phrase in old style', bpm: 54, seq: 'C2:.5 C3:1.5 D3:.5 F3:.5 G3:2 A3:.5 G3:.5 F3 D3:2 F2:.5 F3:.5 G3:.5 A3:.5 C4:2 A3:.5 G3:.5 F3:.5 G3:.5 D3:2 C3:.5 D3:.5 F3 G2:.5 G3:.5 F3:.5 D3:.5 C3:1 F2:3' },
    chain: ['右手拨、左手按|Pluck & press', '丝弦振动|String', '岳山与桐木面|Bridge & top', '挖空的琴身|Hollow body', '龙池凤沼传声|Out below'],
    view: { cam: [-0.9, 3.35, 4.2], at: [0.0, 1.05, 0.1] },
    steps: [
      { c: '琴平放在桌上。右手在琴头这边拨弦，左手在另一边按弦、滑动。|The qin lies on a table. The right hand plucks near the head and the left presses and slides further along.', chain: 0 },
      { c: '从左手按的地方到琴头的“岳山”，这一段弦在振动。手指滑动，音就像说话一样弯来弯去。|The string vibrates from the pressed point to the ridge near the head. When the finger slides, the note bends like speech.', chain: 1, cam: [-1.4, 2.7, 3.0], at: [0, 1.2, 0.4] },
      { c: '漆面下是桐木面板，里面挖空，还有两根小木柱：天柱和地柱。|Under the lacquer is a paulownia top, hollowed out inside, with two small posts called the Heaven and Earth pillars.', chain: 2, xray: true, cam: [-2.3, 2.5, 2.7], at: [0, 1.15, 0.1] },
      { c: '声音从底板的“龙池”“凤沼”传出，再被桌面托起来。|Sound leaves through the Dragon Pool and Phoenix Pond underneath and is lifted by the table top.', chain: 3, xray: true, cam: [1.9, 2.0, 4.2], at: [0, 0.95, 0] },
      { c: '它很小声，要静下来听。点低音和高音，看左手走到哪一个徽位。|It is very quiet: be still and listen. Tap low and high notes and see which dot the left hand moves to.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m;
      K.stage({ paint: '#d8d3c4', floor: '#6f4a30', kind: 'rug', rug: '#5b6b5a', trim: '#cfc08e', rd: 3.6 });
      /* round moon window with bamboo behind */
      var mw = paint(512, 512, function (g, w) { g.fillStyle = '#eef3e4'; g.fillRect(0, 0, w, w); for (var i = 0; i < 7; i++) { var x = 60 + i * 66, c = ['#5c8a4e', '#7ea766', '#46743f'][i % 3]; g.fillStyle = c; g.fillRect(x, 0, 12, w); for (var k = 0; k < 6; k++) { g.fillStyle = '#e0ead0'; g.fillRect(x - 1, 40 + k * 88 + i * 9, 14, 3); g.fillStyle = c; for (var q = 0; q < 3; q++) { g.save(); g.translate(x + 6, 40 + k * 88 + i * 9); g.rotate(0.5 + q * 0.5 + (i % 2) * 1.6); g.beginPath(); g.ellipse(34, 0, 34, 6, 0, 0, 7); g.fill(); g.restore(); } } } });
      K.mesh(new T.CircleGeometry(1.25, 48), M.matte('#ffffff', { map: mw }), [-0.75, 2.3, -3.17], { cast: false }); K.torus(1.27, 0.07, W.rosewood(), [-0.75, 2.3, -3.14]);
      var ly = lying(K, 1.1, -0.62), all = ly.all, Lh = 1.85;
      /* Zhongni outline: straight, with a soft notch at the neck and at the waist */
      var rows = halfOutline([[[0, -Lh], [0.24, -Lh + 0.004], [0.29, -Lh + 0.04], [0.3, -1.62], [0.29, -1.56]], [[0.29, -1.56], [0.255, -1.5], [0.25, -1.42], [0.29, -1.36]], [[0.29, -1.36], [0.335, -1.22], [0.34, -1.0], [0.325, 0], [0.305, 0.58]], [[0.305, 0.58], [0.262, 0.64], [0.255, 0.78], [0.285, 0.85]], [[0.285, 0.85], [0.282, 1.3], [0.265, 1.68], [0.24, Lh - 0.03], [0.2, Lh - 0.003], [0, Lh]]], 24);
      var arch = function (u) { return 0.045 + 0.085 * (1 - u * u); }, tz = function (x) { return arch(x / 0.32); };
      var lac = paint(256, 1024, function (g, w, h) {
        var q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#3a1a10'); q.addColorStop(0.5, '#5a2a17'); q.addColorStop(1, '#33160d'); g.fillStyle = q; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 60; i++) { g.fillStyle = i % 2 ? 'rgba(140,60,25,.10)' : 'rgba(10,4,2,.16)'; g.beginPath(); g.ellipse(rnd(i) * w, rnd(i + 1) * h, 20 + rnd(i + 2) * 60, 40 + rnd(i + 3) * 120, 0, 0, 7); g.fill(); }
        /* fine crackle that lacquer gets after centuries */
        g.strokeStyle = 'rgba(12,5,2,.5)'; g.lineWidth = 0.9; for (i = 0; i < 70; i++) { var y = i * h / 70 + rnd(i) * 8; g.beginPath(); g.moveTo(0, y); for (var x = 0; x <= w; x += 16) g.lineTo(x, y + (rnd(i * 31 + x) - 0.5) * 7); g.stroke(); }
      });
      var lm = varnish(lac, { roughness: 0.22, clearcoat: 1 }), blk = W.lacquer('#2b120a', { side: T.DoubleSide });
      plate(K, rows, function (u) { return arch(u); }, lm, { p: all, shell: true, cols: 16 }); plate(K, rows, function () { return -0.1; }, blk, { p: all, back: true, cols: 4 }); ribs(K, rows, -0.1, 0.05, blk, { p: all, shell: true });
      /* yueshan ridge near the head, longyin at the tail, jade feet and pegs with silk tassels */
      K.box(0.56, 0.05, 0.1, W.rosewood(), [0, -1.56, 0.15], { p: all, r: 0.02 }); K.box(0.3, 0.06, 0.05, W.rosewood(), [0, 1.8, 0.115], { p: all, r: 0.02 });
      var jade = M.gloss('#9fc7a4');
      [-0.21, 0.21].forEach(function (x) { K.cyl(0.035, 0.045, 0.09, jade, [x, 0.66, -0.145], { p: all, rx: Math.PI / 2 }); });
      /* thirteen pearl hui on the far side of the strings */
      var A0 = 1.77, B0 = -1.53, SL = A0 - B0, pl = pearl(K), hui = [];
      [1 / 8, 1 / 6, 1 / 5, 1 / 4, 1 / 3, 2 / 5, 1 / 2, 3 / 5, 2 / 3, 3 / 4, 4 / 5, 5 / 6, 7 / 8].forEach(function (f, i) { var big = i === 6 ? 0.021 : 0.015, y = B0 + SL * f, x = lerp(0.29, 0.235, (y + 1.5) / 3.3); hui.push(y); K.cyl(big, big, 0.006, pl, [x, y, tz(x) + 0.004], { p: all, rx: Math.PI / 2, cast: false }); });
      /* inside: hollow, pillars, the two openings in the base */
      var ins = K.group(null, { p: all }), yl = M.plastic('#f0b64a'); K.rod([0, -0.95, -0.09], [0, -0.95, 0.09], 0.035, yl, { p: ins }); K.box(0.07, 0.07, 0.17, yl, [0, 0.5, 0], { p: ins });
      [[-0.35, 0.36], [1.12, 0.2]].forEach(function (p) { var o = K.ellipsePts(0.07, p[1], 30).map(function (q) { return [q[0], q[1] + p[0], -0.1]; }); o.push(o[0]); K.tube(o, 0.012, M.glow('#e8740c', 0.6), { p: ins, seg: 60 }); }); K.onlyXray(ins);
      /* seven strings: 1 (lowest, outermost) far from the player */
      var opens = [36, 38, 41, 43, 45, 48, 50], silk = W.silk('#e9dcb5');
      var strings = opens.map(function (m, i) {
        var xb = lerp(0.215, -0.235, i / 6), xa = lerp(0.12, -0.12, i / 6), B = [xb, B0, 0.206], A = [xa, A0, 0.152], r = 0.0078 - i * 0.0006;
        K.rod(B, [xb, -1.68, 0.1], r, silk, { p: all, cast: false }); K.rod(A, [xa * 0.9, 1.86, 0.02], r, silk, { p: all, cast: false });
        K.cyl(0.018, 0.022, 0.14, jade, [xb, -1.68, -0.16], { p: all, rx: Math.PI / 2 }); K.tube([[xb, -1.68, -0.22], [xb + 0.01, -1.71, -0.34], [xb, -1.72, -0.46]], 0.009, W.felt('#b3392c'), { p: all, seg: 14, sides: 6 }); K.lathe([[0.012, 0], [0.028, -0.04], [0.036, -0.26], [0, -0.27]], W.felt('#b3392c'), [xb, -1.72, -0.46], { p: all, rx: Math.PI / 2, seg: 10 });
        return K.string(A, B, r, silk, { p: all, amp: 0.05, damp: 1.1, phase: i, ref: { m: m }, hit: 0.028, dir: [0.6, 0, 1] });
      });
      /* table: dark wood, turned-up ends, open at the head so the pegs hang free */
      var y0 = -1.1, tb = W.rosewood(), ty = 0.8;
      K.box(1.15, 0.07, 3.5, tb, [0, ty + y0 + 0.02, -0.18], { p: ly.yaw }); K.box(1.0, 0.13, 3.2, tb, [0, ty + y0 - 0.08, -0.18], { p: ly.yaw });
      [[-0.46, 1.35], [0.46, 1.35], [-0.46, -1.72], [0.46, -1.72]].forEach(function (p) { K.tube([[p[0], ty + y0 - 0.1, p[1]], [p[0], 0.25 + y0, p[1]], [p[0] * 1.06, 0.03 + y0, p[1] * 1.02]], 0.05, tb, { p: ly.yaw }); });
      [-0.46, 0.46].forEach(function (x) { K.box(0.05, 0.05, 3.0, tb, [x, 0.3 + y0, -0.18], { p: ly.yaw }); });
      /* small bronze incense burner with a thread of smoke */
      var ib = K.group([0.41, ty + y0 + 0.055, -1.2], { p: ly.yaw }); K.lathe([[0.02, 0.03], [0.1, 0.05], [0.12, 0.12], [0.09, 0.17], [0.1, 0.19]], W.bronze(), [0, 0, 0], { p: ib, seg: 24 }); [0, 2.1, 4.2].forEach(function (a) { K.rod([Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07], [Math.cos(a) * 0.06, 0.06, Math.sin(a) * 0.06], 0.014, W.bronze(), { p: ib }); });
      K.steam([0, 0.2, 0], function () { return 0.55; }, { p: ib, n: 26, r: 0.05, h: 0.95, size: 0.12, color: '#9aa3a8', o: 0.35 });
      var lh = sideHand(K, all, 'curl', 0.72, -0.15), rh = sideHand(K, all, 'point', 0.74, 0.4);
      var st = stopping(K, S, strings, opens, lh, { rest: 0.1, off: [0, 0, 0.02], open: [-0.02, 0, 0.13] });
      K.onHit(function () { var s = strings[st.cur]; if (st.frac > 0.02) lh.position.y += 0.16; });
      plucking(K, rh, function (v) { var s = strings[st.cur]; v.copy(s.B).lerp(s.A, 0.09); v.z += 0.02; }, 0.13, -0.05);
      K.air([[0, -1.6, -0.02], [0, 0, 0], [0, 1.65, -0.02]], 0.17, { p: all, size: 0.075, n: 260, waves: 2 });
      K.sound([0, -0.3, 0.25], { p: all, move: [0, 0, 1.1], r0: 0.25, r1: 1.1 }); K.sound([0, -0.35, -0.14], { p: all, move: [0, 0, -0.08], r0: 0.1, r1: 0.75, color: '#c0567a', n: 3 });
      ly.yaw.updateMatrixWorld(true); var L = function (x, y, z) { return all.localToWorld(new T.Vector3(x, y, z)).toArray(); };
      K.label('徽（十三个圆点）|Hui: 13 dots', L(0.28, hui[6], 0.12), { from: 0 }); K.label('岳山|Yueshan ridge', L(0.2, -1.56, 0.24), { from: 1, to: 2 }); K.label('龙池|Dragon Pool', L(0.02, -0.35, -0.1), { xray: true, from: 2 }); K.label('凤沼|Phoenix Pond', L(0.02, 1.12, -0.1), { xray: true, from: 2 }); K.label('琴轸和流苏|Pegs and tassels', L(0, -1.75, -0.5), { to: 0 });
    }
  });

  function fretAt(n) { return 1 - Math.pow(2, -n / 12); }

  H.item({
    id: 'pipa', fam: 'pluck', region: 'cn', e: '🪕', n: '琵琶|Pipa',
    what: '梨形的中国弹拨乐器，竖着抱在怀里，四根弦、三十个品位左右。可以像珍珠落玉盘，也可以像千军万马。|The pear-shaped Chinese lute, held upright in the arms, with four strings and about thirty frets. It can sound like pearls falling on a plate or like an army on the march.',
    how: '右手五个手指都戴着假指甲，向外弹、向里挑，很快地轮流弹就叫“轮指”，一个音听起来像连续不断。左手把弦按在相（琴颈上的大品）和品（面板上的竹条）上，改变弦长。弦的振动经过复手传到薄薄的桐木面板，再由半个梨形的琴背腔放大。|All five fingers of the right hand wear picks. They flick outwards and inwards, and playing them quickly one after another, the "wheel" or tremolo, makes one note seem unbroken. The left hand presses the strings onto large ledges on the neck and thin bamboo frets on the body to change their length. The string holder passes the vibration to a thin paulownia face, and the shallow pear-shaped hollow makes it louder.',
    nums: [['弦数|Strings', '4 根|4'], ['定弦|Tuning', 'A2、D3、E3、A3|A2, D3, E3, A3'], ['相和品|Ledges and frets', '常见 6 相 24–25 品|often 6 ledges and 24–25 frets'], ['音域|Range', '约 A2–E6|about A2–E6']],
    when: '约一千五百年前|about 1,500 years ago', year: 500, place: ['敦煌, 甘肃|Dunhuang, Gansu', 40.14, 94.66],
    hist: '梨形琵琶大约在南北朝时从西域经丝绸之路传入中国，唐代最流行，那时横着抱、用拨子弹。后来慢慢改成竖抱、用手指弹，品也越来越多。敦煌壁画里还有“反弹琵琶”的舞姿。|The pear-shaped lute came to China along the Silk Road around the fifth or sixth century. It was the great favourite of the Tang dynasty, when it was held sideways and played with a plectrum. Later it was turned upright and played with the fingers, and gained more frets. Dunhuang wall paintings even show a dancer playing it behind the back.',
    famous: ['《十面埋伏》（传统琴曲）|Shi Mian Mai Fu, Ambush from Ten Sides (traditional)', '《夕阳箫鼓》（传统琴曲）|Xiyang Xiaogu, Flute and Drum at Sunset (traditional)', '《彝族舞曲》（王惠然）|Dance of the Yi People (Wang Huiran)'],
    facts: ['“琵”和“琶”原来是两个弹法：向前弹叫琵，向后挑叫琶。|The two syllables were once two strokes: "pi" is to pluck forward and "pa" to pluck back.', '白居易的诗《琵琶行》用“大珠小珠落玉盘”形容它的声音。|The Tang poet Bai Juyi compared its sound to large and small pearls falling on a jade plate.'],
    care: '弹完用软布擦弦和面板。面板是没有上漆的桐木，怕水、怕刮。放在硬盒里，避免冷热突变。|Wipe the strings and face with a soft cloth. The face is bare paulownia, easily marked by water or scratches. Keep it in a hard case away from sudden heat or cold.',
    quiz: [
      ['弹琵琶时右手戴什么？|What does the right hand wear to play the pipa?', ['假指甲|Finger picks', '手套|A glove', '戒指|Rings'], 0, '五个手指都戴，才能弹“轮指”。|All five fingers wear them, so the "wheel" tremolo is possible.'],
      ['琵琶是从哪条路传到中原的？|By which route did the pear-shaped pipa reach China?', ['南极航线|An Antarctic route', '丝绸之路|The Silk Road', '巴拿马运河|The Panama Canal'], 1, '它的亲戚是中亚和波斯的梨形琴。|Its relatives are the pear-shaped lutes of Persia and Central Asia.'],
      ['面板上一条条的竹片是做什么的？|What are the bamboo strips on the face for?', ['装饰|Decoration', '加热|Heating', '定音高的品|Frets that set the pitch'], 2, '手指按在品前面，弦就从品开始振动。|Press behind a fret and the string vibrates from that fret.']
    ],
    wiki: ['Pipa', '琵琶'], media: 'pipa instrument', rec: 'File:Pipa - sound.ogg',
    voice: { type: 'pluck', decay: 1.9, bright: 0.78, pos: 0.1, damp: 0.16, body: [[380, 4, 0.7], [780, 4, 0.7], [1600, 3, 0.5]], dry: 0.7, click: 0.42, clickF: 4200 },
    range: [45, 88], key: 2, scale: [0, 2, 4, 7, 9], maxPads: 16, padFrom: 50, base: 57, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '五声音阶原创小段|Original pentatonic phrase', bpm: 104, seq: 'A3:.25 A3:.25 A3:.25 A3:.25 D4 E4:.5 F#4:.5 A4 F#4:.5 E4:.5 D4 B3:.25 B3:.25 B3:.25 B3:.25 D4 E4 A3:2 B4:.5 A4:.5 F#4:.5 A4:.5 B4 D5 A4:.5 F#4:.5 E4:.5 F#4:.5 D4:.25 D4:.25 D4:.25 D4:.25 D4:2' },
    chain: ['假指甲弹弦|Picks flick', '琴弦振动|String', '复手与面板|Holder & face', '梨形琴腔|Pear-shaped hollow', '清脆的声音|Bright sound'],
    view: { cam: [-1.0, 2.35, 5.1], at: [0, 1.93, 0] },
    steps: [
      { c: '琵琶竖着抱在怀里。右手五指向外弹、向里挑，左手在琴颈上按弦。|The pipa is held upright. The right-hand fingers flick outwards and inwards; the left presses the neck.', chain: 0 },
      { c: '弦从左手按住的品一直振动到下面的“复手”。|The string vibrates from the pressed fret down to the string holder at the bottom.', chain: 1, cam: [-0.7, 1.9, 3.1], at: [0, 1.4, 0.15] },
      { c: '复手粘在桐木面板上，把振动交给它。面板背后有几条音梁撑着。|The holder is glued to the paulownia face and hands it the vibration. Bars behind support the thin wood.', chain: 2, xray: true, cam: [-1.6, 1.4, 2.8], at: [0, 1.0, 0.0] },
      { c: '琴背是一整块硬木挖成的浅碗，里面的空气一起共鸣，出音孔藏在复手下面。|The back is a shallow bowl carved from one block of hardwood. Its air resonates; the small sound hole hides under the holder.', chain: 3, xray: true, cam: [2.1, 1.7, 2.6], at: [0, 1.05, -0.05] },
      { c: '声音从面板直接弹出来，又亮又快。点音符，看手指按到哪一个品。|The sound springs straight from the face, bright and quick. Tap the notes and see which fret the finger goes to.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m;
      K.stage({ paint: '#eadbd0', floor: '#8b5a3b', kind: 'rug', rug: '#9c3b35', trim: '#e8c98a' });
      /* round stool behind */
      K.cyl(0.55, 0.5, 0.1, W.rosewood(), [0.15, 1.02, -1.3]); K.cyl(0.5, 0.5, 0.07, W.felt('#b98b3c'), [0.15, 1.1, -1.3]); for (var i = 0; i < 5; i++) { var a = i * 1.257; K.tube([[0.15 + Math.cos(a) * 0.45, 1, -1.3 + Math.sin(a) * 0.45], [0.15 + Math.cos(a) * 0.58, 0.55, -1.3 + Math.sin(a) * 0.58], [0.15 + Math.cos(a) * 0.45, 0.05, -1.3 + Math.sin(a) * 0.45]], 0.045, W.rosewood()); } K.torus(0.45, 0.045, W.rosewood(), [0.15, 0.06, -1.3], { rx: Math.PI / 2 });
      var all = K.group([0, 0.0, 0.1]); all.rotation.set(-0.1, -0.2, 0.05);
      /* simple padded rest under it */
      K.cyl(0.3, 0.36, 0.14, W.rosewood(), [0, 0.07, 0.1]); K.cyl(0.28, 0.28, 0.05, W.felt('#5b2630'), [0, 0.16, 0.1]);
      var rows = halfOutline([[[0, 0.2], [0.24, 0.225], [0.42, 0.34], [0.52, 0.56], [0.54, 0.78], [0.5, 1.04], [0.42, 1.32], [0.33, 1.58], [0.245, 1.82], [0.185, 2.02], [0.165, 2.14]]], 60); rows.push([0.158, 2.2]);
      var face = paint(512, 1024, function (g, w, h) { grain(g, w, h, '#ddb37a', '#a97440', '#f0d3a2', 60, 10, 0.6); g.strokeStyle = 'rgba(90,50,20,.35)'; g.lineWidth = 1.2; for (var i = 1; i < 6; i++) { g.beginPath(); g.moveTo(i * w / 6, 0); g.lineTo(i * w / 6, h); g.stroke(); } });
      var back = varnish(paint(256, 256, function (g, w, h) { grain(g, w, h, '#6a2f1a', '#2f1009', '#95502c', 80, 16, 0.6); }));
      plate(K, rows, function (u) { return 0.03 + 0.015 * (1 - u * u); }, varnish(face, { roughness: 0.5, clearcoat: 0.25 }), { p: all, shell: true });
      plate(K, rows, function (u, y) { var t = clamp((y - 0.2) / 2, 0, 1); return -0.02 - (0.17 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.12)) + 0.06 * t) * Math.pow(Math.max(0, 1 - u * u), 0.55); }, back, { p: all, back: true }); ribs(K, rows, -0.022, 0.032, back, { p: all, shell: true });
      /* neck, bent-back pegbox and carved ruyi head */
      sweep(K, [[0, 2.15, -0.025], [0, 2.75, -0.03]], function () { return [0.155, 0.065, 0.1]; }, back, { p: all, pow: 2.6 });
      sweep(K, [[0, 2.74, -0.03], [0, 2.95, -0.07], [0, 3.2, -0.16], [0, 3.36, -0.2]], tab([[0, 0.155, 0.07, 0.09], [0.4, 0.12, 0.08, 0.08], [1, 0.1, 0.06, 0.07]]), back, { p: all, pow: 4 });
      K.box(0.1, 0.36, 0.03, M.matte('#1a0b06'), [0, 3.02, -0.012], { p: all, rx: -0.33 });
      var hd = K.group([0, 3.38, -0.16], { p: all, rx: -0.12 }), bone = W.ivory();
      K.body(K.smooth(K.mirror([[0, -0.08], [0.09, -0.06], [0.12, 0.04], [0.2, 0.06], [0.27, 0.15], [0.25, 0.26], [0.16, 0.27], [0.14, 0.33], [0.08, 0.42], [0, 0.45]]), 90), 0.11, back, back, [0, 0, 0], { p: hd, bevel: 0.03 });
      K.body(K.smooth(K.mirror([[0, 0.02], [0.05, 0.05], [0.1, 0.11], [0.17, 0.13], [0.2, 0.19], [0.14, 0.215], [0.1, 0.26], [0.05, 0.34], [0, 0.365]]), 80), 0.03, M.gloss('#a8d0ae'), M.gloss('#8bbb95'), [0, 0, 0.06], { p: hd }); K.ball(0.035, W.gold(), [0, 0.17, 0.08], { p: hd, s: [1, 1, 0.5] });
      [[-1, 2.9, -0.05], [1, 2.98, -0.075], [-1, 3.08, -0.115], [1, 3.17, -0.145]].forEach(function (p) {
        var d = p[0]; K.rod([-d * 0.1, p[1], p[2]], [d * 0.16, p[1], p[2]], 0.025, back, { p: all }); K.lathe([[0.026, 0], [0.045, 0.03], [0.036, 0.12], [0.058, 0.3], [0.05, 0.38], [0.02, 0.41], [0, 0.412]], back, [d * 0.12, p[1], p[2]], { p: all, rz: -d * Math.PI / 2, seg: 8 }); K.ball(0.022, bone, [d * 0.54, p[1], p[2]], { p: all });
      });
      /* string length, six ledges and twenty-four bamboo frets */
      var NY = 2.72, BY = 0.5, SL = NY - BY, zs = function (y) { return lerp(0.155, 0.135, (y - BY) / SL); };
      for (var n = 1; n <= 30; n++) {
        var y = NY - SL * fretAt(n), z = zs(y);
        if (n <= 6) K.body([[-0.13, 0.04], [0.13, 0.04], [0.09, z - 0.012], [-0.09, z - 0.012]], 0.085 - n * 0.004, bone, bone, [0, y - 0.03, 0], { p: all, rx: Math.PI / 2, bevel: 0.012 });
        else { var fw = n < 14 ? 0.15 : 0.15 - (n - 14) * 0.0035; K.box(fw * 2, 0.022, z - 0.05, W.bamboo('#d9bd7c'), [0, y - 0.008, 0.042 + (z - 0.05) / 2], { p: all, r: 0.006 }); }
      }
      K.box(0.27, 0.04, 0.12, bone, [0, NY + 0.01, 0.085], { p: all });
      /* fushou: the string holder */
      K.body(K.smooth(K.mirror([[0, 0], [0.18, 0.0], [0.25, 0.05], [0.21, 0.14], [0, 0.16]]), 60), 0.07, W.bamboo('#b98a4a'), back, [0, BY - 0.15, 0.085], { p: all });
      var opens = [45, 50, 52, 57], strings = opens.map(function (m, i) {
        var q = i - 1.5, B = [q * 0.105, BY, zs(BY)], A = [q * 0.055, NY, zs(NY)], r = 0.0098 - i * 0.0016, mt = i < 3 ? W.nylon('#e9e4d2') : W.steelString();
        K.rod(A, [q * 0.035, [2.9, 3.08, 3.17, 2.98][i], [-0.01, -0.06, -0.09, -0.03][i]], r, mt, { p: all, cast: false }); K.torus(0.018, 0.006, mt, [q * 0.105, BY - 0.02, zs(BY) - 0.02], { p: all, cast: false });
        return K.string(A, B, r, mt, { p: all, amp: 0.045, damp: 2, phase: i * 1.6, ref: { m: m }, hit: 0.045 });
      });
      var ins = K.group(null, { p: all }), yl = M.plastic('#f0b64a'); [[0.85, 0.9], [1.25, 0.75], [1.62, 0.5]].forEach(function (p) { K.box(p[1], 0.045, 0.06, yl, [0, p[0], 0], { p: ins }); }); K.rod([0, 1.05, -0.17], [0, 1.05, 0.02], 0.03, yl, { p: ins }); K.torus(0.045, 0.012, M.glow('#e8740c', 0.7), [0, 0.42, 0.03], { p: ins }); K.onlyXray(ins);
      var lh = K.hand([0, 0, 0], { pose: 'curl', p: all, s: 0.9 }); lh.rotation.set(Math.PI / 2, 0, -0.1);
      var st = stopping(K, S, strings, opens, lh, { rest: 0.05, off: [0, 0.015, 0.02], open: [0.12, 0, 0.08] });
      /* right hand with five picks: the fingers flick across the string */
      var rg = K.group([0, 0, 0], { p: all }), rh = K.hand([0, 0, 0], { pose: 'curl', p: rg, s: 0.95, left: true }); rh.rotation.set(Math.PI / 2, 0, Math.PI - 0.45); rh.rotation.order = 'ZYX';
      [[0, 0, 0], [0.02, 0, 0.09], [0.04, 0, 0.18], [0.07, 0, 0.265]].forEach(function (p) { K.ball(0.038, W.nylon('#d9a95a'), [p[0] - 0.015, p[1] - 0.03, p[2]], { p: rh.hand, s: [0.7, 1.5, 0.9] }); });
      var pt = 9, g3 = new T.Vector3(); K.onHit(function () { pt = 0; });
      K.on(function (S) { pt += S.dt; var s = strings[st.cur]; g3.copy(s.B).lerp(s.A, 0.17); var k = pt < 0.5 ? Math.sin(pt * 38) * Math.exp(-pt * 6) : 0; g3.x += -0.03 + k * 0.1; g3.z += 0.05 + Math.abs(k) * 0.05; rg.position.lerp(g3, S.force ? 1 : Math.min(1, S.dt * 22)); rh.hand.rotation.z = k * 0.25; });
      K.air([[0.05, 0.4, -0.06], [0, 1.0, -0.09], [0, 1.9, -0.06]], 0.3, { p: all, size: 0.075, n: 240 });
      K.sound([0, 0.95, 0.25], { p: all, move: [0, 0.1, 1.6], r0: 0.25, r1: 1.2 });
      K.hitBox(0.9, 1.1, 0.03, [0, 0.8, 0.02], { m: 57 }, { p: all });
      all.updateMatrixWorld(true); var L = function (x, y, z) { return all.localToWorld(new T.Vector3(x, y, z)).toArray(); };
      K.label('相（六个大品）|Xiang: six ledges', L(0.12, 2.35, 0.12), { from: 1 }); K.label('品（竹条）|Bamboo frets', L(0.16, 1.4, 0.1), { from: 1 }); K.label('复手|String holder', L(0.2, 0.42, 0.12), { from: 1, to: 2 }); K.label('假指甲|Finger picks', L(-0.3, 0.8, 0.3), { to: 0 }); K.label('如意琴头|Carved head', L(0.2, 3.6, -0.1), { to: 0 }); K.label('音梁|Support bars', L(-0.3, 1.25, 0), { xray: true });
    }
  });

  H.item({
    id: 'zhongruan', fam: 'pluck', region: 'cn', e: '🌕', n: '中阮|Zhongruan',
    what: '圆圆的琴身像满月，四根弦、二十四个品。它是民族乐团里温暖的中低音，有点像吉他。|A lute with a round body like the full moon, four strings and twenty-four frets. It is the warm middle voice of the Chinese orchestra, a little like a guitar.',
    how: '右手用拨片或指甲拨弦，弦的振动经过琴码传到圆形的桐木面板。面板又大又薄，像一面木头做的鼓，琴箱里的空气从两个圆音孔进出，声音圆润、余音长。左手按在金属品上，每往琴身走一格，音就高半音。|The right hand plucks with a pick or nails, and the bridge passes the vibration to the round paulownia face. Large and thin, the face works like a wooden drum, and air moves in and out through two round holes, giving a mellow, long-ringing tone. The left hand presses behind metal frets: each step towards the body raises the note by a semitone.',
    nums: [['弦数|Strings', '4 根|4'], ['定弦|Tuning', 'G2、D3、G3、D4|G2, D3, G3, D4'], ['品数|Frets', '24 个（十二平均律）|24 (equal semitones)'], ['音域|Range', '约 G2–D6|about G2–D6']],
    when: '约一千七百年前已有阮咸|the ruanxian: about 1,700 years ago', year: 260, place: ['南京（竹林七贤砖画）|Nanjing (Seven Sages tomb bricks)', 32.06, 118.8],
    hist: '晋代名士阮咸擅长弹一种圆身直颈的琴，后人就用他的名字叫它“阮咸”，简称“阮”。南京出土的砖画上能看到他弹琴的样子。二十世纪，乐器师傅把它改良成高、中、低几种大小，放进民族乐团。|Ruan Xian, a scholar of the Jin dynasty, was so good at this round-bodied, straight-necked lute that it took his name. Tomb bricks found in Nanjing show him playing. In the 1900s makers developed high, middle and low sizes for the modern Chinese orchestra.',
    famous: ['《云南回忆》（刘星）|Reminiscences of Yunnan, zhongruan concerto (Liu Xing)', '《丝路驼铃》（宁勇）|Camel Bells on the Silk Road (Ning Yong)', '民族管弦乐团的中音伴奏|Middle parts in the Chinese orchestra'],
    facts: ['它是少数用真人名字命名的乐器之一。|It is one of the few instruments named after a real person.', '日本奈良的正仓院还保存着唐代的螺钿阮咸。|The Shōsō-in treasure house in Nara, Japan, still keeps Tang-period ruanxian inlaid with mother-of-pearl.'],
    care: '擦净琴弦和品上的汗，避免面板受潮。长时间不弹可以把弦稍微放松，竖放在琴架上。|Wipe sweat from strings and frets and keep the face dry. Loosen the strings a little if you will not play for long, and stand it on a rack.',
    quiz: [
      ['中阮的琴身是什么形状？|What shape is the body of the zhongruan?', ['圆形，像月亮|Round, like the moon', '梨形|Pear-shaped', '三角形|Triangular'], 0, '梨形的是琵琶。|The pear-shaped one is the pipa.'],
      ['“阮”这个名字从哪里来？|Where does the name "ruan" come from?', ['一座山|A mountain', '一位叫阮咸的人|A man named Ruan Xian', '一种木头|A kind of wood'], 1, '他是晋代“竹林七贤”之一。|He was one of the Seven Sages of the Bamboo Grove.'],
      ['手指往琴身方向移一个品，音会怎样？|Move one fret towards the body: what happens?', ['低八度|An octave lower', '不变|No change', '高半音|A semitone higher'], 2, '弦短了一点，音就高半音。|The string is a little shorter, so the note is a semitone higher.']
    ],
    wiki: ['Zhongruan', '中阮'], media: 'zhongruan ruan instrument',
    voice: { type: 'pluck', decay: 2.8, bright: 0.52, pos: 0.18, damp: 0.3, body: [[140, 3, 0.9], [260, 3, 0.8], [560, 3, 0.4]], dry: 0.75, click: 0.2, clickF: 2400 },
    range: [43, 86], key: 7, maxPads: 16, padFrom: 48, base: 55, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '《友谊地久天长》（苏格兰民歌）|Auld Lang Syne (Scottish folk tune)', bpm: 96, seq: 'D3 G3:1.5 G3:.5 G3 B3 A3:1.5 G3:.5 A3 B3 G3:1.5 G3:.5 B3 D4 E4:3 E4 D4:1.5 B3:.5 B3 G3 A3:1.5 G3:.5 A3 B3 G3:1.5 E3:.5 E3 D3 G3:3' },
    chain: ['拨片拨弦|Pick plucks', '琴弦振动|String', '琴码与圆面板|Bridge & round face', '圆琴箱|Round body', '两个音孔|Two sound holes'],
    view: { cam: [0.9, 2.3, 5.3], at: [0, 1.93, 0] },
    steps: [
      { c: '像抱吉他那样斜抱着弹。右手拿拨片拨弦，左手在直直的琴颈上按品。|It is held across the body like a guitar. The right hand plucks with a pick and the left presses the straight, fretted neck.', chain: 0 },
      { c: '弦被拨到一边再放开，就在品和琴码之间来回摆。|Pulled aside and let go, the string swings to and fro between the fret and the bridge.', chain: 1, cam: [0.7, 1.9, 3.2], at: [0, 1.45, 0.1] },
      { c: '琴码把振动交给大大的圆面板，它像一面木头鼓。背后有音梁和音柱。|The bridge hands the vibration to the large round face, which acts like a wooden drum. Bars and a post stand behind it.', chain: 2, xray: true, cam: [1.5, 1.35, 2.9], at: [0, 0.95, 0] },
      { c: '圆琴箱里的空气一起动，低音特别温暖。|The air in the round body moves too and makes the low notes especially warm.', chain: 3, xray: true, cam: [-2.3, 1.6, 2.9], at: [0, 1.0, 0] },
      { c: '声音从两个圆音孔和面板传出。试试一格一格往上弹。|Sound leaves through the two round holes and the face. Try climbing the notes step by step.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m;
      K.stage({ paint: '#cfdbe0', floor: '#9b6840', kind: 'wood' });
      /* pale full moon on the wall, as in old paintings of the ruan */
      K.mesh(new T.CircleGeometry(1.5, 56), M.matte('#f3ecd2'), [0.35, 2.7, -3.17], { cast: false });
      K.tube([[-3, 0.8, -3.1], [-1.7, 1.7, -3.1], [-0.9, 2.05, -3.1], [-0.2, 2.75, -3.1]], 0.05, W.rosewood(), { cast: false }); K.tube([[-1.5, 1.8, -3.1], [-1.0, 2.6, -3.1], [-0.9, 3.3, -3.1]], 0.03, W.rosewood(), { cast: false });
      for (var q = 0; q < 11; q++) { var bx = -1.7 + q * 0.16, by2 = 1.75 + q * 0.1 + (q % 3) * 0.16; if (q > 7) { bx = -1.0; by2 = 2.2 + (q - 7) * 0.33; } for (var u = 0; u < 5; u++) K.ball(0.055, M.matte('#d96a7e'), [bx + Math.cos(u * 1.257) * 0.07, by2 + Math.sin(u * 1.257) * 0.07, -3.06], { s: [1, 1, 0.4], cast: false }); K.ball(0.03, M.matte('#f2d06b'), [bx, by2, -3.03], { cast: false }); }
      var all = K.group([0.0, 0.06, 0.1]); all.rotation.set(-0.1, 0.12, 0.09);
      /* low rest */
      K.box(0.75, 0.12, 0.6, W.rosewood(), [0.05, 0.06, 0.12]); K.box(0.6, 0.08, 0.4, W.felt('#2f5d6b'), [0.05, 0.14, 0.12]);
      var cy = 0.98, R = 0.8, D = 0.13, rows = []; for (var i = 0; i <= 60; i++) { var a = -Math.PI / 2 + Math.PI * i / 60; rows.push([Math.max(0, Math.cos(a) * R), cy + Math.sin(a) * R]); }
      var H1 = [[-0.4, cy + 0.27], [0.4, cy + 0.27]], hr = 0.135;
      var tx = paint(512, 512, function (g, w, h) {
        grain(g, w, h, '#d8a868', '#a26c36', '#efcd98', 70, 8, 0.55); var c = w / 2, s = c / R;
        g.strokeStyle = '#2b130a'; g.lineWidth = 13; g.beginPath(); g.arc(c, c, c - 7, 0, 7); g.stroke(); g.strokeStyle = '#f0e2bf'; g.lineWidth = 3; g.beginPath(); g.arc(c, c, c - 17, 0, 7); g.stroke();
        H1.forEach(function (p) { var x = c + p[0] * s, y = c - (p[1] - cy) * s; g.fillStyle = '#3a190d'; g.beginPath(); g.arc(x, y, hr * s + 9, 0, 7); g.fill(); g.strokeStyle = '#f0e2bf'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, hr * s + 5, 0, 7); g.stroke(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(x, y, hr * s, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; });
      });
      var red = varnish(paint(256, 256, function (g, w, h) { grain(g, w, h, '#74341d', '#36130a', '#a3582f', 80, 14, 0.55); }));
      plate(K, rows, function (u, y) { var t = (y - cy) / R; return D + 0.025 * (1 - u * u) * (1 - t * t); }, varnish(tx, { alphaTest: 0.5, roughness: 0.45, clearcoat: 0.35 }), { p: all, shell: true }); plate(K, rows, function (u, y) { return D - 0.04; }, M.matte('#1c0e07', { side: T.DoubleSide }), { p: all, shell: true, cast: false, cols: 8 });
      plate(K, rows, function (u, y) { var t = (y - cy) / R; return -D - 0.02 * (1 - u * u) * (1 - t * t); }, red, { p: all, back: true }); ribs(K, rows, -D, D, red, { p: all, shell: true });
      [D, -D].forEach(function (z) { K.torus(R, 0.018, W.rosewood(), [0, cy, z], { p: all, shell: z > 0 }); });
      /* a carved bird-and-cloud fretwork in each sound hole */
      H1.forEach(function (p, j) { var g = K.group([p[0], p[1], D + 0.012], { p: all }), m = W.rosewood(), s = j ? 1 : -1; if (s < 0) g.rotation.y = Math.PI;
        K.tube([[-0.13, -0.03, 0], [-0.05, -0.05, 0], [0.02, 0.0, 0], [0.07, 0.06, 0], [0.13, 0.04, 0]], 0.012, m, { p: g }); K.tube([[-0.03, -0.045, 0], [-0.09, 0.05, 0], [-0.04, 0.12, 0]], 0.01, m, { p: g }); K.tube([[0.0, -0.01, 0], [-0.02, 0.06, 0], [0.04, 0.125, 0]], 0.01, m, { p: g }); K.tube([[-0.1, -0.09, 0], [-0.02, -0.12, 0], [0.04, -0.07, 0], [0.1, -0.09, 0]], 0.01, m, { p: g }); K.ball(0.02, m, [0.075, 0.06, 0], { p: g }); });
      /* neck, fingerboard, frets, head */
      var top = cy + R; sweep(K, [[0, top - 0.05, 0.03], [0, top + 0.1, 0.06], [0, 2.95, 0.07]], tab([[0, 0.12, 0.09, 0.14], [0.2, 0.1, 0.075, 0.09], [1, 0.092, 0.07, 0.07]]), red, { p: all, pow: 2.4 });
      var NY = 2.86, BY = 0.62, SL = NY - BY, zf = 0.185, fe = NY - SL * fretAt(24) - 0.05;
      K.box(0.2, NY - fe, 0.04, W.ebony(), [0, (NY + fe) / 2, zf - 0.02], { p: all, r: 0.012 });
      for (var n = 1; n <= 24; n++) K.rod([-0.098, NY - SL * fretAt(n), zf + 0.004], [0.098, NY - SL * fretAt(n), zf + 0.004], 0.0085, W.silver(), { p: all, cast: false });
      var pl = pearl(K); [3, 5, 7, 9, 12, 15, 17].forEach(function (n) { var y = NY - SL * (fretAt(n) + fretAt(n - 1)) / 2; (n === 12 ? [-0.05, 0.05] : [0]).forEach(function (x) { K.cyl(0.014, 0.014, 0.006, pl, [x, y, zf + 0.001], { p: all, rx: Math.PI / 2, cast: false }); }); });
      K.box(0.2, 0.035, 0.06, W.ivory(), [0, NY + 0.012, zf], { p: all });
      sweep(K, [[0, 2.9, 0.07], [0, 3.15, 0.03], [0, 3.42, -0.06]], tab([[0, 0.1, 0.06, 0.07], [0.4, 0.12, 0.055, 0.07], [1, 0.11, 0.05, 0.06]]), red, { p: all, pow: 5 }); K.box(0.1, 0.36, 0.03, M.matte('#1a0b06'), [0, 3.14, 0.077], { p: all, rx: -0.24 });
      var hd = K.group([0, 3.5, -0.06], { p: all, rx: -0.2 }); K.body(K.smooth(K.mirror([[0, -0.12], [0.1, -0.1], [0.13, 0.0], [0.21, 0.05], [0.19, 0.15], [0.1, 0.15], [0.08, 0.23], [0, 0.27]]), 70), 0.1, red, red, null, { p: hd, bevel: 0.025 }); K.body(K.ellipsePts(0.07, 0.07, 30), 0.03, M.gloss('#d9ead7'), M.gloss('#bcd6bd'), [0, 0.06, 0.05], { p: hd });
      [[-1, 3.0], [1, 3.06], [-1, 3.2], [1, 3.27]].forEach(function (p) { var d = p[0], z = 0.05 - (p[1] - 2.95) * 0.27; K.rod([-d * 0.1, p[1], z], [d * 0.17, p[1], z], 0.022, W.ebony(), { p: all }); K.lathe([[0.024, 0], [0.045, 0.02], [0.034, 0.09], [0.055, 0.22], [0.02, 0.29], [0, 0.292]], W.ebony(), [d * 0.12, p[1], z], { p: all, rz: -d * Math.PI / 2, seg: 10 }); K.ball(0.02, W.ivory(), [d * 0.425, p[1], z], { p: all }); });
      /* bridge that also holds the strings */
      var br = K.body(K.smooth(K.mirror([[0, 0], [0.2, 0], [0.27, 0.05], [0.18, 0.085], [0, 0.09]]), 50), 0.09, W.rosewood(), W.rosewood(), [0, BY - 0.06, D + 0.06], { p: all }); K.box(0.34, 0.02, 0.05, W.ivory(), [0, BY, D + 0.075], { p: all });
      var opens = [43, 50, 55, 62], strings = opens.map(function (m, i) {
        var q = i - 1.5, B = [q * 0.082, BY, D + 0.105], A = [q * 0.046, NY, zf + 0.034], r = 0.0105 - i * 0.0019, mt = i < 3 ? W.bronzeString() : W.steelString();
        K.rod(A, [q * 0.03, [3.0, 3.2, 3.27, 3.06][i], [0.09, 0.04, 0.02, 0.075][i]], r, mt, { p: all, cast: false }); K.rod(B, [q * 0.082, BY - 0.08, D + 0.06], r, mt, { p: all, cast: false });
        return K.string(A, B, r, mt, { p: all, amp: 0.045, damp: 1.6, phase: i * 1.6, ref: { m: m }, hit: 0.038 });
      });
      var ins = K.group(null, { p: all }), yl = M.plastic('#f0b64a'); [[0.72, 1.35], [1.02, 1.5], [1.42, 1.15]].forEach(function (p) { K.box(p[1], 0.05, 0.07, yl, [0, p[0], D - 0.04], { p: ins }); }); K.rod([0.15, 0.62, -D], [0.15, 0.62, D], 0.035, yl, { p: ins }); K.onlyXray(ins);
      var lh = K.hand([0, 0, 0], { pose: 'curl', p: all, s: 0.88 }); lh.rotation.set(Math.PI / 2, 0, -0.1);
      var st = stopping(K, S, strings, opens, lh, { rest: 0.05, off: [0, 0.015, 0.02], open: [0.12, 0, 0.08] });
      var rg = K.group(null, { p: all }), rh = K.hand([0, 0, 0], { pose: 'pinch', p: rg, s: 0.95, left: true }); rh.rotation.order = 'ZYX'; rh.rotation.set(Math.PI / 2 - 0.2, 0, Math.PI + 0.35);
      K.extrude([[-0.05, 0.05], [0.05, 0.05], [0.012, -0.075], [-0.012, -0.075]], 0.012, M.gloss('#d98a2b'), [0.0, -0.0, -0.03], { p: rg, rx: Math.PI / 2 });
      var pt = 9, gg = new T.Vector3(), way = 1; K.onHit(function () { pt = 0; way = -way; });
      K.on(function (S) { pt += S.dt; var s = strings[st.cur], u = Math.min(1, pt / 0.16); gg.copy(s.B).lerp(s.A, 0.2); gg.x += way * lerp(-0.06, 0.05, u); gg.z += 0.07 + 0.03 * Math.sin(Math.PI * u); rg.position.lerp(gg, S.force ? 1 : Math.min(1, S.dt * 24)); });
      K.air([[0, 0.3, 0], [0, 0.98, 0], [0, 1.65, 0]], 0.62, { p: all, size: 0.08, n: 300 });
      H1.forEach(function (p) { K.sound([p[0], p[1], D + 0.05], { p: all, move: [p[0] * 0.5, 0.15, 1.4], r0: 0.13, r1: 0.8 }); });
      K.hitBox(1.4, 1.4, 0.04, [0, cy, 0.05], { m: 55 }, { p: all });
      all.updateMatrixWorld(true); var L = function (x, y, z) { return all.localToWorld(new T.Vector3(x, y, z)).toArray(); };
      K.label('金属品|Metal frets', L(0.1, 2.2, 0.2), { to: 1 }); K.label('音孔|Sound hole', L(0.4, cy + 0.27, 0.2), { from: 3 }); K.label('琴码|Bridge', L(0.25, BY - 0.02, 0.22), { from: 1, to: 2 }); K.label('圆月形琴身|Moon-shaped body', L(0.6, 0.55, 0.15), { to: 0 }); K.label('音梁|Support bars', L(-0.5, 1.02, 0.05), { xray: true }); K.label('音柱|Post', L(0.15, 0.62, -0.05), { xray: true });
    }
  });

  H.item({
    id: 'yangqin', fam: 'pluck', region: 'cn', e: '🦋', n: '扬琴|Yangqin',
    what: '梯形的木箱上绷着一百多根钢弦，用两根细细的竹槌敲。琴声清亮，像泉水叮咚。|A trapezoid wooden box strung with more than a hundred steel strings and struck with two slender bamboo beaters. It sounds clear, like a spring of water.',
    how: '竹槌头包着橡皮，敲一下马上弹起来，弦就自由振动。每个音由几根同音的弦一起响，所以声音亮。弦压在长条琴码上，琴码把振动传到面板，扁琴箱里的空气一起共鸣，声音从面板和雕花音窗传出。竹槌又轻又有弹性，可以敲得像下雨一样密。|The bamboo beaters have rubber-covered heads that hit and bounce straight off, leaving the strings free to ring. Several strings tuned alike sound together for each note, which makes it bright. The strings press on long bridges that pass the vibration to the soundboard; the air in the flat box resonates, and sound leaves from the board and the carved windows. The light, springy beaters can play as fast as falling rain.',
    nums: [['弦数|Strings', '一百多根|over 100'], ['每个音|Per note', '一般 2–5 根弦|usually 2–5 strings'], ['音域|Range', '约 G2–G6 或更宽|about G2–G6 or more'], ['琴宽|Width', '约 100–130 cm|about 100–130 cm']],
    when: '约四百年前传入|arrived about 400 years ago', year: 1600, place: ['广州, 广东|Guangzhou, Guangdong', 23.13, 113.26],
    hist: '扬琴的祖先是西亚一带的“桑图尔”类敲弦琴。明代末年经海路传到广东沿海，起初叫“洋琴”，后来写成“扬琴”。它很快成为广东音乐、江南丝竹和各地说唱的伴奏乐器。|Its ancestors are the struck zithers of West Asia, like the santur. It reached the Guangdong coast by sea in the late Ming dynasty and was first written "foreign qin". It soon joined Cantonese music, silk-and-bamboo ensembles and storytelling all over China.',
    famous: ['《旱天雷》（广东音乐）|Han Tian Lei, Thunder in a Dry Season (Cantonese music)', '《将军令》（传统曲）|Jiang Jun Ling, The General\'s Command (traditional)', '《黄河船夫》（扬琴独奏曲）|Boatmen of the Yellow River (yangqin solo)'],
    facts: ['它有许多亲戚：伊朗的桑图尔、匈牙利的钦巴龙、欧洲的扬琴类民间琴。|It has many cousins: the Iranian santur, the Hungarian cimbalom and the hammered dulcimers of Europe.', '在民族乐团里，它常坐在正中间，把其他乐器“粘”在一起。|In a Chinese orchestra it often sits in the centre and binds the other instruments together.'],
    care: '弦多，要定期用扳手调音。盖好防尘布；钢弦怕手汗和潮气，会生锈。竹槌不要压弯。|With so many strings it needs regular tuning with a key. Keep it covered; steel strings rust from sweat and damp. Do not leave the beaters bent.',
    quiz: [
      ['扬琴用什么敲？|What is the yangqin struck with?', ['两根竹槌|Two bamboo beaters', '一把弓|A bow', '铁锤|Iron hammers'], 0, '竹子又轻又有弹性，敲完马上弹开。|Bamboo is light and springy, so it bounces off at once.'],
      ['为什么一个音有好几根弦？|Why does one note have several strings?', ['为了好看|To look nice', '声音更响更亮|For a louder, brighter sound', '怕弦断|In case one breaks'], 1, '几根同音的弦一起振动。|Several strings tuned alike vibrate together.'],
      ['扬琴的祖先来自哪里？|Where did its ancestors come from?', ['南极|Antarctica', '澳大利亚|Australia', '西亚|West Asia'], 2, '和伊朗的桑图尔是一家。|It is related to the Iranian santur.']
    ],
    wiki: ['Yangqin', '扬琴'], media: 'yangqin Chinese dulcimer',
    voice: { type: 'pluck', decay: 3.2, bright: 0.62, pos: 0.12, damp: 0.2, course: 4, body: [[260, 3, 0.6], [620, 3, 0.6], [1500, 3, 0.4]], dry: 0.8, click: 0.45, clickF: 2600 },
    range: [43, 91], key: 2, maxPads: 18, padFrom: 55, base: 62, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '《两只老虎》（法国民歌曲调）|Frère Jacques (French folk tune)', bpm: 116, seq: 'D4 E4 F#4 D4 D4 E4 F#4 D4 F#4 G4 A4:2 F#4 G4 A4:2 A4:.5 B4:.5 A4:.5 G4:.5 F#4 D4 A4:.5 B4:.5 A4:.5 G4:.5 F#4 D4 D4 A3 D4:2 D4 A3 D4:2' },
    chain: ['竹槌敲弦|Beaters strike', '几根弦同响|Strings in groups', '长条琴码|Long bridges', '扁琴箱共鸣|Flat box', '清亮的声音|Clear sound'],
    view: { cam: [0.35, 4.1, 4.9], at: [0, 1.22, -0.05] },
    steps: [
      { c: '琴平放在架子上，双手各拿一根细竹槌，左右轮流敲。|It lies flat on a stand. Each hand holds a thin bamboo beater, and they strike in turn.', chain: 0 },
      { c: '槌头一碰就弹开，几根同音的弦一起上下振动。|The head touches and bounces off, and several strings of the same pitch vibrate up and down together.', chain: 1, cam: [0.5, 2.7, 3.2], at: [0, 1.25, 0.1] },
      { c: '弦压在一排排像棋子的琴码上，琴码把振动传给面板。底下有音梁支撑。|The strings press on rows of bridges shaped like chessmen, which pass the vibration to the soundboard. Bars hold it up from below.', chain: 2, xray: true, cam: [-1.5, 2.7, 3.4], at: [0, 1.15, 0] },
      { c: '扁扁的琴箱里空气一起共鸣，从两个雕花音窗呼出来。|Air in the flat box resonates and breathes out through the two carved windows.', chain: 3, xray: true, cam: [1.9, 2.3, 3.6], at: [0, 1.1, 0] },
      { c: '低音弦长，在中间；高音弦短，在左边。点不同的音，看竹槌往哪里敲。|Low strings are long and struck in the middle; high ones are short, on the left. Tap notes and see where the beaters go.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m;
      K.stage({ paint: '#dbe3ea', floor: '#8d5c39', kind: 'rug', rug: '#355b63', trim: '#d8c48b', rw: 5 });
      var base = K.group([0, 1.12, 0]), all = K.group(null, { p: base, rx: -Math.PI / 2 + 0.16 }); /* local: x across, y away from the player, z up */
      /* butterfly-shaped body: near edge wide, far edge narrow, curved corners */
      var rows = halfOutline([[[0, -0.78], [1.3, -0.78], [1.5, -0.76], [1.58, -0.68]], [[1.58, -0.68], [1.5, -0.4], [1.36, -0.1], [1.2, 0.3], [1.1, 0.66]], [[1.1, 0.66], [1.06, 0.76], [0.96, 0.8], [0.5, 0.79], [0, 0.82]]], 30), D = 0.13;
      var halfW = function (y) { return lerp(1.4, 1.02, (y + 0.66) / 1.36); };
      var wx = 0.5, wy = 0.3, wr = 0.17, tx = paint(1024, 512, function (g, w, h) {
        var X = function (x) { return w / 2 + x / 1.58 * w / 2; }, Y = function (y) { return h - (y + 0.78) / 1.6 * h; };
        g.save(); g.translate(0, h); g.rotate(-Math.PI / 2); grain(g, h, w, '#cf9c5e', '#96632f', '#ebc78e', 90, 6, 0.5); g.restore();
        g.strokeStyle = '#7c2a1a'; g.lineWidth = 3; [0.09, 0.11].forEach(function (d) { [1, -1].forEach(function (s) { g.beginPath(); rows.forEach(function (r, i) { var x = X(Math.max(0, r[0] - d) * s), y = Y(clamp(r[1], -0.78 + d, 0.82 - d)); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); }); });
        [-wx, wx].forEach(function (x) { g.fillStyle = '#4a1f10'; g.beginPath(); g.ellipse(X(x), Y(wy), (wr + 0.03) / 1.58 * w / 2, (wr + 0.03) / 1.6 * h, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(X(x), Y(wy), wr / 1.58 * w / 2, wr / 1.6 * h, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; });
      });
      var rw = W.rosewood({ side: T.DoubleSide });
      plate(K, rows, function () { return D; }, varnish(tx, { alphaTest: 0.5 }), { p: all, shell: true, cols: 12 }); plate(K, rows, function () { return D - 0.05; }, M.matte('#1c0e07', { side: T.DoubleSide }), { p: all, shell: true, cast: false, cols: 4 }); plate(K, rows, function () { return -D; }, rw, { p: all, back: true, cols: 4 }); ribs(K, rows, -D, D, rw, { p: all, shell: true });
      var rim = rows.concat(rows.slice().reverse().map(function (r) { return [-r[0], r[1]]; })).filter(function (p, i) { return i % 2 === 0; }).map(function (p) { return [p[0], p[1], D + 0.01]; }); rim.push(rim[0]); K.tube(rim, 0.032, W.rosewood(), { p: all, seg: 200 });
      /* front panel painted with peonies and a gold line */
      var fp = paint(1024, 128, function (g, w, h) { g.fillStyle = '#5a1f14'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9b25a'; g.lineWidth = 4; g.strokeRect(12, 14, w - 24, h - 28); for (var i = 0; i < 7; i++) { var x = 110 + i * 134, y = h / 2 + (i % 2 ? 8 : -6); g.strokeStyle = '#d9b25a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 60, y + 10); g.quadraticCurveTo(x - 30, y - 30, x, y); g.stroke(); for (var k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#e58a7d' : '#f3c1ad'; g.beginPath(); g.ellipse(x + Math.cos(k * 1.047) * 12, y + Math.sin(k * 1.047) * 12, 12, 10, 0, 0, 7); g.fill(); } g.fillStyle = '#f2d06b'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.fillStyle = '#5f9a6b'; g.beginPath(); g.ellipse(x + 34, y + 10, 18, 7, -0.5, 0, 7); g.fill(); } });
      K.mesh(new T.PlaneGeometry(2.56, 0.21), varnish(fp), [0, -0.785, 0], { p: all, rx: Math.PI / 2, cast: false, shell: true });
      /* carved windows */
      [-wx, wx].forEach(function (x) { var g = K.group([x, wy, D + 0.004], { p: all }), m = W.rosewood(); K.torus(wr, 0.016, W.gold(), [0, 0, 0], { p: g }); K.torus(wr * 0.42, 0.012, m, [0, 0, 0], { p: g }); for (var k = 0; k < 6; k++) { var a = k * Math.PI / 3; K.torus(wr * 0.3, 0.01, m, [Math.cos(a) * wr * 0.68, Math.sin(a) * wr * 0.68, 0], { p: g }); } });
      /* pin blocks with tuning pins */
      var pin = W.silver(); [1, -1].forEach(function (s) { K.box(0.13, 1.42, 0.09, W.rosewood(), [s * 1.23, 0.0, D + 0.035], { p: all, rz: s * 0.275 }); });
      /* notes -> three groups: long bass strings, middle, short treble, each on its own row of bridges */
      var notes = []; for (var m = 43; m <= 91; m++) if ([2, 4, 6, 7, 9, 11, 1].indexOf(m % 12) >= 0) notes.push(m);
      var groups = [notes.slice(0, 10), notes.slice(10, 20), notes.slice(20)], bx = [0.86, 0.08, -0.62], dirn = [-1, 1, -1], strings = [], strikeAt = [], ord = [], steel = W.steelString(), bras = W.bronzeString(), tz = D + 0.13, i;
      groups.forEach(function (gr, gi) {
        gr.forEach(function (m, i) {
          var y = lerp(-0.6, 0.62, i / (gr.length - 1)) + (gi - 1) * 0.04, w = halfW(y) - 0.13, x0 = bx[gi] * (1 - 0.12 * (y + 0.6)), h = tz + [0.035, 0.0, 0.035][gi], mat = gi === 0 ? bras : steel, r = gi === 0 ? 0.0062 : 0.0045;
          var B = [x0, y, h], A = [dirn[gi] * w, y, D + 0.1], C = [-dirn[gi] * w, y, D + 0.1], s = K.string(A, B, r, mat, { p: all, amp: 0.03, damp: 1.4, phase: i, ref: { m: m }, hit: 0.03, dir: [0, 0, 1] });
          K.rod(B, C, r, mat, { p: all, cast: false }); K.rod([A[0], y + 0.017, A[2]], [B[0], y + 0.017, B[2]], r * 0.9, mat, { p: all, cast: false }); K.rod([B[0], y + 0.017, B[2]], [C[0], y + 0.017, C[2]], r * 0.9, mat, { p: all, cast: false });
          [w + 0.02, w + 0.075].forEach(function (q, z) { K.cyl(0.0085, 0.0085, 0.07, pin, [q, y + z * 0.02, D + 0.11], { p: all, rx: Math.PI / 2, cast: false, seg: 8 }); K.cyl(0.0085, 0.0085, 0.07, pin, [-q, y + z * 0.02, D + 0.11], { p: all, rx: Math.PI / 2, cast: false, seg: 8 }); });
          strings.push(s); strikeAt.push(new T.Vector3(lerp(B[0], A[0], gi === 2 ? 0.45 : 0.24), y + 0.008, lerp(B[2], A[2], 0.25))); ord.push(m);
          /* chessman bridge piece */
          K.lathe([[0.034, 0], [0.034, 0.015], [0.016, 0.04], [0.016, h - D - 0.035], [0.028, h - D - 0.012], [0.02, h - D - 0.004], [0, h - D - 0.003]], W.rosewood(), [x0, y + 0.008, D], { p: all, rx: Math.PI / 2, seg: 14 });
        });
        var b0 = bx[gi]; K.rod([b0 * 1.02, -0.68, D + 0.016], [b0 * 0.85, 0.7, D + 0.016], 0.024, W.rosewood(), { p: all });
      });
      var ins = K.group(null, { p: all }), yl = M.plastic('#f0b64a'); [-1, -0.27, 0.27, 0.95].forEach(function (x) { K.box(0.05, 1.42, 0.16, yl, [x, 0, 0], { p: ins }); }); K.onlyXray(ins);
      /* stand */
      [-1, 1].forEach(function (s) { [[0.55], [-0.5]].forEach(function (z) { K.tube([[s * 1.05, 0.95, z[0]], [s * 1.0, 0.5, z[0]], [s * 1.1, 0.03, z[0] * 1.15]], 0.05, W.rosewood()); }); K.rod([s * 1.0, 0.45, 0.55], [s * 1.0, 0.45, -0.5], 0.035, W.rosewood()); }); K.rod([-1.0, 0.45, 0], [1.0, 0.45, 0], 0.035, W.rosewood()); K.box(2.3, 0.07, 0.09, W.rosewood(), [0, 0.95, 0.55]); K.box(2.1, 0.07, 0.09, W.rosewood(), [0, 1.08, -0.5]);
      /* two bamboo beaters: long flat springy strips with a rubber-tipped head, held between finger and thumb */
      var bb = W.bamboo('#dfc27c'), beat = [-1, 1].map(function (s) {
        var g = K.group([s * 0.4, 0, 0.35], { p: all }), turn = K.group(null, { p: g }); turn.rotation.z = s * 0.3; /* handles spread outwards, toward the player */
        var piv = K.group([0, -1.12, 0.1], { p: turn });
        sweep(K, [[0, 0.0, 0], [0, 0.45, 0.02], [0, 0.9, 0.0], [0, 1.08, -0.045]], tab([[0, 0.03, 0.012], [0.3, 0.012, 0.01], [0.85, 0.011, 0.008], [1, 0.02, 0.014]]), bb, { p: piv, seg: 26 });
        K.body(K.ellipsePts(0.026, 0.06, 20), 0.05, K.m.rubber('#7c2f28'), K.m.rubber('#7c2f28'), [0, 1.12, -0.07], { p: piv, bevel: 0.012 });
        var hw = K.group([0, 0.2, 0.0], { p: piv }); hw.rotation.z = -Math.PI / 2; var hh = K.hand([0, 0, 0], { pose: 'pinch', p: hw, s: 0.8, left: s < 0 }); hh.rotation.x = Math.PI / 2;
        return { g: g, piv: piv, t: 9, goal: new T.Vector3(s * 0.4, -0.1, 0.26), side: s };
      }), turnNo = 0;
      K.onHit(function (pad) {
        var m = pad.m != null ? pad.m : 62, b = 0; ord.forEach(function (n, i) { if (n <= m && ord[b] <= n) b = i; });
        strings[b].pluck(1); turnNo++; var p = strikeAt[b], k = p.x < -0.75 ? 0 : p.x > 0.6 ? 1 : turnNo % 2; beat[k].t = 0; beat[k].goal.copy(p);
        var o = beat[1 - k]; o.goal.set(k ? Math.min(p.x - 0.45, -0.3) : Math.max(p.x + 0.45, 0.35), -0.12, D + 0.13);
      });
      K.on(function (S) { beat.forEach(function (b) { b.t += S.dt; b.g.position.lerp(b.goal, S.force ? 1 : Math.min(1, S.dt * 26)); var u = b.t < 0.06 ? 0 : Math.min(1, (b.t - 0.06) / 0.16); b.piv.rotation.x = 0.03 + 0.2 * (S.force && b.t < 0.2 ? 0.25 : u); }); });
      K.air([[-1.1, 0, 0], [0, 0.05, 0], [1.1, 0, 0]], 0.42, { p: all, size: 0.075, n: 320, waves: 2 });
      [-wx, wx].forEach(function (x) { K.sound([x, wy, D + 0.1], { p: all, move: [x * 0.4, 0, 1.3], r0: 0.16, r1: 0.95 }); });
      base.updateMatrixWorld(true); var L = function (x, y, z) { return all.localToWorld(new T.Vector3(x, y, z)).toArray(); };
      K.label('竹槌|Bamboo beaters', L(0.62, -0.85, 0.4), { to: 1 }); K.label('棋子形琴码|Chessman bridges', L(0.86, 0.0, 0.3), { from: 1, to: 2 }); K.label('雕花音窗|Carved sound window', L(-wx, wy, 0.2), { from: 3 }); K.label('调音钉|Tuning pins', L(1.2, 0.35, 0.25), { to: 0 }); K.label('音梁|Support bars', L(-0.27, -0.4, 0), { xray: true });
    }
  });
})();
