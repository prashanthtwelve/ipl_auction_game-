# Changes in this update

Built on your last pushed commit (`4d0c287`). Everything was tested before packaging:
- 121 automated tests pass (`npm test`), from a clean `npm ci`.
- `npm run build` succeeds.
- A real server plus two simulated browsers ran your actual client code through the whole game (52 checks), in development and in production mode, with no browser errors.

## Deleted (delete this file by hand after copying)
- `docs/ui-reference.js` (the old reference script, no longer accurate)

## Added
- `Dockerfile`, `.dockerignore` (Google Cloud Run build)
- `client/src/players-model.js`, `players.js`, `players-model.test.js` (Players browser)
- `client/src/teams-model.js`, `teams.js`, `teams-model.test.js` (Teams screen)
- `client/src/nav-model.js`, `nav-model.test.js` (bottom bar logic)
- `docs/ui-addendum-v4.md`

## Changed
- Look: `client/src/style.css` (pitch-green, soft raised boxes), `client/src/ui-constants.js` (jersey plate, role colors), `client/index.html` (new markup, bottom bar, Players/Teams/Rules screens, leave strip, IBM Plex fonts)
- Screens: `client/src/main.js` (navigation, overlays, leave, invite, lot count, websocket-only connection), `stage-model.js`, `stage.js` (jersey data, squad-needs line), `lobby-model.js` (lot count), `card.js` (result card in the new look), and their tests
- Server: `server/rooms.js` (lot-count event, leave-room event, rejoin keeps the session), `server/auction.js` (lot count, "still to come" list, overseas and role counts per team), and their tests
- `package.json`: the test command is now `node --test`, so it finds every test on any system (this explains the earlier 35 vs 86 count)
- `README.md` (what the game is, Cloud Run deploy steps), `AGENTS.md`, `docs/UI_SPEC.md`, `docs/ui-markup.html`, `docs/AGENTS-ADDITION.md`

## Not included
- Mystery players, the accelerated round, the pause button, and sound (the sound button was removed on request).
- Mid-auction recovery after a server restart: rooms live in memory, so a redeploy ends running games.
