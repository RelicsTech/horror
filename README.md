# [inaudible]

A first-person psychological horror story for the browser. Holly Kucera spent sixteen years answering 911 calls and is now
almost deaf. She lives in a small town's old telephone exchange. Her new captioning glasses write words in the air next to
whoever is speaking, and they keep writing words for someone she cannot find.

About an hour to an hour and a half. Chrome or Edge on a desktop, keyboard and mouse, headphones if you have them.

It is a static website: no server code, no accounts, no analytics, no outside requests. Saves stay in the player's browser.

## Run it

```bash
npm ci
```

```bash
npm run dev
```

```bash
npm run build
```

`dist/` is the whole game. Every path in it is relative, so it runs from any folder or domain without rebuilding.

| | |
|---|---|
| `npm run typecheck`, `npm run lint` | static checks |
| `npm run build:qa` | same build plus the test hooks the automated player needs, into `dist-qa/` (never deploy this one) |
| `sh tools/qa/all.sh OUT 0 60 prologue thursday ...` | plays chapters start to finish on the dev server or `URL=...` |

## Where things are

| | |
|---|---|
| `src/core` | renderer, level streaming, collision, input |
| `src/render` | baked-light mixing, sky, the post pass |
| `src/audio` | hearing model, voices, ambience |
| `src/actors` | people: poses, walking, gaze, lip-sync |
| `src/game` | captions, use prompts, doors, saves, settings |
| `src/story` | the chapters, one file each, run by `director.ts` |
| `content/script.txt` | every spoken line with its direction |
| `tools` | how the rooms, people, textures, sounds and voices are made |
| `docs/DESIGN.md` | story, characters, art and sound direction (spoilers) |
| `docs/TECH.md` | why it is built the way it is |
| `docs/DEPLOY.md` | putting it online, updating it, moving it |
| `docs/CREDITS.md` | licences for everything that is not ours |
