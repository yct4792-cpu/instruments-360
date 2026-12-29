/* Percussion, set F. Small helpers used only here: struck arms and sticks, bending bars, barrel staves. */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360, PI = Math.PI;
  var UPV = new T.Vector3(0, 1, 0);

  var TC = {};
  function ctex(k, w, h, draw, rep) {
    if (TC[k]) return TC[k];
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; t.wrapS = t.wrapT = T.RepeatWrapping;
    if (rep) t.repeat.set(rep[0], rep[1]);
    t.userData.shared = true; return (TC[k] = t);
  }
  /* wooden staves glued side by side round a barrel (u = round, v = up) */
  function staves(base, dark, n, coat) {
    var map = ctex('stave' + base + n, 1024, 512, function (g, w, h) {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (var i = 0; i < n; i++) {
        var x = i * w / n; g.fillStyle = H.rnd(i) > 0.5 ? 'rgba(255,230,190,' + H.rnd(i + 9) * 0.16 + ')' : 'rgba(40,15,0,' + H.rnd(i + 9) * 0.2 + ')'; g.fillRect(x, 0, w / n, h);
        for (var j = 0; j < 9; j++) { g.strokeStyle = dark; g.globalAlpha = 0.1 + H.rnd(i * 9 + j) * 0.25; g.lineWidth = 0.6 + H.rnd(j + i) * 1.6; var q = x + H.rnd(i * 13 + j) * w / n; g.beginPath(); g.moveTo(q, 0); g.bezierCurveTo(q + 5, h * 0.3, q - 5, h * 0.7, q, h); g.stroke(); }
        g.globalAlpha = 0.75; g.fillStyle = dark; g.fillRect(x, 0, 2, h); g.globalAlpha = 1;
      }
    });
    return new T.MeshPhysicalMaterial({ map: map, roughness: 0.3, clearcoat: coat == null ? 0.9 : coat, clearcoatRoughness: 0.1, side: T.DoubleSide });
  }

  /* An arm that strikes. The hitting point rests just over `tip` and drops onto it on strike().
     bare hand: o.bare. Otherwise a stick of length o.len with head radius o.r. The arm reaches back along +x turned by o.ry. */
  function arm(K, o) {
    var W = K.mat, s = o.s || 1, g = K.group(o.tip, o.p ? { p: o.p } : {}), L = o.bare ? 0.62 * s : o.len || 1.1, r = o.bare ? 0.04 * s : o.r || 0.07;
    g.rotation.y = o.ry || 0;
    var tilt = o.tilt == null ? 0.25 : o.tilt, lift = o.lift == null ? 0.45 : o.lift, up = o.up == null ? 0.12 : o.up;
    var pv = K.group([L * Math.cos(tilt), r + L * Math.sin(tilt), 0], { p: g }), hd;
    if (o.bare) hd = K.hand([-L, 0, 0], { pose: o.pose || 'flat', p: pv, s: s, left: o.left });
    else {
      if (o.draw) o.draw(pv, L);
      else { var m = K.mallet([0, 0, 0], { len: L, r: r, head: o.head, stick: o.stick, sr: o.sr || 0.022, hs: o.hs, p: pv }); m.rotation.y = PI; }
      if (o.hand !== false) { hd = K.hand([-L * (o.grip == null ? 0.16 : o.grip), 0.01, 0], { pose: 'pinch', p: pv, s: s, left: o.left }); hd.rotation.z = o.wrist == null ? 0.12 : o.wrist; }
    }
    if (hd && o.sleeve !== false) {
      var cl = K.m.fabric(o.sleeve || '#3f6a94');
      K.cyl(0.125, 0.15, 0.42, cl, [0.86, 0.12, 0.12], { p: hd.hand, rz: PI / 2 - 0.12 });
      K.ball(0.15, cl, [1.07, 0.145, 0.12], { p: hd.hand });
      K.torus(0.118, 0.02, cl, [0.66, 0.095, 0.12], { p: hd.hand, ry: PI / 2 });
    }
    var t = 9, goal = new T.Vector3(o.tip[0], o.tip[1], o.tip[2]), roll = 0;
    K.on(function (S) {
      t += S.dt; if (roll > 0) { roll -= S.dt; if (t > 0.17) t = 0; }
      var u = t < 0.07 ? 0 : t < 0.36 ? H.ease((t - 0.07) / 0.29) : 1;
      if (roll > 0) u *= 0.5;
      pv.rotation.z = tilt - lift * u; g.userData.u = u;
      g.position.lerp(goal, S.force ? 1 : Math.min(1, S.dt * 26));
      pv.position.y = r + L * Math.sin(tilt) + up * u;
    });
    return { g: g, pv: pv, hand: hd, strike: function (tip) { if (tip) goal.set(tip[0], tip[1], tip[2]); t = 0; roll = 0; }, roll: function (sec) { roll = sec || 0.8; t = 0; }, get busy() { return t < 0.2; } };
  }

  /* A struck bar or tine that really bends. Length runs along z, centred (mode 'free') or fixed at z = 0 (mode 'cant').
     o = {w, h, len, arch (underside cut 0..1), mat, amp, damp, ref, p, rx, ry} */
  function bar(K, pos, o) {
    var w = o.w / 2, h = o.h, c = Math.min(o.w * 0.16, h * 0.35), N = 20, cant = o.mode === 'cant';
    var sec = [[-w, h - c], [-w + c, h], [w - c, h], [w, h - c], [w, 0], [-w, 0]], P = [], uv = [], ix = [], sh = [];
    var ph = cant ? function (t) { return Math.pow(t, 1.8); } : function (t) { return 1.6 * Math.sin(PI * t) - 1; };
    for (var e = 0; e < sec.length; e++) {
      var a = sec[e], b = sec[(e + 1) % sec.length], base = P.length / 3;
      for (var i = 0; i <= N; i++) {
        var t = i / N, z = cant ? t * o.len : (t - 0.5) * o.len, cut = Math.max(0, 1 - Math.pow(Math.abs(t - 0.5) / 0.24, 2.4)) * (o.arch || 0) * h, tip = cant && o.round ? Math.sqrt(Math.max(0.05, 1 - Math.pow(Math.max(0, (t - (1 - o.w * 0.5 / o.len)) / (o.w * 0.5 / o.len)), 2))) : 1;
        [a, b].forEach(function (q, k) { P.push(q[0] * tip, q[1] < h * 0.3 ? cut : q[1], z); uv.push(e < 3 ? (q[0] / w + 1) * 0.12 + (o.seed || 0) : k * 0.06 + (o.seed || 0), t * (o.uv || 0.8)); sh.push(ph(t)); });
      }
      for (i = 0; i < N; i++) { var q0 = base + i * 2; ix.push(q0, q0 + 2, q0 + 1, q0 + 1, q0 + 2, q0 + 3); }
    }
    [0, 1].forEach(function (end) {
      var base = P.length / 3, z = cant ? end * o.len : (end - 0.5) * o.len, tp = cant && o.round && end ? 0.22 : 1;
      sec.forEach(function (q) { P.push(q[0] * tp, q[1], z); uv.push(q[0] * 0.3, q[1]); sh.push(ph(end)); });
      for (var k = 1; k < sec.length - 1; k++) { if (end) ix.push(base, base + k + 1, base + k); else ix.push(base, base + k, base + k + 1); }
    });
    var g = new T.BufferGeometry(); g.setIndex(ix);
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    var m = K.mesh(g, o.mat, pos, { p: o.p, rx: o.rx, ry: o.ry, rz: o.rz });
    m.material = o.mat.clone(); m.material.side = T.DoubleSide; m.frustumCulled = false;
    var em = new T.Color('#ff7a1a'), arr = g.attributes.position.array, st = { a: 0, mesh: m, pos: pos, o: o }, mv = false, phz = 0;
    if (m.material.emissive) m.material.emissive = em;
    m.material.emissiveIntensity = 0;
    K.on(function (S) {
      if (!st.a && !mv) return;
      st.a *= Math.exp(-S.dt * (o.damp || 3)); if (st.a < 0.012) st.a = 0; mv = !!st.a;
      var d = st.a * (o.amp || 0.03) * (S.slow ? 1.7 : 1) * Math.sin(S.vib * 1.2 + 1.2);
      for (var i = 0; i < sh.length; i++) arr[i * 3 + 1] = P[i * 3 + 1] + d * sh[i];
      g.attributes.position.needsUpdate = true; m.material.emissiveIntensity = st.a * 0.22;
    });
    st.hit = function (v) { st.a = v == null ? 1 : v; };
    if (o.ref != null) K.play(m, o.ref);
    return st;
  }
  /* a rod whose two ends can be moved every frame */
  function link(K, r, mat, o) { var m = K.rod([0, 0, 0], [0, 1, 0], r, mat, o), d = new T.Vector3(); m.set = function (a, b) { d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); var L = d.length() || 0.001; m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.scale.y = L; m.quaternion.setFromUnitVectors(UPV, d.divideScalar(L)); }; return m; }

  /* a bronze cymbal lying in the x-z plane whose edge really waves. -> {g, hit(v), choke()} */
  function cymbal(K, o) {
    var R = o.R, NR = 18, NS = 60, P = [], uv = [], ix = [], w1 = [], ph = [], bell = o.bell || 0.2, bh = R * (o.bh || 0.1), bow = R * (o.bow || 0.07);
    var tx = ctex('cym', 256, 512, function (g, w, h) {
      g.fillStyle = '#e2b250'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 260; i++) { g.fillStyle = H.rnd(i) > 0.5 ? 'rgba(255,240,180,' + H.rnd(i + 1) * 0.3 + ')' : 'rgba(110,70,15,' + H.rnd(i + 1) * 0.32 + ')'; g.fillRect(0, H.rnd(i + 2) * h, w, 1 + H.rnd(i + 3) * 1.5); }
      for (i = 0; i < 90; i++) { var x = H.rnd(i + 7) * w, y = H.rnd(i + 8) * h, r = g.createRadialGradient(x, y, 0, x, y, 13); r.addColorStop(0, 'rgba(120,75,15,.3)'); r.addColorStop(0.7, 'rgba(255,240,190,.14)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(x - 13, y - 13, 26, 26); }
    });
    for (var i = 0; i <= NR; i++) for (var j = 0; j <= NS; j++) {
      var u = 0.015 + 0.985 * i / NR, a = j / NS * PI * 2, y = u < bell ? bh * Math.cos(u / bell * PI / 2) : -bow * Math.pow((u - bell) / (1 - bell), 1.4);
      P.push(Math.cos(a) * u * R, y, Math.sin(a) * u * R); uv.push(a / PI * 1.5, u); w1.push(u * u); ph.push(a);
    }
    for (i = 0; i < NR; i++) for (j = 0; j < NS; j++) { var p = i * (NS + 1) + j, q = p + NS + 1; ix.push(p, p + 1, q, q, p + 1, q + 1); }
    var ge = new T.BufferGeometry(); ge.setIndex(ix); ge.setAttribute('position', new T.Float32BufferAttribute(P, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.computeVertexNormals();
    var g = K.group(o.pos, { p: o.p }), m = K.mesh(ge, new T.MeshStandardMaterial({ map: tx, roughness: 0.24, metalness: 0.92, side: T.DoubleSide, envMapIntensity: 1.25 }), null, { p: g });
    m.frustumCulled = false; var rim = K.torus(R, R * 0.006, K.mat.brass(), [0, -bow, 0], { p: g, rx: PI / 2, cast: false });
    var arr = ge.attributes.position.array, st = { g: g, mesh: m, a: 0, damp: o.damp || 1.1 }, mv = false;
    K.on(function (S) {
      if (!st.a && !mv) return; st.a *= Math.exp(-S.dt * st.damp); if (st.a < 0.012) st.a = 0; mv = !!st.a;
      var k = st.a * R * (o.amp || 0.035) * (S.slow ? 1.7 : 1);
      for (var i = 0; i < w1.length; i++) arr[i * 3 + 1] = P[i * 3 + 1] + k * w1[i] * (Math.cos(ph[i] * 3) * Math.cos(S.vib) + 0.6 * Math.cos(ph[i] * 2 + 1) * Math.sin(S.vib * 0.77));
      ge.attributes.position.needsUpdate = true; ge.computeVertexNormals(); rim.visible = !mv;
    });
    st.hit = function (v) { st.a = v == null ? 1 : v; }; if (o.ref != null) K.play(m, o.ref);
    return st;
  }
  var CYP = [[1, 0.3], [1.47, 0.35], [2.09, 0.45], [2.83, 0.5], [3.61, 0.5], [4.52, 0.45], [5.77, 0.4], [7.13, 0.34], [8.9, 0.28], [11.3, 0.2], [14.1, 0.14]];
  var CY = function (dec, wash, hp, o) { return Object.assign({ type: 'modal', p: CYP.map(function (q, i) { return [q[0], q[1], dec * (1 - i * 0.05)]; }), wash: [wash, hp, dec * 1.05, 0.004], strike: [0.5, 5200, 0.004, 0.8], level: 0.17 }, o || {}); };

  /* ================= drum kit ================= */
  H.item({
    id: 'drum-kit', fam: 'perc', region: 'na', e: '🥁', n: '架子鼓（爵士鼓）|Drum Kit',
    what: '一个人用双手双脚同时演奏的一整套鼓和镲。流行、摇滚和爵士乐队的节奏全靠它。|A whole set of drums and cymbals played by one person with both hands and both feet. It drives pop, rock and jazz bands.',
    how: '鼓槌打在鼓皮上，鼓皮和鼓身里的空气一起振动：大鼓又大又松，声音低；小鼓下面贴着一排钢丝，会发出“沙”的响声。镲是薄铜片，被敲后整片波动，发出长长的“锵”。右脚踩踏板敲大鼓，左脚开合踩镲。|Sticks hit the skins, and skin and air vibrate together. The bass drum is large and loose, so it is low; the snare has wires under it that sizzle. Cymbals are thin bronze plates that ripple and ring. The right foot kicks the bass drum and the left foot opens and shuts the hi-hat.',
    nums: [['常见配置|Usual set', '5 个鼓 + 3–4 片（组）镲|5 drums + 3–4 cymbals'], ['大鼓直径|Bass drum', '约 50–56 cm|about 50–56 cm'], ['小鼓直径|Snare drum', '约 35 cm|about 35 cm'], ['音高|Pitch', '没有固定音高|no fixed pitch']],
    when: '约1900–1930年|about 1900–1930', year: 1909, place: ['新奥尔良，美国|New Orleans, USA', 29.95, -90.07],
    hist: '从前一个乐队要几个人分别打大鼓、小鼓和镲。有了大鼓踏板，一个人就能全包。二十世纪初，新奥尔良的爵士鼓手把它们凑成一套，后来加上踩镲和通通鼓，成了今天的样子。|Bands once needed several people for bass drum, snare and cymbals. The foot pedal let one player do it all. Early jazz drummers in New Orleans put the pieces together, and hi-hats and tom-toms later completed the modern kit.',
    famous: ['《唱，唱，唱》（路易·普里马）|Sing, Sing, Sing (Louis Prima)', '爵士、摇滚、流行乐队的节奏组|The rhythm section of jazz, rock and pop bands'],
    facts: ['鼓手的四肢常常在打四种不同的节奏。|A drummer\'s arms and legs may play four different rhythms at once.', '小鼓的响弦可以用旁边的扳手松开，松开后声音像通通鼓。|A lever frees the snare wires; without them the snare sounds like a tom-tom.'],
    care: '镲片用软布擦指纹，别拧得太紧；鼓皮磨出坑就要换；练习时可放消音垫，也要保护耳朵。|Wipe fingerprints off cymbals and never clamp them tight. Replace dented heads. Use practice pads and protect your ears.',
    quiz: [
      ['大鼓是用什么敲的？|How is the bass drum played?', ['脚踩踏板|With a foot pedal', '用头|With the head', '用弓拉|With a bow'], 0, '踏板带动一个软槌。|The pedal swings a soft beater.'],
      ['小鼓的“沙沙”声来自哪里？|What makes the snare sizzle?', ['里面的沙子|Sand inside', '底下的钢丝|Wires underneath', '镲片|The cymbal'], 1, '钢丝贴着底皮一起抖动。|The wires rattle against the bottom head.'],
      ['哪一个声音最低？|Which sounds lowest?', ['踩镲|Hi-hat', '小鼓|Snare', '大鼓|Bass drum'], 2, '它最大，鼓皮也最松。|It is the largest and its head is loose.']
    ],
    wiki: ['Drum kit', '爵士鼓'], media: 'drum kit beat', rec: 'File:Drum beat.ogg',
    voice: { type: 'modal', p: [[1, 1, 0.5]] }, base: 48,
    pads: [{ k: 'kick', n: '大鼓|Bass drum', v: { type: 'modal', p: [[0.42, 1, 0.38], [0.8, 0.25, 0.12], [1.3, 0.12, 0.06]], drop: [1.7, 0.022], strike: [0.6, 1900, 0.004, 0.8], level: 0.3 } },
      { k: 'snare', n: '小鼓|Snare', v: { type: 'modal', p: [[1.42, 1, 0.16], [2.3, 0.7, 0.11], [3.5, 0.4, 0.07]], strike: [0.8, 2600, 0.005, 0.7], wash: [0.85, 1700, 0.3], drop: [1.08, 0.02] } },
      { k: 'hat', n: '踩镲（闭）|Hi-hat closed', v: { type: 'noise', bands: [[8200, 1.2, 1], [10500, 1.6, 0.8], [5600, 3, 0.3]], decay: 0.028, len: 0.2, level: 0.13 } },
      { k: 'open', n: '踩镲（开）|Hi-hat open', v: { type: 'noise', bands: [[7800, 1.1, 1], [10200, 1.6, 0.8], [5200, 3, 0.4]], decay: 0.2, len: 0.9, level: 0.13 } },
      { k: 't1', n: '高通通鼓|High tom', v: SKN(1.38, 0.42) }, { k: 't2', n: '中通通鼓|Middle tom', v: SKN(1.06, 0.5) }, { k: 'ft', n: '落地鼓|Floor tom', v: SKN(0.72, 0.65) },
      { k: 'crash', n: '强音镲|Crash', v: CY(1.9, 1, 3000, { p: CYP.map(function (q, i) { return [q[0] * 3.2, q[1], 1.9 - i * 0.08]; }) }) }, { k: 'ride', n: '节奏镲|Ride', v: CY(1.7, 0.22, 4200, { p: CYP.map(function (q, i) { return [q[0] * 3.9, q[1] * (i === 3 || i === 5 ? 1.8 : 1), 1.7 - i * 0.08]; }), strike: [0.9, 4600, 0.004, 1.2] }) }],
    adj: { kind: 'skin' },
    tune: { n: '节奏示范：摇滚加过门|Rhythm demo: rock beat and fill', bpm: 200, seq: 'kick hat snare hat kick kick snare hat kick hat snare hat kick kick snare open kick ride snare ride kick kick snare ride t1:.5 t1:.5 t1:.5 t1:.5 t2:.5 t2:.5 ft:.5 ft:.5 crash:4' },
    chain: ['手打脚踩|Hands & feet', '鼓皮和镲片|Heads & cymbals', '鼓腔与响弦|Shells & wires', '声音传出|Sound', '大小松紧|Size & tension'],
    view: { cam: [0.5, 3.1, 5.6], at: [0, 1.33, 0] },
    steps: [
      { c: '鼓手坐在后面，双手拿鼓槌，右脚踩大鼓踏板，左脚踩踩镲。|The drummer sits behind with a stick in each hand, the right foot on the bass-drum pedal and the left on the hi-hat.', chain: 0 },
      { c: '鼓皮被敲后上下抖动，镲片像水面一样起伏，响得更久。|Struck skins shake up and down. Cymbals ripple like water and ring much longer.', chain: 1, cam: [1.9, 3.1, 3.9], at: [0.55, 1.45, 0] },
      { c: '透视：踏板带动软槌敲大鼓的后皮；小鼓底下有一排钢丝；鼓里的空气把振动传到另一面。|X-ray: the pedal swings a soft beater onto the back head of the bass drum, wires lie under the snare, and air carries the shaking to the other head.', chain: 2, xray: true, cam: [2.1, 2.2, 4.8], at: [0, 1.2, 0] },
      { c: '鼓声从前后两面出来，镲声向四周散开。大鼓前皮把低音推向观众。|Drums speak from both heads and cymbals spread sound all round. The front head pushes the bass toward the audience.', chain: 3 },
      { c: '越大越松的鼓声音越低。从高通通鼓敲到落地鼓，听听音往下走。|Bigger, looser drums are lower. Play from the high tom to the floor tom and hear the notes fall.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m, chr = M.chrome({ roughness: 0.14 });
      K.stage({ kind: 'rug', paint: '#d9dfe9', floor: '#8b5c38', rug: '#2f3f63', trim: '#d9b36a', rw: 4.4, rd: 3.4, rz: -0.1 });
      var wrap = new T.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, metalness: 0.25, side: T.DoubleSide, map: ctex('spark', 256, 256, function (g, w, h) { g.fillStyle = '#b3141f'; g.fillRect(0, 0, w, h); for (var i = 0; i < 3800; i++) { g.fillStyle = ['rgba(255,190,190,.75)', 'rgba(255,60,60,.6)', 'rgba(70,0,8,.6)'][i % 3]; g.fillRect(H.rnd(i) * w, H.rnd(i + 1) * h, 1 + H.rnd(i + 2) * 2, 1 + H.rnd(i + 3) * 2); } }, [4, 1]) });
      var white = new T.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.55 });
      function tub(o) {
        var g = K.group(o.pos, { p: o.p }), R = o.R, h = o.h;
        K.cyl(R, R, h, o.mat || wrap, [0, -h / 2, 0], { p: g, open: true, seg: 56, shell: true });
        [0.0, -h].forEach(function (y) { K.torus(R + 0.02, 0.026, o.hoop || chr, [0, y, 0], { p: g, rx: PI / 2 }); });
        for (var i = 0; i < o.n; i++) { var a = i / o.n * PI * 2 + 0.3, x = Math.cos(a), z = Math.sin(a); K.rod([x * (R + 0.045), 0.01, z * (R + 0.045)], [x * (R + 0.045), -h - 0.01, z * (R + 0.045)], 0.009, chr, { p: g }); (h > 0.35 ? [-0.16, -h + 0.16] : [-h / 2]).forEach(function (y) { K.box(0.05, 0.11, 0.05, chr, [x * (R + 0.025), y, z * (R + 0.025)], { p: g, ry: -a }); }); }
        var top = K.membrane([0, 0.012, 0], R, white, { p: g, ref: o.ref, amp: R * 0.09 }), bot = K.membrane([0, -h - 0.004, 0], R, white, { p: g, amp: R * 0.06, ref: o.ref });
        K.shell(bot.mesh);
        return { g: g, hit: function (v) { top.hit(v); bot.hit(v * 0.6); }, top: top };
      }
      /* bass drum lies on its side: the front head faces us */
      var bass = tub({ pos: [0, 0.68, -0.36], R: 0.64, h: 0.62, n: 8, ref: 'kick', hoop: W.lacquer('#7d0f17') }); bass.g.rotation.x = -PI / 2;
      K.torus(0.15, 0.012, W.ebony(), [0.33, 0.45, 0.285]); K.cyl(0.148, 0.148, 0.006, M.matte('#23201e'), [0.33, 0.45, 0.283], { rx: PI / 2, shell: true });
      [-1, 1].forEach(function (s) { K.rod([s * 0.6, 0.62, 0.05], [s * 0.86, 0.02, 0.3], 0.02, chr); K.ball(0.035, M.rubber(), [s * 0.86, 0.03, 0.3]); });
      /* bass pedal and beater behind it */
      var ped = K.group([0, 0.04, -1.02]); K.box(0.24, 0.03, 0.62, chr, [0, 0, 0], { p: ped }); var plate = K.group([0, 0.03, -0.28], { p: ped }); K.box(0.17, 0.03, 0.52, M.metal('#8c939c'), [0, 0, 0.27], { p: plate }); plate.rotation.x = -0.32;
      [-0.12, 0.12].forEach(function (x) { K.rod([x, 0, 0.3], [x, 0.42, 0.3], 0.018, chr, { p: ped }); }); K.rod([-0.14, 0.42, 0.3], [0.14, 0.42, 0.3], 0.018, chr, { p: ped });
      var beat = K.group([0, 0.42, 0.3], { p: ped }); K.rod([0, 0, 0], [0, 0.42, 0], 0.014, chr, { p: beat }); K.cyl(0.07, 0.07, 0.11, W.felt('#f1e6cf'), [0, 0.42, 0.02], { p: beat, rx: PI / 2 });
      var shoe = K.group([0, 0.09, -0.02], { p: plate }); K.ball(0.1, M.matte('#33231c'), [0, 0, 0.24], { p: shoe, s: [0.85, 0.6, 2.3] }); K.cyl(0.085, 0.1, 0.55, M.fabric('#31415f'), [0, 0.3, 0.02], { p: shoe, rx: 0.1 });
      /* two rack toms on the bass drum, a floor tom, the snare */
      K.rod([0, 1.28, -0.1], [0, 1.62, -0.1], 0.04, chr); [-1, 1].forEach(function (s) { K.rod([0, 1.58, -0.1], [s * 0.2, 1.56, -0.1], 0.028, chr); });
      var t1 = tub({ pos: [0.42, 1.8, -0.06], R: 0.33, h: 0.4, n: 6, ref: 't1' }), t2 = tub({ pos: [-0.42, 1.8, -0.06], R: 0.36, h: 0.43, n: 6, ref: 't2' });
      t1.g.rotation.set(-0.3, 0, 0.08); t2.g.rotation.set(-0.3, 0, -0.08);
      var ft = tub({ pos: [-1.18, 1.12, -0.32], R: 0.46, h: 0.68, n: 8, ref: 'ft' });
      for (var i = 0; i < 3; i++) { var a = i * PI * 2 / 3 + 0.5; K.tube([[-1.18 + Math.cos(a) * 0.5, 0.95, -0.32 + Math.sin(a) * 0.5], [-1.18 + Math.cos(a) * 0.5, 0.25, -0.32 + Math.sin(a) * 0.5], [-1.18 + Math.cos(a) * 0.58, 0.03, -0.32 + Math.sin(a) * 0.58]], 0.018, chr, {}); K.ball(0.034, M.rubber(), [-1.18 + Math.cos(a) * 0.58, 0.035, -0.32 + Math.sin(a) * 0.58]); }
      var sn = tub({ pos: [0.98, 1.1, -0.5], R: 0.38, h: 0.24, n: 8, ref: 'snare', mat: M.metal('#dfe4ea', { roughness: 0.16, side: T.DoubleSide }) }); sn.g.rotation.x = -0.06;
      for (i = 0; i < 14; i++) K.string([-0.3, -0.262, -0.11 + i * 0.017], [0.3, -0.262, -0.11 + i * 0.017], 0.0045, W.steelString(), { p: sn.g, amp: 0.02, dir: [0, 1, 0], phase: i });
      function tripod(x, z, top, sp) { K.rod([x, 0.3, z], [x, top, z], 0.02, chr); K.cyl(0.032, 0.032, 0.1, chr, [x, top * 0.55, z]); for (var i = 0; i < 3; i++) { var a = i * PI * 2 / 3 + 0.4; K.rod([x, 0.42, z], [x + Math.cos(a) * sp, 0.03, z + Math.sin(a) * sp], 0.016, chr); K.ball(0.03, M.rubber(), [x + Math.cos(a) * sp, 0.03, z + Math.sin(a) * sp]); } }
      tripod(0.98, -0.5, 0.84, 0.32); K.torus(0.22, 0.016, chr, [0.98, 0.83, -0.5], { rx: PI / 2 });
      /* cymbals */
      tripod(1.52, -0.32, 1.72, 0.3); tripod(1.18, 0.12, 2.55, 0.34); tripod(-1.28, 0.2, 2.28, 0.36);
      var hb = cymbal(K, { pos: [1.52, 1.42, -0.32], R: 0.37, ref: 'hat', damp: 9 }); hb.g.rotation.x = PI;
      var hg = K.group([1.52, 1.49, -0.32]), ht = cymbal(K, { pos: [0, 0, 0], p: hg, R: 0.37, ref: 'hat', damp: 5 }); K.cyl(0.035, 0.035, 0.07, chr, [0, 0.07, 0], { p: hg });
      var crG = K.group([1.18, 2.5, 0.12]); crG.rotation.set(0.14, 0, 0.2); var cr = cymbal(K, { pos: [0, 0, 0], p: crG, R: 0.52, ref: 'crash', amp: 0.05 });
      var rdG = K.group([-1.28, 2.22, 0.2]); rdG.rotation.set(0.2, 0, -0.16); var rd = cymbal(K, { pos: [0, 0, 0], p: rdG, R: 0.62, ref: 'ride', amp: 0.025 });
      [crG, rdG].forEach(function (g) { K.cyl(0.035, 0.035, 0.03, W.felt('#7a2222'), [0, 0.075, 0], { p: g }); K.cyl(0.02, 0.028, 0.05, chr, [0, 0.11, 0], { p: g }); });
      var crV = K.vib(crG, { rot: true, axis: 'z', amp: 0.12, speed: 0.25, damp: 1.2 }), rdV = K.vib(rdG, { rot: true, axis: 'x', amp: 0.05, speed: 0.25, damp: 1.4 });
      /* stool */
      K.cyl(0.3, 0.3, 0.14, W.felt('#26262b'), [-0.1, 0.92, -1.75]); K.rod([-0.1, 0.1, -1.75], [-0.1, 0.9, -1.75], 0.035, chr);
      /* sticks: seen from the audience the drummer's right hand is on our left */
      var X = { kick: null, snare: [0.98, 1.12, -0.52], hat: [1.45, 1.5, -0.6], open: [1.45, 1.52, -0.6], t1: [0.42, 1.8, -0.1], t2: [-0.42, 1.8, -0.1], ft: [-1.15, 1.14, -0.38], crash: [1.05, 2.42, -0.3], ride: [-1.2, 2.27, -0.12] };
      var arms = [-1, 1].map(function (s) { return arm(K, { tip: s < 0 ? [-0.35, 1.84, -0.15] : [0.92, 1.14, -0.55], ry: PI / 2 - s * 0.3, len: 0.95, r: 0.026, head: W.maple(), hs: [1.6, 1, 1], sr: 0.017, stick: W.maple(), tilt: 0.35, lift: 0.35, s: 0.8, left: s > 0, sleeve: '#2b2f3c', grip: 0.12 }); });
      var kt = 9, op = 0, opg = 0, sp = [0, 0, 0], flip = 0;
      K.air([[0, 0.68, -0.34], [0, 0.68, 0.24]], 0.5, { waves: 1, size: 0.1 });
      K.sound(sp, { axis: 'y', move: [0, 0.9, 0], r0: 0.2, r1: 0.9 }); var bs = K.group(); K.sound([0, 0.68, 0.32], { p: bs, move: [0, 0, 1.4], r0: 0.4, r1: 1.2, color: '#c0567a' });
      var parts = { snare: sn, t1: t1, t2: t2, ft: ft };
      K.onHit(function (pad) {
        var k = pad.k; bs.visible = k === 'kick';
        if (k === 'kick') { kt = 0; bass.hit(1); sp[1] = -5; return; }
        var p = X[k], h = k === 'ride' || k === 'ft' ? 0 : k === 'hat' || k === 'open' || k === 'crash' ? 1 : k === 'snare' ? 1 : (flip = 1 - flip);
        if (k === 'snare' && S.hits % 2) h = 1;
        arms[h].strike(p); sp[0] = p[0]; sp[1] = p[1] + 0.05; sp[2] = p[2];
        if (parts[k]) parts[k].hit(1);
        if (k === 'crash') { cr.hit(1); crV.hit(1); } if (k === 'ride') { rd.hit(0.8); rdV.hit(1); }
        if (k === 'hat') { ht.hit(0.35); opg = 0; } if (k === 'open') { ht.hit(1); hb.hit(0.8); opg = 1; op = 0.6; }
      });
      K.on(function () { kt += S.dt; op -= S.dt; if (op < 0) opg = 0; var f = kt < 0.08 ? 1 : kt < 0.32 ? 1 - H.ease((kt - 0.08) / 0.24) : 0; beat.rotation.x = -0.62 + f * 0.86; plate.rotation.x = -0.32 + f * 0.24; hg.position.y += ((1.455 + opg * 0.07) - hg.position.y) * (S.force ? 1 : Math.min(1, S.dt * 20)); });
      K.label('大鼓|Bass drum', [-0.35, 0.8, 0.35]);
      K.label('军鼓（小鼓）|Snare drum', [1.0, 1.0, -0.1]);
      K.label('踩镲|Hi-hat', [1.75, 1.5, -0.2]);
      K.label('通通鼓|Tom-toms', [-0.1, 1.95, 0.1]);
      K.label('节奏镲|Ride cymbal', [-1.4, 2.35, 0.3]);
      K.label('踏板和软槌|Pedal & beater', [0.1, 0.45, -0.7], { xray: true });
    }
  });
  function SKN(r, d) { return { type: 'modal', p: [[r, 1, d], [r * 1.59, 0.4, d * 0.45], [r * 2.14, 0.22, d * 0.3], [r * 2.65, 0.14, d * 0.2]], drop: [1.13, 0.05], strike: [0.5, 2400, 0.004, 0.8] }; }

  /* ================= timpani ================= */
  var TP = function (dec, o) { return Object.assign({ type: 'modal', p: [[1, 1, 1.7 * dec], [1.5, 0.62, 1.35 * dec], [1.98, 0.4, 1.0 * dec], [2.44, 0.22, 0.7 * dec], [2.91, 0.14, 0.5 * dec], [0.66, 0.16, 0.14]], strike: [0.35, 480, 0.012, 0.7], drop: [1.015, 0.05] }, o || {}); };
  H.item({
    id: 'timpani', fam: 'perc', region: 'eu', e: '🥘', n: '定音鼓|Timpani',
    what: '像大铜锅一样的鼓，能打出明确的音高。交响乐队里打雷一样的隆隆声常常就是它。|Drums like giant copper kettles that play real notes. The thunder in an orchestra is often the timpani.',
    how: '软头槌敲在离边不远的地方，鼓皮振动。大铜碗把鼓皮背面的空气关住，这会把鼓皮的几个泛音推到很整齐的位置，所以耳朵能听出清楚的音高。踩踏板会把鼓皮拉紧或放松，音就升高或降低。|Soft mallets strike a little way in from the edge. The copper bowl traps the air behind the skin, and this nudges the skin\'s overtones into neat steps, so we hear a clear note. Pressing the pedal tightens the skin and raises the pitch; releasing it lowers it.',
    nums: [['常用一组|Usual set', '4–5 个|4–5 drums'], ['直径|Diameter', '约 58–81 cm|about 58–81 cm'], ['整组音域|Range of a set', '约 C2–A3|about C2–A3'], ['本页定音|Tuned here', 'F2、B♭2、D3、F3|F2, B♭2, D3, F3']],
    when: '15世纪传入欧洲；踏板式约19世纪后期|in Europe from the 15th century; pedals from the late 19th', year: 1450, place: ['德累斯顿，德国|Dresden, Germany', 51.05, 13.74],
    hist: '它的祖先是中东的成对锅形鼓，骑兵把它挂在马背两侧。传到欧洲后，它先和小号一起出现在宫廷和军队，十七世纪起进入乐队。十九世纪德国德累斯顿的工匠改进了踏板，换音从此又快又方便。|Its ancestors are the paired kettledrums of the Middle East, carried on horses and camels. In Europe they first joined trumpets at court and in armies, then the orchestra from the 17th century. In the 19th century makers in Dresden perfected the pedal, which made note changes quick.',
    famous: ['《查拉图斯特拉如是说》开头（理查·施特劳斯）|Opening of Also sprach Zarathustra (Richard Strauss)', '第九交响曲 第二乐章（贝多芬）|Symphony No. 9, second movement (Beethoven)', '《惊愕》交响曲（海顿）|Surprise Symphony (Haydn)'],
    facts: ['鼓手会把耳朵贴近鼓皮，轻轻哼着调音，乐队还在演奏呢。|Players tune with an ear close to the skin while the orchestra is still playing.', '不打鼓面正中间，因为那里声音又闷又短。|They avoid the exact centre: it sounds dull and short.'],
    care: '盖上圆盖保护鼓皮，不要把东西放在上面；搬动时握住支架，不要抓铜碗或鼓圈。|Keep the round covers on and put nothing on the head. Move them by the struts, not by the rim.',
    quiz: [
      ['鼓手怎样快速改变音高？|How does the player change the note quickly?', ['踩踏板|With the pedal', '换衣服|By changing clothes', '倒水|By pouring water'], 0, '踏板拉紧鼓皮，音就升高。|The pedal tightens the skin and raises the note.'],
      ['鼓身像什么？|What does the body look like?', ['一根管子|A pipe', '一口大锅|A big kettle', '一个盒子|A box'], 1, '所以英文也叫 kettledrum。|That is why they are also called kettledrums.'],
      ['最大的那个鼓声音怎样？|How does the biggest one sound?', ['最高|Highest', '听不见|Silent', '最低|Lowest'], 2, '鼓皮越大，振动越慢。|A bigger skin vibrates more slowly.']
    ],
    wiki: ['Timpani', '定音鼓'], media: 'timpani', rec: 'File:Timpani audio.ogg',
    voice: TP(1), base: 46,
    pads: [{ k: 'a', n: '1号 F2|Drum 1 F2', m: 41 }, { k: 'b', n: '2号 B♭2|Drum 2 B♭2', m: 46 }, { k: 'c', n: '3号 D3|Drum 3 D3', m: 50 }, { k: 'd', n: '4号 F3|Drum 4 F3', m: 53 },
      { k: 'roll', n: '滚奏 F2|Roll on F2', m: 41, v: TP(1.5, { trem: [15, 0.42], attack: 0.18, len: 2 }) }, { k: 'gl', n: '踏板上滑|Pedal slide', v: TP(1.4, { glide: [1, 1.5, 0.75], len: 1.8 }) }],
    adj: { kind: 'skin', n: '鼓皮张力（踏板）|Skin tension (pedal)' },
    tune: { n: '原创小段：庆典鼓点|Original phrase: ceremony', bpm: 126, seq: 'b:1 b:.5 b:.5 a b c:.5 c:.5 c b:2 d:.5 c:.5 b a:.5 a:.5 b a:2 gl:2 a:.5 a:.5 a:.5 a:.5 roll:3 b:.5 c:.5 d a b:3' },
    chain: ['软槌敲击|Soft mallets', '鼓皮振动|Skin', '铜碗里的空气|Air in bowl', '声音传出|Sound', '踏板变音|Pedal'],
    view: { cam: [0.15, 4.6, 4.65], at: [0, 0.84, -0.05] },
    steps: [
      { c: '鼓手站在四个鼓中间，双手各拿一根毡头槌，敲离鼓边约一掌宽的地方。|The player stands inside the curve of four drums and strikes with felt mallets about a hand\'s width from the rim.', chain: 0 },
      { c: '鼓皮一上一下地振动，声音又深又长。|The skin moves up and down with a long deep sound.', chain: 1, cam: [-0.4, 4.0, 2.9], at: [-0.9, 1.35, 0.35] },
      { c: '透视：铜碗封住空气，让泛音排得整齐，音高才清楚。中间的拉杆连着踏板，拉动整圈鼓皮。|X-ray: the bowl traps the air so the overtones line up and the note is clear. A central rod joins the pedal to the hoop and pulls the whole skin.', chain: 2, xray: true, cam: [0.3, 2.9, 5.3], at: [0, 0.9, -0.1] },
      { c: '声音从鼓面向上、向四周散开，充满整个音乐厅。|Sound spreads up and out from the heads and fills the hall.', chain: 3 },
      { c: '点“踏板上滑”：踏板压下，鼓皮收紧，音就滑上去。大鼓低、小鼓高。|Try the pedal slide: the pedal goes down, the skin tightens and the note glides up. Big drums are low, small ones high.', chain: 4, cam: [0.1, 3.9, 5.6], at: [0, 0.95, 0] }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m, chr = M.chrome({ roughness: 0.16 }), cast = M.metal('#4b525b', { roughness: 0.4, metalness: 0.6 });
      var cop = new T.MeshPhysicalMaterial({ color: '#e07a3c', roughness: 0.2, metalness: 0.95, clearcoat: 0.6, side: T.DoubleSide, envMapIntensity: 1.3 });
      K.stage({ kind: 'wood', paint: '#e4d6c4', floor: '#b98553' });
      var set = [['a', -1.08, 0.55, 0.76], ['b', -0.67, -0.95, 0.65], ['c', 0.68, -0.95, 0.6], ['d', 1.06, 0.5, 0.55]].map(function (d, di) {
        var R = d[3], top = 1.42, g = K.group([d[1], 0, d[2]]), dep = R * 0.95;
        g.rotation.y = Math.atan2(-d[1] * 1.0, 1.9 - d[2]);
        var pr = []; for (var i = 0; i <= 24; i++) { var a = i / 24 * PI / 2; pr.push([Math.max(0.05, Math.pow(Math.sin(a), 0.85) * R), -Math.pow(Math.cos(a), 0.9) * dep]); }
        K.lathe(pr, cop, [0, top - 0.03, 0], { p: g, shell: true, seg: 60 });
        /* hammered look: rings of shallow dents are too fine to model, so just a rim bead */
        K.torus(R + 0.015, 0.03, cop, [0, top - 0.05, 0], { p: g, rx: PI / 2, shell: true });
        var hoop = K.group([0, top, 0], { p: g });
        K.torus(R + 0.045, 0.028, chr, [0, 0.0, 0], { p: hoop, rx: PI / 2 });
        var sk = K.membrane([0, 0.012, 0], R + 0.04, W.skin('#f3ead6'), { p: hoop, ref: d[0], amp: R * 0.085, damp: 1.4 });
        /* tension screws with T handles */
        for (i = 0; i < 6; i++) { var b = i / 6 * PI * 2 + 0.52, x = Math.cos(b) * (R + 0.08), z = Math.sin(b) * (R + 0.08); K.rod([x, 0.02, z], [x, -0.42, z], 0.013, chr, { p: hoop }); K.box(0.07, 0.09, 0.05, chr, [x, -0.06, z], { p: hoop, ry: -b }); K.rod([x - Math.sin(b) * 0.05, 0.05, z + Math.cos(b) * 0.05], [x + Math.sin(b) * 0.05, 0.05, z - Math.cos(b) * 0.05], 0.013, chr, { p: hoop }); }
        /* struts and suspension ring, base casting, wheels */
        K.torus(R + 0.05, 0.022, chr, [0, top - 0.36, 0], { p: g, rx: PI / 2 });
        for (i = 0; i < 4; i++) { b = i / 4 * PI * 2 + PI / 4; var c = Math.cos(b), s = Math.sin(b); K.tube([[c * (R + 0.05), top - 0.36, s * (R + 0.05)], [c * (R + 0.02), top - 0.7, s * (R + 0.02)], [c * R * 0.62, 0.4, s * R * 0.62], [c * R * 0.5, 0.2, s * R * 0.5]], 0.03, chr, { p: g }); K.rod([0, 0.17, 0], [c * R * 0.85, 0.12, s * R * 0.85], 0.045, cast, { p: g }); K.cyl(0.055, 0.055, 0.04, M.rubber(), [c * R * 0.85, 0.056, s * R * 0.85], { p: g, rz: PI / 2, ry: b }); }
        K.cyl(R * 0.5, R * 0.56, 0.12, cast, [0, 0.22, 0], { p: g });
        /* pedal toward the player */
        var pd = K.group([0, 0.17, R * 0.42], { p: g }); K.box(0.19, 0.035, 0.44, cast, [0, 0, 0.22], { p: pd }); for (i = 0; i < 4; i++) K.box(0.16, 0.012, 0.03, M.rubber(), [0, 0.022, 0.09 + i * 0.09], { p: pd });
        /* tuning gauge */
        var ga = K.group([-(R * 0.62), top + 0.02, -(R * 0.0) + R * 0.86], { p: g }); K.tube([[-0.16, 0, 0], [0, 0.02, 0.05], [0.16, 0, 0]], 0.012, W.brass(), { p: ga }); for (i = -2; i <= 2; i++) K.box(0.03, 0.045, 0.01, M.white(), [i * 0.07, 0.03, 0.05 - Math.abs(i) * 0.014], { p: ga }); var nd = K.ball(0.022, M.gloss('#d8232a'), [0, 0.035, 0.07], { p: ga });
        /* pull rod and spider inside (X-ray) */
        var rod = K.group(null, { p: g }); K.rod([0, 0.24, 0], [0, top - dep * 0.62, 0], 0.03, W.steelString(), { p: rod }); for (i = 0; i < 6; i++) { b = i / 6 * PI * 2 + 0.52; K.rod([0, top - dep * 0.62, 0], [Math.cos(b) * (R - 0.02), top - 0.2, Math.sin(b) * (R - 0.02)], 0.014, W.steelString(), { p: rod }); } K.onlyXray(rod);
        var air = K.air([[0, top - 0.06, 0], [0, top - dep * 0.8, 0]], R * 0.72, { p: g, waves: 1, size: 0.12, n: 200 });
        return { k: d[0], g: g, sk: sk, R: R, pos: g.position, top: top, hoop: hoop, pd: pd, nd: nd, rod: rod, air: air, u: 0, go: 0 };
      });
      var felt = W.felt('#f3ecdc');
      var arms = [-1, 1].map(function (s) { return arm(K, { tip: [s * 0.8, 1.45, 0.4], ry: -PI / 2 + s * 0.35, len: 1.0, r: 0.075, hs: [0.85, 1, 1], head: felt, sr: 0.02, stick: W.maple(), tilt: 0.35, lift: 0.36, s: 0.85, left: s < 0, sleeve: '#1d1f27' }); });
      var sp = [0, 1.5, 0]; K.sound(sp, { axis: 'y', move: [0, 1.2, 0], r0: 0.35, r1: 1.2 });
      var flip = 0, gt = 9;
      K.onHit(function (pad) {
        var k = pad.k === 'roll' ? 'a' : pad.k === 'gl' ? 'b' : pad.k, d = set.filter(function (q) { return q.k === k; })[0], i = set.indexOf(d);
        d.sk.hit(1); flip = 1 - flip; var ply = new T.Vector3(-d.pos.x, 0, 1.6 - d.pos.z).normalize(), side = i === 0 ? 0 : i === 3 ? 1 : flip;
        var t = function (o) { return [d.pos.x + ply.x * d.R * 0.55 + o, d.top + 0.03, d.pos.z + ply.z * d.R * 0.55]; };
        if (pad.k === 'roll') { arms[0].strike(t(-0.14)); arms[1].strike(t(0.16)); arms[0].roll(1.3); arms[1].roll(1.22); } else arms[side].strike(t(0));
        sp[0] = d.pos.x; sp[1] = d.top; sp[2] = d.pos.z; gt = pad.k === 'gl' ? 0 : 9; set.forEach(function (q) { q.air.visible = S.xray && q === d; });
      });
      K.on(function () {
        gt += S.dt;
        set.forEach(function (d) { var g = (S.adj - 1) * 0.8 + (d.k === 'b' && gt < 1.8 ? Math.min(1, gt / 0.75) * 0.6 : 0); d.u += (g - d.u) * (S.force ? 1 : Math.min(1, S.dt * 12)); d.pd.rotation.x = -0.1 + d.u * 0.32; d.nd.position.x = d.u * 0.22; d.hoop.position.y = d.top - d.u * 0.025; d.rod.position.y = -d.u * 0.05; if (d.k === 'a' && S.padKey === 'roll' && S.hitT < 1.2) d.sk.a = Math.max(d.sk.a, 0.6); });
      });
      K.label('鼓皮|Skin head', [-1.2, 1.5, 0.35]);
      K.label('铜锅|Copper bowl', [-1.35, 0.95, 1.05]);
      K.label('踏板|Pedal', [0.55, 0.25, 1.15]);
      K.label('音高指示|Tuning gauge', [0.55, 1.5, 0.75]);
      K.label('拉杆|Pull rod', [-0.67, 0.75, -0.95], { xray: true });
    }
  });

  /* ================= cymbals ================= */
  H.item({
    id: 'cymbals', fam: 'perc', region: 'me', e: '💥', n: '镲（对镲）|Cymbals',
    what: '两片薄薄的圆铜片，一手一片对撞，“锵——”地一声又亮又长。|Two thin round bronze plates, one in each hand, clashed together with a bright, long “crash”.',
    how: '两片铜一擦一碰，整片就弯来弯去地波动。薄而宽的铜片有成百上千种振动方式，频率不成倍数，混在一起就听不出固定的音高，只觉得闪闪发亮。中间的鼓包是最不动的地方，所以皮带从那里穿过。|When the plates brush and strike, waves run all over the bronze. A thin wide plate can vibrate in hundreds of ways at once, and the pitches do not line up, so we hear shimmer instead of a note. The dome in the middle hardly moves, so the straps pass through there.',
    nums: [['直径|Diameter', '约 40–50 cm|about 40–50 cm'], ['材料|Metal', '铜和约 20% 的锡|copper with about 20% tin'], ['厚度|Thickness', '约 1–2 mm|about 1–2 mm'], ['音高|Pitch', '没有固定音高|no fixed pitch']],
    when: '三千多年前|over 3,000 years ago', year: -1200, place: ['伊斯坦布尔，土耳其|Istanbul, Turkey', 41.01, 28.98],
    hist: '古代西亚和埃及的人们早就用镲来祭祀和跳舞，后来沿着丝绸之路传到中国和印度。十七世纪起，伊斯坦布尔的工匠以铸镲闻名；十八世纪，土耳其军乐的风潮把它带进欧洲乐队。|People of ancient western Asia and Egypt used cymbals in worship and dance, and they reached India and China along trade routes. Istanbul makers became famous from the 17th century, and in the 18th a fashion for Turkish military music brought cymbals into European orchestras.',
    famous: ['第四交响曲 末乐章（柴可夫斯基）|Symphony No. 4, finale (Tchaikovsky)', '《罗密欧与朱丽叶》幻想序曲（柴可夫斯基）|Romeo and Juliet overture (Tchaikovsky)'],
    facts: ['好的镲手不会让两片正正地对撞，那样中间会吸住空气，只发出“噗”的一声。|Good players never clash them perfectly flat: trapped air would make just a “pfft”.', '有的交响曲里，镲手静坐半个多小时，只为了敲一下。|In some symphonies the player sits still for half an hour to play a single crash.'],
    care: '拿边缘或皮带，不要用手摸满指印；用软布擦，皮带磨损要马上换；绝不能摔。|Hold by the straps, wipe with a soft cloth, replace worn straps at once and never drop them.',
    quiz: [
      ['镲是用什么做的？|What are cymbals made of?', ['铜和锡的合金|Copper and tin (bronze)', '塑料|Plastic', '玻璃|Glass'], 0, '青铜又硬又有弹性。|Bronze is hard and springy.'],
      ['怎样让声音马上停？|How do you stop the sound?', ['对着它吹气|Blow on it', '把镲边贴在身上|Press the edge to your body', '举得更高|Lift it higher'], 1, '身体吸收了振动。|Your body soaks up the vibration.'],
      ['为什么听不出固定的音？|Why do we not hear a clear note?', ['太重了|It is too heavy', '没有声音|It is silent', '许多不成倍数的振动混在一起|Many unrelated vibrations mix'], 2, '混合起来就像“闪光”的噪音。|Together they make a shimmering noise.']
    ],
    wiki: ['Cymbal', '钹'], media: 'cymbals crash', rec: 'File:Cymbal sounds.ogg',
    voice: CY(2.6, 1, 2600), base: 64,
    pads: [{ k: 'crash', n: '大力对撞|Big crash', v: CY(2.8, 1.1, 2400, { len: 3.4 }) }, { k: 'soft', n: '轻轻一碰|Soft clash', v: CY(1.7, 0.5, 3600, { level: 0.1, len: 2.2 }) },
      { k: 'choke', n: '撞后止音|Crash and stop', v: CY(0.32, 1.1, 2400, { len: 0.4 }) }, { k: 'swish', n: '擦镲|Slide', v: CY(1.2, 1.4, 5200, { p: CYP.map(function (q) { return [q[0] * 2, q[1] * 0.4, 0.8]; }), wash: [1.6, 5200, 1.1, 0.14], strike: [0.01, 5000, 0.004, 1], level: 0.12 }) },
      { k: 'roll', n: '颤抖滚奏|Two-plate roll', v: CY(2.2, 1.2, 3200, { attack: 0.5, wash: [1.3, 3200, 2.4, 0.6], trem: [13, 0.5], strike: [0.01, 5000, 0.004, 1], len: 2.2, level: 0.13 }) }],
    adj: { kind: 'size', n: '镲的大小|Cymbal size' },
    tune: { n: '节奏示范：进行曲|Rhythm demo: march', bpm: 112, seq: 'crash - soft soft crash - choke choke soft soft crash:2 swish:2 choke choke soft soft choke - roll:3 crash:3' },
    chain: ['双手对撞|Clash', '铜片波动|Plates ripple', '无数泛音|Many overtones', '声音四散|Sound', '大小与止音|Size & damping'],
    view: { cam: [0.4, 2.6, 5.9], at: [0, 1.95, 0] },
    steps: [
      { c: '两手握住皮带，让两片镲一高一低地擦着碰过去，而不是正正相撞。|Hold the straps and let the plates brush past each other, one a little higher, rather than meeting flat.', chain: 0 },
      { c: '铜片像风中的旗子一样波动，边缘动得最大。|The bronze ripples like a flag in the wind, most of all at the edge.', chain: 1, cam: [2.7, 2.9, 3.4], at: [0.25, 1.95, 0.1] },
      { c: '透视：看看皮带怎样穿过中间的孔。中间几乎不动，边缘分成许多段一上一下，高低频率混成“锵”。|X-ray: the strap passes through the hole in the dome. The middle hardly moves while the edge splits into many waving parts, and all the pitches mix into a crash.', chain: 2, xray: true, cam: [1.9, 2.5, 4.4], at: [0, 1.95, 0] },
      { c: '声音从两片镲的正反面向四周飞出去，能盖过整个乐队。|Sound flies off both faces of both plates, loud enough to rise above a whole orchestra.', chain: 3 },
      { c: '试试“撞后止音”：把镲贴在身上，声音马上停。镲越大，声音越低越长。|Try crash and stop: pressing the plates to the body ends the sound. Bigger cymbals sound lower and longer.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m, R = 1.18;
      K.stage({ kind: 'studio', paint: '#3d5273', floor: '#7a5a48' });
      var Q = K.group([0, 1.98, 0]); Q.rotation.y = -0.5; Q.rotation.z = 0.05;
      var lea = new T.MeshStandardMaterial({ color: '#8a4a25', roughness: 0.7, side: T.DoubleSide }), sk = W.skinTone();
      var pl = [-1, 1].map(function (s) {
        var g = K.group([s * 0.62, 0, 0], { p: Q }), in2 = K.group(null, { p: g });
        var c = cymbal(K, { pos: [0, 0, 0], p: in2, R: R, bell: 0.21, bh: 0.085, bow: 0.05, ref: 'crash', amp: 0.045, damp: 0.9 }); c.g.rotation.z = -s * PI / 2; /* the dome points outward */
        /* leather strap through the hole: loop outside, knot of tails inside */
        K.tube([[-s * 0.02, 0, 0], [s * 0.16, 0.02, 0], [s * 0.3, 0.2, 0.0], [s * 0.42, 0.16, 0], [s * 0.42, -0.16, 0], [s * 0.3, -0.2, 0], [s * 0.16, -0.02, 0]], 0.035, lea, { p: in2, seg: 60 });
        for (var i = 0; i < 4; i++) { var a = i * PI / 2 + 0.6; K.box(0.012, 0.3, 0.05, lea, [-s * 0.0 + s * 0.07, Math.cos(a) * 0.13, Math.sin(a) * 0.13], { p: in2, rx: a, r: 0.004 }); }
        K.torus(0.1, 0.028, lea, [s * 0.13, 0, 0], { p: in2, ry: PI / 2 });
        /* a fist round the strap, wrist and sleeve */
        var h = K.group([s * 0.36, 0, 0], { p: in2 });
        for (i = 0; i < 4; i++) { var y = 0.17 - i * 0.115; K.tube([[s * 0.16, y, 0.1], [s * 0.02, y + 0.01, 0.13], [-s * 0.1, y, 0.06], [-s * 0.08, y, -0.06], [s * 0.05, y, -0.1]], 0.062 - i * 0.002, sk, { p: h }); }
        K.ball(0.2, sk, [s * 0.15, 0, 0.0], { p: h, s: [0.75, 1.2, 0.85] });
        K.tube([[s * 0.17, 0.12, -0.13], [s * 0.05, 0.25, -0.08], [-s * 0.07, 0.28, 0.0]], 0.066, sk, { p: h }); K.ball(0.066, sk, [-s * 0.07, 0.28, 0], { p: h });
        K.tube([[s * 0.2, -0.05, 0], [s * 0.42, -0.24, 0], [s * 0.72, -0.62, 0]], 0.115, sk, { p: h, sides: 16 });
        K.tube([[s * 0.66, -0.54, 0], [s * 0.95, -0.95, 0], [s * 1.12, -1.35, 0]], 0.18, M.fabric('#a3202c'), { p: h, sides: 18 }); K.ball(0.18, M.fabric('#a3202c'), [s * 1.12, -1.35, 0], { p: h }); K.torus(0.165, 0.03, W.gold(), [s * 0.68, -0.56, 0], { p: h, rx: PI / 2, ry: s * 0.6 });
        if (s > 0) K.shell(c.mesh);
        return { g: g, i: in2, c: c, s: s };
      });
      K.sound([-0.3, 0, 0], { p: Q, axis: 'x', move: [-1.4, 0.2, 0], r0: 0.9, r1: 1.8, color: '#ffd27a' }); K.sound([0.3, 0, 0], { p: Q, axis: 'x', move: [1.4, 0.2, 0], r0: 0.9, r1: 1.8 });
      var fl = K.glow([0, 0, 0], '#ffdf8a', 1.6, { p: Q }), t = 9, mode = 'crash'; fl.material.opacity = 0;
      K.onHit(function (pad) { t = 0; mode = pad.k; var v = mode === 'soft' ? 0.5 : mode === 'swish' ? 0.45 : 1; pl.forEach(function (p) { p.c.damp = mode === 'choke' ? 7 : 0.9; p.c.hit(v); }); });
      K.on(function () {
        t += S.dt; var sep = 0.62, off = 0.1, tw = 0.1;
        if (mode === 'crash' || mode === 'choke') { var u = t < 0.06 ? 0 : H.ease((t - 0.06) / 0.4); if (mode === 'choke') u *= 0.35; sep = 0.1 + u * 0.72; off = -0.12 + u * 0.32; tw = 0.03 + u * 0.24; if (t > 1.2) { var b = H.ease((t - 1.2) / 0.8); sep += (0.62 - sep) * b; off += (0.1 - off) * b; tw += (0.1 - tw) * b; } }
        else if (mode === 'soft') { u = t < 0.05 ? 0 : H.ease((t - 0.05) / 0.4); sep = 0.09 + u * 0.4; off = 0.05 * u; tw = 0.12; }
        else if (mode === 'swish') { u = Math.min(1, t / 0.55); sep = 0.09 + (t > 0.55 ? H.ease((t - 0.55) / 0.4) * 0.5 : 0); off = -0.4 + u * 0.6; tw = 0.02; }
        else if (mode === 'roll') { if (t < 2) { sep = 0.12 + 0.03 * Math.sin(t * 60); off = 0.05 * Math.sin(t * 40); tw = 0.04; pl.forEach(function (p) { p.c.a = Math.max(p.c.a, 0.7); }); } }
        pl.forEach(function (p) { p.g.position.x = p.s * sep; p.g.position.y = p.s * off; p.i.rotation.z = -p.s * tw; p.i.scale.setScalar(0.6 + 0.4 * S.adj); });
        fl.material.opacity = t < 0.16 && mode !== 'swish' ? 0.8 * (1 - t / 0.16) : 0;
      });
      K.label('皮带|Leather strap', [0.75, 2.45, 0.7]);
      K.label('镲帽（中间鼓包）|Bell (dome)', [0.55, 1.75, 0.85], { from: 1 });
      K.label('镲边：动得最大|Edge: moves the most', [-0.55, 3.05, -0.4]);
    }
  });

  /* ================= triangle ================= */
  var TR = function (d, o) { return Object.assign({ type: 'modal', p: [[1, 0.35, d], [1.73, 0.7, d * 1.0], [2.62, 1, d * 0.95], [3.38, 0.8, d * 0.9], [4.51, 0.7, d * 0.75], [5.67, 0.55, d * 0.6], [7.02, 0.4, d * 0.5], [8.6, 0.25, d * 0.4]], beat: 2.2, strike: [0.35, 7000, 0.002, 1], level: 0.11 }, o || {}); };
  H.item({
    id: 'triangle', fam: 'perc', region: 'eu', e: '🔺', n: '三角铁|Triangle',
    what: '一根弯成三角形的钢条，有一个角是开口的。用小钢棒轻敲，“叮——”声又亮又远。|A steel rod bent into a triangle with one corner left open. A tap with a thin steel beater gives a bright “ting” that carries far.',
    how: '敲一下，钢条就快速地弯来弯去，同时发出很多很高的频率，彼此不成倍数，所以听不出固定的音。它挂在一根细线上，几乎没有东西挡住振动，才能响很久；用手一捏，声音马上停。|A tap makes the rod bend to and fro very fast in many ways at once. The pitches are high and unrelated, so we hear sparkle, not one note. It hangs from a thin loop, so almost nothing stops the vibration and it rings on. Pinch it and it stops at once.',
    nums: [['边长|Side length', '约 15–25 cm|about 15–25 cm'], ['材料|Material', '钢|steel'], ['开口|Open corner', '1 个|1'], ['音高|Pitch', '很高，但没有固定音高|very high, but no fixed pitch']],
    when: '中世纪欧洲，约14世纪已有图画|medieval Europe; pictured by about the 14th century', year: 1350, place: ['维也纳，奥地利|Vienna, Austria', 48.21, 16.37],
    hist: '中世纪的三角铁常挂着几个小铁环，叮叮当当。十八世纪，模仿土耳其军乐的风潮把它带进歌剧和交响乐。十九世纪李斯特在钢琴协奏曲里给了它一段很显眼的独奏。|Medieval triangles often carried jingling rings. In the 18th century the fashion for Turkish-style music brought it into operas and symphonies. In the 19th Liszt gave it a famous solo in a piano concerto.',
    famous: ['第一钢琴协奏曲（李斯特）|Piano Concerto No. 1 (Liszt)', '《卡门》中的吉普赛之歌（比才）|Gypsy Song from Carmen (Bizet)', '巴西福罗舞曲（传统）|Brazilian forró dance music'],
    facts: ['巴西的福罗乐队里，三角铁从头敲到尾，手一开一合打出节奏。|In Brazilian forró the triangle plays all the time, with the hand opening and closing to shape the beat.', '它看起来最简单，可是要在八十人的乐队里敲得刚刚好，一点也不容易。|It looks simple, but placing one perfect ting in an 80-player orchestra is hard.'],
    care: '擦干防锈；挂线用细的尼龙线，线太粗声音会变闷；线旧了要换。|Keep it dry so it does not rust. Hang it from thin line, since thick cord dulls the sound, and renew worn loops.',
    quiz: [
      ['三角铁有几个角是开口的？|How many corners are open?', ['一个|One', '三个|Three', '没有|None'], 0, '开口让声音更散，没有固定音高。|The gap helps it avoid a clear note.'],
      ['为什么要用细线挂着？|Why hang it from a thin loop?', ['好看|To look nice', '让它自由振动|So it can vibrate freely', '怕它飞走|So it cannot fly away'], 1, '手一握住，声音就没了。|If you grip it, the sound dies.'],
      ['怎样打出快速的“叮铃铃”？|How do you play a fast roll?', ['用力摔|Throw it', '对它唱歌|Sing to it', '在角落里来回快敲|Beat quickly inside a corner'], 2, '小棒在两边之间来回碰。|The beater bounces between two sides.']
    ],
    wiki: ['Triangle (musical instrument)', '三角铁'], media: 'triangle instrument', rec: 'File:LatinTriangle.ogg',
    voice: TR(2.6), base: 88,
    pads: [{ k: 'ting', n: '叮（自由响）|Ting (open)', v: TR(2.8, { len: 3.2 }) }, { k: 'soft', n: '轻敲底边|Soft tap', v: TR(2.0, { p: [[1, 0.8, 2.2], [1.73, 1, 2], [2.62, 0.7, 1.8], [3.38, 0.35, 1.5], [4.51, 0.2, 1.2]], level: 0.07, len: 2.4 }) }, { k: 'damp', n: '捏住敲|Damped', v: TR(0.12, { beat: 0, len: 0.25 }) }, { k: 'roll', n: '滚奏|Roll', v: TR(2.4, { trem: [17, 0.55], attack: 0.06, len: 1.9 }) }],
    adj: { kind: 'size', n: '三角铁大小|Triangle size' },
    tune: { n: '节奏示范：福罗舞|Rhythm demo: forró', bpm: 200, seq: 'damp damp ting damp damp damp ting damp damp damp ting damp damp ting ting - soft soft damp damp ting:2 damp damp ting damp damp damp ting damp roll:4 ting:3' },
    chain: ['小棒敲击|Beater taps', '钢条弯曲振动|Rod bends', '波来回跑|Waves run', '声音传出|Sound', '捏住就停|Pinch to stop'],
    view: { cam: [0.5, 2.3, 5.6], at: [0.02, 2.02, 0] },
    steps: [
      { c: '三角铁用细线挂在支架上（也可以用手提着），一只手拿小钢棒轻敲一条边。|The triangle hangs from a stand on a thin loop (or from the hand). A thin steel beater taps one side.', chain: 0 },
      { c: '钢条很快地弯来弯去（图里放大了很多），频率有几千赫兹。|The rod bends to and fro (much enlarged here) thousands of times a second.', chain: 1, cam: [1.5, 2.3, 3.7], at: [0.25, 1.9, 0] },
      { c: '振动透视：弯曲的波沿着钢条跑，遇到开口就弹回来，来回很多次，所以响得久。|Vibration X-ray: bending waves run along the rod, bounce back at the open ends and go round many times, so it rings on.', chain: 2, xray: true, cam: [-0.5, 2.3, 4.9], at: [0, 2.0, 0] },
      { c: '声音很小，但因为很高、很亮，在大乐队里也听得见。|It is a small sound, but so high and bright that it cuts through a big orchestra.', chain: 3 },
      { c: '比较“叮”和“捏住敲”：手指一碰，振动就被吸走。三角铁越大，声音越低。|Compare ting and damped: touching fingers soak up the vibration. A bigger triangle sounds lower.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m, st = M.metal('#e3e8ee', { roughness: 0.12, metalness: 1 }), sk = W.skinTone();
      K.stage({ kind: 'studio', paint: '#35607a', floor: '#c79a6a' });
      var P = K.group([0, 3.32, 0]), rr = 0.062, A = [0, -0.18], B = [1.22, -2.3], C = [-1.22, -2.3];
      var mixp = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0]; };
      var c1 = 0.1, sides = [[mixp(A, B, c1), mixp(A, B, 1 - c1)], [mixp(B, C, c1), mixp(B, C, 0.955)], [mixp(C, A, 0.045), mixp(C, A, 1 - c1)]];
      var T3 = K.group(null, { p: P });
      var strs = sides.map(function (s, i) { return K.string(s[0], s[1], rr, st, { p: T3, amp: 0.05, damp: 1.1, dir: i === 1 ? [0, 1, 0] : [1, 0.55 * (i ? -1 : 1), 0], phase: i * 1.3, ref: i === 1 ? 'soft' : 'ting', hit: 0.16, glow: '#ffb04a' }); });
      /* rounded corners: top and bottom right are bends, bottom left stays open */
      var corner = function (p, v, q) { var pts = []; for (var i = 0; i <= 10; i++) { var t = i / 10, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t; pts.push([p[0] * a + v[0] * b + q[0] * c, p[1] * a + v[1] * b + q[1] * c, 0]); } K.tube(pts, rr, st, { p: T3, seg: 24, sides: 14 }); K.ball(rr, st, p, { p: T3 }); K.ball(rr, st, q, { p: T3 }); };
      corner(sides[2][1], A, sides[0][0]); corner(sides[0][1], B, sides[1][0]);
      [sides[1][1], sides[2][0]].forEach(function (p) { K.ball(rr * 1.02, st, p, { p: T3 }); });
      /* loop of line and the wooden clip, held from above */
      K.tube([[0.0, 0.36, 0.05], [-0.09, 0.1, 0.08], [-0.05, -0.36, 0.02], [0, -0.4, 0], [0.05, -0.36, -0.02], [0.09, 0.1, -0.08], [0.0, 0.36, -0.05]], 0.011, W.nylon('#f6f2e2'), { p: P, seg: 40 });
      K.box(0.5, 0.16, 0.2, W.maple(), [0, 0.42, 0], { p: P }); K.cyl(0.05, 0.05, 0.22, W.brass(), [-0.12, 0.42, 0], { p: P, rx: PI / 2 });
      K.rod([0, 0.42, 0], [0, 0.42, -0.62], 0.032, W.silver(), { p: P }); K.rod([-1.7, 0.42, -0.62], [0.12, 0.42, -0.62], 0.032, W.silver(), { p: P }); K.rod([-1.62, 0.1, -0.62], [-1.62, 3.95, -0.62], 0.045, W.silver());
      K.cyl(0.075, 0.075, 0.16, M.black(), [-1.62, 3.74, -0.62]); for (var q = 0; q < 3; q++) { var qa = q * PI * 2 / 3 + 0.3; K.rod([-1.62, 0.5, -0.62], [-1.62 + Math.cos(qa) * 0.6, 0.04, -0.62 + Math.sin(qa) * 0.6], 0.03, W.silver()); }
      /* the free hand pinches the left side to stop the sound */
      var fg = K.hand([0, 0, 0], { pose: 'pinch', p: P, s: 1.25, left: true }), fgp = mixp(C, A, 0.5); fg.rotation.set(0, PI + 0.25, -0.35, 'YXZ');
      K.cyl(0.125, 0.15, 0.5, M.fabric('#23262f'), [0.9, 0.12, 0.12], { p: fg.hand, rz: PI / 2 - 0.12 });
      /* the beater works against the right side */
      var mid = mixp(A, B, 0.6), F = K.group([mid[0] + rr * 0.87, 3.32 + mid[1] + rr * 0.5, 0]); F.rotation.z = -PI / 3;
      var ar = arm(K, { p: F, tip: [0, 0, 0], ry: -1.05, len: 1.2, r: 0.026, head: st, sr: 0.026, stick: st, tilt: 0.42, lift: 0.3, up: 0.1, s: 1.15, sleeve: '#23262f', grip: 0.14, wrist: -0.1 });
      /* X-ray: wave crests running along the whole rod between the open ends */
      var path = K.curve([sides[2][0], mixp(C, A, 0.5), sides[2][1], [0, A[1] - 0.05, 0], sides[0][0], mixp(A, B, 0.5), sides[0][1], [B[0] - 0.08, B[1] + 0.06, 0], sides[1][0], mixp(B, C, 0.5), sides[1][1]]);
      var wv = K.group(null, { p: P });
      [['#ff8a1f', 1], ['#38a8ff', -1]].forEach(function (d) { K.particles(90, d[0], 0.3, function (i, v) { if (S.amp < 0.03) return false; var u = i / 90, e = Math.sin((u * 9 + d[1] * S.t * 1.1) * PI * 2); path.getPointAt(H.clamp(u, 0, 1), v); v.x += Math.sin(u * 7) * 0.02; v.y += e * 0.13 * Math.min(1, S.amp * 1.4); v.z += 0.08; }, { p: wv, tex: 'spark', o: 1 }).material.depthTest = false; });
      K.onlyXray(wv);
      var sg = K.group(null, { p: P }); K.sound([0, -1.5, 0.1], { p: sg, move: [0, 0, 1.3], r0: 0.3, r1: 1.5, color: '#ffe08a' });
      var dmp = 0, sway = 0, F0 = F.position.clone();
      K.onHit(function (pad) {
        var k = pad.k, v = k === 'soft' ? 0.45 : k === 'damp' ? 0.35 : 1; strs.forEach(function (s, i) { s.pluck(v * (i === 0 ? 1 : 0.75)); }); dmp = k === 'damp' ? 0.7 : 0; sway = k === 'damp' ? 0.2 : 1; swt = 0;
        if (k === 'soft') { F.position.set(0.3, 3.32 + B[1] - rr, 0); F.rotation.z = PI + 0.25; } else { F.position.copy(F0); F.rotation.z = -PI / 3; }
        ar.strike([0, 0, 0]); if (k === 'roll') ar.roll(1.5);
      });
      var swt = 9, fk = 0;
      K.on(function () {
        swt += S.dt; dmp -= S.dt; T3.rotation.y = sway * 0.16 * Math.sin(swt * 4) * Math.exp(-swt * 0.8); T3.rotation.z = -sway * 0.03 * Math.sin(swt * 5) * Math.exp(-swt * 0.9);
        fk += ((dmp > 0 ? 1 : 0) - fk) * (S.force ? 1 : Math.min(1, S.dt * 25)); fg.position.set(fgp[0] - 0.02 - (1 - fk) * 0.4, fgp[1] + (1 - fk) * -0.25, 0.05 + (1 - fk) * 0.3);
        if (dmp > 0) strs.forEach(function (s) { s.a *= Math.exp(-S.dt * 14); });
        T3.scale.setScalar(0.65 + 0.35 * S.adj);
        if (S.padKey === 'roll' && S.hitT < 1.4) strs.forEach(function (s) { s.a = Math.max(s.a, 0.7); });
      });
      K.label('开口的角|Open corner', [-1.3, 0.98, 0.1]);
      K.label('细挂线|Thin loop', [-0.12, 3.35, 0.1]);
      K.label('钢条|Steel rod', [0.42, 2.5, 0.1]);
      K.label('钢棒|Steel beater', [1.35, 1.75, 0.5]);
    }
  });

  /* ---------- two rows of tuned bars, seen from the player's side (low notes on the left, naturals in front) ----------
     o: lo, hi, w(t) bar width, gap, len(t), h, arch, mat, amp, damp, y, up (extra height of the back row), gz (half gap between rows) */
  var BLK = [1, 3, 6, 8, 10];
  function bank(K, o) {
    var B = {}, list = [], x = 0, nat = [], m;
    for (m = o.lo; m <= o.hi; m++) if (BLK.indexOf(m % 12) < 0) nat.push(m);
    nat.forEach(function (n) { var t = (n - o.lo) / (o.hi - o.lo), w = o.w(t); B[n] = { m: n, x: x + w / 2, w: w, t: t, L: o.len(t), acc: false }; x += w + o.gap; });
    var W0 = x - o.gap;
    for (m = o.lo; m <= o.hi; m++) if (!B[m] && B[m - 1] && B[m + 1]) { var a = B[m - 1], b = B[m + 1], tt = (m - o.lo) / (o.hi - o.lo); B[m] = { m: m, x: (a.x + a.w / 2 + b.x - b.w / 2) / 2, w: o.w(tt), t: tt, L: o.len(tt), acc: true }; }
    for (m = o.lo; m <= o.hi; m++) { var q = B[m]; if (!q) continue; q.x -= W0 / 2; q.z = q.acc ? -o.gz - q.L / 2 : o.gz + q.L / 2; q.y = o.y + (q.acc ? o.up : 0); q.bar = bar(K, [q.x, q.y, q.z], { w: q.w, h: o.h, len: q.L, arch: (o.arch || 0) * (1 - q.t * 0.55), mat: typeof o.mat === 'function' ? o.mat(q) : o.mat, amp: o.amp || 0.04, damp: o.damp || 3, ref: { m: m }, seed: H.rnd(m), p: o.p }); list.push(q); }
    return { b: B, list: list, W: W0, nearest: function (m) { return B[m] || list.reduce(function (a, b) { return Math.abs(b.m - m) < Math.abs(a.m - m) ? b : a; }); } };
  }
  /* two mallets that take turns, rising rings over the bar, and air moving in that bar's tube */
  function play2(K, S, bk, o) {
    var h = o.h, arms = [-1, 1].map(function (s) { return arm(K, { p: o.p, tip: [s * 0.35, bk.b[bk.list[0].m].y + h, 0.3], ry: -PI / 2 + s * 0.42, len: o.len || 1.0, r: o.r, head: o.head, hs: o.hs, sr: o.sr || 0.017, stick: o.stick, tilt: 0.45, lift: 0.32, s: 0.82, left: s < 0, sleeve: o.sleeve, grip: 0.12 }); });
    var side = 0, last = 0, sp = [0, 0, 0]; K.sound(sp, { p: o.p, axis: 'y', move: [0, 1.15, 0], r0: 0.12, r1: 0.85 });
    K.onHit(function (pad) {
      var q = bk.nearest(pad.m == null ? 72 : pad.m); q.bar.hit(1); side = q.x < -bk.W * 0.32 ? 0 : q.x > bk.W * 0.32 ? 1 : pad.m === last ? 1 - side : q.x > (bk.b[last] ? bk.b[last].x : 0) ? 1 : 0; last = pad.m;
      arms[side].strike([q.x, q.y + h, q.z + q.L * (q.acc ? 0.3 : 0.06)]); sp[0] = q.x; sp[1] = q.y + h; sp[2] = q.z; if (o.hit) o.hit(q);
    });
    return arms;
  }
  function railCord(K, bk, acc, f, mat, r, p, h) {
    var l = bk.list.filter(function (q) { return q.acc === acc; }), pts = []; l.forEach(function (q) { pts.push([q.x, q.y + h * 0.45, q.z + f * q.L]); }); var a = l[0], b = l[l.length - 1]; pts.unshift([a.x - 0.16, a.y + h * 0.4, a.z + f * a.L]); pts.push([b.x + 0.14, b.y + h * 0.4, b.z + f * b.L]);
    return K.tube(pts, r, mat, { p: p, seg: pts.length * 6, sides: 6 });
  }

  /* ================= xylophone ================= */
  H.item({
    id: 'xylophone', zoom: 1.32, fam: 'perc', region: 'eu', e: '🎼', n: '木琴|Xylophone',
    what: '一排按钢琴键盘排列的硬木条，用小槌敲，声音又干又脆，像在跳踢踏舞。|A row of hard wooden bars laid out like a piano keyboard and struck with mallets. The sound is dry and crisp, like tap dancing.',
    how: '敲木条，它就中间向下、两头向上地弯来弯去。木条越短，弯得越快，音越高。木琴的木条底下挖得比马林巴浅，泛音高出一个八度再加五度，所以声音更尖更亮。下面的金属管让声音大一点。|A struck bar bends like a bow, middle down and ends up. Shorter bars bend faster and sound higher. The underside is cut less deeply than on a marimba, so the overtone is an octave and a fifth above, which makes it sharp and bright. Metal tubes below add loudness.',
    nums: [['音域|Range', '约 F4–C8（乐队木琴）|about F4–C8 (orchestral)'], ['木条|Bars', '约 44 根|about 44'], ['木条材料|Bar material', '红木或合成材料|rosewood or synthetic'], ['记谱|Written', '比实际低一个八度|one octave lower than it sounds']],
    when: '欧洲约16世纪起有记载|recorded in Europe from about the 16th century', year: 1511, place: ['巴黎，法国|Paris, France', 48.86, 2.35],
    hist: '木条琴在东南亚和非洲历史悠久。欧洲从前把木条放在稻草捆上敲，叫“草琴”。十九世纪的巡演艺人让它出了名；1874年，圣桑在《骷髅之舞》里用它模仿骨头碰撞的声音。|Bar instruments are old in South-East Asia and Africa. In Europe the bars once lay on bundles of straw. Touring players made it popular in the 19th century, and in 1874 Saint-Saëns used it for rattling bones in Danse macabre.',
    famous: ['《骷髅之舞》（圣桑）|Danse macabre (Saint-Saëns)', '《动物狂欢节》之“化石”（圣桑）|Fossils from The Carnival of the Animals (Saint-Saëns)', '《加兰特舞曲》（卡巴列夫斯基）|The Comedians: Galop (Kabalevsky)'],
    facts: ['英文名来自希腊语：“xylon”是木头，“phone”是声音。|The name is Greek: xylon means wood and phone means sound.', '小朋友玩的彩色金属片琴其实是钟琴，不是木琴。|Many toy “xylophones” have metal bars, so they are really glockenspiels.'],
    care: '木条怕潮怕晒，用软布擦；不要用金属槌敲木条，会敲出坑。|Keep the wood from damp and sun and wipe with a soft cloth. Never use metal mallets: they dent the bars.',
    quiz: [
      ['真正的木琴，琴条是什么做的？|What are the bars of a real xylophone made of?', ['木头|Wood', '钢|Steel', '玻璃|Glass'], 0, '“xylon”就是木头。|Xylon means wood.'],
      ['短木条的声音怎样？|How does a short bar sound?', ['更低|Lower', '更高|Higher', '一样|The same'], 1, '短的弯得快。|Short bars bend faster.'],
      ['《化石》里木琴像什么？|What does it imitate in Fossils?', ['大象|An elephant', '下雨|Rain', '骨头碰撞|Rattling bones'], 2, '干脆的声音很像骨头相碰。|Its dry clicks sound like bones.']
    ],
    wiki: ['Xylophone', '木琴'], media: 'xylophone',
    voice: { type: 'modal', p: [[1, 1, 0.42], [3, 0.42, 0.16], [6.1, 0.24, 0.08], [9.8, 0.1, 0.04]], strike: [0.4, 3600, 0.003, 1] },
    range: [65, 96], key: 0, maxPads: 16, base: 72, padFrom: 72,
    adj: { kind: 'bar' },
    tune: { n: '《两只老虎》（法国民歌 雅克兄弟）|Frère Jacques (French folk song)', bpm: 150, seq: 'C5 D5 E5 C5 C5 D5 E5 C5 E5 F5 G5:2 E5 F5 G5:2 G5:.5 A5:.5 G5:.5 F5:.5 E5 C5 G5:.5 A5:.5 G5:.5 F5:.5 E5 C5 C5 G4 C5:2 C5 G4 C5:2' },
    chain: ['硬槌敲击|Hard mallets', '木条弯曲|Bar bends', '共鸣管|Resonator tubes', '声音传出|Sound', '长短定音高|Length sets pitch'],
    view: { cam: [0.9, 3.9, 4.6], at: [0, 1.12, 0.05] },
    steps: [
      { c: '双手各拿一根硬头槌，敲在木条中间，马上弹开。|Hold a hard mallet in each hand, strike the middle of a bar and bounce off.', chain: 0 },
      { c: '木条像小弓一样弯来弯去。穿绳的两个点几乎不动，所以绑在那里不会挡住声音。|The bar bends like a little bow. The two points where the cord passes hardly move, so holding it there does not stop the sound.', chain: 1, cam: [0.9, 2.75, 2.6], at: [0.25, 1.62, 0.3] },
      { c: '透视：每根木条下面有一根金属管，下端封住。管里的空气按同样的音高振动，把声音加大。|X-ray: under each bar hangs a metal tube closed at the bottom. The air in it vibrates at the same note and makes it louder.', chain: 2, xray: true, cam: [0.7, 2.0, 4.9], at: [0, 1.2, 0] },
      { c: '声音短而脆，马上就停，所以快速的音符也听得清清楚楚。|The sound is short and crisp, so even very fast notes stay clear.', chain: 3, cam: [-1.7, 3.3, 4.7], at: [0, 1.15, 0] },
      { c: '像钢琴一样：前排是白键，后排是黑键。越往右木条越短，音越高。|It is laid out like a piano: white notes in front, black notes behind. The bars get shorter and higher toward the right.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m, Y = 1.62, h = 0.082;
      K.stage({ kind: 'wood', paint: '#d5e3d3', floor: '#bb8a5a' });
      var bk = bank(K, { lo: 65, hi: 96, w: function () { return 0.152; }, gap: 0.018, len: function (t) { return 0.98 - 0.5 * t; }, h: h, arch: 0.38, mat: W.rosewood(), amp: 0.045, damp: 5, y: Y, up: 0.075, gz: 0.03 });
      var blk = M.metal('#30343b', { roughness: 0.35, metalness: 0.6 }), tub = M.metal('#c9d0d8', { roughness: 0.2, side: T.DoubleSide });
      [false, true].forEach(function (a) { [-0.28, 0.28].forEach(function (f) { railCord(K, bk, a, f, W.silk('#efe6cf'), 0.012, null, h); }); });
      /* felt-topped wooden rails under the bars */
      var L0 = bk.b[65], L1 = bk.b[96], xl = -bk.W / 2 - 0.16, xr = bk.W / 2 + 0.16;
      [[0.03 + L0.L * 0.22, 0.03 + L1.L * 0.22], [0.03 + L0.L * 0.78, 0.03 + L1.L * 0.78], [-0.03 - 0.95 * 0.22, -0.03 - 0.48 * 0.22], [-0.03 - 0.95 * 0.78, -0.03 - 0.5 * 0.78]].forEach(function (z, i) { var y = Y - 0.05 + (i > 1 ? 0.075 : 0); K.rod([xl, y, z[0]], [xr, y, z[1]], 0.028, W.maple()); });
      bk.list.forEach(function (q) { var len = 0.6 * Math.pow(2, -(q.m - 65) / 19) + 0.05, r = 0.058; q.tl = len; q.ty = q.y - 0.1; K.cyl(r, r, len, tub, [q.x, q.ty - len / 2, q.z], { open: true, seg: 20, shell: true }); K.cyl(r, r, 0.015, tub, [q.x, q.ty - len, q.z], { seg: 20 }); });
      [[0.5, 0.27], [-0.48, -0.27]].forEach(function (z, i) { K.box(bk.W + 0.1, 0.03, 0.045, tub, [0, Y - 0.16 + i * 0.07, (z[0] + z[1]) / 2], { ry: 0.066 * (i ? -1 : 1) }); });
      /* end frames and wheels */
      [[xl, L0.L, 0.95], [xr, L1.L, 0.5]].forEach(function (e, i) {
        var zf = e[1] + 0.08, zb = -e[2] - 0.08; K.box(0.07, 0.2, zf - zb, W.maple(), [e[0], Y - 0.08, (zf + zb) / 2], { r: 0.02 });
        var f = Math.max(zf, 0.72), b = Math.min(zb, -0.7);
        [[zf - 0.12, f], [zb + 0.12, b]].forEach(function (z) { K.tube([[e[0], Y - 0.15, z[0]], [e[0], 0.9, (z[0] + z[1]) / 2], [e[0], 0.18, z[1]]], 0.04, blk, {}); K.torus(0.075, 0.032, M.rubber(), [e[0], 0.1, z[1]], { ry: PI / 2 }); });
        K.rod([e[0], 0.32, f - 0.03], [e[0], 0.32, b + 0.03], 0.034, blk);
      });
      K.rod([xl, 0.32, -0.3], [xr, 0.32, -0.3], 0.034, blk); K.rod([xl, 0.32, -0.3], [0, 1.0, -0.45], 0.018, blk); K.rod([xr, 0.32, -0.3], [0, 1.0, -0.45], 0.018, blk);
      var air = K.air([[0, 0, 0], [0, -1, 0]], 0.045, { n: 60, waves: 1, size: 0.09 });
      play2(K, S, bk, { h: h, r: 0.05, head: W.lacquer('#1f6fc2'), stick: W.maple(), sleeve: '#7a4fa0', hit: function (q) { air.position.set(q.x, q.ty, q.z); air.scale.set(1, q.tl, 1); } });
      K.on(function () { for (var i = 0; i < bk.list.length; i++) bk.list[i].bar.mesh.scale.z = S.adj; });
      K.label('硬木条|Hard wooden bars', [-0.9, Y + 0.12, 0.7]);
      K.label('穿绳：几乎不动的点|Cord at the still point', [0.95, Y + 0.12, 0.62], { from: 1, to: 1 });
      K.label('共鸣管|Resonator tubes', [-0.9, 1.2, 0.7]);
      K.label('后排=黑键|Back row = black notes', [0.5, Y + 0.25, -0.6]);
    }
  });

  /* ================= marimba ================= */
  H.item({
    id: 'marimba', zoom: 1.32, fam: 'perc', region: 'la', e: '🌮', n: '马林巴|Marimba',
    what: '木琴的“大姐姐”：木条更宽更薄，下面挂着长长的共鸣管，声音又深又暖，像水滴落进木桶。|The xylophone\'s big sister, with wider, thinner bars and long resonator tubes. The sound is deep and warm, like drops falling into a wooden barrel.',
    how: '木条底下挖了一个深深的弧，这样第一个泛音刚好比基音高两个八度，声音圆润。软头槌只激起低沉的部分。每根木条下的管子长度正好让管里的空气和木条同步振动，于是声音又大又长。音越低，管子越长。|A deep arch is cut under each bar so that its first overtone sits exactly two octaves above the note, giving a round tone. Soft mallets wake mostly the low part. Each tube is just long enough for its air to vibrate in step with the bar, making the note louder. Lower notes need longer tubes.',
    nums: [['音域|Range', '常见 4⅓–5 个八度|often 4⅓–5 octaves'], ['最低音|Lowest note', '五个八度的到 C2|C2 on a five-octave one'], ['长度|Length', '约 2–2.8 米|about 2–2.8 m'], ['鼓槌|Mallets', '2 根或 4 根，绕毛线|2 or 4, wrapped in yarn']],
    when: '现代音乐会型约1910年起|modern concert form from about 1910', year: 1894, place: ['恰帕斯州，墨西哥|Chiapas, Mexico', 16.75, -93.12],
    hist: '非洲的葫芦木琴随着被贩卖的非洲人来到中美洲，危地马拉和墨西哥南部的人们把葫芦换成木箱共鸣器，又加上了黑键。二十世纪初，美国的工厂改用金属管，它走上了音乐会舞台。|African gourd xylophones came to Central America with enslaved Africans. In Guatemala and southern Mexico the gourds became wooden boxes and the black notes were added. In the early 1900s US makers fitted metal tubes and it reached the concert stage.',
    famous: ['《马林巴协奏曲》（克雷斯顿）|Concertino for Marimba (Creston)', '危地马拉民间马林巴乐队|Folk marimba bands of Guatemala'],
    facts: ['马林巴是危地马拉的国家乐器。|The marimba is the national instrument of Guatemala.', '前排漂亮的弧形长管，高音那一边有些是“假长管”，里面中间就封住了。|The tubes in front form a handsome arch, but the long ones on the high side are partly for show: they are blocked part-way up.'],
    care: '用软槌，不要把东西放在木条上；避开空调口和太阳，木头太干会变音。|Use soft mallets, put nothing on the bars and keep it away from sun and air conditioners; very dry wood goes out of tune.',
    quiz: [
      ['和木琴相比，马林巴的声音怎样？|Compared with a xylophone, a marimba sounds…', ['更低更暖|lower and warmer', '更尖|sharper', '像铃铛|like a bell'], 0, '木条更宽、底下挖得更深，管子也更长。|Wider bars, deeper arches and longer tubes.'],
      ['木条下面的管子有什么用？|What are the tubes for?', ['装水|To hold water', '让声音更响更长|To make notes louder', '当脚架|To stand on'], 1, '管里的空气一起振动。|The air inside vibrates too.'],
      ['它是哪个国家的国家乐器？|It is the national instrument of…', ['冰岛|Iceland', '日本|Japan', '危地马拉|Guatemala'], 2, '那里的节日常有马林巴乐队。|Festivals there often have marimba bands.']
    ],
    wiki: ['Marimba', '马林巴琴'], media: 'marimba', rec: 'File:Chiapanecas marimba.ogg',
    voice: { type: 'modal', p: [[1, 1, 1.05], [4, 0.2, 0.26], [9.9, 0.06, 0.08]], strike: [0.22, 700, 0.008, 0.8], body: [[180, 2, 0.3]] },
    range: [48, 84], key: 0, maxPads: 16, base: 60, padFrom: 55,
    adj: { kind: 'bar' },
    tune: { n: '《蟑螂歌》（墨西哥民歌）|La Cucaracha (Mexican folk tune)', bpm: 132, seq: 'C4:.5 C4:.5 C4:.5 F4:1.5 A4 C4:.5 C4:.5 C4:.5 F4:1.5 A4:1.5 F4 F4:.5 E4:.5 E4:.5 D4:.5 D4:.5 C4:2 C4:.5 C4:.5 C4:.5 E4:1.5 G4 C4:.5 C4:.5 C4:.5 E4:1.5 G4:1.5 C5 D5:.5 C5:.5 Bb4:.5 A4:.5 G4:.5 F4:2' },
    chain: ['软槌敲击|Soft mallets', '木条弯曲|Bar bends', '长管共鸣|Tube resonates', '声音传出|Sound', '长短定音高|Length sets pitch'],
    view: { cam: [-0.75, 3.6, 5.3], at: [0, 1.12, 0.1] },
    steps: [
      { c: '用绕着毛线的软槌敲木条中间。高手一只手拿两根，双手共四根。|Strike the middle of a bar with a yarn-wrapped mallet. Experts hold two in each hand, four in all.', chain: 0 },
      { c: '宽宽的木条慢慢地大幅弯曲，底下挖空的弧让它又软又低沉。|The wide bar bends slowly and widely. The arch cut underneath makes it flexible and deep.', chain: 1, cam: [-1.3, 2.75, 3.2], at: [-0.5, 1.7, 0.3] },
      { c: '透视：管子里的空气正好和木条一起振动。看右边，长管里面有隔板：真正用到的只有上面一段。|X-ray: the air in the tube vibrates in step with the bar. On the right, plugs inside the long tubes show that only the top part is really used.', chain: 2, xray: true, cam: [-0.4, 1.6, 5.5], at: [0, 1.12, 0] },
      { c: '声音从木条和管口一起涌出来，圆圆的，像水滴落进木桶。|Sound wells up from bar and tube together, round as a drop falling into a barrel.', chain: 3, cam: [1.7, 3.3, 5.2], at: [0, 1.12, 0.1] },
      { c: '从左到右，木条由宽变窄、由长变短，音也从低到高。|From left to right the bars go from wide and long to narrow and short, and the notes from low to high.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m, Y = 1.78, h = 0.07;
      K.stage({ kind: 'rug', paint: '#f2dfc4', floor: '#a9733f', rug: '#2c6a62', trim: '#efc46a', rw: 4.4 });
      var bk = bank(K, { lo: 48, hi: 84, w: function (t) { return 0.185 - 0.068 * t; }, gap: 0.012, len: function (t) { return 1.16 - 0.6 * t; }, h: h, arch: 0.62, mat: function (q) { return q.m % 5 === 2 ? W.mahogany() : W.rosewood(); }, amp: 0.05, damp: 2.4, y: Y, up: 0.07, gz: 0.03 });
      var gold = W.brass({ side: T.DoubleSide }), xl = -bk.W / 2 - 0.13, xr = bk.W / 2 + 0.13;
      [false, true].forEach(function (a) { [-0.28, 0.28].forEach(function (f) { railCord(K, bk, a, f, W.silk('#d8c48e'), 0.012, null, h); }); });
      [[0.03 + 1.16 * 0.78, 0.03 + 0.56 * 0.78], [0.03 + 1.16 * 0.22, 0.03 + 0.56 * 0.22], [-0.03 - 1.12 * 0.22, -0.03 - 0.58 * 0.22], [-0.03 - 1.12 * 0.78, -0.03 - 0.58 * 0.78]].forEach(function (z, i) { K.rod([xl, Y - 0.04 + (i > 1 ? 0.07 : 0), z[0]], [xr, Y - 0.04 + (i > 1 ? 0.07 : 0), z[1]], 0.026, W.mahogany()); });
      bk.list.forEach(function (q) {
        var real = 1.36 * Math.pow(2, -(q.m - 48) / 13.5) + 0.05, r = q.w * 0.41, show = q.acc ? Math.max(real, 0.5) : Math.max(real, 0.62 + 0.72 * Math.pow(Math.max(0, (q.t - 0.36) / 0.64), 1.5)), top = q.y - 0.06, z = q.z * (q.acc ? 0.95 : 0.98);
        q.tl = real; q.ty = top; q.tz = z;
        K.cyl(r, r, show, gold, [q.x, top - show / 2, z], { open: true, seg: 22, shell: true });
        K.torus(r, 0.008, gold, [q.x, top - show, z], { rx: PI / 2 });
        K.cyl(r * 0.95, r * 0.95, 0.025, M.matte('#2d6fb0'), [q.x, top - real, z], { seg: 20 });
      });
      [1, -1].forEach(function (s) { var z0 = s * (0.03 + 0.57) + (s > 0 ? 0.1 : -0.1), z1 = s * 0.31 + (s > 0 ? 0.07 : -0.07); [Y - 0.2].forEach(function (y) { K.rod([xl, y + (s < 0 ? 0.07 : 0), z0], [xr, y + (s < 0 ? 0.07 : 0), z1], 0.02, gold); }); });
      /* carved wooden end panels on wheels */
      [[xl, 1.2, 1.16], [xr, 0.62, 0.62]].forEach(function (e) {
        var zf = e[1] + 0.08, zb = e[2] + 0.08, base = Math.max(0.62, zf * 0.78);
        var out = K.smooth([[-zb, 1.86], [-zb, 1.6], [-base * 0.62, 1.2], [-base * 0.5, 0.75], [-base * 0.8, 0.3], [-base, 0.14], [base, 0.14], [base * 0.8, 0.3], [base * 0.5, 0.75], [base * 0.62, 1.2], [zf, 1.6], [zf, 1.86]], 90);
        K.body(out.map(function (p) { return [-p[0], p[1]]; }), 0.09, W.mahogany(), W.mahogany(), [e[0], 0, 0], { ry: PI / 2, holes: [[0, 1.42, Math.min(0.3, zf * 0.4), 0.13]] });
        [-base * 0.85, base * 0.85].forEach(function (z) { K.torus(0.075, 0.03, M.rubber(), [e[0], 0.1, z], { ry: PI / 2 }); });
      });
      K.box(bk.W + 0.3, 0.13, 0.06, W.mahogany(), [0, 0.34, 0]);
      var air = K.air([[0, 0, 0], [0, -1, 0]], 0.06, { n: 90, waves: 1, size: 0.11 });
      play2(K, S, bk, { h: h, r: 0.085, hs: [0.9, 1, 1], head: W.felt('#d6452f'), stick: W.maple(), sleeve: '#e0a93a', len: 1.05, hit: function (q) { air.position.set(q.x, q.ty, q.tz); air.scale.set(1, q.tl, 1); } });
      K.on(function () { for (var i = 0; i < bk.list.length; i++) bk.list[i].bar.mesh.scale.z = S.adj; });
      K.label('木条（底下有弧）|Bars (arched below)', [-1.2, Y + 0.12, 0.85]);
      K.label('共鸣管|Resonator tubes', [-0.55, 1.15, 0.7]);
      K.label('隔板：真正的管底|Plug: the real end', [1.1, 1.45, 0.45], { xray: true });
      K.label('毛线槌|Yarn mallet', [0.5, Y + 0.35, 0.5]);
    }
  });

  /* ================= glockenspiel ================= */
  H.item({
    id: 'glockenspiel', fam: 'perc', region: 'eu', e: '✨', n: '钟琴（铝板琴）|Glockenspiel',
    what: '装在小箱子里的一排钢片，用硬槌敲，声音像一串闪亮的小铃铛。|A row of steel bars in a small case. Struck with hard mallets, it sparkles like a string of tiny bells.',
    how: '钢比木头硬得多，弯一下弹回来非常快，能量也损失得很慢，所以声音又高又长。它的泛音和基音不成倍数，混起来就像铃声。钢片在离两端约五分之一的地方被垫住和固定，那里几乎不动。|Steel is much stiffer than wood: it springs back very fast and loses energy slowly, so the notes are high and long. Its overtones are not neat multiples of the note, which gives a bell-like sound. The bars are held about a fifth of the way from each end, where they hardly move.',
    nums: [['音域|Range', '约 G5–C8（实际音高）|about G5–C8 (sounding)'], ['钢片|Bars', '约 30–37 片|about 30–37'], ['记谱|Written', '比实际低两个八度|two octaves lower than it sounds'], ['槌头|Mallet heads', '硬塑料或黄铜|hard plastic or brass']],
    when: '17–18世纪|17th–18th century', year: 1739, place: ['萨尔茨堡，奥地利|Salzburg, Austria', 47.8, 13.04],
    hist: '德语名字的意思是“钟的演奏”。最早是一组小钟，后来工匠用钢片代替小钟，更轻也更便宜。莫扎特在歌剧《魔笛》里让捕鸟人帕帕盖诺拥有一套神奇的铃铛，用的就是带键盘的钟琴。|The German name means “playing of bells”. It began as a set of small bells, later replaced by lighter, cheaper steel bars. In The Magic Flute Mozart gave the bird-catcher Papageno magic bells, played on a keyboard glockenspiel.',
    famous: ['《魔笛》帕帕盖诺的魔铃（莫扎特）|Papageno\'s magic bells, The Magic Flute (Mozart)', '《魔法师的弟子》（杜卡斯）|The Sorcerer\'s Apprentice (Dukas)'],
    facts: ['它的声音那么高，轻轻一敲，整个乐队也盖不住。|It is so high that one light tap can be heard over a whole orchestra.', '行进乐队里有竖着拿的钟琴，形状像古希腊的里拉琴。|Marching bands use an upright version shaped like an ancient lyre.'],
    care: '用干布擦掉指纹，防止生锈；敲木琴的软槌敲它不响，金属槌也别拿去敲木琴。|Wipe off fingerprints to prevent rust. Keep its hard mallets away from wooden instruments.',
    quiz: [
      ['钟琴的琴条是什么做的？|What are the bars made of?', ['钢|Steel', '木头|Wood', '竹子|Bamboo'], 0, '钢片的声音像铃铛。|Steel bars ring like bells.'],
      ['“Glockenspiel”在德语里是什么意思？|What does the German name mean?', ['小箱子|Little box', '钟的演奏|Playing of bells', '小锤子|Little hammer'], 1, '“Glocken”是钟，“Spiel”是演奏。|Glocken are bells; Spiel is play.'],
      ['为什么钢片响得比木条久？|Why does steel ring longer than wood?', ['它更便宜|It is cheaper', '它会发光|It shines', '它损失能量更慢|It loses energy more slowly'], 2, '木头里的纤维很快就把振动吸收了。|Wood fibres soak up the vibration quickly.']
    ],
    wiki: ['Glockenspiel', '钟琴'], media: 'glockenspiel orchestral bells',
    voice: { type: 'modal', p: [[1, 1, 2.4], [2.76, 0.4, 0.9], [5.4, 0.22, 0.4], [8.9, 0.1, 0.2]], strike: [0.22, 6500, 0.002, 1], level: 0.16 },
    range: [79, 108], key: 0, maxPads: 16, base: 84, padFrom: 79,
    adj: { kind: 'bar', n: '钢片长度|Bar length' },
    tune: { n: '《小星星》（法国民歌旋律）|Twinkle, Twinkle (French folk melody)', bpm: 112, seq: 'C6 C6 G6 G6 A6 A6 G6:2 F6 F6 E6 E6 D6 D6 C6:2 G6 G6 F6 F6 E6 E6 D6:2 G6 G6 F6 F6 E6 E6 D6:2 C6 C6 G6 G6 A6 A6 G6:2 F6 F6 E6 E6 D6 D6 C6:3' },
    chain: ['硬槌轻敲|Hard mallets', '钢片弯曲|Steel bends', '毛毡垫与木箱|Felt & case', '声音传出|Sound', '长短定音高|Length sets pitch'],
    view: { cam: [0.7, 4.0, 4.6], at: [0, 1.62, -0.05] },
    steps: [
      { c: '用细杆硬头槌，在钢片中间轻轻一点就好。|Use thin mallets with hard heads. A light tap in the middle of the bar is enough.', chain: 0 },
      { c: '钢片弯得非常小、非常快，每秒八百到四千次。（图里放大了很多。）|The steel bends only a tiny bit but very fast, about 800 to 4,000 times a second. (Much enlarged here.)', chain: 1, cam: [0.8, 2.9, 2.5], at: [0.2, 1.4, 0.35] },
      { c: '透视：钢片躺在两条毛毡上，用小钉和绳固定在几乎不动的点。没有共鸣管，因为它本身就够亮。|X-ray: the bars rest on two felt strips and are held by pins and cord at the still points. It needs no resonator tubes: it is bright enough.', chain: 2, xray: true, cam: [1.1, 2.7, 4.4], at: [0, 1.35, 0] },
      { c: '清亮的高音飞出去，要好几秒才慢慢消失。|The clear high notes fly out and take seconds to fade.', chain: 3, cam: [-1.6, 3.5, 4.8], at: [0, 1.55, 0] },
      { c: '钢片短一点点，音就高很多：长度减到约七成，音就高一个八度。|A slightly shorter bar is much higher: cut to about seven tenths of the length, it sounds an octave up.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m, h = 0.05, Y = 1.36;
      K.stage({ kind: 'wood', paint: '#dfe6f4', floor: '#a87648' });
      /* small table with a cloth */
      K.box(4.0, 0.09, 2.7, W.teak(), [0, 1.0, 0], { r: 0.02 }); [[-1.8, 1.15], [1.8, 1.15], [-1.8, -1.15], [1.8, -1.15]].forEach(function (p) { K.cyl(0.07, 0.05, 0.96, W.teak(), [p[0], 0.48, p[1]]); });
      var bk = bank(K, { lo: 79, hi: 108, w: function () { return 0.152; }, gap: 0.03, len: function (t) { return 0.92 * Math.pow(2, -t * 29 / 24) + 0.04; }, h: h, mat: M.metal('#dfe5ec', { roughness: 0.13, metalness: 1 }), amp: 0.032, damp: 1.6, y: Y, up: 0.05, gz: 0.045 });
      bk.list.forEach(function (q) { [-0.29, 0.29].forEach(function (f) { K.cyl(0.019, 0.019, 0.02, W.brass(), [q.x, q.y + h + 0.006, q.z + f * q.L], { cast: false, seg: 12 }); }); var tx = K.text(H.noteName(q.m).replace(/\d/, ''), 0.1, 0.1, [q.x, q.y + h + 0.004, q.z + q.L * 0.41 - 0.0], { rx: -PI / 2, color: '#39465a' }); if (q.L < 0.5) tx.scale.setScalar(0.75); });
      /* felt rails and the case floor: a tapered wooden tray */
      var xl = -bk.W / 2 - 0.1, xr = bk.W / 2 + 0.1, A = bk.b[79].L, Z = bk.b[108].L;
      [[0.045 + A * 0.21, 0.045 + Z * 0.21], [0.045 + A * 0.79, 0.045 + Z * 0.79], [-0.045 - A * 0.2, -0.045 - Z * 0.21], [-0.045 - A * 0.77, -0.045 - Z * 0.8]].forEach(function (z, i) { K.rod([xl, Y - 0.04 + (i > 1 ? 0.05 : 0), z[0]], [xr, Y - 0.04 + (i > 1 ? 0.05 : 0), z[1]], 0.036, W.felt('#a31f2d')); });
      var zf0 = A + 0.16, zf1 = Z + 0.16, tray = [[xl - 0.08, -zf0], [xr + 0.08, -zf1], [xr + 0.08, zf1], [xl - 0.08, zf0]], floorY = 1.07;
      var pl = function (y, d, inset, mat, sh) { var c = tray.map(function (p, i) { return [p[0] + (i === 0 || i === 3 ? inset : -inset), -p[1] + (p[1] > 0 ? inset : -inset)]; }); return K.extrude(c, d, mat, [0, y, 0], { rx: -PI / 2, bevel: 0, shell: sh }); };
      pl(floorY, 0.05, 0, W.ebony()); pl(floorY + 0.03, 0.02, 0.05, W.felt('#7f1723'));
      var ed = function (a, b) { var L = Math.hypot(b[0] - a[0], b[1] - a[1]); K.box(L + 0.05, 0.36, 0.055, W.ebony(), [(a[0] + b[0]) / 2, floorY + 0.16, (a[1] + b[1]) / 2], { ry: -Math.atan2(b[1] - a[1], b[0] - a[0]), r: 0.012, shell: true }); };
      for (var i = 0; i < 4; i++) ed(tray[i], tray[(i + 1) % 4]);
      tray.forEach(function (p) { K.box(0.13, 0.13, 0.13, W.brass(), [p[0], floorY + 0.03, p[1]], { r: 0.03 }); });
      /* open lid behind, lined with red velvet, held by a stay */
      var dz = zf0 - zf1, wd = xr - xl + 0.16, ang = Math.atan2(dz, wd), lid = K.group([(xl + xr) / 2, floorY + 0.36, -(zf0 + zf1) / 2 - 0.03]); lid.rotation.order = 'YXZ'; lid.rotation.y = -ang; lid.rotation.x = -0.26;
      var lw = Math.hypot(wd, dz) + 0.05, lt = [[-lw / 2, 0], [lw / 2, 0], [lw / 2, 1.0], [-lw / 2, 1.42]];
      K.extrude(lt, 0.05, W.ebony(), [0, 0, -0.06], { p: lid, bevel: 0.01 }); K.extrude(lt.map(function (p) { return [p[0] * 0.955, 0.04 + p[1] * 0.93]; }), 0.02, W.felt('#a31f2d'), [0, 0, -0.03], { p: lid, bevel: 0 });
      lt.forEach(function (p, i) { var q = lt[(i + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]); K.box(L + 0.05, 0.05, 0.16, W.ebony(), [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0], { p: lid, rz: Math.atan2(q[1] - p[1], q[0] - p[0]), r: 0.012 }); });
      [-0.9, 0.9].forEach(function (x) { K.cyl(0.03, 0.03, 0.3, W.brass(), [x, 0, 0.02], { p: lid, rz: PI / 2 }); });
      /* a spare pair of brass-headed mallets clipped in the lid */
      [0.42, 0.62].forEach(function (y, k) { K.rod([-0.75, y, 0.03], [0.62, y + 0.03, 0.03], 0.014, W.maple(), { p: lid }); K.ball(0.05, W.brass(), [k ? 0.62 : -0.75, y + (k ? 0.03 : 0), 0.03], { p: lid }); });
      play2(K, S, bk, { h: h, r: 0.042, head: W.brass(), stick: W.maple(), sr: 0.014, sleeve: '#2f7d6b', len: 0.95 });
      K.on(function () { for (var i = 0; i < bk.list.length; i++) bk.list[i].bar.mesh.scale.z = S.adj; });
      K.label('钢片|Steel bars', [-1.2, Y + 0.08, 0.75]);
      K.label('毛毡垫|Felt strips', [-1.6, Y - 0.05, 0.65], { from: 1, to: 2 });
      K.label('琴箱|Carrying case', [1.45, 1.2, 0.55]);
      K.label('黄铜头小槌|Brass-headed mallet', [0.45, Y + 0.25, 0.5]);
    }
  });

  /* ================= vibraphone ================= */
  H.item({
    id: 'vibraphone', zoom: 1.32, fam: 'perc', region: 'na', e: '🌀', n: '颤音琴|Vibraphone',
    what: '铝条琴：每根管子口有会转的小圆片，让声音“哇—哇—”地起伏；还有踏板控制余音，像梦一样。|A metal-bar instrument with little spinning discs in its tubes that make the sound pulse “wah-wah”, and a pedal to let the notes ring. It sounds dreamy.',
    how: '铝条被敲后能响好几秒，管里的空气把它放大。电动机带着管口的小圆片转：圆片打开时声音大，挡住时声音小，于是一强一弱地起伏。踩下踏板，压在铝条上的毛毡松开，声音才能一直响；松开踏板，声音马上停。|Aluminium bars ring for many seconds and the tubes make them louder. A motor spins discs at the tube tops: open is louder, shut is softer, so the sound pulses. Pressing the pedal lowers a felt bar and lets the notes ring; releasing it stops them.',
    nums: [['音域|Range', 'F3–F6（三个八度）|F3–F6 (3 octaves)'], ['铝条|Bars', '37 根|37'], ['圆片转动|Disc speed', '每秒几次，可调|a few turns a second, adjustable'], ['鼓槌|Mallets', '2 根或 4 根，绕线|2 or 4, wrapped in cord']],
    when: '约1921年|about 1921', year: 1921, place: ['芝加哥附近，美国|Chicago area, USA', 41.88, -87.63],
    hist: '二十世纪二十年代，美国的打击乐器工厂先后做出带转动圆片的金属条琴。1930年前后，爵士乐手莱昂内尔·汉普顿把它带进录音，后来米尔特·杰克逊等人让它成为爵士乐的重要声音。|In the 1920s US percussion makers built metal-bar instruments with spinning discs. Around 1930 the jazz musician Lionel Hampton recorded on one, and later players such as Milt Jackson made it a key voice of jazz.',
    famous: ['《袋子的律动》（米尔特·杰克逊）|Bags\' Groove (Milt Jackson)', '歌剧《露露》中的颤音琴（贝尔格）|Vibraphone in the opera Lulu (Berg)'],
    facts: ['它是打击乐器里少数需要插电的，不过电只用来转圆片。|It is one of the few percussion instruments with a plug, but the electricity only turns the discs.', '不开电动机，声音就平平的不起伏，很多爵士乐手也喜欢这样。|With the motor off the notes ring straight, which many jazz players prefer.'],
    care: '用干布擦铝条；检查毛毡和皮带；搬动前先拔电源线。|Wipe the bars with a dry cloth, check the felt and belts, and unplug before moving.',
    quiz: [
      ['声音为什么会一强一弱？|Why does the sound pulse?', ['管口的圆片在转|Discs turn in the tubes', '有人在摇它|Someone shakes it', '灯在闪|A light flashes'], 0, '圆片不断打开和挡住管口。|The discs keep opening and closing the tubes.'],
      ['踩下踏板会怎样？|What does pressing the pedal do?', ['琴会移动|It moves', '让声音继续响|Lets the notes ring', '音变高|Raises the pitch'], 1, '毛毡离开铝条，铝条就能自由振动。|The felt leaves the bars so they vibrate freely.'],
      ['它的琴条是什么做的？|What are the bars made of?', ['木头|Wood', '石头|Stone', '铝合金|Aluminium alloy'], 2, '铝条的声音又长又柔。|Aluminium rings long and mellow.']
    ],
    wiki: ['Vibraphone', '颤音琴'], media: 'vibraphone', rec: 'File:Vibraphone mallet dampening.ogg',
    voice: { type: 'modal', p: [[1, 1, 3.4], [4, 0.2, 1.2], [10, 0.05, 0.3]], strike: [0.16, 1300, 0.006, 0.8], trem: [5, 0.5] },
    range: [53, 89], key: 0, maxPads: 16, base: 69, padFrom: 60,
    adj: { kind: 'bar', n: '铝条长度|Bar length' },
    tune: { n: '《绿袖子》（英国民歌）|Greensleeves (English folk song)', bpm: 116, seq: 'A4 C5:2 D5 E5:1.5 F5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:2 A4 A4:1.5 G#4:.5 A4 B4:2 G#4 E4:2 A4 C5:2 D5 E5:1.5 F5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:1.5 B4:.5 A4 G#4:1.5 F#4:.5 G#4 A4:3' },
    chain: ['敲击、踩踏板|Strike & pedal', '铝条振动|Bar', '管和转盘|Tubes & discs', '声音起伏|Pulsing sound', '长短定音高|Length sets pitch'],
    view: { cam: [0.9, 3.8, 4.9], at: [0, 1.12, 0.05] },
    steps: [
      { c: '双手拿绕线的槌敲铝条，脚踩踏板让声音延长。|Strike the bars with cord-wrapped mallets while a foot presses the pedal to let them ring.', chain: 0 },
      { c: '铝条轻轻弯曲，能响好几秒。中间那条长毛毡贴上去，声音就停。|The aluminium bar bends gently and rings for seconds. When the long felt strip in the middle touches it, it stops.', chain: 1, cam: [0.8, 2.85, 2.8], at: [0.2, 1.65, 0.2] },
      { c: '透视：一根长轴带着小圆片在管口转。圆片平着就挡住管子，竖起来就打开，声音因此起伏。|X-ray: a long shaft spins a disc in the mouth of every tube. Flat discs shut the tubes and upright ones open them, so the sound pulses.', chain: 2, xray: true, cam: [0.6, 2.7, 4.2], at: [0, 1.35, 0.1] },
      { c: '声音一圈一圈地起伏，软软的，像水面上的月光。|The sound comes in soft waves, like moonlight on water.', chain: 3, cam: [-1.7, 3.3, 5.0], at: [0, 1.12, 0.05] },
      { c: '铝条越短，音越高。试试同一个音：听它敲下后一强一弱地慢慢消失。|Shorter bars are higher. Try one note and listen to it pulse as it slowly fades.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m, Y = 1.7, h = 0.05;
      K.stage({ kind: 'studio', paint: '#4a4668', floor: '#8c6a58' });
      var gm = [M.metal('#e9d9a8', { roughness: 0.2, metalness: 0.95 })];
      var bk = bank(K, { lo: 53, hi: 89, w: function (t) { return 0.15 - 0.02 * t; }, gap: 0.018, len: function (t) { return 0.86 - 0.42 * t; }, h: h, arch: 0.45, mat: gm[0], amp: 0.03, damp: 1.0, y: Y, up: 0.0, gz: 0.045 });
      var tub = M.metal('#d6a94c', { roughness: 0.2, side: T.DoubleSide }), blk = M.metal('#23262d', { roughness: 0.32, metalness: 0.5 }), xl = -bk.W / 2 - 0.15, xr = bk.W / 2 + 0.15;
      [false, true].forEach(function (a) { [-0.28, 0.28].forEach(function (f) { railCord(K, bk, a, f, W.silk('#2c2c34'), 0.01, null, h); }); });
      [[0.045 + 0.86 * 0.8, 0.045 + 0.44 * 0.8], [-0.045 - 0.84 * 0.8, -0.045 - 0.45 * 0.8]].forEach(function (z) { K.rod([xl, Y - 0.03, z[0]], [xr, Y - 0.03, z[1]], 0.026, blk); });
      var discs = [], zAt = function (x, acc) { var t = (x + bk.W / 2) / bk.W, L = 0.86 - 0.42 * t; return (acc ? -1 : 1) * (0.045 + L * 0.5); };
      bk.list.forEach(function (q) {
        var real = 1.0 * Math.pow(2, -(q.m - 53) / 16) + 0.06, show = q.acc ? real : Math.max(real, 0.55 + 0.35 * Math.pow(Math.max(0, (q.t - 0.4) / 0.6), 1.4)), r = 0.062, z = zAt(q.x, q.acc);
        q.tl = real; q.ty = Y - 0.075; q.tz = z;
        K.cyl(r, r, show, tub, [q.x, q.ty - show / 2, z], { open: true, seg: 20, shell: true }); K.cyl(r * 0.96, r * 0.96, 0.02, M.matte('#8a6a2a'), [q.x, q.ty - real, z], { seg: 20 });
        var d = K.group([q.x, q.ty - 0.03, z]); K.cyl(r * 0.9, r * 0.9, 0.008, M.metal('#f2f4f7', { roughness: 0.2 }), null, { p: d, seg: 24 }); discs.push(d);
      });
      /* the two shafts, the belt and the motor at the high end */
      [false, true].forEach(function (a) { var z0 = zAt(xl, a), z1 = zAt(xr, a); K.rod([xl, Y - 0.105, z0], [xr + 0.1, Y - 0.105, z1], 0.011, W.steelString()); K.torus(0.075, 0.014, W.brass(), [xr + 0.1, Y - 0.105, z1], { ry: PI / 2 }); K.tube([[xr + 0.1, Y - 0.03, z1], [xr + 0.1, 1.22, 0.13]], 0.009, M.rubber(), {}); K.tube([[xr + 0.1, Y - 0.17, z1], [xr + 0.1, 1.2, -0.13]], 0.009, M.rubber(), {}); });
      K.box(0.26, 0.3, 0.4, blk, [xr + 0.05, 1.1, 0], { r: 0.04 }); K.torus(0.1, 0.02, W.brass(), [xr + 0.19, 1.16, 0], { ry: PI / 2 }); var led = K.led([xr + 0.05, 1.18, 0.21], '#35d07f', 0.022); led.set(true);
      /* damper: a long felt strip between the rows, pulled down by the pedal */
      var damp = K.group([0, Y - 0.045, 0]); K.box(bk.W, 0.05, 0.13, W.felt('#efe9dc'), [0, 0, 0], { p: damp, r: 0.02 }); K.box(bk.W, 0.035, 0.09, blk, [0, -0.045, 0], { p: damp, r: 0.008 });
      var link1 = K.rod([0, Y - 0.12, 0], [0, 0.32, 0.12], 0.014, W.silver()); link1.visible = true;
      var pd = K.group([0, 0.3, 0.05]); K.box(1.0, 0.05, 0.34, blk, [0, 0, 0.27], { p: pd, r: 0.02 }); K.box(0.9, 0.012, 0.26, M.rubber(), [0, 0.03, 0.29], { p: pd, r: 0.004 });
      var shoe = K.group([0.16, 0.12, 0.42], { p: pd }); K.ball(0.1, M.gloss('#2a1c17'), [0, 0, 0.05], { p: shoe, s: [0.9, 0.62, 2.1] }); K.cyl(0.1, 0.12, 0.42, M.fabric('#3a4a6b'), [0, 0.22, 0.17], { p: shoe, rx: 0.16 }); K.ball(0.1, M.fabric('#3a4a6b'), [0, 0.43, 0.205], { p: shoe });
      /* black steel frame */
      [[xl, 0.92], [xr, 0.52]].forEach(function (e) {
        K.box(0.075, 0.12, e[1] * 2 + 0.05, blk, [e[0], Y - 0.06, 0], { r: 0.03 }); var f = Math.max(0.74, e[1] * 0.85);
        K.rod([e[0], Y - 0.1, 0], [e[0], 0.3, 0], 0.05, blk); K.tube([[e[0], 0.13, -f], [e[0], 0.3, -f * 0.6], [e[0], 0.34, 0], [e[0], 0.3, f * 0.6], [e[0], 0.13, f]], 0.045, blk, {}); [-f, f].forEach(function (z) { K.torus(0.07, 0.03, M.rubber(), [e[0], 0.1, z], { ry: PI / 2 }); });
      });
      K.rod([xl, 0.32, 0], [xr, 0.32, 0], 0.04, blk);
      var air = K.air([[0, 0, 0], [0, -1, 0]], 0.055, { n: 80, waves: 1, size: 0.1 });
      play2(K, S, bk, { h: h, r: 0.075, hs: [0.9, 1, 1], head: W.felt('#3566c4'), stick: M.matte('#e6cf9a'), sleeve: '#c23f55', hit: function (q) { air.position.set(q.x, q.ty, q.tz); air.scale.set(1, q.tl, 1); } });
      var ped = 0;
      K.on(function () {
        var g = S.amp > 0.05 ? 1 : 0; ped += (g - ped) * (S.force ? 1 : Math.min(1, S.dt * 14)); damp.position.y = Y - 0.045 - ped * 0.07; pd.rotation.x = -0.12 + ped * 0.2;
        var a = S.t * (S.slow ? 2 : 5.5); for (var i = 0; i < discs.length; i++) discs[i].rotation.x = a;
        for (i = 0; i < bk.list.length; i++) bk.list[i].bar.mesh.scale.z = S.adj;
      });
      K.label('铝条|Aluminium bars', [-1.15, Y + 0.1, 0.6]);
      K.label('转动圆片|Spinning discs', [-0.35, Y - 0.1, 0.4], { xray: true });
      K.label('止音毛毡条|Damper felt', [0.25, Y + 0.06, 0], { from: 1, to: 1 });
      K.label('电动机|Motor', [xr + 0.1, 1.2, 0.25]);
      K.label('踏板|Pedal', [-0.3, 0.38, 0.5]);
    }
  });
})();
