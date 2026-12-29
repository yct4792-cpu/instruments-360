/* Instruments 360 — set D part 2: keyboards and electronic instruments. */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360;
  var UP = new T.Vector3(0, 1, 0);
  /* ---------- shared helpers ---------- */
  function pose(pos, rot) { return function (p) { var v = new T.Vector3(p[0], p[1], p[2]).applyEuler(new T.Euler(rot[0], rot[1], rot[2])); return [v.x + pos[0], v.y + pos[1], v.z + pos[2]]; }; }
  function step(c, chain, at, off, xray) { var s = { c: c, chain: chain }; if (at) { s.at = at; s.cam = [at[0] + off[0], at[1] + off[1], at[2] + off[2]]; } if (xray) s.xray = true; return s; }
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
  /* a playing hand that glides along a keyboard to the note */
  function keyHand(K, kb, y, z, o) {
    o = o || {};
    var w = kb.w, r = w * 0.4, g = K.group([o.x || 0, y, z], { p: o.p });
    var f = hand(K, [[-1.5 * w, r * 0.3, 0.02], [-0.5 * w, r * 0.3, -0.02], [0.5 * w, r * 0.3, -0.02], [1.5 * w, r * 0.3, 0.02]], [0, 1.5 * w, 3.6 * w], [(o.arm || 0.12) * 12 * w, 1.6 * w, 12 * w], { p: g, r: r, lift: w * 0.8, thumb: [-2.6 * w, r * 0.5, 0.05 + w] });
    var pr = f.map(function (q) { return K.press(q, { d: -w * 0.55 }); }), goal = o.x || 0, n = 0;
    K.on(function (S) { g.position.x += (goal - g.position.x) * (S.force ? 1 : Math.min(1, S.dt * 16)); });
    return { g: g, to: function (m) { var i = n++ % 2 ? 2 : 1; goal = kb.xOf(m) + (kb.g.position.x || 0) + (i === 2 ? -0.5 : 0.5) * w; pr[i].press(0.3); } };
  }
  /* many equal small parts drawn in one go: list of {p:[x,y,z], s:[..], q} ; set(i, fn) moves one */
  function many(K, geo, mat, list, p) {
    var m = new T.InstancedMesh(geo, mat, list.length), d = new T.Object3D(); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; (p || K.root).add(m);
    function put(i, off) { var a = list[i]; d.position.set(a.p[0] + (off ? off[0] : 0), a.p[1] + (off ? off[1] : 0), a.p[2] + (off ? off[2] : 0)); if (a.q) d.quaternion.copy(a.q); else d.quaternion.identity(); if (a.s) d.scale.set(a.s[0], a.s[1], a.s[2]); else d.scale.set(1, 1, 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.instanceMatrix.needsUpdate = true; }
    list.forEach(function (a, i) { put(i); });
    return { m: m, put: put, list: list };
  }
  function between(a, b, r) { var A = new T.Vector3().fromArray(a), B = new T.Vector3().fromArray(b), d = B.clone().sub(A), L = d.length(); return { p: A.addScaledVector(d, 0.5).toArray(), s: [r, L, r], q: new T.Quaternion().setFromUnitVectors(UP, d.normalize()) }; }
  /* one bright string that can be laid over any of the still ones */
  function live(K, p, amp, dir) {
    var g = K.group(null, { p: p }), s = K.string([0, 0, 0], [0, 1, 0], 0.007, K.m.glow('#ffb347', 0.7), { p: g, amp: amp || 0.05, damp: 1.4, dir: dir });
    return { on: function (a, b) { var A = new T.Vector3().fromArray(a), d = new T.Vector3().fromArray(b).sub(A); g.position.copy(A); g.scale.y = d.length(); g.quaternion.setFromUnitVectors(UP, d.normalize()); s.pluck(1); }, s: s };
  }
  /* flat plan (x, back) -> a plate lying at height y, thickness h, optional inner cut-out */
  function plate(K, pts, y, h, mat, o) {
    o = o || {}; var s = new T.Shape(); pts.forEach(function (q, i) { if (i) s.lineTo(q[0], q[1]); else s.moveTo(q[0], q[1]); });
    (o.cut || []).forEach(function (c) { var q = new T.Path(); c.slice().reverse().forEach(function (v, i) { if (i) q.lineTo(v[0], v[1]); else q.moveTo(v[0], v[1]); }); s.holes.push(q); });
    var g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 12 }), uv = g.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (o.uv || 0.55), uv.getY(i) * (o.uv || 0.55));
    g.rotateX(-Math.PI / 2); var m = K.mesh(g, mat, [0, y, o.z || 0], { p: o.p, shell: o.shell }); return m;
  }
  function inset(pts, d) { /* pull a closed outline inwards */
    var n = pts.length, area = 0, i; for (i = 0; i < n; i++) { var a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } var sg = area > 0 ? 1 : -1;
    return pts.map(function (p, i) { var a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(u[0], u[1]) || 1, lv = Math.hypot(v[0], v[1]) || 1; var n1 = [-u[1] / lu * sg, u[0] / lu * sg], n2 = [-v[1] / lv * sg, v[0] / lv * sg], k = 1 + n1[0] * n2[0] + n1[1] * n2[1]; k = Math.max(0.5, k); return [p[0] + (n1[0] + n2[0]) / k * d, p[1] + (n1[1] + n2[1]) / k * d]; });
  }
  function edgeAt(pts, x) { var best = 0; for (var i = 0; i < pts.length; i++) { var a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) best = Math.max(best, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])); } return best; }
  /* hammer (or jack) travel after a note: fast up, falls back half way, then rests */
  function kick(t, hold) { return t < 0.05 ? t / 0.05 : t < 0.16 ? 1 - (t - 0.05) / 0.11 * 0.65 : t < hold ? 0.35 : Math.max(0, 0.35 - (t - hold) * 2); }
  /* a page of music (made-up notes) */
  function sheet(K, w, h, pos, o) { return K.screen(w, h, function (g, W, HH) { g.fillStyle = '#fbf7ea'; g.fillRect(0, 0, W, HH); g.strokeStyle = '#6b6458'; g.fillStyle = '#2b2723'; g.lineWidth = 1.5; for (var s = 0; s < 6; s++) { var y0 = HH * (0.1 + s * 0.15); for (var l = 0; l < 5; l++) { g.beginPath(); g.moveTo(24, y0 + l * HH * 0.014); g.lineTo(W - 24, y0 + l * HH * 0.014); g.stroke(); } for (var n = 0; n < 15; n++) { var x = 50 + n * (W - 90) / 15, y = y0 + (H.rnd(n + s * 20) * 5) * HH * 0.014; g.beginPath(); g.ellipse(x, y, 7, 5, -0.4, 0, 7); g.fill(); g.fillRect(x + 5, y - 30, 2, 30); } } }, pos, o); }
  function turnedLeg(K, x, z, h, mat, p, s) { s = s || 1; return K.lathe([[0.03, 0], [0.05, 0.03], [0.05, 0.08], [0.03, 0.12], [0.045, 0.2], [0.075, 0.42], [0.05, 0.6], [0.035, 0.66], [0.07, 0.72], [0.07, 0.78], [0.045, 0.82], [0.085, 0.9], [0.085, 1]].map(function (q) { return [q[0] * s, q[1] * h]; }), mat, [x, 0, z], { p: p, seg: 24 }); }
  /* keyboards drawn small need flatter keys */
  function keys(K, pos, lo, hi, o) { var kb = K.keyboard(pos, lo, hi, o); kb.g.scale.y = o.flat || 0.55; return kb; }
  /* a big side-on model of ONE key, shown on a board during the "what vibrates" step.
     kind: 'grand' | 'upright' | 'jack' | 'celesta'. Labels are added by the caller at the returned points. */
  function oneKey(K, kind, pos) {
    var W = K.mat, g = K.group(pos), st = { g: g };
    K.box(3.1, 2.5, 0.04, K.m.matte('#efe4d0'), [0.05, 0.85, -0.42], { p: g, r: 0.02 }); K.box(3.2, 2.6, 0.03, W.rosewood(), [0.05, 0.85, -0.46], { p: g, r: 0.02 });
    var key = K.group([-0.15, 0.2, 0], { p: g });
    K.box(1.95, 0.11, 0.2, W.spruce(), [-0.02, 0, 0], { p: key }); K.box(0.78, 0.045, 0.215, kind === 'jack' ? W.ebony() : W.ivory(), [-0.62, 0.078, 0], { p: key });
    K.box(0.12, 0.2, 0.3, W.maple(), [-0.15, 0.03, 0], { p: g }); K.box(2.9, 0.1, 0.5, W.maple(), [0.05, -0.16, -0.1], { p: g });
    K.rod([-0.15, 0.2, -0.16], [-0.15, 0.2, 0.16], 0.022, W.brass(), { p: g });
    var f = hand(K, [[-1.02, 0.31, 0.02]], [-1.32, 0.62, 0.05], [-1.5, 1.3, 0.1], { p: g, r: 0.075, lift: 0.16 })[0], fy = K.group(null, { p: g }); fy.add(f);
    var red = W.felt('#c8372c'), hm, dm, s;
    if (kind === 'grand') {
      s = K.string([-0.45, 1.28, 0], [1.55, 1.28, 0], 0.018, W.steelString(), { p: g, amp: 0.09, damp: 1.5, dir: [0, 1, 0] });
      K.box(0.12, 0.24, 0.24, W.maple(), [1.42, 1.14, 0], { p: g }); K.box(0.55, 0.05, 0.26, W.spruce(), [1.32, 1.0, 0], { p: g });
      K.box(0.1, 0.55, 0.12, W.maple(), [1.12, 0.4, -0.02], { p: g });
      hm = K.group([1.12, 0.66, 0], { p: g }); K.rod([0, 0, 0], [-0.95, 0.06, 0], 0.026, W.maple(), { p: hm }); K.ball(0.13, red, [-0.95, 0.2, 0], { p: hm, s: [0.8, 1.2, 0.85] }); K.rod([-0.95, 0.03, 0], [-0.95, 0.2, 0], 0.035, W.maple(), { p: hm }); K.ball(0.06, W.maple(), [0, 0, 0], { p: hm });
      var jk = K.box(0.06, 0.34, 0.1, W.maple(), [0.72, 0.47, 0], { p: g });
      dm = K.group(null, { p: g }); K.box(0.36, 0.09, 0.16, W.felt('#f1ead8'), [0.62, 1.34, 0], { p: dm }); K.box(0.36, 0.1, 0.16, W.ebony(), [0.62, 1.43, 0], { p: dm }); K.rod([0.62, 1.45, 0.11], [0.62, 0.5, 0.11], 0.012, W.steelString(), { p: dm });
      st.move = function (k, held) { hm.rotation.z = -k * 0.42; jk.position.y = 0.47 + held * 0.07; dm.position.y = held * 0.12; };
      st.pts = { hammer: [-0.05, 0.75, 0.2], string: [1.2, 1.42, 0.1], damper: [0.62, 1.62, 0.1], key: [-0.3, 0.0, 0.2] };
    } else if (kind === 'upright') {
      s = K.string([1.18, 1.95, 0], [1.18, 0.18, 0], 0.018, W.steelString(), { p: g, amp: 0.09, damp: 1.5, dir: [1, 0, 0] });
      K.box(0.05, 1.9, 0.3, W.spruce(), [1.42, 1.0, 0], { p: g });
      hm = K.group([0.62, 0.72, 0], { p: g }); K.rod([0, 0, 0], [-0.06, 0.75, 0], 0.026, W.maple(), { p: hm }); K.rod([-0.08, 0.78, 0], [0.1, 0.8, 0], 0.035, W.maple(), { p: hm }); K.ball(0.13, red, [0.12, 0.8, 0], { p: hm, s: [1.2, 0.8, 0.85] }); K.box(0.15, 0.14, 0.14, W.maple(), [0, 0, 0], { p: hm });
      var stk = K.rod([0.6, 0.26, 0], [0.6, 0.6, 0], 0.035, W.maple(), { p: g });
      K.tube([[0.5, 0.75, 0.05], [0.36, 0.72, 0.05], [0.34, 0.5, 0.05], [0.45, 0.45, 0.05]], 0.012, W.steelString(), { p: g });
      dm = K.group(null, { p: g }); K.box(0.08, 0.3, 0.16, W.felt('#f1ead8'), [1.12, 0.95, 0], { p: dm }); K.box(0.07, 0.24, 0.14, W.ebony(), [1.05, 0.95, 0], { p: dm }); K.rod([1.03, 0.9, 0], [0.86, 0.5, 0], 0.014, W.steelString(), { p: dm });
      st.move = function (k, held) { hm.rotation.z = -k * 0.44; stk.position.y = 0.43 + held * 0.08; dm.position.x = -held * 0.13; };
      st.pts = { hammer: [0.5, 1.72, 0.1], string: [1.3, 0.35, 0.1], damper: [0.95, 1.15, 0.2], key: [-0.3, 0.0, 0.2] };
    } else {
      s = K.string([0.88, 1.12, 0.34], [0.88, 1.12, -0.38], 0.02, W.brass(), { p: g, amp: 0.08, damp: 1.4, dir: [0, 1, 0] });
      K.box(0.34, 0.06, 0.4, W.spruce(), [0.42, 0.72, -0.1], { p: g }); K.box(0.34, 0.06, 0.4, W.spruce(), [1.06, 0.72, -0.1], { p: g });
      K.box(0.5, 0.09, 0.5, W.ebony(), [0.72, 1.86, -0.08], { p: g });
      hm = K.group(null, { p: g }); K.box(0.13, 1.16, 0.1, W.maple(), [0.72, 0.86, -0.02], { p: hm, r: 0.01 }); K.box(0.045, 0.34, 0.105, W.rosewood(), [0.755, 1.1, -0.02], { p: hm, r: 0.006 }); K.box(0.13, 0.035, 0.06, W.ivory(), [0.84, 1.03, -0.02], { p: hm, r: 0.004 }); K.box(0.12, 0.1, 0.03, red, [0.83, 1.25, 0.03], { p: hm, r: 0.004 });
      st.move = function (k, held) { hm.position.y = held * 0.24; };
      st.pts = { hammer: [0.35, 1.45, 0.1], string: [1.25, 1.12, 0.3], quill: [1.25, 0.98, 0.1], key: [-0.3, 0.0, 0.2] };
    }
    K.onHit(function () { s.pluck(1); });
    K.on(function (S) {
      g.visible = S.xray && S.step === 1; if (!g.visible) return;
      var held = S.hitT < 0.05 ? S.hitT / 0.05 : S.hitT < 0.5 ? 1 : Math.max(0, 1 - (S.hitT - 0.5) * 6);
      key.rotation.z = held * 0.085; fy.position.y = -held * 0.085; st.move(kick(S.hitT, 0.5), held);
    });
    st.at = function (n) { var p = st.pts[n]; return [pos[0] + p[0], pos[1] + p[1], pos[2] + p[2]]; };
    return st;
  }

  /* ================= GRAND PIANO ================= */
  var PG = [0.0, 0, -0.1], PR = [0, -0.5, 0], pi = pose(PG, PR);
  H.item({
    id: 'piano', fam: 'keys', region: 'eu', e: '🎹', n: '钢琴（三角钢琴）|Grand piano',
    what: '按下琴键，里面的毡头小木槌就敲响钢丝弦。88个键能弹出从极低到极高的音，既能轻又能响。|Pressing a key makes a small felt hammer strike steel strings inside. Its 88 keys run from very low to very high, and it can play softly or loudly.',
    how: '琴键像跷跷板：前端按下，后端把琴槌抛向琴弦，琴槌敲完马上弹开，让弦自由振动。弦的振动经过琴桥传给下面的大木板——音板，音板推动空气，声音才变大。松开键，制音毡落回弦上，声音就停了。|A key works like a seesaw: push the front and the back throws a hammer at the strings. The hammer bounces off at once so they can ring. A bridge carries the vibration to the large wooden soundboard, which moves the air and makes the sound loud. Let go, and a felt damper drops back and stops the note.',
    nums: [['琴键|Keys', '88 个（52白、36黑）|88 (52 white, 36 black)'], ['音域|Range', 'A0–C8（约 27–4186 Hz）|A0–C8 (about 27–4186 Hz)'], ['琴弦|Strings', '约 230 根|about 230'], ['弦的总拉力|Total tension', '约 18–20 吨|about 18–20 tonnes']],
    when: '约1700年|about 1700', year: 1700, place: ['意大利佛罗伦萨|Florence, Italy', 43.77, 11.26],
    hist: '约1700年，意大利制琴师克里斯托福里在佛罗伦萨做出能弹轻弹响的键盘琴，名字的意思就是“弱与强”。十九世纪有了铸铁框架，弦可以绷得更紧，声音更响亮。|About 1700 Bartolomeo Cristofori in Florence built a keyboard that could play soft and loud, which is what its full name, pianoforte, means. Cast-iron frames in the 1800s allowed tighter strings and a bigger sound.',
    famous: ['《月光奏鸣曲》（贝多芬）|Moonlight Sonata (Beethoven)', '《夜曲》作品9之2（肖邦）|Nocturne Op. 9 No. 2 (Chopin)', '《土耳其进行曲》（莫扎特）|Rondo alla Turca (Mozart)'],
    facts: ['大部分音不是一根弦，而是三根一起响，所以声音饱满。|Most notes use three strings sounding together, which makes the tone full.', '钢琴里有几千个零件，大多藏在琴键后面的击弦机里。|A piano has thousands of parts, most of them in the action behind the keys.'],
    care: '每年请调音师调音一到两次。避开阳光、空调出风口和潮湿的墙。湿度保持在40%–60%左右；弹前洗手，用软布擦琴键。|Have it tuned once or twice a year. Keep it away from sun, air-conditioner draughts and damp walls, at roughly 40–60% humidity. Play with clean hands and wipe the keys with a soft cloth.',
    quiz: [
      ['钢琴的声音是怎样开始的？|How does a piano note start?', ['琴槌敲弦|A hammer strikes strings', '空气吹过管子|Air blows through a pipe', '羽管拨弦|A quill plucks a string'], 0, '毡头琴槌敲一下就弹开。|The felt hammer hits and bounces off.'],
      ['让声音变大的主要部件是哪一个？|Which part makes the sound loud?', ['琴凳|The bench', '踏板|The pedals', '音板|The soundboard'], 2, '大木板推动更多空气。|The large board moves much more air.'],
      ['一般钢琴有多少个键？|How many keys does a piano usually have?', ['49 个|49', '88 个|88', '120 个|120'], 1, '52个白键加36个黑键。|52 white and 36 black.']
    ],
    wiki: ['Grand piano', '钢琴'], media: 'piano solo recording',
    voice: { type: 'piano', decay: 4.6, tilt: 1.12, pos: 0.12, thump: 0.35, body: [[120, 1.5, 0.5], [420, 1.5, 0.3]] },
    range: [21, 108], key: 0, maxPads: 15, padFrom: 60, base: 60, adj: { kind: 'tension', n: '琴弦张力（调音）|String tension (tuning)' },
    tune: { n: '《致爱丽丝》开头（贝多芬）|Für Elise, opening (Beethoven)', bpm: 150, seq: 'E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 -:1 C4 E4 A4 B4:2 -:1 E4 G#4 B4 C5:2 -:1 E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 -:1 C4 E4 A4 B4:2 -:1 E4 C5 B4 A4:3' },
    chain: ['手指按键|Key', '琴槌敲弦|Hammer', '琴弦振动|Strings', '音板共鸣|Soundboard', '声音传出|Sound'],
    view: { cam: [1.8, 3.55, 4.7], at: [0.1, 1.5, -0.35] },
    steps: [
      step('手指按下琴键。按得越快，声音越响。|A finger presses a key. The faster it goes down, the louder the note.', 0, [0.35, 1.3, 0.5], [0.6, 1.9, 3.4]),
      step('放大看一个键：后端把红色毡头琴槌抛向琴弦，敲一下马上弹开；白色制音毡同时抬起，弦就能振动。|One key, enlarged: its back end throws the red felt hammer at the string. The hammer bounces off, the white damper lifts, and the string rings.', 1, [0.05, 2.0, 1.6], [0.35, 0.3, 3.5], true),
      step('弦的振动经过弯弯的琴桥，传给下面的大音板。|The strings shake the curved bridge, which passes the movement to the big soundboard below.', 3, pi([-0.1, 1.15, -0.8]), [1.6, 2.3, 3.7], true),
      step('音板像大鼓面一样推动空气，打开的琴盖把声音反射给听众。|The soundboard pushes the air like a huge drum head, and the open lid reflects the sound towards the audience.', 4, [0.1, 1.5, -0.3], [3.3, 1.7, 4.3]),
      step('左边的键弦又长又粗，音低；右边的弦又短又细，音高。点键试试。|Keys on the left have long, thick strings and low notes; on the right short, thin ones and high notes. Try the keys.', 0)
    ],
    build: function (K, S) {
      var W = K.mat, blk = W.lacquer('#171412'), au = W.gold({ roughness: 0.42, color: '#d8a748' }), br = W.brass();
      K.stage({ paint: '#e9dfd2', floor: '#b88652', kind: 'wood' });
      var g = K.group(PG); g.rotation.y = PR[1];
      var kz = 0.62;  /* the case starts just behind the keys */
      var c = new T.CatmullRomCurve3([[-1.4, 2.0], [-1.36, 2.3], [-1.16, 2.52], [-0.85, 2.56], [-0.52, 2.38], [-0.2, 1.98], [0.2, 1.58], [0.68, 1.34], [1.1, 1.14], [1.34, 0.86], [1.4, 0.5]].map(function (p) { return new T.Vector3(p[0], p[1], 0); }), false, 'centripetal').getPoints(60).map(function (p) { return [p.x, p.y]; });
      var out = [[1.4, 0], [-1.4, 0]].concat(c), inn = inset(out, 0.07);
      plate(K, out, 0.98, 0.46, blk, { p: g, z: kz - 0.35, cut: [inn], shell: true });
      var board = plate(K, inn, 1.0, 0.03, W.spruce(), { p: g, z: kz - 0.35 });
      for (var i = 0; i < 8; i++) { var rx = -1.1 + i * 0.3, yb = edgeAt(inn, rx + 0.1); K.box(0.035, 0.05, Math.max(0.3, yb - 0.55), W.spruce(), [rx, 0.97, kz - 0.35 - 0.3 - (yb - 0.55) / 2], { p: g, ry: 0.25 }); }
      var bv = K.vib(board, { amp: 0.018, damp: 1.4 });
      /* cast-iron frame: rim plate and struts */
      var in2 = inset(out, 0.09), in3 = inset(out, 0.24); in3[0][1] = in3[1][1] = 0.42;
      plate(K, in2, 1.16, 0.035, au, { p: g, z: kz - 0.35, cut: [in3] });
      [-0.68, -0.1, 0.45, 0.95].forEach(function (x, k) { var y1 = edgeAt(in2, x - 0.1) - 0.05; K.rod([x, 1.3, kz - 0.72], [x - 0.1, 1.24, kz - 0.35 - y1], 0.028, au, { p: g }); });
      /* strings: bass strings cross over the others */
      var lo = 21, N = 88, Z0 = kz - 0.35, strs = [], ends = [];
      for (i = 0; i < N; i++) {
        var bass = i < 24, u = i / (N - 1), x = -1.27 + u * 2.54, y = bass ? 1.31 : 1.25, z0 = -0.2, x1, z1;
        if (bass) { x1 = x + 0.62 - i * 0.004; z1 = -(edgeAt(in3, H.clamp(x1, -1.1, 1.2)) - 0.02); }
        else { x1 = x - 0.12 - (1 - u) * 0.25; var full = edgeAt(in3, H.clamp(x1, -1.1, 1.12)) - 0.02; z1 = -Math.max(0.5, Math.min(full, 0.42 + (1 - u) * 2.6)); }
        var a = [x, y, Z0 + z0], b = [x1, y, Z0 + z1]; ends.push([a, b]);
        (bass ? [0] : [-0.006, 0.006]).forEach(function (o) { strs.push(between([a[0] + o, a[1], a[2]], [b[0] + o, b[1], b[2]], bass ? 0.006 - i * 0.0001 : 0.0032)); });
      }
      var rodG = new T.CylinderGeometry(1, 1, 1, 6);
      many(K, rodG, W.bronzeString(), strs.slice(0, 24), g); many(K, rodG, W.steelString(), strs.slice(24), g);
      many(K, new T.CylinderGeometry(0.011, 0.011, 0.1, 8), W.steelString(), ends.map(function (e, i) { return { p: [e[0][0], 1.25, e[0][2] + 0.03 + (i % 3) * 0.035] }; }), g);
      K.tube(ends.filter(function (e, i) { return i >= 24 && i % 7 === 3; }).map(function (e) { return [e[0][0] + (e[1][0] - e[0][0]) * 0.86, 1.13, e[0][2] + (e[1][2] - e[0][2]) * 0.86]; }), 0.05, W.maple(), { p: g });
      K.tube(ends.filter(function (e, i) { return i < 24 && i % 7 === 1; }).map(function (e) { return [e[0][0] + (e[1][0] - e[0][0]) * 0.88, 1.17, e[0][2] + (e[1][2] - e[0][2]) * 0.88]; }), 0.05, W.maple(), { p: g });
      /* hammers under the strings, dampers on top */
      var zh = Z0 - 0.36, at = function (i, z) { var e = ends[i], t = (z - e[0][2]) / (e[1][2] - e[0][2]); return e[0][0] + (e[1][0] - e[0][0]) * t; };
      var ham = many(K, new T.SphereGeometry(1, 10, 8), W.felt('#c8372c'), ends.map(function (e, i) { return { p: [at(i, zh), e[0][1] - 0.13, zh], s: [0.0115, 0.034, 0.03] }; }), g);
      var shk = many(K, new T.BoxGeometry(0.008, 0.012, 0.3), W.maple(), ends.map(function (e, i) { return { p: [at(i, zh), e[0][1] - 0.165, zh + 0.14] }; }), g);
      var dam = many(K, new T.BoxGeometry(0.02, 0.05, 0.12), W.ebony(), ends.slice(0, 68).map(function (e, i) { return { p: [at(i, zh - 0.17), e[0][1] + 0.035, zh - 0.17] }; }), g);
      var lv = live(K, g, 0.05, [0, 1, 0]);
      /* keyboard, key bed and arms */
      var kb = keys(K, [0, 1.13, kz + 0.15], 21, 108, { w: 0.05, len: 0.34, p: g });
      many(K, new T.BoxGeometry(0.018, 0.03, 0.5), W.spruce(), ends.map(function (e, i) { return { p: [kb.xOf(21 + i), 1.07, kz - 0.26] }; }), g);
      K.box(2.8, 0.12, 0.72, blk, [0, 0.98, kz + 0.02], { p: g, shell: true });
      K.box(2.66, 0.1, 0.05, blk, [0, 1.07, kz + 0.345], { p: g });
      K.box(2.66, 0.018, 0.02, W.felt('#9c1f2a'), [0, 1.135, kz - 0.025], { p: g });
      K.box(2.66, 0.3, 0.05, blk, [0, 1.28, kz - 0.06], { p: g, shell: true, rx: -0.18 });
      [-1.36, 1.36].forEach(function (x) { K.extrude([[-0.38, 0.0], [0.4, 0.0], [0.4, 0.16], [0.3, 0.24], [0.1, 0.3], [0.0, 0.42], [-0.38, 0.42]], 0.08, blk, [x, 1.02, kz], { p: g, ry: -Math.PI / 2, shell: true }); });
      /* music desk */
      var desk = K.group([0, 1.44, kz - 0.22], { p: g }); desk.rotation.x = -0.42;
      K.box(1.25, 0.42, 0.03, blk, [0, 0.21, 0], { p: desk, shell: true }); K.box(1.3, 0.03, 0.09, blk, [0, 0, 0.04], { p: desk }); var sh = sheet(K, 0.5, 0.38, [0, 0.21, 0.02], { p: desk }); K.on(function (S) { sh.visible = !S.xray; });
      /* lid, hinged along the bass side, with its prop */
      var lid = K.group([-1.4, 1.45, 0], { p: g }), la = 0.68; lid.rotation.z = la;
      var lo2 = out.map(function (p) { return [p[0] + 1.42, p[1] < 0.05 ? 0.62 : p[1] + 0.02]; }); 
      plate(K, lo2, 0.0, 0.045, blk, { p: lid, z: Z0, shell: true });
      K.box(2.78, 0.045, 0.6, blk, [1.4, 0.075, Z0 - 0.95], { p: lid, shell: true });
      K.rod([1.33, 1.42, Z0 - 0.62], [-1.4 + Math.cos(la) * 2.45, 1.45 + Math.sin(la) * 2.45, Z0 - 0.7], 0.022, blk, { p: g });
      [0.35, 1.1, 1.9].forEach(function (z) { K.rod([-1.42, 1.45, Z0 - z], [-1.42, 1.45, Z0 - z - 0.14], 0.022, br, { p: g }); });
      /* legs with casters, and the pedal lyre */
      [[-1.18, kz - 0.1], [1.18, kz - 0.1], [-0.85, Z0 - 2.12]].forEach(function (p) {
        K.lathe([[0.06, 0], [0.07, 0.1], [0.09, 0.5], [0.12, 0.72], [0.12, 0.76], [0.15, 0.8], [0.15, 0.9]].map(function (q) { return [q[0], q[1]]; }), blk, [p[0], 0.1, p[1]], { p: g });
        K.cyl(0.055, 0.055, 0.05, br, [p[0], 0.055, p[1]], { p: g, rz: Math.PI / 2 }); K.cyl(0.066, 0.066, 0.06, br, [p[0], 0.13, p[1]], { p: g });
      });
      [-0.16, 0.16].forEach(function (x) { K.rod([x, 0.95, kz - 0.32], [x * 1.1, 0.2, kz - 0.27], 0.028, blk, { p: g }); });
      K.box(0.56, 0.13, 0.17, blk, [0, 0.17, kz - 0.27], { p: g });
      [-0.15, 0, 0.15].forEach(function (x) { K.box(0.06, 0.022, 0.3, br, [x, 0.13, kz - 0.08], { p: g, r: 0.01 }); });
      /* tuning lever: turns with the tension slider */
      var tl = K.group([ends[60][0][0], 1.33, ends[60][0][2] + 0.03], { p: g }); K.cyl(0.016, 0.02, 0.12, W.silver(), null, { p: tl }); K.rod([0, 0.06, 0], [0.22, 0.1, 0.14], 0.012, W.silver(), { p: tl }); K.rod([0.22, 0.1, 0.14], [0.4, 0.13, 0.26], 0.026, W.rosewood(), { p: tl });
      var hd = keyHand(K, kb, 1.17, kz + 0.2, { p: g, x: 0.3 });
      K.sound(pi([0.35, 1.5, -0.7]), { axis: 'y', move: [0.9, 1.0, 0.9], r0: 0.4, r1: 1.4 });
      var cur = 40;
      K.onHit(function (pad) {
        ham.put(cur); shk.put(cur); if (cur < 68) dam.put(cur);
        cur = H.clamp(pad.m - 21, 0, 87); lv.on(ends[cur][0], ends[cur][1]); bv.hit(1); hd.to(pad.m);
      });
      K.on(function (S) {
        var k = kick(S.hitT, 0.45); ham.put(cur, [0, k * 0.1, 0]); shk.put(cur, [0, k * 0.08, 0]);
        if (cur < 68) dam.put(cur, [0, S.hitT < 0.6 ? 0.06 : 0, 0]);
        tl.rotation.y = (S.adj - 1) * 1.8;
      });
      K.label('琴键|Keys', pi([0.9, 1.15, 1.05]), { to: 0 });
      var ok = oneKey(K, 'grand', [0, 1.2, 1.6]), o1 = { from: 1, to: 1, xray: true };
      K.label('琴槌|Hammer', ok.at('hammer'), o1); K.label('制音毡|Damper', ok.at('damper'), o1); K.label('琴弦|String', ok.at('string'), o1); K.label('琴键（像跷跷板）|Key (a seesaw)', ok.at('key'), o1);
      K.label('音板|Soundboard', pi([0.0, 1.0, -1.1]), { from: 2 });
      K.label('铸铁框架|Iron frame', pi([-0.68, 1.35, -0.6]), { from: 2 });
      K.label('琴盖|Lid', pi([0.2, 2.75, -0.8]), { from: 3 });
      K.label('踏板|Pedals', pi([0, 0.15, 0.75]), { from: 4 });
    }
  });

  /* ================= UPRIGHT PIANO ================= */
  var UG = [0, 0, -0.45], UR2 = [0, -0.42, 0], ua = pose(UG, UR2);
  H.item({
    id: 'upright-piano', fam: 'keys', region: 'eu', e: '🎹', n: '立式钢琴|Upright piano',
    what: '把琴弦和音板竖起来的钢琴，占地方小，是家庭和学校里最常见的钢琴。|A piano whose strings and soundboard stand upright. It takes little floor space and is the usual piano in homes and schools.',
    how: '它和三角钢琴一样，用毡头琴槌敲弦，但弦是竖着的，琴槌从前面横着敲。琴槌不能靠自己的重量落回，要用弹簧和小皮带拉回来，所以快速重复同一个音比三角钢琴难一点。声音从背后的音板传出。|Like a grand, it strikes strings with felt hammers, but the strings are vertical and the hammers hit from the front. Gravity cannot pull them back, so springs and small straps do, which makes fast repeats a little harder than on a grand. Much of the sound leaves from the soundboard at the back.',
    nums: [['琴键|Keys', '88 个|88'], ['音域|Range', 'A0–C8|A0–C8'], ['高度|Height', '约 110–130 cm|about 110–130 cm'], ['重量|Weight', '约 200–250 kg|about 200–250 kg']],
    when: '约1800年|about 1800', year: 1800, place: ['奥地利维也纳|Vienna, Austria', 48.21, 16.37],
    hist: '十八世纪就有人把钢琴“立”起来。约1800年，维也纳的米勒和美国费城的霍金斯几乎同时做出弦一直伸到地面的矮立式钢琴。十九世纪它走进了千家万户。|Makers tried standing the piano up during the 1700s. About 1800 Matthias Müller in Vienna and John Isaac Hawkins in Philadelphia each made low uprights with strings reaching down to the floor. In the 1800s it entered ordinary homes.',
    famous: ['《枫叶拉格》（乔普林）|Maple Leaf Rag (Scott Joplin)', '《童年情景》（舒曼）|Scenes from Childhood (Schumann)', '家庭弹唱和学校音乐课|Home singing and school music lessons'],
    facts: ['低音弦斜着从高音弦前面跨过去，叫“交叉弦列”，这样矮琴身里也能放下较长的弦。|The bass strings cross diagonally in front of the others ("overstringing"), so longer strings fit in a low case.', '中间的踏板常会放下一条毡布，让声音变小，晚上练琴不吵邻居。|The middle pedal often lowers a strip of felt that quietens the sound for night practice.'],
    care: '靠内墙摆放，离墙留约5–10厘米让声音出来。每年调音一到两次。潮湿天气可放防潮管或除湿剂。|Stand it against an inside wall with a gap of about 5–10 cm so the sound can escape. Tune it once or twice a year, and use a humidity control in wet weather.',
    quiz: [
      ['立式钢琴的弦怎样放？|How are the strings placed?', ['平放|Lying flat', '竖着放|Standing upright', '绕成圆圈|Coiled in a circle'], 1, '弦和音板都竖起来，省地方。|Strings and soundboard stand up to save space.'],
      ['琴槌怎样回到原位？|What brings the hammers back?', ['弹簧和小皮带|Springs and straps', '风吹|Wind', '磁铁|Magnets'], 0, '琴槌横着敲，不能靠重量落回。|They swing sideways, so weight alone cannot return them.'],
      ['为什么低音弦要斜着交叉放？|Why do the bass strings cross over?', ['更好看|To look nice', '方便擦灰|For dusting', '能放下更长的弦|To fit longer strings'], 2, '斜线比竖线长。|A diagonal is longer than a straight upright line.']
    ],
    wiki: ['Upright piano', '直立式鋼琴'], media: 'upright piano ragtime',
    voice: { type: 'piano', decay: 3.1, tilt: 1.02, pos: 0.13, detune: 2.4, thump: 0.55, body: [[190, 2, 0.8], [650, 1.8, 0.7], [1300, 2, 0.35]] },
    range: [21, 108], key: 0, maxPads: 15, padFrom: 60, base: 60, adj: { kind: 'tension', n: '琴弦张力（调音）|String tension (tuning)' },
    tune: { n: '《小星星》（法国传统曲调）|Twinkle, Twinkle, Little Star (traditional French tune)', bpm: 112, seq: 'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2' },
    chain: ['手指按键|Key', '琴槌横着敲|Hammer', '竖着的弦|Upright strings', '背后的音板|Soundboard', '声音传出|Sound'],
    view: { cam: [1.5, 2.65, 5.6], at: [0.02, 1.2, 0] },
    steps: [
      step('手指按下琴键，琴键后端顶起一串木头零件。|A finger presses a key, and its far end pushes up a chain of wooden parts.', 0),
      step('放大看一个键：琴槌横着甩向竖直的弦，敲完由弹簧拉回来。|One key, enlarged: the hammer swings sideways into the upright string, then a spring pulls it back.', 1, [0.05, 2.0, 1.4], [0.35, 0.3, 3.5], true),
      step('弦的振动传给背后的大音板。低音弦斜着跨过去，所以能更长。|The strings shake the big soundboard behind them. The bass strings cross diagonally, so they can be longer.', 3, ua([0, 1.2, 0]), [1.3, 0.9, 5.3], true),
      step('声音大多从背后的音板出来，再从墙上反射回房间，所以别贴着墙放。|Much of the sound leaves from the back and reflects off the wall into the room, so leave a gap behind it.', 4, ua([0, 1.3, -0.2]), [3.9, 1.6, 2.9]),
      step('点键试试：左低右高。|Try the keys: low on the left, high on the right.', 0)
    ],
    build: function (K, S) {
      var W = K.mat, wd = W.mahogany(), dk = W.rosewood(), au = W.gold({ roughness: 0.42, color: '#d8a748' }), br = W.brass();
      K.stage({ paint: '#d9e2d6', floor: '#a87245', kind: 'rug', rug: '#5c3f63', trim: '#dcc48e', wall: -2.3, rz: 0.5 });
      var g = K.group(UG); g.rotation.y = UR2[1];
      /* case: sides, top, base, panels */
      [-1.41, 1.41].forEach(function (x) { K.box(0.09, 2.28, 0.62, wd, [x, 1.14, -0.05], { p: g, shell: true }); K.box(0.1, 0.13, 0.72, wd, [x, 0.98, 0.5], { p: g, shell: true }); K.box(0.12, 0.09, 1.2, wd, [x, 0.045, 0.28], { p: g });
        K.lathe([[0.06, 0], [0.075, 0.05], [0.045, 0.1], [0.05, 0.2], [0.09, 0.5], [0.075, 0.62], [0.05, 0.68], [0.085, 0.76], [0.085, 0.84]], wd, [x, 0.09, 0.78], { p: g, seg: 24 }); });
      K.box(3.02, 0.07, 0.76, wd, [0, 2.31, -0.03], { p: g, shell: true });
      K.box(2.74, 0.12, 0.5, wd, [0, 0.12, -0.02], { p: g, shell: true });
      var pz = 0.24;
      K.box(2.74, 0.86, 0.05, wd, [0, 1.82, pz], { p: g, shell: true });
      [-0.88, 0, 0.88].forEach(function (x, i) { var w = i === 1 ? 0.84 : 0.7; K.box(w, 0.62, 0.025, W.maple(), [x, 1.84, pz + 0.025], { p: g, shell: true }); [[0, 0.33, w + 0.04, 0.03], [0, -0.33, w + 0.04, 0.03], [w / 2, 0, 0.03, 0.66], [-w / 2, 0, 0.03, 0.66]].forEach(function (q) { K.box(q[2], q[3], 0.035, dk, [x + q[0], 1.84 + q[1], pz + 0.035], { p: g, shell: true }); }); });
      K.box(2.74, 0.68, 0.05, wd, [0, 0.54, pz - 0.05], { p: g, shell: true }); K.box(2.3, 0.44, 0.03, W.maple(), [0, 0.55, pz - 0.02], { p: g, shell: true });
      /* brass candle holders, as on many old uprights */
      [-0.88, 0.88].forEach(function (x) { K.cyl(0.06, 0.06, 0.03, br, [x, 1.72, pz + 0.06], { p: g, rx: Math.PI / 2 }); K.tube([[x, 1.72, pz + 0.06], [x, 1.62, pz + 0.16], [x, 1.68, pz + 0.27], [x, 1.76, pz + 0.27]], 0.014, br, { p: g }); K.lathe([[0.015, 0], [0.075, 0.02], [0.08, 0.035], [0.03, 0.04], [0.032, 0.09]], br, [x, 1.76, pz + 0.27], { p: g, seg: 20 }); K.cyl(0.024, 0.024, 0.24, K.m.matte('#f6efdc'), [x, 1.96, pz + 0.27], { p: g }); });
      /* keyboard and shelf */
      var kb = keys(K, [0, 1.09, 0.6], 21, 108, { w: 0.051, len: 0.36, p: g });
      K.box(2.74, 0.1, 0.7, wd, [0, 0.93, 0.5], { p: g, shell: true }); K.box(2.74, 0.12, 0.05, wd, [0, 1.0, 0.82], { p: g, shell: true });
      [-1.35, 1.35].forEach(function (x) { K.box(0.05, 0.13, 0.36, wd, [x, 1.06, 0.6], { p: g }); });
      K.box(2.74, 0.3, 0.045, wd, [0, 1.25, 0.38], { p: g, rx: -0.12, shell: true }); K.box(2.7, 0.02, 0.02, W.felt('#9c1f2a'), [0, 1.1, 0.41], { p: g });
      K.box(1.1, 0.03, 0.09, dk, [0, 1.47, pz + 0.08], { p: g }); var sh = sheet(K, 0.62, 0.44, [0, 1.71, pz + 0.075], { p: g, rx: -0.08 }); K.on(function (S) { sh.visible = !S.xray; });
      [-0.14, 0, 0.14].forEach(function (x) { K.box(0.075, 0.022, 0.28, br, [x, 0.13, 0.34], { p: g, r: 0.01 }); });
      /* inside: soundboard with ribs, iron frame, crossing strings */
      var bd = K.box(2.66, 1.95, 0.03, W.spruce(), [0, 1.18, -0.33], { p: g, r: 0 }), bv = K.vib(bd, { axis: 'z', amp: 0.02, damp: 1.4 });
      for (var i = 0; i < 9; i++) K.rod([-1.25 + i * 0.16, 0.35, -0.37], [-0.55 + i * 0.22, 2.0, -0.37], 0.022, W.spruce(), { p: g });
      [-0.95, -0.3, 0.35, 1.0].forEach(function (x) { K.box(0.13, 2.1, 0.12, W.spruce(), [x, 1.2, -0.45], { p: g }); });
      K.box(2.62, 0.3, 0.05, au, [0, 2.04, -0.25], { p: g }); K.box(2.62, 0.12, 0.05, au, [0, 0.3, -0.25], { p: g });
      [-1.27, -0.42, 0.2, 0.75, 1.27].forEach(function (x) { K.box(0.05, 1.75, 0.05, au, [x, 1.15, -0.22], { p: g }); });
      var ends = [], N = 88; for (i = 0; i < N; i++) { var bass = i < 26, u = i / 87, x = -1.24 + u * 2.48; ends.push(bass ? [[x, 1.98, -0.17], [x + 0.95 - i * 0.012, 0.4 + i * 0.004, -0.17]] : [[x, 1.98, -0.22], [x - 0.5 * (1 - u) - 0.03, 0.42 + Math.pow((i - 26) / 61, 1.0) * 1.22, -0.22]]); }
      var rg = new T.CylinderGeometry(1, 1, 1, 6);
      many(K, rg, W.steelString(), ends.slice(26).map(function (e) { return between(e[0], e[1], 0.0045); }), g); many(K, rg, W.bronzeString(), ends.slice(0, 26).map(function (e, i) { return between(e[0], e[1], 0.0095 - i * 0.00012); }), g);
      many(K, new T.CylinderGeometry(0.011, 0.011, 0.1, 8), W.steelString(), ends.map(function (e, i) { return { p: [e[0][0], 2.0 + (i % 3) * 0.04, -0.2], q: new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2) }; }), g);
      K.tube(ends.filter(function (e, i) { return i >= 26 && i % 9 === 0; }).map(function (e) { return [e[0][0] + (e[1][0] - e[0][0]) * 0.9, e[0][1] + (e[1][1] - e[0][1]) * 0.9, -0.28]; }), 0.045, W.maple(), { p: g });
      var yh = 1.76, atx = function (i) { var e = ends[i], t = (yh - e[0][1]) / (e[1][1] - e[0][1]); return e[0][0] + (e[1][0] - e[0][0]) * t; };
      var ham = many(K, new T.SphereGeometry(1, 10, 8), W.felt('#c8372c'), ends.map(function (e, i) { return { p: [atx(i), yh, 0.0], s: [0.012, 0.032, 0.04] }; }), g);
      var shk = many(K, new T.BoxGeometry(0.009, 0.42, 0.012), W.maple(), ends.map(function (e, i) { return { p: [atx(i), yh - 0.22, 0.03] }; }), g);
      var dam = many(K, new T.BoxGeometry(0.02, 0.1, 0.035), W.ebony(), ends.slice(0, 66).map(function (e, i) { return { p: [atx(i), yh - 0.2, e[0][2] + 0.03] }; }), g);
      many(K, new T.BoxGeometry(0.016, 0.4, 0.016), W.spruce(), ends.map(function (e, i) { return { p: [atx(i), 1.32, 0.12] }; }), g);
      many(K, new T.BoxGeometry(0.02, 0.03, 0.4), W.spruce(), ends.map(function (e, i) { return { p: [kb.xOf(21 + i), 1.05, 0.26] }; }), g);
      K.box(2.6, 0.05, 0.05, dk, [0, 1.5, 0.08], { p: g });
      var lv = live(K, g, 0.05, [0, 0, 1]), hd = keyHand(K, kb, 1.13, 0.66, { p: g, x: 0.2 });
      /* round stool */
      var cur = 40;
      K.onHit(function (pad) { ham.put(cur); shk.put(cur); if (cur < 66) dam.put(cur); cur = H.clamp(pad.m - 21, 0, 87); lv.on(ends[cur][0], ends[cur][1]); bv.hit(1); hd.to(pad.m); });
      K.on(function (S) { var k = kick(S.hitT, 0.45), d = (ends[cur][0][2] + 0.04); ham.put(cur, [0, 0, k * d]); shk.put(cur, [0, 0, k * d * 0.6]); if (cur < 66) dam.put(cur, [0, 0, S.hitT < 0.6 ? 0.06 : 0]); });
      /* tuning lever on a pin, seen in X-ray */
      var tl = K.onlyXray(K.group([ends[60][0][0], 2.04, -0.13], { p: g })), t2 = K.group(null, { p: tl }); K.cyl(0.018, 0.022, 0.14, W.silver(), [0, 0, 0], { p: t2, rx: Math.PI / 2 }); K.rod([0, 0, 0.07], [0.32, 0.12, 0.09], 0.02, W.rosewood(), { p: t2 });
      K.on(function () { t2.rotation.z = (S.adj - 1) * 1.8; });
      K.sound(ua([0, 1.4, -0.5]), { move: ua([0, 1.5, -1.3]).map(function (v, i) { return v - ua([0, 1.4, -0.5])[i]; }), r0: 0.5, r1: 1.4 });
      K.sound(ua([0, 1.9, 0.3]), { move: [0.3, 0.3, 1.2], r0: 0.3, r1: 1.1, n: 3 });
      K.label('琴键|Keys', ua([0.95, 1.12, 0.85]), { to: 0 });
      var ok = oneKey(K, 'upright', [0, 1.2, 1.4]), o1 = { from: 1, to: 1, xray: true };
      K.label('琴槌|Hammer', ok.at('hammer'), o1); K.label('制音毡|Damper', ok.at('damper'), o1); K.label('琴弦|String', ok.at('string'), o1); K.label('琴键|Key', ok.at('key'), o1);
      K.label('琴槌|Hammers', ua([-0.75, 1.76, 0.0]), { xray: true, from: 2 });
      K.label('交叉的低音弦|Crossing bass strings', ua([-0.5, 0.95, -0.1]), { xray: true, from: 2 });
      K.label('音板|Soundboard', ua([1.0, 0.8, -0.35]), { xray: true, from: 2 });
      K.label('踏板|Pedals', ua([0, 0.2, 0.55]), { from: 4 });
      K.label('谱架|Music stand', ua([0, 2.05, 0.4]), { to: 0 });
    }
  });

  /* ================= HARPSICHORD ================= */
  var HG = [0.0, 0, 0.0], HR = [0, -0.62, 0], ha = pose(HG, HR);
  H.item({
    id: 'harpsichord', fam: 'keys', region: 'eu', e: '🎹', n: '羽管键琴（大键琴）|Harpsichord',
    what: '钢琴流行之前最重要的键盘琴之一。按键时，一小片羽毛管把弦“拨”响，声音清脆明亮，像很多小吉他。|One of the most important keyboards before the piano. Pressing a key makes a small quill pluck a string, giving a crisp, bright sound like many tiny guitars.',
    how: '每个键后面站着一根细木条，叫“拨子杆”，上面装着一片羽毛管（现在多用塑料）。按键时木条升起，羽管把弦拨响；松键时木条落下，小绒布把弦按住止音。因为总是“拨”一下，按得轻重几乎不影响音量。|Behind each key stands a thin strip of wood called a jack, carrying a quill (today often plastic). When the key goes down the jack rises and the quill plucks the string; when it falls, a bit of felt silences the string. Since it is always a pluck, touch hardly changes the loudness.',
    nums: [['音域|Range', '约 F1–F6（五个八度）|about F1–F6 (5 octaves)'], ['键盘层数|Manuals', '1 或 2 层|1 or 2'], ['每音弦数|Strings per note', '通常 2–3 根|usually 2–3'], ['标准音高|Common pitch', '今日古乐常用 A=415 Hz|A = 415 Hz is common today']],
    when: '约1400年|about 1400', year: 1400, place: ['比利时安特卫普|Antwerp, Belgium', 51.22, 4.4],
    hist: '十四世纪末已有文字提到它。十六、十七世纪，安特卫普的鲁克斯家族制作的琴最有名。巴洛克时期它是乐队的核心，十八世纪末渐渐被钢琴取代，二十世纪又随古乐复兴回到舞台。|It is mentioned by the end of the 1300s. In the 1500s and 1600s the Ruckers family of Antwerp were its most famous makers. It was central to Baroque ensembles, faded as the piano rose in the late 1700s, and returned with the early-music revival.',
    famous: ['《哥德堡变奏曲》（巴赫）|Goldberg Variations (J. S. Bach)', '《K.141 D小调奏鸣曲》（斯卡拉蒂）|Sonata in D minor, K. 141 (D. Scarlatti)', '《神秘的障碍》（库普兰）|Les Barricades mystérieuses (Couperin)'],
    facts: ['很多羽管键琴的键盘颜色和钢琴相反：长键黑、短键白。|Many harpsichords have colours opposite to a piano: long keys black, short keys white.', '要换音量或音色，演奏者拉动“音栓”，让更多排的弦一起响。|To change loudness or colour, the player moves stops that bring in more sets of strings.'],
    care: '它是木头和细弦做的，很怕湿度变化。放在温湿度稳定的房间，要经常调音，演奏者通常自己调。|Its light wood and thin strings dislike changes in humidity. Keep it in a stable room and tune it often; players usually do this themselves.',
    quiz: [
      ['羽管键琴怎样让弦发声？|How does it sound the strings?', ['用槌敲|With hammers', '用弓拉|With a bow', '用羽管拨|With quills that pluck'], 2, '拨子杆上的羽管把弦拨响。|The quill on each jack plucks the string.'],
      ['用力按键，声音会大很多吗？|Does pressing harder make it much louder?', ['几乎不会|Hardly at all', '会大十倍|Ten times louder', '会变低|It gets lower'], 0, '每次都是同样地拨一下。|Every note is the same kind of pluck.'],
      ['什么乐器后来取代了它的位置？|What later took its place?', ['小号|The trumpet', '钢琴|The piano', '吉他|The guitar'], 1, '钢琴能弹轻也能弹响。|The piano could play both soft and loud.']
    ],
    wiki: ['Harpsichord', '羽管鍵琴'], media: 'harpsichord',
    voice: { type: 'pluck', decay: 3.6, bright: 0.97, pos: 0.11, damp: 0.1, click: 0.4, clickF: 4200, course: 1.2, body: [[330, 2, 0.5], [900, 2, 0.4], [2400, 1.5, 0.5]], dry: 0.8, mix: [{ v: { type: 'pluck', decay: 2.6, bright: 0.97, pos: 0.14, damp: 0.08 }, ratio: 2, g: 0.32, at: 0.006 }] },
    range: [29, 89], key: 7, maxPads: 15, padFrom: 60, base: 67, adj: { kind: 'tension', n: '琴弦张力（调音）|String tension (tuning)' },
    tune: { n: '《G大调小步舞曲》（佩措尔德，旧归巴赫）|Minuet in G (Petzold, long credited to Bach)', bpm: 132, seq: 'D5 G4:.5 A4:.5 B4:.5 C5:.5 D5 G4 G4 E5 C5:.5 D5:.5 E5:.5 F#5:.5 G5 G4 G4 C5 D5:.5 C5:.5 B4:.5 A4:.5 B4 C5:.5 B4:.5 A4:.5 G4:.5 F#4 G4:.5 A4:.5 B4:.5 G4:.5 B4 A4:2' },
    chain: ['手指按键|Key', '羽管拨弦|Quill plucks', '琴弦振动|String', '音板共鸣|Soundboard', '声音传出|Sound'],
    view: { cam: [1.5, 3.9, 5.2], at: [-0.12, 1.45, -0.35] },
    steps: [
      step('手指按下琴键。这种琴的长键常是黑色，短键是白色。|A finger presses a key. Here the long keys are black and the short ones white.', 0, ha([0.1, 1.15, 1.35]), [0.5, 1.8, 3.1]),
      step('放大看一个键：细木条升起，上面的小羽管把弦拨响；落下时红绒布把弦按住。|One key, enlarged: the wooden jack rises and its little quill plucks the string. When it falls, the red felt silences the string.', 1, [0.05, 2.1, 1.9], [0.35, 0.3, 3.5], true),
      step('一排排细弦把振动经过琴桥传给薄薄的云杉音板。|Rows of thin strings pass their shaking through the bridge to the thin spruce soundboard.', 3, ha([-0.1, 1.3, -0.6]), [1.3, 2.7, 4.1], true),
      step('打开的琴盖像镜子，把清脆的声音反射向听众。|The open lid acts like a mirror and reflects the crisp sound to the audience.', 4, ha([0, 1.6, -0.5]), [3.4, 2.0, 4.1]),
      step('点键试试：琴身左边长、右边短，因为低音需要长弦。|Try the keys: the case is long on the left and short on the right because low notes need long strings.', 0)
    ],
    build: function (K, S) {
      var W = K.mat, green = W.lacquer('#1f4a3d', { roughness: 0.4 }), red = W.lacquer('#a8322a', { roughness: 0.45 }), gold = W.gold({ roughness: 0.35 }), oak = W.teak();
      K.stage({ paint: '#ece1d0', floor: '#94643d', kind: 'rug', rug: '#6d3a35', trim: '#dfc48b', rw: 5, rd: 4.4 });
      var g = K.group(HG); g.rotation.y = HR[1];
      var Z0 = 0.95, c = new T.CatmullRomCurve3([[-0.98, 2.95], [-0.6, 2.92], [-0.36, 2.55], [-0.02, 1.95], [0.34, 1.42], [0.68, 1.04], [0.98, 0.78]].map(function (p) { return new T.Vector3(p[0], p[1], 0); }), false, 'centripetal').getPoints(50).map(function (p) { return [p.x, p.y]; });
      var out = [[0.98, 0], [-0.98, 0]].concat(c), inn = inset(out, 0.045);
      /* case walls, gold bands, soundboard with painted flowers and a rose */
      plate(K, out, 1.0, 0.4, green, { p: g, z: Z0, cut: [inn], shell: true });
      plate(K, out, 0.97, 0.03, green, { p: g, z: Z0, shell: true });
      [1.045, 1.36].forEach(function (y) { var P = out.concat([out[0]]).map(function (p) { return [p[0] * 1.004, y, Z0 - p[1]]; }); K.tube(P, 0.011, gold, { p: g, sharp: true, seg: 160, sides: 6, shell: true }); });
      var bd = plate(K, inn, 1.12, 0.02, W.spruce({ color: '#ffe9c4' }), { p: g, z: Z0 }), bv = K.vib(bd, { amp: 0.018, damp: 1.6 });
      function flower(x, z, s, col) { var q = K.group([x, 1.146, z], { p: g }); for (var i = 0; i < 6; i++) { var a = i * 1.047; K.cyl(0.03 * s, 0.03 * s, 0.004, K.m.matte(col), [Math.cos(a) * 0.036 * s, 0, Math.sin(a) * 0.036 * s], { p: q, cast: false, seg: 12 }); } K.cyl(0.02 * s, 0.02 * s, 0.008, K.m.matte('#e9b52c'), null, { p: q, cast: false, seg: 12 }); [0.8, 2.6].forEach(function (a) { var l = K.ball(0.05 * s, K.m.matte('#4f7a3c'), [Math.cos(a) * 0.09 * s, -0.002, Math.sin(a) * 0.09 * s], { p: q, cast: false, s: [1, 0.06, 0.4] }); l.rotation.y = -a; }); }
      [[-0.75, -1.65, 1.1, '#c94a56'], [-0.45, -1.35, 1, '#3f69b0'], [-0.8, -1.1, 0.9, '#d9822f'], [-0.1, -0.75, 1, '#c94a56'], [0.3, -0.45, 0.9, '#3f69b0'], [-0.62, -0.62, 0.9, '#8a4c9a'], [0.68, -0.2, 0.7, '#d9822f']].forEach(function (f) { flower(f[0], f[1], f[2], f[3]); });
      K.torus(0.1, 0.012, gold, [-0.3, 1.146, -0.25], { p: g, rx: Math.PI / 2 }); for (var i = 0; i < 6; i++) K.rod([-0.3, 1.146, -0.25], [-0.3 + Math.cos(i * 1.047) * 0.1, 1.146, -0.25 + Math.sin(i * 1.047) * 0.1], 0.008, gold, { p: g }); K.cyl(0.095, 0.095, 0.004, K.m.matte('#2a1a10'), [-0.3, 1.141, -0.25], { p: g });
      /* strings, pins, bridge */
      var N = 61, Zs = 0.32, ends = [];
      for (i = 0; i < N; i++) { var u = i / 60, x = -0.88 + u * 1.76, e = edgeAt(inn, x) - 0.14; ends.push([[x, 1.27, Zs], [x - 0.02, 1.27, Z0 - Math.min(e, 1.0 + (1 - u) * 1.85)]]); }
      many(K, new T.CylinderGeometry(1, 1, 1, 6), W.brass(), ends.map(function (e, i) { return between(e[0], e[1], 0.0042 - i * 0.00002); }), g);
      many(K, new T.CylinderGeometry(0.008, 0.008, 0.08, 6), W.steelString(), ends.map(function (e, i) { return { p: [e[0][0], 1.29, Zs + (i % 2) * 0.05] }; }), g);
      K.box(1.86, 0.1, 0.24, oak, [0, 1.2, Zs + 0.03], { p: g });
      K.tube(ends.filter(function (e, i) { return i % 6 === 0; }).map(function (e) { return [e[1][0], 1.2, e[1][2] + 0.16]; }), 0.026, W.rosewood(), { p: g });
      /* jacks in their slot, with the padded rail above */
      var zj = 0.1, slot = K.box(1.84, 0.03, 0.13, oak, [0, 1.15, zj], { p: g });
      var jk = many(K, new T.BoxGeometry(0.013, 0.34, 0.03), W.maple(), ends.map(function (e, i) { return { p: [e[0][0] + 0.013, 1.17, zj + (i % 2 ? 0.028 : -0.028)] }; }), g);
      K.box(1.88, 0.045, 0.13, green, [0, 1.42, zj], { p: g, shell: true }); K.box(1.86, 0.006, 0.02, gold, [0, 1.445, zj], { p: g, shell: true });
      /* two manuals, black naturals and white sharps */
      var kb = keys(K, [0, 1.09, Z0 + 0.32], 29, 89, { w: 0.05, len: 0.28, p: g, white: W.ebony(), black: W.ivory() });
      var k2 = keys(K, [0, 1.17, Z0 + 0.05], 29, 89, { w: 0.05, len: 0.25, p: g, white: W.ebony(), black: W.ivory() });
      K.box(1.98, 0.08, 0.62, green, [0, 1.0, Z0 + 0.17], { p: g, shell: true });
      [-0.945, 0.945].forEach(function (x) { K.extrude([[-0.12, 0], [0.5, 0], [0.5, 0.12], [0.36, 0.2], [0.2, 0.26], [0.1, 0.4], [-0.12, 0.4]], 0.07, green, [x, 1.0, Z0], { p: g, ry: -Math.PI / 2, shell: true }); });
      K.box(1.8, 0.2, 0.03, red, [0, 1.29, Z0 - 0.1], { p: g, shell: true }); K.box(1.8, 0.012, 0.034, gold, [0, 1.385, Z0 - 0.1], { p: g, shell: true });
      K.box(1.82, 0.04, 0.03, red, [0, 1.05, Z0 + 0.475], { p: g });
      /* lid with a painted inside */
      var lid = K.group([-1.0, 1.415, 0], { p: g }), la = 0.92; lid.rotation.z = la;
      var lo2 = out.map(function (p) { return [p[0] + 1.0, p[1] < 0.05 ? 0.5 : p[1] + 0.02]; });
      plate(K, lo2, 0.012, 0.03, green, { p: lid, z: Z0, shell: true }); plate(K, inset(lo2, 0.02), 0.0, 0.012, red, { p: lid, z: Z0, shell: true });
      K.tube(inset(lo2, 0.09).concat([inset(lo2, 0.09)[0]]).map(function (p) { return [p[0], -0.004, Z0 - p[1]]; }), 0.012, gold, { p: lid, sharp: true, seg: 160, sides: 6, shell: true });
      K.rod([0.94, 1.38, 0.1], [-1.0 + Math.cos(la) * 1.8, 1.415 + Math.sin(la) * 1.8, 0.15], 0.016, oak, { p: g });
      /* stand: turned legs joined by stretchers */
      [[-0.85, 1.15], [0.85, 1.15], [0.85, 0.35], [-0.85, 0.1], [-0.8, -1.7], [-0.05, -0.75]].forEach(function (l) { turnedLeg(K, l[0], l[1], 0.96, oak, g, 0.95); });
      [[[-0.85, 1.15], [0.85, 1.15]], [[-0.85, 1.15], [-0.85, 0.1]], [[-0.85, 0.1], [-0.8, -1.7]], [[0.85, 1.15], [0.85, 0.35]], [[0.85, 0.35], [-0.05, -0.75]], [[-0.05, -0.75], [-0.8, -1.7]]].forEach(function (l) { K.rod([l[0][0], 0.17, l[0][1]], [l[1][0], 0.17, l[1][1]], 0.03, oak, { p: g }); });
      var lv = live(K, g, 0.045, [0, 1, 0]), hd = keyHand(K, kb, 1.115, Z0 + 0.38, { p: g, x: 0.2 }), cur = 30;
      K.onHit(function (pad) { jk.put(cur); cur = H.clamp(pad.m - 29, 0, 60); lv.on(ends[cur][0], ends[cur][1]); bv.hit(1); hd.to(pad.m); });
      K.on(function (S) { var h = S.hitT < 0.05 ? S.hitT / 0.05 : S.hitT < 0.5 ? 1 : Math.max(0, 1 - (S.hitT - 0.5) * 6); jk.put(cur, [0, h * 0.07, 0]); });
      /* tuning key on one pin */
      var tk = K.group([ends[50][0][0], 1.36, Zs], { p: g }); K.cyl(0.014, 0.014, 0.12, W.silver(), null, { p: tk }); K.box(0.16, 0.035, 0.03, W.brass(), [0, 0.07, 0], { p: tk }); K.on(function () { tk.rotation.y = 0.4 + (S.adj - 1) * 2; });
      K.sound(ha([0.1, 1.6, -0.5]), { axis: 'y', move: [0.8, 0.9, 0.9], r0: 0.35, r1: 1.2 });
      var ok = oneKey(K, 'jack', [0, 1.3, 1.9]), o1 = { from: 1, to: 1, xray: true };
      K.label('拨子杆|Jack', ok.at('hammer'), o1); K.label('羽管|Quill', ok.at('quill'), o1); K.label('琴弦|String', ok.at('string'), o1); K.label('琴键|Key', ok.at('key'), o1);
      K.label('两层键盘|Two manuals', ha([0.8, 1.2, 1.35]), { to: 0 });
      K.label('拨子杆横档|Jack rail', ha([0.4, 1.5, zj]), { from: 2 });
      K.label('彩绘音板|Painted soundboard', ha([-0.5, 1.15, -1.2]), { from: 2 });
      K.label('琴盖|Lid', ha([-0.1, 2.75, -0.6]), { from: 3 });
    }
  });

  /* ================= PIPE ORGAN ================= */
  H.item({
    id: 'pipe-organ', fam: 'keys', region: 'eu', e: '⛪', n: '管风琴|Pipe organ',
    what: '世界上最大的乐器之一：几百到几千根管子，每根只发一个音。演奏者用手和脚一起弹。|One of the largest instruments in the world: hundreds or thousands of pipes, each making just one note. The player uses both hands and feet.',
    how: '风箱把空气压进一个大木箱（风箱室）。按下琴键，对应管子下面的小阀门打开，风从管脚吹进去，在管口的薄边上来回摆动，管里的空气柱就振动发声。管子越长，音越低。只要按着键，声音就不会变弱。|Bellows push air into a large box called the wind chest. Pressing a key opens a small valve under a pipe; the wind rushes in, wavers across the sharp lip of the mouth, and the air column inside sounds. Longer pipes are lower. The note stays steady for as long as the key is held.',
    nums: [['管子|Pipes', '几百到一万多根|hundreds to over 10,000'], ['最长的管|Longest pipes', '约 10 m（32 英尺音栓）|about 10 m (32-foot stop)'], ['键盘|Keyboards', '1–5 层手键盘加脚键盘|1–5 manuals plus pedals'], ['本模型音域|Range here', 'C2–C7|C2–C7']],
    when: '公元前三世纪|3rd century BC', year: -250, place: ['埃及亚历山大港|Alexandria, Egypt', 31.2, 29.92],
    hist: '公元前三世纪，亚历山大的工程师克特西比乌斯做出用水稳定风压的“水压风琴”。中世纪它进入欧洲教堂，越造越大，到巴赫的时代已是最复杂的机器之一。|In the 3rd century BC the engineer Ctesibius of Alexandria built a "water organ" that used water to steady the wind. It entered European churches in the Middle Ages and grew until, by Bach\'s time, it was among the most complex machines made.',
    famous: ['《D小调托卡塔与赋格》（传为巴赫）|Toccata and Fugue in D minor (attributed to J. S. Bach)', '《第五管风琴交响曲·托卡塔》（维多尔）|Toccata from Symphony No. 5 (Widor)', '《第三交响曲“管风琴”》（圣桑）|Symphony No. 3 "Organ" (Saint-Saëns)'],
    facts: ['最小的管子比铅笔还短，最大的能让一个人站进去。|The smallest pipes are shorter than a pencil; the largest are big enough to stand in.', '拉出键盘旁的“音栓”，就能换上另一组管子，声音可以像长笛，也可以像小号。|Pulling out a stop knob switches in another set of pipes, which may sound like flutes or trumpets.'],
    care: '由专门的管风琴师傅定期调音和除尘。教堂温度变化会让音高改变，所以尽量保持稳定。管子很软，不能用手摸。|Specialist organ builders tune and clean it. Temperature changes shift the pitch, so the room is kept steady. The metal pipes are soft and must not be handled.',
    quiz: [
      ['一根管子能发几个音？|How many notes does one pipe make?', ['一个|One', '八个|Eight', '八十八个|Eighty-eight'], 0, '所以需要很多管子。|That is why so many pipes are needed.'],
      ['长管子的声音是？|A long pipe sounds…', ['更高|Higher', '更低|Lower', '一样|The same'], 1, '空气柱长，振动慢。|A longer air column vibrates more slowly.'],
      ['演奏者除了手还用什么弹？|Besides hands, what plays the notes?', ['头|The head', '手肘|The elbows', '脚|The feet'], 2, '脚键盘负责低音。|The pedal keyboard plays the bass.']
    ],
    wiki: ['Pipe organ', '管風琴'], media: 'pipe organ bach',
    voice: { type: 'sustain', h: [1, 0.75, 0.42, 0.5, 0.18, 0.22, 0.08, 0.26, 0.05, 0.05, 0.03, 0.08], roll: 5200, attack: 0.045, release: 0.22, noise: 0.012, noiseF: 2600, chiff: 0.16 },
    range: [36, 96], key: 2, maxPads: 15, padFrom: 60, base: 62, adj: { kind: 'length', n: '管长|Pipe length' },
    tune: { n: '《耶稣，世人仰望的喜悦》开头（巴赫）|Jesu, Joy of Man\'s Desiring, opening (J. S. Bach)', bpm: 190, seq: 'G4 A4 B4 D5 C5 C5 E5 D5 D5 G5 F#5 G5 D5 B4 G4 A4 B4 C5 D5 E5 D5 C5 B4 A4 B4 G4 F#4 G4 A4 D4 F#4 A4 C5 B4 A4 B4 G4:3' },
    chain: ['手脚按键|Hands & feet', '阀门送风|Valve lets wind in', '管口气流振动|Air jet at the mouth', '空气柱共鸣|Air column', '声音充满教堂|Sound'],
    view: { cam: [1.5, 2.5, 7.0], at: [0, 2.05, 0] },
    steps: [
      { c: '演奏者坐在琴台前，手弹几层键盘，脚踩脚键盘。|The player sits at the console, hands on the manuals and feet on the pedal keyboard.', chain: 0, at: [0, 0.95, 1.0], cam: [1.1, 2.1, 4.0] },
      { c: '风吹到管口的薄边上，像吹瓶口一样来回摆动，管里的空气就振动了。发声的管子会亮起来。|Wind hits the sharp lip of the pipe\'s mouth and wavers, like blowing across a bottle, so the air inside vibrates. The sounding pipe lights up.', chain: 2, at: [0.1, 2.0, 0.3], cam: [0.7, 2.0, 3.0] },
      { c: '看里面：风箱把空气压进木箱，按键打开阀门，风就冲进那根管子。管子越长，音越低。|Look inside: bellows press air into the chest, the key opens a valve, and wind rushes into that pipe. Longer pipes are lower.', chain: 1, xray: true, at: [0, 1.95, -0.1], cam: [1.3, 2.5, 6.6] },
      { c: '声音从管口和管顶出来，在高高的教堂里回响好几秒。|Sound leaves the mouths and tops of the pipes and echoes for seconds in a tall church.', chain: 4, at: [0, 2.7, 0], cam: [-2.2, 1.9, 5.6] },
      { c: '点音符，或直接点一根管子：长管低，短管高。|Tap a note, or tap a pipe: long ones are low, short ones high.', chain: 3 }
    ],
    build: function (K, S) {
      var W = K.mat, oak = W.teak(), dk = W.rosewood(), gold = W.gold({ roughness: 0.34 }), tin = W.silver({ color: '#d3d6da', roughness: 0.3 });
      K.stage({ paint: '#e2d9c8', floor: '#b9a68a', kind: 'studio', wall: -1.5 });
      /* stone arch behind */
      K.torus(2.3, 0.16, K.m.matte('#cbbfa9'), [0, 2.9, -1.4], { arc: Math.PI }); [-2.3, 2.3].forEach(function (x) { K.cyl(0.17, 0.17, 2.9, K.m.matte('#cbbfa9'), [x, 1.45, -1.4]); K.cyl(0.24, 0.2, 0.14, K.m.matte('#cbbfa9'), [x, 2.9, -1.4]); });
      /* case: lower chest, posts, tower caps */
      K.box(3.3, 1.35, 0.9, oak, [0, 0.675, -0.35], { shell: true });
      [-1.3, -0.62, 0.62, 1.3].forEach(function (x) { K.box(0.5, 0.75, 0.03, dk, [x, 0.72, 0.11], { shell: true }); K.box(0.4, 0.62, 0.04, oak, [x, 0.72, 0.12], { shell: true }); });
      K.box(3.42, 0.1, 1.0, dk, [0, 1.4, -0.33], { shell: true });
      /* the pipes you see: [x, z, midi index]. Towers bulge forward */
      var L = [], i;
      function tower(cx, n, w, bulge, y0, len, sh) { for (var q = 0; q < n; q++) { var u = n > 1 ? q / (n - 1) * 2 - 1 : 0; L.push({ x: cx + u * w, z: 0.04 + bulge * Math.sqrt(1 - u * u * 0.95), y: y0, len: len - Math.abs(u) * sh }); } }
      tower(0, 5, 0.33, 0.24, 1.5, 2.3, 0.35); tower(-1.38, 5, 0.27, 0.2, 1.5, 1.85, 0.28); tower(1.38, 5, 0.27, 0.2, 1.5, 1.72, 0.28);
      for (i = 0; i < 7; i++) { L.push({ x: -0.98 + i * 0.093, z: 0.02, y: 1.5, len: 0.62 + i * 0.13 }); L.push({ x: 0.98 - i * 0.093, z: 0.02, y: 1.5, len: 0.55 + i * 0.13 }); }
      L.sort(function (a, b) { return b.len - a.len; });
      var pipes = L.map(function (p, i) {
        var r = 0.028 + 0.034 * Math.pow(p.len / 2.3, 0.9) + 0.012, g = K.group([p.x, p.y, p.z]), foot = 0.34;
        K.cyl(r, r * 0.28, foot, tin, [0, foot / 2, 0], { p: g, seg: 20, shell: true });
        var top = K.group([0, foot, 0], { p: g }), mt = tin.clone(); mt.emissive = new T.Color('#ff9a2e'); mt.emissiveIntensity = 0;
        K.cyl(r, r, p.len, mt, [0, p.len / 2, 0], { p: top, seg: 20, shell: true });
        /* mouth: dark slit under a pointed, flattened upper lip */
        K.box(r * 1.3, r * 0.5, 0.012, K.m.matte('#15120f'), [0, r * 0.3, r * 0.94], { p: top, r: 0, cast: false });
        K.extrude([[-r * 0.66, 0], [r * 0.66, 0], [0, r * 2.4]], 0.012, gold, [0, r * 0.55, r * 0.95], { p: top, bevel: 0, cast: false });
        K.extrude([[-r * 0.6, 0], [r * 0.6, 0], [0, -r * 2]], 0.012, gold, [0, -0.02, r * 0.9], { p: g, bevel: 0, cast: false }).position.y = foot - 0.01;
        var m = Math.round(36 + i / (L.length - 1) * 60); K.hitBox(Math.max(0.1, r * 2), p.len + foot, 0.2, [p.x, p.y + (p.len + foot) / 2, p.z + 0.05], { m: m });
        return { g: g, top: top, r: r, len: p.len, mt: mt, m: m, a: 0, p: p };
      });
      K.on(function () { pipes.forEach(function (p) { p.top.scale.y = 0.6 + 0.4 * S.adj; }); });
      /* carved gold leaves and caps on the towers */
      [[0, 4.28, 0.47, 0.42], [-1.38, 3.82, 0.4, 0.36], [1.38, 3.7, 0.4, 0.36]].forEach(function (t) {
        K.lathe([[t[2] * 0.96, 0], [t[2] * 1.08, 0.04], [t[2], 0.08], [t[2] * 1.12, 0.14], [t[2] * 1.12, 0.17], [t[2] * 0.2, 0.2], [0, 0.2]], dk, [t[0], t[1], 0.0], { start: -Math.PI / 2 - 0.1, arc: Math.PI + 0.2, shell: true });
        for (var s = -1; s <= 1; s += 2) for (var k = 0; k < 2; k++) { var a = []; for (var q = 0; q < 16; q++) { var u = q / 15 * 4.4, rr = 0.13 * (1 - q / 19); a.push([t[0] + s * (0.12 + k * 0.17) + s * Math.cos(u) * rr, t[1] - 0.09 + Math.sin(u) * rr * 0.7, 0.3 - k * 0.07]); } K.tube(a, 0.018, gold, { sides: 6 }); }
        K.ball(0.09, gold, [t[0], t[1] + 0.28, 0.15]); K.lathe([[0.05, 0], [0.08, 0.05], [0.03, 0.12], [0.0, 0.26]], gold, [t[0], t[1] + 0.32, 0.15], { seg: 16 });
      });
      [-1.7, -1.05, -0.4, 0.4, 1.05, 1.7].forEach(function (x, k) { var h = [1.95, 1.95, 2.75, 2.75, 1.85, 1.85][k]; K.box(0.08, h + 0.55, 0.3, oak, [x, 1.45 + (h + 0.55) / 2, -0.12], { shell: true }); });
      [[-0.72, 2.95], [0.72, 2.88]].forEach(function (t) { var s = t[0] < 0 ? 1 : -1; K.tube([[t[0] - s * 0.3, t[1] - 0.45, 0.06], [t[0] - s * 0.1, t[1] - 0.2, 0.08], [t[0] + s * 0.08, t[1] - 0.12, 0.08], [t[0] + s * 0.3, t[1] + 0.32, 0.06]], 0.035, gold, {}); });
      K.box(3.3, 2.9, 0.05, dk, [0, 2.8, -0.35], { shell: true });
      /* rows of further pipes inside the case, seen in X-ray */
      var ins = K.onlyXray(K.group()), li = []; for (var row = 0; row < 3; row++) for (i = 0; i < 26; i++) { var h = 1.9 * Math.pow(0.935, i) * (1 - row * 0.2); li.push({ p: [(-1 + 2 * i / 25) * 1.5, 1.48 + h / 2, -0.12 - row * 0.09], s: [0.012 + h * 0.014, h, 0.012 + h * 0.014] }); }
      many(K, new T.CylinderGeometry(1, 1, 1, 10), W.silver({ transparent: true, opacity: 0.45 }), li, ins);
      /* wind: bellows -> trunk -> chest -> valve */
      K.box(3.0, 0.2, 0.55, W.spruce({ transparent: true, opacity: 0.5 }), [0, 1.26, -0.15], { p: ins });
      var bel = K.group([0.95, 0.12, -0.35], { p: ins }), folds = []; for (i = 0; i < 6; i++) folds.push(K.box(0.95 - (i % 2) * 0.1, 0.05, 0.6 - (i % 2) * 0.08, i % 2 ? W.skin('#c89d6a') : W.spruce(), [0, i * 0.09, 0], { p: bel }));
      K.box(0.18, 0.75, 0.18, W.spruce({ transparent: true, opacity: 0.5 }), [0.25, 0.8, -0.35], { p: ins });
      K.on(function (S) { var b = 0.8 + 0.25 * Math.sin(S.t * 1.7); folds.forEach(function (f, i) { f.position.y = i * 0.09 * b; }); });
      var tgt = pipes[14], wind = K.particles(70, '#1c8fe0', 0.14, function (i, v, S) {
        if (S.amp < 0.03) return false; var u = H.frac(S.t * 0.7 + i / 70), P = [[0.95, 0.5, -0.35], [0.25, 0.5, -0.35], [0.25, 1.25, -0.2], [tgt.p.x, 1.27, -0.1], [tgt.p.x, 1.5, tgt.p.z], [tgt.p.x, 1.86, tgt.p.z]], q = u * 5, a = Math.min(4, Math.floor(q)), f = q - a;
        v.set(P[a][0] + (P[a + 1][0] - P[a][0]) * f, P[a][1] + (P[a + 1][1] - P[a][1]) * f, P[a][2] + (P[a + 1][2] - P[a][2]) * f); v.x += (H.rnd(i) - 0.5) * 0.06; v.z += (H.rnd(i + 5) - 0.5) * 0.06;
      }, { tex: 'spark', p: ins }); wind.material.depthTest = false; wind.renderOrder = 7;
      /* air column in the sounding pipe + puffs from its mouth */
      var col = K.particles(90, '#ff8a1f', 0.12, function (i, v, S) { if (S.amp < 0.02) return false; var u = (i + 0.5) / 90; u += 0.04 * S.amp * Math.sin(Math.PI * 2 * u) * Math.sin(S.vib * 0.8); v.set(tgt.p.x + (H.rnd(i) - 0.5) * tgt.r * 1.4, tgt.p.y + 0.34 + u * tgt.len * tgt.top.scale.y, tgt.p.z + (H.rnd(i + 3) - 0.5) * tgt.r); }, { tex: 'spark', p: ins }); col.material.depthTest = false; col.renderOrder = 7;
      K.particles(16, '#5bb4f5', 0.07, function (i, v, S) { if (S.amp < 0.04) return false; var u = H.frac(S.t * 1.8 + i / 16); v.set(tgt.p.x + (H.rnd(i) - 0.5) * tgt.r * 1.3, tgt.p.y + 0.34 + tgt.r * 0.35 + Math.sin(S.vib + i) * 0.03 * u, tgt.p.z + tgt.r + u * 0.3); }, { tex: 'spark' });
      /* console: three manuals, stop knobs, music desk, pedal board, bench */
      var c = K.group([0, 0, 0.62]); K.box(1.75, 0.82, 0.62, oak, [0, 0.41, -0.2], { p: c, shell: true }); K.box(1.75, 0.62, 0.14, oak, [0, 1.12, -0.4], { p: c, shell: true });
      K.box(1.85, 0.05, 0.3, dk, [0, 1.45, -0.38], { p: c, shell: true });
      var man = [0, 1, 2].map(function (q) { var kb = keys(K, [0, 0.87 + q * 0.085, 0.2 - q * 0.15], 36, 96, { w: 0.029, len: 0.17, p: c, flat: 0.35 }); K.box(1.12, 0.05, 0.17, dk, [0, 0.835 + q * 0.085, 0.2 - q * 0.15 - 0.085 + 0.08], { p: c }); return kb; });
      [-1, 1].forEach(function (s) { K.box(0.27, 0.42, 0.42, oak, [s * 0.72, 1.02, -0.08], { p: c, shell: true }); for (var a = 0; a < 3; a++) for (var b = 0; b < 4; b++) { K.rod([s * 0.72 + (a - 1) * 0.08, 0.89 + b * 0.09, 0.12], [s * 0.72 + (a - 1) * 0.08, 0.89 + b * 0.09, 0.17 + ((a + b * 2) % 3 === 0 ? 0.05 : 0)], 0.011, dk, { p: c }); K.cyl(0.026, 0.026, 0.02, W.ivory(), [s * 0.72 + (a - 1) * 0.08, 0.89 + b * 0.09, 0.18 + ((a + b * 2) % 3 === 0 ? 0.05 : 0)], { p: c, rx: Math.PI / 2, seg: 16 }); } });
      K.box(0.7, 0.03, 0.08, dk, [0, 1.13, -0.27], { p: c }); sheet(K, 0.5, 0.3, [0, 1.29, -0.31], { p: c, rx: -0.12 });
      var ped = []; for (i = 0; i < 27; i++) { var bl = [1, 3, 6, 8, 10].indexOf(i % 12) >= 0; var q = K.group([(-13 + i) * 0.044, 0.09, 0.16], { p: c }); K.box(0.03, 0.035, bl ? 0.3 : 0.62, bl ? W.ebony() : W.maple(), [0, bl ? 0.045 : 0, bl ? 0.15 : 0.31], { p: q }); ped.push(K.press(q, { rot: true, axis: 'x', d: 0.06 })); }
      K.box(1.3, 0.05, 0.05, dk, [0, 0.05, 0.8], { p: c });
      /* organist: hands on the lowest manual, shoes on the pedals */
      var h1 = keyHand(K, { w: 0.045, xOf: man[0].xOf, g: man[0].g }, 0.9, 0.17, { p: c, x: 0.15 });
      var shoe = [-0.22, 0.12].map(function (x) { var s = K.group([x, 0.16, 0.5], { p: c }); K.ball(0.09, K.m.gloss('#1b1714'), [0, 0.02, 0], { p: s, s: [0.6, 0.5, 1.35] }); K.cyl(0.05, 0.045, 0.34, K.m.fabric('#2d3445'), [0, 0.2, 0.1], { p: s, rx: 0.12 }); return s; }), sp = shoe.map(function (s) { return K.press(s, { d: -0.03 }); }), bt = 0;
      K.onHit(function (pad) {
        var b = 0, d = 99; pipes.forEach(function (p, i) { if (Math.abs(p.m - pad.m) < d) { d = Math.abs(p.m - pad.m); b = i; } }); tgt = pipes[b]; tgt.a = 1; h1.to(pad.m);
        if (S.hits % 3 === 1) { bt = (bt + 1) % 2; var x = [-0.22, 0.12][bt] + (pad.m % 5 - 2) * 0.044; shoe[bt].position.x = x; sp[bt].press(0.5); var ix = Math.round(x / 0.044) + 13; if (ped[ix]) ped[ix].press(0.5); }
      });
      K.on(function (S) { pipes.forEach(function (p) { p.a = p === tgt ? S.amp : p.a * Math.exp(-S.dt * 8); p.mt.emissiveIntensity = p.a * 0.6; }); });
      K.sound([0, 2.4, 0.4], { move: [0, 0.5, 1.8], r0: 0.5, r1: 1.9 });
      K.label('音管|Pipes', [0.62, 3.0, 0.2], { from: 1 });
      K.label('管口|Pipe mouth', [-0.35, 1.8, 0.35], { from: 1, to: 1 });
      K.label('音栓|Stop knobs', [0.75, 1.3, 0.85], { to: 0 });
      K.label('脚键盘|Pedal keyboard', [-0.4, 0.15, 1.4], { to: 0 });
      K.label('风箱|Bellows', [0.95, 0.35, 0.0], { xray: true });
      K.label('风箱室|Wind chest', [-1.0, 1.26, 0.1], { xray: true });
    }
  });
})();
