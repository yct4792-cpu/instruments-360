/* Woodwinds 3, the reeds: clarinet, oboe, bassoon, saxophone, bagpipes, harmonica, duduk, didgeridoo.
   Uses H.windKit from i-c1.js and the keywork helpers added in i-c2.js (load both first). */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360, P = H.windKit;

  /* ---------- helpers for reeds and keyed reed instruments ---------- */
  /* a body lofted through cross sections along x: {x, w: half width, t: top, b: bottom, e: how round the bottom is (1 round, 0.3 flat)} */
  P.loft = function (K, g, secs, mat, o) {
    o = o || {};
    var M = 32, pos = [], uv = [], idx = [], i, j, lines = [];
    secs.forEach(function (s, i) {
      var row = [];
      for (j = 0; j <= M; j++) {
        var a = j / M * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), e = c < 0 ? (s.e || 1) : (s.et || 1);
        var y = c >= 0 ? s.t * Math.pow(c, e) : -s.b * Math.pow(-c, e);
        pos.push(s.x, (s.y || 0) + y, sn * s.w); uv.push(j / M * 1.5, s.x * 0.6); row.push(new T.Vector3(s.x, (s.y || 0) + y, sn * s.w));
      }
      lines.push(row);
    });
    for (i = 0; i < secs.length - 1; i++) for (j = 0; j < M; j++) { var k = i * (M + 1) + j; idx.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); }
    [0, secs.length - 1].forEach(function (q) { var b = q * (M + 1), n = pos.length / 3, s = secs[q]; pos.push(s.x, (s.y || 0) + (s.t - s.b) / 2, 0); uv.push(0, 0); for (j = 0; j < M; j++) { if (q) idx.push(n, b + j, b + j + 1); else idx.push(n, b + j + 1, b + j); } });
    var ge = new T.BufferGeometry(); ge.setIndex(idx); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.computeVertexNormals();
    var mm = mat.clone(); mm.side = T.DoubleSide;
    var m = K.mesh(ge, mm, null, { p: g, shell: o.shell !== false });
    if (o.shell !== false) {
      var G = K.group(null, { p: g }), lm = new T.LineBasicMaterial({ color: '#1765b5', transparent: true, opacity: 0.55, toneMapped: false });
      lines.forEach(function (r) { G.add(new T.Line(new T.BufferGeometry().setFromPoints(r), lm.clone())); });
      for (j = 0; j < M; j += 4) G.add(new T.Line(new T.BufferGeometry().setFromPoints(lines.map(function (r) { return r[j]; })), lm.clone()));
      K.onlyXray(G);
    }
    return m;
  };
  /* one cane blade (clarinet, sax): flat face towards +y, thin rounded tip at x = 0, thick bark end at x = len. It flaps while it sounds */
  P.cane = function (K, g, at, len, w, th, o) {
    o = o || {};
    var G = K.group(at, { p: g }), A = 26, B = 14, pos = [], uv = [], col = [], idx = [], i, j, f, n = (A + 1) * (B + 1);
    for (f = 0; f < 2; f++) for (i = 0; i <= A; i++) for (j = 0; j <= B; j++) {
      var u = i / A, q = j / B * 2 - 1, hw = w * (1 - 0.1 * u), tip = 0.16 * w * q * q / len * 2, x = (u + tip * (1 - u)) * len;
      var t = u < 0.55 ? th * (0.05 + 0.75 * Math.pow(u / 0.55, 1.4)) : th; t *= Math.sqrt(Math.max(0.05, 1 - q * q * 0.8));
      pos.push(x, f ? -t : 0, q * hw); uv.push(q * 0.25, u);
      var bark = f && u > 0.55 ? 0.82 : 1.08; col.push(bark, bark, bark * 0.95);
    }
    for (f = 0; f < 2; f++) for (i = 0; i < A; i++) for (j = 0; j < B; j++) { var k = f * n + i * (B + 1) + j; idx.push(k, k + 1, k + B + 1, k + 1, k + B + 2, k + B + 1); }
    for (i = 0; i < A; i++) [0, B].forEach(function (j) { var a = i * (B + 1) + j, b = a + B + 1; idx.push(a, b, a + n, b, b + n, a + n); });
    for (j = 0; j < B; j++) [0, A].forEach(function (i) { var a = i * (B + 1) + j; idx.push(a, a + 1, a + n, a + 1, a + 1 + n, a + n); });
    var ge = new T.BufferGeometry(); ge.setIndex(idx); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.setAttribute('color', new T.Float32BufferAttribute(col, 3)); ge.computeVertexNormals();
    K.mesh(ge, K.mat.bamboo('#e0bd74', { side: T.DoubleSide, vertexColors: true }), null, { p: G });
    var base = pos.slice(), pa = ge.attributes.position, amp = o.amp || 0.035;
    K.on(function (S) {
      var c = S.amp * Math.sin(S.vib) * amp;
      for (var i = 0; i < pa.count; i++) { var u = base[i * 3] / len, v = Math.max(0, 1 - u * 1.8); pa.array[i * 3 + 1] = base[i * 3 + 1] + c * v * v; }
      pa.needsUpdate = true;
    });
    return G;
  };
  /* mouthpiece with a sloping beak above and a flat table below, reed and metal clamp (ligature). Tip at x = 0, shank ends at x = L */
  P.beak = function (K, g, L, R, mat, o) {
    o = o || {}; var k = R / 0.1, b = 0.055 * k;
    P.loft(K, g, [{ x: 0, w: 0.068 * k, t: -0.018 * k, b: 0.03 * k, e: 0.35 }, { x: 0.02, w: 0.074 * k, t: -0.002 * k, b: 0.036 * k, e: 0.35 }, { x: 0.13 * k, w: 0.085 * k, t: 0.05 * k, b: 0.05 * k, e: 0.35, et: 0.8 }, { x: 0.27 * k, w: 0.096 * k, t: 0.094 * k, b: b, e: 0.4 }, { x: L * 0.72, w: 0.1 * k, t: 0.1 * k, b: b + 0.012 * k, e: 0.5 }, { x: L * 0.86, w: 0.104 * k, t: 0.104 * k, b: 0.104 * k }, { x: L, w: 0.104 * k, t: 0.104 * k, b: 0.104 * k }], mat);
    P.cane(K, g, [0, -b - 0.004, 0], L * 0.84, 0.066 * k, 0.034 * k, { amp: 0.032 * k });
    var lig = o.lig || K.mat.silver(), x0 = L * 0.46, x1 = L * 0.74, n = 5;
    for (var i = 0; i < n; i++) { var x = x0 + (x1 - x0) * i / (n - 1), t = K.torus(0.106 * k, (i % 4 ? 0.007 : 0.011) * k, lig, [x, -0.004 * k, 0], { p: g, ry: Math.PI / 2 }); t.scale.y = 0.99; }
    [-0.6, 0, 0.6, Math.PI - 0.5, Math.PI + 0.5].forEach(function (a) { K.rod(P.polar(x0, a, 0.108 * k), P.polar(x1, a, 0.108 * k), 0.009 * k, lig, { p: g }); });
    [x0 + 0.03, x1 - 0.03].forEach(function (x) { K.rod([x, -0.115 * k, -0.05 * k], [x, -0.115 * k, 0.13 * k], 0.011 * k, lig, { p: g }); K.cyl(0.026 * k, 0.026 * k, 0.03 * k, lig, [x, -0.115 * k, 0.14 * k], { p: g, rx: Math.PI / 2, seg: 12 }); });
  };
  /* a ring key round an open finger hole */
  P.ringKey = function (K, g, x, th, R, r, mat) {
    var G = K.group(P.polar(x, th, R + 0.012), { p: g, rx: th }); K.torus(r, r * 0.17, mat, [0, 0, 0], { p: G, rx: Math.PI / 2 });
    K.rod([0, 0, -r], [0, -0.01, -r - 0.07], r * 0.15, mat, { p: G }); return G;
  };
  /* a rounded metal band on a turned body */
  P.band = function (K, g, x, w, R, mat) { return P.turned(K, g, [[R - 0.015, x - w / 2], [R, x - w * 0.42], [R + 0.008, x], [R, x + w * 0.42], [R - 0.015, x + w / 2]], mat, { line: false }); };
  /* conical tubes jump an octave: from `second` up, fingerings repeat starting `first` semitones above the lowest note */
  P.fold = function (c, closed, first, second, span) {
    var set = c.set;
    c.set = function (m) { if (m >= second) { var d = m - second; m = closed + span * (1 + Math.floor(d / 12)) + first + d % 12; } set(m); };
    return c;
  };
  /* sound rings that sit at the first open hole */
  P.leave = function (K, g, c, x0, x1, y, o) {
    var out = K.group([x1, 0, 0], { p: g }); K.sound([0, y, 0], Object.assign({ p: out, axis: 'y', move: [0, 0.8, 0], r0: 0.08, r1: 0.55 }, o || {}));
    K.on(function () { out.position.x = x0 + c.len() * (x1 - x0); out.visible = c.len() < 0.97; });
  };

  /* ================= clarinet ================= */
  var FCL = [[0.42, 3.86, -0.35], [-0.2, -1, 0.3], [-0.45, 0.25, 0.85]];
  var clx = [0.98, 1.12, 1.28, 1.48, 1.68, 2.2, 2.4, 2.6, 2.86, 3.04];
  H.item({
    id: 'clarinet', fam: 'wind', region: 'eu', e: '🎶', n: '单簧管（黑管）|Clarinet',
    what: '黑色木管上夹着一片芦竹簧片的吹管乐器。低音浓厚温暖，高音明亮，能轻得像耳语，也能大声欢笑。|A black wooden tube with a single cane reed clamped to its mouthpiece. Its low notes are dark and warm, its high notes bright, and it can whisper or laugh out loud.',
    how: '吹气时，薄薄的簧片对着笛头一开一合，把气流切成一股一股。管子是直筒形，吹口那头像是封住的，所以空气柱的波长是管长的四倍，音比同样长的长笛低差不多一个八度。这种管子主要发出第 1、3、5 个泛音，声音因此有点“空”。用力改变时会跳高十二度，不是八度。|The thin reed flaps open and shut against the mouthpiece and chops the breath into puffs. The bore is a straight cylinder and acts as if closed at the mouth end, so the sound wave is four times as long as the tube: about an octave lower than a flute of the same length. Such a pipe favours harmonics 1, 3 and 5, which gives the hollow low tone, and it jumps up a twelfth instead of an octave.',
    nums: [['音域|Range', '约 D3–B♭6（降 B 调）|about D3–B♭6 (B♭ clarinet)'], ['长度|Length', '约 66 cm|about 66 cm'], ['簧片|Reed', '1 片芦竹|1 blade of cane'], ['跳音|Register jump', '十二度|a twelfth']],
    when: '约 1700 年|about 1700', year: 1700, place: ['纽伦堡, 德国|Nuremberg, Germany', 49.45, 11.08],
    hist: '德国纽伦堡的乐器匠约翰·克里斯托夫·丹纳在十八世纪初改进了一种叫“沙吕莫”的小簧管，加上按键，吹出了高音区，单簧管就诞生了。莫扎特很喜欢它，为朋友施塔德勒写了协奏曲。十九世纪又装上圆环按键，后来成为军乐和爵士乐的主角。|Early in the 18th century the Nuremberg maker Johann Christoph Denner improved a small reed pipe called the chalumeau, adding keys that opened up the high notes. Mozart loved the new clarinet and wrote a concerto for his friend Stadler. Ring keys followed in the 19th century, and later it starred in wind bands and early jazz.',
    famous: ['《A 大调单簧管协奏曲》K.622（莫扎特）|Clarinet Concerto in A, K. 622 (Mozart)', '《蓝色狂想曲》开头的滑音（格什温）|The opening slide of Rhapsody in Blue (Gershwin)', '《彼得与狼》里的猫（普罗科菲耶夫）|The cat in Peter and the Wolf (Prokofiev)'],
    facts: ['簧片湿了才好吹，所以演奏者上场前常把它含在嘴里。|A reed must be damp to play well, so players often hold it in the mouth before starting.', '单簧管是个大家庭，从小小的降 E 调到比人还高的倍低音单簧管。|It is a big family, from the little E-flat clarinet to contrabass ones taller than a person.'],
    care: '吹完拆开，用吸水布从管里拉过擦干；簧片取下，平放进簧片盒。接头的软木涂一点软木膏。|After playing, take it apart and pull a cloth through to dry it. Take the reed off and store it flat in a case. Put a little cork grease on the joints.',
    quiz: [
      ['单簧管有几片簧片？|How many reeds does a clarinet have?', ['一片|One', '两片|Two', '没有|None'], 0, '名字里的“单簧”就是一片簧片。|One reed, clamped to the mouthpiece.'],
      ['管子里面是什么形状？|What shape is the inside of the tube?', ['圆球形|A ball', '直筒形|A straight cylinder', '方形|A square'], 1, '直筒加上封住的一头，让它声音特别低。|A cylinder closed at one end sounds unusually low for its length.'],
      ['单簧管用力改变吹法时，会跳高多少？|How far does it jump to its next register?', ['一个音|One note', '八度|An octave', '十二度|A twelfth'], 2, '它主要有第 1、3、5 泛音，所以先跳到第 3 泛音。|It favours odd harmonics, so the next one up is the third.']
    ],
    wiki: ['Clarinet', '单簧管'], media: 'clarinet instrument',
    voice: { type: 'sustain', h: [1, 0.03, 0.62, 0.05, 0.36, 0.08, 0.2, 0.09, 0.11, 0.07, 0.06, 0.04, 0.03], roll: 4800, formants: [[1500, 2, 0.4]], vib: [4.5, 3, 0.4], attack: 0.045, release: 0.09, noise: 0.01, noiseF: 3800, chiff: 0.03 },
    range: [50, 91], key: 10, maxPads: 15, base: 58, padFrom: 50,
    adj: { kind: 'length', n: '管长|Tube length' },
    tune: { n: '《圣徒进行曲》（传统）|When the Saints Go Marching In (traditional)', bpm: 168, seq: 'Bb3 D4 Eb4 F4:5 Bb3 D4 Eb4 F4:5 Bb3 D4 Eb4 F4:2 D4:2 Bb3:2 D4:2 C4:5 D4 D4 C4 Bb3:3 Bb3 D4:2 F4 F4 Eb4:5 D4 Eb4 F4:2 D4:2 Bb3:2 C4:2 Bb3:4' },
    chain: ['吹气按孔|Blow & finger', '单簧片|Single reed', '直筒空气柱|Air column', '声音传出|Sound', '变音高|Change pitch'],
    view: { cam: [0.7, 2.7, 5.7], at: [0.0, 2.05, 0.1] },
    steps: [
      { c: '上牙顶着黑色笛头，下唇垫着簧片，吹气；左手在上、右手在下按孔和按键。|The top teeth rest on the black mouthpiece, the lower lip cushions the reed, and the player blows. Left hand on top, right hand below.', chain: 0 },
      P.step('近看笛头：背面夹着一片芦竹簧片。它的薄尖端快速开合，把气流切碎。（嘴唇藏起来了，方便你看。）|A close look at the mouthpiece: a cane reed is clamped to its back. The thin tip flaps open and shut and chops up the breath. (The lips are hidden so you can see.)', 1, FCL, [0.24, 0, 0], [1.08, -0.08, -0.1]),
      { c: '透视看：管子里面是直筒。橙色的驻波在吹口那头最强，到第一个开孔变成零。|Inside, the bore is a straight tube. The orange standing wave is strongest at the mouth end and drops to zero at the first open hole.', chain: 2, xray: true, cam: [0.8, 2.75, 5.2], at: [0.0, 2.05, 0.1] },
      P.step('多数音从打开的音孔传出去，只有最低的音才主要从喇叭口出来。|Most notes leave through the open holes. Only the very lowest come mainly from the bell.', 3, FCL, [2.95, 0, 0], [-0.6, 0.75, 3.0]),
      { c: '点音符试试：最低的音要按住全部的孔，连小指的键也要按。|Try the notes: the lowest one needs every hole covered, even the little-finger keys.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, bk = W.ebony(), sil = W.silver(), key = W.silver({ color: '#f1f3f6', roughness: 0.13 });
      K.stage({ paint: '#dce5ea', floor: '#a9764a', kind: 'rug', rug: '#2f5d73', trim: '#e9cf95' });
      var G = P.frame(K, FCL[0], FCL[1], FCL[2]); P.stretch(K, G, false, 0.45);
      P.beak(K, G, 0.52, 0.096, K.m.gloss('#17161a'), { lig: sil });
      var body = [[0.09, 0.5], [0.132, 0.505], [0.14, 0.54], [0.127, 0.64], [0.14, 0.77], [0.132, 0.8], [0.115, 0.805], [0.124, 0.83], [0.121, 0.9], [0.121, 1.95], [0.134, 1.99], [0.118, 2.005], [0.134, 2.02], [0.136, 2.07], [0.122, 2.12], [0.126, 2.95], [0.142, 3.12], [0.146, 3.15]];
      P.turned(K, G, body, bk, { shell: true, rings: 12 });
      var bell = [[0.15, 3.15], [0.168, 3.17], [0.166, 3.24], [0.155, 3.3], [0.165, 3.4], [0.2, 3.52], [0.255, 3.64], [0.305, 3.72], [0.318, 3.745], [0.31, 3.76], [0.285, 3.75], [0.2, 3.6], [0.12, 3.4]];
      P.turned(K, G, bell, bk, { shell: true, seg: 56 });
      [[0.525, 0.14], [0.785, 0.137], [1.98, 0.134], [2.04, 0.137], [3.135, 0.147], [3.2, 0.171], [3.735, 0.32]].forEach(function (q) { P.band(K, G, q[0], 0.035, q[1], sil); });
      var Rf = function (x) { return P.rad(body, x); };
      /* open finger holes with ring keys, thumb hole behind */
      [1.28, 1.48, 1.68, 2.2, 2.4, 2.6].forEach(function (x, i) { var r = Rf(x); P.hole(K, G, x, 0, r, 0.04, { rim: '#3b332e' }); K.cyl(0.054, 0.058, 0.03, bk, [x, r + 0.002, 0], { p: G, open: true, seg: 24 }); if (i !== 2) P.ringKey(K, G, x, 0, r + 0.008, 0.063, key); });
      P.hole(K, G, 1.12, Math.PI, 0.121, 0.045, { rim: '#3b332e' }); P.ringKey(K, G, 1.12, Math.PI, 0.125, 0.062, key);
      /* padded keys */
      var cups = [], c1 = function (x, th, r, o) { var q = P.cup(K, G, x, th, Rf(x), r, key, Object.assign({ arm: -0.1, lift: 0.045 }, o || {})); cups.push(q); return q; };
      c1(0.98, 0.25, 0.045); c1(1.38, 0.95, 0.04).keep = 1; c1(1.58, 0.9, 0.036).keep = 1; c1(1.82, 0.35, 0.05).keep = 1; c1(1.92, -0.7, 0.045).keep = 1; c1(2.3, -0.85, 0.045).keep = 1; c1(2.5, 0.8, 0.045).keep = 1; c1(2.72, -0.5, 0.05).keep = 1;
      c1(2.86, 0.1, 0.075); c1(3.04, 0.1, 0.082);
      P.cup(K, G, 0.92, Math.PI, 0.121, 0.04, key, { arm: 0.1 }); K.rod([0.96, -0.17, 0], [1.2, -0.165, 0], 0.013, key, { p: G });
      [1.05, 1.13, 1.21].forEach(function (x, i) { P.lever(K, G, x, 0.55 - i * 0.12, 0.121, 0.13, 0.045, key, { h: 0.055 }); });
      P.rodline(K, G, 1.2, 1.95, -1.0, Rf, key, { posts: 4 }); P.rodline(K, G, 2.14, 3.06, -1.0, Rf, key, { posts: 5 }); P.rodline(K, G, 2.3, 2.95, 1.15, Rf, key, { posts: 3 });
      /* right-hand side trill levers and little-finger touch pieces */
      [0, 1, 2].forEach(function (i) { K.rod(P.polar(1.35 + i * 0.1, 1.5 + i * 0.13, 0.155), P.polar(1.86, 1.5 + i * 0.13, 0.155), 0.012, key, { p: G }); P.lever(K, G, 1.9, 1.5 + i * 0.13, 0.121, 0.13, 0.05, key, { h: 0.045 }); });
      [[2.68, 0.75], [2.74, 1.1], [2.79, 0.7], [2.82, 1.05]].forEach(function (q) { P.lever(K, G, q[0], q[1], 0.124, 0.1, 0.06, key, { h: 0.06 }); });
      [[1.9, -1.25], [1.98, -1.55]].forEach(function (q) { P.lever(K, G, q[0], q[1], 0.128, 0.16, 0.055, key, { h: 0.06 }); });
      K.box(0.08, 0.05, 0.12, key, [2.32, -0.15, 0], { p: G });
      var A = function (x) { return [x, Rf(x) + 0.035, 0]; };
      var up = P.hand(K, G, [1.28, 1.48, 1.68].map(A), [0, 1, 0], [0, -0.2, -1], { s: 1.02, cuff: '#22324f', arm: [0.5, -0.25, -1], thumb: [1.12, -0.15, 0] });
      var lo = P.hand(K, G, [2.2, 2.4, 2.6].map(A).concat([[2.76, 0.14, 0.11]]), [0, 1, 0], [0, -0.2, 1], { s: 1.02, cuff: '#22324f', arm: [0.3, -0.3, 1], thumb: [2.3, -0.17, 0] });
      var mo = P.mouth(K, G, [0.1, 0, 0], [0.4, 0, 0], 1.35, 1);
      var c = P.control(K, S, { closed: 50, span: 19, steps: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 17], N: 10, x: clx, start: 0, end: 3.74, hands: [[up, 2, 3], [lo, 5, 4]], g: G, y: 0.14, also: P.follow(cups, clx) });
      P.air(K, G, [[0.05, 0, 0], [3.72, 0, 0]], function (u) { return u < 0.88 ? 0.07 : 0.07 + (u - 0.88) * 1.4; }, { mode: 'closed', len: c.len, waves: c.waves, wa: 0.34, size: 0.13 });
      P.leave(K, G, c, 0, 3.74, 0.16);
      K.sound([3.75, 0, 0], { p: G, axis: 'x', move: [0.5, 0, 0], r0: 0.22, r1: 0.8, n: 3 });
      K.hitBox(0.6, 0.6, 0.6, [3.5, 0, 0], { m: 50 }, { p: G }); K.hitBox(0.5, 0.3, 0.3, [0.25, 0, 0], { m: 67 }, { p: G });
      K.on(function (S) { mo.scale.setScalar(1.35 * (1 + 0.04 * S.amp)); });
      P.tag(K, G, '簧片|Reed', [0.12, -0.12, 0.05], { to: 2 });
      P.tag(K, G, '笛头|Mouthpiece', [0.36, 0.16, 0.05]);
      P.tag(K, G, '圆环按键|Ring keys', [1.48, 0.28, 0.05]);
      P.tag(K, G, '小指按键|Little-finger keys', [2.8, 0.22, 0.2]);
      P.tag(K, G, '喇叭口|Bell', [3.62, 0.3, 0.1]);
    }
  });

  /* ================= oboe ================= */
  var FOB = [[0.46, 3.84, -0.35], [-0.23, -1, 0.3], [-0.2, 0.3, 0.95]];
  var obx = [1.02, 1.24, 1.46, 1.92, 2.14, 2.36, 2.62, 2.82, 3.02];
  H.item({
    id: 'oboe', fam: 'wind', region: 'eu', e: '🎼', n: '双簧管|Oboe',
    what: '用两片薄芦竹夹在一起发声的细长黑木管。声音清亮又带点哀愁，乐队开场前就是由它吹 A 给大家对音。|A slim black pipe sounded by two thin blades of cane tied face to face. Its clear, slightly wistful voice gives the A that the whole orchestra tunes to.',
    how: '两片簧片之间只有一条细缝，吹气时互相拍打，每秒几百次，把气流切成很窄的小股。管子从上到下慢慢变宽，是圆锥形，所有泛音都有，而且第 2 到第 5 个很强，所以声音穿透力强。缝太小，气用不完，演奏者要先呼出旧气，再吸新气。|The two blades leave only a narrow slit. Blowing makes them beat together hundreds of times a second and cuts the breath into very short puffs. The bore widens slowly as a cone, so every harmonic is present and numbers 2 to 5 are strong: that is why its tone carries. The slit lets out so little air that players must breathe out stale air before breathing in.',
    nums: [['音域|Range', 'B♭3–A6|B♭3–A6'], ['长度|Length', '约 65 cm|about 65 cm'], ['簧片|Reed', '2 片，缝宽不到 1 mm|2 blades, under 1 mm apart'], ['对音|Tuning note', 'A4，约 440 Hz|A4, about 440 Hz']],
    when: '约 1650–1670 年|about 1650–1670', year: 1660, place: ['凡尔赛, 法国|Versailles, France', 48.8, 2.13],
    hist: '它的前身是户外用的响亮双簧乐器“肖姆”。十七世纪中叶，法国宫廷的乐师和工匠（常提到霍特泰尔家族）把它改得更柔和、分成三节，走进室内。十九世纪法国人又加上精细的按键系统，成为今天的样子。|Its ancestor is the loud outdoor shawm. In the mid-17th century players and makers at the French court, the Hotteterre family among them, made it gentler and built it in three joints for indoor music. French makers of the 19th century added the fine keywork used today.',
    famous: ['《天鹅湖》主题（柴可夫斯基）|Swan Lake theme (Tchaikovsky)', '《C 大调双簧管协奏曲》（莫扎特）|Oboe Concerto in C major (Mozart)', '《D 小调双簧管协奏曲》（马尔切洛）|Oboe Concerto in D minor (Alessandro Marcello)'],
    facts: ['很多演奏者自己削簧片，一片只能用几个星期甚至几天。|Many oboists carve their own reeds, and one may last only weeks or even days.', '在《彼得与狼》里，双簧管扮演鸭子。|In Peter and the Wolf the oboe plays the duck.'],
    care: '簧片吹前先泡水，用完晾干放盒里。管子吹完用细布或羽毛擦干，木头怕忽冷忽热而开裂。|Soak the reed before playing and let it dry in its case afterwards. Swab the bore, and avoid sudden heat or cold, which can crack the wood.',
    quiz: [
      ['双簧管的簧片是怎样的？|What is an oboe reed like?', ['两片绑在一起|Two blades tied together', '一片金属|One metal strip', '没有簧片|There is none'], 0, '两片芦竹互相拍打。|Two blades of cane beat against each other.'],
      ['乐队对音时，双簧管吹哪个音？|Which note does the oboe give for tuning?', ['C', 'A', 'F'], 1, '它的 A 又稳又清楚。|Its A is steady and easy to hear.'],
      ['双簧管里面的管道是？|What is the inside of an oboe like?', ['一样粗|The same width all along', '越往下越细|Narrower lower down', '越往下越宽|Wider lower down'], 2, '圆锥形让泛音齐全，跳高时跳八度。|The cone gives all the harmonics and an octave jump.']
    ],
    wiki: ['Oboe', '双簧管'], media: 'oboe instrument',
    voice: { type: 'sustain', h: [0.55, 0.8, 0.95, 1, 0.62, 0.36, 0.26, 0.2, 0.15, 0.12, 0.09, 0.07, 0.05], formants: [[1100, 3, 1.3], [2900, 3, 1.3]], roll: 6500, vib: [5.4, 15, 0.2], attack: 0.035, release: 0.08, noise: 0.007, noiseF: 4500, chiff: 0.03 },
    range: [58, 91], key: 2, maxPads: 15, base: 69, padFrom: 62,
    adj: { kind: 'length', n: '管长|Tube length' },
    tune: { n: '《天鹅湖》主题（柴可夫斯基）|Swan Lake theme (Tchaikovsky)', bpm: 84, seq: 'F#5:2 B4:.5 C#5:.5 D5:.5 E5:.5 F#5:1.5 D5:.5 F#5:1.5 D5:.5 F#5:1.5 B4:.5 D5:.5 B4:.5 G4:.5 D5:.5 B4:2' },
    chain: ['吹气按键|Blow & press keys', '两片簧拍打|Double reed', '锥形空气柱|Air column', '声音传出|Sound', '变音高|Change pitch'],
    view: { cam: [0.6, 2.7, 5.6], at: [0.02, 2.05, 0.1] },
    steps: [
      { c: '两唇向里包住牙齿，轻轻夹住簧片尖，吹出又细又稳的气；手指按下带小孔的银键。|The lips fold over the teeth and hold just the tip of the reed, sending a thin, steady stream of air. The fingers press silver keys with tiny holes.', chain: 0 },
      P.step('近看簧片：两片薄芦竹用线绑在小铜管上，尖端一开一合，把气切成一小股一小股。|A close look at the reed: two thin cane blades are bound with thread to a small metal tube. Their tips open and shut, cutting the air into short puffs.', 1, FOB, [0.2, 0, 0], [0.42, 0.34, 0.85]),
      { c: '透视看：里面是细长的圆锥，越往下越宽。空气柱从簧片一直振动到第一个开孔。|Inside is a long, slender cone that widens downwards. The air vibrates from the reed to the first open hole.', chain: 2, xray: true, cam: [1.0, 2.75, 5.1], at: [0.02, 2.05, 0.1] },
      P.step('声音从打开的音孔传出去。看这些杠杆：一根手指可以同时管两三个孔。|Sound leaves at the open tone holes. Look at the levers: one finger can work two or three holes at once.', 3, FOB, [2.3, 0, 0], [-0.4, 0.6, 2.7]),
      { c: '点音符试试，找一找乐队对音用的 A4。|Try the notes, and find A4, the one the orchestra tunes to.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, bk = W.ebony(), sil = W.silver(), key = W.silver({ color: '#f1f3f6', roughness: 0.13 });
      K.stage({ paint: '#ece4d8', floor: '#9b6b45', kind: 'rug', rug: '#6a2f4a', trim: '#e8c98c' });
      var G = P.frame(K, FOB[0], FOB[1], FOB[2]); P.stretch(K, G, false, 0.45);
      /* reed: blades, thread winding, staple with cork */
      P.reed(K, G, [0, 0, 0], 0.24, 0.052, 0.026, { gap: 0.016 });
      P.bind(K, G, 0.33, 0.2, 0.03, W.felt('#b32a3a'), { shell: false });
      P.turned(K, G, [[0.034, 0.42], [0.044, 0.43], [0.048, 0.58]], K.m.matte('#c99a63'));
      /* top joint with its turned finial, bottom joint, bell with a soft bulge */
      var body = [[0.05, 0.53], [0.085, 0.535], [0.105, 0.55], [0.112, 0.58], [0.098, 0.62], [0.078, 0.66], [0.075, 0.72], [0.09, 0.76], [0.088, 0.8], [0.094, 1.2], [0.1, 1.62], [0.118, 1.68], [0.12, 1.75], [0.104, 1.755], [0.12, 1.76], [0.122, 1.82], [0.106, 1.87], [0.112, 2.3], [0.12, 2.88], [0.136, 2.93], [0.138, 2.99]];
      P.turned(K, G, body, bk, { shell: true, rings: 14 });
      var bell = [[0.12, 2.99], [0.14, 3.0], [0.142, 3.05], [0.13, 3.12], [0.138, 3.22], [0.17, 3.36], [0.198, 3.47], [0.205, 3.54], [0.196, 3.6], [0.186, 3.64], [0.196, 3.67], [0.2, 3.7], [0.185, 3.71], [0.15, 3.69], [0.12, 3.5], [0.09, 3.2]];
      P.turned(K, G, bell, bk, { shell: true, seg: 48 });
      [[0.545, 0.1], [1.72, 0.122], [1.79, 0.124], [2.96, 0.14], [3.03, 0.144], [3.69, 0.202]].forEach(function (q) { P.band(K, G, q[0], 0.03, q[1], sil); });
      var Rf = function (x) { return P.rad(body, x); }, cups = [];
      var c1 = function (x, th, r, o) { var q = P.cup(K, G, x, th, Rf(x), r, key, Object.assign({ arm: -0.1, lift: 0.04 }, o || {})); if (o && o.keep) q.keep = 1; cups.push(q); return q; };
      /* six finger plates with a small vent hole in the middle, helper pads between them */
      obx.slice(0, 6).forEach(function (x) { c1(x, 0, 0.066, { ring: true }); K.cyl(0.012, 0.012, 0.01, K.m.matte('#111'), [x, Rf(x) + 0.066, 0], { p: G, cast: false }); });
      [0.9, 1.13, 1.35, 1.57, 2.03, 2.25].forEach(function (x, i) { c1(x, i % 2 ? 0.28 : -0.24, i ? 0.046 : 0.034, { keep: 1 }); });
      [1.3, 1.52].forEach(function (x) { c1(x, 1.0, 0.036, { keep: 1 }); });
      c1(2.5, -0.15, 0.06, { keep: 1 }); c1(2.62, 0.15, 0.07); c1(2.82, 0, 0.078);
      var bq = P.cup(K, G, 3.13, 0, 0.13, 0.07, key, { arm: -0.14, lift: 0.045 }); cups.push(bq); bq.x = 3.02;
      P.rodline(K, G, 0.84, 1.64, -1.0, Rf, key, { posts: 5 }); P.rodline(K, G, 1.9, 2.9, -1.0, Rf, key, { posts: 5 }); P.rodline(K, G, 0.95, 1.62, 1.1, Rf, key, { posts: 4 }); P.rodline(K, G, 1.94, 2.86, 1.05, Rf, key, { posts: 4 });
      K.rod(P.polar(2.5, -0.75, 0.17), P.polar(3.12, -0.5, 0.185), 0.013, key, { p: G });
      [[1.62, -0.95], [1.69, -1.25], [1.74, -0.9]].forEach(function (q) { P.lever(K, G, q[0], q[1], 0.115, 0.13, 0.05, key, { h: 0.055 }); });
      [[2.46, 0.75], [2.53, 1.05], [2.58, 0.72]].forEach(function (q) { P.lever(K, G, q[0], q[1], 0.115, 0.12, 0.06, key, { h: 0.055 }); });
      P.lever(K, G, 0.88, Math.PI - 0.5, 0.09, 0.2, 0.06, key, { h: 0.05 }); K.box(0.07, 0.05, 0.11, key, [2.05, -0.13, 0], { p: G });
      var A = function (x) { return [x, Rf(x) + 0.065, 0]; };
      var up = P.hand(K, G, obx.slice(0, 3).map(A), [0, 1, 0], [0, -0.2, -1], { s: 1.02, cuff: '#1d1d22', arm: [0.45, -0.25, -1], thumb: [0.92, -0.12, 0] });
      var lo = P.hand(K, G, obx.slice(3, 6).map(A).concat([[2.53, 0.15, 0.1]]), [0, 1, 0], [0, -0.2, 1], { s: 1.02, cuff: '#1d1d22', arm: [0.3, -0.3, 1], thumb: [2.05, -0.15, 0] });
      var mo = P.mouth(K, G, [0.06, 0, 0], [0.4, 0, 0], 1.25, 1);
      var c = P.control(K, S, { closed: 58, span: 16, steps: [0, 1, 2, 4, 6, 8, 9, 11, 13, 15], N: 9, x: obx, start: 0, end: 3.7, hands: [[up, 0, 3], [lo, 3, 4]], g: G, y: 0.16, also: P.follow(cups, obx) });
      P.fold(c, 58, 4, 74, 16); c.set(S.note);
      P.air(K, G, [[0.02, 0, 0], [3.68, 0, 0]], function (u) { return 0.018 + u * 0.09 + Math.max(0, u - 0.88) * 0.6; }, { mode: 'cone', len: c.len, waves: c.waves, wa: 0.32, size: 0.13 });
      P.leave(K, G, c, 0, 3.7, 0.18);
      K.sound([3.7, 0, 0], { p: G, axis: 'x', move: [0.5, 0, 0], r0: 0.18, r1: 0.7, n: 3 });
      K.hitBox(0.6, 0.5, 0.5, [3.45, 0, 0], { m: 58 }, { p: G }); K.hitBox(0.5, 0.25, 0.25, [0.25, 0, 0], { m: 81 }, { p: G });
      K.on(function (S) { mo.scale.setScalar(1.25 * (1 + 0.03 * S.amp)); });
      P.tag(K, G, '双簧片|Double reed', [0.1, 0.1, 0.06]);
      P.tag(K, G, '绑线|Thread', [0.34, 0.1, 0.05], { from: 1, to: 2 });
      P.tag(K, G, '带孔的键|Finger plates', [1.24, 0.3, 0.05]);
      P.tag(K, G, '杠杆|Levers', [2.55, 0.2, 0.2]);
      P.tag(K, G, '圆鼓的喇叭口|Rounded bell', [3.55, 0.28, 0.1]);
    }
  });

  /* where along a curve (0..1) the points nearest to pts lie */
  P.fracs = function (cv, pts) {
    var L = []; for (var i = 0; i <= 500; i++) L.push(cv.getPointAt(i / 500));
    return pts.map(function (p) { var v = H.V(p), b = 0, d = 1e9; L.forEach(function (q, i) { var e = q.distanceToSquared(v); if (e < d) { d = e; b = i; } }); return b / 500; });
  };
  /* keys numbered from the mouth end: the first n are closed */
  P.byIndex = function (cups) { return function (c) { cups.forEach(function (q) { q.set(q.i < c.n ? 1 : 0); }); }; };
  /* rings that move along a bent tube to the first open hole */
  P.leaveAt = function (K, g, c, cv, o) {
    var out = K.group([0, 0, 0], { p: g }), v = new T.Vector3(); K.sound([0, 0, 0], Object.assign({ p: out, move: [0, 0, 0.7], r0: 0.1, r1: 0.6 }, o || {}));
    K.on(function () { cv.getPointAt(H.clamp(c.len()), v); out.position.copy(v); out.visible = c.len() < 0.97; });
  };

  /* ================= bassoon ================= */
  var FBS = [[0.5, 3.86, -0.25], [-0.27, -1, 0.14], [0, 0.12, 1]];
  H.item({
    id: 'bassoon', fam: 'wind', region: 'eu', e: '🪵', n: '大管（巴松）|Bassoon',
    what: '木管组里的低音大个子。管子长约两米半，对折起来才拿得动，能深沉稳重，也能滑稽逗趣。|The deep-voiced giant of the woodwinds. Its tube is about two and a half metres long, folded in half so it can be held, and it can sound solemn or very funny.',
    how: '两片宽宽的芦竹簧片互相拍打，把气流切成一股股，经过弯弯的金属吹管进入木管。空气柱先往下，在底部拐个弯，再一路往上到顶端的喇叭口。管道是圆锥形，长度大，所以音很低。有些音孔斜着钻进厚木头里，不然手指根本够不着。|Two broad cane blades beat together and send puffs of air through a curved metal crook into the wooden tube. The air column runs down, turns round at the bottom and climbs all the way up to the bell. The bore is a long, slowly widening cone, so the notes are very low. Some finger holes are drilled slantwise through thick wood, or no hand could reach them.',
    nums: [['音域|Range', '约 B♭1–E5|about B♭1–E5'], ['管道全长|Tube length', '约 2.5 m|about 2.5 m'], ['站立高度|Height', '约 1.34 m|about 1.34 m'], ['簧片|Reed', '2 片|2 blades']],
    when: '十七世纪|17th century', year: 1650, place: ['比布里希, 德国|Biebrich, Germany', 50.05, 8.23],
    hist: '它的前身叫“杜尔西安”，十六世纪用一整块木头钻两条管道做成。十七世纪改成几节拼接的大管，成为乐队低音。十九世纪，德国人阿尔门雷德和黑克尔一家在比布里希改良了音孔和按键，今天大多数大管都用这种德式系统；法国也有自己的一种。|Its ancestor, the dulcian of the 16th century, was one block of wood with two bores drilled in it. In the 17th century it became a jointed instrument and the bass of the orchestra. In the 19th century Carl Almenräder and the Heckel family in Biebrich improved the holes and keys. Most bassoons today follow this German system, though France has its own.',
    famous: ['《春之祭》开头独奏（斯特拉文斯基）|Opening solo of The Rite of Spring (Stravinsky)', '《魔法师的学徒》（杜卡斯）|The Sorcerer\'s Apprentice (Dukas)', '《降 B 大调大管协奏曲》K.191（莫扎特）|Bassoon Concerto in B-flat, K. 191 (Mozart)'],
    facts: ['左手大拇指最忙，要管大约九个键。|The left thumb is the busiest finger of all: it looks after about nine keys.', '在《彼得与狼》里，大管扮演唠叨的爷爷。|In Peter and the Wolf the bassoon plays the grumbling grandfather.'],
    care: '吹完把弯管里的水倒掉，底节倒出积水，再用布拉干。簧片晾干放盒子里，用软布擦按键。|Shake the water out of the crook and pour it out of the boot, then pull a cloth through. Air the reed before boxing it, and wipe the keys with a soft cloth.',
    quiz: [
      ['大管为什么要对折？|Why is the bassoon folded?', ['管子太长，不折拿不动|The tube is too long to hold straight', '为了好看|To look pretty', '为了装水|To hold water'], 0, '拉直了有两米半左右。|Straightened out it is about two and a half metres.'],
      ['空气从弯管进去后，先往哪里走？|Where does the air go first after the crook?', ['往上|Up', '往下|Down', '不动|Nowhere'], 1, '先往下到底，再拐弯往上到喇叭口。|Down to the bottom, round the bend, then up to the bell.'],
      ['在《彼得与狼》里它演谁？|Who does it play in Peter and the Wolf?', ['小鸟|The bird', '猫|The cat', '爷爷|Grandfather'], 2, '低沉的声音很像爷爷在唠叨。|Its low voice suits a grumbling grandfather.']
    ],
    wiki: ['Bassoon', '巴松管'], media: 'bassoon instrument',
    voice: { type: 'sustain', h: [0.5, 0.75, 0.95, 1, 0.8, 0.6, 0.42, 0.32, 0.24, 0.19, 0.15, 0.12, 0.09, 0.07, 0.05, 0.04], formants: [[500, 3, 1.4], [1150, 3, 0.7]], roll: 3200, vib: [5, 10, 0.3], attack: 0.04, release: 0.09, noise: 0.008, noiseF: 2400, chiff: 0.04 },
    range: [34, 72], key: 10, maxPads: 15, base: 46, padFrom: 34,
    adj: { kind: 'length', n: '管长|Tube length' },
    tune: { n: '《在山魔的宫中》（格里格）|In the Hall of the Mountain King (Grieg)', bpm: 116, seq: 'B2:.5 C#3:.5 D3:.5 E3:.5 F#3:.5 D3:.5 F#3 F3:.5 C#3:.5 F3 E3:.5 C3:.5 E3 B2:.5 C#3:.5 D3:.5 E3:.5 F#3:.5 D3:.5 F#3:.5 B3:.5 A3:.5 F#3:.5 D3:.5 F#3:.5 A3:2' },
    chain: ['吹气按键|Blow & press keys', '双簧片|Double reed', '对折的空气柱|Folded air column', '顶端传出|Out at the top', '变音高|Change pitch'],
    view: { cam: [0.1, 2.6, 6.0], at: [-0.12, 2.05, 0] },
    steps: [
      { c: '嘴唇轻轻包住宽簧片，气流经过细长的弯管；左手在上，右手在下，斜抱着乐器。|The lips fold gently round the broad reed and the breath passes through a slim curved crook. The bassoon is held across the body, left hand above, right hand below.', chain: 0 },
      P.step('近看簧片：比双簧管的宽很多，两片慢一点地拍打，低音每秒只有几十次。|A close look at the reed: far wider than an oboe\'s. The blades beat more slowly, only some dozens of times a second on the lowest notes.', 1, FBS, [1.2, -0.05, 1.05], [-0.35, 0.42, 0.85]),
      { c: '透视看：空气从弯管往下走，在底节里拐一个 U 形弯，再往上到顶。|Inside, the air runs down from the crook, takes a U-turn in the bottom joint and climbs back up to the top.', chain: 2, xray: true, cam: [0.1, 2.6, 5.9], at: [-0.12, 2.05, 0] },
      P.step('最低的音要走完全部管道，才从顶上的喇叭口出来；其他音从打开的孔出来。|The lowest note travels the whole tube before leaving at the bell on top. Other notes leave at the open holes.', 3, FBS, [0.75, 0, 0], [0.3, 0.7, 3.4]),
      { c: '点音符试试：最左边的低音需要把孔全部关上。|Try the notes: the lowest one needs every hole closed.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, wd = W.maple({ color: '#a58f98' }), sil = W.silver(), key = W.silver({ color: '#f1f3f6', roughness: 0.13 });
      K.stage({ paint: '#dfe5dc', floor: '#a47447', kind: 'rug', rug: '#3b5a3a', trim: '#e6cd8e' });
      var G = P.frame(K, FBS[0], FBS[1], FBS[2]); P.stretch(K, G, true, 0.3);
      var ZW = 0.135, ZL = -0.135, gw = K.group([0, 0, ZW], { p: G }), gl = K.group([0, 0, ZL], { p: G });
      /* bell and long joint */
      var lj = [[0.075, 0.02], [0.118, 0.0], [0.128, 0.03], [0.126, 0.1], [0.112, 0.14], [0.118, 0.3], [0.142, 0.48], [0.146, 0.58], [0.126, 0.74], [0.118, 0.8], [0.14, 0.83], [0.14, 0.93], [0.12, 0.96], [0.122, 1.6], [0.13, 2.36], [0.13, 2.42]];
      P.turned(K, gl, lj, wd, { shell: true, seg: 44, rings: 14 });
      P.turned(K, gl, [[0.08, -0.005], [0.122, -0.012], [0.136, 0.01], [0.136, 0.085], [0.124, 0.1]], W.ivory(), { shell: true, line: false });
      [[0.82, 0.142], [0.94, 0.142]].forEach(function (q) { P.band(K, gl, q[0], 0.03, q[1], sil); });
      /* wing joint: thick on the side where the slanted holes are */
      P.loft(K, gw, [{ x: 1.28, w: 0.075, t: 0.075, b: 0.075 }, { x: 1.3, w: 0.1, t: 0.1, b: 0.095 }, { x: 1.42, w: 0.1, t: 0.1, b: 0.095 }, { x: 1.55, w: 0.103, t: 0.135, b: 0.1 }, { x: 1.66, w: 0.11, t: 0.175, b: 0.1 }, { x: 2.16, w: 0.118, t: 0.185, b: 0.105 }, { x: 2.26, w: 0.115, t: 0.13, b: 0.11 }, { x: 2.44, w: 0.115, t: 0.115, b: 0.115 }], wd);
      P.band(K, gw, 1.31, 0.05, 0.106, sil);
      /* boot: one oval block holding both bores */
      P.loft(K, G, [{ x: 2.4, w: 0.27, t: 0.15, b: 0.15 }, { x: 2.42, w: 0.29, t: 0.17, b: 0.17 }, { x: 2.9, w: 0.285, t: 0.168, b: 0.168 }, { x: 3.4, w: 0.265, t: 0.158, b: 0.158 }, { x: 3.42, w: 0.26, t: 0.155, b: 0.155 }], wd);
      P.loft(K, G, [{ x: 2.39, w: 0.275, t: 0.155, b: 0.155 }, { x: 2.4, w: 0.3, t: 0.18, b: 0.18 }, { x: 2.46, w: 0.3, t: 0.18, b: 0.18 }, { x: 2.47, w: 0.275, t: 0.155, b: 0.155 }], sil);
      P.loft(K, G, [{ x: 3.36, w: 0.265, t: 0.158, b: 0.158 }, { x: 3.37, w: 0.28, t: 0.172, b: 0.172 }, { x: 3.54, w: 0.272, t: 0.168, b: 0.168 }, { x: 3.58, w: 0.22, t: 0.12, b: 0.12 }], sil);
      /* crook (bocal) and reed */
      var boc = [[1.34, 0, ZW], [1.12, 0, ZW], [0.93, -0.01, ZW + 0.06], [0.84, -0.03, ZW + 0.26], [0.9, -0.05, ZW + 0.52], [1.06, -0.06, ZW + 0.74]];
      var bt = P.sweep(K, G, boc, function (u) { return 0.042 - 0.02 * u; }, sil, { sides: 16, rings: 10 });
      K.torus(0.045, 0.012, sil, [1.22, 0, ZW], { p: G, ry: Math.PI / 2 });
      var e = new T.Vector3(1.06, -0.06, ZW + 0.74), dr = new T.Vector3(0.58, -0.03, 0.8).normalize(), tip = e.clone().addScaledVector(dr, 0.3);
      var gr = P.frame(K, [tip.x, tip.y, tip.z], [-dr.x, -dr.y, -dr.z], [0.55, 0.65, -0.35], G);
      P.reed(K, gr, [0, 0, 0], 0.24, 0.088, 0.032, { gap: 0.024 });
      P.bind(K, gr, 0.27, 0.09, 0.034, W.felt('#a8283a'), { shell: false }); [0.16, 0.2].forEach(function (x) { K.torus(0.045, 0.005, W.brass(), [x, 0, 0], { p: gr, ry: Math.PI / 2 }).scale.set(1.15, 0.72, 1); });
      /* open holes under the fingers */
      var fx = [1.74, 1.92, 2.1, 2.66, 2.86, 3.02], tw = [0.18, 0.184, 0.18, 0.172, 0.17, 0.168];
      fx.forEach(function (x, i) { var g = i < 3 ? gw : G, z = i < 3 ? 0 : ZW; if (i < 5) { K.cyl(0.034, 0.034, 0.012, K.m.matte('#150c07'), [x, tw[i] - 0.002, z], { p: g, cast: false }); K.torus(0.037, 0.007, i < 3 ? sil : key, [x, tw[i] + 0.005, z], { p: g, rx: Math.PI / 2 }); } });
      var cups = [], cu = function (g, x, z, R, r, i, o) { var gg = z ? K.group([0, 0, z], { p: g }) : g, q = P.cup(K, gg, x, 0, R, r, key, Object.assign({ arm: -0.11, lift: 0.05 }, o || {})); if (i != null) { q.i = i; cups.push(q); } return q; };
      cu(G, 3.02, ZW, 0.155, 0.06, 5); cu(G, 3.22, ZW - 0.02, 0.155, 0.075, 6); cu(G, 3.17, ZL + 0.01, 0.158, 0.09, 7); cu(G, 2.62, ZL, 0.162, 0.085, 8);
      cu(gl, 1.98, 0, 0.125, 0.085, 9); cu(gl, 1.36, 0, 0.12, 0.08, 10); cu(gl, 0.68, 0, 0.13, 0.072, 10);
      cu(gw, 1.5, 0, 0.11, 0.04); cu(gw, 2.28, 0, 0.125, 0.05); cu(G, 2.76, 0.0, 0.17, 0.04); cu(G, 2.94, 0.0, 0.168, 0.04);
      var R1 = function () { return 0.122; }, R2 = function () { return 0.165; };
      P.rodline(K, gl, 0.62, 1.4, -0.75, R1, key, { posts: 4, h: 0.055 }); P.rodline(K, gl, 1.45, 2.34, -0.75, R1, key, { posts: 5, h: 0.055 }); P.rodline(K, gl, 1.1, 2.34, -1.25, R1, key, { posts: 4, h: 0.055 });
      P.rodline(K, G, 2.52, 3.3, 0.0, R2, key, { posts: 4, h: 0.05 });
      P.rodline(K, gw, 1.4, 1.66, 0.7, function () { return 0.105; }, key, { posts: 2 });
      [[3.12, 0.95, 0], [3.2, 1.2, 0], [3.28, 0.95, 0]].forEach(function (q) { P.lever(K, G, q[0], q[1], 0.2, 0.09, 0.09, key, { h: 0.04 }); });
      [[1.78, 1.5], [1.86, 1.2], [1.94, 1.5], [2.02, 1.2]].forEach(function (q) { P.lever(K, gl, q[0], -q[1], 0.12, 0.09, 0.07, key, { h: 0.06 }); });
      /* hand crutch */
      K.tube([[2.6, 0.12, ZW + 0.13], [2.58, 0.2, ZW + 0.24], [2.66, 0.24, ZW + 0.3]], 0.02, sil, { p: G }); K.ball(0.06, W.ebony(), [2.7, 0.245, ZW + 0.32], { p: G, s: [1.5, 0.5, 0.9] });
      var up = P.hand(K, G, [0, 1, 2].map(function (i) { return [fx[i], tw[i], ZW]; }), [0, 1, 0], [0, 0.1, -1], { s: 1.0, cuff: '#3a2d58', arm: [0.3, -0.3, -1], reach: 0.5 });
      var lo = P.hand(K, G, [[fx[3], tw[3], ZW], [fx[4], tw[4], ZW], [fx[5], 0.21, ZW], [3.18, 0.2, ZW + 0.14]], [0, 1, 0], [0, 0.1, 1], { s: 1.0, cuff: '#3a2d58', arm: [0.25, -0.3, 1] });
      /* the folded bore, drawn in a group turned so that its plane is local x-y */
      var ga = K.group(null, { p: G, rx: Math.PI / 2 });
      var pt = [[tip.x, tip.z, 0], [e.x, e.z, 0], [0.9, ZW + 0.52, 0], [0.84, ZW + 0.26, 0], [0.93, ZW + 0.06, 0], [1.12, ZW, 0], [1.34, ZW, 0], [2.4, ZW, 0], [3.3, ZW, 0], [3.42, ZW - 0.045, 0], [3.46, 0, 0], [3.42, ZL + 0.045, 0], [3.3, ZL, 0], [2.4, ZL, 0], [1, ZL, 0], [0.02, ZL, 0]];
      var cv = K.curve(pt), xs = P.fracs(cv, [[1.74, ZW, 0], [1.92, ZW, 0], [2.1, ZW, 0], [2.66, ZW, 0], [2.86, ZW, 0], [3.02, ZW, 0], [3.22, ZW, 0], [3.17, ZL, 0], [2.62, ZL, 0], [1.98, ZL, 0], [1.36, ZL, 0]]);
      var steps = [0, 2, 4, 6, 7, 9, 11, 13, 14, 16, 18, 19];
      var c = P.control(K, S, { closed: 34, span: 21, steps: steps, N: 11, x: xs, start: 0, end: 1, hands: [[up, 0, 3], [lo, 3, 4]], also: P.byIndex(cups) });
      P.fold(c, 34, 9, 55, 21); c.set(S.note);
      P.air(K, ga, pt, function (u) { return 0.018 + 0.075 * u; }, { mode: 'cone', len: c.len, waves: c.waves, wa: 0.2, size: 0.14, count: 420, ws: 0.13 });
      /* U-bend inside the boot */
      var ub = K.tube([[3.2, 0, ZW], [3.38, 0, ZW], [3.46, 0, 0.05], [3.46, 0, -0.05], [3.38, 0, ZL], [3.2, 0, ZL]], 0.075, K.m.glass('#7fb8e8', 0.35), { p: G }); K.onlyXray(ub);
      [[1.74, ZW, 53], [1.92, ZW, 52], [2.1, ZW, 50], [2.66, ZW, 48], [2.86, ZW, 47], [3.02, ZW, 45], [3.22, ZW, 43], [3.17, ZL, 41], [2.62, ZL, 40], [1.98, ZL, 38], [1.36, ZL, 36], [0.3, ZL, 34], [0.68, ZL, 34]].forEach(function (q) { K.hitBox(0.17, 0.3, 0.26, [q[0], 0.1, q[1]], { m: q[2] }, { p: G }); });
      P.leaveAt(K, ga, c, cv, { move: [0, 0, -0.7] });
      K.sound([-0.03, 0, ZL], { p: G, axis: 'x', move: [-0.6, 0, 0], r0: 0.14, r1: 0.65, n: 3 });
      var mo = P.mouth(K, gr, [0.03, 0, 0], [0.3, 0, 0], 1.3, 1);
      K.on(function (S) { mo.scale.setScalar(1.3 * (1 + 0.04 * S.amp)); });
      P.tag(K, G, '簧片|Reed', [1.22, 0.1, 1.02], { from: 1, to: 1 });
      P.tag(K, G, '弯管|Crook', [0.8, 0.05, 0.5]);
      P.tag(K, G, '翼节（斜孔）|Wing joint, slanted holes', [1.6, 0.25, ZW + 0.1]);
      P.tag(K, G, '底节：U 形弯|Boot: the U-turn', [3.45, 0.22, 0]);
      P.tag(K, G, '喇叭口在顶上|Bell at the top', [0.1, 0.15, ZL - 0.1]);
    }
  });

  /* ================= saxophone ================= */
  H.item({
    id: 'saxophone', fam: 'wind', region: 'eu', e: '🎷', n: '萨克斯管|Saxophone',
    what: '弯弯的金色铜管，配一个单簧片笛头。音量像铜管乐器，灵活像木管乐器，是爵士乐的招牌声音。这里是中音萨克斯。|A curved golden tube with a single-reed mouthpiece. It is loud like brass and nimble like a woodwind, and it is the signature sound of jazz. This one is the alto.',
    how: '发声的是笛头上一片芦竹簧片，铜身自己几乎不振动。簧片一开一合，推动圆锥形管子里的空气。因为是圆锥形，所有泛音都齐全，跳高时正好跳一个八度，指法比单簧管好记。管子越往下越粗，音孔也越来越大，要用大垫片盖住，手指只管按上面的小圆珠。|The sound starts at one cane reed on the mouthpiece; the brass body itself hardly vibrates. The reed opens and shuts and drives the air in a cone-shaped tube. A cone gives every harmonic and jumps exactly an octave, so its fingering is easier to learn than a clarinet\'s. The tube widens so much that its holes need large padded lids, worked from small pearl buttons.',
    nums: [['音域|Range', 'D♭3–A♭5（中音）|D♭3–A♭5 (alto)'], ['管长|Tube length', '约 1 m（中音）|about 1 m (alto)'], ['簧片|Reed', '1 片芦竹|1 blade of cane'], ['发明年代|Invented', '约 1840 年|about 1840']],
    when: '约 1840 年|about 1840', year: 1840, place: ['迪南, 比利时|Dinant, Belgium', 50.26, 4.91],
    hist: '比利时人阿道夫·萨克斯出生在迪南，十九世纪四十年代发明了它，1846 年在巴黎取得专利，想让军乐队有一种又响又柔的声音。后来它传到美国，二十世纪在爵士乐里大放光彩。|Adolphe Sax, born in Dinant, Belgium, invented it around 1840 and patented it in Paris in 1846, hoping to give military bands a voice both strong and smooth. It later crossed to America and became a star of 20th-century jazz.',
    famous: ['《老城堡》，选自《图画展览会》（穆索尔斯基，拉威尔配器）|The Old Castle, from Pictures at an Exhibition (Mussorgsky, orchestrated by Ravel)', '《降 E 大调中音萨克斯协奏曲》（格拉祖诺夫）|Alto Saxophone Concerto in E-flat (Glazunov)', '爵士乐即兴独奏|Improvised jazz solos'],
    facts: ['虽然是黄铜做的，它却算木管乐器，因为靠簧片发声。|Although it is made of brass, it is a woodwind, because a reed makes the sound.', '它是少数能准确说出发明人的乐器，名字就来自发明人的姓。|It is one of the few instruments with a known inventor, and it carries his surname.'],
    care: '吹完取下簧片，用带绳的布从喇叭口拉过去擦干。不要抓着按键提起来，连杆一弯就漏气。|Take off the reed and pull a cloth through from the bell. Never lift it by the keys: a bent rod makes the pads leak.',
    quiz: [
      ['萨克斯管属于哪一类？|Which family is the saxophone in?', ['木管|Woodwinds', '铜管|Brass', '打击|Percussion'], 0, '靠簧片发声，所以是木管。|It has a reed, so it is a woodwind.'],
      ['它的名字从哪里来？|Where does its name come from?', ['一座山|A mountain', '发明人萨克斯|Its inventor, Mr Sax', '一种铜|A kind of brass'], 1, '发明人是阿道夫·萨克斯。|Adolphe Sax invented it.'],
      ['手指按的是什么？|What do the fingers press?', ['琴弦|Strings', '管子上的洞|Open holes', '带动垫片的圆珠按键|Pearl buttons that move padded lids'], 2, '孔太大，手指盖不住。|The holes are far too big for fingertips.']
    ],
    wiki: ['Saxophone', '萨克斯管'], media: 'alto saxophone',
    voice: { type: 'sustain', h: [1, 0.95, 0.72, 0.62, 0.42, 0.34, 0.28, 0.2, 0.17, 0.13, 0.1, 0.08, 0.06, 0.05], formants: [[800, 2, 0.6], [1900, 3, 0.7]], roll: 5200, vib: [5.2, 24, 0.25], attack: 0.04, release: 0.1, noise: 0.022, noiseF: 3400, chiff: 0.05, scoop: [45, 0.08] },
    range: [49, 80], key: 3, maxPads: 15, base: 63, padFrom: 51,
    adj: { kind: 'length', n: '管长（大小）|Tube length (size)' },
    tune: { n: '《伦敦德里小调》（爱尔兰传统）|Londonderry Air (Irish traditional)', bpm: 76, seq: 'D4:.5 Eb4:.5 F4:.5 G4:1.5 F4:.5 G4:.5 C5:.5 Bb4:.5 G4:.5 F4:.5 Eb4:.5 C4:1.5 Eb4:.5 G4:.5 Ab4:.5 Bb4:1.5 C5:.5 Bb4:.5 G4:.5 Eb4:.5 G4:.5 F4:2.5' },
    chain: ['吹气按键|Blow & press keys', '单簧片|Single reed', '圆锥空气柱|Air in the cone', '喇叭口传出|Out of the bell', '变音高|Change pitch'],
    view: { cam: [-0.7, 2.6, 5.9], at: [0.12, 1.92, 0] },
    steps: [
      { c: '下唇垫着簧片，上牙轻轻顶住黑色笛头，吹气；两只手在管子旁边按珍珠色的圆按键。|The lower lip cushions the reed, the top teeth rest on the black mouthpiece, and both hands press the pearl buttons beside the tube.', chain: 0 },
      { c: '近看笛头：一片芦竹簧片夹在下面，薄尖端飞快地开合。声音从这里开始，不是从铜身开始。|A close look at the mouthpiece: a cane reed is clamped underneath and its thin tip flaps quickly. The sound starts here, not in the brass.', chain: 1, cam: [1.62, 2.6, 0.82], at: [1.22, 3.3, 0] },
      { c: '透视看：从细细的弯脖子到宽宽的喇叭口，整条管子是一个弯起来的圆锥。空气柱在里面振动。|Inside, the whole tube from slim neck to wide bell is one long bent cone, with the air column vibrating in it.', chain: 2, xray: true, cam: [-0.7, 2.6, 5.8], at: [0.12, 1.92, 0] },
      { c: '低音走到喇叭口才出来，又暖又厚；高音从上面打开的大孔出来。看那些大垫片。|Low notes travel all the way to the bell and come out warm and full; higher ones leave by the open holes. Look at the big padded lids.', chain: 3, cam: [-1.5, 2.6, 3.3], at: [-0.2, 1.4, 0.1] },
      { c: '点音符试试：越往低，关上的垫片越多。|Try the notes: the lower you go, the more lids are closed.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, br = W.brass({ color: '#e9b94c' }), key = W.gold({ color: '#ffd877', roughness: 0.16 }), sil = W.silver();
      K.stage({ paint: '#27405a', floor: '#8a5a38', kind: 'rug', rug: '#712338', trim: '#e6b85c' });
      var G = K.group([0, 0.02, 0]); P.stretch(K, G, true, 0.3);
      /* neck, body, bow */
      var neck = [[1.0, 3.42, 0], [0.86, 3.5, 0], [0.62, 3.575, 0], [0.42, 3.53, 0], [0.3, 3.38, 0], [0.27, 3.2, 0]];
      var main = [[0.27, 3.24, 0], [0.27, 2.6, 0], [0.27, 1.6, 0], [0.26, 0.85, 0.0], [0.19, 0.5, 0.01], [-0.02, 0.29, 0.03], [-0.27, 0.32, 0.05], [-0.42, 0.56, 0.08], [-0.46, 0.95, 0.11], [-0.48, 1.2, 0.14]];
      var mr = function (u) { return 0.082 + 0.135 * Math.pow(u, 1.05); };
      P.sweep(K, G, neck, function (u) { return 0.044 + 0.034 * u; }, br, { sides: 28, rings: 8 });
      var body = P.sweep(K, G, main, mr, br, { seg: 180, sides: 40, rings: 20 });
      K.cyl(0.056, 0.056, 0.16, K.m.matte('#c79a63'), [0.98, 3.432, 0], { p: G, rz: Math.PI / 2 - 0.5, shell: true });
      var ringAt = function (u, r, w) { var p = body.curve.getPointAt(u), t = body.curve.getTangentAt(u), m = K.torus(mr(u) + (r || 0.006), w || 0.018, br, [p.x, p.y, p.z], { p: G }); m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), t); return m; };
      ringAt(0.008, 0.006, 0.026); ringAt(0.515, 0.004, 0.02); ringAt(0.83, 0.004, 0.02);
      K.rod([0.27, 3.17, -0.1], [0.27, 3.17, -0.2], 0.02, br, { p: G }); K.ball(0.03, br, [0.27, 3.17, -0.22], { p: G });
      /* octave key on the neck */
      K.tube([[0.4, 3.6, 0.0], [0.5, 3.66, 0], [0.62, 3.67, 0], [0.74, 3.63, 0]], 0.014, key, { p: G }); K.cyl(0.035, 0.035, 0.03, key, [0.75, 3.6, 0], { p: G, rz: 0.3 }); K.torus(0.1, 0.012, key, [0.285, 3.33, 0], { p: G, rx: Math.PI / 2 });
      /* bell: opens up, forward and outward */
      var FB = [[-0.48, 1.18, 0.135], [-0.2, 1, 0.3], [-0.4, 0, 1]], gb = P.frame(K, FB[0], FB[1], FB[2], G);
      var bell = [[0.212, -0.02], [0.225, 0.12], [0.243, 0.28], [0.272, 0.44], [0.325, 0.58], [0.4, 0.69], [0.475, 0.765], [0.52, 0.8], [0.53, 0.815], [0.515, 0.825], [0.47, 0.785]];
      P.turned(K, gb, bell, br, { shell: true, seg: 64, rings: 9 });
      K.torus(0.522, 0.014, br, [0.812, 0, 0], { p: gb, ry: Math.PI / 2 });
      /* brace between bell and body */
      K.torus(0.075, 0.016, br, [-0.09, 1.52, 0.08], { p: G }); K.rod([-0.165, 1.5, 0.09], [-0.33, 1.47, 0.16], 0.018, br, { p: G }); K.rod([-0.015, 1.53, 0.06], [0.13, 1.55, 0.04], 0.018, br, { p: G });
      /* key stack on the straight body: x runs down from the top */
      var g = P.frame(K, [0.27, 3.24, 0], [0, -1, 0], [-0.45, 0, 1], G), Rf = function (x) { return 0.082 + 0.135 * Math.pow(H.clamp(x / 4.45), 1.05); };
      var cups = [], cu = function (gg, x, th, R, r, i, o) { var q = P.cup(K, gg, x, th, R, r, key, Object.assign({ arm: -0.14, lift: 0.05 }, o || {})); if (i != null) { q.i = i; cups.push(q); } return q; };
      var hx = [0.62, 0.82, 1.02, 1.36, 1.58, 1.82, 2.12];
      hx.forEach(function (x, i) { cu(g, x, 0.12, Rf(x), 0.075 + i * 0.0085, i); });
      [0.46, 0.72, 0.92, 1.19].forEach(function (x, i) { cu(g, x, 0.12, Rf(x), 0.05 + i * 0.012); });
      [[0.3, 1.25, 0.045], [0.45, 1.5, 0.05], [0.62, 1.3, 0.05], [1.25, 1.35, 0.06], [1.46, 1.35, 0.06], [2.3, -1.05, 0.1]].forEach(function (q) { cu(g, q[0], q[1], Rf(q[0]), q[2], null, { arm: 0.12 }); });
      P.rodline(K, g, 0.4, 1.26, -0.95, Rf, key, { posts: 5, h: 0.07, r: 0.019 }); P.rodline(K, g, 1.32, 2.22, -0.95, Rf, key, { posts: 5, h: 0.07, r: 0.019 }); P.rodline(K, g, 0.5, 2.2, 0.95, Rf, key, { posts: 6, h: 0.06, r: 0.015 }); P.rodline(K, g, 1.1, 2.1, -1.45, Rf, key, { posts: 4, h: 0.07, r: 0.016 });
      /* pearl buttons */
      var pr = [0.6, 0.78, 0.96, 1.4, 1.6, 1.8].map(function (x) { var p = P.polar(x, -0.62, Rf(x) + 0.09); var q = K.group(p, { p: g, rx: -0.62 }); K.cyl(0.052, 0.046, 0.022, key, [0, 0, 0], { p: q, seg: 22 }); K.cyl(0.042, 0.042, 0.014, W.ivory(), [0, 0.014, 0], { p: q, seg: 22 }); K.rod([0, -0.01, 0], [0, -0.02, -0.07], 0.014, key, { p: q }); return p; });
      var pn = P.polar(0, -0.62, 1);
      /* large pads on the bow and bell with their wire guards */
      var big = function (gg, x, th, R, r, i) { cu(gg, x, th, R, r, i, { arm: 0, lift: 0.055 }); var q = K.group(P.polar(x, th, R), { p: gg, rx: th }); [0, 1, 2].forEach(function (k) { var a = k * 2.094 + 0.5, s = r * 1.22; K.tube([[Math.cos(a) * s, 0, Math.sin(a) * s], [Math.cos(a) * s, 0.13, Math.sin(a) * s], [Math.cos(a) * s * 0.7, 0.155, Math.sin(a) * s * 0.7], [0, 0.16, 0]], 0.011, key, { p: q }); }); K.cyl(0.035, 0.035, 0.02, K.m.felt ? key : key, [0, 0.16, 0], { p: q }); };
      big(gb, 0.14, 0.15, 0.225, 0.125, 8); big(gb, -0.22, 0.15, 0.213, 0.13, 7);
      var gz = P.frame(K, [0.0, 0.3, 0.03], [-1, -0.05, 0.05], [0.0, 0.25, 1], G); big(gz, 0.02, 0.0, 0.205, 0.13, 6);
      /* little-finger table and palm keys */
      [[1.16, -1.05], [1.22, -1.4], [1.1, -1.4], [1.17, -1.75]].forEach(function (q) { P.lever(K, g, q[0], q[1], Rf(1.15), 0.11, 0.09, key, { h: 0.12 }); });
      [[2.02, -0.95], [2.12, -0.8]].forEach(function (q) { P.lever(K, g, q[0], q[1], Rf(2.1), 0.09, 0.13, key, { h: 0.12 }); });
      [[0.36, 2.1], [0.5, 2.3]].forEach(function (q) { P.lever(K, g, q[0], q[1], Rf(0.4), 0.17, 0.08, key, { h: 0.08 }); });
      /* mouthpiece */
      var FM = [[1.42, 3.2, 0], [-0.885, 0.465, 0], [0.465, 0.885, 0]], gm = P.frame(K, FM[0], FM[1], FM[2], G);
      P.beak(K, gm, 0.5, 0.095, K.m.gloss('#17161a'), { lig: W.gold() });
      var tp = function (i) { return [pr[i][0], pr[i][1] + pn[1] * 0.02, pr[i][2] + pn[2] * 0.02]; };
      var up = P.hand(K, g, [tp(0), tp(1), tp(2)], pn, [0, 0.25, -1], { s: 1.05, cuff: '#7b1f2e', arm: [0.45, -0.1, -1], reach: 0.4 });
      var lo = P.hand(K, g, [tp(3), tp(4), tp(5), P.polar(2.05, -0.85, Rf(2.05) + 0.14)], pn, [0, 0.25, -1], { s: 1.05, cuff: '#7b1f2e', arm: [0.35, -0.1, -1], reach: 0.4 });
      var pt = [[1.4, 3.21, 0], [1.0, 3.42, 0], [0.86, 3.5, 0], [0.62, 3.575, 0], [0.42, 3.53, 0], [0.3, 3.38, 0]].concat(main.slice(1), [[-0.55, 1.55, 0.25], [-0.64, 1.95, 0.37]]);
      var cv = K.curve(pt), xs = P.fracs(cv, hx.slice(0, 6).map(function (x) { return [0.27, 3.24 - x, 0]; }).concat([[0, 0.3, 0.03], [-0.44, 0.97, 0.1], [-0.51, 1.35, 0.19]]));
      var c = P.control(K, S, { closed: 49, span: 16, steps: [0, 1, 2, 4, 6, 8, 9, 11, 13, 15], N: 9, x: xs, start: 0, end: 1, hands: [[up, 0, 3], [lo, 3, 4]], also: P.byIndex(cups) });
      P.fold(c, 49, 4, 65, 16); c.set(S.note);
      P.air(K, G, pt, function (u) { return u < 0.1 ? 0.035 : 0.03 + 0.17 * u + Math.max(0, u - 0.9) * 1.6; }, { mode: 'cone', len: c.len, waves: c.waves, wa: 0.34, size: 0.17, count: 340 });
      hx.slice(0, 6).forEach(function (x, i) { K.hitBox(0.19, 0.4, 0.5, [x, 0.1, 0], { m: 49 + [15, 13, 11, 9, 8, 6][i] }, { p: g }); });
      K.hitBox(0.3, 0.4, 0.4, [0, 0, 0], { m: 53 }, { p: gz }); K.hitBox(0.3, 0.4, 0.4, [-0.22, 0.1, 0], { m: 51 }, { p: gb }); K.hitBox(0.3, 0.4, 0.4, [0.14, 0.1, 0], { m: 50 }, { p: gb }); K.hitBox(0.4, 0.9, 0.9, [0.62, 0, 0], { m: 49 }, { p: gb }); K.hitBox(0.5, 0.3, 0.3, [0.25, 0, 0], { m: 70 }, { p: gm });
      K.sound([0.85, 0, 0], { p: gb, axis: 'x', move: [0.8, 0, 0], r0: 0.4, r1: 1.05 });
      P.leaveAt(K, G, c, cv, { move: [-0.25, 0, 0.6] });
      var mo = P.mouth(K, gm, [0.08, 0, 0], [0.4, 0, 0], 1.35, 1);
      K.on(function (S) { mo.scale.setScalar(1.35 * (1 + 0.04 * S.amp)); });
      K.label('笛头和簧片|Mouthpiece & reed', [1.2, 3.62, 0.05]);
      K.label('弯脖子|Neck', [0.55, 3.75, 0]);
      K.label('珍珠按键|Pearl buttons', [0.75, 2.35, 0.3]);
      K.label('大垫片|Padded lids', [-0.75, 1.15, 0.45]);
      K.label('喇叭口|Bell', [-0.75, 2.2, 0.4]);
    }
  });

  /* ================= bagpipes ================= */
  /* sound: the chanter plays the tune while three drones hold steady notes, so every pad carries its own drone ratio */
  var bpD = function (m) {
    return { type: 'sustain', h: [0.55, 0.85, 1, 0.9, 0.75, 0.55, 0.42, 0.34, 0.26, 0.2, 0.15, 0.12, 0.09], formants: [[1000, 2, 0.8], [2400, 3, 1.3]], roll: 7000, attack: 0.02, release: 0.05, noise: 0.008, noiseF: 4000, level: 0.2,
      mix: [{ v: { type: 'sustain', h: [0.8, 0.7, 0.6, 0.5, 0.35, 0.28, 0.2, 0.15, 0.1], roll: 3500, attack: 0.03, release: 0.06, detune: 3 }, ratio: Math.pow(2, (58 - m) / 12), g: 0.24 },
        { v: { type: 'sustain', h: [0.7, 0.8, 0.7, 0.5, 0.4, 0.3, 0.22, 0.16, 0.12, 0.08], roll: 2600, attack: 0.03, release: 0.06 }, ratio: Math.pow(2, (46 - m) / 12), g: 0.2 }] };
  };
  var bpN = [['LG', '低G|Low G', 68], ['LA', '低A|Low A', 70], ['B', 'B|B', 72], ['C', 'C|C', 74], ['D', 'D|D', 75], ['E', 'E|E', 77], ['F', 'F|F', 79], ['HG', '高G|High G', 80], ['HA', '高A|High A', 82]];
  var FCH = [[-0.5, 1.62, 0.42], [-0.13, -1, 0.1], [-0.15, 0.1, 1]];
  var bhx = [0.44, 0.56, 0.69, 0.82, 0.96, 1.08, 1.2, 1.32];
  H.item({
    id: 'bagpipes', fam: 'wind', region: 'eu', e: '🏴', n: '苏格兰风笛|Bagpipes',
    what: '一个皮气袋、一根吹管、一根吹旋律的笛管和三根长长的低音管组成的乐器。声音响亮不断，几条街外都听得见。|An airbag with a blowpipe, one melody pipe (the chanter) and three long drones. Its loud, unbroken sound carries for streets around. This is the Great Highland bagpipe of Scotland.',
    how: '演奏者先把气袋吹满，再用手臂压着它，让气流一直稳定地送出去，换气时声音也不会断。旋律笛管里有双簧片，手指开合八个孔来换音；三根低音管里各有一个单簧片，一直发出不变的长音。簧片都藏在管子里面，嘴唇碰不到。|The player fills the bag by mouth, then squeezes it under the arm so air keeps flowing even while they take a breath. The chanter holds a double reed and has eight holes for the tune. Each of the three drones has a single reed and holds one steady note. All the reeds are hidden inside the pipes, where the lips never touch them.',
    nums: [['旋律音|Melody notes', '9 个|9'], ['低音管|Drones', '3 根：2 高 1 低|3: two tenor, one bass'], ['记谱的“低 A”|The written low A', '实际约降 B4，466 Hz 以上|sounds near B♭4, 466 Hz or a little more'], ['簧片|Reeds', '4 个|4']],
    when: '约十五世纪（苏格兰）|about the 15th century (Scotland)', year: 1450, place: ['爱丁堡, 苏格兰|Edinburgh, Scotland', 55.95, -3.19],
    hist: '气袋加管子的乐器很古老，从欧洲到北非、西亚、印度都有不同样子。苏格兰高地的风笛在十五、十六世纪已有记载，氏族的风笛手世代相传；后来跟着军团走遍世界。|Bag-and-pipe instruments are old and widespread: many kinds are found across Europe, North Africa, western Asia and India. Highland pipes are recorded in Scotland by the 15th and 16th centuries, played by hereditary clan pipers, and army regiments later carried them round the world.',
    famous: ['《勇敢的苏格兰》（传统）|Scotland the Brave (traditional)', '《奇异恩典》（传统曲调）|Amazing Grace (traditional tune)', '马来西亚的军警和学校风笛队|Police, army and school pipe bands in Malaysia'],
    facts: ['旋律管的音量不能变大变小，乐手靠飞快的装饰音把同样的音分开。|The chanter cannot play louder or softer, so pipers use lightning-fast grace notes to separate repeated notes.', '全世界的风笛有很多种，有些不用嘴吹，而是用手肘压风箱。|There are many kinds of bagpipe, and some are filled by a bellows under the elbow instead of the mouth.'],
    care: '吹完取出簧片和管子通风，擦干内壁，防止气袋发霉。接口的麻线要松紧合适，不漏气。|After playing, let the pipes and bag dry out so no mould grows. Keep the hemp thread on the joints snug so no air leaks.',
    quiz: [
      ['演奏者换气时，声音为什么不断？|Why does the sound go on while the piper breathes?', ['气袋里还有气|There is still air in the bag', '有电池|It has a battery', '有人帮忙吹|Someone helps'], 0, '手臂压着气袋继续送气。|The arm keeps squeezing air out of the bag.'],
      ['三根长管子做什么？|What do the three long pipes do?', ['只是装饰|Only decoration', '一直发出低音|Hold steady low notes', '吹旋律|Play the tune'], 1, '它们叫“低音管”，音高不变。|They are the drones, and their notes never change.'],
      ['旋律管能吹几个音？|How many notes does the chanter play?', ['88 个|88', '2 个|2', '9 个|9'], 2, '从低 G 到高 A，一共九个。|Nine, from low G to high A.']
    ],
    wiki: ['Great Highland bagpipe', '风笛'], media: 'great highland bagpipe',
    voice: bpD(70), base: 70,
    pads: bpN.map(function (q) { return { k: q[0], n: q[1], m: q[2], v: bpD(q[2]) }; }),
    adj: { kind: 'length', n: '管长|Pipe length' },
    tune: { n: '《奇异恩典》（传统曲调）|Amazing Grace (traditional tune)', bpm: 84, seq: 'LA D:2 F:.5 D:.5 F:2 E D:2 B LA:2 LA D:2 F:.5 D:.5 F:2 E HA:5 F HA:2 F:.5 D:.5 F:2 E D:2 B LA:2 LA D:2 F:.5 D:.5 F:2 E D:3' },
    chain: ['吹气压袋|Blow & squeeze', '四个簧片|Four reeds', '气袋和管子|Bag & pipes', '声音传出|Sound', '变音高|Change pitch'],
    view: { cam: [-0.5, 2.7, 6.9], at: [0.08, 2.12, 0] },
    steps: [
      { c: '嘴巴把气袋吹满，手臂再压着它；双手在下面的旋律管上按孔，长长的低音管靠在肩上。|The mouth fills the bag and the arm squeezes it. Both hands finger the chanter below, while the long drones rest on the shoulder.', chain: 0 },
      P.step('透视看旋律管的顶端：小小的双簧片藏在木座里，气袋的风让它不停拍打。|Look inside the top of the chanter: a small double reed is hidden in the wooden socket, and air from the bag keeps it beating.', 1, FCH, [0.14, 0, 0], [-0.3, 0.2, 1.15], { xray: true }),
      { c: '透视看：蓝点是气袋里的空气，同时送进旋律管和三根低音管。|Inside, the blue dots are the air in the bag. It feeds the chanter and all three drones at the same time.', chain: 2, xray: true },
      { c: '低音管从顶端传出不变的长音，旋律从下面打开的孔传出来，两种声音叠在一起。|The drones send steady notes from their tops while the tune leaves the open holes below, and the two blend together.', chain: 3, cam: [1.7, 3.6, 5.7], at: [0.25, 2.5, 0] },
      { c: '点音符试试：只有九个音，低音一直陪着。|Try the notes: only nine of them, always with the drones underneath.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, bk = W.ebony(), iv = W.ivory(), sil = W.silver();
      K.stage({ paint: '#cfdde4', floor: '#8f7a5e', kind: 'wood' });
      /* a made-up tartan */
      var tartan = P.paint(512, 512, function (g, w, h) {
        g.fillStyle = '#1f4a38'; g.fillRect(0, 0, w, h);
        var st = [[0, 60, '#152a55'], [90, 14, '#0c1420'], [150, 60, '#152a55'], [206, 6, '#d8b23a'], [30, 6, '#b5262b'], [230, 26, '#0c1420'], [176, 8, '#b5262b']];
        [0, 1].forEach(function (v) { for (var o = 0; o < w; o += 256) st.forEach(function (s) { g.globalAlpha = 0.62; g.fillStyle = s[2]; if (v) g.fillRect(o + s[0], 0, s[1], h); else g.fillRect(0, o + s[0], w, s[1]); }); });
        g.globalAlpha = 0.16; g.strokeStyle = '#fff'; g.lineWidth = 1; for (var i = -h; i < w; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); }
      }, { roughness: 0.95 });
      tartan.map.repeat.set(3, 1.6);
      /* the bag: a pear lying on its side, narrow neck at the lower left where the chanter goes in */
      var gb = P.frame(K, [-0.58, 1.62, 0.36], [1, 0.12, -0.3], [-0.12, 1, 0]);
      var bag = K.group(null, { p: gb }), prof = [[0.001, -0.075], [0.07, -0.065], [0.11, -0.04], [0.13, 0.0], [0.15, 0.1], [0.2, 0.26], [0.33, 0.48], [0.45, 0.75], [0.5, 1.02], [0.47, 1.3], [0.36, 1.55], [0.2, 1.72], [0.02, 1.78]];
      var sm = K.curve(prof.map(function (q) { return [q[0], q[1], 0]; })).getPoints(50).map(function (q) { return [q.x, q.y]; });
      P.turned(K, bag, sm, tartan, { shell: true, seg: 56, rings: 11 }); bag.scale.z = 0.78;
      K.tube(sm.filter(function (q, i) { return i % 3 === 0 && q[0] > 0.12; }).map(function (q) { return [q[1], -q[0] - 0.005, 0]; }), 0.018, W.felt('#d8b23a'), { p: bag });
      P.bind(K, gb, 0.03, 0.07, 0.135, W.felt('#c79a3a'));
      /* chanter: stock, slim conical pipe, round sole at the bottom */
      var G = P.frame(K, FCH[0], FCH[1], FCH[2]); P.stretch(K, G, false, 0.6);
      P.turned(K, G, [[0.09, -0.04], [0.115, -0.02], [0.118, 0.2], [0.105, 0.24], [0.09, 0.245]], bk, { shell: true }); P.band(K, G, 0.21, 0.05, 0.125, iv);
      var ch = [[0.05, 0.2], [0.075, 0.25], [0.088, 0.29], [0.064, 0.34], [0.066, 0.4], [0.082, 1.0], [0.098, 1.42], [0.1, 1.5]];
      P.turned(K, G, ch, bk, { shell: true, rings: 8 }); P.turned(K, G, [[0.1, 1.48], [0.2, 1.485], [0.21, 1.51], [0.2, 1.535], [0.07, 1.54]], iv);
      P.reed(K, G, [0.02, 0, 0], 0.16, 0.05, 0.02, { gap: 0.014 }); K.rod([0.18, 0, 0], [0.32, 0, 0], 0.018, W.brass(), { p: G }); K.torus(0.028, 0.008, W.felt('#b3261e'), [0.17, 0, 0], { p: G, ry: Math.PI / 2 });
      var Rf = function (x) { return P.rad(ch, x); };
      bhx.forEach(function (x, i) { if (i) P.hole(K, G, x, 0, Rf(x), 0.028, { rim: '#4a3b31' }); else P.hole(K, G, x, Math.PI, Rf(x), 0.03, { rim: '#4a3b31' }); });
      [-0.8, 0.8].forEach(function (a) { P.hole(K, G, 1.42, a, 0.098, 0.024, { rim: '#4a3b31' }); });
      /* pipes tied into the bag. each has a stock with a reed inside, combed rings and ivory mounts */
      var pipe = function (at, dir, L, parts, r) {
        var g = P.frame(K, at, dir, [0, 0.2, 1]);
        P.turned(K, g, [[r * 1.1, -0.25], [r * 1.35, -0.2], [r * 1.4, 0.14], [r * 1.2, 0.2], [r * 0.9, 0.21]], bk, { shell: true }); P.band(K, g, 0.16, 0.06, r * 1.5, iv);
        var top = K.group(null, { p: g }), x = 0.2;
        for (var i = 0; i < parts; i++) {
          var x1 = 0.2 + (L - 0.2) * (i + 1) / parts, tg = i === parts - 1 ? top : g, last = i === parts - 1;
          var pr = [[r * 0.72, x], [r, x + 0.02], [r * 1.35, x + 0.05], [r * 1.4, x + 0.09], [r * 0.95, x + 0.14], [r * 0.85, x + 0.18]];
          var m = 7, a = x + (x1 - x) * 0.42, b = x1 - (last ? 0.2 : 0.1); for (var k = 0; k <= m; k++) { var u = a + (b - a) * k / m; pr.push([r * 1.02, u], [r * 1.12, u + 0.012], [r * 1.02, u + 0.024]); }
          if (last) pr.push([r * 1.1, x1 - 0.17], [r * 1.75, x1 - 0.1], [r * 1.8, x1 - 0.05], [r * 1.35, x1 - 0.01]); else pr.push([r * 1.2, x1 - 0.06], [r * 1.25, x1 - 0.03], [r * 0.8, x1]);
          P.turned(K, tg, pr, bk, { shell: true, rings: 6 }); P.band(K, tg, x + 0.07, 0.06, r * 1.5, iv);
          if (last) P.turned(K, tg, [[r * 1.4, x1 - 0.02], [r * 1.55, x1], [r * 1.3, x1 + 0.03], [r * 0.6, x1 + 0.035], [r * 0.5, x1 - 0.05]], iv); else { P.band(K, tg, x1 - 0.03, 0.05, r * 1.32, sil); K.cyl(r * 0.6, r * 0.6, 0.16, iv, [x1, 0, 0], { p: g, rz: Math.PI / 2 }); }
          x = x1 + (last ? 0 : 0.03);
        }
        /* drone reed: a cane tube with one cut tongue */
        K.rod([-0.16, 0, 0], [0.12, 0, 0], r * 0.42, W.bamboo('#d9b565'), { p: g }); var tg2 = K.group([0.08, r * 0.46, 0], { p: g }); K.box(0.2, 0.012, r * 0.5, W.bamboo('#eed08a'), [-0.1, 0.01, 0], { p: tg2, r: 0 });
        K.on(function (S) { tg2.rotation.z = -S.amp * 0.12 * (0.5 + 0.5 * Math.sin(S.vib * 0.5)); top.position.x = (S.adj - 1) * 0.5; });
        P.air(K, g, [[0, 0, 0], [L, 0, 0]], r * 0.6, { mode: 'closed', wa: 0.15, count: 90, size: 0.12, ws: 0.1 });
        K.sound([L + 0.06, 0, 0], { p: top, axis: 'x', move: [0.5, 0, 0], r0: 0.08, r1: 0.42, n: 2, color: '#3b7fc4' });
        g.top = top; return g;
      };
      var ds = [pipe([0.62, 2.18, -0.16], [0.36, 1, -0.16], 2.02, 3, 0.075), pipe([0.3, 2.2, -0.02], [0.13, 1, -0.1], 1.42, 2, 0.068), pipe([0.0, 2.12, 0.08], [-0.08, 1, -0.06], 1.36, 2, 0.068)];
      /* silk cord and tassels between the drones */
      var A = [[0.02, 3.05, 0.1], [0.42, 3.1, -0.02], [0.96, 3.12, -0.2]], cord = W.felt('#b3202a');
      K.tube([A[0], [0.18, 2.84, 0.1], A[1]], 0.02, cord); K.tube([A[1], [0.7, 2.84, -0.02], A[2]], 0.02, cord);
[A[0], A[2]].forEach(function (a, n) {
        var g = K.group([a[0] + (n ? 0.1 : -0.06), a[1] - 0.02, n ? -0.1 : 0.19]); K.rod([0, 0, 0], [0, -0.22, 0], 0.014, cord, { p: g }); K.ball(0.05, cord, [0, -0.25, 0], { p: g }); K.cyl(0.036, 0.05, 0.06, cord, [0, -0.31, 0], { p: g });
        for (var i = 0; i < 18; i++) { var q = i * 2.4, d = 0.045 * Math.sqrt((i + 1) / 18); K.rod([Math.cos(q) * d * 0.7, -0.32, Math.sin(q) * d * 0.7], [Math.cos(q) * d * 1.5, -0.62, Math.sin(q) * d * 1.5], 0.01, cord, { p: g, cast: false }); }
        K.on(function (S) { g.rotation.z = Math.sin(S.t * 1.6 + n) * 0.05; });
      });
      /* the elbow and upper arm that press on the bag */
      var arm = K.group(null), slv = K.m.fabric('#2b2f3d'); P.limb(K, arm, [1.08, 0.74, 0.44], [1.33, 1.3, 0.3], 0.14, 0.16, slv); P.limb(K, arm, [1.33, 1.3, 0.3], [2.9, 4.6, -1.0], 0.16, 0.24, slv);
      K.on(function (S) { arm.position.x = -0.07 * S.amp; });
      /* blowpipe and mouth */
      var gp = P.frame(K, [-0.3, 1.96, 0.26], [-0.5, 1, 0.32], [0, 0.2, 1]);
      P.turned(K, gp, [[0.09, -0.16], [0.1, 0.12], [0.08, 0.15], [0.055, 0.17], [0.075, 0.2], [0.095, 0.24], [0.062, 0.3], [0.052, 0.5], [0.05, 0.72], [0.078, 0.78], [0.05, 0.82], [0.038, 0.9], [0.032, 1.08]], bk, { shell: true }); P.band(K, gp, 0.12, 0.05, 0.108, iv); P.turned(K, gp, [[0.05, 0.8], [0.055, 0.83], [0.036, 0.9], [0.036, 1.08], [0.02, 1.09]], iv);
      P.mouth(K, gp, [1.12, 0, 0], [0.2, 0, 0], 1.3);
      /* hands; the upper arm also squeezes the bag */
      var tip = function (x) { return [x, Rf(x), 0]; };
      var up = P.hand(K, G, bhx.slice(1, 4).map(tip), [0, 1, 0], [0, -0.1, -1], { s: 0.8, cuff: '#2b2f3d', arm: [-0.12, 0.1, -1], armLen: 1.1, thumb: [0.44, -0.07, 0] });
      var lo = P.hand(K, G, bhx.slice(4).map(tip), [0, 1, 0], [0, -0.1, 1], { s: 0.8, cuff: '#2b2f3d', arm: [0.2, -0.2, 1], thumb: [1.0, -0.09, 0] });
      var c = P.control(K, S, { closed: 68, span: 24, steps: [0, 2, 4, 6, 7, 9, 11, 12, 14], N: 8, x: bhx, start: 0.24, end: 1.5, hands: [[up, 1, 3], [lo, 4, 4]], g: G, hw: 0.12 });
      P.air(K, G, [[0.24, 0, 0], [1.5, 0, 0]], 0.05, { mode: 'cone', len: c.len, wa: 0.2, size: 0.12, count: 160, ws: 0.12 });
      P.leave(K, G, c, 0.24, 1.5, 0.12); K.sound([1.54, 0, 0], { p: G, axis: 'x', move: [0.3, 0, 0], r0: 0.12, r1: 0.45, n: 2 });
      /* air in the bag */
      var ba = K.particles(170, '#1c8fe0', 0.12, function (i, v, S) { var u = H.frac(H.rnd(i) + S.t * 0.05 * (0.3 + S.amp)), x = 0.08 + u * 1.55, r = P.rad(sm, x) * 0.85 * Math.sqrt(H.rnd(i + 9)), a = H.rnd(i + 4) * 6.283 + S.t * 0.4; v.set(x, Math.cos(a) * r, Math.sin(a) * r * 0.75); }, { p: gb, tex: 'soft' });
      ba.material.depthTest = false; ba.renderOrder = 6; K.onlyXray(ba);
      K.on(function (S) { var q = 1 - 0.05 * S.amp + 0.012 * Math.sin(S.t * 1.6); bag.scale.y = q; bag.scale.z = 0.78 * (2 - q); });
      K.hitBox(1.5, 0.9, 0.7, [0.95, 0, 0], 'LA', { p: gb }); ds.forEach(function (d, i) { K.hitBox(1.4, 0.24, 0.24, [0.8, 0, 0], ['LA', 'D', 'E'][i], { p: d }); });
      K.label('吹管|Blowpipe', [-0.85, 2.72, 0.6]); K.label('气袋|Bag', [0.55, 1.5, 0.5]); K.label('低音管|Drones', [1.1, 3.75, -0.2]);
      P.tag(K, G, '旋律管|Chanter', [1.4, 0.2, 0]); P.tag(K, G, '双簧片|Double reed', [0.06, 0.16, 0], { xray: true });
    }
  });

  /* ================= harmonica ================= */
  var hmB = [60, 64, 67, 72, 76, 79, 84, 88, 91, 96], hmD = [62, 67, 71, 74, 77, 81, 83, 86, 89, 93];
  var hmFind = function (m) {
    var i = hmB.indexOf(m); if (i >= 0) return { h: i, blow: true, bend: 0 };
    i = hmD.indexOf(m); if (i >= 0) return { h: i, blow: false, bend: 0 };
    var best = null; hmD.forEach(function (q, h) { if (q > m && q - m <= 3 && (!best || q - m < best.bend)) best = { h: h, blow: false, bend: q - m }; }); hmB.forEach(function (q, h) { if (q > m && h > 5 && q - m <= 3 && (!best || q - m < best.bend)) best = { h: h, blow: true, bend: q - m }; });
    return best || { h: 9, blow: true, bend: 0 };
  };
  H.item({
    id: 'harmonica', fam: 'wind', region: 'eu', e: '🎵', n: '口琴|Harmonica',
    what: '能放进口袋的小乐器：吹有声音，吸也有声音。这里是最常见的十孔口琴。|A pocket-sized instrument that sounds both when you blow and when you breathe in. This is the common ten-hole kind.',
    how: '每个孔里有两片小铜簧，一片吹气时响，一片吸气时响。簧片一头固定，另一头在一条刚好够大的缝里来回摆，把气流切成一股一股，这叫“自由簧”。音高由簧片决定：长而重的低，短而轻的高，几乎和管子无关。两边的金属盖板把声音送到后面。|Each hole holds two small brass reeds, one that answers when you blow and one when you draw. A reed is fixed at one end and swings through a slot just big enough for it, chopping the air into puffs: a "free reed". The reed itself sets the pitch, long and heavy for low, short and light for high. The metal covers send the sound out at the back.',
    nums: [['音域|Range', 'C4–C7（C 调十孔）|C4–C7 (ten-hole in C)'], ['簧片|Reeds', '20 片|20'], ['长度|Length', '约 10 cm|about 10 cm']],
    when: '约 1820 年代|about the 1820s', year: 1825, place: ['特罗辛根, 德国|Trossingen, Germany', 48.08, 8.64],
    hist: '十八世纪，中国笙的自由簧在欧洲引起了兴趣。1820 年代，德国和奥地利出现了最早的口琴，发明人没有定论。1850 年代起，德国特罗辛根的作坊大量生产，口琴便宜又好带，很快传遍世界，成了美国蓝调和民谣的常客。|In the 18th century the free reeds of the Chinese sheng caught the interest of Europeans. The first mouth organs of this kind appeared in Germany and Austria in the 1820s; who came first is not certain. From the 1850s workshops in Trossingen, Germany, made them in huge numbers. Cheap and easy to carry, they spread worldwide and found a home in American blues and folk music.',
    famous: ['《哦，苏珊娜》（福斯特）|Oh! Susanna (Stephen Foster)', '《口琴与乐队浪漫曲》（沃恩·威廉斯）|Romance for harmonica, strings and piano (Vaughan Williams)', '蓝调即兴|Blues improvisation'],
    facts: ['十孔口琴低音区少了 F 和 A，高手改变口形把音“压低”，就能吹出来。|A ten-hole harmonica in C has no low F or A, but good players "bend" a drawn note down to reach them.', '1965 年，美国宇航员在太空中吹过口琴。|In 1965 an American astronaut played a harmonica in space.'],
    care: '吹之前漱口，吹完把孔朝下轻轻拍出水。不要泡水，也不要和别人共用。|Rinse your mouth before playing, then tap the water out with the holes facing down. Do not soak it, and do not share it.',
    quiz: [
      ['口琴吸气时会怎样？|What happens when you breathe in through it?', ['也会响|It sounds too', '没有声音|Nothing', '会坏掉|It breaks'], 0, '每个孔有一片吹的簧、一片吸的簧。|Each hole has one reed for blowing and one for drawing.'],
      ['口琴的音高由什么决定？|What sets the pitch of each note?', ['盖板的颜色|The colour of the cover', '簧片的长短和轻重|How long and heavy the reed is', '嘴张多大|How wide you open your mouth'], 1, '长而重的簧片摆得慢，音低。|A long, heavy reed swings slowly and sounds low.'],
      ['哪种中国乐器和口琴用同一类簧？|Which Chinese instrument uses the same kind of reed?', ['二胡|Erhu', '鼓|Drum', '笙|Sheng'], 2, '笙用的也是自由簧。|The sheng also uses free reeds.']
    ],
    wiki: ['Harmonica', '口琴'], media: 'harmonica instrument',
    voice: { type: 'sustain', h: [0.9, 0.85, 0.6, 0.62, 0.4, 0.34, 0.26, 0.2, 0.14, 0.12, 0.08, 0.06, 0.05], formants: [[2200, 2, 0.8], [3800, 3, 0.6]], roll: 6500, vib: [5.2, 9, 0.25], attack: 0.03, release: 0.07, noise: 0.012, noiseF: 4200, chiff: 0.03, trem: [5.2, 0.1] },
    range: [60, 96], key: 0, maxPads: 15, base: 72, padFrom: 60,
    adj: { kind: 'bar', n: '簧片长度|Reed length' },
    tune: { n: '《哦，苏珊娜》（福斯特）|Oh! Susanna (Stephen Foster)', bpm: 132, seq: 'C5:.5 D5:.5 E5 G5 G5:1.5 A5:.5 G5 E5 C5:1.5 D5:.5 E5 E5 D5 C5 D5:3 C5:.5 D5:.5 E5 G5 G5:1.5 A5:.5 G5 E5 C5:1.5 D5:.5 E5 E5 D5 D5 C5:4' },
    chain: ['吹气吸气|Blow & draw', '铜簧片|Brass reeds', '气流穿缝|Air through the slot', '后面传出|Out at the back', '变音高|Change pitch'],
    view: { cam: [0.5, 3.7, 5.0], at: [0.02, 1.98, 0.05] },
    steps: [
      { c: '嘴唇对准一个孔，吹或者吸；两只手捧着口琴，打开、合拢可以改变音色。|The lips cover one hole and blow or draw. The two hands cup the harmonica, and opening or closing them changes the tone.', chain: 0 },
      { c: '透视看：每个孔有两片铜簧。响的那一片在缝里来回摆，每秒几百次。|Look inside: every hole has two brass reeds. The one that is sounding swings through its slot hundreds of times a second.', chain: 1, xray: true, cam: [0.35, 2.75, 3.0], at: [0.02, 2.1, 0.1] },
      { c: '蓝点是空气：吹时从嘴里穿过缝隙往外走，吸时从外面往嘴里走。簧片越靠右越短，音越高。|The blue dots are air. Blowing sends it out through the slot; drawing pulls it in. The reeds get shorter to the right and the notes get higher.', chain: 2, xray: true, cam: [-0.4, 2.5, 4.5], at: [0.02, 2.0, 0.05] },
      { c: '声音从盖板后面的开口传出去。手一开一合，就有“哇哇”的效果。|The sound leaves through the open back of the covers. Opening and closing the hands makes a "wah-wah".', chain: 3, cam: [1.9, 1.75, 4.4], at: [0.02, 1.85, 0] },
      { c: '点音符试试，看嘴巴移到哪个孔、是吹还是吸。低音的 F 和 A 要“压音”才有。|Try the notes: see which hole the mouth moves to, and whether it blows or draws. The low F and A need a "bend".', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, brs = W.brass(), sil = W.silver({ color: '#eef1f5', roughness: 0.14 });
      K.stage({ paint: '#ecdcc6', floor: '#a36b3c', kind: 'rug', rug: '#26476b', trim: '#e9c67d' });
      var G = K.group([0, 2.1, 0]); G.rotation.set(0.12, -0.2, 0.05);
      var LX = 2.75, st = 0.236, X = function (h) { return (h - 4.5) * st; }, D = 0.76, top = D / 2;
      /* comb: a wooden block with ten channels open at the mouth side (up) */
      var red = W.rosewood({ color: '#d98a6a' }), i;
      var comb = K.group(null, { p: G }); K.box(LX, 0.16, 0.2, red, [0, -top + 0.08, 0], { p: comb, r: 0.02 });
      for (i = 0; i <= 10; i++) K.box(0.052, D - 0.1, 0.2, red, [(i - 5) * st, 0.05, 0], { p: comb, r: 0.008 });
      [-1, 1].forEach(function (s) { K.box((LX - 10 * st) / 2 + 0.02, D, 0.2, red, [s * (5 * st + (LX - 10 * st) / 4), 0, 0], { p: comb, r: 0.02 }); });
      K.shell(comb); K.box(10 * st, 0.02, 0.18, K.m.matte('#120a06'), [0, 0.06, 0], { p: G, r: 0, shell: true });
      /* two brass reed plates with rounded ends */
      [1, -1].forEach(function (s) { K.box(LX + 0.06, D + 0.03, 0.03, W.brass({ color: '#d9a94a' }), [0, 0, s * 0.117], { p: G, r: 0.012, shell: true }); });
      /* twenty reeds: front plate = blow, back plate = draw. Slots drawn in dark, reeds riveted at one end */
      var reeds = { b: [], d: [] };
      for (i = 0; i < 10; i++) [1, -1].forEach(function (s) {
        var len = 0.6 - i * 0.032, z = s * 0.137, piv = s > 0 ? -1 : 1, y0 = piv * 0.3;
        var sl = K.box(0.1, len, 0.006, K.m.matte('#2a1a08'), [X(i), y0 - piv * len / 2, s > 0 ? 0.1345 : -0.165], { p: G, r: 0 }); K.onlyXray(sl);
        var g = K.group([X(i), y0, z + s * 0.012], { p: G }); K.box(0.082, len, 0.012, W.brass({ color: '#ffd978', roughness: 0.16 }), [0, -piv * len / 2, 0], { p: g, r: 0.002 }); K.cyl(0.03, 0.03, 0.03, brs, [0, piv * 0.02, 0], { p: g, rx: Math.PI / 2, seg: 14 });
        var r = { g: g, a: 0, s: s, piv: piv }; reeds[s > 0 ? 'b' : 'd'].push(r); K.onlyXray(g);
      });
      /* curved cover plates, open at the back (down) */
      var sec = [[0.13, 0.33], [0.16, 0.335], [0.215, 0.31], [0.27, 0.22], [0.305, 0.08], [0.315, -0.08], [0.3, -0.24], [0.27, -0.36], [0.285, -0.4]];
      var sc = K.curve(sec.map(function (q) { return [q[0], q[1], 0]; })).getPoints(40);
      [1, -1].forEach(function (s) {
        var pos = [], uv = [], idx = [], n = sc.length, M = 40;
        for (var a = 0; a <= M; a++) for (var b = 0; b < n; b++) { var u = a / M * 2 - 1, e = Math.pow(Math.max(0, (Math.abs(u) - 0.9) / 0.1), 2), z = 0.13 + (sc[b].x - 0.13) * (1 - 0.75 * e); pos.push(u * 1.3, sc[b].y, s * z); uv.push(a / M, b / n); }
        for (a = 0; a < M; a++) for (b = 0; b < n - 1; b++) { var k = a * n + b; idx.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); }
        var ge = new T.BufferGeometry(); ge.setIndex(idx); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.computeVertexNormals();
        K.mesh(ge, W.silver({ color: '#eef1f5', roughness: 0.14, side: T.DoubleSide }), null, { p: G, shell: true });
        [-1, 1].forEach(function (q) { K.cyl(0.035, 0.035, 0.03, brs, [q * 1.335, 0.05, s * 0.14], { p: G, rx: Math.PI / 2, seg: 16 }); });
      });
      /* hole numbers and a pressed frame on the front cover */
      for (i = 0; i < 10; i++) K.text(String(i + 1), 0.15, 0.13, [X(i), 0.235, 0.283], { p: G, rx: -0.38, color: '#3d4350' });
      var orn = K.m.metal('#8d949f'); [[-0.02, 0.318], [-0.27, 0.303]].forEach(function (q) { K.rod([-0.95, q[0], q[1]], [0.95, q[0], q[1]], 0.007, orn, { p: G }); });
      [-1, 1].forEach(function (q) { K.tube([[q * 0.95, -0.02, 0.318], [q * 1.05, -0.06, 0.318], [q * 1.08, -0.145, 0.315], [q * 1.05, -0.23, 0.308], [q * 0.95, -0.27, 0.303]], 0.007, orn, { p: G }); K.torus(0.05, 0.007, orn, [q * 0.75, -0.145, 0.318], { p: G }); });
      for (i = -5; i <= 5; i++) { var dm = K.torus(0.035, 0.006, orn, [i * 0.11, -0.145, 0.318], { p: G }); dm.scale.y = 1.7; }
      /* the mouth above the holes, facing down; it slides to the hole that sounds */
      var gm = K.group([X(3), top + 0.1, 0], { p: G }), lipG = K.group(null, { p: gm, ry: Math.PI / 2 });
      K.lips([0, 0, 0], [0, -0.2, 0], { p: lipG, s: 1.5 }); lipG.children[lipG.children.length - 1].visible = false;
      K.on(function (S) { lipG.visible = !S.xray; });
      /* hands cup the two ends */
      var lh = P.hand(K, G, [[-1.02, -0.05, 0.33], [-1.12, -0.14, 0.32], [-1.22, -0.22, 0.31]], [0, 0, 1], [-0.45, -1, 0], { s: 1.05, cuff: '#2f6b57', arm: [-0.2, -1, 0.1], reach: 0.36, armLen: 0.8 });
      var rh = P.hand(K, G, [[1.02, -0.05, 0.33], [1.12, -0.14, 0.32], [1.22, -0.22, 0.31]], [0, 0, 1], [0.45, -1, 0], { s: 1.05, cuff: '#2f6b57', arm: [0.2, -1, 0.1], reach: 0.36, armLen: 0.8 });
      var cur = hmFind(S.note), gx = X(cur.h);
      K.onHit(function (pad, S) { cur = hmFind(pad.m != null ? pad.m : S.note); gx = X(cur.h); var r = reeds[cur.blow ? 'b' : 'd'][cur.h]; r.a = 1; });
      K.on(function (S) {
        gm.position.x += (gx - gm.position.x) * (S.force ? 1 : Math.min(1, S.dt * 14));
        gm.position.y = top + 0.1 + (cur.blow ? 0 : 0.03) * S.amp;
        ['b', 'd'].forEach(function (k) { reeds[k].forEach(function (r, h) { var on = h === cur.h && (k === 'b') === cur.blow; r.a = on ? S.amp : 0; r.g.rotation.x = r.a * 0.2 * Math.sin(S.vib); r.g.scale.y = 1 + (S.adj - 1) * 0.8; }); });
        var wah = S.step === 3 ? Math.sin(S.t * 5) * 0.5 + 0.5 : 0.15; rh.g.rotation.y = wah * 0.14; rh.g.position.z = wah * 0.1;
      });
      /* air: mouth -> channel -> through the slot -> out behind the cover (or the other way when drawing) */
      var path = {}; [1, -1].forEach(function (s) { path[s] = K.curve([[0, top + 0.12, 0], [0, 0.25, 0], [0, 0.02, 0.02 * s], [0, -0.05, 0.16 * s], [0, -0.2, 0.24 * s], [0, -0.75, 0.3 * s]]); });
      var ap = K.particles(80, '#1c8fe0', 0.13, function (i, v, S) { if (S.amp < 0.04) return false; var u = H.frac(S.t * 0.9 + i / 80); if (!cur.blow) u = 1 - u; path[cur.blow ? 1 : -1].getPointAt(u, v); v.x += gx + (H.rnd(i) - 0.5) * 0.12; v.z += (H.rnd(i + 5) - 0.5) * 0.06; }, { p: G, tex: 'soft', o: 0.95 });
      ap.material.depthTest = false; ap.renderOrder = 8; K.onlyXray(ap);
      var bp = K.particles(16, '#35a7f0', 0.12, function (i, v, S) { if (S.amp < 0.04) return false; var u = H.frac(S.t * 2 + i / 16); if (!cur.blow) u = 1 - u; v.set(gx + (H.rnd(i) - 0.5) * 0.12, top + 0.22 - u * 0.22, 0.14 + (H.rnd(i + 3) - 0.5) * 0.05); }, { p: G, tex: 'spark' }); bp.material.depthTest = false;
      var mark = K.torus(0.1, 0.014, K.m.glow('#ff8a1f', 0.8), [0, top + 0.01, 0.13], { p: G }); K.on(function (S) { mark.position.set(gx, 0.235, 0.3); mark.visible = S.amp > 0.04; });
      K.sound([0, -top - 0.05, 0], { p: G, axis: 'y', move: [0, -0.8, 0.5], r0: 0.3, r1: 1.05 });
      for (i = 0; i < 10; i++) { K.hitBox(st * 0.95, 0.42, 0.4, [X(i), 0.22, 0.2], { m: hmB[i] }, { p: G }); K.hitBox(st * 0.95, 0.4, 0.4, [X(i), -0.2, 0.2], { m: hmD[i] }, { p: G }); }
      P.tag(K, G, '吹气簧片|Blow reeds', [-0.9, -0.05, 0.3], { xray: true });
      P.tag(K, G, '吸气簧片（后面）|Draw reeds (behind)', [0.85, 0.3, -0.25], { xray: true });
      P.tag(K, G, '孔（1–10）|Holes 1–10', [-0.75, 0.5, 0.1]);
      P.tag(K, G, '金属盖板|Metal cover', [0.45, -0.42, 0.36]);
    }
  });

  /* ================= duduk ================= */
  var FDD = [[0.5, 3.8, -0.3], [-0.25, -1, 0.3], [-0.12, 0.3, 1]];
  var ddx = [1.5, 1.62, 1.74, 1.96, 2.18, 2.44, 2.66, 2.88, 3.1];
  H.item({
    id: 'duduk', fam: 'wind', region: 'asia', e: '🍑', n: '杜杜克管|Duduk',
    what: '亚美尼亚的杏木双簧管，簧片又宽又长。声音温暖、低沉，像人在轻轻地唱，常用来表达思念。|An Armenian pipe of apricot wood with a very wide, long double reed. Its warm, low, almost human voice is often used for songs of longing.',
    how: '簧片是一段压扁的芦苇管，两片软软地一开一合。木管里面是直筒形，加上大簧片这一头像是封住的，所以虽然只有三十几厘米长，音却很低，也没有刺耳的高泛音。嘴唇松一点紧一点，就能让音滑来滑去。|The reed is a length of cane pressed flat at one end, and its two soft lips open and shut. The bore is a straight cylinder that acts as if closed at the reed end, so a pipe of only 30-odd centimetres sounds very low and has few harsh overtones. Relaxing or tightening the lips slides the note up and down.',
    nums: [['音域|Range', '约十度多一点，如 F♯3–B4|a little over an octave, such as F♯3–B4'], ['长度|Length', '约 28–40 cm|about 28–40 cm'], ['指孔|Holes', '前 8 个，后面 1 个左右|8 in front, usually 1 behind'], ['簧片|Reed', '约 10 cm 长|about 10 cm long']],
    when: '一千五百多年前|over 1,500 years ago', year: 400, place: ['埃里温, 亚美尼亚|Yerevan, Armenia', 40.18, 44.51],
    hist: '高加索一带很早就有这种管子，确切起源已难考证，邻近地区也有相似的 balaban、mey，和中国的管子也是近亲。在亚美尼亚，它陪伴婚礼、节日和葬礼。2005 年亚美尼亚杜杜克音乐被联合国教科文组织列为非物质文化遗产代表作。|Pipes like this are very old in the Caucasus, though their exact beginning is unknown. Neighbours play the related balaban and mey, and the Chinese guan is a cousin. In Armenia it accompanies weddings, feasts and funerals. UNESCO proclaimed Armenian duduk music a masterpiece of intangible heritage in 2005.',
    famous: ['《Dle Yaman》（亚美尼亚民歌）|Dle Yaman (Armenian folk song)', '亚美尼亚民间舞曲和婚礼音乐|Armenian folk dances and wedding music', '许多电影配乐|Many film scores'],
    facts: ['传统上两个人一起吹：一个吹旋律，另一个用循环换气吹一条不断的长音，叫“dam”。|Traditionally two people play together: one has the tune while the other holds an unbroken drone, the dam, using circular breathing.', '亚美尼亚人也叫它 tsiranapogh，意思是“杏木号”。|Armenians also call it tsiranapogh, "apricot-wood horn".'],
    care: '簧片吹前滴几滴水，等它慢慢张开；吹完套上小帽压平。木管偶尔抹一点油，远离暖气。|Put a few drops of water in the reed and wait for it to open; afterwards slip on its cap to keep it flat. Oil the wood now and then and keep it away from heaters.',
    quiz: [
      ['杜杜克管传统上用什么木头？|What wood is a duduk traditionally made of?', ['杏木|Apricot', '竹子|Bamboo', '松木|Pine'], 0, '杏木声音柔和温暖。|Apricot wood gives a soft, warm tone.'],
      ['两个人合奏时，第二个人吹什么？|When two play together, what does the second do?', ['打鼓|Drum', '吹不断的长音|Hold a long drone', '唱歌|Sing'], 1, '那条长音叫 dam。|That steady note is called the dam.'],
      ['它的簧片有什么特别？|What is special about its reed?', ['用铁做的|It is iron', '小得看不见|Too tiny to see', '又宽又长|It is very wide and long'], 2, '大约十厘米长，比双簧管的大得多。|About ten centimetres long, far bigger than an oboe\'s.']
    ],
    wiki: ['Duduk', '杜读管'], media: 'duduk armenian instrument', rec: 'File:Sound of Armenian Duduk.ogg',
    voice: { type: 'sustain', h: [1, 0.42, 0.62, 0.3, 0.26, 0.14, 0.12, 0.08, 0.05, 0.03], formants: [[600, 2, 0.7], [1400, 3, 0.5]], roll: 3000, vib: [5, 26, 0.25], attack: 0.09, release: 0.16, noise: 0.022, noiseF: 1900, chiff: 0.03, scoop: [70, 0.14] },
    range: [54, 71], key: 7, maxPads: 15, base: 62,
    adj: { kind: 'length', n: '管长|Pipe length' },
    tune: { n: '原创小段（缓慢、思念）|Short original phrase, slow and longing', bpm: 58, seq: 'E4:2 F#4:.5 E4:.5 D4 E4:2 -:.5 G4:.5 A4 G4:.5 F#4:.5 E4:1.5 D4:.5 C4 D4:.5 E4:.5 B3:2.5 -:.5 B3:.5 C4:.5 D4 E4:.5 D4:.5 C4:.5 B3:.5 A3 B3:.5 G3:.5 F#3 E4:.5 D4:.5 B3:3' },
    chain: ['吹气按孔|Blow & finger', '宽大的双簧片|Wide double reed', '直筒空气柱|Air column', '声音传出|Sound', '变音高|Change pitch'],
    view: { cam: [0.7, 2.7, 5.75], at: [0.02, 2.14, 0.1] },
    steps: [
      { c: '嘴唇含住宽宽的簧片，两颊鼓起来，慢慢送气；两只手平平地盖住音孔。|The lips close round the wide reed, the cheeks fill and the breath goes in slowly. Both hands lie flat over the holes.', chain: 0 },
      P.step('近看簧片：一段压扁的芦苇管，中间有个小夹子控制开口大小。两片轻轻地开合。|A close look at the reed: a flattened cane tube with a small bridle that sets how far it opens. Its two lips open and shut softly.', 1, FDD, [0.45, 0, 0], [0.65, 0.4, 1.55]),
      { c: '透视看：里面是一条直直的圆筒，橙色驻波在簧片那头最强。盖住的孔越多，空气柱越长。|Inside is a plain straight cylinder. The orange standing wave is strongest at the reed. More covered holes make a longer air column.', chain: 2, xray: true, cam: [1.1, 2.7, 5.0], at: [0.02, 2.1, 0.1] },
      P.step('柔和的声音从打开的音孔和管尾传出去。嘴唇放松，音就往下滑。|The gentle sound leaves at the open holes and the end of the pipe. Relax the lips and the note slides down.', 3, FDD, [2.6, 0, 0], [-0.4, 0.6, 2.9]),
      { c: '点音符试试，听听它像不像人在哼歌。|Try the notes: does it sound like someone humming?', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, wd = W.maple({ color: '#e3d6cc' }), cane = W.bamboo('#dcb870', { side: T.DoubleSide });
      K.stage({ paint: '#ead8c0', floor: '#87583a', kind: 'rug', rug: '#8c2f24', trim: '#f0c987' });
      var G = P.frame(K, FDD[0], FDD[1], FDD[2]); P.stretch(K, G, false, 0.6);
      /* the great flat reed with darker cane bark, bridle and thread */
      P.reed(K, G, [0, 0, 0], 0.98, 0.17, 0.088, { mat: cane, gap: 0.045 });
      [0.36, 0.41].forEach(function (x) { K.torus(0.135, 0.013, W.rosewood(), [x, 0, 0], { p: G, ry: Math.PI / 2 }).scale.set(1.08, 0.62, 1); });
      [-1, 1].forEach(function (z) { K.ball(0.028, W.felt('#b32a2a'), [0.385, 0, z * 0.152], { p: G }); });
      P.bind(K, G, 0.97, 0.12, 0.092, W.felt('#7a2a1e'), { shell: false });
      /* the apricot-wood pipe */
      var body = [[0.09, 1.02], [0.15, 1.025], [0.172, 1.05], [0.176, 1.12], [0.16, 1.16], [0.152, 1.2], [0.158, 1.22], [0.152, 1.24], [0.15, 1.3], [0.148, 2.3], [0.15, 3.2], [0.156, 3.28], [0.15, 3.3], [0.158, 3.32], [0.165, 3.42], [0.16, 3.47], [0.14, 3.485], [0.085, 3.485], [0.08, 3.3]];
      P.turned(K, G, body, wd, { shell: true, seg: 48, rings: 10 });
      [1.09, 3.38].forEach(function (x) { P.turned(K, G, [[0.168, x - 0.018], [0.18, x], [0.168, x + 0.018]], W.rosewood(), { line: false }); });
      var Rf = function (x) { return P.rad(body, x); };
      ddx.forEach(function (x, i) { P.hole(K, G, x, i === 1 ? Math.PI : 0, Rf(x), 0.046, { rim: '#8a4a28' }); });
      /* reed cap hanging on its cord */
      var hang = K.group(null, { p: G }), wp = P.world(FDD, [1.2, 0, 0.16]), cg = K.group(wp);
      K.tube([[0, 0, 0], [-0.06, -0.22, 0.03], [-0.12, -0.42, 0.04]], 0.01, W.felt('#7a2a1e'), { p: cg }); var cap = K.box(0.2, 0.3, 0.09, W.rosewood(), [-0.13, -0.57, 0.04], { p: cg, r: 0.03 }); K.box(0.15, 0.02, 0.05, K.m.matte('#1a0d08'), [-0.13, -0.722, 0.04], { p: cg, r: 0 });
      K.on(function (S) { cg.rotation.z = Math.sin(S.t * 1.4) * 0.05; });
      var A = function (x) { return [x, Rf(x), 0]; };
      var up = P.hand(K, G, [ddx[0], ddx[2], ddx[3], ddx[4]].map(A), [0, 1, 0], [0, -0.1, -1], { s: 1.1, cuff: '#5a2430', arm: [0.45, -0.2, -1], thumb: [1.62, -0.15, 0] });
      var lo = P.hand(K, G, ddx.slice(5).map(A), [0, 1, 0], [0, -0.1, 1], { s: 1.1, cuff: '#5a2430', arm: [0.15, -0.3, 1], thumb: [2.6, -0.16, 0] });
      var mo = P.mouth(K, G, [0.05, 0, 0], [0.5, 0, 0], 1.75, 1), ck = [-1, 1].map(function (z) { return K.ball(0.1, W.skinTone(), [-0.12, -0.01, z * 0.13], { p: mo }); });
      var c = P.control(K, S, { closed: 54, span: 24, steps: [0, 1, 3, 5, 6, 8, 10, 12, 13, 15], N: 9, x: ddx, start: 0, end: 3.48, hands: [[lo, 5, 4]], g: G, y: 0.16,
        also: function (c) { [0, 2, 3, 4].forEach(function (h, i) { up.set(i, h < c.n ? 1 : 0); }); } });
      P.air(K, G, [[0.03, 0, 0], [3.46, 0, 0]], 0.075, { mode: 'closed', len: c.len, waves: c.waves, wa: 0.34, size: 0.14 });
      P.leave(K, G, c, 0, 3.48, 0.18);
      K.sound([3.5, 0, 0], { p: G, axis: 'x', move: [0.5, 0, 0], r0: 0.14, r1: 0.65, n: 3 });
      K.hitBox(0.3, 0.4, 0.4, [3.36, 0, 0], { m: 54 }, { p: G }); K.hitBox(0.9, 0.3, 0.4, [0.5, 0, 0], { m: 69 }, { p: G });
      K.on(function (S) { ck.forEach(function (b) { b.scale.setScalar(1 + 0.22 * S.amp); }); });
      P.tag(K, G, '宽簧片|Wide double reed', [0.25, 0.12, 0.2]);
      P.tag(K, G, '小夹子|Bridle', [0.4, 0.05, -0.2], { from: 1, to: 2 });
      P.tag(K, G, '杏木管|Apricot-wood pipe', [2.3, 0.28, 0]);
      K.label('簧片帽|Reed cap', cap);
    }
  });

  /* ================= didgeridoo ================= */
  var FDJ = [[1.02, 3.3, -0.55], [-1.95, -2.86, 1.35], [-0.25, 0.4, 1]];
  var djV = function (f, o) { return Object.assign({ type: 'sustain', h: [1, 0.5, 0.75, 0.55, 0.6, 0.5, 0.5, 0.42, 0.4, 0.32, 0.3, 0.24, 0.2, 0.17, 0.14, 0.11, 0.09, 0.07, 0.06, 0.05], formants: f, roll: 1900, attack: 0.05, release: 0.12, noise: 0.03, noiseF: 700, chiff: 0.04, vib: [3, 4, 0.2] }, o || {}); };
  H.item({
    id: 'didgeridoo', fam: 'wind', region: 'oc', e: '🪃', n: '迪吉里杜管|Didgeridoo',
    what: '澳大利亚北部原住民的长木管，用被白蚁蛀空的桉树干做成。只有一个低低的长音，却能变出无数种音色。|The long wooden trumpet of Aboriginal peoples in northern Australia, made from eucalyptus trunks hollowed out by termites. It has one deep drone, yet countless tone colours.',
    how: '没有簧片也没有孔。演奏者放松嘴唇，对着管口“噗噗”地颤动，管里的空气就跟着共鸣，发出低沉的长音。改变舌头和口腔的形状，会让不同的泛音突出来，像说“哇—喔—”。用脸颊存的气往外推，同时鼻子吸气，声音就能一直不断，这叫循环换气。|There is no reed and there are no holes. Relaxed lips buzz against the rim, and the air in the tube answers with a deep drone. Changing the shape of the tongue and mouth brings out different overtones, like saying "wah-oh". By pushing out air stored in the cheeks while sniffing in through the nose, the player never has to stop: this is circular breathing.',
    nums: [['基音|Drone note', '约 65–100 Hz（C2–G2）|about 65–100 Hz (C2–G2)'], ['长度|Length', '约 1–2 m|about 1–2 m'], ['指孔|Finger holes', '0 个|0']],
    when: '至少约一千年前|at least about 1,000 years ago', year: 1000, place: ['阿纳姆地, 澳大利亚|Arnhem Land, Australia', -12.6, 134.5],
    hist: '澳大利亚北部的岩画里有人吹长管的图像，学者估计至少有一千多年历史。它在仪式、歌唱和舞蹈中为歌手和拍板伴奏。东北阿纳姆地的雍古人叫它 yidaki，“迪吉里杜”是外来者取的名字，可能是模仿它的声音。|Rock paintings in northern Australia show people playing long pipes, and scholars think the tradition is at least about 1,000 years old. In ceremony it accompanies singers, dancers and clapsticks. The Yolŋu people of north-east Arnhem Land call theirs yidaki. "Didgeridoo" is an outsiders\' name, probably imitating the sound.',
    famous: ['原住民仪式歌舞（配拍板）|Aboriginal ceremonial song and dance, with clapsticks', '《大地的呼喊》（斯卡尔索普，含迪吉里杜管的版本）|Earth Cry (Peter Sculthorpe, version with didgeridoo)'],
    facts: ['挑树干时，工匠会敲一敲，听听里面是不是被白蚁蛀空了。|Makers tap a trunk and listen to find out whether termites have hollowed it.', '在一些社区，谁可以演奏、用什么图案都有规矩，应该尊重。这里画的只是普通的条纹和圆点。|In some communities there are rules about who may play and which designs may be used, and these deserve respect. The bands and dots here are plain decoration only.'],
    care: '避免暴晒和干裂，偶尔在里面抹一点油。蜂蜡吹口变硬时，用手捂暖再捏好。|Keep it out of hot sun so it does not crack, and oil the inside now and then. If the beeswax rim gets hard, warm it with your hands and reshape it.',
    quiz: [
      ['树干是谁挖空的？|Who hollowed out the trunk?', ['白蚁|Termites', '机器|A machine', '鸟|Birds'], 0, '白蚁吃掉中间的木心。|Termites eat away the heartwood.'],
      ['演奏者怎样让声音不断？|How does the player keep the sound going?', ['用气泵|With a pump', '循环换气|Circular breathing', '憋气一小时|Holding the breath for an hour'], 1, '脸颊往外推气，同时鼻子吸气。|The cheeks push air out while the nose sniffs air in.'],
      ['它有几个指孔？|How many finger holes does it have?', ['八个|Eight', '三个|Three', '没有|None'], 2, '变化都靠嘴唇、舌头和呼吸。|All the changes come from lips, tongue and breath.']
    ],
    wiki: ['Didgeridoo', '迪吉里杜管'], media: 'didgeridoo yidaki', rec: 'File:Didgeridoo sound.ogg',
    voice: djV([[500, 3, 1.2], [1300, 4, 0.8]]), base: 38,
    pads: [
      { k: 'drone', n: '嗡（长音）|Drone', m: 38, dur: 1.6 },
      { k: 'wah', n: '哇|Wah', m: 38, v: djV([[850, 4, 3.4], [1700, 5, 2.4]], { trem: [4.2, 0.55] }), dur: 1.2 },
      { k: 'oo', n: '喔|Oo', m: 38, v: djV([[320, 4, 2.6]], { roll: 700 }), dur: 1.2 },
      { k: 'ee', n: '咿（高泛音）|Ee (overtones)', m: 38, v: djV([[300, 4, 1.2], [2100, 7, 7]], { roll: 2800, bright: 0.4 }), dur: 1.2 },
      { k: 'ta', n: '嗒（弹舌）|Ta (tongue)', m: 38, v: djV([[600, 3, 1.6]], { attack: 0.012, release: 0.06, chiff: 0.35 }), dur: 0.4 },
      { k: 'toot', n: '嘟（跳高音）|Toot (jump up)', m: 55, v: djV([[700, 2, 0.6]], { attack: 0.02, h: [1, 0.8, 0.6, 0.45, 0.3, 0.2, 0.14, 0.1, 0.06], scoop: [120, 0.05] }), dur: 0.5 },
      { k: 'dingo', n: '野狗叫|Dingo call', v: djV([[500, 3, 1]], { mix: [{ v: { type: 'sustain', h: [1, 0.7, 0.8, 0.4, 0.3, 0.2], formants: [[1100, 3, 2]], attack: 0.03, release: 0.12, scoop: [900, 0.16], noise: 0.12, noiseF: 1500 }, ratio: 5.6, g: 0.9 }] }), dur: 0.5 },
      { k: 'stick', n: '拍板|Clapsticks', v: { type: 'modal', p: [[1, 1, 0.09], [2.7, 0.5, 0.05], [4.6, 0.25, 0.03]], strike: [0.5, 2600, 0.004, 1], mix: [{ v: { type: 'modal', p: [[1, 1, 0.12], [1.6, 0.5, 0.06]] }, ratio: 14, g: 1 }] } }
    ],
    adj: { kind: 'length', n: '管长|Tube length' },
    tune: { n: '节奏示范（原创）|Rhythm demo (original)', bpm: 104, seq: 'drone:2 stick:.5 wah stick:.5 wah stick:.5 ta:.5 ta:.5 oo stick:.5 ee stick:.5 wah oo stick:.5 ta:.5 ta:.5 drone:1.5 toot:.5 wah stick:.5 dingo:.5 oo ee stick:.5 stick:.5 drone:3' },
    chain: ['嘴唇吹气|Lips & breath', '嘴唇颤动|Buzzing lips', '蛀空的树干|Hollow trunk', '声音传出|Sound', '变音色|Change tone'],
    view: { cam: [-1.0, 2.6, 5.9], at: [0.0, 1.85, 0.1] },
    steps: [
      { c: '坐着把长管子的一头搁在地上，嘴唇贴着蜂蜡做的管口，松松地吹。|The player sits with the far end resting on the ground, sets relaxed lips on the beeswax rim and blows.', chain: 0 },
      P.step('近看：嘴唇“噗噗”地颤动，每秒七十多次。脸颊像小气袋，鼻子同时吸气，声音就不会断。|Close up: the lips flap about seventy times a second. The cheeks act as little air bags while the nose sniffs in, so the sound never stops.', 1, FDJ, [0.0, 0, 0], [-0.75, 0.3, 1.45]),
      { c: '透视看：里面是白蚁啃出来的弯弯曲曲的空洞，越往下越宽。空气柱在里面振动。|Inside is the wandering hollow left by termites, wider towards the far end, with the air column vibrating in it.', chain: 2, xray: true },
      P.step('低沉的声音从宽的一头传出去，地面也跟着嗡嗡响。|The deep sound rolls out of the wide end, and even the ground hums.', 3, FDJ, [3.3, 0, 0], [-1.3, 1.1, 2.9]),
      { c: '点按钮试试：同一个低音，换嘴形就变成“哇、喔、咿”。滑动长度，听长管子更低。|Try the buttons: one low note becomes wah, oo and ee as the mouth changes shape. Slide the length and hear a longer tube go lower.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, rnd = H.rnd, L = 3.72;
      K.stage({ paint: '#e6c9a2', floor: '#b0653a', kind: 'studio' });
      var G = P.frame(K, FDJ[0], FDJ[1], FDJ[2]); P.stretch(K, G, true, 0.35);
      /* painted trunk: plain ochre bands and rows of dots over bare wood */
      var paint = P.paint(256, 1024, function (g, w, h) {
        g.fillStyle = '#8a4a26'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 260; i++) { g.strokeStyle = rnd(i) > 0.5 ? 'rgba(40,16,6,.32)' : 'rgba(214,140,84,.22)'; g.lineWidth = 0.6 + rnd(i + 1) * 2; var x = rnd(i + 2) * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd(i) * 14, h / 3, x - rnd(i + 5) * 14, h * 0.66, x, h); g.stroke(); }
        var band = function (y, q, c) { g.fillStyle = c; g.beginPath(); g.moveTo(0, y); for (var x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / w * 6.283) * 1.5); for (x = w; x >= 0; x -= 16) g.lineTo(x, y + q + Math.sin(x / w * 6.283 + 1) * 1.5); g.fill(); };
        var dots = function (y, n, r, c) { g.fillStyle = c; for (var i = 0; i < n; i++) { g.beginPath(); g.ellipse((i + 0.5) * w / n, y + (rnd(i + y) - 0.5) * 2, r * 1.25, r, 0, 0, 7); g.fill(); } };
        var cr = '#f1e2c4', oc = '#d99a2b', bk = '#21120c', rd = '#a5301b';
        [[70, 0], [330, 1], [600, 0], [860, 1]].forEach(function (b) {
          var y = b[0]; band(y, 100, b[1] ? rd : bk); band(y - 8, 8, cr); band(y + 100, 8, cr); band(y - 26, 12, oc); band(y + 114, 12, oc);
          dots(y + 20, 14, 5, cr); dots(y + 50, 14, 7, oc); dots(y + 80, 14, 5, cr);
        });
        [230, 262, 500, 532, 770, 802].forEach(function (y, i) { dots(y, 18, 4, i % 2 ? cr : oc); });
      }, { roughness: 0.7 });
      var pts = [[0, 0, 0], [0.55, 0.012, 0.02], [1.2, -0.02, -0.025], [1.9, 0.03, 0.02], [2.6, -0.015, 0.03], [3.2, 0.02, 0], [L, 0, 0]];
      var rad = function (u) { return 0.125 + 0.055 * u + 0.1 * Math.pow(u, 5) + 0.006 * Math.sin(u * 23) + 0.005 * Math.sin(u * 51 + 1); };
      P.sweep(K, G, pts, rad, paint, { seg: 160, sides: 40, rings: 12 });
      var bore = function (u) { return rad(u) * 0.66 + 0.012 * Math.sin(u * 37 + 2) + 0.009 * Math.sin(u * 71) - 0.01; };
      var dark = K.m.matte('#3a1f12', { side: T.DoubleSide }); P.sweep(K, G, pts, bore, dark, { seg: 120, sides: 24 });
      P.turned(K, G, [[bore(1), L - 0.02], [bore(1) + 0.01, L + 0.004], [rad(1) - 0.015, L + 0.006], [rad(1), L - 0.012]], W.teak(), { line: false, shell: true });
      /* termite galleries seen in X-ray */
      var tun = K.group(null, { p: G }), tm = K.m.matte('#b06a35'); for (var i = 0; i < 9; i++) { var x0 = 0.35 + i * 0.36, a = rnd(i) * 6.28, r0 = bore(x0 / L); K.tube([0, 1, 2, 3].map(function (k) { return P.polar(x0 + k * 0.09, a + Math.sin(k * 1.7 + i) * 0.5, r0 + 0.012); }), 0.011, tm, { p: tun, cast: false }); } K.onlyXray(tun);
      /* beeswax rim */
      P.turned(K, G, [[0.075, 0.03], [0.078, -0.03], [0.1, -0.06], [0.13, -0.055], [0.146, -0.01], [0.145, 0.05], [0.13, 0.09]], K.m.plastic('#a8681f', { roughness: 0.5 }), { shell: true, line: false });
      /* lips, cheeks and nose; the lips flap and the cheeks empty and fill */
      var mo = P.mouth(K, G, [-0.1, 0, 0], [0.2, 0, 0], 1.35), sk = W.skinTone();
      var ck = [-1, 1].map(function (z) { return K.ball(0.105, sk, [-0.115, -0.01, z * 0.13], { p: mo }); });
      var lips = mo.children[0], sniff = K.particles(14, '#5cc4a0', 0.09, function (i, v, S) { if (S.amp < 0.05 || Math.sin(S.t * 2.6) < 0) return false; var u = H.frac(S.t * 1.8 + i / 14); v.set(0.2 - u * 0.33, 0.42 - u * 0.2 + (rnd(i) - 0.5) * 0.06, (rnd(i + 3) - 0.5) * 0.12); }, { p: G, tex: 'spark' }); sniff.material.depthTest = false;
      var shape = 1; K.onHit(function (pad) { shape = { wah: 1.35, oo: 0.75, ee: 1.15, toot: 0.7, ta: 1.1, dingo: 1.45 }[pad.k] || 1; });
      K.on(function (S) {
        var b = S.amp * Math.sin(S.vib);
        lips.children[0].position.y = 0.045 + b * 0.014; lips.children[1].position.y = -0.045 - b * 0.014; lips.children[0].position.x = -0.02 + b * 0.012;
        mo.scale.y += (1.35 * (0.9 + 0.1 * shape) - mo.scale.y) * 0.2;
        var q = 1 + 0.28 * Math.sin(S.t * 2.6) * S.amp; ck.forEach(function (c) { c.scale.setScalar(q); });
      });
      /* one hand steadies the tube from underneath */
      P.hand(K, G, [[0.86, 0.13, -0.05], [0.98, 0.135, -0.05], [1.1, 0.135, -0.05], [1.22, 0.13, -0.05]], [0, 0.95, -0.2], [0, -0.45, -1], { s: 1.05, cuff: '#4d6b4a', arm: [0.5, -0.5, -0.8], thumb: [0.95, 0.02, 0.17], reach: 0.36 });
      /* clapsticks on the ground: one lies still, the other strikes it */
      var stk = function (g, at, len, m) { return P.turned(K, g, [[0.012, 0], [0.04, 0.03], [0.05, len * 0.3], [0.05, len * 0.7], [0.035, len - 0.03], [0.008, len]], m); };
      var cs = K.group([0.5, 0.34, 1.0]); cs.rotation.set(0, 0.25, 0);
      var s1 = K.group([-0.45, 0, 0], { p: cs }); stk(s1, 0, 0.95, W.mahogany());
      var h1 = P.hand(K, cs, [[-0.36, 0.05, 0.02], [-0.27, 0.05, 0.02], [-0.18, 0.05, 0.02]], [0, 1, 0], [-0.3, -0.1, 0.9], { s: 0.72, cuff: '#a8562c', arm: [-0.7, -0.1, 0.8], pinky: false, armLen: 0.5 });
      var s2 = K.group([0.66, 0.11, -0.2], { p: cs }), t2 = 9; var s2i = K.group(null, { p: s2, ry: -2.9 }); stk(s2i, 0, 0.95, W.mahogany());
      P.hand(K, s2, [[-0.22, 0.05, 0.06], [-0.13, 0.05, 0.05], [-0.04, 0.05, 0.03]], [0, 1, 0], [0.5, 0, -0.85], { s: 0.72, cuff: '#a8562c', arm: [1, 0.1, -0.3], pinky: false, armLen: 0.5 });
      K.onHit(function (pad) { if (pad.k === 'stick') t2 = 0; }); K.on(function (S) { t2 += S.dt; s2.rotation.z = t2 < 0.06 ? 0 : -0.55 * Math.min(1, (t2 - 0.06) / 0.2); });
      K.hitBox(1.2, 0.5, 0.7, [0.05, 0.05, -0.15], 'stick', { p: cs });
      P.air(K, G, pts, function (u) { return bore(u) * 0.9; }, { mode: 'closed', waves: function (S) { return S.padKey === 'toot' ? 2 : 1; }, wa: 0.36, size: 0.17, count: 340 });
      K.sound([L + 0.02, 0, 0], { p: G, axis: 'x', move: [0.5, 0.25, 0], r0: 0.26, r1: 1.0 });
      [['toot', 0.1, 0.35], ['ta', 0.5, 0.4], ['wah', 1.0, 0.5], ['oo', 1.6, 0.6], ['ee', 2.2, 0.6], ['drone', 3.1, 1.2]].forEach(function (q) { K.hitBox(q[2], 0.5, 0.5, [q[1], 0, 0], q[0], { p: G }); });
      P.tag(K, G, '蜂蜡管口|Beeswax rim', [0.05, 0.24, -0.1]);
      P.tag(K, G, '脸颊存气|Air stored in the cheeks', [-0.35, 0.1, 0.3], { from: 1, to: 1 });
      P.tag(K, G, '白蚁蛀空|Hollowed by termites', [2.0, 0.3, 0], { xray: true });
      P.tag(K, G, '桉树干|Eucalyptus trunk', [2.4, 0.32, 0]);
      K.label('拍板|Clapsticks', [0.75, 0.62, 1.05]);
    }
  });
})();
