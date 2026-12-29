# 乐器 360 · Instruments 360

A 3D encyclopedia of 100 musical instruments for a family with children, in 中 / 中+EN / EN, light view.
Each instrument has its own moving 3D scene (the player's action, what vibrates, how it resonates, the sound leaving),
X-ray and slow-motion views, tap-to-play with pitch, loudness and tension/length controls, a demo tune, facts, care,
a 3-question quiz and pop-ups for recordings, Wikipedia, photos, videos and a map. Also: search by family and region,
compare two sounds (waveform and harmonics), a guess-the-instrument game, a world map and timeline. Built 29 Dec 2026.

- The installable phone app is at the repo root (same as `app/` after a build): any https host, e.g. GitHub Pages.
- `src/`: page and styles. `js/kit.js`, `js/mk.js` 3D shapes, materials, players; `js/engine.js` simulator;
  `js/core.js` notes and audio; `js/synth.js` sound synthesis; `js/app.js` pages; `js/i-*.js` the instruments.
  The 3D kit and simulator grew from Home Electrics 360.
- `AUTHORS.md`: how to add an instrument.
- Build: `xvfb-run -a -s "-ac -screen 0 1280x1024x24" node tools/render.js --thumbs` then `python3 -I tools/build.py` (Pillow).
- Test (no browser): `node tools/check.js --pitch` (data and pitch), `tools/render.js --steps` (3D pictures with
  headless-gl), `node tools/ui.js` (pages in jsdom). They need `gl`, `@napi-rs/canvas`, `jsdom` under `/home/user/deps`.
  3D library: three.js r149 (MIT). World outlines: Natural Earth via world-atlas.

## Only illustrations
All 3D models and hands are simplified drawings, not real products, not to scale. String and drum-head movement is
exaggerated and slowed. Air-column dots and sound rings are drawn to be seen. All instrument sounds are synthesised.

## Not checked
- No sound has been judged by ear. Pitch was measured by program.
- Text (ranges, numbers, dates, places, history, famous pieces, Wikipedia titles) is from general knowledge,
  not checked against sources.
- Recordings and other pop-ups load from outside sites; they could not be tried where this was built.
- Never opened in a real browser or phone: 3D pictures came from headless-gl and page behaviour from jsdom,
  so the screen layout is untested.
- Scenes were checked by eye against general knowledge, not side by side with reference photos.
