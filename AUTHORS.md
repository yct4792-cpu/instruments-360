# Writing instruments for "乐器 360 · Instruments 360"

A bilingual (Simplified Chinese / English) 3D encyclopedia of 100 musical instruments, used on a phone by a family with
children in Malaysia. **The 3D scene and the sound are the most important part.** The request, in the user's words:
"Every instrument has its own moving 3D scene that looks as real as possible: true shape, wood, brass, skin and string
textures, good lighting and shadows. Show the whole chain: player's action, what vibrates, how it resonates, sound
leaving. X-ray and slow-motion views. Let me play it: tap keys, strings, holes or drum skins, see the part move and hear
the pitch. Controls for pitch, loudness and tension or length. Make each sound as close to real as you can, add a real
recording in a pop-up, and a short public-domain demo tune." And for the content of each: "what it is, family, how it
works, range and key numbers, history, famous pieces, fun facts, care, 3-question quiz."

## Where things are (work in /home/user/mi360)
- `src/js/i-erhu.js` — **the worked example and the quality bar. Read it first and copy its structure.**
- `src/js/kit.js` — 3D shapes, materials, effects (from the appliance app). `src/js/mk.js` — the music helpers
  (woods, skins, metals, vibrating strings, drum heads, hands, bows, beaters, lips/breath, finger holes, keyboards,
  tap targets). **Read both fully.** `src/js/core.js` — pads, tunes, the third control. `src/js/synth.js` — sound.
  `src/js/engine.js` — skim.
