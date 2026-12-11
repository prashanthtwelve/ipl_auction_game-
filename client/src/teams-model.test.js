import test from "node:test";
import assert from "node:assert/strict";
import { buildTeamsModel } from "./teams-model.js";
import { TEAMS } from "./ui-constants.js";

const lobby = {
  teams: {
    MI: { clientId: "guest", nickname: "Guest" },
    CSK: { clientId: "host", nickname: "Host" }
  }
};

test("before the auction each claimed team shows the full purse and an empty squad, in team order", () => {
  const model = buildTeamsModel(lobby, null, "host");
  assert.equal(model.empty, "");
  assert.deepEqual(model.cards.map(card => card.title), ["CSK · Host (you)", "MI · Guest"]);
  assert.equal(model.cards[0].summaryLine, "₹120.00 Cr left · 0 of 11 players · Overseas 0/4");
  assert.equal(model.cards[0].mixLine, "Mix: 0 keeper, 0 batters, 0 all-rounders, 0 bowlers");
  assert.equal(model.cards[0].squadLine, "No players yet");
  assert.equal(model.cards[0].color, TEAMS[0][2]);
});

test("during the auction the live purse, count, overseas, mix and squad are used", () => {
  const live = { teams: { CSK: { owner: "Host", purse: 96.5, count: 2, overseas: 1, mix: { WK: 1, BAT: 1, AR: 0, BOWL: 0 }, squadNames: ["A One", "B Two"] } } };
  const [csk, mi] = buildTeamsModel(lobby, live, "guest").cards;
  assert.equal(csk.title, "CSK · Host");
  assert.equal(csk.summaryLine, "₹96.50 Cr left · 2 of 11 players · Overseas 1/4");
  assert.equal(csk.mixLine, "Mix: 1 keeper, 1 batters, 0 all-rounders, 0 bowlers");
  assert.equal(csk.squadLine, "A One, B Two");
  assert.equal(mi.title, "MI · Guest (you)");
  assert.equal(mi.summaryLine, "₹120.00 Cr left · 0 of 11 players · Overseas 0/4");
});

test("no lobby or no claimed teams gives the empty message", () => {
  assert.equal(buildTeamsModel(null, null, "x").empty, "No teams yet. Claim a team in the lobby.");
  assert.deepEqual(buildTeamsModel({ teams: {} }, null, "x").cards, []);
});
