import { players as sourcePlayers } from "../../server/rules/index.js";
import test from "node:test";
import assert from "node:assert/strict";
import { buildLobbyModel } from "./lobby-model.js";
import { TEAMS } from "./ui-constants.js";

function makeState({ hostId = "host", teams = {} } = {}) {
  return { hostId, teams };
}

function owner(clientId, nickname = clientId, ready = false) {
  return { clientId, nickname, ready };
}

test("builds ordered team tiles with owner labels, classes, and ready labels", () => {
  const model = buildLobbyModel(makeState({
    teams: { CSK: owner("host", "Host", true), MI: owner("guest", "Guest") }
  }), "host");

  assert.deepEqual(model.tiles.map(tile => tile.code), TEAMS.map(([code]) => code));
  assert.deepEqual(model.tiles[0], {
    code: "CSK", city: "Chennai", color: TEAMS[0][2], ownerText: "Host (you)", ownerClass: "mine",
    ready: true, hasOwner: true, readyLabel: "Ready"
  });
  assert.deepEqual(model.tiles[1], {
    code: "MI", city: "Mumbai", color: TEAMS[1][2], ownerText: "Guest", ownerClass: "taken",
    ready: false, hasOwner: true, readyLabel: "Not ready"
  });
  assert.deepEqual(model.tiles[2], {
    code: "RCB", city: "Bengaluru", color: TEAMS[2][2], ownerText: "Offline", ownerClass: "",
    ready: false, hasOwner: false, readyLabel: ""
  });
  assert.equal(model.count, 2);
  assert.equal(model.onlineText, "2 of 10 online");
  assert.equal(model.myTeam, "CSK");
  assert.equal(model.myReady, true);
  assert.equal(model.isHost, true);
});

test("builds exact host and non-host status messages for one and two unready teams", () => {
  assert.equal(buildLobbyModel(makeState(), "host").statusText, "Claim a team first, then start.");
  assert.equal(buildLobbyModel(makeState({ teams: { CSK: owner("host") } }), "host").statusText, "Waiting for 1 player to get ready.");
  assert.equal(buildLobbyModel(makeState({ teams: { CSK: owner("host"), MI: owner("guest") } }), "host").statusText, "Waiting for 2 players to get ready.");
  assert.equal(buildLobbyModel(makeState({ teams: { CSK: owner("host", "Host", true) } }), "host").statusText, "Everyone is ready. Start when you like.");
  assert.equal(buildLobbyModel(makeState({ teams: { CSK: owner("host") } }), "guest").statusText, "Waiting for the host to start.");
});

test("sets ready button text and visibility from the viewer's team", () => {
  const unready = buildLobbyModel(makeState({ teams: { CSK: owner("host") } }), "host");
  assert.deepEqual(unready.rdy, { show: true, text: "I’m ready" });
  const ready = buildLobbyModel(makeState({ teams: { CSK: owner("host", "Host", true) } }), "host");
  assert.deepEqual(ready.rdy, { show: true, text: "Ready. Tap to undo" });
  const spectator = buildLobbyModel(makeState({ teams: { CSK: owner("host") } }), "guest");
  assert.deepEqual(spectator.rdy, { show: false, text: "I’m ready" });
});

test("disables start only until there is a claimed team and all teams are ready", () => {
  const noTeams = buildLobbyModel(makeState(), "host");
  assert.deepEqual(noTeams.go, { show: true, disabled: true });
  const oneNotReady = buildLobbyModel(makeState({ teams: { CSK: owner("host", "Host", true), MI: owner("guest") } }), "host");
  assert.deepEqual(oneNotReady.go, { show: true, disabled: true });
  const allReady = buildLobbyModel(makeState({ teams: { CSK: owner("host", "Host", true), MI: owner("guest", "Guest", true) } }), "host");
  assert.deepEqual(allReady.go, { show: true, disabled: false });
  const spectatorNoTeams = buildLobbyModel(makeState(), "guest");
  assert.deepEqual(spectatorNoTeams.go, { show: false, disabled: true });
  const spectatorAllReady = buildLobbyModel(makeState({ teams: { CSK: owner("host", "Host", true) } }), "guest");
  assert.deepEqual(spectatorAllReady.go, { show: false, disabled: false });
});

test("lot count: selector shows for the host only and the note follows the choice and pool size", () => {
  const hostModel = buildLobbyModel({ hostId: "host", teams: {}, lots: 0, poolSize: sourcePlayers.length }, "host");
  assert.equal(hostModel.lotsShow, true);
  assert.equal(hostModel.lotsSelected, 0);
  assert.equal(hostModel.lotsNote, `${sourcePlayers.length} players will be auctioned.`);
  const guestModel = buildLobbyModel({ hostId: "host", teams: {}, lots: 40, poolSize: sourcePlayers.length }, "guest");
  assert.equal(guestModel.lotsShow, false);
  assert.equal(guestModel.lotsSelected, 40);
  assert.equal(guestModel.lotsNote, "40 players will be auctioned.");
  assert.equal(buildLobbyModel({ hostId: "host", teams: {}, lots: 80, poolSize: 50 }, "host").lotsNote, "50 players will be auctioned.");
  assert.equal(buildLobbyModel({ hostId: "host", teams: {}, lots: 0, poolSize: 1 }, "host").lotsNote, "1 player will be auctioned.");
});
