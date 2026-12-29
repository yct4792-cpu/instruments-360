/* Woodwinds 1: shared wind helpers (H.windKit, used by i-c1 and i-c2) + dizi, xiao, suona, sheng, hulusi, xun, serunai,
   panpipes, shakuhachi, bansuri. In every scene the instrument lives in a "frame": x runs along the tube from the mouth,
   y points out of the finger holes. */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360, V = H.V, rnd = H.rnd, clamp = H.clamp;
  var P = (H.windKit = {});

  P.frame = function (K, at, dir, nrm, p) {
    var x = V(dir).normalize(), y = V(nrm); y.addScaledVector(x, -y.dot(x)).normalize();
    var z = new T.Vector3().crossVectors(x, y), g = K.group(at, p ? { p: p } : {});
    g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
    return g;
  };
  /* third slider: longer tube, or the whole instrument bigger */
  P.stretch = function (K, g, whole, k) { K.on(function (S) { var s = 1 + (S.adj - 1) * (k || 0.7); if (whole) g.scale.setScalar(s); else g.scale.x = s; }); };
  P.polar = function (x, th, R) { return [x, Math.cos(th) * R, Math.sin(th) * R]; };
  /* label that follows a point inside a (tilted) group */
  P.tag = function (K, g, str, pos, o) { K.label(str, K.group(pos, { p: g }), o); };

  /* turned tube along x. prof = [[radius, x], ...]. In X-ray it gets its outline drawn */
  P.turned = function (K, g, prof, mat, o) {
    o = o || {};
    var m = K.lathe(prof, mat, o.at || null, { p: g, rz: -Math.PI / 2, shell: o.shell, seg: o.seg || 40, cast: o.cast });
    if (o.shell && o.line !== false) P.outline(K, g, prof, o.rings);
    return m;
  };
  var lineMat;
  P.outline = function (K, g, prof, rings) {
    lineMat = lineMat || new T.LineBasicMaterial({ color: '#1765b5', transparent: true, opacity: 0.55, toneMapped: false });
    var G = K.group(null, { p: g });
    function ln(pts) { G.add(new T.Line(new T.BufferGeometry().setFromPoints(pts.map(V)), lineMat.clone())); }
    for (var k = 0; k < 8; k++) ln(prof.map(function (q) { return P.polar(q[1], k * Math.PI / 4, q[0]); }));
    var n = rings || 7;
    for (var i = 0; i < n; i++) {
      var q = prof[Math.round(i * (prof.length - 1) / (n - 1))], c = [];
      for (var j = 0; j <= 36; j++) c.push(P.polar(q[1], j / 36 * Math.PI * 2, q[0]));
      ln(c);
    }
    K.onlyXray(G);
  };
  /* radius of a profile at x */
  P.rad = function (prof, x) {
    for (var i = 1; i < prof.length; i++) if (x <= prof[i][1]) { var a = prof[i - 1], b = prof[i], u = (x - a[1]) / ((b[1] - a[1]) || 1); return a[0] + (b[0] - a[0]) * clamp(u); }
    return prof[prof.length - 1][0];
  };
  /* a straight or gently tapering bamboo culm with raised nodes and rings below them */
  P.bamboo = function (len, r0, r1, nodes, bump) {
    var pr = [], n = 60;
    for (var i = 0; i <= n; i++) {
      var x = len * i / n, r = r0 + (r1 - r0) * i / n, b = 0;
      pr.push([r, x]);
    }
    nodes.forEach(function (nx) { [[-0.05, 0.1], [-0.022, 0.55], [-0.008, 1], [0.008, 0.95], [0.014, 0.35], [0.02, 0.7], [0.03, 0.75], [0.06, 0.1]].forEach(function (q) { var x = nx + q[0], r = r0 + (r1 - r0) * x / len; pr.push([r * (1 + (bump || 0.1) * q[1]), x]); }); });
    return pr.sort(function (a, b) { return a[1] - b[1]; });
  };

  /* a hole cut in a curved tube wall: dark opening and a lighter cut rim, both bent round the tube */
  P.hole = function (K, g, x, th, R, r, o) {
    o = o || {};
    var rx = o.rx || r, rim = o.rim || '#e9cf98';
    function patch(q0, q1, lift, mat) {
      var pos = [], idx = [], N = 28, M = 5;
      for (var i = 0; i <= M; i++) for (var j = 0; j <= N; j++) {
        var q = q0 + (q1 - q0) * i / M, a = j / N * Math.PI * 2, dz = Math.sin(a) * q * r;
        var t = P.polar(x + Math.cos(a) * q * rx, th + dz / R, R + lift); pos.push(t[0], t[1], t[2]);
      }
      for (i = 0; i < M; i++) for (j = 0; j < N; j++) { var k = i * (N + 1) + j; idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); }
      var ge = new T.BufferGeometry(); ge.setIndex(idx); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.computeVertexNormals();
      return K.mesh(ge, mat, null, { p: g, cast: false });
    }
    patch(1, 1.22, 0.004, K.m.matte(rim, { side: T.DoubleSide }));
    return patch(0, 1, 0.005, K.m.matte(o.dark || '#120c07', { side: T.DoubleSide }));
  };
  /* coils of thread or metal bands */
  P.bind = function (K, g, x, w, R, mat, o) {
    var n = Math.max(3, Math.round(w / 0.022)), pr = [[R * 0.98, x - w / 2]];
    for (var i = 0; i < n; i++) { var a = x - w / 2 + w * i / n, s = w / n; pr.push([R + 0.006, a + s * 0.1], [R + 0.014, a + s * 0.5], [R + 0.006, a + s * 0.9]); }
    pr.push([R * 0.98, x + w / 2]);
    return P.turned(K, g, pr, mat, Object.assign({ line: false, shell: true }, o || {}));
  };

  /* hanging tassel; world up/down is kept because it is put on the root */
  P.tassel = function (K, at, col, s, p) {
    s = s || 1;
    var g = K.group(at, p ? { p: p } : {}), silk = K.m.matte(col, { side: T.DoubleSide }), gold = K.mat.gold();
    K.tube([[0, 0, 0], [0.015 * s, -0.14 * s, 0], [0, -0.3 * s, 0]], 0.012 * s, silk, { p: g });
    /* flat "good luck" knot */
    [[0, 0.075], [Math.PI / 2, 0.075], [Math.PI, 0.075], [-Math.PI / 2, 0.075]].forEach(function (q) { var t = K.torus(0.05 * s, 0.013 * s, silk, [Math.cos(q[0]) * q[1] * s, (-0.38 + Math.sin(q[0]) * q[1]) * s, 0], { p: g }); t.scale.set(1, 1, 1); });
    K.ball(0.04 * s, gold, [0, -0.38 * s, 0], { p: g });
    K.cyl(0.05 * s, 0.06 * s, 0.09 * s, gold, [0, -0.53 * s, 0], { p: g });
    var f = K.group([0, -0.57 * s, 0], { p: g });
    for (var i = 0; i < 26; i++) { var a = i * 2.4, r = 0.05 * s * Math.sqrt(rnd(i)); K.rod([Math.cos(a) * r * 0.7, 0, Math.sin(a) * r * 0.7], [Math.cos(a) * r * 1.8, -0.62 * s - rnd(i + 3) * 0.05 * s, Math.sin(a) * r * 1.8], 0.011 * s, silk, { p: f, cast: i % 4 === 0 }); }
    K.on(function (S) { g.rotation.z = Math.sin(S.t * 1.7) * 0.04 + S.amp * Math.sin(S.t * 6) * 0.03; f.rotation.x = Math.sin(S.t * 1.3) * 0.07; });
    return g;
  };

  /* limb with different end radii */
  function limb(K, g, a, b, ra, rb, mat) {
    var A = V(a), B = V(b), d = B.clone().sub(A), L = d.length() || 0.001;
    var m = K.mesh(new T.CylinderGeometry(rb, ra, L, 14, 1), mat, null, { p: g });
    m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    K.mesh(new T.SphereGeometry(ra, 14, 10), mat, a, { p: g }); K.mesh(new T.SphereGeometry(rb, 14, 10), mat, b, { p: g });
    return m;
  }
  P.limb = limb;
  /* a hand round a tube. tips = contact points; n = away from the tube at the tips; side = towards the knuckles.
     o = {s, arm:[dir to elbow], cuff:colour, thumb:[point], armLen}. finger(i).set(0..1 pressed) */
  P.hand = function (K, g, tips, n, side, o) {
    o = o || {};
    var s = o.s || 1, sk = K.mat.skinTone(), nail = K.m.plastic('#f0c3a6', { roughness: 0.35 });
    var N = V(n).normalize(), D = V(side); D.addScaledVector(N, -D.dot(N)).normalize();
    var ax = new T.Vector3().crossVectors(N, D).normalize();
    var h = K.group(null, { p: g }), Tp = tips.map(V), c = new T.Vector3(); Tp.forEach(function (t) { c.add(t); }); c.multiplyScalar(1 / Tp.length);
    var along = Tp.length > 1 ? Tp[Tp.length - 1].clone().sub(Tp[0]).normalize() : new T.Vector3(1, 0, 0);
    var all = Tp.slice(), real = Tp.length;
    if (real < 4 && o.pinky !== false) all.push(Tp[real - 1].clone().addScaledVector(along, 0.13 * s).addScaledVector(N, 0.06 * s).addScaledVector(D, 0.05 * s));
    var cc = new T.Vector3(); all.forEach(function (t) { cc.add(t); }); cc.multiplyScalar(1 / all.length);
    var kn = [];
    var fs = all.map(function (t, i) {
      var flat = c.clone().addScaledVector(along, t.clone().sub(c).dot(along) * 0.35 + (i - (all.length - 1) / 2) * 0.075 * s);
      var k = flat.addScaledVector(D, (o.reach || 0.42) * s).addScaledVector(N, (o.high == null ? 0.06 : o.high) * s); kn.push(k);
      var f = K.group([k.x, k.y, k.z], { p: h });
      var r = (i === all.length - 1 && all.length === 4 ? 0.041 : 0.048) * s;
      var tip = t.clone().sub(k).addScaledVector(N, r * 0.75);
      var j1 = tip.clone().multiplyScalar(0.68).addScaledVector(N, 0.1 * s), j2 = tip.clone().multiplyScalar(0.36).addScaledVector(N, 0.13 * s);
      limb(K, f, tip, j1, r * 0.86, r, sk); limb(K, f, j1, j2, r, r * 1.08, sk); limb(K, f, j2, [0, 0, 0], r * 1.08, r * 1.25, sk);
      var nl = K.ball(r * 0.6, nail, [tip.x * 0.97 + N.x * r * 0.62, tip.y * 0.97 + N.y * r * 0.62, tip.z * 0.97 + N.z * r * 0.62], { p: f, cast: false }); nl.scale.setScalar(0.85);
      var st = { goal: i < real ? 1 : 0.4, k: 1 };
      K.on(function (S) { st.k += (st.goal - st.k) * Math.min(1, S.dt * 18); if (S.force) st.k = st.goal; f.quaternion.setFromAxisAngle(ax, (st.k - 1) * (o.lift || 0.34)); });
      return { set: function (v) { st.goal = v; }, st: st };
    });
    var wr = cc.clone().addScaledVector(D, 0.86 * s).addScaledVector(N, -0.1 * s);
    kn.forEach(function (k, i) { var e = wr.clone().addScaledVector(along, (i - (kn.length - 1) / 2) * 0.05 * s); limb(K, h, k, e, 0.062 * s, 0.075 * s, sk); });
    var pm = K.ball(0.16 * s, sk, null, { p: h }); pm.position.copy(cc).addScaledVector(D, 0.64 * s).addScaledVector(N, -0.05 * s);
    pm.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(along.clone(), N.clone(), new T.Vector3().crossVectors(along, N))); pm.scale.set(1.12, 0.62, 1.5);
    if (o.thumb) {
      var th = V(o.thumb), b = cc.clone().addScaledVector(D, 0.68 * s).addScaledVector(along, -0.12 * s).addScaledVector(N, -0.08 * s), mid = th.clone().lerp(b, 0.5).addScaledVector(N, -0.07 * s);
      limb(K, h, th, mid, 0.052 * s, 0.06 * s, sk); limb(K, h, mid, b, 0.06 * s, 0.085 * s, sk);
    }
    var arm = V(o.arm || D).normalize(), el = wr.clone().addScaledVector(arm, (o.armLen || 0.75) * s);
    limb(K, h, wr, wr.clone().addScaledVector(arm, 0.32 * s), 0.088 * s, 0.1 * s, sk);
    var cm = K.m.fabric(o.cuff || '#41658a'), cs = wr.clone().addScaledVector(arm, 0.26 * s);
    limb(K, h, cs, el, 0.135 * s, 0.17 * s, cm);
    var ring = K.torus(0.137 * s, 0.018 * s, cm, null, { p: h }); ring.position.copy(cs); ring.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), arm);
    return { g: h, f: fs, set: function (i, v) { if (fs[i]) fs[i].set(v); } };
  };

  /* fingering: which holes are open for a note. o = {closed: midi with every hole covered, steps, N holes, hands:[[hand, firstHole, count]], x:[hole x], start, end, keys:[fn(k)]} */
  P.control = function (K, S, o) {
    var c = { n: o.N, reg: 1, f: 1, goal: 1 };
    c.set = function (m) {
      var rel = Math.max(0, m - o.closed), span = o.span || 12, oct = Math.floor(rel / span), q = rel - oct * span, open = 0;
      for (var i = 0; i < o.steps.length; i++) if (o.steps[i] <= q + 0.01) open = Math.min(i, o.N);
      c.n = o.N - open; c.reg = oct + 1;
      (o.hands || []).forEach(function (h) { for (var i = 0; i < h[2]; i++) h[0].set(i, h[1] + i < c.n ? 1 : 0); });
      (o.keys || []).forEach(function (k, i) { if (k) k.set(i < c.n ? 1 : 0); });
      c.goal = c.n >= o.N ? 1 : (o.x[c.n] - o.start) / (o.end - o.start);
      if (o.also) o.also(c, m);
    };
    c.len = function () { return c.f; };
    c.waves = function () { return Math.min(4, c.reg); };
    K.on(function (S) { c.f += (c.goal - c.f) * Math.min(1, S.dt * 14); if (S.force) c.f = c.goal; });
    K.onHit(function (pad, S) { c.set(pad.m != null ? pad.m : S.note); });
    c.set(S.note);
    /* tapping a hole plays the note that has every hole above it covered */
    if (o.g) o.x.forEach(function (x, i) {
      var st = o.steps[Math.min(o.N - i, o.steps.length - 1)], y = typeof o.y === 'function' ? o.y(x) : o.y || 0.1, w = o.hw || 0.16;
      K.hitBox(w, 0.24, 0.34, [x, y, 0], { m: o.closed + st + (o.octave || 0) }, { p: o.g });
    });
    return c;
  };

  /* air column seen in X-ray: dots bunch and spread; orange dots draw the pressure pattern (standing wave).
     mode 'open' (flutes), 'closed' (clarinet, pan pipes: closed at the mouth or far end), 'cone' (oboe, suona, sax) */
  P.air = function (K, g, pts, rad, o) {
    o = o || {};
    var cv = K.curve(pts, o.sharp), G = K.group(null, { p: g }), n = o.count || 260, tmp = new T.Vector3(), tan = new T.Vector3();
    var R = typeof rad === 'function' ? rad : function () { return rad; }, md = o.mode || 'open';
    var W = function (S) { return o.waves ? o.waves(S) : 1; }, L = function (S) { return o.len ? clamp(o.len(S), 0.05, 1) : 1; };
    function disp(u, k) {
      if (md === 'open') return Math.cos(Math.PI * k * u);
      if (md === 'closed') return Math.sin(Math.PI * (2 * k - 1) * u / 2);
      if (md === 'closedEnd') return Math.cos(Math.PI * (2 * k - 1) * u / 2);
      var x = Math.max(0.02, Math.PI * k * u); return (Math.sin(x) / (x * x) - Math.cos(x) / x) / 0.436;
    }
    function pres(u, k) {
      if (md === 'open') return Math.sin(Math.PI * k * u);
      if (md === 'closed') return Math.cos(Math.PI * (2 * k - 1) * u / 2);
      if (md === 'closedEnd') return Math.sin(Math.PI * (2 * k - 1) * u / 2);
      var x = Math.max(0.02, Math.PI * k * u); return Math.sin(x) / x;
    }
    [['#1277d4', 0], ['#5db8ff', 1]].forEach(function (cl) {
      var pp = K.particles(n / 2, cl[0], (o.size || Math.max(0.15, R(0.5) * 0.9)), function (i, v, S) {
        var id = i * 2 + cl[1], u = (id + 0.5) / n, k = W(S), l = L(S);
        u += 0.07 / k * clamp(S.amp * 1.4) * (S.slow ? 1.4 : 1) * disp(u, k) * Math.sin(S.vib * 0.8);
        u = clamp(u * l); cv.getPointAt(u, tmp);
        var an = rnd(id) * 6.283, q = Math.sqrt(rnd(id + 7)) * R(u) * 0.85;
        cv.getTangentAt(u, tan);
        /* two directions across the tube */
        var ux = tan.y, uy = -tan.x, m = Math.hypot(ux, uy) || 1; ux /= m; uy /= m;
        v.set(tmp.x + ux * Math.cos(an) * q, tmp.y + uy * Math.cos(an) * q, tmp.z + Math.sin(an) * q);
      }, { o: 0.95, p: G, tex: 'soft' });
      pp.material.depthTest = false; pp.renderOrder = 7;
    });
    if (o.wave !== false) [1, -1].forEach(function (sg) {
      var wp = K.particles(80, sg > 0 ? '#ff6a00' : '#ffa53d', o.ws || 0.17, function (i, v, S) {
        var u = (i + 0.5) / 80, k = W(S), l = L(S), a = (o.wa || 0.2) * (0.25 + 0.75 * clamp(S.amp * 1.2));
        cv.getPointAt(clamp(u * l), v); cv.getTangentAt(clamp(u * l), tan);
        var ux = -tan.y, uy = tan.x, m = Math.hypot(ux, uy) || 1, pr = pres(u, k) * a * sg * (0.35 + 0.65 * Math.abs(Math.cos(S.vib * 0.4)));
        v.x += ux / m * pr; v.y += uy / m * pr;
      }, { o: 1, p: G, tex: 'soft' });
      wp.material.depthTest = false; wp.renderOrder = 8;
    });
    K.onlyXray(G);
    return cv;
  };

  /* double reed: two thin cane blades, tip at x = 0, throat at x = len. They beat together while it sounds */
  P.reed = function (K, g, at, len, w, r0, o) {
    o = o || {};
    var G = K.group(at, { p: g }), mat = o.mat || K.mat.bamboo('#dcb873', { side: T.DoubleSide }), gap = o.gap || w * 0.3, bl = [];
    [1, -1].forEach(function (sg) {
      var pos = [], uv = [], idx = [], A = 14, B = 16;
      for (var i = 0; i <= A; i++) for (var j = 0; j <= B; j++) {
        var u = i / A, e = H.ease(u), hw = w + (r0 - w) * e, hh = gap + (r0 - gap) * e, a = Math.PI * j / B;
        pos.push(u * len, Math.sin(a) * hh * sg, Math.cos(a) * hw); uv.push(j / B * 0.5, u);
      }
      for (i = 0; i < A; i++) for (j = 0; j < B; j++) { var k = i * (B + 1) + j; idx.push(k, k + 1, k + B + 1, k + 1, k + B + 2, k + B + 1); }
      var ge = new T.BufferGeometry(); ge.setIndex(idx); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.computeVertexNormals();
      bl.push({ g: ge, p: pos.slice(), m: K.mesh(ge, mat, null, { p: G }) });
    });
    K.on(function (S) {
      var c = S.amp * (0.5 + 0.5 * Math.sin(S.vib));
      bl.forEach(function (b) { var q = b.g.attributes.position; for (var i = 0; i < q.count; i++) { var u = b.p[i * 3] / len; q.array[i * 3 + 1] = b.p[i * 3 + 1] * (1 - 0.92 * c * Math.max(0, 1 - u * 1.5)); } q.needsUpdate = true; });
    });
    return G;
  };
  /* the player's mouth; hidden in the close-up step so the reed can be seen */
  P.mouth = function (K, g, at, to, s, hideAt) {
    var l = K.lips(at, to, { p: g, s: s || 1 });
    g.children[g.children.length - 1].material.size = 0.19 * Math.sqrt(s || 1);
    if (hideAt != null) K.on(function (S) { l.visible = S.step !== hideAt && !S.xray; });
    return l;
  };
  /* world position of a point inside a frame F = [at, dir, normal]; used to aim the step cameras */
  P.world = function (F, l) {
    var x = V(F[1]).normalize(), y = V(F[2]); y.addScaledVector(x, -y.dot(x)).normalize();
    var z = new T.Vector3().crossVectors(x, y), a = V(F[0]).addScaledVector(x, l[0]).addScaledVector(y, l[1]).addScaledVector(z, l[2]);
    return [+a.x.toFixed(3), +a.y.toFixed(3), +a.z.toFixed(3)];
  };
  /* one step: caption, chain index, look at local point l from offset off (world) */
  P.step = function (c, chain, F, l, off, o) {
    var r = { c: c, chain: chain };
    if (l) { r.at = P.world(F, l); r.cam = [r.at[0] + off[0], r.at[1] + off[1], r.at[2] + off[2]]; }
    return Object.assign(r, o || {});
  };
  /* a drawn material (weaving, painted bands, clay) */
  P.paint = function (w, h, draw, o) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
    return new T.MeshStandardMaterial(Object.assign({ map: t, roughness: 0.6 }, o || {}));
  };
})();

