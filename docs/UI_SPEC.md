# UI SPEC v4 (locked). Pitch-green look. Copy, do not redesign.

## Source of truth
- client/src/style.css is the ONLY stylesheet. Do not edit any value. No other CSS files, frameworks, libraries or inline styles (except style.setProperty('--c', color), the badge colors, and the ring offset).
- client/src/ui-constants.js exports TEAMS, TM, LAB, ROLE, ROLE_COLOR, fmt, av, EMO. Import them. Never retype or change them.
- docs/ui-markup.html is the exact markup for all screens: same ids, classes, order and text.
- The renderers in client/src (stage.js, results.js, players.js, teams.js) fill screens with textContent only. Keep that pattern. The avatar call is described in docs/ui-addendum-v4.md.

## Fonts (add to client/index.html <head>, replacing the old font link)
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500;600&family=IBM+Plex+Sans+Condensed:wght@700&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
- Headings, player name, team codes: IBM Plex Sans Condensed 700, uppercase (class "disp").
- Numbers (bid, timer, room code, stats, need line, bid log): IBM Plex Mono.
- Everything else: IBM Plex Sans 400/500/600, 15px base.

## Key sizes (already in style.css)
Home title 72px; room code 30px mono; team code 30px; player name 24 to 40px (scales with screen width: clamp(24px,8.2vw,40px)); current bid 34 to 46px mono (clamp(34px,10vw,46px)) on its own full-width row, with the leading badge and the clock on the row beneath; the jersey shrinks to 96px below 400px wide; leading badge 22px; timer 22px mono; SOLD stamp 88px; tags 11px uppercase; stats 11px label / 16px mono value.

## Colors
night #0A140F, panel #11201A, line #243A30, bone #F1EEE0, mist #8DA398, ink #E4E8DD, ready green #7FD6A0, red #E5533D (SOLD and errors only). Team colors come from TEAMS. Flat only: no gradients, glows, text-shadows or blurred shadows anywhere.

## Screens
Same four screens and same order as the markup file. The player plate is a JERSEY drawn by av(): team color shirt, the lot number big on the chest, surname underneath. Tags are plain uppercase labels separated by slashes, not pills.

## Animations
SOLD stamp: `slam` .35s ease-out (scale 1.6 to 1, rotated -6deg). Reactions: `rise` 1.6s. Reduced motion disables both. Ring: dashoffset = 201 * (1 - secondsLeft / lotSeconds).

## Never do
No frameworks. No new colors, fonts, sizes, radii or animations. No emoji except the four reactions. No innerHTML with user text. Do not rename ids or classes.

## Soft boxes, bottom bar and extra screens (current look)
- Cards, tiles, rows, chips and the chat panel are soft raised boxes: rounded corners (about 16 to 22px), no outlines, and a soft shadow made of one dark and one faint light shadow. Selected and pressed states look pushed in. Buttons and segmented controls are pill-shaped. Team colors show as a small rounded bar inside the left edge of a box.
- Bottom bar: a floating rounded box with five items, in this order: Home, Teams, Players, Invite, Rules. Home reads "New game" once the auction has ended. Invite is disabled outside a room. Leaving a live room asks first (the #leave strip).
- Players screen: name search, role filter (All, Bat, WK, AR, Bowl), Indian/Overseas filter, and during an auction a "Still to come" / "All players" switch. Rows are sorted by rating and never follow the auction order. Names and meta lines use normal capitalization, not all capitals.
- Teams screen: one card per claimed team with purse, players bought, overseas count, role mix and squad names.
- Rules screen: six cards (Purse, Your XI, Bidding, The clock, Scoring, Awards).
- Squad-needs line (#need) sits under the lot card. Exact wording is in the stage model tests: "Need 1 keeper, 2 batters, ... · Purse ... · Overseas n/4", "Fill n more, any role ...", or "Squad complete ...".
- There is no sound button.
