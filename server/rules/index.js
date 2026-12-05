import playerData from "../../data/players.json" with { type: "json" };

export const players = playerData.map((player, id) => ({ ...player, id }));

export function incrementFor(currentBidCr) {
  if (currentBidCr < 5) return 0.25;
  if (currentBidCr < 10) return 0.5;
  return 1;
}

export function nextBid(currentBidCr, hasLeader, basePriceCr) {
  return round2(hasLeader ? currentBidCr + incrementFor(currentBidCr) : basePriceCr);
}

const IDEAL = { WK: 1, BAT: 4, AR: 2, BOWL: 4 };
const CAPS = { WK: 2, BAT: 5, AR: 3, BOWL: 5 };

export function validateBid(team, player, bidCr, auctionState = {}) {
  const squad = team.squad ?? team.players ?? [];
  if (auctionState.leaderTeamId === team.id) return reject("Your team is already leading.");
  if (bidCr > team.purseLeft) return reject("Your team does not have enough purse.");
  if (squad.length >= 11) return reject("Your squad is full.");
  if (player.nationality === "OS" && squad.filter(p => p.nationality === "OS").length >= 4) {
    return reject("Your squad has reached the overseas player limit.");
  }
  if ((squad.filter(p => p.role === player.role).length) >= (CAPS[player.role] ?? 0)) {
    return reject("Your squad has reached this role limit.");
  }
  const remaining = 11 - (squad.length + 1);
  if (team.purseLeft - bidCr < 0.3 * remaining - 1e-9) {
    return reject("This bid leaves too little purse for your remaining squad slots.");
  }
  return { ok: true };
}

export function scoreSquad(squad) {
  const playersInSquad = squad.players ?? squad;
  const purseLeft = squad.purseLeft;
  const counts = Object.fromEntries(Object.keys(IDEAL).map(role => [role, 0]));
  for (const player of playersInSquad) if (player.role in counts) counts[player.role]++;
  const matched = Object.keys(IDEAL).reduce((sum, role) => sum + Math.min(counts[role], IDEAL[role]), 0);
  const balance = Math.max(0, 50 - 8 * (11 - matched));
  const avgRating = (playersInSquad.reduce((sum, player) => sum + player.rating, 0) + (11 - playersInSquad.length) * 60) / 11;
  const quality = 40 * clamp((avgRating - 60) / 30, 0, 1);
  const budget = 10 * clamp(1 - (purseLeft - 12) / 60, 0, 1);
  return { balance, quality, budget, total: balance + quality + budget };
}

export function rankTeams(teams) {
  return [...teams].sort((a, b) => {
    const scoreA = a.score ?? scoreSquad(a);
    const scoreB = b.score ?? scoreSquad(b);
    return scoreB.total - scoreA.total || scoreB.quality - scoreA.quality;
  });
}

export function computeAwards(sales) {
  if (!sales.length) return { bestBargain: null, biggestOverspend: null, topStarBuy: null };
  const parts = sales.map(sale => ({ sale, player: sale.player ?? sale, price: sale.priceCr ?? sale.pricePaidCr }));
  const by = (metric, tie = () => 0) => parts.reduce((best, item) => metric(item) > metric(best) || (metric(item) === metric(best) && tie(item) > tie(best)) ? item : best);
  const bargain = by(x => x.player.rating / x.price);
  const overspend = by(x => x.price - Math.max(0.3, (x.player.rating - 55) * 0.4));
  const star = by(x => x.player.rating, x => x.price);
  return { bestBargain: bargain.sale, biggestOverspend: overspend.sale, topStarBuy: star.sale };
}

function reject(reason) { return { ok: false, reason }; }
function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
function round2(value) { return Math.round((value + Number.EPSILON) * 100) / 100; }
