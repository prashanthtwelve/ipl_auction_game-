# Auction Night

Minimal Express, Socket.IO, and Vite project foundation. No game behavior is implemented.

## Requirements
Node.js 20.19+ or 22.12+, and npm.

## Development
Run `npm install`, then `npm run dev`. Vite serves the client at http://localhost:5173; Express serves `/health` and Socket.IO on port 3000.

For a shorter test auction, optionally set `TEST_POOL` to an integer from 1 through the full player-pool size. It keeps only the first N players after the pool is shuffled. Set `FAST=1` to use 4-second lots, 3-second bids, and 2-second holds. In FAST mode the client's timer ring still assumes 8 seconds, so it will look different; this is expected. These settings are read when the server starts. In PowerShell, run `$env:TEST_POOL=8; $env:FAST=1; npm run dev`.

To open the development game on a phone, connect the phone and PC to the same Wi-Fi network. Find the PC's local IPv4 address (on Windows, run `ipconfig` and look for the IPv4 Address under the Wi-Fi adapter; on macOS or Linux, check the active Wi-Fi interface with `ifconfig` or `ip addr`). Open `http://ADDRESS:5173/?room=CODE` on the phone, replacing `ADDRESS` with the PC's local address and `CODE` with the four-character room code. The invite fills in the room code; enter a nickname and tap Join.

## Production
Run `npm run build`, then `npm start`. The server serves the client at http://localhost:3000. Health check: http://localhost:3000/health.

Player data lives in `data/players.json`.
