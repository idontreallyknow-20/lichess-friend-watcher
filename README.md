# Lichess Friend Watcher

A spectator dashboard for any Lichess player. Pick one of the top games on
Lichess right now, or type a username, to see if they're online or mid-game,
spectate with one click, get an alert when they start a game, and follow their
session record, tilt meter, rating trend and openings.

Live at **[idontreallyknow-20.github.io/lichess-friend-watcher](https://idontreallyknow-20.github.io/lichess-friend-watcher)**.

The page is lit by what the player is doing: green in a game, blue online, grey
offline, and ember when a session is going badly. The light is one small WebGL
shader, and the page works without it.

Spectating only: the app has no engine, never fetches evaluations and gives no
chess advice. For the player you follow it shows results, not moves. "Spectate" hands you off to lichess.org for the board.

Add `?example` to the address for the
full dashboard with made-up sample data and no requests to Lichess.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check + production build into dist/
npm run preview   # serve the production build
```

Built with React, TypeScript and Vite. Hosted on GitHub Pages. It only uses
public Lichess endpoints, so no API token or env vars are needed for the site.

## 24/7 alerts (optional)

Browser alerts only fire while the tab or installed app is open. For alerts
when nothing is open, run the standalone watcher on an always-on machine:

```bash
LICHESS_USER=someone NTFY_TOPIC=your-random-topic npm run watch
```

It pushes to your phone through the [ntfy](https://ntfy.sh) app (subscribe to
the same topic), or to a Discord/Slack webhook via `WEBHOOK_URL`. Other options:
`NTFY_SERVER` (self-hosted ntfy) and `POLL_MS` (default 8000, minimum 5000).
Run `npm run watch -- --test` to send one confirmation push on start. To keep
it running with pm2, fill in `ecosystem.config.cjs` and run
`pm2 start ecosystem.config.cjs`.

## Being polite to Lichess

One status request every 7 seconds covers the watched player and everyone on the
saved list. The home screen asks for the TV channels once a minute, only while
it is in view. After a 429 the whole app stays silent for a full minute.

## Credit

Built by [Joseph Leung](https://idontreallyknow-20.github.io). Not affiliated
with lichess.org. Set in [Radio Canada](https://github.com/cbcrc/radiocanadafonts)
(SIL Open Font License).
