# Auction Night: project rules (always follow)

Multiplayer IPL auction web game. Node.js server (Express + Socket.IO) is the single source of truth. The client only renders what the server sends. Rooms live in server memory, no database. Mobile-first.

## Game rules (server enforces all)
- 10 teams: CSK, MI, RCB, KKR, DC, SRH, RR, PBKS, GT, LSG. Each room player claims one team. Unclaimed teams show "Offline". No AI bots.
- Purse Rs 120 Cr per team. Squad is exactly 11 players. Max 4 overseas.
- Ideal XI: 1 WK, 4 BAT, 2 AR, 4 BOWL. Hybrid rule: role caps WK 2, BAT 5, AR 3, BOWL 5.
- Player order: shuffled randomly once when the auction starts.
- Clock: 15 s per player, a new bid resets it to 12 s. 4 s pause after SOLD/UNSOLD.
- First bid = base price. Later bids add 0.25 Cr below 5 Cr, 0.50 Cr from 5 to 10 Cr, 1 Cr at 10 Cr and above.
- Reject a bid if: already leading, not enough purse, squad full, overseas limit, role cap, or it leaves less than 0.30 Cr per remaining empty slot. Send the reason to that client.
- Auction ends when every claimed team has 11 players or the pool runs out.
- Host = room creator. Players reconnect with a clientId stored in localStorage.

## Scoring (out of 100)
- Balance 50: matched = sum over roles of min(count, ideal); lack = 11 - matched; balance = max(0, 50 - 8*lack).
- Quality 40: avg rating of the 11 (missing slots = 60); q = 40 * clamp((avg-60)/30, 0, 1).
- Budget 10: 10 * clamp(1 - (purseLeft - 12)/60, 0, 1).
- Highest total wins; ties go to higher Quality.

## Awards
- Best Bargain: highest rating / price paid.
- Biggest Overspend: highest (price - fair), fair = max(0.3, (rating-55)*0.4).
- Top Star Buy: highest rating bought (tie: higher price).

## Data
- data/players.json is the only player source (130 players). Never edit its numbers or invent players. Fields: name, role (BAT|BOWL|AR|WK), nationality (IN|OS), team2026 (may be null), rating, basePriceCr, stats (object, labels differ by role).

## Style
- Pitch-green look with soft raised boxes, IBM Plex Sans Condensed, IBM Plex Sans and IBM Plex Mono. The full spec is in docs/UI_SPEC.md. Never use glows, gradients or text shadows.
- No external images. Player avatars are inline SVG drawn in code.
- Render all user text (nicknames, chat) with textContent, never HTML. Validate all inputs on the server.
- Respect prefers-reduced-motion, safe-area insets, 44px touch targets.
- Small commits, one per logical change. Add or update tests with every rules change.

## UI lock (always follow)
The approved UI is in client/src/style.css, client/src/ui-constants.js, docs/ui-markup.html, docs/ui-addendum-v4.md and docs/UI_SPEC.md. Read docs/UI_SPEC.md before touching any screen. Copy the markup, ids, classes and CSS exactly. Never change a font, size, color, spacing, animation or text. If something seems to need a visual change, stop and ask instead of changing it.

