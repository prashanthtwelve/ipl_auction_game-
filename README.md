# Auction Night

Minimal Express, Socket.IO, and Vite project foundation. No game behavior is implemented.

## Requirements
Node.js 20.19+ or 22.12+, and npm.

## Development
Run `npm install`, then `npm run dev`. Vite serves the client at http://localhost:5173; Express serves `/health` and Socket.IO at http://localhost:3000.

## Production
Run `npm run build`, then `npm start`. The server serves the client at http://localhost:3000. Health check: http://localhost:3000/health.

Player data lives in `data/players.json`.
