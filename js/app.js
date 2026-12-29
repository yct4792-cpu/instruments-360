/* Instruments 360 — pages: home, list, one instrument, compare, guess, map + timeline, about. */
(function () {
  'use strict';
  var H = window.H360;
  var view = document.getElementById('view'), nav = document.getElementById('nav');
  var sim = null, lang = 'both';
  try { lang = localStorage.getItem('mi360-lang') || 'both'; } catch (e) {}

  var FAMS = H.FAMS, famById = {};
  FAMS.forEach(function (r) { famById[r[0]] = r; });

  function part(s, i) { s = String(s == null ? '' : s); var k = s.indexOf('|'); return k < 0 ? s : i ? s.slice(k + 1) : s.slice(0, k); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  /* bilingual html: both languages are always there, CSS shows the chosen ones */
  function B(s) {
    s = String(s == null ? '' : s);
    if (s.indexOf('|') < 0) return esc(s);
    return '<span class="zh">' + esc(part(s, 0)) + '</span><span class="en">' + esc(part(s, 1)) + '</span>';
  }
  /* plain text in the chosen language(s), for canvas tags and attributes */
  function tx(s) { if (String(s).indexOf('|') < 0) return String(s); return lang === 'zh' ? part(s, 0) : lang === 'en' ? part(s, 1) : part(s, 0) + ' ' + part(s, 1); }
  function $(q, el) { return (el || document).querySelector(q); }
  function $$(q, el) { return Array.from((el || document).querySelectorAll(q)); }
  var inClaude = /claude|anthropic/i.test(location.hostname) || location.protocol === 'about:';
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem('mi360-' + k); localStorage.setItem('mi360-' + k, v); } catch (e) { return null; } }

  /* ---------- language ---------- */
  function setLang(l) {
    lang = l; store('lang', l);
    document.body.dataset.lang = l;
    document.documentElement.lang = l === 'en' ? 'en' : 'zh';
    $$('#langs button').forEach(function (b) { b.classList.toggle('on', b.dataset.l === l); });
  }
  $$('#langs button').forEach(function (b) { b.onclick = function () { setLang(b.dataset.l); route(); }; });

  /* ---------- pieces ---------- */
  function items() { return H.items; }
  function img(it) { return (window.THUMBS && window.THUMBS[it.id]) || 'img/' + it.id + '.jpg'; }
  function card(it) {
    return '<a class="card" href="#i-' + it.id + '"><span class="pic"><em>' + it.e + '</em><img loading="lazy" alt="" src="' + img(it) + '" onerror="this.remove()"></span><b>' + B(it.n) + '</b></a>';
  }
  function quizBlock(q, n) {
    var order = shuffle(q[1].map(function (_, i) { return i; }));
    return '<div class="quiz"><p class="qq"><i>' + n + '</i> ' + B(q[0]) + '</p>' + order.map(function (i) {
      return '<button type="button" data-ok="' + (i === q[2] ? 1 : 0) + '">' + B(q[1][i]) + '</button>';
    }).join('') + '<p class="why" hidden>' + B(q[3]) + '</p></div>';
  }
  function wireQuiz(root, done) {
    var got = 0, answered = 0, total = $$('.quiz', root).length;
    $$('.quiz', root).forEach(function (box) {
      $$('button', box).forEach(function (b) {
        b.onclick = function () {
          if (box.dataset.done) return;
          box.dataset.done = 1; answered++;
          if (b.dataset.ok === '1') got++; else b.classList.add('bad');
          $('button[data-ok="1"]', box).classList.add('good');
          $('.why', box).hidden = false;
          done(got, answered, total);
        };
      });
    });
  }

  /* ---------- pop-up for Wikipedia, photos, videos, maps ---------- */
  var modal = document.getElementById('modal'), mbody = document.getElementById('mbody'), mtitle = document.getElementById('mtitle'), mtabs = document.getElementById('mtabs');
  function closeModal() { modal.hidden = true; mbody.textContent = ''; }
  var COMMONS = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*';
  $('#mclose').onclick = closeModal;
  modal.onclick = function (e) { if (e.target === modal) closeModal(); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
  function out(url, label) { return '<a class="btn ghost" target="_blank" rel="noopener" href="' + esc(url) + '">' + label + ' ↗</a>'; }
  function openModal(it, tab) {
    modal.hidden = false;
    mtitle.innerHTML = it.e + ' ' + B(it.n);
    var tabs = [['wiki', '📖', '维基|Wiki'], ['rec', '🎧', '录音|Recording'], ['photo', '🖼️', '照片|Photos'], ['video', '🎬', '视频|Videos'], ['map', '🗺️', '地图|Map']];
    mtabs.innerHTML = tabs.map(function (t) { return '<button type="button" data-t="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + ' ' + B(t[2]) + '</button>'; }).join('');
    $$('button', mtabs).forEach(function (b) { b.onclick = function () { openModal(it, b.dataset.t); }; });
    mbody.textContent = '';
    var offline = inClaude ? '<p class="note">' + B('这个预览页不能载入外部网站，请用下面的按钮打开。安装版（网页托管后）会在这里直接显示。|This preview page cannot load outside sites, so use the button below. The hosted app shows it right here.') + '</p>' : '';
    if (tab === 'wiki') {
      var codes = lang === 'en' ? ['en', 'zh'] : ['zh', 'en'];
      var show = function (c) {
        var title = it.wiki[c === 'en' ? 0 : 1];
        var url = 'https://' + c + '.m.wikipedia.org/wiki/' + encodeURIComponent(title.replace(/ /g, '_')) + (c === 'zh' ? '?variant=zh-cn' : '');
        mbody.innerHTML = '<div class="row">' + codes.map(function (k) { return '<button type="button" class="chip ' + (k === c ? 'on' : '') + '" data-c="' + k + '">' + (k === 'zh' ? '中文' : 'English') + '</button>'; }).join('') + out(url, B('在浏览器打开|Open in browser')) + '</div>' + offline + (inClaude ? '' : '<iframe title="Wikipedia" src="' + esc(url) + '"></iframe>');
        $$('button[data-c]', mbody).forEach(function (b) { b.onclick = function () { show(b.dataset.c); }; });
      };
      show(codes[0]);
    } else if (tab === 'map') {
      var p = it.place, lat = p[1], lon = p[2];
      var osm = 'https://www.openstreetmap.org/export/embed.html?bbox=' + [lon - 9, lat - 6, lon + 9, lat + 6].join('%2C') + '&layer=mapnik&marker=' + lat + '%2C' + lon;
      mbody.innerHTML = '<p><b>📍 ' + B(p[0]) + '</b> · ' + it.year + '</p><p>' + B(it.hist) + '</p>' + offline + (inClaude ? '' : '<iframe title="Map" src="' + osm + '"></iframe>') + '<div class="row">' + out('https://www.openstreetmap.org/?mlat=' + lat + '&mlon=' + lon + '#map=8/' + lat + '/' + lon, B('打开大地图|Open full map')) + '</div>';
    } else if (tab === 'rec') {
      recording(it);
    } else {
      var video = tab === 'video';
      var search = video ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(it.wiki[0].replace(/\s*\(.*\)/, '') + ' instrument performance and how it works') : 'https://commons.wikimedia.org/w/index.php?search=' + encodeURIComponent(it.media) + '&title=Special%3AMediaSearch&type=image';
      var foot = '<div class="row">' + out(search, video ? B('在 YouTube 搜索演奏视频|Search YouTube for performances') : B('在 Wikimedia 看更多|More on Wikimedia')) + '</div>';
      if (inClaude) { mbody.innerHTML = offline + foot; return; }
      mbody.innerHTML = '<p class="note">' + B('正在载入…|Loading…') + '</p>' + foot;
      var api = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=' + (video ? 8 : 18) +
        '&gsrsearch=' + encodeURIComponent(it.media + (video ? ' filetype:video' : ' filetype:bitmap')) +
        (video ? '&prop=videoinfo&viprop=url|mime|derivatives&viurlwidth=480' : '&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=480');
      fetch(api).then(function (r) { return r.json(); }).then(function (j) {
        if (modal.hidden || !$('button[data-t="' + tab + '"].on', mtabs)) return;
        var pages = Object.values((j.query && j.query.pages) || {}).sort(function (a, b) { return a.index - b.index; });
        var html = '';
        pages.forEach(function (pg) {
          var name = esc(pg.title.replace(/^File:/, '').replace(/\.\w+$/, ''));
          if (video) {
            var vi = pg.videoinfo && pg.videoinfo[0]; if (!vi) return;
            var src = (vi.derivatives || []).filter(function (d) { return /webm|mp4|quicktime/.test(d.type) && (d.height || 999) <= 480; });
            html += '<figure><video controls playsinline preload="none" poster="' + esc(vi.thumburl || '') + '">' + src.map(function (d) { return '<source src="' + esc(d.src) + '" type=\'' + esc(d.type) + '\'>'; }).join('') + '<source src="' + esc(vi.url) + '"></video><figcaption><a target="_blank" rel="noopener" href="' + esc(vi.descriptionurl) + '">' + name + ' ↗</a></figcaption></figure>';
          } else {
            var ii = pg.imageinfo && pg.imageinfo[0]; if (!ii) return;
            html += '<figure class="ph"><img loading="lazy" src="' + esc(ii.thumburl) + '" alt="' + name + '"><figcaption><a target="_blank" rel="noopener" href="' + esc(ii.descriptionurl) + '">' + name + ' ↗</a></figcaption></figure>';
          }
        });
        mbody.innerHTML = (html ? '<div class="' + (video ? 'vids' : 'grid') + '">' + html + '</div>' : '<p class="note">' + B('没有找到，试试下面的按钮。|Nothing found. Try the button below.') + '</p>') + '<p class="note">' + B('来自 Wikimedia Commons 搜索，未逐一核对。|From a Wikimedia Commons search, not checked one by one.') + '</p>' + foot;
        $$('figure.ph img', mbody).forEach(function (im) { im.onclick = function () { im.parentNode.classList.toggle('big'); }; });
      }).catch(function () { mbody.innerHTML = '<p class="note">' + B('载入失败（需要网络）。|Could not load (needs internet).') + '</p>' + foot; });
    }
  }


  /* real recordings from Wikimedia Commons: files named in the data first, then a search */
  function recording(it) {
    var name = it.wiki[0].replace(/\s*\(.*\)/, ''), search = 'https://commons.wikimedia.org/w/index.php?search=' + encodeURIComponent((it.media || name) + ' filetype:audio') + '&title=Special%3ASearch';
    var yt = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(name + ' solo performance');
    var foot = '<div class="row">' + out(search, B('在 Wikimedia 找录音|Find recordings on Wikimedia')) + out(yt, B('在 YouTube 听真实演奏|Hear it played on YouTube')) + '</div>';
    if (inClaude) { mbody.innerHTML = '<p class="note">' + B('这个预览页不能载入外部网站，请用下面的按钮打开。安装版（网页托管后）会在这里直接播放。|This preview page cannot load outside sites, so use a button below. The hosted app plays recordings right here.') + '</p>' + foot; return; }
    mbody.innerHTML = '<p class="note">' + B('正在载入…|Loading…') + '</p>' + foot;
    var get = function (q) { return fetch(COMMONS + q + '&prop=imageinfo&iiprop=url|mime|mediatype|extmetadata').then(function (r) { return r.json(); }).then(function (j) { return Object.values((j.query && j.query.pages) || {}).sort(function (a, b) { return (a.index || 0) - (b.index || 0); }); }); };
    var jobs = [get('&generator=search&gsrnamespace=6&gsrlimit=20&gsrsearch=' + encodeURIComponent((it.media || name) + ' filetype:audio'))];
    if (it.rec) jobs.unshift(get('&titles=' + encodeURIComponent([].concat(it.rec).join('|'))));
    Promise.all(jobs).then(function (lists) {
      if (modal.hidden || !$('button[data-t="rec"].on', mtabs)) return;
      var seen = {}, html = '', count = 0;
      lists.forEach(function (pages) {
        pages.forEach(function (pg) {
          var ii = pg.imageinfo && pg.imageinfo[0];
          if (!ii || seen[pg.title] || count >= 8 || !(ii.mediatype === 'AUDIO' || /audio|ogg|midi/.test(ii.mime)) || /midi/.test(ii.mime)) return;
          /* skip spoken word: pronunciations and read-aloud articles */
          if (/pronunc|^File:[A-Za-z]{2,3}[-_]|^File:LL-|spoken|wikipedia/i.test(pg.title)) return;
          seen[pg.title] = 1; count++;
          var nm = esc(pg.title.replace(/^File:/, '').replace(/\.\w+$/, ''));
          html += '<figure class="au"><figcaption><a target="_blank" rel="noopener" href="' + esc(ii.descriptionurl) + '">' + nm + ' ↗</a></figcaption><audio controls preload="none" src="' + esc(ii.url) + '"></audio></figure>';
        });
      });
      mbody.innerHTML = (html || '<p class="note">' + B('没有找到录音，试试下面的按钮。|No recording found. Try a button below.') + '</p>') + '<p class="note">' + B('录音来自 Wikimedia Commons，没有逐一听过；作者与许可见各文件页面。|Recordings come from Wikimedia Commons and were not listened to one by one. Each file page shows its author and licence.') + '</p>' + foot;
    }).catch(function () { mbody.innerHTML = '<p class="note">' + B('载入失败（需要网络）。|Could not load (needs internet).') + '</p>' + foot; });
  }

  /* ---------- one instrument ---------- */
  function itemPage(it) {
    var list = items().filter(function (x) { return x.fam === it.fam; }), i = list.indexOf(it), prev = list[(i - 1 + list.length) % list.length], next = list[(i + 1) % list.length];
    var fam = famById[it.fam], pads = H.padsOf(it), adj = H.adjOf(it), perc = !!it.pads;
    var S0 = H.newState(it);
    var lo = perc ? 0 : it.range[0], hi = perc ? pads.length - 1 : it.range[1];
    view.innerHTML =
      '<div class="ih"><a href="#list-' + it.fam + '" class="back" aria-label="Back">‹</a><h1>' + it.e + ' ' + B(it.n) + '</h1></div>' +
      '<div id="simbox"><div id="stage">' +
      '<div class="ov tl" id="modes"><button type="button" data-m="auto" class="on">' + B('自动|Auto') + '</button><button type="button" data-m="real">' + B('外观|Outside') + '</button><button type="button" data-m="xray">' + B('X光|X-ray') + '</button></div>' +
      '<div class="ov tr"><button type="button" id="full" title="Full screen">⛶</button><button type="button" id="sound" title="Sound">🔇</button><button type="button" id="slow" title="Slow motion">🐢</button><button type="button" id="tags" title="Labels" class="on">🏷️</button></div>' +
      '<div class="ov br"><button type="button" id="zin" title="Zoom in">＋</button><button type="button" id="zout" title="Zoom out">－</button><button type="button" id="rst" title="Reset view">⟲</button></div>' +
      '</div><div id="panel">' +
      '<div class="playbox"><p class="ph1">👆 ' + B('点下面的按钮，或直接点模型，就能演奏|Tap a button below, or tap the model, to play') + '</p>' +
      '<div class="pads' + (perc ? ' perc' : '') + '" id="pads">' + pads.map(function (p, k) { return '<button type="button" data-i="' + k + '">' + B(p.n) + '</button>'; }).join('') + '</div>' +
      (it.tune ? '<button type="button" class="btn demo" id="demo">♪ ' + B('示范曲|Demo tune') + '<small>' + B(it.tune.n) + '</small></button>' : '') + '</div>' +
      '<div class="cap" id="cap"></div>' +
      '<div class="chain">' + it.chain.map(function (x, k) { return (k ? '<i>→</i>' : '') + '<span data-k="' + k + '">' + B(x) + '</span>'; }).join('') + '</div>' +
      '<div class="ctl"><button type="button" id="pre" title="Previous step">⏮</button><button type="button" id="pp" title="Play or pause" class="big">⏸</button><button type="button" id="nx" title="Next step">⏭</button><button type="button" id="re" title="Replay">↻</button><select id="spd" aria-label="Speed"><option value="0.15">0.15×</option><option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></div>' +
      '<div class="steps" id="steps">' + it.steps.map(function (s, k) { return '<button type="button" data-i="' + k + '"><i></i>' + (k + 1) + '</button>'; }).join('') + '</div>' +
      (perc ? '' : '<label class="slider"><span>🎵 ' + B('音高|Pitch') + ' <b id="nval"></b></span><input type="range" id="pitch" min="' + lo + '" max="' + hi + '" step="1" value="' + S0.note + '"></label>') +
      '<label class="slider"><span>🔊 ' + B('响度|Loudness') + ' <b id="lval"></b></span><input type="range" id="loud" min="0.1" max="1" step="0.05" value="' + S0.loud + '"></label>' +
      '<label class="slider"><span>🎚️ ' + B(adj.n) + ' <b id="aval"></b></span><input type="range" id="adj" min="' + adj.min + '" max="' + adj.max + '" step="0.01" value="1"><small class="note">' + B(adj.law) + '</small></label>' +
      '<div class="reads" id="reads"></div>' +
      '</div></div>' +
      '<div class="row media"><button type="button" class="btn" data-t="rec">🎧 ' + B('录音|Recording') + '</button><button type="button" class="btn" data-t="wiki">📖 ' + B('维基|Wiki') + '</button><button type="button" class="btn" data-t="photo">🖼️ ' + B('照片|Photos') + '</button><button type="button" class="btn" data-t="video">🎬 ' + B('视频|Videos') + '</button><button type="button" class="btn" data-t="map">🗺️ ' + B('地图|Map') + '</button></div>' +
      '<p class="note">' + B('模型和声音都是程序做出来的示意；想听真乐器请按“录音”。|The model and the sound are computer-made illustrations. Press Recording to hear the real thing.') + '</p>' +
      '<section><h2>' + B('这是什么|What it is') + '</h2><p><a class="chip" href="#list-' + it.fam + '">' + fam[1] + ' ' + B(fam[2]) + '</a></p><p>' + B(it.what) + '</p></section>' +
      '<section><h2>' + B('怎样发声|How it makes sound') + '</h2><p>' + B(it.how) + '</p><ol class="how">' + it.steps.map(function (s, k) { return '<li data-i="' + k + '">' + B(s.c) + '</li>'; }).join('') + '</ol></section>' +
      '<section><h2>' + B('音域与关键数字|Range and key numbers') + '</h2><dl class="nums">' + it.nums.map(function (n) { return '<div><dt>' + B(n[0]) + '</dt><dd>' + B(n[1]) + '</dd></div>'; }).join('') + '</dl><p class="note">' + B('常见的大约数值，不同乐器、不同调法会不一样。|Common approximate values; makers and tunings differ.') + '</p></section>' +
      '<section><h2>' + B('历史|History') + '</h2><p><b>' + B(it.when) + '</b> · ' + B(it.place[0]) + '</p><p>' + B(it.hist) + '</p></section>' +
      '<section><h2>' + B('名曲与著名场合|Famous pieces') + '</h2><ul>' + it.famous.map(function (f) { return '<li>' + B(f) + '</li>'; }).join('') + '</ul></section>' +
      '<section><h2>' + B('趣味知识|Fun facts') + '</h2><ul>' + it.facts.map(function (f) { return '<li>' + B(f) + '</li>'; }).join('') + '</ul></section>' +
      '<section class="safe"><h2>🧽 ' + B('保养|Care') + '</h2><p>' + B(it.care) + '</p></section>' +
      '<section id="quizzes"><h2>' + B('小测验|Quiz') + ' <span id="score"></span></h2>' + it.quiz.map(function (q, k) { return quizBlock(q, k + 1); }).join('') + '</section>' +
      '<div class="row"><a class="btn ghost" href="#compare-' + it.id + '">⚖️ ' + B('和别的乐器比一比声音|Compare its sound') + '</a></div>' +
      '<div class="pn"><a href="#i-' + prev.id + '">‹ ' + prev.e + ' ' + B(prev.n) + '</a><a href="#i-' + next.id + '">' + B(next.n) + ' ' + next.e + ' ›</a></div>';

    $$('.media .btn', view).forEach(function (b) { b.onclick = function () { openModal(it, b.dataset.t); }; });
    wireQuiz($('#quizzes'), function (got, n, total) { $('#score').textContent = '⭐ ' + got + ' / ' + total; });

    var stage = $('#stage'), box = $('#simbox');
    var soundBtn = $('#sound');
    function soundOn(v) { H.audio.set(v); soundBtn.textContent = v ? '🔊' : '🔇'; soundBtn.classList.toggle('on', v); }
    soundBtn.textContent = H.audio.on ? '🔊' : '🔇';
    var webgl = H.webgl();
    var stepBtns = $$('#steps button'), how = $$('.how li'), chain = $$('.chain span'), padBtns = $$('#pads button');
    var lit = 0;
    var hooks = {
      text: tx,
      sound: function () { soundOn(true); },
      step: function (k) {
        var s = it.steps[k];
        $('#cap').innerHTML = '<em>' + (k + 1) + '/' + it.steps.length + '</em><p>' + B(s.c) + '</p>';
        stepBtns.forEach(function (b, j) { b.classList.toggle('on', j === k); b.classList.toggle('done', j < k); });
        how.forEach(function (li, j) { li.classList.toggle('on', j === k); });
        var cur = s.chain == null ? Math.min(k, it.chain.length - 1) : s.chain;
        chain.forEach(function (e, j) { e.classList.toggle('on', j === cur); });
      },
      view: function (m) { $$('#modes button').forEach(function (b) { b.classList.toggle('on', b.dataset.m === m); }); },
      play: function (p) { $('#pp').textContent = p ? '⏸' : '▶'; },
      hit: function (pad, S) {
        padBtns.forEach(function (b) { b.classList.remove('hit'); });
        var at = pads.findIndex(function (p) { return perc ? p.k === pad.k : p.m === pad.m; });
        if (at >= 0) { padBtns[at].classList.add('hit'); clearTimeout(lit); lit = setTimeout(function () { padBtns[at].classList.remove('hit'); }, 300); }
        var pi = $('#pitch'); if (pi && pad.m != null) pi.value = pad.m;
        hooks.tick(S);
      },
      tick: function (S) {
        stepBtns.forEach(function (b, j) { b.firstChild.style.width = j < S.step ? '100%' : j > S.step ? '0' : Math.round(S.f * 100) + '%'; });
        var pad = perc ? pads[S.pad] || pads[0] : H.padFor(it, { m: S.note });
        var f = H.freqOf(it, pad, S.adj);
        if (!perc) $('#nval').textContent = H.noteName(S.note);
        $('#lval').textContent = Math.round(S.loud * 100) + '%';
        $('#aval').textContent = '×' + (+S.adj).toFixed(2);
        var pitched = !perc || pad.m != null;
        var html = '<span><small>' + B('正在弹|Playing') + '</small><b>' + (perc ? B(pad.n) : H.noteName(S.note)) + '</b></span>' +
          (pitched ? '<span><small>' + B('频率|Frequency') + '</small><b>' + (f < 100 ? f.toFixed(1) : Math.round(f)) + ' Hz</b></span><span><small>' + B('声波长度|Wavelength') + '</small><b>' + (343 / f >= 1 ? (343 / f).toFixed(2) + ' m' : Math.round(34300 / f) + ' cm') + '</b></span>' : '<span><small>' + B('音高|Pitch') + '</small><b>' + B('没有固定音高|no fixed pitch') + '</b></span>');
        var el = $('#reads'); if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
      }
    };
    padBtns.forEach(function (b) {
      b.onclick = function () {
        soundOn(true);
        if (sim) sim.hit(+b.dataset.i); else H.audio.note(it, pads[+b.dataset.i], {});
      };
    });
    if ($('#demo')) $('#demo').onclick = function () { soundOn(true); if (sim) sim.tune(); else H.audio.tune(it, 40); };
    if (!webgl) { stage.innerHTML = '<p class="note pad">' + B('这台设备无法显示 3D（WebGL 未开启）。声音、文字与测验仍可使用。|This device cannot show 3D (WebGL is off). Sound, text and quiz still work.') + '</p>'; return; }
    try { sim = H.Sim(stage, it, hooks); }
    catch (err) { console.error(err); stage.innerHTML = '<p class="note pad">3D error: ' + esc(err.message) + '</p>'; return; }
    H.current = sim;
    hooks.tick(sim.S);
    $$('#modes button').forEach(function (b) { b.onclick = function () { sim.view(b.dataset.m); }; });
    $('#pp').onclick = function () { sim.play(!sim.st.playing); };
    $('#re').onclick = function () { sim.replay(); };
    $('#pre').onclick = function () { sim.go(sim.S.step - 1, 0); };
    $('#nx').onclick = function () { sim.go(sim.S.step + 1, 0); };
    stepBtns.forEach(function (b) { b.onclick = function () { sim.go(+b.dataset.i, 0); sim.play(true); }; });
    how.forEach(function (li) { li.onclick = function () { sim.go(+li.dataset.i, 0); sim.play(true); box.scrollIntoView({ behavior: 'smooth' }); }; });
    $('#spd').onchange = function () { sim.speed(+this.value); $('#slow').classList.toggle('on', +this.value < 1); };
    $('#slow').onclick = function () { var slow = !this.classList.contains('on'); this.classList.toggle('on', slow); $('#spd').value = slow ? '0.25' : '1'; sim.speed(slow ? 0.25 : 1); if (slow && sim.S.step < 2) sim.go(2, 0); sim.play(true); };
    if ($('#pitch')) {
      $('#pitch').oninput = function () { var m = +this.value; sim.S.note = m; hooks.tick(sim.S); };
      $('#pitch').onchange = function () { soundOn(true); sim.playNote(+this.value); };
    }
    $('#loud').oninput = function () { sim.loud(+this.value); };
    $('#loud').onchange = function () { soundOn(true); sim.again(); };
    $('#adj').oninput = function () { sim.adj(+this.value); };
    $('#adj').onchange = function () { soundOn(true); sim.again(); };
    $('#zin').onclick = function () { sim.zoom(1 / 1.22); };
    $('#zout').onclick = function () { sim.zoom(1.22); };
    $('#rst').onclick = function () { sim.reset(); };
    $('#tags').onclick = function () { var on = !this.classList.contains('on'); this.classList.toggle('on', on); sim.labels(on); };
    soundBtn.onclick = function () { soundOn(!H.audio.on); };
    $('#full').onclick = function () {
      var on = !box.classList.contains('fs');
      box.classList.toggle('fs', on); document.body.classList.toggle('has-fs', on);
      $('#full').textContent = on ? '✕' : '⛶';
      try {
        if (on && box.requestFullscreen) box.requestFullscreen().catch(function () {});
        else if (!on && document.fullscreenElement) document.exitFullscreen();
      } catch (e) {}
    };
  }
  document.addEventListener('fullscreenchange', function () {
    var box = document.getElementById('simbox');
    if (!document.fullscreenElement && box && box.classList.contains('fs')) { box.classList.remove('fs'); document.body.classList.remove('has-fs'); var f = document.getElementById('full'); if (f) f.textContent = '⛶'; }
  });

  /* ---------- home and list ---------- */
  function home() {
    var all = items();
    var pick = all.length ? all[Math.floor(Math.random() * all.length)] : null;
    view.innerHTML = '<div class="hero"><h1>' + B('乐器 360|Instruments 360') + '</h1><p>' + B(all.length + ' 种世界乐器：会动的 3D 模型、X 光透视、点一点就能演奏。|' + all.length + ' instruments from around the world: moving 3D models, X-ray view, and you can play each one.') + '</p></div>' +
      '<div class="duo"><a href="#guess"><span>🎧</span><b>' + B('听音猜乐器|Guess the instrument') + '</b></a><a href="#compare"><span>⚖️</span><b>' + B('两种声音比一比|Compare two sounds') + '</b></a></div>' +
      '<h2>' + B('按家族找|Find by family') + '</h2><div class="rooms">' + FAMS.map(function (r) {
        var n = all.filter(function (i) { return i.fam === r[0]; }).length;
        return n ? '<a href="#list-' + r[0] + '"><span>' + r[1] + '</span><b>' + B(r[2]) + '</b><small>' + n + '</small></a>' : '';
      }).join('') + '</div>' +
      '<h2>' + B('按地区找|Find by region') + '</h2><div class="chips wrap">' + REGIONS.map(function (r) { return '<a class="chip" href="#list-r-' + r[0] + '">' + B(r[1]) + '</a>'; }).join('') + '</div>' +
      (pick ? '<h2>' + B('今天认识一个|Meet one today') + '</h2><div class="cards one">' + card(pick) + '</div>' : '') +
      '<div class="row"><button type="button" class="btn" id="install" hidden>⬇️ ' + B('安装到手机|Install app') + '</button><a class="btn ghost" href="#quiz">❓ ' + B('知识测验|Quiz') + '</a><a class="btn ghost" href="#about">ℹ️ ' + B('关于与说明|About') + '</a></div>';
    var ib = $('#install');
    if (deferred) { ib.hidden = false; ib.onclick = function () { deferred.prompt(); deferred = null; ib.hidden = true; }; }
  }
  var REGIONS = [['cn', '中国|China'], ['sea', '马来西亚与东南亚|Malaysia & Southeast Asia'], ['asia', '东亚与中亚|East & Central Asia'], ['in', '印度|India'], ['me', '中东|Middle East'], ['af', '非洲|Africa'], ['la', '拉丁美洲|Latin America'], ['eu', '欧洲|Europe'], ['na', '北美|North America'], ['oc', '大洋洲|Oceania']];
  var q = '';
  function listPage(key) {
    var all = items(), region = key.indexOf('r-') === 0 ? key.slice(2) : '', fam = region ? '' : key;
    view.innerHTML = '<h1>' + B('全部乐器|All instruments') + '</h1><input id="q" type="search" placeholder="🔍 搜索 search: drum, 二胡…" value="' + esc(q) + '">' +
      '<div class="chips" id="famchips"><a class="chip' + (!key ? ' on' : '') + '" href="#list">' + B('全部|All') + '</a>' + FAMS.map(function (r) {
        return all.some(function (i) { return i.fam === r[0]; }) ? '<a class="chip' + (fam === r[0] ? ' on' : '') + '" href="#list-' + r[0] + '">' + r[1] + ' ' + B(r[2]) + '</a>' : '';
      }).join('') + '</div><div class="chips" id="regchips">' + REGIONS.map(function (r) { return '<a class="chip' + (region === r[0] ? ' on' : '') + '" href="#list-r-' + r[0] + '">' + B(r[1]) + '</a>'; }).join('') + '</div><p class="note" id="count"></p><div id="cards"></div>';
    function fill() {
      var s = q.trim().toLowerCase();
      var list = all.filter(function (i) { return (s || ((!fam || i.fam === fam) && (!region || i.region === region))) && (!s || (i.n + ' ' + i.id + ' ' + i.wiki.join(' ') + ' ' + i.what + ' ' + i.place[0]).toLowerCase().indexOf(s) >= 0); });
      if (s) list.sort(function (a, b) { return (b.n.toLowerCase().indexOf(s) >= 0) - (a.n.toLowerCase().indexOf(s) >= 0); });
      var html = '';
      if (!s && !fam && !region) FAMS.forEach(function (r) { var g = list.filter(function (i) { return i.fam === r[0]; }); if (g.length) html += '<h2>' + r[1] + ' ' + B(r[2]) + ' <small class="note">' + g.length + '</small></h2><div class="cards">' + g.map(card).join('') + '</div>'; });
      else html = '<div class="cards">' + list.map(card).join('') + '</div>';
      $('#cards').innerHTML = html;
      $('#count').textContent = list.length + ' / ' + all.length;
    }
    $('#q').oninput = function () { q = this.value; fill(); };
    fill();
    $$('.chips .on').forEach(function (on) { on.parentNode.scrollLeft = on.offsetLeft - 60; });
  }

  /* ---------- compare two sounds ---------- */
  var cmp = { a: null, b: null, note: 67 };
  /* radix-2 FFT magnitude of a windowed slice */
  function spectrum(d, from, N) {
    var re = new Float64Array(N), im = new Float64Array(N), i, j, k;
    for (i = 0; i < N; i++) re[i] = (d[from + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)));
    for (i = 1, j = 0; i < N; i++) { var bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; } }
    for (var len = 2; len <= N; len <<= 1) {
      var ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (i = 0; i < N; i += len) { var cr = 1, ci = 0; for (k = 0; k < len / 2; k++) { var a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; var nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } }
    }
    var m = new Float64Array(N / 2); for (i = 0; i < N / 2; i++) m[i] = Math.hypot(re[i], im[i]);
    return m;
  }
  /* the pad of an instrument closest to the chosen note, moved by octaves into its range */
  function padNear(it, m) {
    var pads = H.padsOf(it);
    if (it.pads) return pads[0];
    var n = m; while (n < it.range[0]) n += 12; while (n > it.range[1]) n -= 12;
    if (n < it.range[0]) n = it.range[0];
    return H.padFor(it, { m: n });
  }
  function drawSound(cv, r, f, col) {
    var g = cv.getContext('2d'), W = cv.width, h = cv.height, d = r.data, start = Math.min(d.length - 4096, Math.floor(r.rate * 0.12));
    start = Math.max(0, start);
    g.fillStyle = '#fbf8f2'; g.fillRect(0, 0, W, h);
    /* waveform: about four cycles */
    var span = Math.min(2000, Math.max(80, Math.round(r.rate / f * 4))), peak = 0.001, i;
    for (i = 0; i < span; i++) peak = Math.max(peak, Math.abs(d[start + i] || 0));
    g.strokeStyle = col; g.lineWidth = 2; g.beginPath();
    for (i = 0; i < span; i++) { var x = i / (span - 1) * W, y = 55 - (d[start + i] || 0) / peak * 45; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
    var N = 4096, m = spectrum(d, start, N), max = 0.001, top = Math.floor(5000 / r.rate * N);
    for (i = 2; i < top; i++) max = Math.max(max, m[i]);
    g.fillStyle = col;
    for (i = 0; i < W; i += 2) { var a = Math.floor(i / W * top), b = Math.max(a + 1, Math.floor((i + 2) / W * top)), v = 0; for (var k = a; k < b; k++) v = Math.max(v, m[k]); var db = Math.max(0, 1 + Math.log(v / max + 1e-6) / Math.LN10 / 2.5); g.fillRect(i, h - 14 - db * 88, 1.6, db * 88); }
    g.fillStyle = '#6b6255'; g.font = '11px system-ui'; g.fillText('0', 2, h - 3); g.fillText('1 kHz', W / 5 - 14, h - 3); g.fillText('3 kHz', W * 3 / 5 - 14, h - 3); g.fillText('5 kHz', W - 34, h - 3);
  }
  function comparePage(pre) {
    var all = items();
    if (pre && H.byId[pre]) { cmp.a = pre; if (cmp.b === pre) cmp.b = null; }
    cmp.a = cmp.a || (H.byId.erhu ? 'erhu' : all[0].id); cmp.b = cmp.b || (H.byId.violin && cmp.a !== 'violin' ? 'violin' : all[1].id);
    function options(sel) { return FAMS.map(function (r) { return '<optgroup label="' + esc(tx(r[2])) + '">' + all.filter(function (i) { return i.fam === r[0]; }).map(function (i) { return '<option value="' + i.id + '"' + (i.id === sel ? ' selected' : '') + '>' + i.e + ' ' + esc(tx(i.n)) + '</option>'; }).join('') + '</optgroup>'; }).join(''); }
    var side = function (k) { return '<div class="cmp ' + k + '"><select id="sel-' + k + '" aria-label="Instrument ' + k + '">' + options(cmp[k]) + '</select><div class="row"><button type="button" class="btn" id="play-' + k + '">▶ ' + B('听|Play') + '</button><button type="button" class="btn ghost" id="tune-' + k + '">♪ ' + B('示范曲|Tune') + '</button><a class="btn ghost" id="open-' + k + '" href="#">' + B('看模型|3D') + '</a></div><p class="note" id="info-' + k + '"></p><canvas id="cv-' + k + '" width="600" height="220"></canvas></div>'; };
    view.innerHTML = '<h1>' + B('两种声音比一比|Compare two sounds') + '</h1><label class="slider"><span>🎵 ' + B('音高|Note') + ' <b id="cnote"></b></span><input type="range" id="cpitch" min="36" max="84" value="' + cmp.note + '"></label>' + side('a') + side('b') +
      '<section><h2>' + B('怎样看图|Reading the pictures') + '</h2><p>' + B('上面的曲线是声波的形状；下面的竖线是泛音：最左边高的一根是基音，决定音高，其余泛音的多少决定音色。声音由本应用合成，与真乐器有差别。|The curve is the shape of the sound wave. The bars are its harmonics: the fundamental sets the pitch, and the mix of the others gives each instrument its colour. These sounds are made by the app, so real instruments differ.') + '</p></section>';
    function show(k, play) {
      var it = H.byId[cmp[k]], pad = padNear(it, cmp.note);
      var r = H.audio.render(it, pad, { adj: 1, vel: 0.8, dur: 1.4 }), f = H.freqOf(it, pad, 1);
      $('#info-' + k).innerHTML = B(it.n) + ' · ' + (it.pads ? B(pad.n) : H.noteName(pad.m)) + (it.pads && pad.m == null ? '' : ' · ' + Math.round(f) + ' Hz') + (!it.pads && pad.m !== cmp.note ? ' · ' + B('已移到它的音域内|moved into its range') : '');
      $('#open-' + k).href = '#i-' + it.id;
      drawSound($('#cv-' + k), r, f, k === 'a' ? '#c2410c' : '#1d4ed8');
      if (play) H.audio.one(r);
    }
    function both() { $('#cnote').textContent = H.noteName(cmp.note); show('a'); show('b'); }
    ['a', 'b'].forEach(function (k) {
      $('#sel-' + k).onchange = function () { cmp[k] = this.value; H.audio.set(true); show(k, true); };
      $('#play-' + k).onclick = function () { H.audio.set(true); show(k, true); };
      $('#tune-' + k).onclick = function () { H.audio.set(true); H.audio.tune(H.byId[cmp[k]], 12); };
    });
    $('#cpitch').oninput = function () { cmp.note = +this.value; $('#cnote').textContent = H.noteName(cmp.note); };
    $('#cpitch').onchange = both;
    both();
  }

  /* ---------- guess the instrument ---------- */
  function guessPage() {
    var all = items().filter(function (i) { return i.tune; }), game = { n: 0, got: 0, hard: store('hard') === '1' };
    var best = +store('guess-best') || 0;
    view.innerHTML = '<h1>' + B('听音猜乐器|Guess the instrument') + '</h1><p><b id="gscore">⭐ 0 / 0</b> <span class="note">' + B('10 题最高分|Best of 10') + ': <span id="gbest">' + best + '</span></span></p><div class="chips"><button type="button" class="chip" id="easy">' + B('容易：不同家族|Easy: different families') + '</button><button type="button" class="chip" id="hard">' + B('难：同一家族|Hard: same family') + '</button></div><div id="round"></div>';
    function mode() { $('#easy').classList.toggle('on', !game.hard); $('#hard').classList.toggle('on', game.hard); }
    function round() {
      var box = $('#round');
      if (game.n >= 10) {
        if (game.got > best) { best = game.got; store('guess-best', best); $('#gbest').textContent = best; }
        box.innerHTML = '<div class="qi"><h2>' + B('这一轮：|This round: ') + game.got + ' / 10</h2><button type="button" class="btn" id="again">↻ ' + B('再来一轮|Play again') + '</button></div>';
        $('#again').onclick = function () { game.n = 0; game.got = 0; $('#gscore').textContent = '⭐ 0 / 0'; round(); };
        return;
      }
      var answer = all[Math.floor(Math.random() * all.length)], others = shuffle(all.filter(function (i) { return i !== answer && (game.hard ? i.fam === answer.fam : i.fam !== answer.fam); }));
      var picks = [answer], fams = {}; fams[answer.fam] = 1;
      others.forEach(function (o) { if (picks.length < 4 && (game.hard || !fams[o.fam])) { picks.push(o); fams[o.fam] = 1; } });
      shuffle(picks);
      box.innerHTML = '<div class="qi"><p class="center"><button type="button" class="btn big" id="hear">▶ ' + B('听一听|Listen') + '</button></p><div class="choices">' + picks.map(function (p) { return '<button type="button" data-id="' + p.id + '">' + p.e + ' ' + B(p.n) + '</button>'; }).join('') + '</div><div id="reveal"></div></div>';
      $('#hear').onclick = function () { H.audio.set(true); H.audio.tune(answer, 9); };
      var done = false;
      $$('.choices button', box).forEach(function (b) {
        b.onclick = function () {
          if (done) return; done = true; game.n++;
          var ok = b.dataset.id === answer.id; if (ok) game.got++; else b.classList.add('bad');
          $('.choices button[data-id="' + answer.id + '"]', box).classList.add('good');
          $('#gscore').textContent = '⭐ ' + game.got + ' / ' + game.n;
          $('#reveal').innerHTML = '<p>' + (ok ? '✅ ' + B('答对了！|Correct!') : '❌ ' + B('答案是|It was')) + ' <b>' + B(answer.n) + '</b></p><div class="row"><a class="btn ghost" href="#i-' + answer.id + '">' + B('认识它|Meet it') + '</a><button type="button" class="btn" id="next">' + B('下一题|Next') + ' ›</button></div>';
          $('#next').onclick = function () { round(); var h = $('#hear'); if (h) h.click(); };
        };
      });
    }
    $('#easy').onclick = function () { game.hard = false; store('hard', '0'); mode(); game.n = 0; game.got = 0; round(); };
    $('#hard').onclick = function () { game.hard = true; store('hard', '1'); mode(); game.n = 0; game.got = 0; round(); };
    mode(); round();
  }

  /* ---------- world map and timeline ---------- */
  function timePage() {
    var all = items().slice().sort(function (a, b) { return a.year - b.year; });
    view.innerHTML = '<h1>' + B('世界地图与时间线|World map & timeline') + '</h1><p class="note">' + B('点地图上的圆点看那里的乐器。古老乐器的年份只是大约，多数乐器是慢慢演变出来的，没有单一的发明者。|Tap a dot to see instruments from that area. Dates for old instruments are rough: most grew up over centuries with no single inventor.') + '</p><canvas id="map" width="1000" height="500"></canvas><div class="legend">' + FAMS.map(function (r) { return '<span><i style="background:' + r[3] + '"></i>' + B(r[2]) + '</span>'; }).join('') + '</div><div id="picked"></div><ol class="line" id="line"></ol>';
    var cv = $('#map'), g = cv.getContext('2d');
    var X = function (lon) { return (lon + 180) / 360 * 1000; }, Y = function (lat) { return (84 - lat) / 144 * 500; };
    g.fillStyle = '#d9ecfb'; g.fillRect(0, 0, 1000, 500);
    g.fillStyle = '#dfe3bd'; g.strokeStyle = '#a9b17c'; g.lineWidth = 1;
    (window.LAND || []).forEach(function (r) { g.beginPath(); r.forEach(function (p, k) { if (k) g.lineTo(X(p[0]), Y(p[1])); else g.moveTo(X(p[0]), Y(p[1])); }); g.closePath(); g.fill(); g.stroke(); });
    var at = {};
    all.forEach(function (i) {
      var key = Math.round(i.place[1] / 4) + ',' + Math.round(i.place[2] / 4), n = (at[key] = (at[key] || 0) + 1) - 1;
      var ang = n * 2.4, rad = n ? 5 + Math.sqrt(n) * 6 : 0;
      i._mx = X(i.place[2]) + Math.cos(ang) * rad; i._my = Y(i.place[1]) + Math.sin(ang) * rad;
      g.beginPath(); g.arc(i._mx, i._my, 5.5, 0, 7); g.fillStyle = famById[i.fam][3]; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
    });
    var rows = function (list) {
      return list.map(function (i) { return '<li><span class="yr">' + B(i.when) + '</span><a href="#i-' + i.id + '">' + i.e + ' ' + B(i.n) + '<small>📍 ' + B(i.place[0]) + '</small></a></li>'; }).join('');
    };
    $('#line').innerHTML = rows(all);
    cv.onclick = function (e) {
      var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 1000, y = (e.clientY - r.top) / r.height * 500;
      var near = all.filter(function (i) { return Math.hypot(i._mx - x, i._my - y) < 24; });
      $('#picked').innerHTML = near.length ? '<ol class="line picked">' + rows(near) + '</ol>' : '';
    };
  }
  function quizPage() {
    var pool = [];
    items().forEach(function (it) { it.quiz.forEach(function (qq) { pool.push([it, qq]); }); });
    shuffle(pool);
    var ten = pool.slice(0, 10);
    var best = +store('best') || 0;
    view.innerHTML = '<h1>' + B('乐器知识大挑战|Big quiz') + '</h1><p><b id="score">⭐ 0 / 10</b> <span class="note">' + B('最高分|Best') + ': ' + best + '</span></p><div id="quizzes">' + ten.map(function (p, k) {
      return '<div class="qi"><a href="#i-' + p[0].id + '">' + p[0].e + ' ' + B(p[0].n) + ' ›</a>' + quizBlock(p[1], k + 1) + '</div>';
    }).join('') + '</div><div class="row"><button type="button" class="btn" id="again">↻ ' + B('换一组题目|New questions') + '</button></div>';
    wireQuiz($('#quizzes'), function (got, n, total) {
      $('#score').textContent = '⭐ ' + got + ' / ' + total;
      if (got > best) store('best', got);
    });
    $('#again').onclick = function () { quizPage(); window.scrollTo(0, 0); };
  }
  function aboutPage() {
    view.innerHTML = '<h1>' + B('关于|About') + '</h1>' +
      '<section><h2>' + B('哪些只是示意|What is only an illustration') + '</h2><ul>' +
      '<li>' + B('所有 3D 模型都是用代码画出的简化模型，不是任何品牌的实物，比例、内部结构和演奏者的手都不精确。|All 3D models are simplified drawings made in code, not any real brand. Sizes, insides and the player\'s hands are not exact.') + '</li>' +
      '<li>' + B('琴弦和鼓皮的振动被放大、放慢了；空气柱里的小点和声音圆环是帮助理解的画法，实际看不见。|String and drum-head movement is exaggerated and slowed. The dots in air columns and the sound rings are drawn to help you understand; you cannot see them.') + '</li>' +
      '<li>' + B('所有乐器声音都是程序合成的近似声，没有经过人耳逐一鉴定；频率经过程序测量。想听真声请按“录音”。|Every instrument sound is a computer-made approximation that no one has judged by ear. Pitches were measured by program. Press Recording for the real thing.') + '</li></ul></section>' +
      '<section><h2>' + B('哪些内容没有核对|What was not checked') + '</h2><ul>' +
      '<li>' + B('音域、数字、年代、地点、名曲和历史来自一般知识，没有逐条对照资料来源。引用前请再查证。|Ranges, numbers, dates, places, famous pieces and history come from general knowledge and were not checked against sources one by one. Check before you rely on them.') + '</li>' +
      '<li>' + B('维基、录音、照片、视频和地图来自外部网站，需要网络，内容没有逐一看过听过。|Wikipedia, recordings, photos, videos and maps come from outside sites, need internet, and were not reviewed one by one.') + '</li></ul></section>' +
      '<section><h2>' + B('装到手机|Install on your phone') + '</h2><ul><li>Android (Chrome): ⋮ → ' + B('添加到主屏幕|Add to Home screen') + '</li><li>iPhone (Safari): ' + B('分享 → 添加到主屏幕|Share → Add to Home Screen') + '</li><li>' + B('iPhone 没声音时，请把侧面的静音开关关掉。|If an iPhone is silent, turn off the side silent switch.') + '</li></ul></section>';
  }

  /* ---------- router ---------- */
  var scroll = {}, prevHash = '';
  function route() {
    if (sim) { sim.stop(); sim = null; H.current = null; }
    H.audio.stop();
    closeModal(); document.body.classList.remove('has-fs');
    scroll[prevHash] = window.scrollY;
    var h = location.hash.slice(1) || 'home';
    var tab = 'home';
    if (h.indexOf('i-') === 0 && H.byId[h.slice(2)]) { itemPage(H.byId[h.slice(2)]); tab = 'list'; }
    else if (h === 'list' || h.indexOf('list-') === 0) { listPage(h.slice(5)); tab = 'list'; }
    else if (h === 'compare' || h.indexOf('compare-') === 0) { comparePage(h.slice(8)); tab = 'compare'; }
    else if (h === 'guess') { guessPage(); tab = 'guess'; }
    else if (h === 'time') { timePage(); tab = 'time'; }
    else if (h === 'quiz') { quizPage(); tab = 'home'; }
    else if (h === 'about') { aboutPage(); tab = 'home'; }
    else home();
    $$('a', nav).forEach(function (a) { a.classList.toggle('on', a.dataset.t === tab); });
    window.scrollTo(0, h.indexOf('list') === 0 ? scroll[h] || 0 : 0);
    prevHash = h;
  }
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; if (!location.hash || location.hash === '#home') route(); });
  window.addEventListener('hashchange', route);
  setLang(lang);
  route();
})();
