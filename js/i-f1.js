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

  /* ================= talking drum ================= */
  var TD = function (p) { return Object.assign({ type: 'modal', p: [[1, 1, 0.42], [1.59, 0.42, 0.2], [2.14, 0.3, 0.16], [2.65, 0.16, 0.1]], strike: [0.4, 1500, 0.006, 1], body: [[320, 3, 0.5]] }, p || {}); };
  H.item({
    id: 'talking-drum', zoom: 1.14, fam: 'perc', region: 'af', e: '🪘', n: '说话鼓|Talking Drum',
    what: '西非的沙漏形双面鼓。夹紧鼓身上的皮绳，音就升高；放松，音就降低，能模仿人说话的声调。|An hourglass-shaped drum from West Africa with two heads. Squeezing its cords raises the pitch and letting go lowers it, so it can copy the tune of speech.',
    how: '两张鼓皮之间拉着很多条皮绳。手臂把皮绳往里一压，皮绳就把两边的鼓皮拉得更紧。鼓皮越紧，振动越快，音越高。敲一面，鼓身里的空气也会推动另一面一起响。|Many leather cords run between the two heads. When the arm presses the cords inward they pull both skins tighter. A tighter skin vibrates faster and sounds higher. Hitting one head also pushes the air inside, so the other head joins in.',
    nums: [['鼓面|Heads', '2 面|2'], ['音高变化|Pitch change', '约一个八度，看鼓和鼓手|about an octave, depending on drum and player'], ['长度|Length', '约 25–60 cm|about 25–60 cm'], ['本页音区|Notes here', '约 E3–E4|about E3–E4']],
    when: '数百年前或更早，确切起源不详|centuries ago or earlier; exact origin unclear', year: 1300, place: ['伊巴丹（约鲁巴地区），尼日利亚|Ibadan, Yorubaland, Nigeria', 7.38, 3.9],
    hist: '西非许多民族都有这种鼓，约鲁巴人叫它“敦敦”。约鲁巴语是有声调的语言，鼓手用高低音模仿词句，可以报信、赞颂，也为舞蹈伴奏。|Many West African peoples play drums like this; the Yoruba family of them is called dundun. Yoruba is a tone language, so drummers copy the rise and fall of phrases to send messages, praise people and lead dancing.',
    famous: ['约鲁巴“敦敦”鼓乐队的赞颂鼓乐|Praise drumming of Yoruba dundun ensembles', '西非朱朱和富吉音乐中的鼓声|Juju and fuji dance music of Nigeria'],
    facts: ['汉语也有声调，所以“妈、麻、马、骂”的起伏也可以用它敲出来。|Chinese has tones too, so the rise and fall of mā, má, mǎ, mà can be drummed.', '鼓槌是弯的，像一只小鸟的脖子。|The stick is curved, a bit like a bird\'s neck.'],
    care: '不用时放松皮绳，放在干爽处；不要晒太阳或淋雨，皮会裂或变松。|Let the cords rest when not in use and keep it dry. Sun can crack the skin and rain makes it slack.',
    quiz: [
      ['怎样让说话鼓的音变高？|How do you raise the pitch?', ['夹紧皮绳|Squeeze the cords', '倒水进去|Pour in water', '换一根鼓槌|Change the stick'], 0, '皮绳被压，鼓皮就拉得更紧。|Pressed cords pull the skins tighter.'],
      ['它的鼓身是什么形状？|What shape is the body?', ['圆球|A ball', '沙漏|An hourglass', '方盒|A box'], 1, '两头大、中间细，皮绳才压得进去。|Wide ends and a thin waist leave room to press the cords.'],
      ['为什么叫“说话鼓”？|Why is it called a talking drum?', ['里面有录音机|It has a recorder inside', '鼓上写着字|It has writing on it', '能模仿语言的声调|It copies the tones of speech'], 2, '有声调的语言，高低音本身就带着意思。|In tone languages the highs and lows carry meaning.']
    ],
    wiki: ['Talking drum', '说话鼓'], media: 'talking drum', rec: 'File:The sound of the talking drum when its been played.ogg',
    voice: TD(), base: 57,
    pads: [{ k: 'low', n: '低（放松）|Low (loose)', m: 52 }, { k: 'mid', n: '中（夹一点）|Mid (half squeeze)', m: 57 }, { k: 'high', n: '高（夹紧）|High (tight)', m: 64 },
      { k: 'up', n: '上滑|Slide up', v: TD({ p: [[1, 1, 0.75], [1.59, 0.36, 0.3], [2.14, 0.22, 0.2]], glide: [0.76, 1.45, 0.3], len: 0.8 }) }, { k: 'down', n: '下滑|Slide down', v: TD({ p: [[1, 1, 0.75], [1.59, 0.36, 0.3], [2.14, 0.22, 0.2]], glide: [1.48, 0.75, 0.32], len: 0.8 }) }],
    adj: { kind: 'skin', n: '皮绳松紧|Cord tightness' },
    tune: { n: '节奏示范：像说话一样|Rhythm demo: like speech', bpm: 132, seq: 'low mid:.5 high:.5 high -:1 up:2 mid:.5 low:.5 low - down:2 low:.5 low:.5 mid high:.5 mid:.5 low up:2 down:2 low high low:2' },
    chain: ['敲鼓、夹臂|Strike & squeeze', '鼓皮振动|Skin', '鼓腔空气|Air inside', '声音传出|Sound', '皮绳拉紧|Cord tension'],
    view: { cam: [0.7, 2.5, 5.6], at: [0, 1.72, 0] },
    steps: [
      { c: '鼓夹在手臂和身体之间。一只手用弯槌敲，手臂同时夹紧或放松皮绳。|The drum sits between arm and body. One hand strikes with a curved stick while the arm squeezes or frees the cords.', chain: 0 },
      { c: '弯槌打在鼓皮上，薄薄的羊皮上下抖动，发出“咚”的一声。|The curved stick hits the thin goat skin, which shakes in and out: doom!', chain: 1, cam: [-1.9, 2.6, 3.6], at: [-0.5, 1.85, 0.5] },
      { c: '透视：木头鼓身是空的，中间细、两头大。空气把振动传到另一面鼓皮。|X-ray: the wooden body is hollow, thin in the middle and wide at both ends. Air carries the shaking to the other head.', chain: 2, xray: true, cam: [0.5, 2.4, 4.9], at: [0, 1.75, 0] },
      { c: '声音从两面鼓皮传向四周，传得很远，过去用来报信。|Sound spreads from both heads. It carries far, so it was once used to send messages.', chain: 3, cam: [-2.6, 2.7, 5.1], at: [0, 1.75, 0] },
      { c: '点“低、中、高”和“上滑、下滑”，看手臂怎样把皮绳压弯，音怎样变。|Try low, mid, high and the slides. Watch the arm bend the cords as the pitch changes.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m;
      K.stage({ kind: 'rug', paint: '#efdcc0', floor: '#a9713f', rug: '#8c3f22', trim: '#eec27a' });
      /* the player's robe behind the drum (printed cloth) */
      var cloth = ctex('adire', 256, 256, function (g, w, h) {
        g.fillStyle = '#1f3c78'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a9c4ee'; g.lineWidth = 3;
        for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var x = 32 + i * 64, y = 32 + j * 64; for (var r = 8; r < 30; r += 9) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); } }
      }, [3, 3]);
      var robe = new T.MeshStandardMaterial({ map: cloth, roughness: 0.95 });
      var C = [0.05, 1.72, 0], D = K.group(C), ax = new T.Vector3(-0.8, 0.2, 0.62).normalize();
      D.quaternion.setFromUnitVectors(UPV, ax);
      var inv = D.quaternion.clone().invert(), upL = new T.Vector3(0, 1, 0).applyQuaternion(inv); upL.y = 0; upL.normalize();
      var frL = new T.Vector3().crossVectors(upL, UPV).normalize(); if (frL.clone().applyQuaternion(D.quaternion).z < 0) frL.negate();
      var at = function (u, f, a) { return [upL.x * u + frL.x * f, a, upL.z * u + frL.z * f]; };
K.lathe([[1.0, 0.01], [0.92, 0.6], [0.84, 1.6], [0.86, 2.6], [0.82, 3.05], [0.6, 3.42], [0.26, 3.6], [0.2, 3.8]], robe, [0.62, 0, -1.35], { seg: 40 }).scale.set(1.12, 1, 0.62);
      K.cyl(0.17, 0.19, 0.6, W.skinTone(), [0.62, 3.9, -1.35]);

      /* carved hourglass body and its two heads */
      var HL = 1.12, R = 0.74;
      var prof = [[R * 0.93, -HL], [R * 0.99, -HL + 0.1], [0.62, -0.62], [0.36, -0.28], [0.27, 0], [0.36, 0.28], [0.62, 0.62], [R * 0.99, HL - 0.1], [R * 0.93, HL]];
      var sm = K.curve(prof.map(function (p) { return [p[0], p[1], 0]; })).getPoints(50).map(function (v) { return [v.x, v.y]; });
      K.lathe(sm, W.mahogany(), null, { p: D, shell: true });
      [-0.1, 0.1].forEach(function (y) { K.torus(0.31, 0.022, W.lacquer('#2a120a'), [0, y, 0], { p: D, rx: PI / 2, shell: true }); });
      var heads = [1, -1].map(function (s) {
        var g = K.group([0, s * HL, 0], { p: D }); if (s < 0) g.rotation.x = PI;
        var sk = W.skin('#e6cfa2');
        K.torus(R * 1.03, 0.055, W.felt('#6d3f1f'), [0, -0.03, 0], { p: g, rx: PI / 2 });
        K.torus(R * 1.0, 0.03, W.skin('#c79f66'), [0, 0.03, 0], { p: g, rx: PI / 2 });
        K.cyl(R * 1.0, R * 1.03, 0.1, sk, [0, -0.02, 0], { p: g, open: true });
        return K.membrane([0, 0.045, 0], R, sk, { p: g, ref: s > 0 ? 'mid' : 'low', amp: 0.075 });
      });
      /* small metal jingles on the front rim, as on the larger dundun drums */
      for (var j = 0; j < 7; j++) { var a = j / 7 * PI * 2 + 0.2; K.ball(0.05, W.brass(), [Math.cos(a) * R * 1.12, HL - 0.05, Math.sin(a) * R * 1.12], { p: D }); }

      /* leather tension cords, each in two links meeting at the waist */
      var N = 30, cord = new T.MeshStandardMaterial({ color: '#e4c791', roughness: 0.75 }), links = [];
      for (var i = 0; i < N; i++) { links.push([link(K, 0.0165, cord, { p: D }), link(K, 0.0165, cord, { p: D })]); }
      var strap = K.tube([[-0.62, 2.35, 0.5], [-0.35, 3.2, -0.1], [0.2, 4.4, -0.7]], 0.045, W.felt('#7a2e1e'), {});
      K.tube([[0.95, 1.75, -0.75], [0.95, 3.0, -0.9], [0.75, 4.3, -0.85]], 0.045, W.felt('#7a2e1e'), {});

      /* the squeezing arm: upper arm down across the cords, forearm along the drum, hand near the rim */
      var A = K.group(null, { p: D });
      var sl = K.tube([at(2.5, 0.42, -0.62), at(1.5, 0.72, -0.4), at(0.75, 0.9, -0.22), at(-0.1, 1.0, -0.1)], 0.2, robe, { p: A, sides: 16 });
      K.torus(0.2, 0.035, W.gold(), at(-0.1, 1.0, -0.1), { p: A }).quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(at(-1, 0.1, 0.1)[0], 0.1, at(-1, 0.1, 0.1)[2]).normalize());
      var skn = W.skinTone();
      K.tube([at(0.0, 1.0, -0.12), at(-0.32, 1.02, -0.05), at(-0.42, 1.0, 0.1), at(-0.36, 0.98, 0.45), at(-0.3, 0.92, 0.62)], 0.12, skn, { p: A, sides: 14 });
      var hd = K.hand([0, 0, 0], { pose: 'curl', p: A, s: 0.95 }), P0 = at(-0.18, 0.86, 1.12);
      hd.position.set(P0[0], P0[1], P0[2]);
      var bx = new T.Vector3(0, -1, 0).addScaledVector(new T.Vector3(at(-1, 0, 0)[0], 0, at(-1, 0, 0)[2]), 0.25).normalize(), by = frL.clone(), bz = new T.Vector3().crossVectors(bx, by).normalize(); by.crossVectors(bz, bx);
      hd.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(bx, by, bz));

      /* curved stick in the other hand */
      var st = arm(K, { p: D, tip: [0.05, HL + 0.05, 0.05], ry: 0, len: 1.15, r: 0.055, tilt: 0.3, lift: 0.4, s: 0.95, sleeve: '#1f3c78', wrist: -0.1, draw: function (pv, L) {
        K.tube([[0.1, 0, 0], [-L * 0.5, 0.05, 0], [-L * 0.82, 0.13, 0], [-L * 0.98, 0.1, 0], [-L, 0, 0]], 0.03, W.teak(), { p: pv });
        K.cyl(0.055, 0.04, 0.07, W.teak(), [-L, -0.01, 0], { p: pv });
      } });
      var hu = at(1, 0.55, 0), an = Math.atan2(-hu[2], hu[0]); st.g.rotation.y = an;

      K.air([[0, -HL * 0.9, 0], [0, 0, 0], [0, HL * 0.9, 0]], 0.42, { p: D, waves: 2 });
      var tip = ax.clone().multiplyScalar(HL).add(new T.Vector3(C[0], C[1], C[2]));
      var snd = K.group(null, { p: D });
      K.sound([0, HL + 0.05, 0], { p: snd, axis: 'y', move: [0, 1.3, 0], r0: 0.4, r1: 1.3 });
      K.sound([0, -HL - 0.05, 0], { p: snd, axis: 'y', move: [0, -1, 0], r0: 0.4, r1: 1.1, color: '#c0567a' });

      var sq = 0.35, from = 0.35, to = 0.35, SQ = { low: 0, mid: 0.45, high: 1, up: 1, down: 0 };
      K.onHit(function (pad) { st.strike(); heads[0].hit(1); heads[1].hit(0.5); from = pad.k === 'up' ? 0 : pad.k === 'down' ? 1 : SQ[pad.k]; to = SQ[pad.k] == null ? 0.45 : SQ[pad.k]; if (pad.k === 'up' || pad.k === 'down') sq = from; });
      K.on(function () {
        var g = H.clamp(to + (S.adj - 1) * 0.5, 0, 1.25);
        sq += (g - sq) * (S.force ? 1 : Math.min(1, S.dt * 9));
        var rm = R * 1.02 - sq * 0.25;
        for (var i = 0; i < N; i++) {
          var a = i / N * PI * 2, b = (i + 0.5) / N * PI * 2, m = (a + b) / 2, k = rm - 0.13 * sq * Math.max(0, Math.cos(m) * frL.x + Math.sin(m) * frL.z), mid = [Math.cos(m) * k, 0, Math.sin(m) * k];
          links[i][0].set([Math.cos(a) * R * 1.05, -HL + 0.04, Math.sin(a) * R * 1.05], mid);
          links[i][1].set(mid, [Math.cos(b) * R * 1.05, HL - 0.04, Math.sin(b) * R * 1.05]);
        }
        var q = -0.02 - sq * 0.3; A.position.set(frL.x * q, 0, frL.z * q);
      });
      K.label('皮绳|Tension cords', [0.75, 1.5, 0.35]);
      K.label('鼓皮（羊皮）|Goat-skin head', [-1.15, 1.55, 0.9]);
      K.label('手臂夹紧|Squeezing arm', [0.55, 2.35, 0.75]);
      K.label('空心木鼓身|Hollow wooden body', [0.05, 1.45, 0.2], { xray: true });
    }
  });

  /* ================= balafon ================= */
  var BAL = [41, 43, 45, 48, 50, 53, 55, 57, 60, 62, 65, 67, 69, 72, 74, 77];
  H.item({
    id: 'balafon', fam: 'perc', region: 'af', e: '🪵', n: '巴拉风（非洲木琴）|Balafon',
    what: '西非的葫芦木琴：一排木条绑在架子上，每条下面挂一个葫芦。声音温暖，还带一点“嗡嗡”声。|A West African xylophone: wooden bars tied to a frame, each with a gourd hanging below. Its sound is warm with a light buzz.',
    how: '小槌敲在木条上，木条弯曲振动，越长的木条音越低。声音进入下面的葫芦，葫芦里的空气跟着共鸣，把声音放大。葫芦上开一个小孔，蒙上薄膜，薄膜抖动就有了特别的嗡嗡声。|A mallet makes the wooden bar bend and vibrate; longer bars give lower notes. The sound enters the gourd below, where the air resonates and makes it louder. A small hole in the gourd is covered with a thin film that trembles and adds the special buzz.',
    nums: [['木条|Bars', '约 16–27 根|about 16–27'], ['本页音域|Notes here', 'F2–F5（五声音阶）|F2–F5 (five-note scale)'], ['共鸣器|Resonators', '每条一个葫芦|one gourd per bar'], ['鼓槌|Mallets', '2 根，头上包橡胶|2, rubber-tipped']],
    when: '约13世纪起有传说记载|known in oral tradition from about the 13th century', year: 1250, place: ['尼亚加索拉，几内亚|Niagassola, Guinea', 12.32, -9.12],
    hist: '曼丁人口述历史说，它在十三世纪马里帝国建立时就已使用。几内亚的“索索巴拉”被当作圣物，由一个说唱史诗的家族世代守护。|Mande oral history links it to the founding of the Mali Empire in the 13th century. In Guinea a sacred balafon, the Sosso-Bala, has been guarded for generations by a family of storytellers.',
    famous: ['《松迪亚塔史诗》的伴奏音乐|Music for the Epic of Sundiata', '塞努福人的葬礼与农耕合奏|Senufo ensembles for farming and funerals'],
    facts: ['从前常用蜘蛛卵囊的薄膜来做嗡嗡膜，现在多用薄纸或塑料膜。|The buzzing film was often made from spider egg cases; thin paper or plastic is common today.', '不同村庄的调音不一样，所以不一定和钢琴对得上。|Tuning differs from village to village, so it may not match a piano.'],
    care: '绑绳松了要重新系紧；葫芦怕摔，也怕虫蛀，要放在干燥处。|Retie loose cords. Gourds break easily and attract insects, so keep them dry and safe.',
    quiz: [
      ['木条下面挂的是什么？|What hangs under the bars?', ['葫芦|Gourds', '玻璃瓶|Glass bottles', '铁罐|Tin cans'], 0, '葫芦里的空气让声音变大。|The air inside the gourds makes the sound louder.'],
      ['哪一根木条声音最低？|Which bar is the lowest?', ['最短的|The shortest', '最长的|The longest', '最亮的|The shiniest'], 1, '长木条弯得慢，音就低。|A long bar bends more slowly, so it is lower.'],
      ['嗡嗡声从哪里来？|Where does the buzz come from?', ['蜜蜂|Bees', '电池|A battery', '葫芦小孔上的薄膜|A thin film over a hole in the gourd'], 2, '薄膜随着空气抖动。|The film trembles with the moving air.']
    ],
    wiki: ['Balafon', '巴拉风木琴'], media: 'balafon',
    voice: { type: 'modal', p: [[1, 1, 0.55], [2.9, 0.22, 0.16], [5.8, 0.1, 0.07], [2, 0.12, 0.3]], strike: [0.35, 1300, 0.005, 1], rattle: [0.55, 2300] },
    pads: BAL.map(function (m) { return { k: 'b' + m, m: m, n: H.noteName(m) }; }), base: 60,
    adj: { kind: 'bar', n: '木条长度|Bar length' },
    tune: { n: '原创小段：村口的舞蹈|Original phrase: village dance', bpm: 126, seq: 'b60:.5 b62:.5 b65 b62:.5 b60:.5 b57 b60:.5 b62:.5 b65:.5 b67:.5 b69 b67 b69:.5 b67:.5 b65:.5 b62:.5 b65 b60 b57:.5 b55:.5 b57:.5 b60:.5 b53:2 b41 b53 b48 b53 b41 b53:2' },
    chain: ['双槌敲击|Mallets', '木条弯曲|Bar bends', '葫芦共鸣|Gourd resonates', '声音传出|Sound', '长短定音高|Length sets pitch'],
    view: { cam: [-0.45, 4.2, 5.55], at: [0, 0.95, 0.12] },
    steps: [
      { c: '鼓手双手各拿一根包着橡胶的小槌，敲木条的中间。|The player holds a rubber-tipped mallet in each hand and strikes the middle of the bars.', chain: 0 },
      { c: '被敲的木条像小桥一样弯下去又弹上来，每秒几十到几百次。绳子绑在几乎不动的地方。|The struck bar bends like a tiny bridge, tens to hundreds of times a second. The cords hold it where it hardly moves.', chain: 1, cam: [-0.4, 2.7, 3.0], at: [0.1, 1.2, 0.2] },
      { c: '透视：每根木条下面有一个葫芦，大葫芦配低音。里面的空气一起振动，小孔上的薄膜嗡嗡响。|X-ray: every bar has its own gourd, big ones for low notes. The air inside vibrates too and the film over the small hole buzzes.', chain: 2, xray: true, cam: [-0.6, 1.5, 4.6], at: [0, 0.8, 0] },
      { c: '声音从木条和葫芦口一起传出来，低音圆厚，高音清脆。|Sound comes from the bar and the gourd together: round low notes and crisp high ones.', chain: 3, cam: [1.7, 2.9, 4.7], at: [0, 0.95, 0.1] },
      { c: '从左到右，木条越来越短，音越来越高。敲一敲木条试试！|From left to right the bars get shorter and the notes higher. Tap the bars and try!', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m, n = BAL.length;
      K.stage({ kind: 'rug', paint: '#f0dcb8', floor: '#b07a45', rug: '#6f4a24', trim: '#e2b45e', rw: 4.4 });
      var Y = 1.16, xs = [], ls = [], ws = [], x = -1.68;
      for (var i = 0; i < n; i++) { var t = i / (n - 1), w = 0.235 - t * 0.07; ws.push(w); xs.push(x + w / 2); x += w + 0.018; ls.push(1.72 - t * 0.92); }
      var shift = (xs[0] + xs[n - 1]) / 2; xs = xs.map(function (v) { return v - shift; });
      var wd = W.rosewood(), mats = [W.mahogany(), W.rosewood(), W.teak()], bars = {};
      BAL.forEach(function (m, i) {
        var dz = (H.rnd(i) - 0.5) * 0.05;
        bars[m] = bar(K, [xs[i], Y + Math.sin(i / (n - 1) * PI) * -0.07, dz], { w: ws[i], h: 0.085, len: ls[i], arch: 0.4, mat: mats[i % 3 === 2 ? 0 : i % 2], amp: 0.05, ref: 'b' + m, seed: H.rnd(i) });
        bars[m].y = Y + Math.sin(i / (n - 1) * PI) * -0.07;
        /* gourd with a neck opening and the little buzzing patch */
        var gr = 0.27 - i / (n - 1) * 0.135, row = i % 2 ? 0.2 : -0.16, gy = bars[m].y - 0.13 - gr * 1.18;
        var cal = ctex('gourd', 256, 128, function (g, w, h) { var q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#d79a45'); q.addColorStop(1, '#a8652a'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (var k = 0; k < 130; k++) { g.fillStyle = H.rnd(k) > 0.4 ? 'rgba(90,45,10,.25)' : 'rgba(255,225,150,.25)'; g.beginPath(); g.ellipse(H.rnd(k + 1) * w, H.rnd(k + 2) * h, 2 + H.rnd(k + 3) * 9, 1 + H.rnd(k + 4) * 5, 0, 0, 7); g.fill(); } });
        var gm = new T.MeshPhysicalMaterial({ map: cal, roughness: 0.42, clearcoat: 0.4 });
        var pr = [[0.02, -1.05], [0.45, -0.94], [0.85, -0.55], [1.0, 0], [0.86, 0.5], [0.52, 0.88], [0.4, 1.05], [0.46, 1.16]].map(function (p) { return [p[0] * gr, p[1] * gr]; });
        var gz = row * (1.0 - i / n * 0.35);
        K.lathe(pr, gm, [xs[i], gy, gz], { shell: true, seg: 28 });
        K.cyl(gr * 0.2, gr * 0.2, 0.012, M.matte('#fbf6e6'), [xs[i], gy + gr * 0.1, gz + gr * 1.0], { rx: PI / 2 });
        K.torus(gr * 0.2, 0.009, M.matte('#3a2413'), [xs[i], gy + gr * 0.1, gz + gr * 1.01], {});
        bars[m].gourd = [xs[i], gy, gz, gr];
      });
      /* frame: curved long poles, end hoops and cross pieces, all lashed */
      var xl = xs[0] - 0.24, xr = xs[n - 1] + 0.22, zl = 0.62, zr = 0.33, pole = W.bamboo('#c99c55');
      var lerpZ = function (x) { var t = (x - xl) / (xr - xl); return zl + (zr - zl) * t; };
      [1, -1].forEach(function (s) {
        K.tube([[xl - 0.1, Y - 0.05, s * zl], [0, Y - 0.12, s * (zl + zr) / 2], [xr + 0.1, Y - 0.05, s * zr]], 0.034, pole, { seg: 60 });
        K.tube([[xl - 0.1, 0.2, s * zl], [0, 0.2, s * (zl + zr) / 2], [xr + 0.1, 0.2, s * zr]], 0.034, pole, { seg: 60 });
        [[xl, zl], [0, (zl + zr) / 2], [xr, zr]].forEach(function (p) { K.rod([p[0], 0, s * p[1]], [p[0], Y + 0.02, s * p[1]], 0.04, W.teak()); [0.2, Y - 0.07].forEach(function (y) { K.torus(0.055, 0.02, W.felt('#d8bd84'), [p[0], y, s * p[1]], { rx: PI / 2 - 0.4 }); }); });
      });
      [[xl, zl], [xr, zr]].forEach(function (p) { [0.2, Y - 0.05].forEach(function (y) { K.rod([p[0], y, -p[1] - 0.08], [p[0], y, p[1] + 0.08], 0.036, W.teak()); }); K.rod([p[0], 0.2, -p[1]], [p[0], Y - 0.05, p[1]], 0.022, pole); });
      /* cord over every bar */
      [1, -1].forEach(function (s) {
        var pts = [];
        for (var i = 0; i < n; i++) { var y = bars[BAL[i]].y, z = s * ls[i] * 0.29; pts.push([xs[i] - ws[i] / 2 - 0.009, y + 0.01, z], [xs[i], y + 0.1, z]); }
        K.tube(pts, 0.011, W.silk('#e9d7a6'), { seg: 200, sides: 6 });
      });
      var rub = K.m.rubber('#2d2622');
      var arms = [-1, 1].map(function (s) { return arm(K, { tip: [s * 0.45, Y + 0.09, 0.1], ry: -PI / 2 + s * 0.38, len: 0.95, r: 0.085, head: rub, sr: 0.03, stick: W.teak(), tilt: 0.42, s: 0.9, left: s < 0, sleeve: '#c9781f', lift: 0.32 }); });
      var air = K.air([[0, 1, 0], [0, -0.9, 0]], 0.75, { n: 90, waves: 1, size: 0.09 }), sp = [0, Y, 0], sp2 = [0, 0.7, 0.3];
      K.sound(sp, { axis: 'y', move: [0, 1.2, 0], r0: 0.12, r1: 0.9 });
      K.sound(sp2, { move: [0, 0, 0.7], r0: 0.08, r1: 0.45, color: '#c0567a' });
      var side = 0;
      K.onHit(function (pad) {
        var b = bars[pad.m]; if (!b) return; b.hit(1);
        side = pad.m < 53 ? 0 : pad.m > 65 ? 1 : 1 - side;
        arms[side].strike([b.pos[0], b.y + 0.09, 0.08]);
        sp[0] = b.pos[0]; sp[1] = b.y; sp2[0] = b.gourd[0]; sp2[1] = b.gourd[1]; sp2[2] = b.gourd[2] + b.gourd[3];
        air.position.set(b.gourd[0], b.gourd[1], b.gourd[2]); air.scale.setScalar(b.gourd[3]);
      });
      K.on(function () { for (var m in bars) bars[m].mesh.scale.z = S.adj; });
      K.label('木条|Wooden bars', [-1.35, Y + 0.12, 0.6]);
      K.label('葫芦共鸣器|Gourd resonators', [-1.2, 0.6, 0.4]);
      K.label('嗡嗡膜|Buzzing film', [bars[53].gourd[0], bars[53].gourd[1], bars[53].gourd[2] + 0.25], { from: 1, to: 2 });
      K.label('橡胶槌|Rubber mallet', [0.5, Y + 0.3, 0.2]);
    }
  });

  /* ================= kalimba ================= */
  H.item({
    id: 'kalimba', fam: 'perc', region: 'af', e: '👍', n: '卡林巴（拇指琴）|Kalimba',
    what: '小木箱上排着长短不同的金属片，用两只拇指往下拨。声音像小雨滴和八音盒。|A small wooden box with metal tongues of different lengths, plucked downward by the two thumbs. It sounds like raindrops or a music box.',
    how: '每根金属片一头被压条紧紧夹住，另一头可以自由弹动。拇指一拨，它就上下抖动：短的抖得快、音高；长的抖得慢、音低。琴桥把振动传到木箱面板，箱里的空气从圆孔把声音送出来。|Each metal tine is clamped at one end and free at the other. When the thumb lets go it springs up and down: short tines move fast and sound high, long ones slow and low. The bridge passes the shaking to the wooden top, and air in the box carries it out of the round hole.',
    nums: [['琴键|Tines', '常见 17 根|often 17'], ['音域|Range', 'C4–E6'+'|C4–E6'], ['大小|Size', '约 18 × 13 cm|about 18 × 13 cm'], ['最低音|Lowest note', '在正中间|in the middle']],
    when: '金属片的拇指琴约千年以上|metal-tined thumb pianos: over 1,000 years', year: 800, place: ['哈拉雷，津巴布韦|Harare, Zimbabwe', -17.83, 31.05],
    hist: '非洲很多地方都有拇指琴，津巴布韦绍纳人的“姆比拉”最有名，常用在祭祖仪式中。二十世纪五十年代，民族音乐学家休·特雷西参照它做出新式卡林巴，传到世界各地。|Thumb pianos are found across Africa; the mbira of the Shona in Zimbabwe is the best known and is played in ceremonies for ancestors. In the 1950s Hugh Tracey, who studied African music, based the modern kalimba on them and it spread around the world.',
    famous: ['《尼玛穆萨萨》（绍纳传统曲）|Nhemamusasa (traditional Shona)', '民歌改编的卡林巴独奏小品|Folk-song arrangements for solo kalimba'],
    facts: ['相邻的两个音一左一右，两只拇指轮流弹就能弹出音阶。|Neighbouring notes sit on opposite sides, so a scale is played by taking turns with both thumbs.', '把金属片往里推一点，它变短，音就高一点，这就是调音。|Push a tine in a little and it gets shorter and higher: that is how it is tuned.'],
    care: '弹完用干布擦金属片，防止生锈；用小锤轻敲金属片调音。|Wipe the tines dry after playing so they do not rust. Tune by tapping them gently with a small hammer.',
    quiz: [
      ['卡林巴主要用什么弹？|What do you play it with?', ['拇指|Thumbs', '脚|Feet', '琴弓|A bow'], 0, '所以也叫拇指琴。|That is why it is also called a thumb piano.'],
      ['哪种金属片音最高？|Which tine is highest?', ['最长的|The longest', '最短的|The shortest', '都一样|All the same'], 1, '短的弹得快，音就高。|A short one springs faster and sounds higher.'],
      ['面板上的圆孔做什么用？|What is the round hole for?', ['放铅笔|To hold pencils', '装饰而已|Only decoration', '让箱里的声音出来|To let sound out of the box'], 2, '用手指遮住再放开，还会有“哇哇”声。|Cover and uncover it for a wah-wah effect.']
    ],
    wiki: ['Kalimba', '卡林巴琴'], media: 'kalimba mbira', rec: 'File:Kalimba.ogg',
    voice: { type: 'modal', p: [[1, 1, 2.2], [2, 0.1, 0.8], [5.9, 0.16, 0.25], [14, 0.05, 0.08]], strike: [0.18, 2400, 0.004, 1.2], body: [[260, 3, 0.4], [420, 3, 0.35]] },
    range: [60, 88], key: 0, maxPads: 17, base: 60,
    adj: { kind: 'bar', n: '金属片长度|Tine length' },
    tune: { n: '《奇异恩典》（传统曲调）|Amazing Grace (traditional tune)', bpm: 92, seq: 'G4 C5:2 E5:.5 C5:.5 E5:2 D5 C5:2 A4 G4:2 G4 C5:2 E5:.5 C5:.5 E5:2 D5 G5:4 E5 G5:2 E5:.5 C5:.5 E5:2 D5 C5:2 A4 G4:2 G4 C5:2 E5:.5 C5:.5 E5:2 D5 C5:3' },
    chain: ['拇指拨|Thumb plucks', '金属片弹动|Tine springs', '琴桥与面板|Bridge & top', '圆孔出声|Sound hole', '长短定音高|Length sets pitch'],
    view: { cam: [0.9, 3.1, 5.1], at: [0, 1.7, 0.15] },
    steps: [
      { c: '双手捧住木箱，拇指按住金属片的尖端往下一拨，再放开。|Hold the box in both hands. A thumb presses the end of a tine down and lets it slip free.', chain: 0 },
      { c: '金属片一头夹紧，一头自由，像跳水板一样上下弹。|The tine is clamped at one end and free at the other, so it springs like a diving board.', chain: 1, cam: [1.4, 2.0, 3.3], at: [0.05, 1.45, 0.25] },
      { c: '透视：琴桥把振动传到面板，木箱里的空气跟着振动，声音变大。|X-ray: the bridge passes the shaking to the wooden top. The air in the hollow box vibrates too and makes it louder.', chain: 2, xray: true, cam: [2.4, 2.6, 4.2], at: [0, 1.7, 0.1] },
      { c: '声音从圆孔传出来，轻轻的，像水滴。|The sound comes out of the round hole, soft as water drops.', chain: 3, cam: [-1.6, 2.6, 4.8], at: [0, 1.75, 0.15] },
      { c: '中间最长、最低，越往两边越短、越高。左右拇指轮流弹就是音阶。|The middle tine is longest and lowest; toward the sides they get shorter and higher. Take turns left and right to play a scale.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m;
      K.stage({ kind: 'wood', paint: '#e6efe6', floor: '#c08e58' });
      var G = K.group([0, 1.72, 0]); G.rotation.x = -0.42;
      /* rounded box, narrower at the thumbs' end */
      var out = K.smooth([[0.98, -1.42], [1.1, -1.2], [1.16, -0.4], [1.2, 0.6], [1.16, 1.3], [0.98, 1.46], [0, 1.5], [-0.98, 1.46], [-1.16, 1.3], [-1.2, 0.6], [-1.16, -0.4], [-1.1, -1.2], [-0.98, -1.42], [0, -1.46]], 120);
      K.body(out, 0.07, W.mahogany(), W.mahogany(), [0, 0, 0.27], { p: G, holes: [[0, -0.42, 0.29]], shell: true, uv: 0.4 });
      K.body(out, 0.07, W.mahogany(), W.mahogany(), [0, 0, -0.27], { p: G, shell: true, uv: 0.4 });
      var inner = out.map(function (p) { return [p[0] * 0.9, p[1] * 0.92]; });
      (function () { var s = new T.Shape(), h = new T.Path(); out.forEach(function (p, i) { i ? s.lineTo(p[0] * 0.995, p[1] * 0.995) : s.moveTo(p[0] * 0.995, p[1] * 0.995); }); inner.forEach(function (p, i) { i ? h.lineTo(p[0], p[1]) : h.moveTo(p[0], p[1]); }); s.holes.push(h);
        var g = new T.ExtrudeGeometry(s, { depth: 0.47, bevelEnabled: false }); g.translate(0, 0, -0.235); K.mesh(g, W.rosewood(), null, { p: G, shell: true }); })();
      K.torus(0.3, 0.022, W.maple(), [0, -0.42, 0.305], { p: G });
      K.cyl(0.29, 0.29, 0.02, M.matte('#1c0f08'), [0, -0.42, 0.02], { p: G, rx: PI / 2, shell: true });
      /* small engraved leaf pattern near the hole */
      for (var q = 0; q < 12; q++) { var qa = q / 12 * PI * 2; K.ball(0.035, W.ebony(), [Math.cos(qa) * 0.42, -0.42 + Math.sin(qa) * 0.42, 0.3], { p: G, s: [1, 1, 0.3] }); }
      /* bridge, back rest and pressure bar with its bolts */
      var by = 0.72, fz = 0.305;
      K.box(2.0, 0.09, 0.15, W.maple(), [0, by, fz + 0.06], { p: G });
      K.rod([-1.0, by, fz + 0.14], [1.0, by, fz + 0.14], 0.022, W.silver(), { p: G });
      K.box(2.0, 0.12, 0.13, W.maple(), [0, by + 0.42, fz + 0.055], { p: G });
      K.rod([-1.02, by + 0.2, fz + 0.15], [1.02, by + 0.2, fz + 0.15], 0.034, W.silver(), { p: G });
      [-0.98, -0.33, 0.33, 0.98].forEach(function (x) { K.cyl(0.05, 0.05, 0.07, W.brass(), [x, by + 0.2, fz + 0.18], { p: G, rx: PI / 2, seg: 6 }); K.rod([x, by + 0.2, fz - 0.05], [x, by + 0.2, fz + 0.16], 0.022, W.brass(), { p: G }); });
      /* 17 tines: lowest in the middle, then alternately left and right */
      var notes = H.padsOf(H.byId.kalimba).map(function (p) { return p.m; }), tines = {}, st = W.silver();
      notes.forEach(function (m, i) {
        var k = i === 0 ? 0 : (i % 2 ? -1 : 1) * Math.ceil(i / 2), x = k * 0.112, L = 1.62 - i * 0.062;
        var g = K.group([x, by, fz + 0.15], { p: G, rx: PI / 2 });
        var b = bar(K, [0, 0, 0], { p: g, w: 0.088, h: 0.022, len: L, mat: st, mode: 'cant', round: true, amp: 0.13, damp: 2, ref: { m: m } });
        K.box(0.084, 0.5, 0.02, st, [x, by + 0.26, fz + 0.137], { p: G, r: 0.004 });
        var ty = by - L + 0.13; g.rotation.x = PI / 2 - 0.1;
        K.text(H.noteName(m).replace(/\d/, ''), 0.075, 0.075, [0, 0.026, L - 0.12], { p: b.mesh, rx: -PI / 2, color: '#27313f' });
        K.hitBox(0.112, L, 0.12, [x, by - L / 2, fz + 0.2], { m: m }, { p: G });
        tines[m] = { b: b, x: x, y: by - L + 0.1, z: fz + 0.15 + L * 0.1, side: k < 0 ? 0 : 1, g: g, L: L };
      });
      /* two hands: thumbs in front, fingers folded round the back */
      var sk = W.skinTone(), nail = M.plastic('#f3c9b4'), th = [-1, 1].map(function (s) {
        K.ball(0.36, sk, [s * 1.2, -1.42, 0.02], { p: G, s: [0.62, 1.05, 0.85] });
        K.tube([[s * 1.22, -1.5, 0], [s * 1.38, -2.0, -0.02], [s * 1.6, -2.6, 0.02]], 0.22, sk, { p: G, sides: 16 });
        for (var f = 0; f < 4; f++) K.tube([[s * 1.24, -1.35 + f * 0.24, -0.1], [s * 1.4, -1.15 + f * 0.25, -0.24], [s * 1.2, -0.95 + f * 0.26, -0.42], [s * 0.7, -0.9 + f * 0.26, -0.4]], 0.088, sk, { p: G });
        var g = K.group(null, { p: G }), a = link(K, 0.135, sk, { p: g }), b = link(K, 0.118, sk, { p: g }), j0 = K.ball(0.15, sk, null, { p: g }), j1 = K.ball(0.136, sk, null, { p: g }), tip = K.ball(0.122, sk, null, { p: g, s: [1, 1.15, 0.9] });
        var nl = K.ball(0.078, nail, null, { p: g, s: [0.85, 1.15, 0.35] });
        var P = [s * 0.62, -0.62, 0.55], goal = P.slice(), t = 9;
        K.on(function () {
          t += S.dt; var k = S.force ? 1 : Math.min(1, S.dt * 22); for (var i = 0; i < 3; i++) P[i] += (goal[i] - P[i]) * k;
          var dn = t < 0.06 ? 1 : 0, off = t < 0.06 ? 0 : Math.min(1, (t - 0.06) / 0.15), p = [P[0], P[1] - off * 0.1, P[2] - dn * 0.06 + off * 0.1];
          var B = [s * 1.2, -1.32, 0.22], J = [(p[0] * 0.45 + B[0] * 0.55), p[1] * 0.5 + B[1] * 0.5 + 0.02, Math.max(p[2], 0.4) + 0.2];
          a.set(B, J); b.set(J, p); j0.position.set(B[0], B[1], B[2]); j1.position.set(J[0], J[1], J[2]); tip.position.set(p[0], p[1], p[2]);
          nl.position.set(p[0] + (J[0] - p[0]) * 0.12, p[1] + 0.02, p[2] + 0.1);
        });
        return { go: function (x, y, z) { goal = [x, y, z]; t = 0; } };
      });
      K.air([[0, -1.1, 0], [0, 1.2, 0]], 0.75, { p: G, waves: 2, size: 0.1 });
      K.sound([0, -0.42, 0.35], { p: G, move: [0, 0, 1.3], r0: 0.2, r1: 1.05 });
      K.onHit(function (pad) { var t = tines[pad.m] || tines[notes.reduce(function (a, b) { return Math.abs(b - pad.m) < Math.abs(a - pad.m) ? b : a; })]; t.b.hit(1); th[t.side].go(t.x, t.y, t.z + 0.1); });
      K.on(function () { for (var m in tines) tines[m].g.scale.z = 0.5 + S.adj * 0.5; });
      var wp = function (x, y, z) { return new T.Vector3(x, y, z).applyEuler(G.rotation).add(G.position); };
      K.label('金属片|Metal tines', wp(-0.4, 0.2, 0.4));
      K.label('琴桥与压条|Bridge & clamp bar', wp(0.95, by + 0.2, 0.4));
      K.label('出声孔|Sound hole', wp(0, -0.42, 0.3), { from: 2, to: 3 });
      K.label('空心木箱|Hollow box', wp(-1.1, 1.2, 0.2));
    }
  });

  /* ================= hand drums: strokes ================= */
  var SK = function (dec, slap, o) { return Object.assign({ type: 'modal', p: [[1, 1, dec], [1.59, 0.45, dec * 0.45], [2.14, 0.3, dec * 0.35], [2.3, 0.2, dec * 0.3], [2.92, 0.16, dec * 0.2]], strike: [slap || 0.35, 1500, 0.006, 0.9], drop: [1.06, 0.03] }, o || {}); };

  /* ================= conga ================= */
  /* a metal hoop with J hooks and lugs round a tall drum */
  function hooks(K, p, R, y, len, n, mat, o) {
    o = o || {};
    for (var i = 0; i < n; i++) {
      var g = K.group([0, y, 0], { p: p }); g.rotation.y = i / n * PI * 2 + (o.off || 0.3);
      var x = R + 0.035;
      K.tube([[R - 0.0, 0.05, 0], [x - 0.005, 0.055, 0], [x + 0.012, 0.0, 0], [x + 0.005, -len, 0]], 0.017, mat, { p: g });
      K.box(0.05, 0.17, 0.12, mat, [(o.rl || R) + 0.03, -len + 0.03, 0], { p: g });
      K.cyl(0.032, 0.032, 0.05, mat, [x + 0.005, -len - 0.08, 0], { p: g, seg: 6 });
    }
  }
  H.item({
    id: 'conga', fam: 'perc', region: 'la', e: '🪘', n: '康加鼓|Conga',
    what: '高高的桶形鼓，用手掌和手指拍打。它来自古巴，是伦巴和萨尔萨音乐的心跳。|A tall barrel drum from Cuba played with the hands. It is the heartbeat of rumba and salsa.',
    how: '手一拍，厚厚的鼓皮就上下振动。拍在边上马上弹开，整张皮一起响，是“开音”；手指一扣，皮被压住，发出清脆的“啪”；手掌按中间，桶里的空气像吹瓶子一样嗡嗡响，是低音。|A hand makes the thick skin vibrate. Striking near the edge and bouncing off lets the whole skin ring: the open tone. Cupped fingers held on the skin give a sharp slap. A palm in the middle drives the air in the barrel, like blowing over a bottle, for a deep bass.',
    nums: [['高度|Height', '约 75 cm|about 75 cm'], ['鼓面直径|Head', '约 28–32 cm|about 28–32 cm'], ['常见搭配|Usual set', '2–3 个|2–3 drums'], ['开音（本页）|Open tones here', '约 C4 和 G3|about C4 and G3']],
    when: '19世纪|19th century', year: 1880, place: ['马坦萨斯，古巴|Matanzas, Cuba', 23.04, -81.58],
    hist: '被带到古巴的非洲人把中非的鼓乐传统延续下来，用木桶板做出了康加鼓。二十世纪三四十年代，它走进舞厅乐队，后来传遍世界。|Africans taken to Cuba kept Central African drumming alive and built drums from barrel staves. In the 1930s and 40s congas joined dance bands and then spread worldwide.',
    famous: ['古巴伦巴鼓乐（传统）|Cuban rumba (traditional)', '《曼特卡》（吉莱斯皮、波索等）|Manteca (Gillespie, Pozo and Fuller)'],
    facts: ['在古巴它叫“通巴多拉”，大小不同的鼓各有名字。|In Cuba it is called tumbadora, and each size has its own name.', '一双手就能拍出五六种不同的声音。|One pair of hands can make five or six different sounds.'],
    care: '真皮鼓面打完要松一松螺丝；不要放在热车里或太阳下。|Loosen the bolts after playing if the head is real skin, and never leave it in a hot car or the sun.',
    quiz: [
      ['康加鼓用什么打？|What do you play congas with?', ['双手|Bare hands', '铁锤|A hammer', '琴弓|A bow'], 0, '手的不同部位打出不同的声音。|Different parts of the hand make different sounds.'],
      ['它的鼓身像什么？|What does its body look like?', ['盘子|A plate', '高木桶|A tall barrel', '喇叭|A trumpet'], 1, '早期就是用木桶板做的。|Early ones were made from barrel staves.'],
      ['把鼓皮拉紧，音会怎样？|If you tighten the skin, the note gets…', ['更低|lower', '没变化|no different', '更高|higher'], 2, '皮越紧，振动越快。|A tighter skin vibrates faster.']
    ],
    wiki: ['Conga', '康加鼓'], media: 'conga drum',
    voice: SK(0.6), base: 60,
    pads: [{ k: 'open', n: '开音|Open', m: 60, v: SK(0.62, 0.3, { body: [[260, 4, 0.5]] }) }, { k: 'slap', n: '拍击|Slap', v: SK(0.13, 1.1, { p: [[1, 0.5, 0.14], [2.14, 0.8, 0.1], [3.5, 0.9, 0.08], [5.2, 0.6, 0.06]], strike: [1.1, 2600, 0.007, 0.7] }) },
      { k: 'bass', n: '低音（掌）|Bass (palm)', v: SK(0.4, 0.2, { p: [[0.34, 1, 0.42], [0.68, 0.2, 0.12], [1, 0.12, 0.08]], strike: [0.3, 420, 0.01, 0.8] }) }, { k: 'tap', n: '指尖轻点|Fingertips', v: SK(0.09, 0.5, { p: [[0.9, 1, 0.09], [2, 0.5, 0.06]], strike: [0.6, 900, 0.006, 0.8], level: 0.1 }) },
      { k: 'low', n: '大鼓开音|Low drum open', m: 55, v: SK(0.72, 0.28, { body: [[200, 4, 0.5]] }) }, { k: 'lslap', n: '大鼓拍击|Low drum slap', v: SK(0.14, 1, { p: [[0.75, 0.6, 0.15], [1.7, 0.8, 0.1], [2.9, 0.8, 0.08], [4.2, 0.5, 0.06]], strike: [1, 2200, 0.007, 0.7] }) }],
    adj: { kind: 'skin' },
    tune: { n: '通巴奥节奏（传统型）|Tumbao rhythm (traditional pattern)', bpm: 192, seq: 'bass tap slap tap bass tap open open bass tap slap tap bass tap open open bass tap slap tap low low open open bass tap slap tap low lslap open:2' },
    chain: ['手拍鼓面|Hand strikes', '鼓皮振动|Skin', '桶内空气|Air in barrel', '上下传出|Sound out', '拧紧更高|Tighter = higher'],
    view: { cam: [0.8, 4.0, 5.2], at: [0, 1.52, 0] },
    steps: [
      { c: '鼓手站在鼓后面，两只手轮流拍打鼓面的不同位置。|The drummer stands behind and the hands take turns striking different spots.', chain: 0 },
      { c: '拍在边上再弹开，整张鼓皮像水波一样起伏，声音又圆又亮。|Strike near the edge and bounce off: the whole skin ripples like water and gives a round, bright tone.', chain: 1, cam: [0.5, 4.3, 3.0], at: [-0.1, 2.45, 0.1] },
      { c: '透视：鼓身是上下开口的空桶。手掌拍中间时，桶里的空气一起振动，低音就来了。|X-ray: the body is an open barrel. A palm in the middle sets the air inside moving and out comes the bass.', chain: 2, xray: true, cam: [0.9, 2.6, 5.7], at: [0, 1.45, 0] },
      { c: '声音从鼓面和下面的开口一起出来，所以鼓要架起来，离开地面。|Sound leaves from the head and from the open bottom, so the drum is lifted off the floor.', chain: 3, cam: [-1.5, 2.5, 5.8], at: [0, 1.45, 0] },
      { c: '小鼓高、大鼓低。用扳手拧紧挂钩，鼓皮更紧，音更高——拉一拉张力滑块。|The narrow drum is higher, the wide one lower. Tightening the hooks raises the note: try the tension slider.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m, chr = M.chrome({ roughness: 0.16 });
      K.stage({ kind: 'rug', paint: '#f3dcb6', floor: '#9d6a3d', rug: '#a1392b', trim: '#f0c45f' });
      var drums = [{ x: -0.78, R: 0.6, z: 0.12, ref: 'open', c: ['#b4431f', '#3f1207'] }, { x: 0.8, R: 0.7, z: -0.08, ref: 'low', c: ['#c27a2c', '#4b2408'] }].map(function (d) {
        var g = K.group([d.x, 0.22, d.z]), R = d.R, HH = 2.28;
        var pr = [[R * 0.7, 0], [R * 0.82, 0.35], [R * 1.0, 0.85], [R * 1.12, 1.35], [R * 1.12, 1.7], [R * 1.05, 2.05], [R * 0.99, HH]];
        var sm = K.curve(pr.map(function (p) { return [p[0], p[1], 0]; })).getPoints(40).map(function (v) { return [v.x, v.y]; });
        K.lathe(sm, staves(d.c[0], d.c[1], 20), null, { p: g, shell: true, seg: 64 });
        [[0.32, 0.815], [1.0, 1.055]].forEach(function (b) { K.cyl(R * b[1] + 0.012, R * b[1] - 0.004, 0.08, chr, [0, b[0], 0], { p: g, open: true, seg: 56, shell: true }); });
        /* reinforcing plates, head, rounded comfort hoop */
        K.torus(R * 1.055, 0.036, chr, [0, HH - 0.02, 0], { p: g, rx: PI / 2 });
        K.cyl(R * 1.03, R * 1.05, 0.12, W.skin('#ead9b4'), [0, HH - 0.03, 0], { p: g, open: true });
        var hd = K.membrane([0, HH + 0.032, 0], R * 1.03, W.skin('#ead9b4'), { p: g, ref: d.ref, amp: 0.06 });
        hooks(K, g, R * 1.07, HH - 0.02, 0.48, 6, chr, { rl: R * 1.08 });
        /* stand: a ring on three curved legs with rubber feet */
        K.torus(R * 0.93, 0.028, chr, [0, 0.62, 0], { p: g, rx: PI / 2 });
        for (var i = 0; i < 3; i++) { var a = i * PI * 2 / 3 + 0.5, ca = Math.cos(a), sa = Math.sin(a); K.tube([[ca * R * 0.95, 0.75, sa * R * 0.95], [ca * R * 0.98, 0.4, sa * R * 0.98], [ca * R * 1.05, -0.05, sa * R * 1.05], [ca * R * 1.25, -0.17, sa * R * 1.25]], 0.028, chr, { p: g }); K.ball(0.055, M.rubber(), [ca * R * 1.25, -0.17, sa * R * 1.25], { p: g }); }
        return { g: g, hd: hd, R: R, y: 0.22 + HH + 0.04, x: d.x, z: d.z, air: K.air([[0, HH - 0.1, 0], [0, 0, 0]], R * 0.72, { p: g, waves: 2, size: 0.12, n: 260 }) };
      });
      var sp = [0, 2.6, 0], sb = [0, 0.15, 0];
      K.sound(sp, { axis: 'y', move: [0, 1.1, 0], r0: 0.3, r1: 1.1 });
      K.sound(sb, { axis: 'y', move: [0, -0.1, 0], r0: 0.4, r1: 1.3, color: '#c0567a' });
      var arms = [-1, 1].map(function (s) { return arm(K, { bare: true, tip: [s * 0.8 - 0.05, 2.56, -0.2], ry: PI / 2 - s * 0.6, s: 1.3, left: s > 0, tilt: 0.16, lift: 0.5, sleeve: '#f2f0ea' }); }), side = 0;
      K.onHit(function (pad) {
        var lo = pad.k === 'low' || pad.k === 'lslap', d = drums[lo ? 1 : 0], z = pad.k === 'bass' ? 0.32 : pad.k === 'slap' || pad.k === 'lslap' ? 0.02 : -0.1;
        side = lo ? 1 : pad.k === 'slap' || pad.k === 'bass' ? 0 : 1 - side;
        arms[side].strike([d.x + (side ? 0.12 : -0.12), d.y, d.z + z * d.R * 1.6]);
        d.hd.hit(pad.k === 'tap' ? 0.35 : pad.k === 'slap' || pad.k === 'lslap' ? 0.6 : 1);
        sp[0] = sb[0] = d.x; sp[2] = sb[2] = d.z; drums[0].air.visible = S.xray && !lo; drums[1].air.visible = S.xray && lo;
      });
      K.label('鼓皮|Skin head', [-1.0, 2.6, 0.35]);
      K.label('挂钩和螺母（调音）|Tuning hooks', [-0.7, 1.95, 0.85]);
      K.label('木桶形鼓身|Barrel body', [0.85, 1.4, 0.75]);
      K.label('底部开口|Open bottom', [0.8, 0.2, 0.5], { from: 2, to: 3 });
    }
  });

  /* ================= bongos ================= */
  H.item({
    id: 'bongos', fam: 'perc', region: 'la', e: '🥁', n: '邦戈鼓|Bongos',
    what: '一大一小连在一起的两个小手鼓，常夹在膝盖间用手指弹拍。声音又高又脆。|Two small joined hand drums, one bigger than the other, often held between the knees and played with the fingers. They sound high and crisp.',
    how: '两张鼓皮都拉得很紧。手指敲下去马上弹开，皮快速振动，发出短短的高音。小鼓皮小又紧，音更高；大鼓的皮大一些，音更低。鼓身短、底下开口，所以声音干脆不拖长。|Both skins are stretched very tight. Quick fingers bounce off and leave the skin vibrating fast, giving short high notes. The small drum has a smaller, tighter skin and sounds higher. The shells are short and open below, so the sound is crisp.',
    nums: [['小鼓（公）|Small drum (macho)', '直径约 18 cm|about 18 cm across'], ['大鼓（母）|Large drum (hembra)', '直径约 22 cm|about 22 cm across'], ['本页音高|Notes here', '约 G4 和 C4|about G4 and C4'], ['高度|Height', '约 17 cm|about 17 cm']],
    when: '19世纪末|late 19th century', year: 1895, place: ['关塔那摩，古巴东部|Guantánamo, eastern Cuba', 20.14, -75.21],
    hist: '邦戈鼓出现在古巴东部，融合了非洲的鼓和西班牙的音乐。二十世纪初，它跟着“颂乐”乐队来到哈瓦那，再传到世界各地。|Bongos appeared in eastern Cuba, where African drumming met Spanish song. In the early 1900s they travelled to Havana with son bands and then around the world.',
    famous: ['古巴颂乐中的“马蒂约”节奏|The martillo rhythm in Cuban son', '《交响舞曲》（伯恩斯坦）|Symphonic Dances from West Side Story (Bernstein)'],
    facts: ['大小两个鼓在西班牙语里叫“母鼓”和“公鼓”。|In Spanish the large drum is called female and the small one male.', '从前鼓手用小火烤鼓皮来调音。|Players once tuned the skins by warming them over a small flame.'],
    care: '用完松一点螺丝，用软布擦掉手汗。鼓身怕摔。|Loosen the bolts a little after playing and wipe off sweat with a soft cloth. Do not drop them.',
    quiz: [
      ['邦戈鼓是几个鼓连在一起？|How many drums are joined?', ['两个|Two', '五个|Five', '十个|Ten'], 0, '一大一小。|One large and one small.'],
      ['哪个鼓的音比较高？|Which drum sounds higher?', ['大的|The large one', '小的|The small one', '一样高|They are the same'], 1, '小鼓皮更小、更紧。|Its skin is smaller and tighter.'],
      ['演奏时常把它夹在哪里？|Where is it often held?', ['头顶|On the head', '脚底|Under the feet', '两膝之间|Between the knees'], 2, '坐着夹住，双手就能自由打。|Sitting and holding it with the knees frees both hands.']
    ],
    wiki: ['Bongo drum', '邦哥鼓'], media: 'bongo drums', rec: 'File:Bongo sound.wav',
    voice: SK(0.3), base: 67,
    pads: [{ k: 'hi', n: '小鼓|Small drum', m: 67, v: SK(0.32, 0.5, { strike: [0.5, 2300, 0.005, 0.9] }) }, { k: 'lo', n: '大鼓|Large drum', m: 60, v: SK(0.4, 0.4) },
      { k: 'edge', n: '小鼓边击|Small rim shot', v: SK(0.12, 1, { p: [[1.5, 0.6, 0.12], [3.2, 0.9, 0.1], [5.1, 0.8, 0.07], [7.4, 0.5, 0.05]], strike: [1, 3400, 0.005, 0.8] }) },
      { k: 'thumb', n: '拇指轻击|Thumb', v: SK(0.1, 0.4, { p: [[1.2, 1, 0.09], [2.4, 0.4, 0.05]], strike: [0.5, 1000, 0.005, 0.9], level: 0.11 }) },
      { k: 'los', n: '大鼓拍击|Large slap', v: SK(0.12, 1, { p: [[0.67, 0.7, 0.13], [1.8, 0.8, 0.09], [3.1, 0.8, 0.07]], strike: [0.9, 2500, 0.006, 0.8] }) }],
    adj: { kind: 'skin' },
    tune: { n: '马蒂约节奏（传统型）|Martillo rhythm (traditional pattern)', bpm: 208, seq: 'hi thumb edge thumb hi thumb lo thumb hi thumb edge thumb hi thumb lo lo hi thumb edge thumb hi hi lo los hi:.5 hi:.5 edge hi lo:2' },
    chain: ['手指弹击|Fingers', '鼓皮振动|Skins', '鼓腔空气|Air in shell', '声音传出|Sound', '小而紧更高|Small & tight = high'],
    view: { cam: [0.5, 4.4, 4.95], at: [0, 1.66, 0] },
    steps: [
      { c: '用食指和中指的指尖快速弹打鼓面，两只手轮流。|Quick fingertips bounce on the heads, left and right in turn.', chain: 0 },
      { c: '鼓皮很紧，一打就快速上下振动，声音短而亮。|The skins are very tight. One tap makes them shake fast, short and bright.', chain: 1, cam: [0.6, 4.4, 2.6], at: [0.1, 2.25, 0] },
      { c: '透视：鼓身是短短的、上下开口的木圈。里面的空气跟着鼓皮一进一出。|X-ray: the shells are short and open below. The air inside moves in and out with the skin.', chain: 2, xray: true, cam: [0.9, 2.7, 4.6], at: [0, 1.6, 0] },
      { c: '声音从上面的鼓皮和下面的开口传出来。|Sound comes from the skin on top and the opening below.', chain: 3, cam: [-1.3, 3.3, 4.8], at: [0, 1.6, 0] },
      { c: '小鼓高、大鼓低。拧紧底部的螺母，把铁圈往下拉，鼓皮更紧，音更高。|The small drum is high, the large one low. Turning the nuts pulls the hoop down, tightens the skin and raises the note.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m, chr = M.chrome({ roughness: 0.14 });
      K.stage({ kind: 'wood', paint: '#dbeae4', floor: '#b07b48' });
      var G = K.group([0, 1.35, 0]); G.rotation.x = 0.14; G.rotation.y = -0.12;
      var drums = [{ x: -0.92, R: 0.78, ref: 'lo' }, { x: 0.86, R: 0.62, ref: 'hi' }].map(function (d) {
        var g = K.group([d.x, 0, 0], { p: G }), R = d.R, h = 1.02;
        var pr = [[R * 0.86, 0], [R * 0.92, 0.25], [R * 0.99, 0.65], [R * 1.0, h]];
        K.lathe(pr.concat([[R * 0.93, h], [R * 0.91, 0.6], [R * 0.8, 0], [R * 0.86, 0]]), staves('#c9872f', '#5b2b08', 16), null, { p: g, shell: true, seg: 56 });
        /* rounded rim over the skin, flat ring at the foot, straight tuning rods between them */
        K.torus(R * 1.05, 0.042, chr, [0, h - 0.05, 0], { p: g, rx: PI / 2 });
        K.cyl(R * 1.02, R * 1.02, 0.12, W.skin('#efe2c4'), [0, h - 0.02, 0], { p: g, open: true });
        var hd = K.membrane([0, h + 0.042, 0], R * 1.02, W.skin('#efe2c4'), { p: g, ref: d.ref, amp: 0.05 });
        K.torus(R * 0.98, 0.04, chr, [0, 0.12, 0], { p: g, rx: PI / 2 });
        for (var i = 0; i < 4; i++) {
          var a = i / 4 * PI * 2 + PI / 4, c = Math.cos(a), s = Math.sin(a), x = c * R * 1.13, z = s * R * 1.13;
          K.rod([x, h, z], [x, -0.12, z], 0.024, chr, { p: g });
          [h - 0.05, 0.12].forEach(function (y) { K.box(0.17, 0.05, 0.13, chr, [c * R * 1.09, y, s * R * 1.09], { p: g, ry: -a }); });
          K.cyl(0.055, 0.055, 0.08, W.brass(), [x, 0.05, z], { p: g, seg: 6 });
        }
        return { x: d.x, R: R, h: h, hd: hd, g: g, air: K.air([[0, h - 0.05, 0], [0, 0, 0]], R * 0.85, { p: g, waves: 1, size: 0.12 }) };
      });
      /* the wooden block that joins them, with its bolts */
      K.box(0.42, 0.5, 0.52, W.rosewood(), [0.08, 0.5, 0], { p: G, r: 0.05 });
      [-0.13, 0.13].forEach(function (z) { K.cyl(0.05, 0.05, 0.03, W.brass(), [0.08, 0.5 + z, 0.27], { p: G, rx: PI / 2, seg: 6 }); });
      /* stand */
      K.rod([0.08, 1.75, 0], [0.08, 0.5, 0], 0.055, chr); K.cyl(0.09, 0.09, 0.16, M.black(), [0.08, 0.95, 0]);
      for (var i = 0; i < 3; i++) { var a = i * PI * 2 / 3 + PI / 2; K.tube([[0.08, 0.8, 0], [0.08 + Math.cos(a) * 0.45, 0.45, Math.sin(a) * 0.45], [0.08 + Math.cos(a) * 0.95, 0.05, Math.sin(a) * 0.95]], 0.035, chr, {}); K.ball(0.065, M.rubber(), [0.08 + Math.cos(a) * 0.95, 0.06, Math.sin(a) * 0.95]); }
      var arms = [-1, 1].map(function (s) { return arm(K, { bare: true, p: G, tip: [s * 0.85, 1.07, -0.2], ry: PI / 2 - s * 0.5, s: 1.3, left: s > 0, tilt: 0.2, lift: 0.42, sleeve: '#b8433a' }); });
      var sp = [0, 1.1, 0], sb = [0, -0.05, 0];
      K.sound(sp, { p: G, axis: 'y', move: [0, 1.2, 0], r0: 0.25, r1: 1.0 }); K.sound(sb, { p: G, axis: 'y', move: [0, -0.7, 0], r0: 0.25, r1: 0.9, color: '#c0567a' });
      K.onHit(function (pad) {
        var lo = pad.k === 'lo' || pad.k === 'los', d = drums[lo ? 0 : 1], s = lo ? 0 : pad.k === 'thumb' ? 0 : 1;
        if (pad.k === 'hi' && S.hits % 2) s = 1;
        arms[s].strike([d.x + (s ? 0.05 : -0.1), d.h + 0.04, pad.k === 'edge' ? -d.R * 0.55 : pad.k === 'thumb' ? 0.15 : -0.12]);
        d.hd.hit(pad.k === 'thumb' ? 0.35 : pad.k === 'edge' ? 0.6 : 1);
        sp[0] = sb[0] = d.x; drums[0].air.visible = S.xray && lo; drums[1].air.visible = S.xray && !lo;
      });
      K.label('大鼓（母鼓）|Large drum: hembra', [-1.2, 2.0, 0.7]);
      K.label('小鼓（公鼓）|Small drum: macho', [1.25, 2.0, 0.5]);
      K.label('连接木块|Joining block', [0.08, 1.8, 0.3]);
      K.label('调音螺杆|Tuning rod', [-0.35, 1.5, 0.6]);
    }
  });

  /* ================= maracas ================= */
  var SH = function (pulses, o) { return Object.assign({ type: 'noise', bands: [[5200, 1.4, 1], [3400, 2, 0.5], [8200, 1.5, 0.6]], grain: 0.16, attack: 0.012, pulses: pulses, len: 0.35 }, o || {}); };
  H.item({
    id: 'maracas', fam: 'perc', region: 'la', e: '🪇', n: '沙锤|Maracas',
    what: '一对带手柄的空心圆球，里面装着小豆子或小珠。一摇就“沙沙”响，用来打拍子。|A pair of hollow balls on handles with seeds or beads inside. A shake goes “cha-cha” and keeps the beat.',
    how: '手一甩再突然停住，里面的小珠还继续往前飞，一起撞在壳壁上。几十颗小珠撞击的声音混在一起，就成了“沙”。甩得越快越齐，声音越短越脆；慢慢转，就是绵长的沙沙声。|Flick the hand and stop: the beads inside keep flying and all hit the shell together. Dozens of tiny knocks blend into one “tss”. A sharp flick sounds short and crisp; slow swirling gives a long rustle.',
    nums: [['数量|Number', '一对，常一高一低|a pair, often one higher'], ['里面|Inside', '种子、豆子或小珠|seeds, beans or beads'], ['音高|Pitch', '没有固定音高|no fixed pitch'], ['长度|Length', '约 20–25 cm|about 20–25 cm']],
    when: '哥伦布到来之前就有|before Columbus (over 500 years ago)', year: 1000, place: ['巴基西梅托，委内瑞拉|Barquisimeto, Venezuela', 10.07, -69.32],
    hist: '美洲原住民很早就用晒干的葫芦装上种子做成摇响器，用于仪式和舞蹈。后来它进入加勒比和南美洲的民间乐队，成了拉丁音乐的标志。|Indigenous peoples of the Americas made rattles from dried gourds filled with seeds for ceremonies and dances. They later joined folk bands of the Caribbean and South America and became a symbol of Latin music.',
    famous: ['委内瑞拉霍罗波舞曲（传统）|Venezuelan joropo dances (traditional)', '《古巴序曲》（格什温）|Cuban Overture (Gershwin)'],
    facts: ['委内瑞拉的沙锤高手可以独奏，两只手打出不同的节奏。|Venezuelan masters play solos with a different rhythm in each hand.', '用两个小塑料瓶装上米，就能自己做一对。|You can make a pair from two small bottles and some rice.'],
    care: '天然葫芦怕摔怕潮，放干燥处；手柄松了要粘牢，免得小珠漏出来。|Natural gourds hate damp and drops. Glue a loose handle so the beads stay in.',
    quiz: [
      ['沙锤里面装的是什么？|What is inside a maraca?', ['小种子或小珠|Seeds or beads', '水|Water', '弹簧|A spring'], 0, '它们撞在壳上发出声音。|They hit the shell and make the sound.'],
      ['怎样让声音短而脆？|How do you get a short, crisp sound?', ['慢慢转圈|Swirl slowly', '甩一下马上停|Flick and stop', '倒着放|Turn it upside down'], 1, '小珠同时撞到壳壁。|All the beads hit the wall at once.'],
      ['它有固定的音高吗？|Does it have a fixed note?', ['有，是 A|Yes, an A', '有，是 C|Yes, a C', '没有|No'], 2, '许多小撞击混在一起，是“噪音”类的声音。|Many tiny knocks blend into a noise-like sound.']
    ],
    wiki: ['Maraca', '沙槌'], media: 'maracas', rec: 'File:Maracas.ogg',
    voice: SH([[0, 0.045, 1]]), base: 72,
    pads: [{ k: 'r', n: '右手|Right', v: SH([[0, 0.016, 0.25], [0.05, 0.035, 1]]) }, { k: 'l', n: '左手（低）|Left (lower)', v: SH([[0, 0.016, 0.25], [0.05, 0.04, 1]], { bands: [[3600, 1.4, 1], [2300, 2, 0.6], [6400, 1.5, 0.5]], seed: 4 }) },
      { k: 'both', n: '双手一起|Both', v: SH([[0, 0.02, 0.3], [0.05, 0.05, 1]], { bands: [[4400, 0.9, 1], [2600, 2, 0.5], [7600, 1.4, 0.7]], seed: 6 }) },
      { k: 'roll', n: '快速抖动|Fast shake', v: SH([0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return [i * 0.085, 0.03, i % 2 ? 0.7 : 1]; }), { len: 0.9, seed: 7 }) }, { k: 'swirl', n: '慢慢转|Swirl', v: SH([[0, 0.5, 0.7]], { attack: 0.25, len: 1.1, grain: 0.08, seed: 8 }) }],
    adj: { kind: 'size', n: '球的大小|Shell size' },
    tune: { n: '节奏示范：恰恰恰|Rhythm demo: cha-cha-cha', bpm: 124, seq: 'r l r:.5 l:.5 r r l r:.5 l:.5 r both:1 r:.5 l:.5 r:.5 l:.5 r both r l r:.5 l:.5 r swirl:2 roll:2 both:2' },
    chain: ['手腕一甩|Wrist flick', '小珠飞撞|Beads fly', '壳壁振动|Shell', '声音传出|Sound', '摇法变化|Change the shake'],
    view: { cam: [0.2, 2.4, 6.0], at: [0, 1.85, 0] },
    steps: [
      { c: '双手各握一只，手腕像敲门一样往前一甩，马上停住。|Hold one in each hand, flick the wrist as if knocking on a door, and stop short.', chain: 0 },
      { c: '手停了，里面的小珠还往前飞，“沙”的一声撞在壳上。|The hand stops but the beads fly on and strike the shell: tss!', chain: 1, xray: true, cam: [1.7, 3.1, 3.2], at: [0.78, 2.65, 0] },
      { c: '透视：几十颗小珠先后撞上薄薄的硬壳，每一下都是一个小小的“嗒”，合起来就是“沙”。|X-ray: dozens of beads knock on the thin hard shell. Each is a tiny tick; together they make a tss.', chain: 2, xray: true, cam: [0.3, 2.9, 5.0], at: [0, 2.3, 0] },
      { c: '薄壳把声音向四周送出去，尖尖的高频让它在乐队里也听得清。|The thin shell sends the sound all round. Its high hiss is easy to hear in a band.', chain: 3 },
      { c: '试试左手、右手、快速抖动和慢慢转，声音很不一样。球大一点，声音低一点。|Try left, right, the fast shake and the swirl. A bigger shell sounds lower.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m;
      K.stage({ kind: 'studio', paint: '#fbe3b4', floor: '#d99a5b' });
      /* a folded striped blanket gives the scene its colour */
      var bl = ctex('serape', 128, 256, function (g, w, h) { ['#c8322b', '#f0a21e', '#1f7a6d', '#f4e2b8', '#28467e', '#c8322b', '#e8631f', '#f4e2b8'].forEach(function (c, i) { g.fillStyle = c; g.fillRect(0, i * 32, w, 32); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, i * 32 + 14, w, 3); }); for (var k = 0; k < 2500; k++) { g.fillStyle = 'rgba(0,0,0,' + H.rnd(k) * 0.12 + ')'; g.fillRect(H.rnd(k + 1) * w, H.rnd(k + 2) * h, 2, 1); } }, [1, 2]);
      var bm = K.mesh(new T.PlaneGeometry(5, 3.4), new T.MeshStandardMaterial({ map: bl, roughness: 1 }), [0, 0.012, 0.2], { rx: -PI / 2 }); bm.castShadow = false;
      var paint = function (c1, c2, c3) {
        return new T.MeshPhysicalMaterial({ roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, map: ctex('mar' + c1, 512, 256, function (g, w, h) {
          g.fillStyle = c1; g.fillRect(0, 0, w, h);
          g.fillStyle = c2; g.fillRect(0, h * 0.4, w, h * 0.2); g.fillStyle = c3; g.fillRect(0, h * 0.375, w, h * 0.025); g.fillRect(0, h * 0.6, w, h * 0.025);
          for (var i = 0; i < 12; i++) { var x = (i + 0.5) * w / 12; g.fillStyle = i % 2 ? c1 : c3; g.beginPath(); g.moveTo(x, h * 0.42); g.lineTo(x + 15, h * 0.5); g.lineTo(x, h * 0.58); g.lineTo(x - 15, h * 0.5); g.fill(); g.fillStyle = c3; g.beginPath(); g.arc(x, h * 0.3, 7, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 14, h * 0.74); g.lineTo(x, h * 0.67); g.lineTo(x + 14, h * 0.74); g.lineTo(x, h * 0.71); g.fill(); }
        }) });
      };
      var set = [{ s: -1, m: paint('#1d7f74', '#f3c54a', '#f8ecd0'), ref: 'l' }, { s: 1, m: paint('#c7331f', '#f3b03a', '#fbf0d2'), ref: 'r' }].map(function (d) {
        var g = K.group([d.s * 0.82, 1.35, 0]), inn = K.group(null, { p: g }); g.rotation.z = -d.s * 0.2;
        var R = 0.58, cy = 1.32;
        var head = K.group([0, cy, 0], { p: inn });
        var pr = []; for (var i = 0; i <= 28; i++) { var a = -PI / 2 + i / 28 * PI, r = R * Math.cos(a), y = Math.sin(a) * R * 1.2; if (y < 0) r *= 1 - 0.1 * Math.pow(-y / R, 2); pr.push([Math.max(r, 0.001), y]); }
        var shell = K.lathe(pr, d.m, null, { p: head, shell: true, seg: 56 }); K.play(shell, d.ref);
        K.ball(0.05, W.maple(), [0, R * 1.2, 0], { p: head });
        K.lathe([[0.001, -1.02], [0.1, -1.0], [0.125, -0.92], [0.085, -0.75], [0.075, -0.2], [0.09, 0.3], [0.13, 0.55], [0.16, 0.66], [0.12, 0.7]], W.maple(), [0, 0, 0], { p: inn });
        K.torus(0.15, 0.03, W.felt('#c33a2a'), [0, 0.64, 0], { p: inn, rx: PI / 2 });
        /* the hand wraps the handle */
        var sk = W.skinTone(), hg = K.group([0, -0.22, 0], { p: inn });
        for (var f = 0; f < 4; f++) { var fy = 0.2 - f * 0.135, q = d.s; K.tube([[q * 0.16, fy, -0.12], [q * 0.12, fy + 0.01, 0.12], [-q * 0.05, fy + 0.02, 0.165], [-q * 0.16, fy, 0.05], [-q * 0.12, fy - 0.01, -0.06]], 0.07 - f * 0.003, sk, { p: hg }); K.ball(0.067 - f * 0.003, sk, [-q * 0.12, fy - 0.01, -0.06], { p: hg }); }
        K.tube([[d.s * 0.2, -0.05, -0.1], [d.s * 0.12, 0.22, 0.02], [-d.s * 0.02, 0.34, 0.12]], 0.075, sk, { p: hg }); K.ball(0.075, sk, [-d.s * 0.02, 0.34, 0.12], { p: hg });
        K.ball(0.24, sk, [d.s * 0.16, -0.02, -0.12], { p: hg, s: [0.62, 1.15, 0.75] });
        K.tube([[d.s * 0.2, -0.15, -0.14], [d.s * 0.34, -0.55, -0.12], [d.s * 0.55, -1.15, 0.0]], 0.13, sk, { p: hg, sides: 16 });
        var cl = K.m.fabric('#f4efe2'); K.cyl(0.19, 0.24, 0.75, cl, [d.s * 0.63, -1.36, 0.02], { p: hg, rz: d.s * 0.36 }); K.torus(0.18, 0.03, W.felt('#c33a2a'), [d.s * 0.5, -1.0, 0.0], { p: hg, rx: PI / 2, ry: d.s * 0.36 });
        /* beads: small balls that fly when the shell moves */
        var beads = K.group([0, cy, 0], { p: inn }), list = [];
        for (var b = 0; b < 46; b++) { var m = K.ball(0.043, W.lacquer(b % 3 ? '#7a3b14' : '#d6a94e'), null, { p: beads }); list.push({ m: m, p: [(H.rnd(b) - 0.5) * 0.7, -0.45, (H.rnd(b + 50) - 0.5) * 0.7], v: [0, 0, 0] }); }
        K.onlyXray(beads);
        return { g: g, inn: inn, head: head, beads: list, R: R, t: 9, mode: '', s: d.s, last: 0 };
      });
      K.onHit(function (pad) { set.forEach(function (m, i) { if (pad.k === 'l' && i) return; if (pad.k === 'r' && !i) return; m.t = 0; m.mode = pad.k; }); });
      K.on(function () {
        set.forEach(function (m) {
          m.t += S.dt; var t = m.t, a = 0, b = 0;
          if (m.mode === 'roll') { if (t < 0.75) a = 0.17 * Math.sin(t / 0.085 * PI); }
          else if (m.mode === 'swirl') { if (t < 1.3) { var e = Math.sin(t / 1.3 * PI) * 0.22; a = Math.cos(t * 11) * e; b = Math.sin(t * 11) * e; } }
          else a = t < 0.05 ? 0.5 * t / 0.05 : t < 0.5 ? 0.5 * (1 - H.ease((t - 0.05) / 0.45)) : 0;
          m.inn.rotation.x = a; m.inn.rotation.z = b;
          var acc = (a - m.last) / Math.max(S.dt, 0.004); m.last = a;
          m.head.scale.setScalar(0.6 + 0.4 * S.adj);
          if (!S.xray) return;
          var dt = Math.min(0.03, S.dt || 0.016);
          m.beads.forEach(function (q, i) {
            q.v[1] -= 5 * dt; q.v[2] += acc * dt * (3 + H.rnd(i) * 3); q.v[1] += Math.abs(acc) * dt * H.rnd(i + 3) * 4; q.v[0] += acc * dt * (H.rnd(i + 7) - 0.5) * 3 + b * 0.6;
            for (var k = 0; k < 3; k++) { q.v[k] *= 0.985; q.p[k] += q.v[k] * dt; }
            var lim = m.R * 0.9, l = Math.hypot(q.p[0], q.p[1] / 1.15, q.p[2]);
            /* a rough pile: beads settle at slightly different depths */
            var lm = lim * (0.72 + 0.28 * H.rnd(i + 20));
            if (l > lm) { for (k = 0; k < 3; k++) { q.p[k] *= lm / l; q.v[k] *= -0.35; } }
            q.m.position.set(q.p[0], q.p[1], q.p[2]);
          });
        });
      });
      set.forEach(function (m, i) { K.sound([m.s * 1.08, 2.62, 0.2], { move: [0, 0.1, 1.2], r0: 0.45, r1: 1.05, color: i ? '#e8740c' : '#c0567a', n: 3 }); });
      K.label('空心硬壳|Hollow hard shell', [1.3, 3.05, 0.4]);
      K.label('小珠|Beads', [-0.95, 2.35, 0.3], { xray: true });
      K.label('手柄|Handle', [-0.72, 1.75, 0.1]);
    }
  });

  /* ================= steelpan ================= */
  H.item({
    id: 'steelpan', fam: 'perc', region: 'la', e: '🛢️', n: '钢鼓（钢盘）|Steelpan',
    what: '用大油桶敲成的乐器：桶底被捶成一个大碗，碗里每个小凸面是一个音。声音明亮又甜。|An instrument made from an oil drum: the end is hammered into a bowl and each dented area is one note. It sounds bright and sweet.',
    how: '小橡胶槌敲在一个音区上，这块钢面像小鼓皮一样鼓起又陷下。大的音区振动慢、音低；小的振动快、音高。工匠把每个音区敲到刚好，让它同时发出高八度的泛音，所以声音甜美。旁边的音区也会轻轻跟着响。|A rubber-tipped stick hits a note area and that patch of steel pops in and out like a tiny drum head. Big areas move slowly and sound low, small ones fast and high. The maker shapes each one so it also rings an octave higher, which gives the sweet tone. Nearby notes softly join in.',
    nums: [['直径|Diameter', '约 57 cm（油桶大小）|about 57 cm (oil-drum size)'], ['音区|Notes', '高音盘约 28–32 个|about 28–32 on a tenor pan'], ['本页音域|Range here', 'C4–E6'+'|C4–E6'], ['槌头|Stick tips', '橡胶|rubber']],
    when: '20世纪30–40年代|1930s–1940s', year: 1940, place: ['西班牙港，特立尼达和多巴哥|Port of Spain, Trinidad and Tobago', 10.66, -61.51],
    hist: '殖民时代，特立尼达的人们常被禁止打鼓，就改敲竹筒、饼干罐和铁桶。二十世纪三四十年代，年轻人发现敲出凸面的铁桶能奏出不同的音，钢鼓就此诞生，如今是国家乐器。|Under colonial rule Trinidadians were often forbidden to drum, so they beat bamboo tubes, biscuit tins and metal bins. In the 1930s and 40s young players found that dented tins could give different notes, and the steelpan was born. It is now the national instrument.',
    famous: ['特立尼达狂欢节“全景”钢鼓大赛的合奏|Steel bands at the Panorama contest, Trinidad Carnival', '《欢乐颂》等古典曲的钢鼓乐队改编|Steel-band versions of classics such as Ode to Joy'],
    facts: ['它是二十世纪发明的少数新的原声乐器之一。|It is one of the few new acoustic instruments invented in the 20th century.', '外圈的音按五度排成一圈，相邻的两个音一起响很好听。|The outer notes run in a circle of fifths, so neighbours sound good together.'],
    care: '只用橡胶槌敲，不要压或撞；擦干防锈；每隔一段时间请调音师重新敲准。|Use only rubber sticks, never press or bump it, keep it dry, and have a tuner re-tune it now and then.',
    quiz: [
      ['钢鼓最早是用什么做的？|What were steelpans first made from?', ['油桶等铁桶|Oil drums and tins', '木头|Wood', '玻璃|Glass'], 0, '废铁桶变成了乐器。|Scrap metal became an instrument.'],
      ['碗里最小的音区声音怎样？|How do the smallest areas sound?', ['最低|Lowest', '最高|Highest', '没有声音|Silent'], 1, '小块钢面振动得快。|A small patch of steel vibrates fast.'],
      ['它来自哪个国家？|Which country is it from?', ['日本|Japan', '埃及|Egypt', '特立尼达和多巴哥|Trinidad and Tobago'], 2, '那里的狂欢节有很多钢鼓乐队。|Its Carnival is full of steel bands.']
    ],
    wiki: ['Steelpan', '钢鼓'], media: 'steelpan steel drum',
    voice: { type: 'modal', p: [[1, 1, 1.0], [2, 0.75, 0.75], [3, 0.3, 0.45], [4.02, 0.28, 0.4], [5.1, 0.1, 0.25], [6.05, 0.1, 0.2]], glide: [1.006, 1, 0.12], attack: 0.004, strike: [0.16, 1600, 0.005, 1], beat: 1.2 },
    range: [60, 88], key: 0, maxPads: 17, base: 60,
    adj: { kind: 'size', n: '音区大小|Note size' },
    tune: { n: '《欢乐颂》（贝多芬）|Ode to Joy (Beethoven)', bpm: 128, seq: 'E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 E5:1.5 D5:.5 D5:2 E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 D5:1.5 C5:.5 C5:2' },
    chain: ['橡胶槌敲|Rubber sticks', '音区鼓动|Note pops', '钢碗共鸣|Pan rings', '桶裙聚声|Skirt & sound', '大小定音高|Size sets pitch'],
    view: { cam: [0.4, 4.6, 4.3], at: [0, 1.72, 0] },
    steps: [
      { c: '乐手双手各拿一根短槌，槌头包着橡胶，轻轻敲在碗里的音区上。|The player holds two short sticks with rubber tips and taps the note areas in the bowl.', chain: 0 },
      { c: '被敲的那一小块钢面鼓起又陷下，其他地方几乎不动。|The struck patch of steel pops in and out while the rest hardly moves.', chain: 1, cam: [0.3, 4.6, 2.5], at: [0, 2.0, 0.1] },
      { c: '透视：碗面很薄，外圈是低音，中圈高八度，中心最高。周围一圈是保留下来的桶壁。|X-ray: the bowl is thin steel. Low notes sit round the rim, the same notes an octave higher inside them, and the highest in the centre. The skirt is the old drum wall.', chain: 2, xray: true, cam: [0.6, 3.0, 5.0], at: [0, 1.75, 0] },
      { c: '声音从碗面向上散开，桶裙让它更响亮、更集中。|Sound spreads up from the bowl, and the skirt helps it sound fuller.', chain: 3, cam: [-1.2, 3.8, 5.0], at: [0, 1.75, 0] },
      { c: '音区越小，音越高。敲外圈的 C，再敲里面的 C，相差一个八度！|Smaller areas sound higher. Tap the outer C, then the inner C: they are one octave apart!', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m, chr = M.chrome({ roughness: 0.13, side: T.DoubleSide }), R = 1.5, DP = 0.62;
      K.stage({ kind: 'wood', paint: '#cfe9f2', floor: '#d3a56c' });
      var G = K.group([0, 2.12, 0]); G.rotation.x = 0.3;
      var hgt = function (r) { var q = Math.min(1, r / R); return -DP * (1 - Math.pow(q, 2.3)); };
      var pr = []; for (var i = 0; i <= 26; i++) pr.push([R * i / 26, hgt(R * i / 26)]);
      pr[0][0] = 0.0001;
      var bowlM = M.metal('#cfd6dc', { roughness: 0.24, metalness: 0.95, side: T.DoubleSide });
      K.lathe(pr, bowlM, null, { p: G, shell: true, seg: 72 });
      K.torus(R + 0.02, 0.05, chr, [0, 0.015, 0], { p: G, rx: PI / 2 });
      K.cyl(R + 0.03, R + 0.03, 0.62, M.metal('#b9c2ca', { roughness: 0.22 }), [0, -0.3, 0], { p: G, open: true, seg: 72, shell: true });
      K.torus(R + 0.03, 0.022, chr, [0, -0.61, 0], { p: G, rx: PI / 2 });
      /* note areas: outer ring in a circle of fifths, then an octave up, then the five highest */
      var fifths = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5], notes = {}, black = [1, 3, 6, 8, 10];
      var nm = M.metal('#eef2f5', { roughness: 0.15, metalness: 1 }), groove = new T.MeshStandardMaterial({ color: '#59636d', roughness: 0.6, metalness: 0.4 });
      function note(m, ang, rad, a, b) {
        var c = [Math.cos(ang) * rad, Math.sin(ang) * rad], N = 9, Q = 30, P = [], ix = [], wt = [], ca = Math.cos(ang), sa = Math.sin(ang), loop = [];
        for (var i = 0; i <= N; i++) for (var j = 0; j < Q; j++) {
          var u = i / N, th = j / Q * PI * 2, rr = Math.cos(th) * a * u, tt = Math.sin(th) * b * u * (1 + 0.16 * Math.cos(th));
          var x = c[0] + ca * rr - sa * tt, z = c[1] + sa * rr + ca * tt, d = Math.hypot(x, z), bulge = 0.055 * (1 - u * u) * (a / 0.3 + 0.35);
          P.push(x, hgt(d) + 0.012 + bulge, z); wt.push(Math.pow(1 - u * u, 1.5));
          if (i === N) loop.push([x, hgt(d) + 0.012, z]);
        }
        for (i = 0; i < N; i++) for (j = 0; j < Q; j++) { var p = i * Q + j, q = i * Q + (j + 1) % Q; ix.push(p, q, p + Q, q, q + Q, p + Q); }
        var g = new T.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
        var mt = nm.clone(); mt.side = T.DoubleSide; mt.emissive = new T.Color('#ff8a1f'); mt.emissiveIntensity = 0;
        var me = K.mesh(g, mt, null, { p: G }); me.castShadow = false; me.frustumCulled = false; K.play(me, { m: m });
        loop.push(loop[0]); K.tube(loop, 0.012, groove, { p: G, seg: 40, sides: 5, cast: false });
        var sl = (hgt(rad + 0.05) - hgt(rad - 0.05)) / 0.1, nv = new T.Vector3(-sl * ca, 1, -sl * sa).normalize(), yv = new T.Vector3(0, 0, -1).addScaledVector(nv, nv.z).normalize(), xv = new T.Vector3().crossVectors(yv, nv), lf = 0.03 + 0.055 * (a / 0.3 + 0.35);
        var tx = K.text(H.noteName(m).replace(/\d/, ''), a * 0.95, a * 0.95, [c[0] + nv.x * lf, hgt(rad) + nv.y * lf, c[1] + nv.z * lf], { p: G, color: '#2b4a78' });
        tx.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(xv, yv, nv));
        var arr = g.attributes.position.array, n = { a: 0, pos: [c[0], hgt(rad) + 0.07, c[1]], mesh: me, tx: tx }, mv = false;
        K.on(function () { if (!n.a && !mv) return; n.a *= Math.exp(-S.dt * 2.6); if (n.a < 0.012) n.a = 0; mv = !!n.a; var k = n.a * 0.075 * (S.slow ? 1.6 : 1) * Math.sin(S.vib * 1.2 + 1); for (var i = 0; i < wt.length; i++) arr[i * 3 + 1] = P[i * 3 + 1] + k * wt[i]; g.attributes.position.needsUpdate = true; mt.emissiveIntensity = n.a * 0.4; });
        notes[m] = n;
      }
      fifths.forEach(function (pc, i) {
        var an = PI / 2 + i * PI / 6;
        note(60 + pc, an, R * 0.755, 0.285 - pc * 0.006, 0.325 - pc * 0.007);
        note(72 + pc, an, R * 0.405, 0.17 - pc * 0.003, 0.148 - pc * 0.003);
        if (pc <= 4) note(84 + pc, PI / 2 + [0, 7, 2, 9, 4].indexOf(pc) * PI * 2 / 5 + 0.3, R * 0.155, 0.095, 0.095);
      });
      /* stand: two uprights with hooks and strings, crossed feet */
      [-1, 1].forEach(function (s) {
        K.rod([s * 1.72, 0.12, 0], [s * 1.72, 2.55, 0], 0.045, chr); K.tube([[s * 1.72, 2.5, 0], [s * 1.7, 2.68, 0], [s * 1.62, 2.7, 0], [s * 1.6, 2.6, 0]], 0.03, chr, {});
        K.rod([s * 1.6, 2.6, 0], [s * 1.53, 2.14, 0], 0.012, W.nylon('#c23b2f')); K.rod([s * 1.72, 0.1, -0.7], [s * 1.72, 0.1, 0.7], 0.045, chr); [-0.7, 0.7].forEach(function (z) { K.ball(0.06, M.rubber(), [s * 1.72, 0.08, z]); });
      });
      K.rod([-1.72, 0.45, 0], [1.72, 0.45, 0], 0.035, chr);
      var arms = [-1, 1].map(function (s) { return arm(K, { p: G, tip: [s * 0.5, -0.25, 0.55], ry: -PI / 2 + s * 0.45, len: 0.85, r: 0.05, head: M.rubber('#d6382b'), hs: [1.5, 1, 1], sr: 0.026, stick: W.maple(), tilt: 0.62, lift: 0.3, s: 0.92, left: s < 0, sleeve: '#1b8a6b', grip: 0.1 }); }), side = 0;
      var sp = [0, 0, 0]; K.sound(sp, { p: G, axis: 'y', move: [0, 1.4, 0], r0: 0.12, r1: 1.0 }); K.sound([0, -0.6, 0], { p: G, axis: 'y', move: [0, -0.7, 0], r0: 0.8, r1: 1.4, color: '#c0567a', n: 3 });
      K.onHit(function (pad) {
        var n = notes[pad.m]; if (!n) return; for (var k in notes) if (k !== '' + pad.m && Math.abs(k - pad.m) === 12) notes[k].a = Math.max(notes[k].a, 0.3);
        n.a = 1; side = n.pos[0] < -0.12 ? 0 : n.pos[0] > 0.12 ? 1 : 1 - side; arms[side].strike([n.pos[0], n.pos[1], n.pos[2]]); sp[0] = n.pos[0]; sp[1] = n.pos[1]; sp[2] = n.pos[2];
      });
      K.label('外圈：低音|Outer ring: low notes', [-1.1, 2.2, 0.55]);
      K.label('中心：最高音|Centre: highest', [0, 1.75, -0.1], { to: 2 });
      K.label('桶裙（原来的桶壁）|Skirt (old drum wall)', [0.9, 1.35, 1.2]);
    }
  });

  /* ================= cajon ================= */
  H.item({
    id: 'cajon', fam: 'perc', region: 'la', e: '📦', n: '卡宏鼓（木箱鼓）|Cajón',
    what: '一个可以坐在上面打的木箱！用手拍前面的薄板，拍中间是低音“咚”，拍上边是清脆的“啪”。|A wooden box you sit on and play! Slap the thin front board: the middle goes “boom”, the top edge goes “tak”.',
    how: '前面的薄木板叫“打板”，拍一下它就像鼓皮一样振动。拍中间，整块板鼓动箱里的空气，从背后的圆孔发出低音；拍上边，只有板的边角在抖，声音就清脆。箱里贴着板的钢丝会“沙沙”作响，像小军鼓。|The thin front board, or tapa, vibrates like a drum head. In the middle the whole board pumps the air in the box and a deep note comes out of the round hole behind. At the top only the corner snaps, so it is crisp. Wires resting on the board inside add a snare-like sizzle.',
    nums: [['大小|Size', '约 30 × 30 × 48 cm|about 30 × 30 × 48 cm'], ['打板厚度|Front board', '约 3 mm|about 3 mm'], ['低音|Bass note', '约 60–100 Hz|about 60–100 Hz'], ['音高|Pitch', '没有固定音高|no fixed pitch']],
    when: '18–19世纪|18th–19th century', year: 1800, place: ['利马，秘鲁|Lima, Peru', -12.05, -77.04],
    hist: '在殖民时期的秘鲁，被奴役的非洲人后裔拿装货的木箱当鼓打，慢慢发展出卡宏鼓。二十世纪七十年代，它被带到西班牙，成为弗拉门戈音乐的重要伙伴。|In colonial Peru, enslaved people of African descent used packing crates as drums, and the cajón grew from there. In the 1970s it was brought to Spain and became a key part of flamenco.',
    famous: ['秘鲁非裔的费斯特霍舞曲（传统）|Afro-Peruvian festejo (traditional)', '弗拉门戈布雷里亚斯的节奏伴奏|Rhythm for flamenco bulerías'],
    facts: ['“Cajón”在西班牙语里就是“大箱子”。|Cajón is simply Spanish for big box.', '鼓手坐在自己的乐器上演奏。|The player sits on the instrument while playing it.'],
    care: '别放在潮湿或太阳直晒的地方；打板螺丝松了要拧紧，板坏了可以换。|Keep it from damp and strong sun. Tighten loose screws; a worn front board can be replaced.',
    quiz: [
      ['演奏卡宏鼓时，人在哪里？|Where is the player?', ['坐在上面|Sitting on it', '躲在里面|Hiding inside', '站在远处|Standing far away'], 0, '身子往前倾，手拍前面的板。|Lean forward and slap the front board.'],
      ['拍板的中间会得到什么声音？|What do you get in the middle of the board?', ['尖尖的声音|A squeak', '低低的“咚”|A deep boom', '钟声|A bell'], 1, '整块板推动了箱里的空气。|The whole board pumps the air inside.'],
      ['“沙沙”声来自什么？|What makes the sizzle?', ['沙子|Sand', '下雨|Rain', '箱内贴着板的钢丝|Wires touching the board inside'], 2, '和小军鼓的响弦一个道理。|Just like the wires on a snare drum.']
    ],
    wiki: ['Cajón', '卡洪鼓'], media: 'cajon drum',
    voice: SK(0.4), base: 45,
    pads: [{ k: 'boom', n: '低音|Bass', v: { type: 'modal', p: [[0.72, 1, 0.42], [1.5, 0.35, 0.16], [2.4, 0.2, 0.1]], drop: [1.12, 0.03], strike: [0.5, 380, 0.012, 0.8], wash: [0.05, 2600, 0.16] } },
      { k: 'tak', n: '高音拍边|Slap', v: { type: 'modal', p: [[2.9, 0.9, 0.12], [5.1, 0.7, 0.09], [8.3, 0.6, 0.06], [12.5, 0.4, 0.04]], strike: [0.9, 2300, 0.007, 0.7], wash: [0.6, 2400, 0.24] } },
      { k: 'tap', n: '指尖轻点|Finger tap', v: { type: 'modal', p: [[3.4, 0.8, 0.08], [6.4, 0.6, 0.05]], strike: [0.7, 1700, 0.005, 0.8], wash: [0.3, 2800, 0.12], level: 0.1 } },
      { k: 'mid', n: '板中上|Mid tone', v: { type: 'modal', p: [[1.55, 1, 0.24], [2.9, 0.6, 0.12], [4.8, 0.4, 0.08]], strike: [0.6, 900, 0.008, 0.8], wash: [0.2, 2400, 0.18] } },
      { k: 'side', n: '敲侧板|Side knock', v: { type: 'modal', p: [[4.2, 1, 0.07], [7.9, 0.6, 0.05], [11, 0.3, 0.03]], strike: [0.5, 1500, 0.004, 1], level: 0.16 } }],
    adj: { kind: 'size', n: '箱子大小|Box size' },
    tune: { n: '节奏示范：流行拍|Rhythm demo: a pop beat', bpm: 184, seq: 'boom tap tak tap boom:.5 boom:.5 boom tak tap boom tap tak tap:.5 tap:.5 boom boom tak side boom tap tak tap boom:.5 boom:.5 boom tak tap mid mid tak:.5 tak:.5 side boom:2' },
    chain: ['双手拍板|Hands slap', '打板振动|Front board', '箱内空气与钢丝|Air & wires', '背孔出声|Rear hole', '位置变音色|Spot changes tone'],
    view: { cam: [1.7, 3.0, 5.5], at: [0, 1.4, 0] },
    steps: [
      { c: '鼓手坐在箱子上，身子往前倾，两手从上面拍前面的薄板。|The player sits on the box, leans forward and slaps the thin front board from above.', chain: 0 },
      { c: '拍中间，整块板一鼓一陷，像一张大鼓皮。|Hit the middle and the whole board bulges in and out like a big drum head.', chain: 1, cam: [1.1, 2.4, 3.9], at: [0, 1.45, 0.6] },
      { c: '透视：箱子里是空的。斜着的钢丝贴在打板背面，板一动就“沙沙”响；空气从背后的圆孔被推出去。|X-ray: the box is empty. Slanted wires touch the back of the front board and sizzle when it moves, and air is pushed out of the rear hole.', chain: 2, xray: true, cam: [2.4, 2.7, 4.9], at: [0, 1.3, 0] },
      { c: '绕到后面看：低音从这个圆孔出来。|From behind: the deep note comes out of this round hole.', chain: 3, cam: [2.7, 2.4, -4.6], at: [0, 1.3, 0] },
      { c: '拍的位置不同，声音就不同：中间低、上边脆、旁边像敲门。箱子越大，声音越低。|Different spots, different sounds: deep in the middle, crisp at the top, a knock on the side. A bigger box sounds lower.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, M = K.m;
      K.stage({ kind: 'rug', paint: '#ead8cf', floor: '#8a5a35', rug: '#35566b', trim: '#e6c27c', wall: -5.2 });
      var G = K.group([0, 0.1, 0]), w = 1.42, h = 2.2, d = 1.38, t = 0.075, z = d / 2;
      var bir = W.teak(), front = W.paulownia();
      [-1, 1].forEach(function (s) { K.box(t, h, d, bir, [s * (w / 2 - t / 2), h / 2, 0], { p: G, r: 0.02, shell: true }); });
      K.box(w, t, d, bir, [0, h - t / 2, 0], { p: G, r: 0.02, shell: true }); K.box(w, t, d, bir, [0, t / 2, 0], { p: G, r: 0.02, shell: true });
      /* back board with the round hole */
      K.body([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], 0.05, bir, bir, [0, 0, -z], { p: G, holes: [[0, h * 0.6, 0.32]], shell: true, uv: 0.4 });
      K.torus(0.325, 0.028, W.ebony(), [0, h * 0.6, -z - 0.03], { p: G });
      /* front board that bulges: a grid whose middle moves */
      var nx = 18, ny = 24, geo = new T.PlaneGeometry(w, h, nx, ny), arr = geo.attributes.position.array, base = arr.slice();
      var tapa = K.mesh(geo, front.clone(), [0, h / 2, z + 0.045], { p: G, shell: true }); tapa.material.side = T.DoubleSide; tapa.frustumCulled = false;
      [[w, 0.05, 0, 0.025], [w, 0.05, 0, h - 0.025]].forEach(function (b) { K.box(b[0], b[1], 0.045, front, [b[2], b[3], z + 0.022], { p: G, r: 0.008, shell: true }); });
      [-1, 1].forEach(function (s) { K.box(0.03, h, 0.045, front, [s * (w / 2 - 0.015), h / 2, z + 0.022], { p: G, r: 0.008, shell: true }); });
      for (var i = 0; i < 4; i++) { var sx = -w / 2 + 0.09 + i * (w - 0.18) / 3; [0.07, h - 0.07].forEach(function (y) { K.cyl(0.026, 0.026, 0.014, W.silver(), [sx, y, z + 0.052], { p: G, rx: PI / 2 }); }); }
      for (i = 1; i < 5; i++) [-1, 1].forEach(function (s) { K.cyl(0.026, 0.026, 0.014, W.silver(), [s * (w / 2 - 0.05), 0.07 + i * (h - 0.14) / 5, z + 0.052], { p: G, rx: PI / 2 }); });
      [-1, 1].forEach(function (s) { [-1, 1].forEach(function (q) { K.cyl(0.09, 0.075, 0.1, M.rubber(), [s * 0.55, -0.05, q * 0.52], { p: G }); }); });
      /* tapping zones */
      K.hitBox(w * 0.8, h * 0.42, 0.1, [0, h * 0.42, z + 0.07], 'boom', { p: G }); K.hitBox(w * 0.8, 0.3, 0.1, [0, h * 0.73, z + 0.07], 'mid', { p: G }); K.hitBox(w, 0.3, 0.1, [0, h * 0.9, z + 0.07], 'tak', { p: G }); K.hitBox(0.1, h * 0.8, d * 0.8, [w / 2 + 0.03, h / 2, 0], 'side', { p: G });
      /* snare wires on a bar inside, resting on the back of the board */
      var wires = K.group(null, { p: G }), wr = [];
      K.rod([-w / 2 + 0.08, 0.32, 0.25], [w / 2 - 0.08, 0.32, 0.25], 0.035, W.teak(), { p: wires });
      for (i = 0; i < 12; i++) { var x = -0.5 + i / 11 * 1.0; wr.push(K.string([x, 0.34, 0.28], [x * 1.06, h - 0.18, z - 0.02], 0.0085, W.steelString(), { p: wires, amp: 0.035, damp: 6, dir: [0, 0, 1], phase: i })); }
      K.onlyXray(wires);
      K.air([[0, h * 0.5, 0.5], [0, h * 0.55, 0], [0, h * 0.6, -0.85]], 0.5, { p: G, waves: 1, size: 0.13, n: 260 });
      K.sound([0, h * 0.6, -z - 0.05], { p: G, move: [0, 0, -1.2], r0: 0.3, r1: 1.1, color: '#c0567a' }); K.sound([0, h * 0.55, z + 0.1], { p: G, move: [0, 0.1, 1.2], r0: 0.4, r1: 1.2 });
      /* hands hang over the top front edge: turn the whole striking arm to work against a vertical board */
      var F = K.group([0, 0, z + 0.05], { p: G }); F.rotation.x = PI / 2; /* local y -> +z, local z -> down */
      var SP = { boom: [0.24, h * 0.52], mid: [0.26, h * 0.7], tak: [0.42, h * 0.87], tap: [0.42, h * 0.9], side: [0.62, h * 0.8] };
      var loc = function (x, y) { return [x, 0, -y]; };
      var arms = [-1, 1].map(function (s) { return arm(K, { p: F, bare: true, tip: loc(s * 0.42, h * 0.85), ry: PI / 2 - s * 0.25, s: 1.3, left: s > 0, tilt: 0.1, lift: 0.42, up: 0.08, sleeve: '#3a3f58' }); }), side = 1, am = 0, where = 'boom';
      K.onHit(function (pad) {
        side = pad.k === 'boom' || pad.k === 'side' ? 1 : pad.k === 'tak' ? 0 : 1 - side; var p = SP[pad.k] || SP.boom;
        arms[side].strike(loc((side ? 1 : -1) * p[0], p[1])); am = pad.k === 'tap' ? 0.4 : pad.k === 'side' ? 0.3 : 1; where = pad.k; wr.forEach(function (q) { q.pluck(am); });
      });
      K.on(function () {
        var act = am > 0.012; am *= Math.exp(-S.dt * 4); if (!act && !K._ct) return; K._ct = act;
        var cy = where === 'tak' || where === 'tap' ? 0.42 : where === 'mid' ? 0.2 : 0, k = act ? am * 0.085 * (S.slow ? 1.6 : 1) * Math.cos(S.vib) : 0;
        for (var i = 0; i < base.length; i += 3) { var u = base[i] / w * 2, v = base[i + 1] / h * 2; arr[i + 2] = k * (1 - u * u) * (cy ? Math.max(0, 1 - Math.pow((v - cy * 1.7) / 0.6, 2)) * 0.6 : 1 - v * v); }
        geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
      });
      K.on(function () { G.scale.setScalar(0.65 + 0.35 * S.adj); });
      K.label('打板|Front board (tapa)', [-0.5, 1.0, z + 0.15]);
      K.label('钢丝响弦|Snare wires', [0.35, 0.95, 0.6], { xray: true });
      K.label('背后音孔|Rear sound hole', [0.1, 1.45, -z - 0.1], { from: 2, to: 3 });
      K.label('也是座位|Also the seat', [0, 2.35, -0.2]);
    }
  });
})();
