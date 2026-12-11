# UI addendum v4

## Avatar (jersey)
av(i, player, teamColor, lotNo) returns the jersey SVG string.
- player = [name, role, nationality]
- teamColor = TM[player.team2026][2] when team2026 is set, otherwise ROLE_COLOR[player.role]. Pass that hex string.
- lotNo = lot.index + 1 (1-based lot number). It is NOT a real shirt number.
The stage model must return avatarColor and avatarLotNo, and renderStage must call av(model.avatarIndex, model.avatarPlayer, model.avatarColor, model.avatarLotNo) when the lot changes.

## Result card (canvas) in the new look. Keep the same positions and sizes as before; change only fonts and colors:
- Background #0A140F. Row panel #11201A, winner row panel #1B3326. Team color bar unchanged.
- Title "AUCTION NIGHT": 700 112px "IBM Plex Sans Condensed", color #F1EEE0. Subtitle line: 500 34px "IBM Plex Sans", color #8DA398.
- Rank numbers: 700 80px "IBM Plex Sans Condensed"; rank 1 color #F1EEE0, others #8DA398.
- Team code and WINNER: 600 40px "IBM Plex Sans", color #F1EEE0. Owner name: 400 28px "IBM Plex Sans", color #8DA398.
- Score: 600 64px "IBM Plex Mono", right-aligned, color #F1EEE0.
- Remove the radial gradient glow. The background is one flat fill.
- Before drawing, await document.fonts.load for each font string above, so the image uses the real fonts.

## Markup fixes already applied in docs/ui-markup.html
- The stale line "Awards and the shareable result card arrive in a later stage." is removed from the results screen.
- Home note uses a proper apostrophe: "this game’s own formula".
