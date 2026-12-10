# R–egg

A name, said properly: a porcelain egg in the snow cracks syllable by syllable ("ah", "REG", "ah-REG") and hatches the name. It then turns into Egg Drop, a typeset page where falling eggs smash the letters to ash.

- `index.html` + `app.js`: the whole experience on one page. `trainer.html` and `drop.html` redirect to it.
- `egg3d.js`: three.js 0.170 (jsDelivr importmap) egg with painted crack maps and 3D shell fragments. Falls back to `egg2d.js` if WebGL or the CDN fails. `?2d` forces the fallback.
- `snow.js`: the snowfall (and the aurora). The default is the winter-ice look: aurora, blizzard, ice-sealed egg that shatters after three taps. `?calm=1` is the calmer winter look; `?exp=1` is an alias of the default. `winter.css` holds the palette.
- `drop.js`: shaded egg sprites, perspective fall, splats, voice chorus ("ah" on launch, "reg" on impact, "areg" after a storm or Rebuild).
- `record.html`: records "ah", "REG" and "Areg", then trims, normalises and exports WAV. Drop the files into `audio/`.
- `common.js`: `CONFIG` (name, syllables, audio paths), sound effects, voice playback with a speech-synthesis fallback.

Tests: `node shoot3.js [desktop|phone]` (needs a local server on :47613; `?hold` stops the auto-advance after the reveal) and `node test-record.js`. Screenshots go to `shots/`, which is not committed.
