/* Woodwinds 2: flute, piccolo, recorder, clarinet, oboe, bassoon, saxophone, bagpipes, harmonica, duduk, didgeridoo.
   Uses the wind helpers H.windKit defined at the top of i-c1.js (load i-c1.js first). */
(function () {
  'use strict';
  var T = window.THREE, H = window.H360, P = H.windKit, V = H.V, rnd = H.rnd;

  /* ---------- keywork helpers ---------- */
  /* a padded key cup over a tone hole. th = angle round the tube (0 = front). set(1) = closed */
  P.cup = function (K, g, x, th, R, r, mat, o) {
    o = o || {};
    var G = K.group(P.polar(x, th, R), { p: g, rx: th });
    if (o.chimney !== false) K.cyl(r * 0.86, r * 0.95, 0.05, o.chimney || mat, [0, 0.004, 0], { p: G, seg: 24 });
    var c = K.group([0, 0.034, 0], { p: G });
    K.lathe([[0, 0.022], [r * 0.45, 0.022], [r * 0.5, 0.016], [r * 0.82, 0.018], [r * 0.98, 0.008], [r, -0.006], [r * 0.9, -0.008]], mat, [0, 0, 0], { p: c, seg: 26 });
    if (o.ring) K.torus(r * 0.6, r * 0.09, mat, [0, 0.022, 0], { p: c, rx: Math.PI / 2 });
    if (o.pearl) K.cyl(r * 0.6, r * 0.6, 0.014, K.mat.ivory(), [0, 0.028, 0], { p: c, seg: 20 });
    /* arm to the hinge rod */
    if (o.arm) K.rod([0, 0.012, 0], [0, 0.0, o.arm], Math.min(0.016, r * 0.28), mat, { p: c });
    var st = { goal: o.open ? 0 : 1, k: 1 };
    var lift = o.lift || 0.045;
    K.on(function (S) { st.k += (st.goal - st.k) * Math.min(1, S.dt * 18); if (S.force) st.k = st.goal; c.position.y = 0.034 + (1 - st.k) * lift; c.rotation.x = (o.arm ? (o.arm > 0 ? -1 : 1) : 0) * (1 - st.k) * 0.18; });
    return { x: x, set: function (k) { st.goal = k; }, top: P.polar(x, th, R + 0.055), g: G };
  };
  /* a hinge rod held by little posts with ball tops */
  P.rodline = function (K, g, x0, x1, th, R, mat, o) {
    o = o || {}; var h = o.h || 0.05, n = o.posts || Math.max(2, Math.round((x1 - x0) / 0.32));
    K.rod(P.polar(x0, th, R(x0) + h), P.polar(x1, th, R(x1) + h), o.r || 0.014, mat, { p: g });
    for (var i = 0; i < n; i++) { var x = x0 + (x1 - x0) * i / (n - 1), r = R(x); K.rod(P.polar(x, th, r - 0.01), P.polar(x, th, r + h), 0.011, mat, { p: g, cast: false }); K.ball(0.021, mat, P.polar(x, th, r + h), { p: g, cast: false }); }
  };
  /* a flat spoon-shaped touch piece (for little fingers and thumbs) */
  P.lever = function (K, g, x, th, R, len, w, mat, o) {
    o = o || {}; var G = K.group(P.polar(x, th, R + (o.h || 0.05)), { p: g, rx: th });
    var m = K.ball(1, mat, [0, 0, 0], { p: G }); m.scale.set(len / 2, 0.014, w / 2); if (o.turn) m.rotation.y = o.turn;
    return G;
  };
  /* a tube of changing width along a curve; texture runs along it. rad(u) */
  P.sweep = function (K, g, pts, rad, mat, o) {
    o = o || {};
    var cv = K.curve(pts, false), N = o.seg || 140, M = o.sides || 32, fr = cv.computeFrenetFrames(N, false), pos = [], uv = [], idx = [], i, j, pt = new T.Vector3();
    for (i = 0; i <= N; i++) {
      cv.getPointAt(i / N, pt); var r = rad(i / N), n = fr.normals[i], b = fr.binormals[i];
      for (j = 0; j <= M; j++) { var a = j / M * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; pos.push(pt.x + n.x * c + b.x * s, pt.y + n.y * c + b.y * s, pt.z + n.z * c + b.z * s); uv.push(j / M * (o.ru || 1), i / N * (o.rv || 1)); }
    }
    for (i = 0; i < N; i++) for (j = 0; j < M; j++) { var k = i * (M + 1) + j; idx.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); }
    var ge = new T.BufferGeometry(); ge.setIndex(idx); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.computeVertexNormals();
    var mm = mat.clone(); mm.side = T.DoubleSide;
    var m = K.mesh(ge, mm, null, { p: g, shell: o.shell !== false }); m.curve = cv; m.frames = fr; m.N = N;
    if (o.shell !== false) {
      var G = K.group(null, { p: g }), lm = new T.LineBasicMaterial({ color: '#1765b5', transparent: true, opacity: 0.5, toneMapped: false });
      for (i = 0; i <= N; i += Math.round(N / (o.rings || 14))) { var rg = []; for (j = 0; j <= M; j++) { var q = (i * (M + 1) + j) * 3; rg.push(new T.Vector3(pos[q], pos[q + 1], pos[q + 2])); } G.add(new T.Line(new T.BufferGeometry().setFromPoints(rg), lm.clone())); }
      for (j = 0; j < M; j += 4) { var ln = []; for (i = 0; i <= N; i++) { var w = (i * (M + 1) + j) * 3; ln.push(new T.Vector3(pos[w], pos[w + 1], pos[w + 2])); } G.add(new T.Line(new T.BufferGeometry().setFromPoints(ln), lm.clone())); }
      K.onlyXray(G);
    }
    return m;
  };
  /* cups close above the first open hole and open below it */
  P.follow = function (cups, xs) { return function (c) { var ox = c.n >= xs.length ? 1e9 : xs[c.n]; cups.forEach(function (q) { if (q.keep) return; q.set(q.x < ox - 0.01 ? 1 : 0); }); }; };
  function M7(root) { return root; }

  /* ================= flute ================= */
  var FF = [[1.26, 2.86, 0.05], [-1, -0.5, 0.3], [0, 0.74, 0.68]];
  var fx = [1.44, 1.72, 2.0, 2.3, 2.5, 2.7, 3.02];
  H.item({
    id: 'flute', fam: 'wind', region: 'eu', e: '🪈', n: '长笛|Flute',
    what: '横吹的金属长笛，管弦乐队里最灵活的高音乐器之一。虽然多半是银做的，但因为古时候用木头，仍然算“木管”。|A side-blown metal flute, one of the most agile high voices of the orchestra. It is usually silver, yet still counts as a woodwind because flutes used to be wooden.',
    how: '嘴唇把气流吹到唇板吹孔的对边，气流一进一出，推动管里的空气振动，没有簧片。按键上的软垫盖住音孔，盖得越多，空气柱越长，音越低。吹得更快更细，就跳到高八度。|The lips send a stream of air at the far edge of the hole in the lip plate; the stream flips in and out and shakes the air inside, with no reed at all. Padded keys cover the tone holes: the more are closed, the longer the air column and the lower the note. A faster, thinner stream jumps to the next octave.',
    nums: [['音域|Range', 'C4–C7（三个八度）|C4–C7 (3 octaves)'], ['长度|Length', '约 67 cm|about 67 cm'], ['按键|Keys', '约 16 个|about 16']],
    when: '横笛很古老；今天的按键长笛约 1847 年|side-blown flutes are ancient; the modern keyed flute dates from about 1847', year: 1847, place: ['慕尼黑, 德国|Munich, Germany', 48.14, 11.58],
    hist: '欧洲的长笛原来是木头的，只有几个孔。十九世纪，慕尼黑的特奥巴尔德·波姆把管子改成圆柱形，按声学重新安排音孔，再用一套连杆和垫片去盖它们。今天几乎所有长笛都沿用他的设计。|European flutes were once wooden with only a few holes. In the 19th century Theobald Boehm of Munich made the tube cylindrical, placed the holes by acoustics and added linked, padded keys to cover them. Nearly every flute today follows his design.',
    famous: ['《牧神午后前奏曲》开头独奏（德彪西）|Opening solo of Prélude à l\'après-midi d\'un faune (Debussy)', '《第二组曲：谐谑曲 Badinerie》（巴赫）|Badinerie from Orchestral Suite No. 2 (J. S. Bach)', '《G 大调长笛协奏曲》（莫扎特）|Flute Concerto in G major (Mozart)'],
    facts: ['吹长笛时，差不多一半的气会从吹口外面跑掉，所以很考验肺活量。|A good part of the breath passes outside the tube, so flute playing needs plenty of air.', '往空瓶口吹气“呜呜”响，就是长笛的原理。|Blowing across an empty bottle works just like a flute.'],
    care: '每次吹完用细棍卷布擦干管内的水。拿的时候握两端，不要捏按键连杆，垫片怕湿。|After playing, wipe the inside dry with a cloth on a rod. Hold it by the ends, never by the key rods, and keep the pads dry.',
    quiz: [
      ['金属做的长笛为什么叫木管乐器？|Why is a metal flute called a woodwind?', ['以前是木头做的|Flutes used to be made of wood', '里面有木片|It has wood inside', '在树上吹|It is played in trees'], 0, '分类看的是历史和发声方式。|The name follows its history and how it sounds.'],
      ['长笛有簧片吗？|Does a flute have a reed?', ['有两片|Two', '没有|None', '有一片|One'], 1, '它靠气流打在吹孔边上发声。|Air striking the edge of the hole makes the sound.'],
      ['关上更多的键，音会怎样？|What happens when more keys are closed?', ['更高|Higher', '更响|Louder', '更低|Lower'], 2, '空气柱变长了。|The air column gets longer.']
    ],
    wiki: ['Western concert flute', '长笛'], media: 'western concert flute', rec: 'File:Debussy - Syrinx.ogg',
    voice: { type: 'sustain', h: [1, 0.72, 0.34, 0.2, 0.1, 0.06, 0.04, 0.02], roll: 6000, vib: [5.3, 20, 0.22], attack: 0.06, release: 0.12, noise: 0.035, noiseF: 3600, noiseQ: 0.7, chiff: 0.1 },
    range: [60, 96], key: 0, maxPads: 15, base: 72, padFrom: 60,
    adj: { kind: 'length', n: '管长|Tube length' },
    tune: { n: '《绿袖子》（英国传统民歌）|Greensleeves (traditional English)', bpm: 132, seq: 'A4 C5:2 D5 E5:1.5 F5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:2 A4 A4:1.5 G#4:.5 A4 B4:2 G#4 E4:2 A4 C5:2 D5 E5:1.5 F5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4' },
    chain: ['吹气按键|Blow & press keys', '气流分流|Air jet flips', '管内空气柱|Air column', '声音传出|Sound', '变音高|Change pitch'],
    view: { cam: [0.1, 3.1, 5.4], at: [-0.12, 2.12, 0.2] },
    steps: [
      { c: '长笛横着拿，下唇贴着唇板，手指按下一个个带软垫的键。|The flute is held sideways with the lower lip on the lip plate, and the fingers press padded keys.', chain: 0 },
      P.step('气流打在吹孔对面的边上，一会儿进、一会儿出，每秒几百次。|The stream of air hits the far edge of the hole and flips in and out hundreds of times a second.', 1, FF, [0.02, 0, 0], [0.15, 0.75, 1.25]),
      { c: '透视看：空气在管里来回振动。盖住的键越多，橙色的驻波就越长。|Inside, the air vibrates to and fro. The more keys are closed, the longer the orange standing wave.', chain: 2, xray: true, cam: [0.1, 3.1, 4.8], at: [-0.12, 2.12, 0.2] },
      P.step('声音从第一个打开的音孔和吹孔传出去。看那些连杆：按一个键，能带动好几个垫片。|Sound leaves at the first open tone hole and at the blow hole. Look at the rods: one key can move several pads.', 3, FF, [2.2, 0, 0], [-0.35, 1.05, 2.6]),
      { c: '点音符试试，看键一个个打开、合上。|Try the notes and watch the keys open and close.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, sil = W.silver(), key = W.silver({ color: '#f1f3f6', roughness: 0.12 }), R = 0.078;
      K.stage({ paint: '#d9e2ea', floor: '#a87c50', kind: 'wood' });
      var G = P.frame(K, FF[0], FF[1], FF[2]); P.stretch(K, G);
      P.turned(K, G, [[0, -0.36], [0.05, -0.355], [0.082, -0.33], [0.082, -0.27], [0.07, -0.265], [0.068, -0.2], [0.066, 0], [0.072, 0.5], [R, 1.02], [R + 0.012, 1.025], [R + 0.014, 1.1], [R + 0.008, 1.24], [R + 0.014, 1.27], [R, 1.29], [R, 2.86], [R + 0.012, 2.865], [R + 0.012, 2.93], [R, 2.935], [R, 3.36], [R + 0.008, 3.365], [R + 0.008, 3.385], [R - 0.012, 3.385], [R - 0.014, 3.2]], sil, { shell: true, seg: 48 });
      /* lip plate: a curved oval saddle on the chimney */
      var lp = K.group([0, 0, 0], { p: G }), pos = [], idx = [], A = 24, B = 10;
      for (var i = 0; i <= B; i++) for (var j = 0; j <= A; j++) { var q = i / B, a = j / A * Math.PI * 2, x = Math.cos(a) * q * 0.2, d = Math.sin(a) * q * 0.125, t = P.polar(x, d / 0.095, 0.105 - q * q * 0.012); pos.push(t[0], t[1], t[2]); }
      for (i = 0; i < B; i++) for (j = 0; j < A; j++) { var k = i * (A + 1) + j; idx.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); }
      var lg = new T.BufferGeometry(); lg.setIndex(idx); lg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); lg.computeVertexNormals();
      K.mesh(lg, W.silver({ side: T.DoubleSide, color: '#f4f5f7', roughness: 0.1 }), null, { p: lp }); K.cyl(0.075, 0.085, 0.06, sil, [0, 0.075, 0], { p: lp });
      P.hole(K, G, 0, 0, 0.106, 0.044, { rx: 0.056, rim: '#ffffff' });
      /* the key system */
      var cups = [];
      [1.3, 1.44, 1.58, 1.72, 1.86, 2.0, 2.14, 2.3, 2.4, 2.5, 2.7, 2.84].forEach(function (x, i) { var r = i ? 0.063 : 0.04; if (x === 2.4) return; cups.push(P.cup(K, G, x, 0, R, r, key, { arm: -0.1, ring: i % 2 === 1, lift: 0.04 })); });
      [3.02, 3.16, 3.29].forEach(function (x) { cups.push(P.cup(K, G, x, 0.25, R, 0.066, key, { arm: -0.1, lift: 0.045 })); });
      var Rf = function () { return R; };
      P.rodline(K, G, 1.27, 2.2, -1.12, Rf, key, { posts: 4 }); P.rodline(K, G, 2.22, 2.9, -1.12, Rf, key, { posts: 3 }); P.rodline(K, G, 2.98, 3.34, -1.12, Rf, key, { posts: 3 });
      P.rodline(K, G, 1.6, 2.3, 1.25, Rf, key, { posts: 3 });
      P.lever(K, G, 2.92, 0.95, R, 0.2, 0.07, key, { h: 0.045 }); P.lever(K, G, 2.12, 1.15, R, 0.17, 0.06, key, { h: 0.05 }); [2.44, 2.6].forEach(function (x) { P.lever(K, G, x, 0.62, R, 0.1, 0.045, key, { h: 0.05 }); });
      var fy = R + 0.06;
      var lh = P.hand(K, G, [fx[0], fx[1], fx[2]].map(function (x) { return [x, fy, 0]; }), [0, 1, 0], [0, 0, -1], { s: 0.92, cuff: '#26334d', arm: [0.2, -0.3, -1], thumb: [1.6, -R, 0.03] });
      var rh = P.hand(K, G, [fx[3], fx[4], fx[5], fx[6]].map(function (x) { return [x, fy, 0]; }), [0, 1, 0], [0, 0.1, 1], { s: 0.92, cuff: '#26334d', arm: [0.2, -0.45, 1], thumb: [2.4, -R, 0] });
      P.mouth(K, G, [0, 0.19, 0.15], [0, 0.1, -0.03], 0.95);
      var fol = P.follow(cups, fx), c = P.control(K, S, { closed: 60, steps: [0, 2, 4, 5, 7, 9, 11], N: 7, x: fx, start: 0, end: 3.38, hands: [[lh, 0, 3], [rh, 3, 4]], g: G, also: fol });
      P.air(K, G, [[0, 0, 0], [3.38, 0, 0]], R * 0.85, { len: c.len, waves: c.waves, wa: 0.24 });
      var out = K.group([1, 0, 0], { p: G }); K.sound([0, 0.12, 0], { p: out, axis: 'y', move: [0, 0.9, 0], r0: 0.08, r1: 0.6 });
      K.sound([0, 0.16, 0], { p: G, axis: 'y', move: [0, 0.6, 0], r0: 0.08, r1: 0.4, n: 2, color: '#c0567a' });
      K.on(function () { out.position.x = c.len() * 3.38; });
      P.tag(K, G, '唇板和吹孔|Lip plate & blow hole', [-0.05, 0.24, 0]);
      P.tag(K, G, '带软垫的键|Padded keys', [1.86, 0.3, 0]);
      P.tag(K, G, '连杆|Hinge rods', [2.45, -0.08, 0.25]);
      P.tag(K, G, '尾管|Foot joint', [3.2, 0.26, 0]);
    }
  });

  /* ================= piccolo ================= */
  var FP = [[1.22, 2.52, 0.1], [-1, 0.42, 0.2], [0, 0.6, 0.8]];
  var px = [1.2, 1.42, 1.64, 1.98, 2.2, 2.42];
  H.item({
    id: 'piccolo', zoom: 1.14, fam: 'wind', region: 'eu', e: '🐦', n: '短笛|Piccolo',
    what: '长笛的“小弟弟”，只有长笛一半长，音高一个八度。它是乐队里最高的木管，再吵也听得见。|The flute\'s little sibling: half as long and an octave higher. It is the highest woodwind in the orchestra and can be heard over everyone.',
    how: '发声方法和长笛完全一样：气流在吹孔边上一进一出，推动管里的空气。因为管子只有一半长，空气来回一趟的时间也只要一半，所以音高了整整八度。很多短笛用黑木头做，声音比较圆润。|It works exactly like a flute: the air stream flips at the edge of the blow hole and drives the air in the tube. The tube is half as long, so each trip of the air takes half the time and the note is a whole octave higher. Many piccolos are made of dark wood for a rounder tone.',
    nums: [['音域|Range', '约 D5–C8|about D5–C8'], ['长度|Length', '约 32 cm|about 32 cm'], ['最高音|Top note', 'C8 约 4186 Hz，和钢琴最高音一样|C8, about 4,186 Hz, the piano\'s top note']],
    when: '约十八世纪|about the 18th century', year: 1750, place: ['维也纳, 奥地利|Vienna, Austria', 48.21, 16.37],
    hist: '名字来自意大利语“小”。它从军乐队的小横笛发展而来，十八世纪进入歌剧院。1808 年贝多芬在《第五交响曲》最后一个乐章用了它，从此成为乐队的一员；后来也装上了波姆式的按键。|Its name is Italian for "small". It grew out of the military fife and entered the opera house in the 18th century. Beethoven used it in the finale of his Fifth Symphony in 1808, and later it received Boehm-style keys.',
    famous: ['《星条旗永不落》短笛独奏（苏萨）|The Stars and Stripes Forever, piccolo solo (Sousa)', '《C 大调短笛协奏曲》RV 443（维瓦尔第）|Concerto in C major, RV 443 (Vivaldi)', '《胡桃夹子·中国舞》（柴可夫斯基）|Chinese Dance from The Nutcracker (Tchaikovsky)'],
    facts: ['乐谱上写的音比实际发出的音低八度，不然五线谱上面要画好多加线。|Its music is written an octave lower than it sounds, or the notes would float far above the staff.', '演奏者在高音区常戴耳塞保护听力。|Players often wear an earplug, because the top notes are piercing.'],
    care: '木管短笛怕冷热突变，先让它回到室温再吹。吹完用小布条擦干。|A wooden piccolo dislikes sudden heat or cold, so let it warm up first. Dry it with a small cloth after playing.',
    quiz: [
      ['短笛比长笛高多少？|How much higher than a flute is it?', ['一个八度|One octave', '一样高|The same', '两个音|Two notes'], 0, '长度减半，频率加倍。|Half the length, twice the frequency.'],
      ['Piccolo 是什么意思？|What does piccolo mean?', ['鸟|Bird', '小|Small', '银|Silver'], 1, '意大利语里就是“小”。|It is Italian for "small".'],
      ['短笛没有什么？|What does a piccolo not have?', ['吹孔|A blow hole', '按键|Keys', '簧片|A reed'], 2, '它和长笛一样靠气流发声。|Like the flute, it uses only a stream of air.']
    ],
    wiki: ['Piccolo', '短笛'], media: 'piccolo flute instrument',
    voice: { type: 'sustain', h: [1, 0.42, 0.2, 0.08, 0.04, 0.02], roll: 9000, vib: [5.6, 16, 0.2], attack: 0.035, release: 0.08, noise: 0.045, noiseF: 5500, noiseQ: 0.7, chiff: 0.12 },
    range: [74, 108], key: 7, maxPads: 15, base: 79, padFrom: 74,
    adj: { kind: 'length', n: '管长|Tube length' },
    tune: { n: '《扬基曲》（传统）|Yankee Doodle (traditional)', bpm: 168, seq: 'G5 G5 A5 B5 G5 B5 A5 D5 G5 G5 A5 B5 G5:2 F#5:2 G5 G5 A5 B5 C6 B5 A5 G5 F#5 D5 E5 F#5 G5:2 G5:2' },
    chain: ['吹气按键|Blow & press keys', '气流分流|Air jet flips', '短空气柱|Short air column', '声音传出|Sound', '变音高|Change pitch'],
    view: { cam: [0.3, 3.2, 5.2], at: [-0.05, 2.72, 0.35] },
    steps: [
      { c: '短笛很小，两只手要挤在一起。嘴唇吹出又细又快的气流。|The piccolo is tiny, so both hands squeeze close together. The lips make a thin, fast stream of air.', chain: 0 },
      P.step('气流打在吹孔边上，一秒钟进进出出一千次以上。|At the edge of the hole the air flips in and out more than a thousand times a second.', 1, FP, [0.05, 0, 0], [0.2, 0.7, 1.35]),
      { c: '透视看：管子只有长笛的一半长，里面的空气柱很短，振动得特别快。|Inside, the tube is only half as long as a flute\'s, so the short air column vibrates very quickly.', chain: 2, xray: true, cam: [0.3, 3.2, 4.7], at: [-0.05, 2.72, 0.35] },
      P.step('尖尖亮亮的声音从打开的音孔和吹孔传出去，盖过整个乐队。|The bright, piercing sound leaves at the open tone holes and blow hole and rides over the whole band.', 3, FP, [1.8, 0, 0], [-0.4, 0.9, 2.6]),
      { c: '点音符试试，再和长笛比一比：同样的指法，高一个八度。|Try the notes, then compare with the flute: the same fingering, one octave up.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, bk = W.ebony(), key = W.silver({ color: '#f1f3f6', roughness: 0.12 }), R0 = 0.135;
      K.stage({ paint: '#e6e0ee', floor: '#94694a', kind: 'rug', rug: '#5b3a78', trim: '#e6c86a' });
      var G = P.frame(K, FP[0], FP[1], FP[2]); P.stretch(K, G);
      var pr = [[0, -0.42], [0.1, -0.415], [0.128, -0.39], [0.128, -0.32], [0.118, -0.31], [0.13, -0.2], [0.142, 0], [0.138, 0.4], [0.132, 0.62]];
      P.turned(K, G, pr, bk, { shell: true });
      var bd = [[0.14, 0.66], [0.145, 0.7], [0.135, 0.82], [R0, 0.9], [0.128, 1.8], [0.118, 2.62], [0.126, 2.68], [0.128, 2.78], [0.085, 2.785], [0.08, 2.6]];
      P.turned(K, G, bd, bk, { shell: true });
      [[-0.315, 0.13], [0.6, 0.142], [0.68, 0.152], [2.76, 0.134]].forEach(function (q) { P.turned(K, G, [[q[1] - 0.012, q[0] - 0.032], [q[1], q[0] - 0.026], [q[1], q[0] + 0.026], [q[1] - 0.012, q[0] + 0.032]], key); });
      P.hole(K, G, 0, 0, 0.142, 0.06, { rx: 0.08, rim: '#5a4a42' });
      var Rf = function (x) { return P.rad(bd, x); }, cups = [];
      [1.02, 1.2, 1.31, 1.42, 1.53, 1.64, 1.78, 1.98, 2.09, 2.2, 2.42, 2.57].forEach(function (x, i) { if (i === 8 || i === 4) return; cups.push(P.cup(K, G, x, 0, Rf(x), i ? 0.07 : 0.045, key, { arm: -0.13, ring: false, lift: 0.05 })); });
      P.rodline(K, G, 0.95, 1.82, -1.05, Rf, key, { posts: 4, h: 0.06, r: 0.018 }); P.rodline(K, G, 1.88, 2.64, -1.05, Rf, key, { posts: 3, h: 0.06, r: 0.018 });
      P.lever(K, G, 2.55, 1.0, Rf(2.5), 0.24, 0.09, key); P.lever(K, G, 1.75, 1.2, Rf(1.7), 0.2, 0.08, key); [2.08, 2.3].forEach(function (x) { P.lever(K, G, x, 0.7, Rf(x), 0.11, 0.05, key); });
      var tip = function (x) { return [x, Rf(x) + 0.06, 0]; };
      var lh = P.hand(K, G, px.slice(0, 3).map(tip), [0, 1, 0], [0, 0, -1], { s: 1.32, cuff: '#6b1f2d', arm: [0.2, -0.3, -1], thumb: [1.35, -R0, 0.03] });
      var rh = P.hand(K, G, px.slice(3).map(tip), [0, 1, 0], [0, 0.1, 1], { s: 1.32, cuff: '#6b1f2d', arm: [0.35, -0.6, 1], thumb: [2.1, -R0, 0] });
      P.mouth(K, G, [0, 0.27, 0.2], [0, 0.14, -0.04], 1.4);
      var c = P.control(K, S, { closed: 74, steps: [0, 2, 4, 5, 7, 9, 11], N: 6, x: px, start: 0, end: 2.78, hands: [[lh, 0, 3], [rh, 3, 3]], g: G, y: 0.14, also: P.follow(cups, px) });
      P.air(K, G, [[0, 0, 0], [2.78, 0, 0]], 0.08, { len: c.len, waves: c.waves, wa: 0.3 });
      var out = K.group([1, 0, 0], { p: G }); K.sound([0, 0.18, 0], { p: out, axis: 'y', move: [0, 0.9, 0], r0: 0.08, r1: 0.65, speed: 1.5 });
      K.sound([0, 0.2, 0], { p: G, axis: 'y', move: [0, 0.6, 0], r0: 0.08, r1: 0.45, n: 2, color: '#c0567a', speed: 1.5 });
      K.on(function () { out.position.x = c.len() * 2.78; });
      P.tag(K, G, '吹孔|Blow hole', [-0.1, 0.28, 0]);
      P.tag(K, G, '黑木管身|Dark wood body', [0.45, 0.24, 0]);
      P.tag(K, G, '银键|Silver keys', [1.8, 0.34, 0]);
    }
  });

  /* ================= recorder ================= */
  var FC = [[0.42, 3.72, -0.3], [-0.2, -1, 0.32], [0, 0.32, 1]];
  var cx = [1.06, 1.3, 1.54, 1.86, 2.1, 2.36, 2.8];
  H.item({
    id: 'recorder', fam: 'wind', region: 'eu', e: '🎼', n: '竖笛（八孔直笛）|Recorder',
    what: '最容易吹响的木管乐器，世界各地的小学生都在学。别看简单，在巴洛克时代它可是正式的独奏乐器。|The easiest wind instrument to get a sound from, learned by schoolchildren all over the world. Simple as it looks, it was a serious solo instrument in the Baroque age.',
    how: '吹嘴里有一条窄窄的风道，帮你把气流整成薄薄一片，正好对准“窗口”的尖边。气流在尖边上下摆动，管里的空气就振动起来，跟哨子一样。按住的孔越多，音越低；拇指孔开一条小缝，音就跳高八度。|A narrow windway in the mouthpiece shapes your breath into a thin sheet and aims it at the sharp edge of the window, so there is nothing to learn about lips. The sheet flips up and down and the air inside vibrates, just like a whistle. More covered holes give lower notes; a thumb hole opened a crack jumps an octave.',
    nums: [['音域|Range', 'C5–D7（高音竖笛）|C5–D7 (soprano)'], ['指孔|Holes', '前 7 后 1|7 front, 1 back'], ['长度|Length', '约 33 cm（高音）|about 33 cm (soprano)']],
    when: '约十四世纪|about the 14th century', year: 1350, place: ['多德雷赫特, 荷兰|Dordrecht, Netherlands', 51.81, 4.67],
    hist: '荷兰多德雷赫特出土过一支约十四世纪的竖笛，是现存最早的之一。文艺复兴时有从很小到比人还高的一整套；巴赫、亨德尔、维瓦尔第都为它写过曲子。后来被音量更大的长笛取代，二十世纪又重新流行，并走进课堂。|One of the oldest surviving recorders, from about the 14th century, was found at Dordrecht. The Renaissance had whole families from tiny to taller than a person, and Bach, Handel and Vivaldi wrote for it. The louder flute replaced it, but it was revived in the 20th century and entered the classroom.',
    famous: ['《第四勃兰登堡协奏曲》（巴赫）|Brandenburg Concerto No. 4 (J. S. Bach)', '《竖笛奏鸣曲》（亨德尔）|Recorder Sonatas (Handel)', '《笛手的花园》（范·艾克）|Der Fluyten Lust-hof, The Flute\'s Garden of Delights (Jacob van Eyck)'],
    facts: ['英文名 recorder 和“录音”没关系，大概来自古语“背诵、练唱”。|The name has nothing to do with sound recording: it probably comes from an old word meaning to practise or recite a tune.', '最下面的孔常是两个小孔，盖住一个就能吹半音。|The lowest holes are often pairs; covering just one of the two gives a half step.'],
    care: '吹完用布条擦干。塑料的可以用温水洗；木头的不要泡水，偶尔擦一点油。|Dry it with a cloth after playing. Plastic ones can be washed in warm water; wooden ones must not be soaked and like a little oil now and then.',
    quiz: [
      ['竖笛为什么容易吹响？|Why is the recorder easy to sound?', ['风道帮你对准气流|A windway aims the air for you', '里面有电池|It has a battery', '它很重|It is heavy'], 0, '嘴唇不用做特别的形状。|The lips need no special shape.'],
      ['拇指孔在哪里？|Where is the thumb hole?', ['在嘴里|In the mouth', '在背面|At the back', '在最底下|At the very bottom'], 1, '拇指开一条缝就跳到高八度。|Opening it a crack jumps an octave.'],
      ['声音从哪里产生？|Where is the sound made?', ['指孔的盖子|At the key pads', '底部的喇叭口|At the foot', '窗口的尖边|At the sharp edge of the window'], 2, '气流在尖边上下摆动。|The air sheet flips above and below the edge.']
    ],
    wiki: ['Recorder (musical instrument)', '直笛'], media: 'soprano recorder musical instrument',
    voice: { type: 'sustain', h: [1, 0.1, 0.24, 0.04, 0.07, 0.015, 0.02], vib: [4.8, 7, 0.35], attack: 0.03, release: 0.07, noise: 0.028, noiseF: 4200, noiseQ: 0.7, chiff: 0.16 },
    range: [72, 98], key: 0, maxPads: 15, base: 79, padFrom: 72,
    adj: { kind: 'length', n: '管长|Pipe length' },
    tune: { n: '《两只老虎》（法国童谣 Frère Jacques）|Frère Jacques (French round)', bpm: 116, seq: 'F5 G5 A5 F5 F5 G5 A5 F5 A5 A#5 C6:2 A5 A#5 C6:2 C6:.5 D6:.5 C6:.5 A#5:.5 A5 F5 C6:.5 D6:.5 C6:.5 A#5:.5 A5 F5 F5 C5 F5:2 F5 C5 F5:2' },
    chain: ['吹气按孔|Blow & finger', '风道和尖边|Windway & edge', '管内空气柱|Air column', '声音传出|Sound', '变音高|Change pitch'],
    view: { cam: [0.8, 2.55, 5.5], at: [0.02, 2.05, 0.15] },
    steps: [
      { c: '含住笛嘴轻轻吹，左手在上、右手在下，用指腹盖住圆孔。|Blow gently into the beak. Left hand on top, right hand below, finger pads covering the round holes.', chain: 0 },
      P.step('透视看笛头：红木塞上面是一条窄风道，把气变成薄片，打在窗口的尖边上，上下摆动。|Look inside the head: above the wooden block runs a narrow windway. It turns the breath into a thin sheet that strikes the sharp edge of the window and flips up and down.', 1, FC, [0.4, 0, 0], [1.75, 0.25, 0.75], { xray: true }),
      { c: '管里的空气柱跟着振动。橙色点显示从窗口到第一个开孔的驻波。|The air column vibrates along. The orange dots show the standing wave from the window to the first open hole.', chain: 2, xray: true, cam: [1.3, 2.6, 4.8], at: [0.02, 2.05, 0.15] },
      P.step('清脆的声音从窗口、放开的指孔和笛脚传出去。|The clear sound leaves at the window, the open finger holes and the foot.', 3, FC, [1.9, 0, 0], [0.6, 0.6, 3.6]),
      { c: '点音符试试：从下往上一个个放开手指，就是 do re mi。|Try the notes: lift the fingers one by one from the bottom to climb do, re, mi.', chain: 4 }
    ],
    build: function (K, S) {
      var W = K.mat, mp = W.maple(), bone = W.ivory();
      K.stage({ paint: '#dfe9f2', floor: '#c39662', kind: 'rug', rug: '#3a6ea5', trim: '#f5df9a' });
      var G = P.frame(K, FC[0], FC[1], FC[2]); P.stretch(K, G);
      /* beak: straight on top, curved away underneath */
      var bk = [[0.0, 0.15], [0.5, 0.165], [0.5, -0.14]]; for (var i = 0; i <= 12; i++) { var u = i / 12; bk.push([0.5 - u * 0.5, -0.14 + 0.24 * Math.pow(u, 1.8)]); }
      K.extrude(bk, 0.25, bone, [0, 0, 0], { p: G, bevel: 0.035, shell: true });
      var hd = [[0.168, 0.46], [0.185, 0.48], [0.19, 0.56], [0.183, 0.6], [0.168, 0.62], [0.16, 0.7], [0.158, 0.78]];
      P.turned(K, G, hd, bone, { shell: true });
      var body = [[0.156, 0.62], [0.152, 0.72], [0.158, 0.76], [0.19, 0.79], [0.205, 0.84], [0.19, 0.89], [0.172, 0.91], [0.18, 0.93], [0.165, 0.95], [0.15, 0.98], [0.142, 1.1], [0.135, 1.6], [0.128, 2.2], [0.125, 2.48], [0.135, 2.5], [0.172, 2.53], [0.19, 2.58], [0.172, 2.63], [0.15, 2.65], [0.146, 2.7], [0.155, 2.84], [0.16, 2.98], [0.15, 3.08], [0.142, 3.14], [0.165, 3.17], [0.205, 3.23], [0.21, 3.3], [0.185, 3.37], [0.12, 3.375], [0.1, 3.3]];
      P.turned(K, G, body, mp, { shell: true, seg: 48, rings: 12 });
      [[0.84, 0.206], [2.58, 0.191], [3.26, 0.209]].forEach(function (q) { P.turned(K, G, [[q[1] - 0.02, q[0] - 0.03], [q[1] + 0.006, q[0] - 0.02], [q[1] + 0.006, q[0] + 0.02], [q[1] - 0.02, q[0] + 0.03]], bone, { shell: true, line: false }); });
      /* window and sloping lip */
      var dark = K.m.matte('#1a0f08');
      K.box(0.07, 0.03, 0.15, dark, [0.655, 0.155, 0], { p: G, r: 0 });
      var ramp = K.extrude([[0.69, 0.095], [0.9, 0.155], [0.9, 0.17], [0.69, 0.1]], 0.15, W.maple({ color: '#e8c49a' }), [0, 0, 0], { p: G, bevel: 0 });
      [-0.082, 0.082].forEach(function (z) { K.box(0.27, 0.035, 0.014, bone, [0.76, 0.15, z], { p: G, r: 0.004, shell: true }); });
      /* block and windway inside */
      K.extrude([[0.12, -0.01], [0.6, -0.12], [0.6, 0.1], [0.02, 0.1], [0.05, 0.06]], 0.17, K.m.matte('#a3482c'), [0, 0, 0], { p: G, bevel: 0.01 });
      /* holes: single, and pairs at the bottom */
      cx.forEach(function (x, i) { var r = P.rad(body, x); if (i > 4) { P.hole(K, G, x, 0.24, r, 0.036, { rim: '#e3b27a' }); P.hole(K, G, x, -0.3, r, 0.026, { rim: '#e3b27a' }); } else P.hole(K, G, x, 0, r, 0.052, { rim: '#e3b27a' }); });
      P.hole(K, G, 1.0, Math.PI, 0.148, 0.05, { rim: '#e3b27a' });
      var A = function (x) { return [x, P.rad(body, x), 0]; };
      var up = P.hand(K, G, cx.slice(0, 3).map(A), [0, 1, 0], [0, -0.15, -1], { s: 1.25, cuff: '#d6564a', arm: [0.55, -0.2, -1], thumb: [1.0, -0.17, 0] });
      var lo = P.hand(K, G, cx.slice(3).map(A), [0, 1, 0], [0, -0.15, 1], { s: 1.25, cuff: '#d6564a', arm: [0.35, -0.2, 1], thumb: [2.0, -0.17, 0] });
      P.mouth(K, G, [0.0, 0.1, 0], [0.4, 0.12, 0], 1.3, 1);
      var c = P.control(K, S, { closed: 72, steps: [0, 2, 4, 5, 7, 9, 11], N: 7, x: cx, start: 0.65, end: 3.37, hands: [[up, 0, 3], [lo, 3, 4]], g: G, y: 0.14 });
      P.air(K, G, [[0.65, 0, 0], [3.37, 0, 0]], 0.1, { len: c.len, waves: c.waves, wa: 0.32 });
      /* the thin air sheet that flips over the edge */
      var sheet = K.particles(90, '#ff7a1a', 0.12, function (i, v, S) { if (S.amp < 0.03) return false; var u = H.frac(S.t * 1.1 + i / 90), x = 0.04 + u * 0.82, f = Math.max(0, (x - 0.6) / 0.26); v.set(x, 0.122 + f * (0.005 + 0.07 * Math.sin(S.vib - u * 3)), (rnd(i) - 0.5) * 0.12); }, { p: G, tex: 'soft' }); sheet.material.depthTest = false; sheet.renderOrder = 9; K.onlyXray(sheet);
      var out = K.group([1, 0, 0], { p: G }); K.sound([0, 0.15, 0], { p: out, axis: 'y', move: [0, 0.9, 0], r0: 0.08, r1: 0.6 });
      K.sound([0.7, 0.2, 0], { p: G, axis: 'y', move: [0, 0.6, 0], r0: 0.08, r1: 0.45, n: 2, color: '#c0567a' });
      K.hitBox(0.4, 0.5, 0.5, [3.2, 0, 0], { m: 72 }, { p: G }); K.hitBox(0.5, 0.4, 0.4, [0.6, 0, 0], { m: 84 }, { p: G });
      K.on(function () { out.position.x = 0.65 + c.len() * 2.72; });
      P.tag(K, G, '窗口和尖边|Window & sharp edge', [0.75, 0.32, 0]);
      P.tag(K, G, '风道|Windway', [0.25, 0.26, 0], { xray: true });
      P.tag(K, G, '木塞|Block', [0.35, -0.2, 0], { xray: true });
      P.tag(K, G, '指孔|Finger holes', [1.7, 0.26, 0]);
      P.tag(K, G, '双孔|Double holes', [2.8, 0.28, 0]);
    }
  });
})();
