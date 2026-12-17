import { COLORS } from "./theme.js";
import { players as sourcePlayers } from "../../server/rules/index.js";
import test from "node:test";
import assert from "node:assert/strict";
import { buildStageModel } from "./stage-model.js";
import { fmt, LAB, ROLE_COLOR, TEAMS } from "./ui-constants.js";

function makeState({ role = "BAT", nationality = "IN", team2026 = "RR", leadTeam = null, secondsLeft = 15, lotSeconds = 15, sold = null, myTeams = {} } = {}) {
  const stats = Object.fromEntries(LAB[role].map((label, index) => [label, "value " + index]));
  const player = { id: 17, name: "Sample Player", role, nationality, team2026, rating: 88, basePriceCr: 2.5, stats };
  const teams = {
    ...myTeams,
    CSK: { owner: "Host", purse: 88.5, count: 3, squadNames: [] },
    MI: { owner: "Guest", purse: 101, count: 2, squadNames: [] }
  };
  return {
    phase: "auction",
    lot: { index: 0, total: sourcePlayers.length, player },
    bid: 5,
    nextBid: 5.5,
    leadTeam,
    secondsLeft,
    lotSeconds,
    sold,
    holdLeft: sold ? 3 : 0,
    bidLog: [],
    teams,
    sales: [],
    results: null
  };
}

test("builds player labels, stat rows, lot line, bid, and avatar values", () => {
  const model = buildStageModel(makeState(), "CSK", "ABCD");
  assert.equal(model.roomPill, "Room ABCD");
  assert.equal(model.teamPill, "You: CSK · 3/11");
  assert.equal(model.roleTag, "Batsman");
  assert.equal(model.natTag, "Indian · RR");
  assert.equal(model.ratingTag, "Rating 88");
  assert.equal(model.name, "Sample Player");
  assert.deepEqual(model.stats, LAB.BAT.map((label, index) => ({ label, value: "value " + index })));
  assert.equal(model.baseLine, `Base ₹2.50 Cr · lot 1 of ${sourcePlayers.length}`);
  assert.equal(model.bidText, fmt(5));
  assert.equal(model.lotKey, 0);
  assert.equal(model.avatarIndex, 17);
  assert.deepEqual(model.avatarPlayer, ["Sample Player", "BAT", "IN"]);
});

test("maps stats for BAT, BOWL, AR, and WK and marks missing values", () => {
  for (const role of ["BAT", "BOWL", "AR", "WK"]) {
    const model = buildStageModel(makeState({ role }), null, "ROOM");
    assert.deepEqual(model.stats, LAB[role].map((label, index) => ({ label, value: "value " + index })));
  }
  const state = makeState();
  delete state.lot.player.stats[LAB.BAT[1]];
  assert.equal(buildStageModel(state, null, "ROOM").stats[1].value, "–");
});

test("formats overseas and unassigned nationality tags", () => {
  assert.equal(buildStageModel(makeState({ nationality: "OS", team2026: null }), null, "ROOM").natTag, "Overseas");
  assert.equal(buildStageModel(makeState({ nationality: "IN", team2026: null }), null, "ROOM").natTag, "Indian");
});

test("uses the exact talk text and checks sold, leader, and timer branches in order", () => {
  assert.equal(buildStageModel(makeState(), null, "ROOM").talk, "Who opens the bidding?");
  assert.equal(buildStageModel(makeState({ leadTeam: "MI", secondsLeft: 5 }), null, "ROOM").talk, "MI leads at ₹5.00 Cr");
  assert.equal(buildStageModel(makeState({ leadTeam: "MI", secondsLeft: 4 }), null, "ROOM").talk, "Going once…");
  assert.equal(buildStageModel(makeState({ leadTeam: "MI", secondsLeft: 2 }), null, "ROOM").talk, "Going twice…");
  assert.equal(buildStageModel(makeState({ leadTeam: "CSK", sold: { team: "CSK", price: 6.5 } }), null, "ROOM").talk, "Sold to CSK. Next lot in 3…");
  assert.equal(buildStageModel(makeState({ sold: { team: null, price: null } }), null, "ROOM").talk, "No bids. Next lot in 3…");
});

