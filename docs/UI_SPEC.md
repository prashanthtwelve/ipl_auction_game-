# UI SPEC (locked). The approved look. Copy, do not redesign.

## Source of truth
- client/src/style.css is the ONLY stylesheet. Import it once. Do not edit any value. Do not add other CSS files, CSS frameworks, UI libraries or inline styles (except `style.setProperty('--c', teamColor)` and badge colors as in docs/ui-reference.js).
- client/src/ui-constants.js exports TEAMS, TM, LAB, ROLE, fmt, av, EMO. Import them. Do not retype or change them. `av(index, player)` returns the avatar SVG string; set it with innerHTML (it contains no user text).
- docs/ui-markup.html is the exact markup for all four screens. Reproduce it element for element, same ids, same classes, same order, same text.
- docs/ui-reference.js shows how each screen is filled (textContent only). Match its output exactly. Swap the prototype's local state for the real server state.

## Fonts (add to client/index.html <head>)
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Manrope:wght@400;600;800&display=swap" rel="stylesheet">
- Display (class "disp"): Bebas Neue. Everything else: Manrope 15px base.

## Exact sizes (already in style.css, listed so you can check)
| Element | Font | Size |
|---|---|---|
| Home title h1 "Auction Night" | Bebas Neue | 76px, cream-gold, glow |
| Room code (#lc) | Bebas Neue | 34px |
| Team tile code (.tc) | Bebas Neue | 28px |
| Team tile city (.tn) | Manrope | 12px |
| Team tile owner (.to) | Manrope 800 | 13px |
| Player name (#pname) | Bebas Neue | 42px |
| Current bid (#bid) | Bebas Neue | 58px, gold glow |
| Leading badge (#badge) | Bebas Neue | 22px, 56px circle in team color |
| Timer number (#tnum) | Bebas Neue | 30px inside a 76px ring |
| SOLD / UNSOLD stamp (#stxt) | Bebas Neue | 96px, rotated -8deg, 6px border |
| Role / nationality / rating tags | Manrope 800 | 11px pills |
| Stat label / value | Manrope | 11px / 16px (800) |
| Pills (room, "You: CSK · 3/11") | Manrope 600 | 12px |
| Notes, auctioneer line | Manrope | 13px / 800 for #talk |
| Emoji reaction buttons | emoji | 24px in 54x46 buttons |
| Floating emoji | emoji | 34px |

## Colors (tokens in style.css)
night #07090F, steel #121827, line #26304A, flood #FFE9A8, gold #E8B84A, crimson #D6343B, mist #9AA4BD, ink #F3F0E6.
Team colors are in TEAMS. CSK badge text is dark (#1A1405), all others white.

## Screens and order
1. Home: h1 "Auction / Night" (two lines), subtitle, name input, Create room button, code input + Join button, status note, data note.
2. Lobby: top bar (room code button + "N of 10 online" pill), instruction note, 2-column grid of 10 team tiles (left color bar, code, city, owner or "Offline"), Start auction button (host only), status note. Own tile has a gold outline and glow. Taken tiles are dimmed.
3. Auction: top bar (Room CODE pill + "You: TEAM · n/11" or "Spectating"), then ONE card (.lot) containing: spotlight glow, avatar (132px wide) beside the tags + name + 2x2 stats, then the bid row (base + lot count / big bid, leading badge, countdown ring), the auctioneer line, the gold bid button, the red message line, and the SOLD/UNSOLD overlay. Under the card: team strip (chips), four reaction buttons, the "Chat and bid log" panel, and the floating-emoji layer.
4. Results: "Hammer down." heading, ranked team cards (winner first), "Awards" heading with three award cards, gold Save result card button, note.

## Animations (all defined in style.css, do not rewrite)
- SOLD stamp: `slam` .45s cubic-bezier(.2,1.4,.4,1): starts scale 2.4 and transparent, lands at rotate(-8deg) scale 1. UNSOLD is the same in grey.
- Reactions: element .fl rises 240px and fades over 1.6s (`rise`, ease-out), at a random left 10% to 90%, removed after 1700ms. Throttle 400ms per client.
- Countdown ring: circle r=32, stroke-dasharray 201, stroke-dashoffset = 201 * (1 - secondsLeft / lotSeconds).
- Reduced motion: the stylesheet already disables animations. Keep that rule.

## Reactions (exact, in this order): 🔥 👏 😱 😂  (use EMO from ui-constants.js)

## Auctioneer line (#talk), exact text
- No bids: "Who opens the bidding?"
- Leader and more than 4 s left: "<TEAM> leads at ₹x.xx Cr"
- 4 s or less: "Going once…"   2 s or less: "Going twice…"
- After the hammer: "Sold to <TEAM>. Next lot in N…" or "No bids. Next lot in N…"
- Bid button text: "Bid ₹x.xx Cr", "You lead. Hold your nerve.", "Sold", or "Spectating".

## Never do
- No frameworks (React, Tailwind, etc.). Plain JS and the supplied CSS.
- No new colors, fonts, sizes, radii, shadows or animations. No emoji anywhere except the four reactions.
- No innerHTML with user text. Nicknames and chat use textContent.
- Do not rename ids or classes. Do not change ui-constants.js.
