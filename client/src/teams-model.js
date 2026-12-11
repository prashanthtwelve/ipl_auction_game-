import { TEAMS, fmt } from "./ui-constants.js";

const START_PURSE = 120;
const SQUAD_SIZE = 11;
const OVERSEAS_MAX = 4;

export function buildTeamsModel(lobbyState, auctionState, myClientId) {
  const cards = [];
  for (const [code, , color] of TEAMS) {
    const owner = lobbyState?.teams?.[code];
    if (!owner) continue;
    const live = auctionState?.teams?.[code];
    const mix = live?.mix ?? { WK: 0, BAT: 0, AR: 0, BOWL: 0 };
    const names = live?.squadNames ?? [];
    cards.push({
      color,
      title: code + " · " + owner.nickname + (owner.clientId === myClientId ? " (you)" : ""),
      summaryLine: fmt(live?.purse ?? START_PURSE) + " left · " + (live?.count ?? 0) + " of " + SQUAD_SIZE + " players · Overseas " + (live?.overseas ?? 0) + "/" + OVERSEAS_MAX,
      mixLine: "Mix: " + mix.WK + " keeper, " + mix.BAT + " batters, " + mix.AR + " all-rounders, " + mix.BOWL + " bowlers",
      squadLine: names.length ? names.join(", ") : "No players yet"
    });
  }
  return { cards, empty: cards.length ? "" : "No teams yet. Claim a team in the lobby." };
}
