# Deploying and maintaining

The game is served from the folder `inaudible/` of the repository behind relicstech.site (GitHub Pages). It is only a copy of
`dist/`. Nothing in the site links to it, imports from it or depends on it, and it touches no file outside its folder.

## Update

1. `npm ci && npm run build` here.
2. Replace the contents of `inaudible/` in the website repository with the contents of `dist/`.
3. Commit and push. Pages publishes in a minute or two; browsers may keep old files for ten.

Hashed code files change name on every build. Assets in `levels/`, `tex/`, `people/` and `audio/` keep theirs, so after changing
an asset allow for the ten-minute cache before testing.

4. Check the public address the way a visitor sees it:

```bash
URL=https://relicstech.site/inaudible/ node tools/qa/release.mjs
```

First published 25 December 2026 in RelicsTech/website, commit 3c62392. The new story replaced it the same day.

## Take it down

Delete `inaudible/`. Nothing else needs to change.

## Move it

Upload `dist/` to any static host, at any path or on its own domain. It needs HTTPS (pointer lock and audio) and correct types
for `.wasm` and `.js`; no headers, rewrites or environment variables. Saves belong to the address, so players start afresh at a
new one.

## If something breaks

- **Black or missing picture:** the browser has graphics acceleration turned off. The game says so and how to turn it on.
- **"Part of the game did not download":** a file is missing from the upload or the connection dropped. Compare the folder with `dist/`.
- **A scene stops with "The picture stopped":** the last checkpoint is intact. The browser console has the error.
