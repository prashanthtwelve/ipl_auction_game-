import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { io as createClient } from "socket.io-client";
import { attachRoomHandlers } from "./rooms.js";

async function fixture(options = {}) {
  const httpServer = createServer();
  const io = new Server(httpServer);
  const roomsApi = attachRoomHandlers(io, { codeFactory: () => "ABCD", ...options });
  await new Promise(resolve => httpServer.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${httpServer.address().port}`;
  const clients = [];
  return {
    roomsApi,
    io,
    async client() {
      const socket = createClient(url, { forceNew: true, reconnection: false, auth: { deviceSecret: "test-browser-proof-with-at-least-32-characters" } });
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

function waitForLobby(socket, predicate, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off("room:state", onState);
      reject(new Error("Timed out waiting for lobby state"));
    }, timeoutMs);
    function onState(state) {
      if (!predicate(state)) return;
      clearTimeout(timer);
      socket.off("room:state", onState);
      resolve(state);
    }
    socket.on("room:state", onState);
  });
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

test("reconnect restores a disconnected host's nickname, team, ready state, and host role", async t => {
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
  assert.equal(resumed.state.hostId, "return-id");
  assert.equal(f.roomsApi.rooms.get("ABCD").hostId, "return-id");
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

test("rejects joining a finished room", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  f.roomsApi.rooms.get("ABCD").phase = "end";
  const guest = await f.client();
  const result = await emit(guest, "room:join", { code: "ABCD", nickname: "Guest", clientId: "guest-id" });
  assert.deepEqual(result, { ok: false, reason: "This room has finished." });
});

test("cleans nicknames and validates room-code and team codes", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  const created = await emit(host, "room:create", { nickname: "  Ab\u0000cd\u007f" + "x".repeat(20) + "  ", clientId: "host-id" });
  assert.equal(created.ok, true);
  assert.equal(created.nickname, "Abcd" + "x".repeat(12));
  const guest = await f.client();
  const invalidCode = await emit(guest, "room:join", { code: "O0I1", nickname: "Guest", clientId: "guest-id" });
  assert.equal(invalidCode.ok, false);
  assert.match(invalidCode.reason, /code is invalid/i);
  const invalidTeam = await emit(host, "team:claim", { clientId: "host-id", team: "XYZ" });
  assert.equal(invalidTeam.ok, false);
  assert.match(invalidTeam.reason, /valid team/i);
});

test("uses Player when nickname is empty after cleaning", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  const created = await emit(host, "room:create", { nickname: " \u0000\u007f ", clientId: "host-id" });
  assert.equal(created.ok, true);
  assert.equal(created.nickname, "Player");
});

test("rejects a 31st connected client with Room is full", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  await emit(host, "room:create", { nickname: "Host", clientId: "client-0" });
  for (let index = 1; index < 30; index++) {
    const guest = await f.client();
    const joined = await emit(guest, "room:join", { code: "ABCD", nickname: "Guest", clientId: "client-" + index });
    assert.equal(joined.ok, true);
  }
  const extra = await f.client();
  const rejected = await emit(extra, "room:join", { code: "ABCD", nickname: "Extra", clientId: "client-30" });
  assert.deepEqual(rejected, { ok: false, reason: "Room is full." });
});

test("rejects room creation after the 200 room memory cap", async t => {
  const f = await fixture(); t.after(() => f.close());
  for (let index = 0; index < 200; index++) {
    const code = "R" + String(index).padStart(3, "0");
    f.roomsApi.rooms.set(code, { code, emptySince: null, members: new Map(), teams: new Map() });
  }
  const host = await f.client();
  const rejected = await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  assert.deepEqual(rejected, { ok: false, reason: "Server is busy. Try again soon." });
});

test("limits room creation to ten successful rooms per IP per minute", async t => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let codeNumber = 0;
  const codeFactory = () => {
    let value = codeNumber++;
    let code = "";
    for (let digit = 0; digit < 4; digit++) {
      code = alphabet[value % alphabet.length] + code;
      value = Math.floor(value / alphabet.length);
    }
    return code;
  };
  const f = await fixture({ codeFactory }); t.after(() => f.close());
  for (let index = 0; index < 10; index++) {
    const client = await f.client();
    const created = await emit(client, "room:create", { nickname: "Host", clientId: "maker-" + index });
    assert.equal(created.ok, true);
  }
  const extra = await f.client();
  const rejected = await emit(extra, "room:create", { nickname: "Host", clientId: "maker-10" });
  assert.deepEqual(rejected, { ok: false, reason: "Room creation limit reached. Try again shortly." });
});

test("ignores wrong payload types and keeps handlers responsive", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  assert.equal((await emit(host, "room:create", null)).ok, false);
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  assert.equal((await emit(host, "team:claim", null)).ok, false);
  assert.equal((await emit(host, "team:release", [])).ok, false);
  assert.equal((await emit(host, "ready", "yes")).ok, false);
  assert.equal((await emit(host, "auction:start", null)).ok, false);
  assert.equal((await emit(host, "room:join", "ABCD")).ok, false);
  assert.equal((await emit(host, "room:resume", null)).ok, false);
});

test("deletes an empty room after ten minutes using one shared cleanup timer and stops its auction timer", async t => {
  let time = 1_000;
  let cleanupCallback;
  let cleanupSetCount = 0;
  const clearedCleanup = [];
  const clearedAuctions = [];
  const f = await fixture({
    now: () => time,
    codeFactory: () => "ABCD",
    setRoomCleanupIntervalFn(callback, interval) {
      cleanupSetCount++;
      assert.equal(interval, 60_000);
      cleanupCallback = callback;
      return "cleanup-timer";
    },
    clearRoomCleanupIntervalFn(timer) { clearedCleanup.push(timer); },
    auctionOptions: {
      players: [{ name: "Only Player", role: "BAT", nationality: "IN", rating: 75, basePriceCr: 1, stats: {} }],
      timers: { LOT_SECONDS: 100, BID_SECONDS: 100, HOLD_SECONDS: 4, TICK_MS: 1000 },
      setIntervalFn: () => "auction-timer",
      clearIntervalFn: timer => clearedAuctions.push(timer)
    }
  });
  t.after(() => f.close());
  const host = await f.client();
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  await emit(host, "team:claim", { clientId: "host-id", team: "CSK" });
  await emit(host, "ready", { ready: true });
  assert.equal((await emit(host, "auction:start", { clientId: "host-id" })).ok, true);
  host.disconnect();
  for (let attempt = 0; attempt < 30 && f.roomsApi.rooms.get("ABCD").emptySince === null; attempt++) await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(f.roomsApi.rooms.get("ABCD").emptySince, time);
  assert.equal(cleanupSetCount, 1);
  time += 10 * 60 * 1000;
  cleanupCallback();
  assert.equal(f.roomsApi.rooms.has("ABCD"), false);
  assert.deepEqual(clearedAuctions, ["auction-timer"]);
  assert.deepEqual(clearedCleanup, []);
  f.roomsApi.stopAuctions();
  assert.deepEqual(clearedCleanup, ["cleanup-timer"]);
});

test("leaving the lobby releases the team, removes the member and lets the player create a new room", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  const guest = await f.client();
  await emit(guest, "room:join", { code: "ABCD", nickname: "Guest", clientId: "guest-id" });
  await emit(guest, "team:claim", { clientId: "guest-id", team: "MI" });
  const stateAfter = waitForLobby(host, state => state.teams.MI === null);
  const left = await emit(guest, "room:leave", {});
  assert.equal(left.ok, true);
  const state = await stateAfter;
  assert.equal(state.teams.MI, null);
  assert.equal(f.roomsApi.rooms.get("ABCD").members.has("guest-id"), false);
  const again = await emit(guest, "room:resume", { clientId: "guest-id" });
  assert.equal(again.ok, false);
});

test("when the host leaves the lobby the game ends for everyone", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  const guest = await f.client();
  await emit(guest, "room:join", { code: "ABCD", nickname: "Guest", clientId: "guest-id" });
  const stateAfter = new Promise(resolve => guest.once("room:ended", resolve));
  await emit(host, "room:leave", {});
  const state = await stateAfter;
  assert.equal(state.reason, "The host left, so the game ended.");
  assert.equal(f.roomsApi.rooms.has("ABCD"), false);
});

test("when the only player leaves the lobby the room is deleted", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  const left = await emit(host, "room:leave", {});
  assert.equal(left.ok, true);
  assert.equal(f.roomsApi.rooms.has("ABCD"), false);
});

test("confirmed exit releases the seat; rejoining does not restore it", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  await emit(host, "team:claim", { clientId: "host-id", team: "CSK" });
  const guest = await f.client();
  await emit(guest, "room:join", { code: "ABCD", nickname: "Guest", clientId: "guest-id" });
  await emit(guest, "team:claim", { clientId: "guest-id", team: "MI" });
  await emit(guest, "ready", { ready: true });
  await emit(host, "ready", { ready: true });
  const started = await emit(host, "auction:start", { clientId: "host-id" });
  assert.equal(started.ok, true);
  assert.equal((await emit(guest, "room:leave", {})).ok, true);
  assert.equal(f.roomsApi.rooms.get("ABCD").members.has("guest-id"), false);
  assert.equal((await emit(guest, "room:resume", { clientId: "guest-id" })).ok, false);
  const back = await emit(guest, "room:join", { code: "ABCD", nickname: "Guest", clientId: "guest-id" });
  assert.equal(back.ok, true);
  assert.equal(back.state.teams.MI, null);
  const resumed = await emit(await f.client(), "room:resume", { clientId: "guest-id" });
  assert.equal(resumed.ok, true);
});

test("room:leave from a client that is not in a room is rejected", async t => {
  const f = await fixture(); t.after(() => f.close());
  const lone = await f.client();
  const result = await emit(lone, "room:leave", {});
  assert.equal(result.ok, false);
});


test("a public client ID cannot be used to steal a seat without its browser proof", async t => {
 const f=await fixture();t.after(()=>f.close());
 const host=await f.client();
 await emit(host,"room:create",{nickname:"Host",clientId:"host-id"});
 await emit(host,"team:claim",{clientId:"host-id",team:"CSK"});
 const attacker=await f.client();
 f.io.of("/").sockets.get(attacker.id).handshake.auth.deviceSecret="different-browser-proof-with-32-characters";
 // Proof is captured on connection; reconnect with a different proof.
 attacker.disconnect();
 attacker.auth={deviceSecret:"different-browser-proof-with-32-characters"};
 await new Promise(resolve=>{attacker.once("connect",resolve);attacker.connect();});
 const resumed=await emit(attacker,"room:resume",{clientId:"host-id"});
 assert.equal(resumed.ok,false);
 const joined=await emit(attacker,"room:join",{code:"ABCD",clientId:"host-id",nickname:"Host"});
 assert.equal(joined.ok,false);
 assert.equal(f.roomsApi.rooms.get("ABCD").members.get("host-id").socketId,host.id);
});
