import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPlayersModel, DEFAULT_FILTERS, teamColorFor } from "./players-model.js";
import { ROLE_COLOR, TEAMS } from "./ui-constants.js";

const PLAYERS = JSON.parse(readFileSync(new URL("../../data/players.json", import.meta.url), "utf8")).map((player, id) => ({ ...player, id }));
const small = [
  { id: 0, name: "Alpha Bat", role: "BAT", nationality: "IN", team2026: "RR", rating: 90, stats: { Innings: "10", Runs: "400", "Strike rate": "150.00", Sixes: "20" } },
  { id: 1, name: "Beta Bowl", role: "BOWL", nationality: "OS", team2026: null, rating: 80, stats: { Matches: "9", Wickets: "12" } },
  { id: 2, name: "Gamma Keep", role: "WK", nationality: "IN", team2026: "MI", rating: 80, stats: {} },
  { id: 3, name: "Delta All", role: "AR", nationality: "OS", team2026: "CSK", rating: 70, stats: {} }
];
const auction = (rem, current, sales = []) => ({ phase: "auction", lot: { player: { id: current } }, rem, sales });

test("the real data file has unique players, each with the fields the browser needs", () => {
  assert.ok(PLAYERS.length > 0);
  assert.equal(new Set(PLAYERS.map(player => player.name)).size, PLAYERS.length);
  for (const player of PLAYERS) {
    assert.ok(player.name && player.role && player.nationality && Number.isInteger(player.rating) && player.stats, player.name);
  }
});

test("before the auction every player is listed, sorted by rating then name, with the plain count note", () => {
  const model = buildPlayersModel(small, null);
  assert.equal(model.showScope, false);
  assert.equal(model.scope, "all");
  assert.deepEqual(model.rows.map(row => row.name), ["Alpha Bat", "Beta Bowl", "Gamma Keep", "Delta All"]);
  assert.match(model.note, /^4 players\. Sorted by rating, not by auction order\./);
});

test("rows carry rating text, meta line (role, nationality, team), color and four labelled stats", () => {
  const [alpha, beta] = buildPlayersModel(small, null).rows;
  assert.equal(alpha.rating, "90");
  assert.equal(alpha.meta, "Batsman · Indian · RR");
  assert.equal(alpha.color, TEAMS.find(([code]) => code === "RR")[2]);
  assert.deepEqual(alpha.stats.map(stat => stat.label), ["Innings", "Runs", "Strike rate", "Sixes"]);
  assert.equal(beta.meta, "Bowler · Overseas");
  assert.equal(beta.color, ROLE_COLOR.BOWL);
  assert.equal(beta.stats[2].value, "–");
});

test("filters: role, nationality and name search combine", () => {
  assert.deepEqual(buildPlayersModel(small, null, { ...DEFAULT_FILTERS, role: "BAT" }).rows.map(row => row.id), [0]);
  assert.deepEqual(buildPlayersModel(small, null, { ...DEFAULT_FILTERS, nat: "OS" }).rows.map(row => row.id), [1, 3]);
  assert.deepEqual(buildPlayersModel(small, null, { ...DEFAULT_FILTERS, q: "  GAMMA " }).rows.map(row => row.id), [2]);
  assert.deepEqual(buildPlayersModel(small, null, { ...DEFAULT_FILTERS, role: "BAT", nat: "OS" }).rows, []);
});

test("during the auction the coming-up list holds the remaining players plus the one on the block, never in auction order", () => {
  const state = auction([0, 2], 3);
  const model = buildPlayersModel(small, state, { ...DEFAULT_FILTERS, scope: "coming" });
  assert.equal(model.showScope, true);
  assert.equal(model.scope, "coming");
  assert.deepEqual(model.rows.map(row => row.id), [0, 2, 3]);
  assert.match(model.note, /^3 players still to come\./);
  assert.equal(model.rows.find(row => row.id === 3).badge, "On the block now");
  assert.equal(model.rows.find(row => row.id === 0).badge, "");
});

test("the all-players scope shows sold badges and keeps working in the auction", () => {
  const state = auction([2], 3, [{ playerId: 0, team: "CSK", price: 12.5 }]);
  const model = buildPlayersModel(small, state, { ...DEFAULT_FILTERS, scope: "all" });
  assert.equal(model.scope, "all");
  assert.equal(model.rows.length, 4);
  assert.equal(model.rows.find(row => row.id === 0).badge, "Sold to CSK for ₹12.50 Cr");
});

test("the coming scope is ignored outside an auction, and open rows are flagged", () => {
  const model = buildPlayersModel(small, { phase: "end", lot: { player: { id: 0 } }, rem: [], sales: [] }, { ...DEFAULT_FILTERS, scope: "coming" }, 1);
  assert.equal(model.scope, "all");
  assert.equal(model.rows.length, 4);
  assert.equal(model.rows.find(row => row.id === 1).open, true);
});

test("an empty result shows the no-match text and teamColorFor falls back to the role color", () => {
  const model = buildPlayersModel(small, null, { ...DEFAULT_FILTERS, q: "zzz" });
  assert.deepEqual(model.rows, []);
  assert.equal(model.empty, "No players match.");
  assert.equal(teamColorFor({ team2026: "XYZ", role: "AR" }), ROLE_COLOR.AR);
});

test("the sort order never depends on the order of the remaining list", () => {
  const forward = buildPlayersModel(small, auction([0, 1, 2], 3), { ...DEFAULT_FILTERS, scope: "coming" }).rows.map(row => row.id);
  const reversed = buildPlayersModel(small, auction([2, 1, 0], 3), { ...DEFAULT_FILTERS, scope: "coming" }).rows.map(row => row.id);
  assert.deepEqual(forward, reversed);
});
