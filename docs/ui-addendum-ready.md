# UI addendum: Ready button (locked, copy exactly)

Markup (already patched into docs/ui-markup.html, lobby section, between the grid and the Start button):
  <button class="btn ghost" id="rdy" hidden>I’m ready</button>

CSS (already appended to client/src/style.css):
  #rdy{margin-bottom:10px}
  .tile .tr{display:block;font-size:11px;font-weight:800;margin-top:2px;color:var(--mist)}
  .tile.ok .tr{color:var(--gold)}

Team tile (built in the lobby grid), children in this order:
  span.tc (team code), span.tn (city), span.to (owner name, or "Offline"), and ONLY for a claimed team a fourth span.tr with the text "Ready" or "Not ready".
  A claimed team that is ready also gets the class "ok" on the tile (in addition to "mine" or "taken").

#rdy button:
  Visible only to a player who owns a team. Not visible to spectators or when no team is owned.
  Text "I’m ready" when not ready, and "Ready. Tap to undo" when ready.

Start button (#go): visible only to the host; has the disabled attribute until every claimed team is ready and at least one team is claimed.

Status line (#lw), exact text:
  Host, owns no team:            "Claim a team first, then start."
  Host, N claimed teams not ready: "Waiting for N player to get ready." (N = 1)  /  "Waiting for N players to get ready." (N > 1)
  Host, everyone ready:          "Everyone is ready. Start when you like."
  Not host (any case):           "Waiting for the host to start."
