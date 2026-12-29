/* Plucked strings of the world: guitar, electric guitar, bass, ukulele, banjo, mandolin, harp, sitar, veena, sape,
   gambus, oud, kora, koto. Instruments are modelled lying along their own y axis (neck up, strings facing +z) and then
   posed; each has its own body, head and fittings. */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360;
  var PI = Math.PI, rnd = H.rnd, clamp = H.clamp, DS = { side: T.DoubleSide };

  /* ---------- drawing textures once ---------- */
  var TC = {};
  function ctex(k, w, h, draw) {
    if (TC[k]) return TC[k];
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; t.wrapS = t.wrapT = T.RepeatWrapping; t.userData.shared = true;
    return (TC[k] = t);
  }
  function varnish(map, o) { return new T.MeshPhysicalMaterial(Object.assign({ map: map, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1 }, o || {})); }

  /* ---------- posing: the instrument's own frame has y along the neck from 0 to len ---------- */
  function pose(K, len, at, rx, ry, rz) {
    var o = K.group(at); o.rotation.set(rx, ry, rz);
    var g = K.group([0, -len / 2, 0], { p: o }); g.outer = o;
    return g;
  }
  /* a display stand: heavy foot, post and a padded cup behind the body point `lp` (instrument frame) */
  function stand(K, g, lp, base, o) {
    o = o || {};
    g.outer.updateMatrixWorld(true);
    var w = g.localToWorld(new T.Vector3(lp[0], lp[1], lp[2])), m = o.mat || K.m.black();
    var back = new T.Vector3(0, 0, -1).transformDirection(g.matrixWorld), q = w.clone().addScaledVector(back, 0.3);
    var bx = base ? base[0] : q.x, bz = base ? base[1] : q.z - 0.1;
    K.lathe([[0, 0.07], [0.3, 0.06], [0.46, 0.035], [0.48, 0]].reverse(), m, [bx, 0.005, bz]);
    K.rod([bx, 0.05, bz], [bx, q.y - 0.2, bz], 0.034, m);
    K.tube([[bx, q.y - 0.22, bz], [bx, q.y - 0.06, bz + (q.z - bz) * 0.3], [q.x, q.y, q.z], [w.x, w.y, w.z]], 0.03, m);
    var c = K.cyl(0.13, 0.1, 0.05, K.m.rubber('#3a3f46'), null); c.position.copy(w); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), back.negate());
  }

  /* ---------- shapes ---------- */
  /* a rounded back: prof = [[y, half width, depth, z of the rim], ...]; ribs of alternating woods; e < 1 = squarer */
  function bowl(K, prof, o) {
    var cv = new T.CatmullRomCurve3(prof.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); }), false, 'centripetal');
    var zc = function (y) { for (var i = 1; i < prof.length; i++) if (y <= prof[i][0]) { var a = prof[i - 1], b = prof[i], u = (y - a[0]) / ((b[0] - a[0]) || 1); return (a[3] || 0) + ((b[3] || 0) - (a[3] || 0)) * u; } return prof[prof.length - 1][3] || 0; };
    var N = o.n || 48, ribs = o.ribs || 1, per = Math.max(2, Math.round(28 / ribs)), e = o.e || 1, pts = cv.getPoints(N), out = [];
    var pw = function (v) { return (v < 0 ? -1 : 1) * Math.pow(Math.abs(v), e); };
    o.mats.forEach(function (mat, mi) {
      var pos = [], uv = [], idx = [];
      for (var r = mi; r < ribs; r += o.mats.length) {
        var base = pos.length / 3;
        for (var i = 0; i <= N; i++) for (var j = 0; j <= per; j++) {
          var t = PI * (r + j / per) / ribs, p = pts[i], bul = 1 + (o.puff || 0) * Math.sin(PI * j / per), w = Math.max(0, p.y), d = Math.max(0, p.z);
          pos.push(pw(Math.cos(t)) * w * bul, p.x, zc(p.x) - pw(Math.sin(t)) * d * bul);
          uv.push((o.uvx || 1.3) * t * 0.35 + r * 0.37, p.x * 0.6);
        }
        for (var a = 0; a < N; a++) for (var b = 0; b < per; b++) { var k = base + a * (per + 1) + b, q = k + per + 1; idx.push(k, k + 1, q, k + 1, q + 1, q); }
      }
      var g = new T.BufferGeometry(); g.setIndex(idx);
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
      out.push(K.mesh(g, mat, null, { p: o.p, shell: o.shell }));
    });
    return out;
  }
  /* thin bent sides following an outline, from z0 to z1 */
  function rim(K, pts, z0, z1, mat, o) {
    var n = pts.length, pos = [], uv = [], idx = [], L = 0;
    for (var i = 0; i <= n; i++) { var p = pts[i % n]; if (i) { var q = pts[i - 1]; L += Math.hypot(p[0] - q[0], p[1] - q[1]); } pos.push(p[0], p[1], z0, p[0], p[1], z1); uv.push(0, L * 0.6, 0.3, L * 0.6); }
    for (var a = 0; a < n; a++) { var k = a * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    var g = new T.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    return K.mesh(g, mat, null, o);
  }
  function line(K, pts, z, r, mat, p) { return K.tube(pts.concat([pts[0]]).map(function (q) { return [q[0], q[1], z]; }), r, mat, { p: p, seg: 120, sides: 6 }); }
  function ring(K, r0, r1, mat, pos, p) { return K.mesh(new T.RingGeometry(r0, r1, 56, 1), mat, pos, { p: p, cast: false }); }
  function trap(y0, w0, y1, w1) { return [[-w0, y0], [w0, y0], [w1, y1], [-w1, y1]]; }
  function fretY(ny, by, n) { return by + (ny - by) * Math.pow(2, -n / 12); }
  function frets(K, p, ny, by, list, half, z, mat, r) { list.forEach(function (n) { var y = fretY(ny, by, n), h = half(y); K.rod([-h, y, z], [h, y, z], r || 0.008, mat, { p: p, cast: false }); }); }
  /* glowing rings that spread over a sounding plate */
  function ripple(K, p, pos, R, col) {
    var ms = [0, 1, 2].map(function () { var m = new T.Mesh(new T.TorusGeometry(R, 0.008, 5, 56), new T.MeshBasicMaterial({ color: col || '#ff8a1f', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); m.position.set(pos[0], pos[1], pos[2]); p.add(m); return m; });
    K.on(function (S) { ms.forEach(function (m, i) { var u = H.frac(S.t * 1.3 + i / 3); m.scale.setScalar(0.15 + u * 0.85); m.material.opacity = Math.min(1, S.amp * 1.2) * 0.8 * (1 - u); m.visible = S.amp > 0.03; }); });
  }
  /* wooden friction peg: shaft from a to b and a flat leaf-shaped head */
  function peg(K, p, a, dir, len, mat, o) {
    o = o || {}; var s = o.s || 1, g = K.group(a, { p: p }); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dir[0], dir[1], dir[2]).normalize());
    K.cyl(0.018 * s, 0.026 * s, len, mat, [0, len / 2, 0], { p: g, seg: 12 });
    if (o.round) { K.lathe([[0.02, 0], [0.05, 0.03], [0.062, 0.08], [0.04, 0.13], [0, 0.14]].map(function (q) { return [q[0] * s, q[1] * s]; }), mat, [0, len, 0], { p: g, seg: 14 }); if (o.tip) K.ball(0.018 * s, o.tip, [0, len + 0.145 * s, 0], { p: g }); }
    else K.ball(0.07, mat, [0, len + 0.055 * s, 0], { p: g, s: o.thinY ? [1.0 * s, 1.0 * s, 0.32 * s] : [0.32 * s, 1.0 * s, 1.0 * s] });
    return g;
  }

  /* ---------- hands ---------- */
  /* a hand lying over the strings; ang = direction its arm goes (0 = to the right, PI = to the left) */
  function hand(K, p, pos, kind, ang, s, o) {
    o = o || {};
    var g = K.group(pos, { p: p }); g.rotation.z = ang;
    var t = K.group(null, { p: g }); t.rotation.y = -(o.lift == null ? 0.25 : o.lift);
    var h = K.hand([0, 0, 0], { pose: kind, p: t, s: s, left: o.left }); h.rotation.x = PI / 2;
    g.h = h; return g;
  }

  /* ---------- strings, both hands and tap targets of a lute-type instrument ----------
     o = {id, top:[[x,y,z]..], bot:[..], open:[midi..], r:[..], mats:[..], pair: gap of doubled courses, frets: highest fret, drone:[string indexes only played open],
          lh:{x, z, s, ang}, rh:{y, pose, ang, s, pick:mesh maker, z}, tap:{y0,y1}} */
  function strings(K, S, g, o) {
    var n = o.open.length, all = o.open.map(function (_, i) {
      var a = o.top[i], b = o.bot[i], opt = { p: g, amp: o.amp || 0.038, damp: o.damp || 2, dir: [1, 0, 0], phase: i };
      var list = [K.string(a, b, o.r[i], o.mats[i], opt)];
      if (o.pair && (!o.single || o.single.indexOf(i) < 0)) list.push(K.string([a[0] + o.pair, a[1], a[2]], [b[0] + o.pair, b[1], b[2]], o.r[i], o.mats[i], { p: g, amp: o.amp || 0.038, damp: o.damp || 2, dir: [1, 0, 0], phase: i + 0.6 }));
      return list;
    });
    function pick(m) {
      var best = -1, bf = 999;
      for (var i = 0; i < n; i++) { var f = m - o.open[i]; if (f < 0 || f > (o.frets || 24)) continue; if (o.drone && o.drone.indexOf(i) >= 0 && f > 0) continue; if (f < bf) { bf = f; best = i; } }
      if (best < 0) { best = 0; for (var j = 1; j < n; j++) if (o.open[j] < o.open[best]) best = j; bf = 0; }
      return { s: best, f: bf, u: 1 - Math.pow(2, -bf / 12) };
    }
    function at(q) { var a = o.top[q.s], b = o.bot[q.s]; return [a[0] + (b[0] - a[0]) * q.u, a[1] + (b[1] - a[1]) * q.u, a[2] + (b[2] - a[2]) * q.u]; }
    /* tap targets: every note at its place on the neck, and every open string over the body */
    var item = H.byId[o.id], gap = n > 1 ? Math.abs(o.bot[1][0] - o.bot[0][0]) : 0.1;
    H.padsOf(item).forEach(function (p) { var q = pick(p.m); if (!q.f) return; var c = at(q), h = Math.abs(o.top[q.s][1] - o.bot[q.s][1]) * Math.pow(2, -q.f / 12) * 0.12; K.hitBox(Math.max(0.05, gap * 0.95), Math.max(0.07, h), 0.05, [c[0], c[1] + h * 0.4, c[2]], { m: p.m }, { p: g }); });
    o.open.forEach(function (m, i) { var b = o.bot[i], t = o.tap || [b[1], b[1] + 0.8]; K.hitBox(Math.max(0.05, gap * 0.95), t[1] - t[0], 0.06, [b[0], (t[0] + t[1]) / 2, b[2]], { m: m }, { p: g }); });

    var L = o.lh, R = o.rh, lh = null, rh = null, cur = pick(S.note), dir = 1;
    if (L) lh = hand(K, g, [0, 0, 0], L.pose || 'curl', L.ang || 0.12, L.s || 0.9, L);
    if (R) { rh = hand(K, g, [0, R.y, R.z || o.bot[0][2] + 0.04], R.pose || 'curl', R.ang == null ? PI + 0.35 : R.ang, R.s || 0.95, R); if (R.tool) R.tool(rh); K.shell(rh); }
    var gx = 0, gy = 0, gz = 0;
    function goal() { var c = at(cur); gx = c[0]; gy = cur.f ? c[1] + (L ? (L.dy || 0) : 0) : c[1] - (L && L.rest != null ? L.rest : 0.25); gz = c[2] + (cur.f ? 0.03 : 0.14); }
    goal(); if (lh) lh.position.set(gx, gy, gz);
    K.onHit(function (pad) {
      if (pad.m == null) return;
      cur = pick(pad.m); goal(); dir = -dir;
      all.forEach(function (l, i) { l.forEach(function (s) { if (i === cur.s) { s.stop(cur.u); s.pluck(S.amp); } else if (!(o.drone && o.drone.indexOf(i) >= 0)) s.a *= 0.4; }); });
      if (o.hit) o.hit(cur, pad);
    });
    K.on(function () {
      var k = S.force ? 1 : Math.min(1, S.dt * 14);
      if (lh) { lh.position.x += (gx + (L.dx || 0) - lh.position.x) * k; lh.position.y += (gy - lh.position.y) * k; lh.position.z += (gz - lh.position.z) * k; }
      if (rh) {
        var b = o.bot[cur.s], a = o.top[cur.s], u = (R.y - b[1]) / (a[1] - b[1]), sx = b[0] + (a[0] - b[0]) * u, w = S.hitT < 0.45 ? Math.sin(PI * S.hitT / 0.45) * 0.09 * (R.updown ? dir : 1) : 0;
        if (R.trem && S.amp > 0.08) w = Math.sin(S.t * 2 * PI * R.trem) * 0.05;
        rh.position.x += (sx - 0.03 + w - rh.position.x) * (S.force ? 1 : Math.min(1, S.dt * 30));
        rh.position.z = (R.z || b[2] + 0.04) + (S.hitT < 0.45 ? Math.abs(w) * 0.6 : 0);
      }
    });
    return { all: all, lh: lh, rh: rh, pick: pick, at: at };
  }
  /* a little plectrum held at the fingertips */
  function plec(K, col) { return function (rh) { var m = K.extrude([[-0.05, 0.06], [0.05, 0.06], [0.035, -0.03], [0, -0.07], [-0.035, -0.03]], 0.014, K.m.gloss(col || '#d2622a'), [0.0, 0, -0.03], { p: rh, bevel: 0.004 }); m.rotation.set(PI / 2, 0.5, 0); }; }

  function onAmp(S) { return S.amp > 0.04; }

  /* ================= GUITAR (classical, nylon strings) ================= */
  H.item({
    id: 'guitar', fam: 'pluck', region: 'eu', e: '🎸', n: '吉他|Guitar',
    what: '六根弦、“8”字形的木头琴身，全世界最流行的乐器之一。这里是用尼龙弦的古典吉他。|Six strings on a wooden body shaped like a figure 8: one of the most popular instruments in the world. This is a classical guitar with nylon strings.',
    how: '手指拨弦，弦就来回振动。弦太细，自己推不动多少空气，所以振动要经过琴码传给薄薄的云杉面板。面板像一张大薄片一样抖动，琴箱里的空气也从音孔进进出出，声音就变响了。左手把弦按在品丝上，弦变短，音就变高；每往上一品高半个音。|A finger sets the string swinging. A thin string moves very little air by itself, so the bridge passes the shaking to the thin spruce top. The top flexes like a big sheet and the air in the body pumps in and out of the sound hole, which makes it loud. Pressing a string against a fret makes it shorter and the note higher: each fret is one semitone.',
    nums: [['弦数|Strings', '6 根|6'], ['定弦|Tuning', 'E2 A2 D3 G3 B3 E4'], ['音域|Range', '约 E2–B5|about E2–B5'], ['弦长|String length', '约 65 cm|about 65 cm']],
    when: '约1850年定型|modern shape about 1850', year: 1850, place: ['阿尔梅里亚, 西班牙|Almería, Spain', 36.84, -2.46],
    hist: '吉他的前身是文艺复兴时期西班牙的比维拉琴和小型的四组弦吉他。十九世纪中叶，西班牙制琴师托雷斯加大琴身、改进面板里的扇形音梁，定下了今天古典吉他的样子。钢弦民谣吉他后来在美国发展起来。|Its forerunners were the Spanish vihuela and the small four-course guitar of the Renaissance. In the mid 1800s the Spanish maker Antonio de Torres enlarged the body and refined the fan-shaped braces under the top, setting the pattern for today\'s classical guitar. Steel-string guitars developed later in the United States.',
    famous: ['《阿尔罕布拉宫的回忆》（塔雷加）|Recuerdos de la Alhambra (Francisco Tárrega)', '《阿兰胡埃斯协奏曲》（罗德里戈）|Concierto de Aranjuez (Joaquín Rodrigo)', '《大霍塔舞曲》（塔雷加）|Gran Jota (Francisco Tárrega)'],
    facts: ['音孔周围的花纹叫“玫瑰花饰”，常用许多小木条拼成。|The pattern around the sound hole is called a rosette, often built from many tiny pieces of coloured wood.', '第十二品正好在弦的正中间，按下去音高八度。|The 12th fret sits exactly halfway along the string, so it gives a note one octave higher.'],
    care: '不弹时放进琴盒，避免暴晒、冷气直吹和太潮湿。弹完用软布擦弦；尼龙弦声音变闷就该换了。|Keep it in its case, away from hot sun, direct air-conditioning and damp. Wipe the strings with a soft cloth and change them when they sound dull.',
    quiz: [
      ['吉他的声音主要靠什么变响？|What makes a guitar loud?', ['琴弦自己|The strings alone', '面板和琴箱里的空气|The top and the air in the body', '弦钮|The tuning pegs'], 1, '弦带动面板，面板再推动许多空气。|The strings drive the top, and the top moves lots of air.'],
      ['往上按一品，音会怎样？|What happens when you go up one fret?', ['高半个音|Up one semitone', '低半个音|Down one semitone', '高八度|Up an octave'], 0, '每一品把弦缩短约十八分之一。|Each fret shortens the string by about one eighteenth.'],
      ['普通吉他有几根弦？|How many strings does a standard guitar have?', ['四根|Four', '六根|Six', '十三根|Thirteen'], 1, '从低到高是 E A D G B E。|From low to high they are E A D G B E.']
    ],
    wiki: ['Classical guitar', '古典吉他'], media: 'classical guitar', rec: 'File:Recuerdos de la Alhambra.ogg',
    voice: { type: 'pluck', decay: 3.2, bright: 0.42, pos: 0.2, damp: 0.38, body: [[102, 7, 1.3], [205, 7, 1.2], [390, 5, 0.6], [1100, 3, 0.3]], click: 0.12, clickF: 1800 },
    range: [40, 83], key: 0, padFrom: 48, base: 60, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '《绿袖子》（英国民歌）|Greensleeves (English folk song)', bpm: 150, seq: 'A3 C4:2 D4 E4:1.5 F4:.5 E4 D4:2 B3 G3:1.5 A3:.5 B3 C4:2 A3 A3:1.5 G#3:.5 A3 B3:2 G#3 E3:3' },
    chain: ['手指拨弦|Finger', '琴弦振动|String', '琴码与面板|Bridge & top', '琴箱空气|Air in body', '音孔传出|Sound hole'],
    view: { cam: [0.45, 2.25, 5.35], at: [0.05, 1.9, 0] },
    steps: [
      { c: '右手拨弦，左手把弦按在品丝上。|The right hand plucks a string while the left hand presses it against a fret.', chain: 0 },
      { c: '弦来回振动。左手按住的地方到琴码之间的一段在动。|The string swings to and fro between the pressed fret and the bridge.', chain: 1, cam: [-0.2, 2.3, 3.4], at: [0.0, 1.85, 0] },
      { c: '琴码带动薄薄的面板。面板底下的木条叫音梁，让它又轻又结实。|The bridge rocks the thin top. Wooden braces underneath keep it light but strong.', chain: 2, xray: true, cam: [-1.0, 1.9, 3.3], at: [-0.4, 1.25, 0] },
      { c: '琴箱里的空气一起共鸣，从音孔进进出出，声音传到耳朵里。|The air inside resonates, pumping in and out of the sound hole and on to your ears.', chain: 3, cam: [1.6, 2.2, 4.4], at: [-0.2, 1.5, 0] },
      { c: '按得离琴码越近，弦越短，音越高。点琴颈上的位置或音符按钮试试。|Press closer to the bridge and the string gets shorter and the note higher. Tap the neck or the note buttons.', chain: 4 }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat;
      K.stage({ kind: 'wood', paint: '#e6dccb', floor: '#a87a4c' });
      var g = pose(K, 3.5, [0.08, 1.95, 0.1], -0.05, 0.22, -0.52);
      var out = K.smooth(K.mirror([[0, 0], [0.32, 0.02], [0.56, 0.16], [0.645, 0.42], [0.59, 0.7], [0.44, 0.96], [0.41, 1.1], [0.465, 1.32], [0.475, 1.47], [0.38, 1.64], [0.16, 1.7], [0, 1.7]]), 150);
      var hole = 1.2, by = 0.56, ny = 2.83;
      /* back, bent sides, spruce top with a real hole */
      K.body(out, 0.035, W.rosewood(), W.rosewood(), [0, 0, -0.36], { p: g, shell: true });
      rim(K, out, -0.37, -0.02, W.rosewood(DS), { p: g, shell: true });
      var tg = K.group(null, { p: g }), buzz = K.vib(tg, { axis: 'z', amp: 0.012, damp: 2 });
      K.body(out, 0.03, W.spruce(), W.rosewood(), [0, 0, -0.015], { p: tg, holes: [[0, hole, 0.155]], bevel: 0.006, shell: true });
      line(K, out, 0.0, 0.012, W.ivory(), tg); line(K, out, -0.36, 0.012, W.ivory(), g);
      /* mosaic rosette */
      var ros = ctex('gros', 512, 512, function (c, w) {
        c.fillStyle = '#7a3a1c'; c.fillRect(0, 0, w, w); c.translate(w / 2, w / 2);
        for (var q = 0; q < 5; q++) for (var i = 0; i < 90; i++) { c.save(); c.rotate(i * PI * 2 / 90); c.fillStyle = [['#e8c98a', '#14321f', '#9c2f1d'], ['#14321f', '#e8c98a', '#1c1410']][q % 2][(i + q) % 3]; c.fillRect(185 + q * 12, -5, 11, 10); c.restore(); }
      });
      ring(K, 0.16, 0.255, new T.MeshStandardMaterial({ map: ros, roughness: 0.35 }), [0, hole, 0.003], tg);
      ring(K, 0.253, 0.262, W.ebony(), [0, hole, 0.005], tg); ring(K, 0.155, 0.166, W.ebony(), [0, hole, 0.005], tg);
      /* fan braces and the label inside (X-ray) */
      var br = K.group(null, { p: g });
      for (var f = -3; f <= 3; f++) K.rod([f * 0.05, 0.95, -0.05], [f * 0.15, 0.13, -0.05], 0.017, W.spruce(), { p: br });
      [[0.98, 0.42], [1.42, 0.45]].forEach(function (q) { K.box(q[1] * 2, 0.045, 0.06, W.spruce(), [0, q[0], -0.06], { p: br }); });
      [0.4, 0.95, 1.4].forEach(function (y) { K.box(0.86, 0.05, 0.03, W.mahogany(), [0, y, -0.33], { p: br }); });
      K.onlyXray(br);
      /* bridge */
      K.box(0.62, 0.1, 0.045, W.rosewood(), [0, by - 0.02, 0.02], { p: tg }); K.box(0.27, 0.022, 0.06, W.ivory(), [0, by, 0.045], { p: tg }); K.box(0.27, 0.035, 0.055, W.rosewood(), [0, by - 0.055, 0.035], { p: tg });
      /* neck, heel, ebony fingerboard, frets */
      bowl(K, [[1.62, 0.115, 0.32], [1.75, 0.11, 0.2], [1.9, 0.108, 0.11], [2.84, 0.1, 0.095]], { mats: [W.mahogany(DS)], p: g });
      K.body(trap(1.35, 0.128, ny, 0.108), 0.04, W.ebony(), W.ebony(), [0, 0, 0.02], { p: g, bevel: 0.004 });
      frets(K, g, ny, by, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18], function (y) { return 0.108 + (ny - y) * 0.0135; }, 0.042, W.silver(), 0.007);
      K.box(0.216, 0.03, 0.06, W.ivory(), [0, ny + 0.01, 0.03], { p: g });
      /* slotted head with rollers and geared tuners */
      var hd = K.group([0, ny + 0.02, 0.02], { p: g, rx: -0.24 });
      var ho = [[-0.11, 0], [0.11, 0], [0.165, 0.08], [0.16, 0.56], [0.1, 0.6], [0.05, 0.655], [0, 0.63], [-0.05, 0.655], [-0.1, 0.6], [-0.16, 0.56], [-0.165, 0.08]];
      K.body(ho, 0.085, W.rosewood(), W.mahogany(), [0, 0, -0.035], { p: hd, holes: [[-0.083, 0.31, 0.034, 0.21], [0.083, 0.31, 0.034, 0.21]], bevel: 0.008 });
      [-1, 1].forEach(function (s) {
        K.box(0.02, 0.44, 0.06, W.gold(), [s * 0.166, 0.31, -0.035], { p: hd, r: 0.004 });
        [0.17, 0.31, 0.45].forEach(function (y) {
          K.rod([s * 0.02, y, -0.03], [s * 0.15, y, -0.03], 0.017, W.ivory(), { p: hd });
          K.rod([s * 0.15, y - 0.02, -0.05], [s * 0.24, y - 0.02, -0.05], 0.009, W.gold(), { p: hd });
          K.ball(0.05, W.ivory(), [s * 0.265, y - 0.02, -0.05], { p: hd, s: [0.55, 0.85, 0.4] });
        });
      });
      var xs = [-0.085, -0.051, -0.017, 0.017, 0.051, 0.085], roll = [0.17, 0.31, 0.45, 0.45, 0.31, 0.17];
      var mats = [0, 1, 2].map(function () { return W.silver(); }).concat([0, 1, 2].map(function () { return W.nylon(); }));
      xs.forEach(function (x, i) { K.rod([x, 0.0, 0.05], [(i < 3 ? -1 : 1) * (0.05 + 0.02 * (i % 3)), roll[i], -0.012], 0.005, mats[i], { p: hd, cast: false }); K.rod([x * 1.35, by, 0.078], [x * 1.35, by - 0.06, 0.055], 0.006, mats[i], { p: g, cast: false }); });
      strings(K, S, g, { id: 'guitar', open: [40, 45, 50, 55, 59, 64], frets: 19, r: [0.0092, 0.0082, 0.0074, 0.0075, 0.0066, 0.006], mats: mats,
        top: xs.map(function (x) { return [x, ny, 0.068]; }), bot: xs.map(function (x) { return [x * 1.35, by, 0.08]; }), tap: [by, 1.4],
        lh: { s: 0.86, ang: 0.1, dy: 0.02 }, rh: { y: 1.02, s: 0.92, ang: PI + 0.5, lift: 0.3 }, hit: function () { buzz.hit(S.amp); } });
      ripple(K, tg, [0, by + 0.05, 0.03], 0.55);
      K.air([[0, 0.25, -0.18], [0, 1.45, -0.18]], 0.32, { p: g, waves: 2 });
      K.sound([0, hole, 0.12], { p: g, move: [0, 0, 1.5], r0: 0.15, r1: 0.95 });
      stand(K, g, [0, 0.85, -0.37]);
      K.label('弦钮|Tuners', new T.Vector3(1.1, 3.35, 0.0), { to: 0 });
      var L = function (t, p, o) { var a = K.group(p, { p: g }); K.label(t, a, o); };
      L('品丝|Frets', [0.12, 2.3, 0.05], { from: 4 }); L('音孔|Sound hole', [0.15, hole + 0.05, 0.02], { from: 3 }); L('琴码|Bridge', [0.28, by, 0.05], { from: 1, to: 2 });
      L('扇形音梁|Fan braces', [0.35, 0.3, -0.05], { xray: true }); L('云杉面板|Spruce top', [-0.4, 0.3, 0.02], { from: 0, to: 2 });
    }
  });

  /* ---------- amplifier with a working loudspeaker (used by both electric instruments, different shapes) ---------- */
  function amp(K, pos, w, h, d, o) {
    var g = K.group(pos, { ry: o.ry || 0 }), M = K.m, tolex = M.fabric(o.color || '#2a2d33', { roughness: 0.8 });
    var gh = o.gh || h - 0.34;
    /* cabinet as five panels so the speaker can sit inside */
    [[w, 0.07, d, 0, h - 0.035, 0], [w, 0.07, d, 0, 0.075, 0], [0.07, h - 0.04, d, -w / 2 + 0.035, h / 2 + 0.02, 0], [0.07, h - 0.04, d, w / 2 - 0.035, h / 2 + 0.02, 0], [w - 0.02, h - 0.05, 0.05, 0, h / 2 + 0.02, -d / 2 + 0.03]].forEach(function (q) { K.box(q[0], q[1], q[2], tolex, [q[3], q[4], q[5]], { p: g, r: 0.025, shell: true }); });
    K.box(w - 0.12, 0.17, 0.05, M.metal(o.panel || '#c9a24e'), [0, h - 0.17, d / 2 - 0.05], { p: g, r: 0.01, shell: true });
    for (var i = 0; i < 6; i++) { K.cyl(0.034, 0.04, 0.06, M.black(), [-w / 2 + 0.33 + i * (w - 0.55) / 5, h - 0.17, d / 2], { p: g, rx: PI / 2, seg: 18 }); K.box(0.007, 0.03, 0.01, M.white(), [-w / 2 + 0.33 + i * (w - 0.55) / 5, h - 0.155, d / 2 + 0.032], { p: g, r: 0 }); }
    K.torus(0.026, 0.01, M.chrome(), [-w / 2 + 0.15, h - 0.17, d / 2 - 0.02], { p: g });
    var led = K.led([w / 2 - 0.11, h - 0.17, d / 2 - 0.015], '#ff4a3a', 0.02, { p: g });
    /* woven grille in front of the speaker */
    var weave = ctex('grille' + o.grille, 64, 64, function (c) { c.fillStyle = o.grille; c.fillRect(0, 0, 64, 64); for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,.20)' : 'rgba(0,0,0,.28)'; c.fillRect(x * 8 + 1, y * 8 + 1, 6, 6); } });
    weave.repeat.set(9, 9);
    K.box(w - 0.15, gh - 0.05, 0.02, new T.MeshStandardMaterial({ map: weave, roughness: 0.95 }), [0, gh / 2 + 0.1, d / 2 - 0.04], { p: g, r: 0, shell: true });
    var cy = gh / 2 + 0.1, sp = K.group([0, cy, d / 2 - 0.12], { p: g }), R = o.R;
    K.torus(R, 0.03, M.iron(), [0, 0, 0], { p: sp });
    var cone = K.group(null, { p: sp });
    K.lathe([[R * 0.22, -0.14], [R * 0.6, -0.08], [R * 0.86, -0.005], [R * 0.93, 0.025], [R * 0.99, 0]], M.matte('#4a4038'), null, { p: cone, rx: PI / 2 });
    K.ball(R * 0.25, M.matte('#2c2622'), [0, 0, -0.14], { p: cone, s: [1, 1, 0.55] });
    K.coil([0, 0, -0.2], R * 0.18, 0.09, 8, 0.008, M.copper(), { p: cone, axis: 'z' });
    var mag = K.onlyXray(K.group([0, 0, -0.27], { p: sp }));
    K.cyl(R * 0.45, R * 0.45, 0.09, M.gloss('#c43a35'), null, { p: mag, rx: PI / 2 }); K.cyl(R * 0.45, R * 0.45, 0.05, M.gloss('#3567c4'), [0, 0, -0.07], { p: mag, rx: PI / 2 });
    K.box(w * 0.55, 0.1, d * 0.4, M.metal('#9aa3ad'), [0, h - 0.33, -0.05], { p: g, shell: true });
    [-0.2, 0, 0.2].forEach(function (x) { K.onlyXray(K.cyl(0.04, 0.04, 0.12, M.glow('#ffb24a', 0.7), [x, h - 0.42, -0.05], { p: g, seg: 14 })); });
    K.on(function (S) { led.set(S.on); cone.position.z = S.amp * 0.045 * Math.sin(S.vib) * (S.slow ? 1.4 : 1); });
    K.sound([0, cy, d / 2 + 0.05], { p: g, move: [0, 0, 1.5], r0: R * 0.8, r1: R * 2.1, n: 4 });
    g.jack = [-w / 2 + 0.15, h - 0.17, d / 2]; g.cy = cy;
    return g;
  }
  /* magnetic pickup: cover, six (or four) pole pieces, and in X-ray the magnet and the copper coil */
  function pickup(K, p, y, w, n, xsp, mat, o) {
    o = o || {}; var z = o.z || 0.03, g = K.group([0, y, 0], { p: p }), hh = o.h || 0.2;
    K.box(w + 0.08, hh + 0.06, 0.02, K.m.black(), [0, 0, 0.012], { p: g });
    K.box(w, hh, 0.055, mat, [0, 0, z], { p: g, shell: true });
    for (var i = 0; i < n; i++) K.cyl(0.014, 0.014, 0.03, K.m.chrome(), [(i - (n - 1) / 2) * xsp, o.py || 0, z + 0.022], { p: g, rx: PI / 2, seg: 12 });
    var x = K.onlyXray(K.group([0, 0, -0.015], { p: g }));
    K.box(w * 0.86, 0.05, 0.05, K.m.gloss('#d23a34'), [0, 0, 0], { p: x });
    var c = K.coil([0, 0, 0.035], 0.5, 0.05, 9, 0.02, K.m.copper(), { p: x, axis: 'z' }); c.scale.set(w * 0.92, hh * 0.85, 1);
    return g;
  }
  function wires(K, p, pts, o) { K.onlyXray(K.tube(pts, 0.012, K.m.copper(), { p: p })); K.flow(pts, { p: p, sharp: false, when: function (S) { return S.xray && onAmp(S); }, color: '#ffc400', size: 0.13 }); }
  function cable(K, a, b, floorPts, col) {
    var pts = [a].concat(floorPts, [b]); K.tube(pts, 0.022, K.m.rubber(col || '#22252b'), { seg: 90 });
    K.flow(pts, { sharp: false, when: onAmp, color: '#ffc400', size: 0.15, speed: 2 });
  }

  /* ================= ELECTRIC GUITAR ================= */
  H.item({
    id: 'electric-guitar', fam: 'pluck', region: 'na', e: '🎸', n: '电吉他|Electric guitar',
    what: '实心琴身的吉他，靠磁铁和线圈“听”钢弦的振动，再由音箱放大。它自己几乎没有声音。|A guitar with a solid body. Magnets and coils "listen" to the steel strings and an amplifier makes the sound loud. By itself it is almost silent.',
    how: '拾音器里有磁铁，外面绕着几千圈细铜线。钢弦在磁铁上方振动，磁场跟着变化，铜线里就产生同样节奏的微弱电流。电流经过导线进入音箱，被放大后推动喇叭的纸盆前后运动，空气跟着振动，我们才听到响亮的声音。|Inside each pickup is a magnet wrapped in thousands of turns of thin copper wire. A steel string swinging above it disturbs the magnetic field, which makes a tiny electric current in the wire with the same rhythm. The current runs down the cable to the amplifier, which makes it strong enough to push a loudspeaker cone back and forth, and the cone moves the air.',
    nums: [['弦数|Strings', '6 根钢弦|6 steel strings'], ['定弦|Tuning', 'E2 A2 D3 G3 B3 E4'], ['音域|Range', '约 E2–D6|about E2–D6'], ['拾音器线圈|Pickup coil', '数千圈细铜线|thousands of turns of wire']],
    when: '二十世纪三十年代|1930s', year: 1932, place: ['洛杉矶, 美国|Los Angeles, USA', 34.05, -118.24],
    hist: '二十世纪二三十年代，舞曲乐队越来越响，普通吉他听不见了。1930年代初，美国出现了装磁性拾音器的吉他。到五十年代，实心琴身解决了空心琴容易啸叫的问题，电吉他随着布鲁斯和摇滚乐传遍世界。|In the 1920s and 30s dance bands grew so loud that ordinary guitars could not be heard. Guitars with magnetic pickups appeared in the United States in the early 1930s. By the 1950s solid bodies had tamed the howling feedback of hollow ones, and the electric guitar spread worldwide with blues and rock.',
    famous: ['《Johnny B. Goode》（查克·贝里）|Johnny B. Goode (Chuck Berry)', '《水上烟雾》前奏（深紫乐队）|Smoke on the Water, opening riff (Deep Purple)', '摇滚乐和布鲁斯的独奏与节奏|Lead and rhythm parts in rock and blues'],
    facts: ['不插电时，电吉他的声音小得几乎只有自己听得见。|Unplugged, an electric guitar is so quiet that almost only the player can hear it.', '尼龙弦不能用在它上面，因为拾音器只“听得见”会被磁铁吸引的金属。|Nylon strings would not work: the pickup only notices metal that a magnet attracts.'],
    care: '弹完把弦上的汗擦干净以免生锈。插拔导线前先把音箱音量调到零，并避免长时间用很大的音量，保护耳朵。|Wipe sweat off the strings so they do not rust. Turn the amplifier down before plugging in or out, and avoid long loud playing to protect your ears.',
    quiz: [
      ['电吉他用什么“听”琴弦？|What "listens" to the strings of an electric guitar?', ['音孔|A sound hole', '拾音器里的磁铁和线圈|Magnets and coils in the pickups', '小话筒贴在弦上|A tiny camera'], 1, '钢弦扰动磁场，线圈里产生电流。|The steel string disturbs the magnetic field and the coil makes a current.'],
      ['声音最后从哪里传出来？|Where does the loud sound come out?', ['音箱的喇叭|The loudspeaker', '琴头|The headstock', '琴身背后的洞|A hole in the back'], 0, '纸盆前后推动空气。|The speaker cone pushes the air.'],
      ['为什么要用钢弦？|Why must the strings be steel?', ['颜色好看|They look nice', '比较便宜|They are cheap', '磁铁能感应到它们|Magnets can sense them'], 2, '拾音器靠磁场工作。|Pickups work with magnetic fields.']
    ],
    wiki: ['Electric guitar', '电吉他'], media: 'electric guitar solo',
    voice: { type: 'pluck', decay: 5.5, bright: 0.62, pos: 0.13, damp: 0.26, body: [[420, 1.2, 0.5], [2300, 1.6, 0.9]], dry: 0.8, click: 0.06, clickF: 2600 },
    range: [40, 86], key: 0, scale: [0, 2, 3, 5, 7, 9, 10], padFrom: 48, base: 60, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '布鲁斯乐句（原创小段）|Blues riff (original phrase)', bpm: 126, seq: 'C3 C3:.5 D#3:.5 F3 F#3:.5 G3:1.5 A#3 G3:.5 F3:.5 D#3 C3:2 C4 A#3:.5 G3:.5 A#3 C4 D#4:.5 F4:.5 D#4 C4 A#3 G3:.5 F3:.5 D#3 C3:3' },
    chain: ['拨片拨弦|Pick', '钢弦振动|Steel string', '拾音器变成电|Pickup makes current', '放大器|Amplifier', '喇叭发声|Loudspeaker'],
    view: { cam: [0.5, 2.3, 5.45], at: [0.2, 1.75, -0.1] },
    steps: [
      { c: '右手拿拨片拨弦，左手按品。实心琴身没有音孔。|The right hand strikes a string with a pick, the left presses the frets. The solid body has no sound hole.', chain: 0 },
      { c: '钢弦在两排拾音器上方振动。|The steel string swings above the pickups.', chain: 1, cam: [0.1, 2.2, 3.2], at: [-0.15, 1.6, 0] },
      { c: '拾音器里面：红色磁铁外绕着铜线圈。弦一动，线圈里就有电流（黄色光点）。|Inside a pickup: a red magnet wrapped in copper wire. When the string moves, a current (yellow dots) flows in the coil.', chain: 2, xray: true, cam: [-0.2, 1.9, 2.7], at: [-0.35, 1.25, 0] },
      { c: '电流沿着导线进入音箱，被放大后推动喇叭纸盆，声音传出来。|The current travels down the cable. The amplifier strengthens it and drives the speaker cone, which sends out the sound.', chain: 4, xray: true, cam: [2.7, 1.4, 3.3], at: [0.85, 0.75, -0.6] },
      { c: '按不同的品改变弦长，音就变了。换个音符试试。|Different frets change the string length and so the note. Try the buttons.', chain: 1 }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat;
      K.stage({ kind: 'rug', paint: '#d8dbe4', floor: '#8e6a4a', rug: '#3d4a66', trim: '#d9b36a' });
      var g = pose(K, 3.35, [-0.05, 1.98, 0.15], -0.05, 0.2, -0.5);
      var out = K.smooth([[0, 0], [0.36, 0.03], [0.59, 0.2], [0.63, 0.48], [0.51, 0.78], [0.47, 0.95], [0.55, 1.15], [0.53, 1.36], [0.4, 1.42], [0.27, 1.25], [0.13, 1.14], [-0.13, 1.16], [-0.27, 1.32], [-0.4, 1.56], [-0.54, 1.56], [-0.59, 1.33], [-0.52, 1.02], [-0.5, 0.82], [-0.61, 0.55], [-0.6, 0.24], [-0.37, 0.03]], 170);
      var burst = ctex('burst', 512, 512, function (c, w, h) {
        c.fillStyle = '#e8932a'; c.fillRect(0, 0, w, h);
        for (var i = 0; i < 90; i++) { c.strokeStyle = i % 2 ? 'rgba(255,215,120,.22)' : 'rgba(130,60,10,.2)'; c.lineWidth = 2 + rnd(i) * 5; c.beginPath(); c.moveTo(0, i * 6); for (var x = 0; x <= w; x += 32) c.lineTo(x, i * 6 + Math.sin(x * 0.05 + i) * 5); c.stroke(); }
        c.save(); c.translate(w / 2, h * 0.55); c.scale(1, 1.18); var r = c.createRadialGradient(0, 0, 60, 0, 0, 215); r.addColorStop(0, 'rgba(255,190,60,0)'); r.addColorStop(0.45, 'rgba(200,50,15,.75)'); r.addColorStop(0.8, 'rgba(70,8,6,.97)'); r.addColorStop(1, 'rgba(24,4,4,1)'); c.fillStyle = r; c.fillRect(-400, -400, 800, 800); c.restore();
      });
      var by = 0.52, ny = 2.72;
      K.body(out, 0.17, varnish(burst, { roughness: 0.12, clearcoat: 1 }), W.lacquer('#2a0606'), [0, 0, -0.085], { p: g, shell: true, bevel: 0.03 });
      line(K, out, -0.012, 0.012, W.ivory(), g);
      K.body(K.smooth([[0.16, 0.3], [0.44, 0.24], [0.5, 0.5], [0.33, 0.72], [0.33, 1.05], [0.42, 1.24], [0.22, 1.16], [0.2, 0.7]], 60), 0.014, W.ivory(), W.ivory(), [0, 0, 0.007], { p: g, bevel: 0.003 });
      /* bridge and string-ends */
      K.box(0.36, 0.09, 0.05, M.chrome(), [0, by, 0.03], { p: g }); K.box(0.34, 0.06, 0.05, M.chrome(), [0, by - 0.17, 0.03], { p: g });
      [-1, 1].forEach(function (s) { K.cyl(0.03, 0.03, 0.05, M.chrome(), [s * 0.2, by, 0.03], { p: g, rx: PI / 2, seg: 16 }); K.cyl(0.03, 0.03, 0.05, M.chrome(), [s * 0.19, by - 0.17, 0.03], { p: g, rx: PI / 2, seg: 16 }); });
      var xsp = 0.046, xs = [0, 1, 2, 3, 4, 5].map(function (i) { return (i - 2.5) * xsp; });
      xs.forEach(function (x) { K.box(0.03, 0.05, 0.03, W.brass(), [x, by, 0.062], { p: g, r: 0.004 }); K.rod([x, by, 0.083], [x, by - 0.17, 0.045], 0.0055, W.steelString(), { p: g, cast: false }); });
      pickup(K, g, 0.74, 0.36, 6, xsp, M.chrome(), { py: 0.045, z: 0.03 }); pickup(K, g, 1.07, 0.36, 6, xsp, M.chrome(), { py: 0.045, z: 0.03 });
      var fld = [0.74, 1.07].map(function (y) { return K.field([0, y, 0.03], 0.24, { p: g, n: 4, tall: 0.9, when: function (S) { return S.xray; } }); });
      /* knobs, switch, jack */
      [[0.34, 0.6], [0.43, 0.42], [0.3, 0.34]].forEach(function (q) { K.cyl(0.05, 0.058, 0.06, M.black(), [q[0], q[1], 0.045], { p: g, rx: PI / 2 }); K.box(0.008, 0.045, 0.01, W.gold(), [q[0], q[1] + 0.02, 0.077], { p: g, r: 0 }); });
      K.rod([0.36, 1.0, 0.01], [0.34, 1.03, 0.09], 0.012, W.ivory(), { p: g });
      wires(K, g, [[0, 1.07, -0.05], [0.2, 0.95, -0.08], [0.33, 0.7, -0.08], [0.43, 0.42, -0.07], [0.5, 0.25, -0.08], [0.56, 0.2, -0.08]]);
      wires(K, g, [[0, 0.74, -0.05], [0.18, 0.68, -0.08], [0.34, 0.6, -0.08], [0.43, 0.42, -0.07]]);
      /* neck */
      bowl(K, [[0.98, 0.115, 0.13], [1.25, 0.115, 0.12], [1.42, 0.112, 0.085], [2.73, 0.092, 0.08]], { mats: [W.maple(DS)], p: g });
      K.body(trap(1.2, 0.125, ny, 0.098), 0.035, W.rosewood(), W.maple(), [0, 0, 0.018], { p: g, bevel: 0.004 });
      frets(K, g, ny, by, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19], function (y) { return 0.097 + (ny - y) * 0.0175; }, 0.038, W.silver(), 0.007);
      [[3], [5], [7], [9], [12], [15], [17]].forEach(function (q) { var y = (fretY(ny, by, q[0]) + fretY(ny, by, q[0] - 1)) / 2; (q[0] === 12 ? [-0.05, 0.05] : [0]).forEach(function (x) { K.cyl(0.018, 0.018, 0.006, W.ivory(), [x, y, 0.036], { p: g, rx: PI / 2, seg: 14, cast: false }); }); });
      K.box(0.196, 0.03, 0.055, W.ivory(), [0, ny + 0.008, 0.03], { p: g });
      /* swept head, three tuners each side */
      var hd = K.group([0, ny + 0.015, 0], { p: g, rx: -0.17 });
      K.body(K.smooth([[-0.095, 0], [0.095, 0], [0.15, 0.12], [0.17, 0.36], [0.2, 0.55], [0.1, 0.52], [0, 0.6], [-0.1, 0.52], [-0.2, 0.55], [-0.17, 0.36], [-0.15, 0.12]], 70), 0.06, W.lacquer('#2a0606'), W.maple(), [0, 0, -0.02], { p: hd, bevel: 0.01 });
      [0.14, 0.28, 0.42].forEach(function (y, i) { [-1, 1].forEach(function (s) { K.cyl(0.016, 0.02, 0.07, M.chrome(), [s * (0.085 + i * 0.01), y, 0.035], { p: hd, rx: PI / 2, seg: 14 }); K.rod([s * 0.12, y, -0.05], [s * 0.21, y, -0.05], 0.01, M.chrome(), { p: hd }); K.ball(0.045, M.chrome(), [s * 0.235, y, -0.05], { p: hd, s: [0.55, 0.9, 0.45] }); }); });
      xs.forEach(function (x, i) { var k = i < 3 ? i : 5 - i; K.rod([x * 0.68, 0, 0.045], [(i < 3 ? -1 : 1) * (0.085 + k * 0.01), 0.14 + k * 0.14, 0.055], 0.005, W.steelString(), { p: hd, cast: false }); });
      strings(K, S, g, { id: 'electric-guitar', open: [40, 45, 50, 55, 59, 64], frets: 22, r: [0.0088, 0.0078, 0.0068, 0.006, 0.0054, 0.005], mats: xs.map(function () { return W.steelString(); }),
        top: xs.map(function (x) { return [x * 0.68, ny, 0.06]; }), bot: xs.map(function (x) { return [x, by, 0.085]; }), tap: [by, 1.25],
        lh: { s: 0.86, ang: 0.1 }, rh: { y: 0.91, pose: 'pinch', s: 0.92, ang: PI + 0.55, tool: plec(K, '#2f8f6b'), updown: true } });
      stand(K, g, [0, 0.8, -0.17]);
      var am = amp(K, [1.12, 0, -0.75], 1.3, 1.25, 0.6, { R: 0.38, grille: '#8a7550', color: '#33363e', ry: -0.1 });
      am.updateMatrixWorld(true); g.outer.updateMatrixWorld(true);
      var ja = g.localToWorld(new T.Vector3(0.58, 0.18, -0.09)), jb = am.localToWorld(new T.Vector3(am.jack[0], am.jack[1], am.jack[2]));
      cable(K, ja.toArray(), jb.toArray(), [[ja.x + 0.12, ja.y - 0.18, 0.2], [0.15, 0.03, 0.55], [0.6, 0.03, 0.75], [0.75, 0.05, 0.25], [jb.x - 0.05, jb.y - 0.25, jb.z + 0.18]]);
      var L = function (t, p, o) { K.label(t, K.group(p, { p: g }), o); };
      L('拾音器|Pickups', [-0.2, 0.9, 0.05], { from: 1 }); L('琴桥|Bridge', [-0.2, by, 0.05], { to: 1 }); L('音量/音色旋钮|Volume and tone knobs', [0.43, 0.42, 0.08], { from: 4 });
      L('磁铁和线圈|Magnet and coil', [0.2, 1.07, 0], { xray: true }); K.label('音箱|Amplifier', [1.1, 1.3, -0.5], {}); K.label('喇叭纸盆|Speaker cone', [1.1, 0.55, -0.4], { xray: true, from: 3 });
    }
  });

  /* ================= BASS GUITAR ================= */
  H.item({
    id: 'bass-guitar', fam: 'pluck', region: 'na', e: '🎸', n: '电贝斯|Bass guitar',
    what: '比吉他更长、弦更粗的四弦电琴，负责乐队里最低沉的旋律和节奏。|A longer guitar with four thick strings that plays the lowest line in a band and locks in with the drums.',
    how: '弦越长、越粗、越重，振动就越慢，音就越低。贝斯最低的弦每秒只振动约41次。和电吉他一样，拾音器把钢弦的振动变成电流，再由大音箱推动空气。低音需要推动很多空气，所以贝斯音箱的喇叭又大又结实。|Longer, thicker and heavier strings swing more slowly and give lower notes: the lowest bass string swings only about 41 times a second. As on an electric guitar, pickups turn the motion into current for an amplifier. Low notes need a lot of air to be moved, so bass speakers are large and sturdy.',
    nums: [['弦数|Strings', '通常 4 根|usually 4'], ['定弦|Tuning', 'E1 A1 D2 G2'], ['音域|Range', '约 E1–G4|about E1–G4'], ['最低音|Lowest note', '约 41 Hz|about 41 Hz']],
    when: '二十世纪五十年代普及|common from the 1950s', year: 1951, place: ['加利福尼亚, 美国|California, USA', 33.87, -117.92],
    hist: '以前乐队的低音由又大又难搬的低音提琴负责。二十世纪三十年代已有人试做横着弹的电贝斯，1950年代初有品丝的实心电贝斯开始量产，小巧、响亮又容易弹准，很快成为流行乐、摇滚乐和放克的基础。|Bands once relied on the double bass, which is big and hard to carry. Fretted electric basses were tried in the 1930s, and solid-body ones went into regular production in the early 1950s. Small, loud and easy to play in tune, they soon became the foundation of pop, rock and funk.',
    famous: ['《Another One Bites the Dust》低音线（皇后乐队）|Another One Bites the Dust, bass line (Queen)', '《Come Together》低音线（披头士）|Come Together, bass line (The Beatles)', '放克和雷鬼音乐的低音|Bass lines in funk and reggae'],
    facts: ['四根弦的音和低音提琴一样，都比吉他最低的四根弦低八度。|Its four strings match a double bass and sound an octave below the lowest four strings of a guitar.', '“拍弦”奏法用大拇指敲弦，像打鼓一样有弹性。|In "slap" playing the thumb hits the string, which sounds almost like a drum.'],
    care: '弦的拉力很大，注意琴颈有没有弯曲；弹完擦干弦，放在稳固的琴架上。|The strings pull hard, so have the neck checked if it bends. Wipe the strings dry and keep it on a steady stand.',
    quiz: [
      ['为什么贝斯的音那么低？|Why are bass notes so low?', ['弦又长又粗，振动慢|Long, thick strings swing slowly', '琴身涂成蓝色|The body is painted', '弹得比较轻|It is played softly'], 0, '振动越慢，音越低。|The slower the swing, the lower the note.'],
      ['标准电贝斯有几根弦？|How many strings does a standard bass have?', ['六根|Six', '四根|Four', '十二根|Twelve'], 1, 'E、A、D、G；也有五弦和六弦的。|E, A, D and G. Five- and six-string basses exist too.'],
      ['贝斯在乐队里主要做什么？|What is the bass\'s main job in a band?', ['打拍子灯光|Work the lights', '唱主旋律|Sing the tune', '打好低音和节奏的底|Lay down the low notes and rhythm'], 2, '它和鼓一起支撑整首歌。|Together with the drums it holds the song up.']
    ],
    wiki: ['Bass guitar', '电贝斯'], media: 'bass guitar',
    voice: { type: 'pluck', decay: 7, bright: 0.36, pos: 0.16, damp: 0.42, body: [[90, 1.2, 0.9], [240, 1.5, 0.6], [900, 1.5, 0.35]], dry: 0.9, click: 0.08, clickF: 1200, level: 0.28 },
    range: [28, 67], key: 0, padFrom: 31, base: 40, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '走路低音（原创小段）|Walking bass (original phrase)', bpm: 116, seq: 'C2 E2 G2 A2 C3 A2 G2 E2 F2 A2 C3 D3 F3 D3 C3 A2 G2 B2 D3 F3 E3 C3 G2 E2 C2:3' },
    chain: ['手指勾弦|Finger', '粗弦振动|Thick string', '拾音器|Pickup', '放大器|Amplifier', '大喇叭|Big speaker'],
    view: { cam: [0.4, 2.35, 5.85], at: [0.2, 1.9, -0.1] },
    steps: [
      { c: '右手食指和中指轮流勾弦，左手在长长的琴颈上按品。|The first two fingers of the right hand take turns pulling the strings; the left hand stops them on the long neck.', chain: 0 },
      { c: '粗弦慢慢地大幅摆动，最低的弦每秒约41次。|The thick string swings widely and slowly: about 41 times a second for the lowest one.', chain: 1, cam: [0.1, 2.1, 3.3], at: [-0.2, 1.5, 0] },
      { c: '拾音器的磁铁和线圈把弦的摆动变成电流。|The magnets and coils of the pickup turn the swinging into an electric current.', chain: 2, xray: true, cam: [-0.3, 1.7, 2.7], at: [-0.5, 1.12, 0] },
      { c: '大音箱把电流放大，大喇叭用力推动空气，低音传得很远。|The big amplifier strengthens the current and its large speaker shoves the air: low notes carry far.', chain: 4, xray: true, cam: [2.8, 1.5, 3.4], at: [0.95, 0.85, -0.6] },
      { c: '往琴身方向按，弦变短，音变高；试试拉松或拉紧琴弦。|Press nearer the body for a shorter string and a higher note. Try loosening or tightening the strings too.', chain: 1 }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat;
      K.stage({ kind: 'rug', paint: '#e4ddea', floor: '#94704f', rug: '#59405f', trim: '#e0bd7c' });
      var g = pose(K, 3.7, [-0.05, 2.08, 0.15], -0.05, 0.18, -0.5);
      /* long upper horn for balance: natural wood with a dark centre stripe */
      var out = K.smooth([[0, 0.02], [0.3, 0], [0.55, 0.14], [0.6, 0.4], [0.46, 0.68], [0.4, 0.85], [0.5, 1.03], [0.52, 1.25], [0.4, 1.3], [0.26, 1.1], [0.12, 0.98], [-0.12, 1.0], [-0.22, 1.2], [-0.3, 1.52], [-0.42, 1.7], [-0.53, 1.62], [-0.55, 1.3], [-0.46, 0.95], [-0.45, 0.75], [-0.57, 0.5], [-0.55, 0.2], [-0.32, 0.06]], 170);
      var lam = ctex('basswood', 512, 512, function (c, w, h) {
        c.fillStyle = '#b9773a'; c.fillRect(0, 0, w, h);
        for (var i = 0; i < 150; i++) { c.strokeStyle = i % 3 ? 'rgba(80,38,10,' + (0.1 + rnd(i) * 0.3) + ')' : 'rgba(240,190,120,.3)'; c.lineWidth = 0.7 + rnd(i + 4) * 3; var x = rnd(i + 1) * w; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 26 * (rnd(i + 8) - 0.5), h * 0.3, x + 40 * (rnd(i + 9) - 0.5), h * 0.6, x, h); c.stroke(); }
        [[-46, 6, '#2b130b'], [-38, 26, '#dfb47a'], [-10, 20, '#4b1f12'], [12, 26, '#dfb47a'], [40, 6, '#2b130b']].forEach(function (q) { c.fillStyle = q[2]; c.fillRect(w / 2 + q[0], 0, q[1], h); });
      });
      var by = 0.4, ny = 3.0;
      K.body(out, 0.17, varnish(lam), W.mahogany(), [0, 0, -0.085], { p: g, shell: true, bevel: 0.04 });
      K.box(0.36, 0.2, 0.03, M.black(), [0, by - 0.05, 0.015], { p: g });
      var xsp = 0.076, xs = [0, 1, 2, 3].map(function (i) { return (i - 1.5) * xsp; });
      xs.forEach(function (x) { K.box(0.05, 0.11, 0.045, M.chrome(), [x, by - 0.03, 0.05], { p: g, r: 0.01 }); K.rod([x, by, 0.09], [x, by - 0.14, 0.05], 0.01, W.steelString(), { p: g, cast: false }); });
      pickup(K, g, 0.62, 0.38, 4, xsp, M.black(), { h: 0.13 }); pickup(K, g, 0.92, 0.38, 4, xsp, M.black(), { h: 0.13 });
      [0.62, 0.92].forEach(function (y) { K.field([0, y, 0.03], 0.22, { p: g, n: 4, when: function (S) { return S.xray; } }); });
      [[0.36, 0.52], [0.46, 0.38], [0.38, 0.24], [0.25, 0.17]].forEach(function (q) { K.cyl(0.042, 0.046, 0.06, M.metal('#3b3e45'), [q[0], q[1], 0.03], { p: g, rx: PI / 2 }); });
      wires(K, g, [[0, 0.92, -0.05], [0.22, 0.75, -0.08], [0.36, 0.52, -0.07], [0.46, 0.38, -0.07], [0.52, 0.2, -0.08], [0.5, 0.12, -0.08]]);
      wires(K, g, [[0, 0.62, -0.05], [0.2, 0.58, -0.08], [0.36, 0.52, -0.07]]);
      bowl(K, [[0.95, 0.125, 0.12], [1.35, 0.125, 0.1], [ny, 0.098, 0.09]], { mats: [W.maple(DS)], p: g });
      K.body(trap(1.0, 0.14, ny, 0.102), 0.035, W.ebony(), W.ebony(), [0, 0, 0.018], { p: g, bevel: 0.004 });
      frets(K, g, ny, by, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], function (y) { return 0.101 + (ny - y) * 0.019; }, 0.038, W.silver(), 0.008);
      [3, 5, 7, 9, 12, 15, 17, 19].forEach(function (n) { var y = (fretY(ny, by, n) + fretY(ny, by, n - 1)) / 2; K.box(n === 12 ? 0.19 : 0.12, 0.035, 0.006, W.ivory(), [0, y, 0.035], { p: g, r: 0, cast: false }); });
      K.box(0.204, 0.03, 0.06, W.ivory(), [0, ny + 0.008, 0.03], { p: g });
      var hd = K.group([0, ny + 0.015, 0], { p: g, rx: -0.15 });
      K.body(K.smooth([[-0.1, 0], [0.1, 0], [0.17, 0.12], [0.15, 0.32], [0.17, 0.52], [0.06, 0.62], [-0.1, 0.68], [-0.17, 0.55], [-0.15, 0.32], [-0.17, 0.12]], 60), 0.07, W.rosewood(), W.maple(), [0, 0, -0.02], { p: hd, bevel: 0.012 });
      [0.17, 0.42].forEach(function (y) { [-1, 1].forEach(function (s) { K.cyl(0.03, 0.034, 0.09, M.chrome(), [s * 0.08, y, 0.045], { p: hd, rx: PI / 2, seg: 18 }); K.rod([s * 0.1, y, -0.06], [s * 0.25, y, -0.06], 0.014, M.chrome(), { p: hd }); K.body(K.smooth([[0, 0.02], [0.05, 0.07], [0.11, 0.06], [0.12, 0], [0.11, -0.06], [0.05, -0.07], [0, -0.02]], 30), 0.02, M.chrome(), M.chrome(), [s * 0.24, y, -0.06], { p: hd, ry: s > 0 ? 0 : PI }); }); });
      xs.forEach(function (x, i) { K.rod([x * 0.68, 0, 0.045], [(i < 2 ? -1 : 1) * 0.08, [0.17, 0.42, 0.42, 0.17][i], 0.065], 0.009, W.steelString(), { p: hd, cast: false }); });
      strings(K, S, g, { id: 'bass-guitar', open: [28, 33, 38, 43], frets: 24, r: [0.017, 0.0145, 0.012, 0.0098], amp: 0.045, damp: 1.6, mats: xs.map(function () { return W.steelString(); }),
        top: xs.map(function (x) { return [x * 0.68, ny, 0.066]; }), bot: xs.map(function (x) { return [x, by, 0.095]; }), tap: [by, 1.05],
        lh: { s: 0.92, ang: 0.1 }, rh: { y: 0.77, pose: 'curl', s: 0.98, ang: PI + 0.45, lift: 0.4 } });
      stand(K, g, [0, 0.8, -0.17]);
      var am = amp(K, [1.18, 0, -0.85], 1.35, 1.7, 0.7, { R: 0.5, grille: '#3c3f46', color: '#1f2228', panel: '#aeb5be', ry: -0.1, gh: 1.41 });
      am.updateMatrixWorld(true); g.outer.updateMatrixWorld(true);
      var ja = g.localToWorld(new T.Vector3(0.5, 0.1, -0.09)), jb = am.localToWorld(new T.Vector3(am.jack[0], am.jack[1], am.jack[2]));
      cable(K, ja.toArray(), jb.toArray(), [[ja.x + 0.12, ja.y - 0.18, 0.2], [0.0, 0.03, 0.6], [0.5, 0.03, 0.8], [0.62, 0.05, 0.3], [jb.x - 0.1, jb.y - 0.4, jb.z + 0.18]], '#7a2430');
      var L = function (t, p, o) { K.label(t, K.group(p, { p: g }), o); };
      L('拾音器|Pickups', [-0.2, 0.78, 0.05], { from: 1 }); L('粗大的弦钮|Large tuners', [-0.35, 3.35, 0], {}); L('四根粗弦|Four thick strings', [-0.12, 2.0, 0.08], { from: 0, to: 1 });
      K.label('贝斯音箱|Bass amplifier', [1.2, 1.75, -0.5], {}); K.label('大喇叭|Large speaker', [1.2, 0.8, -0.4], { xray: true, from: 3 });
    }
  });

  /* ================= UKULELE ================= */
  H.item({
    id: 'ukulele', fam: 'pluck', region: 'oc', e: '🌺', n: '尤克里里（夏威夷小吉他）|Ukulele',
    what: '来自夏威夷的四弦小琴，轻巧、欢快又容易上手。|A small four-stringed instrument from Hawaii: light, cheerful and easy to start on.',
    how: '指头拨动尼龙弦，琴码把振动传给薄薄的面板，小琴箱里的空气跟着共鸣。琴箱小，装的空气少，擅长放大高音，所以声音明亮清脆，但不像吉他那么深沉。|A finger plucks a nylon string, the bridge shakes the thin top and the air in the little body joins in. A small box holds little air and favours high notes, so the sound is bright and bouncy rather than deep like a guitar.',
    nums: [['弦数|Strings', '4 根尼龙弦|4 nylon strings'], ['常见定弦|Usual tuning', 'G4 C4 E4 A4'], ['音域|Range', '约 C4–A5|about C4–A5'], ['全长（高音型）|Length (soprano)', '约 53 cm|about 53 cm']],
    when: '约1880年代|about the 1880s', year: 1885, place: ['檀香山, 夏威夷|Honolulu, Hawaii', 21.31, -157.86],
    hist: '1879年，一批来自葡萄牙马德拉群岛的移民乘船到达夏威夷，带来了叫“小马切特”的小吉他。当地木匠用夏威夷相思木改做成尤克里里，国王卡拉卡瓦很喜欢，把它带进宫廷音乐和舞蹈。二十世纪初它在美国本土流行开来。|In 1879 migrants from the Portuguese island of Madeira sailed to Hawaii with a small guitar called the machete. Woodworkers there turned it into the ukulele, using local koa wood. King Kalākaua loved it and brought it into court music and dance. It became a craze in mainland America in the early 1900s.',
    famous: ['《珍重再见》（利留卡拉尼女王）|Aloha ʻOe (Queen Liliʻuokalani)', '《彩虹之上》弹唱版（伊瑟瑞·卡玛卡威乌欧尔）|Over the Rainbow, ukulele version (Israel Kamakawiwoʻole)', '夏威夷草裙舞伴奏|Accompaniment for hula dancing'],
    facts: ['第四根弦反而比第三根弦高，这叫“回返定弦”，扫弦时有特别的跳跃感。|The 4th string is higher than the 3rd. This "re-entrant" tuning gives strumming its bounce.', '名字常被解释为“跳跃的跳蚤”，形容手指在弦上跳得飞快。|The name is often explained as "jumping flea", for fingers hopping quickly over the strings.'],
    care: '小琴的木板很薄，别放在晒热的车里。新尼龙弦会慢慢变松，前几天要常调音。|Its wood is thin, so never leave it in a hot car. New nylon strings stretch: tune often for the first few days.',
    quiz: [
      ['尤克里里来自哪里？|Where does the ukulele come from?', ['夏威夷|Hawaii', '冰岛|Iceland', '埃及|Egypt'], 0, '由葡萄牙移民带来的小吉他发展而成。|It grew from a small guitar brought by Portuguese migrants.'],
      ['它有几根弦？|How many strings does it have?', ['四根|Four', '八根|Eight', '两根|Two'], 0, '常见定弦是 G、C、E、A。|The usual tuning is G, C, E, A.'],
      ['为什么声音比吉他更尖更亮？|Why is it brighter than a guitar?', ['弦是金子做的|Its strings are gold', '它要插电|It needs electricity', '琴箱小、弦短|Small body and short strings'], 2, '短弦振动快，小琴箱喜欢高音。|Short strings swing fast and a small body favours high notes.']
    ],
    wiki: ['Ukulele', '尤克里里'], media: 'ukulele', rec: "File:Ukelele - Kailimai's hene - Ukepedia.ogg",
    voice: { type: 'pluck', decay: 1.5, bright: 0.4, pos: 0.24, damp: 0.42, body: [[250, 5, 1.0], [480, 6, 1.1], [900, 4, 0.5]], click: 0.16, clickF: 2200 },
    range: [60, 81], key: 0, base: 60, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '《小星星》（法国民歌曲调）|Twinkle, Twinkle, Little Star (French folk melody)', bpm: 120, seq: 'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2' },
    chain: ['手指拨弦|Finger', '尼龙弦振动|Nylon string', '琴码与面板|Bridge & top', '小琴箱空气|Air in small body', '音孔传出|Sound hole'],
    view: { cam: [0.5, 2.1, 4.95], at: [0.05, 1.75, 0] },
    steps: [
      { c: '食指轻轻拨弦，另一只手按住琴颈。琴很小，像抱着玩具。|A fingertip brushes the strings while the other hand holds the neck. It is so small you can hug it.', chain: 0 },
      { c: '柔软的尼龙弦振动起来。|A soft nylon string starts to swing.', chain: 1, cam: [0.3, 2.1, 3.1], at: [-0.05, 1.6, 0] },
      { c: '琴码把振动传给薄面板。里面只有几根小音梁，琴箱很轻。|The bridge passes the motion to the thin top. Only a few small braces sit inside, so the body is very light.', chain: 2, xray: true, cam: [-0.9, 1.7, 3.2], at: [-0.4, 1.2, 0] },
      { c: '小琴箱里的空气共鸣，明亮的声音从音孔跳出来。|The air in the little body resonates and a bright sound hops out of the hole.', chain: 4, cam: [1.7, 2.0, 3.9], at: [-0.1, 1.4, 0] },
      { c: '往琴箱方向按，弦变短，音变高。用按钮弹一弹《小星星》吧。|Press nearer the body to shorten the string and raise the note. Try playing Twinkle Twinkle.', chain: 1 }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat;
      K.stage({ kind: 'studio', paint: '#bfe3ea', floor: '#ecd9ae' });
      /* sea horizon on the backdrop, a woven mat and a flower garland */
      K.box(22, 1.5, 0.02, M.matte('#58b7c9'), [0, 0.75, -3.17], { r: 0, cast: false }); K.box(22, 0.05, 0.03, M.matte('#eefafa'), [0, 0.06, -3.1], { r: 0, cast: false });
      var g = pose(K, 3.05, [0.05, 1.86, 0.1], -0.05, 0.2, -0.45);
      var koa = ctex('koa', 512, 512, function (c, w, h) {
        c.fillStyle = '#a45a24'; c.fillRect(0, 0, w, h);
        for (var i = 0; i < 130; i++) { var x = rnd(i) * w; c.strokeStyle = i % 4 ? 'rgba(66,26,6,' + (0.15 + rnd(i + 2) * 0.4) + ')' : 'rgba(235,170,90,.4)'; c.lineWidth = 0.8 + rnd(i + 3) * 3.5; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 50 * (rnd(i + 5) - 0.5), h * 0.3, x + 70 * (rnd(i + 6) - 0.5), h * 0.7, x, h); c.stroke(); }
        for (var y = 0; y < h; y += 22) { c.fillStyle = 'rgba(255,205,120,' + rnd(y) * 0.2 + ')'; c.fillRect(0, y, w, 9); }
      });
      var KO = varnish(koa), KS = varnish(koa, DS);
      var out = K.smooth(K.mirror([[0, 0], [0.24, 0.01], [0.43, 0.13], [0.475, 0.36], [0.41, 0.58], [0.3, 0.77], [0.285, 0.88], [0.34, 1.05], [0.345, 1.18], [0.26, 1.32], [0.1, 1.37], [0, 1.37]]), 130);
      var by = 0.42, ny = 2.36, hole = 0.88;
      K.body(out, 0.03, KO, KO, [0, 0, -0.32], { p: g, shell: true }); rim(K, out, -0.33, -0.02, KS, { p: g, shell: true });
      var tg = K.group(null, { p: g }), buzz = K.vib(tg, { axis: 'z', amp: 0.012, damp: 2.6 });
      K.body(out, 0.028, KO, KO, [0, 0, -0.014], { p: tg, holes: [[0, hole, 0.135]], bevel: 0.006, shell: true });
      /* rope-pattern edging and rosette */
      var rope = ctex('rope', 256, 16, function (c) { c.fillStyle = '#f0ddb0'; c.fillRect(0, 0, 256, 16); c.fillStyle = '#2a140a'; for (var i = 0; i < 16; i++) { c.beginPath(); c.moveTo(i * 16, 0); c.lineTo(i * 16 + 8, 0); c.lineTo(i * 16 + 14, 16); c.lineTo(i * 16 + 6, 16); c.fill(); } });
      rope.repeat.set(9, 1); var rm = new T.MeshStandardMaterial({ map: rope, roughness: 0.4 });
      line(K, out, 0, 0.016, rm, tg); K.torus(0.17, 0.014, rm, [0, hole, 0.0], { p: tg, cast: false }); ring(K, 0.133, 0.145, W.ebony(), [0, hole, 0.003], tg);
      var br = K.onlyXray(K.group(null, { p: g })); [0.66, 1.08].forEach(function (y) { K.box(0.62, 0.035, 0.05, W.spruce(), [0, y, -0.055], { p: br }); }); [-1, 1].forEach(function (s) { K.rod([s * 0.06, 0.6, -0.045], [s * 0.2, 0.12, -0.045], 0.014, W.spruce(), { p: br }); }); [0.4, 1.05].forEach(function (y) { K.box(0.6, 0.045, 0.025, W.spruce(), [0, y, -0.29], { p: br }); });
      K.box(0.34, 0.1, 0.045, W.rosewood(), [0, by - 0.015, 0.02], { p: tg }); K.box(0.26, 0.02, 0.055, W.ivory(), [0, by, 0.04], { p: tg });
      bowl(K, [[1.3, 0.12, 0.26], [1.42, 0.115, 0.13], [1.56, 0.11, 0.095], [ny, 0.1, 0.085]], { mats: [W.mahogany(DS)], p: g });
      K.body(trap(1.12, 0.135, ny, 0.112), 0.034, W.rosewood(), W.rosewood(), [0, 0, 0.017], { p: g, bevel: 0.004 });
      frets(K, g, ny, by, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17], function (y) { return 0.111 + (ny - y) * 0.018; }, 0.036, W.silver(), 0.008);
      [5, 7, 10, 12].forEach(function (n) { K.cyl(0.02, 0.02, 0.006, W.ivory(), [0, (fretY(ny, by, n) + fretY(ny, by, n - 1)) / 2, 0.034], { p: g, rx: PI / 2, seg: 14, cast: false }); });
      K.box(0.225, 0.03, 0.055, W.ivory(), [0, ny + 0.01, 0.028], { p: g });
      /* crown-shaped head */
      var hd = K.group([0, ny + 0.02, 0], { p: g, rx: -0.2 });
      K.body([[-0.11, 0], [0.11, 0], [0.18, 0.1], [0.2, 0.48], [0.15, 0.58], [0.09, 0.53], [0, 0.62], [-0.09, 0.53], [-0.15, 0.58], [-0.2, 0.48], [-0.18, 0.1]], 0.07, KO, W.mahogany(), [0, 0, -0.025], { p: hd, bevel: 0.01 });
      [0.17, 0.4].forEach(function (y) { [-1, 1].forEach(function (s) { K.cyl(0.018, 0.022, 0.08, W.gold(), [s * 0.11, y, 0.035], { p: hd, rx: PI / 2, seg: 14 }); K.rod([s * 0.14, y, -0.07], [s * 0.26, y, -0.07], 0.012, W.gold(), { p: hd }); K.ball(0.055, W.ivory(), [s * 0.29, y, -0.07], { p: hd, s: [0.6, 0.95, 0.45] }); }); });
      var xs = [-0.081, -0.027, 0.027, 0.081], ny4 = xs.map(function () { return W.nylon('#fbf8ee'); });
      xs.forEach(function (x, i) { K.rod([x, 0, 0.04], [(i < 2 ? -1 : 1) * 0.11, [0.17, 0.4, 0.4, 0.17][i], 0.055], 0.007, ny4[i], { p: hd, cast: false }); K.rod([x * 1.25, by, 0.07], [x * 1.25, by - 0.06, 0.045], 0.007, ny4[i], { p: g, cast: false }); });
      strings(K, S, g, { id: 'ukulele', open: [67, 60, 64, 69], frets: 15, r: [0.0085, 0.0115, 0.0095, 0.008], damp: 3, mats: ny4, top: xs.map(function (x) { return [x, ny, 0.06]; }), bot: xs.map(function (x) { return [x * 1.25, by, 0.072]; }), tap: [by, 1.15],
        lh: { s: 1.02, ang: 0.1 }, rh: { y: 1.12, pose: 'point', s: 1.05, ang: PI + 0.35, lift: 0.3, updown: true }, hit: function () { buzz.hit(S.amp); } });
      ripple(K, tg, [0, by + 0.05, 0.03], 0.42);
      K.air([[0, 0.2, -0.16], [0, 1.15, -0.16]], 0.26, { p: g, waves: 1 });
      K.sound([0, hole, 0.1], { p: g, move: [0, 0, 1.4], r0: 0.13, r1: 0.8 });
      stand(K, g, [0, 0.65, -0.33], null, { mat: W.teak() });
      /* garland */
      for (var i = 0; i < 26; i++) { var a = i / 26 * PI * 2, fx = -0.75 + Math.cos(a) * 0.52, fz = 0.5 + Math.sin(a) * 0.33, col = ['#e8437a', '#ffd34f', '#ffffff', '#ff7a45'][i % 4]; for (var q = 0; q < 5; q++) K.ball(0.05, M.matte(col), [fx + Math.cos(q * 1.257 + i) * 0.05, 0.07 + (q % 2) * 0.012, fz + Math.sin(q * 1.257 + i) * 0.05], { s: [1, 0.45, 1], cast: false }); K.ball(0.025, M.matte('#ffb400'), [fx, 0.1, fz], { cast: false }); }
      var L = function (t, p, o) { K.label(t, K.group(p, { p: g }), o); };
      L('弦钮|Tuners', [-0.35, 2.75, 0], {}); L('音孔|Sound hole', [0.17, hole, 0.03], { from: 3 }); L('相思木琴箱|Koa-wood body', [-0.38, 0.25, 0.02], {}); L('琴码|Bridge', [0.2, by, 0.05], { from: 1, to: 2 }); L('音梁|Braces', [0.3, 0.66, -0.05], { xray: true });
    }
  });

  /* ================= BANJO ================= */
  H.item({
    id: 'banjo', fam: 'pluck', region: 'na', e: '🪕', n: '班卓琴|Banjo',
    what: '琴身像一面小鼓的弹拨乐器，有四弦和五弦两种，声音清脆、热闹。这里是五弦班卓琴。|A plucked instrument whose body is a small drum. There are four- and five-string kinds, with a crisp, lively sound. This one has five strings.',
    how: '琴码直接站在绷紧的鼓皮上。弦一振动，又轻又紧的鼓皮马上跟着上下跳动，很快就把弦的能量变成声音。所以班卓琴声音响、起音快，但也消失得快。背后的木碗把声音往前反射。|The bridge stands right on a tight drum head. When a string swings, the light head jumps at once and quickly turns the string\'s energy into sound. That is why a banjo is loud and sharp but fades fast. The wooden bowl at the back reflects sound forward.',
    nums: [['弦数|Strings', '5 根（一根是短弦）|5 (one is short)'], ['常用定弦|Usual tuning', 'G4 D3 G3 B3 D4'], ['音域|Range', '约 D3–D6|about D3–D6'], ['鼓面直径|Head size', '约 28 cm|about 28 cm']],
    when: '十七世纪加勒比，十九世纪定型|1600s Caribbean, modern form 1800s', year: 1700, place: ['阿巴拉契亚山区, 美国|Appalachia, USA', 36.6, -81.7],
    hist: '班卓琴的祖先是西非的葫芦皮面琴。被贩卖为奴的非洲人在加勒比和北美重新做出了这种琴。十九世纪它有了木框和金属拉钩，传遍美国；二十世纪，五弦班卓琴成了蓝草音乐的灵魂。|Its ancestors are the skin-covered gourd lutes of West Africa, remade in the Caribbean and North America by enslaved Africans. In the 1800s it gained a wooden rim and metal hooks and spread across the United States. In the 1900s the five-string banjo became the heart of bluegrass.',
    famous: ['《雾山破晓》（厄尔·斯克鲁格斯）|Foggy Mountain Breakdown (Earl Scruggs)', '蓝草乐队和老时光舞曲|Bluegrass bands and old-time dance tunes', '早期爵士乐队的四弦班卓|Four-string banjo in early jazz bands'],
    facts: ['第五根弦最短，从琴颈半路开始，却是音最高的一根。|The fifth string is the shortest. It starts partway up the neck and is the highest of all.', '琴身真的是一面鼓：拧紧周围的拉钩，鼓皮就更紧。|The body really is a drum: tightening the hooks around it stretches the head.'],
    care: '鼓皮太松声音会闷，可以把拉钩一点点均匀拧紧，不要一次拧太多。远离潮湿，弹完擦弦。|A slack head sounds dull. Tighten the hooks evenly, a little at a time. Keep it dry and wipe the strings after playing.',
    quiz: [
      ['班卓琴的琴身像什么？|What does the body of a banjo resemble?', ['一面鼓|A drum', '一个瓶子|A bottle', '一本书|A book'], 0, '圆木框上绷着一张鼓皮。|A skin is stretched over a round wooden rim.'],
      ['它的祖先来自哪里？|Where do its ancestors come from?', ['南极|Antarctica', '西非|West Africa', '日本|Japan'], 1, '由非洲人带到美洲。|Africans carried the idea to the Americas.'],
      ['为什么声音很快消失？|Why does its sound fade quickly?', ['弦会断|The strings break', '人按得太重|People press too hard', '鼓皮很快把能量变成声音|The head turns the energy into sound fast'], 2, '又响又短，正是它的特色。|Loud and short: that is its character.']
    ],
    wiki: ['Banjo', '班卓琴'], media: 'five-string banjo',
    voice: { type: 'pluck', decay: 1.35, bright: 0.72, pos: 0.12, damp: 0.24, body: [[330, 3, 0.7], [720, 3, 1.2], [1500, 3, 1.0], [2800, 3, 0.7]], dry: 0.5, click: 0.22, clickF: 3600 },
    range: [50, 79], key: 7, base: 55, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '《她将绕过山来》（美国民歌）|She\'ll Be Coming \'Round the Mountain (American folk song)', bpm: 190, seq: 'D4 E4 G4 G4 G4 G4 E4 D4 B3 D4 G4:4 G4 A4 B4 B4 B4 B4 D5 B4 A4 G4 A4:4' },
    chain: ['指套拨弦|Finger picks', '琴弦振动|String', '琴码|Bridge', '鼓皮跳动|Drum head', '声音向前|Sound forward'],
    view: { cam: [0.5, 2.15, 5.05], at: [0.08, 1.85, 0] },
    steps: [
      { c: '拇指、食指、中指戴着指套，轮流快速拨弦，像滚动的珠子。|Thumb, index and middle finger wear picks and take turns, so the notes roll out like beads.', chain: 0 },
      { c: '细钢弦振动。左边那根短短的第五弦总是空着弹，一直嗡嗡作响。|A thin steel string swings. The short fifth string on the left is always played open as a ringing drone.', chain: 1, cam: [0.3, 2.0, 3.0], at: [-0.1, 1.55, 0] },
      { c: '琴码的三只脚站在鼓皮上，把振动踩进去，整张鼓皮跳动起来。|The bridge stands on the head with three feet and stamps the vibration into it, so the whole head jumps.', chain: 3, xray: true, cam: [-1.1, 1.7, 2.9], at: [-0.42, 1.05, 0] },
      { c: '鼓皮向前发声，向后的声音被木碗反射回来，从边缘的孔传出。|The head sounds forward. Sound going backward bounces off the wooden bowl and escapes through the holes around the rim.', chain: 4, cam: [2.1, 1.8, 3.6], at: [-0.3, 1.2, 0] },
      { c: '按在不同的品上改变弦长；再试试拉紧琴弦，音会变高。|Different frets change the string length. Tighten the strings and every note goes up.', chain: 1 }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat;
      K.stage({ kind: 'wood', paint: '#dfe6d6', floor: '#8a6340' });
      var g = pose(K, 3.45, [0.05, 1.95, 0.1], -0.05, 0.24, -0.5);
      var cy = 0.62, R = 0.5, by = 0.46, ny = 2.74;
      var pot = K.group([0, cy, 0], { p: g, rx: PI / 2 }); /* pot axis: local +y = front */
      /* wooden bowl (resonator), rim, brass tone ring, flange with cut-outs */
      K.lathe([[0.01, -0.44], [0.3, -0.42], [0.52, -0.36], [0.62, -0.27], [0.635, -0.12], [0.615, -0.12], [0.6, -0.25], [0.5, -0.33], [0.01, -0.4]], W.maple(DS), null, { p: pot, shell: true, seg: 64 });
      K.lathe([[R - 0.09, -0.27], [R - 0.02, -0.27], [R - 0.02, -0.02], [R - 0.09, -0.02], [R - 0.09, -0.27]], W.mahogany(DS), null, { p: pot, shell: true, seg: 64 });
      K.torus(R - 0.04, 0.028, W.brass(), [0, -0.02, 0], { p: pot, rx: PI / 2 });
      var fl = []; for (var q = 0; q < 24; q++) { var fa = (q + 0.5) / 24 * PI * 2; fl.push([Math.cos(fa) * 0.565, Math.sin(fa) * 0.565, 0.026, 0.026]); }
      K.body(K.ellipsePts(0.635, 0.635, 64), 0.02, M.chrome(), M.chrome(), [0, cy, -0.115], { p: g, bevel: 0.004, holes: fl.concat([[0, 0, R - 0.03]]) });
      var head = K.membrane([0, cy, 0], R - 0.01, W.skin('#f3eee0'), { face: 'z', p: g, amp: 0.035, damp: 3.2 });
      K.torus(R, 0.024, M.chrome(), [0, cy, 0.005], { p: g }); K.torus(R + 0.015, 0.017, M.chrome(), [0, cy, -0.04], { p: g });
      for (var i = 0; i < 24; i++) { var a = (i + 0.5) / 24 * PI * 2, c = Math.cos(a), s = Math.sin(a); if (s > 0.96) continue;
        K.tube([[c * (R - 0.005), cy + s * (R - 0.005), 0.03], [c * (R + 0.03), cy + s * (R + 0.03), 0.034], [c * (R + 0.045), cy + s * (R + 0.045), 0.0], [c * (R + 0.045), cy + s * (R + 0.045), -0.2]], 0.009, M.chrome(), { p: g, seg: 14, sides: 6 }); K.cyl(0.017, 0.017, 0.045, M.chrome(), [c * (R + 0.045), cy + s * (R + 0.045), -0.075], { p: g, rx: PI / 2, seg: 6 }); }
      /* bridge that rides on the head, tailpiece, arm rest */
      var bg = K.group([0, by, 0], { p: g }), ride = K.vib(bg, { axis: 'z', amp: 0.02, damp: 3 });
      K.body([[-0.2, 0], [-0.13, 0], [-0.1, 0.05], [-0.06, 0.05], [-0.035, 0], [0.035, 0], [0.06, 0.05], [0.1, 0.05], [0.13, 0], [0.2, 0], [0.19, 0.095], [-0.19, 0.095]], 0.035, W.maple(), W.maple(), [0, 0, 0], { p: bg, rx: PI / 2, bevel: 0.004 });
      K.box(0.38, 0.03, 0.014, W.ebony(), [0, 0, 0.1], { p: bg, r: 0.003 });
      K.body(K.smooth([[-0.1, 0.0], [0.1, 0.0], [0.13, 0.12], [0.1, 0.2], [-0.1, 0.2], [-0.13, 0.12]], 30), 0.02, M.chrome(), M.chrome(), [0, cy - R - 0.03, 0.05], { p: g });
      K.tube([[-0.52, 0.78, 0.07], [-0.5, 0.55, 0.1], [-0.42, 0.33, 0.07]], 0.035, M.chrome(), { p: g }).scale.z = 0.7;
      /* neck, pearl-inlaid board, fifth-string peg */
      bowl(K, [[1.08, 0.13, 0.2], [1.28, 0.125, 0.1], [2.14, 0.118, 0.09], [ny, 0.09, 0.085]], { mats: [W.mahogany(DS)], p: g });
      K.body([[-0.142, 1.13], [0.142, 1.13], [0.098, ny], [-0.092, ny], [-0.095, 2.2], [-0.135, 2.13]], 0.05, W.ebony(), W.ebony(), [0, 0, 0.03], { p: g, bevel: 0.004 });
      frets(K, g, ny, by, [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], function (y) { return 0.097 + (ny - y) * 0.026; }, 0.057, W.silver(), 0.007);
      frets(K, g, ny, by, [1, 2, 3, 4, 5], function () { return 0.092; }, 0.057, W.silver(), 0.007);
      [3, 5, 7, 10, 12, 15].forEach(function (n) { var y = (fretY(ny, by, n) + fretY(ny, by, n - 1)) / 2; K.body([[0, 0.05], [0.014, 0.014], [0.05, 0], [0.014, -0.014], [0, -0.05], [-0.014, -0.014], [-0.05, 0], [-0.014, 0.014]], 0.005, W.ivory(), W.ivory(), [0.01, y, 0.056], { p: g, bevel: 0 }); });
      K.box(0.19, 0.03, 0.05, W.ivory(), [0.0, ny + 0.01, 0.045], { p: g });
      var hd = K.group([0, ny + 0.02, 0.0], { p: g, rx: -0.2 });
      K.body(K.smooth([[-0.09, 0], [0.09, 0], [0.13, 0.1], [0.15, 0.3], [0.2, 0.47], [0.13, 0.56], [0.06, 0.52], [0, 0.62], [-0.06, 0.52], [-0.13, 0.56], [-0.2, 0.47], [-0.15, 0.3], [-0.13, 0.1]], 70), 0.07, W.ebony(), W.mahogany(), [0, 0, 0.0], { p: hd, bevel: 0.01 });
      K.body(K.smooth([[0, 0.12], [0.03, 0.03], [0.09, 0.04], [0.05, -0.02], [0, -0.1], [-0.05, -0.02], [-0.09, 0.04], [-0.03, 0.03]], 40), 0.006, W.ivory(), W.ivory(), [0, 0.42, 0.036], { p: hd, bevel: 0 });
      var post = [[-0.09, 0.14], [-0.1, 0.34], [0.1, 0.34], [0.09, 0.14]];
      post.forEach(function (p) { K.cyl(0.017, 0.02, 0.08, M.chrome(), [p[0], p[1], 0.06], { p: hd, rx: PI / 2, seg: 14 }); K.cyl(0.028, 0.028, 0.06, M.chrome(), [p[0], p[1], -0.06], { p: hd, rx: PI / 2, seg: 14 }); K.ball(0.055, W.ivory(), [p[0] * 1.15, p[1], -0.13], { p: hd, s: [1, 0.6, 0.7] }); });
      K.rod([-0.12, 2.17, 0.02], [-0.2, 2.17, 0.02], 0.016, M.chrome(), { p: g }); K.ball(0.05, W.ivory(), [-0.235, 2.17, 0.02], { p: g, s: [0.7, 1, 0.5] });
      var xb = [-0.156, -0.078, 0, 0.078, 0.156], xt = [-0.125, -0.069, -0.023, 0.023, 0.069], st = W.steelString(), wd = W.bronzeString();
      xt.forEach(function (x, i) { if (i) K.rod([x, 0, 0.055], [post[i - 1][0], post[i - 1][1], 0.095], 0.005, st, { p: hd, cast: false }); K.rod([xb[i], by, 0.108], [xb[i] * 0.55, cy - R + 0.06, 0.065], 0.006, st, { p: g, cast: false }); });
      strings(K, S, g, { id: 'banjo', open: [67, 50, 55, 59, 62], frets: 20, drone: [0], r: [0.0055, 0.009, 0.0078, 0.0066, 0.0058], damp: 3.4, mats: [st, wd, st, st, st],
        top: xt.map(function (x, i) { return i ? [x, ny, 0.078] : [x, 2.15, 0.076]; }), bot: xb.map(function (x) { return [x, by, 0.112]; }), tap: [by, 1.1],
        lh: { s: 0.86, ang: 0.1 }, rh: { y: 0.78, pose: 'curl', s: 0.9, ang: PI + 0.4, lift: 0.35, tool: function (rh) { [[0, 0], [0.08, 0], [-0.06, 0]].forEach(function (_, k) { K.cyl(0.034, 0.045, 0.06, M.chrome(), [0.0 + k * 0.018, -0.0 - k * 0.083, 0.0], { p: rh, rx: PI / 2, seg: 14 }); }); } },
        hit: function () { head.hit(S.amp); ride.hit(S.amp); } });
      /* inside: coordinator rods and the air between head and bowl */
      var ir = K.onlyXray(K.group(null, { p: g })); [-0.05, 0.05].forEach(function (x) { K.rod([x, cy - R + 0.05, -0.18], [x, cy + R - 0.05, -0.18], 0.018, M.metal(), { p: ir }); });
      K.air([[0, 0.3, -0.2], [0, 0.95, -0.2]], 0.34, { p: g, waves: 1 });
      K.sound([0, cy, 0.15], { p: g, move: [0, 0, 1.5], r0: 0.35, r1: 1.05 });
      stand(K, g, [0, 0.72, -0.44]);
      var L = function (t, p, o) { K.label(t, K.group(p, { p: g }), o); };
      L('鼓皮|Drum head', [0.3, 0.4, 0.03], {}); L('琴码|Bridge', [0.2, by, 0.1], { from: 1, to: 3 }); L('拉紧鼓皮的钩子|Tension hooks', [-0.5, 0.32, 0], { from: 2 }); L('第五弦的弦钮|Fifth-string peg', [-0.26, 2.17, 0.02], { to: 1 }); L('木碗|Wooden bowl', [0.55, 0.9, -0.3], { from: 2, to: 3 });
    }
  });

  /* ================= MANDOLIN (Neapolitan, bowl back) ================= */
  H.item({
    id: 'mandolin', fam: 'pluck', region: 'eu', e: '🎻', n: '曼陀林|Mandolin',
    what: '八根钢弦两两成对、背面圆鼓鼓的小琴，用拨片快速来回拨出闪闪发亮的颤音。|A small instrument with eight steel strings in four pairs and a rounded back. A pick flicks to and fro to make a shimmering tremolo.',
    how: '每个音都有两根弦一起响，两根弦的音差一点点，听起来就有微微闪动的光泽。短短的钢弦响得不久，所以演奏者用拨片一秒来回拨十几次，把一个音“连”成长音。弯木条拼成的圆背琴箱让空气共鸣，从椭圆形音孔传出。|Every note comes from two strings together. They are never perfectly identical, which gives a gentle shimmer. Short steel strings do not ring for long, so the player flicks the pick a dozen or more times a second to turn one note into a long one. The air in the ribbed bowl resonates and leaves through the oval hole.',
    nums: [['弦数|Strings', '8 根（4 对）|8 (4 pairs)'], ['定弦|Tuning', 'G3 D4 A4 E5'], ['音域|Range', '约 G3–A6|about G3–A6'], ['弦长|String length', '约 33 cm|about 33 cm']],
    when: '约1750年定型|modern form about 1750', year: 1750, place: ['那不勒斯, 意大利|Naples, Italy', 40.85, 14.27],
    hist: '曼陀林由中世纪和文艺复兴时期的小鲁特琴演变而来。十八世纪中叶，那不勒斯的制琴师做出圆背、金属弦的样式，走进歌剧院和家庭。十九世纪末它风靡欧洲和美国，后来美国的平背曼陀林成为蓝草音乐的主角之一。|It grew out of small lutes of the Middle Ages and Renaissance. In the mid 1700s makers in Naples created the round-backed, metal-strung form heard in opera houses and homes. It was a craze in Europe and America in the late 1800s, and flat-backed American mandolins later became stars of bluegrass.',
    famous: ['《C大调曼陀林协奏曲》（维瓦尔第）|Mandolin Concerto in C major (Antonio Vivaldi)', '《唐璜》中的小夜曲（莫扎特）|Serenade from Don Giovanni (W. A. Mozart)', '那不勒斯民歌伴奏|Accompaniment for Neapolitan songs'],
    facts: ['它的定弦和小提琴完全一样，所以会拉小提琴的人很快就能找到音。|It is tuned exactly like a violin, so violinists find the notes quickly.', '圆背由许多条烤弯的薄木片一条条拼成，像船底一样。|The round back is built from many thin strips of wood bent by heat, like the hull of a boat.'],
    care: '圆背不要压着放，用琴架或带托的琴盒。八根钢弦拉力大，长期不弹可以稍微放松。|Do not rest weight on the round back: use a stand or a fitted case. Eight steel strings pull hard, so slacken them slightly for long storage.',
    quiz: [
      ['曼陀林的弦怎么排？|How are the strings arranged?', ['一共一根|Just one', '两根一对，共四对|In four pairs', '围成一圈|In a circle'], 1, '一对弦同音，声音更亮、有闪烁感。|Each pair shares a note, for a brighter shimmer.'],
      ['怎样把短短的音变长？|How does a player make a short note last?', ['用拨片快速来回拨|Flick the pick quickly to and fro', '用力吹气|Blow hard', '踩踏板|Press a pedal'], 0, '这种奏法叫“震音”。|This is called tremolo.'],
      ['它的定弦和哪种乐器一样？|Which instrument has the same tuning?', ['大鼓|Bass drum', '长笛|Flute', '小提琴|Violin'], 2, '都是 G、D、A、E。|Both use G, D, A, E.']
    ],
    wiki: ['Mandolin', '曼陀林'], media: 'mandolin music',
    voice: { type: 'pluck', decay: 2.0, bright: 0.72, pos: 0.13, damp: 0.24, course: 6, roll: 11, body: [[210, 5, 0.8], [430, 5, 0.9], [1200, 3, 0.7], [2600, 3, 0.6]], click: 0.14, clickF: 3800 },
    range: [55, 88], key: 7, base: 67, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '《欢乐颂》（贝多芬）|Ode to Joy (Beethoven)', bpm: 112, seq: 'B4 B4 C5 D5 D5 C5 B4 A4 G4 G4 A4 B4 B4:1.5 A4:.5 A4:2 B4 B4 C5 D5 D5 C5 B4 A4 G4 G4 A4 B4 A4:1.5 G4:.5 G4:2' },
    chain: ['拨片来回拨|Pick flicks', '成对的弦|Paired strings', '琴码与面板|Bridge & top', '圆琴箱空气|Air in bowl', '椭圆音孔|Oval hole'],
    view: { cam: [0.7, 2.05, 4.55], at: [0.08, 1.74, 0] },
    steps: [
      { c: '手指捏着拨片，在弦上飞快地来回拨。|Fingers hold a pick and flick it rapidly up and down across the strings.', chain: 0 },
      { c: '两根一对的钢弦一起振动，声音闪闪发亮。|Both strings of a pair swing together, giving a sparkling sound.', chain: 1, cam: [0.4, 2.0, 2.9], at: [-0.05, 1.5, 0] },
      { c: '琴码把振动传给面板。圆圆的背由许多弯木条拼成，里面装着共鸣的空气。|The bridge shakes the top. The round back is built of many bent ribs and holds the air that resonates.', chain: 3, xray: true, cam: [3.3, 1.6, 1.3], at: [-0.25, 1.15, -0.2] },
      { c: '空气从椭圆形的音孔进进出出，把声音送出来。|Air pumps in and out of the oval hole and sends the sound out.', chain: 4, cam: [1.9, 1.9, 3.4], at: [-0.1, 1.35, 0] },
      { c: '按不同的品改变弦长，音就变高变低。|Press different frets to change the string length and the note.', chain: 1 }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat;
      K.stage({ kind: 'rug', paint: '#f0dfc6', floor: '#a3713f', rug: '#4e6b52', trim: '#e9d09a' });
      var g = pose(K, 3.0, [0.1, 1.82, 0.15], -0.02, 0.5, -0.46);
      var by = 0.52, ny = 2.26, holeY = 0.98;
      var out = K.smooth(K.mirror([[0, 0], [0.24, 0.035], [0.43, 0.2], [0.505, 0.46], [0.47, 0.74], [0.36, 1.03], [0.23, 1.28], [0.12, 1.5], [0, 1.52]]), 120);
      bowl(K, [[0.0, 0.03, 0.02], [0.035, 0.24, 0.24], [0.2, 0.43, 0.5], [0.46, 0.505, 0.64], [0.74, 0.47, 0.62], [1.03, 0.36, 0.48], [1.28, 0.23, 0.3], [1.5, 0.12, 0.14]], { ribs: 19, puff: 0.012, mats: [W.rosewood(DS), W.maple(DS)], p: g, shell: true });
      /* clasp where the ribs meet */
      K.body(K.smooth([[-0.3, 0.1], [0, -0.0], [0.3, 0.1], [0.27, 0.02], [0, -0.05], [-0.27, 0.02]], 40), 0.2, W.rosewood(), W.rosewood(), [0, 0.02, -0.11], { p: g, shell: true });
      var tg = K.group(null, { p: g }), buzz = K.vib(tg, { axis: 'z', amp: 0.01, damp: 2.4 });
      K.body(out, 0.026, W.spruce(), W.spruce(), [0, 0, -0.012], { p: tg, holes: [[0, holeY, 0.17, 0.12]], bevel: 0.004, shell: true });
      var mop = ctex('mop', 256, 32, function (c) { c.fillStyle = '#17110d'; c.fillRect(0, 0, 256, 32); for (var i = 0; i < 16; i++) { c.fillStyle = ['#f4efe2', '#dfe9e6', '#f3dfe0'][i % 3]; c.beginPath(); c.moveTo(i * 16 + 8, 4); c.lineTo(i * 16 + 15, 16); c.lineTo(i * 16 + 8, 28); c.lineTo(i * 16 + 1, 16); c.fill(); } });
      mop.repeat.set(5, 1); var mo = new T.MeshStandardMaterial({ map: mop, roughness: 0.2 });
      line(K, out, 0.0, 0.02, mo, tg);
      var or = K.group([0, holeY, 0.004], { p: tg }); or.scale.set(1.42, 1, 1); K.torus(0.135, 0.018, mo, null, { p: or, cast: false }); K.torus(0.165, 0.006, W.ebony(), null, { p: or, cast: false });
      /* tortoise-shell pickguard inlay with a butterfly */
      K.body(K.smooth([[-0.16, 0.86], [0, 0.83], [0.16, 0.86], [0.25, 0.77], [0.18, 0.67], [0.05, 0.71], [0, 0.65], [-0.05, 0.71], [-0.18, 0.67], [-0.25, 0.77]], 60), 0.008, M.gloss('#4a1c0e'), M.gloss('#4a1c0e'), [0, 0, 0.003], { p: tg, bevel: 0 });
      /* bridge (loose, held by string pressure) and tailpiece */
      K.body([[-0.27, 0], [0.27, 0], [0.2, 0.06], [0.14, 0.075], [-0.14, 0.075], [-0.2, 0.06]], 0.045, W.ebony(), W.ebony(), [0, by, 0], { p: tg, rx: PI / 2, bevel: 0.006 }); K.box(0.27, 0.018, 0.02, W.ivory(), [0, by, 0.082], { p: tg });
      K.body(K.smooth([[-0.1, 0], [0.1, 0], [0.12, 0.09], [0.06, 0.15], [0, 0.13], [-0.06, 0.15], [-0.12, 0.09]], 40), 0.018, W.silver(), W.silver(), [0, -0.01, 0.02], { p: g });
      bowl(K, [[1.42, 0.125, 0.16], [1.56, 0.115, 0.1], [ny, 0.095, 0.085]], { mats: [W.mahogany(DS)], p: g });
      K.body([[-0.13, 1.18], [-0.05, 1.14], [0.05, 1.14], [0.13, 1.18], [0.1, ny], [-0.1, ny]], 0.03, W.ebony(), W.ebony(), [0, 0, 0.012], { p: g, bevel: 0.004 });
      frets(K, g, ny, by, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17], function (y) { return 0.099 + (ny - y) * 0.028; }, 0.03, W.silver(), 0.007);
      [5, 7, 10, 12].forEach(function (n) { K.cyl(0.018, 0.018, 0.005, W.ivory(), [0, (fretY(ny, by, n) + fretY(ny, by, n - 1)) / 2, 0.028], { p: g, rx: PI / 2, seg: 14, cast: false }); });
      K.box(0.2, 0.025, 0.045, W.ivory(), [0, ny + 0.01, 0.025], { p: g });
      var hd = K.group([0, ny + 0.02, 0], { p: g, rx: -0.28 });
      K.body(K.smooth([[-0.1, 0], [0.1, 0], [0.15, 0.1], [0.155, 0.45], [0.11, 0.56], [0.05, 0.6], [0, 0.68], [-0.05, 0.6], [-0.11, 0.56], [-0.155, 0.45], [-0.15, 0.1]], 60), 0.065, W.rosewood(), W.rosewood(), [0, 0, -0.03], { p: hd, bevel: 0.008 });
      [-1, 1].forEach(function (s) { K.box(0.035, 0.44, 0.01, W.silver(), [s * 0.125, 0.29, 0.006], { p: hd, r: 0.002 }); [0.13, 0.24, 0.35, 0.46].forEach(function (y) { K.cyl(0.013, 0.015, 0.05, W.silver(), [s * 0.085, y, 0.02], { p: hd, rx: PI / 2, seg: 12 }); K.rod([s * 0.13, y, -0.03], [s * 0.21, y, -0.03], 0.008, W.silver(), { p: hd }); K.ball(0.034, W.ivory(), [s * 0.23, y, -0.03], { p: hd, s: [0.6, 1, 0.5] }); }); });
      var xt = [-0.077, -0.032, 0.013, 0.058], xb = [-0.114, -0.047, 0.02, 0.087], pr = 0.02, st = W.steelString(), wb = W.bronzeString(), ms = [wb, wb, st, st];
      xt.forEach(function (x, i) { [0, pr].forEach(function (d, k) { var j = i < 2 ? i * 2 + k : (3 - i) * 2 + (1 - k); K.rod([x + d, 0, 0.035], [(i < 2 ? -1 : 1) * 0.085, [0.13, 0.24, 0.35, 0.46][j], 0.035], 0.004, ms[i], { p: hd, cast: false }); K.rod([xb[i] + d, by, 0.092], [(xb[i] + d) * 0.6, 0.12, 0.035], 0.0045, ms[i], { p: g, cast: false }); }); });
      strings(K, S, g, { id: 'mandolin', open: [55, 62, 69, 76], frets: 17, pair: pr, r: [0.0075, 0.0065, 0.0052, 0.0045], amp: 0.022, mats: ms, top: xt.map(function (x) { return [x, ny, 0.05]; }), bot: xb.map(function (x) { return [x, by, 0.094]; }), tap: [by, 1.15],
        lh: { s: 0.95, ang: 0.08 }, rh: { y: 0.8, pose: 'pinch', s: 0.98, ang: PI + 0.4, trem: 9, tool: plec(K, '#7a2f1a') }, hit: function () { buzz.hit(S.amp); } });
      var br = K.onlyXray(K.group(null, { p: g })); [0.72, 1.2].forEach(function (y) { K.box(y < 1 ? 0.9 : 0.5, 0.035, 0.05, W.spruce(), [0, y, -0.05], { p: br }); });
      ripple(K, tg, [0, by + 0.05, 0.03], 0.42);
      K.air([[0, 0.2, -0.25], [0, 0.6, -0.33], [0, 1.15, -0.2]], 0.32, { p: g, waves: 1 });
      K.sound([0, holeY, 0.1], { p: g, move: [0, 0, 1.4], r0: 0.13, r1: 0.8 });
      stand(K, g, [0, 0.6, -0.62], null, { mat: W.rosewood() });
      var L = function (t, p, o) { K.label(t, K.group(p, { p: g }), o); };
      L('成对的弦|Paired strings', [0.1, 1.7, 0.06], { from: 1, to: 1 }); L('椭圆音孔|Oval sound hole', [-0.17, holeY, 0.03], { from: 3 }); L('圆背木条|Bent ribs of the bowl', [0.4, 0.6, -0.4], {}); L('琴码|Bridge', [-0.27, by, 0.05], { from: 1, to: 2 });
    }
  });

  /* ================= HARP (concert pedal harp) ================= */
  H.item({
    id: 'harp', fam: 'pluck', region: 'eu', e: '🎼', n: '竖琴|Harp',
    what: '高高的弦乐器，几十根弦像帘子一样竖着，手指拨出流水般的声音。这里是管弦乐团用的踏板竖琴。|A tall instrument with dozens of upright strings like a curtain. Fingers pluck a sound like running water. This is the pedal harp used in orchestras.',
    how: '每个音都有自己的弦：长而粗的弦音低，短而细的弦音高。弦的下端拉在斜斜的音板上，弦一振动就一下一下拉动音板，音板再推动共鸣箱里的空气，声音从前面的音板和背后的孔传出。脚下的七个踏板通过柱子里的细杆转动小圆盘，把弦夹短一点，音就升高半音。|Each note has its own string: long thick ones are low, short thin ones are high. The strings pull on the sloping soundboard, so every swing tugs it, and the board drives the air in the sound box. Sound leaves from the board and from holes at the back. Seven pedals move rods inside the column that turn small discs, shortening the strings a little to raise them by a semitone.',
    nums: [['弦数|Strings', '约 47 根|about 47'], ['音域|Range', '约 C1–G7（六个半八度）|about C1–G7 (6½ octaves)'], ['踏板|Pedals', '7 个，每个 3 档|7, with 3 positions each'], ['高度|Height', '约 1.8 米|about 1.8 m']],
    when: '约5000年前；踏板竖琴约1810年|about 5,000 years ago; pedal harp about 1810', year: -3000, place: ['巴黎, 法国|Paris, France', 48.86, 2.35],
    hist: '四五千年前，美索不达米亚和古埃及就有竖琴。中世纪的爱尔兰和威尔士把它当作国家的骄傲，爱尔兰的国徽就是一架竖琴。1810年左右，埃拉尔在巴黎和伦敦完成双动踏板，竖琴从此能演奏所有的调，走进交响乐团。|Harps were played in Mesopotamia and ancient Egypt four to five thousand years ago. In medieval Ireland and Wales the harp was a national pride, and Ireland\'s emblem is still a harp. Around 1810 Sébastien Érard, working in Paris and London, perfected the double-action pedals that let the harp play in every key and join the orchestra.',
    famous: ['《长笛与竖琴协奏曲》（莫扎特）|Concerto for Flute and Harp (W. A. Mozart)', '《花之圆舞曲》开头独奏（柴可夫斯基）|Waltz of the Flowers, opening solo (Tchaikovsky)', '《神圣与世俗舞曲》（德彪西）|Danses sacrée et profane (Claude Debussy)'],
    facts: ['所有 C 弦是红色，F 弦是黑色或蓝色，帮助演奏者找到位置。|All C strings are red and all F strings are black or blue, so the player can find the way.', '竖琴手只用八根手指，小指不弹弦。|Harpists use only eight fingers: the little fingers do not pluck.'],
    care: '弦多、拉力很大，要经常调音。搬动时用专用推车，避开冷气口和阳光。|With so many strings pulling hard it needs tuning often. Move it on a special trolley and keep it from air vents and sunlight.',
    quiz: [
      ['竖琴上红色的弦是什么音？|Which note are the red strings?', ['A', 'C', 'G'].map(function (x) { return x + '|' + x; }), 1, '红色是 C，黑色或蓝色是 F。|Red is C; black or blue is F.'],
      ['踏板有什么用？|What do the pedals do?', ['让弦升高半音|Raise strings by a semitone', '让竖琴走路|Make the harp walk', '打开灯|Switch on a light'], 0, '踏板通过柱子里的杆转动小圆盘。|They turn small discs through rods in the column.'],
      ['哪种弦的音最低？|Which strings are lowest?', ['短而细的|Short thin ones', '全部一样|All the same', '长而粗的|Long thick ones'], 2, '长而重的弦振动得慢。|Long heavy strings swing slowly.']
    ],
    wiki: ['Pedal harp', '竖琴'], media: 'harp solo music',
    voice: { type: 'pluck', decay: 4.2, bright: 0.2, pos: 0.4, damp: 0.12, body: [[160, 3, 0.7], [340, 3, 0.7], [700, 2, 0.3]], click: 0.05, clickF: 1500 },
    range: [24, 96], key: 0, padFrom: 57, base: 60, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '《伦敦德里小调》（爱尔兰民歌）|Londonderry Air (Irish folk tune)', bpm: 84, seq: 'B3:.5 C4:.5 D4:.5 E4:1.5 D4:.5 E4:.5 A4:.5 G4:.5 E4:.5 D4:.5 C4:.5 A3:2 C4:.5 E4:.5 F4:.5 G4:1.5 A4:.5 G4:.5 E4:.5 C4:.5 E4:.5 D4:2.5' },
    chain: ['指尖拨弦|Fingertip', '长长短短的弦|Strings', '斜音板|Soundboard', '共鸣箱空气|Air in sound box', '声音传出|Sound out'],
    view: { cam: [1.2, 2.5, 5.75], at: [0.02, 1.9, 0] },
    steps: [
      { c: '两只手从两边伸向琴弦，指尖一拨一放。|Two hands reach the strings from either side; each fingertip pulls a string and lets go.', chain: 0 },
      { c: '被拨的那根弦在振动。红弦是 C，深蓝弦是 F。|The plucked string swings. Red strings are C and dark blue ones are F.', chain: 1, cam: [0.7, 2.4, 3.6], at: [0.0, 2.0, 0] },
      { c: '弦拉动斜斜的音板，音板推动共鸣箱里的空气。柱子里还能看到连着踏板的细杆。|The strings tug the sloping soundboard, which drives the air in the sound box. Inside the column you can see the rods from the pedals.', chain: 3, xray: true, cam: [2.5, 2.3, 4.7], at: [0.1, 1.65, 0] },
      { c: '声音从音板和共鸣箱背后的椭圆孔传出来。|Sound leaves from the soundboard and from the oval holes in the back of the box.', chain: 4, cam: [5.0, 2.4, 3.6], at: [0.2, 1.7, 0] },
      { c: '踩下踏板，脖子上的小圆盘就转动，把弦变短，音升高半音。拖动音高滑块看看。|Press a pedal and the little discs on the neck turn, shorten the strings and raise them a semitone. Try the pitch slider.', chain: 1 }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat, gold = W.gold({ roughness: 0.3 }), wood = W.maple();
      K.stage({ kind: 'wood', paint: '#aab4c9', floor: '#9b7148' });
      var g = K.group([0.05, 0, 0]); g.rotation.y = 0.12;
      var A = [-0.72, 0.62], B = [0.98, 2.66], sl = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / sl, dy = (B[1] - A[1]) / sl;
      /* sound box: a tapered half-round shell behind the soundboard */
      var box = K.group([A[0], A[1], 0], { p: g });
      box.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 0, 1), new T.Vector3(dx, dy, 0), new T.Vector3(-dy, dx, 0)));
      var pr = [[-0.22, 0.4, 0.44], [0.3, 0.37, 0.41], [1.2, 0.27, 0.31], [2.2, 0.16, 0.2], [sl + 0.12, 0.11, 0.14]];
      bowl(K, pr, { mats: [W.maple(DS)], p: box, shell: true, e: 0.75, uvx: 2 });
      var fl = ctex('harpflower', 256, 512, function (c, w, h) {
        c.drawImage(H.mtex.spruce().image.getContext ? H.mtex.spruce().image : H.mtex.spruce().userData.cv, 0, 0, w, h); c.lineCap = 'round';
        [-1, 1].forEach(function (s) { for (var i = 0; i < 5; i++) { var x = w / 2 + s * (62 - i * 7), y = h - 60 - i * 92; c.strokeStyle = '#b07a1c'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y + 46); c.bezierCurveTo(x + s * 26, y + 20, x - s * 20, y - 10, x, y - 46); c.stroke(); for (var q = 0; q < 6; q++) { c.fillStyle = i % 2 ? '#a8323a' : '#c9921f'; c.beginPath(); c.ellipse(x + Math.cos(q * 1.047) * 9, y + Math.sin(q * 1.047) * 9, 7, 5, q * 1.047, 0, 7); c.fill(); } c.fillStyle = '#f7e2a0'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); c.fillStyle = '#4e7a3a'; c.beginPath(); c.ellipse(x + s * 14, y + 30, 11, 5, s * 0.7, 0, 7); c.fill(); } });
      });
      var flm = varnish(fl); var sb = K.group(null, { p: box }), buzz = K.vib(sb, { axis: 'z', amp: 0.012, damp: 2 });
      var plate = K.body([[-0.4, -0.22], [0.4, -0.22], [0.11, sl + 0.1], [-0.11, sl + 0.1]], 0.03, flm, W.spruce(), [0, 0, 0], { p: sb, bevel: 0.005, shell: true });
      var uv = plate.geometry.attributes.uv, pp = plate.geometry.attributes.position; for (var ui = 0; ui < uv.count; ui++) uv.setXY(ui, pp.getX(ui) / 0.84 + 0.5, (pp.getY(ui) + 0.22) / (sl + 0.4));
      K.rod([0, -0.15, 0.022], [0, sl + 0.05, 0.022], 0.024, W.maple(), { p: sb });
      [0.35, 0.8, 1.25, 1.7].forEach(function (y, i) { var d = [0.405, 0.355, 0.3, 0.255][i]; K.ball(0.13, M.matte('#1a0d07'), [0, y, -d + 0.013], { p: box, s: [0.62 - i * 0.08, 1.0, 0.13], cast: false }); });
      ripple(K, sb, [0, 1.0, 0.05], 0.3);
      /* neck: the harmonic curve */
      var up = [[-1.08, 3.5], [-0.85, 3.44], [-0.55, 3.27], [-0.2, 3.09], [0.15, 3.0], [0.5, 3.05], [0.8, 3.1], [1.05, 3.02], [1.18, 2.84], [1.2, 2.66]], lo = [[1.02, 2.7], [0.95, 2.86], [0.75, 2.91], [0.5, 2.86], [0.15, 2.78], [-0.2, 2.86], [-0.55, 3.03], [-0.85, 3.2], [-1.05, 3.24]];
      var nk = K.curve(up).getPoints(60).concat(K.curve(lo).getPoints(60)).map(function (p) { return [p.x, p.y]; });
      K.body(nk, 0.17, W.maple(), W.maple(), [0, 0, -0.03], { p: g });
      var plateY = function (x) { var i; for (i = 1; i < lo.length; i++) if (x >= lo[i][0]) { var a = lo[i - 1], b = lo[i], u = (x - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * u; } return 3.24; };
      var bp = []; for (var q = 0; q <= 40; q++) { var x = -0.98 + q * 1.92 / 40; bp.push([x, plateY(x) + 0.03]); } var bpu = bp.map(function (p) { return [p[0], p[1] + 0.12]; }).reverse();
      K.body(bp.concat(bpu), 0.016, W.brass(), W.brass(), [0, 0, 0.06], { p: g, bevel: 0.003 });
      /* column with fluting, gilded base and crown */
      var cx = -1.12, col = K.group([cx, 0, 0], { p: g });
      K.cyl(0.085, 0.1, 2.75, wood, [0, 1.85, 0], { p: col, shell: true });
      for (var f = 0; f < 14; f++) { var fa = f / 14 * PI * 2; K.rod([Math.cos(fa) * 0.1, 0.72, Math.sin(fa) * 0.1], [Math.cos(fa) * 0.085, 3.1, Math.sin(fa) * 0.085], 0.012, gold, { p: col, shell: true }); }
      K.lathe([[0.11, 3.08], [0.13, 3.1], [0.1, 3.14], [0.12, 3.24], [0.17, 3.34], [0.18, 3.42], [0.14, 3.46], [0.14, 3.55], [0.19, 3.6], [0.2, 3.66], [0.12, 3.7], [0, 3.72]], gold, null, { p: col });
      for (var c1 = 0; c1 < 10; c1++) { var ca = c1 / 10 * PI * 2; K.ball(0.05, gold, [Math.cos(ca) * 0.165, 3.7, Math.sin(ca) * 0.165], { p: col, s: [0.7, 1.5, 0.7] }); K.ball(0.045, gold, [Math.cos(ca) * 0.15, 3.36, Math.sin(ca) * 0.15], { p: col, s: [0.7, 1.7, 0.7] }); }
      K.lathe([[0.19, 0.44], [0.2, 0.5], [0.13, 0.56], [0.15, 0.62], [0.12, 0.7], [0.13, 0.74], [0.1, 0.78]], gold, null, { p: col });
      /* pedal box, feet, seven pedals */
      K.body(K.smooth([[-1.36, -0.3], [-0.4, -0.44], [-0.2, -0.36], [-0.2, 0.36], [-0.4, 0.44], [-1.36, 0.3], [-1.42, 0]], 50), 0.34, W.maple(), W.maple(), [0, 0.3, 0], { p: g, rx: PI / 2, shell: true });
      K.body(K.smooth([[-1.4, -0.33], [-0.4, -0.47], [-0.16, -0.38], [-0.16, 0.38], [-0.4, 0.47], [-1.4, 0.33], [-1.46, 0]], 50), 0.05, gold, gold, [0, 0.13, 0], { p: g, rx: PI / 2 });
      [[-1.25, 0.3], [-1.25, -0.3], [-0.35, 0.4], [-0.35, -0.4]].forEach(function (p) { K.ball(0.09, gold, [p[0], 0.06, p[1]], { p: g, s: [1.3, 0.75, 1] }); });
      var pedals = [0, 1, 2, 3, 4, 5, 6].map(function (i) { var z = (i - 3) * 0.115, pg = K.group([-0.25, 0.27, z], { p: g }); K.tube([[0, 0, 0], [0.18, 0.02, 0], [0.32, -0.02, 0]], 0.02, W.brass(), { p: pg }); K.box(0.12, 0.03, 0.075, W.brass(), [0.36, -0.03, 0], { p: pg }); return K.press(pg, { rot: true, axis: 'z', d: -0.35 }); });
      var rods = K.onlyXray(K.group(null, { p: g })); for (var r = 0; r < 7; r++) { var ra = r / 7 * PI * 2; K.tube([[-0.3, 0.3, (r - 3) * 0.1], [cx + 0.1, 0.38, (r - 3) * 0.03], [cx + Math.cos(ra) * 0.05, 0.6, Math.sin(ra) * 0.05], [cx + Math.cos(ra) * 0.05, 3.2, Math.sin(ra) * 0.05]], 0.011, W.brass(), { p: rods, seg: 40, sides: 6 }); }
      /* 47 strings, C1 to G7 */
      var ST = [], names = [0, 2, 4, 5, 7, 9, 11], red = W.nylon('#d8262c'), blue = W.nylon('#1d3a78'), gut = W.nylon('#f6eedb'), wire = W.bronzeString();
      for (var i = 0; i < 47; i++) {
        var u = Math.pow(i / 46, 0.93), bx = A[0] - 0.12 + (B[0] - A[0] + 0.08) * u, byy = A[1] + (bx - A[0]) * dy / dx + 0.03, tx = bx - 0.1 + 0.1 * u, ty = plateY(tx) + 0.06;
        var m = 12 * (2 + Math.floor(i / 7)) + names[i % 7], k = i % 7, rad = 0.0105 - 0.0065 * u;
        var mt = k === 0 ? red : k === 3 ? blue : i < 11 ? wire : gut, z = 0.085;
        ST.push({ m: m, s: K.string([tx, ty, z], [bx, byy, 0.0], rad, mt, { p: g, amp: 0.028, damp: 1.5, dir: [0.25, 0, 1], ref: { m: m }, hit: 0.016 }), x: bx, tx: tx, y: byy, ty: ty });
        K.cyl(0.011, 0.011, 0.05, W.silver(), [tx, ty + 0.12, 0.08], { p: g, rx: PI / 2, seg: 8, cast: false }); K.rod([tx, ty + 0.12, 0.09], [tx, ty, z], rad * 0.8, mt, { p: g, cast: false });
        var dc = K.cyl(0.019, 0.019, 0.012, W.gold(), [tx + 0.004, ty - 0.03, 0.077], { p: g, rx: PI / 2, seg: 10, cast: false }); ST[i].disc = dc;
      }
      var near = hand(K, g, [0, 1.9, 0.1], 'pinch', 0.1, 0.72, { lift: 0.4 }), far = hand(K, g, [0.35, 2.35, -0.03], 'pinch', 0.25, 0.68, { lift: -0.3 }); far.h.scale.y = -1;
      K.shell(near);
      var cur = ST[23], sharp = 0, dirY = 0;
      K.onHit(function (pad) {
        if (pad.m == null) return; var b = 0; sharp = 0;
        for (var j = 0; j < 47; j++) if (ST[j].m <= pad.m) b = j;
        sharp = pad.m - ST[b].m; cur = ST[b]; cur.s.pluck(S.amp); buzz.hit(S.amp); if (sharp) pedals[b % 7].press(1.2);
        ST.forEach(function (s, j) { s.disc.scale.setScalar(sharp && j % 7 === b % 7 ? 1.7 : 1); }); cur.s.stop(sharp ? 0.056 : 0);
      });
      K.on(function () {
        var k = S.force ? 1 : Math.min(1, S.dt * 14), hy = cur.y + (cur.ty - cur.y) * 0.45, hx = cur.x + (cur.tx - cur.x) * 0.45, w = S.hitT < 0.4 ? Math.sin(PI * S.hitT / 0.4) : 0;
        near.position.x += (hx + 0.02 + w * 0.07 - near.position.x) * k; near.position.y += (hy - near.position.y) * k; near.position.z = 0.09 + w * 0.06;
      });
      K.air([[-0.6, 0.55, 0], [0.1, 1.3, 0], [1.0, 2.45, 0]].map(function (p) { return [p[0] + dy * 0.16, p[1] - dx * 0.16, 0]; }), 0.2, { p: g, waves: 2, n: 300 });
      K.sound([-0.1, 1.55, 0.1], { p: g, move: [-0.3, 0.4, 1.4], r0: 0.25, r1: 1.1 });
      K.sound([0.5, 1.35, 0], { p: g, axis: 'x', move: [1.1, -0.5, 0], r0: 0.12, r1: 0.6, color: '#c0567a' });
      K.label('琴柱（内有踏板杆）|Column (pedal rods inside)', [-1.05, 2.2, 0.1], {}); K.label('音板|Soundboard', [-0.35, 1.0, 0.2], { from: 2 }); K.label('转盘|Discs', [-0.1, 2.92, 0.12], { from: 4 }); K.label('七个踏板|Seven pedals', [0.1, 0.25, 0.3], {}); K.label('共鸣箱|Sound box', [0.75, 1.75, 0.15], { from: 2 });
    }
  });

  /* ================= SITAR ================= */
  H.item({
    id: 'sitar', fam: 'pluck', region: 'in', e: '🪕', n: '西塔琴|Sitar',
    what: '北印度最有名的弹拨乐器：葫芦琴身、长长的空心琴颈、可以移动的弧形铜品，声音带着“嗡——”的光芒。|The best-known plucked instrument of North India: a gourd body, a long hollow neck, movable arched frets and a shimmering, buzzing tone.',
    how: '琴码的顶面又宽又微微拱起。弦振动时在这个小斜面上一碰一离，长度不停地微微变化，产生许多高频泛音，就是那种“嗡嗡”的光泽。弧形品的下面还藏着十几根共鸣弦，没有人拨它们，但当主弦弹到同样的音时，它们会自己跟着响。|The top of the bridge is wide and slightly curved. As a string swings it keeps touching and leaving this gentle slope, so its length changes a little all the time. That creates many high overtones: the famous buzz. Beneath the arched frets lie about a dozen more strings that nobody plucks. When the main string plays their note, they ring by themselves.',
    nums: [['主弦|Main strings', '6–7 根|6–7'], ['共鸣弦|Sympathetic strings', '约 11–13 根|about 11–13'], ['音域|Range', '约三个半八度|about 3½ octaves'], ['长度|Length', '约 1.2 米|about 1.2 m']],
    when: '约十八世纪|about the 1700s', year: 1750, place: ['德里, 印度|Delhi, India', 28.65, 77.23],
    hist: '西塔琴大约在十八世纪的莫卧儿王朝德里形成，融合了波斯长颈琴和印度本地琴的特点；确切的发明过程没有定论。十九世纪加上了共鸣弦。二十世纪中叶，拉维·香卡到世界各地演出，连摇滚乐队也迷上了它。|The sitar took shape in Mughal Delhi around the 1700s, mixing ideas from Persian long-necked lutes and older Indian instruments; its exact origin is debated. Sympathetic strings were added in the 1800s. From the mid 1900s Ravi Shankar carried it around the world and even rock bands fell for its sound.',
    famous: ['拉格即兴演奏（与塔布拉鼓合作）|Raga improvisation with tabla drums', '《西塔琴协奏曲第一号》（拉维·香卡）|Sitar Concerto No. 1 (Ravi Shankar)', '《挪威的森林》中的西塔琴（披头士）|Sitar in Norwegian Wood (The Beatles)'],
    facts: ['把弦横着拉紧，一根品上就能滑出好几个音，这叫“弥因德”。|By pulling the string sideways a player can glide through several notes on one fret. This is called meend.', '弹奏者食指戴着铁丝做的拨子“米兹拉布”。|The player wears a wire plectrum called a mizrab on the index finger.'],
    care: '葫芦又薄又脆，怕碰撞、怕潮。放在软垫或专用箱里，琴码磨平后要请师傅重新修整。|The gourd is thin and brittle, so protect it from knocks and damp. Keep it on a cushion or in a hard case. A worn bridge needs reshaping by an expert.',
    quiz: [
      ['西塔琴的大琴身常用什么做？|What is the big round body often made from?', ['葫芦|A gourd', '铁|Iron', '玻璃|Glass'], 0, '晒干的大葫芦又轻又能共鸣。|A dried gourd is light and resonates well.'],
      ['藏在品下面的弦怎么会响？|How do the hidden strings sound?', ['有人偷偷拨|Someone secretly plucks them', '主弦的振动让它们跟着响|The main string sets them ringing', '用电池|Batteries'], 1, '这叫共鸣。|This is called resonance.'],
      ['嗡嗡的声音从哪里来？|Where does the buzz come from?', ['琴里有蜜蜂|Bees inside', '琴颈上的油漆|Paint on the neck', '宽而微拱的琴码|The wide, curved bridge'], 2, '弦轻轻碰着琴码斜面。|The string brushes the sloping bridge.']
    ],
    wiki: ['Sitar', '西塔琴'], media: 'sitar', rec: 'File:Sitar clipping.ogg',
    voice: { type: 'pluck', decay: 4.6, bright: 0.72, pos: 0.09, damp: 0.16, buzz: 0.75, body: [[190, 4, 0.6], [620, 3, 0.6], [2300, 2, 0.7]], dry: 0.8, click: 0.14, clickF: 4200, mix: [{ v: { type: 'pluck', decay: 6, bright: 0.5, pos: 0.3, damp: 0.12, buzz: 0.4 }, ratio: 1, g: 0.16, at: 0.05 }] },
    range: [48, 77], key: 0, base: 60, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '印度音阶小段（原创）|Raga-style phrase (original)', bpm: 96, seq: 'C4:2 B3:.5 D4:.5 C4 E4:.5 D4:.5 E4 G4:1.5 A4:.5 G4:.5 F4:.5 E4 D4:.5 E4:.5 G4:.5 A4:.5 B4 C5:2 B4:.5 A4:.5 G4 E4:.5 F4:.5 D4 C4:3' },
    chain: ['铁丝拨子拨弦|Wire plectrum', '主弦振动|Main string', '拱形琴码与共鸣弦|Curved bridge & sympathetic strings', '葫芦空气|Air in gourd', '声音传出|Sound out'],
    view: { cam: [0.55, 2.6, 5.7], at: [0.1, 1.62, 0] },
    steps: [
      { c: '右手食指戴着铁丝拨子往下拨，左手在弧形铜品上滑动。|The right index finger strikes with a wire plectrum while the left hand glides along the arched brass frets.', chain: 0 },
      { c: '主弦在振动。仔细看，品的下面还有一排细弦也在跟着动。|The main string swings. Look closely: the thin strings beneath the frets are moving too.', chain: 1, cam: [0.2, 2.6, 2.9], at: [-0.1, 1.6, 0] },
      { c: '弦在宽宽的琴码上擦着，发出嗡嗡声；琴码再推动木面板和葫芦里的空气。|The string grazes the wide bridge and buzzes. The bridge then drives the wooden top and the air in the gourd.', chain: 2, xray: true, cam: [-0.2, 2.0, 2.9], at: [-0.75, 0.85, 0] },
      { c: '大葫芦里的空气跟着共鸣，长长的空心琴颈也帮忙，声音又长又亮。|The air in the big gourd resonates and the long hollow neck helps too. The sound is long and bright.', chain: 3, cam: [2.4, 2.4, 3.8], at: [-0.4, 1.1, 0] },
      { c: '左手往下按短琴弦，音变高；把弦横拉，还能滑出更多音。|Stop the string nearer the body for a higher note; pull it sideways to slide between notes.', chain: 1 }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat, brass = W.brass();
      K.stage({ kind: 'rug', paint: '#f0dcc0', floor: '#9b6a42', rug: '#8d2f2f', trim: '#e6b95c' });
      var g = pose(K, 3.7, [0.12, 1.66, 0.1], -0.12, 0.2, -0.72);
      var by = 0.55, ny = 3.1;
      var gourd = ctex('gourd', 512, 512, function (c, w, h) { c.fillStyle = '#7b3413'; c.fillRect(0, 0, w, h); for (var i = 0; i < 380; i++) { var r = 8 + rnd(i) * 40, x = rnd(i + 1) * w, y = rnd(i + 2) * h, q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rnd(i + 3) > 0.5 ? 'rgba(200,100,30,.22)' : 'rgba(45,12,4,.25)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); } });
      bowl(K, [[0, 0.04, 0.03], [0.03, 0.24, 0.2], [0.2, 0.46, 0.5], [0.52, 0.56, 0.68], [0.82, 0.48, 0.6], [1.04, 0.3, 0.36], [1.2, 0.17, 0.2]], { mats: [varnish(gourd, DS)], p: g, shell: true, n: 60 });
      var fo = K.smooth(K.mirror([[0, 0], [0.24, 0.03], [0.46, 0.2], [0.56, 0.52], [0.48, 0.82], [0.3, 1.04], [0.17, 1.2], [0, 1.2]]), 110);
      var tg = K.group(null, { p: g }), buzz = K.vib(tg, { axis: 'z', amp: 0.012, damp: 1.6 });
      K.body(fo, 0.04, W.teak(), W.teak(), [0, 0, 0], { p: tg, bevel: 0.015, shell: true });
      line(K, fo.map(function (p) { return [p[0] * 0.965, 0.52 + (p[1] - 0.52) * 0.965]; }), 0.018, 0.008, W.ivory(), tg);
      /* carved leaves where gourd meets neck */
      [-1, 1].forEach(function (s) { K.body(K.smooth([[0, 1.36], [s * 0.15, 1.24], [s * 0.2, 1.1], [s * 0.36, 0.99], [s * 0.26, 0.93], [s * 0.14, 1.0], [s * 0.06, 0.9], [0, 1.02]], 50), 0.03, W.rosewood(), W.rosewood(), [0, 0, 0.022], { p: tg, bevel: 0.008 }); });
      /* two inlaid flowers */
      [-0.33, 0.33].forEach(function (x) { for (var q = 0; q < 8; q++) K.ball(0.026, W.ivory(), [x + Math.cos(q * PI / 4) * 0.045, 0.72 + Math.sin(q * PI / 4) * 0.045, 0.02], { p: tg, s: [1, 1, 0.25], cast: false }); K.ball(0.018, M.matte('#a02a22'), [x, 0.72, 0.024], { p: tg, s: [1, 1, 0.3], cast: false }); });
      /* neck, face plate with inlaid edges */
      bowl(K, [[1.1, 0.16, 0.2], [1.4, 0.15, 0.16], [3.45, 0.14, 0.15], [3.6, 0.1, 0.1]], { mats: [W.teak(DS)], p: g, shell: true });
      K.body(trap(1.15, 0.155, 3.5, 0.14), 0.03, W.teak(), W.teak(), [0, 0, 0], { p: g, bevel: 0.006, shell: true });
      [-1, 1].forEach(function (s) { K.rod([s * 0.143, 1.2, 0.016], [s * 0.128, 3.45, 0.016], 0.007, W.ivory(), { p: g }); });
      K.ball(0.13, W.teak(), [0, 3.58, -0.05], { p: g, s: [1, 0.8, 0.8] });
      /* 20 arched frets tied on with thread */
      for (var n = 1; n <= 20; n++) { var fy = fretY(ny, by, n); K.tube([[-0.165, fy, -0.02], [-0.14, fy, 0.045], [0, fy, 0.085], [0.14, fy, 0.045], [0.165, fy, -0.02]], 0.0105, brass, { p: g, seg: 20, sides: 6 }); [-1, 1].forEach(function (s) { K.rod([s * 0.163, fy - 0.012, -0.03], [s * 0.163, fy + 0.012, -0.03], 0.012, W.silk('#d8c39a'), { p: g, cast: false }); }); }
      /* main bridge: broad curved bone top on little legs; small bridge for the sympathetic strings */
      var bg = K.group([0, by, 0], { p: tg });
      [-0.13, 0.13].forEach(function (x) { K.box(0.05, 0.13, 0.07, W.rosewood(), [x, 0, 0.05], { p: bg }); });
      K.body(K.ellipsePts(0.09, 0.03, 30, 0, 0), 0.38, W.ivory(), W.ivory(), [0, 0, 0.095], { p: bg, ry: PI / 2, rz: PI / 2, bevel: 0.004 });
      K.box(0.26, 0.05, 0.035, W.ivory(), [0, by + 0.24, 0.035], { p: tg });
      K.body(K.smooth([[-0.09, 0.05], [0, -0.02], [0.09, 0.05], [0.05, 0.12], [-0.05, 0.12]], 30), 0.03, W.ivory(), W.ivory(), [0, 0.0, 0.02], { p: g });
      K.box(0.25, 0.025, 0.09, W.ivory(), [0, ny, 0.055], { p: g });
      /* pegs: big ones at the top, small ones for the sympathetic strings down the side */
      [[-0.13, 3.42, [-1, 0, 0]], [-0.13, 3.2, [-1, 0, 0]], [-0.14, 2.92, [-1, 0, 0]], [-0.14, 2.62, [-1, 0, 0]], [-0.145, 2.32, [-1, 0, 0]], [-0.06, 3.3, [0, 0, 1]], [0.06, 3.42, [0, 0, 1]]].forEach(function (q) { peg(K, g, [q[0], q[1], q[2][2] ? 0.01 : -0.06], q[2], 0.12, W.rosewood(), { round: true, tip: W.ivory(), s: 1.05 }); });
      var tar = [], scale = [0, 2, 4, 5, 7, 9, 11];
      for (var t = 0; t < 11; t++) { var ty = 1.42 + t * 0.13, tx = -0.105 + t * 0.021; peg(K, g, [-0.15, ty + 0.03, -0.05], [-1, 0, 0], 0.045, W.rosewood(), { round: true, s: 0.5 }); K.cyl(0.012, 0.012, 0.008, W.ivory(), [tx, ty, 0.017], { p: g, rx: PI / 2, seg: 10, cast: false }); tar.push({ pc: scale[(t + 6) % 7], s: K.string([tx, ty, 0.022], [tx * 0.95, by + 0.24, 0.056], 0.0035, W.steelString(), { p: g, amp: 0.02, damp: 0.9, dir: [1, 0, 0], phase: t }) }); }
      /* playing strings, two rhythm (chikari) strings and drones */
      var st = W.steelString(), bz = W.bronzeString(), all = [[0.085, 0.13, st, 0.006], [0.045, 0.085, bz, 0.0075], [0.01, 0.045, bz, 0.0065], [-0.025, 0.005, bz, 0.0085]];
      strings(K, S, g, { id: 'sitar', open: [53, 48], frets: 24, r: [0.0062, 0.0078], amp: 0.04, damp: 1.3, mats: [st, bz], top: [[0.085, ny, 0.108], [0.045, ny, 0.108]], bot: [[0.125, by, 0.128], [0.08, by, 0.128]], tap: [by, 1.2],
        lh: { s: 0.84, ang: 0.06, pose: 'curl' }, rh: { y: 0.86, pose: 'point', s: 0.92, ang: PI + 0.5, lift: 0.3, updown: true, tool: function (rh) { K.tube([[0.03, 0.01, 0.03], [0, 0.03, 0.02], [-0.05, 0, -0.03], [0, -0.03, 0.02], [0.03, -0.01, 0.03]], 0.008, W.steelString(), { p: rh }); } },
        hit: function (_, pad) { buzz.hit(S.amp); extra.forEach(function (s) { s.pluck(0.35 * S.amp); }); tar.forEach(function (q) { q.s.pluck((q.pc === ((pad.m % 12) + 12) % 12 ? 1 : 0.22) * S.amp); }); } });
      var extra = [[0.01, 0.04], [-0.025, 0.0], [-0.06, -0.045]].map(function (x) { return K.string([x[0], ny, 0.106], [x[1], by, 0.127], 0.0065, bz, { p: g, amp: 0.012, damp: 1.6, dir: [1, 0, 0] }); }).concat([[-0.14, 2.62], [-0.145, 2.32]].map(function (q, i) { return K.string([q[0], q[1], 0.07], [-0.09 - i * 0.04, by, 0.127], 0.005, st, { p: g, amp: 0.012, damp: 1.6, dir: [1, 0, 0] }); }));
      [0.125, 0.08, 0.04, 0, -0.045, -0.09, -0.13].forEach(function (x) { K.rod([x, by, 0.127], [x * 0.35, 0.06, 0.04], 0.0045, st, { p: g, cast: false }); });
      [[0.085, 0.06, 3.42], [0.045, -0.06, 3.3], [0.01, -0.1, 3.42], [-0.025, -0.12, 3.2], [-0.06, -0.13, 2.95]].forEach(function (q) { K.rod([q[0], ny, 0.106], [q[1], Math.max(q[2], ny + 0.1), 0.04], 0.0045, st, { p: g, cast: false }); });
      /* second gourd behind the neck */
      K.ball(0.3, varnish(gourd), [0, 2.82, -0.5], { p: g, s: [1, 0.95, 0.9], shell: true }); K.cyl(0.1, 0.07, 0.12, brass, [0, 2.82, -0.2], { p: g, rx: PI / 2 });
      ripple(K, tg, [0, by, 0.04], 0.45);
      K.air([[0, 0.2, -0.25], [0, 0.6, -0.35], [0, 1.1, -0.15]], 0.38, { p: g, waves: 1 }); K.air([[0, 1.3, -0.07], [0, 3.3, -0.07]], 0.08, { p: g, waves: 3, n: 120, size: 0.05 });
      K.sound([0, 0.6, 0.2], { p: g, move: [0, 0.2, 1.4], r0: 0.3, r1: 1.0 });
      /* ring cushion under the gourd */
      var cu = K.torus(0.36, 0.15, M.fabric('#c98a2e'), [-0.92, 0.13, -0.3], { rx: PI / 2 }); cu.scale.z = 0.85;
      var L = function (t, p, o) { K.label(t, K.group(p, { p: g }), o); };
      L('葫芦琴身|Gourd body', [-0.45, 0.4, 0], {}); L('弧形铜品|Arched frets', [0.16, 2.0, 0.05], { from: 0, to: 1 }); L('共鸣弦|Sympathetic strings', [-0.1, 1.45, 0.03], { from: 1, to: 2 }); L('琴码|Curved bridge', [0.2, by, 0.12], { from: 2 }); L('共鸣弦的小弦轴|Small pegs', [-0.25, 2.1, -0.05], { from: 4 });
    }
  });

  /* lay an instrument flat: neck pointing to the right (and away by `yaw`), strings facing up */
  function flat(K, at, yaw, lift) {
    var o = K.group(at); o.rotation.y = yaw; var t = K.group(null, { p: o }); t.rotation.z = lift || 0;
    var g = K.group(null, { p: t }); g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0)));
    g.outer = o; return g;
  }

  /* ================= VEENA (Saraswati veena) ================= */
  H.item({
    id: 'veena', fam: 'pluck', region: 'in', e: '🪷', n: '维纳琴|Veena',
    what: '南印度最受尊敬的弹拨乐器，横放在地上弹奏：大木碗、长琴颈、二十四个铜品，尽头雕着龙头神兽。这里是萨拉斯瓦蒂维纳琴。|The most honoured plucked instrument of South India, laid across the lap or floor: a big wooden bowl, a long neck with 24 brass frets and a carved dragon-like head. This is the Saraswati veena.',
    how: '手指拨弦，弦在微微拱起的铜片琴码上轻擦，产生丰富的泛音。琴码站在木碗的面板上，带动面板和碗里的空气共鸣。左手把弦往旁边拉，弦绷得更紧，音就平滑地升高，像在唱歌。旁边的三根侧弦用小指拨，用来打拍子和持续主音。|The finger plucks and the string grazes a gently curved brass plate on the bridge, giving rich overtones. The bridge stands on the lid of the wooden bowl and drives the lid and the air inside. Pulling the string sideways tightens it, so the note slides up smoothly, like a voice. Three side strings, plucked by the little finger, keep the beat and the home note.',
    nums: [['弦数|Strings', '4 根主弦 + 3 根侧弦|4 main + 3 side'], ['铜品|Frets', '24 个|24'], ['音域|Range', '约三个半八度|about 3½ octaves'], ['长度|Length', '约 1.3 米|about 1.3 m']],
    when: '现代样式约十七世纪|modern form about the 1600s', year: 1630, place: ['坦贾武尔, 印度|Thanjavur, India', 10.79, 79.14],
    hist: '“维纳”这个名字在印度古籍里已有两千多年，最初泛指各种弦乐器。今天这种有二十四品的样子，大约十七世纪在南印度的坦贾武尔宫廷定型。印度教的艺术与学问女神萨拉斯瓦蒂常被画成抱着维纳琴的样子。|The word "veena" appears in Indian texts over 2,000 years old, when it meant many kinds of stringed instrument. The form with 24 fixed frets settled at the court of Thanjavur in South India around the 1600s. Saraswati, the Hindu goddess of art and learning, is often pictured holding a veena.',
    famous: ['《Vatapi Ganapatim》（穆图斯瓦米·迪克希塔尔）|Vatapi Ganapatim (Muthuswami Dikshitar)', '卡纳提克音乐的“塔南”即兴|Tanam improvisation in Carnatic music', '古典舞和祈祷音乐|Music for classical dance and prayer'],
    facts: ['铜品嵌在黑色的蜂蜡和炭粉混合物里，师傅能趁软时一点点调准。|The frets are set in a black mix of beeswax and charcoal, so a maker can nudge each one into tune while it is soft.', '最讲究的琴碗和琴颈由一整块菠萝蜜木雕成。|The finest veenas are carved from a single piece of jackfruit wood.'],
    care: '蜂蜡怕热，千万别放在太阳下或车里，否则品会移位。平放时用软垫托住木碗。|The wax softens in heat, so never leave it in the sun or a car or the frets will move. Rest the bowl on a soft ring.',
    quiz: [
      ['维纳琴怎样演奏？|How is the veena played?', ['横放着，用手指拨|Lying across, plucked with fingers', '吹气|By blowing', '用槌敲|With hammers'], 0, '左手按品，右手拨弦。|The left hand stops the strings and the right plucks.'],
      ['铜品固定在什么里面？|What holds the brass frets?', ['水泥|Cement', '黑色蜂蜡|Black beeswax', '巧克力|Chocolate'], 1, '所以怕晒。|That is why it must not get hot.'],
      ['把弦往旁边拉会怎样？|What happens when the string is pulled sideways?', ['音变低|The note drops', '没有声音|It goes silent', '弦更紧，音升高|It tightens and the note rises'], 2, '张力越大，频率越高。|More tension means a higher note.']
    ],
    wiki: ['Saraswati veena', '维纳琴'], media: 'saraswati veena', rec: 'File:Shri Nilotpala Nayike, rendered on the Veena by L Ramakishnan.ogg',
    voice: { type: 'pluck', decay: 5.2, bright: 0.52, pos: 0.13, damp: 0.24, buzz: 0.42, body: [[140, 4, 0.9], [300, 4, 0.9], [850, 3, 0.5]], dry: 0.75, click: 0.08, clickF: 2200 },
    range: [43, 72], key: 0, base: 55, padFrom: 48, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '五声音阶小段（原创）|Five-note phrase (original)', bpm: 92, seq: 'C3 D3 E3:1.5 D3:.5 E3 G3:2 A3:.5 G3:.5 E3 D3 E3:.5 G3:.5 A3 C4:2 A3:.5 C4:.5 D4 C4 A3 G3:1.5 E3:.5 D3 E3:.5 D3:.5 C3:3' },
    chain: ['手指拨弦|Finger', '琴弦振动|String', '铜面琴码|Brass-topped bridge', '木碗里的空气|Air in the bowl', '声音传出|Sound out'],
    view: { cam: [-0.5, 4.1, 5.6], at: [0.0, 0.62, -0.15] },
    steps: [
      { c: '右手拨弦，左手在铜品上按弦、横拉。琴横放在地上。|The right hand plucks while the left stops and pulls the strings on the brass frets. The instrument lies flat.', chain: 0 },
      { c: '弦在振动，和铜品之间只有一点点空隙。|The string swings just above the brass frets.', chain: 1, cam: [-0.5, 2.9, 3.0], at: [-0.35, 0.8, 0.05] },
      { c: '琴码上的铜片让弦轻轻摩擦，产生丰富的泛音；振动再传进大木碗。|A brass plate on the bridge lets the string graze it, adding overtones. The motion then enters the big wooden bowl.', chain: 3, xray: true, cam: [-1.9, 2.1, 3.0], at: [-1.05, 0.6, 0.2] },
      { c: '木碗里的空气共鸣，声音从面板和小音孔传出来，温暖又绵长。|Air in the bowl resonates and sound leaves from the lid and the small holes, warm and long.', chain: 4, cam: [-2.4, 2.6, 4.0], at: [-0.5, 0.65, 0] },
      { c: '往木碗的方向按，弦变短，音升高。看看尽头的神兽雕刻！|Stop the string nearer the bowl for a higher note. And look at the carved beast at the far end!', chain: 1 }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat, brass = W.brass(), gold = W.gold({ roughness: 0.3 });
      K.stage({ kind: 'rug', paint: '#f3e3c3', floor: '#a4774a', rug: '#7a2447', trim: '#e9bf5e' });
      var g = flat(K, [-1.42, 0.78, 0.55], 0.44, 0.02), by = 0.52, ny = 2.92;
      var jack = ctex('jack', 512, 512, function (c, w, h) { c.fillStyle = '#8a4a1c'; c.fillRect(0, 0, w, h); for (var i = 0; i < 160; i++) { var x = rnd(i) * w; c.strokeStyle = i % 4 ? 'rgba(60,25,6,' + (0.12 + rnd(i + 2) * 0.35) + ')' : 'rgba(225,150,70,.35)'; c.lineWidth = 0.7 + rnd(i + 3) * 2.6; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 16, h * 0.3, x - 16, h * 0.7, x, h); c.stroke(); } });
      var JW = varnish(jack), JD = varnish(jack, DS);
      bowl(K, [[-0.04, 0.05, 0.04], [0.0, 0.3, 0.24], [0.18, 0.52, 0.5], [0.5, 0.6, 0.66], [0.82, 0.52, 0.56], [1.04, 0.31, 0.34], [1.2, 0.18, 0.2]], { mats: [JD], p: g, shell: true, n: 60 });
      /* ivory-coloured pinstripes engraved over the bowl */
      for (var a = 1; a < 12; a++) { var th = PI * a / 12, pts = [[0.0, 0.3, 0.24], [0.18, 0.525, 0.505], [0.5, 0.606, 0.666], [0.82, 0.525, 0.566], [1.04, 0.313, 0.345]].map(function (p) { return [Math.cos(th) * p[1], p[0], -Math.sin(th) * p[2]]; }); K.tube(pts, 0.006, W.ivory(), { p: g, sides: 5, cast: false, shell: true }); }
      var fo = K.smooth(K.mirror([[0, -0.04], [0.3, 0.0], [0.52, 0.18], [0.6, 0.5], [0.52, 0.82], [0.31, 1.04], [0.18, 1.2], [0, 1.2]]), 110);
      var tg = K.group(null, { p: g }), buzz = K.vib(tg, { axis: 'z', amp: 0.012, damp: 1.6 });
      K.body(fo, 0.05, JW, JW, [0, 0, 0], { p: tg, bevel: 0.015, shell: true });
      line(K, fo.map(function (p) { return [p[0] * 0.95, 0.5 + (p[1] - 0.5) * 0.95]; }), 0.022, 0.011, W.ivory(), tg);
      /* two rosettes with small sound holes */
      var ro = ctex('vrose', 256, 256, function (c) { c.fillStyle = '#f0e6cf'; c.fillRect(0, 0, 256, 256); c.translate(128, 128); for (var q = 0; q < 12; q++) { c.save(); c.rotate(q * PI / 6); c.fillStyle = q % 2 ? '#a3282a' : '#2e6b3f'; c.beginPath(); c.ellipse(0, -72, 12, 34, 0, 0, 7); c.fill(); c.fillStyle = '#1a0e08'; c.beginPath(); c.arc(0, -112, 7, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#c9921f'; c.beginPath(); c.arc(0, 0, 30, 0, 7); c.fill(); c.fillStyle = '#1a0e08'; for (var z = 0; z < 6; z++) { c.beginPath(); c.arc(Math.cos(z * 1.047) * 16, Math.sin(z * 1.047) * 16, 5, 0, 7); c.fill(); } });
      [-0.34, 0.34].forEach(function (x) { K.mesh(new T.CircleGeometry(0.12, 40), new T.MeshStandardMaterial({ map: ro, roughness: 0.4 }), [x, 0.8, 0.027], { p: tg, cast: false }); });
      /* neck (hollow) with black wax rails and 24 brass frets */
      bowl(K, [[1.1, 0.19, 0.22], [1.4, 0.18, 0.18], [3.0, 0.17, 0.17]], { mats: [JD], p: g, shell: true, e: 0.8 });
      K.body(trap(1.12, 0.19, 3.0, 0.17), 0.03, JW, JW, [0, 0, 0], { p: g, bevel: 0.006, shell: true });
      [-1, 1].forEach(function (s) { K.box(0.045, ny - 1.1, 0.075, M.matte('#1a1614'), [s * 0.135, (ny + 1.07) / 2, 0.045], { p: g, r: 0.015 }); K.rod([s * 0.178, 1.15, 0.012], [s * 0.163, 2.95, 0.012], 0.007, W.ivory(), { p: g }); });
      for (var n = 1; n <= 24; n++) { var y = fretY(ny, by, n); K.rod([-0.16, y, 0.088], [0.16, y, 0.088], n > 14 ? 0.011 : 0.014, brass, { p: g }); }
      K.box(0.33, 0.03, 0.13, brass, [0, ny + 0.01, 0.055], { p: g });
      /* bridge with brass plate, side arc for the three side strings */
      K.box(0.34, 0.11, 0.09, W.rosewood(), [0, by, 0.06], { p: tg }); K.box(0.35, 0.12, 0.018, brass, [0, by, 0.112], { p: tg, r: 0.008 });
      K.tube([[0.17, by, 0.1], [0.27, by, 0.09], [0.36, by, 0.03]], 0.022, brass, { p: tg });
      /* peg box with four large pegs, three small ones on the neck */
      K.body(trap(2.95, 0.19, 3.36, 0.15), 0.24, JW, JW, [0, 0, -0.07], { p: g, bevel: 0.03 }); K.box(0.2, 0.3, 0.01, M.matte('#1b0d06'), [0, 3.16, 0.052], { p: g, r: 0 });
      [[-1, 3.05], [1, 3.13], [-1, 3.2], [1, 3.28]].forEach(function (q) { peg(K, g, [q[0] * 0.16, q[1], -0.04], [q[0], 0, 0], 0.12, W.rosewood(), { round: true, tip: W.ivory(), s: 1.15 }); });
      [1.75, 2.1, 2.45].forEach(function (yy) { peg(K, g, [0.18, yy + 0.03, -0.06], [1, 0, 0], 0.07, W.rosewood(), { round: true, s: 0.8 }); });
      /* the yali: curling neck and a gilded beast's head */
      K.tube([[0, 3.3, -0.07], [0, 3.52, -0.02], [0, 3.7, -0.06], [0, 3.8, -0.2], [0, 3.78, -0.34]], 0.1, W.lacquer('#9c1d1a'), { p: g });
      [0.2, 0.45, 0.7, 0.92].forEach(function (u) { var c = K.curve([[0, 3.3, -0.07], [0, 3.52, -0.02], [0, 3.7, -0.06], [0, 3.8, -0.2], [0, 3.78, -0.34]]), p = c.getPointAt(u), tn = c.getTangentAt(u), r = K.torus(0.103, 0.018, gold, null, { p: g }); r.position.copy(p); r.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), tn); });
      var yh = K.group([0, 3.78, -0.42], { p: g });
      K.ball(0.14, gold, [0, 0.02, 0.02], { p: yh, s: [1, 1.1, 1] }); K.ball(0.1, gold, [0, 0.15, -0.07], { p: yh, s: [0.95, 1.35, 0.6] }); K.ball(0.085, gold, [0, 0.1, -0.16], { p: yh, s: [0.9, 1.3, 0.45] }); K.ball(0.05, W.lacquer('#b3201c'), [0, 0.17, -0.12], { p: yh, s: [0.8, 1.7, 0.4] });
      [-1, 1].forEach(function (s) { K.ball(0.042, W.ivory(), [s * 0.085, 0.09, 0.07], { p: yh }); K.ball(0.022, M.black(), [s * 0.1, 0.12, 0.085], { p: yh }); K.tube([[s * 0.06, 0.0, 0.12], [s * 0.12, -0.05, 0.22], [s * 0.1, -0.15, 0.26]], 0.022, gold, { p: yh }); K.ball(0.05, W.lacquer('#2f6d3c'), [s * 0.14, -0.02, 0.03], { p: yh, s: [0.4, 1.3, 1] }); for (var q = 0; q < 3; q++) K.mesh(new T.ConeGeometry(0.014, 0.05, 8), W.ivory(), [s * 0.05, 0.14 + q * 0.045, -0.105], { p: yh, rx: -PI / 2 }); });
      /* second gourd under the neck */
      var pap = ctex('vgourd', 256, 256, function (c, w, h) { c.fillStyle = '#a3281f'; c.fillRect(0, 0, w, h); for (var i = 0; i < 12; i++) { c.fillStyle = '#e8b93f'; c.beginPath(); c.moveTo(i * 21.33, 110); c.lineTo(i * 21.33 + 10.6, 170); c.lineTo(i * 21.33 + 21.3, 110); c.fill(); c.beginPath(); c.arc(i * 21.33 + 10.6, 85, 6, 0, 7); c.fill(); } c.fillRect(0, 60, w, 6); c.fillRect(0, 186, w, 6); });
      K.ball(0.27, varnish(pap), [0, 2.55, -0.45], { p: g, shell: true, rx: PI / 2 }); K.cyl(0.13, 0.08, 0.08, brass, [0, 2.55, -0.19], { p: g, rx: PI / 2 });
      var st = W.steelString(), bz = W.bronzeString(), xs = [0.075, 0.025, -0.025, -0.075], xb = [0.11, 0.037, -0.037, -0.11];
      var side = [1.75, 2.1, 2.45].map(function (yy, i) { K.cyl(0.012, 0.012, 0.05, W.ivory(), [0.195, yy, 0.0], { p: g, seg: 10 }); return K.string([0.2, yy, 0.02], [0.24 + i * 0.045, by, 0.115 - i * 0.025], 0.0055, st, { p: g, amp: 0.02, damp: 1.4, dir: [1, 0, 0], phase: i }); });
      strings(K, S, g, { id: 'veena', open: [48, 43, 36, 31], frets: 24, r: [0.0068, 0.0078, 0.009, 0.01], damp: 1.3, amp: 0.04, mats: [st, st, bz, bz], top: xs.map(function (x) { return [x, ny, 0.126]; }), bot: xb.map(function (x) { return [x, by, 0.126]; }), tap: [by, 1.15],
        lh: { s: 0.84, ang: PI - 0.12, left: true, dx: 0, pose: 'curl' }, rh: { y: 0.93, pose: 'curl', s: 0.92, ang: PI + 0.5, lift: 0.4 },
        hit: function () { buzz.hit(S.amp); side.forEach(function (s) { s.pluck(0.3 * S.amp); }); } });
      xs.forEach(function (x, i) { K.rod([x, ny, 0.126], [(i % 2 ? -1 : 1) * 0.07, 3.05 + i * 0.075, 0.02], 0.005, st, { p: g, cast: false }); K.rod([xb[i], by, 0.126], [xb[i] * 0.5, 0.02, 0.05], 0.006, st, { p: g, cast: false }); });
      K.box(0.26, 0.08, 0.05, brass, [0, 0.0, 0.04], { p: g });
      ripple(K, tg, [0, by, 0.05], 0.5);
      K.air([[0, 0.2, -0.25], [0, 0.6, -0.32], [0, 1.1, -0.15]], 0.4, { p: g, waves: 1 }); K.air([[0, 1.3, -0.08], [0, 2.9, -0.08]], 0.09, { p: g, waves: 3, n: 110, size: 0.05 });
      K.sound([0, 0.55, 0.25], { p: g, move: [0, 0.1, 1.5], r0: 0.3, r1: 1.05 });
      /* woven ring under the bowl */
      g.outer.updateMatrixWorld(true); var bw = g.localToWorld(new T.Vector3(0, 0.5, -0.6)); K.torus(0.34, 0.09, M.fabric('#d9a441'), [bw.x, 0.09, bw.z], { rx: PI / 2 });
      var L = function (t, p, o) { K.label(t, K.group(p, { p: g }), o); };
      L('木碗|Wooden bowl', [0.5, 0.3, -0.2], {}); L('铜品和黑蜡|Brass frets in black wax', [0.15, 1.7, 0.1], { from: 0, to: 1 }); L('琴码|Bridge', [-0.15, by, 0.14], { from: 1, to: 3 }); L('神兽头|Carved yali head', [0.0, 3.85, -0.2], {}); L('三根侧弦|Three side strings', [0.28, 1.1, 0.05], { from: 1, to: 2 });
    }
  });

  /* ================= SAPE ================= */
  H.item({
    id: 'sape', fam: 'pluck', region: 'sea', e: '🌿', n: '沙贝琴|Sape',
    what: '婆罗洲内陆原住民的船形弹拨琴，用一整块木头挖成，画满藤蔓花纹，声音像雨林里的流水。|A boat-shaped lute of the inland peoples of Borneo, carved from one piece of wood and painted with curling vines. It sounds like water running through the rainforest.',
    how: '琴身从背后挖空，像一条小船。手指拨弦，弦经过木琴码让正面的薄木板振动，木槽里的空气也跟着共鸣，声音从正面和敞开的背面传出去。主要在一根弦上按品弹旋律，其他弦一直响同一个音，像背景里的河水。|The body is hollowed out from behind like a small canoe. A plucked string shakes the thin wooden front through a wooden bridge, the air in the hollow joins in, and sound leaves from the front and the open back. The tune is played mostly on one string while the others keep sounding the same note, like a river in the background.',
    nums: [['弦数|Strings', '传统 2 根，现在常见 3–4 根或更多|traditionally 2, now often 3–4 or more'], ['音阶|Scale', '常用五声音阶|usually five notes'], ['音域|Range', '约一个半到两个八度|about 1½ to 2 octaves'], ['长度|Length', '约 1 米以上|about 1 m or more']],
    when: '起源不详，至少数百年|origin unclear, at least a few centuries', year: 1700, place: ['乌鲁巴兰, 砂拉越, 马来西亚|Ulu Baram, Sarawak, Malaysia', 3.3, 114.8],
    hist: '沙贝琴属于砂拉越和加里曼丹的肯雅族、加央族等乌鲁人。早期主要在长屋里为治病仪式弹奏，后来成为舞蹈和聚会的音乐。近几十年，演奏家把它带上雨林世界音乐节，加了更多弦和扩音，成为砂拉越的文化象征。|The sape belongs to the Orang Ulu of Sarawak and Kalimantan, such as the Kenyah and Kayan. It was once played mainly for healing rituals in the longhouse and later for dances and gatherings. In recent decades players have brought it to the Rainforest World Music Festival, added strings and amplification, and made it a symbol of Sarawak.',
    famous: ['《Leleng》（肯雅族传统歌舞）|Leleng (traditional Kenyah song and dance)', '犀鸟舞和战士舞伴奏|Music for the hornbill dance and warrior dance', '雨林世界音乐节的演出|Performances at the Rainforest World Music Festival'],
    facts: ['名字也写作 sapeh 或 sampe。|The name is also spelled sapeh or sampe.', '传统的品是用木片或竹片粘上去的，可以移动位置来换音阶。|Traditional frets are bits of wood or bamboo stuck on, so they can be moved to change the scale.'],
    care: '整块木头怕开裂，不要暴晒或放在冷气口。用干软布轻擦彩绘，不要用水。|A single block of wood can crack: keep it from strong sun and air-conditioning. Dust the painting with a dry soft cloth, never water.',
    quiz: [
      ['沙贝琴来自哪里？|Where does the sape come from?', ['婆罗洲|Borneo', '法国|France', '巴西|Brazil'], 0, '主要在砂拉越和加里曼丹。|Mainly Sarawak and Kalimantan.'],
      ['琴身怎样做成？|How is the body made?', ['用铁皮焊接|Welded from tin', '用一整块木头挖空|Hollowed from one piece of wood', '用纸折|Folded from paper'], 1, '背后是空的，像小船。|The back is open, like a little boat.'],
      ['其他几根弦主要做什么？|What do the other strings mostly do?', ['当装饰|Decoration only', '绑住琴头|Hold the head on', '持续发出同一个音|Keep one steady note going'], 2, '这叫持续音。|This is called a drone.']
    ],
    wiki: ['Sapeh', '沙贝琴'], media: 'sape Sarawak lute',
    voice: { type: 'pluck', decay: 3.0, bright: 0.5, pos: 0.17, damp: 0.3, body: [[180, 5, 1.0], [360, 4, 0.7], [950, 3, 0.5]], click: 0.1, clickF: 2000, mix: [{ v: { type: 'pluck', decay: 3, bright: 0.35, pos: 0.25, damp: 0.35 }, ratio: 1, g: 0.12, at: 0.09 }] },
    range: [48, 69], key: 0, scale: [0, 2, 4, 7, 9], base: 55, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '雨林小调（原创小段）|Rainforest tune (original phrase)', bpm: 132, seq: 'C3 G3 A3 G3 E3 G3 D3 E3 C3:2 E3 G3 A3 C4 A3 G3 E3 G3 A3:2 C4 D4 C4 A3 G3 A3 E3 G3 D3 E3 D3 C3 C3:3' },
    chain: ['手指拨弦|Finger', '琴弦振动|String', '琴码与木面|Bridge & front', '空木槽共鸣|Hollow body', '前后传出|Front and back'],
    view: { cam: [0.5, 2.2, 5.3], at: [0.1, 1.85, 0] },
    steps: [
      { c: '右手拇指拨弦，左手在木品上滑来滑去。|The right thumb plucks while the left hand slides along the wooden frets.', chain: 0 },
      { c: '旋律弦在振动，旁边的弦轻轻响着同一个音。|The melody string swings while its neighbours softly keep one note going.', chain: 1, cam: [0.35, 2.0, 3.1], at: [0.0, 1.65, 0] },
      { c: '琴码把振动传给薄薄的木面。整块木头从背后挖空，像一条独木舟。|The bridge shakes the thin wooden front. The single block of wood is hollowed from behind like a dugout canoe.', chain: 3, xray: true, cam: [-1.7, 2.0, 3.2], at: [-0.3, 1.4, -0.05] },
      { c: '从后面看：敞开的木槽。声音从正面和背面一起传出去。|Seen from behind: the open hollow. Sound leaves from the front and the back together.', chain: 4, cam: [-2.7, 2.2, -2.35], at: [-0.15, 1.6, 0] },
      { c: '按不同的品，旋律弦变短，音变高。试试五个音的音阶。|Each fret shortens the melody string and raises the note. Try the five-note scale.', chain: 1 }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat;
      K.stage({ kind: 'wood', paint: '#cfd9b8', floor: '#8a5f38', wall: -3.4 });
      var g = pose(K, 3.6, [0.05, 1.95, 0.1], -0.04, 0.2, -0.45), by = 0.5, ny = 2.78;
      var face = ctex('sapeface', 512, 1024, function (c, w, h) {
        c.scale(1, 1024 / 1536); h = 1536;
        c.fillStyle = '#c98f4b'; c.fillRect(0, 0, w, h);
        for (var i = 0; i < 130; i++) { var gx = rnd(i) * w; c.strokeStyle = i % 3 ? 'rgba(100,55,18,' + (0.1 + rnd(i + 2) * 0.25) + ')' : 'rgba(245,205,140,.3)'; c.lineWidth = 1 + rnd(i + 3) * 3; c.beginPath(); c.moveTo(gx, 0); c.bezierCurveTo(gx + 20, h * 0.3, gx - 20, h * 0.7, gx, h); c.stroke(); }
        /* mirrored hooked tendrils in black with white and red accents */
        c.lineCap = 'round'; c.lineJoin = 'round';
        function spiral(x, y, r, d, turn, col, lw) { c.strokeStyle = col; for (var q = 0; q < 40; q++) { var u = q / 40, u2 = (q + 1) / 40, a = turn + d * u * 4.9, b = turn + d * u2 * 4.9, r1 = r * (1 - u * 0.82), r2 = r * (1 - u2 * 0.82); c.lineWidth = lw * (1 - u * 0.55); c.beginPath(); c.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.lineTo(x + Math.cos(b) * r2, y + Math.sin(b) * r2); c.stroke(); } }
        function hook(x, y, dx, dy, col, lw) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + dx, y + dy * 0.2, x + dx, y + dy); c.stroke(); c.beginPath(); c.arc(x + dx - Math.sign(dx) * 9, y + dy, 9, 0, 7); c.fillStyle = col; c.fill(); }
        [-1, 1].forEach(function (s) {
          c.save(); c.translate(w / 2, 0); c.scale(s, 1);
          for (var k = 0; k < 7; k++) { var y = 140 + k * 196, x = 138 - (k > 4 ? 26 : 0), R = k % 2 ? 48 : 60;
            [['#f6ecd2', 34], ['#15100c', 22]].forEach(function (p, pi) {
              spiral(x, y, R, k % 2 ? 1 : -1, PI * 0.9, p[0], p[1]);
              c.strokeStyle = p[0]; c.lineWidth = p[1]; c.beginPath(); c.moveTo(x - R, y + (k % 2 ? -14 : 14)); c.bezierCurveTo(x - R - 34, y + 70, x + 44, y + 90, x - 4, y + 122); c.stroke();
              hook(x + 34, y + 86, 32, 34, p[0], pi ? 12 : 22); hook(x - 30, y + 74, -34, 24, p[0], pi ? 12 : 22);
            });
            c.fillStyle = '#b3261e'; c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill(); c.fillStyle = '#e7b63a'; c.beginPath(); c.moveTo(x + 58, y + 54); c.lineTo(x + 78, y + 70); c.lineTo(x + 58, y + 86); c.lineTo(x + 48, y + 70); c.fill();
          }
          c.restore();
        });
        c.strokeStyle = '#15100c'; c.lineWidth = 7; c.strokeRect(12, 12, w - 24, h - 24);
      });
      var FM = varnish(face, { roughness: 0.5, clearcoat: 0.35 }), side = W.teak(), sideD = W.teak(DS);
      var half = [[0, 0], [0.24, 0.0], [0.37, 0.07], [0.42, 0.25], [0.43, 0.9], [0.41, 1.5], [0.37, 1.8], [0.27, 1.98], [0.15, 2.08], [0.115, 2.2], [0.11, 2.4]];
      var o1 = K.mirror(half.concat([[0, 2.4]])), out = K.smooth(o1, 150);
      var tg = K.group(null, { p: g }), buzz = K.vib(tg, { axis: 'z', amp: 0.012, damp: 2 });
      var fp = K.body(out, 0.045, FM, side, [0, 0, -0.02], { p: tg, bevel: 0.008, shell: true });
      var uv = fp.geometry.attributes.uv, pp = fp.geometry.attributes.position; for (var i = 0; i < uv.count; i++) uv.setXY(i, pp.getX(i) / 0.92 + 0.5, pp.getY(i) / 2.35);
      /* hollowed log: outer wall, inner wall and the lip at the open back */
      rim(K, out, -0.36, -0.03, sideD, { p: g, shell: true }); var inn = out.map(function (p) { return [p[0] * 0.86, 1.05 + (p[1] - 1.05) * 0.93]; }); rim(K, inn, -0.36, -0.05, W.mahogany(DS), { p: g, shell: true });
      var lip = new T.Shape(); out.forEach(function (p, i) { if (i) lip.lineTo(p[0], p[1]); else lip.moveTo(p[0], p[1]); }); var lh = new T.Path(); inn.slice().reverse().forEach(function (p, i) { if (i) lh.lineTo(p[0], p[1]); else lh.moveTo(p[0], p[1]); }); lip.holes.push(lh);
      K.mesh(new T.ShapeGeometry(lip), sideD, [0, 0, -0.36], { p: g, shell: true });
      K.mesh(new T.ShapeGeometry(new T.Shape(inn.map(function (p) { return new T.Vector2(p[0], p[1]); }))), W.mahogany(DS), [0, 0, -0.05], { p: g, shell: true, cast: false });
      /* solid neck and carved head: a hornbill curling over the pegs */
      K.body([[-0.13, 2.05], [0.13, 2.05], [0.11, ny], [0.13, 3.12], [-0.13, 3.12], [-0.11, ny]], 0.2, side, side, [0, 0, -0.1], { p: g, bevel: 0.03 });
      var blk = W.lacquer('#1c1512'), red = W.lacquer('#a8241c'), yel = W.lacquer('#e0a92e');
      K.body(K.smooth([[-0.12, 3.08], [0.12, 3.08], [0.17, 3.2], [0.12, 3.34], [0.02, 3.42], [-0.06, 3.56], [-0.2, 3.62], [-0.36, 3.55], [-0.46, 3.4], [-0.33, 3.45], [-0.22, 3.44], [-0.17, 3.34], [-0.18, 3.2]], 90), 0.12, blk, blk, [0, 0, -0.1], { p: g, bevel: 0.03 });
      K.body(K.smooth([[-0.04, 3.57], [-0.1, 3.7], [-0.25, 3.74], [-0.36, 3.68], [-0.3, 3.65], [-0.2, 3.61]], 50), 0.08, yel, red, [0, 0, -0.1], { p: g, bevel: 0.02 });
      K.ball(0.03, W.ivory(), [-0.13, 3.51, -0.035], { p: g }); K.ball(0.015, M.black(), [-0.13, 3.51, -0.01], { p: g });
      [[0.17, 3.24, 0.09, -1], [0.14, 3.42, 0.07, 1]].forEach(function (q) { var pts = []; for (var j = 0; j <= 20; j++) { var a = -PI / 2 + q[3] * j / 20 * 4.6, r = q[2] * (1 - j / 26); pts.push([q[0] + 0.07 + Math.cos(a) * r, q[1] + Math.sin(a) * r, -0.1]); } K.tube(pts, 0.024, red, { p: g, seg: 50 }); });
      /* bead and feather tassel */
      for (var b = 0; b < 8; b++) K.ball(0.024, M.gloss(['#e8b93f', '#a8241c', '#f4efe2', '#1f4a7a'][b % 4]), [0.17 + b * 0.012, 3.02 - b * 0.045, -0.02], { p: g }); [-0.05, 0, 0.05].forEach(function (dx, q) { K.body(K.smooth([[0, 0], [0.028, -0.14], [0.02, -0.3], [0, -0.34], [-0.02, -0.3], [-0.028, -0.14]], 24), 0.006, q === 1 ? M.matte('#1a1715') : M.matte('#f3efe4'), M.matte('#e8e2d2'), [0.27 + dx * 0.9, 2.7, -0.01 + q * 0.008], { p: g, rz: dx * 4, bevel: 0 }); });
      /* pegs, nut, wooden bridge, glued-on frets */
      [[-1, 2.92], [1, 2.9], [-1, 3.06], [1, 3.04]].forEach(function (q) { peg(K, g, [q[0] * 0.1, q[1], -0.09], [q[0], 0, 0], 0.13, W.ebony(), { s: 0.85 }); });
      K.box(0.23, 0.035, 0.08, W.ebony(), [0, ny, 0.035], { p: g }); K.box(0.42, 0.07, 0.07, W.ebony(), [0, by, 0.035], { p: tg }); K.box(0.3, 0.02, 0.03, W.bamboo('#e0c680'), [0, by, 0.075], { p: tg, r: 0.004 });
      [2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21].forEach(function (n) { var y = fretY(ny, by, n); K.box(0.17, 0.028, 0.045, W.bamboo('#d9b566'), [0.045, y, 0.022], { p: g, r: 0.008 }); K.ball(0.018, M.matte('#2a1a10'), [-0.035, y, 0.008], { p: g, s: [1, 1.2, 0.6], cast: false }); K.ball(0.018, M.matte('#2a1a10'), [0.125, y, 0.008], { p: g, s: [1, 1.2, 0.6], cast: false }); });
      var st = W.steelString(), bz = W.bronzeString(), dr = [-0.08, -0.035, 0.01].map(function (x, i) { return K.string([x, ny, 0.08], [x * 1.25, by, 0.088], 0.0075, i ? st : bz, { p: g, amp: 0.02, damp: 1.8, dir: [1, 0, 0], phase: i }); });
      [-0.08, -0.035, 0.01, 0.07].forEach(function (x, i) { K.rod([x, ny, 0.08], [(i % 2 ? 1 : -1) * 0.07, [2.92, 2.9, 3.06, 3.04][i], 0.0], 0.006, st, { p: g, cast: false }); K.rod([x * 1.25, by, 0.088], [x * 1.1, by - 0.2, 0.01], 0.006, st, { p: g, cast: false }); });
      strings(K, S, g, { id: 'sape', open: [48], frets: 22, r: [0.0075], damp: 2, amp: 0.045, mats: [st], top: [[0.07, ny, 0.08]], bot: [[0.09, by, 0.09]], tap: [by, 1.2],
        lh: { s: 0.88, ang: 0.08 }, rh: { y: 0.86, pose: 'point', s: 0.95, ang: PI + 0.35, lift: 0.3 }, hit: function () { buzz.hit(S.amp); dr.forEach(function (s) { s.pluck(0.45 * S.amp); }); } });
      ripple(K, tg, [0, by + 0.05, 0.03], 0.4);
      K.air([[0, 0.2, -0.18], [0, 1.9, -0.18]], 0.28, { p: g, waves: 2, n: 260 });
      K.sound([0, 0.9, 0.12], { p: g, move: [0, 0, 1.4], r0: 0.25, r1: 0.95 }); K.sound([0, 1.0, -0.4], { p: g, move: [0, 0, -1.1], r0: 0.25, r1: 0.85, color: '#c0567a' });
      stand(K, g, [0, 1.0, -0.06], null, { mat: W.teak() });
      var L = function (t, p, o) { K.label(t, K.group(p, { p: g }), o); };
      L('犀鸟雕刻|Carved hornbill', [-0.4, 3.6, 0], {}); L('藤蔓彩绘|Painted vines', [-0.35, 0.3, 0.02], { to: 2 }); L('粘上的木品|Glued-on frets', [0.15, 1.65, 0.05], { from: 1, to: 1 }); L('挖空的木槽|Hollow body', [-0.2, 1.4, -0.3], { from: 2, to: 3 }); L('木琴码|Wooden bridge', [0.22, by, 0.06], { from: 1, to: 2 });
    }
  });

  /* ================= GAMBUS (Malay lute) ================= */
  H.item({
    id: 'gambus', fam: 'pluck', region: 'sea', e: '🎶', n: '甘布斯琴|Gambus',
    what: '马来世界的短颈拨弦琴。这里是细长的“马来甘布斯”，用一整块木头挖成，下半面蒙着羊皮。|A short-necked lute of the Malay world. This is the slender Gambus Melayu, carved from one block of wood with goatskin over its lower half.',
    how: '拨子拨响成对的弦。琴码站在绷紧的羊皮上，所以羊皮像小鼓面一样跟着跳，声音带点“砰”的鼓味。挖空的木身让空气共鸣。琴颈上没有品，手指可以在弦上滑动，唱出弯弯的装饰音。|A plectrum strikes the paired strings. The bridge stands on tight goatskin, so the skin jumps like a little drum head and gives the tone a drum-like thump. Air in the hollowed body joins in. The neck has no frets, so fingers can slide and bend the notes like a singer.',
    nums: [['弦数|Strings', '通常 7 根（3 对加 1 根单弦）|often 7 (3 pairs + 1 single)'], ['音域|Range', '约两个多八度|a little over 2 octaves'], ['品|Frets', '没有|none'], ['长度|Length', '约 90–100 cm|about 90–100 cm']],
    when: '约数百年前|several centuries ago', year: 1500, place: ['柔佛, 马来西亚|Johor, Malaysia', 1.49, 103.74],
    hist: '这种琴和也门的“甘布斯／卡姆布斯”是亲戚，随着阿拉伯商人和移民渡过印度洋来到马来群岛，确切年代不详。它为扎宾舞伴奏，在柔佛、文莱、沙巴和苏门答腊都有。另一种更像乌德琴的大肚甘布斯，也叫“哈德拉毛甘布斯”。|It is a cousin of the Yemeni qanbus and crossed the Indian Ocean with Arab traders and settlers; exactly when is uncertain. It accompanies the zapin dance and is found in Johor, Brunei, Sabah and Sumatra. A rounder kind, much like the oud, is called gambus Hadhramaut.',
    famous: ['扎宾舞曲|Zapin dance music', '柔佛加扎勒（Ghazal）乐队|Ghazal ensembles of Johor', '婚礼和节庆演奏|Weddings and celebrations'],
    facts: ['扎宾舞曲开头常有一段自由的甘布斯独奏，叫“taksim”，舞者先行礼。|Zapin often opens with a free gambus solo called taksim while the dancers greet the audience.', '弯弯的琴头常雕成鸟或花的样子。|The curved head is often carved as a bird or a flower.'],
    care: '羊皮怕潮：天气湿时会松，声音变闷。收在干燥的地方，不要用湿布擦琴皮。|Goatskin goes slack and dull in damp weather. Store it somewhere dry and never wipe the skin with a wet cloth.',
    quiz: [
      ['马来甘布斯的下半面蒙着什么？|What covers the lower half of a Gambus Melayu?', ['羊皮|Goatskin', '塑料袋|A plastic bag', '铜片|Copper'], 0, '所以声音有点像小鼓。|So it sounds a little like a drum.'],
      ['它常为哪种舞蹈伴奏？|Which dance does it often accompany?', ['芭蕾|Ballet', '扎宾|Zapin', '探戈|Tango'], 1, '扎宾是有阿拉伯渊源的马来舞蹈。|Zapin is a Malay dance with Arab roots.'],
      ['琴颈上没有品有什么好处？|What is the advantage of having no frets?', ['琴比较轻|It weighs less', '不用按弦|No need to press', '可以滑音|Notes can slide'], 2, '手指可以停在任何地方。|The finger can stop anywhere on the string.']
    ],
    wiki: ['Gambus', '甘布斯琴'], media: 'gambus lute Malay',
    voice: { type: 'pluck', decay: 1.7, bright: 0.52, pos: 0.13, damp: 0.34, course: 5, body: [[170, 4, 1.0], [420, 4, 1.1], [1100, 3, 0.6]], dry: 0.55, click: 0.16, clickF: 2400 },
    range: [45, 72], key: 2, scale: [0, 1, 4, 5, 7, 8, 10], base: 57, padFrom: 50, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '扎宾风格小段（原创）|Zapin-style phrase (original)', bpm: 168, seq: 'D3 D3 A3 A3 G3 F#3 G3:2 A3 G3 F#3 D#3 D3:2 D3 F#3 G3 A3 A#3 A3 G3 F#3 G3 A3:2 D4 C4 A#3 A3 G3 A3 G3 F#3 D#3 F#3 D#3 D3:3' },
    chain: ['拨子拨弦|Plectrum', '成对的弦|Paired strings', '琴码|Bridge', '羊皮和空气|Skin and air', '声音传出|Sound out'],
    view: { cam: [0.55, 2.15, 5.0], at: [0.08, 1.8, 0] },
    steps: [
      { c: '右手拿拨子拨弦，左手在没有品的琴颈上按弦、滑动。|The right hand strikes with a plectrum; the left stops and slides along a neck with no frets.', chain: 0 },
      { c: '两根一对的弦一起振动。|The two strings of a pair swing together.', chain: 1, cam: [0.35, 2.0, 2.9], at: [-0.05, 1.5, 0] },
      { c: '琴码站在羊皮上，羊皮像鼓面一样跳动，推动挖空木身里的空气。|The bridge stands on the goatskin, which jumps like a drum head and pushes the air in the hollowed body.', chain: 3, xray: true, cam: [1.7, 1.7, 2.8], at: [-0.35, 1.05, -0.05] },
      { c: '声音从羊皮和上面的小音孔传出去。|Sound leaves from the skin and the small holes above it.', chain: 4, cam: [1.9, 2.0, 3.7], at: [-0.15, 1.35, 0] },
      { c: '手指往琴身方向滑，弦变短，音升高，中间没有台阶。|Slide the finger toward the body: the string shortens and the note rises smoothly, with no steps.', chain: 1 }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat;
      K.stage({ kind: 'rug', paint: '#e3ecd2', floor: '#9a6c40', rug: '#1f6b5a', trim: '#e8c25a' });
      var g = pose(K, 3.45, [0.08, 1.9, 0.1], -0.03, 0.36, -0.5), by = 0.42, ny = 2.62;
      var merb = ctex('merbau', 512, 512, function (c, w, h) { c.fillStyle = '#8c4a1f'; c.fillRect(0, 0, w, h); for (var i = 0; i < 170; i++) { var x = rnd(i) * w; c.strokeStyle = i % 3 ? 'rgba(52,20,6,' + (0.15 + rnd(i + 2) * 0.4) + ')' : 'rgba(230,150,70,.3)'; c.lineWidth = 0.7 + rnd(i + 3) * 2.4; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 30 * (rnd(i + 4) - 0.5), h * 0.3, x + 30 * (rnd(i + 5) - 0.5), h * 0.7, x, h); c.stroke(); } });
      var MW = varnish(merb), MD = varnish(merb, DS);
      /* one-piece body and neck */
      bowl(K, [[0, 0.03, 0.03], [0.03, 0.2, 0.16], [0.17, 0.37, 0.32], [0.45, 0.425, 0.4], [0.8, 0.38, 0.38], [1.2, 0.285, 0.31], [1.6, 0.185, 0.22], [1.95, 0.125, 0.15], [ny + 0.02, 0.105, 0.11]], { mats: [MD], p: g, shell: true, n: 60, e: 0.9 });
      K.tube([[0, 0.05, -0.12], [0, 0.45, -0.405], [0, 0.8, -0.385], [0, 1.2, -0.315], [0, 1.6, -0.225]], 0.013, MW, { p: g });
      var full = K.smooth(K.mirror([[0, 0], [0.2, 0.025], [0.37, 0.17], [0.425, 0.45], [0.38, 0.8], [0.285, 1.2], [0.185, 1.6], [0.125, 1.95], [0.105, ny], [0, ny]]), 170);
      var lowY = 1.02, tg = K.group(null, { p: g }), buzz = K.vib(tg, { axis: 'z', amp: 0.018, damp: 2.8 });
      var low = full.filter(function (p) { return p[1] <= lowY; }), upp = full.filter(function (p) { return p[1] >= lowY - 0.02; });
      /* the points come round from bottom centre; keep each part in order */
      K.body(low.sort(function (a, b) { return Math.atan2(a[1] - 0.5, a[0]) - Math.atan2(b[1] - 0.5, b[0]); }), 0.03, W.skin('#eadcbc'), W.skin('#eadcbc'), [0, 0, 0.0], { p: tg, bevel: 0.008, shell: true, uv: 0.9 });
      var hs = [[0, 1.42, 0.05]]; for (var h = 0; h < 6; h++) hs.push([Math.cos(h * PI / 3) * 0.095, 1.42 + Math.sin(h * PI / 3) * 0.095, 0.022]);
      K.body(upp.sort(function (a, b) { return Math.atan2(a[1] - 1.6, a[0]) - Math.atan2(b[1] - 1.6, b[0]); }), 0.03, MW, MW, [0, 0, 0.0], { p: g, bevel: 0.006, holes: hs, shell: true });
      K.torus(0.145, 0.01, W.gold(), [0, 1.42, 0.016], { p: g, cast: false });
      /* brass studs that hold the skin, and a carved scalloped edge above it */
      low.forEach(function (p, i) { if (i % 4 === 0 && p[1] < lowY - 0.03) K.ball(0.019, W.brass(), [p[0] * 0.985, p[1], -0.035], { p: g, s: [0.7, 1, 1], cast: false }); });
      for (var q = 0; q < 7; q++) { var sx = -0.29 + q * 0.0967; K.body(K.smooth([[-0.05, 0], [0.05, 0], [0.045, 0.05], [0, 0.11], [-0.045, 0.05]], 24), 0.012, W.rosewood(), W.rosewood(), [sx, lowY - 0.025, 0.02], { p: g, bevel: 0.003, cast: false }); K.ball(0.014, W.brass(), [sx, lowY + 0.0, 0.028], { p: g, cast: false }); }
      K.body(trap(1.72, 0.145, ny, 0.098), 0.018, W.ebony(), W.ebony(), [0, 0, 0.02], { p: g, bevel: 0.003 });
      K.box(0.2, 0.03, 0.06, W.ivory(), [0, ny + 0.01, 0.025], { p: g });
      K.body([[-0.22, 0], [0.22, 0], [0.17, 0.07], [-0.17, 0.07]], 0.05, W.ebony(), W.ebony(), [0, by, 0.012], { p: tg, rx: PI / 2, bevel: 0.006 });
      /* sickle-shaped peg box curving back, ending in a carved bird */
      var pc = [[0, ny, -0.05], [0, ny + 0.26, -0.03], [0, ny + 0.5, -0.09], [0, ny + 0.66, -0.25], [0, ny + 0.68, -0.44]], cur = K.curve(pc);
      K.tube(pc, 0.088, MW, { p: g, seg: 50, sides: 14 });
      K.tube([[0, ny + 0.05, 0.034], [0, ny + 0.26, 0.05], [0, ny + 0.47, -0.02], [0, ny + 0.6, -0.14]], 0.03, M.matte('#170b05'), { p: g, seg: 30 });
      [0.12, 0.23, 0.34, 0.45, 0.56, 0.67, 0.78].forEach(function (u, i) { var p = cur.getPointAt(u), s = i % 2 ? 1 : -1; peg(K, g, [s * 0.075, p.y, p.z], [s, 0, 0], 0.13, W.ebony(), { s: 0.95 }); });
      var bd = K.group([0, ny + 0.7, -0.5], { p: g }), gd = W.gold({ roughness: 0.32 });
      K.ball(0.1, MW, [0, 0, 0], { p: bd, s: [0.85, 1, 1.15] }); K.mesh(new T.ConeGeometry(0.045, 0.2, 14), gd, [0, -0.06, -0.15], { p: bd, rx: -2.2 });
      [0, 1, 2].forEach(function (i) { K.tube([[0, 0.07, 0.03 + i * 0.03], [0, 0.17 - i * 0.02, 0.06 + i * 0.05], [0, 0.2 - i * 0.04, 0.0 + i * 0.06]], 0.018, gd, { p: bd }); }); [-1, 1].forEach(function (s) { K.ball(0.018, W.ivory(), [s * 0.075, 0.03, -0.04], { p: bd }); });
      var xt = [-0.075, -0.045, 0.0, 0.05], xb = [-0.13, -0.075, 0.005, 0.09], pr = 0.026, ny1 = W.nylon('#efe7d2'), bz = W.bronzeString(), ms = [bz, bz, ny1, ny1];
      xt.forEach(function (x, i) { (i ? [0, pr] : [0]).forEach(function (d, k) { var p = cur.getPointAt(0.14 + (i * 2 + k) * 0.08); K.rod([x + d, ny, 0.045], [0, p.y, p.z + 0.07], 0.005, ms[i], { p: g, cast: false }); K.rod([xb[i] + d, by, 0.088], [(xb[i] + d) * 0.5, 0.02, 0.0], 0.006, ms[i], { p: g, cast: false }); }); });
      strings(K, S, g, { id: 'gambus', open: [45, 50, 55, 60], pair: pr, single: [0], frets: 24, r: [0.0095, 0.0085, 0.008, 0.007], damp: 2.8, mats: ms, top: xt.map(function (x) { return [x, ny, 0.05]; }), bot: xb.map(function (x) { return [x, by, 0.09]; }), tap: [by, 1.3],
        lh: { s: 0.9, ang: 0.08 }, rh: { y: 0.82, pose: 'pinch', s: 0.95, ang: PI + 0.42, updown: true, tool: plec(K, '#3a2417') }, hit: function () { buzz.hit(S.amp); } });
      ripple(K, tg, [0, by + 0.1, 0.03], 0.36);
      K.air([[0, 0.2, -0.16], [0, 0.7, -0.2], [0, 1.6, -0.1]], 0.24, { p: g, waves: 1 });
      K.sound([0, 0.6, 0.12], { p: g, move: [0, 0.1, 1.4], r0: 0.22, r1: 0.9 });
      stand(K, g, [0, 0.72, -0.39], null, { mat: W.brass() });
      var L = function (t, p, o) { K.label(t, K.group(p, { p: g }), o); };
      L('羊皮|Goatskin', [0.3, 0.3, 0.02], {}); L('无品琴颈|Fretless neck', [0.12, 2.1, 0.03], { from: 0, to: 1 }); L('弯琴头|Curved peg box', [-0.2, 3.2, -0.1], {}); L('铜钉|Brass studs', [-0.42, 0.5, 0], { from: 2 }); L('琴码|Bridge', [-0.2, by, 0.07], { from: 1, to: 3 });
    }
  });

  /* ================= OUD ================= */
  H.item({
    id: 'oud', fam: 'pluck', region: 'me', e: '🎵', n: '乌德琴|Oud',
    what: '阿拉伯、土耳其和波斯音乐里的“乐器之王”：大梨形琴身、短琴颈没有品、琴头向后折。欧洲鲁特琴就是它的后代。|The "king of instruments" in Arab, Turkish and Persian music: a big pear-shaped body, a short fretless neck and a peg box bent sharply back. The European lute descends from it.',
    how: '长长的拨子叫“里沙”，拨响成对的弦。琴码粘在薄薄的面板上，把振动传给面板和大圆背里的空气，所以声音低沉温暖。因为没有品，演奏者能弹出钢琴琴键之间的“四分音”，这是阿拉伯音乐特有的味道。|A long pick called a risha strikes the paired strings. The bridge is glued to a thin top, which shakes together with the air in the big round back, so the tone is deep and warm. With no frets the player can sound the "quarter tones" that lie between piano keys, a special flavour of Arab music.',
    nums: [['弦数|Strings', '常见 11 根（5 对加 1 根）|often 11 (5 pairs + 1)'], ['常见定弦|One common tuning', 'C2 F2 A2 D3 G3 C4'], ['音域|Range', '约三个八度|about 3 octaves'], ['品|Frets', '没有|none']],
    when: '一千多年前|over 1,000 years ago', year: 700, place: ['巴格达, 伊拉克|Baghdad, Iraq', 33.31, 44.37],
    hist: '类似的短颈琴在古代波斯和中亚早就有了，中国的琵琶也是它的远亲。阿拔斯王朝的巴格达把乌德琴推上高峰，学者用它讲解音乐理论。它经由西班牙传入欧洲，名字 al-ʿūd 变成了 lute（鲁特琴）。|Similar short-necked lutes existed long ago in Persia and Central Asia; the Chinese pipa is a distant cousin. In Abbasid Baghdad the oud reached great heights and scholars used it to explain music theory. It entered Europe through Spain, where its name al-ʿūd became "lute".',
    famous: ['塔克西姆（自由即兴独奏）|Taqsim (free solo improvisation)', '《隆加·里亚德》（里亚德·松巴提）|Longa Riyad (Riad Al Sunbati)', '阿拉伯古典乐队的伴奏|Classical Arab ensembles'],
    facts: ['它的名字在阿拉伯语里就是“木头”。|Its Arabic name simply means "wood".', '传统的拨子曾用老鹰的羽毛管做成。|The traditional pick was once made from an eagle\'s quill.'],
    care: '面板很薄，不要压。空气太干时木条会裂开，可在琴盒里放保湿器；避免日晒。|The top is thin, so never press on it. Very dry air can crack the ribs: keep a humidifier in the case, away from sunlight.',
    quiz: [
      ['乌德琴的琴头有什么特别？|What is special about its peg box?', ['向后折|It bends sharply back', '会发光|It glows', '是圆球|It is a ball'], 0, '几乎折成直角。|It is almost at a right angle.'],
      ['它的欧洲“后代”叫什么？|What is its European descendant called?', ['长号|Trombone', '鲁特琴|Lute', '三角铁|Triangle'], 1, 'lute 这个名字来自 al-ʿūd。|The word lute comes from al-ʿūd.'],
      ['没有品能弹出什么？|What does a fretless neck allow?', ['更大的音量|More loudness', '下雨声|Rain', '四分音和滑音|Quarter tones and slides'], 2, '手指可以停在两个半音之间。|A finger can stop between two semitones.']
    ],
    wiki: ['Oud', '乌德琴'], media: 'oud taqsim', rec: 'File:Oud music by Andy R. Jordan 1V2 long.mp3',
    voice: { type: 'pluck', decay: 2.6, bright: 0.4, pos: 0.14, damp: 0.36, course: 4, body: [[110, 5, 1.1], [220, 5, 1.0], [480, 4, 0.7], [1400, 3, 0.35]], click: 0.14, clickF: 2000 },
    range: [36, 72], key: 2, scale: [0, 1, 4, 5, 7, 8, 10], base: 50, padFrom: 48, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '希贾兹调式小段（原创）|Phrase in Hijaz mode (original)', bpm: 100, seq: 'D3:1.5 D#3:.5 F#3 G3 A3:2 A#3:.5 A3:.5 G3:.5 F#3:.5 G3 F#3:.5 D#3:.5 D3:2 A3 A#3:.5 C4:.5 D4:2 C4:.5 A#3:.5 A3:.5 G3:.5 F#3 G3:.5 F#3:.5 D#3 D3:3' },
    chain: ['长拨子拨弦|Long pick', '成对的弦|Paired strings', '琴码与面板|Bridge & top', '大圆背里的空气|Air in the bowl', '花窗传出|Carved roses'],
    view: { cam: [0.6, 2.2, 5.3], at: [0.02, 1.72, 0] },
    steps: [
      { c: '右手夹着长长的“里沙”拨弦，左手在光滑的琴颈上按弦。|The right hand strikes with a long risha; the left stops the strings on a smooth neck.', chain: 0 },
      { c: '成对的弦一起振动，声音更厚。|Paired strings swing together for a thicker sound.', chain: 1, cam: [0.4, 2.1, 3.2], at: [-0.05, 1.6, 0] },
      { c: '琴码带动薄面板。大圆背由许多薄木条拼成，里面的空气跟着共鸣。|The bridge drives the thin top. The big round back is built from thin ribs and the air inside resonates.', chain: 3, xray: true, cam: [3.5, 1.9, 2.0], at: [-0.3, 1.25, -0.2] },
      { c: '声音从三个雕花的音孔传出来。阿拉伯人叫它们“太阳”和“月亮”。|Sound leaves through three carved roses, sometimes called the "sun" and the "moons".', chain: 4, cam: [1.5, 1.9, 3.9], at: [-0.25, 1.35, 0] },
      { c: '手指可以停在任何地方，连钢琴弹不出的音也可以。拖动音高滑块试试。|The finger can stop anywhere, even between piano notes. Try the pitch slider.', chain: 1 }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat;
      K.stage({ kind: 'rug', paint: '#ead2ae', floor: '#8f6038', rug: '#7b2a22', trim: '#e0b060' });
      var g = pose(K, 3.15, [-0.02, 1.72, 0.2], -0.03, 0.42, -0.62), by = 0.4, ny = 3.0;
      var out = K.smooth(K.mirror([[0, 0], [0.34, 0.03], [0.65, 0.24], [0.81, 0.62], [0.79, 1.0], [0.62, 1.42], [0.39, 1.8], [0.2, 2.08], [0.13, 2.2], [0, 2.2]]), 150);
      bowl(K, [[0, 0.03, 0.02], [0.03, 0.34, 0.26], [0.24, 0.65, 0.6], [0.62, 0.81, 0.8], [1.0, 0.79, 0.79], [1.42, 0.62, 0.64], [1.8, 0.39, 0.42], [2.08, 0.2, 0.22], [2.2, 0.13, 0.12]], { ribs: 21, puff: 0.01, mats: [W.rosewood(DS), W.teak(DS)], p: g, shell: true, n: 56 });
      var tg = K.group(null, { p: g }), buzz = K.vib(tg, { axis: 'z', amp: 0.013, damp: 2.2 });
      var RO = [[0, 1.42, 0.25], [-0.4, 0.9, 0.115], [0.4, 0.9, 0.115]];
      K.body(out, 0.028, W.spruce(), W.spruce(), [0, 0, -0.012], { p: tg, holes: RO, bevel: 0.005, shell: true });
      line(K, out, 0, 0.018, W.ebony(), tg); line(K, out.map(function (p) { return [p[0] * 0.965, 1.1 + (p[1] - 1.1) * 0.97]; }), 0.003, 0.006, W.rosewood(), tg);
      /* carved geometric roses (cut-through lattice) */
      var rose = ctex('oudrose', 512, 512, function (c, w) {
        c.clearRect(0, 0, w, w); c.translate(w / 2, w / 2); c.strokeStyle = '#ecdcb4'; c.lineJoin = 'round';
        c.lineWidth = 26; c.beginPath(); c.arc(0, 0, 238, 0, 7); c.stroke(); c.lineWidth = 12; c.beginPath(); c.arc(0, 0, 118, 0, 7); c.stroke();
        for (var k = 0; k < 3; k++) { c.save(); c.rotate(k * PI / 12); c.lineWidth = 12; for (var s = 0; s < 4; s++) { c.save(); c.rotate(s * PI / 6 * 1); c.strokeRect(-158, -158, 316, 316); c.restore(); } c.restore(); }
        for (var q = 0; q < 12; q++) { c.save(); c.rotate(q * PI / 6); c.lineWidth = 9; c.beginPath(); c.moveTo(0, -30); c.quadraticCurveTo(34, -72, 0, -116); c.quadraticCurveTo(-34, -72, 0, -30); c.stroke(); c.beginPath(); c.arc(0, -185, 20, 0, 7); c.stroke(); c.restore(); }
        c.fillStyle = '#ecdcb4'; c.beginPath(); c.arc(0, 0, 32, 0, 7); c.fill();
      });
      var RM = new T.MeshStandardMaterial({ map: rose, roughness: 0.4, alphaTest: 0.5, side: T.DoubleSide });
      RO.forEach(function (q) { K.mesh(new T.CircleGeometry(q[2] * 1.03, 48), RM, [q[0], q[1], -0.004], { p: tg, cast: false }); K.torus(q[2] * 1.05, 0.013, W.ebony(), [q[0], q[1], 0.004], { p: tg, cast: false }); K.torus(q[2] * 1.17, 0.006, W.rosewood(), [q[0], q[1], 0.003], { p: tg, cast: false }); });
      /* pick guard and glued bridge */
      K.body(K.smooth([[-0.2, 0.62], [0, 0.58], [0.2, 0.62], [0.24, 0.82], [0.13, 0.98], [0, 1.08], [-0.13, 0.98], [-0.24, 0.82]], 50), 0.008, W.rosewood(), W.rosewood(), [0, 0, 0.004], { p: tg, bevel: 0 });
      K.body([[-0.36, 0], [0.36, 0], [0.27, 0.065], [-0.27, 0.065]], 0.085, W.rosewood(), W.rosewood(), [0, by, 0], { p: tg, rx: PI / 2, bevel: 0.008 }); K.box(0.52, 0.014, 0.02, W.ivory(), [0, by + 0.035, 0.066], { p: tg, r: 0.003 });
      /* short neck, bent-back peg box with 11 pegs */
      bowl(K, [[2.08, 0.18, 0.22], [2.2, 0.145, 0.14], [ny, 0.115, 0.11]], { mats: [W.rosewood(DS)], p: g });
      K.body([[-0.16, 2.02], [-0.06, 1.8], [0, 1.74], [0.06, 1.8], [0.16, 2.02], [0.113, ny], [-0.113, ny]], 0.022, W.ebony(), W.ebony(), [0, 0, 0.008], { p: g, bevel: 0.003 });
      K.box(0.23, 0.03, 0.05, W.ivory(), [0, ny + 0.01, 0.02], { p: g });
      var pb = K.group([0, ny + 0.04, -0.02], { p: g, rx: -1.95 }); /* its +y now runs backwards */
      K.body([[-0.105, 0], [0.105, 0], [0.06, 0.92], [-0.06, 0.92]], 0.13, W.rosewood(), W.rosewood(), [0, 0, 0], { p: pb, bevel: 0.015 }); K.box(0.11, 0.74, 0.02, M.matte('#140a05'), [0, 0.42, 0.062], { p: pb, r: 0 });
      K.body(K.smooth([[-0.06, 0.88], [0.06, 0.88], [0.09, 0.97], [0.04, 1.06], [-0.04, 1.06], [-0.09, 0.97]], 30), 0.1, W.ebony(), W.ebony(), [0, 0, 0], { p: pb, bevel: 0.02 });
      for (var i = 0; i < 11; i++) { var s = i % 2 ? 1 : -1, py = 0.09 + i * 0.071; peg(K, pb, [s * (0.095 - py * 0.045), py, 0], [s, 0, 0], 0.13, W.ebony(), { s: 0.9 }); }
      var xt = [-0.09, -0.062, -0.03, 0.005, 0.04, 0.075], xb = [-0.21, -0.145, -0.07, 0.01, 0.09, 0.17], pr = 0.02, nn = W.nylon('#f4ecd8'), bz = W.bronzeString(), ms = [bz, bz, bz, bz, nn, nn];
      xt.forEach(function (x, i) { (i ? [0, pr] : [0]).forEach(function (d, k) { K.rod([x + d, ny, 0.038], [(x + d) * 0.4, ny - 0.0 + 0.02 - (i * 2 + k) * 0.012, -0.12 - (i * 2 + k) * 0.05], 0.0045, ms[i], { p: g, cast: false }); }); });
      strings(K, S, g, { id: 'oud', open: [36, 41, 45, 50, 55, 60], pair: pr, single: [0], frets: 24, r: [0.0105, 0.009, 0.008, 0.007, 0.0075, 0.0065], mats: ms, top: xt.map(function (x) { return [x, ny, 0.042]; }), bot: xb.map(function (x) { return [x, by + 0.045, 0.075]; }), tap: [by, 1.7],
        lh: { s: 0.96, ang: 0.08 }, rh: { y: 0.86, pose: 'pinch', s: 0.98, ang: PI + 0.42, updown: true, tool: function (rh) { K.body([[-0.012, -0.12], [0.012, -0.12], [0.022, 0.0], [0.022, 0.42], [-0.022, 0.42], [-0.022, 0.0]], 0.01, W.ivory(), W.ivory(), [-0.03, 0.02, 0.02], { p: rh, bevel: 0.002, rz: -0.5, ry: 0.2 }); } }, hit: function () { buzz.hit(S.amp); } });
      var br = K.onlyXray(K.group(null, { p: g })); [0.62, 1.12, 1.74].forEach(function (y, i) { K.box([1.45, 1.35, 0.72][i], 0.035, 0.06, W.spruce(), [0, y, -0.055], { p: br }); });
      ripple(K, tg, [0, by + 0.1, 0.04], 0.6);
      K.air([[0, 0.3, -0.3], [0, 0.8, -0.42], [0, 1.6, -0.25]], 0.5, { p: g, waves: 1, n: 280 });
      K.sound([0, 1.35, 0.1], { p: g, move: [0, 0, 1.4], r0: 0.22, r1: 1.0 });
      stand(K, g, [0, 0.85, -0.79], null, { mat: W.rosewood() });
      var L = function (t, p, o) { K.label(t, K.group(p, { p: g }), o); };
      L('雕花音孔|Carved roses', [0.25, 1.42, 0.02], { from: 2 }); L('长拨子“里沙”|Risha (pick)', [-0.25, 1.05, 0.1], { from: 0, to: 1 }); L('后折的琴头|Bent-back peg box', [0.15, 3.05, -0.4], {}); L('圆背木条|Ribs of the bowl', [0.7, 0.6, -0.4], { from: 2 }); L('琴码|Bridge', [0.3, by, 0.05], { from: 1, to: 2 });
    }
  });

  /* ================= KORA ================= */
  H.item({
    id: 'kora', fam: 'pluck', region: 'af', e: '🪘', n: '科拉琴|Kora',
    what: '西非的二十一弦琴，半个大葫芦蒙上牛皮，一根长木杆穿过，像竖琴又像鲁特琴。|A 21-string instrument from West Africa: half a big calabash covered with cowhide and a long pole through it. It is part harp, part lute.',
    how: '高高的琴码直立在牛皮上，左右两边各有一排弦。每根弦只弹一个音，用两只手的拇指和食指拨。弦的拉力压着琴码，振动直接敲进牛皮；葫芦里的空气跟着共鸣，声音从牛皮和葫芦侧面的圆孔流出来。|A tall bridge stands upright on the cowhide with a row of strings on each side. Each string gives one note, plucked by the thumbs and forefingers of both hands. The strings press the bridge down, so their shaking goes straight into the skin. The air in the calabash resonates and sound flows from the skin and a round hole in the side.',
    nums: [['弦数|Strings', '21 根（左 11、右 10）|21 (11 left, 10 right)'], ['音域|Range', '约三个多八度|a little over 3 octaves'], ['音阶|Scale', '七声音阶|seven notes'], ['高度|Height', '约 1.2 米|about 1.2 m']],
    when: '约十八世纪或更早|about the 1700s or earlier', year: 1700, place: ['卡布帝国故地, 几内亚比绍/冈比亚|Former Kaabu, Guinea-Bissau and Gambia', 12.4, -14.6],
    hist: '科拉琴出自西非的曼丁卡人，和卡布王国有关。弹奏它的“格里奥”（jali）世家代代相传，用歌声记住国王、英雄和家族的历史。十八世纪末的欧洲旅行者已经记录过它。如今它登上世界各地的音乐厅。|The kora comes from the Mandinka people of West Africa and is linked with the kingdom of Kaabu. It is played by hereditary musicians called jali or griots, who keep the history of kings, heroes and families in song. European travellers described it by the end of the 1700s. Today it is heard in concert halls everywhere.',
    famous: ['《Kaira》（传统曲）|Kaira (traditional)', '《Jarabi》（传统情歌）|Jarabi (traditional love song)', '《New Ancient Strings》专辑（图马尼·贾巴特与巴拉凯·西索科）|New Ancient Strings, album (Toumani Diabaté and Ballaké Sissoko)'],
    facts: ['左手和右手的弦交替上行，弹一个音阶要两手轮流。|Notes alternate between the two sides, so playing a scale needs both hands in turn.', '过去的弦用羚羊皮条做，现在常用钓鱼线。|Strings were once strips of antelope hide; today they are often fishing line.'],
    care: '葫芦怕摔，牛皮怕潮。传统琴用皮环调音，要慢慢把皮环往上推；搬动时用硬盒。|The calabash can crack if dropped and the skin dislikes damp. Traditional tuning means gently pushing leather rings along the neck. Carry it in a hard case.',
    quiz: [
      ['科拉琴有几根弦？|How many strings does a kora have?', ['二十一根|21', '四根|4', '一百根|100'], 0, '左边十一根，右边十根。|Eleven on the left and ten on the right.'],
      ['琴身用什么做？|What is its body made of?', ['铁桶|A metal drum', '半个大葫芦|Half a large calabash', '椰子壳|A coconut shell'], 1, '再蒙上牛皮。|It is then covered with cowhide.'],
      ['谁传统上弹科拉琴？|Who traditionally plays the kora?', ['渔夫|Fishermen', '国王本人|Kings', '格里奥世家|Families of griots'], 2, '他们用音乐讲述历史。|They tell history through music.']
    ],
    wiki: ['Kora (instrument)', '科拉琴'], media: 'kora instrument music',
    voice: { type: 'pluck', decay: 2.7, bright: 0.36, pos: 0.27, damp: 0.24, body: [[150, 4, 1.0], [310, 4, 0.8], [720, 3, 0.5]], dry: 0.65, click: 0.1, clickF: 1700 },
    range: [48, 81], key: 5, padFrom: 53, base: 60, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '流水般的伴奏型（原创小段）|Flowing pattern (original phrase)', bpm: 200, seq: 'F3 C4 A3 F4 E4 C4 A3 C4 D3 A3 F3 D4 C4 A3 F3 A3 A#3 D4 F4 A4 G4 F4 D4 F4 C4 E4 G4 A#4 A4 G4 E4 C4 A4 F4 C4 A3 F3:3' },
    chain: ['两手拇指食指|Thumbs & forefingers', '琴弦振动|String', '高琴码与牛皮|Tall bridge & skin', '葫芦空气|Air in calabash', '声音传出|Sound out'],
    view: { cam: [1.6, 2.55, 5.4], at: [0, 1.75, 0.1] },
    steps: [
      { c: '两只手扶着两根手柄，用拇指和食指拨弦。|Both hands hold the two posts and pluck with the thumbs and forefingers.', chain: 0 },
      { c: '每根弦一个音。看看哪一根在振动？|One string for each note. Can you see which one is swinging?', chain: 1, cam: [1.3, 2.4, 3.4], at: [0, 1.75, 0.2] },
      { c: '高琴码立在牛皮上，把振动压进去；葫芦里的空气一起共鸣。|The tall bridge stands on the cowhide and presses the shaking into it; the air in the calabash joins in.', chain: 3, xray: true, cam: [2.7, 1.7, 2.7], at: [0, 1.05, 0.1] },
      { c: '声音从牛皮和葫芦侧面的圆孔流出来。|Sound flows out from the skin and from the round hole in the side of the calabash.', chain: 4, cam: [4.2, 1.9, 2.6], at: [0.05, 1.4, 0] },
      { c: '长弦低，短弦高。点一点不同的弦，或用音符按钮试试。|Long strings are low and short ones high. Tap different strings or use the note buttons.', chain: 1 }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat;
      K.stage({ kind: 'rug', paint: '#cda77c', floor: '#a8703f', rug: '#2f4a6b', trim: '#e6b14e' });
      var g = K.group([0, 0.06, 0]); g.rotation.set(-0.06, 0.12, 0);
      var cy = 0.98, R = 0.76;
      var cal = ctex('calabash', 512, 512, function (c, w, h) { c.fillStyle = '#c98a3c'; c.fillRect(0, 0, w, h); for (var i = 0; i < 420; i++) { var r = 6 + rnd(i) * 34, x = rnd(i + 1) * w, y = rnd(i + 2) * h, q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rnd(i + 3) > 0.5 ? 'rgba(240,185,95,.3)' : 'rgba(110,55,12,.26)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); } for (var z = 0; z < 500; z++) { c.fillStyle = 'rgba(80,40,10,.35)'; c.fillRect(rnd(z + 5) * w, rnd(z + 6) * h, 1.6, 1.6); } });
      var prof = []; for (var i = 0; i <= 22; i++) { var a = i / 22 * PI / 2; prof.push([Math.max(0.001, Math.sin(a) * R), -Math.cos(a) * R * 0.86]); }
      K.lathe(prof, varnish(cal, DS), [0, cy, 0], { p: g, rx: PI / 2, shell: true, seg: 64 });
      /* sound hole in the side of the calabash */
      var ho = K.group([0, cy, 0], { p: g }), hd = new T.Vector3(0.86, 0.32, -0.32).normalize(); var hm = K.group(null, { p: ho }); hm.position.set(hd.x * R * 1.005, hd.y * R * 1.005, hd.z * R * 0.86); hm.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), hd);
      K.mesh(new T.CircleGeometry(0.115, 36), M.matte('#1c0d04'), [0, 0, 0.012], { p: hm, cast: false }); K.torus(0.12, 0.016, W.brass(), [0, 0, 0.006], { p: hm });
      /* cowhide with patches of hair, folded over the rim and studded */
      var hide = ctex('cowhide', 512, 512, function (c, w, h) { c.fillStyle = '#ecdcbd'; c.fillRect(0, 0, w, h); for (var i = 0; i < 9; i++) { var x = [70, 440, 90, 400, 250, 30, 480, 200, 330][i], y = [90, 120, 420, 430, 480, 260, 300, 30, 45][i]; c.fillStyle = i % 2 ? 'rgba(120,70,32,.85)' : 'rgba(150,92,46,.8)'; c.beginPath(); for (var q = 0; q <= 16; q++) { var a = q / 16 * PI * 2, r = (38 + rnd(i * 7) * 34) * (0.65 + rnd(i * 31 + q % 16) * 0.6); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); } for (var z = 0; z < 2600; z++) { c.fillStyle = z % 2 ? 'rgba(90,55,25,.12)' : 'rgba(255,250,235,.14)'; c.fillRect(rnd(z) * w, rnd(z + 1) * h, 1.5, 6); } });
      var HM = new T.MeshStandardMaterial({ map: hide, roughness: 0.8 });
      var skin = K.membrane([0, cy, 0.012], R * 0.985, HM, { face: 'z', p: g, amp: 0.03, damp: 2.2 }); K.shell(skin.mesh);
      K.lathe([[R * 1.0, -0.17], [R * 1.012, -0.1], [R * 1.018, -0.02], [R * 0.985, 0.014]], W.skin('#d9c096', DS), [0, cy, 0], { p: g, rx: PI / 2, shell: true, seg: 64 });
      for (var k = 0; k < 44; k++) { var ka = k / 44 * PI * 2; K.ball(0.02, W.brass(), [Math.cos(ka) * R * 1.02, cy + Math.sin(ka) * R * 1.02, -0.06], { p: g, cast: false }); if (k % 2) K.ball(0.016, W.brass(), [Math.cos(ka) * R * 1.015, cy + Math.sin(ka) * R * 1.015, -0.13], { p: g, cast: false }); }
      /* pole, two hand posts under the skin, cross bar */
      K.cyl(0.052, 0.062, 3.65, W.rosewood(), [0, 1.83, -0.06], { p: g }); K.ball(0.07, W.rosewood(), [0, 3.68, -0.06], { p: g });
      [-0.34, 0.34].forEach(function (x) { K.rod([x, 0.22, -0.03], [x, 1.78, -0.03], 0.036, W.teak(), { p: g }); K.rod([x, 1.66, -0.03], [x, 2.15, 0.02], 0.036, W.teak(), { p: g }); K.ball(0.045, W.teak(), [x, 2.16, 0.02], { p: g }); });
      K.rod([-0.62, 1.42, -0.03], [0.62, 1.42, -0.03], 0.03, W.teak(), { p: g });
      /* tall notched bridge on a pad */
      K.box(0.36, 0.2, 0.05, W.felt('#8e2a24'), [0, cy, 0.035], { p: g }); var bg = K.group([0, cy, 0], { p: g }), ride = K.vib(bg, { axis: 'z', amp: 0.02, damp: 2 });
      K.body([[-0.15, 0.05], [-0.11, 0.05], [-0.07, 0.13], [0.07, 0.13], [0.11, 0.05], [0.15, 0.05], [0.115, 0.78], [0.06, 0.84], [-0.06, 0.84], [-0.115, 0.78]], 0.05, W.teak(), W.teak(), null, { p: bg, rx: PI / 2, bevel: 0.008 });
      /* iron ring at the foot that anchors every string */
      K.torus(0.1, 0.018, M.iron(), [0, 0.12, 0.0], { p: g, rx: PI / 2 }); K.lathe([[0.1, 0], [0.12, 0.02], [0.1, 0.06], [0.062, 0.08]], W.rosewood(), [0, -0.05, -0.06], { p: g });
      /* 21 strings; low ones run to the top of the pole and sit highest on the bridge */
      var LEFT = [41, 48, 50, 52, 55, 58, 62, 65, 69, 72, 76], RIGHT = [53, 57, 60, 64, 67, 70, 74, 77, 79, 81], ST = [], leather = M.matte('#4b2c18'), leather2 = M.matte('#6b4324'), ln = W.nylon('#fbfaf2'), lo = W.nylon('#f0c9a0');
      [[LEFT, -1], [RIGHT, 1]].forEach(function (q) { q[0].forEach(function (m, i) {
        var u = i / (q[0].length - 1), z = 0.76 - u * 0.52, bx = q[1] * (0.118 + u * 0.025), ty = 3.42 - u * 1.12 - (q[1] > 0 ? 0.055 : 0), tx = q[1] * 0.055;
        ST.push({ m: m, side: q[1], s: K.string([tx, ty, 0.0], [bx, cy, z], 0.0085 - u * 0.0035, m < 55 ? lo : ln, { p: g, amp: 0.035, damp: 1.7, dir: [1, 0, 0], ref: { m: m }, hit: 0.022 }), y: ty });
        K.rod([bx, cy, z], [q[1] * 0.05, 0.14, 0.05], 0.0055, ln, { p: g, cast: false });
        [0, 0.02].forEach(function (d) { K.torus(0.062, 0.014, d ? leather2 : leather, [0, ty + d - 0.012, -0.06], { p: g, rx: PI / 2 }); });
      }); });
      /* two hands on the posts */
      var HL = hand(K, g, [-0.17, 1.83, 0.3], 'pinch', PI + 0.95, 0.86, { left: true, lift: 0.2 }), HR = hand(K, g, [0.17, 1.83, 0.3], 'pinch', -0.95, 0.86, { lift: 0.2 }); K.shell(HL); K.shell(HR);
      var cur = null;
      K.onHit(function (pad) { if (pad.m == null) return; var b = ST[0], bd = 99; ST.forEach(function (s) { var d = pad.m - s.m; if (d >= 0 && d < bd) { bd = d; b = s; } }); cur = b; b.s.pluck(S.amp); skin.hit(S.amp); ride.hit(S.amp); });
      K.on(function () { var w = S.hitT < 0.35 ? Math.sin(PI * S.hitT / 0.35) : 0, l = cur && cur.side < 0 ? w : 0, r = cur && cur.side > 0 ? w : 0; HL.position.x = -0.17 + l * 0.08; HR.position.x = 0.17 - r * 0.08; HL.rotation.z = PI + 0.95 + l * 0.12; HR.rotation.z = -0.95 - r * 0.12; });
      K.air([[0, 0.6, -0.25], [0, 1.0, -0.32], [0.2, 1.35, -0.25]], 0.48, { p: g, waves: 1, n: 280 });
      K.sound([0, cy, 0.15], { p: g, move: [0, 0.1, 1.5], r0: 0.4, r1: 1.15 }); K.sound([0.78, 1.25, -0.25], { p: g, axis: 'x', move: [0.8, 0.25, -0.2], r0: 0.1, r1: 0.45, color: '#c0567a' });
      var L = function (t, p, o) { K.label(t, K.group(p, { p: g }), o); };
      L('皮环（调音）|Leather tuning rings', [-0.08, 3.1, 0], {}); L('葫芦|Calabash', [-0.6, 0.55, -0.2], {}); L('牛皮|Cowhide', [-0.45, 1.2, 0.02], { to: 2 }); L('高琴码|Tall bridge', [0.12, cy, 0.6], { from: 1 }); L('音孔|Sound hole', [0.7, 1.25, -0.25], { from: 2 }); L('手柄|Hand post', [0.36, 2.1, 0], { from: 0, to: 1 });
    }
  });

  /* ================= KOTO ================= */
  H.item({
    id: 'koto', zoom: 0.88, fam: 'pluck', region: 'asia', e: '🌸', n: '日本筝|Koto',
    what: '日本的国乐器：一块近两米长的空心桐木，上面拉着十三根弦，每根弦下有一个白色的小琴柱。|Japan\'s national instrument: a hollow paulownia-wood board almost two metres long with 13 strings, each resting on its own little white bridge.',
    how: '右手三根手指戴着小拨爪拨弦。每根弦由一个活动琴柱（ji）支起来：柱子往右移，弦变短，音变高；往左移，音变低。琴柱把振动传给轻轻的桐木面板，长长的空心琴身和底下的两个音孔让声音响起来。左手在柱子左边按弦，可以让音弯上去。|Three fingers of the right hand wear small picks. Each string is held up by a movable bridge (ji): slide it right and the string is shorter and higher, slide it left and it is lower. The bridges pass the shaking to the light paulownia top, and the long hollow body with two holes underneath makes it sing. Pressing a string to the left of its bridge bends the note upward.',
    nums: [['弦数|Strings', '13 根|13'], ['常用定弦|Common tuning', '平调子（五声音阶）|Hirajōshi (5 notes)'], ['音域|Range', '约两个多八度|a little over 2 octaves'], ['长度|Length', '约 180 cm|about 180 cm']],
    when: '约公元八世纪|about the 700s', year: 710, place: ['京都, 日本|Kyoto, Japan', 35.01, 135.77],
    hist: '筝在奈良时代从中国唐朝传到日本，起初在宫廷雅乐里演奏。十七世纪，盲人音乐家八桥检校改用新的五声定弦，把它变成独奏乐器。二十世纪，宫城道雄把日本筝和西方音乐结合，还发明了十七弦的低音筝。|The zither came from Tang China in the Nara period and was first played in court music (gagaku). In the 1600s the blind musician Yatsuhashi Kengyō used new five-note tunings and made it a solo instrument. In the 1900s Michio Miyagi blended it with Western music and invented a 17-string bass koto.',
    famous: ['《六段调》（传为八桥检校）|Rokudan no Shirabe (attributed to Yatsuhashi Kengyō)', '《春之海》（宫城道雄）|Haru no Umi, The Sea in Spring (Michio Miyagi)', '《樱花》（日本传统歌曲）|Sakura (traditional Japanese song)'],
    facts: ['琴的各部分用龙的身体命名：龙头、龙尾、龙角……整张琴就像一条趴着的龙。|Its parts are named after a dragon: head, tail, horns. The whole koto is imagined as a dragon lying down.', '它和中国古筝是亲戚；古筝现在多用二十一根钢弦，日本筝多是十三根。|It is a cousin of the Chinese guzheng, which now usually has 21 metal strings while the koto has 13.'],
    care: '桐木很软，容易留下指甲印。不弹时取下琴柱、盖上布套，竖放在干燥的地方。|Paulownia is soft and dents easily. After playing, take off the bridges, cover it with cloth and store it somewhere dry.',
    quiz: [
      ['标准日本筝有几根弦？|How many strings does a standard koto have?', ['十三根|13', '六根|6', '四十七根|47'], 0, '也有十七弦的低音筝。|There is also a 17-string bass koto.'],
      ['怎样给一根弦换音高？|How do you retune a string?', ['吹一口气|Blow on it', '移动白色的琴柱|Move its white bridge', '涂颜色|Paint it'], 1, '琴柱决定振动的弦有多长。|The bridge sets how long the vibrating part is.'],
      ['琴身用什么木头？|What wood is the body made of?', ['竹子|Bamboo', '黑檀|Ebony', '桐木|Paulownia'], 2, '桐木很轻，容易振动。|Paulownia is light and vibrates easily.']
    ],
    wiki: ['Koto (instrument)', '日本筝'], media: 'koto Japanese zither', rec: 'File:Koto performance.ogg',
    voice: { type: 'pluck', decay: 2.6, bright: 0.5, pos: 0.09, damp: 0.28, body: [[210, 3, 0.7], [450, 4, 0.8], [980, 3, 0.6]], dry: 0.75, click: 0.18, clickF: 3000 },
    range: [55, 81], key: 2, scale: [0, 1, 5, 7, 8], base: 67, adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '《樱花》（日本传统歌曲）|Sakura (traditional Japanese song)', bpm: 88, seq: 'G4 G4 A4:2 G4 G4 A4:2 G4 A4 A#4 A4 G4 A4:.5 G4:.5 D#4:2 D4 A#3 D4 D#4 D4 D4:.5 A#3:.5 A3:2 G4 A4 A#4 A4 G4 A4:.5 G4:.5 D#4:2 D4 A#3 D4 D#4 D4 D4:.5 A#3:.5 A3:2 G4 G4 A4:2 G4 G4 A4:2 D4 D#4 A#4:.5 A4:.5 G4:.5 D#4:.5 D4:3' },
    chain: ['拨爪拨弦|Finger picks', '琴弦振动|String', '活动琴柱|Movable bridge', '桐木面板与空气|Board and air', '声音传出|Sound out'],
    view: { cam: [0.7, 4.0, 5.9], at: [0.05, 0.75, 0.05] },
    steps: [
      { c: '右手的拇指、食指和中指戴着白色拨爪，在右边拨弦。|The thumb, index and middle finger of the right hand wear white picks and pluck near the right end.', chain: 0 },
      { c: '从白色琴柱到右边的龙角，这一段弦在振动。|The string swings between its white bridge and the fixed ridge at the right.', chain: 1, cam: [1.6, 2.6, 3.3], at: [0.65, 0.95, 0.25] },
      { c: '琴柱把振动传给桐木面板。琴身是空的，里面有几道横梁，空气跟着共鸣。|The bridges pass the motion to the paulownia top. The body is hollow, with a few cross-ribs, and the air inside resonates.', chain: 3, xray: true, cam: [1.9, 2.7, 3.9], at: [0.2, 0.8, 0.1] },
      { c: '声音从面板和琴底的两个音孔传出来，清亮又安静。|Sound leaves from the top and from two holes underneath, clear and calm.', chain: 4, cam: [2.7, 1.9, 4.6], at: [0.1, 0.8, 0] },
      { c: '琴柱排成一条斜线：左边的弦长，音低；右边的弦短，音高。点不同的弦试试。|The bridges form a slanting line: strings with bridges further left are longer and lower. Tap different strings.', chain: 2 }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat, PW = W.paulownia(), PD = W.paulownia(DS);
      K.stage({ kind: 'studio', paint: '#e9ead9', floor: '#c9c08a' });
      /* tatami edges and a paper screen behind */
      [-1.9, 1.9].forEach(function (z) { K.box(9, 0.012, 0.12, M.fabric('#2c4a3e'), [0, 0.006, z + 0.4], { r: 0, cast: false }); });
      for (var c = -4; c <= 4; c++) K.box(0.05, 4.2, 0.05, W.teak(), [c * 0.95, 2.1, -3.1], { r: 0, cast: false }); [0.35, 1.4, 2.45, 3.5].forEach(function (y) { K.box(9, 0.05, 0.05, W.teak(), [0, y, -3.1], { r: 0, cast: false }); });
      var g = flat(K, [-1.62, 0.92, -0.42], -0.36, 0), LEN = 3.7, HW = 0.3, RB = 3.38, LB = 0.3;
      /* hollow body: arched top, sides and base */
      var tg = K.group(null, { p: g }), buzz = K.vib(tg, { axis: 'z', amp: 0.01, damp: 2 }), topg = K.group(null, { p: tg, ry: PI });
      bowl(K, [[0, HW - 0.02, 0.07], [0.02, HW, 0.085], [LEN - 0.02, HW, 0.085], [LEN, HW - 0.02, 0.07]], { mats: [PD], p: topg, shell: true, n: 30, uvx: 1.6, e: 0.85 });
      rim(K, K.smooth([[-HW, 0.04], [0, 0], [HW, 0.04], [HW, 1], [HW, 2], [HW, LEN - 0.04], [0, LEN], [-HW, LEN - 0.04], [-HW, 2], [-HW, 1]], 120), -0.13, 0.005, PD, { p: g, shell: true });
      K.body([[-HW, 0.02], [HW, 0.02], [HW, LEN - 0.02], [-HW, LEN - 0.02]], 0.03, PW, PW, [0, 0, -0.13], { p: g, holes: [[0, 0.62, 0.13, 0.07], [0, LEN - 0.55, 0.13, 0.07]], bevel: 0.005, shell: true });
      var ribs = K.onlyXray(K.group(null, { p: g })); [0.95, 1.6, 2.25, 2.85].forEach(function (y) { K.box(HW * 1.85, 0.045, 0.1, PW, [0, y, -0.06], { p: ribs }); }); [0.62, LEN - 0.55].forEach(function (y) { K.torus(0.1, 0.012, M.glow('#e8740c', 0.5), [0, y, -0.14], { p: ribs }); });
      /* brocade cap on the head, lacquered tail with coiled spare string */
      var broc = ctex('brocade', 256, 256, function (c) { c.fillStyle = '#9c1f2b'; c.fillRect(0, 0, 256, 256); for (var y = 0; y < 5; y++) for (var x = 0; x < 5; x++) { c.save(); c.translate(x * 56 + (y % 2) * 28, y * 56 + 14); for (var q = 0; q < 5; q++) { c.rotate(PI * 0.4); c.fillStyle = (x + y) % 2 ? '#e9c25a' : '#f4e4c4'; c.beginPath(); c.ellipse(0, -10, 6, 10, 0, 0, 7); c.fill(); } c.fillStyle = '#2f5d47'; c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fill(); c.restore(); } });
      var BM = new T.MeshStandardMaterial({ map: broc, roughness: 0.6 }), cap = K.body([[-HW - 0.012, LEN - 0.17], [HW + 0.012, LEN - 0.17], [HW + 0.012, LEN + 0.012], [-HW - 0.012, LEN + 0.012]], 0.15, BM, BM, [0, 0, -0.068], { p: g, bevel: 0.01, uv: 2 });
      var capT = K.group(null, { p: g, ry: PI }); bowl(K, [[LEN - 0.17, HW + 0.008, 0.095], [LEN + 0.01, HW + 0.008, 0.095]], { mats: [new T.MeshStandardMaterial({ map: broc, roughness: 0.6, side: T.DoubleSide })], p: capT, e: 0.85, uvx: 2.4 });
      var capB = K.group(null, { p: g, ry: PI }); bowl(K, [[-0.01, HW + 0.006, 0.092], [0.16, HW + 0.006, 0.092]], { mats: [W.lacquer('#2a0f0c', DS)], p: capB, e: 0.85 });
      var arch = function (x) { return 0.085 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / HW, 2 / 0.85)), 0.85 / 2); };
      [[RB, 0.05], [LB, 0.045]].forEach(function (q) { var pts = []; for (var i = -8; i <= 8; i++) { var x = i / 8 * (HW - 0.025); pts.push([x, q[0], arch(x) + 0.02]); } K.tube(pts, 0.022, W.rosewood(), { p: g, seg: 40 }); });
      /* 13 strings with movable bridges, tuned to hirajoshi on D */
      var N = [62, 55, 57, 58, 62, 63, 67, 69, 70, 74, 75, 79, 81], ST = [], silk = W.silk('#f3e2a6'), iv = W.ivory();
      N.forEach(function (m, i) {
        var x = -0.235 + i * 0.0392, len = 2.62 * Math.pow(2, -(m - 55) / 12 * 0.86), jy = RB - len, z0 = arch(x) + 0.042, zj = arch(x * 1) + 0.165;
        K.body([[-0.05, 0], [-0.027, 0], [-0.012, 0.05], [0.012, 0.05], [0.027, 0], [0.05, 0], [0.022, 0.085], [0.012, 0.155], [-0.012, 0.155], [-0.022, 0.085]], 0.03, iv, iv, [x, jy, arch(x)], { p: g, rx: PI / 2, bevel: 0.004 });
        ST.push({ m: m, x: x, jy: jy, zj: zj, z0: z0, s: K.string([x, jy, zj], [x, RB, z0], 0.0068, silk, { p: g, amp: 0.026, damp: 1.7, dir: [0, 0, 1], ref: { m: m }, hit: 0.02 }) });
        K.rod([x, jy, zj], [x, LB, z0], 0.006, silk, { p: g, cast: false }); K.rod([x, LB, z0], [x * 0.9, 0.1, arch(x) + 0.008], 0.006, silk, { p: g, cast: false }); K.rod([x, RB, z0], [x, RB + 0.13, arch(x) + 0.012], 0.006, silk, { p: g, cast: false });
      });
      [-0.15, 0.15].forEach(function (x) { for (var q = 0; q < 4; q++) K.torus(0.07 - q * 0.012, 0.011, silk, [x, 0.09, arch(x) + 0.012 + q * 0.01], { p: g, cast: false }); });
      /* folding stand under each end */
      g.outer.updateMatrixWorld(true);
      [0.45, LEN - 0.45].forEach(function (y) { var a = g.localToWorld(new T.Vector3(-0.27, y, -0.15)), b = g.localToWorld(new T.Vector3(0.27, y, -0.15)), lac = W.lacquer('#1d1210'), a2 = [b.x + (b.x - a.x) * 0.12, 0.02, b.z + 0.06], b2 = [a.x - (b.x - a.x) * 0.12, 0.02, a.z - 0.06]; K.rod(a, a2, 0.03, lac); K.rod(b, b2, 0.03, lac); K.rod(a, b, 0.032, lac); K.rod([a2[0] - 0.12, 0.025, a2[2]], [a2[0] + 0.12, 0.025, a2[2]], 0.025, lac); K.rod([b2[0] - 0.12, 0.025, b2[2]], [b2[0] + 0.12, 0.025, b2[2]], 0.025, lac); });
      /* hands: picks on the right, the left bends the string beyond its bridge */
      var rh = hand(K, g, [0, RB - 0.25, 0.1], 'curl', 0.12, 0.8, { lift: 0.4 }), lh = hand(K, g, [0, 1.0, 0.2], 'flat', 0.0, 0.78, { lift: 0.3, left: true });
      [0, 1].forEach(function (k) { K.box(0.07, 0.05, 0.012, iv, [-0.015 + k * 0.016, -k * 0.072, -0.005], { p: rh, r: 0.004, ry: 0.5 }); }); K.shell(rh);
      var cur = ST[6], up = 0;
      K.onHit(function (pad) { if (pad.m == null) return; var b = ST[1], bd = 99; ST.forEach(function (s, i) { var d = pad.m - s.m; if (d >= 0 && (d < bd)) { bd = d; b = s; } }); up = bd; cur = b; b.s.pluck(S.amp); buzz.hit(S.amp); });
      K.on(function () { var k = S.force ? 1 : Math.min(1, S.dt * 16), w = S.hitT < 0.35 ? Math.sin(PI * S.hitT / 0.35) : 0; rh.position.x += (cur.x + 0.01 + w * 0.05 - rh.position.x) * k; rh.position.z = cur.z0 + 0.045 + w * 0.05;
        var ly = Math.max(0.5, cur.jy - 0.3); lh.position.x += (cur.x - lh.position.x) * k; lh.position.y += (ly - lh.position.y) * k; lh.position.z += ((up ? cur.zj - 0.03 : cur.zj + 0.1) - lh.position.z) * k; });
      ripple(K, tg, [0, 2.2, 0.12], 0.28);
      K.air([[0, 0.3, -0.03], [0, LEN - 0.3, -0.03]], 0.2, { p: g, waves: 2, n: 300, size: 0.08 });
      K.sound([0, 2.3, 0.2], { p: g, move: [0, 0, 1.3], r0: 0.25, r1: 1.0 }); [0.62, LEN - 0.55].forEach(function (y) { K.sound([0, y, -0.2], { p: g, move: [0, 0, -0.55], r0: 0.08, r1: 0.35, n: 3, color: '#c0567a' }); });
      var L = function (t, p, o) { K.label(t, K.group(p, { p: g }), o); };
      L('活动琴柱|Movable bridges (ji)', [-0.1, 1.1, 0.2], { from: 0, to: 2 }); L('拨爪|Finger picks', [0.0, RB - 0.2, 0.2], { from: 0, to: 1 }); L('龙角（固定琴码）|Fixed ridge', [-0.2, RB, 0.1], { from: 1 }); L('桐木面板|Paulownia top', [0.2, 0.6, 0.05], {}); L('底部音孔|Sound hole underneath', [0.0, LEN - 0.55, -0.15], { xray: true });
    }
  });
})();
