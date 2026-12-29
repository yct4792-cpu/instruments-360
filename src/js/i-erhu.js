/* The erhu — the worked example every other instrument follows. */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360;

  H.item({
    id: 'erhu', fam: 'bow', region: 'cn', e: '🎻', n: '二胡|Erhu',
    what: '中国最常见的拉弦乐器：一根长琴杆、两根弦，下面是一个蒙着蟒皮的小琴筒。声音像人在唱歌。|China\'s best-known bowed instrument: a long neck, two strings and a small sound box covered with python skin. It sounds much like a singing voice.',
    how: '琴弓的马尾夹在两根弦中间，来回摩擦让弦振动。弦的振动经过琴码传到蟒皮上，蟒皮像鼓面一样振动，带动琴筒里的空气，声音从琴皮和后面的音窗传出去。左手手指按弦的位置越低，会振动的弦越短，音就越高。|The bow hair sits between the two strings and makes them vibrate as it slides. The bridge passes the shaking to the skin, which moves like a drum head and drives the air in the sound box; sound leaves from the skin and the carved window at the back. The lower the left hand presses, the shorter the vibrating string and the higher the note.',
    nums: [['弦数|Strings', '2 根|2'], ['定弦|Tuning', 'D4、A4（相差五度）|D4 and A4 (a fifth apart)'], ['常用音域|Range', '约 D4–D7（三个八度）|about D4–D7 (3 octaves)'], ['全长|Length', '约 80 cm|about 80 cm']],
    when: '约一千年前起|from about 1,000 years ago', year: 1000, place: ['中国江南（无锡）|Wuxi, southern China', 31.49, 120.31],
    hist: '二胡的祖先是唐宋时期北方民族的“奚琴”。后来传到南方，为戏曲和民间乐队伴奏。二十世纪二十年代，刘天华为它写独奏曲，让二胡登上了音乐会舞台。|Its ancestor is the xiqin of northern peoples in the Tang and Song periods. It later accompanied opera and folk bands. In the 1920s Liu Tianhua wrote solo pieces that brought it to the concert stage.',
    famous: ['《二泉映月》（阿炳）|Er Quan Ying Yue, Moon Reflected on Two Springs (Abing)', '《良宵》（刘天华）|Liang Xiao, Beautiful Evening (Liu Tianhua)', '《赛马》（黄海怀）|Sai Ma, Horse Racing (Huang Haihuai)'],
    facts: ['弓毛穿在两根弦中间，所以弓和琴是分不开的。|The bow hair is threaded between the strings, so bow and fiddle stay together.', '二胡没有指板，手指是在半空中按弦，音准全靠耳朵。|It has no fingerboard: the fingers stop the strings in mid-air, guided only by the ear.'],
    care: '演奏完把弓毛放松、擦掉弦和琴筒上的松香粉。避免暴晒和潮湿，蟒皮怕热也怕潮。|Loosen the bow hair after playing and wipe off rosin dust. Keep it away from hot sun and damp, which harm the skin.',
    quiz: [
      ['二胡有几根弦？|How many strings does an erhu have?', ['两根|Two', '四根|Four', '二十一根|Twenty-one'], 0, '内弦和外弦，一般定为 D 和 A。|An inner and an outer string, usually D and A.'],
      ['琴筒前面蒙的传统材料是什么？|What traditionally covers the front of the sound box?', ['玻璃|Glass', '蟒皮|Python skin', '纸板|Cardboard'], 1, '传统用蟒皮，现在也用人工养殖皮或合成皮。|Traditionally python skin; farmed or synthetic skin is used today too.'],
      ['手指往下按，音会怎样？|What happens when the finger moves down the string?', ['变低|The note gets lower', '不变|Nothing changes', '变高|The note gets higher'], 2, '会振动的那一段弦变短了。|The vibrating part of the string gets shorter.']
    ],
    wiki: ['Erhu', '二胡'], media: 'erhu',
    /* sound: see synth.js. formants are the body resonances that give the nasal, voice-like tone */
    voice: { type: 'sustain', tilt: 1.15, nh: 28, formants: [[500, 4, 1.6], [1000, 5, 2.6], [1900, 5, 1.0], [2900, 4, 1.6]], vib: [5.8, 26, 0.18], attack: 0.09, release: 0.14, noise: 0.012, noiseF: 3200, chiff: 0.03, scoop: [35, 0.09] },
    range: [62, 86], key: 2, maxPads: 15, base: 69,
    adj: { kind: 'tension', n: '琴弦张力|String tension' },
    tune: { n: '《茉莉花》（民歌）|Jasmine Flower (folk song)', bpm: 76, seq: 'B4 B4:.5 D5:.5 E5:.5 G5:.5 G5:.5 E5:.5 D5 D5:.5 E5:.5 D5:2 B4 B4:.5 D5:.5 E5:.5 G5:.5 G5:.5 E5:.5 D5 D5:.5 E5:.5 D5:2 D5 D5 D5 B4:.5 D5:.5 E5 E5 D5:2 B4 A4:.5 B4:.5 D5 B4:.5 A4:.5 G4 G4:.5 A4:.5 G4:2' },
    chain: ['拉弓按弦|Bow & finger', '琴弦振动|String', '琴码与蟒皮|Bridge & skin', '琴筒空气|Air in box', '声音传出|Sound'],
    view: { cam: [1.2, 2.45, 5.7], at: [0, 1.95, 0] },
    steps: [
      { c: '右手拉弓，左手按弦。弓毛夹在两根弦中间，向外拉响外弦，向里推响内弦。|The right hand draws the bow and the left presses the strings. The hair sits between them: it pushes out for the outer string, in for the inner.', chain: 0 },
      { c: '弓毛抓住弦又滑开，每秒几百次，弦就振动起来。手指以下到琴码的一段在动。|The hair grips and slips hundreds of times a second, so the string vibrates between the finger and the bridge.', chain: 1, cam: [1.1, 1.9, 3.5], at: [0, 1.45, 0.1] },
      { c: '琴码把弦的振动压到蟒皮上，蟒皮像鼓面一样一鼓一陷。|The bridge presses the string\'s shaking into the python skin, which bulges in and out like a drum head.', chain: 2, cam: [1.5, 1.35, 2.6], at: [0.05, 0.95, 0.1] },
      { c: '蟒皮推动琴筒里的空气，空气跟着共鸣，声音变大变暖。|The skin pushes the air inside the sound box. The air resonates and the tone grows louder and warmer.', chain: 3, xray: true, cam: [3.4, 1.9, 1.7], at: [0, 0.95, -0.05] },
      { c: '声音从琴皮和后面的音窗传出去。手指越往下，弦越短，音越高——点音符试试。|Sound leaves through the skin and the back window. Fingers lower down make a shorter string and a higher note: try the note buttons.', chain: 4, cam: [2.2, 2.5, 5.9], at: [0, 1.95, 0] }
    ],
    build: function (K, S) {
      var M = K.m, W = K.mat;
      K.stage({ paint: '#eadfce', floor: '#a8764a', kind: 'rug', rug: '#7d5248' });
      var all = K.group([0, 0, 0]);
      all.rotation.y = -0.22; /* turned a little so we see the depth of the sound box */
      var red = W.rosewood();

      /* sound box: a six-sided tube lying front-to-back */
      var cy = 0.92, R = 0.47, D = 0.72;
      var box = K.group([0, cy, -0.08], { p: all });
      var tube = new T.CylinderGeometry(R, R * 0.96, D, 6, 1, true);
      var side = K.mesh(tube, W.rosewood({ side: T.DoubleSide }), [0, 0, 0], { p: box, rx: Math.PI / 2, ry: Math.PI / 6, shell: true });
      var hex = function (r) { var a = []; for (var i = 0; i < 6; i++) a.push([Math.cos(i * Math.PI / 3) * r, Math.sin(i * Math.PI / 3) * r]); return a; };
      /* rims front and back */
      [D / 2, -D / 2].forEach(function (z) { K.body(hex(R * 1.06), 0.07, red, red, [0, 0, z], { p: box, holes: [[0, 0, R * 0.8]], shell: z > 0, uv: 1 }); });
      /* python skin: a fixed outer ring and the moving middle */
      K.body(hex(R * 0.95), 0.012, W.snake(), W.snake(), [0, 0, D / 2 + 0.005], { p: box, holes: [[0, 0, R * 0.79]], bevel: 0, uv: 1.1 });
      var skin = K.membrane([0, 0, D / 2 + 0.012], R * 0.8, W.snake(), { face: 'z', p: box, amp: 0.035, damp: 1.6 });
      /* carved sound window at the back */
      var lattice = K.group([0, 0, -D / 2 - 0.02], { p: box });
      K.torus(R * 0.62, 0.022, red, [0, 0, 0], { p: lattice });
      K.torus(R * 0.3, 0.018, red, [0, 0, 0], { p: lattice });
      for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4; K.rod([0, 0, 0], [Math.cos(a) * R * 0.78, Math.sin(a) * R * 0.78, 0], 0.013, red, { p: lattice }); }
      /* stand under the box */
      K.body([[-0.52, 0], [0.52, 0], [0.44, 0.2], [0.2, 0.29], [-0.2, 0.29], [-0.44, 0.2]], 0.62, red, red, [0, 0.22, -0.08], { p: all, uv: 1 });
      K.box(1.14, 0.09, 0.74, red, [0, 0.2, -0.08], { p: all });

      /* neck through the box, with the curled head and two tuning pegs */
      var nz = -0.14;
      K.cyl(0.062, 0.07, 3.2, red, [0, 1.95, nz], { p: all });
      K.tube([[0, 3.5, nz], [0, 3.72, nz - 0.01], [0, 3.86, nz - 0.1], [0, 3.88, nz - 0.26], [0, 3.8, nz - 0.34]], 0.064, red, { p: all });
      K.ball(0.085, W.ivory(), [0, 3.79, nz - 0.35], { p: all });
      var pegs = [3.34, 3.02].map(function (y) {
        var g = K.group([0, y, nz], { p: all });
        K.rod([0, 0, 0.1], [0, 0, -0.42], 0.04, red, { p: g });
        K.cyl(0.11, 0.07, 0.22, red, [0, 0, -0.5], { p: g, rx: -Math.PI / 2, seg: 8 });
        K.ball(0.05, W.ivory(), [0, 0, -0.63], { p: g });
        return g;
      });
      /* qianjin: the cord loop that fixes where the open strings start */
      var QY = 2.5, BY = cy + 0.06, BZ = D / 2 - 0.08 + 0.085;
      var SZ = 0.12;
      K.torus(0.1, 0.014, W.felt('#c23b2f'), [0, QY, nz + 0.1], { p: all, rx: Math.PI / 2 }).scale.set(0.62, 1.55, 1);
      /* bridge and the little felt pad below it */
      K.box(0.17, 0.085, 0.085, W.teak(), [0, BY, BZ - 0.045], { p: all });
      K.box(0.3, 0.07, 0.05, W.felt('#2f4f9e'), [0, BY - 0.17, D / 2 - 0.045], { p: all });

      /* the two strings: peg -> qianjin (still), qianjin -> bridge (vibrating), bridge -> foot (still) */
      var strings = [-0.035, 0.035].map(function (x, i) {
        var top = [x, QY, nz + 0.22], br = [x, BY + 0.05, BZ + 0.005];
        K.rod([x * 0.5, i ? 3.02 : 3.34, nz + 0.075], top, 0.0065, W.steelString(), { p: all, cast: false });
        K.rod(br, [x * 0.4, 0.26, D / 2 - 0.14], 0.0065, W.steelString(), { p: all, cast: false });
        return K.string(top, br, i ? 0.0068 : 0.0085, i ? W.steelString() : W.bronzeString(), { p: all, amp: 0.055, damp: 3, sustain: true, dir: [1, 0, 0], phase: i * 2 });
      });
      strings.forEach(function (s) { s.sustain = true; });

      /* right hand with the bow: hair passes between the strings, just above the box */
      var bowY = 1.5, bowZ = SZ + 0.03;
      var bowArm = K.group([0, bowY, bowZ], { p: all });
      var bow = K.bow([0.25, 0, 0], { len: 2.7, p: bowArm });
      var rh = K.hand([1.5, -0.02, 0.06], { pose: 'pinch', p: bowArm, s: 0.95 });
      rh.rotation.x = -0.25;
      /* left hand: fingers stop the string from the right side of the neck */
      var lh = K.hand([0.06, 2.3, nz + 0.2], { pose: 'curl', p: all, s: 0.92 });
      lh.rotation.set(Math.PI / 2, 0, 0.12);

      /* air inside the box (X-ray) and the sound going out */
      K.air([[0, cy, 0.26], [0, cy, -0.42]], 0.3, { p: all, waves: 2 });
      K.sound([0, cy, 0.45], { p: all, move: [0, 0.1, 1.5], r0: 0.25, r1: 1.1 });
      K.sound([0, cy, -0.55], { p: all, move: [0, 0.1, -1.0], r0: 0.2, r1: 0.8, color: '#c0567a' });

      /* tap targets: each string (open note) */
      K.hitBox(0.09, 1.5, 0.12, [-0.06, 1.75, nz + 0.25], { m: 62 }, { p: all });
      K.hitBox(0.09, 1.5, 0.12, [0.06, 1.75, nz + 0.25], { m: 69 }, { p: all });
      K.hitBox(0.9, 0.9, 0.1, [0, cy, D / 2 - 0.02], { m: 69 }, { p: all });

      var cur = 1, frac = 0, bowX = 0, dir = 1, goalY = 2.3;
      K.onHit(function (pad) {
        var m = pad.m != null ? pad.m : S.note;
        cur = m >= 69 ? 1 : 0;
        frac = 1 - Math.pow(2, -(m - (cur ? 69 : 62)) / 12);
        dir = -dir;
        strings[1 - cur].a = 0;
      });
      K.on(function () {
        var s = strings[cur];
        s.stop(frac);
        /* the finger sits where the vibrating part begins */
        goalY = frac > 0.005 ? QY - (QY - BY) * frac : 2.36;
        lh.position.y += (goalY - lh.position.y) * (S.force ? 1 : Math.min(1, S.dt * 14));
        /* bow travels while the note sounds */
        if (S.amp > 0.05) bowX += dir * S.dt * 0.9 * S.amp;
        if (bowX > 0.55) { bowX = 0.55; dir = -1; }
        if (bowX < -0.55) { bowX = -0.55; dir = 1; }
        bowArm.position.x = bowX;
        bowArm.position.z += ((cur ? bowZ - 0.012 : bowZ + 0.012) - bowArm.position.z) * Math.min(1, S.dt * 10);
        skin.a = S.amp;
      });

      K.label('琴弓|Bow', [1.15, 1.6, 0.2], { to: 1 });
      K.label('千斤|Qianjin loop', [-0.14, QY, 0.05]);
      K.label('琴码|Bridge', [-0.16, BY + 0.02, BZ], { from: 1, to: 2 });
      K.label('蟒皮|Python skin', [-0.34, cy - 0.3, 0.33], { to: 2 });
      K.label('琴筒|Sound box', [0.45, cy - 0.3, 0.1], { from: 3 });
      K.label('音窗|Back window', [-0.2, cy + 0.3, -0.52], { from: 3 });
      K.label('琴轸（调音）|Tuning pegs', [0, 3.22, -0.7]);
    }
  });
})();
