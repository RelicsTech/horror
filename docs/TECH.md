# Technical decisions

**Three.js on WebGL 2, TypeScript, Vite.** The game is a handful of rooms with very particular lighting, so it needs a small
renderer we can bend, not an engine. Three.js is MIT-licensed, about 180 kB gzipped here, and its materials can be patched.
Babylon.js and PlayCanvas would each have worked and brought more than we use. Godot's web export adds a large WebAssembly
download and needs cross-origin isolation headers for threads, which GitHub Pages cannot send. WebGPU is skipped for now:
WebGL 2 already covers every Chrome and Edge desktop, and nothing in the game is short of compute.

**Light is baked, then mixed.** Each room is lit in Blender's Cycles once per group of lamps (daylight, tubes, a floor lamp),
at most three groups a room. The shader adds the groups with live weights, so a lamp can be switched off, dim or fail and the
whole room, bounced light included, follows at no cost. Big surfaces use lightmaps, detailed props use per-vertex light, and
things that move are lit from a field of probes. The only real-time lights are the flashlight and headlights.

**The road is separate from the rooms.** `src/drive` builds two kilometres of country in code from one spline: ground, road surface,
fences, poles, the bridge and the farm. The truck keeps its own momentum, and the tyres pull it round
to where it points by as much as the surface can give; ask for more on ice and it slides. The same ground function feeds the picture
and the physics, so wheels sit where the snow is drawn.

**Low resolution, high-detail things.** The picture renders at about 70% of display height and gets one restrained pass: soft
glow around lamps, tone mapping, slight grade, sensor grain. No sharpening, chromatic aberration or motion blur.

**Hearing is a filter graph.** Everything in the world passes through what Erin has left of her hearing: a low-passed, quiet,
slightly closed-in version. Her own thoughts bypass it. Captions belong to the glasses and disappear with them; subtitles
belong to the player and do not.

**Story code reads like stage directions.** A beat is an async function: `await s.say('r.exc.01', { actor: roy })`. All waits
run on game time, so pausing really pauses. Leaving a chapter, or failing a scene, throws through the beat, which cannot leave
anything half-done because the next beat starts by setting its own stage.

**Nobody should wonder what to do next.** Every stretch where the player is free to walk has a goal, `s.task(what, where, place)`.
`src/game/guide.ts` keeps it through pauses and papers, finds the way through the doors, and points at it with a pair of brackets
when the goal is new, when the player has stopped getting nearer, and on Tab. If a scene leaves the place out, the mark goes to
whatever `s.use` is waiting for. The automated player has no map of its own: it follows the same guidance, and reports any
stretch with no goal on screen or a mark that is off the path.

**Saves.** IndexedDB, written at the start of each beat, with a checksum and the previous save kept beside it. A damaged save
falls back to the previous one and says so. Settings are stored separately.

**Files.** KTX2 textures (stay compressed on the GPU), WebP for printed papers, meshopt geometry, Vorbis loops, MP3 voices. The menu needs one room; the
rest downloads while it is up.
