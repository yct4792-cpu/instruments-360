(function () {
  'use strict';
  var T = window.THREE, H = window.H360, V = H.V, PI = Math.PI, rnd = H.rnd;

  /* ---------- helpers shared by the percussion scenes in this file ---------- */
  function tools(K, S) {
    var P = {}, W = K.mat;
    /* many copies of one small shape as a single mesh. list = [Matrix4] */
    P.bake = function (geo, list, mat, o) {
      geo = geo.index ? geo.toNonIndexed() : geo;
      var a = geo.attributes, n = a.position.count, N = n * list.length, p = new Float32Array(N * 3), q = new Float32Array(N * 3), u = new Float32Array(N * 2);
      var v = new T.Vector3(), nm = new T.Matrix3();
      list.forEach(function (m, k) {
        nm.getNormalMatrix(m);
        for (var i = 0; i < n; i++) {
          var j = (k * n + i) * 3;
          v.fromBufferAttribute(a.position, i).applyMatrix4(m); p[j] = v.x; p[j + 1] = v.y; p[j + 2] = v.z;
          v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); q[j] = v.x; q[j + 1] = v.y; q[j + 2] = v.z;
          u[(k * n + i) * 2] = a.uv.getX(i); u[(k * n + i) * 2 + 1] = a.uv.getY(i);
        }
      });
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); g.setAttribute('uv', new T.BufferAttribute(u, 2));
      return K.mesh(g, mat, null, o);
    };
    /* many straight cords / rods [[a,b],...] in one mesh */
    P.rods = function (list, r, mat, o) {
      var up = new T.Vector3(0, 1, 0);
      return P.bake(new T.CylinderGeometry(r, r, 1, 7, 1), list.map(function (s) {
        var A = V(s[0]), B = V(s[1]), d = B.clone().sub(A), L = d.length();
        return new T.Matrix4().compose(A.add(B).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(up, d.normalize()), new T.Vector3(1, L, 1));
      }), mat, o);
    };
    /* round-headed nails around a drum at radius R, height y (axis y) */
    P.studs = function (R, y, n, r, mat, o) {
      var l = [];
      for (var i = 0; i < n; i++) { var a = (i + ((o && o.off) || 0)) / n * PI * 2; l.push(new T.Matrix4().compose(new T.Vector3(Math.cos(a) * R, y, Math.sin(a) * R), new T.Quaternion(), new T.Vector3(1, 1, 1))); }
      return P.bake(new T.SphereGeometry(r, 9, 7), l, mat, o);
    };
    /* a material painted on a canvas */
    P.paint = function (w, h, draw, o) {
      var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
      var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; t.wrapS = t.wrapT = T.RepeatWrapping;
      if (o && o.rep) t.repeat.set(o.rep[0], o.rep[1]);
      var p = { map: t, roughness: 0.25, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.12, side: T.DoubleSide };
      for (var k in o || {}) if (k !== 'rep') p[k] = o[k];
      return new T.MeshPhysicalMaterial(p);
    };
    /* something held by the player that hits at `tip` and springs back.
       dir: from the tip toward the hand; n: which way is "away from the surface"; build(g): tip at origin, handle along +x, surface below */
    P.swing = function (o, build) {
      var X = V(o.dir).normalize(), N = V(o.n || [0, 1, 0]);
      var Y = N.sub(X.clone().multiplyScalar(N.dot(X))).normalize(), Z = new T.Vector3().crossVectors(X, Y);
      var L = o.len || 1, base = K.group(o.tip, o.p ? { p: o.p } : {});
      base.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z));
      var piv = K.group([L, 0, 0], { p: base }), g = K.group([-L, 0, 0], { p: piv }), t = 9, lift = o.lift == null ? 0.5 : o.lift, hold = o.hold || 0.07;
      build(g);
      K.on(function (S) {
        t += S.dt;
        var u = t < hold ? 0 : t < hold + 0.28 ? H.ease((t - hold) / 0.28) : 1;
        piv.rotation.z = -lift * u;
      });
      return { g: base, strike: function (h) { t = 0; hold = h || o.hold || 0.07; }, moveTo: function (p) { base.position.set(p[0], p[1], p[2]); } };
    };
    /* stick or mallet with the hand that holds it. o.head = radius, o.hs = head scale */
    P.stick = function (o) {
      var L = o.len || 1.2;
      return P.swing(o, function (g) {
        var r = o.head || 0, y = o.top == null ? r : o.top;
        K.rod([0, y, 0], [L * 1.02, y, 0], o.r || 0.03, o.mat || W.teak(), { p: g });
        if (r) K.ball(r, o.headMat || W.felt('#c43c32'), [0, y, 0], { p: g, s: o.hs });
        else K.ball((o.r || 0.03) * 1.25, o.mat || W.teak(), [0, y, 0], { p: g });
        if (o.build) o.build(g, y);
        if (o.hand !== false) { var h = K.hand([L * 0.84, y + 0.03, 0.02], { pose: 'pinch', p: g, s: o.hs2 || 0.85, left: o.left }); h.rotation.z = 0.05; }
      });
    };
    /* a bare hand that slaps: fingertips at tip */
    P.palm = function (o) {
      o.len = o.len || 0.62;
      return P.swing(o, function (g) {
        var h = K.hand([0, 0.045, 0], { pose: o.pose || 'flat', p: g, s: o.s || 1, left: o.left });
        h.position.z = (o.left ? 1 : -1) * 0.1 * (o.s || 1);
      });
    };
    /* a label tied to a point of a (turned) group */
    P.tag = function (str, p, pos, o) { var a = new T.Object3D(); a.position.set(pos[0], pos[1], pos[2]); p.add(a); K.label(str, a, o); };
    /* round thing of revolution as a list of [radius,y] made smooth */
    P.prof = function (pts, n) { return new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], 0); }), false, 'centripetal').getPoints(n || 40).map(function (p) { return [Math.max(0.0005, p.x), p.y]; }); };
    /* make a skin (and everything on it) look tighter with the third slider: moves a ring */
    P.black = function () { return K.m.matte('#17120f'); };
    return P;
  }
  /* gold key-pattern border and cloud scrolls, drawn on a canvas */
  function meander(g, x0, y, w, s, col) {
    g.strokeStyle = col; g.lineWidth = s * 0.14; g.beginPath();
    for (var x = x0; x < x0 + w - 1; x += s) { g.moveTo(x, y + s); g.lineTo(x, y); g.lineTo(x + s * 0.8, y); g.lineTo(x + s * 0.8, y + s * 0.7); g.lineTo(x + s * 0.35, y + s * 0.7); g.lineTo(x + s * 0.35, y + s * 0.35); g.moveTo(x, y + s); g.lineTo(x + s, y + s); }
    g.stroke();
  }
  function cloud(g, x, y, s, col) {
    g.strokeStyle = col; g.lineWidth = s * 0.09; g.lineCap = 'round';
    [[0, 0, 0.42], [-0.62, 0.16, 0.3], [0.62, 0.16, 0.3]].forEach(function (c) {
      g.beginPath(); for (var i = 0; i <= 30; i++) { var a = PI * 0.9 + i / 30 * PI * 3, r = s * c[2] * (1 - i / 38); var px = x + c[0] * s + Math.cos(a) * r, py = y + c[1] * s + Math.sin(a) * r; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke();
    });
    g.beginPath(); g.moveTo(x - s * 1.2, y + s * 0.5); g.bezierCurveTo(x - s * 0.4, y + s * 0.75, x + s * 0.4, y + s * 0.3, x + s * 1.3, y + s * 0.5); g.stroke();
  }
  /* leafy carved scrollwork (Javanese style) */
  function scroll(g, x0, y, w, s, col, col2) {
    g.lineCap = 'round';
    for (var x = x0 + s / 2, i = 0; x < x0 + w; x += s, i++) {
      var d = i % 2 ? 1 : -1;
      g.strokeStyle = col; g.lineWidth = s * 0.12; g.beginPath();
      for (var k = 0; k <= 26; k++) { var a = d * (k / 26 * PI * 2.6) + (d > 0 ? PI : 0), r = s * 0.44 * (1 - k / 32); var px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
      g.stroke();
      g.fillStyle = col2 || col;
      for (var l = 0; l < 4; l++) { g.save(); g.translate(x + s * 0.5, y); g.rotate(l * PI / 2 + PI / 4); g.beginPath(); g.ellipse(s * 0.2, 0, s * 0.17, s * 0.07, 0, 0, 7); g.fill(); g.restore(); }
    }
  }

  /* ================= TANGGU ================= */
  var DRUM = [[1, 1, 0.9], [1.59, 0.75, 0.6], [2.14, 0.6, 0.5], [2.3, 0.4, 0.4], [2.92, 0.35, 0.3], [3.6, 0.22, 0.22], [4.6, 0.12, 0.15]];
  H.item({
    id: 'tanggu', fam: 'perc', region: 'cn', e: '🥁', n: '堂鼓（大鼓）|Tanggu (Chinese drum)',
    what: '中国的木桶形大鼓，上下两面都蒙牛皮，用两根木槌敲。舞狮、过年和戏曲都少不了它。|A barrel-shaped Chinese drum with cowhide on both ends, played with two wooden sticks. Lion dances, New Year and opera all need it.',
    how: '木槌打在牛皮上，皮先陷下去又弹回来，像蹦床一样上下振动。皮推动鼓桶里的空气，空气又带动下面的另一张皮，声音就又低又响。打中心是低沉的“咚”，打边上高而脆，因为边上激起的是更密的小波纹。|A stick pushes the hide in and it springs back like a trampoline. It drives the air in the barrel, which in turn moves the second skin below, so the sound is deep and strong. The centre gives a low boom; near the rim smaller, faster ripples give a higher, crisper sound.',
    nums: [['鼓面直径|Head size', '约 25–100 cm 以上|about 25 cm to over 1 m'], ['鼓面|Heads', '2 张牛皮|2 cowhide heads'], ['音高|Pitch', '低音，没有固定音高|low, no fixed pitch'], ['鼓槌|Sticks', '2 根|2']],
    when: '鼓在中国有几千年历史|Chinese drums go back thousands of years', year: -1000, place: ['北京, 中国|Beijing, China', 39.90, 116.40],
    hist: '中国人很早就用鼓来祭祀、报时和指挥军队。桶形、铆钉固定牛皮的大鼓后来成为戏曲、庙会和舞狮的核心乐器。|Drums were used in China very early for ceremonies, telling time and commanding armies. The barrel drum with nailed hide later became the heart of opera bands, temple fairs and lion dances.',
    famous: ['《秦王点兵》（鼓乐合奏）|The Prince of Qin Reviews His Troops (drum ensemble)', '《渔舟凯歌》（浙东锣鼓风格）|Fishermen\'s Triumphant Song (with drums and gongs)', '舞狮鼓点|Lion-dance drumming'],
    facts: ['一圈圈的铜钉不是装饰，它们把绷紧的牛皮牢牢钉在木桶上。|The rows of round nails are not just decoration: they hold the stretched hide on the barrel.', '有些堂鼓里面装了铁丝弹簧，打鼓时会跟着嗡嗡响。|Some tanggu have wire springs inside that hum along with each stroke.'],
    care: '避免暴晒和潮湿：太干皮会裂，太潮皮会松。不要在鼓面上放东西，也不要用尖的东西敲。|Keep it from strong sun and damp: too dry and the hide cracks, too damp and it goes slack. Put nothing on the head and never hit it with sharp things.',
    quiz: [
      ['堂鼓的鼓面传统上用什么做？|What are the heads traditionally made of?', ['牛皮|Cowhide', '玻璃|Glass', '纸|Paper'], 0, '厚牛皮又韧又耐打。|Thick cowhide is tough and can take hard hits.'],
      ['打鼓面哪里声音最低沉？|Where is the deepest sound?', ['鼓边|The rim', '中心|The centre', '木桶|The wooden barrel'], 1, '打中心时整张皮一起大幅度振动。|At the centre the whole skin moves together.'],
      ['把鼓皮绷得更紧，音会怎样？|What happens if the skin is tighter?', ['更低|Lower', '一样|The same', '更高|Higher'], 2, '绷得紧，弹回来更快，每秒振动更多次。|A tighter skin springs back faster, so it vibrates more times a second.']
    ],
    wiki: ['Tanggu (drum)', '堂鼓'], media: 'tanggu Chinese drum',
    base: 43,
    voice: { type: 'modal', p: DRUM, drop: [1.22, 0.07], strike: [0.3, 900, 0.012, 1], level: 0.26 },
    pads: [
      { k: 'dong', n: '咚（中心）|Dong (centre)' },
      { k: 'ge', n: '边音|Near the rim', v: { type: 'modal', p: [[1, 0.35, 0.4], [1.59, 0.8, 0.45], [2.3, 1, 0.45], [2.92, 0.8, 0.35], [3.6, 0.7, 0.3], [4.6, 0.5, 0.2], [5.8, 0.4, 0.15]], drop: [1.1, 0.04], strike: [0.5, 2000, 0.008, 1] } },
      { k: 'ka', n: '咔（鼓框）|Ka (wooden rim)', v: { type: 'modal', p: [[8.4, 1, 0.09], [13.1, 0.7, 0.06], [19.7, 0.5, 0.04], [27, 0.3, 0.03]], strike: [0.6, 3000, 0.005, 1] } },
      { k: 'men', n: '闷音（按住）|Muffled (hand on skin)', v: { type: 'modal', p: [[1.15, 1, 0.16], [1.8, 0.7, 0.12], [2.5, 0.5, 0.1]], drop: [1.2, 0.03], strike: [0.4, 700, 0.012, 1] } },
      { k: 'gun', n: '滚奏|Roll', dur: 1, v: { type: 'modal', p: DRUM, drop: [1.1, 0.04], strike: [0.3, 900, 0.01, 1], len: 1.6, mix: [0.09, 0.18, 0.27, 0.36, 0.45, 0.54, 0.63, 0.72, 0.81].map(function (t, i) { return { at: t, g: 0.55 + i * 0.07, v: { type: 'modal', p: DRUM, decay: 0.8, drop: [1.12, 0.05], strike: [0.35, 1000, 0.01, 1] } }; }) } }
    ],
    adj: { kind: 'skin' },
    tune: { n: '节奏示范（舞狮风格）|Rhythm demo (lion-dance style)', bpm: 132, seq: 'dong dong:.5 dong:.5 dong ka dong dong:.5 dong:.5 dong ka ge:.5 ge:.5 dong ge:.5 ge:.5 dong ka:.5 ka:.5 ka:.5 ka:.5 dong:2 gun:2 dong men' },
    chain: ['木槌敲打|Sticks strike', '牛皮振动|Hide vibrates', '桶内空气共鸣|Air in barrel', '下面的皮也动|Lower skin joins', '声音传出|Sound'],
    view: { cam: [1.5, 4.7, 6.3], at: [0, 1.72, 0] },
    steps: [
      { c: '两只手轮流用木槌敲鼓。越用力，牛皮陷得越深，声音越响。|Two hands take turns with the sticks. The harder the stroke, the deeper the hide dips and the louder the sound.', chain: 0 },
      { c: '牛皮像蹦床一样上下振动，波纹从敲的地方向外跑。|The hide bounces like a trampoline and ripples run out from the spot that was hit.', chain: 1, cam: [0.9, 4.6, 3.6], at: [0, 2.55, 0] },
      { c: '木桶里的空气被压缩又放松，把低音放大。桶里的弹簧也跟着抖。|The air in the wooden barrel is squeezed and released, which strengthens the low sound. The wire springs inside tremble too.', chain: 2, xray: true, cam: [1.2, 3.1, 5.6], at: [0, 1.75, 0] },
      { c: '空气又推动下面那张皮，两张皮一起把声音送出去。|The air then pushes the lower skin, and both skins send the sound out.', chain: 3, cam: [1.9, 1.5, 6.2], at: [0, 1.6, 0] },
      { c: '试试按钮：中心低沉，边上清脆，木框“咔咔”响。再把鼓皮调紧，音就变高。|Try the buttons: deep at the centre, crisp near the rim, a click on the wood. Then tighten the skin and hear it rise.', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat, gold = W.gold({ roughness: 0.3 });
      K.stage({ paint: '#efdcc6', floor: '#a06a42', kind: 'rug', rug: '#8c2f2a', trim: '#e6bd6a' });
      var cy = 1.78, hh = 0.86, R = 1.0;
      var red = P.paint(1024, 512, function (g, w, h) {
        var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8e120f'); gr.addColorStop(0.5, '#c22419'); gr.addColorStop(1, '#8e120f');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 90; i++) { g.strokeStyle = 'rgba(60,0,0,' + rnd(i) * 0.16 + ')'; g.beginPath(); g.moveTo(rnd(i + 3) * w, 0); g.lineTo(rnd(i + 3) * w, h); g.stroke(); }
        g.fillStyle = '#e9b949'; [66, 112, h - 116, h - 70].forEach(function (y) { g.fillRect(0, y, w, 5); });
        meander(g, 0, 76, w, 32, '#e9b949'); meander(g, 0, h - 108, w, 32, '#e9b949');
        for (var c = 0; c < 8; c++) cloud(g, 64 + c * 128, 256 + (c % 2 ? 34 : -34), 44, '#e9b949');
      });
      var prof = P.prof([[R, -hh], [R * 1.13, -hh * 0.62], [R * 1.2, 0], [R * 1.13, hh * 0.62], [R, hh]], 40);
      var drum = K.group([0, cy, 0]);
      K.lathe(prof, red, null, { p: drum, seg: 64, shell: true });
      /* hide wraps over the edges and is nailed down in two rows */
      var hide = W.skin('#ead3a4');
      [1, -1].forEach(function (s) {
        K.lathe([[R * 0.985, s * (hh + 0.02)], [R * 1.015, s * (hh + 0.005)], [R * 1.05, s * (hh - 0.14)]], hide, null, { p: drum, seg: 64, shell: s > 0 });
        P.studs(R * 1.045, s * (hh - 0.05), 44, 0.032, gold, { p: drum }); P.studs(R * 1.062, s * (hh - 0.12), 44, 0.032, gold, { p: drum, off: 0.5 });
      });
      var top = K.membrane([0, hh + 0.02, 0], R * 0.99, hide, { p: drum, ref: 'dong', amp: 0.13 });
      var low = K.membrane([0, -hh - 0.02, 0], R * 0.99, hide, { p: drum, amp: 0.1 });
      /* darker worn spot in the middle */
      var worn = K.cyl(0.36, 0.36, 0.002, W.skin('#d9ba84'), [0, hh + 0.024, 0], { p: drum, cast: false });
      K.play(worn, 'dong');
      /* tap targets: edge ring of the skin, wood rim */
      var ring = K.torus(R * 0.8, 0.13, W.skin(), [0, hh - 0.02, 0], { p: drum, rx: PI / 2, cast: false }); ring.visible = false; K.play(ring, 'ge');
      var rim = K.torus(R * 1.03, 0.05, W.skin(), [0, hh - 0.02, 0], { p: drum, rx: PI / 2, cast: false }); rim.visible = false; K.play(rim, 'ka');
      /* wire springs inside (seen in X-ray) */
      var springs = K.onlyXray(K.group(null, { p: drum }));
      var spr = [0, 1, 2].map(function (i) {
        var a = i * PI * 2 / 3 + 0.5, g = K.group([Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45], { p: springs });
        K.coil(null, 0.07, 1.0, 14, 0.012, W.steelString(), { p: g });
        K.rod([0, 0.5, 0], [Math.cos(a) * 0.68, 0.6, Math.sin(a) * 0.68], 0.012, W.steelString(), { p: g });
        return K.vib(g, { axis: 'x', amp: 0.05, speed: 1.6, damp: 1.4 });
      });
      K.air([[0, cy + 0.75, 0], [0, cy - 0.75, 0]], 0.95, { waves: 1, n: 600, size: 0.15 });
      /* stand: four lacquered posts with curled gold hooks, the drum hangs by its rings */
      var lac = W.lacquer('#7d1712');
      for (var i = 0; i < 4; i++) {
        var a = PI / 4 + i * PI / 2, c = Math.cos(a), s = Math.sin(a), q = function (r, y) { return [c * r, y, s * r]; };
        K.tube([q(1.62, 0.06), q(1.47, 0.35), q(1.45, 1.1), q(1.47, 1.9), q(1.53, 2.12)], 0.062, lac, {});
        K.tube([q(1.53, 2.1), q(1.55, 2.3), q(1.44, 2.37), q(1.36, 2.27), q(1.37, 2.17)], 0.04, gold, {});
        K.ball(0.1, lac, q(1.64, 0.07), { s: [1.2, 0.7, 1.2] });
        /* ring plate and ring on the barrel */
        var pl = K.cyl(0.13, 0.15, 0.04, gold, q(1.2, cy + 0.2), {}); pl.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(c, 0, s));
        K.ball(0.06, gold, q(1.23, cy + 0.2));
        var rg = K.torus(0.15, 0.022, gold, q(1.29, cy + 0.32), {}); rg.rotation.y = -a;
      }
      [[0.42, 1.46]].forEach(function (b) {
        for (var i = 0; i < 4; i++) { var a = PI / 4 + i * PI / 2, a2 = a + PI / 2; K.rod([Math.cos(a) * b[1], b[0], Math.sin(a) * b[1]], [Math.cos(a2) * b[1], b[0], Math.sin(a2) * b[1]], 0.045, lac, {}); }
      });
      /* two sticks */
      var Y = cy + hh + 0.03, wood = K.mat.spruce();
      var mk = function (left) { return P.stick({ tip: [left ? -0.2 : 0.2, Y, 0.1], dir: [left ? -0.8 : 0.8, 0.3, 0.75], len: 1.15, r: 0.045, mat: wood, lift: 0.5, left: left, build: function (g, y) {
        K.cyl(0.055, 0.055, 0.1, W.felt('#c8202a'), [1.1, y, 0], { p: g, rz: PI / 2 }); } }); };
      var rs = mk(false), ls = mk(true), side = 0;
      var spots = { dong: [0.14, 0.1], ge: [0.74, 0.25], ka: [0.99, 0.22], men: [0.14, 0.1], gun: [0.2, 0.1] };
      K.onHit(function (pad) {
        side = 1 - side; var p = spots[pad.k] || spots.dong, st = side ? rs : ls, z = side ? 1 : -1;
        st.moveTo([z * p[0], Y + (pad.k === 'ka' ? 0.02 : 0), p[1]]); st.strike(pad.k === 'men' ? 0.3 : 0);
        var v = { dong: 1, ge: 0.6, ka: 0.08, men: 0.35, gun: 1 }[pad.k] || 1;
        top.hit(v); low.hit(v * 0.7); spr.forEach(function (x) { x.hit(v); });
      });
      var rollN = 0;
      K.on(function () {
        if (S.padKey === 'gun' && S.hitT < 0.9) { var n = Math.floor(S.hitT / 0.09); if (n !== rollN) { rollN = n; (n % 2 ? rs : ls).strike(0.02); top.hit(1); low.hit(0.7); } }
        worn.visible = top.a < 0.02;
      });
      K.sound([0, cy + hh + 0.1, 0], { axis: 'y', move: [0, 1.2, 0], r0: 0.5, r1: 1.7 });
      K.sound([0, cy - hh - 0.1, 0], { axis: 'y', move: [0, -0.6, 0], r0: 0.6, r1: 1.7, color: '#c0567a' });
      K.label('牛皮鼓面|Cowhide head', [-0.45, Y, -0.55]);
      K.label('铜钉|Nails', [0.75, cy + hh - 0.08, 0.72]);
      K.label('木桶|Wooden barrel', [0, cy - 0.3, 1.2], { from: 1 });
      K.label('弹簧|Wire springs', [-0.45, cy, 0.2], { xray: true });
      K.label('鼓槌|Stick', rs.g, { to: 1 });
    }
  });

  /* ================= LUO ================= */
  /* lathe gong facing +z; ring texture runs along the profile */
  function gongSkin(P, bands, base) {
    return P.paint(512, 256, function (g, w, h) {
      g.fillStyle = base || '#b98a3e'; g.fillRect(0, 0, w, h);
      bands.forEach(function (b) { g.fillStyle = b[2]; g.fillRect(0, h * (1 - b[1]), w, h * (b[1] - b[0])); });
      for (var i = 0; i < 1500; i++) { g.fillStyle = i % 2 ? 'rgba(255,225,150,.12)' : 'rgba(60,35,5,.13)'; g.beginPath(); g.ellipse(rnd(i) * w, rnd(i + 7) * h, 4 + rnd(i + 1) * 12, 2 + rnd(i + 2) * 5, 0, 0, 7); g.fill(); }
      for (var y = 0; y < h; y += 3) { g.fillStyle = 'rgba(40,20,0,' + rnd(y) * 0.12 + ')'; g.fillRect(0, y, w, 1); }
    }, { metalness: 0.85, roughness: 0.3, clearcoat: 0 });
  }
  H.item({
    id: 'luo', fam: 'perc', region: 'cn', e: '🟡', n: '锣（京剧大锣与小锣）|Luo (Chinese opera gongs)',
    what: '用铜敲成的圆盘。京剧里的大锣一打，音会往下滑；小锣一打，音会往上翘。|A round plate hammered from bronze. In Beijing opera the big gong\'s note slides down after the stroke, and the small gong\'s note curls up.',
    how: '锣槌一敲，整块铜板弯来弯去地振动，中心动得最厉害，被绳子吊着的边几乎不动。铜板微微鼓起，用力打时它的“硬度”会变：大锣因此先高后低，小锣先低后高。铜的损耗很小，所以余音能响好几秒。|A blow makes the whole bronze plate flex. The middle moves most and the hung edge hardly moves. The face is slightly domed, so a hard stroke briefly changes its stiffness: that is why the large gong falls in pitch and the small one rises. Bronze loses little energy, so the sound rings on.',
    nums: [['大锣直径|Large gong', '约 30 cm|about 30 cm'], ['小锣直径|Small gong', '约 22 cm|about 22 cm'], ['音高|Pitch', '会滑动，不固定|slides, not fixed'], ['材料|Material', '响铜（铜锡合金）|bronze (copper and tin)']],
    when: '两千多年前|over 2,000 years ago', year: -200, place: ['贵港, 广西, 中国|Guigang, Guangxi, China', 23.11, 109.60],
    hist: '广西贵港的汉代墓里出土过两千多年前的铜锣。后来锣用于军队、节庆和戏曲；京剧锣鼓用不同的锣点告诉观众人物上场、走路或开打。|A bronze gong over 2,000 years old was found in a Han-period tomb in Guigang, Guangxi. Gongs later served armies, festivals and opera; in Beijing opera, gong patterns tell the audience that someone enters, walks or fights.',
    famous: ['京剧锣鼓经“急急风”|Beijing opera pattern Ji Ji Feng (Hurried Wind)', '舞狮和迎神锣鼓|Lion dance and temple processions', '普契尼《图兰朵》里也用了一组锣|Puccini\'s Turandot also calls for a set of gongs'],
    facts: ['大锣的音往下滑，小锣的音往上滑，一听就能分出来。|The big gong slides down and the small one slides up, so you can tell them apart at once.', '成语“鸣金收兵”：古代打仗，听到敲金属的声音就要撤退。|In ancient battles, a metal instrument being struck was the signal to retreat.'],
    care: '用软布擦掉手印，不要用硬物或铁锤敲，也别摔。锣边裂了声音就哑了。|Wipe off fingerprints with a soft cloth. Never hit it with metal or drop it: a cracked rim kills the sound.',
    quiz: [
      ['京剧大锣敲响以后，音会怎样滑？|How does the big opera gong\'s note slide?', ['往上|Up', '往下|Down', '完全不动|Not at all'], 1, '小锣正好相反，是往上的。|The small gong does the opposite and goes up.'],
      ['锣的哪里振动最厉害？|Which part of the gong moves most?', ['中心|The middle', '吊绳|The cord', '锣边|The edge'], 0, '边被弯起来加固了，中心最自由。|The turned rim is stiff; the middle is free to move.'],
      ['怎样让锣马上停下来？|How do you stop a gong at once?', ['再敲一下|Hit it again', '吹气|Blow on it', '用手按住|Press it with a hand'], 2, '手把振动的能量吸走了。|The hand soaks up the vibration.']
    ],
    wiki: ['Gong', '锣'], media: 'Chinese opera gong luo',
    base: 60,
    voice: { type: 'modal', p: [[1, 1, 2.2], [1.47, 0.6, 1.6], [2.09, 0.75, 1.5], [2.56, 0.5, 1.2], [3.39, 0.45, 1], [4.2, 0.35, 0.8], [5.4, 0.3, 0.6], [6.9, 0.2, 0.45]], glide: [1.13, 0.94, 0.55], wash: [0.12, 2800, 0.5, 0.012], strike: [0.2, 500, 0.012, 1], level: 0.24 },
    pads: [
      { k: 'kuang', n: '哐（大锣，往下滑）|Kuang (big gong, falls)' },
      { k: 'tai', n: '台（小锣，往上翘）|Tai (small gong, rises)', v: { type: 'modal', p: [[2.3, 1, 1.1], [3.4, 0.55, 0.8], [4.75, 0.6, 0.7], [6.2, 0.4, 0.5], [8.3, 0.3, 0.4], [10.6, 0.2, 0.3]], glide: [0.93, 1.09, 0.22], strike: [0.35, 2500, 0.006, 1], level: 0.22 } },
      { k: 'qing', n: '轻敲大锣|Big gong, soft', v: { type: 'modal', p: [[1, 1, 2], [1.47, 0.35, 1.4], [2.09, 0.3, 1.1], [2.56, 0.12, 0.8]], glide: [1.03, 0.985, 0.4], attack: 0.006, level: 0.16 } },
      { k: 'pu', n: '扑（按住，闷音）|Pu (damped by hand)', v: { type: 'modal', p: [[1.05, 1, 0.2], [1.6, 0.7, 0.16], [2.2, 0.6, 0.12], [3.4, 0.4, 0.1]], glide: [1.08, 0.97, 0.15], strike: [0.4, 700, 0.012, 1] } }
    ],
    adj: { kind: 'size', n: '锣的大小|Gong size' },
    tune: { n: '节奏示范（戏曲风格）|Rhythm demo (opera style)', bpm: 126, seq: 'kuang tai:.5 tai:.5 kuang tai kuang:.5 tai:.5 kuang:.5 tai:.5 kuang:2 tai:.5 tai:.5 tai:.5 tai:.5 kuang:.5 kuang:.5 pu qing qing kuang:3' },
    chain: ['锣槌敲击|Mallet strikes', '铜板弯曲振动|Bronze plate flexes', '音高滑动|Pitch slides', '声音传出|Sound', '大小与音高|Size and pitch'],
    view: { cam: [1.3, 2.5, 7.0], at: [0.05, 1.75, 0] },
    steps: [
      { c: '右手用裹布的锣槌敲大锣的中心；小锣则托在手上，用薄木片敲。|A padded mallet strikes the middle of the big gong. The small gong is held in the hand and hit with a thin wooden blade.', chain: 0 },
      { c: '整块铜板弯来弯去：中心动得最多，弯起来的锣边几乎不动。|The whole plate flexes: the middle moves most and the turned-in rim hardly at all.', chain: 1, cam: [2.6, 2.2, 4.4], at: [-0.35, 1.9, 0] },
      { c: '从侧面看，铜板很薄，中间微微鼓起。前后一鼓一陷，推动两边的空气。|Seen from the side the plate is thin and slightly domed. It bulges to and fro and pushes the air on both sides.', chain: 2, xray: true, cam: [4.6, 2.5, 3.6], at: [-0.3, 1.9, 0] },
      { c: '声音从锣的前面和后面一起传出去，余音很长。|Sound leaves from the front and the back together and rings on.', chain: 3 },
      { c: '试试：大锣往下滑，小锣往上翘。把锣调大，声音就更低。|Try them: the big gong falls, the small one rises. Make the gong bigger and it sounds lower.', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat, gold = W.gold({ roughness: 0.3 }), lac = W.lacquer('#8e1b14');
      K.stage({ paint: '#ecdcc8', floor: '#9b6a45', kind: 'rug', rug: '#2f4a5e', trim: '#dfb768' });
      var all = K.group([-0.4, 0, 0]);
      /* carved frame */
      [-1, 1].forEach(function (s) {
        K.cyl(0.075, 0.085, 3.1, lac, [s * 1.18, 1.65, 0], { p: all });
        K.box(0.2, 0.14, 1.1, lac, [s * 1.18, 0.09, 0], { p: all });
        [1, -1].forEach(function (z) { K.tube([[s * 1.18, 0.75, z * 0.05], [s * 1.18, 0.5, z * 0.28], [s * 1.18, 0.18, z * 0.38]], 0.045, lac, { p: all }); K.ball(0.085, gold, [s * 1.18, 0.13, z * 0.56], { p: all }); });
        K.torus(0.09, 0.025, gold, [s * 1.18, 0.9, 0], { p: all, rx: PI / 2 }); K.torus(0.085, 0.025, gold, [s * 1.18, 2.9, 0], { p: all, rx: PI / 2 });
        /* dragon-head beam ends */
        K.tube([[s * 1.0, 3.2, 0], [s * 1.4, 3.22, 0], [s * 1.62, 3.38, 0], [s * 1.58, 3.55, 0], [s * 1.45, 3.52, 0]], 0.07, lac, { p: all });
        K.ball(0.1, gold, [s * 1.44, 3.5, 0], { p: all });
        /* hanging tassel */
        K.rod([s * 1.55, 3.3, 0], [s * 1.55, 2.95, 0], 0.012, W.felt('#d8362a'), { p: all }); K.cyl(0.03, 0.075, 0.36, W.felt('#d8362a'), [s * 1.55, 2.78, 0], { p: all }); K.ball(0.05, gold, [s * 1.55, 2.97, 0], { p: all });
      });
      K.cyl(0.075, 0.075, 2.4, lac, [0, 3.2, 0], { p: all, rz: PI / 2 });
      K.body(K.smooth([[-0.7, 0], [0, 0.03], [0.7, 0], [0.42, 0.2], [0.2, 0.2], [0, 0.36], [-0.2, 0.2], [-0.42, 0.2]], 60), 0.07, gold, gold, [0, 3.25, 0], { p: all });
      K.cyl(0.05, 0.05, 2.3, lac, [0, 0.62, 0], { p: all, rz: PI / 2 });

      /* big gong: turned-in rim, dark ring, bright scraped centre */
      var big = K.group([0, 1.92, 0], { p: all });
      var bs = gongSkin(P, [[0, 0.44, '#e0b458'], [0.44, 0.76, '#6d4a22'], [0.76, 0.9, '#c99a48'], [0.9, 1, '#7b5526']]);
      var R = 0.86, disc = K.group(null, { p: big });
      var prof = [[0.001, 0.1], [0.12, 0.099], [0.25, 0.094], [0.38, 0.084], [0.44, 0.07], [0.56, 0.045], [0.68, 0.02], [0.78, 0.005], [0.84, -0.01], [R, -0.04], [R - 0.01, -0.12], [R - 0.03, -0.16]];
      var bg = K.lathe(prof, bs, null, { p: disc, seg: 72, rx: PI / 2 });
      var bigTap = K.play(bg, 'kuang');
      var plate = K.membrane([0, 0, 0.1], R * 0.62, bs, { p: disc, face: 'z', amp: 0.1, damp: 1.1, ref: 'kuang' }); plate.mesh.visible = false;
      [-1, 1].forEach(function (s) { K.rod([s * 0.42, 0.72, -0.08], [s * 0.42, 1.24, 0], 0.02, W.silk('#e2c27a'), { p: big }); K.torus(0.095, 0.018, W.silk('#e2c27a'), [s * 0.42, 1.28, 0], { p: big, ry: PI / 2 }); });
      var sw = K.vib(big, { rot: true, axis: 'x', amp: 0.09, damp: 0.9, speed: 0.12 });

      /* small gong on a hand, with a thin wooden blade */
      var sg = K.group([1.42, 1.45, 0.55]); sg.rotation.y = -0.25;
      var ss = gongSkin(P, [[0, 0.5, '#edc56c'], [0.5, 0.8, '#94692e'], [0.8, 1, '#c99a48']]);
      var r2 = 0.4, sd = K.group(null, { p: sg });
      K.play(K.lathe([[0.001, 0.075], [0.09, 0.072], [0.18, 0.06], [0.27, 0.035], [0.35, 0.01], [r2, -0.01], [r2 - 0.01, -0.08]], ss, null, { p: sd, seg: 56, rx: PI / 2 }), 'tai');
      var sv = K.vib(sd, { axis: 'z', amp: 0.025, damp: 2.4 });
      var lh = K.hand([0.02, -r2 - 0.0, -0.12], { pose: 'curl', p: sg, s: 0.9 }); lh.rotation.set(0.2, 0, -PI / 2 + 0.25);
      var blade = P.stick({ p: sg, tip: [0.02, 0.02, 0.09], dir: [0.55, 0.35, 0.75], n: [0, 0, 1], len: 0.75, r: 0.028, mat: W.spruce(), lift: 0.45, hs2: 0.75, build: function (g) { K.box(0.4, 0.02, 0.1, W.spruce(), [0.12, 0.01, 0], { p: g, r: 0.008 }); } });
      var mal = P.stick({ p: all, tip: [0.02, 1.9, 0.12], dir: [0.6, -0.55, 0.8], n: [0, 0, 1], len: 1.25, r: 0.035, head: 0.15, headMat: W.felt('#e9e0cc'), hs: [0.95, 1, 1], mat: W.rosewood(), lift: 0.42, build: function (g, y) { K.cyl(0.155, 0.155, 0.05, W.felt('#c43c32'), [0.1, y, 0], { p: g, rz: PI / 2 }); } });
      /* damping hand, comes in from the left for the muffled stroke */
      var dh = K.group([-1.5, 1.6, 0.35], { p: all }); var dhh = K.hand([0, 0, 0], { pose: 'flat', p: dh, s: 1, left: true }); dhh.rotation.set(PI / 2, PI, 0.1); dh.visible = false;
      K.onHit(function (pad) {
        if (pad.k === 'tai') { blade.strike(); sv.hit(1); return; }
        mal.strike(pad.k === 'pu' ? 0.2 : 0); var v = { kuang: 1, qing: 0.4, pu: 0.25 }[pad.k] || 1; plate.hit(v); sw.hit(v * 0.8);
      });
      var base = bg.geometry.attributes.position.array.slice();
      K.on(function () {
        var d = S.adj; disc.scale.setScalar(H.clamp(d, 0.75, 1.13)); 
        /* bend the real gong mesh: middle in and out */
        var a = plate.a * 0.085 * (S.slow ? 1.6 : 1), q = bg.geometry.attributes.position;
        if (a || bg.userData.mv) { for (var i = 0; i < q.count; i++) { var x = base[i * 3], z = base[i * 3 + 2], r = Math.min(1, Math.sqrt(x * x + z * z) / R); q.array[i * 3 + 1] = base[i * 3 + 1] + a * (Math.cos(r * PI / 2) * Math.cos(S.vib) + 0.4 * Math.sin(r * PI) * (x / R) * Math.cos(S.vib * 1.5)); } q.needsUpdate = true; bg.userData.mv = !!a; }
        dh.visible = S.padKey === 'pu' && S.hitT < 0.9; dh.position.x = -1.15 + Math.max(0, 0.12 - S.hitT) * 3;
      });
      K.sound([-0.4, 1.92, 0.25], { move: [0, 0, 1.6], r0: 0.4, r1: 1.3 });
      K.sound([-0.4, 1.92, -0.25], { move: [0, 0, -1.4], r0: 0.4, r1: 1.3, color: '#c0567a' });
      var ghost = K.onlyXray(K.group(null, { p: big }));
      [0.1, -0.02].forEach(function (z, i) { K.arrow([0, 0, z + (i ? -0.12 : 0.12)], [0, 0, i ? -0.75 : 0.85], '#e8740c', 0.03, { p: ghost }); });
      K.label('大锣（往下滑）|Big gong (falls)', [-0.75, 1.45, 0.1]);
      K.label('小锣（往上翘）|Small gong (rises)', [1.42, 1.98, 0.55]);
      K.label('锣槌|Padded mallet', [0.25, 1.45, 0.9], { to: 1 });
      K.label('锣边弯起，更硬|Turned rim, stiff', [-1.2, 2.1, -0.1], { from: 1, to: 2 });
    }
  });

  /* ================= BO ================= */
  var CYM = [[1, 0.6, 0.9], [1.37, 0.7, 1.0], [1.83, 0.8, 1.1], [2.41, 0.9, 1.1], [3.17, 1, 1.1], [3.9, 0.9, 1], [4.83, 0.9, 0.9], [6.1, 0.8, 0.8], [7.7, 0.7, 0.7], [9.4, 0.6, 0.6], [11.3, 0.5, 0.5]];
  H.item({
    id: 'bo', fam: 'perc', region: 'cn', e: '✨', n: '钹（镲）|Bo (Chinese cymbals)',
    what: '两片铜圆盘，中间鼓起一个大碗，碗顶系着布条。两手各拿一片互相拍，发出“嚓”的一声。|Two bronze discs, each with a big cup in the middle and a cloth strap. The player holds one in each hand and claps them together: cha!',
    how: '两片铜一碰，薄薄的边像波浪一样抖动，同时产生几百种不同的振动。这些音的频率乱七八糟，混在一起就没有音高，只剩明亮的“嚓——”。把钹贴在一起或按住，振动马上停。|When the discs meet, their thin edges ripple like waves and hundreds of different vibrations start at once. The frequencies do not fit together, so we hear no note, only a bright crash. Press the discs together and the shaking stops at once.',
    nums: [['直径|Diameter', '约 15–50 cm|about 15–50 cm'], ['数量|How many', '一副两片|a pair'], ['音高|Pitch', '没有固定音高|no fixed pitch'], ['材料|Material', '响铜|bronze']],
    when: '约1600年前传入中国|reached China about 1,600 years ago', year: 380, place: ['敦煌, 中国|Dunhuang, China', 40.04, 94.80],
    hist: '钹从西亚、印度经丝绸之路传到中国，敦煌壁画里就有拿钹的乐师。后来寺院、舞狮和戏曲都用它，和鼓、锣一起合奏。|Cymbals came to China along the Silk Road from West Asia and India; murals at Dunhuang show players holding them. Temples, lion dances and opera then took them up, together with drums and gongs.',
    famous: ['舞狮锣鼓|Lion-dance percussion', '京剧锣鼓|Beijing opera percussion', '川剧高腔的帮打|Sichuan opera percussion'],
    facts: ['中国钹中间的“碗”很大，布条穿过碗顶的小孔。|Chinese cymbals have an extra-large cup, with a cloth strap through a hole in its top.', '小的叫小镲，大的叫大钹或铙，声音长短不一样。|Small ones and large ones have different names and different ring lengths.'],
    care: '擦干手汗，布条松了要换。不要完全平着对拍，会吸住空气，也容易裂。|Wipe off sweat and replace a worn strap. Do not clap them perfectly flat: they trap air and can crack.',
    quiz: [
      ['为什么钹没有清楚的音高？|Why do cymbals have no clear note?', ['太轻了|They are too light', '同时有很多不合拍的振动|Many unrelated vibrations at once', '它们是木头的|They are wooden'], 1, '频率太乱，耳朵听不出一个音。|The mix is too jumbled for the ear to pick one note.'],
      ['演奏者抓着钹的哪里？|What does the player hold?', ['中间的布条|The cloth strap', '铜边|The edge', '一根棍子|A stick'], 0, '抓布条，铜片才能自由振动。|Holding the strap leaves the metal free to ring.'],
      ['怎样得到短促的闷音？|How do you get a short, choked sound?', ['举高一点|Hold them higher', '拍得更响|Clap louder', '拍完贴住不放|Keep them pressed together'], 2, '互相贴住，振动马上被压住。|Pressed together, they stop each other.']
    ],
    wiki: ['Bo (instrument)', '钹'], media: 'Chinese cymbals',
    base: 69,
    voice: { type: 'modal', p: CYM, wash: [0.75, 3200, 1.6, 0.004], strike: [0.3, 1800, 0.008, 1], level: 0.2, len: 1.8 },
    pads: [
      { k: 'cha', n: '嚓（放开）|Cha (open crash)' },
      { k: 'men', n: '扑（闷住）|Pu (choked)', v: { type: 'modal', p: CYM, decay: 0.12, wash: [0.6, 2600, 0.14, 0.003], strike: [0.5, 1200, 0.01, 1], level: 0.2 } },
      { k: 'qi', n: '齐（边轻碰）|Qi (edges touch)', v: { type: 'modal', p: [[3.17, 0.8, 1.3], [4.83, 1, 1.2], [7.7, 0.8, 1], [9.4, 0.7, 0.8], [11.3, 0.6, 0.7]], wash: [0.22, 5000, 0.8, 0.004], level: 0.13, len: 1.4 } },
      { k: 'si', n: '嘶（摩擦）|Si (rubbing)', v: { type: 'noise', bands: [[4200, 1.2, 1], [7600, 1.5, 0.9], [2400, 2, 0.3]], pulses: [[0, 0.22, 0.7], [0.16, 0.25, 1]], attack: 0.09, len: 0.9, level: 0.1 } }
    ],
    adj: { kind: 'size', n: '钹的大小|Cymbal size' },
    tune: { n: '节奏示范（舞狮风格）|Rhythm demo (lion-dance style)', bpm: 132, seq: 'cha men:.5 men:.5 cha men cha men:.5 men:.5 cha men qi:.5 qi:.5 qi:.5 qi:.5 cha:.5 cha:.5 cha si si men:.5 men:.5 cha:2' },
    chain: ['两手对拍|Hands clap', '铜边抖动|Edges ripple', '几百种振动|Hundreds of modes', '声音传出|Sound', '张开或闷住|Open or choked'],
    view: { cam: [1.2, 2.6, 6.3], at: [0, 1.85, 0] },
    steps: [
      { c: '两只手抓着布条，让两片铜斜着一碰，再马上分开。|Hands hold the cloth straps, let the discs meet at a slight angle and pull them apart at once.', chain: 0 },
      { c: '薄薄的铜边像波浪一样抖动，越靠边动得越大。|The thin edge ripples like a wave: the nearer the rim, the bigger the movement.', chain: 1, cam: [2.1, 2.7, 4.0], at: [0, 2.0, 0] },
      { c: '中间的“碗”很硬，几乎不动；手握在这里，不会挡住振动。橙色箭头是边上的抖动。|The cup in the middle is stiff and hardly moves, so a hand there does not stop the ringing. The orange arrows show the rippling edge.', chain: 2, xray: true, cam: [1.6, 2.6, 4.4], at: [0, 1.95, 0] },
      { c: '几百种振动一起推动空气，变成明亮的“嚓”。|Hundreds of vibrations push the air together: a bright crash.', chain: 3 },
      { c: '试试放开、闷住、轻碰边和摩擦，四种声音都不同。大钹更低，小镲更尖。|Try open, choked, edge touch and rub. Bigger cymbals sound lower, small ones brighter.', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat;
      K.stage({ paint: '#dfe6df', floor: '#a8764a', kind: 'rug', rug: '#9a2d28', trim: '#ecc66e' });
      var all = K.group([0, 2.05, 0]); all.rotation.set(0.14, -0.5, 0.1);
      var bz = gongSkin(P, [[0, 0.32, '#c08c3a'], [0.32, 0.36, '#8a5f24'], [0.62, 0.65, '#a87a34'], [0.94, 1, '#edc873']], '#dcae54');
      var prof = P.prof([[0.05, 0.4], [0.2, 0.385], [0.34, 0.3], [0.41, 0.15], [0.44, 0.075], [0.5, 0.055], [0.8, 0.03], [1.08, 0]], 44);
      var silk = W.felt('#cf2430'), pair = [];
      function cymbal(side) {
        var g = K.group(null, { p: all }), d = K.group(null, { p: g });
        var m = K.lathe(prof, bz, null, { p: d, seg: 72, rz: side > 0 ? -PI / 2 : PI / 2 });
        K.play(m, side > 0 ? 'cha' : 'men');
        var hold = K.group([side * 0.4, 0, 0], { p: g }); if (side < 0) hold.rotation.y = PI;
        /* strap: knot, loop round the hand and two flying ends */
        K.ball(0.075, silk, [0.03, 0, 0], { p: hold, s: [1.2, 1, 1] });
        K.tube([[0.03, 0, 0], [0.2, 0.05, 0.13], [0.42, 0.13, 0.1], [0.5, 0.12, -0.06], [0.3, 0.0, -0.12], [0.05, 0, -0.02]], 0.035, silk, { p: hold });
        [[0.1, -0.9], [-0.12, -0.72]].forEach(function (e, i) {
          var pts = []; for (var k = 0; k <= 8; k++) { var u = k / 8; pts.push([0.08 + u * 0.12 + Math.sin(u * 6 + i) * 0.04, u * e[1], e[0] * (1 + u) + Math.sin(u * 7 + i * 2) * 0.05]); }
          var cv = K.curve(pts), n = 24, pos = [], uv = [], idx = [];
          for (k = 0; k <= n; k++) { var c = cv.getPoint(k / n); for (var s = -1; s <= 1; s += 2) { pos.push(c.x, c.y, c.z + s * (0.05 + 0.07 * k / n)); uv.push(s, k / n); } if (k < n) { var b = k * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
          var geo = new T.BufferGeometry(); geo.setIndex(idx); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
          K.mesh(geo, K.m.matte('#cf2430', { side: T.DoubleSide }), null, { p: hold });
        });
        var h = K.hand([0.02, 0.07, -0.12], { pose: 'curl', p: hold, s: 1.05, left: side < 0 }); h.rotation.set(side < 0 ? 0 : 0, 0, 0.0);
        if (side < 0) h.position.z = 0.12;
        return { g: g, d: d, m: m, side: side, base: m.geometry.attributes.position.array.slice(), mv: false };
      }
      pair = [cymbal(-1), cymbal(1)];
      /* a small pair resting on a red cushion */
      var cu = K.group([-0.75, 0, 1.0]);
      K.lathe(P.prof([[0.02, 0], [0.55, 0.01], [0.66, 0.1], [0.55, 0.2], [0.02, 0.24]], 24), W.felt('#6d2233'), null, { p: cu });
      [[-0.2, 0.26, 0], [0.26, 0.3, 0.1]].forEach(function (p, i) { var c = K.lathe(prof.map(function (q) { return [q[0] * 0.36, q[1] * 0.36]; }), bz, p, { p: cu, seg: 40 }); c.rotation.set(0.05, 0, i ? -0.18 : 0.06); K.play(c, 'qi'); K.torus(0.05, 0.016, silk, [p[0] + (i ? 0.03 : 0), p[1] + 0.18, p[2]], { p: cu }); });
      var a = 0, t = 9, kind = 'cha';
      K.onHit(function (pad) { t = 0; kind = pad.k; a = { cha: 1, men: 0.5, qi: 0.55, si: 0.5 }[pad.k] || 1; });
      K.on(function () {
        t += S.dt; a *= Math.exp(-S.dt * (kind === 'men' ? 9 : 1.6)); if (a < 0.01) a = 0;
        var hold = kind === 'men' ? 0.35 : kind === 'si' ? 0.45 : 0.05;
        var u = t < hold ? 0 : H.ease((t - hold) / 0.3), gap = 0.02 + 0.5 * u;
        pair.forEach(function (c) {
          c.g.position.x = c.side * gap; c.d.scale.setScalar(H.clamp(S.adj, 0.75, 1.2));
          c.g.position.y = kind === 'si' && t < hold ? c.side * 0.16 * Math.sin(t / hold * PI) : 0;
          c.g.rotation.z = c.side * (kind === 'qi' ? -0.22 * (1 - u) : 0) - c.side * 0.06 * u;
          var am = a * 0.05 * (S.slow ? 1.7 : 1), q = c.m.geometry.attributes.position;
          if (am || c.mv) { for (var i = 0; i < q.count; i++) { var x = c.base[i * 3], z = c.base[i * 3 + 2], r = Math.sqrt(x * x + z * z) / 1.08, an = Math.atan2(z, x), w = Math.max(0, r - 0.4) / 0.6; q.array[i * 3 + 1] = c.base[i * 3 + 1] + am * w * w * (Math.cos(an * 3) * Math.cos(S.vib) + 0.6 * Math.cos(an * 5 + 1) * Math.cos(S.vib * 1.7)); } q.needsUpdate = true; c.mv = !!am; }
        });
      });
      var ax = K.onlyXray(K.group(null, { p: pair[1].g }));
      for (var i = 0; i < 6; i++) { var an = i * PI / 3, y = Math.cos(an) * 1.02, z = Math.sin(an) * 1.02; K.arrow([0.02, y, z], [i % 2 ? 0.34 : -0.3, y, z], '#e8740c', 0.02, { p: ax }); }
      K.torus(0.42, 0.018, K.m.glow('#1c8fe0', 0.6), [0.1, 0, 0], { p: ax, ry: PI / 2 });
      K.sound([0, 2.05, 0], { p: null, axis: 'z', r0: 0.7, r1: 2.0, move: [0, 0, 0.5] });
      P.tag('碗（几乎不动）|Cup (hardly moves)', pair[1].g, [0.35, 0.38, 0.1], { from: 1, to: 2 });
      P.tag('铜边（抖动最大）|Edge (moves most)', pair[1].g, [0, 1.0, 0.2], { from: 1, to: 3 });
      P.tag('布条|Cloth strap', pair[1].g, [0.55, -0.6, 0.1]);
      K.label('小镲|Small cymbals', [-0.75, 0.42, 1.0], { to: 0 });
    }
  });

  /* ================= MUYU ================= */
  var WOODF = { type: 'modal', p: [[1, 1, 0.24], [1.62, 0.28, 0.12], [2.45, 0.22, 0.09], [3.9, 0.12, 0.05]], strike: [0.28, 1500, 0.005, 1], level: 0.24 };
  H.item({
    id: 'muyu', fam: 'perc', region: 'cn', e: '🐟', n: '木鱼|Muyu (wooden fish)',
    what: '把木头挖空、雕成鱼形的打击乐器，前面有一道长口。寺院念经时用它打拍子，民乐团也用一套大小不同的木鱼。|A hollowed block of wood carved like a fish, with a long slit in front. Temples use it to keep time while chanting, and orchestras use sets of different sizes.',
    how: '小槌敲在木头上，薄薄的木壳振动，里面空洞中的空气也一起振动，再从长口“嘟”地跑出来。空洞和开口的大小决定音高：木鱼越大，声音越低。木头很快把能量用掉，所以声音很短。|The beater makes the thin wooden shell vibrate. The air in the hollow vibrates with it and puffs out through the slit: tok! The size of the hollow and the slit set the pitch, so a bigger fish sounds lower. Wood uses up the energy quickly, so the sound is short.',
    nums: [['大小|Size', '从几厘米到一米以上|from a few cm to over 1 m'], ['常见木料|Woods', '樟木、桑木等|camphor, mulberry and others'], ['音高|Pitch', '这里五个：G3–D5|here five: G3–D5'], ['声音长度|Sound length', '约 0.2 秒|about 0.2 s']],
    when: '约一千多年前|over 1,000 years ago', year: 800, place: ['杭州灵隐寺, 中国|Lingyin Temple, Hangzhou, China', 30.24, 120.10],
    hist: '中国寺院早先挂着长条鱼形木板，敲它来召集僧人。后来出现圆形、可以放在垫子上的木鱼，用来为念经打拍子，再传到日本、韩国和越南。|Chinese temples first hung long fish-shaped boards to call the monks. Later came the round fish on a cushion, used to keep the beat of chanting; it spread to Japan, Korea and Vietnam.',
    famous: ['寺院早晚课诵|Temple morning and evening chanting', '民族管弦乐《瑶族舞曲》等常用木鱼打节奏|Often keeps the beat in Chinese orchestra music', '江南丝竹里的小木鱼|Small woodblocks in Jiangnan silk-and-bamboo music'],
    facts: ['鱼睡觉也不闭眼，所以用鱼来提醒人们专心、不要偷懒。|Fish never close their eyes, so the fish shape reminds people to stay awake and work hard.', '西方乐队里的“庙宇木鱼”（temple blocks）就是从它来的。|The "temple blocks" in Western orchestras and drum kits come from this instrument.'],
    care: '放在软垫上，避免太干、太热，否则木头会裂。用木头或包布的槌轻敲。|Rest it on a soft cushion and keep it from very dry or hot air, which cracks the wood. Use a wooden or padded beater gently.',
    quiz: [
      ['木鱼为什么要有一道长口？|Why does the wooden fish have a slit?', ['让空气振动后把声音放出来|To let the vibrating air out', '用来存钱|To save coins in', '方便手拿|To hold it'], 0, '里面的空气共鸣，声音从口里出来。|The air inside resonates and the sound leaves by the slit.'],
      ['哪一个木鱼声音最低？|Which fish sounds lowest?', ['最小的|The smallest', '最红的|The reddest', '最大的|The biggest'], 2, '空洞越大，里面的空气振动越慢。|A bigger hollow vibrates more slowly.'],
      ['为什么用“鱼”的形状？|Why a fish?', ['因为好吃|Because it is tasty', '鱼不闭眼，提醒人专心|Fish never close their eyes: stay alert', '因为在海边做的|It was made by the sea'], 1, '这是寺院里提醒大家勤奋的意思。|In temples it is a reminder to stay awake and diligent.']
    ],
    wiki: ['Wooden fish', '木鱼'], media: 'wooden fish mokugyo',
    base: 55, voice: WOODF,
    pads: [{ k: 'a', n: '最大（G3）|Biggest (G3)', m: 55 }, { k: 'b', n: '大（D4）|Large (D4)', m: 62 }, { k: 'c', n: '中（G4）|Medium (G4)', m: 67 }, { k: 'd', n: '小（A4）|Small (A4)', m: 69 }, { k: 'e', n: '最小（D5）|Tiny (D5)', m: 74 }],
    adj: { kind: 'size', n: '木鱼大小|Fish size' },
    tune: { n: '节奏示范|Rhythm demo', bpm: 120, seq: 'a a a a b c d:.5 d:.5 e a a b c e:.5 d:.5 c b:.5 b:.5 a d:.5 e:.5 d:.5 c:.5 b c a a a:2' },
    chain: ['小槌敲木头|Beater taps', '木壳振动|Shell vibrates', '空洞共鸣|Hollow resonates', '从长口传出|Out of the slit', '大小与音高|Size and pitch'],
    view: { cam: [1.1, 2.9, 6.3], at: [0, 1.25, 0.2] },
    steps: [
      { c: '手拿小槌，轻轻敲木鱼的上前方。|A hand taps the upper front of the fish with a beater.', chain: 0 },
      { c: '木壳很薄，被敲后来回抖动，动作非常小、非常快。|The wooden shell is thin; it shakes with tiny, very fast movements.', chain: 1, cam: [1.0, 2.7, 4.2], at: [0, 1.6, 0] },
      { c: '木鱼是空心的！里面的空气一挤一松，像往瓶口吹气时那样共鸣。|It is hollow! The air inside is squeezed and released and resonates, like air in a bottle when you blow across it.', chain: 2, xray: true, cam: [1.3, 2.1, 4.2], at: [0, 1.5, 0] },
      { c: '声音从前面的长口跑出来，短短一声“嘟”。|The sound leaves through the slit in front: one short tok.', chain: 3, cam: [0.5, 1.9, 4.6], at: [0, 1.45, 0] },
      { c: '前面还有四个小木鱼：越小，音越高。点点看，再拉动“大小”。|Four smaller fish stand in front: the smaller, the higher. Tap them, then move the size slider.', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat, gold = W.gold({ roughness: 0.35 });
      K.stage({ paint: '#e6dcc9', floor: '#8f6340', kind: 'wood' });
      var scale = P.paint(1024, 512, function (g, w, h) {
        g.fillStyle = '#9c2418'; g.fillRect(0, 0, w, h);
        var s = 44; for (var y = 0; y < h / 22 + 1; y++) for (var x = 0; x < w / s + 1; x++) { /* carved scales with gold edges */
          var cx = x * s + (y % 2) * s / 2, cy = y * 22; g.fillStyle = 'rgba(' + (y % 2 ? '120,20,12' : '170,48,28') + ',.8)'; g.beginPath(); g.arc(cx, cy, s * 0.5, 0, PI); g.fill();
          g.strokeStyle = '#e2ad43'; g.lineWidth = 3.4; g.beginPath(); g.arc(cx, cy, s * 0.48, 0.1, PI - 0.1); g.stroke(); }
      });
      var plain = W.lacquer('#a5301f'), dark = K.m.matte('#4a2412', { side: T.DoubleSide }), lip = K.m.matte('#7a3f1c', { side: T.DoubleSide });
      /* a hollow fish: two half-shells joined at the back, open along a slit that runs left-right in front */
      function fish(R, pos, key, fancy) {
        var g = K.group(pos), b = K.group(null, { p: g }), gap = 0.115, tilt = 0.32;
        var sh = K.group(null, { p: b }); sh.scale.set(1.12, 0.92, 1); sh.rotation.x = tilt - 0.15;
        var geo = function (r) { var q = new T.SphereGeometry(r, 56, 32, gap * 1.35, PI * 2 - gap * 2.7); q.rotateZ(PI / 2); return q; };
        /* sphere poles now lie on the x axis; find where the slit points and turn it to face +z */
        var turn = K.group(null, { p: sh });
        var o1 = K.mesh(geo(R), fancy ? scale : plain, null, { p: turn, shell: true });
        o1.material = o1.material.clone(); o1.material.side = T.DoubleSide;
        K.play(o1, key);
        var inn = K.mesh(geo(R * 0.88), dark, null, { p: turn, shell: true });
        /* slit edges: half-ring lips between outer and inner shell */
        [gap * 1.35, -gap * 1.35].forEach(function (a) { K.mesh(new T.RingGeometry(R * 0.875, R, 40, 1, 0, PI), lip, null, { p: turn, rx: PI + a }); });
        turn.rotation.x = -PI / 2 + 0.02;
        /* carved face: eyes, fins and the looped tail that is the handle */
        var gold2 = fancy ? gold : W.lacquer('#d9a441');
        [-1, 1].forEach(function (s) {
          K.torus(R * 0.13, R * 0.028, gold2, [s * R * 0.62, R * 0.42, R * 0.63], { p: sh, ry: s * 0.75, rx: -0.45 });
          K.ball(R * 0.095, W.ivory(), [s * R * 0.61, R * 0.415, R * 0.625], { p: sh }); K.ball(R * 0.05, K.m.black(), [s * R * 0.645, R * 0.45, R * 0.69], { p: sh });
          if (fancy) K.tube([[s * R * 1.0, R * 0.05, R * 0.25], [s * R * 1.12, R * 0.3, -R * 0.05], [s * R * 1.0, R * 0.5, -R * 0.3], [s * R * 0.88, R * 0.42, -R * 0.35]], R * 0.055, gold2, { p: sh });
          K.tube([[s * R * 0.08, R * 0.93, 0], [s * R * 0.34, R * 1.12, -R * 0.03], [s * R * 0.36, R * 1.36, -R * 0.06], [s * R * 0.12, R * 1.42, -R * 0.06], [s * R * 0.02, R * 1.3, -R * 0.05]], R * 0.085, fancy ? W.lacquer('#8a1f16') : plain, { p: sh });
          K.ball(R * 0.075, gold2, [s * R * 0.36, R * 1.24, 0], { p: sh });
        });
        K.ball(R * 0.13, gold2, [0, R * 1.36, 0.02], { p: sh });
        /* cushion */
        var cm = P.paint(512, 128, function (c, w, h) { c.fillStyle = fancy ? '#1f4d6b' : '#6b2436'; c.fillRect(0, 0, w, h); scroll(c, 0, h * 0.55, w, 46, '#e7c160', '#f0dca0'); }, { roughness: 0.95, clearcoat: 0 });
        K.lathe(P.prof([[0.01, -R * 1.22], [R * 0.95, -R * 1.2], [R * 1.12, -R * 1.02], [R * 0.98, -R * 0.82], [R * 0.5, -R * 0.8], [0.01, -R * 0.86]], 30), cm, null, { p: g });
        var v = K.vib(b, { axis: 'x', amp: R * 0.03, damp: 9, speed: 1.7 });
        return { g: g, b: b, v: v, R: R, pos: pos };
      }
      /* low altar table for the big one */
      var lac = W.lacquer('#6d1711');
      K.box(2.7, 0.1, 1.5, lac, [0, 0.62, -0.35]);
      K.box(2.5, 0.12, 1.3, P.paint(512, 64, function (g, w, h) { g.fillStyle = '#6d1711'; g.fillRect(0, 0, w, h); meander(g, 0, 16, w, 32, '#e2ad43'); }), [0, 0.51, -0.35], { r: 0 });
      [-1, 1].forEach(function (s) { [-1, 1].forEach(function (z) { K.tube([[s * 1.2, 0.5, -0.35 + z * 0.6], [s * 1.28, 0.3, -0.35 + z * 0.64], [s * 1.17, 0.1, -0.35 + z * 0.58], [s * 1.28, 0.03, -0.35 + z * 0.66]], 0.06, lac, {}); }); });
      var F = {}, r0 = 0.8;
      F.a = fish(r0, [0, 0.66 + r0 * 1.22, -0.35], 'a', true);
      [['b', 0.33, -1.2], ['c', 0.28, -0.42], ['d', 0.24, 0.32], ['e', 0.2, 0.98]].forEach(function (x) { F[x[0]] = fish(x[1], [x[2], x[1] * 1.22, 1.15 + (Math.abs(x[2]) > 1 ? 0 : 0.12)], x[0], false); });
      var tipOf = function (f) { return [f.pos[0] + f.R * 0.36, f.pos[1] + f.R * 0.82, f.pos[2] + f.R * 0.42]; };
      var bt = P.stick({ tip: tipOf(F.a), dir: [0.85, 0.42, 0.62], n: [0, 1, 0.3], len: 1.2, r: 0.032, head: 0.1, headMat: W.rosewood(), hs: [1.35, 1, 1], mat: W.teak(), lift: 0.5 });
      K.onHit(function (pad) { var f = F[pad.k] || F.a; bt.moveTo(tipOf(f)); bt.strike(); f.v.hit(1); });
      K.on(function () { for (var k in F) F[k].b.scale.setScalar(H.clamp(S.adj, 0.8, 1.12)); });
      var c = F.a.pos;
      K.air([[-0.55, c[1], c[2]], [0.55, c[1], c[2]]], 0.66, { waves: 1, n: 520, size: 0.14 });
      var snd = {}; for (var k in F) (function (k) { var f = F[k]; snd[k] = K.waves([f.pos[0], f.pos[1] - f.R * 0.05, f.pos[2] + f.R * 1.02], { n: 3, r0: f.R * 0.25, r1: f.R * 0.9 + 0.35, move: [0, 0, 0.8], color: '#e8740c', speed: 1.2, when: function (S) { return S.amp > 0.03 && (S.padKey || 'a') === k; } }); })(k);
      K.label('长口|Slit', [0.1, c[1] - 0.12, c[2] + 0.82]);
      K.label('鱼尾提手|Tail handle', [0, c[1] + 1.15, c[2]], { to: 1 });
      K.label('空洞里的空气|Air in the hollow', [-0.3, c[1] + 0.2, c[2]], { xray: true });
      K.label('小的音高|Small = high', [0.98, 0.62, 1.27], { from: 4 });
    }
  });

  /* ================= BIANZHONG ================= */
  var BELL = { type: 'modal', p: [[1, 1, 2.6], [2.3, 0.4, 1.3], [3.1, 0.3, 0.9], [4.7, 0.18, 0.5], [6.4, 0.08, 0.3]], strike: [0.18, 1800, 0.008, 1], level: 0.2 };
  /* one bell: almond (leaf) shaped cross-section, arched lower rim, raised knobs. h height, a half width */
  function bellGeo(h, a) {
    var NU = 40, NV = 16, pos = [], uv = [], idx = [];
    for (var side = 0; side < 2; side++) for (var i = 0; i <= NU; i++) for (var j = 0; j <= NV; j++) {
      var u = i / NU * 2 - 1, v = j / NV, sg = side ? -1 : 1, s = 0.76 + 0.24 * (1 - v);
      var y0 = h * 0.17 * (1 - u * u); /* rim arches up in the middle */
      pos.push(u * sg * a * s, -h + y0 + v * (h - y0), sg * a * 0.72 * s * Math.pow(1 - Math.pow(Math.abs(u), 2.2), 0.8));
      uv.push((u + 1) / 2, v);
    }
    var row = NV + 1, n = (NU + 1) * row;
    for (var q = 0; q < 2; q++) for (i = 0; i < NU; i++) for (j = 0; j < NV; j++) { var k = q * n + i * row + j; idx.push(k, k + row, k + 1, k + row, k + row + 1, k + 1); }
    var g = new T.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    return g;
  }
  var BZ = [['C4', 60], ['D4', 62], ['E4', 64], ['F4', 65], ['G4', 67], ['A4', 69], ['B4', 71], ['C5', 72], ['D5', 74], ['E5', 76], ['F5', 77], ['G5', 79]];
  H.item({
    id: 'bianzhong', fam: 'perc', region: 'cn', e: '🔔', n: '编钟|Bianzhong (chime bells)',
    what: '一套大小不同的青铜钟，按音高排好挂在木架上，用木槌敲。古代只有国君和贵族才用得起。|A set of bronze bells of different sizes hung in order on a wooden frame and struck with mallets. In ancient times only rulers and nobles could own one.',
    how: '敲钟时，青铜钟壁一会儿变扁一会儿变圆地弯曲振动。中国编钟的横截面不是圆的，而是像两片瓦合起来的“杏仁形”，所以敲正面和敲侧面会弯出两种不同的形状，一口钟能发出两个音！扁的形状也让余音较短，适合演奏旋律。|When struck, the bronze wall flexes in and out. These bells are not round but almond-shaped, like two roof tiles put together, so the front and the side make the wall bend in two different patterns: one bell gives two notes! The flat shape also shortens the ring, which suits melodies.',
    nums: [['曾侯乙编钟|Marquis Yi\'s set', '64 口编钟，另有 1 口镈钟|64 chime bells plus 1 bo bell'], ['这里的音域|Range here', 'C4–G5'], ['每口钟|Each bell', '2 个音|2 notes'], ['材料|Material', '青铜（铜、锡、铅）|bronze (copper, tin, lead)']],
    when: '约三千年前；曾侯乙编钟约公元前433年|about 3,000 years ago; Marquis Yi\'s set about 433 BC', year: -1000, place: ['随州, 湖北, 中国|Suizhou, Hubei, China', 31.69, 113.38],
    hist: '西周时已经有成套的编钟。1978年，考古人员在湖北随州的曾侯乙墓里发现了整套编钟，两千四百多年后仍然能演奏，现在收藏在湖北省博物馆。|Sets of chime bells existed by the Western Zhou period. In 1978 archaeologists found the complete set of Marquis Yi of Zeng in Suizhou, Hubei. After more than 2,400 years it could still be played, and it is now in the Hubei Provincial Museum.',
    famous: ['古代宫廷雅乐|Ancient court ritual music', '《交响曲1997：天·地·人》（谭盾）|Symphony 1997: Heaven Earth Mankind (Tan Dun)', '仿古编钟演奏《梅花三弄》等古曲|Old tunes such as Three Variations on the Plum Blossom, on replica bells'],
    facts: ['钟身上一个个凸起的“枚”叫钟枚，能帮助余音更快消失。|The raised knobs on the bell help the ringing die away faster.', '曾侯乙编钟上刻着文字，写明每口钟该发什么音。|Marquis Yi\'s bells carry inscriptions telling which notes each should sound.'],
    care: '青铜怕潮湿和手汗，会生锈。只用木槌轻敲，不要用金属敲。古钟由博物馆保管，演奏多用复制品。|Bronze corrodes with damp and sweat. Strike it only with wood, never metal. Ancient bells stay in museums; concerts mostly use replicas.',
    quiz: [
      ['一口中国编钟能发出几个音？|How many notes can one Chinese chime bell give?', ['没有|None', '两个|Two', '十个|Ten'], 1, '敲正面和侧面，音不同。|The front and the side give different notes.'],
      ['编钟的横截面像什么？|What shape is the bell seen from below?', ['杏仁|An almond', '圆圈|A circle', '三角形|A triangle'], 0, '像两片瓦合起来，才能一钟双音。|Like two tiles joined; that is what makes two notes possible.'],
      ['小钟和大钟比，声音怎样？|How does a small bell compare with a big one?', ['更低|Lower', '一样|The same', '更高|Higher'], 2, '小钟更硬更轻，振动更快。|A small bell is stiffer and lighter, so it vibrates faster.']
    ],
    wiki: ['Bianzhong', '编钟'], media: 'bianzhong bells',
    base: 67, voice: BELL,
    pads: BZ.map(function (b) { return { k: b[0], n: b[0], m: b[1] }; }).concat([{ k: 'side', n: '大钟敲侧面（E♭4）|Big bell, side (E♭4)', m: 63 }]),
    adj: { kind: 'size', n: '钟的大小|Bell size' },
    tune: { n: '《茉莉花》（民歌）|Jasmine Flower (folk song)', bpm: 80, seq: 'E4 E4:.5 G4:.5 A4:.5 C5:.5 C5:.5 A4:.5 G4 G4:.5 A4:.5 G4:2 E4 E4:.5 G4:.5 A4:.5 C5:.5 C5:.5 A4:.5 G4 G4:.5 A4:.5 G4:2 G4 G4 G4 E4:.5 G4:.5 A4 A4 G4:2 E4 D4:.5 E4:.5 G4 E4:.5 D4:.5 C4 C4:.5 D4:.5 C4:2' },
    chain: ['木槌敲钟|Mallet strikes', '钟壁弯曲|Wall flexes', '一钟双音|Two notes', '钟口传出|Sound from the mouth', '大小与音高|Size and pitch'],
    view: { cam: [1.7, 2.35, 7.4], at: [0, 1.98, 0] },
    steps: [
      { c: '用丁字形木槌敲钟口上方的位置。敲哪一口，哪一口就响。|A T-shaped wooden mallet strikes just above the rim. Each bell has its own notes.', chain: 0 },
      { c: '青铜钟壁轻轻弯曲，一会儿扁一会儿圆，每秒几百次。|The bronze wall flexes, flatter then rounder, hundreds of times a second.', chain: 1, cam: [0.6, 1.2, 4.0], at: [-0.75, 1.05, 0] },
      { c: '从下面看，钟口像一颗杏仁。蓝点处敲出正面音，橙点处敲出侧面音：一口钟，两个音！|From below, the mouth is almond-shaped. Striking the blue spot gives the front note, the orange spot the side note: one bell, two notes!', chain: 2, xray: true, cam: [-0.35, 0.1, 2.7], at: [-0.72, 1.1, 0] },
      { c: '钟壁推动空气，声音从钟身和下面的钟口传出去。|The wall pushes the air; sound leaves from the body and the open mouth below.', chain: 3 },
      { c: '小钟音高，大钟音低。试试最后一个按钮：敲最大那口钟的侧面。|Small bells are high, big bells low. Try the last button: the side of the biggest bell.', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat;
      K.stage({ paint: '#d9cfc0', floor: '#7a5138', kind: 'rug', rug: '#5b2a25', trim: '#d9b26a' });
      var br = W.bronze({ roughness: 0.42 });
      var skin = P.paint(256, 256, function (g, w, h) {
        g.fillStyle = '#a9823f'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 420; i++) { g.fillStyle = i % 3 ? 'rgba(66,112,88,.13)' : 'rgba(235,190,110,.14)'; g.beginPath(); g.arc(rnd(i) * w, rnd(i + 5) * h, 3 + rnd(i + 2) * 12, 0, 7); g.fill(); }
        g.strokeStyle = 'rgba(48,30,8,.75)'; g.lineWidth = 3; g.strokeRect(12, 14, 92, 128); g.strokeRect(152, 14, 92, 128); [56, 100].forEach(function (y) { g.beginPath(); g.moveTo(12, y); g.lineTo(104, y); g.moveTo(152, y); g.lineTo(244, y); g.stroke(); });
        g.lineWidth = 2; for (i = 0; i < 5; i++) { g.beginPath(); g.moveTo(118, 24 + i * 24); g.lineTo(138, 24 + i * 24); g.stroke(); }
        cloud(g, 128, 188, 30, 'rgba(48,30,8,.75)'); cloud(g, 60, 186, 20, 'rgba(48,30,8,.7)'); cloud(g, 196, 186, 20, 'rgba(48,30,8,.7)');
      }, { metalness: 0.8, roughness: 0.38, clearcoat: 0 });
      /* frame: lacquered beams with painted pattern and bronze sleeves, standing on bronze posts */
      var beam = P.paint(1024, 64, function (g, w, h) { g.fillStyle = '#2a1512'; g.fillRect(0, 0, w, h); for (var x = 0; x < 16; x++) cloud(g, 32 + x * 64, 28, 17, x % 2 ? '#c8432f' : '#d9a441'); g.fillStyle = '#c8432f'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5); }, {});
      [[3.55, 1.86], [1.85, 1.86]].forEach(function (b) {
        K.box(b[1] * 2, 0.22, 0.2, beam, [0, b[0], 0], { r: 0 });
        [-1, 1].forEach(function (s) { K.box(0.26, 0.27, 0.26, br, [s * (b[1] + 0.05), b[0], 0]); K.torus(0.07, 0.022, br, [s * (b[1] + 0.2), b[0], 0], {}); });
      });
      [-1, 1].forEach(function (s) {
        var x = s * 1.8;
        K.lathe(P.prof([[0.01, 0], [0.3, 0.0], [0.31, 0.08], [0.22, 0.2], [0.09, 0.27]], 20), br, [x, 0, 0]);
        /* bronze guardian figure carrying the beam */
        K.lathe(P.prof([[0.17, 0.2], [0.19, 0.3], [0.13, 0.62], [0.1, 0.85], [0.155, 1.05], [0.14, 1.27], [0.055, 1.36], [0.05, 1.4]], 30), P.paint(256, 256, function (g, w, h) { g.fillStyle = '#7b1f18'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9a441'; g.fillRect(0, h * 0.42, w, 12); for (var i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#2a1512' : '#8f2a1f'; g.fillRect(i * 32, h * 0.46, 32, h); } }), [x, 0, 0]);
        K.ball(0.115, br, [x, 1.48, 0], { s: [0.9, 1.12, 0.95] }); K.cyl(0.1, 0.115, 0.07, K.m.black(), [x, 1.6, 0]);
        [-1, 1].forEach(function (d) { K.tube([[x + d * 0.13, 1.24, 0], [x + d * 0.27, 1.36, 0.04], [x + d * 0.24, 1.58, 0.04], [x + d * 0.14, 1.75, 0.03]], 0.042, br, {}); });
        K.cyl(0.06, 0.07, 1.6, W.lacquer('#2a1512'), [x, 2.7, 0]); K.torus(0.08, 0.025, br, [x, 2.05, 0], { rx: PI / 2 }); K.torus(0.08, 0.025, br, [x, 3.36, 0], { rx: PI / 2 });
      });
      var B = {};
      function bell(i, x, top, h) {
        var a = h * 0.36, g = K.group([x, top, 0]), b = K.group(null, { p: g }), key = BZ[i][0], xray = i < 5;
        var m = K.mesh(bellGeo(h, a), skin, null, { p: b, shell: i === 1 });
        K.play(m, key);
        var pl = new T.Shape(); for (var k = 0; k <= 40; k++) { var u = k / 20 - 1, sg = 1; if (u > 1) { u = 2 - u; sg = -1; } var px = u * a * 0.76, py = sg * a * 0.72 * 0.76 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.2)), 0.8); if (k) pl.lineTo(px, py); else pl.moveTo(px, py); }
        K.mesh(new T.ShapeGeometry(pl), br, null, { p: b, rx: -PI / 2 });
        /* knobs: 3 rows of 3 on each half of the front and back */
        var l = []; [1, -1].forEach(function (z) { [-1, 1].forEach(function (s) { for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
          var u = s * (0.24 + c * 0.2), v = 0.86 - r * 0.15, sc = 0.76 + 0.24 * (1 - v), zz = a * 0.72 * sc * Math.pow(1 - Math.pow(Math.abs(u), 2.2), 0.8);
          l.push(new T.Matrix4().compose(new T.Vector3(u * a * sc, -h * (1 - v), z * (zz + h * 0.02)), new T.Quaternion(), new T.Vector3(1, 1, 1.5))); } }); });
        P.bake(new T.SphereGeometry(h * 0.032, 8, 6), l, br, { p: b });
        /* loop on top and hanging cord */
        K.tube([[-h * 0.09, 0, 0], [-h * 0.1, h * 0.13, 0], [0, h * 0.19, 0], [h * 0.1, h * 0.13, 0], [h * 0.09, 0, 0]], h * 0.032, br, { p: b });
        K.torus(h * 0.075, 0.014, W.silk('#b5302a'), [0, h * 0.19 + h * 0.05, 0], { p: g, ry: PI / 2 });
        var base = m.geometry.attributes.position.array.slice();
        B[key] = { g: g, b: b, m: m, base: base, a: 0, h: h, w: a, x: x, top: top, sw: K.vib(b, { rot: true, axis: 'x', amp: 0.07, damp: 1.1, speed: 0.13 }) };
      }
      var x = -1.3, hs = [0.98, 0.9, 0.82, 0.76, 0.7];
      hs.forEach(function (h, i) { bell(i, x + h * 0.36 - 0.36, 1.62 - 0.0, h); x += h * 0.72 + 0.045; });
      x = -1.32; [0.66, 0.62, 0.585, 0.55, 0.52, 0.49, 0.46].forEach(function (h, i) { bell(5 + i, x, 3.34, h); x += h * 0.66 + 0.055; });
      var active = 'G4', sideHit = false;
      var ml = P.stick({ tip: [0, 1, 0], dir: [0.55, -0.35, 0.8], n: [0, 0, 1], len: 1.15, r: 0.03, mat: W.rosewood(), lift: 0.45, build: function (g, y) { K.cyl(0.055, 0.055, 0.34, W.rosewood(), [0.02, y, 0], { p: g, rx: PI / 2 }); } });
      K.onHit(function (pad) {
        sideHit = pad.k === 'side'; active = sideHit ? 'C4' : pad.k; var b = B[active] || B.G4, px = sideHit ? 0.62 : 0;
        ml.moveTo([b.x + px * b.w, b.top - b.h * 0.72, b.w * 0.72 * (sideHit ? 0.75 : 1) + 0.02]); ml.strike(); b.a = 1; b.sw.hit(1);
      });
      K.on(function () {
        for (var k in B) { var b = B[k]; b.b.scale.setScalar(H.clamp(S.adj, 0.8, 1.06)); b.a *= Math.exp(-S.dt * 1.3); if (b.a < 0.01) b.a = 0;
          var q = b.m.geometry.attributes.position; if (b.a || b.mv) { var am = b.a * 0.07 * b.h * (S.slow ? 1.7 : 1) * Math.sin(S.vib); for (var i = 0; i < q.count; i++) { var x = b.base[i * 3], y = b.base[i * 3 + 1], z = b.base[i * 3 + 2], w = -y / b.h, u = x / b.w; if (sideHit && k === 'C4') { q.array[i * 3 + 2] = z + am * w * w * Math.sin(u * PI) * (z < 0 ? -1 : 1); } else { q.array[i * 3] = x * (1 + am * 1.4 * w * w); q.array[i * 3 + 2] = z * (1 - am * 2.6 * w * w); } } q.needsUpdate = true; b.mv = !!b.a; } }
      });
      /* where to strike (X-ray) */
      var d = B.D4, xs = K.onlyXray(K.group([d.x, d.top, 0]));
      K.ball(0.05, K.m.glow('#1c8fe0', 1), [0, -d.h * 0.72, d.w * 0.7], { p: xs }); K.ball(0.05, K.m.glow('#ff8a1f', 1), [d.w * 0.6, -d.h * 0.74, d.w * 0.52], { p: xs });
      K.air([[d.x, d.top - 0.1, 0], [d.x, d.top - d.h, 0]], d.w * 0.7, { waves: 1, n: 200, size: 0.09 });
      var rings = K.waves([0, 0, 0], { n: 3, axis: 'y', r0: 0.12, r1: 0.7, move: [0, -0.45, 0], color: '#e8740c', when: function (S) { return S.amp > 0.03; } });
      K.on(function () { var b = B[active]; rings.forEach(function (r) { r.position.x += b.x; r.position.y += b.top - b.h * 0.95; }); });
      K.label('正面音|Front note', [d.x - 0.05, d.top - d.h * 0.72, d.w], { xray: true });
      K.label('侧面音|Side note', [d.x + 0.35, d.top - d.h * 0.62, d.w * 0.6], { xray: true });
      K.label('钟枚|Knobs', [B.C4.x - 0.15, 1.42, 0.3], { to: 1 });
      K.label('木槌|Mallet', ml.g, { to: 0 });
      K.label('铜人托梁|Figure holding the beam', [1.8, 1.2, 0.1], { from: 3 });
    }
  });

  /* ================= GAMELAN: shared Javanese carved red-and-gold wood ================= */
  function jawa(P, base) {
    return P.paint(1024, 256, function (g, w, h) {
      g.fillStyle = base || '#7c1a14'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#3b0f0b'; g.fillRect(0, 34, w, h - 68);
      scroll(g, 0, h / 2, w, 128, '#dca63c', '#f0cc74');
      g.fillStyle = '#dca63c'; g.fillRect(0, 26, w, 7); g.fillRect(0, h - 33, w, 7); g.fillRect(0, 6, w, 4); g.fillRect(0, h - 10, w, 4);
      for (var i = 0; i < 64; i++) { g.beginPath(); g.arc(8 + i * 16, 18, 4, 0, 7); g.arc(8 + i * 16, h - 18, 4, 0, 7); g.fill(); }
    });
  }
  /* pelog, written as (fractional) MIDI numbers: every gamelan is tuned a little differently */
  var PEL = [['1', 62], ['2', 63.25], ['3', 64.75], ['4', 67.4], ['5', 68.7], ['6', 69.9], ['7', 71.6]];
  H.item({
    id: 'saron', fam: 'perc', region: 'sea', e: '🟫', n: '萨隆（甘美兰铜片琴）|Saron (gamelan metallophone)',
    what: '印尼甘美兰乐队里的铜片琴：六七块厚铜片架在一个雕花木槽上，用木槌敲。它通常奏出乐曲的骨干旋律。|A metal-bar instrument of the Indonesian gamelan: six or seven thick bronze bars over a carved wooden trough, struck with a wooden mallet. It usually plays the core melody.',
    how: '木槌敲在铜片上，铜片像跳板一样上下弯曲。铜片只在两端的软垫上轻轻放着，用钉子定位，所以能自由振动。下面的木槽是空的，槽里的空气跟着振动，把声音放大。敲下一个音时，左手要捏住前一块，不然声音会混在一起。|The mallet makes the bar bend up and down like a diving board. The bar only rests on soft pads, held in place by pins, so it can move freely. The hollow trough below lets the air vibrate too and makes the sound louder. While striking the next bar, the left hand pinches the last one so the notes do not blur.',
    nums: [['铜片|Bars', '6–7 块（有的更多）|6–7 (some have more)'], ['音域|Range', '约一个八度|about one octave'], ['音阶|Scales', '斯连德罗（5 音）或佩洛格（7 音）|slendro (5 notes) or pelog (7 notes)'], ['大小|Sizes', '3 种，各差一个八度|3, an octave apart']],
    when: '约一千多年前|over 1,000 years ago', year: 850, place: ['梭罗, 爪哇, 印尼|Surakarta, Java, Indonesia', -7.57, 110.83],
    hist: '爪哇岛九世纪婆罗浮屠一带的石刻上，已能看到类似的敲击乐器。后来爪哇的宫廷发展出整套甘美兰，萨隆是其中的主力。2021年，甘美兰列入联合国教科文组织非物质文化遗产名录。|Stone reliefs from about the 9th century in Java already show similar struck instruments. Javanese courts later developed the full gamelan with the saron at its core. UNESCO listed gamelan as intangible heritage in 2021.',
    famous: ['《Lancaran Ricik-Ricik》（传统）|Lancaran Ricik-Ricik (traditional)', '《Ladrang Wilujeng》（传统）|Ladrang Wilujeng (traditional)', '《Ketawang Puspawarna》（传统宫廷曲）|Ketawang Puspawarna (court piece)'],
    facts: ['每套甘美兰的音都调得不太一样，所以不同乐队的乐器不能混着用。|Every gamelan is tuned a little differently, so instruments from two sets cannot be mixed.', '按爪哇的习惯，不能从乐器上面跨过去，这是对乐器的尊重。|In Java one never steps over the instruments: it shows respect.'],
    care: '用软布擦铜片，保持干燥。只用配套的木槌，垫子和绳子旧了就换。|Wipe the bars with a soft cloth and keep them dry. Use only the proper wooden mallet and replace worn pads.',
    quiz: [
      ['演奏时左手做什么？|What does the left hand do?', ['捏住刚敲过的铜片|Pinches the bar just played', '打拍子|Claps', '拿第二个槌|Holds a second mallet'], 0, '停住前一个音，旋律才清楚。|Stopping the last note keeps the melody clear.'],
      ['木槽有什么用？|What is the trough for?', ['放零食|Storing snacks', '保暖|Keeping warm', '让空气共鸣，声音更响|Its air resonates and makes it louder'], 2, '空的木槽就是共鸣箱。|The hollow trough is the resonator.'],
      ['萨隆在甘美兰里常奏什么？|What does the saron usually play?', ['鸟叫声|Bird calls', '骨干旋律|The core melody', '什么也不奏|Nothing'], 1, '其他乐器围绕它加花。|Other instruments decorate around it.']
    ],
    wiki: ['Saron (instrument)', '甘美兰'], media: 'saron gamelan', rec: 'File:Saron SBPL4 (Casa da Musica\'s Javanese gamelan).ogg',
    base: 67.4,
    voice: { type: 'modal', p: [[1, 1, 2.8], [2.72, 0.42, 1.2], [5.3, 0.24, 0.6], [8.6, 0.12, 0.3]], strike: [0.35, 1700, 0.006, 1], level: 0.2, mix: [{ ratio: 1.006, g: 0.22, v: { type: 'modal', p: [[1, 1, 2.6]], level: 0.2 } }] },
    pads: PEL.map(function (p) { return { k: 'n' + p[0], n: p[0], m: p[1] }; }),
    adj: { kind: 'bar', n: '铜片长度|Bar length' },
    tune: { n: '原创小段（佩洛格音阶）|Short original phrase (pelog scale)', bpm: 84, seq: 'n5 n6 n5 n3 n2 n3 n2 n1 n2 n3 n5 n6 n5 n4 n5:2 n7 n6 n5 n6 n5 n3 n2 n1 n3 n2 n1:2' },
    chain: ['木槌敲打|Mallet strikes', '铜片弯曲|Bar bends', '木槽共鸣|Trough resonates', '声音传出|Sound', '左手止音|Left hand damps'],
    view: { cam: [1.9, 3.7, 5.0], at: [0, 0.75, 0.1] },
    steps: [
      { c: '右手用木槌斜斜地敲铜片中间。|The right hand strikes the middle of a bar with a wooden mallet held at a slant.', chain: 0 },
      { c: '铜片像跳板一样上下弯。两端垫着软垫，几乎不影响它振动。|The bar bends like a diving board. Soft pads near its ends let it swing freely.', chain: 1, cam: [1.2, 2.3, 3.4], at: [0, 1.0, 0.1] },
      { c: '铜片下面是挖空的木槽，里面的空气一起振动，声音变响变圆。|Below the bars is a hollow trough. The air in it vibrates too and makes the sound fuller.', chain: 2, xray: true, cam: [1.5, 2.6, 4.3], at: [0, 0.75, 0] },
      { c: '声音从铜片和槽口往上传出去。|The sound rises from the bars and the open trough.', chain: 3 },
      { c: '短的铜片音高，长的铜片音低。敲下一个音时，左手捏住前一块。|Short bars are high, long bars are low. As the next note sounds, the left hand stops the one before.', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat, gold = W.gold({ roughness: 0.35 });
      K.stage({ paint: '#e8dcc5', floor: '#8b5a3a', kind: 'rug', rug: '#4a2a4e', trim: '#d9ab58' });
      var all = K.group([0, 0, 0]); all.rotation.y = 0.32;
      var red = W.lacquer('#7c1a14'), carve = jawa(P);
      /* the trough (rancakan): boat shape with scrolled ends; side walls + ends, open on top */
      var side = K.smooth([[-1.5, 0.16], [0, 0.12], [1.5, 0.16], [1.72, 0.4], [1.66, 0.86], [1.86, 1.12], [1.8, 1.3], [1.6, 1.24], [1.42, 0.93], [0, 0.86], [-1.42, 0.93], [-1.6, 1.24], [-1.8, 1.3], [-1.86, 1.12], [-1.66, 0.86], [-1.72, 0.4]], 160);
      [0.46, -0.46].forEach(function (z) {
        K.body(side, 0.1, red, red, [0, 0, z], { p: all, shell: z > 0, bevel: 0.02 });
        var pn = K.mesh(new T.PlaneGeometry(2.7, 0.56), carve, [0, 0.5, z + (z > 0 ? 0.056 : -0.056)], { p: all, shell: z > 0, cast: false }); if (z < 0) pn.rotation.y = PI;
      });
      [-1, 1].forEach(function (s) {
        K.box(0.14, 0.86, 0.84, red, [s * 1.5, 0.52, 0], { p: all });
        K.tube([[s * 1.63, 0.85, 0], [s * 1.8, 1.05, 0], [s * 1.78, 1.27, 0], [s * 1.6, 1.24, 0]], 0.05, gold, { p: all });
        K.cyl(0.075, 0.075, 1.04, gold, [s * 1.72, 1.17, 0], { p: all, rx: PI / 2 });
        [-1, 1].forEach(function (z) { K.box(0.34, 0.14, 0.2, red, [s * 1.3, 0.07, z * 0.4], { p: all }); K.box(0.3, 0.05, 0.22, gold, [s * 1.3, 0.13, z * 0.4], { p: all }); });
      });
      K.box(2.95, 0.08, 0.84, red, [0, 0.16, 0], { p: all });
      /* bronze bars: gently rounded on top, on pins with rattan / felt pads */
      var bz = gongSkin(P, [[0, 0.06, '#8a5d26'], [0.94, 1, '#8a5d26']], '#d2a14c'), bars = {};
      var x = -1.2; PEL.forEach(function (p, i) {
        var w = 0.355 - i * 0.012, len = 1.24 - i * 0.05, g = K.group([x + (w - 0.355) / 2, 0.98, 0], { p: all }), b = K.group(null, { p: g });
        var pts = []; for (var k = 0; k <= 14; k++) { var u = k / 14 * 2 - 1; pts.push([u * w / 2 * -1, 0.05 + 0.055 * Math.sqrt(1 - u * u * 0.92)]); } pts.push([-w / 2 * 1, 0], [w / 2, 0]);
        var mesh = K.extrude(pts, len, bz, null, { p: b, bevel: 0.012 }), uv = mesh.geometry.attributes.uv, ps = mesh.geometry.attributes.position; for (k = 0; k < uv.count; k++) uv.setXY(k, ps.getX(k) * 1.3 + i * 0.31, 0.5 + ps.getZ(k) * 0.7);
        K.play(mesh, 'n' + p[0]);
        [-1, 1].forEach(function (z) { K.cyl(0.016, 0.016, 0.3, W.steelString(), [0, 0.03, z * len * 0.4], { p: g }); K.ball(0.024, gold, [0, 0.18, z * len * 0.4], { p: g }); K.box(w * 0.8, 0.05, 0.09, W.felt('#b7a07a'), [0, -0.03, z * len * 0.4], { p: g }); });
        bars['n' + p[0]] = { g: g, m: mesh, b: b, base: ps.array.slice(), len: len, a: 0, x: g.position.x }; x += 0.4;
      });
      /* mallet with a horn / wood hammer head */
      var ml = P.stick({ p: all, tip: [0, 1.12, 0.05], dir: [0.45, 0.5, 0.95], len: 1.0, r: 0.032, mat: W.teak(), lift: 0.5, build: function (g, y) { var h = K.cyl(0.085, 0.07, 0.36, W.rosewood(), [0.02, y + 0.07, 0], { p: g, rz: 0.5 }); K.torus(0.08, 0.014, gold, [-0.035, y + 0.17, 0], { p: g, rx: PI / 2, ry: 0.5 }); } });
      var lh = K.group([-0.8, 1.13, 0.62], { p: all }), hh = K.hand([0, 0, 0], { pose: 'pinch', p: lh, s: 0.9, left: true }); lh.rotation.set(0, -PI / 2 - 0.35, 0.3);
      var cur = 'n4', prev = 'n3', goal = -0.4;
      K.onHit(function (pad) {
        if (pad.k !== cur) { prev = cur; cur = pad.k; bars[prev].a *= 0.05; }
        ml.moveTo([bars[cur].x, 1.09, 0.08]); ml.strike(); bars[cur].a = 1; goal = bars[prev].x;
      });
      K.on(function () {
        lh.position.x += (goal - lh.position.x) * (S.force ? 1 : Math.min(1, S.dt * 14)); lh.position.z = 0.62;
        for (var k in bars) { var b = bars[k]; b.b.scale.z = H.clamp(S.adj, 0.85, 1.2); b.a *= Math.exp(-S.dt * 1.4); if (b.a < 0.01) b.a = 0;
          if (b.a || b.mv) { var q = b.m.geometry.attributes.position, am = b.a * 0.045 * (S.slow ? 1.6 : 1) * Math.sin(S.vib); for (var i = 0; i < q.count; i++) { var z = b.base[i * 3 + 2] / b.len * 2; q.array[i * 3 + 1] = b.base[i * 3 + 1] + am * (Math.cos(z * PI * 0.62) - 0.3); } q.needsUpdate = true; b.mv = !!b.a; } }
      });
      K.air([[-1.35, 0.55, 0], [1.35, 0.55, 0]], 0.4, { p: all, waves: 3, n: 460, size: 0.13 });
      var rings = K.waves([0, 1.15, 0], { p: all, n: 4, axis: 'y', r0: 0.15, r1: 1.2, move: [0, 1.0, 0], color: '#e8740c', when: function (S) { return S.amp > 0.03; } });
      K.on(function () { rings.forEach(function (r) { r.position.x += bars[cur].x; }); });
      P.tag('铜片|Bronze bars', all, [0.8, 1.12, -0.4], { from: 1 });
      P.tag('木槌|Mallet', all, [0.25, 1.4, 0.3], { to: 0 });
      P.tag('定位钉|Pin', all, [-1.2, 1.2, 0.45], { from: 1, to: 2 });
      P.tag('空心木槽|Hollow trough', all, [0.3, 0.45, 0.5]);
      P.tag('左手止音|Damping hand', lh, [0.2, 0.2, 0], { from: 4 });
    }
  });

  /* ================= BONANG ================= */
  var SLN = ['1', '2', '3', '5', '6'];
  var BPADS = SLN.map(function (n, i) { return { k: 'L' + n, n: '低 ' + n + '|Low ' + n, m: 60.6 + i * 2.4 }; }).concat(SLN.map(function (n, i) { return { k: 'H' + n, n: '高 ' + n + '|High ' + n, m: 72.6 + i * 2.4 }; }));
  H.item({
    id: 'bonang', fam: 'perc', region: 'sea', e: '🍲', n: '波南（锅锣排）|Bonang (gong-kettle set)',
    what: '两排像小铜锅的锣，口朝下放在绷紧的绳子上，锅顶有一个圆“肚脐”。用两根缠了线的长槌敲。|Two rows of small bronze gongs like upside-down pots, resting on stretched cords. Each has a round boss on top and is struck with two long, cord-wrapped sticks.',
    how: '槌子敲在凸起的圆脐上，锅面一上一下地振动，锅里的空气也一起响。绳子又软又有弹性，不会挡住振动，所以声音圆润清亮。圆脐又重又硬，让主要的一个音特别清楚，不像平锣那样嘈杂。|The stick hits the raised boss, the top of the kettle moves up and down and the air inside sounds with it. The soft cords do not block the shaking, so the tone is round and clear. The heavy boss makes one main note stand out, unlike the crashy sound of a flat gong.',
    nums: [['锣数|Kettles', '10–14 个|10–14'], ['排列|Layout', '2 排，差一个八度|2 rows, an octave apart'], ['音域|Range', '约两个八度|about 2 octaves'], ['槌|Sticks', '2 根，缠红线|2, wrapped in cord']],
    when: '约五百多年前已有|in use by about 500 years ago', year: 1400, place: ['日惹, 爪哇, 印尼|Yogyakarta, Java, Indonesia', -7.80, 110.36],
    hist: '成排的锅锣在东南亚各地都有，如菲律宾的库林当。爪哇的波南在宫廷甘美兰里带领其他乐器，常常抢先半拍奏出下一个旋律音，提醒大家。|Rows of kettle gongs are found all over Southeast Asia, such as the kulintang of the Philippines. In Javanese court gamelan the bonang leads: it often plays the next melody note early to guide the others.',
    famous: ['《Gendhing Bonang》（爪哇传统曲类）|Gendhing Bonang (a traditional Javanese type of piece)', '《Lancaran Ricik-Ricik》（传统）|Lancaran Ricik-Ricik (traditional)', '马来西亚的木雅朗和加美兰里也有类似的锅锣|Malay gamelan in Malaysia uses a similar set, the keromong'],
    facts: ['大小两套波南常常一快一慢，交错着奏同一段旋律。|Two bonang of different sizes often interlock, one playing twice as fast as the other.', '马来甘美兰里类似的乐器叫“克罗蒙”（keromong）。|In Malay gamelan the similar instrument is called keromong.'],
    care: '绳子松了要重新绷紧。用缠线的槌敲圆脐，不要敲锅边。保持干燥，防止铜变绿。|Re-tighten slack cords. Hit the boss with wrapped sticks, not the rim, and keep the bronze dry.',
    quiz: [
      ['槌子应该敲哪里？|Where should you strike?', ['木架|The frame', '绳子|The cords', '顶上的圆脐|The round boss on top'], 2, '敲圆脐，音最清楚。|The boss gives the clearest note.'],
      ['铜锅为什么放在绳子上？|Why do the kettles rest on cords?', ['让它们能自由振动|So they can vibrate freely', '方便洗|To wash them', '为了好看|Only for looks'], 0, '硬的桌面会把振动压住。|A hard table would stop the vibration.'],
      ['波南有几排？|How many rows does it have?', ['五排|Five', '两排|Two', '九排|Nine'], 1, '两排一般相差一个八度。|The rows are usually an octave apart.']
    ],
    wiki: ['Bonang', '甘美兰'], media: 'bonang gamelan', rec: ['File:Bonang BBPL5h (Casa da Musica\'s Javanese gamelan).ogg', 'File:Bonang BBPL7 (Casa da Musica\'s Javanese gamelan).ogg'],
    base: 72.6,
    voice: { type: 'modal', p: [[1, 1, 1.5], [1.52, 0.2, 0.7], [2.02, 0.32, 0.7], [2.9, 0.22, 0.5], [4.1, 0.12, 0.3]], strike: [0.22, 900, 0.01, 1], level: 0.21 },
    pads: BPADS, adj: { kind: 'size', n: '铜锅大小|Kettle size' },
    tune: { n: '原创小段（斯连德罗音阶）|Short original phrase (slendro scale)', bpm: 104, seq: 'L5:.5 L6:.5 L5:.5 L6:.5 H1:.5 L6:.5 H1:.5 L6:.5 H2:.5 H3:.5 H2:.5 H3:.5 H2:.5 H1:.5 L6 L5:.5 L3:.5 L5:.5 L3:.5 L2:.5 L3:.5 L2:.5 L1:.5 L2 L3 L5 L6 H1:2' },
    chain: ['缠线槌敲圆脐|Stick hits boss', '锅面振动|Top vibrates', '锅内空气|Air inside', '声音传出|Sound', '大小与音高|Size and pitch'],
    view: { cam: [1.5, 4.7, 4.9], at: [0, 0.7, 0.05] },
    steps: [
      { c: '两只手各拿一根缠了线的长槌，敲铜锅顶上的圆脐。|Each hand holds a long wrapped stick and taps the boss on top of a kettle.', chain: 0 },
      { c: '圆脐被压下去又弹起来，整个锅面跟着振动。|The boss is pushed down, springs back, and the whole top vibrates.', chain: 1, cam: [0.8, 2.7, 3.0], at: [0, 0.95, 0.1] },
      { c: '锅是空的，口朝下。里面的空气一起响；下面的绳子软软地托着它。|The kettle is hollow and open below. The air inside sounds too, and soft cords carry it.', chain: 2, xray: true, cam: [0.9, 2.5, 3.0], at: [0.1, 0.8, 0.2] },
      { c: '声音从锅面往上、也从锅口往下传出去。|Sound goes up from the top and down through the open mouth.', chain: 3 },
      { c: '一排低、一排高。大的锅音低，小的锅音高，点点看。|One row is low, one is high. Bigger kettles are lower, smaller ones higher. Tap them.', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat, gold = W.gold({ roughness: 0.35 });
      K.stage({ paint: '#e4dcc8', floor: '#8b5a3a', kind: 'rug', rug: '#214a45', trim: '#d9ab58' });
      var all = K.group(); all.rotation.y = 0.28;
      var red = W.lacquer('#7c1a14'), carve = jawa(P);
      var L = 3.5, D = 1.5, y0 = 0.55;
      [-1, 1].forEach(function (s) {
        K.box(L, 0.3, 0.09, red, [0, y0, s * D / 2], { p: all });
        var pn = K.mesh(new T.PlaneGeometry(L - 0.1, 0.27), carve, [0, y0, s * (D / 2 + 0.047)], { p: all, cast: false }); if (s < 0) pn.rotation.y = PI;
        K.box(0.1, 0.3, D, red, [s * L / 2, y0, 0], { p: all });
        /* scrolled end boards */
        K.body(K.smooth([[-0.85, 0], [0, -0.03], [0.85, 0], [0.92, 0.22], [0.72, 0.2], [0.45, 0.32], [0.2, 0.3], [0, 0.46], [-0.2, 0.3], [-0.45, 0.32], [-0.72, 0.2], [-0.92, 0.22]], 90), 0.08, gold, red, [s * (L / 2 + 0.03), y0 + 0.16, 0], { p: all, ry: PI / 2 });
        [-1, 1].forEach(function (z) { K.lathe(P.prof([[0.01, 0], [0.12, 0], [0.13, 0.07], [0.07, 0.15], [0.1, 0.27], [0.08, 0.42]], 24), red, [s * (L / 2 - 0.08), 0, z * (D / 2 - 0.05)], { p: all }); K.torus(0.085, 0.02, gold, [s * (L / 2 - 0.08), 0.15, z * (D / 2 - 0.05)], { p: all, rx: PI / 2 }); });
      });
      K.box(L, 0.24, 0.05, red, [0, y0 - 0.02, 0], { p: all });
      /* cords along and across */
      var cords = [], rows = [0.36, -0.36], cy = y0 + 0.12;
      rows.forEach(function (z) { [-0.17, 0.17].forEach(function (d) { cords.push([[-L / 2, cy, z + d], [L / 2, cy, z + d]]); }); });
      for (var i = 0; i <= 5; i++) [-0.06, 0.06].forEach(function (d) { cords.push([[-1.65 + i * 0.66 + d, cy, -D / 2], [-1.65 + i * 0.66 + d, cy, D / 2]]); });
      P.rods(cords, 0.018, W.felt('#c8352c'), { p: all });
      var bz = gongSkin(P, [[0, 0.1, '#8a5d26'], [0.42, 0.5, '#a67832'], [0.86, 1, '#f0cf82']], '#d6a650'), pots = {};
      BPADS.forEach(function (p, i) {
        var hi = i >= 5, c = i % 5, R = (hi ? 0.255 : 0.305) - c * 0.008, h = R * (hi ? 1.05 : 0.88);
        var g = K.group([-1.32 + c * 0.66, cy + 0.02, hi ? -0.36 : 0.36], { p: all }), b = K.group(null, { p: g });
        var m = K.lathe(P.prof([[R * 0.86, 0], [R * 0.93, h * 0.3], [R, h * 0.72], [R * 0.97, h * 0.83], [R * 0.8, h * 0.93], [R * 0.45, h * 1.0], [R * 0.34, h * 1.03], [R * 0.3, h * 1.18], [R * 0.2, h * 1.29], [0.001, h * 1.32]], 34), bz, null, { p: b, seg: 44, shell: !hi });
        K.play(m, p.k);
        if (!hi) K.onlyXray(K.mesh(new T.LatheGeometry(m.geometry.parameters.points, 30, PI / 2, PI), bz, null, { p: b })); /* cut open */
        pots[p.k] = { g: g, b: b, h: h, R: R, a: 0, v: K.vib(b, { amp: 0.03, damp: 2.2 }) };
        var arr = K.onlyXray(K.group(null, { p: g })); K.arrow([0, h * 0.35, 0], [0, -0.32, 0], '#1c8fe0', 0.018, { p: arr });
      });
      K.air([[-1.45, cy + 0.12, 0.36], [1.45, cy + 0.12, 0.36]], 0.2, { p: all, waves: 5, n: 400, size: 0.13 });
      var mk = function (left) { return P.stick({ p: all, tip: [left ? -0.66 : 0.66, 1.1, 0.36], dir: [left ? -0.35 : 0.35, 0.42, 1], len: 0.95, r: 0.035, mat: W.teak(), lift: 0.45, left: left, build: function (g, y) { K.cyl(0.062, 0.062, 0.42, W.felt('#d23a2e'), [0.17, y, 0], { p: g, rz: PI / 2 }); for (var j = 0; j < 7; j++) K.torus(0.062, 0.009, W.felt('#f0e2c0'), [0.0 + j * 0.06, y, 0], { p: g, ry: PI / 2, cast: false }); } }); };
      var sr = mk(false), sl = mk(true), cur = 'H1';
      K.onHit(function (pad) { var q = pots[pad.k]; if (!q) return; cur = pad.k; var p = q.g.position, st = p.x > 0.01 || (p.x > -0.01 && S.hits % 2) ? sr : sl; st.moveTo([p.x, p.y + q.h * 1.33 * S.adj, p.z]); st.strike(); q.v.hit(1); });
      K.on(function () { for (var k in pots) pots[k].b.scale.setScalar(H.clamp(S.adj, 0.8, 1.1)); });
      var rings = K.waves([0, 0, 0], { p: all, n: 4, axis: 'y', r0: 0.15, r1: 0.9, move: [0, 1.1, 0], color: '#e8740c', when: function (S) { return S.amp > 0.03; } });
      K.on(function () { var q = pots[cur]; rings.forEach(function (r) { r.position.x += q.g.position.x; r.position.y += q.g.position.y + q.h * 1.3; r.position.z += q.g.position.z; }); });
      P.tag('圆脐|Boss', all, [-1.32, cy + 0.42, 0.36]);
      P.tag('绷紧的绳子|Stretched cords', all, [0.99, cy, 0.7], { from: 1 });
      P.tag('低音排|Low row', all, [1.32, cy + 0.3, 0.45], { from: 4 }); P.tag('高音排|High row', all, [1.32, cy + 0.36, -0.36], { from: 4 });
      P.tag('雕花木架|Carved frame', all, [0, y0 - 0.1, D / 2 + 0.1], { to: 0 });
    }
  });

  /* ================= GONG AGENG ================= */
  var GA = [[1, 1, 7], [1.98, 0.62, 4.5], [2.72, 0.4, 3], [3.6, 0.24, 1.8], [4.9, 0.14, 1.1], [6.2, 0.08, 0.7]];
  H.item({
    id: 'gong-ageng', fam: 'perc', region: 'sea', e: '🌕', n: '大吊锣（甘美兰）|Gong Ageng (great gong)',
    what: '甘美兰里最大、最神圣的锣，吊在雕着龙的木架上。它在每一大段音乐的最后响一下，像一个巨大的句号。|The largest and most honoured gong of the gamelan, hung on a frame carved with dragons. It sounds once at the end of each long cycle, like a giant full stop.',
    how: '用又大又软的槌轻轻碰中间的圆脐，几公斤到几十公斤的青铜慢慢地前后振动，每秒只有四十到六十多次，低得几乎是用身体去感觉。锣的两种振动快慢差一点点，它们一会儿合、一会儿分，就听到“嗡—嗡—嗡”的波浪，爪哇人叫它 ombak（海浪）。|A big soft mallet touches the central boss and the heavy bronze swings slowly to and fro, only about 40 to 60 times a second: you almost feel it rather than hear it. Two of its vibrations differ very slightly in speed, so they drift in and out of step and the sound swells like waves. The Javanese call this ombak, "wave".',
    nums: [['直径|Diameter', '约 80–100 cm|about 80–100 cm'], ['音高|Pitch', '约 F1，44 Hz 左右|about F1, near 44 Hz'], ['余音|Ring', '十几秒以上|well over 10 seconds'], ['波浪|Waves (ombak)', '每秒约 2–3 次|about 2–3 a second']],
    when: '约一千年前的爪哇已有大锣|large gongs in Java about 1,000 years ago', year: 1000, place: ['日惹王宫, 印尼|Yogyakarta Palace, Indonesia', -7.81, 110.36],
    hist: '爪哇的铸锣匠用铜和锡铸成圆饼，再趁红热时一锤一锤打成大锣，要好几个人合作。大锣有自己的名字，人们会给它献花和香。很多人认为，英文的 gong 这个词就来自爪哇语或马来语。|Javanese gongsmiths cast a disc of copper and tin and hammer it out while red-hot, a job for a whole team. Great gongs may have their own names and are given flowers and incense. The English word "gong" is generally traced to Javanese or Malay.',
    famous: ['《Ketawang Puspawarna》（爪哇宫廷曲）|Ketawang Puspawarna (Javanese court piece)', '《Ladrang Wilujeng》（传统）|Ladrang Wilujeng (traditional)', '皮影戏（wayang kulit）配乐|Music for wayang kulit shadow theatre'],
    facts: ['《Puspawarna》的录音被送上旅行者号太空船，正飞在星星之间。|A recording of Puspawarna travels among the stars on the Voyager spacecraft.', '演奏者敲之前常先轻轻碰一下锣，把它“叫醒”。|Players often touch the gong very softly first to "wake" it.'],
    care: '只用软槌，敲圆脐。架子要稳，绳子要常检查，锣很重！不要跨过或坐在上面。|Use only the soft mallet and only on the boss. Check the cords often: it is very heavy! Never step over or sit on it.',
    quiz: [
      ['大吊锣什么时候响？|When does the great gong sound?', ['每一拍|On every beat', '一大段音乐的结尾|At the end of a long cycle', '从来不响|Never'], 1, '它像句号，告诉大家一圈结束了。|Like a full stop, it marks the end of the cycle.'],
      ['“ombak”（海浪）是什么？|What is the "ombak"?', ['声音一强一弱的波动|The sound swelling and fading like waves', '海边的风|Wind at the beach', '一种船|A kind of boat'], 0, '两个很接近的振动时合时分。|Two nearly equal vibrations drift in and out of step.'],
      ['为什么用又大又软的槌？|Why use a big soft mallet?', ['比较便宜|It is cheaper', '不会累|It is less tiring', '不激起尖锐的声音|It avoids harsh high sounds'], 2, '软槌碰得久，只推动慢慢的大振动。|A soft head stays in contact longer and wakes only the slow, deep motion.']
    ],
    wiki: ['Gong ageng', '甘美兰'], media: 'gong ageng gamelan',
    base: 29,
    voice: { type: 'modal', p: GA, attack: 0.018, strike: [0.12, 140, 0.03, 0], level: 0.3, len: 4, trem: [2.4, 0.3] },
    pads: [
      { k: 'gong', n: '大吊锣|Gong ageng', m: 29 },
      { k: 'suwuk', n: '中吊锣|Gong suwukan', m: 36, v: { type: 'modal', p: [[1, 1, 5], [1.98, 0.5, 3], [2.72, 0.3, 2], [3.6, 0.18, 1.2], [4.9, 0.1, 0.8]], attack: 0.012, strike: [0.14, 200, 0.025, 0], level: 0.27, len: 3.4, trem: [3.1, 0.22] } },
      { k: 'kempul', n: '小吊锣|Kempul', m: 53, v: { type: 'modal', p: [[1, 1, 3], [1.98, 0.32, 1.7], [2.72, 0.2, 1.1], [3.6, 0.1, 0.7]], attack: 0.006, strike: [0.15, 350, 0.018, 0], level: 0.24, len: 2.4, trem: [4, 0.12] } },
      { k: 'wake', n: '轻轻叫醒|Soft wake-up touch', m: 29, v: { type: 'modal', p: [[1, 1, 6], [1.98, 0.3, 3], [2.72, 0.1, 2]], attack: 0.06, level: 0.12, len: 3, trem: [2.4, 0.3] } }
    ],
    adj: { kind: 'size', n: '锣的大小|Gong size' },
    tune: { n: '节奏示范（一圈以大锣结束）|Rhythm demo (a cycle ending on the great gong)', bpm: 66, seq: 'gong:3 kempul:2 kempul:2 kempul:2 gong:3 kempul:2 kempul:2 suwuk:3 wake:2 gong:4' },
    chain: ['软槌碰圆脐|Soft mallet', '青铜慢慢振动|Bronze swings slowly', '像波浪的余音|Wave-like ring', '低音传出|Deep sound', '大小与音高|Size and pitch'],
    view: { cam: [1.5, 2.2, 7.4], at: [0, 1.95, 0] },
    steps: [
      { c: '用包着软布的大槌，轻轻碰大锣中间的圆脐。|A large padded mallet gently meets the boss in the centre of the great gong.', chain: 0 },
      { c: '厚厚的青铜慢慢地前后振动，每秒只有四十几次。|The thick bronze moves slowly to and fro, only about 44 times a second.', chain: 1, cam: [2.2, 2.1, 4.6], at: [-0.5, 1.75, 0] },
      { c: '从侧面看：大锣有很深的边，像一个浅锅，里面的空气也跟着动。|From the side: the gong has a deep turned-back rim like a shallow pan, and the air behind it moves as well.', chain: 2, xray: true, cam: [4.4, 2.3, 4.2], at: [-0.35, 1.75, -0.1] },
      { c: '低音的声波很长，约有八米，能传得很远，听起来一波一波的。|The deep sound waves are about 8 metres long, travel far and swell like the sea.', chain: 3 },
      { c: '三个锣，三种大小。锣越大，音越低。按钮由大到小试一试。手机喇叭放不出最低的音，戴耳机更清楚。|Three gongs, three sizes: the bigger, the lower. Phone speakers cannot give the deepest notes, so try headphones.', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat, gold = W.gold({ roughness: 0.32 }), red = W.lacquer('#7c1a14');
      K.stage({ paint: '#e3d6c0', floor: '#7d5238', kind: 'rug', rug: '#3c2747', trim: '#d9ab58' });
      var carve = jawa(P);
      /* frame */
      K.box(3.5, 0.24, 0.22, red, [0, 3.18, 0]); K.mesh(new T.PlaneGeometry(3.4, 0.22), carve, [0, 3.18, 0.115], { cast: false });
      [-1, 1].forEach(function (s) {
        K.lathe(P.prof([[0.13, 0], [0.13, 0.3], [0.08, 0.42], [0.11, 0.7], [0.085, 1.0], [0.085, 2.4], [0.11, 2.62], [0.08, 2.8], [0.12, 3.05]], 60), red, [s * 1.62, 0.1, 0]);
        [0.45, 0.8, 2.55, 2.85].forEach(function (y) { K.torus(0.1, 0.025, gold, [s * 1.62, y, 0], { rx: PI / 2 }); });
        K.body(K.smooth([[-0.75, 0], [0.75, 0], [0.8, 0.14], [0.5, 0.2], [0.2, 0.34], [-0.2, 0.34], [-0.5, 0.2], [-0.8, 0.14]], 50), 0.26, gold, red, [s * 1.62, 0, 0], { ry: PI / 2 });
        /* crowned dragon (naga) riding the beam: body along the top, head rearing at the outer end */
        K.tube([[s * 0.24, 3.42, 0], [s * 0.45, 3.56, 0], [s * 0.75, 3.36, 0], [s * 1.08, 3.52, 0], [s * 1.4, 3.36, 0], [s * 1.72, 3.38, 0], [s * 1.9, 3.62, 0], [s * 1.8, 3.88, 0]], 0.09, P.paint(256, 64, function (g, w, h) { g.fillStyle = '#1f6a4a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#efc65f'; g.lineWidth = 3; for (var y = 0; y < 5; y++) for (var x = 0; x < 17; x++) { g.beginPath(); g.arc(x * 16 + (y % 2) * 8, y * 14, 8, 0, PI); g.stroke(); } }, { rep: [4, 1] }), { seg: 90, sides: 14 });
        K.ball(0.14, gold, [s * 1.84, 3.93, 0], { s: [1.35, 0.85, 0.9] }); K.ball(0.06, gold, [s * 2.0, 3.87, 0], { s: [1.5, 0.7, 1] });
        K.ball(0.028, K.m.black(), [s * 1.9, 3.99, 0.1]); K.ball(0.028, K.m.black(), [s * 1.9, 3.99, -0.1]);
        [0, 1, 2].forEach(function (i) { var c = K.mesh(new T.ConeGeometry(0.045, 0.26 - i * 0.04, 10), gold, [s * (1.8 - i * 0.075), 4.08 - i * 0.03, 0], { rz: s * (0.15 + i * 0.35) }); });
        K.tube([[s * 1.98, 3.85, 0], [s * 2.1, 3.8, 0], [s * 2.14, 3.88, 0]], 0.014, W.felt('#d23a2e'), {});
      });
      /* centre ornament (gunungan leaf) */
      K.body(K.smooth([[-0.3, 0], [0.3, 0], [0.36, 0.2], [0.2, 0.48], [0, 0.78], [-0.2, 0.48], [-0.36, 0.2]], 60), 0.09, gold, red, [0, 3.3, 0]);
      K.body(K.smooth([[-0.18, 0], [0.18, 0], [0.22, 0.13], [0.11, 0.32], [0, 0.5], [-0.11, 0.32], [-0.22, 0.13]], 50), 0.04, red, red, [0, 3.38, 0.055]);
      K.ball(0.05, gold, [0, 3.55, 0.09]);
      /* bossed gongs with deep rims, facing +z */
      var bz = gongSkin(P, [[0, 0.13, '#e6bd66'], [0.13, 0.2, '#6c4720'], [0.2, 0.62, '#84592a'], [0.62, 0.68, '#c0913f'], [0.68, 1, '#593a18']], '#9a6a30');
      function gong(R, x, y, key) {
        var g = K.group([x, y, 0]), b = K.group(null, { p: g });
        var pr = [[0.001, R * 0.27], [R * 0.09, R * 0.26], [R * 0.16, R * 0.215], [R * 0.2, R * 0.14], [R * 0.215, R * 0.09], [R * 0.3, R * 0.085], [R * 0.5, R * 0.06], [R * 0.62, R * 0.035], [R * 0.66, R * 0.045], [R * 0.7, R * 0.03], [R * 0.92, -R * 0.02], [R, -R * 0.08], [R * 0.985, -R * 0.22], [R * 0.9, -R * 0.44]];
        var m = K.lathe(pr, bz, null, { p: b, seg: 72, rx: PI / 2 }); K.play(m, key);
        [-1, 1].forEach(function (s) { K.rod([s * R * 0.42, R * 0.84, -R * 0.25], [s * R * 0.42, 3.08 - y, 0], 0.028, W.silk('#d7b26a'), { p: b }); K.torus(0.16, 0.026, W.silk('#d7b26a'), [x + s * R * 0.42, 3.18, 0], { ry: PI / 2 }).scale.set(0.85, 1, 1); });
        return { g: g, b: b, m: m, R: R, a: 0, pos: [x, y, 0], base: m.geometry.attributes.position.array.slice(), sw: K.vib(b, { rot: true, axis: 'x', amp: 0.06, damp: 0.6, speed: 0.08 }) };
      }
      var G = { gong: gong(0.93, -0.55, 1.66, 'gong'), suwuk: gong(0.5, 1.0, 1.05, 'suwuk'), kempul: gong(0.38, 1.0, 2.32, 'kempul') };
      var ml = P.stick({ tip: [-0.55, 1.66, 0.26], dir: [0.42, -0.42, 1], n: [0, 0, 1], len: 1.2, r: 0.045, head: 0.2, headMat: W.felt('#ece2cb'), hs: [0.8, 1, 1], mat: W.rosewood(), lift: 0.4, hold: 0.12, build: function (g, y) { K.torus(0.19, 0.022, W.felt('#b5302a'), [0.03, y, 0], { p: g, ry: PI / 2 }); K.cyl(0.07, 0.05, 0.14, gold, [0.2, y, 0], { p: g, rz: PI / 2 }); } });
      var cur = 'gong';
      K.onHit(function (pad) { cur = pad.k === 'wake' ? 'gong' : pad.k; var q = G[cur]; if (!q) return; ml.moveTo([q.pos[0], q.pos[1], q.R * 0.27]); ml.strike(); q.a = pad.k === 'wake' ? 0.35 : 1; q.sw.hit(q.a); });
      K.on(function () {
        for (var k in G) { var q = G[k], d = H.clamp(S.adj, 0.75, 1.08); q.m.scale.setScalar(d); q.a *= Math.exp(-S.dt * 0.55); if (q.a < 0.01) q.a = 0;
          if (q.a || q.mv) { var ps = q.m.geometry.attributes.position, am = q.a * q.R * 0.09 * (S.slow ? 1.6 : 1) * Math.cos(S.vib * 0.6) * (0.75 + 0.25 * Math.cos(S.t * 8)); for (var i = 0; i < ps.count; i++) { var x = q.base[i * 3], z = q.base[i * 3 + 2], r = Math.min(1, Math.sqrt(x * x + z * z) / q.R); ps.array[i * 3 + 1] = q.base[i * 3 + 1] + am * Math.cos(r * PI / 2); } ps.needsUpdate = true; q.mv = !!q.a; } }
      });
      var c = G.gong.pos;
      K.air([[c[0], c[1], 0.1], [c[0], c[1], -0.55]], 0.8, { waves: 1, n: 300, size: 0.12 });
      var xr = K.onlyXray(K.group([c[0], c[1], 0])); K.arrow([0, 0, 0.35], [0, 0, 1.05], '#e8740c', 0.035, { p: xr }); K.arrow([0, 0, -0.1], [0, 0, -0.85], '#e8740c', 0.035, { p: xr });
      var rings = K.waves([0, 0, 0.3], { n: 4, r0: 0.3, r1: 1.7, move: [0, 0, 1.6], speed: 0.45, color: '#e8740c', when: function (S) { return S.amp > 0.03; } });
      K.on(function () { var q = G[cur]; rings.forEach(function (r) { r.scale.multiplyScalar(q.R / 0.93); r.position.x += q.pos[0]; r.position.y += q.pos[1]; }); });
      K.label('圆脐|Boss', [c[0], c[1] + 0.12, 0.3], { from: 1 });
      K.label('大吊锣|Gong ageng', [c[0] - 0.4, c[1] - 0.75, 0.05], { to: 0 });
      K.label('中吊锣|Suwukan', [1.0, 0.5, 0.1], { from: 3 }); K.label('小吊锣|Kempul', [1.0, 2.75, 0.1], { from: 3 });
      K.label('深深的锣边|Deep rim', [c[0] + 0.6, c[1] + 0.75, -0.3], { from: 1, to: 2 });
      K.label('木雕龙（那伽）|Carved dragon (naga)', [-1.5, 3.62, 0], { to: 0 });
    }
  });
})();
