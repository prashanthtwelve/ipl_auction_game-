import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { io as createClient } from "socket.io-client";
import { attachRoomHandlers } from "./rooms.js";

async function fixture() {
  const httpServer = createServer();
  const io = new Server(httpServer);
  const roomsApi = attachRoomHandlers(io, { codeFactory: () => "ABCD" });
  await new Promise(resolve => httpServer.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${httpServer.address().port}`;
  const clients = [];
  return {
    async client() {
      const socket = createClient(url, { forceNew: true, reconnection: false });
      clients.push(socket);
      await new Promise((resolve, reject) => {
        socket.once("connect", resolve);
        socket.once("connect_error", reject);
      });
      return socket;
    },
    async close() {
      roomsApi.stopAuctions();
      for (const socket of clients) socket.disconnect();
      await new Promise(resolve => io.close(resolve));
    }
  };
}

function emit(socket, event, payload) {
  return new Promise(resolve => socket.emit(event, payload, resolve));
}

test("creates a room and lets another client join", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  const created = await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  assert.equal(created.ok, true);
  assert.equal(created.code, "ABCD");
  assert.equal(created.state.hostId, "host-id");
  assert.equal(created.state.teams.CSK, null);

  const guest = await f.client();
  const joined = await emit(guest, "room:join", { code: created.code, nickname: "Guest", clientId: "guest-id" });
  assert.equal(joined.ok, true);
  assert.equal(joined.nickname, "Guest");
});

test("prevents claim conflicts and lets a team owner release", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  const guest = await f.client();
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  await emit(guest, "room:join", { code: "ABCD", nickname: "Guest", clientId: "guest-id" });
  assert.equal((await emit(host, "team:claim", { clientId: "host-id", team: "CSK" })).ok, true);
  const conflict = await emit(guest, "team:claim", { clientId: "guest-id", team: "CSK" });
  assert.equal(conflict.ok, false);
  assert.match(conflict.reason, /already taken/i);
  const released = await emit(host, "team:release", { clientId: "host-id", team: "CSK" });
  assert.equal(released.ok, true);
  assert.equal(released.state.teams.CSK, null);
});

test("only a claimed team owner can toggle ready and changes broadcast lobby state", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client(); const guest = await f.client();
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  await emit(guest, "room:join", { code: "ABCD", nickname: "Guest", clientId: "guest-id" });
  await emit(host, "team:claim", { clientId: "host-id", team: "CSK" });

  const broadcast = new Promise(resolve => {
    const onState = state => {
      if (!state.teams.CSK?.ready) return;
      guest.off("room:state", onState);
      resolve(state);
    };
    guest.on("room:state", onState);
  });
  const set = await emit(host, "ready", { ready: true });
  assert.equal(set.ok, true);
  assert.equal(set.state.teams.CSK.ready, true);
  assert.equal((await broadcast).teams.CSK.ready, true);

  const spectator = await emit(guest, "ready", { ready: true });
  assert.equal(spectator.ok, false);
  assert.equal(spectator.reason, "Claim a team first.");
  assert.equal((await emit(host, "ready", { ready: "yes" })).ok, false);
});

test("readiness defaults and resets when a team is claimed, changed, released, or reclaimed", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client(); const guest = await f.client();
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  await emit(guest, "room:join", { code: "ABCD", nickname: "Guest", clientId: "guest-id" });

  const claimed = await emit(host, "team:claim", { clientId: "host-id", team: "CSK" });
  assert.equal(claimed.state.teams.CSK.ready, false);
  await emit(host, "ready", { ready: true });
  const changed = await emit(host, "team:claim", { clientId: "host-id", team: "MI" });
  assert.equal(changed.ok, true);
  assert.equal(changed.state.teams.CSK, null);
  assert.equal(changed.state.teams.MI.ready, false);

  await emit(host, "ready", { ready: true });
  const released = await emit(host, "team:release", { clientId: "host-id", team: "MI" });
  assert.equal(released.state.teams.MI, null);
  const reclaimed = await emit(guest, "team:claim", { clientId: "guest-id", team: "MI" });
  assert.equal(reclaimed.state.teams.MI.ready, false);
});

test("resumes a disconnected client with its nickname and team", async t => {
  const f = await fixture(); t.after(() => f.close());
  const oldSocket = await f.client();
  await emit(oldSocket, "room:create", { nickname: "Returning", clientId: "return-id" });
  await emit(oldSocket, "team:claim", { clientId: "return-id", team: "MI" });
  await emit(oldSocket, "ready", { ready: true });
  oldSocket.disconnect();
  const reconnected = await f.client();
  const resumed = await emit(reconnected, "room:resume", { clientId: "return-id" });
  assert.equal(resumed.ok, true);
  assert.equal(resumed.nickname, "Returning");
  assert.equal(resumed.team, "MI");
  assert.equal(resumed.state.teams.MI.nickname, "Returning");
  assert.equal(resumed.state.teams.MI.ready, true);
});

test("rejects auction start from a non-host", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client(); const guest = await f.client();
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  await emit(host, "team:claim", { clientId: "host-id", team: "CSK" });
  await emit(guest, "room:join", { code: "ABCD", nickname: "Guest", clientId: "guest-id" });
  const result = await emit(guest, "auction:start", { clientId: "guest-id" });
  assert.equal(result.ok, false);
  assert.match(result.reason, /only the host/i);
});

test("rejects starting with no claimed teams", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  const result = await emit(host, "auction:start", { clientId: "host-id" });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "At least one team must be claimed.");
});

test("requires every claimed team to be ready before the host can start", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client(); const guest = await f.client();
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  await emit(guest, "room:join", { code: "ABCD", nickname: "Guest", clientId: "guest-id" });
  await emit(host, "team:claim", { clientId: "host-id", team: "CSK" });
  await emit(guest, "team:claim", { clientId: "guest-id", team: "MI" });
  await emit(host, "ready", { ready: true });

  const waiting = await emit(host, "auction:start", { clientId: "host-id" });
  assert.equal(waiting.ok, false);
  assert.equal(waiting.reason, "Everyone must be ready first.");

  await emit(guest, "ready", { ready: true });
  const started = await emit(host, "auction:start", { clientId: "host-id" });
  assert.equal(started.ok, true, started.reason);
  assert.equal(started.state.phase, "auction");
  const tooLate = await emit(host, "ready", { ready: false });
  assert.equal(tooLate.ok, false);
  assert.equal(tooLate.reason, "The auction has already started.");
});

test("rejects an unknown room code", async t => {
  const f = await fixture(); t.after(() => f.close());
  const guest = await f.client();
  const result = await emit(guest, "room:join", { code: "ZZZZ", nickname: "Guest", clientId: "guest-id" });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "Room not found.");
});

test("validates nicknames, room-code format, and team codes", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  const invalidNickname = await emit(host, "room:create", { nickname: "A nickname that is too long", clientId: "host-id" });
  assert.equal(invalidNickname.ok, false);
  assert.match(invalidNickname.reason, /16 characters/i);
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  const invalidCode = await emit(host, "room:join", { code: "O0I1", nickname: "Guest", clientId: "guest-id" });
  assert.equal(invalidCode.ok, false);
  assert.match(invalidCode.reason, /code is invalid/i);
  const invalidTeam = await emit(host, "team:claim", { clientId: "host-id", team: "XYZ" });
  assert.equal(invalidTeam.ok, false);
  assert.match(invalidTeam.reason, /valid team/i);
});
