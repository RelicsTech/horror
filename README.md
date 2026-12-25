# [inaudible]

A first-person horror story for the browser, set over one night. An ice storm has cut the phone cable into a small Nebraska
town, and nobody there can call 911. Erin Walsh, a line technician who is deaf and reads the world through captioning glasses,
drives out to switch the town back to its retired telephone exchange. When the old lines wake up, somebody uses one.

On foot and behind the wheel of a work truck. Chrome or Edge on a desktop, keyboard and mouse, headphones if you have them.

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
| `sh tools/qa/all.sh OUT 0 60 cut exchange ...` | plays chapters start to finish on the dev server or `URL=...` |

## Where things are

| | |
|---|---|
| `src/core` | renderer, level streaming, collision, input |
| `src/render` | baked-light mixing, sky, the post pass |
| `src/audio` | hearing model, voices, ambience |
| `src/actors` | people: poses, walking, gaze, lip-sync |
| `src/drive` | the road and country, the truck, its handling, mirrors and seats |
| `src/game` | captions, use prompts, doors, saves, settings |
| `src/story` | the chapters, one file each, run by `director.ts` |
| `content/script.txt` | every spoken line with its direction |
| `tools` | how the rooms, people, textures, sounds and voices are made |
| `docs/STORY.md` | the whole story, who knows what, and where each clue pays off (spoilers) |
| `docs/DESIGN.md` | play, art and sound direction (spoilers) |
| `docs/TECH.md` | why it is built the way it is |
| `docs/DEPLOY.md` | putting it online, updating it, moving it |
| `docs/CREDITS.md` | licences for everything that is not ours |
