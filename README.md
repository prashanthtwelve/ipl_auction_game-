# Auction Night

Live multiplayer IPL auction for friends. Express and Socket.IO run the rooms and the auction; the Vite client draws the screens. Up to 10 teams, 147 players with IPL 2026 season stats (`data/players.json`), squads of 11, an ideal XI of 1 keeper, 4 batters, 2 all-rounders and 4 bowlers, and a 100-point score (balance 50, quality 40, budget 10).

Screens: Home, Lobby (teams, ready, 40/80/all lot count), Auction (bidding, chat, reactions, squad-needs line), Results (scores, awards, result card). A navigation bar adds Home, Teams, Players, Invite and Rules.

During an active room, Home and Exit game ask for confirmation. A guest who confirms leaves immediately and releases their team. If the host confirms, the room ends and every guest returns to Start with a notice. The host can remove another player only during the auction; that team is released and excluded from final standings. After results, New game leaves the finished room. An unexpected disconnect keeps a seat available for the same browser to rejoin using its local session proof.

## Requirements
Node.js 20.19+ or 22.12+, and npm.

## Development
Run `npm install`, then `npm run dev`. Vite serves the client at http://localhost:5173; Express serves `/health` and Socket.IO on port 3000.

For a shorter test auction, optionally set `TEST_POOL` to an integer from 1 through the full player-pool size. It keeps only the first N players after the pool is shuffled. Set `FAST=1` to use 4-second lots, 3-second bids, and 2-second holds. These settings are read when the server starts. In PowerShell, run `$env:TEST_POOL=8; $env:FAST=1; npm run dev`.

To open the development game on a phone, connect the phone and PC to the same Wi-Fi network. Find the PC's local IPv4 address (on Windows, run `ipconfig` and look for the IPv4 Address under the Wi-Fi adapter; on macOS or Linux, check the active Wi-Fi interface with `ifconfig` or `ip addr`). Open `http://ADDRESS:5173/?room=CODE` on the phone, replacing `ADDRESS` with the PC's local address and `CODE` with the four-character room code. The invite fills in the room code; enter a nickname and tap Join.

## Production
Run `npm run build`, then `npm start`. The server serves the client at http://localhost:3000. Health check: http://localhost:3000/health.

## Deploy on Google Cloud Run

Cloud Run runs the `Dockerfile` in this repo and gives you a public `https://...run.app` address. It supports WebSockets. The game keeps its rooms in memory, so it must run as exactly one instance.

Settings that matter (the steps below set them):
- **Maximum instances: 1.** Rooms live in one server's memory. More than one instance would split players across different servers.
- **Minimum instances: 0.** An always-on instance would use up the free monthly allowance.
- **Request timeout: 3600 seconds (the maximum).** Cloud Run closes a WebSocket connection when this time is reached. The browser reconnects by itself and restores the player's seat, but the maximum keeps that rare.
- **Allow unauthenticated access,** so friends can open the link without a Google account.
- **Port 8080.** Cloud Run provides it as `PORT`; the server already reads it.

A Google Cloud billing account (with a card) is required even for the free allowance. Check Google's current Cloud Run pricing page for the monthly free allowance before you start, and create a budget alert so you are warned about any charge.

### With the web console (no installs)
1. Sign in at [console.cloud.google.com](https://console.cloud.google.com/), create a project (for example `auction-night`), and link a billing account to it.
2. Open **Billing**, then **Budgets & alerts**, and create a budget of about $1 with email alerts.
3. Open **Cloud Run** and choose **Create service**.
4. Choose **Continuously deploy from a repository**, then **Set up with Cloud Build**. Authorize GitHub, pick `prashanthtwelve/ipl_auction_game-` and the `main` branch, set the build type to **Dockerfile** (path `/Dockerfile`), and save.
5. Name the service `auction-night` and pick a region. `asia-south1` (Mumbai) is closest for players in India.
6. Set **Authentication** to **Allow public access**.
7. Under **Container(s)**, set the port to `8080`, CPU to `1` and memory to `512 MiB`, and the request timeout to `3600`.
8. Under **Revision autoscaling**, set minimum instances to `0` and maximum instances to `1`.
9. Choose **Create**. When the first build finishes, open the service URL.
10. Check `https://YOUR-URL/health`, then create a room and share the invite with the Invite button.

Every later `git push` to `main` redeploys automatically, which ends any game in progress. Do not push during a game.

### With the gcloud command line (alternative)
After installing the Google Cloud CLI, signing in with `gcloud auth login` and choosing your project with `gcloud config set project YOUR_PROJECT_ID`, run this from the repository folder:

```
gcloud run deploy auction-night --source . --region asia-south1 --allow-unauthenticated --max-instances 1 --min-instances 0 --timeout 3600 --cpu 1 --memory 512Mi --port 8080
```

## Deploy on Render

After approval to deploy:

1. Connect the existing GitHub repository `prashanthtwelve/ipl_auction_game-` to Render. Select the reviewed branch or commit for the deployment; do not change the live service's linked branch without approval.
2. For a **Blueprint** service, use the repository's `render.yaml`. For a manually created **Web Service**, enter its settings in the dashboard yourself; the YAML does not automatically configure a manually created service.
3. Use **Node**, **Free**, **one instance**, build command `npm ci && npm run build`, start command `npm start`, health check path `/health`, and **Auto-Deploy off**. Set `NODE_VERSION=22` and `NODE_ENV=production`. Render supplies `PORT`; do not hard-code it in the dashboard. The server listens on `0.0.0.0` and reads that variable.
4. Check all settings in the existing service dashboard before any manual deploy, especially the linked branch and Auto-Deploy switch. A repository Blueprint cannot prove the dashboard's current state.
5. Once deployment is approved, deploy manually, open the Render URL, check `/health`, and play a two-client game. Invite friends with `URL/?room=CODE`.

The Blueprint disables automatic deployment. Confirm the existing service's linked branch and Auto-Deploy setting in the Render dashboard before merging; dashboard settings can differ from the repository. Deploy manually only after approval. Do not set `TEST_POOL` or `FAST` on Render.

Free services sleep after 15 minutes without inbound HTTP requests or WebSocket messages, so the first load after a quiet period can take about a minute. Room data is held in memory and is lost whenever the server restarts, sleeps, or redeploys. The project has no database to back up or migrate. Back up the Git repository and `data/players.json` for source and player data; active rooms cannot be restored from a backup.

The current game needs no private API keys or database credentials. Required server configuration is `NODE_ENV=production`; `NODE_VERSION=22` selects the Node runtime, and Render supplies `PORT`. `TEST_POOL` and `FAST` are local test settings and must be absent on Render. If an integration is added, set its keys in Render **Environment** as server-side values; do not prefix them with `VITE_` or put them in client code. `.env` files are ignored by Git and `.env.example` contains placeholders only. The Dockerfile remains available for independent hosting without ChatGPT Plus or @Sites.

Player data lives in `data/players.json`.
