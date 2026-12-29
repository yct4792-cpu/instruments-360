/* Instruments 360 — the simulator: renderer, camera, timeline, X-ray, labels, tapping to play. */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360;
  T.ColorManagement.legacyMode = false;

  var renderer = null, envTex = null;
  function getRenderer() {
    if (renderer) return renderer;
    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.setClearColor('#efe9e0', 1);
    /* a small "photo studio" rendered into an environment map, for true-looking reflections on brass, silver and varnish */
    var es = new T.Scene();
    es.add(new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({ color: '#8f8a84', side: T.BackSide })));
    function panel(w, h, c, x, y, z, k) {
      var m = new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }); m.color.multiplyScalar(k);
      var p = new T.Mesh(new T.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.lookAt(0, 0, 0); es.add(p);
    }
    panel(8, 8, '#ffffff', 0, 5.8, 0, 2.8);
    panel(5, 7, '#fff1dc', 9.8, 1, 3, 2.4);
    panel(5, 7, '#dbe8ff', -9.8, 1, -2, 1.7);
    panel(9, 4, '#ffffff', 0, 1, 9.8, 1.3);
    panel(2, 8, '#ffffff', -5, 1, 9.5, 2.2);
    var fl = new T.Mesh(new T.PlaneGeometry(20, 20), new T.MeshBasicMaterial({ color: '#8d7a62' })); fl.rotation.x = -Math.PI / 2; fl.position.y = -5.9; es.add(fl);
    var pm = new T.PMREMGenerator(renderer);
    envTex = pm.fromScene(es, 0.035).texture;
    pm.dispose();
    return renderer;
  }
  H.webgl = function () { try { getRenderer(); return true; } catch (e) { return false; } };

  /* shared by the page and the screenshot tool */
  H.newState = function (item) {
    var pads = H.padsOf(item);
    var mid = pads[Math.floor((pads.length - 1) / 2)];
    return { t: 0, dt: 0, step: 0, f: 0, n: item.steps.length, on: false, k: 0, xray: false, force: true,
      note: item.base != null ? item.base : mid.m != null ? mid.m : 60, loud: 0.75, adj: 1, amp: 0, pad: 0, padKey: null, hitT: 99, hits: 0, vib: 0, slow: false };
  };
  H.makeWorld = function (item, S, env) {
    var scene = new T.Scene();
    scene.environment = env || envTex;
    scene.background = new T.Color(item.bg || '#efe9e0');
    var hemi = new T.HemisphereLight('#ffffff', '#8c7b68', 0.34);
    var sun = new T.DirectionalLight('#fff0d8', 1.45);
    sun.position.set(4.5, 8, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    var c = sun.shadow.camera;
    c.left = -7; c.right = 7; c.top = 8; c.bottom = -6; c.near = 1; c.far = 28;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
    var fill = new T.DirectionalLight('#cfe0ff', 0.38);
    fill.position.set(-6, 3, 3);
    var rim = new T.DirectionalLight('#ffd9a8', 0.45);
    rim.position.set(-3, 5, -5);
    scene.add(hemi, sun, fill, rim);
    var K = new H.Kit();
    scene.add(K.root);
    item.build(K, S);
    return { scene: scene, K: K, hemi: hemi, sun: sun, fill: fill, xray: false };
  };
  H.disposeWorld = function (w) {
    w.scene.traverse(function (o) {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
        if (m.map && !m.map.userData.shared) m.map.dispose();
        m.dispose();
      });
    });
  };
  var ghostFill, ghostLine;
  H.setXray = function (w, on) {
    if (w.xray === on) return;
    w.xray = on;
    if (!ghostFill) {
      ghostFill = new T.MeshBasicMaterial({ color: '#4f9fe0', transparent: true, opacity: 0.085, depthWrite: false, side: T.DoubleSide, toneMapped: false });
      ghostLine = new T.LineBasicMaterial({ color: '#1765b5', transparent: true, opacity: 0.5, toneMapped: false });
    }
    w.K.shells.forEach(function (o) {
      if (on) {
        o.userData.solid = o.material; o.userData.cast = o.castShadow;
        o.material = ghostFill; o.castShadow = false;
        if (!o.userData.edges) { o.userData.edges = new T.LineSegments(new T.EdgesGeometry(o.geometry, 28), ghostLine); o.add(o.userData.edges); }
        o.userData.edges.visible = true;
      } else if (o.userData.solid) {
        o.material = o.userData.solid; o.castShadow = o.userData.cast;
        if (o.userData.edges) o.userData.edges.visible = false;
      }
    });
    w.K.xrayOnly.forEach(function (o) { o.visible = on; });
  };

  /* strike / pluck / blow one note in the scene (the sound is separate) */
  H.strike = function (item, w, S, pad, vel) {
    S.hitT = 0; S.hits++; S.pad = pad.i; S.padKey = pad.k || null;
    if (pad.m != null) S.note = pad.m;
    S.amp = 0.35 + 0.65 * (vel == null ? S.loud : vel);
    S.sus = H.sustains(item, pad) ? (pad.dur || 0.9) : 0;
    S.tau = H.tau(item, pad);
    w.K.hitFns.forEach(function (f) { f(pad, S); });
  };
  /* per-frame state: envelope of the sounding note and the (slowed-down) vibration phase */
  H.advance = function (S, dt) {
    S.dt = dt; S.t += dt; S.hitT += dt;
    var goal = S.on ? 1 : 0;
    S.k += (goal - S.k) * Math.min(1, dt * 1.8);
    if (Math.abs(goal - S.k) < 0.002) S.k = goal;
    if (!(S.sus && S.hitT < S.sus)) S.amp *= Math.exp(-dt / (S.tau || 0.5));
    if (S.amp < 0.004) S.amp = 0;
    S.vib += dt * Math.PI * 2 * (S.slow ? 9 : 7.3);
  };
  /* camera position for a step */
  H.camFor = function (item, i, aspect) {
    var stp = item.steps[i] || {}, base = item.view || { cam: [3, 3, 8], at: [0, 1.6, 0] };
    var p = H.V(stp.cam || base.cam), a = H.V(stp.at || base.at), d = p.sub(a), r = d.length();
    var fit = Math.pow(Math.max(1, 1.1 / (aspect || 1)), 0.8);
    if (item.zoom && (!stp.cam || i === item.steps.length - 1)) fit *= item.zoom; /* wide or tiny instruments */
    return { r: r * fit, fit: fit, th: Math.atan2(d.x, d.z), ph: Math.acos(H.clamp(d.y / r, -1, 1)), at: a };
  };

  /* ---------- the simulator ---------- */
  H.Sim = function (host, item, hooks) {
    var R = getRenderer();
    var steps = item.steps, powerAt = 1;
    var S = H.newState(item);
    var st = { playing: true, speed: 1, view: 'auto', labels: true };
    var world = H.makeWorld(item, S);
    var camera = new T.PerspectiveCamera(36, 1, 0.1, 80);
    var cam = { th: 0, ph: 1.2, r: 9, at: new T.Vector3() };
    var want = { th: 0, ph: 1.2, r: 9, at: new T.Vector3() };
    var range = { min: 2, max: 20 }, fitK = 1;
    var tune = H.tuneOf(item), ti = 0, tWait = 0.3, userAt = -99;

    var el = R.domElement;
    host.prepend(el);
    el.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
    var tags = document.createElement('div'); tags.className = 'tags'; host.append(tags);
    var labelEls = world.K.labels.map(function (l) {
      var d = document.createElement('span'); d.className = 'tag'; d.textContent = hooks.text(l.text); d.style.display = 'none'; tags.append(d);
      return { l: l, el: d, w: 0, h: 0 };
    });

    function aim(i, snap) {
      var c = H.camFor(item, i, camera.aspect);
      fitK = c.fit; want.r = c.r; want.th = c.th; want.ph = c.ph; want.at.copy(c.at);
      range.min = Math.max(1, want.r * 0.22); range.max = want.r * 2.2;
      if (snap) { cam.th = want.th; cam.ph = want.ph; cam.r = want.r * 1.12; cam.at.copy(want.at); }
    }
    function applyView() {
      var x = st.view === 'xray' || (st.view === 'auto' && !!steps[S.step].xray);
      S.xray = x; H.setXray(world, x);
      hooks.view(st.view, x);
    }
    function go(i, f) {
      i = Math.max(0, Math.min(steps.length - 1, i));
      var changed = i !== S.step;
      S.step = i; S.f = f || 0; S.on = i >= powerAt; S.force = true;
      if (changed) { aim(i); applyView(); hooks.step(i); }
    }

    /* play one pad: move the model and make the sound */
    function hit(pad, fromUser, vel, dur) {
      var v = vel == null ? S.loud : vel;
      var p = { i: pad.i, k: pad.k, m: pad.m, v: pad.v, n: pad.n, dur: dur || pad.dur };
      H.strike(item, world, S, p, v);
      H.audio.note(item, p, { vel: v, adj: S.adj, dur: p.dur });
      if (fromUser) { userAt = S.t; if (S.step < powerAt) { S.on = true; go(powerAt, 0); } }
      hooks.hit(p, S);
    }
    var ray = new T.Raycaster(), ndc = new T.Vector2();
    function tap(x, y) {
      var b = el.getBoundingClientRect();
      ndc.set((x - b.left) / b.width * 2 - 1, -(y - b.top) / b.height * 2 + 1);
      ray.setFromCamera(ndc, camera);
      var objs = world.K.plays.map(function (p) { return p.o; });
      var hits = ray.intersectObjects(objs, true);
      if (!hits.length) return;
      /* nearest target wins; hidden helper meshes count so thin strings are easy to tap */
      var o = hits[0].object;
      while (o) {
        for (var i = 0; i < world.K.plays.length; i++) if (world.K.plays[i].o === o) { var pad = H.padFor(item, world.K.plays[i].pad); if (pad) { if (!H.audio.on) { H.audio.set(true); hooks.sound(); } hit(pad, true); } return; }
        o = o.parent;
      }
    }

    /* touch and mouse */
    var pts = new Map(), pinch = 0, mid = null, down = null;
    el.onpointerdown = function (e) { pts.set(e.pointerId, [e.clientX, e.clientY]); try { el.setPointerCapture(e.pointerId); } catch (x) {} pinch = 0; mid = null; down = pts.size === 1 ? [e.clientX, e.clientY, Date.now()] : null; };
    el.onpointercancel = el.onlostpointercapture = function (e) { pts.delete(e.pointerId); pinch = 0; mid = null; };
    el.onpointerup = function (e) {
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 9 && Date.now() - down[2] < 500) tap(e.clientX, e.clientY);
      down = null; pts.delete(e.pointerId); pinch = 0; mid = null;
    };
    el.onpointermove = function (e) {
      var p = pts.get(e.pointerId);
      if (!p) return;
      var dx = e.clientX - p[0], dy = e.clientY - p[1];
      p[0] = e.clientX; p[1] = e.clientY;
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 9) return;
      if (pts.size === 1) { want.th -= dx * 0.009; want.ph = H.clamp(want.ph - dy * 0.006, 0.12, 1.75); }
      else if (pts.size === 2) {
        var a = Array.from(pts.values()), d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), m = [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2];
        if (pinch) zoom(pinch / Math.max(1, d));
        if (mid) pan(m[0] - mid[0], m[1] - mid[1]);
        pinch = d; mid = m;
      }
    };
    el.onwheel = function (e) { e.preventDefault(); zoom(e.deltaY > 0 ? 1.1 : 1 / 1.1); };
    function zoom(k) { want.r = H.clamp(want.r * k, range.min, range.max); }
    var right = new T.Vector3(), up = new T.Vector3();
    function pan(dx, dy) {
      var k = cam.r / Math.max(200, el.clientHeight);
      right.setFromMatrixColumn(camera.matrix, 0); up.setFromMatrixColumn(camera.matrix, 1);
      want.at.addScaledVector(right, -dx * k * 0.7).addScaledVector(up, dy * k * 0.7);
    }

    var w = 0, h = 0, raf = 0, last = performance.now(), tickAt = 0;
    function size() {
      var nw = host.clientWidth, nh = host.clientHeight;
      if (!nw || !nh || (nw === w && nh === h)) return;
      w = nw; h = nh;
      R.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      var k = H.camFor(item, S.step, camera.aspect).fit / fitK; want.r *= k; cam.r *= k; range.min *= k; range.max *= k; fitK *= k;
      labelEls.forEach(function (L) { L.w = 0; });
    }
    var v = new T.Vector3();
    function placeLabels() {
      var used = [];
      labelEls.forEach(function (L) {
        var o = L.l.o, on = st.labels && (o.from == null || S.step >= o.from) && (o.to == null || S.step <= o.to) && (!o.xray || S.xray);
        if (on) {
          if (L.l.pos.isObject3D) { L.l.pos.getWorldPosition(v); var q = L.l.pos; while (q) { if (!q.visible) { on = false; break; } q = q.parent; } }
          else v.copy(L.l.pos);
          v.project(camera);
          if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) on = false;
        }
        if (on) {
          L.el.style.display = '';
          if (!L.w) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; }
          var x = H.clamp((v.x + 1) / 2 * w, L.w / 2 + 3, w - L.w / 2 - 3), y = (1 - v.y) / 2 * h, ok = false;
          var tries = [0, -1, 1, -2, 2, -3, 3];
          for (var i = 0; i < tries.length && !ok; i++) {
            var yy = H.clamp(y + tries[i] * (L.h + 2), L.h / 2 + 3, h - L.h / 2 - 3);
            ok = !used.some(function (u) { return Math.abs(u[0] - x) < (u[2] + L.w) / 2 && Math.abs(u[1] - yy) < L.h + 1; });
            if (ok) { used.push([x, yy, L.w]); L.el.style.transform = 'translate(' + Math.round(x - L.w / 2) + 'px,' + Math.round(yy - L.h / 2) + 'px)'; }
          }
          if (!ok) L.el.style.display = 'none';
        } else L.el.style.display = 'none';
      });
    }
    function render(dtReal, dt) {
      S.on = S.step >= powerAt;
      H.advance(S, dt);
      var ups = world.K.updates;
      for (var i = 0; i < ups.length; i++) ups[i](S);
      S.force = false;
      var e = Math.min(1, dtReal * 4.5), dth = want.th - cam.th;
      dth = Math.atan2(Math.sin(dth), Math.cos(dth));
      cam.th += dth * e; cam.ph += (want.ph - cam.ph) * e; cam.r += (want.r - cam.r) * e; cam.at.lerp(want.at, e);
      camera.position.set(cam.at.x + cam.r * Math.sin(cam.ph) * Math.sin(cam.th), cam.at.y + cam.r * Math.cos(cam.ph), cam.at.z + cam.r * Math.sin(cam.ph) * Math.cos(cam.th));
      camera.lookAt(cam.at); camera.updateMatrixWorld();
      R.render(world.scene, camera);
      placeLabels();
    }
    /* the demo tune plays by itself once the story reaches the player, unless the person is playing */
    function autoPlay(dt) {
      if (S.step < powerAt || !tune.length || S.t - userAt < 5) return;
      tWait -= dt;
      if (tWait > 0) return;
      var n = tune[ti % tune.length]; ti++;
      var sec = n.beats * 60 / (item.tune.bpm || 90);
      tWait = sec + (ti % tune.length === 0 ? 1.4 : 0);
      if (n.pad) hit(n.pad, false, null, Math.min(3, sec * 0.95 + 0.08));
    }
    function frame(now) {
      raf = requestAnimationFrame(frame);
      var dtr = Math.min(0.05, (now - last) / 1000); last = now;
      if (document.hidden) return;
      size();
      if (!w) return;
      var dt = 0;
      if (st.playing) {
        dt = dtr * st.speed;
        S.f += dt / (steps[S.step].d || 7);
        if (S.f >= 1) {
          if (S.step < steps.length - 1) go(S.step + 1, 0);
          else S.f = 1; /* the last step keeps running */
        }
        autoPlay(dt);
      }
      render(dtr, dt);
      if (now - tickAt > 150) { tickAt = now; hooks.tick(S); }
    }

    size();
    aim(0, true); applyView();
    hooks.step(0);
    raf = requestAnimationFrame(frame);

    return {
      S: S, st: st, zoom: zoom, go: go,
      play: function (p) { st.playing = p; if (!p) H.audio.stop(); hooks.play(p); },
      replay: function () { S.t = 0; S.k = 0; S.amp = 0; userAt = -99; ti = 0; tWait = 0.3; st.view = 'auto'; S.step = -1; go(0, 0); st.playing = true; hooks.play(true); },
      speed: function (s) { st.speed = s; S.slow = s < 1; },
      tune: function () { ti = 0; tWait = 0.05; userAt = -99; if (S.step < powerAt) go(powerAt, 0); st.playing = true; hooks.play(true); },
      hit: function (i) { var pad = H.padsOf(item)[i]; if (pad) hit(pad, true); },
      playNote: function (m) { var pad = H.padFor(item, { m: m }); if (pad) hit(pad, true); },
      again: function () { var pads = H.padsOf(item); var p = pads[0].m != null ? H.padFor(item, { m: S.note }) : pads[S.pad] || pads[0]; hit(p, true); },
      loud: function (x) { S.loud = x; S.force = true; hooks.tick(S); },
      adj: function (x) { S.adj = x; S.force = true; hooks.tick(S); },
      view: function (m) { st.view = m; applyView(); S.force = true; },
      reset: function () { aim(S.step); },
      labels: function (on) { st.labels = on; },
      /* for tests: jump to a step and draw once */
      seek: function (i, secs, view) {
        cancelAnimationFrame(raf); raf = 0; size();
        S.step = -1; go(i, 0.8); if (view) { st.view = view; applyView(); }
        S.k = S.on ? 1 : 0;
        for (var n = 0; n < 12; n++) { H.advance(S, secs / 12); S.force = true; for (var u = 0; u < world.K.updates.length; u++) world.K.updates[u](S); }
        cam.th = want.th; cam.ph = want.ph; cam.r = want.r; cam.at.copy(want.at);
        S.force = true; render(1, 0); hooks.tick(S);
      },
      stop: function () {
        cancelAnimationFrame(raf); H.audio.stop(); H.disposeWorld(world); el.remove(); tags.remove();
        el.onpointerdown = el.onpointerup = el.onpointermove = el.onpointercancel = el.onlostpointercapture = el.onwheel = null;
      }
    };
  };
})();