/* ================= dizi, xiao, suona, serunai ================= */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360, P = H.windKit;

  /* ---------- dizi ---------- */
  var FD = [[1.05, 2.85, 0], [-1, -0.52, 0.28], [0, 0.72, 0.7]];
  var dzx = [1.0, 1.21, 1.42, 1.7, 1.91, 2.12];
  H.item({
    id: 'dizi', fam: 'wind', region: 'cn', e: '🎋', n: '笛子|Dizi (bamboo flute)',
    what: '中国最有代表性的横吹竹笛。吹孔和指孔之间多了一个贴着薄芦苇膜的“膜孔”，所以声音又亮又脆。|China\'s best-known side-blown bamboo flute. Between the blow hole and the finger holes is an extra hole covered with a thin reed skin, which gives the bright, sparkling sound.',
    how: '气流吹到吹孔的边缘，一会儿进、一会儿出，推动竹管里的空气来回振动。笛膜跟着一起颤，加上“嗤嗤”的亮音。放开的指孔越靠近嘴，振动的空气柱越短，音越高；吹得更急，音会跳高八度。|Air from the lips hits the edge of the blow hole and flips in and out, shaking the air in the tube. The thin skin buzzes along and adds brilliance. The nearer the first open hole is to the mouth, the shorter the air column and the higher the note; blowing faster jumps up an octave.',
    nums: [['常用音域|Range', '约 A4–B6（D 调曲笛）|about A4–B6 (qudi in D)'], ['指孔|Finger holes', '6 个|6'], ['长度|Length', '约 40–70 cm|about 40–70 cm'], ['笛膜|Reed skin', '极薄的芦苇内膜|the paper-thin inner skin of a reed']],
    when: '约八千年前已有骨笛；带笛膜的约在唐代|bone flutes about 8,000 years ago; the skin-covered type by about the Tang dynasty', year: 700, place: ['苏州（昆曲之乡）, 中国|Suzhou, home of Kunqu opera, China', 31.3, 120.62],
    hist: '河南贾湖出土过约八千年前的骨笛，是世界上最古老、还能吹响的乐器之一。加笛膜的竹笛大约在唐代流行起来，后来成为昆曲和各地戏曲的主要伴奏。南方的曲笛柔和，北方的梆笛短小明亮。|Bone flutes about 8,000 years old were found at Jiahu in Henan. The bamboo flute with a skin became popular around the Tang dynasty and later led the music of Kunqu and other operas. The southern qudi is mellow; the shorter northern bangdi is bright.',
    famous: ['《姑苏行》（江先渭）|Gusu Xing, A Visit to Suzhou (Jiang Xianwei)', '《喜相逢》（冯子存 编）|Xi Xiang Feng, Happy Reunion (arr. Feng Zicun)', '《鹧鸪飞》（湖南民间乐曲）|Zhegu Fei, Partridges Flying (Hunan folk piece)'],
    facts: ['笛膜用阿胶或大蒜汁贴上，贴得松紧合适才好听。|The skin is stuck on with special glue, or even garlic juice, and must be neither too tight nor too loose.', '笛尾的两个小孔不用手按，它们用来定音，也可以系上流苏。|The two small holes near the end are not fingered: they set the lowest note and can hold a tassel.'],
    care: '吹完用软布擦干水汽，放进笛套。别放在空调口或太阳下，竹子太干会裂。笛膜旧了就换新的。|Dry the inside with a soft cloth and keep it in a cover. Avoid air-conditioning vents and hot sun: dry bamboo cracks. Replace the skin when it gets old.',
    quiz: [
      ['笛子特别清脆的声音来自哪里？|What gives the dizi its bright buzz?', ['笛膜|The thin reed skin', '流苏|The tassel', '簧片|A metal reed'], 0, '笛膜跟着空气一起颤动，加上许多高泛音。|The skin trembles with the air and adds high overtones.'],
      ['六个指孔全部按住，音会怎样？|What happens when all six holes are covered?', ['最高|Highest note', '最低|Lowest note', '没有声音|No sound'], 1, '空气柱最长，所以音最低。|The air column is longest, so the note is lowest.'],
      ['笛子怎么吹？|How is a dizi held?', ['竖着吹|Straight down', '插在鼻子上|On the nose', '横着吹|Sideways'], 2, '它是横吹的；竖吹的是箫。|It is side-blown; the xiao is blown from the end.']
    ],
    wiki: ['Dizi (instrument)', '笛子'], media: 'dizi bamboo flute', rec: 'File:DiZi Chinese Flute Sample.ogg',
    voice: { type: 'sustain', h: [1, 0.75, 0.5, 0.34, 0.24, 0.2, 0.17, 0.12, 0.09, 0.07], formants: [[3200, 2, 1.4], [5200, 3, 1.0]], roll: 9000, vib: [5.2, 14, 0.25], attack: 0.045, release: 0.09, noise: 0.03, noiseF: 5200, chiff: 0.2, buzz: 0.16 },
    range: [69, 95], key: 2, maxPads: 15, base: 74, padFrom: 69,
    adj: { kind: 'length', n: '笛身长度|Flute length' },
    tune: { n: '《紫竹调》（江南民歌，简化）|Purple Bamboo Tune (Jiangnan folk song, simplified)', bpm: 96, seq: 'A5:.5 B5:.5 A5:.5 F#5:.5 E5:.5 F#5:.5 A5 B5:.5 D6:.5 B5:.5 A5:.5 F#5 E5 D5:.5 E5:.5 F#5:.5 A5:.5 E5:.5 F#5:.5 E5:.5 D5:.5 B4 D5 E5:.5 F#5:.5 E5:.5 D5:.5 B4:.5 A4:.5 D5:2' },
    chain: ['吹气、按孔|Blow & finger', '气流和笛膜|Air jet & skin', '管内空气柱|Air column', '声音传出|Sound', '变音高|Change pitch'],
    view: { cam: [0.2, 3.0, 5.6], at: [-0.05, 2.12, 0.1] },
    steps: [
      { c: '横着拿笛子，嘴唇贴近吹孔吹气，两只手的六个手指按住或放开指孔。|The flute is held sideways. The player blows across the blow hole while six fingers open and close the holes.', chain: 0 },
      P.step('气流撞上吹孔的边缘，快速地一进一出；旁边的笛膜跟着颤动，发出清亮的声音。|The air jet strikes the edge of the blow hole and flicks in and out. The thin skin next to it trembles and adds its sparkle.', 1, FD, [0.25, 0, 0], [0.35, 0.95, 1.75]),
      { c: '透视看：竹管里的空气一段密、一段疏地来回动，这就是驻波。橙色点画出气压变化的形状。|Inside, the air sloshes back and forth, bunching and spreading: a standing wave. The orange dots draw its pressure pattern.', chain: 2, xray: true, cam: [0.1, 3.0, 4.9], at: [-0.1, 2.15, 0.1] },
      P.step('声音主要从第一个放开的孔和吹孔传出去；全部按住时，从笛尾的孔传出去。|Sound leaves mainly at the first open hole and at the blow hole; with every hole covered it leaves at the far end.', 3, FD, [1.7, 0, 0], [-0.5, 1.1, 3.6]),
      { c: '试试按钮：从笛尾开始一个一个放开手指，空气柱越来越短，音越来越高。|Try the buttons: lift the fingers one by one from the far end; the air column shortens and the note rises.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, R = 0.105;
      K.stage({ paint: '#dfe7dc', floor: '#a97c4c', kind: 'rug', rug: '#3f6a5a' });
      var G = P.frame(K, FD[0], FD[1], FD[2]); P.stretch(K, G);
      var bam = W.bamboo('#c99a4c'), red = W.lacquer('#7d1a16'), jade = W.ivory();
      var pr = P.bamboo(3.55, R, R * 0.93, [0.02, 1.98], 0.035).map(function (q) { return [q[0], q[1] - 0.66]; });
      P.turned(K, G, pr, bam, { shell: true });
      /* bone caps, thread bindings, brass joint */
      P.turned(K, G, [[0, -0.76], [R * 0.9, -0.76], [R * 1.12, -0.73], [R * 1.12, -0.6], [R * 1.0, -0.59]], jade);
      P.turned(K, G, [[R * 0.95, 2.82], [R * 1.1, 2.83], [R * 1.1, 2.94], [R * 0.75, 2.96], [R * 0.7, 2.8]], jade);
      [-0.45, -0.27, 0.2, 0.62, 0.86, 1.56, 2.28, 2.72].forEach(function (x) { P.bind(K, G, x, 0.085, R, red); });
      P.turned(K, G, [[R, 0.69], [R * 1.13, 0.7], [R * 1.13, 0.79], [R, 0.8]], W.brass(), { shell: true, line: false });
      /* holes: blow hole, skin hole, 6 finger holes, tuning holes */
      P.hole(K, G, 0, 0, R, 0.05, { rx: 0.068 });
      P.hole(K, G, 0.42, 0, R, 0.045, { rx: 0.055 });
      var skin = K.membrane([0.42, R + 0.012, 0], 0.062, K.m.matte('#f6efdc', { transparent: true, opacity: 0.88 }), { face: 'y', p: G, amp: 0.028, damp: 2, ring: '#e8740c' });
      dzx.forEach(function (x) { P.hole(K, G, x, 0, R, 0.043, { rx: 0.052 }); });
      P.hole(K, G, 2.45, 0, R, 0.036); P.hole(K, G, 2.6, 0, R, 0.036);
      var tb = P.world(FD, [2.6, -R, 0]);
      P.tassel(K, [tb[0], tb[1], tb[2]], '#c4201f', 0.95);
      /* hands: the left one reaches from below in front, the right one from behind */
      var lh = P.hand(K, G, dzx.slice(0, 3).map(function (x) { return [x, R, 0]; }), [0, 1, 0], [0, 0.1, -1], { s: 0.92, cuff: '#2f5d50', arm: [0.25, -0.3, -1], thumb: [1.15, -R, 0.02] });
      var rh = P.hand(K, G, dzx.slice(3).map(function (x) { return [x, R, 0]; }), [0, 1, 0], [0, 0.1, 1], { s: 0.92, cuff: '#2f5d50', arm: [0.2, -0.5, 1], thumb: [1.85, -R, 0] });
      P.mouth(K, G, [0, R + 0.1, 0.17], [0, R + 0.0, -0.03], 0.95);
      var c = P.control(K, S, { closed: 69, steps: [0, 2, 4, 5, 7, 9, 10], N: 6, x: dzx, start: 0, end: 2.5, hands: [[lh, 0, 3], [rh, 3, 3]], g: G });
      P.air(K, G, [[0, 0, 0], [2.5, 0, 0]], R * 0.85, { len: c.len, waves: c.waves, wa: 0.24 });
      var out = K.group([1, 0, 0], { p: G });
      K.sound([0, 0.12, 0], { p: out, axis: 'y', move: [0, 0.9, 0], r0: 0.08, r1: 0.6 });
      K.sound([0, 0.15, 0], { p: G, axis: 'y', move: [0, 0.6, 0], r0: 0.08, r1: 0.4, n: 2, color: '#c0567a' });
      K.hitBox(0.5, 0.26, 0.26, [2.7, 0, 0], { m: 69 }, { p: G }); K.hitBox(0.24, 0.2, 0.2, [0.42, 0.05, 0], { m: 81 }, { p: G });
      K.on(function (S) { skin.a = S.amp; out.position.x = c.len() * 2.5; });
      P.tag(K, G, '吹孔|Blow hole', [-0.12, 0.2, 0]);
      P.tag(K, G, '笛膜|Reed skin', [0.42, 0.3, 0], { to: 3 });
      P.tag(K, G, '指孔|Finger holes', [1.56, 0.26, 0]);
      P.tag(K, G, '定音孔|Tuning holes', [2.55, 0.24, 0]);
      P.tag(K, G, '空气柱|Air column', [1.2, -0.35, 0], { xray: true });
    }
  });

  /* ---------- xiao ---------- */
  var FX = [[0.42, 3.72, -0.35], [-0.2, -1, 0.34], [0, 0.34, 1]];
  var xx = [1.12, 1.33, 1.54, 1.92, 2.13, 2.34];
  H.item({
    id: 'xiao', fam: 'wind', region: 'cn', e: '🎍', n: '箫|Xiao (end-blown flute)',
    what: '竖着吹的长竹管，顶端开一个小缺口。没有笛膜，声音低、柔、安静，常和古琴合奏。|A long bamboo pipe blown from the top edge, where a small notch is cut. It has no buzzing skin, so the sound is low, soft and calm; it often partners the guqin.',
    how: '下嘴唇盖住管口，把一条细细的气流吹向缺口的尖边。气流在尖边上来回摆，推动管里的空气振动。管子又细又长，所以音低而柔。按住的孔越多，空气柱越长，音越低。|The lower lip almost closes the top and sends a thin ribbon of air at the sharp notch. The ribbon swings to and fro over the edge and shakes the air inside. The pipe is long and narrow, so notes are low and gentle. The more holes are covered, the longer the air column and the lower the note.',
    nums: [['常用音域|Range', '约 D4–E6（G 调箫）|about D4–E6 (xiao in G)'], ['指孔|Finger holes', '六孔或八孔（一个在背后）|6 or 8 (one at the back)'], ['长度|Length', '约 70–80 cm|about 70–80 cm']],
    when: '汉代已有竖吹的“羌笛”，约两千年前|ancestors in the Han dynasty, about 2,000 years ago', year: -50, place: ['玉屏, 贵州, 中国|Yuping, Guizhou, China', 27.24, 108.91],
    hist: '古书里的“箫”最早指排箫。汉代从西北传来竖吹的管子，慢慢演变成今天的单管洞箫。贵州玉屏的箫笛制作很有名，管身常刻诗和花鸟。|In early books the word xiao meant panpipes. End-blown pipes came from the north-west in the Han period and slowly became today\'s single pipe. Yuping in Guizhou is famous for making them, often engraved with poems and flowers.',
    famous: ['《妆台秋思》（古曲）|Zhuang Tai Qiu Si, Autumn Thoughts by the Dressing Table (old melody)', '《平湖秋月》（吕文成）|Autumn Moon over the Calm Lake (Lü Wencheng)', '琴箫合奏《梅花三弄》|Three Variations on the Plum Blossom, with guqin'],
    facts: ['箫没有吹嘴，只有一个小缺口，初学者往往要练好几天才吹得响。|There is no mouthpiece, only a notch, so beginners may need days to get the first sound.', '箫有时又叫“洞箫”，因为底端是通的，像一个洞。|It is also called dongxiao, "open pipe", because the bottom end is open.'],
    care: '用细布条通一通管子，擦干水汽。不要暴晒，也不要让它摔到，薄竹管很怕裂。|Pull a thin cloth through to dry it. Keep it out of the sun and do not drop it: thin bamboo splits easily.',
    quiz: [
      ['箫和笛子最明显的不同是什么？|How does a xiao differ most clearly from a dizi?', ['竖着吹|It is blown from the end', '有弦|It has strings', '是金属做的|It is metal'], 0, '箫竖吹，笛横吹。|The xiao points down; the dizi is held sideways.'],
      ['声音从哪里开始？|Where does the sound begin?', ['底部的流苏|At the tassel', '顶端的缺口|At the notch on top', '背后的孔|At the back hole'], 1, '气流在缺口的尖边上来回摆。|The air ribbon swings over the sharp edge of the notch.'],
      ['箫为什么比笛子低沉？|Why is it lower than a dizi?', ['它更重|It is heavier', '颜色更深|It is darker', '管子更长|The pipe is longer'], 2, '空气柱长，振动就慢。|A longer air column vibrates more slowly.']
    ],
    wiki: ['Xiao (flute)', '箫'], media: 'xiao Chinese end-blown flute',
    voice: { type: 'sustain', h: [1, 0.42, 0.2, 0.09, 0.05, 0.03, 0.015], roll: 3500, vib: [4.6, 16, 0.3], attack: 0.09, release: 0.16, noise: 0.045, noiseF: 2300, noiseQ: 0.7, chiff: 0.1, scoop: [25, 0.09] },
    range: [62, 88], key: 7, maxPads: 15, base: 67, padFrom: 62,
    adj: { kind: 'length', n: '箫身长度|Pipe length' },
    tune: { n: '《茉莉花》（民歌）|Jasmine Flower (folk song)', bpm: 66, seq: 'B4 B4:.5 D5:.5 E5:.5 G5:.5 G5:.5 E5:.5 D5 D5:.5 E5:.5 D5:2 D5 D5 D5 B4:.5 D5:.5 E5 E5 D5:2 B4 A4:.5 B4:.5 D5 B4:.5 A4:.5 G4 G4:.5 A4:.5 G4:2' },
    chain: ['嘴唇和手指|Lips & fingers', '气流过缺口|Air at the notch', '长空气柱|Long air column', '声音传出|Sound', '变音高|Change pitch'],
    view: { cam: [0.9, 2.5, 5.6], at: [0.05, 2.02, 0.15] },
    steps: [
      { c: '箫竖着拿，左手在上、右手在下。下唇轻轻盖住管口。|The pipe points down, left hand above and right hand below. The lower lip rests on the open top.', chain: 0 },
      P.step('薄薄的气流吹到缺口的尖边上，一会儿进管、一会儿出管，每秒几百次。|A thin ribbon of air meets the sharp notch and swings in and out of the pipe hundreds of times a second.', 1, FX, [0.12, 0, 0], [0.55, 0.45, 1.5]),
      { c: '管里长长的空气柱跟着来回振动。橙色点显示气压：两头开口处变化最小，中间最大。|The long column of air inside moves to and fro. The orange dots show pressure: least change at the open ends, most in the middle.', chain: 2, xray: true, cam: [1.5, 2.6, 4.9], at: [0.05, 2.05, 0.15] },
      P.step('声音从第一个放开的指孔、缺口和底端传出去。|Sound leaves at the first open finger hole, at the notch and from the bottom end.', 3, FX, [2.4, 0, 0], [0.9, 0.7, 3.5]),
      { c: '点音符试试：按住的孔越多，管子“变得越长”，音越低。|Try the notes: covering more holes makes the pipe "longer" and the note lower.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, R = 0.088, L = 3.45;
      K.stage({ paint: '#dde3e6', floor: '#8f6b48', kind: 'wood' });
      /* a hanging ink scroll, for a quiet scholar's room */
      var ink = P.paint(256, 512, function (g, w, h) {
        g.fillStyle = '#f3ecd9'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
        for (var i = 0; i < 4; i++) { var x = 70 + i * 38; g.strokeStyle = 'rgba(50,62,54,' + (0.75 - i * 0.14) + ')'; for (var k = 0; k < 7; k++) { g.lineWidth = 9 - i * 1.5; g.beginPath(); g.moveTo(x + k * 3, h - 20 - k * 66); g.lineTo(x + k * 3 + 3, h - 78 - k * 66); g.stroke(); } }
        for (var j = 0; j < 46; j++) { var a = -0.4 + H.rnd(j) * 2.6, px = 60 + H.rnd(j + 5) * 150, py = 50 + H.rnd(j + 9) * 250; g.fillStyle = 'rgba(35,48,40,' + (0.35 + H.rnd(j + 2) * 0.5) + ')'; g.beginPath(); g.ellipse(px, py, 26, 4.5, a, 0, 7); g.fill(); }
      }, { roughness: 0.95 });
      K.box(1.5, 3, 0.02, ink, [-1.25, 2.6, -3.1], { r: 0 });
      K.rod([-2.1, 1.08, -3.05], [-0.4, 1.08, -3.05], 0.05, W.rosewood()); K.rod([-2.1, 4.12, -3.05], [-0.4, 4.12, -3.05], 0.04, W.rosewood());
      var G = P.frame(K, FX[0], FX[1], FX[2]); P.stretch(K, G);
      var bam = W.bamboo('#8a6238', { color: '#a5806c' }), pr = P.bamboo(L, R * 1.02, R * 0.96, [0.42, 1.02, 1.72, 2.5, 3.05], 0.09);
      P.turned(K, G, pr, bam, { shell: true });
      /* top: closed by the natural node, with a U-shaped notch on the finger side */
      P.turned(K, G, [[0, 0.004], [R * 0.72, 0.0], [R * 1.02, 0.004]], W.bamboo('#c39a5f'));
      var nt = K.group([0, 0, 0], { p: G });
      K.extrude(K.ellipsePts(0.085, 0.04, 26), 0.012, K.m.matte('#1a110b'), [0.02, R * 0.985, 0], { p: nt, rx: -Math.PI / 2, bevel: 0 });
      K.cyl(0.04, 0.04, 0.01, K.m.matte('#1a110b'), [0.0, R * 0.55, 0], { p: nt, rz: Math.PI / 2, cast: false }).scale.set(1.2, 1, 1);
      K.torus(0.041, 0.006, W.ivory(), [0.026, R + 0.004, 0], { p: nt, rx: Math.PI / 2, arc: Math.PI, rz: -Math.PI / 2, cast: false }).scale.set(1.0, 2.0, 1);
      P.bind(K, G, 0.24, 0.09, R, W.lacquer('#1d1713')); P.bind(K, G, 2.86, 0.09, R * 0.98, W.lacquer('#1d1713'));
      P.turned(K, G, [[R * 0.7, L - 0.02], [R * 1.12, L - 0.02], [R * 1.12, L + 0.04], [R * 0.7, L + 0.05]], W.ivory());
      xx.forEach(function (x) { P.hole(K, G, x, 0, R, 0.036, { rx: 0.044, rim: '#a87a4a' }); });
      P.hole(K, G, 2.95, 0.9, R, 0.03, { rim: '#a87a4a' }); P.hole(K, G, 2.95, -0.9, R, 0.03, { rim: '#a87a4a' });
      var tp = P.world(FX, [2.95, 0.02, -R]); P.tassel(K, tp, '#2e6f95', 0.72);
      var A = function (x) { return [x, R, 0]; };
      var up = P.hand(K, G, xx.slice(0, 3).map(A), [0, 1, 0], [0, -0.25, -1], { s: 0.86, cuff: '#e4ddcc', arm: [0.55, -0.25, -1], thumb: [1.2, -R, 0] });
      var lo = P.hand(K, G, xx.slice(3).map(A), [0, 1, 0], [0, -0.25, 1], { s: 0.86, cuff: '#e4ddcc', arm: [0.45, -0.25, 1], thumb: [2.0, -R, 0] });
      P.mouth(K, G, [-0.1, -0.05, 0], [0.03, R, 0], 0.9);
      var c = P.control(K, S, { closed: 62, steps: [0, 2, 4, 5, 7, 9, 10], N: 6, x: xx, start: 0, end: 2.95, hands: [[up, 0, 3], [lo, 3, 3]], g: G });
      P.air(K, G, [[0, 0, 0], [2.95, 0, 0]], R * 0.85, { len: c.len, waves: c.waves, wa: 0.24 });
      var out = K.group([1, 0, 0], { p: G });
      K.sound([0, 0.1, 0], { p: out, axis: 'y', move: [0, 0.9, 0], r0: 0.06, r1: 0.5 });
      K.sound([L + 0.05, 0, 0], { p: G, axis: 'x', move: [0.35, 0, 0], r0: 0.08, r1: 0.5, n: 3, color: '#c0567a' });
      K.hitBox(0.7, 0.3, 0.3, [L - 0.3, 0, 0], { m: 62 }, { p: G });
      K.on(function () { out.position.x = c.len() * 2.95; });
      P.tag(K, G, '吹口缺口|Notch', [0.02, 0.2, 0.1]);
      P.tag(K, G, '指孔|Finger holes', [1.72, 0.2, 0.05]);
      P.tag(K, G, '竹节|Bamboo node', [2.5, 0.15, 0.1]);
      P.tag(K, G, '出音孔|Sound holes', [2.98, 0.15, 0], { from: 2 });
    }
  });

  /* ---------- suona ---------- */
  var FS = [[0.85, 3.45, -0.55], [-0.52, -0.85, 0.5], [0, 0.45, 1]];
  var sx = [0.86, 1.06, 1.26, 1.46, 1.68, 1.88, 2.08];
  H.item({
    id: 'suona', fam: 'wind', region: 'cn', e: '📯', n: '唢呐|Suona',
    what: '用小小的芦苇双簧发声、下面套一个铜碗的吹管乐器。声音非常响亮，婚礼、节庆和舞狮都少不了它。|A loud reed pipe with a tiny double reed on top and a brass bell below. Weddings, festivals and processions across China would not be complete without it.',
    how: '嘴唇含住两片芦苇做的小哨子，吹气让它们一开一合，像快速开关的小门。一股股气流进入上细下粗的木管，空气柱跟着振动。圆锥形的管子让高次泛音都很强，所以又亮又响；铜碗把声音送向前方。|The lips hold a small reed made of two layers. Breath makes it snap open and shut like a tiny door, sending puffs of air into a wooden pipe that widens downwards. The cone shape keeps all the overtones strong, so the tone is bright and loud, and the brass bell throws it forward.',
    nums: [['常用音域|Range', '约 A4–B6（D 调）|about A4–B6 (suona in D)'], ['指孔|Finger holes', '8 个（前 7 后 1）|8 (7 front, 1 back)'], ['长度|Length', '约 25–60 cm|about 25–60 cm']],
    when: '约公元 3–4 世纪已见于新疆壁画；明代在各地流行|seen in Xinjiang murals from about the 3rd–4th century; widespread by the Ming dynasty', year: 1500, place: ['济宁, 山东, 中国|Jining, Shandong, China', 35.41, 116.59],
    hist: '唢呐的名字来自波斯语一类乐器“苏尔奈”，沿着丝绸之路传来。明代时军队、庙会和民间乐队都用它。它和土耳其的祖尔纳、马来西亚的 serunai 是远房亲戚。|Its name comes from the Persian surnay, and it travelled along the Silk Road. By the Ming dynasty armies, temple fairs and village bands all used it. The Turkish zurna and the Malay serunai are its cousins.',
    famous: ['《百鸟朝凤》（民间乐曲）|Bai Niao Chao Feng, Hundred Birds Worship the Phoenix (folk piece)', '《抬花轿》（民间乐曲）|Tai Hua Jiao, Carrying the Bridal Chair (folk piece)', '《一枝花》（任同祥 编）|Yi Zhi Hua, A Sprig of Flowers (arr. Ren Tongxiang)'],
    facts: ['高手会“循环换气”：一边用鼻子吸气，一边用鼓起的脸颊继续吹，声音可以不断。|Experts use circular breathing: sniffing in through the nose while puffed cheeks keep blowing, so the sound never stops.', '唢呐能学鸟叫、鸡叫，还能模仿人说话。|A suona can imitate birds, roosters and even a talking voice.'],
    care: '吹完取下哨子，晾干后放进小盒子。木管避免暴晒，铜碗用软布擦。|Take off the reed, dry it and keep it in a small box. Keep the wood out of hot sun and wipe the bell with a soft cloth.',
    quiz: [
      ['唢呐靠什么发声？|What makes the sound in a suona?', ['两层芦苇哨片|A double reed', '一根弦|A string', '鼓皮|A drum skin'], 0, '哨片一开一合，把气流切成一股一股。|The reed snaps open and shut, chopping the breath into puffs.'],
      ['下面的铜碗有什么用？|What does the brass bell do?', ['装水|Holds water', '把声音送出去|Sends the sound out', '只是好看|Only decoration'], 1, '喇叭口帮助声音传到空气里，也让音色更亮。|The flared bell helps the sound into the air and brightens it.'],
      ['唢呐的木管是什么形状？|What shape is the pipe?', ['方形|Square', '一样粗的直管|The same width all along', '上细下粗|Narrow at the top, wide below'], 2, '圆锥管让泛音都很强，声音特别亮。|A cone keeps every overtone strong and bright.']
    ],
    wiki: ['Suona', '唢呐'], media: 'suona Chinese shawm',
    voice: { type: 'sustain', h: [0.55, 0.85, 1, 0.9, 0.7, 0.55, 0.45, 0.36, 0.28, 0.22, 0.17, 0.13, 0.1], formants: [[1500, 3, 0.9], [2900, 3, 1.6]], roll: 8000, vib: [5.8, 24, 0.22], attack: 0.03, release: 0.07, noise: 0.012, noiseF: 4500, chiff: 0.06, scoop: [60, 0.07] },
    range: [69, 95], key: 2, maxPads: 15, base: 74, padFrom: 69,
    adj: { kind: 'length', n: '管身长度|Pipe length' },
    tune: { n: '原创小段（喜庆风）|Short original phrase, festive style', bpm: 138, seq: 'D5 D5:.5 E5:.5 F#5 A5 B5:.5 A5:.5 F#5:.5 E5:.5 D5:2 F#5 A5:.5 B5:.5 D6 B5 A5:.5 B5:.5 A5:.5 F#5:.5 E5:2 A5:.5 F#5:.5 E5:.5 F#5:.5 A5 B5 D6 D6:.5 B5:.5 A5:.5 F#5:.5 E5:.5 F#5:.5 D5:2' },
    chain: ['鼓腮吹气|Blow hard', '哨片开合|Reed beats', '圆锥空气柱|Cone of air', '铜碗传声|Bell', '变音高|Change pitch'],
    view: { cam: [0.7, 2.75, 5.7], at: [0, 2.12, 0.15] },
    steps: [
      { c: '嘴唇含住小哨子，顶着圆圆的“气牌”用力吹，双手按住音孔。|The lips close round the small reed and press against a round disc. The player blows hard and covers the holes with both hands.', chain: 0 },
      P.step('近看哨子：两层薄芦苇啪啪地合上又张开，把气流切成一股股小气团。|A close look at the reed: two thin blades snap shut and open, cutting the breath into quick puffs. (The mouth is hidden so you can see.)', 1, FS, [0.12, 0, 0], [0.4, 0.35, 1.05]),
      { c: '透视看：木管里面是上细下粗的圆锥，空气在里面来回振动，越往下越宽。|Inside, the bore is a cone. The air column vibrates from the reed to the first open hole, widening as it goes down.', chain: 2, xray: true, cam: [1.5, 2.8, 4.9], at: [0, 2.12, 0.15] },
      P.step('铜碗像喇叭一样，把又响又亮的声音推向前方。|The brass bell works like a loudspeaker horn and throws the bright sound forward.', 3, FS, [2.75, 0, 0], [0.55, 0.85, 3.3]),
      { c: '点音符试试：放开的孔越靠上，空气柱越短，音越高。|Try the notes: the higher up a hole is opened, the shorter the air column and the higher the note.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat;
      K.stage({ paint: '#e9d6c4', floor: '#96683f', kind: 'rug', rug: '#9b2a25' });
      var G = P.frame(K, FS[0], FS[1], FS[2]); P.stretch(K, G, false, 0.55);
      var rw = W.rosewood(), br = W.brass(), gold = W.gold();
      /* reed, brass staple with its lip disc and ball */
      P.reed(K, G, [0, 0, 0], 0.2, 0.062, 0.026);
      K.torus(0.029, 0.007, W.felt('#b3261e'), [0.17, 0, 0], { p: G, ry: Math.PI / 2 });
      P.turned(K, G, [[0.024, 0.17], [0.026, 0.27], [0.21, 0.272], [0.215, 0.285], [0.2, 0.298], [0.03, 0.3], [0.03, 0.36], [0.075, 0.39], [0.092, 0.43], [0.075, 0.47], [0.034, 0.5], [0.05, 0.62]], br);
      /* conical wooden pipe with a shallow waist between the holes */
      var body = [[0.05, 0.58], [0.098, 0.585], [0.1, 0.62]], x, i;
      for (i = 0; i <= 90; i++) { x = 0.64 + 1.72 * i / 90; var r = 0.095 + 0.075 * i / 90, w = 0; if (x > 0.72 && x < 2.24) { var ph = (x - 0.76) / 0.2; w = 0.016 * Math.pow(Math.abs(Math.cos(Math.PI * ph)), 6); } body.push([r + w, x]); }
      P.turned(K, G, body, rw, { shell: true });
      P.turned(K, G, [[0.098, 0.56], [0.112, 0.565], [0.116, 0.6], [0.104, 0.64]], br);
      sx.forEach(function (x) { P.hole(K, G, x, 0, P.rad(body, x), 0.037, { rim: '#8a4a2c' }); });
      P.hole(K, G, 0.96, Math.PI, P.rad(body, 0.96), 0.037, { rim: '#8a4a2c' });
      /* the brass bowl (bell) */
      var bell = [[0.163, 2.2], [0.178, 2.22], [0.176, 2.26], [0.185, 2.3], [0.2, 2.4], [0.215, 2.5], [0.24, 2.62], [0.285, 2.74], [0.36, 2.87], [0.47, 2.98], [0.58, 3.05], [0.63, 3.075], [0.64, 3.09], [0.625, 3.1]];
      P.turned(K, G, bell, br, { shell: true, seg: 64 });
      [2.34, 2.5].forEach(function (x) { P.turned(K, G, [[P.rad(bell, x), x - 0.02], [P.rad(bell, x) + 0.018, x], [P.rad(bell, x + 0.02), x + 0.02]], gold); });
      /* red silk ribbon */
      var t = P.world(FS, [2.18, 0.02, -0.17]); P.tassel(K, t, '#d3231d', 0.8);
      var A = function (x) { return [x, P.rad(body, x), 0]; };
      var up = P.hand(K, G, sx.slice(0, 3).map(A), [0, 1, 0], [0, -0.2, -1], { s: 0.92, cuff: '#a8201a', arm: [0.55, -0.2, -1], thumb: [0.96, -0.13, 0] });
      var lo = P.hand(K, G, sx.slice(3).map(A), [0, 1, 0], [0, -0.2, 1], { s: 0.92, cuff: '#a8201a', arm: [0.25, -0.35, 1], thumb: [1.6, -0.16, 0] });
      var mo = P.mouth(K, G, [0.1, 0, 0], [0.3, 0, 0], 1.25, 1);
      var c = P.control(K, S, { closed: 69, steps: [0, 2, 4, 5, 7, 9, 10], N: 7, x: sx, start: 0.1, end: 3.05, hands: [[up, 0, 3], [lo, 3, 4]], g: G });
      P.air(K, G, [[0.1, 0, 0], [3.05, 0, 0]], function (u) { var q = 0.1 + u * 2.95; return q < 0.6 ? 0.028 : q < 2.3 ? 0.04 + (q - 0.6) * 0.065 : P.rad(bell, q) * 0.9; }, { mode: 'cone', len: c.len, waves: c.waves, wa: 0.36, size: 0.24 });
      K.sound([3.0, 0, 0], { p: G, axis: 'x', move: [0.75, 0, 0], r0: 0.45, r1: 1.25 });
      K.hitBox(0.7, 0.9, 0.9, [2.8, 0, 0], { m: 69 }, { p: G });
      K.on(function (S) { mo.scale.setScalar(1.25 * (1 + 0.05 * S.amp)); });
      P.tag(K, G, '哨子（双簧）|Double reed', [0.05, 0.16, 0.05]);
      P.tag(K, G, '气牌|Lip disc', [0.29, 0.22, -0.1], { to: 3 });
      P.tag(K, G, '木管|Wooden pipe', [1.4, 0.2, 0.05]);
      P.tag(K, G, '铜碗|Brass bell', [2.9, 0.4, 0]);
    }
  });

  /* ---------- serunai ---------- */
  var FR = [[-0.5, 3.55, -0.6], [0.3, -0.92, 0.52], [0, 0.5, 1]];
  var rx = [0.98, 1.17, 1.36, 1.55, 1.76, 1.95, 2.14];
  H.item({
    id: 'serunai', fam: 'wind', region: 'sea', e: '🌴', n: '马来唢呐|Serunai',
    what: '马来西亚传统的木制双簧管，吹口用干棕榈叶剪成。吉兰丹皮影戏、马来武术 silat 和王室鼓乐都用它领奏。|The traditional Malay reed pipe, with a reed cut from dried palm leaf. It leads the music for Kelantan shadow puppets, silat martial arts and royal drum ensembles.',
    how: '几层小小的棕榈叶片扎在细金属管上，含在嘴里一吹就快速开合，把气流切成一股股。木管里上细下粗的空气柱选出其中合拍的振动，喇叭形的木碗把声音放出去。手指开合音孔来改变空气柱的长短。|Small layers of palm leaf are tied to a thin metal tube. Blown inside the mouth, they flap open and shut and chop the breath into puffs. The widening air column in the pipe picks out the matching vibration, and the flared wooden bell lets it out. Fingers change the length of the air column.',
    nums: [['常用音域|Range', '约一个八度多（各地调音不同）|a little over an octave (tuning varies by maker)'], ['音孔|Finger holes', '通常前 7 后 1|usually 7 in front, 1 at the back'], ['长度|Length', '约 40–50 cm|about 40–50 cm']],
    when: '约五百年前起，准确年代不明|from roughly 500 years ago; exact date unknown', year: 1500, place: ['哥打巴鲁, 吉兰丹, 马来西亚|Kota Bharu, Kelantan, Malaysia', 6.12, 102.24],
    hist: '名字和波斯的“苏尔奈”、中国的唢呐同源，很可能随印度洋贸易传到马来半岛。它是王室礼乐 nobat 里唯一吹旋律的管乐器之一，也是吉兰丹皮影戏的主旋律乐器。|Its name is related to the Persian surnay and the Chinese suona, and it probably arrived with Indian Ocean trade. It plays melody in the royal nobat ensemble and leads the music of the Kelantan shadow play.',
    famous: ['吉兰丹皮影戏音乐|Music for wayang kulit Kelantan (shadow play)', '马来武术鼓乐|Gendang silat, music for silat', '王室礼乐|Nobat, royal court ensemble'],
    facts: ['演奏者用循环换气，一口气接一口气，旋律可以很久不断。|Players use circular breathing, so the melody can go on and on without a gap.', '管身常分成几节，用不同颜色的木头车出一圈圈花纹。|The body is often made in sections, turned with rings from woods of different colours.'],
    care: '棕榈叶哨片很脆，不用时取下收好。木管擦干，避免白蚁和潮湿。|The palm-leaf reed is fragile: take it off and store it safely. Dry the wood and protect it from damp and insects.',
    quiz: [
      ['serunai 的哨片是用什么做的？|What is the serunai reed made of?', ['棕榈叶|Palm leaf', '玻璃|Glass', '羊毛|Wool'], 0, '干棕榈叶剪成小片，几层扎在一起。|Dried palm leaf is cut small and tied in layers.'],
      ['它常为哪种表演伴奏？|Which show does it often accompany?', ['冰上舞蹈|Ice dancing', '皮影戏|Shadow puppets', '无声电影|Silent films'], 1, '在吉兰丹的 wayang kulit 里，它吹主旋律。|In Kelantan wayang kulit it carries the melody.'],
      ['它和哪种中国乐器是亲戚？|Which Chinese instrument is its cousin?', ['古筝|Guzheng', '鼓|Drum', '唢呐|Suona'], 2, '名字和结构都很像，都来自丝路和海上贸易的传播。|Both name and design are related, spread by trade routes.']
    ],
    wiki: ['Serunai', '唢呐'], media: 'serunai Malay shawm',
    voice: { type: 'sustain', h: [0.7, 1, 0.75, 0.8, 0.45, 0.42, 0.3, 0.2, 0.16, 0.1, 0.07], formants: [[1150, 4, 1.4], [2300, 4, 1.0]], roll: 6000, vib: [6.2, 34, 0.12], attack: 0.03, release: 0.06, noise: 0.018, noiseF: 3600, chiff: 0.08, scoop: [80, 0.08] },
    range: [67, 86], key: 7, maxPads: 14, base: 74,
    adj: { kind: 'length', n: '管身长度|Pipe length' },
    tune: { n: '原创小段（皮影戏风）|Short original phrase, shadow-play style', bpm: 112, seq: 'D5:2 E5:.5 D5:.5 B4 D5 G5:2 F#5:.5 G5:.5 A5 G5:.5 F#5:.5 D5:2 E5:.5 F#5:.5 G5:.5 F#5:.5 E5 D5 B4:.5 A4:.5 B4 G4:2 B4:.5 D5:.5 E5:.5 D5:.5 B4 A4 G4:3' },
    chain: ['吹气按孔|Blow & finger', '棕榈叶哨片|Palm-leaf reed', '木管空气柱|Air column', '木碗传声|Wooden bell', '变音高|Change pitch'],
    view: { cam: [-0.7, 2.75, 5.6], at: [0.0, 2.1, 0.15] },
    steps: [
      { c: '哨片整个含在嘴里，嘴唇顶着圆形的椰壳片，双手按住木管上的音孔。|The whole reed goes inside the mouth, the lips rest on a round coconut-shell disc, and both hands cover the holes.', chain: 0 },
      P.step('棕榈叶哨片一层层地快速拍动，把气流切成小气团。|The layers of palm leaf flap quickly and cut the breath into tiny puffs. (The mouth is hidden so you can see.)', 1, FR, [0.12, 0, 0], [-0.4, 0.4, 1.1]),
      { c: '透视看：木管中间的孔道慢慢变宽，里面的空气跟着哨片振动。|Inside, the bore slowly widens. The air column vibrates in step with the reed.', chain: 2, xray: true, cam: [-1.5, 2.8, 4.9], at: [0, 2.1, 0.15] },
      P.step('喇叭形的木碗把响亮的声音送到整个村子都听得见。|The flared wooden bell sends out a sound loud enough for a whole village.', 3, FR, [2.7, 0, 0], [-0.6, 0.9, 3.3]),
      { c: '点音符试试：手指从下往上一个个放开，音就一级级升高。|Try the notes: lift the fingers one by one from the bottom and the pitch climbs.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat;
      K.stage({ paint: '#ecdcb8', floor: '#9a6b3e', kind: 'rug', rug: '#2f4d6e', trim: '#e2b04a' });
      /* a leaf-shaped shadow puppet screen glow behind: a simple gunungan (tree of life) outline */
      var gun = K.smooth([[0, 0], [0.5, 0.05], [0.62, 0.5], [0.5, 1.0], [0.3, 1.5], [0, 2.2], [-0.3, 1.5], [-0.5, 1.0], [-0.62, 0.5], [-0.5, 0.05]], 90);
      K.extrude(gun, 0.03, W.skin('#b98a4e'), [1.45, 0.9, -2.9], { bevel: 0 });
      K.rod([1.45, 0.1, -2.88], [1.45, 3.05, -2.88], 0.025, W.teak());
      for (var q = 0; q < 6; q++) [1, -1].forEach(function (s) { K.tube([[1.45, 1.15 + q * 0.26, -2.86], [1.45 + s * (0.2 - q * 0.015), 1.3 + q * 0.26, -2.86], [1.45 + s * (0.4 - q * 0.06), 1.25 + q * 0.26, -2.86], [1.45 + s * (0.38 - q * 0.055), 1.12 + q * 0.26, -2.86]], 0.018, K.m.matte('#5c2a16'), { cast: false }); });
      var G = P.frame(K, FR[0], FR[1], FR[2]); P.stretch(K, G, false, 0.55);
      var dark = W.ebony(), mid = W.mahogany(), pale = W.teak(), bone = W.ivory(), br = W.brass();
      /* fan-shaped palm-leaf reed in several layers */
      var leaf = K.mat.skin('#d8c07a', { side: T.DoubleSide });
      P.reed(K, G, [0, 0, 0], 0.2, 0.085, 0.022, { mat: leaf, gap: 0.022 });
      P.reed(K, G, [0.015, 0, 0], 0.18, 0.075, 0.026, { mat: leaf, gap: 0.034 });
      P.bind(K, G, 0.2, 0.06, 0.02, W.felt('#a3271c'), { shell: false });
      P.turned(K, G, [[0.018, 0.2], [0.02, 0.33], [0.2, 0.332], [0.225, 0.345], [0.2, 0.362], [0.022, 0.365], [0.026, 0.56], [0.05, 0.6]], W.lacquer('#4a2a18'));
      P.turned(K, G, [[0.022, 0.365], [0.024, 0.45], [0.028, 0.62]], br);
      /* turned body: top knob, straight fingerboard, ringed skirt */
      var top = [[0.03, 0.56], [0.07, 0.565], [0.115, 0.6], [0.13, 0.65], [0.112, 0.7], [0.1, 0.72], [0.12, 0.75], [0.125, 0.79], [0.105, 0.83]];
      P.turned(K, G, top, pale, { shell: true });
      var body = [[0.105, 0.82], [0.11, 0.85], [0.118, 1.2], [0.128, 1.6], [0.142, 2.0], [0.152, 2.26]];
      P.turned(K, G, body, mid, { shell: true });
      [0.88, 2.26].forEach(function (x) { P.turned(K, G, [[P.rad(body, x) - 0.005, x - 0.03], [P.rad(body, x) + 0.018, x - 0.02], [P.rad(body, x) + 0.018, x + 0.02], [P.rad(body, x) - 0.005, x + 0.03]], bone); });
      var bell = [[0.15, 2.28], [0.185, 2.3], [0.2, 2.34], [0.18, 2.38], [0.172, 2.42], [0.19, 2.46], [0.21, 2.49], [0.2, 2.53], [0.215, 2.6], [0.245, 2.7], [0.29, 2.8], [0.35, 2.9], [0.415, 2.98], [0.44, 3.01], [0.43, 3.04], [0.38, 3.03]];
      P.turned(K, G, bell, dark, { shell: true, seg: 56 });
      [[0.262, 2.74], [0.318, 2.85], [0.436, 3.0]].forEach(function (q) { K.torus(q[0], 0.011, q[1] > 2.9 ? br : bone, [q[1], 0, 0], { p: G, ry: Math.PI / 2 }); });
      /* small carved petals round the bell */
      for (var i = 0; i < 14; i++) { var a = i / 14 * Math.PI * 2, pp = P.polar(2.92, a, 0.372), e = K.ball(0.03, W.gold(), pp, { p: G, cast: false }); e.scale.set(1.5, 0.6, 0.8); e.rotation.x = a; }
      rx.forEach(function (x) { P.hole(K, G, x, 0, P.rad(body, x), 0.036, { rim: '#6a2f18' }); });
      P.hole(K, G, 1.07, Math.PI, P.rad(body, 1.07), 0.036, { rim: '#6a2f18' });
      /* woven cord from the disc to the body with a little cloth */
      K.tube([[0.35, -0.2, 0.05], [0.5, -0.3, 0.1], [0.7, -0.26, 0.08], [0.78, -0.13, 0]], 0.012, W.felt('#d29b22'), { p: G });
      var A = function (x) { return [x, P.rad(body, x), 0]; };
      var up = P.hand(K, G, rx.slice(0, 3).map(A), [0, 1, 0], [0, -0.2, -1], { s: 0.88, cuff: '#1f6f6b', arm: [0.55, -0.2, -1], thumb: [1.07, -0.13, 0] });
      var lo = P.hand(K, G, rx.slice(3).map(A), [0, 1, 0], [0, -0.2, 1], { s: 0.88, cuff: '#1f6f6b', arm: [0.4, -0.3, 1], thumb: [1.7, -0.15, 0] });
      var mo = P.mouth(K, G, [0.15, 0, 0], [0.33, 0, 0], 1.25, 1);
      var c = P.control(K, S, { closed: 67, steps: [0, 2, 4, 5, 7, 9, 11], N: 7, x: rx, start: 0.1, end: 3.0, hands: [[up, 0, 3], [lo, 3, 4]], g: G });
      P.air(K, G, [[0.1, 0, 0], [3.0, 0, 0]], function (u) { var q = 0.1 + u * 2.9; return q < 0.6 ? 0.026 : q < 2.3 ? 0.035 + (q - 0.6) * 0.05 : P.rad(bell, q) * 0.8; }, { mode: 'cone', len: c.len, waves: c.waves, wa: 0.34, size: 0.24 });
      K.sound([2.98, 0, 0], { p: G, axis: 'x', move: [0.75, 0, 0], r0: 0.35, r1: 1.1 });
      K.hitBox(0.7, 0.8, 0.8, [2.75, 0, 0], { m: 67 }, { p: G });
      K.on(function (S) { mo.scale.setScalar(1.25 * (1 + 0.05 * S.amp)); });
      P.tag(K, G, '棕榈叶哨片|Palm-leaf reed', [0.05, 0.16, -0.05]);
      P.tag(K, G, '椰壳唇片|Coconut lip disc', [0.35, 0.22, 0.1], { to: 3 });
      P.tag(K, G, '音孔|Finger holes', [1.55, 0.2, 0]);
      P.tag(K, G, '木碗|Wooden bell', [2.85, 0.35, 0]);
    }
  });
})();

/* ================= sheng, hulusi, xun ================= */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360, P = H.windKit;

  /* ---------- sheng ---------- */
  H.item({
    id: 'sheng', fam: 'wind', region: 'cn', e: '🎐', n: '笙|Sheng (mouth organ)',
    what: '一个小碗上插着一圈竹管，每根管子脚下有一片会振动的铜簧。它能同时吹出几个音，是会“唱和声”的管乐器。|A small bowl holding a ring of bamboo pipes, each with a thin brass tongue at its foot. It can sound several notes at once, so one player can make chords.',
    how: '往碗里吹气或吸气都行。只有把某根管子下面的小孔按住，管里的空气柱才会和铜簧“合拍”，铜簧就来回振动发声；小孔放开，簧片就不响。管子越长、簧片越慢，音越低。|Air may be blown in or sucked out. A pipe sounds only when its small finger hole is covered: then the air column in the pipe matches the brass tongue, which swings to and fro. With the hole open the tongue stays silent. Longer pipes with slower tongues give lower notes.',
    nums: [['常用音域|Range', '约 A4–F♯6（传统 17 管）|about A4–F♯6 (traditional 17-pipe)'], ['竹管|Pipes', '传统 17 根，现代可到 36 根以上|17 traditionally, 36 or more today'], ['簧片|Tongues', '薄铜片，吹吸都响|thin brass, sound on blow and draw']],
    when: '三千多年前|over 3,000 years ago', year: -1100, place: ['随州（曾侯乙墓）, 湖北, 中国|Suizhou, Marquis Yi\'s tomb, Hubei, China', 31.69, 113.37],
    hist: '商代甲骨文里已有像笙的字，战国曾侯乙墓出土过笙的实物。十八世纪笙传到欧洲，它的“自由簧”引起了注意，后来的口琴、手风琴和风琴也用这种簧片。|A character that looks like a mouth organ appears in Shang oracle bones, and actual instruments were found in the tomb of Marquis Yi. Sheng reached Europe by the 18th century; the harmonica and accordion later used the same kind of free reed.',
    famous: ['《凤凰展翅》（胡天泉、董洪德）|Feng Huang Zhan Chi, The Phoenix Spreads Its Wings (Hu Tianquan, Dong Hongde)', '《孔雀开屏》（传统风格独奏曲）|Kong Que Kai Ping, The Peacock Spreads Its Tail', '昆曲和江南丝竹合奏|Kunqu opera and Jiangnan silk-and-bamboo ensembles'],
    facts: ['成语“滥竽充数”里的“竽”，就是笙的大哥。|The yu in the famous Chinese story of the man who pretended to play is a big brother of the sheng.', '竹管排成一圈，两边高低对称，古人说它像凤凰收起的翅膀。|The ring of pipes rises like a pair of folded wings, and people compared it to a phoenix.'],
    care: '嘴里的水汽会让簧片受潮，吹完要倒过来晾一晾。不要用力磕碰，簧片上的蜡和铜都很娇气。|Breath makes the tongues damp, so let it dry after playing. Do not knock it: the tongues and the wax that tunes them are delicate.',
    quiz: [
      ['怎样让一根管子响？|How do you make one pipe sound?', ['按住它的小孔|Cover its small hole', '敲它|Tap it', '把它拔出来|Pull it out'], 0, '按住小孔，管里的空气才和簧片合拍。|With the hole covered, the air in the pipe matches the tongue.'],
      ['笙和下面哪种乐器用同类簧片？|Which instrument uses the same kind of reed?', ['小提琴|Violin', '口琴|Harmonica', '鼓|Drum'], 1, '都是“自由簧”，吹和吸都能响。|Both use free reeds, which sound on blow and draw.'],
      ['笙有什么特别的本领？|What can a sheng do that most pipes cannot?', ['发光|Glow', '自己走路|Walk', '同时发几个音|Play several notes at once'], 2, '按住几个孔就有几个音，成了和声。|Cover several holes and you hear a chord.']
    ],
    wiki: ['Sheng (instrument)', '笙'], media: 'sheng Chinese mouth organ', rec: 'File:Soprano Sheng Chromatic Scale.ogg',
    voice: { type: 'sustain', h: [0.9, 1, 0.55, 0.6, 0.3, 0.35, 0.2, 0.18, 0.1, 0.09, 0.06], roll: 7000, formants: [[2400, 3, 0.8]], attack: 0.05, release: 0.09, noise: 0.015, noiseF: 4800, detune: 3, trem: [4.8, 0.12],
      mix: [{ v: { type: 'sustain', h: [0.9, 0.8, 0.4, 0.3, 0.2, 0.12], roll: 7000, attack: 0.06, release: 0.09 }, ratio: 1.5, g: 0.42 }] },
    range: [69, 90], key: 2, maxPads: 13, base: 74,
    adj: { kind: 'length', n: '管长（大小）|Pipe length' },
    tune: { n: '原创小段（五声和鸣）|Short original phrase, five-note scale', bpm: 88, seq: 'D5 E5 F#5:2 A5 F#5 E5:2 D5 F#5 A5 B5 A5:3 -:.5 B5 D6 B5:.5 A5:.5 F#5:2 E5 F#5:.5 E5:.5 D5 B4 A4:2 D5:3' },
    chain: ['吹气或吸气|Blow or draw', '铜簧振动|Brass tongue', '竹管共鸣|Pipe resonates', '声音传出|Sound', '换管子|Other pipes'],
    view: { cam: [-0.5, 3.1, 5.9], at: [0.32, 2.2, 0] },
    steps: [
      { c: '双手捧着笙斗，嘴对着吹嘴吹气或吸气，手指按住要响的管子的小孔。|The hands cup the bowl. The player blows or draws at the mouthpiece and covers the small holes of the pipes that should sound.', chain: 0 },
      { c: '透视看笙斗：每根管脚都有一片小铜簧。被选中的那片（橙色）在框里来回穿过，振动发声。|Look into the bowl: each pipe foot carries a small brass tongue. The chosen one (orange) swings through its slot and makes the sound.', chain: 1, xray: true, cam: [-2.75, 2.35, 1.0], at: [-0.1, 1.3, 0] },
      { c: '按住小孔后，这根管里的空气柱和簧片合拍，一起振动，把音稳住、放大。|With the hole covered, the air column in that pipe moves in step with the tongue, steadying and strengthening the note.', chain: 2, xray: true, cam: [-1.3, 3.0, 5.3], at: [0.25, 2.2, 0] },
      { c: '声音从竹管上的音窗和管口传出去。几根管子一起响，就是和声。|Sound leaves through slots and the open tops of the pipes. Several pipes together make a chord.', chain: 3, cam: [-1.5, 3.9, 4.3], at: [0, 2.45, 0] },
      { c: '点一根竹管，或者按音符试试：不同的管子、不同的簧，就有不同的音。|Tap a pipe or a note button: each pipe with its own tongue has its own note.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat;
      K.stage({ paint: '#e3dccf', floor: '#8c5f3a', kind: 'rug', rug: '#6d3b2e' });
      var all = K.group([0, 0, 0]); P.stretch(K, all, true, 0.35);
      var cy = 0.72, blk = W.lacquer('#2a1712'), sil = W.silver(), ring = W.brass();
      K.lathe([[0.02, 0], [0.16, 0.0], [0.2, 0.03], [0.3, 0.1], [0.44, 0.28], [0.53, 0.5], [0.55, 0.68], [0.52, 0.8], [0.47, 0.86]], blk, [0, cy, 0], { p: all, shell: true });
      K.cyl(0.47, 0.47, 0.03, blk, [0, cy + 0.86, 0], { p: all, shell: true });
      K.torus(0.5, 0.025, ring, [0, cy + 0.83, 0], { p: all, rx: Math.PI / 2 }); K.torus(0.55, 0.014, ring, [0, cy + 0.66, 0], { p: all, rx: Math.PI / 2 }); K.torus(0.19, 0.02, ring, [0, cy + 0.02, 0], { p: all, rx: Math.PI / 2 });
      /* spout and mouthpiece towards the player on the right */
      K.tube([[0.4, cy + 0.5, 0.0], [0.65, cy + 0.55, 0.0], [0.92, cy + 0.68, 0.0], [1.12, cy + 0.8, 0]], 0.105, blk, { p: all, shell: true, sides: 20 });
      var mp = K.group([1.12, cy + 0.8, 0], { p: all, rz: -1.02 }); K.lathe([[0.1, -0.05], [0.125, -0.03], [0.125, 0.04], [0.15, 0.08], [0.15, 0.12], [0.06, 0.13]], W.ivory(), [0, 0, 0], { p: mp });
      /* 17 pipes: gap in the ring at the player's side; tall at the far side, stepping down like wings */
      var hs = [0.95, 1.15, 1.4, 1.65, 1.95, 2.2, 2.4, 2.5, 2.5, 2.5, 2.4, 2.2, 1.95, 1.65, 1.4, 1.15, 0.95];
      var bam = [W.bamboo('#a87238'), W.bamboo('#8f5a2c'), W.bamboo('#b98544')], dark = K.m.matte('#130c07');
      /* the 13 sounding pipes, low notes on the tall ones */
      var notes = [69, 71, 73, 74, 76, 78, 79, 81, 83, 85, 86, 88, 90], order = [8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14], of = {}; order.forEach(function (p, i) { of[p] = notes[i]; });
      var pipes = hs.map(function (h, i) {
        var a = Math.PI + (i - 8) * (Math.PI * 2 / 18.4), x = Math.cos(a) * 0.35, z = Math.sin(a) * 0.35, g = K.group([x, cy + 0.86, z], { p: all }), r = 0.057;
        K.lathe([[r, 0], [r, h * 0.34], [r * 1.12, h * 0.35], [r * 0.99, h * 0.362], [r * 0.97, h * 0.7], [r * 1.1, h * 0.712], [r * 0.96, h * 0.725], [r * 0.95, h]], bam[i % 3], [0, 0, 0], { p: g, seg: 18, shell: true });
        K.cyl(r * 1.05, r * 1.05, 0.05, i % 2 ? sil : ring, [0, h - 0.03, 0], { p: g, open: true });
        K.cyl(r * 0.85, r * 0.85, 0.01, dark, [0, h - 0.012, 0], { p: g, cast: false });
        /* finger hole near the bowl and a sound slot higher up, both on the outside */
        var ox = Math.cos(a), oz = Math.sin(a), hl = K.cyl(0.026, 0.026, 0.012, dark, [ox * r, 0.16, oz * r], { p: g, cast: false }); hl.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(ox, 0, oz));
        var sl = K.box(0.012, 0.2, 0.03, dark, [ox * r * 0.96, h * 0.55, oz * r * 0.96], { p: g, cast: false, r: 0 }); sl.rotation.y = -a;
        /* foot and brass tongue inside the bowl */
        K.cyl(0.05, 0.036, 0.34, W.teak(), [0, -0.17, 0], { p: g, shell: true });
        K.box(0.03, 0.24, 0.05, W.brass({ color: '#c99a3f' }), [ox * 0.03, -0.18, oz * 0.03], { p: g, r: 0.004 }).rotation.y = -a;
        var tg = K.group([ox * 0.055, -0.08, oz * 0.055], { p: g }); tg.rotation.y = -a;
        var tm = K.m.glow('#f0c96a', 0.05), tongue = K.box(0.008, 0.19, 0.034, tm, [0, -0.095, 0], { p: tg, r: 0 });
        var ref = of[i] != null ? { m: of[i] } : { m: 81 };
        K.hitBox(0.13, h, 0.13, [0, h / 2, 0], ref, { p: g });
        return { g: g, m: of[i], tg: tg, tm: tm, h: h, a: a, k: 0 };
      });
      /* metal hoop that holds the ring together */
      K.torus(0.415, 0.022, ring, [0, cy + 1.62, 0], { p: all, rx: Math.PI / 2 });
      K.box(0.1, 0.09, 0.05, ring, [-0.42, cy + 1.62, 0], { p: all, ry: Math.PI / 2 });
      /* hands: the near one wraps round the front of the bowl */
      var tips = [cy + 1.16, cy + 1.03, cy + 0.9, cy + 0.78].map(function (y, i) { return [-0.1 + i * 0.03, y, 0.44 + (i > 1 ? 0.07 : 0)]; });
      var h1 = P.hand(K, all, tips, [-0.15, 0, 1], [1, -0.15, 0.1], { s: 1.12, cuff: '#7a2e2a', arm: [0.8, -0.8, 0.45], high: 0.03 });
      P.hand(K, all, tips.map(function (t) { return [t[0], t[1], -t[2]]; }), [-0.15, 0, -1], [1, -0.15, -0.1], { s: 1.12, cuff: '#7a2e2a', arm: [0.8, -0.8, -0.45], high: 0.03 });
      P.mouth(K, all, [1.33, cy + 0.94, 0], [0.75, cy + 0.6, 0], 1.25);
      /* breath swirling in the bowl; the air column in the chosen pipe */
      var bw = K.particles(60, '#35a7f0', 0.15, function (i, v, S) { if (S.amp < 0.03) return false; var u = H.frac(S.t * 0.9 + H.rnd(i)), a = H.rnd(i + 3) * 6.28 + S.t * 2, r = 0.38 * (1 - u * 0.4) * Math.sqrt(H.rnd(i + 5)); v.set(Math.cos(a) * r, cy + 0.2 + u * 0.55, Math.sin(a) * r); }, { p: all, tex: 'soft' });
      bw.material.depthTest = false; bw.renderOrder = 6; K.onlyXray(bw);
      var ag = K.group([0, cy + 0.86, 0], { p: all });
      P.air(K, ag, [[0, 0, 0], [0, 1, 0]], 0.045, { mode: 'closed', wa: 0.2, count: 160 });
      var outg = K.group([0, 0, 0], { p: all }); K.sound([0, 0, 0], { p: outg, axis: 'y', move: [0, 0.75, 0], r0: 0.08, r1: 0.75 });
      var cur = null;
      function pick(m) { pipes.forEach(function (p) { if (p.m === m) cur = p; }); if (!cur || (cur.m !== m)) { var best = null; pipes.forEach(function (p) { if (p.m != null && (!best || Math.abs(p.m - m) < Math.abs(best.m - m))) best = p; }); cur = best; } ag.position.x = cur.g.position.x; ag.position.z = cur.g.position.z; ag.scale.y = cur.h; outg.position.set(cur.g.position.x, cy + 0.86 + cur.h, cur.g.position.z); }
      pick(S.note);
      K.onHit(function (pad, S) { pick(S.note); h1.set(S.note % 3, 0.3); });
      K.on(function (S) {
        if (S.hitT > 0.12) for (var i = 0; i < 4; i++) h1.set(i, 1);
        pipes.forEach(function (p) { var on = p === cur ? S.amp : 0; p.tg.rotation.z = on * 0.3 * Math.sin(S.vib); p.tm.color.set(on > 0.05 ? '#ff7a1a' : '#f0c96a'); p.tm.emissive.set(on > 0.05 ? '#ff7a1a' : '#f0c96a'); p.tm.emissiveIntensity = 0.05 + on * 0.9; p.tm.depthTest = on < 0.05; p.tg.children[0].renderOrder = 9; p.tm.transparent = on > 0.05; p.tg.scale.set(1, 1, on > 0.05 ? 1.5 : 1); p.g.position.y = cy + 0.86 + on * 0.035; });
      });
      P.tag(K, all, '竹管|Bamboo pipes', [-0.45, cy + 2.7, 0]);
      P.tag(K, all, '小孔（按住才响）|Hole: cover to sound', [-0.5, cy + 1.06, 0.2], { from: 0 });
      P.tag(K, all, '笙斗|Wind bowl', [-0.45, cy + 0.35, 0.3]);
      P.tag(K, all, '铜簧|Brass tongues', [0.2, cy + 0.6, 0.35], { xray: true });
      P.tag(K, all, '吹嘴|Mouthpiece', [1.15, cy + 1.0, 0]);
    }
  });

  /* ---------- hulusi ---------- */
  var FH = [[-0.3, 3.82, -0.45], [0.12, -1, 0.26], [0, 0.26, 1]];
  var hx = [2.14, 2.3, 2.46, 2.62, 2.81, 2.97, 3.13];
  var hb = { type: 'sustain', h: [1, 0.1, 0.42, 0.06, 0.17, 0.03, 0.08, 0.02, 0.03], roll: 3600, formants: [[700, 3, 0.7]], vib: [5, 18, 0.25], attack: 0.07, release: 0.1, noise: 0.012, noiseF: 2600, scoop: [45, 0.09] };
  var hn = [64, 67, 69, 71, 72, 74, 76, 77, 79, 81];
  H.item({
    id: 'hulusi', fam: 'wind', region: 'cn', e: '🫙', n: '葫芦丝|Hulusi (gourd flute)',
    what: '云南傣族等民族的乐器：一个葫芦下面插三根竹管，中间那根吹旋律，旁边的发出持续的长音。|An instrument of the Dai and other peoples of Yunnan: a gourd with three bamboo pipes. The middle pipe plays the tune while the side pipes hum a steady note.',
    how: '气从葫芦嘴吹进去，葫芦像个小气箱。藏在葫芦里的铜簧片被气流带动，来回振动，让竹管里的空气发声。主管上有指孔，按住越多，音越低；副管没有指孔，所以一直是同一个音。|Breath enters at the top and the gourd works as a small air chamber. Brass tongues hidden inside it swing in the airflow and set the air in the pipes sounding. The main pipe has finger holes: the more are covered, the lower the note. The side pipes have none, so they hold one note.',
    nums: [['音域|Range', '约 E4–A5（C 调），一个八度多|about E4–A5 (in C), a little over an octave'], ['竹管|Pipes', '3 根（1 主管 + 2 副管）|3 (1 melody + 2 drones)'], ['指孔|Finger holes', '前 6 后 1|6 front, 1 back']],
    when: '起源不明，流传已有数百年|origin unclear; several centuries old', year: 1600, place: ['德宏（梁河）, 云南, 中国|Lianghe, Dehong, Yunnan, China', 24.80, 98.30],
    hist: '葫芦丝流行在云南西部的傣族、阿昌族、德昂族等地区，过去常在田间和节日里吹。二十世纪后期改良了音准，很快在全国流行，成为许多孩子的入门乐器。|It comes from the Dai, Achang and De\'ang peoples of western Yunnan, who played it in the fields and at festivals. Its tuning was improved in the later 20th century and it became popular all over China, often as a child\'s first instrument.',
    famous: ['《月光下的凤尾竹》（施光南）|Phoenix-Tail Bamboo in the Moonlight (Shi Guangnan)', '《竹林深处》（杨正玺、龚全国）|Deep in the Bamboo Grove (Yang Zhengxi, Gong Quanguo)', '傣族民间曲调《古歌》|Gu Ge, old Dai folk melody'],
    facts: ['“丝”是说它的长音像丝一样绵绵不断。|The "si" in its name means silk, for the smooth, thread-like sound.', '每个葫芦长得都不一样，所以没有两把一模一样的葫芦丝。|Every gourd grows differently, so no two hulusi look exactly alike.'],
    care: '不要倒着吹水或用力甩，簧片怕潮。放在盒子里，避免压到葫芦，葫芦壳很薄。|Keep the tongues dry and never shake it hard. Store it in a case: the gourd shell is thin and cracks when squeezed.',
    quiz: [
      ['旋律由哪根管子吹？|Which pipe plays the melody?', ['中间的主管|The middle pipe', '左边的副管|The left side pipe', '葫芦嘴|The gourd neck'], 0, '只有主管有一排指孔。|Only the middle pipe has a row of finger holes.'],
      ['声音从哪里开始振动？|What vibrates first?', ['流苏|The tassel', '葫芦里的铜簧|Brass tongues in the gourd', '葫芦外壳|The gourd shell'], 1, '气流带动小铜片来回振动。|The airflow makes the small brass tongues swing.'],
      ['旁边副管的声音是怎样的？|What do the side pipes sound like?', ['越来越快|Faster and faster', '像鼓|Like a drum', '一直是同一个长音|One long steady note'], 2, '副管没有指孔，所以音不变。|They have no finger holes, so the note never changes.']
    ],
    wiki: ['Hulusi', '葫芦丝'], media: 'hulusi gourd flute',
    voice: hb,
    pads: hn.map(function (m) { return { k: H.noteName(m), n: H.noteName(m), m: m, v: Object.assign({}, hb, m === 64 ? {} : { mix: [{ v: { type: 'sustain', h: [1, 0.15, 0.5, 0.08, 0.22, 0.04, 0.1], roll: 3000, attack: 0.05, release: 0.08, vib: [4.4, 6, 0] }, ratio: Math.pow(2, (64 - m) / 12), g: 0.3 }] }) }; }),
    adj: { kind: 'length', n: '管长|Pipe length' },
    tune: { n: '原创小段（傣乡风）|Short original phrase, Yunnan style', bpm: 72, seq: 'G4:.5 A4:.5 C5:2 E5 D5:.5 C5:.5 A4:2 G4:.5 A4:.5 C5 D5 E5:2 G5 E5:.5 D5:.5 C5 D5:3 E5:.5 G5:.5 A5:2 G5 E5 D5:.5 E5:.5 C5 A4:2 C5:.5 D5:.5 E5 D5:.5 C5:.5 A4 G4 A4:.5 C5:.5 C5:3' },
    chain: ['吹气按孔|Blow & finger', '铜簧振动|Brass tongue', '竹管空气柱|Air in the pipe', '声音传出|Sound', '变音高|Change pitch'],
    view: { cam: [0.7, 2.5, 5.7], at: [0, 2.12, 0] },
    steps: [
      { c: '含住葫芦顶上的竹嘴轻轻吹气，双手按住中间主管上的指孔。|Blow gently into the bamboo tube on top of the gourd and cover the holes of the middle pipe with both hands.', chain: 0 },
      P.step('透视看葫芦肚子：每根竹管插进去的一头都有一片小铜簧，气流一来它就飞快地摆动。|Look into the gourd: the end of each pipe carries a small brass tongue that swings quickly when air flows past.', 1, FH, [1.45, 0, 0], [0.35, 0.35, 2.1], { xray: true }),
      { c: '簧片让主管里的空气柱振动；两边的副管也在响，发出一条长长的“丝”。|The tongue sets the air column in the main pipe vibrating, while the side pipes add one long silky note.', chain: 2, xray: true, cam: [1.3, 2.5, 4.9], at: [0, 2.1, 0] },
      P.step('声音从第一个放开的指孔和三根管子的下端传出去。|Sound leaves at the first open finger hole and at the lower ends of the pipes.', 3, FH, [2.8, 0, 0], [0.6, 0.6, 3.3]),
      { c: '点音符试试：主管的音跟着手指变，旁边的长音一直不变。|Try the notes: the main pipe follows the fingers while the steady side note stays the same.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat;
      K.stage({ paint: '#d8e6d0', floor: '#a5794a', kind: 'rug', rug: '#2f7a5c', trim: '#f0cf7a' });
      var G = P.frame(K, FH[0], FH[1], FH[2]); P.stretch(K, G, false, 0.4);
      var gm = P.paint(256, 256, function (g, w, h) { var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#b9702a'); gr.addColorStop(0.5, '#d99a45'); gr.addColorStop(1, '#c07a30'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (var i = 0; i < 420; i++) { g.fillStyle = H.rnd(i) > 0.5 ? 'rgba(110,52,12,' + H.rnd(i + 1) * 0.25 + ')' : 'rgba(255,214,140,' + H.rnd(i + 2) * 0.25 + ')'; g.beginPath(); g.ellipse(H.rnd(i + 3) * w, H.rnd(i + 4) * h, 2 + H.rnd(i + 5) * 9, 1 + H.rnd(i + 6) * 4, 0, 0, 7); g.fill(); } }, { roughness: 0.28 });
      /* mouth tube and gourd with its natural waist */
      P.turned(K, G, [[0.055, 0], [0.075, 0.01], [0.078, 0.34], [0.075, 0.42]], W.bamboo('#d8b264'));
      P.turned(K, G, [[0.078, 0.33], [0.1, 0.335], [0.1, 0.39], [0.08, 0.4]], W.silver());
      var gd = [[0.08, 0.39], [0.13, 0.42], [0.2, 0.5], [0.245, 0.6], [0.25, 0.68], [0.225, 0.78], [0.19, 0.87], [0.185, 0.93], [0.21, 1.01], [0.29, 1.13], [0.38, 1.27], [0.44, 1.43], [0.455, 1.57], [0.43, 1.7], [0.36, 1.81], [0.25, 1.88], [0.14, 1.9]];
      P.turned(K, G, gd, gm, { shell: true, seg: 56 });
      /* metal plate where the pipes enter */
      K.box(0.08, 0.22, 0.62, W.silver(), [1.885, 0, 0], { p: G, r: 0.035 });
      var bam = W.bamboo('#b4803e'), R = 0.075;
      var pr = P.bamboo(1.62, R, R, [0.9], 0.08).map(function (q) { return [q[0], q[1] + 1.85]; });
      P.turned(K, G, pr, bam, { shell: true });
      [[-0.19, 1.05], [0.19, 1.25]].forEach(function (d) {
        P.turned(K, G, P.bamboo(d[1], 0.058, 0.058, [0.55], 0.08).map(function (q) { return [q[0], q[1] + 1.85]; }), W.bamboo('#c4924c'), { at: [0, -0.02, d[0]], shell: true });
        P.turned(K, G, [[0.03, 1.83 + d[1]], [0.066, 1.835 + d[1]], [0.066, 1.9 + d[1]], [0.03, 1.905 + d[1]]], W.silver(), { at: [0, -0.02, d[0]] });
      });
      P.turned(K, G, [[0.045, 3.42], [0.086, 3.425], [0.086, 3.5], [0.045, 3.505]], W.silver());
      K.box(0.07, 0.17, 0.52, W.lacquer('#8d1f18'), [2.02, -0.01, 0], { p: G, r: 0.03 });
      hx.forEach(function (x) { P.hole(K, G, x, 0, R, 0.032, { rim: '#e4bd78' }); });
      P.hole(K, G, 2.2, Math.PI, R, 0.032);
      /* brass tongues inside the gourd */
      var tg = [[0, R], [-0.19, 0.055], [0.19, 0.055]].map(function (q, i) {
        K.cyl(q[1] * 0.8, q[1] * 0.8, 0.34, W.brass({ color: '#c99a3f' }), [1.7, i ? -0.02 : 0, q[0]], { p: G, rz: Math.PI / 2 });
        var t = K.group([1.57, q[1] * 0.8 + 0.01 - (i ? 0.02 : 0), q[0]], { p: G }), m = K.m.glow('#ff7a1a', 0.6); K.box(0.24, 0.01, 0.05, m, [0.12, 0, 0], { p: t, r: 0 }); return t;
      });
      var t1 = P.world(FH, [3.4, -0.03, 0.08]); P.tassel(K, [t1[0] - 0.1, 0.92, t1[2] - 0.1], '#cf2a20', 0.8);
      var A = function (x) { return [x, R, 0]; };
      var up = P.hand(K, G, hx.slice(1, 4).map(A), [0, 1, 0], [0, -0.05, -1], { s: 0.82, cuff: '#e9b13c', arm: [0.35, -0.2, -1], high: 0.12, thumb: [2.3, -0.1, 0] });
      var lo = P.hand(K, G, hx.slice(4).map(A), [0, 1, 0], [0, -0.05, 1], { s: 0.82, cuff: '#e9b13c', arm: [0.3, -0.2, 1], high: 0.12, thumb: [2.85, -0.1, 0] });
      P.mouth(K, G, [-0.02, 0, 0], [0.35, 0, 0], 0.95);
      var c = P.control(K, S, { closed: 64, steps: [0, 3, 5, 7, 8, 10, 12, 13, 15], N: 7, span: 99, x: hx, start: 1.85, end: 3.45, hands: [[up, 1, 3], [lo, 4, 3]], g: G, hw: 0.13 });
      P.air(K, G, [[1.85, 0, 0], [3.45, 0, 0]], 0.06, { mode: 'closed', len: c.len, wa: 0.22, count: 200 });
      P.air(K, G, [[1.85, -0.02, -0.19], [2.9, -0.02, -0.19]], 0.04, { mode: 'closed', wave: false, count: 90 });
      P.air(K, G, [[1.85, -0.02, 0.19], [3.1, -0.02, 0.19]], 0.04, { mode: 'closed', wave: false, count: 90 });
      var bw = K.particles(60, '#35a7f0', 0.15, function (i, v, S) { if (S.amp < 0.03) return false; var u = H.frac(S.t * 0.8 + H.rnd(i)), x = 0.42 + u * 1.2, a = H.rnd(i + 3) * 6.28, r = P.rad(gd, x) * 0.75 * Math.sqrt(H.rnd(i + 5)); v.set(x, Math.cos(a) * r, Math.sin(a) * r); }, { p: G, tex: 'soft' }); bw.material.depthTest = false; bw.renderOrder = 6; K.onlyXray(bw);
      var out = K.group([1, 0, 0], { p: G }); K.sound([0, 0.08, 0], { p: out, axis: 'y', move: [0, 0.8, 0], r0: 0.06, r1: 0.55 });
      K.sound([3.5, 0, 0], { p: G, axis: 'x', move: [0.3, 0, 0], r0: 0.1, r1: 0.55, n: 3, color: '#c0567a' });
      K.hitBox(0.9, 0.9, 0.9, [1.45, 0, 0], { m: 72 }, { p: G }); K.hitBox(0.25, 0.2, 0.2, [3.38, 0, 0], { m: 64 }, { p: G });
      K.on(function (S) { out.position.x = 1.85 + c.len() * 1.6; tg.forEach(function (t, i) { t.rotation.z = S.amp * 0.28 * Math.sin(S.vib * (i ? 0.8 : 1) + i); }); });
      P.tag(K, G, '葫芦（气箱）|Gourd air chamber', [1.4, 0.3, -0.3]);
      P.tag(K, G, '主管|Melody pipe', [2.62, 0.2, 0]);
      P.tag(K, G, '副管（长音）|Drone pipe', [3.0, 0, 0.3]);
      P.tag(K, G, '铜簧|Brass tongues', [1.6, 0.2, 0.25], { xray: true });
    }
  });

  /* ---------- xun ---------- */
  var XP = [[0.02, 0], [0.3, 0.0], [0.42, 0.03], [0.62, 0.2], [0.77, 0.45], [0.83, 0.75], [0.8, 1.05], [0.69, 1.35], [0.53, 1.6], [0.36, 1.78], [0.24, 1.86], [0.17, 1.88], [0.13, 1.87]];
  var xh = [[-0.3, 0.58], [0.3, 0.58], [-0.4, 0.82], [0.4, 0.82], [-0.38, 1.07], [0.38, 1.07], [-0.27, 1.3], [0.27, 1.3]];
  H.item({
    id: 'xun', fam: 'wind', region: 'cn', e: '🏺', n: '埙|Xun (clay vessel flute)',
    what: '用陶土烧成的蛋形乐器，只有一个手掌大。声音低沉、空旷，好像远古的风。|An egg-shaped flute of baked clay, about the size of a hand. Its voice is low and hollow, like an ancient wind.',
    how: '气流吹过顶上的吹口，把一小团空气往里推，里面的空气像弹簧一样又把它弹出来，一进一出就成了声音。埙没有长管子，音高看“肚子”多大、开了多少孔：孔开得越多，弹得越快，音越高。|Breath across the top hole pushes a small plug of air inward; the air inside acts like a spring and pushes it out again. That in-and-out is the sound. There is no long pipe: pitch depends on the size of the belly and how much hole is open. More open holes make a quicker bounce and a higher note.',
    nums: [['常用音域|Range', '约 C4–F5（F 调十孔埙）|about C4–F5 (ten-hole xun in F)'], ['音孔|Finger holes', '古代 1–6 个，现代 8–10 个|1–6 long ago, 8–10 today'], ['高度|Height', '约 8–12 cm|about 8–12 cm']],
    when: '约七千年前|about 7,000 years ago', year: -5000, place: ['西安半坡, 陕西, 中国|Banpo, Xi\'an, Shaanxi, China', 34.27, 109.05],
    hist: '浙江河姆渡和西安半坡的新石器时代遗址都出土过陶埙，那时只有一两个孔。商代发展到五个音孔，后来进了宫廷雅乐。一度几乎失传，二十世纪又被重新制作和演奏。|Clay xun with only one or two holes were found at the Neolithic sites of Hemudu and Banpo. By the Shang dynasty there were five finger holes, and later it joined court music. Almost forgotten, it was revived in the 20th century.',
    famous: ['《苏武牧羊》（传统曲调）|Su Wu Mu Yang, Su Wu Tends the Sheep (traditional)', '《阳关三叠》（古曲改编）|Yangguan San Die, Parting at Yangguan (arranged old melody)', '孔庙雅乐|Confucian temple music'],
    facts: ['在古代“八音”分类里，埙是“土”类乐器的代表。|In the ancient Chinese "eight sounds", the xun stands for earth, because it is made of clay.', '西方的陶笛和埙是同一类：都是“容器笛”。|The ocarina belongs to the same group: both are vessel flutes.'],
    care: '陶土一摔就碎，用完放进软布袋。里面的水汽倒出来晾干，不要用水泡。|Clay breaks when dropped, so keep it in a soft bag. Let the moisture dry out and never soak it.',
    quiz: [
      ['埙是用什么做的？|What is a xun made of?', ['烧过的陶土|Baked clay', '竹子|Bamboo', '铜|Bronze'], 0, '所以它在“八音”里属于“土”。|That is why it belongs to "earth" in the eight sounds.'],
      ['放开更多的孔，音会怎样？|What happens when more holes are opened?', ['变低|Lower', '变高|Higher', '没变|No change'], 1, '空气进出更容易，弹得更快，音就高。|Air moves in and out more easily, bounces faster, and the note rises.'],
      ['埙的声音从哪里开始？|Where does its sound start?', ['一根弦|A string', '一片簧|A reed', '顶上的吹口|The blow hole on top'], 2, '气流在吹口边缘来回摆。|The air stream swings at the edge of the blow hole.']
    ],
    wiki: ['Xun (instrument)', '埙'], media: 'xun Chinese vessel flute ocarina', rec: 'File:Recording of Xun.ogg',
    voice: { type: 'sustain', h: [1, 0.07, 0.05, 0.015, 0.01], vib: [4.4, 20, 0.35], attack: 0.11, release: 0.2, noise: 0.06, noiseF: 1100, noiseQ: 0.6, chiff: 0.06, scoop: [55, 0.13] },
    range: [60, 77], key: 5, maxPads: 11, base: 65,
    adj: { kind: 'size', n: '埙的大小|Size of the xun' },
    tune: { n: '原创小段（古风）|Short original phrase, ancient style', bpm: 58, seq: 'C4 D4 F4:2 G4 F4:.5 D4:.5 C4:2 F4 G4 A4:2 C5 A4:.5 G4:.5 F4:2 D5 C5:.5 A4:.5 G4 A4 F4 D4 C4 D4 F4:3' },
    chain: ['吹气按孔|Blow & finger', '吹口气流|Air at the edge', '肚子里的空气|Air in the belly', '声音传出|Sound', '变音高|Change pitch'],
    view: { cam: [0.3, 2.75, 5.3], at: [0, 2.0, 0] },
    steps: [
      { c: '两只手像捧着一颗蛋，手指按住前后的音孔，嘴唇斜斜地吹向顶上的小口。|Both hands hold it like an egg with fingers on the holes, and the lips blow at a slant across the small opening on top.', chain: 0 },
      { c: '气流打在吹口对面的边上，一会儿进、一会儿出。|The air stream strikes the far edge of the opening and flicks in and out.', chain: 1, cam: [0.55, 3.75, 2.2], at: [0, 2.95, 0] },
      { c: '透视看：肚子里的空气像一个软弹簧，一挤一松，把吹口的小气团推出去又吸回来。|Inside, the air in the belly works like a soft spring: squeezed, released, squeezed again, it pushes the small plug of air at the opening out and in.', chain: 2, xray: true, cam: [0.9, 2.7, 4.6], at: [0, 2.0, 0] },
      { c: '声音从吹口和放开的音孔传出去，低沉又空旷。|The low, hollow sound leaves at the blow hole and through any open finger holes.', chain: 3, cam: [1.4, 3.3, 4.7], at: [0, 2.1, 0] },
      { c: '点音符试试：开的孔越多，音越高。把“大小”滑块拉大，埙变大，音就变低。|Try the notes: more open holes give a higher pitch. Slide the size up and the bigger xun sounds lower.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, Y0 = 1.06;
      K.stage({ paint: '#d9cdbb', floor: '#7d5a3c', kind: 'wood' });
      var all = K.group([0, Y0, 0]); P.stretch(K, all, true, 0.7);
      var clay = P.paint(1024, 512, function (g, w, h) {
        g.fillStyle = '#7a4a30'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 1500; i++) { var q = H.rnd(i); g.fillStyle = q > 0.5 ? 'rgba(40,20,12,' + H.rnd(i + 1) * 0.3 + ')' : 'rgba(205,140,95,' + H.rnd(i + 2) * 0.25 + ')'; g.beginPath(); g.ellipse(H.rnd(i + 3) * w, H.rnd(i + 4) * h, 1 + H.rnd(i + 5) * 14, 1 + H.rnd(i + 6) * 5, 0, 0, 7); g.fill(); }
        /* scratched patterns: a cloud-scroll belt low down and rings near the top (v runs bottom to top) */
        function scroll(cx, cy, r) { g.beginPath(); for (var a = 0; a < 11; a += 0.2) { var q = r * a / 11; g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.stroke(); }
        g.strokeStyle = '#2b140b'; g.lineWidth = 5;
        for (var k = 0; k < 16; k++) { scroll(32 + k * 64, h * 0.69, 26); scroll(32 + k * 64, h * 0.2, 20); }
        [0.62, 0.765, 0.14, 0.26].forEach(function (y) { g.beginPath(); g.moveTo(0, h * y); g.lineTo(w, h * y); g.stroke(); });
        g.strokeStyle = 'rgba(240,190,140,.75)'; g.lineWidth = 2.5; for (k = 0; k < 16; k++) { scroll(34 + k * 64, h * 0.69 + 4, 26); scroll(34 + k * 64, h * 0.2 + 3, 20); };
      }, { roughness: 0.62 });
      var egg = K.lathe(XP, clay, [0, 0, 0], { p: all, shell: true, seg: 72 });
      var ol = K.group([0, 0, 0], { p: all, rz: Math.PI / 2 }); P.outline(K, ol, XP.map(function (q) { return [q[0], q[1]]; }), 9);
      /* blow hole */
      var dark = K.m.matte('#150b06');
      K.cyl(0.135, 0.12, 0.02, dark, [0, 1.858, 0], { p: all, cast: false }); K.torus(0.15, 0.022, clay, [0, 1.872, 0], { p: all, rx: Math.PI / 2 });
      function surf(x, y) { var r = P.rad(XP, y), z = Math.sqrt(Math.max(0.01, r * r - x * x)), e = 0.03, dr = (P.rad(XP, y + e) - P.rad(XP, y - e)) / (2 * e); var n = new T.Vector3(x / r, -dr, z / r).normalize(); return { p: new T.Vector3(x, y, z), n: n }; }
      var fz = xh.map(function (q, i) {
        var s = surf(q[0], q[1]), d = K.cyl(0.062, 0.062, 0.016, dark, null, { p: all, cast: false }); d.position.copy(s.p).addScaledVector(s.n, 0.004); d.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), s.n);
        var t = K.torus(0.068, 0.011, K.m.matte('#a56a45'), null, { p: all, cast: false }); t.position.copy(s.p).addScaledVector(s.n, 0.004); t.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), s.n);
        K.hitBox(0.2, 0.2, 0.2, [q[0], q[1], s.p.z + 0.05], { m: [60, 62, 64, 65, 67, 69, 70, 72][i] }, { p: all });
        return s;
      });
      K.play(egg, { m: 65 });
      /* hands cup it from both sides */
      function hand(ix, sx) { var tp = ix.map(function (i) { var s = fz[i]; return [s.p.x, s.p.y, s.p.z]; }); return P.hand(K, all, tp, [sx * 0.42, 0.05, 1], [sx, -0.12, -0.35], { s: 1.36, cuff: '#5b4a3a', arm: [sx * 0.55, -1, -0.1], reach: 0.5, high: -0.1, lift: 0.26, armLen: 0.6 }); }
      var L = hand([6, 4, 2, 0], -1), R = hand([7, 5, 3, 1], 1);
      P.mouth(K, all, [0, 2.12, -0.2], [0, 1.87, 0.1], 1.25);
      /* air in the belly: squeezed and released */
      var bel = K.particles(240, '#1277d4', 0.2, function (i, v, S) {
        var y = 0.12 + H.rnd(i) * 1.6, r = P.rad(XP, y) * 0.86 * Math.sqrt(H.rnd(i + 3)), a = H.rnd(i + 7) * 6.283 + S.t * 0.25, q = 1 - 0.16 * S.amp * (0.5 + 0.5 * Math.sin(S.vib * 0.8));
        v.set(Math.cos(a) * r * q, 0.8 + (y - 0.8) * q, Math.sin(a) * r * q);
      }, { p: all, tex: 'soft' }); bel.material.depthTest = false; bel.renderOrder = 7; K.onlyXray(bel);
      var plug = K.particles(40, '#ff6a00', 0.2, function (i, v, S) { var a = H.rnd(i) * 6.283, r = 0.1 * Math.sqrt(H.rnd(i + 2)); v.set(Math.cos(a) * r, 1.86 + (H.rnd(i + 5) - 0.5) * 0.12 + 0.13 * S.amp * Math.sin(S.vib * 0.8), Math.sin(a) * r); }, { p: all, tex: 'soft' }); plug.material.depthTest = false; plug.renderOrder = 8; K.onlyXray(plug);
      K.sound([0, 1.95, 0.05], { p: all, axis: 'y', move: [0, 0.85, 0.1], r0: 0.14, r1: 0.9 });
      var steps = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16, 17], seq = [[L, 3], [R, 3], [L, 2], [R, 2], [L, 1], [R, 1], [L, 0], [R, 0]];
      function set(m) { var n = 0; steps.forEach(function (s, i) { if (m - 60 >= s) n = i; }); seq.forEach(function (q, i) { q[0].set(q[1], i < n ? 0 : 1); }); }
      set(S.note); K.onHit(function (pad, S) { set(S.note); });
      P.tag(K, all, '吹口|Blow hole', [0.2, 1.95, 0.1]);
      P.tag(K, all, '音孔|Finger holes', [0, 1.02, 0.85]);
      P.tag(K, all, '陶土外壳|Clay shell', [0, 0.35, 0.75]);
      P.tag(K, all, '空气弹簧|Air spring', [0, 0.72, 0.4], { xray: true });
    }
  });
})();