test("maps the countdown ring against lotSeconds and falls back to 15 seconds", () => {
  assert.equal(buildStageModel(makeState({ secondsLeft: 15 }), null, "ROOM").ringOffset, 0);
  assert.ok(Math.abs(buildStageModel(makeState({ secondsLeft: 12 }), null, "ROOM").ringOffset - 40.2) < 1e-9);
  assert.equal(buildStageModel(makeState({ secondsLeft: 7.5 }), null, "ROOM").ringOffset, 100.5);
  assert.equal(buildStageModel(makeState({ secondsLeft: 0 }), null, "ROOM").ringOffset, 201);
  const fallbackState = makeState({ secondsLeft: 7.5 });
  delete fallbackState.lotSeconds;
  assert.equal(buildStageModel(fallbackState, null, "ROOM").ringOffset, 100.5);
});

test("builds timer, stamp, and each bid button state", () => {
  const unsold = { team: null, price: null };
  assert.equal(buildStageModel(makeState({ secondsLeft: 4 }), "CSK", "ROOM").timerText, "4");
  assert.equal(buildStageModel(makeState({ sold: { team: "MI", price: 5.5 } }), "CSK", "ROOM").timerText, "");
  assert.deepEqual(buildStageModel(makeState({ sold: { team: "MI", price: 5.5 } }), "CSK", "ROOM").stamp, { show: true, big: "SOLD", sub: "MI · ₹5.50 Cr", unsold: false });
  assert.deepEqual(buildStageModel(makeState({ sold: unsold }), "CSK", "ROOM").stamp, { show: true, big: "UNSOLD", sub: "Back in the pool", unsold: true });
  assert.deepEqual(buildStageModel(makeState(), "CSK", "ROOM").stamp, { show: false });
  assert.deepEqual(buildStageModel(makeState(), null, "ROOM").button, { text: "Spectating", disabled: true });
  assert.deepEqual(buildStageModel(makeState({ sold: { team: "MI", price: 5.5 } }), "CSK", "ROOM").button, { text: "Sold", disabled: true });
  assert.deepEqual(buildStageModel(makeState({ leadTeam: "CSK" }), "CSK", "ROOM").button, { text: "You lead. Hold your nerve.", disabled: true });
  assert.deepEqual(buildStageModel(makeState({ leadTeam: "MI" }), "CSK", "ROOM").button, { text: "Bid ₹5.50 Cr", disabled: false });
});

test("sets badges for MI, CSK, and no leader", () => {
  const mi = buildStageModel(makeState({ leadTeam: "MI" }), null, "ROOM").badge;
  assert.deepEqual(mi, { text: "MI", background: TEAMS.find(([code]) => code === "MI")[2], border: TEAMS.find(([code]) => code === "MI")[2], color: COLORS.white });
  const csk = buildStageModel(makeState({ leadTeam: "CSK" }), null, "ROOM").badge;
  assert.deepEqual(csk, { text: "CSK", background: TEAMS[0][2], border: TEAMS[0][2], color: COLORS.ink });
  assert.deepEqual(buildStageModel(makeState(), null, "ROOM").badge, { text: "–", background: "", border: "", color: "" });
});

test("builds spectator pill and ordered chips with the viewer marked mine", () => {
  const base = makeState();
  base.teams = {
    LSG: { owner: "Last", purse: 4, count: 1, squadNames: [] },
    MI: { owner: "Guest", purse: 101, count: 2, squadNames: [] },
    CSK: { owner: "Host", purse: 88.5, count: 3, squadNames: [] }
  };
  const spectator = buildStageModel(base, null, "ROOM");
  assert.equal(spectator.teamPill, "Spectating");
  assert.deepEqual(spectator.chips.map(chip => chip.code), ["CSK", "MI", "LSG"]);
  const model = buildStageModel(base, "MI", "ROOM");
  assert.equal(model.teamPill, "You: MI · 2/11");
  assert.deepEqual(model.chips, [
    { code: "CSK", label: "CSK · Host", detail: "₹88.50 Cr left · 3 bought", mine: false, color: TEAMS[0][2] },
    { code: "MI", label: "MI · Guest", detail: "₹101.00 Cr left · 2 bought", mine: true, color: TEAMS[1][2] },
    { code: "LSG", label: "LSG · Last", detail: "₹4.00 Cr left · 1 bought", mine: false, color: TEAMS[9][2] }
  ]);
});

