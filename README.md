# Auction Night

Minimal Express, Socket.IO, and Vite project foundation. No game behavior is implemented.

## Requirements
Node.js 20.19+ or 22.12+, and npm.

## Development
Run `npm install`, then `npm run dev`. Vite serves the client at http://localhost:5173; Express serves `/health` and Socket.IO on port 3000.

To open the development game on a phone, connect the phone and PC to the same Wi-Fi network. Find the PC's local IPv4 address (on Windows, run `ipconfig` and look for the IPv4 Address under the Wi-Fi adapter; on macOS or Linux, check the active Wi-Fi interface with `ifconfig` or `ip addr`). Open `http://ADDRESS:5173/?room=CODE` on the phone, replacing `ADDRESS` with the PC's local address and `CODE` with the four-character room code. The invite fills in the room code; enter a nickname and tap Join.

## Production
Run `npm run build`, then `npm start`. The server serves the client at http://localhost:3000. Health check: http://localhost:3000/health.

Player data lives in `data/players.json`.
