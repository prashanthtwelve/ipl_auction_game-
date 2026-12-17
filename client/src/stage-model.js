import { COLORS } from "./theme.js";
import { fmt, LAB, ROLE, ROLE_COLOR, TM, TEAMS } from "./ui-constants.js";

const IDEAL = { WK: 1, BAT: 4, AR: 2, BOWL: 4 };
const WORDS = { WK: ["keeper", "keepers"], BAT: ["batter", "batters"], AR: ["all-rounder", "all-rounders"], BOWL: ["bowler", "bowlers"] };
const SQUAD_SIZE = 11;
const OVERSEAS_MAX = 4;

export function buildStageModel(state, myTeam, roomCode) {
  const lotSeconds = state.lotSeconds ?? 15;
  const { lot, bid, nextBid, leadTeam, secondsLeft, sold, holdLeft, teams } = state;
  const { player } = lot;
  const lotNumber = lot.index + 1;
  const team = myTeam ? teams[myTeam] : null;
  const badge = leadTeam
    ? {
        text: leadTeam,
        background: TM[leadTeam][2],
        border: TM[leadTeam][2],
        color: leadTeam === "CSK" ? COLORS.ink : COLORS.white
      }
    : { text: "–", background: "", border: "", color: "" };

  let talk;
  if (sold?.team) talk = "Sold to " + sold.team + ". Next lot in " + holdLeft + "…";
  else if (sold) talk = "No bids. Next lot in " + holdLeft + "…";
  else if (!leadTeam) talk = "Who opens the bidding?";
  else if (secondsLeft <= 2) talk = "Going twice…";
  else if (secondsLeft <= 4) talk = "Going once…";
  else talk = leadTeam + " leads at " + fmt(bid);

  let button;
  if (!myTeam) button = { text: "Spectating", disabled: true };
  else if (sold) button = { text: "Sold", disabled: true };
  else if (leadTeam === myTeam) button = { text: "You lead. Hold your nerve.", disabled: true };
  else button = { text: "Bid " + fmt(nextBid), disabled: false };

  if (state.paused) { talk = "Paused. Resumes in " + state.paused.secondsLeft; button = { text: "The clock is paused.", disabled: true }; }
  return {
    roomPill: "Room " + roomCode,
    teamPill: myTeam ? "You: " + myTeam + " · " + team.count + "/11" : "Spectating",
    roleTag: ROLE[player.role],
    natTag: (player.nationality === "IN" ? "Indian" : "Overseas") + (player.team2026 ? " · " + player.team2026 : ""),
    ratingTag: "Rating " + player.rating,
    name: player.name,
    stats: LAB[player.role].map(label => ({ label, value: player.stats[label] ?? "–" })),
    baseLine: "Base " + fmt(player.basePriceCr) + " · lot " + lotNumber + " of " + lot.total,
    bidText: fmt(bid),
    badge,
    timerText: sold ? "" : String(secondsLeft),
    ringOffset: 201 * (1 - clamp(secondsLeft / lotSeconds, 0, 1)),
    talk,
    button,
    stamp: sold
      ? {
          show: true,
          big: sold.team ? "SOLD" : "UNSOLD",
          sub: sold.team ? sold.team + " · " + fmt(sold.price) : "Back in the pool",
          unsold: !sold.team
        }
      : { show: false },
    chips: TEAMS.filter(([code]) => Object.hasOwn(teams, code)).map(([code, , color]) => {
      const teamState = teams[code];
      return {
        code,
        label: code + " · " + teamState.owner,
        detail: fmt(teamState.purse) + " left · " + teamState.count + " bought",
        mine: code === myTeam,
        color
      };
    }),
    logLines: [...state.bidLog].reverse().map(entry => entry.team + " bid " + fmt(entry.bid)),
    logEmpty: "No bids yet on this player.",
    lotKey: lot.index,
    avatarIndex: player.id,
    avatarPlayer: [player.name, player.role, player.nationality],
    avatarColor: player.team2026 && TM[player.team2026] ? TM[player.team2026][2] : ROLE_COLOR[player.role],
    avatarLotNo: lotNumber,
    needText: buildNeedText(team)
  };
}

function buildNeedText(team) {
  if (!team) return "";
  const mix = team.mix ?? { WK: 0, BAT: 0, AR: 0, BOWL: 0 };
  const tail = " · Purse " + fmt(team.purse) + " · Overseas " + (team.overseas ?? 0) + "/" + OVERSEAS_MAX;
  if (team.count >= SQUAD_SIZE) return "Squad complete" + tail;
  const parts = [];
  for (const role of Object.keys(IDEAL)) {
    const remaining = Math.max(0, IDEAL[role] - (mix[role] ?? 0));
    if (remaining > 0) parts.push(remaining + " " + WORDS[role][remaining === 1 ? 0 : 1]);
  }
  if (parts.length) return "Need " + parts.join(", ") + tail;
  return "Fill " + (SQUAD_SIZE - team.count) + " more, any role" + tail;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
