import { LAB, ROLE, TM, ROLE_COLOR, fmt } from "./ui-constants.js";

export const DEFAULT_FILTERS = Object.freeze({ role: "all", nat: "all", scope: "all", q: "" });

export function teamColorFor(player) {
  return player.team2026 && TM[player.team2026] ? TM[player.team2026][2] : ROLE_COLOR[player.role];
}

export function buildPlayersModel(players, auctionState, filters = DEFAULT_FILTERS, openId = null) {
  const inAuction = auctionState?.phase === "auction";
  const scope = inAuction && filters.scope === "coming" ? "coming" : "all";
  const currentId = inAuction ? auctionState.lot.player.id : null;
  const remaining = new Set(inAuction ? auctionState.rem ?? [] : []);
  const sold = new Map((auctionState?.sales ?? []).map(sale => [sale.playerId, sale]));
  const query = String(filters.q ?? "").trim().toLowerCase();

  const matches = players.filter(player => {
    if (scope === "coming" && !remaining.has(player.id) && player.id !== currentId) return false;
    if (filters.role !== "all" && player.role !== filters.role) return false;
    if (filters.nat !== "all" && player.nationality !== filters.nat) return false;
    if (query && !player.name.toLowerCase().includes(query)) return false;
    return true;
  });
  matches.sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));

  const comingCount = remaining.size + (currentId !== null && !remaining.has(currentId) ? 1 : 0);
  const headline = scope === "coming" ? comingCount + " players still to come" : players.length + " players";
  return {
    showScope: inAuction,
    scope,
    filters: { role: filters.role, nat: filters.nat },
    note: headline + ". Sorted by rating, not by auction order. The number on the right is the rating.",
    empty: "No players match.",
    rows: matches.map(player => {
      const sale = sold.get(player.id);
      let badge = "";
      if (player.id === currentId) badge = "On the block now";
      else if (sale) badge = "Sold to " + sale.team + " for " + fmt(sale.price);
      return {
        id: player.id,
        name: player.name,
        rating: String(player.rating),
        meta: ROLE[player.role] + " · " + (player.nationality === "IN" ? "Indian" : "Overseas") + (player.team2026 ? " · " + player.team2026 : ""),
        color: teamColorFor(player),
        badge,
        open: player.id === openId,
        stats: LAB[player.role].map(label => ({ label, value: player.stats?.[label] ?? "–" }))
      };
    })
  };
}