/* ================= panpipes, shakuhachi, bansuri ================= */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360, P = H.windKit;

  /* ---------- panpipes (siku) ---------- */
  var pn = [62, 64, 66, 67, 69, 71, 72, 74, 76, 78, 79, 81, 83];
  H.item({
    id: 'panpipes', fam: 'wind', region: 'la', e: '🎶', n: '排箫（安第斯 siku）|Panpipes (Andean siku)',
    what: '一排长短不同的管子绑在一起，每根管只发一个音。南美安第斯山的 siku 分成两排，常由两个人你一音、我一音地合吹。|A row of tubes of different lengths tied together, one note per tube. The Andean siku has two rows, often shared by two players who take turns, note by note.',
    how: '气流吹过管口的边缘，管里的空气就上下振动。管子底部是封住的，声波到底再弹回来，所以一根封底的管子听起来比同样长的开口管低八度。管子越短，音越高。|Air blown across the rim makes the air in the tube bounce up and down. The bottom is closed, so the wave travels down, bounces and comes back; that is why a closed tube sounds an octave lower than an open one of the same length. Shorter tubes give higher notes.',
    nums: [['音域|Range', '约 D4–B5（中号，各地不同）|about D4–B5 (middle size; varies)'], ['管数|Tubes', '常见 13 根（7 + 6）|often 13 (7 + 6)'], ['最长的管|Longest tube', '约 28 cm（D4）|about 28 cm (D4)']],
    when: '南美约两千年前或更早；中国和希腊的排箫也很古老|2,000 years ago or more in the Andes; ancient China and Greece had them too', year: -200, place: ['的的喀喀湖, 普诺, 秘鲁|Lake Titicaca, Puno, Peru', -15.84, -70.02],
    hist: '秘鲁纳斯卡文化留下了陶土做的排箫。今天在的的喀喀湖一带，几十人的队伍边走边跳边吹 siku，庆祝节日。中国古代也有排箫，古书里叫“箫”。|The Nazca people of Peru left panpipes made of clay. Around Lake Titicaca today, bands of dozens walk, dance and play siku at festivals. Ancient China had panpipes as well, called xiao in old books.',
    famous: ['安第斯节庆 sikuri 乐队|Sikuri festival bands of the Andes', '《老鹰之歌》（Daniel Alomía Robles，1913）|El Cóndor Pasa (Daniel Alomía Robles, 1913)', '莫扎特歌剧《魔笛》中捕鸟人的排箫|Papageno\'s panpipes in The Magic Flute (Mozart)'],
    facts: ['两排的音是错开的，像拉链一样，两个人配合才拼得出完整的旋律。|The notes are split between the two rows like a zip, so two players must fit together to make the tune.', '调音时，可以往管里放小石子或玉米粒，让管子“变短”。|To tune a tube, players may drop in a small pebble or a grain of corn to make it "shorter".'],
    care: '用布擦管口，倒掉管里的水汽，自然晾干。绑绳松了要重新扎紧，不要放在车里暴晒。|Wipe the rims, tip out moisture and let it dry naturally. Retie loose cords, and never leave it in a hot car.',
    quiz: [
      ['哪根管子的音最低？|Which tube is lowest?', ['最长的|The longest', '最短的|The shortest', '颜色最深的|The darkest'], 0, '管子越长，空气振动越慢。|The longer the tube, the slower the air vibrates.'],
      ['管子的底部是怎样的？|What is the bottom of each tube like?', ['插着簧片|It has a reed', '封住的|Closed', '开着的|Open'], 1, '声波碰到底再弹回来。|The wave hits the bottom and bounces back.'],
      ['siku 为什么常由两个人吹？|Why is a siku often played by two people?', ['太重|It is too heavy', '一个人睡着了|One is asleep', '音分在两排里|The notes are split into two rows'], 2, '一人一排，轮流吹才有完整旋律。|One row each; taking turns completes the melody.']
    ],
    wiki: ['Siku (instrument)', '排箫'], media: 'siku panpipes Andean zampona',
    voice: { type: 'sustain', h: [1, 0.1, 0.34, 0.03, 0.09, 0.01, 0.03], vib: [5, 9, 0.35], attack: 0.03, release: 0.12, noise: 0.13, noiseF: 1700, noiseQ: 0.7, chiff: 0.35, scoop: [30, 0.05] },
    range: [62, 83], key: 7, maxPads: 13, base: 67,
    adj: { kind: 'length', n: '管长|Tube length' },
    tune: { n: '《欢乐颂》（贝多芬）|Ode to Joy (Beethoven)', bpm: 100, seq: 'B4 B4 C5 D5 D5 C5 B4 A4 G4 G4 A4 B4 B4:1.5 A4:.5 A4:2 B4 B4 C5 D5 D5 C5 B4 A4 G4 G4 A4 B4 A4:1.5 G4:.5 G4:2' },
    chain: ['斜着吹管口|Blow across', '管口气流|Air at the rim', '封底空气柱|Closed air column', '声音传出|Sound', '换管子|Other tubes'],
    view: { cam: [0.9, 2.75, 5.6], at: [0, 2.05, 0] },
    steps: [
      { c: '双手扶着管子，嘴唇贴着管口，对准哪根就吹哪根。|Both hands steady the tubes. The lips move along the open tops and blow across the one that is needed.', chain: 0 },
      { c: '气流打在管口对面的边上，一会儿往里、一会儿往外。|The air stream strikes the far rim and flicks in and out.', chain: 1, cam: [0.3, 4.5, 2.0], at: [0, 3.45, 0.1] },
      { c: '透视看：管底是封住的。空气在开口处动得最大，在底部不动、但压力变化最大（橙色点）。|Inside, the bottom is closed. The air moves most at the open top and not at all at the bottom, where the pressure (orange dots) changes most.', chain: 2, xray: true, cam: [0.7, 2.7, 5.0], at: [0, 2.05, 0] },
      { c: '声音从管子的开口传出去。看，两排管子的音是交错的。|Sound leaves from the open top. See how the notes zig-zag between the two rows.', chain: 3, cam: [1.9, 3.7, 4.0], at: [0, 2.35, 0] },
      { c: '点一根管子试试：长管低，短管高。|Tap a tube: long ones are low, short ones are high.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, top = 3.38;
      K.stage({ paint: '#f0dfc0', floor: '#a9794b', kind: 'rug', rug: '#a2352b', trim: '#f2c14e' });
      var all = K.group([0, 0, 0]); all.rotation.y = -0.16;
      var cols = ['#d6b262', '#c9a04e', '#e0bf74'], dark = K.m.matte('#1b120a'), sp = 0.262;
      var band = P.paint(512, 64, function (g, w, h) {
        g.fillStyle = '#b3202a'; g.fillRect(0, 0, w, h);
        [['#f4c430', 2, 7], ['#1f7a4d', 10, 5], ['#f4c430', 57, 6], ['#1d4f91', 49, 5]].forEach(function (q) { g.fillStyle = q[0]; g.fillRect(0, q[1], w, q[2]); });
        for (var i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#fff2d0' : '#f08a24'; g.beginPath(); g.moveTo(i * 32 + 16, 18); g.lineTo(i * 32 + 30, 32); g.lineTo(i * 32 + 16, 46); g.lineTo(i * 32 + 2, 32); g.fill(); g.fillStyle = '#1b1a2c'; g.fillRect(i * 32 + 12, 28, 8, 8); }
        for (var y = 0; y < h; y += 2) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, y, w, 1); }
      }, { roughness: 0.95 });
      /* notes alternate between the back row (7 tubes) and the front row (6) */
      var tubes = pn.map(function (m, i) {
        var fr = i % 2 === 1, j = Math.floor(i / 2), x = -0.79 + j * sp + (fr ? sp / 2 : 0), z = fr ? 0.14 : -0.12;
        var L = 2.72 * Math.pow(2, -(m - 62) / 12), r = 0.122 - i * 0.0022, g = K.group([x, top, z], { p: all });
        K.lathe([[r * 0.8, -L * 0.99], [r, -L * 0.99], [r * 1.07, -L * 0.975], [r * 1.0, -L * 0.955], [r * 1.0, -L * 0.5], [r, -0.02], [r * 0.97, 0], [r * 0.8, 0.0], [r * 0.79, -0.05], [r * 0.78, -0.3]], W.bamboo(cols[i % 3]), [0, 0, 0], { p: g, shell: true, seg: 26 });
        K.cyl(r * 0.99, r * 0.99, 0.03, W.bamboo('#b98a42'), [0, -L * 0.975, 0], { p: g });
        K.cyl(r * 0.78, r * 0.78, 0.01, dark, [0, -0.16, 0], { p: g, cast: false, shell: true });
        var ol = K.group(null, { p: g, rz: -Math.PI / 2 }); P.outline(K, ol, [[r, 0], [r, L]], 2);
        K.hitBox(sp * 0.95, L, 0.24, [0, -L / 2, 0], { m: m }, { p: g });
        g.children[0].material.color.set('#ffffff');
        return { g: g, m: m, L: L, x: x, z: z, r: r };
      });
      /* cane splints and woven band round both rows */
      [[-0.42, 0.2], [-0.95, 0.0]].forEach(function (q, k) {
        var y = top + q[0], x0 = -0.95, x1 = k ? 0.42 : 0.96;
        [0.29, -0.26].forEach(function (z) { K.box(x1 - x0, k ? 0.05 : 0.17, 0.03, k ? W.bamboo('#8d6530') : band, [(x0 + x1) / 2, y, z], { p: all, r: 0 }); });
        [x0, x1].forEach(function (x) { K.box(0.03, k ? 0.05 : 0.17, 0.57, k ? W.bamboo('#8d6530') : band, [x, y, 0.015], { p: all, r: 0 }); });
        for (var i = 0; i < 6; i++) if (k) K.rod([x0 + 0.13 + i * 0.262, y - 0.05, 0.31], [x0 + 0.2 + i * 0.262, y + 0.05, 0.31], 0.012, W.felt('#c33226'), { p: all, cast: false });
      });
      /* a hanging woollen pompon string */
      ['#f2b632', '#1f8a5b', '#d43a2a', '#2857a4'].forEach(function (c, i) { K.rod([0.98, top - 0.45 - i * 0.2, 0.15], [0.98, top - 0.65 - i * 0.2, 0.15], 0.01, W.felt('#c33226'), { p: all }); K.ball(0.075, W.felt(c), [0.98, top - 0.66 - i * 0.2, 0.15], { p: all }); });
      /* hands: one low on the long tubes, one on the short side */
      P.hand(K, all, [[-0.62, 1.75, 0.26], [-0.6, 1.57, 0.26], [-0.6, 1.4, 0.26], [-0.62, 1.23, 0.24]], [0, 0, 1], [-1, -0.05, 0], { s: 1.15, cuff: '#33518f', arm: [-0.55, -1, 0.1] });
      P.hand(K, all, [[0.55, 2.74, 0.29], [0.53, 2.58, 0.28], [0.55, 2.42, 0.26], [0.6, 2.28, 0.2]], [0, 0, 1], [1, -0.1, 0], { s: 1.15, cuff: '#33518f', arm: [0.45, -1, 0.1], reach: 0.5 });
      var mg = K.group([0, 0, 0], { p: all }); P.mouth(K, mg, [0, top + 0.17, -0.24], [0, top, 0.08], 1.25);
      var air = K.group([0, top, 0], { p: all }); P.air(K, air, [[0, 0, 0], [0, -1, 0]], 0.09, { mode: 'closedEnd', wa: 0.16, count: 200 });
      var snd = K.group([0, top, 0], { p: all }); K.sound([0, 0.04, 0], { p: snd, axis: 'y', move: [0, 0.65, 0], r0: 0.1, r1: 0.75 });
      var cur = tubes[3], goal = 0;
      function pick(m) { var b = null; tubes.forEach(function (t) { if (!b || Math.abs(t.m - m) < Math.abs(b.m - m)) b = t; }); cur = b; air.position.x = snd.position.x = b.x; air.position.z = snd.position.z = b.z; goal = b.x; }
      pick(S.note); K.onHit(function (pad, S) { pick(S.note); });
      K.on(function (S) {
        mg.position.x += (goal - mg.position.x) * (S.force ? 1 : Math.min(1, S.dt * 16)); mg.position.z += (cur.z - mg.position.z) * (S.force ? 1 : Math.min(1, S.dt * 16));
        var k = 1 + (S.adj - 1) * 0.7; air.scale.y = cur.L * k * 0.97;
        tubes.forEach(function (t) { t.g.scale.y = k; t.g.position.y = top + (t === cur ? S.amp * 0.03 : 0); });
      });
      K.label('嘴在管口移动|Lips move along', K.group([0, top + 0.45, -0.2], { p: mg }));
      P.tag(K, all, '长管：低音|Long tube: low', [-0.75, 0.95, 0.2]);
      P.tag(K, all, '短管：高音|Short tube: high', [0.75, 2.2, 0.1]);
      P.tag(K, all, '封住的管底|Closed end', [-0.5, 0.72, 0.2], { xray: true });
    }
  });

  /* ---------- shakuhachi ---------- */
  var FK = [[-0.45, 3.68, -0.4], [0.24, -1, 0.36], [0, 0.36, 1]];
  var kx = [1.28, 1.52, 1.83, 2.13, 2.45];
  H.item({
    id: 'shakuhachi', fam: 'wind', region: 'asia', e: '🎍', n: '尺八|Shakuhachi',
    what: '用带竹根的粗竹子做的竖笛，吹口是一道斜切的锋利边。过去日本的僧人用它当作“吹禅”的修行。|An end-blown flute made from thick bamboo with the root left on. The blowing edge is a sharp slanted cut. In Japan, wandering monks once played it as a form of meditation.',
    how: '气流吹向斜切的尖边，在边上来回摆，推动竹管里的空气振动。只要稍稍抬头或低头，吹口被下巴盖住的面积变了，音就会滑高或滑低。再加上五个孔半开半按，就能吹出许多细微的变化。|Air aimed at the slanted edge swings back and forth and shakes the air in the pipe. Raising or lowering the chin uncovers or covers part of the opening, so the pitch slides up or down. Half-covering the five holes adds many more shades.',
    nums: [['音域|Range', '约 D4–D6 以上|about D4 to D6 and above'], ['指孔|Finger holes', '5 个（前 4 后 1）|5 (4 front, 1 back)'], ['标准长度|Standard length', '一尺八寸，约 54.5 cm|1 shaku 8 sun, about 54.5 cm']],
    when: '约八世纪由中国传入日本；今天的样子约在十七世纪|reached Japan from China about the 8th century; today\'s form about the 17th', year: 700, place: ['京都（明暗寺）, 日本|Kyoto, Myōan-ji temple, Japan', 34.98, 135.77],
    hist: '唐代中国已有尺八，奈良的正仓院保存着八世纪的古管。江户时代，头戴草笼的“虚无僧”吹着它云游。后来它离开寺院，和筝、三味线合奏，今天也出现在电影和现代音乐里。|The instrument was known in Tang China, and 8th-century examples survive in the Shōsō-in in Nara. In the Edo period komusō monks in basket hats wandered and played it. Later it joined the koto and shamisen, and today it is heard in films and new music.',
    famous: ['《鹿之远音》（琴古流本曲）|Shika no Tōne, Distant Call of the Deer (Kinko school)', '《虚铃》（古典本曲）|Kyorei, Empty Bell (classic solo)', '《春之海》（宫城道雄，常与筝合奏）|Haru no Umi, The Sea in Spring (Michio Miyagi, with koto)'],
    facts: ['名字就是它的长度：一“尺”又“八”寸。|Its name is its length: one shaku and eight (hachi) sun.', '日本有句话叫“摇头三年”，说的是光学会用头控制音就要练很久。|A Japanese saying, "three years to shake the head", tells how long it takes to learn pitch control with the chin.'],
    care: '竹子怕干。平时放在布袋或塑料袋里保湿，吹完用布擦干内壁，远离暖气和空调。|Bamboo hates dry air. Keep it in a bag that holds some moisture, wipe the inside after playing, and avoid heaters and air conditioning.',
    quiz: [
      ['尺八的名字是什么意思？|What does its name mean?', ['它的长度|Its length', '八个孔|Eight holes', '八个人吹|Eight players'], 0, '一尺八寸，约 54.5 厘米。|One shaku eight sun, about 54.5 cm.'],
      ['抬头和低头会改变什么？|What does moving the chin change?', ['颜色|The colour', '音高|The pitch', '重量|The weight'], 1, '吹口被盖住的部分变了，音就滑动。|Covering more or less of the opening slides the note.'],
      ['它的下端有什么特别？|What is special about its lower end?', ['有铜碗|A brass bell', '有轮子|Wheels', '留着竹根|It keeps the bamboo root'], 2, '竹根让管子更厚实，也很好看。|The root end is thick, strong and beautiful.']
    ],
    wiki: ['Shakuhachi', '尺八'], media: 'shakuhachi Japanese flute', rec: 'File:Shikanotoone.ogg',
    voice: { type: 'sustain', h: [1, 0.5, 0.16, 0.12, 0.05, 0.03, 0.02], roll: 4000, vib: [4.2, 38, 0.4], attack: 0.1, release: 0.22, noise: 0.11, noiseF: 2600, noiseQ: 0.6, chiff: 0.22, scoop: [90, 0.16] },
    range: [62, 87], key: 2, scale: [0, 3, 5, 7, 10], maxPads: 11, base: 67, padFrom: 62,
    adj: { kind: 'length', n: '管长|Pipe length' },
    tune: { n: '《樱花》（日本民谣）|Sakura Sakura (Japanese folk song)', bpm: 62, seq: 'D5 D5 E5:2 D5 D5 E5:2 D5 E5 F5 E5 D5 E5:.5 D5:.5 A#4:2 A4 F4 A4 A#4 A4 A4:.5 F4:.5 E4:2 D5 E5 F5 E5 D5 E5:.5 D5:.5 A#4:2' },
    chain: ['吹气、抬头低头|Breath & chin', '气流过斜边|Air at the edge', '竹管空气柱|Air column', '声音传出|Sound', '变音高|Change pitch'],
    view: { cam: [-0.5, 2.6, 5.6], at: [0, 2.05, 0.1] },
    steps: [
      { c: '下巴抵着管口，气吹向斜切的边。抬头音变高，低头音变低。|The chin rests on the open end and the breath is aimed at the slanted edge. Chin up raises the note, chin down lowers it.', chain: 0 },
      P.step('近看吹口：斜切的边上嵌着一小片硬料，气流就在这道边上来回摆。|Close to the blowing edge: a small hard insert keeps the slanted cut sharp, and the air stream swings to and fro across it.', 1, FK, [0.12, 0.05, 0], [0.1, 0.5, 1.45]),
      { c: '透视看：竹节都打通了，里面上漆，空气柱从吹口一直通到竹根。|Inside, the bamboo walls have been knocked through and lacquered. The air column runs all the way from the edge to the root end.', chain: 2, xray: true, cam: [-1.1, 2.7, 4.9], at: [0, 2.05, 0.1] },
      P.step('声音从放开的指孔和竹根的开口传出去，还带着一点风一样的气声。|Sound leaves at the open finger holes and the root end, with a touch of windy breath in it.', 3, FK, [2.6, 0, 0], [-0.5, 0.7, 3.4]),
      { c: '点音符试试：尺八的五个孔刚好给出五声音阶。|Try the notes: its five holes give a five-note scale.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, R = 0.135;
      K.stage({ paint: '#e6e4da', floor: '#c2a46a', kind: 'wood' });
      /* paper sliding screen behind */
      K.box(3.4, 3.7, 0.02, K.m.matte('#fbf7ea'), [0.4, 1.85, -3.12], { r: 0 });
      for (var i = 0; i < 5; i++) K.box(0.05, 3.7, 0.05, W.teak(), [-1.3 + i * 0.85, 1.85, -3.08], { r: 0 });
      for (i = 0; i < 6; i++) K.box(3.45, 0.04, 0.04, W.teak(), [0.4, 0.1 + i * 0.72, -3.08], { r: 0 });
      var G = P.frame(K, FK[0], FK[1], FK[2]); P.stretch(K, G);
      var bam = W.bamboo('#b5823f'), pr = [];
      for (i = 0; i <= 60; i++) { var x = 2.62 * i / 60; pr.push([R - 0.012 * Math.sin(x * 1.2), x]); }
      [0.02, 0.62, 1.66, 2.3].forEach(function (n) { [[-0.05, 0.004], [-0.015, 0.018], [0, 0.026], [0.015, 0.01], [0.03, 0.016], [0.06, 0.003]].forEach(function (q) { if (n + q[0] >= 0) pr.push([R - 0.012 + q[1], n + q[0]]); }); });
      pr.sort(function (a, b) { return a[1] - b[1]; });
      /* the root end: closely spaced rings that swell outwards */
      [[2.68, 0.15], [2.71, 0.172], [2.75, 0.155], [2.82, 0.162], [2.86, 0.19], [2.9, 0.172], [2.96, 0.182], [3.0, 0.215], [3.05, 0.196], [3.1, 0.208], [3.15, 0.245], [3.2, 0.222], [3.25, 0.235], [3.3, 0.262], [3.36, 0.25], [3.4, 0.225], [3.41, 0.14]].forEach(function (q) { pr.push([q[1], q[0]]); });
      P.turned(K, G, pr, bam, { shell: true, seg: 48 });
      /* cut-off rootlets */
      for (i = 0; i < 74; i++) { var k = i % 4, xx = [2.86, 3.0, 3.15, 3.3][k] + (H.rnd(i) - 0.5) * 0.03, rr = [0.19, 0.213, 0.243, 0.26][k], a = i * 0.77, q = P.polar(xx, a, rr); K.ball(0.02 + H.rnd(i + 4) * 0.014, W.bamboo('#8a5b2a'), q, { p: G, cast: false }); }
      /* the open end, slanted cut and horn insert */
      K.cyl(R * 0.72, R * 0.72, 0.01, K.m.matte('#5a120c'), [0.003, 0, 0], { p: G, rz: Math.PI / 2, cast: false });
      var cut = K.extrude(K.ellipsePts(0.13, 0.1, 30), 0.014, W.bamboo('#e3c285'), [0.09, R * 0.86, 0], { p: G, bevel: 0 }); cut.rotation.set(-Math.PI / 2, 0.28, 0, 'XYZ');
      K.extrude([[-0.05, -0.075], [0.055, -0.03], [0.055, 0.03], [-0.05, 0.075]], 0.02, K.m.black(), [0.035, R * 0.86, 0], { p: G, bevel: 0 }).rotation.set(-Math.PI / 2, 0.28, 0, 'XYZ');
      P.bind(K, G, 0.42, 0.05, R - 0.005, W.lacquer('#2a1710')); P.bind(K, G, 1.72, 0.14, R - 0.008, W.silk('#c9a15a'));
      kx.slice(1).forEach(function (x) { P.hole(K, G, x, 0, R, 0.05, { rx: 0.055, rim: '#e0bb78', dark: '#4a0f0a' }); });
      P.hole(K, G, kx[0], Math.PI, R, 0.05, { rim: '#e0bb78', dark: '#4a0f0a' });
      var A = function (x) { return [x, R, 0]; };
      var up = P.hand(K, G, [A(kx[1]), A(1.67), A(kx[2])], [0, 1, 0], [0, -0.15, -1], { s: 0.98, cuff: '#2c3550', arm: [0.5, -0.2, -1], thumb: [kx[0], -R - 0.02, 0] });
      var lo = P.hand(K, G, [A(kx[3]), A(2.29), A(kx[4])], [0, 1, 0], [0, -0.15, 1], { s: 0.98, cuff: '#2c3550', arm: [0.35, -0.2, 1], thumb: [2.2, -R - 0.02, 0] });
      var mg = K.group([0, 0, 0], { p: G }); P.mouth(K, mg, [-0.13, -0.03, 0], [0.02, R * 0.9, 0], 1.0);
      var c = P.control(K, S, { closed: 62, steps: [0, 3, 5, 7, 10, 10], N: 5, x: kx, start: 0, end: 3.4, g: G, hands: [],
        also: function (c) { up.set(0, c.n > 1 ? 1 : 0); up.set(2, c.n > 2 ? 1 : 0); lo.set(0, c.n > 3 ? 1 : 0); lo.set(2, c.n > 4 ? 1 : 0); } });
      P.air(K, G, [[0, 0, 0], [3.4, 0, 0]], 0.09, { len: c.len, waves: c.waves, wa: 0.28 });
      var out = K.group([1, 0, 0], { p: G }); K.sound([0, 0.1, 0], { p: out, axis: 'y', move: [0, 0.9, 0], r0: 0.08, r1: 0.6 });
      K.sound([3.45, 0, 0], { p: G, axis: 'x', move: [0.3, 0, 0], r0: 0.14, r1: 0.6, n: 3, color: '#c0567a' });
      K.hitBox(0.7, 0.55, 0.55, [3.05, 0, 0], { m: 62 }, { p: G });
      K.on(function (S) { out.position.x = c.len() * 3.4; mg.rotation.z = S.amp * 0.12 * Math.sin(S.t * 5) - 0.03; });
      P.tag(K, G, '吹口斜边|Slanted edge', [0.05, 0.28, 0.05]);
      P.tag(K, G, '前 4 孔 + 后 1 孔|4 front holes, 1 at the back', [1.95, 0.26, 0.05]);
      P.tag(K, G, '竹根|Bamboo root', [3.15, 0.35, 0]);
    }
  });

  /* ---------- bansuri ---------- */
  var FB = [[1.12, 2.78, 0.15], [-1, -0.42, 0.42], [0, 0.6, 0.8]];
  var bx = [1.12, 1.35, 1.58, 1.88, 2.11, 2.34];
  H.item({
    id: 'bansuri', fam: 'wind', region: 'in', e: '🪈', n: '班苏里竹笛|Bansuri',
    what: '北印度的横吹竹笛，一根粗竹管、六七个大指孔，没有笛膜也没有按键。声音温暖圆润，滑音特别多。|The side-blown bamboo flute of northern India: one wide tube with six or seven large holes, no skin and no keys. The tone is warm and round, full of sliding notes.',
    how: '嘴唇把气流吹到吹孔边上，管里的空气来回振动。指孔很大，手指可以慢慢滚开，让孔一点一点地打开，音就平滑地滑上去，这就是印度音乐里的“滑音”。用力一点吹，音就高八度。|Breath hits the edge of the blow hole and the air in the tube vibrates. The holes are big, so a finger can roll off slowly and open one little by little: the note glides upward smoothly, the famous Indian meend. Blowing harder jumps an octave.',
    nums: [['音域|Range', '约 B3–E6（E 调低音笛）|about B3–E6 (bass bansuri in E)'], ['指孔|Finger holes', '6 或 7 个|6 or 7'], ['长度|Length', '约 30–100 cm|about 30–100 cm']],
    when: '两千多年前|over 2,000 years ago', year: -300, place: ['皮利比特（制笛名城）, 印度|Pilibhit, a flute-making town, India', 28.64, 79.80],
    hist: '古印度的雕刻和经书里就有横笛，黑天神克里希纳的形象常常吹着它。过去它主要是民间乐器；二十世纪潘纳拉尔·高希（Pannalal Ghosh）做了更长的低音笛，把它带进古典音乐会。|Side-blown flutes appear in ancient Indian carvings and texts, and the god Krishna is often shown playing one. It was mostly a folk instrument until the 20th century, when Pannalal Ghosh made longer, deeper flutes and brought it into classical concerts.',
    famous: ['北印度古典拉格（如 Raga Yaman）|North Indian ragas, e.g. Raga Yaman', '《山谷的呼唤》专辑（1967）|Call of the Valley (album, 1967), with santoor and guitar', '孟加拉船歌 Bhatiali|Bhatiali, Bengali boat songs'],
    facts: ['名字来自“竹子”（bans）和“音/调”（sur）。|The name joins the words for bamboo (bans) and musical note (sur).', '做低音笛要用节与节之间很长的竹子，这种竹子主要长在印度东北部。|Long flutes need bamboo with very long gaps between the nodes, which grows mainly in north-east India.'],
    care: '偶尔在竹管内外抹一点点油，防止干裂。用布套保存，别放在车里或太阳下。|Now and then rub a little oil on the bamboo to stop it drying out. Keep it in a cloth cover, never in a hot car or the sun.',
    quiz: [
      ['班苏里是用什么做的？|What is a bansuri made of?', ['竹子|Bamboo', '银|Silver', '陶土|Clay'], 0, '一整根天然竹管。|One natural bamboo tube.'],
      ['怎么吹出平滑的滑音？|How is a smooth slide made?', ['摇晃乐器|Shake the flute', '手指慢慢滚开指孔|Roll the finger off the hole slowly', '敲竹管|Tap the bamboo'], 1, '孔一点点打开，音一点点升高。|The hole opens bit by bit and the note rises bit by bit.'],
      ['它和中国笛子有什么不同？|How does it differ from the dizi?', ['它有弦|It has strings', '它是竖吹的|It is end-blown', '没有笛膜|It has no buzzing skin'], 2, '所以声音更柔、更圆。|That makes its sound softer and rounder.']
    ],
    wiki: ['Bansuri', '班苏里笛'], media: 'bansuri Indian bamboo flute', rec: 'File:Bansuri sample E bass.ogg',
    voice: { type: 'sustain', h: [1, 0.55, 0.26, 0.1, 0.07, 0.04, 0.02], roll: 3800, vib: [4.8, 20, 0.35], attack: 0.08, release: 0.16, noise: 0.055, noiseF: 2100, noiseQ: 0.7, chiff: 0.08, scoop: [140, 0.17] },
    range: [59, 88], key: 4, maxPads: 15, base: 64, padFrom: 59,
    adj: { kind: 'length', n: '笛身长度|Flute length' },
    tune: { n: '原创小段（Bhupali 五声风格）|Short original phrase in a five-note Bhupali mood', bpm: 66, seq: 'E4 F#4 G#4:2 B4 G#4:.5 F#4:.5 E4:2 G#4 B4 C#5:2 E5:3 C#5 B4:2 G#4 B4 C#5:.5 B4:.5 G#4 F#4:2 G#4:.5 F#4:.5 E4 C#4 B3:2 C#4 E4:3' },
    chain: ['吹气按孔|Blow & finger', '气流过吹孔|Air at the hole', '竹管空气柱|Air column', '声音传出|Sound', '滑音和换音|Slides & notes'],
    view: { cam: [-0.3, 3.2, 5.5], at: [-0.12, 2.1, 0.3] },
    steps: [
      { c: '把长竹管横在嘴边吹气。手指用指腹盖住大大的指孔。|The long tube is held sideways at the lips. The flat pads of the fingers cover the large holes.', chain: 0 },
      P.step('气流吹到圆圆的吹孔边上，一进一出，管里的空气跟着动起来。|The breath meets the edge of the round blow hole and flicks in and out, setting the air inside in motion.', 1, FB, [0.1, 0, 0], [0.2, 1.0, 1.65]),
      { c: '透视看：粗竹管里是一段来回振动的空气，长度从吹孔到第一个放开的指孔。|Inside the wide tube the air column vibrates between the blow hole and the first open finger hole.', chain: 2, xray: true, cam: [-0.3, 3.2, 4.9], at: [-0.12, 2.1, 0.3] },
      P.step('温暖的声音从放开的指孔和吹孔传出去。|The warm sound leaves at the open finger holes and the blow hole.', 3, FB, [1.6, 0, 0], [-0.7, 1.4, 3.2]),
      { c: '试试按钮：每个音开头都带一点往上滑的感觉，这是印度笛的味道。|Try the buttons: each note glides up a little at the start, the special flavour of Indian flute playing.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, R = 0.118;
      K.stage({ paint: '#f3dcb4', floor: '#a06a3c', kind: 'rug', rug: '#8a2f4a', trim: '#f0b94a' });
      /* scalloped archway painted on the wall */
      var arch = [[-1.35, 0], [-1.35, 2.5]]; for (var i = 0; i <= 5; i++) for (var j = 0; j < 6; j++) { var a = Math.PI - (i + j / 6) / 6 * Math.PI, rr = 1.35 - 0.12 * Math.sin(j / 6 * Math.PI); arch.push([Math.cos(a) * rr, 2.5 + Math.sin(a) * rr * 1.05]); } arch.push([1.35, 2.5], [1.35, 0]);
      K.extrude(arch, 0.03, K.m.matte('#e6b877'), [0.1, 0, -3.15], { bevel: 0 });
      K.extrude(arch.map(function (q) { return [q[0] * 0.88, q[1] * 0.94]; }), 0.03, K.m.matte('#c98a4e'), [0.1, 0, -3.13], { bevel: 0 });
      var G = P.frame(K, FB[0], FB[1], FB[2]); P.stretch(K, G);
      var pr = P.bamboo(3.5, R, R * 0.95, [0.13], 0.05).map(function (q) { return [q[0], q[1] - 0.5]; });
      P.turned(K, G, pr, W.bamboo('#e2c07c'), { shell: true });
      P.turned(K, G, [[0, -0.505], [R * 0.95, -0.504], [R, -0.5]], W.bamboo('#b98d4e'));
      P.turned(K, G, [[R * 0.74, 2.7], [R * 0.74, 3.001], [R * 0.95, 3.002]], K.m.matte('#4a3018', { side: T.DoubleSide }));
      /* coloured thread bindings */
      [[-0.4, 0.14, '#b32025'], [-0.27, 0.05, '#e59a1f'], [0.42, 0.13, '#b32025'], [0.53, 0.05, '#e59a1f'], [0.86, 0.09, '#b32025'], [2.62, 0.09, '#b32025'], [2.88, 0.14, '#b32025'], [2.78, 0.04, '#e59a1f']].forEach(function (b) { P.bind(K, G, b[0], b[1], R, W.silk(b[2])); });
      P.hole(K, G, 0, 0, R, 0.06, { rx: 0.074, rim: '#f3deac' });
      bx.forEach(function (x) { P.hole(K, G, x, 0, R, 0.06, { rx: 0.066, rim: '#f3deac' }); });
      var A = function (x) { return [x, R, 0]; };
      var lh = P.hand(K, G, bx.slice(0, 3).map(A), [0, 1, 0], [0, 0.1, -1], { s: 0.92, cuff: '#e8e2d2', arm: [0.2, -0.3, -1], thumb: [1.3, -R, 0.02] });
      var rh = P.hand(K, G, bx.slice(3).map(A), [0, 1, 0], [0, 0.1, 1], { s: 0.92, cuff: '#e8e2d2', arm: [0.2, -0.5, 1], thumb: [2.1, -R, 0] });
      P.mouth(K, G, [0, R + 0.1, 0.18], [0, R, -0.03], 1.0);
      var c = P.control(K, S, { closed: 59, steps: [0, 2, 4, 5, 7, 9, 10], N: 6, x: bx, start: 0, end: 3.0, hands: [[lh, 0, 3], [rh, 3, 3]], g: G });
      P.air(K, G, [[0, 0, 0], [3.0, 0, 0]], R * 0.85, { len: c.len, waves: c.waves, wa: 0.26 });
      var out = K.group([1, 0, 0], { p: G }); K.sound([0, 0.12, 0], { p: out, axis: 'y', move: [0, 0.9, 0], r0: 0.09, r1: 0.65 });
      K.sound([0, 0.15, 0], { p: G, axis: 'y', move: [0, 0.6, 0], r0: 0.09, r1: 0.42, n: 2, color: '#c0567a' });
      K.hitBox(0.45, 0.3, 0.3, [2.78, 0, 0], { m: 59 }, { p: G });
      K.on(function () { out.position.x = c.len() * 3.0; });
      P.tag(K, G, '吹孔|Blow hole', [-0.1, 0.22, 0]);
      P.tag(K, G, '大指孔|Large finger holes', [1.7, 0.28, 0]);
      P.tag(K, G, '缠线防裂|Thread stops cracks', [2.85, 0.25, 0]);
    }
  });
})();
