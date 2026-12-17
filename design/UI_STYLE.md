# Auction Night: UI style (printed auction catalogue and scorebook)

The visual source of truth is design/catalogue-demo.html. Open it in a browser and match it. Where this text and the demo differ, the demo wins. Copy its tokens, structure, spacing, copy and behavior. Do not redesign or "improve" anything.

TOKENS (one theme file, no hex values anywhere else)
paper #FAF9F6, paper-2 #F3F1EB, paper-3 #E9E6DD, rule #DEDAD0, rule-strong #BDB8AA, ink #111111, mute #6B685F, orange #E8400C (hover #C93408), good #1F7A4D, bad #B3261E. On charcoal #111111: text #FAF9F6, muted #A9A59A.
Radius 2px everywhere. No shadows, gradients, blur or glow. One light theme.
Team colours are data, used only for team marks, jerseys, the 3px inset left rule on your row, and meters: CSK #F4C20D, MI #1C6DD0, RCB #D4202E, KKR #6A45C2, DC #1F9BD6, SRH #F4811F, RR #E5198A, PBKS #E8574F, GT #4D67B0, LSG #25B0C9. Dark text on CSK, SRH, LSG.
Orange appears only on the bid button, the Start button, the clock and its rule, the "Going once/twice" rule, the leader flash, the active code-cell rule, the loading sweep, the wordmark's second line, "Pick" on hover, and focus outlines. Green and red appear only for state.

TYPE (load from Google Fonts with real fallback stacks)
Newsreader 500/600 for names, headings and big numbers, tracking -0.03em to -0.045em. Hanken Grotesk 400-600 for UI text. JetBrains Mono for every number, label, code and timestamp. Labels are 10.5px uppercase with 0.08em tracking. tabular-nums on all figures. Scale: 10.5, 12, 14, 15, 20, 32, 44, 68, wordmark up to 110.

START SCREEN (a bidder registration slip)
- Desktop: asymmetric 7/5 split. Left: wordmark in two serif lines (64px on phone up to 110px), second line in orange, then one paragraph with real numbers (₹120 Cr per team, 11 players, 4 overseas at most, 10 teams). Right: the slip. On phones the wordmark is on top and the slip follows, both left-aligned.
- The slip is a paper-2 block with a 1px ink rule on top and the mono caption "Bidder registration" in the corner. Three ruled steps: nickname field (label "Nickname", placeholder "Aarav"); ink button "Create room"; a divider "or join a room", then the code field and a "Join" button.
- Code field: four character cells (mono 28px, 2px radius, 1px rule-strong border) laid over ONE real input, so paste, autofill, keyboard and screen readers work. Uppercase automatically. The active cell has an orange 2px bottom rule.
- Invite link arrival: the code is prefilled and locked, the Create block and divider are hidden, the slip reads "You’re invited to room KQTD.", and only the nickname and "Join room" remain.
- Returning player: a ruled strip above the slip, "Welcome back, Aarav. Your seat (MI) is waiting.", with a Rejoin button.
- Notices from the server appear as a ruled strip with a 2px orange left rule and a Dismiss text button.
- Errors sit under their field in mono, bad red, as plain sentences: "Enter a nickname." / "Enter the 4-letter room code." / "No room with code KQTD. Check the letters." / "Room KQTD is full (10 of 10 teams are taken)." Never a toast or modal.
- Loading: a 2px orange rule sweeps under the label (linear, 600ms), the label changes to "Creating room..." or "Joining...", and the button keeps its width.

LOBBY (the roll of teams)
- One charcoal slab: room code in mono 56px with 0.2em spacing, a "Copy invite link" button (ink on paper, label "Copied" for 1.5s), and the mono line "3 of 10 teams claimed".
- Under it a strip of ten square slots: unclaimed dashed, claimed outlined in ink, ready filled ink. Below it one sentence: "2 of 3 claimed teams are ready."
- Hint when you have no team: "Pick a team to take part. Unclaimed teams sit out."
- The roll: ten ruled rows, 56px tall. Each has a team-colour square mark with the code in mono, the full team name in serif 22px, and mono status on the right. Free team: the whole row is a button; hover and focus fill paper-3 and show "Pick" in orange; status "OFFLINE". Taken by someone else: not interactive, nickname in mono, "READY" in green when ready. Your team: 3px inset left rule in the team colour, "YOU", and two buttons "Ready" (toggle; filled ink with a check when on) and "Release team". Race loser sees a ruled strip: "MI was just taken by Meera. Pick another."
- Host controls: label "Players in the auction", a three-way segmented control 40 / 80 / All (active filled ink), and the mono note "40 players will be auctioned." for everyone. Non-hosts see it disabled with "Only Aarav can change this."
- Start: full-width orange button, sticky at the bottom on phones (safe-area aware), host only. When disabled it stays visible with a mono reason: "Pick a team first." or "Waiting for CSK and RR to get ready." Non-hosts see "Waiting for Aarav to start." and no button.

