/* Instruments 360 — set D part 1: the brass family. */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360;
  var UP = new T.Vector3(0, 1, 0);

  /* ---------- shared brass-making helpers ---------- */
  /* where a point of a tilted instrument ends up in the scene, for camera targets */
  function pose(pos, rot) { return function (p) { var v = new T.Vector3(p[0], p[1], p[2]).applyEuler(new T.Euler(rot[0], rot[1], rot[2])); return [v.x + pos[0], v.y + pos[1], v.z + pos[2]]; }; }
  function from(at, off) { return [at[0] + off[0], at[1] + off[1], at[2] + off[2]]; }
  function step(c, chain, at, off, xray) { var s = { c: c, chain: chain }; if (at) { s.at = at; s.cam = from(at, off); } if (xray) s.xray = true; return s; }
  /* a polyline with rounded corners: points [x,y,z,(corner radius)] -> many points */
  function bendy(pts, r) {
    var P = pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); }), out = [P[0]];
    function line(to) { var a = out[out.length - 1], L = a.distanceTo(to), n = Math.floor(L / 0.14); for (var i = 1; i < n; i++) out.push(a.clone().lerp(to, i / n)); if (L > 0.02) out.push(to); }
    for (var i = 1; i < P.length - 1; i++) {
      var d1 = P[i - 1].clone().sub(P[i]), d2 = P[i + 1].clone().sub(P[i]), l1 = d1.length(), l2 = d2.length(); d1.normalize(); d2.normalize();
      var th = Math.acos(H.clamp(d1.dot(d2), -1, 1)), rr = pts[i][3] || r, t = rr / Math.tan(th / 2), mx = Math.min(l1, l2) * 0.5;
      if (th > 3.1) { line(P[i]); continue; }
      if (t > mx) { t = mx; rr = t * Math.tan(th / 2); }
      var c = P[i].clone().add(d1.clone().add(d2).normalize().multiplyScalar(rr / Math.sin(th / 2)));
      var a = P[i].clone().addScaledVector(d1, t), b = P[i].clone().addScaledVector(d2, t);
      line(a);
      var va = a.clone().sub(c), vb = b.clone().sub(c), sw = Math.PI - th, n = Math.max(3, Math.ceil(sw / 0.2));
      for (var k = 1; k <= n; k++) { var u = k / n; out.push(c.clone().addScaledVector(va, Math.sin((1 - u) * sw) / Math.sin(sw)).addScaledVector(vb, Math.sin(u * sw) / Math.sin(sw))); }
    }
    line(P[P.length - 1]);
    return out.map(function (v) { return [v.x, v.y, v.z]; });
  }
  /* a tube whose thickness changes along the way: rad(u, distance from the far end) */
  function horn(K, pts, rad, mat, o) {
    o = o || {};
    var cv = K.curve(pts); cv.arcLengthDivisions = 600; cv.updateArcLengths();
    var L = cv.getLength(), n = o.seg || Math.max(30, Math.round(L * 26)), m = o.sides || 24, us = [], i, j;
    for (i = 0; i <= n; i++) us.push(i / n);
    if (o.flare) { us = us.filter(function (u) { return (1 - u) * L > o.flare; }); var u0 = 1 - o.flare / L; for (i = 0; i <= 34; i++) us.push(u0 + (1 - u0) * (1 - Math.pow(1 - i / 34, 2))); }
    var pos = [], nor = [], uv = [], idx = [], q = new T.Quaternion(), N = null, pt = null;
    us.forEach(function (u, a) {
      var t = cv.getTangentAt(u), p = cv.getPointAt(u), r = rad(u, (1 - u) * L), e = 0.002;
      if (!N) { N = Math.abs(t.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0); N.sub(t.clone().multiplyScalar(N.dot(t))).normalize(); }
      else { q.setFromUnitVectors(pt, t); N.applyQuaternion(q); }
      pt = t;
      var B = new T.Vector3().crossVectors(t, N), sl = (rad(Math.min(1, u + e), (1 - Math.min(1, u + e)) * L) - rad(Math.max(0, u - e), (1 - Math.max(0, u - e)) * L)) / ((Math.min(1, u + e) - Math.max(0, u - e)) * L);
      for (j = 0; j <= m; j++) {
        var an = j / m * Math.PI * 2, d = N.clone().multiplyScalar(Math.cos(an)).addScaledVector(B, Math.sin(an));
        pos.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r);
        d.addScaledVector(t, -sl).normalize(); nor.push(d.x, d.y, d.z); uv.push(j / m * (o.uw || 1), u * L * (o.uv || 0.5));
      }
      if (a) for (j = 0; j < m; j++) { var k = (a - 1) * (m + 1) + j, z = k + m + 1; idx.push(k, k + 1, z, k + 1, z + 1, z); }
    });
    var g = new T.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    var x = K.mesh(g, mat, null, { p: o.p, shell: o.shell !== false }); x.curve = cv; return x;
  }
  /* the flare of a bell: wide at the mouth (distance d = 0), quickly narrowing to the tube */
  function flare(R, x0, a, r0) { return function (u, d) { return Math.max(r0, R * Math.pow(x0 / (d + x0), a)); }; }
  function aim(obj, dir) { obj.quaternion.setFromUnitVectors(UP, new T.Vector3(dir[0], dir[1], dir[2]).normalize()); return obj; }
  /* rolled rim, plus thin rings that keep the bell's shape readable in the X-ray view */
  function rim(K, pos, dir, R, mat, p, fl) {
    var g = aim(K.group(pos, { p: p }), dir);
    K.torus(R, 0.016, mat, null, { p: g, rx: Math.PI / 2 });
    var x = K.onlyXray(K.group(null, { p: g })), lm = new T.MeshBasicMaterial({ color: '#1765b5', transparent: true, opacity: 0.6, toneMapped: false });
    [0, 0.05, 0.15, 0.32, 0.6].forEach(function (d) { K.torus(fl(0, d), 0.006, lm, [0, -d, 0], { p: x, rx: Math.PI / 2, cast: false }); });
    return g;
  }
  /* cup mouthpiece: rim at pos, shank pointing along dir */
  function cup(K, pos, dir, s, mat, p) {
    var g = aim(K.group(pos, { p: p }), dir);
    K.lathe([[0.012, 0.16], [0.07, 0.07], [0.082, 0], [0.1, -0.008], [0.112, 0.02], [0.105, 0.08], [0.06, 0.17], [0.038, 0.23], [0.05, 0.27], [0.04, 0.3], [0.046, 0.62]].map(function (q) { return [q[0] * s, q[1] * s]; }), mat, null, { p: g, seg: 32, shell: true });
    return g;
  }
  /* the player's lips, which buzz while a note sounds */
  function lips(K, pos, to, o) {
    var g = K.lips(pos, to, o), a = g.children[0].children;
    K.on(function (S) { var b = S.amp * 0.02 * Math.sin(S.vib * 1.6); a[0].position.y = 0.042 + b; a[1].position.y = -0.042 - b; });
    return g;
  }
  /* a hand whose fingertips rest on the given points; each finger can press on its own. up = the way the knuckles bulge */
  function hand(K, tips, palm, wrist, o) {
    var W = K.mat, sk = W.skinTone(), p = o.p, r = o.r || 0.048, up = new T.Vector3().fromArray(o.up || [0, 1, 0]), lift = o.lift || 0.2;
    var A = new T.Vector3().fromArray(tips[0]), Z = new T.Vector3().fromArray(tips[tips.length - 1]), C = new T.Vector3().fromArray(palm), Wr = new T.Vector3().fromArray(wrist);
    var across = Z.clone().sub(A).multiplyScalar(0.72), n = tips.length;
    function seg(g, a, b, q) { K.rod(a, b, q, sk, { p: g }); K.ball(q, sk, a.toArray(), { p: g }); K.ball(q, sk, b.toArray(), { p: g }); }
    var out = tips.map(function (t, i) {
      var g = K.group(null, { p: p }), a = new T.Vector3().fromArray(t).addScaledVector(up, r), k = C.clone().addScaledVector(across, n > 1 ? i / (n - 1) - 0.5 : 0);
      var m = a.clone().lerp(k, 0.42).addScaledVector(up, lift);
      seg(g, a, m, r); seg(g, m, k, r * 1.08); return g;
    });
    var w = Math.min(across.length() * 0.5 + r * 1.5, r * 4.4), back = Wr.clone().sub(C).normalize(), pc = C.clone().addScaledVector(back, w * 0.55);
    var x = across.clone().normalize(), y = new T.Vector3().crossVectors(back, x).normalize();
    var b = K.ball(0.2, sk, pc.toArray(), { p: p, s: [w / 0.2, 0.5 * w / 0.2, w * 1.02 / 0.2] }); x = new T.Vector3().crossVectors(y, back);
    b.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, back));
    K.rod(pc.clone().addScaledVector(back, w * 0.5), Wr, r * 2.1, sk, { p: p });
    if (o.thumb) { var th = new T.Vector3().fromArray(o.thumb), md = th.clone().lerp(pc, 0.5).addScaledVector(up, -0.03); var tg = K.group(null, { p: p }); seg(tg, th, md, r * 1.1); seg(tg, md, pc, r * 1.25); }
    return out;
  }
  /* which valves lower the nearest open harmonic to this note (slide position = drop + 1) */
  function drop(m, open) { var b = null; open.forEach(function (o) { var d = o - m; if (d >= 0 && d <= 6 && (b == null || d < b)) b = d; }); return b == null ? 0 : b; }
  var VALVES = [[], [1], [0], [0, 1], [1, 2], [0, 2], [0, 1, 2]];
  /* one piston valve standing on y; returns the moving group */
  function piston(K, x, y0, y1, z, r, mat, trim, p, pearl) {
    var W = K.mat, h = y1 - y0;
    K.cyl(r, r, h, mat, [x, (y0 + y1) / 2, z], { p: p, shell: true, seg: 28 });
    [[y1 + 0.03, 0.07], [y0 - 0.03, 0.07]].forEach(function (c) { K.cyl(r * 1.1, r * 1.1, c[1], trim, [x, c[0], z], { p: p, seg: 28 }); });
    K.ball(r * 0.35, trim, [x, y0 - 0.075, z], { p: p });
    var g = K.group([x, 0, z], { p: p });
    K.cyl(r * 0.2, r * 0.2, 0.26, trim, [0, y1 + 0.17, 0], { p: g });
    K.cyl(r * 0.78, r * 0.6, 0.045, trim, [0, y1 + 0.3, 0], { p: g });
    K.cyl(r * 0.62, r * 0.62, 0.02, pearl || W.ivory(), [0, y1 + 0.33, 0], { p: g });
    K.cyl(r * 0.8, r * 0.8, h * 0.62, W.silver(), [0, y0 + h * 0.42, 0], { p: g });
    [0.25, 0.42, 0.58].forEach(function (f, i) { K.cyl(r * 0.34, r * 0.34, r * 1.7, K.m.matte('#1b2230'), [0, y0 + h * f, 0], { p: g, rx: Math.PI / 2, rz: i * 0.7, cast: false }); });
    return { g: g, top: y1 + 0.34, k: K.press(g, { d: -0.13 }) };
  }
  /* a clean U-shaped slide drawn as one bent tube, with the thicker sleeve near the start */
  function uslide(K, a, dir, gap, len, r, mat, p, o) {
    o = o || {};
    var A = new T.Vector3().fromArray(a), D = new T.Vector3().fromArray(dir), G = new T.Vector3().fromArray(gap);
    var q = [A, A.clone().addScaledVector(D, len), A.clone().addScaledVector(D, len).add(G), A.clone().add(G)].map(function (v) { return v.toArray(); });
    var pts = bendy(q, G.length() / 2), g = K.group(null, { p: p });
    horn(K, pts, function () { return r; }, mat, { p: g, sides: 12 });
    [A, A.clone().add(G)].forEach(function (s) { K.rod(s, s.clone().addScaledVector(D, len * 0.42), r * 1.28, o.sleeve || mat, { p: p, shell: true }); });
    if (o.knob !== false) { var e = A.clone().addScaledVector(D, len).addScaledVector(G, 0.5); K.rod(e, e.clone().addScaledVector(D, r * 2), r * 0.5, mat, { p: g }); K.ball(r * 0.9, mat, e.addScaledVector(D, r * 2.4).toArray(), { p: g }); }
    var air = K.air(pts, r * 0.8, { p: g, n: 90, size: 0.13, color: '#e0452f', color2: '#ff9d6b' });
    return { g: g, show: function (on) { air.children.forEach(function (c) { c.visible = on; }); } };
  }

  /* ================= TRUMPET ================= */
  var TP = [0.05, 2.0, 0], TR = [0, Math.PI + 0.5, 0.3], tl = pose(TP, TR);
  H.item({
    id: 'trumpet', fam: 'brass', region: 'eu', e: '🎺', n: '小号|Trumpet',
    what: '铜管家族里声音最高、最亮的一员：一根约1.4米长的铜管绕成两圈，前面是喇叭口，中间有三个活塞。|The highest and brightest of the common brass instruments: about 1.4 metres of tubing folded into a loop, with a flared bell and three piston valves.',
    how: '嘴唇贴在杯形号嘴上，吹气时嘴唇快速颤动，让管里的空气柱振动。嘴唇绷得越紧，空气柱就跳到更高的泛音。按下活塞，空气要多绕一段弯管，管子变长，音就变低。喇叭口把声音整齐地送向前方。|The lips press on a cup-shaped mouthpiece and buzz, setting the column of air in the tube vibrating. Tighter lips make the air jump to a higher harmonic. Pressing a valve sends the air through an extra loop, so the tube is longer and the note lower. The bell sends the sound forward.',
    nums: [['管长|Tube length', '约 1.4 m（降B调）|about 1.4 m (B♭ trumpet)'], ['常用音域|Range', '约 E3–B♭5（实际音高）|about E3–B♭5 (sounding)'], ['活塞|Valves', '3 个，8 种按法|3, giving 8 combinations'], ['喇叭口|Bell', '直径约 12 cm|about 12 cm across']],
    when: '活塞小号约1820年代起|with valves from about the 1820s', year: 1820, place: ['德国柏林|Berlin, Germany', 52.52, 13.4],
    hist: '古埃及就有金属号角，图坦卡蒙墓里也出土过。几百年间小号没有活塞，只能吹泛音，多用于军队和宫廷。十九世纪初德国人发明活塞后，小号才能吹出全部半音。|Metal trumpets existed in ancient Egypt, and two were found in Tutankhamun\'s tomb. For centuries trumpets had no valves and played only harmonics, mainly for armies and courts. Valves, developed in Germany in the early 1800s, gave them every semitone.',
    famous: ['《降E大调小号协奏曲》（海顿）|Trumpet Concerto in E-flat (Haydn)', '《图画展览会·漫步》（穆索尔斯基，拉威尔配器）|Pictures at an Exhibition, Promenade (Mussorgsky, orch. Ravel)', '《丑角之歌》（阿尔班）等练习与变奏|Carnival of Venice variations (Arban)'],
    facts: ['只有三个活塞，却能吹三十多个音，因为每种按法都能靠嘴唇吹出好几个泛音。|Three valves give more than thirty notes, because the lips can pick several harmonics from every valve setting.', '管里的“水”主要是呼气中的水汽凝成的，按放水键就能吹掉。|The “water” players empty out is mostly moisture from the breath that has condensed inside the tube.'],
    care: '吹完放掉管里的水，用软布擦掉指印。活塞要定期上专用油，调音管要涂滑管膏；号嘴用温水和小刷子清洗。|Empty the water after playing and wipe off fingerprints. Oil the valves regularly, grease the slides, and wash the mouthpiece with warm water and a small brush.',
    quiz: [
      ['小号的声音最先由什么振动产生？|What vibrates first to make the sound?', ['嘴唇|The lips', '喇叭口|The bell', '活塞|The valves'], 0, '嘴唇在号嘴里颤动，带动空气柱。|The lips buzz in the mouthpiece and drive the air column.'],
      ['按下活塞后音变低，是因为什么？|Why does pressing a valve lower the note?', ['空气变冷了|The air gets colder', '空气走的管子变长了|The air travels a longer tube', '喇叭口变大了|The bell gets bigger'], 1, '活塞把一段弯管接进来。|The valve adds an extra loop of tubing.'],
      ['小号通常有几个活塞？|How many valves does a trumpet usually have?', ['一个|One', '两个|Two', '三个|Three'], 2, '三个活塞分别约降低一个全音、半音和一个半全音。|They lower the note by about a tone, a semitone and a tone and a half.']
    ],
    wiki: ['Trumpet', '小号'], media: 'trumpet solo',
    voice: { type: 'sustain', brass: true, tilt: 0.75, nh: 26, formants: [[1250, 1.6, 2.4], [2400, 3, 0.8]], roll: 5200, bright: 0.15, attack: 0.035, release: 0.09, vib: [5.4, 9, 0.35], noise: 0.008, noiseF: 3000, chiff: 0.05, scoop: [40, 0.04] },
    range: [52, 82], key: 10, maxPads: 15, base: 70, adj: { kind: 'length', n: '调音管（管长）|Tuning slide (length)' },
    tune: { n: '《圣者的行进》（传统）|When the Saints Go Marching In (traditional)', bpm: 150, seq: 'Bb4 D5 Eb5 F5:4 -:1 Bb4 D5 Eb5 F5:4 -:1 Bb4 D5 Eb5 F5:2 D5:2 Bb4:2 D5:2 C5:4 -:1 D5 D5 C5 Bb4:3 Bb4 D5:2 F5 F5 F5 Eb5:3 -:1 D5 Eb5 F5:2 D5:2 Bb4:2 C5:2 Bb4:4' },
    chain: ['嘴唇吹气|Lips & breath', '嘴唇振动|Lip buzz', '空气柱共鸣|Air column', '喇叭口|Bell', '活塞换管长|Valves'],
    view: { cam: [0.0, 2.4, 5.05], at: [-0.02, 1.9, 0] },
    steps: [
      step('嘴唇贴紧号嘴，像吹“噗噗”声一样送气；右手三根手指放在活塞上。|The lips press on the mouthpiece and blow with a buzz; three fingers of the right hand rest on the valves.', 0),
      step('嘴唇在号嘴里一开一合，每秒几百次，把气流切成一股一股。|Inside the mouthpiece the lips open and close hundreds of times a second, chopping the breath into puffs.', 1, tl([-1.62, 0.33, 0]), [-0.1, 0.45, 1.75]),
      step('空气柱在一米多长的弯管里来回振动。按下活塞，橙红色那一段弯管就接了进来。|The air column vibrates through more than a metre of folded tube. When a valve goes down, the orange-red loop joins in.', 2, tl([0.1, 0.0, 0]), [0.1, 0.5, 4.7], true),
      step('喇叭口越张越大，让声音顺利离开管子，又亮又有方向。|The widening bell lets the sound leave the tube smoothly, bright and aimed forward.', 3, tl([1.1, 0.3, 0]), [-1.7, 0.6, 2.9]),
      step('点音符试试：同一种按法，嘴唇绷紧就能吹高音；按下活塞，管子变长，音变低。|Try the notes: with the same valves, tighter lips jump higher; pressing valves makes the tube longer and the note lower.', 4)
    ],
    build: function (K, S) {
      var W = K.mat, br = W.brass({ side: T.DoubleSide }), sv = W.silver(), bar = W.brass();
      K.stage({ paint: '#dfe5ea', floor: '#a9794c', kind: 'rug', rug: '#3e5a78', trim: '#d9c08a' });
      var g = K.group(TP); g.rotation.set(TR[0], TR[1], TR[2]);
      var h = 0.31, r = 0.046, zl = 0.13, zb = -0.13;
      /* bell tube: first valve -> back bow -> over the top -> bell */
      var fl = flare(0.47, 0.055, 0.68, r);
      var bellPts = bendy([[-0.3, -h, -0.04], [-0.55, -h, zb], [-1.15, -h, zb], [-1.15, h, zb], [1.55, h, zb]], h);
      horn(K, bellPts, fl, br, { p: g, flare: 0.9, sides: 40 });
      rim(K, [1.55, h, zb], [1, 0, 0], 0.47, bar, g, fl);
      /* mouthpipe and the tuning slide at the front */
      cup(K, [-1.78, h, zl], [1, 0, 0], 1.0, sv, g);
      horn(K, [[-1.3, h, zl], [-0.4, h, zl], [0.55, h, zl]], function () { return r * 0.92; }, br, { p: g, sides: 14 });
      K.rod([-1.34, h, zl], [-1.12, h, zl], r * 1.3, bar, { p: g, shell: true });
      horn(K, bendy([[0.55, -h, zl], [0.45, -h, zl], [0.34, -h, 0.03]], 0.1), function () { return r; }, br, { p: g, sides: 14 });
      K.rod([0.5, h, zl], [0.82, h, zl], r * 1.25, bar, { p: g, shell: true }); K.rod([0.5, -h, zl], [0.82, -h, zl], r * 1.25, bar, { p: g, shell: true });
      var sl = K.group(null, { p: g });
      horn(K, bendy([[0.6, h, zl], [1.22, h, zl], [1.22, -h, zl], [0.6, -h, zl]], h), function () { return r * 0.96; }, W.silver({ side: T.DoubleSide }), { p: sl, sides: 14 });
      K.rod([0.95, -h, zl], [0.95, h, zl], 0.016, sv, { p: sl });
      K.cyl(0.03, 0.03, 0.1, sv, [1.2, -h * 0.7, zl + 0.05], { p: sl, rx: Math.PI / 2 }); /* water key */
      K.rod([1.2, -h * 0.7, zl + 0.1], [1.0, -h * 0.35, zl + 0.08], 0.012, sv, { p: sl });
      K.on(function () { sl.position.x = (S.adj - 1) * 0.75 + 0.02; });
      /* braces */
      [[-0.85, 0], [0.62, 0]].forEach(function (b) { K.rod([b[0], h, zl], [b[0], h, zb], 0.014, sv, { p: g }); });
      K.rod([0.98, h, zl], [0.98, h, zb], 0.014, sv, { p: sl });
      /* three valves with their loops */
      var X = [-0.25, 0, 0.25], v = X.map(function (x) { return piston(K, x, -0.5, 0.36, 0, 0.098, bar, sv, g); });
      [-0.125, 0.125].forEach(function (x) { [-0.2, 0.2].forEach(function (y) { K.rod([x - 0.05, y, 0], [x + 0.05, y, 0], 0.05, bar, { p: g, shell: true }); }); });
      var loops = [
        uslide(K, [-0.32, 0.1, 0.01], [-1, 0, 0], [0, -0.24, 0], 0.5, 0.036, bar, g, { sleeve: sv }),
        uslide(K, [0, 0.02, 0.09], [0, 0, 1], [0, -0.17, 0], 0.22, 0.034, bar, g, { sleeve: sv }),
        uslide(K, [0.32, 0.1, 0.01], [1, 0, 0], [0, -0.24, 0], 0.72, 0.036, bar, g, { sleeve: sv })];
      K.torus(0.075, 0.014, sv, [0.62, 0.2, -0.05], { p: g }); /* finger ring */
      K.tube([[0.3, h + 0.04, zl], [0.33, h + 0.14, zl], [0.42, h + 0.16, zl], [0.47, h + 0.08, zl]], 0.014, sv, { p: g });
      /* right hand comes from behind; its three fingertips sit on the valve caps */
      var fg = hand(K, X.map(function (x) { return [x, v[0].top, 0.0]; }), [0.02, 0.72, 0.42], [-0.55, 0.15, 1.35], { p: g, r: 0.05, lift: 0.16 });
      var fp = fg.map(function (f) { return K.press(f, { d: -0.13 }); });
      lips(K, [-1.86, h, zl], [-1.74, h, zl], { p: g, s: 1.05 });
      var path = [[-1.75, h, zl], [-0.6, h, zl], [0.6, h, zl]].concat(bendy([[0.62, h, zl], [1.22, h, zl], [1.22, -h, zl], [0.4, -h, zl]], h), [[0.25, -0.2, 0], [0, -0.15, 0], [-0.25, -0.2, 0]], bellPts.slice(1));
      K.air(path, 0.05, { p: g, n: 460, waves: 6, size: 0.15 });
      K.sound([1.6, h, zb], { p: g, axis: 'x', move: [1.1, 0, 0], r0: 0.3, r1: 1.0 });
      K.hitBox(1.1, 0.95, 0.95, [1.3, h, zb], { m: 70 }, { p: g });
      [68, 69, 67].forEach(function (m, i) { K.hitBox(0.23, 1.2, 0.3, [X[i], 0.1, 0], { m: m }, { p: g }); });
      K.onHit(function (pad) {
        var c = VALVES[drop(pad.m, [46, 58, 65, 70, 74, 77, 82])], t = (pad.dur || 0.9) + 0.1;
        loops.forEach(function (l, i) { var on = c.indexOf(i) >= 0; l.show(on); if (on) { v[i].k.press(t); fp[i].press(t); } else { v[i].k.release(); fp[i].release(); } });
      });
      loops.forEach(function (l) { l.show(false); });
      K.label('号嘴|Mouthpiece', tl([-1.65, h + 0.18, zl]));
      K.label('活塞|Valves', tl([0, -0.72, 0]), { from: 1 });
      K.label('调音管|Tuning slide', tl([1.15, -0.45, zl]), { from: 2 });
      K.label('喇叭口|Bell', tl([1.5, 0.9, zb]));
    }
  });

  /* ================= FRENCH HORN ================= */
  var FP = [0.16, 1.78, 0], FR = [-0.12, 0.42, 0], fh = pose(FP, FR);
  H.item({
    id: 'french-horn', fam: 'brass', region: 'eu', e: '📯', n: '圆号（法国号）|French horn',
    what: '盘成圆圈的铜管乐器，喇叭口很大。声音圆润柔和，能和木管、弦乐融在一起，也能吹得很雄壮。|A brass instrument coiled into a circle, with a very wide bell. Its round, soft tone blends with woodwinds and strings, yet it can also sound heroic.',
    how: '嘴唇在小小的漏斗形号嘴里颤动，带动一根几米长的细管里的空气柱。管子越长，泛音排得越密，所以嘴唇稍微一变就换音，很考功夫。左手按键转动转阀，接上额外的弯管；右手放在喇叭口里，调整音准和音色。|The lips buzz in a small funnel-shaped mouthpiece and drive the air in a narrow tube several metres long. In such a long tube the harmonics lie close together, so tiny lip changes switch notes and accuracy is hard. The left hand turns rotary valves that add tubing; the right hand sits in the bell to adjust pitch and tone.',
    nums: [['管长|Tube length', '约 3.7 m（F调）|about 3.7 m (F horn)'], ['常用音域|Range', '约 B1–F5（实际音高）|about B1–F5 (sounding)'], ['喇叭口|Bell', '直径约 30 cm|about 30 cm across'], ['阀键|Valves', '3 个手指键加拇指键|3 finger levers and a thumb lever']],
    when: '约1650年起，阀键约1815年起|from about 1650, valves from about 1815', year: 1650, place: ['法国巴黎|Paris, France', 48.86, 2.35],
    hist: '圆号来自骑马打猎用的猎号，盘成圆圈方便挎在肩上。十八世纪它进入乐队，演奏者用右手伸进喇叭口来补音。十九世纪装上阀键，才能方便地吹出所有半音。|It grew from the hunting horn, coiled so a rider could carry it over the shoulder. In the 1700s it joined the orchestra, and players filled in missing notes with the right hand in the bell. Valves in the 1800s made every semitone easy.',
    famous: ['《圆号协奏曲》四首（莫扎特）|Four Horn Concertos (Mozart)', '《彼得与狼》中的大灰狼（普罗科菲耶夫）|The Wolf in Peter and the Wolf (Prokofiev)', '《第一圆号协奏曲》（理查·施特劳斯）|Horn Concerto No. 1 (Richard Strauss)'],
    facts: ['圆号的喇叭口朝后，听众听到的多半是从墙上反射回来的声音。|The bell points backwards, so the audience hears mostly sound reflected off the wall behind.', '它是少数用左手按键的铜管乐器。|It is one of the few brass instruments whose valves are played by the left hand.'],
    care: '每次吹完把各段弯管里的水倒干净。转阀要滴专用油，不要用力拧。放进硬盒里，喇叭口很薄，容易碰瘪。|Empty the water from every slide after playing. Oil the rotary valves gently, never forcing them. Keep it in a hard case, because the thin bell dents easily.',
    quiz: [
      ['圆号的右手通常放在哪里？|Where does the right hand usually go?', ['按活塞|On the valves', '伸进喇叭口|Inside the bell', '扶着号嘴|On the mouthpiece'], 1, '右手在喇叭口里调整音准和音色。|Inside the bell it adjusts pitch and tone.'],
      ['圆号最早是用来做什么的？|What was its ancestor used for?', ['打猎时发信号|Signalling on hunts', '叫船靠岸|Calling ships', '学校打铃|School bells'], 0, '它来自盘成圆圈的猎号。|It comes from the coiled hunting horn.'],
      ['为什么圆号容易“吹错音”？|Why is it easy to miss notes?', ['管子太短|The tube is too short', '没有号嘴|It has no mouthpiece', '管子长，泛音很密|Its long tube has harmonics close together'], 2, '相邻的泛音只差一点点，嘴唇要很准。|Neighbouring harmonics are close, so the lips must be exact.']
    ],
    wiki: ['French horn', '圆号'], media: 'french horn solo',
    voice: { type: 'sustain', brass: true, tilt: 1.35, nh: 22, formants: [[420, 1.6, 2.2], [900, 3, 0.7]], roll: 1700, attack: 0.06, release: 0.14, vib: [4.6, 5, 0.4], noise: 0.008, noiseF: 1200, chiff: 0.03, scoop: [45, 0.05] },
    range: [35, 77], key: 5, maxPads: 15, padFrom: 48, base: 60, adj: { kind: 'length', n: '管长|Tube length' },
    tune: { n: '《欢乐颂》（贝多芬）|Ode to Joy (Beethoven)', bpm: 108, seq: 'A4 A4 Bb4 C5 C5 Bb4 A4 G4 F4 F4 G4 A4 A4:1.5 G4:.5 G4:2 A4 A4 Bb4 C5 C5 Bb4 A4 G4 F4 F4 G4 A4 G4:1.5 F4:.5 F4:2' },
    chain: ['嘴唇与右手|Lips & hand', '嘴唇振动|Lip buzz', '盘管里的空气|Air in the coil', '大喇叭口|Wide bell', '转阀换管长|Rotary valves'],
    view: { cam: [0.1, 2.35, 5.9], at: [0.06, 1.9, 0] },
    steps: [
      step('嘴唇轻贴小号嘴送气，右手伸进喇叭口，左手按键。|The lips rest on the small mouthpiece, the right hand goes inside the bell and the left hand works the levers.', 0),
      step('嘴唇在漏斗形的号嘴里颤动，轻轻一变就跳到另一个泛音。|The lips buzz in the funnel-shaped mouthpiece; a tiny change jumps to another harmonic.', 1, fh([1.3, 1.45, 0.1]), [0.5, 0.35, 1.9]),
      step('空气柱沿着几米长的盘管振动。转阀一转，橙红色的弯管就接进来。|The air vibrates along metres of coiled tube. When a rotor turns, an orange-red loop joins in.', 2, fh([-0.05, 0.1, 0]), [0.2, 0.4, 5.3], true),
      step('声音从宽大的喇叭口出来，被右手稍微遮住，所以特别柔和。|Sound leaves through the wide bell, partly covered by the hand, which makes it soft and round.', 3, fh([-0.75, -0.75, 0.2]), [-1.3, 0.4, 3.3]),
      step('点音符试试：看转阀怎样转动，管子怎样变长。|Try the notes and watch the rotors turn to lengthen the tube.', 4)
    ],
    build: function (K, S) {
      var W = K.mat, br = W.brass({ side: T.DoubleSide }), bar = W.brass(), sv = W.silver();
      K.stage({ paint: '#e6dccd', floor: '#8d6240', kind: 'rug', rug: '#2f5a4d', trim: '#d8c38c' });
      var g = K.group(FP); g.rotation.set(FR[0], FR[1], FR[2]);
      /* the big coil: circle from the lead pipe round to the bell, which leaves at the lower left */
      var R = 0.98, pts = [], i, a;
      function arc(r0, r1, a0, a1, z0, z1, n) { var o = []; for (var q = 0; q <= n; q++) { var u = q / n, an = a0 + (a1 - a0) * u, rr = r0 + (r1 - r0) * u; o.push([Math.cos(an) * rr, Math.sin(an) * rr, z0 + (z1 - z0) * u]); } return o; }
      var big = arc(0.8, R, 2.75, 2.75 - Math.PI * 1.55, 0.12, 0.0, 34);
      /* tangent leaving the circle, turning a little towards the viewer */
      var e = big[big.length - 1], an = 2.75 - Math.PI * 1.55, tx = Math.sin(an), ty = -Math.cos(an);
      var mouth = [e[0] + tx * 0.92, e[1] + ty * 0.92, 0.3];
      big.push([e[0] + tx * 0.3, e[1] + ty * 0.3, 0.03], [e[0] + tx * 0.6, e[1] + ty * 0.6, 0.13], mouth);
      var fl = flare(0.74, 0.1, 0.78, 0.055);
      horn(K, big, fl, br, { p: g, flare: 1.3, sides: 44 });
      var bd = new T.Vector3(mouth[0] - e[0] - tx * 0.6, mouth[1] - e[1] - ty * 0.6, 0.17).normalize();
      rim(K, mouth, bd.toArray(), 0.74, bar, g, fl);
      /* inner coils */
      var c2 = arc(0.86, 0.8, 0.6, -Math.PI * 1.8, 0.18, 0.2, 40), c3 = arc(0.7, 0.66, 2.2, 2.2 - Math.PI * 1.75, 0.1, 0.12, 36);
      horn(K, c2, function () { return 0.05; }, br, { p: g, sides: 14 });
      horn(K, c3, function () { return 0.045; }, br, { p: g, sides: 14 });
      /* lead pipe from the mouthpiece, sweeping round the outside */
      var lead = [[1.27, 1.22, 0.1], [1.19, 0.98, 0.12], [1.12, 0.72, 0.14], [1.09, 0.2, 0.16], [0.98, -0.3, 0.18], [0.72, -0.72, 0.2], [0.3, -0.95, 0.2], [-0.05, -0.75, 0.22], [-0.1, -0.45, 0.22]];
      horn(K, lead, function (u) { return 0.03 + u * 0.016; }, W.silver({ side: T.DoubleSide }), { p: g, sides: 14 });
      cup(K, [1.45, 1.63, 0.06], [-0.2, -0.45, 0.04], 0.78, sv, g);
      lips(K, [1.485, 1.71, 0.055], [1.43, 1.59, 0.06], { p: g, s: 0.95 });
      /* rotary valves: round cans facing the viewer, with a turning rotor and lever */
      var RX = [[-0.32, 0.28], [-0.08, 0.12], [0.16, -0.04], [0.4, -0.2]], rot = [], lev = [], loops = [];
      RX.forEach(function (p, i) {
        K.cyl(0.125, 0.125, 0.26, bar, [p[0], p[1], 0.24], { p: g, rx: Math.PI / 2, shell: true, seg: 28 });
        K.torus(0.12, 0.014, sv, [p[0], p[1], 0.375], { p: g });
        var q = K.group([p[0], p[1], 0.39], { p: g });
        K.cyl(0.095, 0.095, 0.03, sv, null, { p: q, rx: Math.PI / 2 });
        K.box(0.17, 0.04, 0.03, sv, [0.03, 0, 0.025], { p: q });
        K.ball(0.022, W.gold(), [0.09, 0, 0.045], { p: q });
        K.cyl(0.1, 0.1, 0.2, sv, [0, 0, -0.15], { p: q, rx: Math.PI / 2 }); K.cyl(0.035, 0.035, 0.21, K.m.matte('#1b2230'), [0.03, 0, -0.15], { p: q });
        rot.push(K.press(q, { rot: true, axis: 'z', d: 1.4 }));
        if (i) K.rod([RX[i - 1][0], RX[i - 1][1], 0.2], [p[0], p[1], 0.2], 0.045, bar, { p: g, shell: true });
      });
      var ang = [2.35, 2.05, 1.72, -2.0], LL = [0.42, 0.34, 0.5, 0.42];
      RX.forEach(function (p, i) {
        var d = [Math.cos(ang[i]), Math.sin(ang[i]), 0], n = [-d[1] * 0.17, d[0] * 0.17, 0];
        loops.push(uslide(K, [p[0] + d[0] * 0.1 - n[0] / 2, p[1] + d[1] * 0.1 - n[1] / 2, 0.25], d, n, LL[i], 0.036, sv, g));
      });
      /* key levers and the left hand, on the right-hand edge of the coil */
      var hub = [0.55, 0.42];
      K.rod([0.35, 0.62, 0.4], [0.82, 0.28, 0.4], 0.028, sv, { p: g });
      [0, 1, 2].forEach(function (i) {
        var x = 0.42 + i * 0.16, y = 0.57 - i * 0.115, q = K.group([x, y, 0.4], { p: g });
        K.rod([0, 0, 0.02], [0.27, 0.38, 0.05], 0.018, sv, { p: q });
        var pd = K.box(0.12, 0.2, 0.03, sv, [0.3, 0.42, 0.06], { p: q, r: 0.014 }); pd.rotation.z = -0.6;
        K.rod([0, 0, 0.0], [RX[i][0] + 0.08 - x, RX[i][1] - y, 0.02], 0.012, sv, { p: q });
        lev.push(K.press(q, { rot: true, axis: 'x', d: -0.16 }));
      });
      var fg = hand(K, [0, 1, 2].map(function (i) { return [0.72 + i * 0.16, 0.99 - i * 0.115, 0.48]; }), [1.22, 1.12, 0.62], [1.95, 0.62, 0.55], { p: g, r: 0.05, up: [0.1, 0.15, 1], lift: 0.16 });
      var fp = fg.map(function (f) { return K.press(f, { axis: 'z', d: -0.07 }); });
      /* right hand cupped inside the bell */
      var thr = [mouth[0] - bd.x * 0.42, mouth[1] - bd.y * 0.42, mouth[2] - bd.z * 0.42], nx = [-bd.y, bd.x, 0];
      hand(K, [-1.5, -0.5, 0.5, 1.5].map(function (q) { return [thr[0] + nx[0] * q * 0.095, thr[1] + nx[1] * q * 0.095, thr[2] + 0.02]; }), [mouth[0] - bd.x * 0.02, mouth[1] - bd.y * 0.02, mouth[2] + 0.0], [mouth[0] + bd.x * 0.75 - 0.1, mouth[1] + bd.y * 0.75 - 0.35, mouth[2] + 0.5], { p: g, r: 0.056, up: [0, 0, 1], lift: 0.05, thumb: [thr[0] + nx[0] * 0.26 - 0.05, thr[1] + nx[1] * 0.26 + 0.02, thr[2] + 0.15] });
      K.air([[1.44, 1.58, 0.06]].concat(lead, [[-0.08, 0.12, 0.2], [0.35, -0.1, 0.2]], arc(0.8, 0.8, -0.1, -Math.PI * 1.95, 0.18, 0.16, 26), big.slice(3)), 0.055, { p: g, n: 640, waves: 9, size: 0.15 });
      K.sound(mouth, { p: g, move: [bd.x * 1.0, bd.y * 1.0, bd.z + 0.5], r0: 0.4, r1: 1.05 });
      K.hitBox(1.35, 1.2, 0.8, [mouth[0], mouth[1], mouth[2]], { m: 53 }, { p: g });
      RX.forEach(function (p, i) { K.hitBox(0.25, 0.25, 0.4, [p[0], p[1], 0.3], { m: [58, 59, 57, 60][i] }, { p: g }); });
      K.onHit(function (pad) {
        var c = VALVES[drop(pad.m, [29, 41, 48, 53, 57, 60, 65, 69, 72, 77])].slice(), t = (pad.dur || 0.9) + 0.1;
        if (pad.m > 65) c.push(3); /* thumb lever: the shorter side for high notes */
        loops.forEach(function (l, i) { var on = c.indexOf(i) >= 0; l.show(on); if (on) { rot[i].press(t); if (i < 3) { lev[i].press(t); fp[i].press(t); } } else { rot[i].release(); if (i < 3) { lev[i].release(); fp[i].release(); } } });
      });
      loops.forEach(function (l) { l.show(false); });
      K.on(function () { loops.forEach(function (l, i) { var k = (S.adj - 1) * 0.35; l.g.position.set(Math.cos(ang[i]) * k, Math.sin(ang[i]) * k, 0); }); });
      K.label('号嘴|Mouthpiece', fh([1.15, 1.55, 0.1]));
      K.label('转阀|Rotary valves', fh([-0.05, 0.42, 0.4]), { from: 2 });
      K.label('右手|Right hand in bell', fh([mouth[0], mouth[1] - 0.2, 0.8]), { to: 1 });
      K.label('喇叭口|Bell', fh([mouth[0] - 0.25, mouth[1] + 0.75, 0.3]), { from: 1 });
    }
  });

  /* ================= TROMBONE ================= */
  var BP = [0.05, 2.05, 0], BR = [0, Math.PI + 0.42, 0.42], tb = pose(BP, BR);
  H.item({
    id: 'trombone', fam: 'brass', region: 'eu', e: '🎺', n: '长号|Trombone',
    what: '用一根能伸缩的长滑管来换音的铜管乐器，又叫“拉管”。声音宽厚有力，还能让音高像滑滑梯一样连着滑。|A brass instrument that changes notes with a long sliding tube. It has a broad, powerful tone and can glide smoothly from one pitch to another.',
    how: '嘴唇在号嘴里颤动，带动管内的空气柱。右手把滑管推出去，空气柱变长，音就变低；拉回来，音就变高。滑管有七个常用位置，每远一个位置大约低半音。嘴唇再选择不同的泛音，就能吹出全部的音。|The lips buzz in the mouthpiece and drive the air column. Pushing the slide out makes the column longer and the note lower; pulling it in raises the note. There are seven usual positions, each about a semitone lower than the last. The lips choose the harmonic, giving all the notes.',
    nums: [['管长|Tube length', '约 2.7 m（收起时）|about 2.7 m (slide in)'], ['常用音域|Range', '约 E2–B♭4|about E2–B♭4'], ['滑管位置|Slide positions', '7 个|7'], ['喇叭口|Bell', '直径约 20 cm|about 20 cm across']],
    when: '约1450年|about 1450', year: 1450, place: ['比利时布鲁日（勃艮第地区）|Bruges, Belgium (Burgundian lands)', 51.21, 3.22],
    hist: '十五世纪时，人们给小号装上能拉长的滑管，后来变成了长号，早期叫“萨克布”。它长期为教堂合唱伴奏，因为滑管能吹准每一个音。后来进入交响乐队、军乐队和爵士乐队。|In the 1400s a sliding tube was added to the trumpet and became the trombone, whose early form is called the sackbut. It long supported church choirs because the slide can tune every note. Later it joined orchestras, military bands and jazz.',
    famous: ['《第五交响曲》末乐章（贝多芬）|Symphony No. 5, finale (Beethoven)', '《安魂曲·神奇的号角》（莫扎特）|Requiem, Tuba mirum (Mozart)', '《波莱罗》长号独奏（拉威尔）|Boléro, trombone solo (Ravel)'],
    facts: ['长号没有音格，滑管停在哪里全靠耳朵和手臂的记忆。|The slide has no stops or marks, so the player finds each position by ear and arm memory.', '它的外形五百多年来变化不大。|Its basic design has changed little in more than five hundred years.'],
    care: '滑管最怕碰弯，放下时要靠稳。每次吹完放水、擦干，内管涂滑管油并喷一点水，拉起来才顺滑。|The slide bends easily, so rest it safely. After playing, empty the water and wipe it dry; slide cream and a light spray of water keep it moving freely.',
    quiz: [
      ['把滑管推得更远，音会怎样？|What happens when the slide goes further out?', ['变低|The note gets lower', '变高|The note gets higher', '只会变响|It only gets louder'], 0, '管子变长，空气柱振动得更慢。|The tube is longer, so the air vibrates more slowly.'],
      ['滑管有几个常用位置？|How many usual slide positions are there?', ['三个|Three', '十二个|Twelve', '七个|Seven'], 2, '每个位置大约相差半音。|Each is about a semitone apart.'],
      ['长号早期的名字是什么？|What is the early trombone called?', ['短笛|Piccolo', '萨克布|Sackbut', '琉特琴|Lute'], 1, '英语里早期的长号叫 sackbut。|Early trombones are called sackbuts in English.']
    ],
    wiki: ['Trombone', '长号'], media: 'trombone solo',
    voice: { type: 'sustain', brass: true, tilt: 0.95, nh: 28, formants: [[560, 1.5, 2.3], [1500, 3, 0.8]], roll: 3300, attack: 0.045, release: 0.1, vib: [5, 7, 0.4], noise: 0.008, noiseF: 1800, chiff: 0.04, scoop: [110, 0.09] },
    range: [40, 70], key: 10, maxPads: 15, base: 58, adj: { kind: 'length', n: '调音管（管长）|Tuning slide (length)' },
    tune: { n: '《自新大陆·慢乐章主题》（德沃夏克）|New World Symphony, Largo theme (Dvořák)', bpm: 66, seq: 'D4:1.5 F4:.5 F4:2 D4:1.5 C4:.5 Bb3:2 C4 D4 F4 D4 C4:3 -:1 D4:1.5 F4:.5 F4:2 D4:1.5 C4:.5 Bb3:2 C4 D4 C4 Bb3 Bb3:3' },
    chain: ['吹气拉滑管|Breath & slide', '嘴唇振动|Lip buzz', '空气柱变长短|Air column', '喇叭口|Bell', '七个位置|Seven positions'],
    view: { cam: [-0.05, 2.45, 6.1], at: [-0.12, 2.05, 0] },
    steps: [
      step('左手托着长号，右手捏住滑管的横杆，嘴唇贴着号嘴吹气。|The left hand holds the trombone, the right hand grips the slide brace, and the lips blow into the mouthpiece.', 0),
      step('嘴唇在杯形号嘴里颤动，声音就从这里开始。|The lips buzz in the cup-shaped mouthpiece; this is where the sound starts.', 1, tb([-0.78, 0.1, 0]), [0.5, 0.55, -1.7]),
      step('空气柱从号嘴走到滑管尽头，再绕回喇叭口。滑管推出去，空气柱就变长。|The air column runs to the end of the slide and back round to the bell. Push the slide out and the column grows.', 2, tb([0.5, 0, 0]), [0, 0.35, 5.4], true),
      step('声音从左肩旁边的喇叭口送向前方。|The sound leaves forward from the bell beside the player\'s left shoulder.', 3, tb([0.75, 0.3, -0.3]), [-1.2, 0.5, 3.2]),
      step('点音符，看滑管跑到第几个位置：越远越低。|Tap notes and watch which position the slide goes to: further out is lower.', 4)
    ],
    build: function (K, S) {
      var W = K.mat, br = W.brass({ side: T.DoubleSide }), bar = W.brass(), sv = W.silver(), svd = W.silver({ side: T.DoubleSide });
      K.stage({ paint: '#e7e0ea', floor: '#9c6c45', kind: 'rug', rug: '#6a3b52', trim: '#e2c58e' });
      var g = K.group(BP); g.rotation.set(BR[0], BR[1], BR[2]);
      /* slide plane: two tubes, upper from the mouthpiece (y = 0.13), lower back to the bell section (y = -0.13) */
      var yo = 0.13, x0 = -0.35, LS = 1.45, r = 0.034;
      cup(K, [x0 - 0.42, yo, 0], [1, 0, 0], 0.92, sv, g);
      K.rod([x0, yo, 0], [x0 + LS, yo, 0], r * 0.82, sv, { p: g, shell: true }); K.rod([x0, -yo, 0], [x0 + LS, -yo, 0], r * 0.82, sv, { p: g, shell: true });
      [[x0 + 0.04, 0.05], [x0 + 0.3, 0.045]].forEach(function (b, i) { K.rod([b[0], yo, 0], [b[0], -yo, 0], i ? 0.022 : 0.03, bar, { p: g }); });
      K.rod([x0 - 0.06, yo, 0], [x0 + 0.32, yo, 0], 0.045, bar, { p: g, shell: true }); K.rod([x0 - 0.06, -yo, 0], [x0 + 0.32, -yo, 0], 0.045, bar, { p: g, shell: true });
      var sl = K.group(null, { p: g });
      horn(K, bendy([[x0 + 0.34, yo, 0], [x0 + LS + 0.2, yo, 0], [x0 + LS + 0.2, -yo, 0], [x0 + 0.34, -yo, 0]], yo), function () { return r; }, br, { p: sl, sides: 14 });
      [[0.34, 0.5], [LS - 0.1, LS + 0.02]].forEach(function (b) { [yo, -yo].forEach(function (y) { K.rod([x0 + b[0], y, 0], [x0 + b[1], y, 0], r * 1.35, sv, { p: sl, shell: true }); }); });
      K.rod([x0 + 0.42, yo, 0], [x0 + 0.42, -yo, 0], 0.026, sv, { p: sl });
      K.ball(0.04, W.felt('#222222'), [x0 + LS + 0.23, 0, 0], { p: sl }); 
      K.cyl(0.02, 0.02, 0.07, sv, [x0 + LS + 0.12, -yo - 0.04, 0], { p: sl });
      /* bell section: goes back behind the head, round the tuning bow and forward to the bell, on the player's left */
      var zb = -0.34, yb = 0.62, xb = -1.35, fl = flare(0.42, 0.06, 0.66, 0.05);
      var tun = K.group(null, { p: g });
      var low = [[x0, -yo, 0], [x0 - 0.12, -yo, 0], [x0 - 0.42, -yo, zb * 0.9], [xb + 0.3, -yo, zb]];
      horn(K, bendy(low, 0.2), function () { return 0.042; }, br, { p: g, sides: 14 });
      var bow = bendy([[xb + 0.45, -yo, zb], [xb, -yo, zb], [xb, yb, zb], [xb + 0.45, yb, zb]], (yb + yo) / 2);
      horn(K, bow, function (u) { return 0.043 + 0.008 * u; }, br, { p: tun, sides: 16 });
      K.rod([xb + 0.28, -yo, zb], [xb + 0.28, yb, zb], 0.018, sv, { p: tun });
      K.on(function () { tun.position.x = -(S.adj - 1) * 0.7; });
      var bell = [[xb + 0.3, yb, zb], [-0.4, yb, zb], [0.4, yb, zb], [1.02, yb, zb]];
      horn(K, bell, fl, br, { p: g, flare: 0.9, sides: 40 });
      rim(K, [1.02, yb, zb], [1, 0, 0], 0.42, bar, g, fl);
      [xb + 0.42, -0.62].forEach(function (x) { K.rod([x, -yo, zb], [x, yb, zb], 0.018, sv, { p: g }); });
      [[xb + 0.3], [xb + 0.42]].forEach(function (x) { K.rod([x[0], yb, zb], [x[0] + 0.16, yb, zb], 0.06, sv, { p: g, shell: true }); K.rod([x[0], -yo, zb], [x[0] + 0.16, -yo, zb], 0.055, sv, { p: g, shell: true }); });
      /* hands: right pinches the slide brace, left holds the bell brace */
      var rh = hand(K, [[x0 + 0.47, 0.05, 0.03], [x0 + 0.47, -0.05, 0.03]], [x0 + 0.33, 0.0, 0.3], [x0 + 0.05, -0.55, 0.85], { p: sl, r: 0.05, up: [1, 0, 0.3], lift: 0.09, thumb: [x0 + 0.38, 0.03, 0.04] });
      var lh = hand(K, [[x0 + 0.13, 0.14, -0.05], [x0 + 0.13, 0.05, -0.06], [x0 + 0.13, -0.04, -0.06], [x0 + 0.12, -0.12, -0.05]], [x0 - 0.02, -0.0, -0.24], [x0 - 0.12, -0.95, -0.2], { p: g, r: 0.047, up: [1, 0, -0.2], lift: 0.09, thumb: [x0 - 0.02, 0.2, -0.02] });
      lips(K, [x0 - 0.5, yo, 0], [x0 - 0.39, yo, 0], { p: g, s: 0.95 });
      /* air column that stretches with the slide */
      var ext = 0, goal = 0, UNIT = 1.18 / 6;
      function path(e) { return [[x0 - 0.35, yo, 0]].concat(bendy([[x0, yo, 0], [x0 + LS + 0.2 + e, yo, 0], [x0 + LS + 0.2 + e, -yo, 0], [x0 - 0.12, -yo, 0], [x0 - 0.42, -yo, zb], [xb, -yo, zb], [xb, yb, zb], [1.0, yb, zb]], yo)); }
      var cv = K.curve(path(0)), last = -1, tv = new T.Vector3(), N = 420;
      var air = K.particles(N, '#1c8fe0', 0.14, function (i, v) {
        var u = (i + 0.5) / N; u += 0.01 * S.amp * Math.sin(Math.PI * 7 * u) * Math.sin(S.vib * 0.8);
        cv.getPointAt(H.clamp(u), tv); v.set(tv.x, tv.y + (H.rnd(i) - 0.5) * 0.05, tv.z + (H.rnd(i + 9) - 0.5) * 0.05);
      }, { o: 0.95, p: g, tex: 'spark' });
      air.material.depthTest = false; air.renderOrder = 7; K.onlyXray(air);
      K.onHit(function (pad) { goal = drop(pad.m, [46, 53, 58, 62, 65, 70]) * UNIT; });
      K.updates.unshift(function (S) { ext += (goal - ext) * (S.force ? 1 : Math.min(1, S.dt * 13)); sl.position.x = ext; if (S.xray && Math.abs(ext - last) > 0.01) { cv = K.curve(path(ext)); last = ext; } });
      K.sound([1.05, yb, zb], { p: g, axis: 'x', move: [1.0, 0, 0], r0: 0.28, r1: 0.95 });
      K.hitBox(0.9, 0.9, 0.9, [0.8, yb, zb], { m: 58 }, { p: g });
      for (var i = 0; i < 7; i++) K.hitBox(UNIT, 0.5, 0.3, [x0 + LS + 0.2 + i * UNIT, 0, 0], { m: 58 - i }, { p: g });
      K.label('号嘴|Mouthpiece', tb([x0 - 0.35, yo - 0.25, 0.1]));
      K.label('滑管|Slide', tb([1.2, -0.3, 0]));
      K.label('调音管|Tuning bow', tb([xb, 0.25, zb]), { from: 2 });
      K.label('喇叭口|Bell', tb([0.95, yb + 0.5, zb]));
    }
  });

  /* ================= TUBA ================= */
  var UP0 = [-0.02, -0.03, 0], UR = [0, -0.22, 0], tu = pose(UP0, UR);
  H.item({
    id: 'tuba', fam: 'brass', region: 'eu', e: '🎺', n: '大号|Tuba',
    what: '铜管家族里最大、最低的成员，抱在怀里吹，喇叭口朝上。它是整个乐队的“地基”。|The largest and lowest of the brass family, held in the lap with its bell pointing up. It is the foundation of the band.',
    how: '嘴唇在很大的号嘴里慢慢颤动，每秒只有几十到一两百次，带动五米多长的粗管里的空气柱。管子又长又粗，所以声音又低又厚。按下键，转阀把气流引进额外的弯管，音就更低。|The lips buzz slowly in a large mouthpiece, only some tens to a few hundred times a second, and drive the air in more than five metres of wide tubing. Long, wide tube means a low, full sound. Pressing a key turns a valve that sends the air through extra tubing for a lower note.',
    nums: [['管长|Tube length', '约 5.5 m（降B调）|about 5.5 m (B♭ tuba)'], ['常用音域|Range', '约 E1–B♭3|about E1–B♭3'], ['重量|Weight', '约 10 kg|about 10 kg'], ['阀键|Valves', '3–6 个|3 to 6']],
    when: '1835年|1835', year: 1835, place: ['德国柏林|Berlin, Germany', 52.52, 13.4],
    hist: '1835年，普鲁士的维普雷希特和莫里茨为低音大号取得专利，军乐队终于有了响亮的低音铜管。后来它取代了交响乐队里的蛇形号和奥菲克莱德号。|In 1835 Wilhelm Wieprecht and Johann Moritz patented the bass tuba in Prussia, giving military bands a strong low brass voice. It later replaced the serpent and ophicleide in orchestras.',
    famous: ['《图画展览会·牛车》（穆索尔斯基，拉威尔配器）|Pictures at an Exhibition, Bydło (Mussorgsky, orch. Ravel)', '《女武神的骑行》（瓦格纳）中的低音铜管|Ride of the Valkyries, low brass (Wagner)', '《F小调大号协奏曲》（沃恩·威廉斯）|Tuba Concerto in F minor (Vaughan Williams)'],
    facts: ['把大号的管子全部拉直，比一辆小汽车还长。|Straightened out, its tube would be longer than a small car.', '交响乐队里通常只有一把大号。|An orchestra usually has just one tuba.'],
    care: '放水键在最低的弯管处，吹完要放干净。大号很重，放下时用支架或让喇叭口平稳朝下，别让弯管受压。|Empty the water keys at the lowest bends after playing. It is heavy, so use a stand and never rest its weight on the thin outer tubes.',
    quiz: [
      ['大号在铜管家族里是？|In the brass family the tuba is…', ['最低的|The lowest', '最高的|The highest', '最小的|The smallest'], 0, '它的管子最长最粗。|It has the longest, widest tube.'],
      ['为什么大号的声音这么低？|Why does it sound so low?', ['它是金色的|It is gold in colour', '它的管子又长又粗|Its tube is long and wide', '它的喇叭口朝上|Its bell points up'], 1, '空气柱越长，振动越慢，音越低。|A longer air column vibrates more slowly.'],
      ['交响乐队里通常有几把大号？|How many tubas does an orchestra usually have?', ['十把|Ten', '六把|Six', '一把|One'], 2, '一把就能撑起低音。|One is enough to carry the bass.']
    ],
    wiki: ['Tuba', '大號'], media: 'tuba solo',
    voice: { type: 'sustain', brass: true, tilt: 1.15, nh: 30, formants: [[230, 1.2, 2.0], [480, 2, 1.0]], roll: 1300, attack: 0.07, release: 0.13, vib: [4.5, 4, 0.5], noise: 0.012, noiseF: 700, chiff: 0.05, scoop: [50, 0.06] },
    range: [28, 58], key: 10, maxPads: 15, base: 46, adj: { kind: 'length', n: '管长|Tube length' },
    tune: { n: '《两只老虎》（法国民歌《雅克兄弟》）|Frère Jacques (French folk song)', bpm: 116, seq: 'Bb2 C3 D3 Bb2 Bb2 C3 D3 Bb2 D3 Eb3 F3:2 D3 Eb3 F3:2 F3:.5 G3:.5 F3:.5 Eb3:.5 D3 Bb2 F3:.5 G3:.5 F3:.5 Eb3:.5 D3 Bb2 Bb2 F2 Bb2:2 Bb2 F2 Bb2:2' },
    chain: ['深呼吸吹气|Deep breath', '嘴唇慢慢振动|Slow lip buzz', '长长的空气柱|Long air column', '朝上的喇叭口|Upright bell', '转阀换管长|Valves'],
    view: { cam: [-0.2, 2.6, 6.1], at: [0.1, 1.95, 0] },
    steps: [
      step('吹大号要吸足气。嘴唇贴着大号嘴，右手四根手指按键。|A tuba needs a deep breath. The lips press on the big mouthpiece and four fingers of the right hand work the keys.', 0),
      step('嘴唇松松地颤动，比吹小号慢得多，所以音很低。|The lips flap loosely, far more slowly than on a trumpet, so the note is very low.', 1, tu([1.2, 2.75, 0.45]), [0.9, 0.35, 2.0]),
      step('空气柱在五米多长、越来越粗的弯管里振动。按键时，橙红色的弯管接进来。|The air vibrates along more than five metres of tube that keeps getting wider. Pressing a key adds an orange-red loop.', 2, tu([0.05, 1.75, 0]), [0.3, 0.6, 6.1], true),
      step('低音从朝上的大喇叭口涌出来，向四面八方散开。|The deep sound pours from the upright bell and spreads in all directions.', 3, tu([0.4, 2.75, 0]), [-0.5, 1.6, 3.9]),
      step('点音符试试：转阀转动，管子变长，音变低。|Try the notes: the rotors turn, the tube grows and the note drops.', 4)
    ],
    build: function (K, S) {
      var W = K.mat, br = W.brass({ side: T.DoubleSide }), bar = W.brass(), sv = W.silver(), svd = W.silver({ side: T.DoubleSide });
      K.stage({ paint: '#dde4dd', floor: '#9a6b42', kind: 'rug', rug: '#7a3b33', trim: '#dcbf85' });
      var g = K.group(UP0); g.rotation.set(UR[0], UR[1], UR[2]);
      var fl = flare(0.76, 0.62, 0.82, 0.08);
      var main = bendy([[0.12, 1.45, 0.4], [0.12, 0.72, 0.36, 0.17], [-0.24, 0.72, 0.32, 0.17], [-0.24, 2.5, 0.22, 0.24], [-0.74, 2.5, 0.06, 0.24], [-0.74, 0.24, 0, 0.58], [0.46, 0.24, 0, 0.58], [0.46, 3.55, 0]], 0.3);
      horn(K, main, fl, br, { p: g, flare: 1.8, sides: 44 });
      rim(K, [0.46, 3.55, 0], [0, 1, 0], 0.76, bar, g, fl);
      /* a further coil behind, and ferrules that hold the bows */
      horn(K, bendy([[0.3, 2.25, -0.2], [-0.5, 2.25, -0.2], [-0.5, 0.5, -0.2], [0.22, 0.5, -0.2], [0.22, 2.0, -0.2]], 0.3), function () { return 0.085; }, br, { p: g, sides: 20 });
      [[-0.74, 0.95, 0, 0.165], [-0.74, 2.12, 0.05, 0.15], [0.46, 0.95, 0, 0.245]].forEach(function (f) { K.cyl(f[3], f[3], 0.12, sv, [f[0], f[1], f[2]], { p: g, shell: true, seg: 32 }); });
      [[1.7], [1.2]].forEach(function (y) { K.rod([-0.74, y[0], 0.03], [-0.24, y[0], 0.28], 0.026, bar, { p: g }); K.rod([-0.24, y[0], 0.28], [0.46, y[0], 0.05], 0.026, bar, { p: g }); });
      /* four rotary valves in a slanting row with their slides */
      var RX = [[0.12, 1.62], [0.39, 1.54], [0.66, 1.46], [0.93, 1.38]], rot = [], loops = [], lev = [], zr = 0.46;
      RX.forEach(function (p, i) {
        K.cyl(0.125, 0.125, 0.27, bar, [p[0], p[1], zr], { p: g, rx: Math.PI / 2, shell: true, seg: 28 });
        K.torus(0.12, 0.016, sv, [p[0], p[1], zr + 0.14], { p: g });
        var q = K.group([p[0], p[1], zr + 0.155], { p: g });
        K.cyl(0.095, 0.095, 0.03, sv, null, { p: q, rx: Math.PI / 2 }); K.box(0.17, 0.045, 0.03, sv, [0.03, 0, 0.025], { p: q }); K.ball(0.024, W.gold(), [0.09, 0, 0.045], { p: q });
        K.cyl(0.1, 0.1, 0.2, sv, [0, 0, -0.15], { p: q, rx: Math.PI / 2 }); K.cyl(0.04, 0.04, 0.21, K.m.matte('#1b2230'), [0.03, 0, -0.15], { p: q });
        rot.push(K.press(q, { rot: true, axis: 'z', d: 1.45 }));
        if (i) K.rod([RX[i - 1][0], RX[i - 1][1], zr - 0.03], [p[0], p[1], zr - 0.03], 0.055, bar, { p: g, shell: true });
        loops.push(uslide(K, [p[0] - 0.09, p[1] - 0.1, zr - 0.04], [0, -1, 0], [0.18, 0, 0], [0.5, 0.26, 0.72, 0.95][i], 0.048, bar, g, { sleeve: sv }));
        /* spoon-shaped key above each valve */
        var k = K.group([p[0], p[1] + 0.2, zr + 0.12], { p: g });
        K.rod([0, 0, 0], [0.05, 0.36, 0.06], 0.02, sv, { p: k }); K.ball(0.075, sv, [0.06, 0.42, 0.075], { p: k, s: [0.8, 1.35, 0.32] });
        K.rod([0, 0, 0], [0.05, -0.17, 0.02], 0.013, sv, { p: k });
        lev.push(K.press(k, { rot: true, axis: 'x', d: -0.2 }));
      });
      K.rod([0.05, 1.84, zr + 0.1], [1.0, 1.56, zr + 0.1], 0.024, sv, { p: g });
      var fg = hand(K, RX.map(function (p) { return [p[0] + 0.06, p[1] + 0.63, zr + 0.24]; }), [0.86, 2.36, 0.98], [1.62, 1.75, 1.35], { p: g, r: 0.058, up: [0, 0.35, 0.9], lift: 0.14 });
      var fp = fg.map(function (f) { return K.press(f, { axis: 'z', d: -0.09 }); });
      /* mouthpipe crossing the bell throat to the first valve */
      var lead = bendy([[1.12, 2.82, 0.5], [0.85, 2.72, 0.44], [0.1, 2.5, 0.42], [-0.02, 2.0, 0.44], [0.02, 1.72, 0.46]], 0.25);
      horn(K, lead, function (u) { return 0.036 + 0.018 * u; }, svd, { p: g, sides: 16 });
      cup(K, [1.52, 2.98, 0.55], [-0.4, -0.16, -0.05], 0.8, sv, g).scale.setScalar(1.15);
      lips(K, [1.62, 3.02, 0.56], [1.48, 2.96, 0.55], { p: g, s: 1.25 });
      K.air([[1.5, 2.97, 0.55]].concat(lead, [[0.5, 1.5, 0.45], [0.8, 1.42, 0.45], [0.4, 1.5, 0.42]], main), 0.09, { p: g, n: 700, waves: 5, size: 0.17 });
      K.sound([0.46, 3.55, 0], { p: g, axis: 'y', move: [0, 0.75, 0], r0: 0.5, r1: 1.25 });
      K.hitBox(1.5, 1.3, 1.4, [0.46, 3.1, 0], { m: 46 }, { p: g });
      RX.forEach(function (p, i) { K.hitBox(0.26, 0.9, 0.4, [p[0], p[1] + 0.25, zr + 0.1], { m: [44, 45, 43, 41][i] }, { p: g }); });
      K.onHit(function (pad) {
        var d = drop(pad.m, [34, 41, 46, 50, 53, 58]), c = d === 5 ? [3] : d === 6 ? [1, 3] : VALVES[d], t = (pad.dur || 0.9) + 0.1;
        loops.forEach(function (l, i) { var on = c.indexOf(i) >= 0; l.show(on);['press', 'release'].forEach(function (f, z) { if ((z === 0) === on) { rot[i][f](t); lev[i][f](t); fp[i][f](t); } }); });
      });
      loops.forEach(function (l) { l.show(false); });
      K.on(function () { loops.forEach(function (l) { l.g.position.y = -(S.adj - 1) * 0.4; }); });
      K.label('号嘴|Mouthpiece', tu([1.4, 2.7, 0.6]));
      K.label('转阀|Rotary valves', tu([1.1, 1.2, 0.6]), { from: 1 });
      K.label('底部大弯管|Bottom bow', tu([-0.3, 0.35, 0.3]), { from: 2 });
      K.label('喇叭口（朝上）|Bell (points up)', tu([0.1, 3.75, 0.3]));
    }
  });

  /* ================= EUPHONIUM ================= */
  var EP = [0.08, 0.36, 0], ER = [0, 0.2, 0.13], eu = pose(EP, ER);
  H.item({
    id: 'euphonium', fam: 'brass', region: 'eu', e: '🎺', n: '上低音号|Euphonium',
    what: '像缩小版的大号，抱在胸前吹。声音温暖甜美，是军乐队里的“大提琴”。|It looks like a small tuba and is held against the chest. Its warm, sweet tone makes it the "cello" of the wind band.',
    how: '嘴唇颤动带动空气柱。它的管子从号嘴到喇叭口几乎一直在变粗，这叫锥形管，能减弱尖锐的高泛音，所以声音圆润。按下活塞，空气多绕一段弯管，音变低。|Buzzing lips drive the air column. From mouthpiece to bell the tube widens almost all the way; this conical shape softens the sharp upper harmonics, so the tone is mellow. Pressing a piston sends the air round an extra loop and lowers the note.',
    nums: [['管长|Tube length', '约 2.7 m（与长号相同）|about 2.7 m (same as a trombone)'], ['常用音域|Range', '约 E2–B♭4|about E2–B♭4'], ['活塞|Valves', '3 或 4 个|3 or 4']],
    when: '约1840年代|about the 1840s', year: 1843, place: ['德国魏玛|Weimar, Germany', 50.98, 11.33],
    hist: '十九世纪四十年代活塞发明不久，德国人做出了这种中低音铜管，名字来自希腊语“好听的声音”。它很快成为军乐队和英国铜管乐队的主力独奏乐器。|It appeared in Germany in the 1840s, soon after valves were invented. The name comes from Greek for "sweet-sounding". It quickly became a leading solo voice in military and British brass bands.',
    famous: ['《行星组曲·火星》中的次中音号独奏，常用上低音号演奏（霍尔斯特）|The Planets, Mars: tenor tuba solo, often played on euphonium (Holst)', '《降E大调第一军乐组曲》（霍尔斯特）|First Suite in E-flat for Military Band (Holst)', '军乐队和铜管乐队的独奏旋律|Solo melodies in wind and brass bands'],
    facts: ['它和长号的管子差不多长，音高也一样，但声音圆得多，因为管子是锥形的。|Its tube is about as long as a trombone\'s and sounds at the same pitch, but it is much mellower because the tube is conical.', '第四个活塞常装在侧面，用左手食指按。|The fourth valve is often on the side, pressed by the left index finger.'],
    care: '活塞每天上几滴专用油，调音管每月涂膏。吹完放水，用软布擦掉指印，放进盒里。|Put a few drops of oil on the pistons each playing day and grease the slides monthly. Empty the water, wipe it with a soft cloth and store it in its case.',
    quiz: [
      ['上低音号的声音为什么圆润？|Why is its sound mellow?', ['管子是塑料的|Its tube is plastic', '管子越来越粗，是锥形的|Its tube keeps widening (conical)', '它没有号嘴|It has no mouthpiece'], 1, '锥形管让尖锐的高泛音变弱。|A conical tube softens the sharp upper harmonics.'],
      ['它的名字原来是什么意思？|What does its name mean?', ['大铁桶|Big bucket', '猎人的角|Hunter\'s horn', '好听的声音|Sweet sound'], 2, '来自希腊语。|It comes from Greek.'],
      ['它和谁的音高一样？|Which instrument has the same pitch?', ['长号|Trombone', '短笛|Piccolo', '大号|Tuba'], 0, '两者的管长都约2.7米。|Both have about 2.7 m of tubing.']
    ],
    wiki: ['Euphonium', '上低音號'], media: 'euphonium solo',
    voice: { type: 'sustain', brass: true, tilt: 1.3, nh: 24, formants: [[340, 1.4, 2.2], [760, 2.5, 0.7]], roll: 1500, attack: 0.05, release: 0.13, vib: [5.4, 13, 0.25], noise: 0.009, noiseF: 1100, chiff: 0.03, scoop: [45, 0.05] },
    range: [40, 70], key: 10, maxPads: 15, base: 58, adj: { kind: 'length', n: '调音管（管长）|Tuning slide (length)' },
    tune: { n: '《奇异恩典》（传统旋律）|Amazing Grace (traditional tune)', bpm: 84, seq: 'F3 Bb3:2 D4:.5 Bb3:.5 D4:2 C4 Bb3:2 G3 F3:2 F3 Bb3:2 D4:.5 Bb3:.5 D4:2 C4 F4:4 -:1 D4 F4:1.5 D4:.5 F4:.5 D4:.5 Bb3:2 F3 G3:1.5 Bb3:.5 Bb3:.5 G3:.5 F3:2 F3 Bb3:2 D4:.5 Bb3:.5 D4:2 C4 Bb3:4' },
    chain: ['吹气按活塞|Breath & valves', '嘴唇振动|Lip buzz', '锥形管里的空气|Air in a cone', '喇叭口|Bell', '活塞换管长|Valve loops'],
    view: { cam: [0.1, 2.5, 6.1], at: [0.08, 2.0, 0] },
    steps: [
      step('把琴抱在胸前，嘴唇贴号嘴送气，右手三指按在活塞顶上。|Hold it to the chest, blow into the mouthpiece and rest three fingers on top of the valves.', 0),
      step('嘴唇在杯形号嘴里颤动，声音从这里开始。|The lips buzz inside the cup of the mouthpiece; the sound begins here.', 1, eu([1.15, 2.62, 0.45]), [0.5, 0.4, 1.9]),
      step('空气柱在一路变粗的锥形管里振动，所以声音圆润。按活塞时橙红色弯管接入。|The air vibrates in a tube that widens all the way, giving a mellow tone. Pressing a valve adds an orange-red loop.', 2, eu([0.05, 1.55, 0]), [0.2, 0.5, 5.6], true),
      step('声音从朝上的喇叭口出来，暖暖地散开。|The sound leaves through the upward bell and spreads warmly.', 3, eu([-0.4, 2.7, 0]), [0.6, 1.5, 3.3]),
      step('点音符试试：按下活塞，管子变长，音变低。|Try the notes: press a valve, the tube grows longer and the note goes down.', 4)
    ],
    build: function (K, S) {
      var W = K.mat, sv = W.silver({ side: T.DoubleSide }), bar = W.silver(), au = W.gold(), aud = W.gold({ side: T.BackSide });
      K.stage({ paint: '#e9ddd0', floor: '#7f5535', kind: 'rug', rug: '#2f4668', trim: '#d9c592' });
      var g = K.group(EP); g.rotation.set(ER[0], ER[1], ER[2]);
      var fl = flare(0.6, 0.34, 0.82, 0.058);
      /* valves -> small bow -> up the right side -> over -> down -> big bottom bow -> bell */
      var main = bendy([[0.0, 1.2, 0.34], [-0.16, 1.2, 0.34, 0.1], [-0.16, 0.6, 0.3, 0.2], [0.44, 0.6, 0.18, 0.28], [0.44, 2.08, 0.06, 0.24], [0.94, 2.08, 0.0, 0.24], [0.94, 0.0, 0, 0.68], [-0.46, 0.0, 0, 0.68], [-0.46, 3.15, 0]], 0.2);
      horn(K, main, fl, sv, { p: g, flare: 1.5, sides: 44 });
      var end = main.slice(-14);
      horn(K, end, function (u, d) { return fl(u, d) - 0.006; }, aud, { p: g, flare: 1.4, sides: 44 });
      rim(K, [-0.46, 3.15, 0], [0, 1, 0], 0.6, bar, g, fl);
      [[0.94, 1.75, 0.075], [0.94, 0.75, 0.093], [-0.46, 0.75, 0.152], [0.44, 0.92, 0.066]].forEach(function (f, i) { K.cyl(f[2], f[2], 0.1, au, [f[0], f[1], i === 3 ? 0.15 : 0], { p: g, shell: true, seg: 28 }); });
      K.rod([-0.46, 1.95, 0.05], [0.44, 1.95, 0.07], 0.022, bar, { p: g }); K.rod([0.44, 1.6, 0.09], [0.94, 1.6, 0.0], 0.022, bar, { p: g });
      /* three top-action pistons in front; the fourth stands apart on the side */
      var X = [0.0, 0.25, 0.5], zv = 0.4, y0 = 0.86, y1 = 1.7;
      var v = X.map(function (x) { return piston(K, x, y0, y1, zv, 0.1, bar, au, g); });
      v.push(piston(K, 1.14, 0.7, 1.35, 0.22, 0.085, bar, au, g));
      [0.125, 0.375].forEach(function (x) { K.rod([x - 0.05, 1.42, zv], [x + 0.05, 1.42, zv], 0.055, bar, { p: g, shell: true }); K.rod([x - 0.05, 1.1, zv], [x + 0.05, 1.1, zv], 0.055, bar, { p: g, shell: true }); });
      horn(K, bendy([[0.56, 1.1, zv], [0.85, 1.05, 0.36], [1.14, 0.95, 0.25]], 0.1), function () { return 0.046; }, sv, { p: g, sides: 14 });
      var loops = [
        uslide(K, [-0.08, 1.45, zv + 0.02], [-1, 0, 0], [0, -0.26, 0], 0.5, 0.042, bar, g, { sleeve: au }),
        uslide(K, [0.25, 1.3, zv + 0.08], [0, 0, 1], [0, -0.2, 0], 0.22, 0.04, bar, g, { sleeve: au }),
        uslide(K, [0.42, 0.86, zv + 0.1], [0, -1, 0], [0.2, 0, 0], 0.62, 0.042, bar, g, { sleeve: au }),
        uslide(K, [1.1, 0.72, 0.26], [0, -1, 0], [0.2, 0, 0], 0.5, 0.044, bar, g, { sleeve: au })];
      var fg = hand(K, X.map(function (x, i) { return [x, v[i].top, zv]; }), [0.62, 2.22, 0.72], [1.45, 1.75, 1.05], { p: g, r: 0.054, up: [0, 1, 0.15], lift: 0.13 });
      var lh = hand(K, [[1.14, v[3].top, 0.22]], [1.38, 1.58, 0.05], [1.62, 0.9, -0.3], { p: g, r: 0.054, lift: 0.12 });
      var fp = fg.concat(lh).map(function (f) { return K.press(f, { d: -0.13 }); });
      /* mouthpipe */
      var lead = bendy([[0.88, 2.55, 0.42], [0.4, 2.42, 0.34], [-0.28, 2.25, 0.32], [-0.26, 1.6, 0.36], [-0.06, 1.58, 0.4]], 0.16);
      horn(K, lead, function (u) { return 0.032 + 0.012 * u; }, sv, { p: g, sides: 16 });
      cup(K, [1.27, 2.66, 0.49], [-0.4, -0.115, -0.07], 0.86, au, g);
      lips(K, [1.35, 2.685, 0.5], [1.23, 2.65, 0.48], { p: g, s: 1.05 });
      K.air([[1.25, 2.65, 0.48]].concat(lead, [[0.25, 1.42, zv], [0.5, 1.25, zv], [0.25, 1.1, zv]], main), 0.075, { p: g, n: 600, waves: 6, size: 0.16 });
      K.sound([-0.46, 3.15, 0], { p: g, axis: 'y', move: [0, 0.8, 0], r0: 0.4, r1: 1.1, color: '#d9761a' });
      K.hitBox(1.2, 1.2, 1.1, [-0.46, 2.8, 0], { m: 58 }, { p: g });
      [56, 57, 55].forEach(function (m, i) { K.hitBox(0.24, 1.3, 0.3, [X[i], 1.45, zv], { m: m }, { p: g }); });
      K.hitBox(0.3, 1.2, 0.35, [1.14, 1.2, 0.22], { m: 53 }, { p: g });
      K.onHit(function (pad) {
        var d = drop(pad.m, [46, 53, 58, 62, 65, 70]), c = d === 5 ? [3] : d === 6 ? [1, 3] : VALVES[d], t = (pad.dur || 0.9) + 0.1;
        loops.forEach(function (l, i) { var on = c.indexOf(i) >= 0; l.show(on); if (on) { v[i].k.press(t); fp[i].press(t); } else { v[i].k.release(); fp[i].release(); } });
      });
      loops.forEach(function (l) { l.show(false); });
      K.on(function () { loops[0].g.position.x = -(S.adj - 1) * 0.5; loops[2].g.position.y = loops[3].g.position.y = -(S.adj - 1) * 0.5; });
      K.label('号嘴|Mouthpiece', eu([1.2, 2.9, 0.5]));
      K.label('活塞|Valves', eu([0.25, 0.7, 0.55]), { from: 1 });
      K.label('第四活塞|4th valve', eu([1.3, 0.55, 0.3]), { from: 4 });
      K.label('喇叭口|Bell', eu([-0.75, 3.35, 0.3]));
    }
  });

  /* ================= BUGLE ================= */
  var GP = [-0.1, 2.0, 0], GR = [0.05, -0.5, 0.26], bg = pose(GP, GR);
  var BN = [58, 65, 70, 74, 77];
  H.item({
    id: 'bugle', fam: 'brass', region: 'eu', e: '📯', n: '军号|Bugle',
    what: '最简单的铜管乐器：只有一根弯管和喇叭口，没有活塞。军队用它吹起床号、熄灯号。|The simplest brass instrument: a bent tube and a bell, with no valves. Armies use it to signal times such as waking up and lights out.',
    how: '军号的管长不能改变，所以只能吹出“泛音列”里的几个音。嘴唇松，空气柱分成较少的几段，音低；嘴唇绷紧，空气柱分成更多段，音就跳高。所有军号曲都只用这几个音。|The tube length cannot change, so only a few notes of the harmonic series are possible. With loose lips the air column splits into few sections and sounds low; with tight lips it splits into more and jumps higher. Every bugle call is made from these few notes.',
    nums: [['能吹的音|Usable notes', '常用 5 个|about 5'], ['音高范围|Range', '约 B♭3–F5（降B调）|about B♭3–F5 (B♭ bugle)'], ['管长|Tube length', '约 1.4 m|about 1.4 m'], ['活塞|Valves', '没有|none']],
    when: '约1750年代起|from about the 1750s', year: 1758, place: ['德国汉诺威|Hanover, Germany', 52.37, 9.73],
    hist: '军号由猎人用的半月形号角变来。十八世纪中叶，汉诺威等地的轻步兵开始用它传令，因为号声在吵闹的战场上也能传得很远。后来全世界的军队、学校和童子军都用它。|It developed from the crescent-shaped horns of hunters. In the mid-1700s light infantry in Hanover and elsewhere used it to pass on orders, because its call carries over noise. Armies, schools and scouts worldwide later adopted it.',
    famous: ['《熄灯号》（美国，1862年）|Taps (USA, 1862)', '《起床号》|Reveille', '《最后岗位》（英国军号）|The Last Post (British bugle call)'],
    facts: ['所有军号曲只用四五个音，却能让士兵听出几十种不同的命令。|Bugle calls use only four or five notes, yet soldiers could tell dozens of orders apart.', '它和小号的管子差不多长，但管子更粗、更像圆锥，声音更柔和。|Its tube is about as long as a trumpet\'s but wider and more cone-shaped, so it sounds softer.'],
    care: '吹完把水倒出来，用软布擦干。铜会慢慢变暗，可以用铜油轻轻擦亮。号绳别打湿，免得染色。|Tip the water out after playing and dry it with a soft cloth. Copper darkens slowly and can be gently polished. Keep the cord dry so its dye does not stain.',
    quiz: [
      ['军号有几个活塞？|How many valves does a bugle have?', ['三个|Three', '没有|None', '七个|Seven'], 1, '它只靠嘴唇换音。|Only the lips change the note.'],
      ['怎样让军号吹出更高的音？|How do you get a higher note?', ['嘴唇绷紧一点|Tighten the lips', '拉长管子|Lengthen the tube', '捂住喇叭口|Cover the bell'], 0, '空气柱会分成更多小段。|The air column splits into more sections.'],
      ['军号从前主要用来做什么？|What was it mainly used for?', ['给婴儿催眠|Lullabies', '伴奏芭蕾|Ballet music', '传达命令|Giving orders'], 2, '不同的号声代表不同的命令。|Different calls meant different orders.']
    ],
    wiki: ['Bugle', '軍號'], media: 'bugle call',
    voice: { type: 'sustain', brass: true, tilt: 0.95, nh: 24, formants: [[900, 1.4, 2.0], [1900, 3, 0.5]], roll: 3400, bright: 0.05, attack: 0.03, release: 0.1, vib: [5, 4, 0.5], noise: 0.01, noiseF: 2400, chiff: 0.06, scoop: [35, 0.04] },
    base: 70,
    pads: [{ k: 'Bb3', n: 'B♭3', m: 58 }, { k: 'F4', n: 'F4', m: 65 }, { k: 'Bb4', n: 'B♭4', m: 70 }, { k: 'D5', n: 'D5', m: 74 }, { k: 'F5', n: 'F5', m: 77 }],
    adj: { kind: 'length', n: '管长|Tube length' },
    tune: { n: '《熄灯号》（传统军号曲）|Taps (traditional bugle call)', bpm: 72, seq: 'F4:1.5 F4:.5 Bb4:3 -:.5 F4:1.5 Bb4:.5 D5:3 -:.5 F4:.7 Bb4:.7 D5:1.4 F4:.7 Bb4:.7 D5:1.4 F4:.7 Bb4:.7 D5:3 Bb4:1.5 D5:.5 F5:2 D5 Bb4 F4:3 F4:1.5 F4:.5 Bb4:4 -:1' },
    chain: ['吹气|Breath', '嘴唇振动|Lip buzz', '空气柱分段|Harmonics in the tube', '喇叭口|Bell', '嘴唇换音|Lips choose the note'],
    view: { cam: [0.1, 2.45, 5.2], at: [0.02, 1.98, 0] },
    steps: [
      step('一手握住军号，嘴唇贴紧号嘴，用力送气。没有任何按键！|One hand holds the bugle; the lips press on the mouthpiece and blow. There are no keys at all!', 0),
      step('嘴唇在号嘴里颤动：松一点音低，紧一点音高。|The lips buzz in the mouthpiece: looser for low notes, tighter for high ones.', 1, bg([-1.55, 0.3, 0.06]), [0.1, 0.4, 1.8]),
      step('管子长度不变，空气柱却能分成2段、3段、4段……每种分法就是一个音。红点是不动的“节”。|The tube never changes, but the air can split into 2, 3, 4 or more sections, each giving one note. Red dots mark the still points.', 2, bg([0, 0, 0]), [0, 0.35, 4.7], true),
      step('喇叭口把号声送得很远，在吵闹的地方也能听见。|The bell throws the call a long way, even over noise.', 3, bg([1.1, 0.25, 0]), [1.5, 0.5, 3.0]),
      step('点五个音试试，看管里的“节”怎样变多。|Try the five notes and see how the number of still points changes.', 4)
    ],
    build: function (K, S) {
      var W = K.mat, cu = K.m.copper({ side: T.DoubleSide, roughness: 0.22 }), bar = W.brass(), sv = W.silver();
      K.stage({ paint: '#dbe3e8', floor: '#a47a50', kind: 'rug', rug: '#4d5b3a', trim: '#d8c78c' });
      var g = K.group(GP); g.rotation.set(GR[0], GR[1], GR[2]);
      var h = 0.3, fl = function (u, d) { return Math.max(0.045 + 0.05 * u, 0.5 * Math.pow(0.1 / (d + 0.1), 0.62)); };
      var P = bendy([[-1.2, h, 0.09], [0.72, h, 0.09], [0.72, -h, 0.05], [-0.95, -h, -0.02], [-0.95, h, -0.1], [1.4, h, -0.12]], h);
      var hornM = horn(K, P, fl, cu, { p: g, flare: 1.0, sides: 40 });
      rim(K, [1.4, h, -0.12], [1, 0, 0], 0.5, bar, g, fl);
      /* brass garland round the bell edge and ferrules at the joints */
      horn(K, [[1.2, h, -0.12], [1.3, h, -0.12], [1.4, h, -0.12]], function (u, d) { return fl(1, d) + 0.007; }, W.brass({ side: T.DoubleSide }), { p: g, sides: 40, flare: 0.19 });
      K.rod([-1.25, h, 0.09], [-1.02, h, 0.09], 0.06, bar, { p: g, shell: true });
      [[0.35, h, 0.09, 0.062], [0.35, -h, 0.05, 0.075], [-0.6, -h, 0, 0.08], [-0.6, h, -0.1, 0.085]].forEach(function (f) { K.rod([f[0], f[1], f[2]], [f[0] + 0.09, f[1], f[2]], f[3], bar, { p: g, shell: true }); });
      K.rod([0.1, h, 0.09], [0.1, h, -0.1], 0.02, bar, { p: g }); K.rod([-0.3, h, 0.02], [-0.3, -h, 0.02], 0.02, bar, { p: g });
      cup(K, [-1.6, h, 0.09], [1, 0, 0], 0.92, sv, g);
      /* the braided cord wound round the tubes, with two tassels */
      var red = W.felt('#b3232b'), gold = W.felt('#d9a83a');
      [red, gold].forEach(function (m, q) { var c = []; for (var i = 0; i <= 90; i++) { var a = i / 90 * Math.PI * 2 * 7 + q * Math.PI; c.push([-0.02 + i / 90 * 0.62, -h + Math.cos(a) * 0.105, 0.04 + Math.sin(a) * 0.105]); } K.tube(c, 0.022, m, { p: g, seg: 260, sides: 7 }); });
      var tas = [[0.6, 0], [0.05, 1]].map(function (t) {
        var q = K.group([t[0], -h - 0.1, 0.06], { p: g }); q.rotation.z = -GR[2];
        K.tube([[0, 0, 0], [0.03, -0.2, 0.02], [0, -0.42 - t[1] * 0.12, 0]], 0.018, red, { p: q });
        var y = -0.46 - t[1] * 0.12; K.ball(0.06, gold, [0, y, 0], { p: q }); K.torus(0.045, 0.014, red, [0, y - 0.05, 0], { p: q, rx: Math.PI / 2 });
        for (var i = 0; i < 16; i++) { var a = i / 16 * 6.283; K.rod([Math.cos(a) * 0.035, y - 0.04, Math.sin(a) * 0.035], [Math.cos(a) * 0.065, y - 0.33, Math.sin(a) * 0.065], 0.013, i % 2 ? red : gold, { p: q }); }
        return q;
      });
      K.on(function (S) { tas.forEach(function (q, i) { q.rotation.x = Math.sin(S.t * 1.3 + i) * 0.05 + S.amp * 0.05 * Math.sin(S.t * 9); }); });
      hand(K, [[-0.72, -h + 0.1, 0.09], [-0.62, -h + 0.1, 0.09], [-0.52, -h + 0.1, 0.09], [-0.42, -h + 0.1, 0.09]].map(function (t) { return [t[0] + 0.1, t[1], t[2]]; }), [-0.46, -h - 0.16, 0.12], [-0.7, -1.25, 0.35], { p: g, r: 0.05, up: [0, 0.1, 1], lift: 0.12, thumb: [-0.2, -h + 0.07, 0.06] });
      var L = lips(K, [-1.68, h, 0.09], [-1.56, h, 0.09], { p: g });
      /* air column with the harmonic that is sounding */
      var cv = K.curve([[-1.5, h, 0.09]].concat(P)), N = 460, wv = 4, tv = new T.Vector3();
      var air = K.particles(N, '#1c8fe0', 0.15, function (i, v, S) {
        var u = (i + 0.5) / N; u = H.clamp(u - 0.018 * S.amp * Math.sin(Math.PI * wv * u) * Math.cos(S.vib * 0.8) * 4 / wv);
        cv.getPointAt(u, tv); var r = 0.03 + 0.08 * u * u; v.set(tv.x, tv.y + (H.rnd(i) - 0.5) * r * 1.6, tv.z + (H.rnd(i + 9) - 0.5) * r * 1.6);
      }, { o: 0.95, p: g, tex: 'spark' });
      air.material.depthTest = false; air.renderOrder = 7; K.onlyXray(air);
      var nodes = K.onlyXray(K.group(null, { p: g })), nm = new T.MeshBasicMaterial({ color: '#e0302f', transparent: true, depthTest: false }), dots = [];
      for (var i = 0; i < 7; i++) { var b = K.ball(0.062, nm, null, { p: nodes, cast: false }); b.renderOrder = 9; dots.push(b); }
      function place() { dots.forEach(function (d, i) { d.visible = i < wv; if (i < wv) d.position.copy(cv.getPointAt(H.clamp((i + 0.5) / wv * 0.97 + 0.01))); }); }
      place();
      K.onHit(function (pad) { var j = BN.indexOf(pad.m); wv = [2, 3, 4, 5, 6][j < 0 ? 2 : j]; place(); });
      K.on(function () { g.scale.setScalar(0.72 + 0.28 * S.adj); });
      K.sound([1.45, h, -0.12], { p: g, axis: 'x', move: [1.0, 0, 0], r0: 0.32, r1: 1.0 });
      [[1.25, h, 'Bb4', 0.4, 1], [0.8, 0, 'D5', 0.45, 0.6], [0.2, 0, 'F4', 0.7, 0.75], [-0.6, 0, 'Bb3', 0.8, 0.75], [-1.4, h, 'F5', 0.55, 0.4]].forEach(function (b) { K.hitBox(b[3], b[4], 0.5, [b[0], b[1], 0], b[2], { p: g }); });
      K.label('号嘴|Mouthpiece', bg([-1.45, 0.6, 0.1]));
      K.label('号绳|Cord', bg([0.35, -0.75, 0.2]), { to: 1 });
      K.label('喇叭口|Bell', bg([1.3, 0.95, 0]));
      K.label('没有活塞|No valves', bg([-0.1, 0.0, 0.1]), { from: 4 });
      K.label('节（不动的点）|Node (still point)', bg([0.75, 0.0, 0.1]), { xray: true });
    }
  });

  /* ================= ALPHORN ================= */
  function alps() { /* painted mountains, meadow and sky */
    var c = document.createElement('canvas'); c.width = 1024; c.height = 512; var x = c.getContext('2d'), i; x.scale(1, 0.8);
    var s = x.createLinearGradient(0, 0, 0, 460); s.addColorStop(0, '#6fb1e6'); s.addColorStop(1, '#e4f1fa'); x.fillStyle = s; x.fillRect(0, 0, 1024, 640);
    x.fillStyle = 'rgba(255,255,255,.75)';
    [[150, 80, 60], [210, 90, 44], [100, 95, 40], [700, 60, 50], [760, 75, 60], [830, 78, 38]].forEach(function (q) { x.beginPath(); x.ellipse(q[0], q[1], q[2], q[2] * 0.36, 0, 0, 7); x.fill(); });
    function peak(cx, top, w, base, col, shade) {
      x.fillStyle = col; x.beginPath(); x.moveTo(cx - w, base); x.lineTo(cx - w * 0.45, top + (base - top) * 0.42); x.lineTo(cx - w * 0.2, top + (base - top) * 0.22); x.lineTo(cx, top); x.lineTo(cx + w * 0.25, top + (base - top) * 0.28); x.lineTo(cx + w * 0.5, top + (base - top) * 0.44); x.lineTo(cx + w, base); x.fill();
      x.fillStyle = shade; x.beginPath(); x.moveTo(cx, top); x.lineTo(cx + w * 0.25, top + (base - top) * 0.28); x.lineTo(cx + w * 0.5, top + (base - top) * 0.44); x.lineTo(cx + w, base); x.lineTo(cx + w * 0.1, base); x.lineTo(cx + w * 0.12, top + (base - top) * 0.4); x.fill();
      x.fillStyle = '#fbfdff'; x.beginPath(); x.moveTo(cx, top); var h = (base - top);
      [[0.25, 0.28], [0.3, 0.36], [0.17, 0.31], [0.12, 0.42], [0.02, 0.3], [-0.08, 0.4], [-0.16, 0.27], [-0.29, 0.34], [-0.2, 0.22]].forEach(function (q) { x.lineTo(cx + w * q[0], top + h * q[1]); }); x.fill();
    }
    peak(180, 190, 260, 470, '#8fa3b8', '#75899f'); peak(840, 170, 280, 470, '#8b9fb5', '#6f849b'); peak(510, 110, 300, 480, '#7d93ab', '#61778f');
    [['#5d8a55', 400, 34], ['#6f9f58', 440, 26], ['#84b45f', 485, 16]].forEach(function (l, k) { x.fillStyle = l[0]; x.beginPath(); x.moveTo(0, 640); for (i = 0; i <= 1024; i += 16) x.lineTo(i, l[1] + Math.sin(i * 0.008 + k * 2) * l[2]); x.lineTo(1024, 640); x.fill(); });
    for (i = 0; i < 120; i++) { var px = H.rnd(i) * 1024, py = 405 + H.rnd(i + 7) * 45, q = 9 + H.rnd(i + 3) * 9; x.fillStyle = i % 2 ? '#2f5d3c' : '#3c6f45'; x.beginPath(); x.moveTo(px, py - q * 1.9); x.lineTo(px + q * 0.5, py); x.lineTo(px - q * 0.5, py); x.fill(); }
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
  }
  function meadow() {
    var c = document.createElement('canvas'); c.width = c.height = 512; var x = c.getContext('2d'); x.fillStyle = '#7fb257'; x.fillRect(0, 0, 512, 512);
    for (var i = 0; i < 5200; i++) { x.strokeStyle = ['rgba(50,95,35,.5)', 'rgba(160,205,100,.5)', 'rgba(95,145,60,.6)'][i % 3]; var a = H.rnd(i) * 512, b = H.rnd(i + 1) * 512; x.beginPath(); x.moveTo(a, b); x.lineTo(a + H.rnd(i + 2) * 5 - 2.5, b - 7); x.stroke(); }
    for (i = 0; i < 70; i++) { x.fillStyle = ['#fff', '#f6d343', '#e58ac0'][i % 3]; x.beginPath(); x.arc(H.rnd(i + 50) * 512, H.rnd(i + 90) * 512, 2.6, 0, 7); x.fill(); }
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(7, 5); return t;
  }
  var AN = [[3, 49, 'C#3'], [4, 54, 'F#3'], [5, 58, 'A#3'], [6, 61, 'C#4'], [8, 66, 'F#4'], [9, 68, 'G#4'], [10, 70, 'A#4'], [11, 71.51, 'h11'], [12, 73, 'C#5']];
  H.item({
    id: 'alphorn', fam: 'brass', region: 'eu', e: '🏔️', n: '阿尔卑斯长号|Alphorn',
    what: '三米多长的木头号角，放在地上吹，喇叭口向上弯。阿尔卑斯山的牧人用它隔着山谷传信号。|A wooden horn more than three metres long that rests on the ground, its end curving upward. Herders in the Alps used it to signal across valleys.',
    how: '它是木头做的，但发声方法和小号一样：嘴唇在杯形号嘴里颤动，带动管里长长的空气柱。没有孔也没有活塞，只能吹出泛音列里的音，换音全靠嘴唇。低沉的声音能在山谷里传好几公里。|It is made of wood, but it works like a trumpet: lips buzz in a cup mouthpiece and drive a long air column. With no holes or valves it plays only harmonics, chosen by the lips. Its mellow sound can carry for kilometres across a valley.',
    nums: [['长度|Length', '约 3.4 m（升F调）|about 3.4 m (in F-sharp)'], ['音域|Range', '约 C♯3–C♯5，只有泛音|about C♯3–C♯5, harmonics only'], ['材料|Material', '云杉木，外面缠藤条|spruce wood bound with cane'], ['传播距离|Carries', '几公里|several kilometres']],
    when: '十六世纪已有记载|recorded by the 1500s', year: 1550, place: ['瑞士伯尔尼高地|Bernese Oberland, Switzerland', 46.6, 7.9],
    hist: '十六世纪的瑞士学者已经写到这种长木号。牧人用它召唤牛群、向邻村报平安。十九世纪它差点失传，后来随着民俗节日和旅游复兴，成了瑞士的象征。|Swiss scholars described long wooden horns in the 1500s. Herders used them to call cattle and to signal neighbours. The alphorn nearly died out in the 1800s, then revived through folk festivals and tourism to become a symbol of Switzerland.',
    famous: ['《第一交响曲》末乐章的号角主题，据说来自阿尔卑斯长号（勃拉姆斯）|Symphony No. 1, finale: horn theme said to come from an alphorn (Brahms)', '《牧童之歌》（瑞士传统牧牛调）|Ranz des vaches (traditional Swiss herding tunes)', '《阿尔卑斯长号协奏曲》乐章，见《田园交响曲》（利奥波德·莫扎特）|Sinfonia Pastorella for alphorn (Leopold Mozart)'],
    facts: ['第11个泛音夹在两个普通音中间，听起来“怪怪的”，叫作“阿尔卑斯Fa”。|The 11th harmonic falls between two ordinary notes and sounds odd; it is called the "alphorn fa".', '以前的人找长在陡坡上、根部天然弯曲的云杉来做，弯头就不用另外拼。|Makers once chose spruces that grew bent on steep slopes, so the curved end came ready-made.'],
    care: '吹完把几段拆开，倒掉水，用长刷子擦干，放在通风的地方阴干。别晒太阳，也别靠近火炉，木头会裂。|After playing, take the sections apart, empty the water, dry the inside with a long brush and leave it to air. Keep it away from hot sun and stoves, which crack the wood.',
    quiz: [
      ['阿尔卑斯长号是什么做的？|What is an alphorn made of?', ['木头|Wood', '黄铜|Brass', '玻璃|Glass'], 0, '通常是云杉木，外面缠藤条。|Usually spruce, bound with cane.'],
      ['它为什么算“唇振”乐器，和小号同类？|Why is it grouped with the trumpet?', ['它很长|It is long', '它是金色的|It is golden', '靠嘴唇颤动发声|Buzzing lips make the sound'], 2, '看的是怎样发声，不是用什么材料。|Families depend on how sound is made, not on the material.'],
      ['从前牧人用它做什么？|What did herders use it for?', ['赶走蚊子|Chasing mosquitoes', '隔着山谷传信号|Signalling across valleys', '量身高|Measuring height'], 1, '声音能在山谷里传得很远。|Its sound carries far across a valley.']
    ],
    wiki: ['Alphorn', '阿爾卑斯長號'], media: 'alphorn',
    voice: { type: 'sustain', brass: true, tilt: 1.55, nh: 18, formants: [[380, 1.4, 1.8], [800, 2.5, 0.5]], roll: 1200, attack: 0.08, release: 0.2, vib: [4.5, 5, 0.5], noise: 0.014, noiseF: 900, chiff: 0.04, scoop: [50, 0.07],
      mix: [{ v: { type: 'sustain', tilt: 2.2, nh: 6, attack: 0.2, release: 0.3 }, ratio: 1, g: 0.16, at: 0.24 }] },
    base: 66,
    pads: AN.map(function (a) { return { k: a[2], n: a[2] === 'h11' ? '第11泛音|11th' : a[2].replace('#', '♯'), m: a[1] }; }),
    adj: { kind: 'length', n: '管长|Tube length' },
    tune: { n: '原创小段（山谷呼唤）|Short original phrase (valley call)', bpm: 80, seq: 'F#3:2 C#4 F#4:3 -:1 C#4 F#4 A#4:3 G#4 F#4:2 -:1 A#4 C#5:3 A#4 h11 A#4 G#4 F#4:3 -:1 C#4 F#4:2 A#4 G#4 F#4 C#4 F#3:4 -:2' },
    chain: ['站着吹气|Breath', '嘴唇振动|Lip buzz', '三米多的空气柱|3 m air column', '上翘的喇叭口|Upturned bell', '回声传过山谷|Echo'],
    view: { cam: [2.5, 2.35, 5.3], at: [0.0, 1.42, 0.1] },
    steps: [
      { c: '牧人站着，双手扶住号管，嘴唇贴着小木号嘴吹气。|The herder stands, steadies the pipe with both hands and blows into the small wooden mouthpiece.', chain: 0 },
      { c: '嘴唇在号嘴里颤动，和吹小号一样。|The lips buzz in the mouthpiece, just as on a trumpet.', chain: 1, at: [-1.2, 2.6, -0.95], cam: [0.15, 3.0, 0.75] },
      { c: '三米多长的空气柱分成好几段振动。嘴唇越紧，分段越多，音越高。红点是不动的“节”。|The long air column vibrates in several sections. Tighter lips make more sections and a higher note. Red dots mark the still points.', chain: 2, xray: true, cam: [2.0, 2.6, 6.4], at: [0.05, 1.4, 0.1] },
      { c: '声音从向上弯的喇叭口出来，朝山谷传去。|The sound leaves the upturned bell and travels out over the valley.', chain: 3, at: [1.0, 0.75, 1.1], cam: [2.6, 2.1, 4.2] },
      { c: '点不同的泛音试试。第11泛音听起来有点“怪”，那正是阿尔卑斯长号的特色。|Try the harmonics. The 11th sounds a little strange: that is the alphorn\'s special colour.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, wood = W.spruce({ side: T.DoubleSide }), dark = W.rosewood(), cane = W.felt('#8a5a2b');
      var bk = new T.Mesh(new T.PlaneGeometry(17, 10.6), new T.MeshBasicMaterial({ map: alps(), toneMapped: false })); bk.position.set(-2.6, 2.75, -7); bk.rotation.y = 0.36; K.root.add(bk);
      var gr = new T.Mesh(new T.PlaneGeometry(40, 30), new T.MeshStandardMaterial({ map: meadow(), roughness: 1 })); gr.rotation.x = -Math.PI / 2; gr.position.z = 4; gr.receiveShadow = true; K.root.add(gr);
      var g = K.group();
      var A = [-1.28, 2.62, -1.05], dir = new T.Vector3(2.05, -2.32, 1.75);
      function on(u) { return [A[0] + dir.x * u, A[1] + dir.y * u, A[2] + dir.z * u]; }
      var P = [on(0), on(0.2), on(0.4), on(0.6), on(0.8), on(0.9)].concat([[0.8, 0.27, 0.74], [1.03, 0.225, 0.95], [1.22, 0.33, 1.13], [1.35, 0.58, 1.28], [1.42, 0.86, 1.37]]);
      var fl = function (u, d) { return Math.max(0.036 + 0.1 * u, 0.42 * Math.pow(0.16 / (d + 0.16), 0.75)); };
      horn(K, P, fl, wood, { p: g, flare: 0.9, sides: 40, uw: 2, uv: 0.4 });
      var ed = K.curve(P).getTangentAt(1), end = P[P.length - 1];
      rim(K, end, ed.toArray(), 0.42, dark, g, fl);
      /* cane binding and joint sleeves */
      var cv = K.curve(P); cv.arcLengthDivisions = 400; var LL = cv.getLength();
      function ringAt(u, r, w, m) { var q = aim(K.group(cv.getPointAt(u).toArray(), { p: g }), cv.getTangentAt(u).toArray()); K.torus(r, w, m, null, { p: q, rx: Math.PI / 2 }); return q; }
      for (var i = 0; i < 60; i++) { var u = [0.03, 0.2, 0.36, 0.5, 0.65, 0.8][i % 6] + Math.floor(i / 6) * 0.0068; ringAt(u, fl(u, (1 - u) * LL) + 0.002, 0.011, cane); }
      [0.315, 0.615].forEach(function (u) { var q = aim(K.group(cv.getPointAt(u).toArray(), { p: g }), cv.getTangentAt(u).toArray()), r = fl(u, (1 - u) * LL) + 0.022; K.cyl(r, r, 0.17, W.brass(), null, { p: q, seg: 28, shell: true }); });
      /* painted flowers round the bell */
      var pq = aim(K.group(cv.getPointAt(0.965).toArray(), { p: g }), cv.getTangentAt(0.965).toArray()), pr = fl(0.965, 0.035 * LL);
      for (i = 0; i < 9; i++) { var a = i / 9 * 6.283, q = K.group([Math.cos(a) * pr, 0, Math.sin(a) * pr], { p: pq }); q.rotation.y = -a; for (var k = 0; k < 6; k++) K.ball(0.022, K.m.matte(i % 2 ? '#fffdf6' : '#d8404c'), [0.03, Math.cos(k * 1.047) * 0.03, Math.sin(k * 1.047) * 0.03], { p: q, cast: false }); K.ball(0.018, K.m.matte('#f2c230'), [0.044, 0, 0], { p: q, cast: false }); }
      /* little wooden foot under the bend */
      K.box(0.3, 0.1, 0.36, dark, [1.03, 0.05, 0.96], { ry: 0.7 });
      /* mouthpiece, lips, hands */
      var dn = dir.clone().normalize(), b0 = new T.Vector3().fromArray(A);
      cup(K, b0.clone().addScaledVector(dn, -0.36).toArray(), dn.toArray(), 0.72, W.teak(), g);
      lips(K, b0.clone().addScaledVector(dn, -0.44).toArray(), b0.clone().addScaledVector(dn, -0.32).toArray(), { p: g, s: 1.05 });
      var side = new T.Vector3().crossVectors(dn, UP).normalize();
      [[0.13, 1], [0.24, -1]].forEach(function (h) {
        var c = on(h[0]), sx = side.clone().multiplyScalar(h[1]); /* fingers wrap over the pipe, arm goes back to the player */
        var tips = [-1.5, -0.5, 0.5, 1.5].map(function (t) { return [c[0] + dn.x * t * 0.085 - sx.x * 0.03, c[1] + dn.y * t * 0.085 + 0.06, c[2] + dn.z * t * 0.085 - sx.z * 0.03]; });
        hand(K, tips, [c[0] + sx.x * 0.2, c[1] - 0.06, c[2] + sx.z * 0.2], [c[0] + sx.x * 0.5 - 0.7, c[1] - 0.55, c[2] + sx.z * 0.5 - 0.55], { p: g, r: 0.046, up: [0, 1, 0], lift: 0.05 });
      });
      /* standing waves */
      var N = 520, wv = 8, tv = new T.Vector3(), all = K.curve([b0.clone().addScaledVector(dn, -0.3).toArray()].concat(P));
      var air = K.particles(N, '#1c8fe0', 0.15, function (i, v, S) {
        var u = (i + 0.5) / N; u = H.clamp(u - 0.016 * S.amp * Math.sin(Math.PI * wv * u) * Math.cos(S.vib * 0.8) * 5 / wv);
        all.getPointAt(u, tv); var r = 0.03 + 0.13 * u * u; v.set(tv.x + (H.rnd(i + 4) - 0.5) * r * 1.4, tv.y + (H.rnd(i) - 0.5) * r * 1.4, tv.z + (H.rnd(i + 9) - 0.5) * r * 1.4);
      }, { o: 0.95, p: g, tex: 'spark' });
      air.material.depthTest = false; air.renderOrder = 7; K.onlyXray(air);
      var nodes = K.onlyXray(K.group(null, { p: g })), nm = new T.MeshBasicMaterial({ color: '#e0302f', transparent: true, depthTest: false }), dots = [];
      for (i = 0; i < 12; i++) { var b = K.ball(0.055, nm, null, { p: nodes, cast: false }); b.renderOrder = 9; dots.push(b); }
      function place() { dots.forEach(function (d, i) { d.visible = i < wv; if (i < wv) d.position.copy(all.getPointAt(H.clamp((i + 0.5) / wv * 0.98))); }); }
      place();
      K.onHit(function (pad) { AN.forEach(function (a) { if (a[1] === pad.m) wv = a[0]; }); place(); });
      K.on(function () { g.scale.setScalar(0.75 + 0.25 * S.adj); });
      K.sound(end, { p: g, axis: 'y', move: [0.5, 0.9, 0.5], r0: 0.3, r1: 1.0 });
      /* tap along the horn: lower notes near the mouth, higher towards the bell */
      AN.forEach(function (a, i) { var p = i < 7 ? on(0.06 + i * 0.125) : i === 7 ? [1.0, 0.28, 0.95] : [1.35, 0.7, 1.3]; K.hitBox(0.36, 0.4, 0.36, p, a[2], { p: g }); });
      K.label('木号嘴|Wooden mouthpiece', [-1.55, 2.95, -1.2]);
      K.label('藤条缠绕|Cane binding', on(0.42), { to: 1 });
      K.label('号脚|Foot', [1.05, 0.05, 1.2], { to: 0 });
      K.label('喇叭口|Bell', [1.5, 1.15, 1.45]);
      K.label('节（不动的点）|Node (still point)', on(0.5), { xray: true });
    }
  });
})();
