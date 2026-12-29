/* Instruments 360 — the music part of the kit: woods, skins and metals, vibrating strings and heads, air columns,
   hands, bows, mallets, breath and tap targets. Every scene gets these on K. */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360;
  var rnd = H.rnd, clamp = H.clamp, V = H.V;

  /* ---------- textures ---------- */
  var TC = {};
  function tex(k, w, h, draw, rep) {
    if (TC[k]) return TC[k];
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding; t.anisotropy = 4; t.wrapS = t.wrapT = T.RepeatWrapping;
    if (rep) t.repeat.set(rep[0], rep[1]);
    t.userData.shared = true;
    return (TC[k] = t);
  }
  /* grain runs along the texture's vertical axis (v) */
  function grain(g, w, h, base, dark, light, n, wob, alpha) {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (var i = 0; i < n; i++) {
      var x = rnd(i * 3 + 1) * w, lw = 0.5 + rnd(i * 5) * 2.4;
      g.strokeStyle = rnd(i * 7) > 0.3 ? dark : light;
      g.globalAlpha = alpha * (0.35 + rnd(i * 11) * 0.65); g.lineWidth = lw;
      var o1 = (rnd(i + 2) - 0.5) * wob, o2 = (rnd(i + 3) - 0.5) * wob;
      for (var d = -w; d <= w; d += w) { g.beginPath(); g.moveTo(x + d, 0); g.bezierCurveTo(x + d + o1, h * 0.33, x + d + o2, h * 0.66, x + d, h); g.stroke(); }
    }
    g.globalAlpha = 1;
  }
  var TEX = (H.mtex = {
    spruce: function () { return tex('spruce', 512, 512, function (g, w, h) { grain(g, w, h, '#e0b071', '#a86f35', '#f4d3a0', 150, 6, 0.75); }); },
    maple: function () {
      return tex('maple', 512, 512, function (g, w, h) {
        grain(g, w, h, '#b5682c', '#7c3f14', '#d99352', 70, 14, 0.4);
        for (var y = 0; y < h; y += 14) { /* flame figure across the grain */
          g.strokeStyle = rnd(y) > 0.5 ? 'rgba(255,210,140,.20)' : 'rgba(70,30,5,.20)'; g.lineWidth = 5 + rnd(y + 1) * 6;
          g.beginPath(); g.moveTo(0, y); for (var x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.04 + y) * 6 + rnd(x + y) * 5); g.stroke();
        }
      });
    },
    rosewood: function () { return tex('rosewood', 512, 512, function (g, w, h) { grain(g, w, h, '#5a2a1a', '#22100a', '#8c4a2c', 110, 30, 0.85); }); },
    ebony: function () { return tex('ebony', 256, 256, function (g, w, h) { grain(g, w, h, '#1c1512', '#0a0706', '#3a2b24', 60, 14, 0.7); }); },
    mahogany: function () { return tex('mahogany', 512, 512, function (g, w, h) { grain(g, w, h, '#8a3f22', '#4d1d0d', '#b2603a', 110, 18, 0.7); }); },
    paulownia: function () { return tex('paulownia', 512, 512, function (g, w, h) { grain(g, w, h, '#b98a58', '#6e4522', '#dab483', 90, 44, 0.8); }); },
    teak: function () { return tex('teak', 512, 512, function (g, w, h) { grain(g, w, h, '#a5662f', '#66370f', '#cc8c50', 100, 22, 0.75); }); },
    bamboo: function (base) { return tex('bamboo' + base, 256, 512, function (g, w, h) { grain(g, w, h, base || '#d3b36a', '#8f7034', '#eddb9e', 220, 2, 0.55); for (var i = 0; i < 700; i++) { g.fillStyle = 'rgba(95,65,20,' + (0.08 + rnd(i) * 0.2) + ')'; g.fillRect(rnd(i + 1) * w, rnd(i + 2) * h, 1.5, 2 + rnd(i + 3) * 5); } }); },
    skin: function (base) {
      return tex('skin' + base, 256, 256, function (g, w, h) {
        g.fillStyle = base || '#ead9b8'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 260; i++) { var r = 4 + rnd(i) * 26; var gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, rnd(i + 5) > 0.45 ? 'rgba(150,110,60,.13)' : 'rgba(255,250,235,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(rnd(i + 1) * w, rnd(i + 2) * h); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore(); }
      });
    },
    snake: function () {
      return tex('snake', 512, 512, function (g, w, h) {
        g.fillStyle = '#c3ad87'; g.fillRect(0, 0, w, h);
        /* big irregular brown-black blotches with pale centres, as on a python */
        var blot = function (x, y, r, i, col) {
          g.fillStyle = col; g.beginPath();
          for (var k = 0; k <= 14; k++) { var a = k / 14 * Math.PI * 2, q = r * (0.6 + rnd(i * 17 + k % 14) * 0.75); var px = x + Math.cos(a) * q, py = y + Math.sin(a) * q * 1.25; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
          g.fill();
        };
        for (var i = 0; i < 46; i++) {
          var x = rnd(i * 5 + 1) * w, y = ((i * 0.382) % 1) * h, r = 18 + rnd(i * 9) * 34;
          blot(x, y, r, i, 'rgba(58,38,20,.9)');
          if (rnd(i + 3) > 0.45) blot(x + r * 0.1, y, r * 0.4, i + 99, 'rgba(205,180,135,.95)');
        }
        /* the fine overlapping scales */
        var s = 11;
        for (var yy = 0; yy < h / (s * 0.75) + 1; yy++) for (var xx = 0; xx < w / s + 1; xx++) {
          var cx = xx * s + (yy % 2) * s / 2, cy = yy * s * 0.75;
          g.strokeStyle = 'rgba(40,28,12,.34)'; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, s * 0.55, 0.25, Math.PI - 0.25); g.stroke();
          g.fillStyle = 'rgba(255,240,205,' + (0.05 + rnd(xx * 31 + yy) * 0.16) + ')'; g.beginPath(); g.arc(cx, cy - 1, s * 0.24, 0, 7); g.fill();
        }
      });
    },
    rug: function (a, b) {
      return tex('rug' + a + b, 256, 256, function (g, w, h) {
        g.fillStyle = a || '#94483c'; g.fillRect(0, 0, w, h);
        g.strokeStyle = b || '#e7c78b'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 2; g.strokeRect(28, 28, w - 56, h - 56);
        for (var i = 0; i < 5; i++) for (var j = 0; j < 5; j++) { g.save(); g.translate(48 + i * 40, 48 + j * 40); g.rotate(Math.PI / 4); g.fillStyle = (i + j) % 2 ? 'rgba(231,199,139,.55)' : 'rgba(36,64,95,.45)'; g.fillRect(-6, -6, 12, 12); g.restore(); }
        for (var k = 0; k < 4000; k++) { g.fillStyle = 'rgba(0,0,0,' + rnd(k) * 0.16 + ')'; g.fillRect(rnd(k + 1) * w, rnd(k + 2) * h, 2, 2); }
      });
    }
  });

  /* ---------- everything added to a scene's kit ---------- */
  function addMusic(K) {
    var M = K.m, mats = {};
    K.plays = []; K.hitFns = [];
    function std(k, p, phys) { return mats[k] || (mats[k] = phys ? new T.MeshPhysicalMaterial(p) : new T.MeshStandardMaterial(p)); }
    function wood(k, map, rough, coat, o) {
      var p = { map: map, roughness: rough, metalness: 0, clearcoat: coat, clearcoatRoughness: 0.12 };
      for (var i in o || {}) p[i] = o[i];
      return std(k + JSON.stringify(o || {}), p, true);
    }
    var W = (K.mat = {
      /* varnished woods; pass {repeat via map} by using the texture's default scale */
      spruce: function (o) { return wood('sp', TEX.spruce(), 0.34, 0.8, o); },
      maple: function (o) { return wood('mp', TEX.maple(), 0.28, 0.9, o); },
      rosewood: function (o) { return wood('rw', TEX.rosewood(), 0.3, 0.7, o); },
      ebony: function (o) { return wood('eb', TEX.ebony(), 0.24, 0.8, o); },
      mahogany: function (o) { return wood('mh', TEX.mahogany(), 0.3, 0.75, o); },
      paulownia: function (o) { return wood('pw', TEX.paulownia(), 0.42, 0.45, o); },
      teak: function (o) { return wood('tk', TEX.teak(), 0.45, 0.3, o); },
      bamboo: function (c, o) { return wood('bb' + c, TEX.bamboo(c), 0.34, 0.5, o); },
      skin: function (c, o) { return std('sk' + c + JSON.stringify(o || {}), Object.assign({ map: TEX.skin(c), roughness: 0.72, metalness: 0 }, o || {})); },
      snake: function (o) { return std('sn' + JSON.stringify(o || {}), Object.assign({ map: TEX.snake(), roughness: 0.55, metalness: 0.05 }, o || {})); },
      gold: function (o) { return std('au' + JSON.stringify(o || {}), Object.assign({ color: '#ffd36b', roughness: 0.22, metalness: 1, envMapIntensity: 1.2 }, o || {})); },
      brass: function (o) { return std('br' + JSON.stringify(o || {}), Object.assign({ color: '#e8bd5e', roughness: 0.2, metalness: 1, envMapIntensity: 1.3 }, o || {})); },
      silver: function (o) { return std('ag' + JSON.stringify(o || {}), Object.assign({ color: '#e6e9ee', roughness: 0.18, metalness: 1, envMapIntensity: 1.2 }, o || {})); },
      bronze: function (o) { return std('bz' + JSON.stringify(o || {}), Object.assign({ color: '#b9853f', roughness: 0.34, metalness: 0.95, envMapIntensity: 1.1 }, o || {})); },
      steelString: function () { return std('ss', { color: '#dfe3ea', roughness: 0.25, metalness: 0.9 }); },
      bronzeString: function () { return std('bs', { color: '#c9954f', roughness: 0.3, metalness: 0.9 }); },
      nylon: function (c) { return std('ny' + c, { color: c || '#f2efe4', roughness: 0.3, metalness: 0 }); },
      silk: function (c) { return std('sl' + c, { color: c || '#efe2bd', roughness: 0.6, metalness: 0 }); },
      lacquer: function (c, o) { return std('lq' + c + JSON.stringify(o || {}), Object.assign({ color: c || '#8e1b14', roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 }, o || {}), true); },
      ivory: function () { return std('iv', { color: '#f3ecd8', roughness: 0.3, metalness: 0, clearcoat: 0.6 }, true); },
      felt: function (c) { return std('ft' + c, { color: c || '#b5302a', roughness: 1, metalness: 0 }); },
      skinTone: function () { return std('hand', { color: '#e3ab83', roughness: 0.68, metalness: 0 }); }
    });

    /* tap targets and reactions */
    K.play = function (obj, ref) { K.plays.push({ o: obj, pad: ref }); return obj; };
    K.onHit = function (fn) { K.hitFns.push(fn); return fn; };
    /* an invisible, easy-to-tap box or ball around small parts */
    K.hitBox = function (w, h, d, pos, ref, o) {
      var m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial());
      m.visible = false; m.position.set(pos[0], pos[1], pos[2]); ((o && o.p) || K.root).add(m);
      if (o) { if (o.rz) m.rotation.z = o.rz; if (o.ry) m.rotation.y = o.ry; if (o.rx) m.rotation.x = o.rx; }
      return K.play(m, ref);
    };

    /* backdrop: a small stage. Floor top is y = 0; back wall at z = o.wall. kind 'wood' | 'rug' | 'studio' */
    K.stage = function (o) {
      o = o || {};
      var z = o.wall == null ? -3.2 : o.wall;
      function flat(w, h, mat, pos, rx) { var m = new T.Mesh(new T.PlaneGeometry(w, h), mat); if (rx) m.rotation.x = rx; m.position.set(pos[0], pos[1], pos[2]); m.receiveShadow = true; K.root.add(m); return m; }
      var floor = o.kind === 'studio' ? new T.MeshStandardMaterial({ color: o.floor || '#e4ddd2', roughness: 0.9 })
        : new T.MeshStandardMaterial({ map: H.tex.wood(o.floor || '#b98a5c'), roughness: 0.42 });
      flat(22, 16, floor, [0, 0, z + 8], -Math.PI / 2);
      flat(22, 13, new T.MeshStandardMaterial({ color: o.paint || '#e9e2d6', roughness: 0.95 }), [0, 6.5, z]);
      if (o.kind === 'rug') flat(o.rw || 4.6, o.rd || 3.2, new T.MeshStandardMaterial({ map: TEX.rug(o.rug, o.trim), roughness: 1 }), [0, 0.008, o.rz || 0.2], -Math.PI / 2);
    };

    /* smooth closed outline through the given points */
    K.smooth = function (pts, n) {
      var c = new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], 0); }), true, 'centripetal');
      return c.getPoints(n || pts.length * 8).map(function (p) { return [p.x, p.y]; });
    };
    /* mirror the right half [[x,y],...] (listed bottom to top) into a full symmetric outline */
    K.mirror = function (half) { var l = half.slice().reverse().filter(function (p) { return p[0] > 0.001; }).map(function (p) { return [-p[0], p[1]]; }); return half.concat(l); };
    K.ellipsePts = function (rx, ry, n, cx, cy) { var a = []; for (var i = 0; i < (n || 40); i++) { var t = i / (n || 40) * Math.PI * 2; a.push([(cx || 0) + Math.cos(t) * rx, (cy || 0) + Math.sin(t) * ry]); } return a; };
    /* a flat-topped instrument body: outline in x-y, thickness along z (front faces +z). Returns a group.
       o = {p, rx, ry, rz, holes:[[x,y,r]], bevel, shell:true, uv:texture repeat per unit} */
    K.body = function (outline, depth, faceMat, sideMat, pos, o) {
      o = o || {};
      var s = new T.Shape();
      outline.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); });
      (o.holes || []).forEach(function (h) { var q = new T.Path(); q.absellipse(h[0], h[1], h[2], h[3] || h[2], 0, Math.PI * 2, true); s.holes.push(q); });
      var b = o.bevel == null ? Math.min(0.035, depth * 0.2) : o.bevel;
      var g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, depth - b * 2), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 24 });
      g.translate(0, 0, -(depth - b * 2) / 2);
      var uv = g.attributes.uv, k = o.uv || 0.55;
      for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k + 0.5, uv.getY(i) * k);
      var m = new T.Mesh(g, [faceMat, sideMat || faceMat]);
      m.castShadow = true; m.receiveShadow = true;
      if (pos) m.position.set(pos[0], pos[1], pos[2]);
      if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
      (o.p || K.root).add(m);
      if (o.shell) K.shell(m);
      return m;
    };

    /* ---------- a string that really moves ----------
       K.string(a, b, radius, material, {ref: pad it plays, amp: max swing, damp: per second, dir:[x,y,z] swing direction, hit: tap radius, p, sustain:true})
       returns { pluck(strength), stop(from 0..1: only the part from there to b vibrates, as when a finger presses it), a } */
    K.string = function (a, b, r, mat, o) {
      o = o || {};
      var A = V(a), B = V(b), d = B.clone().sub(A), L = d.length(), u = d.clone().normalize();
      var dir = o.dir ? V(o.dir) : new T.Vector3(0, 0, 1).cross(u);
      if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
      dir.sub(u.clone().multiplyScalar(dir.dot(u))).normalize();
      var e1 = dir.clone(), e2 = new T.Vector3().crossVectors(u, e1).normalize();
      var SEG = 48, RAD = 6, pos = new Float32Array((SEG + 1) * RAD * 3), nor = new Float32Array((SEG + 1) * RAD * 3), idx = [];
      for (var i = 0; i < SEG; i++) for (var j = 0; j < RAD; j++) { var p = i * RAD + j, q = i * RAD + (j + 1) % RAD; idx.push(p, q, p + RAD, q, q + RAD, p + RAD); }
      function write(arr, off) {
        for (var i = 0; i <= SEG; i++) {
          var t = i / SEG, x = A.x + d.x * t, y = A.y + d.y * t, z = A.z + d.z * t, f = st.from;
          var w = t <= f ? 0 : Math.sin(Math.PI * (t - f) / (1 - f));
          var s = off * w;
          for (var j = 0; j < RAD; j++) {
            var an = j / RAD * Math.PI * 2, c = Math.cos(an), sn = Math.sin(an);
            var nx = e1.x * c + e2.x * sn, ny = e1.y * c + e2.y * sn, nz = e1.z * c + e2.z * sn, k = (i * RAD + j) * 3;
            arr[k] = x + nx * r + dir.x * s; arr[k + 1] = y + ny * r + dir.y * s; arr[k + 2] = z + nz * r + dir.z * s;
            nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz;
          }
        }
      }
      var st = { a: 0, from: 0, amp: o.amp || 0.05, damp: o.damp || 2.2, len: L, A: A, B: B, dir: dir };
      var g = new T.BufferGeometry();
      g.setIndex(idx); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3));
      write(pos, 0);
      var mesh = new T.Mesh(g, mat || W.steelString()); mesh.castShadow = false; mesh.frustumCulled = false; (o.p || K.root).add(mesh);
      /* the see-through blur you see around a sounding string */
      var ghosts = [-1, 1].map(function (side) {
        var gg = g.clone(); var m = new T.Mesh(gg, new T.MeshBasicMaterial({ color: o.glow || '#ff9d2e', transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false }));
        m.visible = false; m.frustumCulled = false; (o.p || K.root).add(m); return { m: m, side: side };
      });
      var moved = false;
      K.on(function (S) {
        if (st.sustain) st.a = Math.max(st.a * Math.exp(-S.dt * st.damp), S.amp > 0.02 ? S.amp : 0);
        else st.a *= Math.exp(-S.dt * st.damp);
        if (st.a < 0.01) st.a = 0;
        var am = st.a * st.amp * (S.slow ? 1.7 : 1);
        if (am || moved) { write(g.attributes.position.array, am * Math.sin(S.vib + (o.phase || 0))); g.attributes.position.needsUpdate = true; moved = !!am; }
        ghosts.forEach(function (gh) {
          gh.m.visible = am > 0.004;
          if (gh.m.visible) { write(gh.m.geometry.attributes.position.array, am * gh.side); gh.m.geometry.attributes.position.needsUpdate = true; gh.m.material.opacity = 0.16 + 0.3 * st.a; }
        });
      });
      st.sustain = !!o.sustain;
      st.pluck = function (v) { st.a = v == null ? 1 : v; };
      st.stop = function (f) { st.from = clamp(f, 0, 0.85); };
      st.mesh = mesh;
      if (o.ref != null) {
        var hr = o.hit || 0.05, hm = new T.Mesh(new T.CylinderGeometry(hr, hr, L, 6), new T.MeshBasicMaterial());
        hm.visible = false; hm.position.copy(A).addScaledVector(d, 0.5); hm.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), u); (o.p || K.root).add(hm);
        K.play(hm, o.ref);
      }
      return st;
    };

    /* ---------- a drum head (or thin plate) that ripples when struck ----------
       K.membrane(centre, radius, material, {face:'y'|'z'|'x'|'-x', ref, amp, p, plate:true}) -> {g, hit(v)} ; extra rotation: set g.rotation */
    K.membrane = function (pos, R, mat, o) {
      o = o || {};
      var NR = 14, NS = 48, p = new Float32Array((NR + 1) * (NS + 1) * 3), uv = [], idx = [];
      var g = K.group(pos, o.p ? { p: o.p } : {}), inner = K.group(null, { p: g });
      if (o.face === 'z') inner.rotation.x = Math.PI / 2; else if (o.face === 'x') inner.rotation.z = -Math.PI / 2; else if (o.face === '-x') inner.rotation.z = Math.PI / 2;
      for (var i = 0; i <= NR; i++) for (var j = 0; j <= NS; j++) {
        var rr = i / NR, a = j / NS * Math.PI * 2;
        uv.push(0.5 + Math.cos(a) * rr * 0.5, 0.5 + Math.sin(a) * rr * 0.5);
      }
      for (var x = 0; x < NR; x++) for (var y = 0; y < NS; y++) { var k = x * (NS + 1) + y, q = k + NS + 1; idx.push(k, k + 1, q, k + 1, q + 1, q); }
      var geo = new T.BufferGeometry();
      geo.setIndex(idx); geo.setAttribute('position', new T.BufferAttribute(p, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      var st = { a: 0, g: g, x: 0, z: 0 };
      function write(amp, t) {
        for (var i = 0; i <= NR; i++) for (var j = 0; j <= NS; j++) {
          var rr = i / NR, a = j / NS * Math.PI * 2, k = (i * (NS + 1) + j) * 3;
          var shape = Math.cos(rr * Math.PI / 2) * Math.cos(t) + 0.45 * Math.sin(rr * Math.PI) * Math.cos(a) * Math.cos(t * 1.59) + 0.25 * Math.cos(rr * Math.PI * 2.5) * (1 - rr) * Math.cos(t * 2.3);
          p[k] = Math.cos(a) * rr * R; p[k + 1] = amp * shape; p[k + 2] = Math.sin(a) * rr * R;
        }
        geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
      }
      write(0, 0);
      var mm = (mat || W.skin()).clone(); mm.side = T.DoubleSide;
      var mesh = new T.Mesh(geo, mm); mesh.receiveShadow = true; mesh.castShadow = false; inner.add(mesh); st.mesh = mesh;
      var rings = [0.35, 0.6, 0.85].map(function (rad) {
        var m = new T.Mesh(new T.TorusGeometry(R * rad, R * 0.008, 4, 64), new T.MeshBasicMaterial({ color: o.ring || '#ff8a1f', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
        m.rotation.x = Math.PI / 2; m.position.y = R * 0.02; inner.add(m); return m;
      });
      var moved = false;
      K.on(function (S) {
        st.a *= Math.exp(-S.dt * (o.damp || 2.6)); if (st.a < 0.012) st.a = 0;
        var am = st.a * (o.amp != null ? o.amp : R * 0.09) * (S.slow ? 1.8 : 1);
        if (am || moved) { write(am, S.vib); moved = !!am; }
        rings.forEach(function (m, i) { var u = H.frac(S.t * 1.6 + i / 3); m.scale.setScalar(0.4 + u * 0.95); m.material.opacity = st.a * 0.8 * (1 - u); m.visible = st.a > 0.02; });
      });
      st.hit = function (v) { st.a = v == null ? 1 : v; };
      if (o.ref != null) K.play(mesh, o.ref);
      return st;
    };

    /* shake, rock or swing an object when it is struck. o = {axis:'x'|'y'|'z', amp, rot:true (rock instead of move), damp, speed} -> {hit(v)} */
    K.vib = function (obj, o) {
      o = o || {};
      var ax = o.axis || 'y', base = o.rot ? obj.rotation[ax] : obj.position[ax], st = { a: 0 };
      K.on(function (S) {
        st.a *= Math.exp(-S.dt * (o.damp || 3)); if (st.a < 0.01) st.a = 0;
        var v = base + st.a * (o.amp != null ? o.amp : 0.04) * (S.slow ? 1.7 : 1) * Math.sin(S.vib * (o.speed || 1));
        if (o.rot) obj.rotation[ax] = v; else obj.position[ax] = v;
      });
      st.hit = function (v) { st.a = v == null ? 1 : v; };
      return st;
    };
    /* press a key, valve or pad and let it come back. -> {press(holdSeconds)} */
    K.press = function (obj, o) {
      o = o || {};
      var ax = o.axis || 'y', base = o.rot ? obj.rotation[ax] : obj.position[ax], left = 0, k = 0;
      K.on(function (S) {
        left -= S.dt; var goal = left > 0 ? 1 : 0; k += (goal - k) * Math.min(1, S.dt * 16);
        if (S.force) k = goal;
        var v = base + k * (o.d != null ? o.d : -0.05);
        if (o.rot) obj.rotation[ax] = v; else obj.position[ax] = v;
      });
      return { press: function (t) { left = t || 0.35; }, release: function () { left = 0; } };
    };

    /* sound leaving the instrument: rings that show only while it sounds. o = {axis, move:[x,y,z], r0, r1, color, n} */
    K.sound = function (pos, o) {
      o = o || {};
      var rings = K.waves(pos, { n: o.n || 4, r0: o.r0 || 0.15, r1: o.r1 || 1.3, axis: o.axis, move: o.move, color: o.color || '#e8740c', speed: o.speed || 0.9, p: o.p, when: function (S) { return S.amp > 0.03; } });
      K.on(function (S) { for (var i = 0; i < rings.length; i++) rings[i].material.opacity *= Math.min(1, S.amp * 1.3); });
      return rings;
    };

    /* the air inside a tube or body (X-ray only): dots that bunch and spread as the standing wave moves.
       K.air([points along the bore], radius, {len:function(S){return fraction 0..1 of the path that is sounding}, waves:number of half-waves, color}) */
    K.air = function (pts, r, o) {
      o = o || {};
      var cv = K.curve(pts, o.sharp), n = o.n || 220, g = K.group(null, o.p ? { p: o.p } : {}), tmp = new T.Vector3(), nn = o.waves || 2;
      var mk = function (col) { return K.particles(n / 2, col, o.size || Math.max(0.045, r * 0.55), function (i, v, S) {
        var idx = i * 2 + (col === (o.color || '#1c8fe0') ? 0 : 1), len = o.len ? clamp(o.len(S), 0.05, 1) : 1;
        var u = (idx + 0.5) / n, a = 0.028 / nn * 2 * clamp(S.amp * 1.5, 0, 1) * (S.slow ? 1.5 : 1);
        u += a * Math.sin(Math.PI * nn * u) * Math.sin(S.vib * 0.8);
        cv.getPointAt(clamp(u * len, 0, 1), tmp);
        var an = rnd(idx) * 6.283, q = Math.sqrt(rnd(idx + 7)) * r;
        v.set(tmp.x + Math.cos(an) * q * 0.7, tmp.y + Math.sin(an) * q * 0.7, tmp.z + Math.sin(an * 1.7) * q * 0.7);
      }, { o: 0.95, p: g, tex: 'spark' }); };
      var a1 = mk(o.color || '#1c8fe0'), a2 = mk(o.color2 || '#8bd0ff');
      a1.material.depthTest = a2.material.depthTest = false; a1.renderOrder = a2.renderOrder = 7;
      K.onlyXray(g);
      return g;
    };

    /* a stylised hand. The fingertips of the first finger are at the group's origin; the hand reaches back along +x.
       o = {pose:'point'|'pinch'|'flat'|'curl', s:scale, p, left:true} */
    K.hand = function (pos, o) {
      o = o || {};
      var skin = W.skinTone(), g = K.group(pos, o.p ? { p: o.p } : {}), h = K.group(null, { p: g });
      h.scale.setScalar(o.s || 1);
      if (o.left) h.scale.z *= -1;
      var seg = function (a, b, r) { K.rod(a, b, r, skin, { p: h }); K.ball(r, skin, a, { p: h }); K.ball(r, skin, b, { p: h }); };
      var pose = o.pose || 'point';
      var F = pose === 'flat' ? [[[0, 0, 0], [0.16, 0.015, 0], [0.33, 0.03, 0]], [[0.02, 0, 0.09], [0.17, 0.015, 0.09], [0.33, 0.03, 0.08]], [[0.05, 0, 0.175], [0.19, 0.012, 0.17], [0.34, 0.03, 0.155]], [[0.1, 0, 0.255], [0.22, 0.01, 0.245], [0.35, 0.028, 0.22]]]
        : pose === 'curl' ? [[[0, 0, 0], [0.07, 0.11, 0], [0.24, 0.13, 0]], [[0.02, 0, 0.09], [0.09, 0.11, 0.09], [0.25, 0.13, 0.085]], [[0.04, 0, 0.18], [0.11, 0.105, 0.175], [0.26, 0.125, 0.16]], [[0.07, 0, 0.265], [0.13, 0.09, 0.255], [0.27, 0.115, 0.23]]]
        : [[[0, 0, 0], [0.13, 0.09, 0], [0.3, 0.1, 0]], [[0.16, -0.02, 0.09], [0.14, 0.085, 0.095], [0.31, 0.1, 0.085]], [[0.2, -0.015, 0.175], [0.17, 0.075, 0.18], [0.32, 0.095, 0.16]], [[0.23, -0.005, 0.25], [0.21, 0.06, 0.255], [0.33, 0.085, 0.23]]];
      F.forEach(function (f, i) { seg(f[0], f[1], 0.042 - i * 0.002); seg(f[1], f[2], 0.047 - i * 0.002); });
      K.box(0.27, 0.11, 0.31, skin, [0.4, 0.07, 0.115], { p: h, r: 0.05 });
      if (pose === 'pinch') { seg([0.015, -0.045, -0.02], [0.17, -0.05, -0.1], 0.045); seg([0.17, -0.05, -0.1], [0.36, 0.03, -0.06], 0.055); }
      else if (pose === 'flat') { seg([0.19, -0.01, -0.13], [0.3, 0.01, -0.11], 0.045); seg([0.3, 0.01, -0.11], [0.42, 0.05, -0.04], 0.055); }
      else { seg([0.14, -0.03, -0.075], [0.27, 0.0, -0.085], 0.046); seg([0.27, 0.0, -0.085], [0.42, 0.05, -0.02], 0.056); }
      seg([0.5, 0.075, 0.115], [0.72, 0.1, 0.12], 0.1);
      g.hand = h;
      return g;
    };

    /* a violin-type bow lying along x, hair at y = 0, stick above; middle at the origin. o = {len, p} */
    K.bow = function (pos, o) {
      o = o || {};
      var L = o.len || 2.4, g = K.group(pos, o.p ? { p: o.p } : {});
      K.tube([[-L / 2, 0.14, 0], [-L * 0.2, 0.085, 0], [L * 0.2, 0.085, 0], [L / 2 - 0.08, 0.13, 0], [L / 2, 0.02, 0]], 0.022, W.rosewood(), { p: g, seg: 60 });
      K.box(L * 0.97, 0.008, 0.05, W.silk('#f7f2e4'), [0, 0, 0], { p: g, r: 0 });
      K.box(0.16, 0.12, 0.06, W.ebony(), [-L / 2 + 0.12, 0.06, 0], { p: g });
      K.cyl(0.028, 0.028, 0.09, W.silver(), [-L / 2 - 0.03, 0.14, 0], { p: g, rz: Math.PI / 2 });
      return g;
    };

    /* a beater: handle end at the origin, head at x = len. Put it in a group and swing that group's rotation.z.
       o = {len, r: head radius, head: material, stick: material, p} */
    K.mallet = function (pos, o) {
      o = o || {};
      var L = o.len || 1, r = o.r != null ? o.r : 0.09, g = K.group(pos, o.p ? { p: o.p } : {});
      K.rod([0, 0, 0], [L, 0, 0], o.sr || 0.028, o.stick || W.teak(), { p: g });
      if (r) K.ball(r, o.head || W.felt('#c43c32'), [L, 0, 0], { p: g, s: o.hs });
      return g;
    };
    /* a beater that rests raised and strikes down when play(pad) is called: tip = where the head touches.
       o = K.mallet options + {from:+1 (handle to the right) or -1, lift: radians, z} -> {strike(), g} */
    K.striker = function (tip, o) {
      o = o || {};
      var L = o.len || 1, r = o.r != null ? o.r : 0.09, side = o.from || 1, lift = o.lift != null ? o.lift : 0.55;
      var pivot = K.group([tip[0] + side * L, tip[1] + r, tip[2]], o.p ? { p: o.p } : {});
      var opt = {}; for (var k in o) opt[k] = o[k]; opt.p = pivot; opt.len = L;
      var m = K.mallet([0, 0, 0], opt); m.rotation.y = side > 0 ? Math.PI : 0;
      var t = 9;
      K.on(function (S) {
        t += S.dt;
        var u = t < 0.07 ? 0 : t < 0.35 ? H.ease((t - 0.07) / 0.28) : 1;
        pivot.rotation.z = -side * lift * u;
      });
      var st = { g: pivot, strike: function () { t = 0; }, moveTo: function (p) { pivot.position.set(p[0] + side * L, p[1] + r, p[2]); } };
      return st;
    };

    /* lips and breath for wind instruments: the mouth sits at pos, facing toward `to` */
    K.lips = function (pos, to, o) {
      o = o || {};
      var P = V(pos), Q = V(to), dir = Q.clone().sub(P).normalize();
      var g = K.group(pos, o.p ? { p: o.p } : {}); g.scale.setScalar(o.s || 1);
      var inner = K.group(null, { p: g });
      inner.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), dir);
      var lip = M.plastic('#c4605a', { roughness: 0.55, clearcoat: 0.15 });
      K.ball(0.1, lip, [-0.02, 0.045, 0], { p: inner, s: [0.55, 0.45, 1.25] });
      K.ball(0.1, lip, [-0.02, -0.045, 0], { p: inner, s: [0.55, 0.55, 1.15] });
      K.ball(0.19, W.skinTone(), [-0.13, 0, 0], { p: inner, s: [0.55, 1.1, 1.15] });
      var len = P.distanceTo(Q);
      var br = K.particles(o.n || 22, o.color || '#35a7f0', 0.07, function (i, v, S) {
        if (S.amp < 0.04) return false;
        var u = H.frac(S.t * 2.4 + i / 22);
        v.copy(P).addScaledVector(dir, u * (len + 0.05));
        v.x += (rnd(i) - 0.5) * 0.09 * (1 - u); v.y += (rnd(i + 1) - 0.5) * 0.09 * (1 - u); v.z += (rnd(i + 2) - 0.5) * 0.09 * (1 - u);
      }, { tex: 'spark', o: 0.95 });
      if (o.p) o.p.add(br);
      br.material.depthTest = false; br.renderOrder = 6;
      return g;
    };

    /* finger holes along a woodwind. list = [[x,y,z],...] from the mouth end; normal = which way they face.
       set(n): the first n holes (from the mouth end) are covered by fingertips; the air column then reaches hole n. */
    K.holes = function (list, o) {
      o = o || {};
      var r = o.r || 0.05, nrm = V(o.normal || [0, 0, 1]).normalize(), up = new T.Vector3(0, 1, 0), dark = M.matte('#140d08'), skin = W.skinTone();
      var caps = list.map(function (p) {
        var P = V(p);
        var h = K.cyl(r, r, 0.02, dark, null, { p: o.p, cast: false }); h.position.copy(P); h.quaternion.setFromUnitVectors(up, nrm);
        var f = K.group(null, o.p ? { p: o.p } : {}); f.position.copy(P);
        var side = V(o.from || [1, 0, 0]).normalize();
        K.ball(r * 1.35, skin, [nrm.x * r, nrm.y * r, nrm.z * r], { p: f });
        K.rod([nrm.x * r, nrm.y * r, nrm.z * r], [nrm.x * r * 3 + side.x * r * 6, nrm.y * r * 3 + side.y * r * 6, nrm.z * r * 3 + side.z * r * 6], r * 1.3, skin, { p: f });
        return { g: f, p: P, k: 0, goal: 0 };
      });
      var away = o.lift || r * 3.2;
      K.on(function (S) {
        caps.forEach(function (c) {
          c.k += (c.goal - c.k) * Math.min(1, S.dt * 18); if (S.force) c.k = c.goal;
          c.g.position.copy(c.p).addScaledVector(nrm, (1 - c.k) * away);
        });
      });
      var st = { n: 0, set: function (n) { st.n = n; caps.forEach(function (c, i) { c.goal = i < n ? 1 : 0; }); }, caps: caps };
      st.set(0);
      return st;
    };

    /* piano-style keys facing the player (+z), from midi lo to hi. Top of the white keys is at pos.y. Every key can be tapped.
       o = {w: white key width, len: white key length, p, white: material, black: material} -> {keys:{midi:{press}}, width} */
    K.keyboard = function (pos, lo, hi, o) {
      o = o || {};
      var w = o.w || 0.16, len = o.len || 0.8, g = K.group(pos, o.p ? { p: o.p } : {});
      var isBlack = function (m) { return [1, 3, 6, 8, 10].indexOf(m % 12) >= 0; };
      var whites = 0; for (var m = lo; m <= hi; m++) if (!isBlack(m)) whites++;
      var x = -whites * w / 2, keys = {}, wm = o.white || W.ivory(), bm = o.black || W.ebony();
      for (var n = lo; n <= hi; n++) {
        var blk = isBlack(n), kg = K.group(null, { p: g }), key;
        var kx = blk ? x : x + w / 2;
        kg.position.set(kx, 0, -len / 2);
        if (blk) key = K.box(w * 0.6, 0.09, len * 0.62, bm, [0, 0.045, len * 0.31], { p: kg, r: 0.012 });
        else { key = K.box(w * 0.93, 0.08, len, wm, [0, -0.04, len / 2], { p: kg, r: 0.01 }); x += w; }
        keys[n] = K.press(kg, { rot: true, axis: 'x', d: 0.075 });
        K.play(key, { m: n });
      }
      K.onHit(function (pad) { if (pad.m != null && keys[pad.m]) keys[pad.m].press(Math.max(0.3, pad.dur || 0.45)); });
      return { g: g, keys: keys, width: whites * w, w: w, xOf: function (m) { var c = 0; for (var k = lo; k < m; k++) if (!isBlack(k)) c++; return -whites * w / 2 + c * w + (isBlack(m) ? 0 : w / 2); } };
    };
  }

  var Base = H.Kit;
  H.Kit = function () { Base.call(this); addMusic(this); };
})();
