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

  /* ================= KOMPANG ================= */
  H.item({
    id: 'kompang', fam: 'perc', region: 'sea', e: '🪘', n: '康邦鼓|Kompang',
    what: '马来西亚最常见的手鼓：一个浅浅的木框，一面蒙着羊皮。婚礼上迎接新人时，一群人一起打。|Malaysia\'s best-known hand drum: a shallow wooden frame with goatskin on one side. Groups play it together to welcome the bride and groom at weddings.',
    how: '一只手托着鼓框，另一只手拍羊皮。手指并拢拍中间，整张皮一起动，发出低沉的“bum”；手指张开拍边上，皮上出现很多小波纹，发出清脆的“pak”。背面是开的，声音可以直接传出去。在皮和木框之间塞一圈藤条（sedak），皮就绷得更紧，音更高。|One hand holds the frame, the other strikes the goatskin. Closed fingers near the middle move the whole skin and give a low "bum"; open fingers at the edge make many small ripples and a crisp "pak". The back is open, so sound leaves both ways. A strip of rattan (sedak) pushed between skin and frame makes the skin tighter and the note higher.',
    nums: [['直径|Diameter', '约 22–40 cm|about 22–40 cm'], ['鼓面|Head', '1 张羊皮|1 goatskin'], ['一队人数|Group', '常见十几到几十人|often a dozen or more'], ['音高|Pitch', '两种音：bum 和 pak|two sounds: bum and pak']],
    when: '数百年前随商人传入|brought by traders some centuries ago', year: 1400, place: ['麻坡, 柔佛, 马来西亚|Muar, Johor, Malaysia', 2.04, 102.57],
    hist: '一般认为，康邦鼓与中东和印度的手鼓有关，随商人和传教士来到马来群岛。今天在马来西亚、新加坡和印尼，婚礼、迎宾和宗教庆典都能听到它。|It is generally thought to be related to frame drums of the Middle East and India that came to the Malay world with traders and teachers. Today it is heard at weddings, welcomes and religious celebrations in Malaysia, Singapore and Indonesia.',
    famous: ['马来婚礼迎新人|Malay wedding processions', '哈德拉（Hadrah）合唱与鼓乐|Hadrah singing with drums', '国庆和欢迎仪式|National Day and welcome ceremonies'],
    facts: ['一群人分成几组打不同的节奏，拼在一起就变得又密又热闹。|Players split into parts with different rhythms that lock together into one busy pattern.', '不用时鼓皮会变松，演奏前塞进藤条就能调紧。|The skin slackens at rest; pushing in the rattan strip tightens it before playing.'],
    care: '用完把藤条取出来，让羊皮休息。保持干燥，不要晒太阳，也不要用尖物碰皮。|Take the rattan strip out after playing to rest the skin. Keep it dry, out of strong sun and away from sharp things.',
    quiz: [
      ['“sedak”藤条有什么用？|What does the "sedak" rattan strip do?', ['当鼓槌|It is a drumstick', '把鼓皮撑紧|It tightens the skin', '做装饰|It is decoration'], 1, '塞进去把皮顶紧，音就变高。|Pushed under the skin, it adds tension and raises the note.'],
      ['拍鼓面中间会得到什么声音？|What do you get near the middle?', ['低沉的 bum|A low "bum"', '尖尖的 pak|A sharp "pak"', '没有声音|No sound'], 0, '整张皮一起动，声音就低。|The whole skin moves together, so it is low.'],
      ['康邦鼓有几张皮？|How many skins does a kompang have?', ['两张|Two', '三张|Three', '一张|One'], 2, '背面是开口的。|The back is open.']
    ],
    wiki: ['Kompang (Malay)', '康邦鼓'], media: 'kompang Malaysia drum',
    base: 52,
    voice: { type: 'modal', p: [[1, 1, 0.5], [1.59, 0.45, 0.3], [2.14, 0.35, 0.22], [2.65, 0.2, 0.16], [3.5, 0.1, 0.1]], drop: [1.12, 0.04], strike: [0.25, 900, 0.01, 1], level: 0.25 },
    pads: [
      { k: 'bum', n: 'Bum（低）|Bum (low)' },
      { k: 'pak', n: 'Pak（脆）|Pak (crisp)', v: { type: 'modal', p: [[1, 0.2, 0.2], [2.14, 0.7, 0.2], [2.92, 1, 0.2], [4.1, 0.9, 0.17], [5.4, 0.7, 0.13], [7.2, 0.5, 0.09], [9.3, 0.3, 0.06]], strike: [0.8, 2600, 0.007, 1] } },
      { k: 'tak', n: '指尖轻点|Fingertip tap', v: { type: 'modal', p: [[2.14, 0.5, 0.12], [2.92, 0.8, 0.12], [4.1, 0.8, 0.1], [6.2, 0.5, 0.07]], strike: [0.4, 3200, 0.004, 1], level: 0.12 } }
    ],
    adj: { kind: 'skin' },
    tune: { n: '节奏示范（婚礼风格）|Rhythm demo (wedding style)', bpm: 116, seq: 'bum pak:.5 pak:.5 bum pak bum:.5 bum:.5 pak:.5 tak:.5 bum pak bum pak:.5 pak:.5 bum pak bum:.5 tak:.5 pak:.5 pak:.5 bum:.5 pak:.5 bum bum pak:2' },
    chain: ['手掌拍皮|Hand strikes', '羊皮振动|Skin vibrates', '浅木框与空气|Shallow frame', '前后都出声|Sound both ways', '藤条调紧|Rattan tightens'],
    view: { cam: [1.3, 2.5, 6.0], at: [0.1, 1.65, 0] },
    steps: [
      { c: '左手托住木框，右手拍羊皮。|The left hand holds the frame and the right hand strikes the skin.', chain: 0 },
      { c: '羊皮一鼓一陷，波纹从手掌下面跑开。|The skin dips and bulges, with ripples running out from under the hand.', chain: 1, cam: [1.4, 2.7, 4.1], at: [0, 1.9, 0] },
      { c: '木框很浅，背面开着。看那圈藤条 sedak：它塞在皮和木头之间，把皮撑紧。|The frame is shallow and open behind. See the ring of rattan, the sedak: tucked between skin and wood, it keeps the skin tight.', chain: 2, xray: true, cam: [2.3, 2.9, 4.0], at: [0, 1.85, 0] },
      { c: '声音从前面的皮和后面的开口一起传出去，很响亮，适合在室外打。|Sound leaves from the skin in front and the open back together: loud enough for outdoors.', chain: 3, cam: [3.4, 2.6, 5.0], at: [0.1, 1.7, 0] },
      { c: '试试 bum、pak 和指尖轻点，再把鼓皮调紧，听听音怎样变高。|Try bum, pak and the fingertip tap, then tighten the skin and hear it rise.', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat, brass = W.brass({ roughness: 0.32 });
      K.stage({ paint: '#dfe8e4', floor: '#a8764a', kind: 'rug', rug: '#1f5a4c', trim: '#e6c069' });
      var wood = P.paint(1024, 128, function (g, w, h) { g.fillStyle = '#c98b46'; g.fillRect(0, 0, w, h); for (var i = 0; i < 260; i++) { g.strokeStyle = i % 3 ? 'rgba(110,60,15,' + rnd(i) * 0.4 + ')' : 'rgba(250,205,130,' + rnd(i) * 0.35 + ')'; g.lineWidth = 0.6 + rnd(i + 4) * 1.6; var y = rnd(i + 1) * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 5, w * 0.6, y - 5, w, y); g.stroke(); } }, { roughness: 0.35 });
      function kom(R, parent, front) {
        var d = R * 0.34, g = K.group(null, { p: parent });
        K.lathe([[R * 0.8, -d], [R * 0.86, -d * 1.02], [R * 0.9, -d * 0.9], [R * 0.97, -d * 0.3], [R, 0], [R * 0.985, d * 0.06], [R * 0.93, 0.0], [R * 0.9, -d * 0.35], [R * 0.82, -d * 0.9], [R * 0.8, -d]], wood, null, { p: g, seg: 72, shell: front });
        K.torus(R * 0.915, R * 0.012, W.rosewood(), [0, -d * 0.62, 0], { p: g, rx: PI / 2 });
        /* skin folded over the edge, brass nails */
        K.lathe([[R * 0.98, d * 0.1], [R * 1.012, d * 0.05], [R * 1.012, -d * 0.24]], W.skin('#e9d8b4'), null, { p: g, seg: 72 });
        P.studs(R * 1.015, -d * 0.14, front ? 40 : 30, R * 0.022, brass, { p: g });
        return { g: g, d: d };
      }
      var dr = K.group([0, 1.95, 0]); dr.rotation.set(1.08, 0, 0.0); var R = 1.12;
      var k1 = kom(R, dr, true);
      var skin = K.membrane([0, k1.d * 0.1, 0], R * 0.99, headMat(P, '#ecdcba', function (g, x, y) { g.fillStyle = 'rgba(120,80,40,.13)'; g.beginPath(); g.ellipse(x, y + 30, 26, 220, 0.12, 0, 7); g.fill(); blob(g, x + 25, y + 30, 90, 'rgba(120,85,45,.10)'); }), { p: dr, amp: 0.12, ref: 'bum', damp: 3.4 });
      var edge = K.torus(R * 0.82, 0.14, W.skin(), [0, 0.02, 0], { p: dr, rx: PI / 2, cast: false }); edge.visible = false; K.play(edge, 'pak');
      /* rattan tightening strip, seen in X-ray and on the second drum */
      var sed = K.onlyXray(K.group(null, { p: dr })); K.torus(R * 0.9, 0.035, W.bamboo('#caa24e'), [0, -0.035, 0], { p: sed, rx: PI / 2, arc: PI * 1.94 });
      K.air([[0, 0.02, 0], [0, -0.5, 0]], 0.85, { p: dr, waves: 1, n: 380, size: 0.12 });
      /* left hand holding the lower-left rim */
      var lh = K.group([-0.72, 0.02, 0.83], { p: dr }); var lhh = K.hand([0, 0, 0], { pose: 'curl', p: lh, s: 1.05, left: true }); lh.rotation.set(0, -PI / 2 - 0.72, 0); lhh.rotation.z = -0.15;
      var ps = P.palm({ p: dr, tip: [-0.1, k1.d * 0.12, 0.05], dir: [0.8, 0.12, 0.55], len: 0.75, s: 1.15, lift: 0.75 });
      K.onHit(function (pad) {
        var t = { bum: [-0.08, 0.08], pak: [0.38, 0.12], tak: [0.55, 0.05] }[pad.k] || [0, 0]; ps.moveTo([t[0], k1.d * 0.12, t[1]]); ps.strike(); skin.hit({ bum: 1, pak: 0.5, tak: 0.2 }[pad.k] || 1);
      });
      /* the second kompang leans on a stool, showing its open back */
      var b = K.group([-1.28, 0.53, -0.75]); b.rotation.set(-1.15, 0, 0.35); var k2 = kom(0.6, b, false);
      K.mesh(new T.CircleGeometry(0.57, 40), W.skin('#dcc598', { side: T.DoubleSide }), [0, 0.01, 0], { p: b, rx: -PI / 2 });
      K.torus(0.54, 0.02, W.bamboo('#caa24e'), [0, -0.025, 0], { p: b, rx: PI / 2, arc: PI * 1.92 });
      K.box(0.9, 0.5, 0.35, W.teak(), [-1.38, 0.25, -1.15]);
      K.sound([0, 2.05, 0.2], { move: [0, 0.75, 1.3], r0: 0.4, r1: 1.4 }).forEach(function (r) { r.rotation.x = -0.5; });
      K.sound([0, 1.8, -0.3], { move: [0, -0.6, -1.1], r0: 0.4, r1: 1.3, color: '#c0567a' }).forEach(function (r) { r.rotation.x = -0.5; });
      P.tag('羊皮|Goatskin', dr, [-0.55, 0.1, -0.5]);
      P.tag('铜钉|Brass nails', dr, [0.9, 0, 0.62], { to: 1 });
      P.tag('藤条 sedak|Rattan sedak', dr, [-0.95, -0.03, 0.1], { xray: true });
      P.tag('背面是空的|Open back', b, [0, -0.2, 0], { from: 0, to: 0 });
      P.tag('木框|Wooden frame', dr, [1.0, -0.25, 0], { from: 2 });
    }
  });

  /* ================= GENDANG ================= */
  H.item({
    id: 'gendang', fam: 'perc', region: 'sea', e: '🥁', n: '马来双面鼓|Gendang',
    what: '横着放的木桶形双面鼓，用藤条拉紧鼓皮。马来西亚的皮影戏、武术 silat 和传统舞蹈都用它带节奏。|A barrel drum laid on its side with a skin at each end, tightened with rattan. It leads the rhythm for Malaysian shadow puppets, silat and traditional dance.',
    how: '两只手分别拍两头的皮。一头大、皮松，声音低；另一头小、皮紧，声音高。拍一边时，鼓里的空气会推动另一边的皮，所以两张皮互相“说话”。V 字形的藤条把两头的皮箍在一起，拉得越紧，音越高。|Each hand plays one end. The larger, looser skin is low; the smaller, tighter one is high. When one skin is hit, the air inside pushes the other, so the two "talk" to each other. V-shaped rattan laces pull both skins together: the tighter they are, the higher the note.',
    nums: [['长度|Length', '约 40–60 cm|about 40–60 cm'], ['鼓面|Heads', '2 张，一大一小|2, one larger'], ['一对|Pair', '大的叫 ibu（妈妈），小的叫 anak（孩子）|ibu (mother) and anak (child)'], ['音高|Pitch', '两头不同|differs at each end']],
    when: '数百年以上|many centuries old', year: 1300, place: ['哥打巴鲁, 吉兰丹, 马来西亚|Kota Bharu, Kelantan, Malaysia', 6.12, 102.24],
    hist: '印度、爪哇和马来半岛之间很早就有来往，横放的双面鼓在这一带有许多亲戚，例如爪哇的 kendang。在吉兰丹，gendang 是皮影戏和玛咏（Mak Yong）乐队的核心。|India, Java and the Malay Peninsula were long in contact, and drums laid on their side have many cousins here, such as the Javanese kendang. In Kelantan the gendang is at the heart of shadow-play and Mak Yong bands.',
    famous: ['吉兰丹皮影戏（Wayang Kulit）|Wayang Kulit Kelantan (shadow play)', '马来武术 Silat 伴奏|Music for silat', '玛咏舞剧（Mak Yong）|Mak Yong dance theatre'],
    facts: ['一对 gendang 两个人打，节奏一问一答，拼成一条。|Two players on a pair share one pattern like question and answer.', '鼓身常用菠萝蜜树等硬木挖成。|The body is often hollowed from a hardwood such as jackfruit.'],
    care: '保持干燥通风，不要长时间晒太阳。藤条松了请师傅重新拉紧。|Keep it dry and airy and out of long sun. Have loose rattan re-tightened by a maker.',
    quiz: [
      ['哪一头声音比较低？|Which end sounds lower?', ['小的那头|The small end', '大的那头|The large end', '两头都一样|Both the same'], 1, '皮又大又松，振动比较慢。|A larger, looser skin vibrates more slowly.'],
      ['藤条是做什么用的？|What is the rattan for?', ['把鼓皮拉紧|To pull the skins tight', '让人提着走|To carry it', '发出沙沙声|To rattle'], 0, 'V 字形藤条连着两头的皮。|The V-shaped laces join the two skins.'],
      ['“ibu”和“anak”是什么意思？|What do "ibu" and "anak" mean?', ['左和右|Left and right', '快和慢|Fast and slow', '妈妈和孩子|Mother and child'], 2, '大鼓是妈妈，小鼓是孩子。|The big drum is the mother, the small one the child.']
    ],
    wiki: ['Kendang', '甘当鼓'], media: 'gendang Malay drum',
    base: 45,
    voice: { type: 'modal', p: [[1, 1, 0.7], [1.55, 0.5, 0.4], [2.1, 0.4, 0.3], [2.7, 0.22, 0.2], [3.6, 0.12, 0.14]], drop: [1.18, 0.06], strike: [0.2, 700, 0.012, 1], level: 0.26 },
    pads: [
      { k: 'dung', n: 'Dung（大头，低）|Dung (large end)' },
      { k: 'pak', n: 'Pak（大头，拍边）|Pak (large end slap)', v: { type: 'modal', p: [[1.55, 0.4, 0.16], [2.7, 1, 0.16], [3.9, 0.9, 0.13], [5.6, 0.6, 0.1], [8, 0.4, 0.06]], strike: [0.8, 1800, 0.008, 1] } },
      { k: 'ting', n: 'Ting（小头，亮）|Ting (small end, ringing)', v: { type: 'modal', p: [[2.5, 1, 0.55], [3.9, 0.4, 0.35], [5.3, 0.3, 0.25], [7, 0.15, 0.15]], drop: [1.05, 0.03], strike: [0.25, 2200, 0.006, 1] } },
      { k: 'cak', n: 'Cak（小头，短）|Cak (small end, short)', v: { type: 'modal', p: [[2.7, 0.4, 0.1], [5.3, 0.9, 0.1], [7.4, 0.8, 0.08], [10.5, 0.5, 0.05]], strike: [0.9, 3000, 0.006, 1] } }
    ],
    adj: { kind: 'skin' },
    tune: { n: '节奏示范（silat 风格）|Rhythm demo (silat style)', bpm: 112, seq: 'dung ting:.5 ting:.5 dung cak dung:.5 ting:.5 ting:.5 pak:.5 dung:2 dung ting:.5 cak:.5 dung:.5 dung:.5 ting cak:.5 cak:.5 ting:.5 pak:.5 dung ting dung:2' },
    chain: ['双手拍两头|Two hands', '两张皮振动|Two skins vibrate', '鼓身空气|Air inside', '声音传出|Sound', '藤条拉紧|Rattan laces'],
    view: { cam: [0.7, 2.8, 5.9], at: [0, 1.15, 0] },
    steps: [
      { c: '鼓横放着，左手拍一头，右手拍另一头。|The drum lies on its side. One hand plays each end.', chain: 0 },
      { c: '大的一头皮松，动得慢，声音低；小的一头皮紧，动得快，声音高。|The large skin is loose and slow, so it is low. The small one is tight and quick, so it is high.', chain: 1, cam: [3.6, 2.2, 3.4], at: [0.3, 1.2, 0] },
      { c: '木头被挖成空心，中间鼓。里面的空气把两张皮连在一起，互相推动。|The wood is hollowed out, fat in the middle. The air inside links the skins so they push each other.', chain: 2, xray: true, cam: [1.0, 2.5, 4.9], at: [0, 1.2, 0] },
      { c: '声音从两头往左右传出去。|Sound leaves from both ends, left and right.', chain: 3 },
      { c: '点四个按钮试试，再调鼓皮张力：就像把藤条拉紧。|Try the four buttons, then change the skin tension: it is like pulling the rattan tighter.', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat;
      K.stage({ paint: '#ece0c8', floor: '#8f6340', kind: 'rug', rug: '#6d2f2a', trim: '#e0b45e' });
      var all = K.group([0, 1.22, 0]); all.rotation.y = -0.42;
      var ax = K.group(null, { p: all, rz: -PI / 2 }); /* drum axis: local +y points to the right (small end) */
      var wood = P.paint(512, 512, function (g, w, h) { g.fillStyle = '#9a5a26'; g.fillRect(0, 0, w, h); for (var i = 0; i < 260; i++) { g.strokeStyle = i % 3 ? 'rgba(66,30,8,' + rnd(i) * 0.5 + ')' : 'rgba(230,170,95,' + rnd(i) * 0.35 + ')'; g.lineWidth = 0.8 + rnd(i + 4) * 2.4; var x = rnd(i + 1) * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd(i) * 24 - 12, h * 0.3, x - rnd(i + 2) * 24 + 12, h * 0.6, x, h); g.stroke(); } }, { roughness: 0.3 });
      var L = 1.28, prof = P.prof([[0.74, -L], [0.83, -0.75], [0.87, -0.2], [0.8, 0.4], [0.66, 0.95], [0.57, L]], 44), rad = radOf(prof);
      K.lathe(prof, wood, null, { p: ax, seg: 60, shell: true });
      var rat = W.bamboo('#d9b565'), skinB = headMat(P, '#e8d3a6', function (g, x, y) { blob(g, x, y, 120, 'rgba(110,75,35,.16)'); blob(g, x, y, 70, 'rgba(90,55,25,.14)'); });
      /* ends: skin lapped over a hoop, bound with rattan */
      [[-L, 0.74, -1], [L, 0.57, 1]].forEach(function (e) {
        var s = e[2];
        K.lathe([[e[1] * 0.98, e[0] + s * 0.035], [e[1] * 1.07, e[0] + s * 0.02], [e[1] * 1.11, e[0] - s * 0.06], [e[1] * 1.09, e[0] - s * 0.17]], W.skin('#dcc08a'), null, { p: ax, seg: 60 });
        K.torus(e[1] * 1.1, 0.034, rat, [0, e[0] - s * 0.05, 0], { p: ax, rx: PI / 2 }); K.torus(e[1] * 1.115, 0.026, rat, [0, e[0] - s * 0.12, 0], { p: ax, rx: PI / 2 });
      });
      var big = K.membrane([0, -L - 0.035, 0], 0.73, skinB, { p: ax, amp: 0.1, ref: 'dung', damp: 2.8 });
      var small = K.membrane([0, L + 0.035, 0], 0.56, skinB, { p: ax, amp: 0.07, ref: 'ting', damp: 3.2 });
      [[-L - 0.02, 0.64, 'pak'], [L + 0.02, 0.48, 'cak']].forEach(function (e) { var t = K.torus(e[1], 0.08, W.skin(), [0, e[0], 0], { p: ax, rx: PI / 2, cast: false }); t.visible = false; K.play(t, e[2]); });
      /* rattan lacing in V shapes, with a waist band that can slide to tighten it */
      var n = 18, pth = []; for (var i = 0; i < n; i++) { var a = i / n * PI * 2, b = a + PI / n, c = a + 2 * PI / n; pth.push([a, -L + 0.13, b, L - 0.13], [b, L - 0.13, c, -L + 0.13]); }
      laces(P, rad, pth, 0.02, rat, { p: ax }, 9);
      var band = K.group(null, { p: ax }); [0, 0.05, 0.1].forEach(function (y) { K.torus(0.865, 0.022, rat, [0, y - 0.05, 0], { p: band, rx: PI / 2 }); });
      /* low wooden cradle */
      [-0.72, 0.62].forEach(function (x) {
        var r = rad(x) + 0.04;
        K.body(K.smooth([[-0.85, -1.18], [-0.6, -1.2], [-0.4, -1.03], [0.4, -1.03], [0.6, -1.2], [0.85, -1.18], [0.83, -0.9], [0.78, -0.45], [0.66, -0.34], [r * 0.7, -r * 0.72], [r * 0.38, -r * 0.93], [0, -r], [-r * 0.38, -r * 0.93], [-r * 0.7, -r * 0.72], [-0.66, -0.34], [-0.78, -0.45], [-0.83, -0.9]], 110), 0.13, W.rosewood(), W.rosewood(), [x, 0, 0], { p: all, ry: PI / 2, uv: 0.8 });
      });
      K.cyl(0.045, 0.045, 1.35, W.rosewood(), [-0.05, -1.0, 0.45], { p: all, rz: PI / 2 }); K.cyl(0.045, 0.045, 1.35, W.rosewood(), [-0.05, -1.0, -0.45], { p: all, rz: PI / 2 });
      var rh = P.palm({ p: all, tip: [L + 0.05, 0.05, 0.05], dir: [0.12, 0.5, 0.85], n: [1, 0, 0], len: 0.7, s: 1.05, lift: 0.7 });
      var lh = P.palm({ p: all, tip: [-L - 0.05, 0.05, 0.05], dir: [-0.12, 0.5, 0.85], n: [-1, 0, 0], len: 0.7, s: 1.05, lift: 0.7, left: true });
      K.onHit(function (pad) {
        var bigEnd = pad.k === 'dung' || pad.k === 'pak', rim = pad.k === 'pak' || pad.k === 'cak', h = bigEnd ? lh : rh;
        h.moveTo([(bigEnd ? -1 : 1) * (L + 0.05), rim ? 0.28 : 0, rim ? 0.25 : 0.02]); h.strike();
        (bigEnd ? big : small).hit(rim ? 0.45 : 1); (bigEnd ? small : big).hit(rim ? 0.1 : 0.4);
      });
      K.on(function () { band.position.y = -0.25 + (S.adj - 1) * 0.55; var k = (rad(band.position.y) + 0.035) / 0.865; band.scale.set(k, 1, k); });
      K.air([[-L + 0.1, 0, 0], [L - 0.1, 0, 0]], 0.72, { p: all, waves: 1, n: 460, size: 0.13 });
      K.sound([L + 0.15, 0, 0], { p: all, axis: 'x', move: [0.9, 0, 0], r0: 0.3, r1: 1.0 }); K.sound([-L - 0.15, 0, 0], { p: all, axis: 'x', move: [-0.9, 0, 0], r0: 0.35, r1: 1.1, color: '#c0567a' });
      P.tag('大头（低）|Large end (low)', all, [-L, 0.62, 0.2]); P.tag('小头（高）|Small end (high)', all, [L, 0.6, 0.1]);
      P.tag('藤条|Rattan laces', all, [0.3, -0.2, 0.8]); P.tag('空心木身|Hollow wooden body', all, [-0.3, 0.5, 0.5], { from: 2, to: 2 });
      P.tag('收紧藤箍|Tightening band', band, [-0.4, 0, 0.8], { from: 4 });
    }
  });

  /* ================= ANGKLUNG ================= */
  var ANG = [[1, 1, 0.42], [2.0, 0.55, 0.34], [2.75, 0.16, 0.14], [4.02, 0.14, 0.12], [5.6, 0.07, 0.07]];
  function rattleVoice() { return { type: 'modal', p: ANG, strike: [0.22, 2400, 0.004, 1], level: 0.2, len: 1.5, mix: [0.085, 0.17, 0.255, 0.34, 0.425, 0.51, 0.595, 0.68, 0.765, 0.85].map(function (t, i) { return { at: t, sync: true, g: i > 8 ? 0.6 : 0.85 + (i % 2) * 0.12, v: { type: 'modal', p: ANG, strike: [0.25, 2400, 0.004, 1] } }; }) }; }
  var AN = [['C5', 72], ['D5', 74], ['E5', 76], ['F5', 77], ['G5', 79], ['A5', 81], ['B5', 83], ['C6', 84]];
  H.item({
    id: 'angklung', fam: 'perc', region: 'sea', e: '🎋', n: '昂格隆（摇竹）|Angklung',
    what: '用竹筒做成、靠摇动发声的乐器，来自印尼西爪哇。一个昂格隆只有一个音，一群人合作才能奏出一首歌。|A shaken instrument made of bamboo tubes from West Java, Indonesia. One angklung plays just one note, so a tune needs a whole group working together.',
    how: '摇动架子时，竹筒的脚在底部横竹的槽里左右碰撞，竹筒就像铃铛一样振动。每根竹筒上半截削成“舌头”，下半截是封底的空管，管里的空气和竹子的音一样高，会一起共鸣。两根竹筒相差八度，合起来声音又亮又暖。|When the frame is shaken, the feet of the tubes knock from side to side in slots of the base tube and make the bamboo ring. The upper half of each tube is cut to a tongue; the lower half is a closed pipe whose air is tuned to the same note and resonates with it. The two tubes are an octave apart, giving a bright, warm sound.',
    nums: [['每个的音|Notes each', '1 个（两三根竹筒，差八度）|1 (2–3 tubes in octaves)'], ['这里的音域|Range here', 'C5–C6'], ['材料|Material', '竹和藤|bamboo and rattan'], ['摇动|Shaking', '每秒约 10 次碰撞|about 10 knocks a second']],
    when: '数百年前|several centuries ago', year: 1500, place: ['万隆, 西爪哇, 印尼|Bandung, West Java, Indonesia', -6.90, 107.62],
    hist: '西爪哇的巽他人在稻米丰收的仪式中摇昂格隆，感谢稻谷女神。1938年前后，教师 Daeng Soetigna 做出了能奏 do re mi 的昂格隆，让它走进学校。2010年列入联合国教科文组织非遗名录。|The Sundanese of West Java shook angklung in rice-harvest rituals to thank the rice goddess. Around 1938 the teacher Daeng Soetigna made sets tuned to do-re-mi, which brought it into schools. UNESCO listed it in 2010.',
    famous: ['巽他丰收仪式音乐|Sundanese harvest ritual music', '学校昂格隆合奏团|School angklung ensembles', '全世界的民歌和古典小曲改编|Folk songs and light classics from around the world, arranged for angklung'],
    facts: ['几十个人一起奏一首歌，每个人只负责自己的那个音，要很专心！|Dozens of people can share one tune, each in charge of a single note. Everyone must pay attention!', '制作者一刀一刀削竹舌，边削边听，慢慢调准。|Makers shave the bamboo tongue little by little, listening until it is in tune.'],
    care: '挂在干燥通风的地方，防虫防霉。竹子会裂，不要摔也不要晒。|Hang it somewhere dry and airy, away from insects and mould. Bamboo splits: do not drop it or leave it in the sun.',
    quiz: [
      ['一个昂格隆能发几个音？|How many notes can one angklung play?', ['一个|One', '八个|Eight', '八十八个|Eighty-eight'], 0, '所以要很多人合作才能奏一首歌。|That is why a tune needs many people.'],
      ['怎样让昂格隆发声？|How do you play it?', ['吹|Blow it', '拉弓|Bow it', '摇动|Shake it'], 2, '摇动时竹筒脚碰撞横竹。|Shaking makes the feet knock in the slots.'],
      ['竹筒比较长，音会怎样？|What does a longer tube give?', ['更高的音|A higher note', '更低的音|A lower note', '同样的音|The same note'], 1, '管子长，竹子和空气都振动得慢。|In a longer tube, bamboo and air both vibrate more slowly.']
    ],
    wiki: ['Angklung', '昂格隆'], media: 'angklung',
    base: 76, voice: rattleVoice(),
    pads: AN.map(function (a) { return { k: a[0], n: a[0], m: a[1], dur: 0.9 }; }),
    adj: { kind: 'length', n: '竹筒长度|Tube length' },
    tune: { n: '《欢乐颂》（贝多芬）|Ode to Joy (Beethoven)', bpm: 92, seq: 'E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 E5:1.5 D5:.5 D5:2 E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 D5:1.5 C5:.5 C5:2' },
    chain: ['手摇架子|Hand shakes', '竹脚碰撞|Feet knock', '竹舌与空气柱|Tongue & air', '声音传出|Sound', '长短与音高|Length & pitch'],
    view: { cam: [1.1, 2.6, 7.4], at: [0, 1.98, 0] },
    steps: [
      { c: '一只手扶着，另一只手抓住底部的横竹，快快地左右摇。|One hand steadies the frame while the other grips the base tube and shakes it quickly from side to side.', chain: 0 },
      { c: '竹筒的脚在横竹的槽里左右碰撞，每秒约十次，“沙啦啦啦”。|The feet of the tubes knock to and fro in slots of the base tube, about ten times a second.', chain: 1, cam: [0.9, 1.3, 3.5], at: [0.3, 0.95, 0] },
      { c: '竹筒下半截是封了底的空管，里面的空气一起共鸣（蓝点）；上半截削成舌头，用来调音。|The lower half is a closed pipe whose air resonates (blue dots). The upper half is cut to a tongue to tune it.', chain: 2, xray: true, cam: [0.7, 1.6, 3.6], at: [0.4, 1.05, 0] },
      { c: '两根竹筒一高一低，差一个八度，声音合在一起传出来。|The two tubes sound an octave apart and their notes blend as they leave.', chain: 3 },
      { c: '每个昂格隆一个音。点不同的架子，合作奏一首歌吧！竹筒越短，音越高。|One note each. Tap different frames to share a tune! The shorter the tubes, the higher the note.', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat, bam = W.bamboo('#d8b468'), dk = W.bamboo('#9a6b35'), node = K.m.matte('#7a5426'), rope = W.felt('#2f2622');
      K.stage({ paint: '#dfe9dc', floor: '#a8764a', kind: 'wood' });
      function pole(a, b, r, m, o) { K.rod(a, b, r, m || dk, o); var A = V(a), B = V(b), n = Math.max(2, Math.round(A.distanceTo(B) / 0.55)); for (var i = 1; i < n; i++) { var p = A.clone().lerp(B, i / n), t = K.torus(r * 1.02, r * 0.14, node, null, { cast: false, p: o && o.p }); t.position.copy(p); t.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), B.clone().sub(A).normalize()); } }
      /* bamboo rack with two bars */
      [-1, 1].forEach(function (s) { pole([s * 1.86, 0.05, 0.42], [s * 1.86, 3.95, 0], 0.055); pole([s * 1.86, 0.05, -0.55], [s * 1.86, 3.5, 0.02], 0.045); pole([s * 1.86, 0.4, 0.38], [s * 1.86, 0.4, -0.45], 0.035); });
      [3.85, 1.98].forEach(function (y) { pole([-2.0, y, 0.06], [2.0, y, 0.06], 0.055); [-1, 1].forEach(function (s) { [0, 1, 2].forEach(function (i) { K.torus(0.075, 0.014, rope, [s * 1.86, y - 0.04 + i * 0.04, 0.04], { rx: PI / 2 + 0.6 }); }); }); });
      var A = {}, tubeM = W.bamboo('#e2c27c', { side: T.DoubleSide });
      /* one bamboo tube: closed pipe below, half cut away to a tongue above, two feet */
      function tube(p, x, y, h, r, sh) {
        var g = K.group([x, y, 0], { p: p }), b = K.group(null, { p: g }), cut = h * 0.44;
        K.cyl(r, r * 1.03, cut, tubeM, [0, cut / 2, 0], { p: b, open: true, shell: sh, seg: 26 });
        K.cyl(r * 0.97, r * 0.97, 0.02, node, [0, 0.03, 0], { p: b });
        /* tongue: back half of the tube, its cut edges curving in */
        var N = 14, M = 14, pos = [], uv = [], idx = []; for (var i = 0; i <= N; i++) { var v = i / N, half = PI / 2 * (v < 0.16 ? 2 - v / 0.16 * 1.05 : 0.95 - 0.12 * v); for (var j = 0; j <= M; j++) { var a = -PI / 2 + (j / M * 2 - 1) * half; pos.push(Math.cos(a) * r, cut + v * (h - cut), Math.sin(a) * r); uv.push(j / M * 0.5, v); } }
        for (i = 0; i < N; i++) for (j = 0; j < M; j++) { var k = i * (M + 1) + j; idx.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); }
        var ge = new T.BufferGeometry(); ge.setIndex(idx); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.computeVertexNormals(); K.mesh(ge, tubeM, null, { p: b });
        K.torus(r * 1.03, r * 0.1, node, [0, 0.035, 0], { p: b, rx: PI / 2, cast: false }); K.torus(r * 1.03, r * 0.07, node, [0, cut * 0.985, 0], { p: b, rx: PI / 2, cast: false, arc: PI * 2 });
        [-1, 1].forEach(function (s) { K.box(0.022, 0.13, r * 0.7, tubeM, [s * r * 0.6, -0.055, 0], { p: b, r: 0 }); });
        if (sh) K.air([[0, 0.05, 0], [0, cut, 0]], r * 0.9, { p: b, waves: 1, n: 60, size: 0.07 });
        return b;
      }
      AN.forEach(function (n, i) {
        var tier = i < 4 ? 0 : 1, c = i % 4, x = -1.38 + c * 0.92, top = tier ? 3.85 : 1.98, len = Math.pow(2, -(n[1] - 72) / 12 * 0.55), H1 = 1.0 * len + 0.1;
        var g = K.group([x, top - 0.12, 0.17]), y0 = -(H1 + 0.42), w = 0.68;
        /* frame: base tube with slots, three uprights, top bar; loops of cord on the rack */
        pole([-w / 2, y0, 0], [w / 2, y0, 0], 0.062, bam, { p: g }); [-1, 1].forEach(function (s) { K.cyl(0.05, 0.05, 0.005, node, [s * (w / 2 + 0.001), y0, 0], { p: g, rz: PI / 2 }); });
        [-w / 2 + 0.05, 0.075, w / 2 - 0.05].forEach(function (px, j) { K.rod([px, y0, -0.03], [px, j === 2 ? -0.32 : 0, -0.03], 0.019, dk, { p: g }); });
        K.rod([-w / 2 + 0.02, -0.02, -0.03], [0.1, -0.02, -0.03], 0.019, dk, { p: g }); K.rod([-w / 2 + 0.02, -0.36, -0.03], [w / 2 - 0.02, -0.36, -0.03], 0.017, dk, { p: g });
        [-w / 2 + 0.05, 0.075].forEach(function (px) { K.torus(0.085, 0.012, rope, [px, 0.08, -0.1], { p: g, ry: PI / 2 }); });
        var xr = i === 2 || i === 3 || i === 1;
        var t1 = tube(g, -0.125, y0 + 0.1, H1 + 0.12, 0.088, xr), t2 = tube(g, 0.205, y0 + 0.1, H1 * 0.62, 0.066, xr);
        [[-0.125, -0.06], [0.205, -(H1 * 0.38) - 0.12]].forEach(function (q) { K.torus(0.03, 0.011, rope, [q[0], Math.max(q[1], -0.4), -0.05], { p: g }); });
        K.text(n[0], 0.26, 0.13, [0.0, y0, 0.066], { p: g, color: '#5b2b12' });
        /* small red tassel */
        K.cyl(0.008, 0.035, 0.17, W.felt('#cf3429'), [-w / 2 - 0.01, y0 - 0.09, 0], { p: g });
        K.hitBox(0.8, H1 + 0.6, 0.35, [0, y0 / 2, 0.05], n[0], { p: g });
        A[n[0]] = { g: g, t1: t1, t2: t2, x: x, y: top - 0.12 + y0, a: 0, len: H1 };
      });
      var rh = K.group([0, 0, 0]); var hh = K.hand([0, 0, 0], { pose: 'curl', p: rh, s: 0.85 }); hh.position.set(0, 0.02, 0.02); var cur = 'E5';
      K.onHit(function (pad) { cur = pad.k; for (var k in A) if (k !== cur) A[k].a *= 0.2; if (A[cur]) A[cur].a = 1; });
      K.on(function () {
        for (var k in A) { var q = A[k]; if (k !== cur || S.hitT > 0.8) q.a *= Math.exp(-S.dt * 6); if (q.a < 0.01) q.a = 0; var ph = S.t * PI * 2 * (S.slow ? 1.6 : 5);
          var sx = Math.sin(ph) * q.a; q.g.position.x = q.x + sx * 0.05; q.g.rotation.z = sx * 0.035;
          q.t1.rotation.z = -Math.max(-0.5, Math.min(0.5, Math.sin(ph - 0.9) * 2)) * 0.09 * q.a; q.t2.rotation.z = -Math.max(-0.5, Math.min(0.5, Math.sin(ph - 1.1) * 2)) * 0.12 * q.a;
          q.t1.scale.y = q.t2.scale.y = H.clamp(S.adj, 0.75, 1.12); }
        var c = A[cur]; rh.position.set(c.g.position.x + 0.36, c.y + 0.02, 0.24);
      });
      var rings = K.waves([0, 0, 0], { n: 4, r0: 0.15, r1: 0.95, move: [0, 0.1, 0.9], color: '#e8740c', when: function (S) { return S.amp > 0.03; } });
      K.on(function () { var c = A[cur]; rings.forEach(function (r) { r.position.x += c.x; r.position.y += c.y + c.len * 0.55; r.position.z += 0.2; }); });
      P.tag('削出的竹舌|Cut tongue', A.E5.g, [-0.12, -0.35, 0.1], { from: 1, to: 2 });
      P.tag('封底竹筒|Closed tube', A.E5.g, [0.2, -A.E5.len, 0.12], { from: 2, to: 2 });
      P.tag('横竹与槽|Base tube with slots', A.E5.g, [0, -A.E5.len - 0.5, 0.1], { from: 1, to: 1 });
      K.label('长 = 低音|Long = low', [-1.38, 1.2, 0.3], { from: 4 }); K.label('短 = 高音|Short = high', [1.38, 3.3, 0.3], { from: 4 });
    }
  });

  /* ================= TABLA ================= */
  var NA = { type: 'modal', p: [[1, 0.55, 0.5], [2, 0.9, 0.75], [3, 1, 0.7], [4, 0.35, 0.35], [5, 0.2, 0.25]], strike: [0.4, 2600, 0.004, 1], level: 0.22 };
  var TIN = { type: 'modal', p: [[1, 1, 1.4], [2, 0.7, 0.9], [3, 0.25, 0.5], [4, 0.1, 0.3]], strike: [0.18, 1500, 0.006, 1], level: 0.2 };
  var GE = { type: 'modal', p: [[0.3, 1, 1.0], [0.6, 0.4, 0.45], [0.92, 0.25, 0.25], [1.4, 0.12, 0.15]], glide: [0.95, 1.22, 0.35], strike: [0.14, 400, 0.012, 1], level: 0.28 };
  H.item({
    id: 'tabla', fam: 'perc', region: 'in', e: '🪘', n: '塔布拉鼓|Tabla',
    what: '北印度的一对手鼓：右边是小木鼓 dayan，声音清亮有音高；左边是金属大鼓 bayan，低音会滑动。|A pair of hand drums from North India. The small wooden dayan on the right rings with a clear note; the larger metal bayan on the left has a bass that slides.',
    how: '鼓皮中间有一块黑色圆斑，是用铁粉和米糊一层层涂上去磨成的。它让中间变重，皮的几种振动刚好排成 1、2、3、4 倍，像琴弦一样，所以鼓声有清楚的音高。打 bayan 时用手掌根压着皮往前推，皮越绷越紧，低音就“呜”地往上滑。|The black spot is built up from many polished layers of iron powder and paste. It adds weight in the middle so the skin\'s vibrations line up at 1, 2, 3, 4 times, as on a string, and we hear a clear note. On the bayan the heel of the hand presses and slides forward, tightening the skin so the bass swoops up.',
    nums: [['Dayan 鼓面|Dayan head', '约 13–15 cm|about 13–15 cm'], ['Bayan 鼓面|Bayan head', '约 22–25 cm|about 22–25 cm'], ['Dayan 音高|Dayan pitch', '调到主音，这里是 D4|tuned to the tonic, here D4'], ['手法|Strokes', '十多种，各有念法|a dozen or more, each with a spoken name']],
    when: '约18世纪|about the 18th century', year: 1740, place: ['德里, 印度|Delhi, India', 28.65, 77.23],
    hist: '塔布拉的起源说法不一，一般认为今天的样子形成于十八世纪的德里，后来各地发展出不同流派。它为歌唱、西塔琴和卡塔克舞伴奏，也能独奏。|Its origins are debated, but the tabla as we know it took shape around Delhi in the 18th century, and different schools grew up in different cities. It accompanies singing, sitar and kathak dance, and also plays solos.',
    famous: ['十六拍 Teental 独奏|Solo in the 16-beat cycle Teental', '西塔琴与塔布拉的拉格演奏|Ragas for sitar and tabla', '宝莱坞歌曲和虔诚歌 bhajan|Film songs and bhajan devotional songs'],
    facts: ['学生先学“说鼓”：用嘴念 dha dhin dhin dha，再用手打。|Students first learn to speak the drums, reciting dha dhin dhin dha before playing it.', '用小锤敲皮边和木楔就能调音。|It is tuned by tapping the rim and the wooden pegs with a small hammer.'],
    care: '不要让黑斑碰到水。放在布圈上，用套子盖好。只用手指打，不用棍子。|Never let water touch the black spot. Rest the drums on their cloth rings and keep them covered. Play with fingers, not sticks.',
    quiz: [
      ['黑色圆斑有什么作用？|What does the black spot do?', ['让鼓声有清楚的音高|Gives a clear musical note', '只是好看|It is just pretty', '挡灰尘|Keeps dust off'], 0, '它让鼓皮中间变重，振动排得整齐。|It loads the middle so the vibrations line up.'],
      ['哪一个鼓声音低？|Which drum is low?', ['右边木头的 dayan|The wooden dayan', '左边金属的 bayan|The metal bayan', '两个一样|Both the same'], 1, 'bayan 更大，皮更松。|The bayan is bigger with a looser skin.'],
      ['演奏者怎样让低音往上滑？|How does the player make the bass slide up?', ['吹气|By blowing', '把鼓倒过来|By turning it over', '用手掌根压皮|By pressing with the heel of the hand'], 2, '压紧以后，皮的张力变大。|Pressing raises the tension of the skin.']
    ],
    wiki: ['Tabla', '塔布拉鼓'], media: 'tabla', rec: 'File:Tabla Solo, Mayank Bedekar.webm',
    base: 62, voice: TIN,
    pads: [
      { k: 'na', n: 'Na（右，边）|Na (right, rim)', m: 62, v: NA },
      { k: 'tin', n: 'Tin（右，轻响）|Tin (right, open)', m: 62, v: TIN },
      { k: 'te', n: 'Te（右，闷）|Te (right, damped)', v: { type: 'modal', p: [[1.1, 0.6, 0.07], [2.3, 0.9, 0.06], [3.7, 1, 0.05], [5.9, 0.6, 0.04]], strike: [0.8, 1900, 0.006, 1], level: 0.18 } },
      { k: 'ge', n: 'Ge（左，滑动低音）|Ge (left, sliding bass)', v: GE },
      { k: 'ke', n: 'Ke（左，闷拍）|Ke (left, flat slap)', v: { type: 'modal', p: [[0.5, 0.7, 0.07], [1.1, 1, 0.06], [1.9, 0.8, 0.05], [3.1, 0.6, 0.04]], strike: [0.9, 1000, 0.01, 1], level: 0.18 } },
      { k: 'dha', n: 'Dha（两手一起）|Dha (both: Na + Ge)', m: 62, v: Object.assign({}, NA, { level: 0.26, mix: [{ v: GE, g: 0.95 }] }) },
      { k: 'dhin', n: 'Dhin（两手一起）|Dhin (both: Tin + Ge)', m: 62, v: Object.assign({}, TIN, { level: 0.26, mix: [{ v: GE, g: 0.95 }] }) }
    ],
    adj: { kind: 'skin' },
    tune: { n: 'Teental 十六拍基本节奏（传统）|Teental, the 16-beat cycle (traditional)', bpm: 132, seq: 'dha dhin dhin dha dha dhin dhin dha dha tin tin na na dhin dhin dha dha dhin dhin dha dha dhin dhin dha dha tin tin na te:.5 te:.5 ge ke:.5 na:.5 dha:2' },
    chain: ['手指敲打|Fingers strike', '鼓皮和黑斑|Skin & black spot', '鼓身空气|Air in the body', '声音传出|Sound', '手掌推音|Palm bends pitch'],
    view: { cam: [0.4, 4.5, 5.3], at: [0, 0.95, 0.1] },
    steps: [
      { c: '右手用食指敲 dayan 的边，左手指尖弹 bayan。|The right forefinger strikes the rim of the dayan; the left fingertips bounce on the bayan.', chain: 0 },
      { c: '黑斑让皮的中间变重。皮振动起来像琴弦一样整齐，所以能听出音高。|The black spot weighs down the middle, so the skin vibrates in an orderly way, like a string, and we hear a note.', chain: 1, cam: [0.7, 3.4, 3.0], at: [0.15, 1.35, 0.1] },
      { c: 'Dayan 是挖空的木头，bayan 是薄薄的金属碗，里面的空气跟着共鸣。|The dayan is hollowed wood and the bayan a thin metal bowl; the air inside resonates.', chain: 2, xray: true, cam: [0.5, 2.7, 5.0], at: [0, 0.95, 0] },
      { c: '声音主要从鼓皮往上传。右边清亮，左边低沉。|Most of the sound rises from the skins: bright on the right, deep on the left.', chain: 3 },
      { c: '试试 Ge：手掌根压着皮往前推，低音往上滑。Dha 和 Dhin 是两只手一起打。|Try Ge: the heel of the hand presses and slides so the bass swoops up. Dha and Dhin use both hands at once.', chain: 4 }
    ],
    build: function (K, S) {
      var P = tools(K, S), W = K.mat, leather = K.m.matte('#c9a06a'), lea2 = K.m.matte('#b98950');
      K.stage({ paint: '#ecdcc3', floor: '#9b6a45', kind: 'rug', rug: '#7d2b3e', trim: '#e7bd62' });
      function head(sx, sr, kin) { return headMat(P, '#ecdab2', function (g, x, y, R) {
        g.strokeStyle = '#d3b27c'; g.lineWidth = R * kin; g.beginPath(); g.arc(x, y, R * (1 - kin / 2), 0, 7); g.stroke();
        g.strokeStyle = 'rgba(90,55,20,.55)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R * (1 - kin), 0, 7); g.stroke();
        blob(g, x + sx, y, R * sr * 1.04, 'rgba(70,55,45,.9)'); blob(g, x + sx, y, R * sr, '#15120f');
        for (var i = 1; i < 6; i++) { g.strokeStyle = 'rgba(130,125,120,.16)'; g.lineWidth = 2; g.beginPath(); g.arc(x + sx, y, R * sr * i / 6, 0, 7); g.stroke(); }
      }); }
      function ring(x, r, col) { /* cloth ring the drum sits on */
        var m = P.paint(512, 64, function (g, w, h) { for (var i = 0; i < 32; i++) { g.fillStyle = i % 2 ? col : '#e9b949'; g.fillRect(i * 16, 0, 16, h); } }, { roughness: 0.95, clearcoat: 0 });
        K.torus(r, 0.15, m, [x, 0.14, 0], { rx: PI / 2 });
      }
      function drum(o) {
        ring(o.x, o.ringR, o.cloth);
        var g = K.group([o.x, 0.16, 0]); g.rotation.set(0.12, 0, o.tilt); var h = o.h, rad = radOf(o.prof);
        K.lathe(o.prof, o.mat, null, { p: g, seg: 60, shell: true });
        /* skin lapped over, braided hoop, straps down to the bottom ring */
        K.lathe([[o.R * 0.97, h + 0.03], [o.R * 1.03, h + 0.015], [o.R * 1.05, h - 0.06]], W.skin('#d9bd86'), null, { p: g, seg: 60 });
        braid(P, o.R * 1.06, h - 0.045, 0.034, lea2, { p: g }); braid(P, o.R * 1.075, h - 0.1, 0.03, leather, { p: g });
        var n = 16, pth = []; for (var i = 0; i < n; i++) { var a = i / n * PI * 2, d = PI / n * 0.5; pth.push([a, h - 0.12, a + d, 0.14], [a + 2 * d, h - 0.12, a + d + 0.02, 0.14]); }
        laces(P, rad, pth, 0.017, leather, { p: g }, 7);
        K.torus(rad(0.13) + 0.02, 0.035, lea2, [0, 0.13, 0], { p: g, rx: PI / 2 });
        var pegs = K.group(null, { p: g });
        if (o.pegs) for (i = 0; i < 8; i++) { var b = i / 8 * PI * 2 + 0.1, y = h * 0.5, q = rad(y) + 0.075; K.cyl(0.062, 0.062, 0.24, W.teak(), [Math.cos(b) * q, y, Math.sin(b) * q], { p: pegs }); }
        else P.studs(o.R * 1.0, h - 0.17, 0, 0.02, leather, { p: g });
        var m = K.membrane([0, h + 0.03, 0], o.R * 0.98, o.head, { p: g, amp: o.R * 0.11, ref: o.ref, damp: 2.4 });
        return { g: g, m: m, h: h, pegs: pegs, rad: rad };
      }
      var rose = P.paint(512, 256, function (g, w, h) { g.fillStyle = '#6a3018'; g.fillRect(0, 0, w, h); for (var i = 0; i < 200; i++) { g.strokeStyle = i % 3 ? 'rgba(30,10,2,' + rnd(i) * 0.5 + ')' : 'rgba(200,120,60,' + rnd(i) * 0.3 + ')'; g.lineWidth = 0.8 + rnd(i + 4) * 2; var x = rnd(i + 1) * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + rnd(i) * 10 - 5, h); g.stroke(); } });
      var D = drum({ x: 0.92, R: 0.54, h: 1.32, tilt: -0.05, ringR: 0.5, cloth: '#1f6a62', prof: P.prof([[0.02, 0], [0.55, 0.02], [0.67, 0.16], [0.71, 0.42], [0.66, 0.9], [0.54, 1.32]], 34), mat: rose, head: head(0, 0.46, 0.2), pegs: true, ref: 'tin' });
      var steel = W.silver({ roughness: 0.2, side: T.DoubleSide });
      var B = drum({ x: -0.82, R: 0.8, h: 1.2, tilt: 0.05, ringR: 0.55, cloth: '#a3322b', prof: P.prof([[0.02, 0], [0.46, 0.03], [0.74, 0.25], [0.88, 0.62], [0.88, 0.9], [0.8, 1.2]], 34), mat: steel, head: head(-52, 0.33, 0.14), ref: 'ge' });
      /* rim targets */
      var rn = K.torus(0.47, 0.07, W.skin(), [0, 1.33, 0], { p: D.g, rx: PI / 2, cast: false }); rn.visible = false; K.play(rn, 'na');
      var rk = K.torus(0.72, 0.07, W.skin(), [0, 1.21, 0], { p: B.g, rx: PI / 2, cast: false }); rk.visible = false; K.play(rk, 'ke');
      var spot = K.cyl(0.24, 0.24, 0.03, W.skin(), [0, 1.36, 0], { p: D.g, cast: false }); spot.visible = false; K.play(spot, 'te');
      var rh = P.palm({ p: D.g, tip: [0.2, 1.38, 0.33], dir: [0.55, 0.28, 0.8], len: 0.62, s: 0.98, pose: 'point', lift: 0.45 });
      var lh = P.palm({ p: B.g, tip: [-0.02, 1.26, 0.1], dir: [-0.35, 0.22, 0.95], len: 0.66, s: 1.1, pose: 'curl', left: true, lift: 0.42 });
      var tuner = K.group([1.45, 0.07, 1.2]); tuner.rotation.y = 0.7; K.rod([-0.4, 0, 0], [0.3, 0, 0], 0.028, W.teak(), { p: tuner }); K.cyl(0.07, 0.07, 0.26, W.brass(), [-0.42, 0.02, 0], { p: tuner, rx: PI / 2 });
      var press = 0;
      K.onHit(function (pad) {
        var k = pad.k, R = { na: [0.3, 0.38, 0.9], tin: [0.18, 0.3, 1], te: [0.02, 0.05, 0.2], dha: [0.3, 0.38, 0.9], dhin: [0.18, 0.3, 1] }[k], L = { ge: 1, dha: 1, dhin: 1, ke: 0.2 }[k];
        if (R) { rh.moveTo([R[0], 1.38, R[1]]); rh.strike(k === 'te' ? 0.18 : 0); D.m.hit(R[2]); }
        if (L) { lh.moveTo([k === 'ke' ? 0.1 : -0.02, 1.26, k === 'ke' ? 0.22 : 0.05]); lh.strike(k === 'ke' ? 0.25 : 0.32); B.m.hit(L); press = k === 'ke' ? 0 : 1; }
      });
      K.on(function () { D.pegs.position.y = -(S.adj - 1) * 0.35; press *= Math.exp(-S.dt * 3); lh.g.position.z += (press > 0.3 && S.hitT < 0.35 ? -S.dt * 0.35 : 0); });
      K.air([[0.92, 0.35, 0.06], [0.92, 1.4, 0.14]], 0.52, { waves: 1, n: 200, size: 0.11 }); K.air([[-0.82, 0.4, 0.06], [-0.82, 1.25, 0.12]], 0.72, { waves: 1, n: 260, size: 0.12 });
      var s1 = K.sound([0.92, 1.65, 0.15], { axis: 'y', move: [0, 1.2, 0.1], r0: 0.25, r1: 0.95 }), s2 = K.sound([-0.82, 1.55, 0.15], { axis: 'y', move: [0, 1.2, 0.1], r0: 0.35, r1: 1.2, color: '#c0567a' });
      K.on(function () { var k = S.padKey, r = k !== 'ge' && k !== 'ke', l = k === 'ge' || k === 'ke' || k === 'dha' || k === 'dhin'; s1.forEach(function (q) { q.visible = q.visible && r; }); s2.forEach(function (q) { q.visible = q.visible && l; }); });
      P.tag('Dayan（右，清亮）|Dayan (right, bright)', D.g, [0.35, 0.75, 0.75], { to: 0 }); P.tag('Bayan（左，低音）|Bayan (left, bass)', B.g, [-0.2, 0.55, 0.95], { to: 0 });
      P.tag('黑斑 syahi|Black spot (syahi)', D.g, [0, 1.4, -0.05], { from: 1 }); P.tag('皮带和木楔|Straps and pegs', D.g, [0.55, 0.62, 0.6], { from: 1 });
    }
  });
})();