AUCTION SCREEN
1. Header: room code, your team mark, "3 teams online". Text tabs Auction / Teams / Players / Rules (mono caps, 3px ink underline on the active one). Invite and Home as quiet text buttons (Home becomes "New game" after the auction).
2. Top of the bidding section, one row of icon-only buttons with a 44px hit area, an aria-label and a title tooltip on each, no visible text: LEFT: Pause (two vertical bars; shows a play triangle while paused). RIGHT: Exit game (a door with an arrow) and Remove player (a person with a minus, host only, only while the auction runs). The lot label sits between them. Confirmations open inline as ruled strips with Confirm and Cancel, never as modals. Remove player opens a short ledger of the other players, each with a Remove button.
3. Pause: freezes the lot clock and bidding for everyone, shows "Paused. Resumes in N" in the status line, and resumes by itself after 10 seconds (or when the same player taps play). Each team can pause once per auction.
4. Player card: 1px ink rule on top. On the left a 3:4 plate tinted 12% with the player's 2026 team colour, holding a JERSEY drawn as inline SVG in that team colour with the two-digit LOT NUMBER on the chest and the team code beneath it. No avatars, faces or role sketches. The number is the lot number, not a real shirt number. Beside it: the name in serif up to 42px, tags (role filled ink, Indian/Overseas outlined, "RR 2026" outlined), and a ruled five-cell strip (rating plus the four role stats) under a 1px ink rule. Stat labels: batters and keepers Innings, Runs, Strike rate, Sixes; bowlers Matches, Wickets, Economy, Average; all-rounders Matches, Runs, Wickets, Economy.
5. Charcoal slab: "Current bid" (or "Opening bid") label, the bid in serif up to 68px, a leader row with team mark and nickname ("(you)" for yourself; a new leader flashes the row at 25% orange fading over 600ms), the clock in large orange mono above a straight 3px rule that shrinks with transform scaleX, a status line as a margin note with a 2px left rule in mono caps ("Who opens the bidding?", "CSK leads at ₹12.50 Cr", "Going once" at 4s or less, "Going twice" at 2s or less; the rule is orange only for going once/twice), a full-width orange button "Bid ₹13.50 Cr", and refusal reasons in mono under the button. There is NO list of recent bids anywhere in the bidding section.
6. After each player the slab content is replaced by a SOLD or UNSOLD band for 4 seconds: hard cut, team mark, name and price in serif, and a top rule that draws left to right over 4 seconds.
7. Squad strip: 11 square slots with role letters (WK, BAT, AR, BWL) as they fill, and the sentence "Need 1 keeper, 2 batters · Purse ₹96.50 Cr · Overseas 1/4" (or "Fill n more, any role · …", or "Squad complete · …").
8. Reactions: the four emoji 🔥 👏 😱 😂 are the only emoji in the UI. Incoming reactions appear as small stamps ("Aarav 🔥") stacked top-right, at most 3, fading in place over 1.8s. Chat is a ruled list, sender names in mono coloured by team; empty state "Chat is empty. First comment on the last buy goes here."
9. From 1024px: 7/5 split. Auction and card on the left; a sticky right column with reactions, chat and a teams ledger, divided by one hairline.

OTHER SCREENS
- Teams: ledger rows with mark, nickname, purse, bought/11, overseas n/4, the 11-slot strip, and a collapsed squad list.
- Players: all 147 players. Sticky search, a scope toggle ("All players" / "Still to come"), role filter (All, Bat, Bowl, AR, WK) and Indian/Overseas filter as hairline segmented toggles. Ruled rows: name in serif, meta in mono (role · nationality · team · status), rating right-aligned; tapping a row expands its four stats. Status text: "Sold to RCB for ₹12.50 Cr", "In the CSK squad for ₹14.50 Cr", "Not in a squad", "Lot 2, still to come", tag "On the block". Sorted by rating only; never show the auction order or row numbers. Count line: "147 players, sorted by rating". Empty state: "No players match ‘Starc’ with these filters. Clear filters."
- Rules: ruled definition rows (mono label, plain statement) with values read from the game constants.
- Results: charcoal winner slab (team mark, full name in serif up to 64px, nickname, "87.5 / 100"). Ranking as ledger rows with 3px meters in team colour; tapping a row expands Balance /50, Quality /40, Budget /10, role mix and squad. Three award rows (Best Bargain, Biggest Overspend, Top Star Buy). "Save result card" downloads auction-results.png, drawn in the same paper and ink style.

INTERACTION AND MOTION
Every control has distinct :hover (paper-3 fill, ink border), :active (translateY(1px)) and :focus-visible (2px orange outline, 2px offset). Motion is 150-220ms with cubic-bezier(0.16,1,0.3,1), only to confirm a state change. Never bounce, float, pulse or overshoot. Under prefers-reduced-motion keep opacity changes only.

LAYOUT AND ACCESSIBILITY
Mobile first at 390px, 16px gutters plus safe-area insets, no horizontal page scroll. Tap targets at least 44px. AA contrast on all text. aria-live="polite" only on status lines and error lines, never on the clock.

COPY RULES
Short and concrete. Refusals state the fact: "Not enough purse. You have ₹4.50 Cr left." / "Overseas limit reached (4 of 4)." / "Keep ₹1.20 Cr for your 4 empty slots." Never use the words unleash, elevate, supercharge, seamless, revolutionize, next-gen, all-in-one, game-changer, delve, streamline.

NEVER
No gradients, glows, shadows, blur, glassmorphism, pill tags, rounded cards over 2px, decorative emoji, circular timers, confetti, centered hero layouts, avatars or sketches of players, or a recent-bids list.