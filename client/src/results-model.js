import { fmt, TM } from "./ui-constants.js";

const awardDetails = [
  ["bestBargain", "Best Bargain: "],
  ["biggestOverspend", "Biggest Overspend: "],
  ["topStarBuy", "Top Star Buy: "]
];

export function buildResultsModel(state, roomCode) {
  const results = state?.results || {};
  const ranking = Array.isArray(results.ranking) ? results.ranking : [];
  const rows = ranking.map((entry, index) => {
    const rank = index + 1;
    const { WK, BAT, AR, BOWL } = entry.mix;
    return {
      rank,
      color: TM[entry.team][2],
      title: (rank === 1 ? "Winner: " : rank + ". ") + entry.team + " · " + entry.owner + " · " + entry.total.toFixed(1) + " / 100",
      scoreLine: "Balance " + entry.balance.toFixed(0) + "/50 · Quality " + entry.quality.toFixed(1) + "/40 · Budget " + entry.budget.toFixed(1) + "/10",
      mixLine: "Mix: " + WK + " keeper, " + BAT + " batters, " + AR + " all-rounders, " + BOWL + " bowlers",
      squadLine: entry.squadNames.length ? entry.squadNames.join(", ") : "No players bought"
    };
  });
  const sales = Array.isArray(state?.sales) ? state.sales : [];
  const awards = sales.length ? awardDetails.map(([key, prefix]) => {
    const sale = results.awards?.[key];
    return {
      color: TM[sale.team][2],
      title: prefix + sale.player.name,
      detail: sale.team + " paid " + fmt(sale.priceCr) + " for a player rated " + sale.player.rating
    };
  }) : [];

  return {
    rows,
    empty: rows.length ? "" : "No teams played.",
    awards,
    awardsEmpty: awards.length ? "" : "No players were sold.",
    card: {
      room: roomCode,
      rows: ranking.map((entry, index) => ({
        color: TM[entry.team][2],
        rank: index + 1,
        team: entry.team,
        owner: entry.owner,
        total: entry.total
      }))
    }
  };
}