- You write ONLY your own file(s) `src/js/i-<yourset>.js` (you may split into `i-<yourset>1.js`, `2`…).
  **Do not edit** any other file (kit, mk, core, synth, engine, app, tools, another set's file). If something shared is
  broken or missing, work round it in your own file and say so in your final answer.

## File shape
```js
(function () {
  'use strict';
  var T = window.THREE, H = window.H360;
  /* your shared helpers, if any */
  H.item({ ... });   // one per instrument, exactly your assigned ids
})();
```

## Item fields (all required unless marked)
`id, fam ('bow'|'pluck'|'wind'|'brass'|'keys'|'elec'|'perc'), region ('cn'|'sea'|'asia'|'in'|'me'|'af'|'la'|'eu'|'na'|'oc'),
e (emoji), n:'中|EN', what:'中|EN' (1-2 sentences), how:'中|EN' (3-4 sentences, the physics),
nums:[['标签|Label','值|value'] x3-4, one of them the range or typical pitch], when:'中|EN' (short, e.g.
'约1700年|about 1700' or '两千多年前|over 2,000 years ago'), year (number for sorting; BC negative),
place:['地点, 国家|Place, Country', lat, lon], hist:'中|EN', famous:['《曲名》（作者）|Title (composer)' x2-3],
facts:['中|EN','中|EN'], care:'中|EN' (how to look after it), quiz:[['问|Q',['甲|A','乙|B','丙|C'],correctIndex,'为什么|why'] x3],
wiki:['English Wikipedia title','中文维基条目名'], media:'short English search words for Wikimedia Commons',
rec (optional): 'File:Exact name.ogg' or an array — real recording(s) on Wikimedia Commons, see below,
voice, (range + optional key/scale/maxPads/base) OR pads, adj, tune, chain:[4-5 '中|EN' stages], view:{cam,at},
steps:[{c:'中|EN caption', chain:index, cam:[x,y,z]?, at:[x,y,z]?, xray:true?, d:seconds?} x4-5], build:function(K,S){...}`

`zh|en` splits at the FIRST `|`; never use `|` inside either half. Chinese in Simplified with full-width punctuation.

### The five steps tell the chain (use this order)
1. the player's action  2. what vibrates (close camera)  3. how it resonates/amplifies (xray:true)
4. the sound leaving  5. changing the pitch ("try the buttons"). Step 1 starts at index 0; the sound and demo tune
start at step index 1. `steps[2]` is what the X-ray screenshot shows — make at least that one `xray:true`.
`view` is the default camera for steps without cam/at; keep the instrument BIG in a portrait frame (390x430).

### Playing: range or pads
- Pitched instruments: `range:[lowMidi, highMidi]` (the real range, or the useful part of it), `key` (0=C, 2=D, …),
  `scale` (default major `[0,2,4,5,7,9,11]`), `maxPads` (default 15), `base` (MIDI note selected at first). The page
  makes one button per scale note and a semitone pitch slider over the range.
- Percussion / special: `pads:[{k:'dum', n:'咚|Dum', m:MIDI (omit if unpitched), v:{voice} (optional override), dur?}]`
  — the different strokes / drums / bars / gongs (2 to 16 pads). Then there is no pitch slider. For bar and gong
  instruments give each bar its `m` and name (`n:'do|C5'` style is fine: `n:'C5'`).
- `tune:{n:'中|EN name', bpm, seq:'C4 D4 E4:2 -:1 …'}` — note names (C4, F#4, Bb3) inside the range for pitched
  instruments, or pad keys for `pads` instruments; `:n` = beats (default 1), `-` = rest. 12–40 tokens.
  **Only public-domain tunes** (traditional folk songs, or composers long dead: 茉莉花, 紫竹调, Twinkle Twinkle,
  Ode to Joy, Greensleeves, Frère Jacques, Sakura, Rasa Sayang (traditional), Amazing Grace …) or a short phrase /
  rhythm you make up (call it '节奏示范|Rhythm demo' or '原创小段|Short original phrase'). Never a copyrighted tune.
  Write only tunes you actually know well, correctly; otherwise make an original phrase and name it as such.
- `adj:{kind, n:'中|EN'?}` — the third slider. kind: `tension` (strings), `skin` (drum heads), `length` (winds, tubes,
  pipes), `bar` (bars, tines), `size` (gongs, bells, cymbals, shakers), `filter` (electronic only: tone, not pitch).

### Voice (synth.js) — make each instrument sound like itself
`voice:{type:...}`:
- `'pluck'` plucked/hammered strings: `decay` (seconds of ring at 220 Hz), `bright` 0..1, `pos` pick position 0.05–0.45,
  `damp` 0..0.6 (more = duller), `body:[[freqHz,Q,gain]…]`, `dry`, `click` (finger/pick noise 0..1), `clickF`,
  `course` (cents: doubled strings, e.g. mandolin 7), `roll` (strikes per second: tremolo), `bend:[startRatio,seconds]`
  (pressed/sliding notes), `vib:[rate,cents]`, `buzz` 0..1 (sitar/veena curved bridge).
- `'sustain'` bowed, blown, reeds, brass, organ, accordion: `h:[relative amplitude of harmonic 1,2,3…]` or `tilt`,
  `odd` (multiplier for even harmonics, 0.1 = clarinet-like), `nh`, `formants:[[Hz,Q,gain]…]`, `roll` (Hz above which
  it falls away), `brass:true` (brighter when louder, slower upper partials), `bright`, `attack`, `release`,
  `vib:[rate,cents,delay]`, `noise` (breath/bow 0..0.2), `noiseF`, `noiseQ`, `chiff`, `scoop:[cents,sec]`,
  `detune` (cents, second voice: accordion, gamelan suling pairs, sheng), `buzz` (dizi membrane 0..0.3), `drive`,
  `trem:[rate,depth]`.
- `'modal'` struck bars, bells, gongs, drums, woodblocks: `p:[[ratio, amp, decaySeconds]…]`, `decay` (overall
  multiplier), `strike:[level, Hz, seconds, q]`, `drop:[startRatio, seconds]` (skin pitch falls), `glide:[from,to,sec]`
  (Chinese opera gongs rise/fall), `beat` (Hz: paired modes shimmer, gamelan), `wash:[level, highpassHz, decay, attack]`
  (cymbal/snare wires hiss), `rattle:[level, Hz]` (jingles, buzzers), `trem:[rate,depth]` (vibraphone), `attack`,
  `body`. Keep a partial at ratio 1 as the strongest of the low ones so the pitch is the pad's note.
  Typical ratios — marimba [1,4,9.9]; xylophone [1,3,6.1]; metal bar [1,2.76,5.4,8.9]; kalimba tine [1,5.9,14];
  drum skin [1,1.59,2.14,2.3,2.65,2.92]; timpani [1,1.5,1.98,2.44,2.91]; tabla dayan [1,2,3,4,5]; church-type bell
  [0.5,1,1.2,1.5,2,2.5]; Chinese chime bell [1,2.3,3.1,4.7].
- `'noise'` shakers, scrapers: `bands:[[Hz,Q,gain]…]`, `decay`, `pulses:[[startSec,decaySec,level]…]` (güiro rasps,
  double shakes), `grain` 0.05–0.3 (many beads), `attack`, `len`. (No pitch: pads without `m`.)
- `'piano'`: `decay, tilt, pos, B (stiffness), detune, thump, thumpHi, body`.
- `'synth'`: `wave:'saw'|'square', cut, res, env, fdecay, attack, release, detune, sub, pluck`.  `'theremin'`: `vib`.
- Any voice can add `mix:[{v:{voice}, ratio, g, at}]` (a layered second sound) and `level` (loudness, default 0.22),
  `len` (seconds).
Pitch is checked by program: `node tools/check.js --file <yours> --pitch` must show no PITCH PROBLEMS.

### Recordings (`rec`)
If you have the WebSearch tool, search for a real recording on Wikimedia Commons (e.g. `Wikimedia Commons File: erhu
.ogg audio`). Put `rec:'File:….ogg'` ONLY if that exact file title appeared in a search or fetch result and it is clearly
this instrument being played (not a spoken pronunciation). Never guess a file name. No result is fine: leave `rec` out
(the app also searches Commons itself). Spend little time on this. Do not use curl for it.

### Text rules
Short, clear, for a parent reading with a child. No brand names (no Fender, Steinway, Yamaha, Moog, Roland, Novation,
no logos or copied product designs). Facts come from general knowledge: use "约/about", give only well-established
history, never invent precise figures, quotes, records or inventors; say "origin unclear" where it is. `place` is a real
place linked to the instrument. Famous pieces must really feature the instrument (or name a typical use, e.g.
'婚礼和节庆吹打|Wedding and festival bands'). Never write song lyrics.

## Building the 3D scene
`build(K, S)`: y is up, camera looks from +z, floor top is y = 0. Keep the instrument about 3–3.6 units in its long
direction, centred near x=0, inside x -2..2, y 0..4 (the frame is portrait: stand things up or tilt them diagonally;
a wide instrument such as a guzheng or keyboard should be seen at an angle, from above and slightly to one side).
`K.stage({kind:'wood'|'rug'|'studio', paint, floor, rug})` gives the backdrop.

Kit (kit.js): `K.box cyl ball dome torus lathe extrude tube rod group arrow curve text screen led glow beam particles
flow wind steam waves field label on shell onlyXray heat`; materials `K.m.plastic/gloss/matte/metal/chrome/wood/
glass/rubber/ceramic/glow/black/white`.
Music (mk.js): materials `K.mat.spruce/maple/rosewood/ebony/mahogany/paulownia/teak(o) bamboo(colour) skin(colour)
snake gold brass silver bronze steelString bronzeString nylon silk lacquer(colour) ivory felt(colour) skinTone`;
`K.body(outline, depth, faceMat, sideMat, pos, o)` (guitar/violin outlines with sound holes; `K.smooth`, `K.mirror`,
`K.ellipsePts`), `K.string(a,b,r,mat,o)`, `K.membrane(pos,R,mat,o)`, `K.vib(obj,o)`, `K.press(obj,o)`,
`K.keyboard(pos,lo,hi,o)`, `K.hand(pos,o)`, `K.bow(pos,o)`, `K.mallet(pos,o)`, `K.striker(tip,o)`,
`K.lips(pos,to,o)`, `K.holes(list,o)`, `K.air(points,r,o)`, `K.sound(pos,o)`.

Reacting: `K.play(mesh, ref)` makes a part tappable (ref = pad index, pad key or `{m:midi}`); `K.hitBox(w,h,d,pos,ref)`
is an invisible bigger target. `K.onHit(function(pad, S){...})` runs on every note (from a tap, a button or the demo
tune). `K.on(function(S){...})` runs every frame. S: `S.t` seconds, `S.dt`, `S.step`, `S.amp` 0..1 (how loud it is
sounding now, fades by itself), `S.note` (MIDI), `S.pad`, `S.padKey`, `S.hitT` (seconds since the note), `S.vib`
(slow visible vibration phase), `S.adj` (third slider), `S.slow`, `S.xray`, `S.force`.
Make the third slider visible where it is honest to (a longer/shorter tube, a tighter head ring, a bigger gong: scale
or move something with `S.adj`).

## What makes a scene good (check each one)
1. Instantly recognisable as THAT instrument: the right silhouette, proportions and details (pegs, frets, bridge, sound
   holes, rosettes, keys and pads, valves and tubing bends, lacing and tuning ropes, jingles, resonator tubes, stands,
   carvings, painted patterns). Think of a museum photo of it and match it. Curved outlines and tubes, not boxes.
2. Real materials: wood grain, lacquer, brass, silver, bronze, skin, bamboo nodes, cord.
3. The player's action is visible and moves on every note: hands (`K.hand`), bow, beaters (`K.striker`), lips+breath,
   key/valve presses, fingers on holes, foot pedal.
4. What vibrates really moves: strings, heads, reeds, bars, gongs, lip buzz, air column (`K.air` in X-ray), and
   `K.sound` rings at the place where the sound leaves (bell, sound hole, open end).
5. X-ray shows real inside workings (casing meshes `shell:true` or `K.shell(group)`): air column, sound post and braces,
   reeds, hammers and dampers, pipes, pickups and wires, speaker.
6. 2–4 bilingual labels on key parts (`K.label('中|EN', [x,y,z], {from,to,xray})`).
7. Each scene is its own. Shared helper functions for small details are fine; a generic reused shape is not.

## Test your own work (required)
```
cd /home/user/mi360
node tools/check.js --file i-<yourset>.js --pitch          # data checks and pitch of every note: must be clean
xvfb-run -a -s "-ac -screen 0 1280x1024x24" node tools/render.js --file i-<yourset>.js --steps   # test/shots/*.png
xvfb-run -a -s "-ac -screen 0 1280x1024x24" node tools/render.js --file i-<yourset>.js --ids a,b # just some
python3 -I tools/grid.py /tmp/<yourset>-real.png 4 a-real,b-real,c-real,d-real      # contact sheet, then Read it
python3 -I tools/grid.py /tmp/<yourset>-xray.png 4 a-xray,b-xray,...
```
`render.js` must print `no errors`. It renders real three.js without a browser (labels and page controls are not drawn;
metals look a little duller than on a phone). **Look at EVERY scene (real and X-ray, spot-check steps) with the Read tool
and fix any that is not clearly recognisable, is small in the frame, clipped, floating, dull or unclear.** Sheets of at
most 8 so detail stays visible. Never launch or install a web browser.

Write in chunks (3–5 instruments at a time, append, test) so work is never lost. Other people write other files at the
same time. Do not post messages to anyone, do not call any mcp__hearthbot__ tool, do not push to git, do not install
anything. Finish with a short answer: what you built, what is weaker than it should be, any facts you are unsure of,
and which recordings (`rec`) you pinned.
