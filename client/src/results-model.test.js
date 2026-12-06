import test from "node:test";
import assert from "node:assert/strict";
import { buildResultsModel } from "./results-model.js";
import { fmt, TEAMS } from "./ui-constants.js";

function rankingEntry({ team = "CSK", owner = "Host", balance = 50, quality = 30, budget = 8, total = 88, mix = {}, squadNames = ["Player"] } = {}) {
  return {
    team, owner, balance, quality, budget, total,
    mix: { WK: 1, BAT: 4, AR: 2, BOWL: 4, ...mix },
    squadNames
  };
}

function makeState(ranking = [], awards = {}, sales = []) {
  return { results: { ranking, awards }, sales };
}

function awardSale(playerId, team, price, name, rating) {
  return { playerId, team, price, priceCr: price, player: { id: playerId, name, rating } };
}

test("builds a normal three-team result in the server's ranking order", () => {
  const ranking = [
    rankingEntry({ team: "MI", owner: "Asha", total: 88.26, squadNames: ["One", "Two"] }),
    rankingEntry({ team: "CSK", owner: "Dev", total: 82.5, balance: 42, quality: 31.25, budget: 9 }),
    rankingEntry({ team: "RCB", owner: "Ira", total: 74.1 })
  ];
  const model = buildResultsModel(makeState(ranking), "ABCD");
  assert.equal(model.rows.length, 3);
  assert.deepEqual(model.rows[0], {
    rank: 1, color: TEAMS[1][2], title: "Winner: MI · Asha · 88.3 / 100",
    scoreLine: "Balance 50/50 · Quality 30.0/40 · Budget 8.0/10",
    mixLine: "Mix: 1 keeper, 4 batters, 2 all-rounders, 4 bowlers",
    squadLine: "One, Two"
  });
  assert.equal(model.rows[1].title, "2. CSK · Dev · 82.5 / 100");
  assert.equal(model.rows[2].title, "3. RCB · Ira · 74.1 / 100");
  assert.equal(model.empty, "");
  assert.equal(model.card.room, "ABCD");
  assert.deepEqual(model.card.rows, ranking.map((entry, index) => ({
    color: TEAMS.find(([code]) => code === entry.team)[2], rank: index + 1,
    team: entry.team, owner: entry.owner, total: entry.total
  })));
  assert.equal(model.card.rows[0].total, 88.26);
});

test("preserves server order for tied results", () => {
  const ranking = [rankingEntry({ team: "GT", total: 80 }), rankingEntry({ team: "DC", total: 80 })];
  assert.deepEqual(buildResultsModel(makeState(ranking), "ROOM").rows.map(row => row.title), ["Winner: GT · Host · 80.0 / 100", "2. DC · Host · 80.0 / 100"]);
});

test("builds a single-team result and uses the empty squad label", () => {
  const model = buildResultsModel(makeState([rankingEntry({ team: "LSG", squadNames: [] })]), "SINGLE");
  assert.equal(model.rows.length, 1);
  assert.equal(model.rows[0].squadLine, "No players bought");
  assert.equal(model.rows[0].title, "Winner: LSG · Host · 88.0 / 100");
});

test("handles no ranking entries", () => {
  const model = buildResultsModel(makeState(), "EMPTY");
  assert.deepEqual(model.rows, []);
  assert.equal(model.empty, "No teams played.");
  assert.deepEqual(model.card.rows, []);
});

test("formats balance to zero decimals and quality and budget to one decimal", () => {
  const row = buildResultsModel(makeState([rankingEntry({ balance: 47.6, quality: 30.26, budget: 8.44 })]), "R").rows[0];
  assert.equal(row.scoreLine, "Balance 48/50 · Quality 30.3/40 · Budget 8.4/10");
});

test("returns an empty awards list and message when there were no sales", () => {
  const model = buildResultsModel(makeState([rankingEntry()], {}, []), "ROOM");
  assert.deepEqual(model.awards, []);
  assert.equal(model.awardsEmpty, "No players were sold.");
});

test("builds the three award labels, details, and buyer colors in order", () => {
  const awards = {
    bestBargain: awardSale(1, "MI", 2.5, "Bargain Star", 95),
    biggestOverspend: awardSale(2, "RCB", 18, "Pricey Pick", 70),
    topStarBuy: awardSale(3, "CSK", 24, "Top Rated", 99)
  };
  const model = buildResultsModel(makeState([], awards, [awards.bestBargain, awards.biggestOverspend, awards.topStarBuy]), "ROOM");
  assert.deepEqual(model.awards, [
    { color: TEAMS[1][2], title: "Best Bargain: Bargain Star", detail: "MI paid " + fmt(2.5) + " for a player rated 95" },
    { color: TEAMS[2][2], title: "Biggest Overspend: Pricey Pick", detail: "RCB paid " + fmt(18) + " for a player rated 70" },
    { color: TEAMS[0][2], title: "Top Star Buy: Top Rated", detail: "CSK paid " + fmt(24) + " for a player rated 99" }
  ]);
  assert.equal(model.awardsEmpty, "");
});

test("formats the crores priceCr field for award details", () => {
  const bestBargain = awardSale(1, "MI", 5, "Price Field", 90);
  bestBargain.priceCr = 3.25;
  const awards = { bestBargain, biggestOverspend: bestBargain, topStarBuy: bestBargain };
  const model = buildResultsModel(makeState([], awards, [bestBargain]), "ROOM");
  assert.equal(model.awards[0].detail, "MI paid " + fmt(3.25) + " for a player rated 90");
});
