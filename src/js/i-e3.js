/* Instruments 360 — set E part 3: hand drums (mridangam, darbuka, riq, djembe). */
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
  /* laces that follow a drum's outline. rad(y) = body radius; paths = [[angle0, y0, angle1, y1], ...] */
  function laces(P, rad, paths, r, mat, o, seg) {
    var l = [], n = seg || 7;
    paths.forEach(function (p) { var last = null; for (var i = 0; i <= n; i++) { var u = i / n, a = p[0] + (p[2] - p[0]) * u, y = p[1] + (p[3] - p[1]) * u, q = rad(y) + r * 0.8, c = [Math.cos(a) * q, y, Math.sin(a) * q]; if (last) l.push([last, c]); last = c; } });
    return P.rods(l, r, mat, o);
  }
  function radOf(prof) { return function (y) { for (var i = 1; i < prof.length; i++) if (y <= prof[i][1]) { var a = prof[i - 1], b = prof[i], d = b[1] - a[1] || 1e-6; return a[0] + (b[0] - a[0]) * H.clamp((y - a[1]) / d); } return prof[prof.length - 1][0]; }; }
  /* a painted drum head for K.membrane: draw(g, cx, cy, R) on a 512 canvas */
  function headMat(P, base, draw) {
    return P.paint(512, 512, function (g, w) {
      g.fillStyle = base; g.fillRect(0, 0, w, w);
      for (var i = 0; i < 300; i++) { var r = 6 + rnd(i) * 40, x = rnd(i + 1) * w, y = rnd(i + 2) * w, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd(i + 5) > 0.45 ? 'rgba(140,100,50,.12)' : 'rgba(255,250,235,.14)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
      if (draw) draw(g, 256, 256, 256);
    }, { roughness: 0.6, clearcoat: 0.15 });
  }
  function blob(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  /* braided leather hoop */
  function braid(P, R, y, r, mat, o) {
    var l = [], n = 44; for (var i = 0; i < n; i++) { var a = i / n * PI * 2; l.push(new T.Matrix4().compose(new T.Vector3(Math.cos(a) * R, y, Math.sin(a) * R), new T.Quaternion().setFromEuler(new T.Euler(0, -a, 0.0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(i % 2 ? 0.7 : -0.7, 0, 0))), new T.Vector3(1, 1, 2.1))); }
    return P.bake(new T.SphereGeometry(r, 9, 7), l, mat, o);
  }

  /* turn a group so its local +y points along world direction d; returns world->local converter */
  function aim(g, d) { g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), V(d).normalize()); var q = g.quaternion.clone().invert(); return function (v) { return V(v).applyQuaternion(q).toArray(); }; }
  /* invisible ring to tap near the edge of a head */
  function rimHit(K, R, r, y, p, ref) { var t = K.torus(R, r, K.mat.skin(), [0, y, 0], { p: p, rx: PI / 2, cast: false }); t.visible = false; return K.play(t, ref); }

  /* ================= MRIDANGAM ================= */
  var MNAM = { type: 'modal', p: [[1, 0.9, 1.0], [2, 1, 0.75], [3, 0.55, 0.5], [4, 0.3, 0.3], [5, 0.15, 0.2]], strike: [0.4, 2600, 0.004, 1], level: 0.2, len: 1.3 };
  var MDHIN = { type: 'modal', p: [[1, 1, 1.3], [2, 0.5, 0.8], [3, 0.16, 0.4]], strike: [0.2, 1500, 0.005, 1], level: 0.2, len: 1.5 };
  var MTHOM = { type: 'modal', p: [[0.33, 1, 0.75], [0.53, 0.4, 0.4], [0.72, 0.25, 0.25]], drop: [1.12, 0.05], strike: [0.35, 420, 0.012, 1], level: 0.26, len: 1.1 };
  H.item({
    id: 'mridangam', fam: 'perc', region: 'in', e: '🪘', n: '姆里丹加姆鼓|Mridangam',
    what: '南印度古典音乐最重要的鼓：一段两头蒙皮的木桶横放着，右边声音清亮有音高，左边低沉。|The main drum of South Indian classical music: a wooden barrel lying on its side with a skin at each end. The right side rings with a clear note, the left side booms.',
    how: '右边鼓皮中间有一块黑色的硬斑，它让皮的中间变重，泛音就排得像琴弦一样整齐，所以能听出清楚的音高。左边鼓皮演奏前会贴上一小团湿面糊，皮变重、振动变慢，声音就低。两头共用一个木桶，敲一边，里面的空气也会带动另一边。|A hard black patch weighs down the middle of the right skin, so its overtones line up as neatly as a string\'s and we hear a clear note. Before playing, a lump of moist dough is stuck on the left skin; the extra weight slows it down and lowers the sound. Both skins share one hollow body, so striking one side also moves the other through the air inside.',
    nums: [['长度|Length', '约 55–65 cm|about 55–65 cm'], ['右鼓面音高|Right-hand note', '调到歌手的主音，这里是 C4|tuned to the singer\'s keynote, here C4'], ['鼓面|Heads', '2 个，左大右小|2, the left one larger'], ['木料|Wood', '多用波罗蜜木|usually jackfruit wood']],
    when: '两千多年前已有同类的鼓|drums of this kind over 2,000 years ago', year: -200, place: ['金奈, 印度|Chennai, India', 13.08, 80.27],
    hist: '印度古老的雕刻和文献里已有相似的桶形鼓。名字在梵语里有“泥土做的身体”的意思，早期可能用陶土，后来改用结实的木头。今天它是卡纳提克音乐会和婆罗多舞的主要节奏乐器，马来西亚的印度社群也常演奏。|Old Indian carvings and texts already show similar barrel drums. In Sanskrit the name suggests a "body of clay"; early ones may have been clay, later ones strong wood. Today it leads the rhythm in Carnatic concerts and Bharatanatyam dance, and is played in Malaysia\'s Indian community too.',
    famous: ['卡纳提克音乐会里的“塔尼阿瓦塔纳姆”鼓独奏|The tani avartanam, the drum solo of a Carnatic concert', '婆罗多舞伴奏|Accompaniment for Bharatanatyam dance', '《Vatapi Ganapatim》（迪克希塔尔）等歌曲的伴奏|Accompanying songs such as Vatapi Ganapatim (Muthuswami Dikshitar)'],
    facts: ['学生先用嘴巴念鼓点，例如“ta ka dhi mi”，念熟了才用手打。|Students first speak the drum strokes aloud, such as "ta ka dhi mi", before playing them.', '左边的面糊每次演奏完都要刮掉，下次再贴新的。|The dough on the left side is scraped off after each performance and made fresh next time.'],
    care: '演奏后刮净左边的面糊，擦干鼓皮。用布套包好，避免太湿太热；调音时用小锤轻敲鼓边的皮圈，由会的人来做。|Scrape off the dough and wipe the skin dry after playing. Keep it in a cloth cover away from damp and heat. Tuning means tapping the leather hoop with a small hammer: leave it to someone trained.',
    quiz: [
      ['右边鼓皮中间的黑斑有什么用？|What does the black patch on the right skin do?', ['只是装饰|It is only decoration', '让声音有清楚的音高|It gives a clear note', '让手不会滑|It stops the hand slipping'], 1, '中间变重，泛音就排得整齐。|The extra weight lines up the overtones.'],
      ['左边鼓面演奏前会贴什么？|What is stuck on the left skin before playing?', ['湿面糊|Moist dough', '贴纸|A sticker', '冰块|Ice'], 0, '加重鼓皮，声音更低。|It weighs the skin down for a deeper sound.'],
      ['姆里丹加姆鼓怎样演奏？|How is the mridangam played?', ['用两根棍子|With two sticks', '用脚踩|With a foot pedal', '用双手的手指和手掌|With the fingers and palms of both hands'], 2, '横放在腿上，两手各打一边。|It lies across the lap, one hand for each end.']
    ],
    wiki: ['Mridangam', '姆里丹加姆鼓'], media: 'mridangam',
    base: 60, voice: MNAM,
    pads: [
      { k: 'nam', n: 'Nam（右，边）|Nam (right, rim)', m: 60, v: MNAM },
      { k: 'dhin', n: 'Dhin（右，轻响）|Dhin (right, open)', m: 60, v: MDHIN },
      { k: 'dhi', n: 'Dhi（右，闷）|Dhi (right, damped)', v: { type: 'modal', p: [[1.2, 0.7, 0.07], [2.4, 1, 0.06], [3.9, 0.9, 0.05], [6, 0.5, 0.04]], strike: [0.8, 1700, 0.006, 1], level: 0.18 } },
      { k: 'chapu', n: 'Chapu（右，半响）|Chapu (right, buzzy)', m: 62, v: { type: 'modal', p: [[1, 1, 0.38], [2.02, 0.9, 0.3], [2.98, 0.7, 0.22], [4.1, 0.5, 0.16], [5.2, 0.35, 0.1]], strike: [0.6, 2200, 0.008, 1], rattle: [0.25, 2600], level: 0.2, len: 0.7 } },
      { k: 'thom', n: 'Thom（左，低音）|Thom (left, bass)', v: MTHOM },
      { k: 'tha', n: 'Tha（左，闷拍）|Tha (left, flat slap)', v: { type: 'modal', p: [[0.45, 0.9, 0.08], [0.95, 1, 0.07], [1.6, 0.7, 0.05], [2.7, 0.5, 0.04]], strike: [0.8, 900, 0.01, 1], level: 0.19 } },
      { k: 'tham', n: 'Tham（两手一起）|Tham (both hands)', m: 60, v: Object.assign({}, MNAM, { level: 0.25, mix: [{ v: MTHOM, g: 0.9 }] }) }
    ],
    adj: { kind: 'skin' },
    tune: { n: '节奏示范（八拍 Adi 循环）|Rhythm demo (in the 8-beat Adi cycle)', bpm: 96, seq: 'tham:.5 dhi:.5 nam:.5 dhin:.5 tha:.5 dhi:.5 nam:.5 dhin:.5 tha:.5 dhi:.5 nam:.5 dhin:.5 thom:.5 dhi:.5 nam:.5 dhin:.5 tham:.5 dhi:.25 dhi:.25 nam:.5 chapu:.5 tha:.5 dhi:.25 dhi:.25 nam:.5 chapu:.5 thom:.75 thom:.75 nam:.5 tham:2' },
    chain: ['双手敲打|Hands strike', '鼓皮振动|Skins', '木桶空气|Air in the barrel', '声音传出|Sound', '调音|Tuning'],
    view: { cam: [0.9, 2.9, 5.6], at: [0, 1.02, 0.1] },
    steps: [
      { c: '鼓横放着。右手手指敲右边的小鼓面，左手手掌拍左边的大鼓面。|The drum lies on its side. The right fingers strike the smaller head, the left palm slaps the larger one.', chain: 0 },
      { c: '黑斑让鼓皮中间变重，振动变得很有规律，像琴弦一样唱出一个清楚的音。|The black patch weighs down the middle, so the skin vibrates in an orderly way and sings a clear note like a string.', chain: 1, cam: [2.9, 2.1, 3.2], at: [0.75, 1.1, 0.75] },
      { c: '木桶是挖空的。空气（蓝点）在两张皮中间来回推，敲一边，另一边也跟着动。|The barrel is hollowed out. Air (blue dots) pushes back and forth between the skins, so striking one moves the other.', chain: 2, xray: true, cam: [0.3, 2.6, 5.4], at: [0, 1.02, 0] },
      { c: '声音从两头传出去：右边清亮，左边低沉。|Sound leaves from both ends: bright on the right, deep on the left.', chain: 3 },
      { c: '皮条绷得越紧，音越高。鼓手会把右边调到歌手的主音。拉动“鼓皮张力”听一听！|The tighter the leather straps, the higher the note. Drummers match the right head to the singer\'s keynote. Try the skin tension slider!', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat, lea = K.m.matte('#d8b988'), lea2 = K.m.matte('#b8925c');
      K.stage({ paint: '#ead9bf', floor: '#8c5d3a', kind: 'rug', rug: '#245a57', trim: '#eab54c' });
      var all = K.group([0, 1.12, 0]); all.rotation.y = -0.62;
      var ax = K.group(null, { p: all, rz: -PI / 2 });
      var wood = P.paint(512, 512, function (g, w, h) { g.fillStyle = '#7c3416'; g.fillRect(0, 0, w, h); for (var i = 0; i < 280; i++) { g.strokeStyle = i % 3 ? 'rgba(40,12,4,' + rnd(i) * 0.5 + ')' : 'rgba(225,130,60,' + rnd(i) * 0.3 + ')'; g.lineWidth = 0.8 + rnd(i + 4) * 2; var x = rnd(i + 1) * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd(i) * 16 - 8, h * 0.3, x - 6, h * 0.7, x, h); g.stroke(); } });
      var L = 1.42, prof = P.prof([[0.62, -L], [0.76, -1.0], [0.84, -0.35], [0.77, 0.35], [0.63, 1.0], [0.53, L]], 44), rad = radOf(prof);
      K.lathe(prof, wood, null, { p: ax, seg: 60, shell: true });
      /* right head: outer skin ring, pale middle, big black patch. left head: brown skin with a lump of dough */
      var rm = headMat(P, '#efe2c2', function (g, x, y, R) { g.strokeStyle = '#c79f63'; g.lineWidth = R * 0.3; g.beginPath(); g.arc(x, y, R * 0.85, 0, 7); g.stroke(); g.strokeStyle = 'rgba(80,45,15,.6)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R * 0.7, 0, 7); g.stroke(); blob(g, x, y, R * 0.47, 'rgba(60,45,38,.9)'); blob(g, x, y, R * 0.44, '#17120f'); for (var i = 1; i < 6; i++) { g.strokeStyle = 'rgba(150,140,130,.2)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, R * 0.44 * i / 6, 0, 7); g.stroke(); } });
      var lm = headMat(P, '#d9bd8b', function (g, x, y, R) { g.strokeStyle = '#a97a42'; g.lineWidth = R * 0.24; g.beginPath(); g.arc(x, y, R * 0.88, 0, 7); g.stroke(); });
      var right = K.membrane([0, L + 0.035, 0], 0.54, rm, { p: ax, amp: 0.07, ref: 'dhin', damp: 2 });
      var left = K.membrane([0, -L - 0.035, 0], 0.63, lm, { p: ax, amp: 0.1, ref: 'thom', damp: 2.6 });
      K.ball(0.2, K.m.matte('#efe6d2'), [0, -L - 0.045, 0], { p: ax, s: [1, 0.3, 1] });
      [[L, 0.53, 1], [-L, 0.62, -1]].forEach(function (e) {
        var s = e[2], y = e[0];
        K.lathe([[e[1] * 0.97, y + s * 0.035], [e[1] * 1.06, y + s * 0.015], [e[1] * 1.12, y - s * 0.07]], W.skin('#cfa871'), null, { p: ax, seg: 60 });
        braid(P, e[1] * 1.12, y - s * 0.07, 0.042, lea2, { p: ax }); braid(P, e[1] * 1.15, y - s * 0.14, 0.036, lea, { p: ax });
        rimHit(K, e[1] * 0.86, 0.07, y + s * 0.05, ax, s > 0 ? 'nam' : 'tha');
      });
      var spot = K.cyl(0.22, 0.22, 0.03, W.skin(), [0, L + 0.07, 0], { p: ax, cast: false }); spot.visible = false; K.play(spot, 'dhi');
      /* many flat straps from hoop to hoop, crossing slightly; a woven waist band */
      var n = 30, pth = []; for (var i = 0; i < n; i++) { var a = i / n * PI * 2; pth.push([a, -L + 0.17, a + PI / n, L - 0.17], [a + 2 * PI / n, -L + 0.17, a + PI / n, L - 0.17]); }
      laces(P, rad, pth, 0.017, lea, { p: ax }, 9);
      var band = K.group(null, { p: ax }); [-0.05, 0, 0.05].forEach(function (y) { K.torus(0.82, 0.02, lea2, [0, y, 0], { p: band, rx: PI / 2 }); });
      /* two cloth ring cushions hold it off the floor */
      [-0.75, 0.75].forEach(function (x, k) { var r = rad(x), c = K.m.fabric(k ? '#b8372c' : '#c9862a'); K.torus(0.46, 0.16, c, [x, -r - 0.28 + 0.31, 0], { p: all, rx: PI / 2 }).position.y = -0.96; K.torus(0.4, 0.13, c, [x, -r - 0.02, 0], { p: all, rx: PI / 2 }).position.y = -0.76; });
      var rh = P.palm({ p: all, tip: [L + 0.05, 0.1, 0.05], dir: [0.3, 0.35, 0.9], n: [1, 0, 0], len: 0.7, s: 0.95, lift: 0.6 });
      var lh = P.palm({ p: all, tip: [-L - 0.05, 0.05, 0.05], dir: [-0.3, 0.45, 0.8], n: [-1, 0, 0], len: 0.7, s: 1, lift: 0.7, left: true });
      K.onHit(function (pad) {
        var k = pad.k, l = k === 'thom' || k === 'tha' || k === 'tham', r = !l || k === 'tham';
        if (r) { var rim = k === 'nam' || k === 'tham' || k === 'chapu'; rh.moveTo([L + 0.06, rim ? 0.26 : 0.04, rim ? 0.26 : 0.08]); rh.strike(k === 'dhi' ? 0.2 : 0.07); right.hit(k === 'dhi' ? 0.4 : 1); }
        if (l) { lh.strike(k === 'tha' ? 0.22 : 0.07); left.hit(k === 'tha' ? 0.4 : 1); }
        if (!r) right.hit(0.25); if (!l) left.hit(0.25);
      });
      K.on(function () { band.position.y = 0.1 + (S.adj - 1) * 0.6; var q = (rad(band.position.y) + 0.035) / 0.82; band.scale.set(q, 1, q); });
      K.air([[-L + 0.1, 0, 0], [L - 0.1, 0, 0]], 0.68, { p: all, waves: 1, n: 440, size: 0.12 });
      K.sound([L + 0.15, 0, 0], { p: all, axis: 'x', move: [0.9, 0, 0], r0: 0.3, r1: 0.95 }); K.sound([-L - 0.15, 0, 0], { p: all, axis: 'x', move: [-0.8, 0, 0], r0: 0.35, r1: 1.1, color: '#c0567a' });
      P.tag('黑斑|Black patch', all, [L + 0.05, -0.05, 0.1]); P.tag('面糊（左鼓面）|Dough (left head)', all, [-L - 0.05, 0.3, 0.2], { from: 2, to: 3 });
      P.tag('皮条|Leather straps', all, [-0.1, 0.35, 0.8]); P.tag('挖空的木桶|Hollow barrel', all, [0, 0.6, 0.3], { from: 2, to: 2 });
    }
  });

  /* ================= DARBUKA ================= */
  var DOUM = { type: 'modal', p: [[1, 1, 0.55], [1.62, 0.35, 0.22], [2.2, 0.2, 0.14], [3.3, 0.12, 0.08]], drop: [1.12, 0.03], strike: [0.35, 700, 0.006, 1], level: 0.26, len: 0.9 };
  var TEK = { type: 'modal', p: [[4.1, 1, 0.16], [6.3, 0.8, 0.13], [8.8, 0.6, 0.1], [11.5, 0.4, 0.08], [15, 0.3, 0.05]], strike: [0.7, 4200, 0.004, 1], level: 0.17, len: 0.4 };
  H.item({
    id: 'darbuka', fam: 'perc', region: 'me', e: '🪘', n: '达布卡鼓（酒杯鼓）|Darbuka (goblet drum)',
    what: '中东和北非最常见的手鼓，形状像一只大酒杯。中间敲出低沉的“咚”，边上敲出清脆的“嗒”。|The best-known hand drum of the Middle East and North Africa, shaped like a big goblet. The centre gives a deep "doum", the edge a crisp "tek".',
    how: '手打在中间，整张鼓皮一起上下动，把空气推进细细的“杯脚”，管里的空气共鸣，声音又低又圆。手指打在边上，只激起鼓皮许多小而快的振动，声音就又高又脆。鼓底是开口的，低音从那里出去。|A hit in the middle moves the whole skin at once and pushes air down the narrow neck; the air in it resonates and gives a low, round sound. Fingers at the edge set off many small, fast vibrations, so the sound is high and crisp. The foot is open, and the bass leaves from there.',
    nums: [['高度|Height', '约 40–45 cm|about 40–45 cm'], ['鼓面直径|Head', '约 20–23 cm|about 20–23 cm'], ['“咚”的音高|Pitch of the doum', '约 C3 上下|around C3'], ['材料|Material', '陶、铝、铜或木|clay, aluminium, copper or wood']],
    when: '数千年前已有陶制酒杯鼓|clay goblet drums thousands of years ago', year: -1100, place: ['开罗, 埃及|Cairo, Egypt', 30.04, 31.24],
    hist: '酒杯形的陶鼓在古代近东就有了。千百年来，它在婚礼、舞蹈和街头庆典里打节奏。二十世纪起流行用铝铸造鼓身、塑料膜做鼓面，声音更亮，也不怕潮。|Goblet-shaped clay drums were known in the ancient Near East. For centuries they have driven weddings, dances and street festivals. In the 20th century cast aluminium bodies and plastic heads became popular: brighter, and safe from damp.',
    famous: ['马克苏姆、萨伊迪等传统节奏型|Traditional rhythms such as maqsum and saidi', '婚礼和民间舞蹈音乐|Wedding and folk dance music', '阿拉伯古典乐队中的伴奏|Rhythm section of classical Arabic ensembles'],
    facts: ['它在不同地方名字不同：埃及常叫 tabla，和印度的塔布拉鼓同名，却是两种鼓。|Its name changes from place to place. In Egypt it is often called tabla, the same name as India\'s tabla, yet they are different drums.', '高手两只手的手指轮流弹，一秒能打十几下，像下雨一样。|Skilled players roll with the fingers of both hands, more than ten taps a second, like falling rain.'],
    care: '陶鼓怕摔，放在软垫上。真皮鼓面怕潮，塑料膜的不怕。调音时把螺丝一点一点、对角轮流拧。|A clay drum breaks if dropped, so rest it on a cushion. Real skin dislikes damp; plastic does not mind. When tuning, turn the bolts a little at a time, going from one side to the opposite side.',
    quiz: [
      ['达布卡鼓的形状像什么？|What does a darbuka look like?', ['酒杯|A goblet', '盘子|A plate', '箱子|A box'], 0, '上宽、腰细、脚张开。|Wide on top, a slim waist and a flared foot.'],
      ['低沉的“咚”要打在哪里？|Where do you hit for the deep "doum"?', ['边上|At the edge', '中间|In the middle', '鼓脚|On the foot'], 1, '中间让整张皮一起动。|The centre moves the whole skin at once.'],
      ['鼓底为什么是开口的？|Why is the foot open?', ['装水用|To hold water', '方便拿|To carry it', '让低音传出来|To let the bass out'], 2, '堵住开口，低音就变闷了。|Block it and the bass goes dull.']
    ],
    wiki: ['Goblet drum', '酒杯鼓'], media: 'darbuka',
    base: 48, voice: DOUM,
    pads: [
      { k: 'doum', n: '咚 Doum|Doum (centre)', m: 48, v: DOUM },
      { k: 'tek', n: '嗒 Tek（右手边）|Tek (right, edge)', v: TEK },
      { k: 'ka', n: '卡 Ka（左手边）|Ka (left, edge)', v: Object.assign({}, TEK, { p: [[3.7, 1, 0.13], [5.8, 0.7, 0.1], [8.1, 0.5, 0.08], [10.6, 0.3, 0.06]], level: 0.14, seed: 23 }) },
      { k: 'slap', n: '啪 Slap（闷拍）|Slap (muted)', v: { type: 'modal', p: [[2.4, 1, 0.06], [3.9, 0.9, 0.05], [6.2, 0.7, 0.04], [9.5, 0.5, 0.03]], strike: [1, 2400, 0.008, 1], level: 0.2, len: 0.3 } },
      { k: 'roll', n: '噜噜 手指滚奏|Finger roll', dur: 0.7, v: { type: 'modal', p: [[4.1, 1, 0.1], [6.3, 0.7, 0.08], [8.8, 0.5, 0.06]], strike: [0.6, 4200, 0.004, 1], level: 0.15, len: 0.9, mix: [1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return { at: i * 0.068, g: 0.6 + (i % 2) * 0.2 + i * 0.03, v: { type: 'modal', p: [[i % 2 ? 3.8 : 4.1, 1, 0.1], [6.1, 0.7, 0.08], [8.8, 0.5, 0.06]], strike: [0.6, 4200, 0.004, 1] } }; }) } }
    ],
    adj: { kind: 'skin' },
    tune: { n: '马克苏姆节奏（传统）|Maqsum rhythm (traditional)', bpm: 120, seq: 'doum:.5 tek:.5 -:.5 tek:.5 doum:.5 -:.5 tek:.5 -:.5 doum:.5 tek:.5 ka:.25 ka:.25 tek:.5 doum:.5 ka:.25 ka:.25 tek:.5 ka:.25 ka:.25 doum:.5 tek:.5 -:.5 tek:.5 doum:.5 -:.5 slap:.5 -:.5 doum:.5 tek:.5 ka:.25 ka:.25 tek:.5 doum:.5 -:.5 roll:1 doum:1' },
    chain: ['手指敲打|Fingers strike', '鼓皮振动|Skin', '杯脚空气|Air in the neck', '声音传出|Sound', '拧紧鼓面|Tighten the head'],
    view: { cam: [0.8, 2.45, 5.0], at: [0.05, 1.05, 0.1] },
    steps: [
      { c: '鼓横着放在腿上或垫子上，双手的手指轮流敲。|The drum lies across the lap or on a cushion, and the fingers of both hands take turns.', chain: 0 },
      { c: '打中间，整张皮一起动：“咚”。打边上，只有小小的快振动：“嗒”。|Hit the middle and the whole skin moves: "doum". Hit the edge and only small, fast ripples appear: "tek".', chain: 1, cam: [2.4, 2.2, 3.7], at: [0.7, 1.35, 0.65] },
      { c: '鼓身是空的。空气（蓝点）在细腰里来回冲，让低音变得又圆又响。|The body is hollow. Air (blue dots) rushes to and fro in the slim neck and makes the bass round and strong.', chain: 2, xray: true, cam: [-0.7, 2.5, 5.7], at: [-0.1, 1.05, 0] },
      { c: '高音从鼓面传出，低音从开口的鼓脚传出。|High sounds leave from the head; the bass leaves through the open foot.', chain: 3 },
      { c: '鼓面边上的螺丝拧得越紧，皮越绷，声音越高。拉动“鼓皮张力”试试！|The tighter the bolts around the head, the higher the sound. Try the skin tension slider!', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat, sil = W.silver({ roughness: 0.25 });
      K.stage({ paint: '#ecdcc6', floor: '#a9764c', kind: 'rug', rug: '#7a2a3a', trim: '#e3b65a' });
      var ax = K.group([-0.95, 0.72, -0.55]), loc = aim(ax, [0.8, 0.3, 0.52]);
      /* geometric star inlay, painted */
      var pearl = P.paint(1024, 1024, function (g, w, h) {
        g.fillStyle = '#123f63'; g.fillRect(0, 0, w, h);
        var s = 128; for (var y = 0; y <= h / s; y++) for (var x = 0; x <= w / s; x++) {
          var cx = x * s + (y % 2) * s / 2, cy = y * s;
          [[0.52, '#e9e3d2'], [0.42, '#a8322d'], [0.3, '#f1ecdf'], [0.17, '#d9a53a']].forEach(function (q) { g.fillStyle = q[1]; g.beginPath(); for (var k = 0; k < 16; k++) { var a = k * PI / 8, r = s * q[0] * (k % 2 ? 0.62 : 1); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); g.fill(); });
        }
        for (var i = 0; i < 1500; i++) { g.fillStyle = i % 2 ? 'rgba(255,240,250,.10)' : 'rgba(170,230,240,.10)'; g.fillRect(rnd(i) * w, rnd(i + 3) * h, 12, 9); }
        [[0, 60], [470, 34], [964, 60]].forEach(function (b) { g.fillStyle = '#d8ab45'; g.fillRect(0, b[0], w, b[1]); g.fillStyle = '#5b2414'; for (var i = 0; i < 64; i++) { g.beginPath(); g.moveTo(i * 16, b[0] + b[1] - 6); g.lineTo(i * 16 + 8, b[0] + 6); g.lineTo(i * 16 + 16, b[0] + b[1] - 6); g.fill(); } });
      }, { rep: [2, 1], roughness: 0.18, clearcoat: 1 });
      var Lh = 2.3, prof = P.prof([[0.52, 0], [0.45, 0.12], [0.34, 0.45], [0.29, 0.85], [0.34, 1.12], [0.52, 1.42], [0.66, 1.66], [0.69, 1.9], [0.69, 2.14]], 50), rad = radOf(prof);
      K.lathe(prof, pearl, null, { p: ax, seg: 64, shell: true });
      K.torus(0.52, 0.035, sil, [0, 0.01, 0], { p: ax, rx: PI / 2 }); K.torus(0.3, 0.02, sil, [0, 0.85, 0], { p: ax, rx: PI / 2 });
      /* smooth metal rim that holds the head, with its bolts */
      var rim = K.group(null, { p: ax });
      K.lathe(P.prof([[0.66, 2.33], [0.72, 2.34], [0.77, 2.28], [0.775, 2.2], [0.75, 2.1], [0.71, 2.07]], 20), sil, null, { p: rim, seg: 64 });
      var bolts = []; for (var i = 0; i < 6; i++) { var a = i / 6 * PI * 2 + 0.3, b = K.group([Math.cos(a) * 0.76, 2.0, Math.sin(a) * 0.76], { p: ax }); K.cyl(0.028, 0.028, 0.26, sil, [0, 0, 0], { p: b }); K.cyl(0.05, 0.05, 0.07, W.brass(), [0, -0.14, 0], { p: b, seg: 6 }); K.box(0.12, 0.1, 0.1, sil, [Math.cos(a) * -0.05, 0.04, Math.sin(a) * -0.05], { p: ax }).position.set(Math.cos(a) * 0.72, 1.93, Math.sin(a) * 0.72); bolts.push(b); }
      var hm = headMat(P, '#f4f1e8', function (g, x, y, R) { g.strokeStyle = 'rgba(160,150,130,.35)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R * 0.88, 0, 7); g.stroke(); });
      var head = K.membrane([0, Lh, 0], 0.67, hm, { p: ax, amp: 0.09, ref: 'doum', damp: 2.8 });
      rimHit(K, 0.6, 0.075, Lh + 0.02, ax, 'tek');
      var kk = K.torus(0.6, 0.09, W.skin(), [0, Lh + 0.03, 0], { p: ax, rx: PI / 2, arc: PI * 0.8, cast: false }); kk.rotation.z = PI * 0.8; kk.visible = false; K.play(kk, 'ka');
      /* bolster cushions */
      var cu = K.m.fabric('#1f5f6b'), go = W.gold();
      [[-0.55, 0.3, -0.3, 0.3], [0.52, 0.32, 0.38, 0.32]].forEach(function (c) { var g = K.group([c[0], c[1], c[2]]); g.rotation.y = 0.58; K.cyl(c[3], c[3], 1.35, cu, null, { p: g, rx: PI / 2 }); [-0.68, 0.68].forEach(function (z) { K.ball(c[3], cu, [0, 0, z], { p: g, s: [1, 1, 0.25] }); K.torus(c[3], 0.025, go, [0, 0, z], { p: g }); K.ball(0.05, go, [0, 0, z * 1.13], { p: g }); }); });
      var top = Lh + 0.05, e1 = loc([0, 1, 0]), e2 = loc([0.6, 0, -0.8]);
      function on(u, w) { return [e2[0] * u + e1[0] * w, top, e2[2] * u + e1[2] * w]; }
      var rh = P.palm({ p: ax, tip: on(0.1, 0.0), dir: loc([0.35, 0.75, 0.55]), len: 0.7, s: 0.95, lift: 0.55 });
      var lh = P.palm({ p: ax, tip: on(-0.42, 0.3), dir: loc([-0.55, 0.85, 0.25]), len: 0.62, s: 0.9, lift: 0.4, left: true });
      var rt = -1; K.onHit(function (pad) { var k = pad.k; if (k === 'ka') { lh.strike(); head.hit(0.45); return; } rh.moveTo(k === 'doum' || k === 'slap' ? on(0.05, 0.05) : on(0.3, 0.42)); rh.strike(k === 'slap' ? 0.25 : 0.07); head.hit(k === 'doum' ? 1 : k === 'slap' ? 0.6 : 0.45); rt = k === 'roll' ? 0 : -1; });
      K.on(function () { if (rt >= 0 && rt < 8) { var n = Math.floor(S.hitT / 0.068); if (n > rt) { rt = n; (n % 2 ? lh : rh).strike(0.02); head.hit(0.45); } } var t = (S.adj - 1); rim.position.y = -t * 0.06; bolts.forEach(function (b) { b.rotation.y = t * 7; }); });
      K.air([[0, 0.05, 0], [0, 1.1, 0], [0, 2.2, 0]], 0.3, { p: ax, waves: 1, n: 260, size: 0.11 });
      K.air([[0, 1.5, 0], [0, 2.2, 0]], 0.6, { p: ax, waves: 1, n: 160, size: 0.11 });
      K.sound([0, Lh + 0.1, 0], { p: ax, axis: 'y', move: [0, 0.8, 0], r0: 0.3, r1: 1.0 }); K.sound([0, -0.1, 0], { p: ax, axis: 'y', move: [0, -0.8, 0], r0: 0.25, r1: 0.9, color: '#c0567a' });
      P.tag('鼓面|Head', ax, on(-0.1, -0.35)); P.tag('细腰|Slim neck', ax, [0.1, 0.85, 0.2]); P.tag('开口的鼓脚|Open foot', ax, [0, 0, 0.4], { from: 2 }); P.tag('调音螺丝|Tuning bolts', rim, on(-0.65, -0.45), { from: 4 });
    }
  });

  /* ================= RIQ ================= */
  function jing(lv, dec, pulses, seed) { return { type: 'noise', bands: [[6200, 9, 1], [8300, 11, 0.9], [10400, 9, 0.7], [4700, 8, 0.45]], decay: dec, pulses: pulses, attack: 0.001, dur: 0.75, level: lv, seed: seed || 9 }; }
  var RJ = [[0, 0.05, 1], [0.028, 0.06, 0.55], [0.06, 0.05, 0.25]];
  function rollP(n, gap) { var a = []; for (var i = 0; i < n; i++) a.push([i * gap + (i % 3) * 0.003, 0.035, 0.45 + 0.55 * Math.sin((i + 1) / (n + 1) * PI) * (i % 2 ? 0.8 : 1)]); return a; }
  H.item({
    id: 'riq', fam: 'perc', region: 'me', e: '🪇', n: '里克鼓（阿拉伯铃鼓）|Riq',
    what: '阿拉伯音乐里的小铃鼓：一个窄窄的木圈，一面蒙皮，圈上装着五组双层小铜钹。|The small tambourine of Arabic music: a narrow wooden hoop with skin on one side and five sets of double brass jingles around it.',
    how: '手指敲皮，皮振动发出“咚”和“嗒”；木圈一震，圈上的小铜钹也互相碰撞，发出“锵”。小铜钹又小又硬，振动得非常快，所以声音很高。鼓手的左手一边扶着鼓，一边用手指单独弹铜钹，一件小乐器就能有好几种声音。|Fingers make the skin sound "dum" and "tak"; when the hoop shakes, the little brass discs clash with a bright "ching". They are small and stiff, vibrate very fast and so sound very high. The holding hand also flicks the jingles on its own, which gives one small instrument many voices.',
    nums: [['直径|Diameter', '约 20–25 cm|about 20–25 cm'], ['铜钹|Jingles', '10 对（五组，每组两对）|10 pairs (5 sets of two)'], ['鼓面|Head', '鱼皮、羊皮或塑料膜|fish skin, goatskin or plastic'], ['音高|Pitch', '没有固定音高|no fixed pitch']],
    when: '数百年前|several centuries ago', year: 1500, place: ['开罗, 埃及|Cairo, Egypt', 30.04, 31.24],
    hist: '带小钹的框鼓在中东流传了很久，有许多不同的大小和名字。里克鼓在城市的小型古典乐队里特别重要：没有指挥，打里克鼓的人就负责稳住节拍。木圈上常镶嵌贝母花纹，非常精美。|Frame drums with jingles have a long history in the Middle East, in many sizes and under many names. The riq became the key drum of small classical city ensembles: with no conductor, its player keeps the beat. The hoop is often finely inlaid with mother-of-pearl.',
    famous: ['阿拉伯古典小乐队（takht）的节奏|Rhythm of the takht, the classical Arabic ensemble', '马克苏姆、马斯穆迪等传统节奏型|Traditional rhythms such as maqsum and masmoudi', '苏菲音乐和民间节庆|Sufi music and folk celebrations'],
    facts: ['它有两种拿法：安静时竖着拿，只敲皮；热闹时端起来摇，铜钹响个不停。|There are two ways to hold it: upright and quiet, playing mostly on the skin, or raised and shaken so the jingles never stop.', '传统的鱼皮鼓面又薄又紧，所以声音特别清脆。|The traditional fish-skin head is thin and tight, which makes the sound especially crisp.'],
    care: '皮面怕潮，潮了会松，演奏前可用手掌轻轻搓热。不要压在重物下面，铜钹用干布擦。|Damp makes the skin go slack; rub it gently with a warm palm before playing. Keep heavy things off it and wipe the jingles with a dry cloth.',
    quiz: [
      ['里克鼓圈上的小铜片叫什么？|What are the small brass discs on the hoop?', ['小钹（铃片）|Jingles', '纽扣|Buttons', '硬币|Coins'], 0, '两片一对，一震就互相碰撞。|They come in pairs and clash when shaken.'],
      ['为什么小铜片的声音那么高？|Why do the jingles sound so high?', ['因为是黄色的|Because they are yellow', '因为又小又硬，振动很快|Small and stiff, they vibrate fast', '因为里面有水|Because of water inside'], 1, '小而硬的东西振动快，声音就高。|Small, stiff things vibrate fast and sound high.'],
      ['里克鼓在乐队里做什么？|What is the riq\'s job in the ensemble?', ['唱主旋律|Sing the melody', '拉弦|Bow the strings', '稳住节拍|Keep the beat'], 2, '传统小乐队没有指挥。|The traditional ensemble has no conductor.']
    ],
    wiki: ['Riq', '铃鼓'], media: 'riq tambourine',
    base: 57, voice: DOUM,
    pads: [
      { k: 'dum', n: '咚 Dum（皮中央）|Dum (centre)', v: { type: 'modal', p: [[1, 1, 0.3], [1.6, 0.4, 0.16], [2.2, 0.3, 0.12], [3, 0.15, 0.08]], drop: [1.1, 0.03], strike: [0.3, 900, 0.006, 1], level: 0.24, len: 0.6, mix: [{ v: jing(0.2, 0.05, [[0.004, 0.04, 1]]), g: 0.1 }] } },
      { k: 'tak', n: '嗒 Tak（皮边）|Tak (edge)', v: { type: 'modal', p: [[3.2, 1, 0.12], [4.9, 0.8, 0.1], [7.1, 0.6, 0.08], [9.6, 0.4, 0.06]], strike: [0.7, 4200, 0.004, 1], level: 0.18, len: 0.4, mix: [{ v: jing(0.2, 0.05, [[0.004, 0.04, 1]]), g: 0.16 }] } },
      { k: 'jing', n: '锵（弹铜钹）|Ching (one jingle)', v: jing(0.15, 0.05, RJ) },
      { k: 'pa', n: '啪（闷拍）|Pa (muted slap)', v: { type: 'modal', p: [[1.9, 1, 0.06], [3.1, 0.9, 0.05], [5.3, 0.7, 0.04]], strike: [1, 1800, 0.009, 1], level: 0.2, len: 0.45, mix: [{ v: jing(0.2, 0.05, RJ), g: 0.4 }] } },
      { k: 'shake', n: '沙锵（摇一下）|Shake', v: jing(0.17, 0.06, [[0, 0.05, 0.8], [0.09, 0.07, 1], [0.13, 0.06, 0.5]], 13) },
      { k: 'roll', n: '沙锵锵锵（连续摇）|Jingle roll', dur: 0.9, v: Object.assign(jing(0.15, 0.05, rollP(14, 0.066), 21), { dur: 1.1 }) }
    ],
    adj: { kind: 'skin' },
    tune: { n: '马克苏姆节奏（传统，加花）|Maqsum rhythm (traditional, decorated)', bpm: 116, seq: 'dum:.5 tak:.5 jing:.5 tak:.5 dum:.5 jing:.5 tak:.5 jing:.5 dum:.5 tak:.5 jing:.25 jing:.25 tak:.5 dum:.5 jing:.25 jing:.25 tak:.5 shake:.5 dum:.5 tak:.5 jing:.5 tak:.5 dum:.5 jing:.5 pa:.5 -:.5 roll:2 dum:1' },
    chain: ['手指敲和弹|Fingers tap & flick', '鼓皮与铜钹|Skin & jingles', '木圈一起震|Hoop shakes', '声音传出|Sound', '不同打法|Different strokes'],
    view: { cam: [0.5, 2.35, 5.6], at: [0, 1.9, 0] },
    steps: [
      { c: '左手扶着木圈，右手的手指敲皮。左手的手指也能弹铜钹。|The left hand holds the hoop while the right fingers tap the skin. The left fingers can flick the jingles as well.', chain: 0 },
      { c: '皮一鼓一陷；同时一对对小铜钹互相碰撞，发出又高又亮的声音。|The skin bulges in and out while pairs of little brass discs clash with a high, bright sound.', chain: 1, cam: [2.9, 2.9, 3.0], at: [0.55, 2.2, 0] },
      { c: '木圈里有一根根小铁轴，铜钹松松地穿在上面，圈子一震就跳起来。|Small pins run through the hoop. The discs hang on them loosely and jump whenever the hoop shakes.', chain: 2, xray: true, cam: [3.6, 2.9, -2.4], at: [0.1, 1.95, 0] },
      { c: '皮的声音往前后两面传，铜钹的声音向四周散开。|The skin sends sound to the front and back; the jingles scatter theirs all around.', chain: 3 },
      { c: '中央是低音，边上是高音，摇一摇是铜钹。换着打，编一段自己的节奏！|The centre is low, the edge is high, and shaking brings out the jingles. Mix them into your own rhythm!', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat, au = W.brass(), R = 1.22, D = 0.52;
      K.stage({ paint: '#e8dfcf', floor: '#a87850', kind: 'rug', rug: '#284a6b', trim: '#e3b65a' });
      var all = K.group([0, 1.95, 0]); all.rotation.set(-0.1, -0.5, 0.06);
      var inlay = P.paint(1024, 256, function (g, w, h) {
        g.fillStyle = '#4a2414'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 8; i++) { var x = i * 128 + 64; [[60, '#f0e9d8'], [48, '#7d2f22'], [34, '#e9e4d6'], [16, '#1f5f63']].forEach(function (q) { g.fillStyle = q[1]; g.save(); g.translate(x, 128); for (var k = 0; k < 2; k++) { g.rotate(PI / 4); g.fillRect(-q[0] * 0.72, -q[0] * 0.72, q[0] * 1.44, q[0] * 1.44); } g.restore(); }); g.fillStyle = '#efe8d5'; g.fillRect(i * 128 - 4, 96, 8, 64); }
        [18, 206].forEach(function (y) { for (var i = 0; i < 64; i++) { g.fillStyle = i % 2 ? '#f0e9d8' : '#a8842f'; g.beginPath(); g.moveTo(i * 16, y + 32); g.lineTo(i * 16 + 8, y); g.lineTo(i * 16 + 16, y + 32); g.fill(); } });
      }, { roughness: 0.2 });
      function arc(a0, a1, r0, r1) { var o = [], n = 10, i, a; for (i = 0; i <= n; i++) { a = a0 + (a1 - a0) * i / n; o.push([Math.cos(a) * r1, Math.sin(a) * r1]); } for (i = n; i >= 0; i--) { a = a0 + (a1 - a0) * i / n; o.push([Math.cos(a) * r0, Math.sin(a) * r0]); } return o; }
      var wd = W.rosewood(), r0 = R - 0.09, n = 5, half = 0.24, js = [];
      for (var i = 0; i < n; i++) {
        var c = PI / 2 + i / n * PI * 2, nx = c + 2 * PI / n;
        K.body(arc(c + half, nx - half, r0, R), D, wd, wd, [0, 0, 0], { p: all, bevel: 0.01, shell: true });
        var cg = new T.CylinderGeometry(R + 0.004, R + 0.004, D * 0.96, 24, 1, true, 0, 2 * PI / n - half * 2); var cm = K.mesh(cg, inlay, [0, 0, 0], { p: all, shell: true }); cm.rotation.set(PI / 2, 0, 0); cm.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), c + half + PI / 2));
        [-D / 2 + 0.035, 0, D / 2 - 0.035].forEach(function (z) { K.body(arc(c - half, c + half, r0, R), z ? 0.07 : 0.05, wd, wd, [0, 0, z], { p: all, bevel: 0.008, shell: true }); });
        var g = K.group([Math.cos(c) * (R - 0.03), Math.sin(c) * (R - 0.03), 0], { p: all });
        K.rod([0, 0, -D / 2], [0, 0, D / 2], 0.014, W.steelString(), { p: g });
        [-0.125, 0.125].forEach(function (z, k) {
          [-1, 1].forEach(function (s) { var d = K.group([0, 0, z + s * 0.04], { p: g }); K.lathe([[0.02, 0.05], [0.07, 0.045], [0.1, 0.012], [0.21, 0]], au, null, { p: d, rx: s * PI / 2, seg: 28 }); js.push({ v: K.vib(d, { axis: 'z', amp: 0.028 * -s, damp: 5, speed: 1.4 + k * 0.3 }), r: K.vib(d, { rot: true, axis: 'x', amp: 0.16 * s, damp: 4, speed: 1.1 + i * 0.12 }), i: i }); });
        });
        K.hitBox(0.5, 0.5, D, [Math.cos(c) * (R + 0.05), Math.sin(c) * (R + 0.05), 0], i === 1 ? 'shake' : i === 4 ? 'roll' : 'jing', { p: all, rz: c });
      }
      var hm = headMat(P, '#eadfc6', function (g, x, y, r) { blob(g, x, y, r * 0.5, 'rgba(120,90,50,.08)'); });
      var head = K.membrane([0, 0, D / 2 + 0.012], R - 0.005, hm, { face: 'z', p: all, amp: 0.08, ref: 'dum', damp: 3.4 });
      K.torus(R + 0.002, 0.016, W.skin('#d8c49a'), [0, 0, D / 2 - 0.02], { p: all }); 
      var t = K.torus(R * 0.84, 0.13, W.skin(), [0, 0, D / 2 + 0.03], { p: all, cast: false }); t.visible = false; K.play(t, 'tak');
      /* left hand grips the hoop at the lower left; its fingers curl round to the jingles */
      var lh = K.hand([-0.72, -0.62, D / 2 + 0.08], { pose: 'curl', p: all, s: 1.12, left: true }); lh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V([-0.62, -0.72, 0.1]).normalize(), V([0, 0.1, 1]).normalize(), new T.Vector3().crossVectors(V([-0.62, -0.72, 0.1]).normalize(), V([0, 0.1, 1]).normalize())));
      var lv = K.vib(lh, { amp: 0.05, axis: 'z', damp: 6, speed: 1.2 });
      var rh = P.palm({ p: all, tip: [0.15, -0.05, D / 2 + 0.05], dir: [0.85, -0.42, 0.42], n: [0, 0, 1], len: 0.75, s: 1.2, lift: 0.55 });
      var sway = K.vib(all, { rot: true, axis: 'z', amp: 0.09, damp: 3.2, speed: 0.9 }), jolt = K.vib(all, { axis: 'x', amp: 0.05, damp: 4 });
      function ring(v, only) { js.forEach(function (q) { if (only == null || q.i === only) { q.v.hit(v); q.r.hit(v); } }); }
      var rt = -1;
      K.onHit(function (pad) {
        var k = pad.k; rt = -1;
        if (k === 'jing') { ring(1, 2); ring(0.25); lv.hit(1); return; }
        if (k === 'shake' || k === 'roll') { sway.hit(1); jolt.hit(1); ring(1); rt = k === 'roll' ? 0 : -1; return; }
        rh.moveTo(k === 'tak' ? [0.84, 0.34, D / 2 + 0.05] : [0.18, 0.02, D / 2 + 0.05]); rh.strike(k === 'pa' ? 0.25 : 0.07);
        head.hit(k === 'dum' ? 1 : 0.5); ring(k === 'pa' ? 0.8 : 0.35); jolt.hit(0.35);
      });
      K.on(function () { if (rt >= 0 && S.hitT < 0.85 && S.hitT > rt) { rt = S.hitT + 0.13; ring(1); sway.hit(1); } });
      K.sound([0, 0, D / 2 + 0.1], { p: all, move: [0, 0, 1.3], r0: 0.4, r1: 1.4 }); K.sound([0, 0, 0], { p: all, r0: 1.3, r1: 1.9, n: 3, color: '#d6a419' });
      P.tag('鼓皮|Skin', all, [-0.3, 0.4, D / 2 + 0.02]); P.tag('双层铜钹|Double jingles', all, [0, R + 0.12, 0]); P.tag('镶嵌木圈|Inlaid wooden hoop', all, [R + 0.02, -0.25, 0.1]); P.tag('小轴|Pin', all, [Math.cos(PI / 2 + 8 * PI / 5) * R, Math.sin(PI / 2 + 8 * PI / 5) * R, 0.3], { from: 2, to: 2 });
    }
  });

  /* ================= DJEMBE ================= */
  var DB = { type: 'modal', p: [[1, 1, 0.55], [2.05, 0.28, 0.2], [3.4, 0.12, 0.1]], drop: [1.15, 0.035], strike: [0.4, 350, 0.012, 1], level: 0.3, len: 0.9 };
  var DT = { type: 'modal', p: [[4.6, 1, 0.24], [7.2, 0.45, 0.16], [9.9, 0.25, 0.1], [1, 0.2, 0.2]], strike: [0.45, 1400, 0.006, 1], level: 0.22, len: 0.5 };
  var DS = { type: 'modal', p: [[10.5, 1, 0.14], [14.3, 0.8, 0.12], [19, 0.7, 0.1], [25, 0.5, 0.08], [4.6, 0.25, 0.1]], strike: [0.9, 3200, 0.006, 1], level: 0.2, len: 0.4 };
  H.item({
    id: 'djembe', fam: 'perc', region: 'af', e: '🪘', n: '金贝鼓（非洲鼓）|Djembe',
    what: '西非的高脚杯形手鼓，用一整段树干挖成，蒙山羊皮，用绳子绷紧。只用两只手，就能打出低音、中音和爆裂般的高音。|A goblet-shaped hand drum from West Africa, carved from one piece of tree trunk, covered with goatskin and pulled tight with rope. Bare hands alone give a deep bass, a round tone and a cracking slap.',
    how: '手掌打中间，鼓身里的空气一起共鸣，像对着大瓶口吹气，发出低音。手指并拢打在边上，鼓皮自己振动，是圆圆的中音。手指放松甩在边上，只留下鼓皮又高又快的振动，就是清脆的“啪”。绳子绷得越紧，音越高。|A palm in the centre sets the air in the body booming, like blowing across a big bottle: the bass. Closed fingers at the edge let the skin itself sing: the tone. Loose, whipping fingers leave only the skin\'s fast, high vibrations: the crisp slap. The tighter the rope, the higher the sound.',
    nums: [['高度|Height', '约 60 cm|about 60 cm'], ['鼓面直径|Head', '约 30–38 cm|about 30–38 cm'], ['低音频率|Bass note', '约 65–80 Hz|about 65–80 Hz'], ['鼓皮|Skin', '山羊皮|goatskin']],
    when: '数百年前|several centuries ago', year: 1300, place: ['巴马科, 马里|Bamako, Mali', 12.64, -8.0],
    hist: '金贝鼓来自今天马里、几内亚一带的曼丁人，传说和铁匠有关，年代没有准确记载。它为婚礼、播种、收割和舞蹈伴奏。二十世纪五十年代起，几内亚的舞蹈团到世界各地演出，金贝鼓也就传遍了全球。|The djembe comes from the Mande peoples of today\'s Mali and Guinea. Tradition links it to blacksmiths; its exact age is not recorded. It accompanies weddings, sowing, harvest and dance. From the 1950s, touring dance companies from Guinea carried it around the world.',
    famous: ['《库库》（几内亚传统节奏）|Kuku (traditional rhythm from Guinea)', '婚礼和丰收舞的鼓乐|Wedding and harvest dance drumming', '学校和社区的鼓圈|Drum circles in schools and communities'],
    facts: ['一只金贝鼓能盖过一整队人的歌声，因为“啪”的高音特别穿透。|One djembe can be heard over a whole group of singers, because the slap cuts through.', '调音时把竖绳一格一格地绕结拉紧，会编出一排菱形花纹。|To tune it, players twist the vertical ropes one after another, which weaves a row of diamond shapes.'],
    care: '不演奏时盖上鼓面，别晒太阳，也别放在车里：太热皮会突然裂开。打鼓前先摘下戒指。|Cover the head when not in use. Never leave it in the sun or a hot car: heat can split the skin. Take off your rings before you play.',
    quiz: [
      ['金贝鼓的低音要打在哪里？|Where do you strike for the bass?', ['鼓面中间|The middle of the head', '鼓脚|The foot', '绳子上|The ropes'], 0, '中间能推动鼓身里的空气。|The centre pushes the air inside the body.'],
      ['鼓身传统上怎样做？|How is the body traditionally made?', ['用铁皮卷|Rolled from tin', '用纸糊|Made of paper', '用一整段木头挖空|Carved from one log'], 2, '一整段树干挖成杯子形。|One piece of trunk is hollowed into a goblet.'],
      ['绳子拉紧以后，声音会怎样？|What happens when the rope is tightened?', ['变低|It gets lower', '变高|It gets higher', '没有声音|It goes silent'], 1, '鼓皮越绷，振动越快。|A tighter skin vibrates faster.']
    ],
    wiki: ['Djembe', '金貝鼓'], media: 'djembe',
    base: 38, voice: DB,
    pads: [
      { k: 'bass', n: '咚（低音，掌打中间）|Bass (palm, centre)', m: 38, v: DB },
      { k: 'tone', n: '嘟（中音，右手）|Tone (right)', v: DT },
      { k: 'tone2', n: '嘟（中音，左手）|Tone (left)', v: Object.assign({}, DT, { p: [[4.45, 1, 0.22], [7, 0.45, 0.15], [9.6, 0.25, 0.1], [1, 0.2, 0.2]], seed: 31 }) },
      { k: 'slap', n: '啪（高音，右手）|Slap (right)', v: DS },
      { k: 'slap2', n: '啪（高音，左手）|Slap (left)', v: Object.assign({}, DS, { p: [[10.1, 1, 0.13], [13.8, 0.8, 0.11], [18.4, 0.7, 0.09], [24, 0.5, 0.07]], seed: 33 }) },
      { k: 'mute', n: '嗒（按住的闷音）|Muted slap', v: { type: 'modal', p: [[5.2, 1, 0.05], [8.7, 0.8, 0.045], [13, 0.6, 0.035]], strike: [0.9, 1600, 0.008, 1], level: 0.18, len: 0.3 } },
      { k: 'flam', n: '嘟嘟（两手装饰音）|Flam (both hands)', v: Object.assign({}, DT, { level: 0.22, len: 0.6, mix: [{ at: 0.045, g: 1.1, v: DT }] }) }
    ],
    adj: { kind: 'skin', n: '绳子松紧（鼓皮张力）|Rope tension (skin)' },
    tune: { n: '节奏示范|Rhythm demo', bpm: 108, seq: 'bass:.5 -:.25 tone:.25 tone2:.5 slap:.5 bass:.5 tone:.25 tone2:.25 slap:.5 slap2:.5 bass:.5 -:.25 tone:.25 tone2:.5 slap:.5 bass:.25 bass:.25 tone:.25 tone2:.25 slap:.5 mute:.5 flam:.5 tone:.25 tone2:.25 tone:.25 tone2:.25 slap:.5 bass:.5 slap2:.25 slap:.25 bass:1' },
    chain: ['手掌拍打|Hands strike', '鼓皮振动|Skin', '鼓身空气|Air in the body', '声音传出|Sound', '拉紧绳子|Tighten the rope'],
    view: { cam: [0.7, 4.0, 5.4], at: [0, 1.42, 0.1] },
    steps: [
      { c: '双手放松，轮流拍。掌心打中间是低音，手指打边上是中音和高音。|Loose hands take turns. The palm in the centre gives the bass; fingers at the edge give tone and slap.', chain: 0 },
      { c: '山羊皮只有薄薄一层。打中间时整张皮一起动，打边上时皮分成好几块快速振动。|The goatskin is thin. A centre hit moves all of it; an edge hit makes it vibrate quickly in several patches.', chain: 1, cam: [0.7, 4.3, 3.0], at: [0, 2.55, 0.15] },
      { c: '鼓身挖空成杯子形。空气（蓝点）从宽宽的“杯子”挤进细管再冲出来，低音就变得很强。|The body is hollowed like a goblet. Air (blue dots) squeezes from the wide bowl through the narrow pipe, which makes the bass strong.', chain: 2, xray: true, cam: [0.6, 2.7, 6.0], at: [0, 1.35, 0] },
      { c: '中音和高音从鼓面传出；低音从底下的开口传出，所以要把鼓倾斜一点，别堵住。|Tones and slaps leave from the head. The bass leaves through the open foot, so players tilt the drum to keep it clear.', chain: 3 },
      { c: '绳子把铁圈往下拉，皮就绷紧，音就变高。拉动滑块听一听！|The rope pulls the iron rings down, the skin tightens and the pitch rises. Move the slider and listen!', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat, rope = K.m.matte('#e9e4d2'), rope2 = K.m.matte('#2e6b4a');
      K.stage({ paint: '#ecdfc9', floor: '#9b6a45', kind: 'rug', rug: '#b0632a', trim: '#f1d08a' });
      var g = K.group([0, 0.12, 0]); g.rotation.set(0.2, 0.3, 0.05); g.position.z = -0.2;
      var body = P.paint(1024, 1024, function (c, w, h) {
        c.fillStyle = '#7a4320'; c.fillRect(0, 0, w, h);
        for (var i = 0; i < 420; i++) { c.strokeStyle = i % 3 ? 'rgba(35,14,4,' + rnd(i) * 0.45 + ')' : 'rgba(215,145,80,' + rnd(i) * 0.3 + ')'; c.lineWidth = 1 + rnd(i + 4) * 3; var x = rnd(i + 1) * w; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 10, h * 0.3, x - 12, h * 0.7, x + 4, h); c.stroke(); }
        /* carved bands near the foot (canvas bottom = foot) */
        function band(y, k) { c.fillStyle = '#3a1a0a'; c.fillRect(0, y, w, k); c.fillStyle = '#c98d4e'; for (var i = 0; i < 24; i++) { var s = w / 24; c.beginPath(); c.moveTo(i * s + s / 2, y + 5); c.lineTo(i * s + s - 5, y + k / 2); c.lineTo(i * s + s / 2, y + k - 5); c.lineTo(i * s + 5, y + k / 2); c.fill(); c.fillStyle = '#3a1a0a'; c.beginPath(); c.arc(i * s + s / 2, y + k / 2, k * 0.13, 0, 7); c.fill(); c.fillStyle = '#c98d4e'; } c.fillRect(0, y - 9, w, 5); c.fillRect(0, y + k + 4, w, 5); }
        band(900, 60); band(790, 60);
        for (i = 0; i < 48; i++) { c.strokeStyle = '#3a1a0a'; c.lineWidth = 6; c.beginPath(); c.moveTo(i * w / 48, 780); c.lineTo(i * w / 48 + w / 96, 730); c.lineTo((i + 1) * w / 48, 780); c.stroke(); }
      }, { roughness: 0.42, clearcoat: 0.35 });
      var h = 2.62, prof = P.prof([[0.52, 0], [0.47, 0.1], [0.41, 0.5], [0.36, 0.95], [0.4, 1.18], [0.58, 1.45], [0.73, 1.8], [0.79, 2.2], [0.77, h]], 60), rad = radOf(prof);
      K.lathe(prof, body, null, { p: g, seg: 64, shell: true }); K.torus(0.515, 0.03, W.rosewood(), [0, 0.02, 0], { p: g, rx: PI / 2 });
      /* skin folded over the edge, held by two cloth-wrapped rings; third ring under the bowl */
      var top = K.group(null, { p: g });
      K.lathe([[0.75, h + 0.035], [0.79, h + 0.01], [0.81, h - 0.1], [0.82, h - 0.34]], W.skin('#cbb084'), null, { p: top, seg: 64 });
      K.torus(0.835, 0.038, rope2, [0, h - 0.2, 0], { p: top, rx: PI / 2 }); K.torus(0.84, 0.038, K.m.matte('#c8452b'), [0, h - 0.29, 0], { p: top, rx: PI / 2 });
      var yb = 1.32, rb = rad(yb) + 0.045; K.torus(rb, 0.038, K.m.matte('#c8452b'), [0, yb, 0], { p: g, rx: PI / 2 });
      var n = 24, i, pth = [], loops = [];
      for (i = 0; i < n; i++) { var a = i / n * PI * 2, d = PI / n; pth.push([a, h - 0.28, a + d, yb], [a + 2 * d, h - 0.28, a + d, yb]); loops.push(new T.Matrix4().compose(new T.Vector3(Math.cos(a) * 0.845, h - 0.245, Math.sin(a) * 0.845), new T.Quaternion(), new T.Vector3(1, 2.8, 1)), new T.Matrix4().compose(new T.Vector3(Math.cos(a + d) * (rb + 0.01), yb, Math.sin(a + d) * (rb + 0.01)), new T.Quaternion(), new T.Vector3(1, 2.2, 1))); }
      laces(P, function (y) { return Math.max(rad(y), H.lerp ? H.lerp(rb, 0.82, (y - yb) / (h - 0.28 - yb)) : rb + (0.82 - rb) * (y - yb) / (h - 0.28 - yb)); }, pth, 0.017, rope, { p: g }, 9);
      P.bake(new T.SphereGeometry(0.032, 8, 6), loops, rope, { p: g });
      /* the woven tuning rows (diamonds): more of them the tighter the drum */
      var rows = [0, 1, 2].map(function (q) { var l = [], y = 1.52 + q * 0.13, m = 60; for (var i = 0; i < m; i++) { var a = i / m * PI * 2, b = (i + 1) / m * PI * 2, y0 = y + (i % 2 ? 0.045 : -0.045), y1 = y + (i % 2 ? -0.045 : 0.045), r0 = Math.max(rad(y), rb + (0.82 - rb) * (y - yb) / (h - 0.28 - yb)) + 0.045; l.push([[Math.cos(a) * r0, y0, Math.sin(a) * r0], [Math.cos(b) * r0, y1, Math.sin(b) * r0]]); } return P.rods(l, 0.019, rope, { p: g }); });
      K.tube([[0.7, 1.55, 0.35], [0.82, 1.2, 0.4], [0.62, 0.8, 0.42], [0.5, 0.72, 0.2], [0.44, 0.8, 0]], 0.022, rope, { p: g });
      var hm = headMat(P, '#dcc69c', function (c, x, y, R) { var gr = c.createLinearGradient(x - R * 0.3, 0, x + R * 0.3, 0); gr.addColorStop(0, 'rgba(110,70,35,0)'); gr.addColorStop(0.5, 'rgba(100,62,30,.55)'); gr.addColorStop(1, 'rgba(110,70,35,0)'); c.fillStyle = gr; c.fillRect(0, 0, 512, 512); });
      var head = K.membrane([0, h + 0.04, 0], 0.77, hm, { p: g, amp: 0.1, ref: 'bass', damp: 2.8 });
      [['tone', 0], ['slap', 1], ['slap2', 2], ['tone2', 3]].forEach(function (q) { var t = K.torus(0.66, 0.1, W.skin(), [0, h + 0.06, 0], { p: g, rx: PI / 2, arc: PI / 2, cast: false }); t.rotation.set(PI / 2, 0, [0, -PI / 2, PI, PI / 2][q[1]]); t.visible = false; K.play(t, q[0]); });
      var y = h + 0.07, rh = P.palm({ p: g, tip: [0.2, y, 0.15], dir: [0.55, 0.25, 0.85], len: 0.75, s: 1.05, lift: 0.6 }), lh = P.palm({ p: g, tip: [-0.3, y, 0.25], dir: [-0.55, 0.25, 0.85], len: 0.75, s: 1.05, lift: 0.6, left: true });
      K.onHit(function (pad) {
        var k = pad.k, L = k === 'tone2' || k === 'slap2' || k === 'mute', q = L ? lh : rh, s = L ? -1 : 1;
        q.moveTo(k === 'bass' ? [0.05, y, -0.12] : k.indexOf('slap') === 0 ? [s * 0.3, y, 0.12] : [s * 0.33, y, 0.3]); q.strike(k === 'mute' ? 0.25 : 0.07);
        if (k === 'mute') rh.strike(0.3); if (k === 'flam') { lh.moveTo([-0.33, y, 0.3]); lh.strike(0.12); }
        head.hit(k === 'bass' ? 1 : k === 'mute' ? 0.35 : 0.6);
      });
      K.on(function () { top.position.y = -(S.adj - 1) * 0.08; rows.forEach(function (r, i) { r.visible = S.adj > 0.75 + i * 0.22; }); });
      K.air([[0, 0.05, 0], [0, 1.2, 0], [0, 2.5, 0]], 0.33, { p: g, waves: 1, n: 260, size: 0.11 }); K.air([[0, 1.65, 0], [0, 2.5, 0]], 0.68, { p: g, waves: 1, n: 220, size: 0.11 });
      K.sound([0, h + 0.1, 0], { p: g, axis: 'y', move: [0, 0.8, 0], r0: 0.3, r1: 1.1 }); K.sound([0, 0.0, 0], { p: g, axis: 'y', move: [0, 0.02, 0], r0: 0.5, r1: 1.5, color: '#c0567a' });
      P.tag('山羊皮|Goatskin', g, [-0.3, h + 0.05, -0.35]); P.tag('拉紧的绳子|Tension ropes', g, [-0.72, 1.95, 0.4]); P.tag('铁圈|Iron rings', g, [0.75, h - 0.25, 0.4], { from: 4 }); P.tag('挖空的木身|Hollow wooden body', g, [0.3, 0.9, 0.3], { from: 2, to: 3 });
    }
  });
})();