test("builds newest-first bid log lines and the empty-log message", () => {
  const state = makeState();
  state.bidLog = [
    { team: "CSK", bid: 4.75 },
    { team: "MI", bid: 5 },
    { team: "RCB", bid: 5.5 }
  ];
  const model = buildStageModel(state, null, "ROOM");
  assert.deepEqual(model.logLines, ["RCB bid ₹5.50 Cr", "MI bid ₹5.00 Cr", "CSK bid ₹4.75 Cr"]);
  assert.equal(model.logEmpty, "No bids yet on this player.");
  assert.deepEqual(state.bidLog.map(entry => entry.team), ["CSK", "MI", "RCB"]);

  const emptyModel = buildStageModel(makeState(), null, "ROOM");
  assert.deepEqual(emptyModel.logLines, []);
  assert.equal(emptyModel.logEmpty, "No bids yet on this player.");
});

function teamWith(overrides) {
  return { owner: "Host", purse: 96.5, count: 3, overseas: 1, mix: { WK: 0, BAT: 2, AR: 0, BOWL: 1 }, squadNames: [], ...overrides };
}

test("jersey fields: team color when the player has a team, role color otherwise, lot number is index + 1", () => {
  const withTeam = buildStageModel(makeState({ team2026: "RR" }), "CSK", "ABCD");
  assert.equal(withTeam.avatarColor, TEAMS.find(([code]) => code === "RR")[2]);
  assert.equal(withTeam.avatarLotNo, 1);
  const noTeam = buildStageModel(makeState({ team2026: null, role: "BOWL" }), "CSK", "ABCD");
  assert.equal(noTeam.avatarColor, ROLE_COLOR.BOWL);
  const unknownTeam = buildStageModel(makeState({ team2026: "XYZ", role: "WK" }), "CSK", "ABCD");
  assert.equal(unknownTeam.avatarColor, ROLE_COLOR.WK);
  for (const index of [0, 6, 39]) {
    const state = makeState();
    state.lot.index = index;
    assert.equal(buildStageModel(state, "CSK", "ABCD").avatarLotNo, index + 1);
  }
});

test("needText is empty for a spectator", () => {
  assert.equal(buildStageModel(makeState(), null, "ABCD").needText, "");
});

test("needText lists missing roles with singular and plural words", () => {
  const state = makeState({ myTeams: { CSK: teamWith({}) } });
  state.teams.CSK = teamWith({ mix: { WK: 0, BAT: 2, AR: 0, BOWL: 1 }, count: 3 });
  assert.equal(buildStageModel(state, "CSK", "ABCD").needText,
    "Need 1 keeper, 2 batters, 2 all-rounders, 3 bowlers · Purse ₹96.50 Cr · Overseas 1/4");
  state.teams.CSK = teamWith({ mix: { WK: 1, BAT: 4, AR: 1, BOWL: 3 }, count: 9, overseas: 0 });
  assert.equal(buildStageModel(state, "CSK", "ABCD").needText,
    "Need 1 all-rounder, 1 bowler · Purse ₹96.50 Cr · Overseas 0/4");
});

test("needText when every ideal role is filled but the squad is not full, and when it is complete", () => {
  const state = makeState();
  state.teams.CSK = teamWith({ mix: { WK: 2, BAT: 5, AR: 2, BOWL: 4 }, count: 10, overseas: 4 });
  assert.equal(buildStageModel(state, "CSK", "ABCD").needText, "Fill 1 more, any role · Purse ₹96.50 Cr · Overseas 4/4");
  state.teams.CSK = teamWith({ mix: { WK: 1, BAT: 4, AR: 2, BOWL: 4 }, count: 11, overseas: 2, purse: 3.25 });
  assert.equal(buildStageModel(state, "CSK", "ABCD").needText, "Squad complete · Purse ₹3.25 Cr · Overseas 2/4");
});
