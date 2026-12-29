/* Instruments 360 — set D part 3: free reeds, celesta and electronic instruments. */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360, V = H.V, PI = Math.PI, rnd = H.rnd;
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
    var f = hand(K, [[-1.5 * w, r * 0.3, 0.02], [-0.5 * w, r * 0.3, -0.02], [0.5 * w, r * 0.3, -0.02], [1.5 * w, r * 0.3, 0.02]], [0, 1.5 * w, 3.6 * w], [(o.arm || 0.12) * 12 * w, (o.wy || 1.6) * w, (o.wz || 12) * w], { p: g, r: r, lift: w * 0.8, thumb: [-2.6 * w, r * 0.5, 0.05 + w] });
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
  /* hammer (or jack) travel after a note: fast up, falls back half way, then rests */
  function kick(t, hold) { return t < 0.05 ? t / 0.05 : t < 0.16 ? 1 - (t - 0.05) / 0.11 * 0.65 : t < hold ? 0.35 : Math.max(0, 0.35 - (t - hold) * 2); }
  /* keyboards drawn small need flatter keys */
  function keys(K, pos, lo, hi, o) { var kb = K.keyboard(pos, lo, hi, o); kb.g.scale.y = o.flat || 0.55; return kb; }
  function tag(K, str, p, pos, o) { var a = new T.Object3D(); a.position.set(pos[0], pos[1], pos[2]); p.add(a); K.label(str, a, o); }
  /* a material painted on a canvas */
  function paint(w, h, draw, o) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; t.wrapS = t.wrapT = T.RepeatWrapping;
    var p = { map: t, roughness: 0.3, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.15 }; for (var k in o || {}) p[k] = o[k];
    return new T.MeshPhysicalMaterial(p);
  }
  /* a knob standing on +y with a white pointer line; returns the group (turn rotation.y) */
  function knob(K, pos, r, col, p, h) { var g = K.group(pos, { p: p }); h = h || r * 1.1; K.cyl(r * 0.86, r, h, K.m.plastic(col || '#23262c'), [0, h / 2, 0], { p: g, seg: 24 }); K.cyl(r * 1.12, r * 1.16, h * 0.18, K.m.plastic(col || '#23262c'), [0, h * 0.09, 0], { p: g, seg: 24 }); K.box(r * 0.16, 0.006, r * 0.8, K.m.white(), [0, h + 0.002, -r * 0.42], { p: g, r: 0 }); return g; }
  /* a small loudspeaker box facing +z; returns {g, cone} */
  function speaker(K, w, h, d, pos, p, mat) {
    var g = K.group(pos, p ? { p: p } : {}), r = w * 0.38, cy = -h * 0.14; K.box(w, h, d, mat || K.m.plastic('#2a2d33'), null, { p: g, shell: true });
    K.torus(r, w * 0.03, K.m.rubber(), [0, cy, d / 2 + 0.005], { p: g }); var cone = K.group([0, cy, d / 2], { p: g });
    K.lathe([[r * 0.25, -0.06], [r * 0.96, 0.0]], K.m.matte('#4a4d55'), null, { p: cone, rx: PI / 2 }); K.ball(r * 0.3, K.m.matte('#70747d'), [0, 0, -0.04], { p: cone, s: [1, 1, 0.5] });
    K.torus(w * 0.13, w * 0.02, K.m.rubber(), [0, h * 0.33, d / 2 + 0.005], { p: g }); K.ball(w * 0.1, K.m.metal('#c8ccd3'), [0, h * 0.33, d / 2 - 0.005], { p: g, s: [1, 1, 0.4] });
    var mg = K.group([0, cy, d / 2 - 0.2], { p: g }); K.cyl(r * 0.55, r * 0.55, 0.12, K.m.iron(), null, { p: mg, rx: PI / 2 }); K.coil([0, 0, 0.1], r * 0.24, 0.1, 6, 0.008, K.m.copper(), { p: mg, axis: 'z' }); K.onlyXray(mg);
    K.on(function (S) { cone.position.z = d / 2 + S.amp * 0.035 * Math.sin(S.vib * 1.5); });
    return { g: g, cone: cone };
  }

  /* ================= ACCORDION ================= */
  H.item({
    id: 'accordion', fam: 'keys', region: 'eu', e: '🪗', n: '手风琴|Accordion',
    what: '挂在胸前、一拉一推就能唱歌的键盘乐器。右手弹旋律，左手按和弦按钮，中间的风箱就像它的“肺”。|A keyboard instrument worn on the chest that sings as you pull and push. The right hand plays the tune, the left presses chord buttons, and the bellows in the middle act as its lungs.',
    how: '拉开或合拢风箱，箱里的气压就改变。按下琴键，一个小气门打开，空气冲过一片细细的钢簧片，簧片每秒来回颤动几百次，把气流切成一股一股，这就是声音。簧片短而薄，音就高；长而厚，音就低。常有两片簧片音高略有不同，合起来声音微微荡漾。|Pulling or pushing the bellows changes the air pressure inside. A key opens a small valve and air rushes past a thin steel reed, which flutters hundreds of times a second and chops the air into puffs: that is the sound. Short thin reeds sound high, long thick ones low. Often two reeds are tuned very slightly apart, which gives the famous shimmer.',
    nums: [['右手键盘|Right-hand keys', '常见 41 键|usually 41 keys'], ['左手按钮|Left-hand buttons', '常见 120 个|usually 120'], ['右手音域|Range', 'F3–A6'], ['重量|Weight', '约 9–12 kg|about 9–12 kg']],
    when: '约1820–1830年代|about the 1820s–1830s', year: 1829, place: ['维也纳, 奥地利|Vienna, Austria', 48.21, 16.37],
    hist: '自由簧片的想法来自亚洲，中国的笙早在两千多年前就用它发声。十九世纪二十年代，欧洲工匠把簧片、风箱和按键装在一起；1829年维也纳的德米安为“手风琴”登记了专利。移民把它带到世界各地，成了许多民间舞会的主角。|The free reed is an Asian idea: China\'s sheng has used it for over two thousand years. In the 1820s European makers combined reeds, bellows and keys, and in 1829 Cyrill Demian of Vienna patented an "accordion". Emigrants took it around the world, and it became the heart of many folk dances.',
    famous: ['《野蜂飞舞》（里姆斯基-科萨科夫，改编）|Flight of the Bumblebee (Rimsky-Korsakov, arranged)', '舞厅里的进行曲和圆舞曲|Marches and waltzes for dance halls', '波尔卡、探戈和手风琴民歌伴奏|Polkas, tangos and folk-song accompaniment'],
    facts: ['左手按一个按钮，就能发出一整个和弦。|One left-hand button can sound a whole chord.', '每个音里都有成对的簧片：一片在拉的时候响，一片在推的时候响。|Every note has reeds in pairs: one speaks on the pull, the other on the push.'],
    care: '收起前扣好风箱的皮扣，竖着放进箱子。没按琴键时不要硬拉风箱，要按住放气钮。避免潮湿和暴晒，簧片会生锈，蜡会融化。|Fasten the bellows straps and store it upright in its case. Never force the bellows without a key pressed; use the air button. Avoid damp and hot sun: reeds rust and the wax that holds them can melt.',
    quiz: [
      ['手风琴里真正发声的是什么？|What actually makes the sound in an accordion?', ['琴弦|Strings', '钢簧片|Steel reeds', '鼓皮|A drum skin'], 1, '空气吹过，簧片就颤动。|They flutter as air rushes past.'],
      ['风箱有什么用？|What are the bellows for?', ['推动空气|Moving the air', '装乐谱|Holding the music', '保暖|Keeping warm'], 0, '它像肺一样，一呼一吸。|They work like lungs.'],
      ['哪种中国乐器也用自由簧片？|Which Chinese instrument also uses free reeds?', ['古筝|Guzheng', '锣|Gong', '笙|Sheng'], 2, '笙用自由簧片已经两千多年了。|The sheng has used them for over 2,000 years.']
    ],
    wiki: ['Accordion', '手风琴'], media: 'accordion music', rec: 'File:Accordion chords-01.ogg',
    voice: { type: 'sustain', h: [1, 0.75, 0.62, 0.5, 0.42, 0.32, 0.26, 0.2, 0.17, 0.13, 0.1, 0.08, 0.07, 0.05, 0.04], detune: 9, formants: [[900, 2, 0.7], [2200, 2.2, 0.8]], roll: 6500, attack: 0.045, release: 0.09, noise: 0.006, noiseF: 3000 },
    range: [53, 93], key: 0, maxPads: 15, padFrom: 60, base: 69,
    adj: { kind: 'length', n: '簧片长度|Reed length', law: '簧片越长越低|a longer reed is lower' },
    tune: { n: '《欢乐颂》（贝多芬）|Ode to Joy (Beethoven)', bpm: 112, seq: 'E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 E5:1.5 D5:.5 D5:2 E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 D5:1.5 C5:.5 C5:2' },
    chain: ['按键、拉风箱|Keys & bellows', '簧片颤动|Reeds flutter', '气流与簧盒|Air & reed blocks', '声音传出|Sound', '音高|Pitch'],
    view: { cam: [0.7, 2.6, 6.3], at: [-0.02, 1.8, 0] },
    steps: [
      { c: '右手按琴键，左手拉开、合拢风箱，也按旁边的低音按钮。|The right hand presses the keys. The left pulls and pushes the bellows and also presses the bass buttons.', chain: 0 },
      { c: '这是放大的簧片：一条细细的钢舌头。空气一冲，它就在小槽里来回颤动。|A reed, enlarged: a thin tongue of steel. As air rushes by, it flutters in and out of its slot.', chain: 1, xray: true, cam: [-0.1, 2.5, 4.4], at: [0.0, 2.25, 0.8] },
      { c: '琴身里排着一排排簧片，低音的长，高音的短。琴键打开哪个气门，空气就只吹那一片。|Rows of reeds stand inside, long ones for low notes and short ones for high. The key opens one valve, so air blows only that reed.', chain: 2, xray: true, cam: [0.3, 2.4, 5.2], at: [-0.35, 1.95, 0.1] },
      { c: '声音穿过右边琴身的镂空面板传出来。|The sound leaves through the open grille beside the keyboard.', chain: 3 },
      { c: '靠下巴的琴键是低音，往下是高音。推拉力气越大，声音越响。点琴键试试！|Keys near the chin are low, those further down are high. Stronger bellows, louder sound. Tap the keys!', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, red = W.lacquer('#a3121c'), redS = W.lacquer('#a3121c', { side: T.DoubleSide }), chr = K.m.chrome(), au = W.gold();
      K.stage({ paint: '#eadfd0', floor: '#a97748', kind: 'wood' });
      var all = K.group([0.1, 1.98, 0]); all.rotation.set(-0.05, -0.32, 0);
      /* rounded tall slab in the x-y plane */
      function rr(x0, x1, y0, y1, r) { var a = [], c = [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2], [x1 - r, y0 + r, 3]]; c.forEach(function (q) { for (var i = 0; i <= 6; i++) { var t = (q[2] + i / 6) * PI / 2; a.push([q[0] + Math.cos(t) * r, q[1] + Math.sin(t) * r]); } }); return a; }
      K.box(2.7, 0.09, 1.15, W.teak(), [0.02, -1.5, 0], { p: all }); [-1.15, 1.15].forEach(function (x) { K.box(0.12, 0.44, 0.95, W.teak(), [x, -1.75, 0], { p: all }); });
      var Hh = 1.4, D = 0.95;
      /* treble side: case, grille with cut-outs, register switches */
      var tr = K.group([-0.72, 0, 0], { p: all });
      K.body(rr(-0.3, 0.3, -Hh, Hh, 0.16), D, red, red, null, { p: tr, shell: true, bevel: 0.05 });
      var hol = []; for (var i = 0; i < 9; i++) for (var j = 0; j < 2; j++) hol.push([-0.1 + j * 0.2, -1.05 + i * 0.235, j ? 0.07 : 0.075, 0.09]);
      K.body(rr(-0.24, 0.24, -Hh + 0.12, 0.98, 0.1), 0.05, chr, chr, [0, 0, D / 2 + 0.03], { p: tr, holes: hol, shell: true, bevel: 0.012 });
      K.box(0.44, 2.2, 0.01, K.m.matte('#33080c'), [0, -0.15, D / 2 + 0.006], { p: tr, shell: true });
      for (i = 0; i < 5; i++) K.box(0.4, 0.05, 0.04, i % 2 ? K.m.black() : W.ivory(), [0, 1.05 + i * 0.062, D / 2 + 0.03], { p: tr });
      for (i = 0; i < 14; i++) K.ball(0.017, K.m.gloss('#f7f3ff'), [0.265, -1.2 + i * 0.185, D / 2 + 0.005], { p: tr });
      /* keyboard: low notes near the chin, key fronts pointing outwards */
      var kg = K.group([-1.0, 0.0, 0.3], { p: all }); kg.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V([0, -1, 0]), V([0, 0, 1]), V([-1, 0, 0])));
      var kb = keys(K, [0, 0, 0.55], 53, 93, { w: 0.112, len: 0.55, p: kg, flat: 0.8 });
      K.body(rr(-1.6, -1.0, -Hh + 0.02, Hh - 0.02, 0.06), 0.16, red, red, [0, 0, 0.13], { p: all, bevel: 0.03 });
      K.box(0.05, 2.76, 0.07, chr, [-1.02, 0, 0.32], { p: all });
      /* bellows: pleats rebuilt as they open. u along x, corners cut */
      var N = 15, per = [[-Hh + 0.1, -D / 2 + 0.04], [Hh - 0.1, -D / 2 + 0.04], [Hh - 0.02, -D / 2 + 0.12], [Hh - 0.02, D / 2 - 0.12], [Hh - 0.1, D / 2 - 0.04], [-Hh + 0.1, D / 2 - 0.04], [-Hh + 0.02, D / 2 - 0.12], [-Hh + 0.02, -D / 2 + 0.12]], PN = per.length, st = N * 2 + 1;
      var bp = [], idx = [], gB = new T.BufferGeometry();
      for (i = 0; i < st - 1; i++) for (j = 0; j < PN; j++) for (var q = 0; q < 6; q++) idx.push([[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]][q]);
      gB.setAttribute('position', new T.BufferAttribute(new Float32Array(idx.length * 3), 3));
      var cols = new Float32Array(idx.length * 3); idx.forEach(function (e, k) { var c = Math.floor(k / 6 / PN) % 4 < 2 ? [0.02, 0.02, 0.03] : [0.05, 0.03, 0.05]; if (e[0] % 2) c = Math.floor(e[0] / 2) % 2 ? [0.34, 0.27, 0.13] : [0.16, 0.13, 0.13]; cols.set(c, k * 3); });
      gB.setAttribute('color', new T.BufferAttribute(cols, 3));
      function bx(u, y, w) { return -0.42 + u * w * (1 + 0.16 * y / Hh); }
      function setB(w) { var a = gB.attributes.position.array; idx.forEach(function (e, k) { var c = per[e[1] % PN], s = e[0] % 2 ? 1 : 0.9; a[k * 3] = bx(e[0] / (st - 1), c[0], w); a[k * 3 + 1] = c[0] * (e[0] % 2 ? 1 : 0.955); a[k * 3 + 2] = c[1] * s; }); gB.attributes.position.needsUpdate = true; gB.computeVertexNormals(); }
      setB(0.9); var bm = K.mesh(gB, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: T.DoubleSide }), null, { p: all, shell: true }); bm.frustumCulled = false;
      /* metal corners on the folds */
      var cl = []; for (i = 0; i < N; i++) [[Hh - 0.05, D / 2 - 0.07], [-Hh + 0.05, D / 2 - 0.07]].forEach(function (c) { cl.push({ p: [0, c[0], c[1]], s: [1, 1, 1], u: (i * 2 + 1) / (st - 1) }); });
      var corners = many(K, new T.SphereGeometry(0.05, 10, 8), chr, cl, all);
      /* bass side: case, 120 buttons on the outer face, hand strap */
      var bs = K.group([0, 0, 0], { p: all }), bg = K.group([0.27, 0, 0], { p: bs });
      K.body(rr(-0.25, 0.25, -Hh, Hh, 0.16), D, red, red, null, { p: bg, shell: true, bevel: 0.05 });
      for (i = 0; i < 6; i++) K.torus(0.085, 0.012, chr, [0, -0.95 + i * 0.38, D / 2 + 0.005], { p: bg }); for (i = 0; i < 6; i++) K.cyl(0.075, 0.075, 0.01, K.m.matte('#33080c'), [0, -0.95 + i * 0.38, D / 2 + 0.004], { p: bg, rx: PI / 2 });
      var bl = []; for (i = 0; i < 20; i++) for (j = 0; j < 6; j++) bl.push({ p: [0.262, 1.02 - i * 0.108 - j * 0.02, -0.33 + j * 0.095] });
      var btn = many(K, new T.SphereGeometry(0.03, 8, 6), W.ivory(), bl, bg);
      K.box(0.02, 2.4, 0.62, K.m.black(), [0.246, 0, -0.09], { p: bg });
      K.tube([[0.25, 1.3, 0.38], [0.42, 1.0, 0.42], [0.46, 0, 0.42], [0.42, -1.0, 0.42], [0.25, -1.3, 0.38]], 0.035, K.m.matte('#4a2a1a'), { p: bg });
      /* shoulder straps */
      [-0.9, -0.5].forEach(function (x) { K.tube([[x, 1.36, -0.3], [x, 1.75, -0.7], [x + 0.1, 1.2, -1.15], [x + 0.1, 0, -1.2], [x, -1.0, -0.9], [x, -1.32, -0.4]], 0.045, K.m.matte('#3a2216'), { p: all }); });
      /* X-ray: reed blocks (wooden, with metal plates and steel tongues) and the valve pads */
      var rb = K.group([-0.72, 0, 0], { p: all }), tongues = [], plates = [];
      [-0.2, 0.12].forEach(function (z) { K.box(0.2, 2.5, 0.12, W.spruce(), [0, 0, z], { p: rb }); });
      for (i = 0; i < 41; i++) { var L = 0.17 - i * 0.0026, y = 1.2 - i * 0.06, z = i % 2 ? 0.2 : -0.12; plates.push({ p: [0, y, z], s: [0.19, 0.045, 0.012] }); tongues.push({ p: [0, y, z + 0.014], s: [L, 0.016, 0.008] }); }
      many(K, new T.BoxGeometry(1, 1, 1), K.m.metal('#b9bec6'), plates, rb); var tg = many(K, new T.BoxGeometry(1, 1, 1), W.brass(), tongues, rb); K.onlyXray(rb);
      var hot = K.ball(0.07, K.m.glow('#ff9d2e', 1.2), [0, 0, 0.26], { p: rb });
      /* a big model of one reed for step 2 */
      var big = K.group([0.0, 2.25, 1.0]);
      big.rotation.set(0.1, -0.5, 0); var pm = K.m.metal('#9ea5b0'); [0.22, -0.22].forEach(function (y) { K.box(2.0, 0.18, 0.1, pm, [0, y, 0], { p: big, r: 0.01 }); }); K.box(0.42, 0.3, 0.1, pm, [-0.79, 0, 0], { p: big, r: 0.005 }); K.box(0.14, 0.3, 0.1, pm, [0.93, 0, 0], { p: big, r: 0.005 }); K.box(1.7, 0.6, 0.02, K.m.matte('#2a2d33'), [0.1, 0, -0.55], { p: big }); [-0.82].forEach(function (x) { K.cyl(0.09, 0.09, 0.08, K.m.iron(), [x, 0, 0.09], { p: big, rx: PI / 2 }); K.box(0.12, 0.02, 0.02, K.m.black(), [x, 0, 0.135], { p: big }); });
      var bt = new T.PlaneGeometry(1.5, 0.2, 30, 1), bt0 = bt.attributes.position.array.slice(), tm = K.mesh(bt, new T.MeshStandardMaterial({ color: '#ffd68a', roughness: 0.25, metalness: 0.5, side: T.DoubleSide }), [0.06, 0, 0.09], { p: big });
      K.particles(70, '#2f9be8', 0.09, function (i, v, S) { if (S.amp < 0.03 || !big.visible) return false; var u = H.frac(S.t * 1.3 + i / 70); v.set(-0.35 + rnd(i) * 1.1, (rnd(i + 5) - 0.5) * 0.2, 0.75 - u * 1.3); }, { p: big, tex: 'spark' });
      /* hands */
      var rh = keyHand(K, kb, 0.05, 0.42, { p: kg, x: 0.2, wz: 9, wy: 3.4, arm: 0.1 });
      var lh = hand(K, [[0.3, 0.42, 0.12], [0.3, 0.27, 0.16], [0.3, 0.12, 0.16], [0.3, -0.03, 0.12]], [0.52, 0.2, 0.36], [0.62, -0.28, 0.72], { p: bg, r: 0.05, up: [1, 0, 0], lift: 0.12 }), lp = lh.map(function (f) { return K.press(f, { axis: 'x', d: -0.05 }); }), ln = 0;
      var w = 0.8, dir = 1, cur = 20, sh = 0;
      K.onHit(function (pad) { cur = H.clamp(pad.m - 53, 0, 40); rh.to(pad.m); if (ln++ % 2 === 0) lp[(ln / 2 | 0) % 4].press(0.4); });
      K.on(function () {
        w += dir * S.dt * 0.34 * S.amp; if (w > 1.12) { w = 1.12; dir = -1; } if (w < 0.6) { w = 0.6; dir = 1; }
        setB(w); bg.position.x = bx(1, 0, w) + 0.27; bg.rotation.z = -Math.atan(0.16 * w / Hh);
        corners.list.forEach(function (c, i) { c.p[0] = bx(c.u, c.p[1], w); corners.put(i); });
        var a = S.amp * Math.sin(S.vib); tg.list.forEach(function (c, i) { tg.put(i, i === cur ? [0, 0, a * 0.05] : null); });
        hot.position.set(0.0, 1.2 - cur * 0.06, 0.27); hot.visible = S.xray && S.amp > 0.05; hot.scale.setScalar(0.5 + S.amp * 0.6);
        big.visible = S.xray && S.step === 1;
        if (big.visible) { var p = bt.attributes.position.array; for (var i = 0; i < p.length; i += 3) { var u = (bt0[i] + 0.75) / 1.5; p[i] = -0.75 + u * 1.5 * (0.93 + (S.adj - 1) * 0.2); p[i + 2] = u * u * (0.1 + a * 0.38); } bt.attributes.position.needsUpdate = true; bt.computeVertexNormals(); }
      });
      K.sound([-0.72, 0, 0.6], { p: all, move: [-0.1, 0.1, 1.2], r0: 0.3, r1: 1.4 });
      tag(K, '风箱|Bellows', all, [0.05, 1.42, 0.3], { from: 0 }); tag(K, '琴键|Keys', all, [-1.5, -0.9, 0.4], { to: 1 }); tag(K, '低音按钮|Bass buttons', bg, [0.32, -0.5, 0.1], { to: 0 });
      tag(K, '镂空面板|Grille', tr, [0, 0.6, 0.55], { from: 3 }); tag(K, '钢簧片|Steel reeds', rb, [0.1, 0.9, 0.3], { from: 2, to: 2, xray: true }); tag(K, '簧舌|Reed tongue', big, [0.75, 0.2, 0.15], { from: 1, to: 1, xray: true }); tag(K, '固定的一端|Fixed end', big, [-0.8, 0.25, 0.15], { from: 1, to: 1, xray: true });
    }
  });

  /* ================= CELESTA ================= */
  H.item({
    id: 'celesta', fam: 'keys', region: 'eu', e: '✨', n: '钢片琴|Celesta',
    what: '看起来像小小的立式钢琴，里面没有琴弦，而是一排钢片。声音像小铃铛，又轻又梦幻。|It looks like a small upright piano, but inside are steel bars instead of strings. The sound is like tiny bells, gentle and dreamy.',
    how: '按下琴键，一个毡头小槌就从上面或侧面敲一块钢片，钢片就像小铃铛一样振动。每块钢片下面都有一个木头共鸣盒，盒里的空气正好和它同音，把声音变得又圆又暖。放开琴键，制音毡落下，声音就停。|A key makes a small felt hammer strike a steel bar, which rings much like a glockenspiel. Under every bar is a wooden resonator box whose air is tuned to the same note, and this makes the tone round and warm. Let go of the key and a felt damper stops the sound.',
    nums: [['实际音域|Sounding range', 'C4–C8（四个八度）|C4–C8 (4 octaves)'], ['琴键|Keys', '常见 49–61 个|usually 49–61'], ['发声体|What vibrates', '钢片|steel bars'], ['记谱|Notation', '写得比实际低八度|written an octave below the sound']],
    when: '1886年|1886', year: 1886, place: ['巴黎, 法国|Paris, France', 48.86, 2.35],
    hist: '1886年，巴黎的风琴匠人奥古斯特·米斯特尔做出了钢片琴，名字来自法语“天上的”。几年后柴可夫斯基在巴黎听到它，非常喜欢，悄悄请人买来，写进芭蕾舞剧《胡桃夹子》，1892年首演后大家都记住了这个声音。|In 1886 the Paris organ builder Auguste Mustel made the celesta; its name comes from the French for "heavenly". A few years later Tchaikovsky heard it in Paris, loved it and quietly had one bought for his ballet The Nutcracker. After the 1892 premiere everyone knew the sound.',
    famous: ['《糖梅仙子舞曲》（柴可夫斯基）|Dance of the Sugar Plum Fairy (Tchaikovsky)', '《行星组曲·海王星》（霍尔斯特）|Neptune, from The Planets (Gustav Holst)', '《为弦乐、打击乐与钢片琴而作的音乐》（巴托克）|Music for Strings, Percussion and Celesta (Béla Bartók)'],
    facts: ['柴可夫斯基怕别的作曲家抢先用它，请朋友保密。|Tchaikovsky asked his friend to keep it secret, worried another composer would use it first.', '电影和动画里出现魔法、星光或雪花时，常常能听到它。|Films and cartoons often use it for magic, starlight or snowflakes.'],
    care: '放在平稳干燥的地方，避免钢片生锈。搬动要小心，里面的木共鸣盒怕撞。请专业技师调整琴槌。|Keep it level and dry so the steel does not rust. Move it gently, since the wooden resonators inside dislike knocks, and leave the hammers to a technician.',
    quiz: [
      ['钢片琴里面振动的是什么？|What vibrates inside a celesta?', ['琴弦|Strings', '钢片|Steel bars', '簧片|Reeds'], 1, '毡槌敲在钢片上。|Felt hammers strike steel bars.'],
      ['钢片下面的木盒子有什么用？|What do the wooden boxes under the bars do?', ['让声音更圆更响|Make the tone rounder and louder', '装备用零件|Hold spare parts', '让琴更重|Make it heavier'], 0, '盒里的空气和钢片同音，一起共鸣。|Their air resonates at the same note as the bar.'],
      ['哪部芭蕾舞剧让它出名？|Which ballet made it famous?', ['《天鹅湖》|Swan Lake', '《睡美人》|The Sleeping Beauty', '《胡桃夹子》|The Nutcracker'], 2, '糖梅仙子跳舞时就是它在响。|It plays for the Sugar Plum Fairy.']
    ],
    wiki: ['Celesta', '鋼片琴'], media: 'celesta instrument',
    voice: { type: 'modal', p: [[1, 1, 1.5], [2.76, 0.16, 0.5], [5.4, 0.08, 0.2], [2, 0.06, 0.8]], strike: [0.12, 1800, 0.006, 1], attack: 0.0015, level: 0.18, len: 2 },
    range: [60, 108], key: 0, maxPads: 15, padFrom: 72, base: 79,
    adj: { kind: 'bar', n: '钢片长度|Bar length' },
    tune: { n: '《小星星》（法国传统曲调）|Twinkle, Twinkle, Little Star (traditional French tune)', bpm: 104, seq: 'C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2 G5 G5 F5 F5 E5 E5 D5:2 G5 G5 F5 F5 E5 E5 D5:2 C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2' },
    chain: ['手指按键|Key', '毡槌敲钢片|Hammer & bar', '木共鸣盒|Wooden resonators', '声音传出|Sound', '钢片长短|Bar length'],
    view: { cam: [1.9, 2.9, 6.1], at: [0, 1.45, 0] },
    steps: [
      { c: '手指按琴键，和弹钢琴一样。|Fingers press the keys, just as on a piano.', chain: 0 },
      { c: '打开看看：毡头小槌敲在一块钢片上，钢片轻轻颤动，像小铃铛。|Look inside: a felt hammer strikes a steel bar, which trembles lightly like a little bell.', chain: 1, xray: true, cam: [0.75, 3.35, 1.75], at: [0.12, 1.98, -0.25] },
      { c: '每块钢片下面有一个木盒子，里面的空气（蓝点）和钢片同音，一起共鸣。低音的盒子又高又大。|Under each bar is a wooden box. Its air (blue dots) is tuned to the bar and resonates with it. Low notes have the tallest boxes.', chain: 2, xray: true, cam: [1.4, 2.5, 5.4], at: [0, 1.6, 0] },
      { c: '声音从琴身的布面开口传出来，又轻又远。|The sound drifts out softly through the cloth-covered openings of the case.', chain: 3 },
      { c: '钢片越短，音越高。右边的琴键敲的就是最短的钢片，点点看！|The shorter the bar, the higher the note. Keys on the right strike the shortest ones. Try them!', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, ma = W.mahogany(), rw = W.rosewood(), br = W.brass();
      K.stage({ paint: '#e3e4ea', floor: '#9a6c46', kind: 'rug', rug: '#31476f', trim: '#e6cf98' });
      var g = K.group([0, 0, -0.1]); g.rotation.y = -0.4;
      /* case: sides with a curved cheek, back, top, lower panel, all thin so the X-ray is clean */
      var side = K.smooth([[-0.55, 0.1], [0.28, 0.1], [0.3, 0.5], [0.33, 1.0], [0.62, 1.12], [0.72, 1.28], [0.66, 1.42], [0.36, 1.52], [0.22, 1.9], [0.16, 2.45], [-0.55, 2.45]], 90);
      [-1.38, 1.38].forEach(function (x) { K.body(side, 0.1, ma, ma, [x, 0, 0], { p: g, ry: -PI / 2, uv: 0.5, shell: true }); K.box(0.16, 0.14, 1.02, rw, [x, 0.07, -0.08], { p: g }); K.box(0.13, 0.12, 0.34, rw, [x, 0.13, 0.5], { p: g }); K.lathe([[0.05, 0], [0.075, 0.1], [0.05, 0.22], [0.045, 0.6], [0.08, 0.82], [0.06, 0.9]].map(function (q) { return [q[0], q[1]]; }), rw, [x * 0.97, 0.18, 0.56], { p: g, seg: 24 }); });
      K.box(2.92, 0.09, 0.92, ma, [0, 2.49, -0.17], { p: g, shell: true }); K.box(2.99, 0.05, 0.98, rw, [0, 2.44, -0.17], { p: g, shell: true });
      K.box(2.7, 2.3, 0.05, ma, [0, 1.28, -0.52], { p: g, shell: true });
      K.box(2.68, 0.14, 0.72, ma, [0, 1.12, 0.34], { p: g, shell: true });
      /* front: two cloth openings with turned frame, lower panel with moulding */
      var up = K.group([0, 1.95, 0.2], { p: g }); up.rotation.x = -0.09;
      var cloth = paint(256, 256, function (c, w, h) { c.fillStyle = '#7b2334'; c.fillRect(0, 0, w, h); for (var i = 0; i < 64; i++) for (var j = 0; j < 64; j++) if ((i + j) % 2) { c.fillStyle = 'rgba(230,180,110,.35)'; c.fillRect(i * 4, j * 4, 3, 3); } }, { roughness: 0.95, clearcoat: 0 });
      [-0.68, 0.68].forEach(function (x) { K.box(1.16, 0.62, 0.02, cloth, [x, 0.08, 0.01], { p: up, shell: true }); for (var i = 0; i < 7; i++) K.rod([x - 0.5 + i * 0.167, -0.24, 0.035], [x - 0.5 + i * 0.167, 0.4, 0.035], 0.014, rw, { p: up, shell: true }); });
      [[2.68, 0.1, 0, 0.44], [2.68, 0.16, 0, -0.32]].forEach(function (b) { K.box(b[0], b[1], 0.07, ma, [b[2], b[3], 0.02], { p: up, shell: true }); }); [-1.31, 0, 1.31].forEach(function (x) { K.box(0.14, 0.72, 0.07, ma, [x, 0.08, 0.02], { p: up, shell: true }); });
      K.box(1.0, 0.05, 0.14, rw, [0, -0.24, 0.1], { p: up, shell: true });
      K.box(2.66, 0.9, 0.05, ma, [0, 0.6, 0.22], { p: g, shell: true }); [-0.86, 0, 0.86].forEach(function (x) { K.box(0.72, 0.64, 0.03, rw, [x, 0.6, 0.25], { p: g, shell: true }); K.box(0.6, 0.52, 0.03, ma, [x, 0.6, 0.265], { p: g, shell: true }); });
      K.box(2.8, 0.12, 0.8, rw, [0, 0.13, -0.12], { p: g, shell: true });
      /* pedal */
      K.box(0.16, 0.03, 0.36, br, [0, 0.12, 0.42], { p: g, r: 0.012 });
      /* keys */
      var kb = keys(K, [0, 1.28, 0.68], 60, 108, { w: 0.088, len: 0.42, p: g, flat: 0.7 });
      [-1.31, 1.31].forEach(function (x) { K.box(0.06, 0.12, 0.46, rw, [x, 1.25, 0.47], { p: g }); }); K.box(2.66, 0.1, 0.04, rw, [0, 1.2, 0.72], { p: g });
      /* inside: steel bars on felt, resonator boxes below, hammers above */
      var ins = K.group([0, 0, -0.18], { p: g }), bars = [], boxes = [], hl = [], sh = [], n = 49, by = 2.02;
      for (var i = 0; i < n; i++) { var u = i / 48, x = -1.24 + u * 2.48, L = 0.56 - u * 0.36, h = 0.85 - u * 0.62; bars.push({ p: [x, by, 0], s: [0.034, 0.02, L] }); boxes.push({ p: [x, by - 0.06 - h / 2, 0], s: [0.045, h, L * 0.86] }); hl.push({ p: [x, by + 0.16, -L * 0.2] }); sh.push(between([x, by + 0.19, -L * 0.2], [x, by + 0.16, -0.34], 0.007)); }
      var one = new T.BoxGeometry(1, 1, 1), bm = many(K, one, W.silver({ roughness: 0.25 }), bars, ins); many(K, one, W.spruce({ transparent: true, opacity: 0.55, depthWrite: false }), boxes, ins);
      var hm = many(K, new T.SphereGeometry(0.026, 10, 8), W.felt('#d04a38'), hl, ins), hs = many(K, new T.CylinderGeometry(1, 1, 1, 6), W.maple(), sh, ins);
      K.box(2.56, 0.03, 0.03, W.felt('#b8322c'), [0, by - 0.03, 0.12], { p: ins }); K.box(2.56, 0.03, 0.03, W.felt('#b8322c'), [0, by - 0.03, -0.12], { p: ins }); K.onlyXray(ins);
      var glowM = K.m.glow('#ffb347', 0.9), gb = K.mesh(one, glowM, [0, by, 0], { p: ins });
      var air = K.particles(60, '#1c8fe0', 0.075, function (i, v, S) { if (S.amp < 0.03) return false; var b = boxes[cur]; var uu = (i + 0.5) / 60, q = uu + 0.05 * S.amp * Math.sin(PI * uu) * Math.sin(S.vib); v.set(b.p[0] + (rnd(i) - 0.5) * 0.05, b.p[1] + (0.5 - q) * b.s[1], b.p[2] + (rnd(i + 9) - 0.5) * b.s[2]); }, { p: ins, tex: 'spark', o: 1 }); air.material.depthTest = false; air.renderOrder = 7;
      var rh = keyHand(K, kb, 1.32, 0.76, { p: g, x: 0.2, wz: 9 }), cur = 19;
      K.onHit(function (pad) { hm.put(cur); hs.put(cur); bm.put(cur); cur = H.clamp(pad.m - 60, 0, 48); rh.to(pad.m); });
      K.on(function () {
        var k = kick(S.hitT, 0.35); hm.put(cur, [0, -k * 0.11, 0]); hs.put(cur, [0, -k * 0.05, 0]);
        var b = bars[cur], f = 1 + (S.adj - 1) * 0.6; gb.scale.set(0.04, 0.026, b.s[2] * f * 1.02); gb.position.set(b.p[0], by + S.amp * 0.022 * Math.sin(S.vib), 0); glowM.emissiveIntensity = 0.25 + S.amp;
      });
      [-0.68, 0.68].forEach(function (x) { K.sound([x, 2.0, 0.3], { p: g, move: [0, 0.25, 1.2], r0: 0.2, r1: 0.95, n: 3 }); });
      tag(K, '琴键|Keys', g, [-0.95, 1.3, 0.7], { to: 1 }); tag(K, '钢片|Steel bars', ins, [-1.0, by + 0.02, 0.25], { from: 1, to: 2, xray: true }); tag(K, '毡槌|Felt hammers', ins, [0.9, by + 0.2, 0.05], { from: 1, to: 1, xray: true });
      tag(K, '木共鸣盒|Wooden resonators', ins, [-0.6, by - 0.6, 0.2], { from: 2, to: 2, xray: true }); tag(K, '延音踏板|Sustain pedal', g, [0, 0.12, 0.6], { from: 4 }); tag(K, '布面开口|Cloth openings', g, [0.7, 2.1, 0.3], { from: 3, to: 3 });
    }
  });

  /* ================= MELODICA ================= */
  H.item({
    id: 'melodica', fam: 'keys', region: 'eu', e: '🎹', n: '口风琴|Melodica',
    what: '要用嘴吹的小键盘：一边吹气，一边按琴键。又轻又便宜，很多小学生的第一件键盘乐器就是它。|A little keyboard you blow into: blow and press keys at the same time. Light and inexpensive, it is the first keyboard for many schoolchildren.',
    how: '吹进来的空气先装满琴身里的气室。按下一个琴键，它后面的小气门就打开，空气从一片铜簧片旁边冲出去，簧片颤动发声。每个键有自己的簧片，短的音高，长的音低。吹得越用力越响，还可以用舌头“嘟嘟”地把音断开。|Your breath fills an air chamber inside. Pressing a key opens a small valve, and air rushes out past a brass reed, which flutters and sounds. Every key has its own reed: short ones are high, long ones low. Blow harder for more volume, and use your tongue ("too-too") to separate the notes.',
    nums: [['琴键|Keys', '常见 32 或 37 个|usually 32 or 37'], ['音域（32 键）|Range (32 keys)', 'F3–C6'], ['发声体|What vibrates', '铜簧片|brass reeds'], ['重量|Weight', '不到 1 kg|under 1 kg']],
    when: '现代的样子出现于1950年代|modern form from the 1950s', year: 1958, place: ['特罗辛根, 德国|Trossingen, Germany', 48.07, 8.64],
    hist: '十九世纪就有人做过吹奏的小键盘琴，但没有流行。二十世纪五十年代，德国做口琴的工厂推出了现代口风琴。后来亚洲许多学校把它用在音乐课上，牙买加的雷鬼音乐家也让它登上了唱片。|People made small blown keyboards as early as the 19th century, but they did not catch on. In the 1950s a German harmonica factory launched the modern melodica. Many schools in Asia then adopted it for music class, and reggae musicians in Jamaica put it on records.',
    famous: ['《King Tubby Meets Rockers Uptown》（奥古斯都·帕布罗）|King Tubby Meets Rockers Uptown (Augustus Pablo)', '《Melodica》（史蒂夫·赖希，1966）|Melodica (Steve Reich, 1966)', '学校口风琴合奏|School melodica bands'],
    facts: ['它是口琴、手风琴和笙的亲戚，大家都用“自由簧片”。|It is a cousin of the harmonica, the accordion and the sheng: all use free reeds.', '有了长长的软吹管，就可以把琴平放在桌上，看着琴键弹。|With the long flexible tube you can lay it on a table and watch the keys as you play.'],
    care: '吹完按住放水钮，用力吹一口气，把口水吹出来。吹嘴要洗净晾干，不要和别人共用。不要把琴身泡进水里。|After playing, hold the drain button and blow hard to clear the moisture. Wash and dry the mouthpiece and do not share it. Never put the body in water.',
    quiz: [
      ['只按琴键、不吹气，口风琴会响吗？|Will a melodica sound if you press keys but do not blow?', ['会，更响|Yes, even louder', '不会|No', '只有黑键会|Only the black keys'], 1, '没有气流，簧片就不动。|With no air flowing, the reeds stay still.'],
      ['口风琴里是什么在振动？|What vibrates inside?', ['铜簧片|Brass reeds', '琴弦|Strings', '鼓皮|Skin'], 0, '每个音都有自己的簧片。|Each note has its own reed.'],
      ['为什么吹完要放水？|Why must you drain it after playing?', ['让它变重|To make it heavier', '给它洗澡|To give it a bath', '吹进去的水汽会积在里面|Moisture from your breath collects inside'], 2, '水汽会让簧片生锈、不准。|Moisture can corrode the reeds and upset the pitch.']
    ],
    wiki: ['Melodica', '口風琴'], media: 'melodica playing',
    voice: { type: 'sustain', h: [1, 0.62, 0.7, 0.42, 0.4, 0.26, 0.22, 0.16, 0.13, 0.1, 0.08, 0.06, 0.05], formants: [[1500, 2.2, 1.1], [3000, 3, 0.5]], roll: 6000, attack: 0.05, release: 0.08, noise: 0.022, noiseF: 3600, vib: [5, 7, 0.35], trem: [5, 0.08], chiff: 0.04 },
    range: [53, 84], key: 0, maxPads: 15, padFrom: 60, base: 67,
    adj: { kind: 'length', n: '簧片长度|Reed length', law: '簧片越长越低|a longer reed is lower' },
    tune: { n: '《玛丽有只小羊羔》（传统儿歌）|Mary Had a Little Lamb (traditional)', bpm: 108, seq: 'E5 D5 C5 D5 E5 E5 E5:2 D5 D5 D5:2 E5 G5 G5:2 E5 D5 C5 D5 E5 E5 E5 E5 D5 D5 E5 D5 C5:3' },
    chain: ['吹气按键|Blow & press', '簧片颤动|Reed flutters', '气室|Air chamber', '声音传出|Sound', '音高|Pitch'],
    view: { cam: [0.9, 3.9, 5.2], at: [0.02, 0.95, 0.2] },
    steps: [
      { c: '嘴巴吹气，手指按键，两样要同时做。空气沿着软管跑进琴里。|Blow and press at the same time. The air runs down the flexible tube into the instrument.', chain: 0 },
      { c: '按下的键打开它的气门，空气冲过一片小铜簧片，簧片就颤动。|The key opens its valve; air rushes past a small brass reed, and the reed flutters.', chain: 1, xray: true, cam: [0.45, 1.95, 2.0], at: [0.25, 0.35, 0.15] },
      { c: '琴身里是一个长长的气室。空气（蓝点）装满它，但只从打开的那个气门跑出去。|Inside is one long air chamber. Air (blue dots) fills it but escapes only through the open valve.', chain: 2, xray: true, cam: [0.7, 3.5, 5.0], at: [0.02, 0.95, 0.2] },
      { c: '声音从琴身后面的小缝传出来。|The sound comes out through small slots at the back of the body.', chain: 3 },
      { c: '左边的簧片长、音低，右边的簧片短、音高。点琴键吹一首歌！|Reeds on the left are long and low, those on the right short and high. Tap the keys and play a tune!', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, blue = K.m.gloss('#1f78c8'), dk = K.m.plastic('#134f87'), wh = K.m.white();
      K.stage({ paint: '#eee6d6', floor: '#c79a63', kind: 'wood' });
      var g = K.group([0.12, 0.0, 0.35]); g.rotation.y = 0.2;
      /* body: rounded plastic shell with a raised back rail */
      var o = K.smooth([[-1.72, -0.36], [-1.76, 0], [-1.66, 0.36], [0, 0.38], [1.62, 0.36], [1.7, 0], [1.66, -0.36], [0, -0.37]], 80);
      function slab(y, h, m, s, sh) { var q = o.map(function (p) { return [p[0] * s, p[1] * s]; }); return K.body(q, h, m, m, [0, y, 0], { p: g, rx: -PI / 2, bevel: 0.05, shell: sh }); }
      slab(0.2, 0.32, blue, 1, true); slab(0.045, 0.06, dk, 0.97);
      K.box(3.16, 0.15, 0.13, blue, [0, 0.42, -0.27], { p: g, r: 0.05, shell: true });
      for (var i = 0; i < 22; i++) K.box(0.09, 0.02, 0.075, K.m.black(), [-1.42 + i * 0.135, 0.493, -0.27], { p: g, r: 0.008 });
      [-1.55, 1.55].forEach(function (x) { K.box(0.15, 0.13, 0.55, blue, [x, 0.4, 0.05], { p: g, r: 0.045, shell: true }); });
      var kb = keys(K, [0, 0.47, 0.33], 53, 84, { w: 0.153, len: 0.52, p: g, flat: 0.8 }); K.shell(kb.g);
      /* drain button at the right end; strap at the back */
      K.cyl(0.055, 0.055, 0.1, wh, [1.72, 0.25, 0], { p: g, rz: PI / 2 });
      K.cyl(0.1, 0.12, 0.14, dk, [-1.78, 0.25, 0], { p: g, rz: PI / 2 });
      /* the ribbed blow tube, up to the player's mouth */
      var pts = [[-1.84, 0.25, 0], [-2.05, 0.28, 0.02], [-2.15, 0.6, 0.05], [-1.95, 1.05, 0.0], [-1.55, 1.35, -0.1], [-1.25, 1.7, -0.15], [-1.0, 2.05, -0.15]].map(function (p) { return [p[0] * 0.93, p[1], p[2]]; }), tm = K.m.plastic('#e9f1f7', { transparent: true, opacity: 0.8 });
      var tb = K.tube(pts, 0.066, tm, { p: g, seg: 90, sides: 14 }), rl = [], z = new T.Vector3(0, 0, 1);
      for (i = 2; i < 58; i++) { var u = i / 60, c = tb.curve.getPointAt(u), t = tb.curve.getTangentAt(u); rl.push({ p: c.toArray(), q: new T.Quaternion().setFromUnitVectors(z, t) }); }
      many(K, new T.TorusGeometry(0.069, 0.012, 6, 18), K.m.plastic('#cfdde8'), rl, g);
      var e = pts[6], mp = K.group([e[0], e[1], e[2]], { p: g }); mp.rotation.z = -0.62; K.lathe([[0.075, -0.04], [0.085, 0.06], [0.06, 0.16], [0.045, 0.3]], wh, null, { p: mp }); 
      K.lips([e[0] + 0.24, e[1] + 0.35, e[2]], [e[0] + 0.05, e[1] + 0.06, e[2]], { p: g, s: 1.5 });
      /* X-ray: brass plate with 32 reeds, valve pads, air */
      var ins = K.group([0, 0, 0], { p: g }), tl = [], sl = [], vl = [], n = 32; K.box(3.0, 0.02, 0.34, K.m.metal('#c9b27a'), [0, 0.2, -0.05], { p: ins, r: 0 });
      for (i = 0; i < n; i++) { var x = kb.xOf(53 + i), L = 0.3 - i * 0.0058; sl.push({ p: [x, 0.212, -0.05], s: [0.05, 0.006, L + 0.02] }); tl.push({ p: [x, 0.222, -0.05], s: [0.032, 0.008, L] }); vl.push({ p: [x, 0.27, -0.27], s: [0.055, 0.03, 0.09] }); }
      var one = new T.BoxGeometry(1, 1, 1); many(K, one, K.m.black(), sl, ins); var tg = many(K, one, W.brass(), tl, ins), vv = many(K, one, W.felt('#c8372c'), vl, ins); K.onlyXray(ins);
      var gm = K.m.glow('#ff9d2e', 1), hot = K.mesh(one, gm, [0, 0, 0], { p: ins }), cur = 14;
      var ap = pts.slice().reverse().concat([[-1.5, 0.15, 0], [0, 0.13, 0], [1.4, 0.15, 0]]); K.air(ap.slice(0, 8), 0.05, { p: g, waves: 2, n: 120 }); K.air([[-1.5, 0.13, 0.05], [1.45, 0.13, 0.05]], 0.14, { p: g, waves: 2, n: 200, size: 0.07 });
      var jet = K.particles(26, '#1c8fe0', 0.08, function (i, v, S) { if (S.amp < 0.04) return false; var u = H.frac(S.t * 2 + i / 26), x = tl[cur].p[0]; v.set(x + (rnd(i) - 0.5) * 0.04, 0.12 + u * 0.55, -0.05 - u * 0.35); }, { p: ins, tex: 'spark', o: 1 }); jet.material.depthTest = false; jet.renderOrder = 7;
      var rh = keyHand(K, kb, 0.5, 0.4, { p: g, x: 0.2, wz: 8, wy: 2.6 });
      K.onHit(function (pad) { tg.put(cur); vv.put(cur); cur = H.clamp(pad.m - 53, 0, 31); rh.to(pad.m); });
      K.on(function () { rh.g.visible = !(S.xray && S.step === 1); var b = tl[cur], a = S.amp * Math.sin(S.vib); tg.put(cur, [0, -0.2, 0]); vv.put(cur, [0, S.hitT < 0.4 ? 0.05 : 0, 0]); hot.scale.set(0.036, 0.012, b.s[2] * (1 + (S.adj - 1) * 0.5)); hot.position.set(b.p[0], 0.235 + a * 0.02, -0.05); hot.rotation.x = a * 0.22; gm.emissiveIntensity = 0.2 + S.amp; });
      K.sound([0, 0.5, -0.35], { p: g, axis: 'y', move: [0, 1.3, -0.5], r0: 0.3, r1: 1.2 });
      tag(K, '吹管|Blow tube', g, [-1.95, 0.8, 0.05], { to: 2 }); tag(K, '琴键|Keys', g, [1.1, 0.5, 0.35]); tag(K, '放水钮|Drain button', g, [1.75, 0.3, 0], { from: 4 });
      tag(K, '铜簧片|Brass reeds', ins, [0.9, 0.24, 0.05], { from: 1, to: 2, xray: true }); tag(K, '气门|Valve', ins, [-0.3, 0.3, -0.3], { from: 1, to: 1, xray: true }); tag(K, '出声缝|Sound slots', g, [-0.8, 0.5, -0.28], { from: 3, to: 3 });
    }
  });

  /* ================= SYNTHESIZER ================= */
  H.item({
    id: 'synthesizer', fam: 'elec', region: 'na', e: '🎛️', n: '合成器|Synthesizer',
    what: '用电路“造”声音的键盘。转动旋钮，同一个琴键可以像小提琴、像鼓，也可以像从来没听过的声音。|A keyboard that builds sound out of electricity. Turn the knobs and the same key can sound like a violin, a drum or something nobody has heard before.',
    how: '琴身里没有弦也没有簧片。振荡器让电流飞快地一高一低，这就是原始的“声波”；滤波器像筛子，筛掉一部分泛音，让声音变暗或变亮；放大器决定声音怎样开始、怎样结束。最后，电流推动喇叭的纸盆前后动，我们才听见声音。|There are no strings or reeds. An oscillator makes an electric current rise and fall very quickly: that is the raw wave. A filter works like a sieve, removing some overtones to make it darker or brighter. An amplifier shapes how the note starts and ends. Finally the current pushes a loudspeaker cone in and out, and only then do we hear it.',
    nums: [['这里的键盘|Keyboard here', '37 键，C3–C6|37 keys, C3–C6'], ['可发的音|Notes possible', '几乎整个听觉范围|almost the whole range of hearing'], ['常见波形|Common waves', '锯齿波、方波、三角波、正弦波|saw, square, triangle, sine'], ['需要|Needs', '电和喇叭|electricity and a speaker']],
    when: '约1964年|about 1964', year: 1964, place: ['特鲁曼斯堡, 纽约州, 美国|Trumansburg, New York, USA', 42.54, -76.67],
    hist: '早期的电子乐器大得像一面墙。二十世纪六十年代，美国的工程师用晶体管做出了用键盘和旋钮控制的合成器；1970年前后，它缩小到可以搬上舞台。八十年代出现数码合成器，今天连手机里都能装一台。|Early electronic instruments could fill a wall. In the 1960s American engineers used transistors to build synthesizers played with keys and knobs, and around 1970 they became small enough for the stage. Digital synthesizers arrived in the 1980s, and today one fits inside a phone.',
    famous: ['《接通巴赫》专辑（温蒂·卡洛斯，1968）|Switched-On Bach, album (Wendy Carlos, 1968)', '《氧气》专辑（让-米歇尔·雅尔，1976）|Oxygène, album (Jean-Michel Jarre, 1976)', '电影、游戏和流行歌曲的配乐|Film, game and pop soundtracks'],
    facts: ['早期的合成器一次只能发一个音，按两个键也只响一个。|Early synthesizers could play only one note at a time, even if you pressed two keys.', '很多电影里的飞船声、机器人声，都是用合成器做的。|Many spaceship and robot sounds in films were made on synthesizers.'],
    care: '不要让水和灰尘进去，不用时盖上布。用干软布擦，先关掉电源再拔线。|Keep out water and dust, and cover it when not in use. Wipe with a dry soft cloth, and switch off before unplugging.',
    quiz: [
      ['合成器里，声音的“原料”从哪里来？|Where does a synthesizer\'s raw sound come from?', ['振荡器电路|An oscillator circuit', '小琴弦|Small strings', '风箱|Bellows'], 0, '电流飞快地一高一低。|The current rises and falls very quickly.'],
      ['滤波器做什么？|What does the filter do?', ['把琴键擦干净|Cleans the keys', '让电变凉|Cools the electricity', '筛掉一部分泛音，改变音色|Removes some overtones to change the tone'], 2, '关小就暗，开大就亮。|Closed is dark, open is bright.'],
      ['最后是什么把电变成声音？|What finally turns electricity into sound?', ['旋钮|The knobs', '喇叭|The loudspeaker', '琴键|The keys'], 1, '纸盆推动空气。|Its cone pushes the air.']
    ],
    wiki: ['Synthesizer', '合成器'], media: 'analog synthesizer',
    voice: { type: 'synth', wave: 'saw', cut: 1500, res: 2.4, env: 2.6, fdecay: 0.35, attack: 0.008, release: 0.22, detune: 7, sub: 0.35, level: 0.2 },
    range: [48, 84], key: 0, maxPads: 15, padFrom: 48, base: 60,
    adj: { kind: 'filter' },
    tune: { n: '《G小调小赋格》主题（巴赫）|Little Fugue in G minor, theme (J. S. Bach)', bpm: 84, seq: 'G4 D5 Bb4:1.5 A4:.5 G4:.5 Bb4:.5 A4:.5 G4:.5 F#4:.5 A4:.5 D4 G4:.5 D4:.5 A4:.5 D4:.5 Bb4:.5 A4:.25 G4:.25 A4:.5 D4:.5 G4:2' },
    chain: ['按键|Key', '振荡器造波|Oscillator', '滤波与放大|Filter & amplifier', '喇叭发声|Loudspeaker', '改变音色|Shape the tone'],
    view: { cam: [0.9, 4.1, 5.3], at: [0, 0.98, 0.0] },
    steps: [
      { c: '手指按下琴键，告诉电路：“我要这个音高。”|A finger presses a key and tells the circuit, "I want this pitch."', chain: 0 },
      { c: '振荡器让电流一高一低地跳，屏幕上的锯齿形就是它画出的波。音越高，波就越密。|The oscillator makes the current jump up and down. The saw-tooth on the screen is its wave: higher notes are packed closer together.', chain: 1, cam: [0.1, 3.0, 2.7], at: [-0.1, 0.9, -0.35] },
      { c: '打开看：信号（黄点）从振荡器走到滤波器，再到放大器，最后沿着电线去喇叭。|Look inside: the signal (yellow dots) runs from the oscillator to the filter, to the amplifier, then along the cable to the loudspeaker.', chain: 2, xray: true, cam: [0.7, 3.9, 4.9], at: [0, 0.98, -0.1] },
      { c: '喇叭的线圈被磁铁推来推去，纸盆跟着前后动，把电变成空气里的声音。|The magnet pushes the speaker\'s coil back and forth. The cone moves with it and turns electricity into sound in the air.', chain: 3, cam: [1.9, 2.9, 4.3], at: [0.55, 1.5, -0.8] },
      { c: '拉动“滤波器”滑块：往左声音变暗、波形变圆，往右变亮、变尖。|Move the filter slider: left makes it dark and the wave round, right makes it bright and sharp.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, dark = K.m.plastic('#272a31'), wal = W.teak();
      K.stage({ paint: '#dfe3ea', floor: '#8a6547', kind: 'wood', wall: -2.4 });
      var g = K.group([0, 0, 0.35]); g.rotation.y = -0.16;
      K.box(3.16, 0.24, 1.3, dark, [0, 0.2, 0.05], { p: g, shell: true, r: 0.04 }); [-1.4, 1.4].forEach(function (x) { K.cyl(0.07, 0.08, 0.08, K.m.rubber(), [x, 0.04, 0.5], { p: g }); K.cyl(0.07, 0.08, 0.08, K.m.rubber(), [x, 0.04, -0.4], { p: g }); });
      [-1.63, 1.63].forEach(function (x) { K.body(K.smooth([[-0.7, 0.03], [0.7, 0.03], [0.72, 0.3], [0.62, 0.42], [0.1, 0.46], [-0.02, 0.56], [-0.52, 1.0], [-0.66, 0.98], [-0.72, 0.6]], 80), 0.1, wal, wal, [x, 0, 0.05], { p: g, ry: PI / 2, uv: 0.6 }).scale.x = -1; });
      var kb = keys(K, [0.16, 0.42, 0.68], 48, 84, { w: 0.126, len: 0.56, p: g, flat: 0.8 });
      /* two wheels at the left of the keys */
      K.box(0.27, 0.06, 0.56, K.m.black(), [-1.41, 0.38, 0.41], { p: g }); [-1.47, -1.35].forEach(function (x) { K.cyl(0.13, 0.13, 0.05, K.m.rubber('#5a606b'), [x, 0.36, 0.42], { p: g, rz: PI / 2 }); });
      /* sloping control panel: local +y points out of the panel */
      var pn = K.group([0, 0.69, -0.2], { p: g }); pn.rotation.x = 0.82;
      K.box(3.16, 0.08, 0.74, dark, [0, -0.04, 0], { p: pn, shell: true, r: 0.02 }); K.box(3.16, 0.5, 0.05, dark, [0, 0.62, -0.5], { p: g, shell: true });
      K.box(3.16, 0.7, 0.05, dark, [0, 0.45, -0.56], { p: g, shell: true });
      var cols = ['#e2533f', '#e9a13b', '#3d9be0', '#4db56a'], kn = [];
      [[-1.12, '振荡 OSC', 0], [0.42, '滤波 FILTER', 1], [0.98, '包络 ENV', 2]].forEach(function (s) {
        K.box(s[2] === 1 ? 0.5 : s[2] ? 0.52 : 0.72, 0.006, 0.02, K.m.plastic(cols[s[2]]), [s[0], 0.004, -0.24], { p: pn, r: 0 }); K.text(s[1], 0.46, 0.09, [s[0], 0.006, -0.3], { p: pn, rx: -PI / 2, color: '#f2f3f5' });
      });
      for (var i = 0; i < 6; i++) kn.push(knob(K, [-1.36 + (i % 3) * 0.24, 0, -0.1 + Math.floor(i / 3) * 0.26], 0.068, '#d8dce2', pn));
      var big = knob(K, [0.42, 0, 0.03], 0.15, '#e9a13b', pn, 0.12); for (i = 0; i < 11; i++) { var a = -2.3 + i * 0.46; K.box(0.012, 0.004, 0.04, K.m.white(), [0.42 + Math.sin(a) * 0.21, 0.004, 0.03 - Math.cos(a) * 0.21], { p: pn, r: 0 }).rotation.y = -a; }
      var sl = []; for (i = 0; i < 4; i++) { K.box(0.025, 0.006, 0.4, K.m.black(), [0.79 + i * 0.127, 0.003, 0.06], { p: pn, r: 0 }); var c = K.box(0.085, 0.07, 0.055, K.m.plastic('#e8ebef'), [0.79 + i * 0.127, 0.035, 0.12 - [0.2, 0.05, 0.12, 0.0][i]], { p: pn }); sl.push(c); }
      var leds = []; for (i = 0; i < 4; i++) { K.box(0.1, 0.03, 0.07, K.m.plastic('#c9ced6'), [1.42, 0.012, -0.24 + i * 0.16], { p: pn }); }
      var led = K.led([1.42, 0.03, 0.34], '#ff4b3a', 0.022, { p: pn });
      /* wave screen, drawn from the real note and filter */
      K.box(0.72, 0.03, 0.52, K.m.black(), [-0.3, 0.005, 0.0], { p: pn });
      K.screen(0.64, 0.44, function (c, w, h) {
        c.fillStyle = '#06231c'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(90,220,170,.18)'; c.lineWidth = 1; for (var i = 1; i < 8; i++) { c.beginPath(); c.moveTo(i * w / 8, 0); c.lineTo(i * w / 8, h); c.moveTo(0, i * h / 8); c.lineTo(w, i * h / 8); c.stroke(); }
        c.strokeStyle = '#5dffb0'; c.lineWidth = 6; c.beginPath(); var cy = 2.2 * Math.pow(2, (S.note - 60) / 12), am = 0.05 + 0.36 * Math.min(1, S.amp * 1.4), nh = Math.max(1, Math.round(2 + S.adj * 7));
        for (var x = 0; x <= w; x += 3) { var p = x / w * cy + S.t * 0.6, y = 0; for (var k = 1; k <= nh; k++) y += Math.sin(p * k * PI * 2) / k * (1 - (k - 1) / nh); c.lineTo(x, h / 2 - y * h * am * 0.62); } c.stroke();
      }, [-0.3, 0.024, 0.0], { p: pn, rx: -PI / 2 });
      /* X-ray: circuit board with the three blocks */
      var ins = K.group([0, 0.13, 0.02], { p: g }); K.box(2.9, 0.03, 1.05, K.m.plastic('#1f7a4a'), [0, 0, 0], { p: ins, r: 0.005 });
      var bx = [[-1.0, '#e2533f'], [0.0, '#e9a13b'], [1.0, '#3d9be0']]; bx.forEach(function (b) { K.box(0.56, 0.12, 0.42, K.m.plastic(b[1]), [b[0], 0.08, -0.15], { p: ins }); for (var i = 0; i < 6; i++) { K.box(0.05, 0.02, 0.05, K.m.chrome(), [b[0] - 0.22 + i * 0.09, 0.025, 0.09], { p: ins }); K.box(0.05, 0.02, 0.05, K.m.chrome(), [b[0] - 0.22 + i * 0.09, 0.025, -0.39], { p: ins }); } });
      for (i = 0; i < 18; i++) { var x = -1.3 + rnd(i) * 2.6, z = 0.2 + rnd(i + 7) * 0.26; if (i % 2) K.cyl(0.04, 0.04, 0.11, K.m.plastic('#30465f'), [x, 0.06, z], { p: ins }); else K.rod([x - 0.06, 0.03, z], [x + 0.06, 0.03, z], 0.02, K.m.plastic('#d8b98a'), { p: ins }); }
      K.onlyXray(ins);
      /* speaker on the right behind, cable from the back of the synth */
      var sp = speaker(K, 0.95, 1.35, 0.7, [0.72, 0.69 + 0.46, -1.15], null, K.m.plastic('#2f333b')); sp.g.rotation.y = -0.12; K.box(1.15, 0.46, 0.85, wal, [0.72, 0.23, -1.15]);
      var cab = [[-0.7, 0.45, -0.32], [-0.85, 0.4, -0.75], [-0.6, 0.06, -1.0], [-0.1, 0.05, -1.1], [0.0, 0.35, -1.45], [0.35, 0.9, -1.55]]; K.tube(cab, 0.026, K.m.rubber('#15171b'));
      var sig = [[-1.25, 0.3, 0.38], [-1.0, 0.3, 0.2], [0, 0.32, 0.2], [1.0, 0.3, 0.2], [0.3, 0.32, -0.25], [-0.7, 0.42, -0.32]].concat(cab.slice(1)); K.flow(sig, { n: 34, size: 0.15, speed: 2.2, when: function (S) { return S.xray && S.amp > 0.03; } });
      var rh = keyHand(K, kb, 0.45, 0.74, { p: g, x: 0.3, wz: 7.5, wy: 2.4 });
      K.onHit(function (pad) { rh.to(pad.m); });
      K.on(function () { big.rotation.y = -(Math.log2(S.adj) * 1.25); led.set(S.amp > 0.05); kn[0].rotation.y = 0.6; kn[2].rotation.y = -0.8; kn[4].rotation.y = 1.4; });
      K.sound([0.72, 1.0, -0.75], { move: [-0.1, 0.35, 1.4], r0: 0.25, r1: 1.15 });
      tag(K, '波形屏幕|Wave screen', pn, [-0.3, 0.05, -0.25], { to: 1 }); tag(K, '滤波器旋钮|Filter knob', pn, [0.42, 0.2, 0.05], { from: 4 }); tag(K, '喇叭|Loudspeaker', sp.g, [0, 0.55, 0.4], { from: 2 });
      [['振荡器|Oscillator', -1.0], ['滤波器|Filter', 0], ['放大器|Amplifier', 1.0]].forEach(function (q) { tag(K, q[0], ins, [q[1], 0.16, -0.1], { from: 2, to: 2, xray: true }); });
    }
  });

  /* something held by the player that hits at o.tip and springs back; tip at the origin, handle along +x */
  function swing(K, o, build) {
    var X = V(o.dir).normalize(), N = V(o.n || [0, 1, 0]), Y = N.sub(X.clone().multiplyScalar(N.dot(X))).normalize(), Z = new T.Vector3().crossVectors(X, Y);
    var L = o.len, base = K.group(o.tip, { p: o.p }); base.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z));
    var piv = K.group([L, 0, 0], { p: base }), g = K.group([-L, 0, 0], { p: piv }), t = 9, lift = o.lift || 0.5; build(g);
    K.on(function (S) { t += S.dt; piv.rotation.z = -lift * (t < 0.07 ? 0 : t < 0.35 ? H.ease((t - 0.07) / 0.28) : 1); });
    return { g: base, strike: function () { t = 0; }, moveTo: function (p) { base.position.set(p[0], p[1], p[2]); } };
  }

  /* ================= THEREMIN ================= */
  H.item({
    id: 'theremin', fam: 'elec', region: 'eu', e: '👋', n: '特雷门琴|Theremin',
    what: '世界上少有的“不用碰”就能演奏的乐器：两只手在两根天线旁边移动，声音就像在空中唱歌。|One of the few instruments played without touching it: two hands move near two antennas, and the sound seems to sing out of thin air.',
    how: '天线周围有看不见的电场，你的手也会导电。手靠近直立的天线，里面一个振荡器的频率就稍微改变。它和另一个固定的振荡器“相减”，剩下的差正好是我们听得见的音。另一只手靠近圆环天线，声音就变小，离开就变大。|An invisible electric field surrounds each antenna, and your hand conducts electricity. Bringing a hand near the upright rod slightly changes the frequency of an oscillator inside. This is subtracted from a second, fixed oscillator, and the difference is a note we can hear. The other hand near the loop makes the sound softer; moving away makes it louder.',
    nums: [['天线|Antennas', '2 根：直杆管音高，圆环管音量|2: rod for pitch, loop for volume'], ['这里的音域|Range here', 'C3–C6'], ['里面的振荡频率|Oscillators inside', '每秒几十万次，听不见|hundreds of thousands per second, too high to hear'], ['碰到乐器吗？|Touched?', '不用|no']],
    when: '约1920年|about 1920', year: 1920, place: ['圣彼得堡, 俄罗斯|Saint Petersburg, Russia', 59.93, 30.34],
    hist: '1920年前后，俄国物理学家列夫·特雷门在做测量气体的仪器时，发现手一靠近，声音就变。他把它做成了乐器，到欧洲和美国演出，轰动一时。后来小提琴手出身的克拉拉·洛克摩尔把它练成了真正的独奏乐器。|Around 1920 the Russian physicist Leon Theremin was building a device to measure gases when he noticed its tone changed as his hand came near. He turned it into an instrument and amazed audiences in Europe and America. Clara Rockmore, who had trained as a violinist, later made it a true solo instrument.',
    famous: ['《天鹅》（圣-桑，克拉拉·洛克摩尔演奏）|The Swan (Saint-Saëns, played by Clara Rockmore)', '《练声曲》（拉赫玛尼诺夫，改编）|Vocalise (Rachmaninoff, arranged)', '老科幻和悬疑电影的配乐|Music for old science-fiction and mystery films'],
    facts: ['演奏的人要站得很稳，因为身体晃一晃，音也会变。|Players must stand very still, because even a swaying body changes the note.', '它没有琴键也没有格子，找音全靠耳朵，所以很难学。|With no keys or frets, every note is found by ear, which makes it hard to learn.'],
    care: '远离金属物品和别的电器，会干扰电场。天线很容易弯，搬动前先拆下来。关掉电源再收起。|Keep it away from metal objects and other electrical devices, which disturb the field. The antennas bend easily, so remove them before moving it, and switch off before packing up.',
    quiz: [
      ['演奏特雷门琴要碰到它吗？|Do you touch a theremin to play it?', ['要用力敲|Yes, hit it hard', '要用嘴吹|Yes, blow into it', '不用碰|No'], 2, '手在天线旁边移动就行。|Just move your hands near the antennas.'],
      ['手靠近直立的天线，音会怎样？|What happens when the hand nears the upright rod?', ['变高|The note rises', '变低|The note falls', '停止|It stops'], 0, '越近越高。|Closer is higher.'],
      ['圆环天线管什么？|What does the loop antenna control?', ['音高|Pitch', '音量|Volume', '灯光|Lights'], 1, '手靠近圆环，声音变小。|A hand near the loop makes it softer.']
    ],
    wiki: ['Theremin', '特雷門琴'], media: 'theremin performance', rec: ['File:Theremin puccini high.ogg', 'File:Epro theremin middle bach.ogg'],
    voice: { type: 'theremin', vib: 24, level: 0.24 },
    range: [48, 84], key: 0, maxPads: 15, padFrom: 55, base: 69,
    adj: { kind: 'length', n: '手到直杆的距离|Hand-to-rod distance', law: '越近越高|closer is higher' },
    tune: { n: '《自新大陆》交响曲慢板主题（德沃夏克）|Largo theme, New World Symphony (Dvořák)', bpm: 66, seq: 'E4:1.5 G4:.5 G4:2 E4:1.5 D4:.5 C4:2 D4:1.5 E4:.5 G4:1.5 E4:.5 D4:4 E4:1.5 G4:.5 G4:2 E4:1.5 D4:.5 C4:2 D4 E4 D4:1.5 C4:.5 C4:4' },
    chain: ['双手移动|Hands move', '电场改变|Field changes', '两个振荡器相减|Two oscillators', '喇叭发声|Loudspeaker', '找到音高|Finding the pitch'],
    view: { cam: [0.6, 3.0, 6.3], at: [-0.08, 1.95, 0] },
    steps: [
      { c: '右手在直杆旁边前后移动，管音高；左手在圆环上面上下移动，管音量。什么都不用碰。|The right hand moves near the rod for pitch; the left rises and falls above the loop for volume. Nothing is touched.', chain: 0 },
      { c: '天线周围有看不见的电场（紫圈）。手一靠近，电场就变了，里面的电路马上“感觉”到。|An invisible electric field (purple rings) surrounds the antenna. The hand changes it, and the circuit inside senses that at once.', chain: 1, cam: [1.3, 3.1, 4.4], at: [0.7, 2.5, 0] },
      { c: '琴箱里有两个振得极快的振荡器，一个固定，一个随手改变。两者相差多少，就是你听到的音。|Inside are two extremely fast oscillators, one fixed and one changed by your hand. The difference between them is the note you hear.', chain: 2, xray: true, cam: [0.4, 3.1, 5.8], at: [-0.1, 2.35, 0] },
      { c: '这个差音放大后送到喇叭，变成像人声一样滑动的声音。|That difference is amplified and sent to the loudspeaker, a gliding sound much like a human voice.', chain: 3 },
      { c: '点音符，看右手移到哪里：越靠近直杆，音越高。手轻轻抖动，就有颤音。|Tap the notes and watch the right hand: the closer to the rod, the higher the note. A gentle shake gives vibrato.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, wd = W.mahogany(), br = W.brass(), rw = W.rosewood();
      K.stage({ paint: '#e2dfe6', floor: '#8d6243', kind: 'rug', rug: '#3a2f5c', trim: '#cdb7e8' });
      var g = K.group([-0.05, 0, 0]); g.rotation.y = -0.18;
      /* turned stand with three feet */
      K.lathe([[0.1, 0.25], [0.12, 0.32], [0.07, 0.42], [0.05, 0.6], [0.06, 1.0], [0.05, 1.3], [0.09, 1.4], [0.22, 1.47], [0.22, 1.5]], rw, null, { p: g });
      for (var i = 0; i < 3; i++) { var a = i / 3 * PI * 2 + PI / 6; K.tube([[0, 0.38, 0], [Math.cos(a) * 0.3, 0.36, Math.sin(a) * 0.3], [Math.cos(a) * 0.6, 0.12, Math.sin(a) * 0.6], [Math.cos(a) * 0.75, 0.05, Math.sin(a) * 0.75]], 0.045, rw, { p: g }); K.ball(0.06, br, [Math.cos(a) * 0.76, 0.05, Math.sin(a) * 0.76], { p: g }); }
      /* cabinet: sloping lectern shape */
      var c = K.group([0, 1.5, 0], { p: g });
      K.body([[-0.36, 0], [0.36, 0], [0.36, 0.3], [-0.2, 0.62], [-0.36, 0.62]], 1.5, wd, wd, [0, 0, 0], { p: c, ry: -PI / 2, bevel: 0.02, uv: 0.6, shell: true });
      K.box(1.6, 0.05, 0.82, rw, [0, 0.0, 0], { p: c, shell: true });
      var pn = K.group([0, 0.47, 0.09], { p: c }); pn.rotation.x = 0.52; K.box(1.3, 0.02, 0.46, K.m.black(), [0, 0.012, 0], { p: pn, shell: true, r: 0.008 });
      var kn = [-0.45, -0.15, 0.15, 0.45].map(function (x) { return knob(K, [x, 0.022, 0.02], 0.065, '#4a2a1c', pn); }); var led = K.led([0, 0.04, -0.15], '#ff9d2e', 0.02, { p: pn });
      /* rod antenna (pitch) on the right, loop antenna (volume) on the left */
      var RX = 1.0, RY0 = 0.38; K.tube([[0.72, 0.38, 0], [0.92, 0.38, 0], [RX, 0.46, 0], [RX, 0.6, 0]], 0.028, br, { p: c }); K.rod([RX, 0.55, 0], [RX, 2.15, 0], 0.024, br, { p: c }); K.ball(0.04, br, [RX, 2.16, 0], { p: c });
      K.cyl(0.05, 0.05, 0.06, br, [0.76, 0.38, 0], { p: c, rz: PI / 2 }); K.cyl(0.05, 0.05, 0.06, br, [-0.76, 0.32, 0], { p: c, rz: PI / 2 });
      K.tube([[-0.74, 0.32, 0.05], [-0.95, 0.32, 0.12], [-1.2, 0.32, 0.24], [-1.5, 0.32, 0.22], [-1.62, 0.32, 0], [-1.5, 0.32, -0.22], [-1.2, 0.32, -0.24], [-0.95, 0.32, -0.12], [-0.74, 0.32, -0.05]], 0.026, br, { p: c, seg: 80 });
      /* electric field: faint rings, squeezed by the hand */
      var f1 = [], f2 = []; function fr(list, R, y, col) { var m = K.mesh(new T.TorusGeometry(1, 0.012, 6, 60), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false }), y, { p: c, rx: PI / 2, cast: false }); list.push({ m: m, R: R }); }
      for (i = 0; i < 5; i++) for (var j = 0; j < 2; j++) fr(f1, 0.22 + j * 0.24, [RX, 0.75 + i * 0.3, 0], '#8b5cf6'); for (i = 0; i < 4; i++) fr(f2, 0.25 + i * 0.09, [-1.25, 0.4 + i * 0.13, 0], '#1c9e8f');
      /* X-ray: two oscillators (coils), mixer, wires */
      var ins = K.group([0, 0.04, 0], { p: c }); K.box(1.36, 0.03, 0.6, K.m.plastic('#b98a4d'), [0, 0.0, 0], { p: ins, r: 0.004 });
      [[0.42, '#d98748'], [0.02, '#d98748']].forEach(function (q) { K.cyl(0.09, 0.09, 0.3, K.m.matte('#efe4cc'), [q[0], 0.17, 0.02], { p: ins }); K.coil([q[0], 0.17, 0.02], 0.1, 0.22, 12, 0.009, K.m.copper(), { p: ins }); });
      K.box(0.26, 0.16, 0.24, K.m.plastic('#3d9be0'), [-0.4, 0.1, 0.02], { p: ins }); [-0.12, 0.2].forEach(function (x) { K.cyl(0.055, 0.055, 0.2, K.m.glass('#ffd9a0', 0.35), [x, 0.12, -0.2], { p: ins }); K.cyl(0.02, 0.02, 0.12, K.m.glow('#ff8a2e', 1), [x, 0.1, -0.2], { p: ins }); });
      K.onlyXray(ins);
      K.flow([[RX, 0.6, 0], [0.76, 0.38, 0], [0.42, 0.36, 0.05], [0.42, 0.06, 0.2], [-0.4, 0.08, 0.2]], { p: c, n: 14, size: 0.13, speed: 1.6, color: '#b388ff', when: function (S) { return S.xray && S.amp > 0.03; } }); K.flow([[0.02, 0.36, 0.05], [0.02, 0.06, 0.26], [-0.4, 0.1, 0.24], [-0.66, 0.06, 0.1]], { p: c, n: 9, size: 0.13, speed: 1.6, when: function (S) { return S.xray && S.amp > 0.03; } });
      /* the beat picture: fast wave A, fast wave B, slow difference */
      var sc = K.screen(1.35, 0.86, function (q, w, h) { q.fillStyle = '#fbf7ee'; q.fillRect(0, 0, w, h); var rows = [['#8b5cf6', 26, 0.17], ['#d98748', 26 + 2 * Math.pow(2, (S.note - 60) / 12), 0.42]]; q.lineWidth = 3; rows.forEach(function (r) { q.strokeStyle = r[0]; q.beginPath(); for (var x = 20; x < w - 20; x++) q.lineTo(x, h * r[2] + Math.sin(x / w * r[1] * 6.283 + S.t * 3) * h * 0.09); q.stroke(); }); q.strokeStyle = '#e8740c'; q.lineWidth = 7; q.beginPath(); for (var x = 20; x < w - 20; x++) q.lineTo(x, h * 0.78 + Math.sin(x / w * (rows[1][1] - 26) * 6.283 + S.t * 1.2) * h * 0.13); q.stroke(); q.fillStyle = '#3a3226'; q.fillRect(20, h * 0.59, w - 40, 3); }, [-0.72, 2.05, -0.45], { p: c }); K.onlyXray(sc);
      /* loudspeaker cabinet behind on the left, cloth front */
      var sp = K.group([-1.25, 0.72, -1.25]); sp.rotation.y = 0.25; K.box(1.0, 1.3, 0.55, wd, null, { p: sp, shell: true }); K.box(0.82, 1.1, 0.02, K.m.fabric('#a98a55'), [0, 0, 0.28], { p: sp, shell: true });
      [-0.3, -0.1, 0.1, 0.3].forEach(function (x) { K.rod([x, -0.53, 0.3], [x, 0.53, 0.3], 0.016, rw, { p: sp }); }); [-0.4, 0.4].forEach(function (x) { K.box(0.12, 0.1, 0.45, rw, [x, -0.68, 0], { p: sp }); });
      var cone = K.group([0, 0.05, 0.2], { p: sp }); K.lathe([[0.06, -0.14], [0.32, 0]], K.m.matte('#4a4038'), null, { p: cone, rx: PI / 2 }); K.cyl(0.14, 0.14, 0.14, K.m.iron(), [0, 0, -0.2], { p: cone, rx: PI / 2 }); K.onlyXray(cone);
      K.tube([[-0.5, 1.52, -0.36], [-0.55, 1.0, -0.6], [-0.7, 0.2, -0.9], [-0.95, 0.12, -1.35], [-1.15, 0.3, -1.55]], 0.022, K.m.rubber('#1b1d22'));
      /* hands: right one glides toward the rod; left one hovers above the loop */
      var rh = K.group([0.4, 1.35, 0.12], { p: c }), rk = K.hand([0, 0, 0], { pose: 'pinch', p: rh, s: 1.25 }); rk.rotation.set(-0.25, -PI / 2 - 0.75, 0.05);
      var lh = K.group([-1.25, 0.75, 0.05], { p: c }), lk = K.hand([0, 0, 0], { pose: 'flat', p: lh, s: 1.25, left: true }); lk.rotation.y = -PI / 2 + 0.25;
      var goal = 0.45, vol = 0;
      function dist(m) { return (0.12 + (84 - m) / 36 * 0.62); }
      for (i = 48; i <= 84; i += 3) K.hitBox(0.056, 1.3, 0.35, [RX - dist(i) - 0.0, 1.35, 0], { m: i }, { p: c });
      K.hitBox(0.9, 0.2, 0.6, [-1.25, 0.35, 0], { m: 69 }, { p: c });
      K.on(function () {
        goal = dist(H.clamp(S.note, 48, 84)) * S.adj + 0.02; var k = S.force ? 1 : Math.min(1, S.dt * 9), vb = S.amp > 0.1 && S.hitT > 0.3 ? Math.sin(S.t * 34) * 0.012 : 0;
        rh.position.x += (RX - goal - rh.position.x) * k; rk.position.x = vb; vol += (S.amp - vol) * (S.force ? 1 : Math.min(1, S.dt * 8)); lh.position.y = 0.5 + vol * 0.5; led.set(S.amp > 0.04);
        var d = RX - rh.position.x; f1.forEach(function (q, i) { var pulse = 1 + 0.06 * Math.sin(S.t * 5 + i); q.m.scale.set(Math.min(q.R, i % 2 ? d * 1.05 : d * 0.7) * pulse, q.R * pulse, 1); q.m.material.opacity = 0.16 + 0.4 * S.amp; }); f2.forEach(function (q, i) { q.m.scale.setScalar(q.R * (1 + 0.05 * Math.sin(S.t * 5 + i))); q.m.material.opacity = 0.12 + 0.25 * S.amp; q.m.position.y = 0.4 + i * (0.05 + vol * 0.1); });
        cone.position.z = 0.2 + S.amp * 0.03 * Math.sin(S.vib * 1.5); kn[1].rotation.y = 0.7; kn[2].rotation.y = -0.5;
      });
      K.sound([-1.2, 0.75, -0.9], { move: [0.3, 0.2, 1.4], r0: 0.25, r1: 1.1 });
      tag(K, '直杆天线（音高）|Rod antenna (pitch)', c, [RX, 2.0, 0]); tag(K, '圆环天线（音量）|Loop antenna (volume)', c, [-1.3, 0.3, 0.25]); tag(K, '看不见的电场|Invisible field', c, [RX + 0.4, 1.2, 0], { from: 1, to: 1 });
      tag(K, '随手改变的振荡器|Hand-controlled oscillator', ins, [0.42, 0.4, 0.05], { from: 2, to: 2, xray: true }); tag(K, '固定振荡器|Fixed oscillator', ins, [-0.05, 0.25, 0.15], { from: 2, to: 2, xray: true }); tag(K, '两波相减＝听到的音|Difference = the note', c, [-0.75, 1.63, -0.3], { from: 2, to: 2, xray: true });
    }
  });

  /* ================= ELECTRONIC DRUMS ================= */
  function tomV() { return { type: 'modal', p: [[1, 1, 0.7], [1.59, 0.35, 0.3], [2.14, 0.22, 0.22], [2.9, 0.1, 0.12]], drop: [1.25, 0.05], strike: [0.4, 1600, 0.006, 1], level: 0.24, len: 0.9 }; }
  function cym(dec, seed, lv) { return { type: 'noise', bands: [[4200, 1.2, 0.6], [6800, 2.5, 0.9], [9500, 2, 1], [12000, 3, 0.5]], decay: dec, attack: 0.001, dur: Math.min(2.2, dec * 4), level: lv || 0.12, seed: seed }; }
  H.item({
    id: 'e-drums', fam: 'elec', region: 'asia', e: '🥁', n: '电子鼓|Electronic drum kit',
    what: '看起来像架子鼓，敲的却是网面和橡胶垫，声音由小电脑发出。戴上耳机，半夜练习也不会吵到邻居。|It looks like a drum kit, but you hit mesh and rubber pads and a small computer makes the sound. With headphones you can practise at night without waking the neighbours.',
    how: '每个鼓垫底下贴着一片压电传感器。鼓棒一敲，它被轻轻压弯，就产生一点点电。敲得越重，电压越高。音源模块马上读出“哪个垫、多大力”，放出对应的真鼓录音，再从耳机或喇叭传出来。整个过程只要几毫秒。|Under each pad sits a piezo sensor. A stick hit bends it slightly and it makes a tiny voltage: the harder the hit, the higher the voltage. The sound module reads which pad and how hard, and plays a matching recording of a real drum through headphones or a speaker. It all takes a few thousandths of a second.',
    nums: [['鼓垫|Pads', '这里 9 个|9 here'], ['反应时间|Response time', '约几毫秒|a few milliseconds'], ['鼓面|Heads', '双层网面和橡胶|two-layer mesh and rubber'], ['音色|Sounds', '常有几百种|often several hundred']],
    when: '约1970–1980年代|about the 1970s–1980s', year: 1978, place: ['滨松, 日本|Hamamatsu, Japan', 34.71, 137.73],
    hist: '二十世纪七十年代就有人试做能敲的电子鼓。八十年代，六角形的硬塑料鼓垫出现在许多流行乐队里，可是敲久了手腕会痛。九十年代后期出现了有弹性的网面鼓皮，手感接近真鼓，电子鼓才慢慢走进家庭和学校。|Experiments with playable electronic drums began in the 1970s. In the 1980s six-sided hard plastic pads appeared in many pop bands, but they hurt the wrists. Springy mesh heads in the late 1990s felt much more like real drums, and electronic kits moved into homes and schools.',
    famous: ['八十年代流行和舞曲的鼓声|Drum sounds of 1980s pop and dance music', '音乐剧和小剧场的伴奏|Musicals and small theatres, where volume must stay low', '家里和学校的练习|Practice at home and at school'],
    facts: ['换一个设置，同一个鼓垫就能变成马林巴、狗叫或玻璃破碎声。|Change one setting and the same pad can sound like a marimba, a dog or breaking glass.', '虽然安静，踩踏板的震动还是会传到楼下，最好垫一块厚垫子。|Quiet as it is, the kick pedal still shakes the floor, so put a thick mat underneath.'],
    care: '用干布擦灰，别让饮料洒到模块上。网面松了，用鼓钥匙均匀拧紧。电线不要用力拉。|Wipe with a dry cloth and keep drinks away from the module. If the mesh gets loose, tighten it evenly with a drum key. Do not tug the cables.',
    quiz: [
      ['鼓垫底下是什么在“感觉”敲击？|What senses the hit under a pad?', ['压电传感器|A piezo sensor', '一只小耳朵|A small ear', '温度计|A thermometer'], 0, '它一被压弯就产生一点电。|It makes a little electricity when bent.'],
      ['为什么敲得重，声音就大？|Why does a harder hit sound louder?', ['垫子变大了|The pad grows', '传感器的电压更高|The sensor gives a higher voltage', '棒子更长|The stick gets longer'], 1, '模块按照电压决定音量。|The module sets the volume from the voltage.'],
      ['电子鼓的一大好处是什么？|What is a big advantage of e-drums?', ['不用电|They need no power', '可以吃|You can eat them', '能戴耳机安静练习|You can practise quietly with headphones'], 2, '别人只听到轻轻的敲击声。|Others hear only soft taps.']
    ],
    wiki: ['Electronic drum', '電子鼓'], media: 'electronic drum kit playing',
    base: 36, voice: tomV(),
    pads: [
      { k: 'kick', n: '底鼓（脚）|Kick (foot)', m: 33, v: { type: 'modal', p: [[1, 1, 0.42], [1.9, 0.25, 0.12], [3.2, 0.1, 0.06]], drop: [2.2, 0.022], strike: [0.5, 2600, 0.004, 1], level: 0.3, len: 0.6 } },
      { k: 'snare', n: '军鼓|Snare', v: { type: 'modal', p: [[3, 1, 0.2], [4.9, 0.6, 0.14], [7, 0.4, 0.09]], drop: [1.15, 0.02], strike: [0.5, 2500, 0.005, 1], wash: [0.75, 1800, 0.24], level: 0.24, len: 0.5 } },
      { k: 'hat', n: '踩镲（闭）|Hi-hat (closed)', v: cym(0.035, 5) },
      { k: 'open', n: '踩镲（开）|Hi-hat (open)', v: cym(0.2, 6) },
      { k: 'tom1', n: '高音嗵鼓|High tom', m: 50, v: tomV() },
      { k: 'tom2', n: '中音嗵鼓|Mid tom', m: 46, v: tomV() },
      { k: 'tom3', n: '落地嗵鼓|Floor tom', m: 40, v: tomV() },
      { k: 'crash', n: '强音镲|Crash cymbal', v: cym(0.5, 7, 0.14) },
      { k: 'ride', n: '叮叮镲|Ride cymbal', v: { type: 'modal', p: [[19, 1, 0.9], [27.3, 0.9, 0.8], [34.7, 0.8, 0.7], [45.1, 0.7, 0.6], [58, 0.5, 0.4]], strike: [0.6, 5200, 0.004, 1], wash: [0.22, 6000, 0.9], level: 0.13, len: 1.6 } }
    ],
    adj: { kind: 'size', n: '模拟的鼓大小（模块设置）|Virtual drum size (module setting)' },
    tune: { n: '节奏示范（八拍摇滚节奏）|Rhythm demo (simple rock beat)', bpm: 104, seq: 'kick:.5 hat:.5 snare:.5 hat:.5 kick:.5 kick:.5 snare:.5 hat:.5 kick:.5 hat:.5 snare:.5 open:.5 kick:.5 kick:.5 snare:.5 hat:.5 kick:.5 ride:.5 snare:.5 ride:.5 kick:.5 kick:.5 snare:.5 ride:.5 snare:.25 snare:.25 tom1:.25 tom1:.25 tom2:.25 tom2:.25 tom3:.25 tom3:.25 crash:2' },
    chain: ['鼓棒敲垫|Stick hits pad', '传感器发电|Sensor makes voltage', '模块选声音|Module picks a sound', '喇叭发声|Loudspeaker', '换大小、换音色|Change the drum'],
    view: { cam: [0.7, 4.4, 6.1], at: [0.0, 1.38, 0] },
    steps: [
      { c: '两根鼓棒敲鼓垫和镲片，右脚踩踏板敲底鼓垫。|Two sticks strike the pads and cymbals, and the right foot works the kick pedal.', chain: 0 },
      { c: '打开一个鼓垫看：网面下面有一块软锥和一片圆圆的压电片，一敲就产生一点电。|Look inside a pad: under the mesh are a foam cone and a round piezo disc that makes a little electricity at every hit.', chain: 1, xray: true, cam: [-0.5, 3.4, 2.9], at: [-0.42, 1.55, 0.5] },
      { c: '电信号（黄点）沿着电线跑进音源模块。模块认出是哪个垫、敲得多重，马上放出录好的鼓声。|The signals (yellow dots) run down the cables into the module. It works out which pad and how hard, then plays a recorded drum at once.', chain: 2, xray: true, cam: [-0.3, 4.2, 5.9], at: [0, 1.4, 0] },
      { c: '声音从喇叭或耳机里传出来，鼓垫本身只有轻轻的“嗒嗒”声。|The sound comes from a speaker or headphones. The pads themselves only tap softly.', chain: 3 },
      { c: '九个垫九种声音，点一点！拉动滑块，模块里的“鼓”就变大变小，音也跟着变。|Nine pads, nine sounds: tap them! Move the slider and the drum in the computer grows or shrinks, changing the pitch.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, blk = K.m.plastic('#22252b'), chr = K.m.chrome(), rub = K.m.rubber('#24272c');
      K.stage({ paint: '#dde2e8', floor: '#9a7350', kind: 'rug', rug: '#3b4350', trim: '#8fa3b8', rw: 4.4, rd: 3.4 });
      var g = K.group([0, 0, -0.1]);
      /* rack: two front legs, two side wings, cross bars */
      var P0 = [[-1.65, 0.75], [-1.05, -0.65], [1.05, -0.65], [1.65, 0.75]];
      P0.forEach(function (p) { K.rod([p[0], 0.06, p[1]], [p[0], 1.72, p[1]], 0.045, blk, { p: g }); K.cyl(0.08, 0.09, 0.08, K.m.rubber(), [p[0], 0.04, p[1]], { p: g }); K.cyl(0.075, 0.075, 0.13, chr, [p[0], 1.35, p[1]], { p: g }); });
      K.tube([[-1.65, 1.35, 0.75], [-1.05, 1.35, -0.65], [1.05, 1.35, -0.65], [1.65, 1.35, 0.75]], 0.045, blk, { p: g, sharp: true }); [[0, 1], [3, 2]].forEach(function (q) { K.rod([P0[q[0]][0], 0.32, P0[q[0]][1]], [P0[q[1]][0], 0.32, P0[q[1]][1]], 0.035, blk, { p: g }); });
      var mesh = paint(256, 256, function (c, w, h) { c.fillStyle = '#f1f1ee'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(90,95,105,.35)'; c.lineWidth = 1; for (var i = 0; i < 256; i += 5) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } }, { roughness: 0.8, clearcoat: 0 });
      var parts = {}, sens = [], MOD = [-1.62, 2.0, -0.2];
      /* a mesh-head pad: shell, hoop with lugs, head, cone sensor inside */
      function pad(k, x, y, z, R, rx, rz, d) {
        var q = K.group([x, y, z], { p: g }); q.rotation.set(rx, 0, rz);
        K.cyl(R, R * 0.94, d, blk, [0, -d / 2, 0], { p: q, shell: true }); K.torus(R * 1.01, 0.032, rub, [0, 0.0, 0], { p: q, rx: PI / 2 }); K.torus(R * 1.005, 0.018, chr, [0, -d * 0.9, 0], { p: q, rx: PI / 2 });
        for (var i = 0; i < 6; i++) { var a = i / 6 * PI * 2; K.cyl(0.016, 0.016, d * 0.85, chr, [Math.cos(a) * R * 1.03, -d * 0.45, Math.sin(a) * R * 1.03], { p: q }); }
        var m = K.membrane([0, 0.004, 0], R * 0.97, mesh, { p: q, amp: 0.05, ref: k, damp: 6 }); K.shell(m.mesh);
        var s = K.group(null, { p: q }); K.cyl(0.05, R * 0.36, d * 0.55, K.m.matte('#f0d15a'), [0, -d * 0.32, 0], { p: s }); K.cyl(R * 0.4, R * 0.4, 0.02, W.brass(), [0, -d * 0.62, 0], { p: s }); K.cyl(R * 0.26, R * 0.26, 0.026, K.m.white(), [0, -d * 0.62, 0], { p: s }); K.box(R * 1.8, 0.03, 0.12, K.m.metal(), [0, -d * 0.7, 0], { p: s }); K.onlyXray(s);
        parts[k] = { at: [x, y, z], q: q, hit: function (v) { m.hit(v); }, n: new T.Vector3(0, 1, 0).applyEuler(q.rotation) }; return q;
      }
      function cymb(k, x, y, z, R, rx, rz, base) {
        K.rod(base, [x, y - 0.06, z], 0.024, chr, { p: g }); var q = K.group([x, y, z], { p: g }); q.rotation.set(rx, 0, rz); var c = K.group(null, { p: q });
        K.lathe([[0.0, 0.075], [R * 0.16, 0.06], [R * 0.24, 0.028], [R * 0.6, 0.015], [R * 0.97, -0.02], [R, -0.035], [R * 0.96, -0.045], [0.02, 0.0]], rub, null, { p: c }); [0.45, 0.62, 0.8].forEach(function (u) { K.torus(R * u, 0.005, K.m.plastic('#4c525c'), [0, 0.02 - u * 0.01, 0], { p: c, rx: PI / 2 }); }); K.cyl(0.025, 0.025, 0.16, chr, [0, 0.09, 0], { p: q }); K.ball(0.04, blk, [0, 0.17, 0], { p: q });
        c.children.forEach(function (m) { if (m.isMesh) K.play(m, k); });
        var s1 = K.vib(c, { rot: true, axis: 'x', amp: 0.16, damp: 2.4, speed: 0.35 }), s2 = K.vib(c, { rot: true, axis: 'z', amp: 0.1, damp: 2.2, speed: 0.31 });
        parts[k] = { at: [x, y, z], q: q, hit: function (v) { s1.hit(v); s2.hit(v); }, n: new T.Vector3(0, 1, 0).applyEuler(q.rotation), cym: true, R: R }; return q;
      }
      pad('snare', -0.45, 1.32, 0.72, 0.42, 0.12, 0, 0.26); K.rod([-0.45, 0.1, 0.72], [-0.45, 1.05, 0.72], 0.035, chr, { p: g }); for (var i = 0; i < 3; i++) { var a = i * 2.09 + 0.5; K.rod([-0.45, 0.4, 0.72], [-0.45 + Math.cos(a) * 0.36, 0.03, 0.72 + Math.sin(a) * 0.36], 0.02, chr, { p: g }); }
      pad('tom1', -0.44, 1.78, -0.28, 0.35, 0.42, -0.06, 0.2); pad('tom2', 0.44, 1.78, -0.28, 0.35, 0.42, 0.06, 0.2); pad('tom3', 1.12, 1.4, 0.55, 0.41, 0.2, 0.18, 0.24);
      [[-0.44, -0.28], [0.44, -0.28]].forEach(function (p) { K.rod([p[0], 1.35, -0.65], [p[0], 1.6, -0.35], 0.03, chr, { p: g }); }); K.rod([1.45, 1.35, 0.27], [1.15, 1.2, 0.52], 0.03, chr, { p: g });
      var hq = cymb('hat', -1.18, 1.95, 0.55, 0.36, 0.12, 0.05, [-1.62, 1.6, 0.7]); var low = K.lathe([[0.03, -0.09], [0.3, -0.075], [0.355, -0.05], [0.36, -0.06]], K.m.rubber('#33373e'), null, { p: hq });
      var oh = K.torus(0.33, 0.05, rub, [0, 0.02, 0], { p: hq, rx: PI / 2, cast: false }); oh.visible = false; K.play(oh, 'open');
      cymb('crash', -1.05, 2.55, -0.45, 0.5, 0.42, -0.15, [-1.05, 1.72, -0.65]); cymb('ride', 1.12, 2.45, -0.4, 0.56, 0.42, 0.18, [1.05, 1.72, -0.65]);
      parts.open = { at: parts.hat.at, n: parts.hat.n, cym: true, R: 0.36, hit: parts.hat.hit };
      /* kick tower, pedal and foot */
      var kt = K.group([0.18, 0.62, -0.42], { p: g }); K.cyl(0.38, 0.38, 0.2, blk, [0, 0, -0.1], { p: kt, rx: PI / 2, shell: true }); K.torus(0.385, 0.032, rub, [0, 0, 0], { p: kt }); var km = K.membrane([0, 0, 0.008], 0.36, mesh, { p: kt, face: 'z', amp: 0.05, ref: 'kick', damp: 6 });
      var ks = K.group([0, 0, -0.1], { p: kt }); K.cyl(0.14, 0.14, 0.02, W.brass(), null, { p: ks, rx: PI / 2 }); K.cyl(0.04, 0.12, 0.09, K.m.matte('#f0d15a'), [0, 0, 0.05], { p: ks, rx: PI / 2 }); K.onlyXray(ks);
      [-0.3, 0.3].forEach(function (x) { K.rod([x, -0.2, -0.1], [x * 1.2, -0.6, 0.12], 0.028, chr, { p: kt }); K.rod([x, -0.2, -0.1], [x * 1.2, -0.6, -0.4], 0.028, chr, { p: kt }); });
      var pd = K.group([0.18, 0, 0.0], { p: g }); K.box(0.26, 0.03, 0.72, chr, [0, 0.03, 0.42], { p: pd }); [-0.15, 0.15].forEach(function (x) { K.rod([x, 0.03, 0.08], [x, 0.42, 0.08], 0.022, chr, { p: pd }); }); K.rod([-0.17, 0.42, 0.08], [0.17, 0.42, 0.08], 0.02, chr, { p: pd });
      var board = K.group([0, 0.05, 0.76], { p: pd }); K.box(0.2, 0.025, 0.66, K.m.metal('#6d747f'), [0, 0, -0.33], { p: board }); K.box(0.23, 0.1, 0.6, K.m.gloss('#d9483b'), [0, 0.08, -0.27], { p: board, r: 0.05 }); K.box(0.25, 0.04, 0.64, K.m.white(), [0, 0.03, -0.27], { p: board, r: 0.015 }); K.tube([[0, 0.12, -0.05], [0, 0.3, 0.02], [0, 0.72, 0.16]], 0.095, K.m.fabric('#3b5a8c'), { p: board });
      var beat = K.group([0, 0.42, 0.08], { p: pd }); K.rod([0, 0, 0], [0, 0.3, 0], 0.014, chr, { p: beat }); K.ball(0.065, W.felt('#eeeae0'), [0, 0.3, 0], { p: beat });
      K.play(board.children[1], 'kick');
      /* sound module with screen and buttons */
      var md = K.group(MOD, { p: g }); md.rotation.set(0.75, 0.6, 0); K.box(0.62, 0.1, 0.42, blk, null, { p: md, shell: true }); K.rod([-1.4, 1.35, 0.1], [MOD[0], MOD[1] - 0.05, MOD[2] - 0.03], 0.026, chr, { p: g });
      K.screen(0.27, 0.17, function (c, w, h) { c.fillStyle = '#0d2a4a'; c.fillRect(0, 0, w, h); for (var i = 0; i < 9; i++) { var on = S.pad === i ? S.amp : 0; c.fillStyle = 'rgba(' + (on > 0.05 ? '255,170,60' : '110,170,230') + ',1)'; var bh = h * (0.12 + 0.75 * on); c.fillRect(30 + i * 51, h - 20 - bh, 36, bh); } }, [-0.12, 0.056, -0.06], { p: md, rx: -PI / 2 });
      knob(K, [0.18, 0.05, -0.08], 0.05, '#c9ced6', md, 0.05); for (i = 0; i < 6; i++) K.box(0.055, 0.02, 0.04, K.m.plastic(['#e2533f', '#e9a13b', '#c9ced6'][i % 3]), [-0.22 + i * 0.09, 0.055, 0.12], { p: md });
      var chip = K.group([0, 0, 0], { p: md }); K.box(0.55, 0.02, 0.36, K.m.plastic('#1f7a4a'), null, { p: chip, r: 0 }); K.box(0.16, 0.03, 0.16, K.m.black(), [0.05, 0.02, 0.02], { p: chip }); K.onlyXray(chip);
      /* cables: pad -> rack -> module */
      function cable(k, pts) { K.tube(pts.concat([[-1.4, 1.42, -0.02], [MOD[0], MOD[1] - 0.05, MOD[2] - 0.08]]), 0.014, K.m.rubber('#111317'), { p: g }); K.flow(pts.concat([[-1.4, 1.42, -0.02], [MOD[0], MOD[1], MOD[2]]]), { p: g, n: 16, size: 0.17, speed: 5, when: function (S) { return S.xray && S.hitT < 0.6 && (S.padKey === k || (k === 'hat' && S.padKey === 'open')); } }); }
      cable('tom1', [[-0.44, 1.58, -0.35], [-0.5, 1.3, -0.62], [-1.0, 1.28, -0.62]]); cable('tom2', [[0.44, 1.58, -0.35], [0.35, 1.28, -0.62], [-1.0, 1.29, -0.63]]); cable('tom3', [[1.12, 1.15, 0.55], [1.35, 1.27, 0.0], [1.0, 1.28, -0.6], [-1.0, 1.3, -0.64]]); cable('snare', [[-0.45, 1.05, 0.72], [-0.9, 0.9, 0.5], [-1.35, 1.2, 0.05]]); cable('kick', [[0.18, 0.62, -0.62], [-0.3, 1.0, -0.7], [-1.0, 1.27, -0.66]]); cable('crash', [[-1.05, 2.45, -0.48], [-1.1, 1.8, -0.6], [-1.1, 1.4, -0.58]]); cable('ride', [[1.12, 2.35, -0.43], [1.08, 1.6, -0.6], [0.9, 1.29, -0.66], [-1.0, 1.31, -0.66]]); cable('hat', [[-1.2, 1.88, 0.58], [-1.6, 1.6, 0.6], [-1.5, 1.35, 0.2]]);
      /* practice amp on the floor at the right rear */
      var sp = speaker(K, 0.8, 0.95, 0.6, [1.55, 0.48, -1.25], null, K.m.plastic('#33373f')); sp.g.rotation.y = -0.35;
      /* sticks */
      function stick(tip, dir, left) { return swing(K, { p: g, tip: tip, dir: dir, len: 1.05, lift: 0.5 }, function (q) { K.ball(0.034, W.maple(), [0, 0.034, 0], { p: q, s: [1.5, 1, 1] }); K.rod([0, 0.034, 0], [0.25, 0.04, 0], 0.016, W.maple(), { p: q }); K.rod([0.2, 0.038, 0], [1.12, 0.05, 0], 0.024, W.maple(), { p: q }); var h = K.hand([0.82, 0.08, 0.02], { pose: 'pinch', p: q, s: 0.72, left: left }); h.rotation.z = 0.05; }); }
      var rs = stick([0.5, 1.82, -0.1], [0.35, 0.25, 1], false), ls = stick([-0.45, 1.36, 0.72], [-0.35, 0.25, 0.9], true), bt = 9;
      K.onHit(function (p) {
        var k = p.k; if (k === 'kick') { bt = 0; km.hit(1); return; }
        var q = parts[k], st = (k === 'snare' || k === 'tom1' || k === 'crash') ? ls : rs; if (k === 'hat' || k === 'open') st = rs;
        var o = q.n.clone().multiplyScalar(0.03); st.moveTo([q.at[0] + o.x + (q.cym ? (q.at[0] < 0 ? 0.12 : -0.12) : 0), q.at[1] + o.y - (q.cym ? 0.07 : 0.04), q.at[2] + o.z + (q.cym ? q.R * 0.6 : 0.14)]); st.strike(); q.hit(k === 'hat' ? 0.3 : 1);
      });
      K.on(function () { bt += S.dt; var u = bt < 0.06 ? bt / 0.06 : bt < 0.4 ? 1 - (bt - 0.06) / 0.34 : 0; beat.rotation.x = 0.55 - u * 1.62; board.rotation.x = 0.3 - u * 0.2; var op = S.padKey === 'open' && S.hitT < 0.6 ? 1 : 0; low.position.y += ((op ? -0.12 : 0) - low.position.y) * Math.min(1, S.dt * 14); });
      K.sound([1.5, 0.45, -0.85], { move: [-0.3, 0.5, 1.2], r0: 0.2, r1: 1.1 });
      tag(K, '网面鼓垫|Mesh pad', parts.tom2.q, [0.1, 0.03, 0.2], { to: 1 }); tag(K, '橡胶镲片|Rubber cymbal', parts.crash.q, [0, 0.05, 0]); tag(K, '音源模块|Sound module', md, [0, 0.08, 0]); tag(K, '底鼓垫和踏板|Kick pad & pedal', kt, [0, 0.1, 0.1]);
      tag(K, '压电片|Piezo disc', parts.snare.q, [0.1, -0.16, 0.1], { from: 1, to: 1, xray: true });
    }
  });

  /* rounded square button geometry shared by the pad boxes */
  function pads16(K, n, w, gap, h, pos, p, o) { /* square grid of soft, lit pads; row 0 nearest the player */
    var a = [], s = w - gap; for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
      var m = K.m.glow(o.col(c, r), 0.1); m.roughness = 0.55; var b = K.box(s, h, s, m, [pos[0] + (c - (n - 1) / 2) * w, pos[1], pos[2] - (r - (n - 1) / 2) * w], { p: p, r: Math.min(0.03, h * 0.45) }); a.push({ b: b, m: m, c: c, r: r, k: 0, y: pos[1] });
    } return a;
  }
  /* one fingertip hand that jumps to a point and presses */
  function tapper(K, p, start, s, left) {
    var g = K.group(start, { p: p }), h = K.hand([0, 0, 0], { pose: 'point', p: g, s: s || 0.9, left: left }); h.rotation.set(0, -PI / 2 + (left ? -0.35 : 0.35), 0); h.rotation.order = 'YXZ'; var goal = start.slice(), t = 9;
    K.on(function (S) { t += S.dt; var k = S.force ? 1 : Math.min(1, S.dt * 22); g.position.x += (goal[0] - g.position.x) * k; g.position.z += (goal[2] - g.position.z) * k; var u = t < 0.12 ? 0 : t < 0.35 ? (t - 0.12) / 0.23 : 1; g.position.y = goal[1] + 0.04 + u * 0.2; });
    return { g: g, tap: function (q) { goal = q; t = 0; } };
  }

  /* ================= DRUM MACHINE ================= */
  var DM = [
    ['kick', '底鼓|Kick', '#e2533f', { type: 'modal', p: [[1, 1, 0.75], [2, 0.08, 0.2]], drop: [2.6, 0.03], strike: [0.35, 2200, 0.003, 1], level: 0.32, len: 0.9 }, 33],
    ['snare', '军鼓|Snare', '#e2533f', { type: 'modal', p: [[3.3, 1, 0.16], [5.9, 0.6, 0.1]], wash: [0.8, 1500, 0.2], strike: [0.4, 3000, 0.003, 1], level: 0.24, len: 0.4 }],
    ['clap', '拍手|Clap', '#e2533f', { type: 'noise', bands: [[1150, 2, 1], [2100, 2, 0.5]], pulses: [[0, 0.008, 0.9], [0.011, 0.008, 0.8], [0.022, 0.009, 0.9], [0.032, 0.09, 1]], level: 0.2, dur: 0.5 }],
    ['rim', '鼓边|Rimshot', '#e2533f', { type: 'modal', p: [[8.6, 1, 0.035], [30, 0.8, 0.03]], strike: [0.5, 3500, 0.003, 1], level: 0.18, len: 0.25 }],
    ['hat', '踩镲（闭）|Closed hat', '#e9a13b', { type: 'noise', bands: [[8200, 3, 1], [10800, 4, 0.8]], decay: 0.028, level: 0.12, dur: 0.25 }],
    ['open', '踩镲（开）|Open hat', '#e9a13b', { type: 'noise', bands: [[8200, 3, 1], [10800, 4, 0.8]], decay: 0.16, level: 0.12, dur: 0.8 }],
    ['shaker', '沙锤|Shaker', '#e9a13b', { type: 'noise', bands: [[6200, 2.5, 1]], decay: 0.045, attack: 0.03, grain: 0.3, level: 0.12, dur: 0.3 }],
    ['crash', '强音镲|Crash', '#e9a13b', { type: 'noise', bands: [[5200, 1, 0.7], [8800, 2, 1]], decay: 0.45, level: 0.13, dur: 1.8 }],
    ['tom1', '低嗵鼓|Low tom', '#3d9be0', { type: 'modal', p: [[1, 1, 0.5], [2, 0.08, 0.15]], drop: [1.35, 0.03], strike: [0.2, 1500, 0.004, 1], level: 0.26, len: 0.8 }, 43],
    ['tom2', '中嗵鼓|Mid tom', '#3d9be0', { type: 'modal', p: [[1, 1, 0.45], [2, 0.08, 0.15]], drop: [1.35, 0.03], strike: [0.2, 1500, 0.004, 1], level: 0.26, len: 0.7 }, 48],
    ['tom3', '高嗵鼓|High tom', '#3d9be0', { type: 'modal', p: [[1, 1, 0.4], [2, 0.08, 0.15]], drop: [1.35, 0.03], strike: [0.2, 1500, 0.004, 1], level: 0.26, len: 0.6 }, 53],
    ['conga', '康加鼓|Conga', '#3d9be0', { type: 'modal', p: [[1, 1, 0.22], [1.6, 0.15, 0.08]], drop: [1.12, 0.02], strike: [0.35, 1300, 0.004, 1], level: 0.24, len: 0.4 }, 57],
    ['bell', '牛铃|Cowbell', '#4db56a', { type: 'modal', p: [[1, 1, 0.3], [1.48, 0.95, 0.3], [3, 0.35, 0.15], [4.44, 0.3, 0.12]], strike: [0.2, 3000, 0.003, 1], level: 0.17, len: 0.5 }, 73],
    ['clave', '响棒|Claves', '#4db56a', { type: 'modal', p: [[1, 1, 0.06]], strike: [0.1, 4000, 0.002, 1], level: 0.18, len: 0.25, nopitch: true }, 98],
    ['tamb', '铃鼓|Tambourine', '#4db56a', { type: 'noise', bands: [[7400, 8, 1], [9600, 9, 0.9]], pulses: [[0, 0.05, 1], [0.05, 0.05, 0.5]], level: 0.13, dur: 0.4 }],
    ['zap', '咻（音效）|Zap (effect)', '#4db56a', { type: 'modal', p: [[2, 1, 0.45], [4, 0.4, 0.3], [6, 0.25, 0.2]], drop: [9, 0.06], level: 0.17, len: 0.6 }]
  ];
  H.item({
    id: 'drum-machine', fam: 'elec', region: 'asia', e: '🎚️', n: '鼓机|Drum machine',
    what: '一个装着许多鼓声的盒子。可以用手指敲，也可以把节奏“写”进去，让它自己一遍一遍地打。|A box full of drum sounds. Tap it with your fingers, or write a rhythm into it and let it play by itself, over and over.',
    how: '软垫底下有压力传感器，手指一按，电路就知道是哪一格、多用力。芯片接着用振荡器和噪声“合成”鼓声，或者放出录好的声音。音序器像一排十六个格子的时间表，小灯一格一格往前走，走到打了记号的格子，就放出那个声音。|Pressure sensors under the soft pads tell the circuit which pad was hit and how hard. A chip then builds the drum sound from oscillators and noise, or plays back a recording. The sequencer is like a timetable with sixteen boxes: a light steps along, and each marked box triggers its sound.',
    nums: [['打击垫|Pads', '16 个|16'], ['音序器|Sequencer', '16 格＝一小节|16 steps = one bar'], ['速度|Tempo', '常用每分钟 80–140 拍|often 80–140 beats per minute'], ['音高|Pitch', '多数没有固定音高|mostly unpitched']],
    when: '约1960–1980年代|about the 1960s–1980s', year: 1972, place: ['大阪, 日本|Osaka, Japan', 34.69, 135.50],
    hist: '最早的电子节奏盒只能播几种固定的舞曲节奏，常放在电子琴旁边。1980年前后，日本和美国出现了可以自己编节奏的鼓机。当时有人嫌它不像真鼓，可是年轻的嘻哈和舞曲音乐人爱上了这种新声音。|The first electronic rhythm boxes only played a few fixed dance beats and often sat beside a home organ. Around 1980, machines from Japan and the USA let people program their own. Some complained they did not sound like real drums, but young hip-hop and dance musicians fell in love with the new sound.',
    famous: ['《Planet Rock》（非洲班巴塔，1982）|Planet Rock (Afrika Bambaataa, 1982)', '《Blue Monday》（新秩序乐队，1983）|Blue Monday (New Order, 1983)', '嘻哈、电子舞曲的节奏|Beats in hip-hop and electronic dance music'],
    facts: ['它的低音鼓其实只是一个很快往下滑的低音。|Its bass drum is really just a low tone that slides quickly downwards.', '鼓机的拍子太准了，有些音乐人还故意把它调得稍微“不准”，听起来更像人。|Its timing is so exact that some musicians shift the beats slightly to make it feel more human.'],
    care: '别把饮料放在旁边，软垫用微湿的布擦。编好的节奏记得存档。|Keep drinks away and wipe the pads with a slightly damp cloth. Remember to save the rhythms you make.',
    quiz: [
      ['音序器的十六个格子代表什么？|What do the sequencer\'s sixteen boxes stand for?', ['时间|Moments in time', '颜色|Colours', '重量|Weights'], 0, '小灯走到哪格，就播哪格的声音。|The light steps along and plays each marked box.'],
      ['手指按下软垫，谁先“知道”？|What notices your finger on a pad?', ['喇叭|The speaker', '压力传感器|A pressure sensor', '电线的颜色|The colour of the wire'], 1, '它把力气变成电信号。|It turns force into an electrical signal.'],
      ['鼓机的一大特点是什么？|What is a drum machine good at?', ['会走路|Walking', '要用水|Using water', '拍子非常准，可以一直重复|Repeating a beat with exact timing'], 2, '所以很适合跳舞的音乐。|That makes it perfect for dance music.']
    ],
    wiki: ['Drum machine', '鼓機'], media: 'drum machine beat',
    base: 33, voice: DM[0][3],
    pads: DM.map(function (d) { var o = { k: d[0], n: d[1], v: d[3] }; if (d[4]) o.m = d[4]; return o; }),
    adj: { kind: 'size', n: '音高旋钮（模拟的鼓大小）|Tune knob (virtual drum size)' },
    tune: { n: '节奏示范（电子舞曲节拍）|Rhythm demo (electro beat)', bpm: 116, seq: 'kick:.5 hat:.25 hat:.25 clap:.5 hat:.5 hat:.25 kick:.25 kick:.5 clap:.5 open:.5 kick:.5 bell:.25 bell:.25 snare:.5 conga:.5 kick:.25 kick:.25 rim:.5 snare:.5 shaker:.25 shaker:.25 kick:.5 hat:.5 clap:.5 bell:.5 tom3:.25 tom3:.25 tom2:.25 tom2:.25 tom1:.5 zap:.5 kick:.5 crash:1.5' },
    chain: ['手指按垫|Finger on pad', '传感器和芯片|Sensor & chip', '音序器|Sequencer', '喇叭发声|Loudspeaker', '调音色|Shape the sound'],
    view: { cam: [0.6, 4.5, 4.5], at: [0.02, 0.62, -0.1] },
    steps: [
      { c: '手指敲软垫，每一格是一种鼓声。|Fingers tap the soft pads; each one is a different drum.', chain: 0 },
      { c: '被敲的软垫亮起来。底下的传感器量出力气，芯片立刻做出声音，屏幕画出它的波形。|The pad you hit lights up. A sensor below measures the force, a chip makes the sound at once, and the screen draws its wave.', chain: 1, cam: [0.4, 3.2, 3.0], at: [0.1, 0.4, 0.0] },
      { c: '打开看：软垫下是传感器，信号（黄点）跑进芯片，再沿电线去喇叭。上面一排小灯就是音序器在走格子。|Look inside: sensors under the pads send signals (yellow dots) to the chip, then along the cable to the speaker. The row of lights is the sequencer stepping along.', chain: 2, xray: true, cam: [0.5, 4.2, 4.1], at: [0.02, 0.6, -0.1] },
      { c: '低低的底鼓让喇叭纸盆动得最大，高高的镲声只让它微微颤。|A deep kick moves the speaker cone the most; a high hi-hat only makes it tremble.', chain: 3 },
      { c: '转动音高旋钮，鼓就变大变小。用十六种声音编一段自己的节奏吧！|Turn the tune knob and the drums grow or shrink. Make your own beat with sixteen sounds!', chain: 4 }
    ],
    build: function (K, S) {
      var body = K.m.plastic('#d9d5cb'), dark = K.m.plastic('#2a2c31');
      K.stage({ paint: '#dcd8e4', floor: '#7d5a42', kind: 'wood', wall: -2.3 });
      var g = K.group([0, 0, 0.45]); g.rotation.set(0, -0.16, 0);
      /* wedge-shaped case, higher at the back */
      K.body([[-1.15, 0.04], [1.15, 0.04], [1.15, 0.2], [1.1, 0.25], [-1.08, 0.53], [-1.15, 0.5]], 2.9, body, body, null, { p: g, ry: -PI / 2, bevel: 0.03, shell: true });
      [-1.47, 1.47].forEach(function (x) { K.body([[-1.17, 0.02], [1.18, 0.02], [1.18, 0.24], [1.1, 0.3], [-1.1, 0.59], [-1.18, 0.55]], 0.08, K.mat.rosewood(), K.mat.rosewood(), [x, 0, 0], { p: g, ry: -PI / 2, bevel: 0.015 }); });
      var tp = K.group([0, 0.392, 0], { p: g }); tp.rotation.x = 0.128;
      K.box(2.8, 0.03, 0.72, dark, [0, 0.0, -0.72], { p: tp, shell: true, r: 0.01 }); K.box(1.76, 0.03, 1.36, dark, [0.5, 0.0, 0.36], { p: tp, shell: true, r: 0.01 });
      var pd = pads16(K, 4, 0.32, 0.035, 0.09, [0.5, 0.055, 0.36], tp, { col: function (c, r) { return DM[r * 4 + c][2]; } });
      pd.forEach(function (q, i) { q.m.color.set('#3a3a3e').lerp(new T.Color(DM[i][2]), 0.45); K.play(q.b, i); if (q.r > 1) K.shell(q.b); });

      /* sixteen step buttons with lights along the bottom of the dark panel */
      var stp = [], mark = [0, 3, 4, 7, 10, 12, 14]; for (var i = 0; i < 16; i++) { var x = -1.26 + i * 0.168; K.box(0.125, 0.05, 0.16, K.m.plastic(['#e2533f', '#e9a13b', '#e8d9a0', '#f1ede2'][i >> 2]), [x, 0.03, -0.46], { p: tp, r: 0.015 }); var m = K.m.glow('#ff3b2f', 0.05); K.box(0.05, 0.02, 0.03, m, [x, 0.02, -0.575], { p: tp, r: 0.005 }); stp.push(m); }
      /* knobs and screen */
      var kn = []; for (i = 0; i < 8; i++) kn.push(knob(K, [-0.06 + (i % 4) * 0.24, 0.012, -0.96 + Math.floor(i / 4) * 0.21], 0.06, ['#e9e6de', '#e2533f'][i >> 2], tp)); var big = knob(K, [1.13, 0.012, -0.85], 0.14, '#e9a13b', tp, 0.13);
      K.box(0.98, 0.03, 0.44, K.m.black(), [-0.8, 0.012, -0.86], { p: tp });
      K.screen(0.9, 0.36, function (c, w, h) {
        c.fillStyle = '#17240f'; c.fillRect(0, 0, w, h); var on = Math.floor(S.t * 7.7) % 16; for (var i = 0; i < 16; i++) { c.fillStyle = mark.indexOf(i) >= 0 ? '#b7f36b' : 'rgba(183,243,107,.2)'; c.fillRect(14 + i * 30.5, h - 40, 25, i === on && S.step >= 1 ? 30 : 20); }
        c.strokeStyle = '#d7ff9a'; c.lineWidth = 4; c.beginPath(); var f = 0.05 + (S.pad || 0) % 16 * 0.05; for (var x = 0; x < w - 24; x += 2) c.lineTo(12 + x, h * 0.36 + Math.sin(x * f) * Math.exp(-x / 170) * h * 0.3 * Math.min(1, 0.12 + S.amp * 1.3) * (S.pad === 4 || S.pad === 5 ? rnd(x) : 1)); c.stroke();
      }, [-0.8, 0.032, -0.86], { p: tp, rx: -PI / 2 });
      /* left column: play / record buttons and a big wheel */
      var play = K.m.glow('#3ecf6b', 0.4); K.box(0.36, 0.06, 0.2, play, [-1.12, 0.03, 0.88], { p: tp, r: 0.02 }); K.box(0.36, 0.06, 0.2, K.m.plastic('#e2533f'), [-0.68, 0.03, 0.88], { p: tp, r: 0.02 });
      for (i = 0; i < 6; i++) K.box(0.24, 0.045, 0.1, K.m.plastic('#8d929b'), [-1.2 + (i % 3) * 0.3, 0.025, 0.42 + (i > 2 ? 0.19 : 0)], { p: tp, r: 0.015 }); K.cyl(0.25, 0.26, 0.05, dark, [-0.9, 0.03, 0.02], { p: tp }); K.cyl(0.07, 0.07, 0.02, K.m.plastic('#e9e6de'), [-0.8, 0.055, 0.1], { p: tp });
      /* X-ray: sensors, circuit board, chip */
      var ins = K.group([0, -0.17, 0], { p: tp }); K.box(2.7, 0.02, 2.0, K.m.plastic('#1f7a4a'), [0, 0, 0], { p: ins, r: 0 }); K.box(0.42, 0.07, 0.42, K.m.black(), [-0.75, 0.04, -0.2], { p: ins }); for (i = 0; i < 10; i++) [-0.24, 0.24].forEach(function (d) { K.box(0.022, 0.02, 0.05, K.m.chrome(), [-0.93 + i * 0.04, 0.02, -0.2 + d], { p: ins, r: 0 }); });
      for (i = 0; i < 14; i++) K.cyl(0.035, 0.035, 0.09, K.m.plastic(['#30465f', '#8a5a2a'][i % 2]), [-1.2 + rnd(i) * 0.9, 0.05, 0.2 + rnd(i + 5) * 0.65], { p: ins }); pd.forEach(function (q) { K.cyl(0.1, 0.1, 0.02, K.m.brass(), [q.b.position.x, 0.1, q.b.position.z], { p: ins }); K.rod([q.b.position.x, 0.1, q.b.position.z], [q.b.position.x, 0, q.b.position.z], 0.012, K.m.copper(), { p: ins }); }); K.onlyXray(ins);
      var cur = 0; pd.forEach(function (q, i) { K.flow([[q.b.position.x, 0.12, q.b.position.z], [q.b.position.x, 0.04, q.b.position.z], [-0.4, 0.05, q.b.position.z], [-0.6, 0.06, -0.2], [-0.75, 0.09, -0.2], [-0.75, 0.05, -1.0]], { p: ins, n: 18, size: 0.17, speed: 5, when: function (S) { return S.xray && cur === i && S.hitT < 0.7; } }); });
      /* speaker and cable */
      var sp = speaker(K, 0.92, 1.15, 0.62, [0.62, 0.58, -1.45], null, K.m.plastic('#3a3d45')); K.tube([[-0.62, 0.35, -0.75], [-0.7, 0.3, -1.05], [-0.45, 0.04, -1.3], [0.0, 0.04, -1.6], [0.2, 0.4, -1.78]], 0.024, K.m.rubber('#15171b'));
      var rh = tapper(K, tp, [0.66, 0.1, 0.2], 0.95), lh = tapper(K, tp, [0.02, 0.1, 0.52], 0.95, true);
      K.onHit(function (pad) { cur = pad.i; pd.forEach(function (q) { q.k *= 0.3; }); var q = pd[pad.i]; q.k = 1; (q.c < 2 ? lh : rh).tap([q.b.position.x, 0.1, q.b.position.z]); });
      K.on(function () { pd.forEach(function (q, i) { q.k *= Math.exp(-S.dt * 4); q.m.emissiveIntensity = 0.3 + q.k * 1.3; q.b.position.y = q.y - (i === cur && S.hitT < 0.14 ? 0.03 : 0); }); var on = S.step >= 1 ? Math.floor(S.t * 7.7) % 16 : -1; stp.forEach(function (m, i) { m.emissiveIntensity = i === on ? 2 : mark.indexOf(i) >= 0 ? 0.55 : 0.05; }); big.rotation.y = (S.adj - 1) * 4; kn[1].rotation.y = 0.9; kn[3].rotation.y = -0.7; kn[6].rotation.y = 1.3; });
      K.sound([0.62, 0.45, -1.1], { move: [-0.1, 0.45, 1.3], r0: 0.25, r1: 1.05 });
      tag(K, '打击垫|Pads', tp, [1.1, 0.12, 0.85]); tag(K, '音序器（16 格）|Sequencer (16 steps)', tp, [-1.0, 0.06, -0.5]); tag(K, '音高旋钮|Tune knob', tp, [1.13, 0.18, -0.85], { from: 4 });
      tag(K, '芯片|Chip', ins, [-0.75, 0.1, -0.2], { from: 2, to: 2, xray: true }); tag(K, '压力传感器|Pressure sensors', ins, [0.98, 0.12, 0.5], { from: 2, to: 2, xray: true });
    }
  });

  /* ================= GRID PAD CONTROLLER ================= */
  function pl(o) { return Object.assign({ type: 'synth', wave: 'saw', cut: 1900, res: 2, env: 3, fdecay: 0.14, attack: 0.004, release: 0.16, detune: 8, sub: 0.3, pluck: 0.5, level: 0.2 }, o || {}); }
  var LP = [['kick', '底鼓|Kick', null, DM[0][3], '#ff5a4a'], ['snare', '军鼓|Snare', null, DM[1][3], '#ff5a4a'], ['clap', '拍手|Clap', null, DM[2][3], '#ff5a4a'], ['hat', '踩镲|Hi-hat', null, DM[4][3], '#ffb02e'],
    ['B1', '低音 C2|Bass C2', 36, 0, '#8b5cf6'], ['B2', '低音 F2|Bass F2', 41, 0, '#8b5cf6'], ['B3', '低音 G2|Bass G2', 43, 0, '#8b5cf6'], ['B4', '低音 A2|Bass A2', 45, 0, '#8b5cf6'],
    ['c4', 'C4|C4', 60, 1, '#27b7f5'], ['d4', 'D4|D4', 62, 1, '#27b7f5'], ['e4', 'E4|E4', 64, 1, '#27b7f5'], ['g4', 'G4|G4', 67, 1, '#27b7f5'],
    ['a4', 'A4|A4', 69, 1, '#34d17a'], ['c5', 'C5|C5', 72, 1, '#34d17a'], ['d5', 'D5|D5', 74, 1, '#34d17a'], ['e5', 'E5|E5', 76, 1, '#34d17a']];
  var LV = [pl({ wave: 'square', cut: 700, env: 2.5, fdecay: 0.12, sub: 0.7, pluck: 0.6, level: 0.24 }), pl()];
  H.item({
    id: 'launchpad', fam: 'elec', region: 'eu', e: '🟪', n: '网格发光打击垫|Light-up grid controller',
    what: '六十四个会发光的方格。每一格都可以放一段声音，按下去就播；还能编出跟着音乐跑的灯光秀。|Sixty-four glowing squares. Each can hold a sound that plays when pressed, and the lights can put on a show that races along with the music.',
    how: '它自己不发声！手指压下去，方格底下的导电橡胶碰到电路板，就像接通一个小开关。它把“第几格、多大力”用数字信号经 USB 线告诉电脑，电脑里的软件再放出声音，同时回传信号，让小灯变颜色。|By itself it makes no sound! A press pushes conductive rubber onto the circuit board, closing a tiny switch. The grid tells a computer "which square, how hard" as numbers through a USB cable. Software in the computer plays the sound and sends a message back to change the colour of the lights.',
    nums: [['方格|Squares', '64 个（8×8）|64 (8×8)'], ['每格的灯|Light in each', '红绿蓝三色小灯|red, green and blue LEDs'], ['这里的声音|Sounds here', '16 种，方格分四区重复|16, repeated in four areas'], ['需要|Needs', '电脑或平板|a computer or tablet']],
    when: '约2000年代|about the 2000s', year: 2006, place: ['伦敦, 英国|London, UK', 51.51, -0.13],
    hist: '二十一世纪初，有音乐人自己动手做出发光的按钮方格，用来现场控制电脑里的音乐。2009年前后，工厂开始大量生产。网上的灯光秀视频让许多孩子和年轻人爱上了它。|In the early 2000s some musicians built their own light-up button grids to control computer music on stage. Around 2009 factories began making them in large numbers. Videos of light shows online then won over many children and young people.',
    famous: ['电子舞曲现场表演|Live electronic dance music', '网络上的灯光秀翻奏|Light-show covers on the internet', '课堂上的节奏和编曲活动|Rhythm and song-building activities in class'],
    facts: ['表演者要背下几百次按键的位置和顺序，像跳手指舞。|Performers memorise hundreds of presses, like a dance for the fingers.', '同一个方格今天可以是鼓，明天可以是猫叫，全看电脑里放了什么。|A square can be a drum today and a cat tomorrow: it depends on what is loaded in the computer.'],
    care: '用干软布擦，不要用酒精或水。插拔 USB 线时捏住插头，不要拉线。|Wipe with a dry soft cloth, not alcohol or water. Hold the plug, not the cable, when you unplug it.',
    quiz: [
      ['声音是哪里发出来的？|Where does the sound come from?', ['方格自己|The squares themselves', '电脑和喇叭|The computer and speaker', 'USB 线|The USB cable'], 1, '方格只负责“告诉”电脑。|The grid only tells the computer what to play.'],
      ['8×8 一共有多少格？|How many squares are in an 8×8 grid?', ['16', '88', '64'], 2, '八行，每行八个。|Eight rows of eight.'],
      ['方格下面是什么让它感觉到手指？|What lets a square feel your finger?', ['导电橡胶碰到电路板|Conductive rubber touching the board', '一只小虫|A tiny insect', '水|Water'], 0, '一碰就像接通了开关。|Touching closes a switch.']
    ],
    wiki: ['MIDI controller', 'MIDI控制器'], media: 'grid controller electronic music performance',
    base: 60, voice: LV[1],
    pads: LP.map(function (d) { var o = { k: d[0], n: d[1], v: d[2] ? LV[d[3]] : d[3], dur: d[2] ? 0.7 : undefined }; if (d[2]) o.m = d[2]; return o; }),
    adj: { kind: 'filter' },
    tune: { n: '原创小段（鼓、低音和旋律）|Original phrase (drums, bass and tune)', bpm: 112, seq: 'kick:.5 c4:.5 e4:.5 g4:.5 clap:.5 a4:.5 g4:.5 e4:.5 B2:.5 a4:.5 c5:.5 a4:.5 clap:.5 g4:.5 e4:.5 hat:.5 kick:.5 d4:.5 g4:.5 a4:.5 snare:.5 d5:.5 c5:.5 a4:.5 B3:.5 g4:.5 e4:.5 d4:.5 clap:.25 clap:.25 hat:.5 c5:.5 e5:.5 B1:2' },
    chain: ['手指按格|Finger presses', '触点接通|Contact closes', '数字信号|Digital message', '电脑发声|Computer plays', '改变音色|Shape the tone'],
    view: { cam: [0.5, 4.9, 4.7], at: [0.02, 0.55, 0.02] },
    steps: [
      { c: '手指按下发光的方格，像玩游戏机一样。|Fingers press the glowing squares, like playing a game.', chain: 0 },
      { c: '方格一按就亮，灯光像水波一样散开。灯光和声音都是电脑同时安排的。|A pressed square lights up and colour spreads like ripples. The computer arranges light and sound together.', chain: 1, cam: [0.3, 3.4, 2.7], at: [0.0, 0.25, 0.35] },
      { c: '打开看：橡胶垫底下有触点和三色小灯。信号（黄点）沿 USB 线跑进电脑，声音是电脑做的。|Look inside: contacts and three-colour LEDs sit under the rubber. Signals (yellow dots) run along the USB cable to the computer, which makes the sound.', chain: 2, xray: true, cam: [0.5, 4.3, 3.9], at: [0.02, 0.6, -0.2] },
      { c: '声音从电脑连着的喇叭传出来。拔掉电脑，方格就“哑”了。|The sound comes from the loudspeakers joined to the computer. Unplug it and the grid falls silent.', chain: 3 },
      { c: '红色是鼓，紫色是低音，蓝色和绿色是旋律。拉动滤波器，让声音变暗或变亮！|Red squares are drums, purple is bass, blue and green play the tune. Move the filter to make the sound darker or brighter!', chain: 4 }
    ],
    build: function (K, S) {
      var blk = K.m.plastic('#1f2126'), gry = K.m.metal('#aeb4bd');
      K.stage({ paint: '#cfd3e2', floor: '#6e5546', kind: 'wood', wall: -2.4 });
      var g = K.group([0, 0, 0.6]); g.rotation.y = -0.14;
      K.box(2.62, 0.2, 2.62, blk, [0, 0.14, 0], { p: g, r: 0.07, shell: true }); K.box(2.5, 0.02, 2.5, K.m.matte('#15161a'), [0, 0.24, 0], { p: g, r: 0.008, shell: true });
      [-1, 1].forEach(function (x) { [-1, 1].forEach(function (z) { K.cyl(0.1, 0.1, 0.05, K.m.rubber(), [x, 0.02, z], { p: g }); }); });
      var W0 = 0.262, X0 = -0.12, Z0 = 0.12;
      var pd = pads16(K, 8, W0, 0.036, 0.075, [X0, 0.275, Z0], g, { col: function (c, r) { return LP[(r % 4) * 4 + c % 4][4]; } });
      pd.forEach(function (q) { q.i = (q.r % 4) * 4 + q.c % 4; q.base = new T.Color(LP[q.i][4]); q.m.color.set('#101114').lerp(q.base, 0.3); q.w = 0; K.play(q.b, q.i); if (q.r > 3) K.shell(q.b); });
      /* round function buttons along the top and right */
      var fn = []; for (var i = 0; i < 8; i++) { [[X0 + (i - 3.5) * W0, Z0 - 4.62 * W0 + 0.0], [X0 + 4.6 * W0, Z0 - (i - 3.5) * W0]].forEach(function (p, k) { var m = K.m.glow(k ? '#7f8796' : '#c98a1e', 0.12); K.cyl(0.085, 0.09, 0.06, m, [p[0], 0.265, p[1]], { p: g, seg: 24 }); fn.push(m); }); }
      /* X-ray: board, contacts, LEDs, processor */
      var ins = K.group([0, 0.12, 0], { p: g }); K.box(2.46, 0.02, 2.46, K.m.plastic('#1d5f8a'), null, { p: ins, r: 0 }); var one = new T.CylinderGeometry(0.07, 0.07, 0.014, 16), l2 = new T.BoxGeometry(0.03, 0.03, 0.03), cs = [], ls = [[], [], []]; pd.forEach(function (q) { var p = q.b.position; cs.push({ p: [p.x, 0.02, p.z] }); for (var k = 0; k < 3; k++) ls[k].push({ p: [p.x + (k - 1) * 0.045, 0.045, p.z - 0.02] }); });
      many(K, one, K.m.brass(), cs, ins); ['#ff4a3a', '#3ad36b', '#3a8cff'].forEach(function (c, k) { many(K, l2, K.m.glow(c, 0.9), ls[k], ins); }); K.box(0.3, 0.05, 0.3, K.m.black(), [1.08, 0.03, -1.08], { p: ins }); K.onlyXray(ins);
      /* laptop behind, with the clip grid on its screen */
      var lp = K.group([-0.5, 0, -1.38]); lp.rotation.y = 0.14; K.box(1.75, 0.07, 1.05, gry, [0, 0.06, 0.05], { p: lp, r: 0.025, shell: true }); K.box(1.5, 0.012, 0.5, K.m.black(), [0, 0.098, 0.0], { p: lp, r: 0.004 }); K.box(0.5, 0.012, 0.26, K.m.metal('#bcc2ca'), [0, 0.098, 0.42], { p: lp, r: 0.004 });
      for (i = 0; i < 48; i++) K.box(0.1, 0.014, 0.09, K.m.plastic('#3b3f47'), [-0.67 + (i % 12) * 0.122, 0.106, -0.18 + Math.floor(i / 12) * 0.12], { p: lp, r: 0.004, cast: false });
      var sc = K.group([0, 0.1, -0.46], { p: lp }); sc.rotation.x = -0.28; K.box(1.75, 1.15, 0.045, gry, [0, 0.58, 0], { p: sc, r: 0.02 });
      K.screen(1.63, 1.02, function (c, w, h) {
        c.fillStyle = '#1b1e26'; c.fillRect(0, 0, w, h); for (var i = 0; i < 16; i++) { var on = S.pad === i ? Math.min(1, S.amp * 1.5) : 0; c.globalAlpha = 0.35 + 0.65 * on; c.fillStyle = LP[i][4]; c.fillRect(20 + (i % 4) * 58, h - 62 - Math.floor(i / 4) * 52, 52, 45); } c.globalAlpha = 1;
        c.fillStyle = '#0e1016'; c.fillRect(270, 24, 222, 150); c.strokeStyle = '#7fe3ff'; c.lineWidth = 4; c.beginPath(); var sm = 1 / (0.6 + S.adj); for (var x = 0; x < 214; x += 2) c.lineTo(274 + x, 99 + (Math.sin(x * 0.12 + S.t * 9) + Math.sin(x * 0.36 + S.t * 9) * (0.5 - sm * 0.45)) * 45 * Math.min(1, S.amp * 1.3)); c.stroke(); for (i = 0; i < 8; i++) { c.fillStyle = i < 6 ? '#3ad36b' : '#ffb02e'; var b = Math.max(0.05, S.amp * (0.5 + 0.5 * Math.sin(S.t * (7 + i) + i))); c.fillRect(276 + i * 27, h - 24 - b * 100, 20, b * 100); }
      }, [0, 0.58, 0.026], { p: sc });
      /* USB cable and speaker */
      var usb = [[1.0, 0.14, -0.62], [1.05, 0.1, -0.95], [0.75, 0.04, -1.1], [0.42, 0.07, -1.2]]; K.tube(usb, 0.022, K.m.rubber('#e9ecf0')); K.box(0.16, 0.05, 0.09, K.m.white(), [0.43, 0.075, -1.2]); var sp = speaker(K, 0.66, 0.95, 0.5, [1.02, 0.48, -1.62], null, K.m.plastic('#2c3038')); sp.g.rotation.y = -0.15;
      K.flow([[0.4, 0.3, 0.6], [0.95, 0.2, 0.0]].concat(usb).concat([[-0.4, 0.15, -1.3]]), { n: 26, size: 0.16, speed: 3.5, when: function (S) { return S.xray && S.hitT < 0.9; } });
      var rh = tapper(K, g, [0.35, 0.33, 0.3], 0.82), lh = tapper(K, g, [-0.55, 0.33, 0.6], 0.82, true), src = pd[0], n = 0, cur = 0;
      K.onHit(function (pad) { cur = pad.i; var c = pad.i % 4, r = Math.floor(pad.i / 4), right = c >= 2; n++; src = pd[(r + (n % 3 === 2 ? 4 : 0)) * 8 + c + (right ? 4 : 0)]; (right ? rh : lh).tap([src.b.position.x, 0.32, src.b.position.z]); });
      K.on(function () {
        var t = S.hitT, col = LP[cur][4], R = t * 11;
        pd.forEach(function (q) { var d = Math.hypot(q.c - src.c, q.r - src.r), e = Math.exp(-Math.pow(d - R, 2) * 1.1) * Math.exp(-t * 1.5); if (q === src && t < 0.5) e = 1.2; q.m.emissive.copy(q.base); if (e > 0.04) q.m.emissive.lerp(tmpC.set(col), Math.min(1, e * 1.5)); q.m.emissiveIntensity = 0.5 + e * 1.1; q.b.position.y = q.y - (q === src && t < 0.14 ? 0.03 : 0); });
        fn.forEach(function (m, i) { m.emissiveIntensity = 0.1 + (i % 8 === Math.floor(S.t * 3.7) % 8 && S.step >= 1 ? 0.8 : 0); });
      });
      K.sound([1.02, 0.4, -1.32], { move: [-0.2, 0.45, 1.2], r0: 0.18, r1: 0.95 });
      tag(K, '发光方格|Light-up squares', g, [-0.9, 0.34, 0.9]); tag(K, '电脑|Computer', sc, [-0.3, 1.15, 0]); tag(K, 'USB 线|USB cable', g, [0.95, 0.2, -1.5], { from: 2, to: 3 }); tag(K, '喇叭|Loudspeaker', sp.g, [0, 0.45, 0.28], { from: 3 });
      tag(K, '触点|Contacts', ins, [-0.3, 0.06, 0.5], { from: 2, to: 2, xray: true }); tag(K, '三色小灯|RGB LEDs', ins, [0.6, 0.08, 0.1], { from: 2, to: 2, xray: true });
    }
  });
  var tmpC = new T.Color();
})();
