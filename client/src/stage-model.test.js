import test from "node:test";
import assert from "node:assert/strict";
import { buildStageModel } from "./stage-model.js";
import { fmt, LAB, TEAMS } from "./ui-constants.js";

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
    lot: { index: 0, total: 130, player },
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
  assert.equal(model.baseLine, "Base ₹2.50 Cr · lot 1 of 130");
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
  assert.deepEqual(mi, { text: "MI", background: TEAMS.find(([code]) => code === "MI")[2], border: TEAMS.find(([code]) => code === "MI")[2], color: "#fff" });
  const csk = buildStageModel(makeState({ leadTeam: "CSK" }), null, "ROOM").badge;
  assert.deepEqual(csk, { text: "CSK", background: TEAMS[0][2], border: TEAMS[0][2], color: "#1A1405" });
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
