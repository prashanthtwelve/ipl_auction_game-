import { players as sourcePlayers } from "./rules/index.js";
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { io as createClient } from "socket.io-client";
import { attachRoomHandlers } from "./rooms.js";
import { readTestSettings } from "./test-settings.js";

function player(name, role = "BAT", basePriceCr = 1, nationality = "IN") {
  return { name, role, nationality, team2026: null, rating: 75, basePriceCr, stats: { runs: 0 } };
}

async function fixture({ players = [player("P0")], timers = { LOT_SECONDS: 1, BID_SECONDS: 100, HOLD_SECONDS: 1, TICK_MS: 10 }, shuffle, onTimerError, poolSize, now } = {}) {
  const http = createServer();
  const io = new Server(http);
  const roomsApi = attachRoomHandlers(io, { codeFactory: () => "ABCD", auctionOptions: { players, timers, shuffle, onTimerError, poolSize, now } });
  await new Promise(resolve => http.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${http.address().port}`;
  const clients = [];
  return {
    roomsApi,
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

const emit = (socket, event, payload) => new Promise(resolve => socket.emit(event, payload, resolve));
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function waitForState(socket, predicate, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off("auction:state", onState);
      reject(new Error("Timed out waiting for auction state"));
    }, timeoutMs);
    function onState(state) {
      if (!predicate(state)) return;
      clearTimeout(timeout);
      socket.off("auction:state", onState);
      resolve(state);
    }
    socket.on("auction:state", onState);
  });
}

async function createAndStart(f, { guest = true } = {}) {
  const host = await f.client();
  await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  await emit(host, "team:claim", { clientId: "host-id", team: "CSK" });
  let other = null;
  if (guest) {
    other = await f.client();
    await emit(other, "room:join", { code: "ABCD", nickname: "Guest", clientId: "guest-id" });
    await emit(other, "team:claim", { clientId: "guest-id", team: "MI" });
    await emit(other, "ready", { ready: true });
  }
  await emit(host, "ready", { ready: true });
  const started = await emit(host, "auction:start", { clientId: "host-id" });
  assert.equal(started.ok, true, started.reason);
  return { host, other, started: started.state };
}

function assertStateShape(state) {
  assert.deepEqual(Object.keys(state), ["phase", "paused", "pauseUsed", "lot", "bid", "nextBid", "leadTeam", "secondsLeft", "lotSeconds", "sold", "holdLeft", "bidLog", "rem", "teams", "sales", "results"]);
  assert.deepEqual(Object.keys(state.lot), ["index", "total", "player"]);
  assert.deepEqual(Object.keys(state.lot.player), ["id", "name", "role", "nationality", "team2026", "rating", "basePriceCr", "stats"]);
  for (const team of Object.values(state.teams)) assert.deepEqual(Object.keys(team), ["owner", "purse", "count", "overseas", "mix", "squadNames"]);
}

test("TEST_POOL limits the auction to the first N players in shuffled order", async t => {
  const players = [player("Pool 0"), player("Pool 1"), player("Pool 2"), player("Pool 3")];
  const f = await fixture({
    players,
    poolSize: readTestSettings({ TEST_POOL: "2" }, players.length).poolSize,
    shuffle: items => [items[2], items[0], items[3], items[1]]
  });
  t.after(() => f.close());
  const { started } = await createAndStart(f, { guest: false });
  assert.equal(started.lot.total, 2);
  assert.equal(started.lot.player.name, "Pool 2");
});

test("an invalid TEST_POOL is ignored and leaves the full pool intact", async t => {
  const players = [player("Pool 0"), player("Pool 1"), player("Pool 2")];
  const settings = readTestSettings({ TEST_POOL: "4" }, players.length);
  const f = await fixture({ players, poolSize: settings.poolSize });
  t.after(() => f.close());
  const { started } = await createAndStart(f, { guest: false });
  assert.equal(settings.poolSize, null);
  assert.equal(started.lot.total, players.length);
});

test("FAST uses the shortened lot, bid, and hold timers", async t => {
  const settings = readTestSettings({ FAST: "1" }, sourcePlayers.length);
  const f = await fixture({ players: [player("Fast lot")], timers: { ...settings.timers, TICK_MS: 10 } });
  t.after(() => f.close());
  const { host, started } = await createAndStart(f, { guest: false });
  assert.equal(started.secondsLeft, 4);
  assert.equal(started.lotSeconds, 4);
  const bidState = waitForState(host, state => state.bidLog.length === 1);
  host.emit("bid");
  assert.equal((await bidState).secondsLeft, 3);
  const soldState = await waitForState(host, state => state.sold?.team === "CSK");
  assert.equal(soldState.holdLeft, 2);
});

test("default auction timers remain 15, 12, and 4 seconds", async t => {
  const f = await fixture({ players: [player("Default timer")], timers: { TICK_MS: 10 } });
  t.after(() => f.close());
  const { host, started } = await createAndStart(f, { guest: false });
  assert.equal(started.secondsLeft, 15);
  assert.equal(started.lotSeconds, 15);
  const bidState = waitForState(host, state => state.bidLog.length === 1);
  host.emit("bid");
  assert.equal((await bidState).secondsLeft, 12);
  const soldState = await waitForState(host, state => state.sold?.team === "CSK");
  assert.equal(soldState.holdLeft, 4);
});

test("opens the base price, increments at 5 and 10 Cr, and resets bid clock", async t => {
  let shuffleCalls = 0;
  const f = await fixture({
    players: [player("Below five", "BAT", 4.75), player("At ten", "AR", 9.5), player("Last", "BOWL", 1)],
    timers: { LOT_SECONDS: 1, BID_SECONDS: 6, HOLD_SECONDS: 1, TICK_MS: 10 },
    shuffle: items => { shuffleCalls++; return items; }
  });
  t.after(() => f.close());
  const { host, other, started } = await createAndStart(f);
  assert.equal(shuffleCalls, 1);
  assert.equal(started.phase, "auction");
  assert.equal(started.lot.index, 0);
  assert.equal(started.bid, 4.75);
  assert.equal(started.nextBid, 4.75);
  assert.equal(started.leadTeam, null);
  assert.equal(started.secondsLeft, 1);
  assert.equal(started.lot.total, 3);
  assertStateShape(started);

  let next = waitForState(host, state => state.bidLog.length === 1);
  host.emit("bid");
  let state = await next;
  assert.equal(state.bid, 4.75);
  assert.equal(state.nextBid, 5);
  assert.equal(state.leadTeam, "CSK");
  assert.equal(state.secondsLeft, 6);
  next = waitForState(other, state => state.bidLog.length === 2);
  other.emit("bid");
  state = await next;
  assert.equal(state.bid, 5);
  assert.equal(state.nextBid, 5.5);
  next = waitForState(host, state => state.bidLog.length === 3);
  host.emit("bid");
  state = await next;
  assert.equal(state.bid, 5.5);
  assert.equal(state.nextBid, 6);

  const secondLot = waitForState(host, state => state.lot.index === 1);
  state = await secondLot;
  assert.equal(state.bid, 9.5);
  assert.equal(state.nextBid, 9.5);
  next = waitForState(host, state => state.bidLog.length === 1);
  host.emit("bid");
  state = await next;
  assert.equal(state.bid, 9.5);
  next = waitForState(other, state => state.bidLog.length === 2);
  other.emit("bid");
  state = await next;
  assert.equal(state.bid, 10);
  assert.equal(state.nextBid, 11);
  next = waitForState(host, state => state.bidLog.length === 3);
  host.emit("bid");
  state = await next;
  assert.equal(state.bid, 11);
  assert.equal(state.nextBid, 12);
});

test("denies every invalid bid only to its sender", async t => {
  let time = 1_000;
  const f = await fixture({ players: [player("Candidate", "BAT", 1, "IN")], timers: { LOT_SECONDS: 1000, BID_SECONDS: 100, HOLD_SECONDS: 4, TICK_MS: 10 }, now: () => time });
  t.after(() => f.close());
  const { host, other } = await createAndStart(f);
  const spectator = await f.client();
  await emit(spectator, "room:join", { code: "ABCD", nickname: "Watcher", clientId: "watcher-id" });
  const room = f.roomsApi.rooms.get("ABCD");
  assert.equal(room.phase, "auction");
  assert.equal(room.members.get("watcher-id").socketId, spectator.id);
  const runtime = room.auctionRuntime;

  async function rejectedOnly(sender, expected, mutate = () => {}) {
    mutate();
    let otherDenied = 0;
    const count = () => { otherDenied++; };
    for (const socket of [host, other, spectator]) if (socket !== sender) socket.on("bid:denied", count);
    const denied = new Promise(resolve => sender.once("bid:denied", resolve));
    time += 1_000;
    sender.emit("bid");
    const response = await denied;
    await wait(25);
    for (const socket of [host, other, spectator]) socket.off("bid:denied", count);
    assert.deepEqual(Object.keys(response), ["reason"]);
    assert.match(response.reason, expected);
    assert.equal(otherDenied, 0);
  }

  await rejectedOnly(spectator, /spectators cannot bid/i);

  let accepted = waitForState(host, state => state.leadTeam === "CSK");
  host.emit("bid");
  await accepted;
  await rejectedOnly(host, /already leading/i);
  accepted = waitForState(other, state => state.leadTeam === "MI");
  other.emit("bid");
  await accepted;

  await rejectedOnly(host, /enough purse/i, () => { runtime.teams.get("CSK").purse = 0; });
  await rejectedOnly(host, /squad is full/i, () => {
    runtime.teams.get("CSK").purse = 120;
    runtime.teams.get("CSK").squad = Array.from({ length: 11 }, () => player("Filled", "BOWL"));
  });
  await rejectedOnly(host, /overseas player limit/i, () => {
    runtime.teams.get("CSK").squad = Array.from({ length: 4 }, () => player("OS", "BOWL", 1, "OS"));
    runtime.order[runtime.index] = { ...runtime.order[runtime.index], nationality: "OS" };
  });
  await rejectedOnly(host, /role limit/i, () => {
    runtime.teams.get("CSK").squad = Array.from({ length: 5 }, () => player("BAT", "BAT"));
    runtime.order[runtime.index] = { ...runtime.order[runtime.index], nationality: "IN", role: "BAT" };
  });
  await rejectedOnly(host, /remaining squad slots/i, () => {
    runtime.teams.get("CSK").squad = [
      ...Array.from({ length: 5 }, () => player("BAT", "BAT")),
      ...Array.from({ length: 2 }, () => player("WK", "WK")),
      ...Array.from({ length: 2 }, () => player("AR", "AR"))
    ];
    runtime.teams.get("CSK").purse = runtime.bid + 0.29;
    runtime.order[runtime.index] = { ...runtime.order[runtime.index], role: "BOWL", nationality: "IN" };
  });
});

test("spectators and teamless clients are denied a bid", async t => {
  const f = await fixture({ players: [player("Candidate")], timers: { LOT_SECONDS: 1000, BID_SECONDS: 6, HOLD_SECONDS: 4, TICK_MS: 10 } });
  t.after(() => f.close());
  const { host } = await createAndStart(f, { guest: false });
  const spectator = await f.client();
  await emit(spectator, "room:join", { code: "ABCD", nickname: "Spectator", clientId: "spectator-id" });
  const denied = new Promise(resolve => spectator.once("bid:denied", resolve));
  spectator.emit("bid");
  assert.match((await denied).reason, /spectators cannot bid/i);
  assert.equal(host.connected, true);
});

test("limits a client to five bid attempts per second", async t => {
  const f = await fixture({
    players: [player("Candidate")],
    timers: { LOT_SECONDS: 1000, BID_SECONDS: 100, HOLD_SECONDS: 4, TICK_MS: 1000 },
    now: () => 50_000
  });
  t.after(() => f.close());
  const { host } = await createAndStart(f, { guest: false });
  const denied = [];
  host.on("bid:denied", message => denied.push(message));
  host.emit("bid");
  for (let index = 0; index < 5; index++) host.emit("bid");
  await wait(40);
  assert.equal(denied.length, 5);
  assert.equal(denied.at(-1).reason, "Too many bids. Try again soon.");
});

test("rejects bid payloads because bid accepts no payload", async t => {
  const f = await fixture({ players: [player("Candidate")], timers: { LOT_SECONDS: 1000, BID_SECONDS: 100, HOLD_SECONDS: 4, TICK_MS: 1000 } });
  t.after(() => f.close());
  const { host } = await createAndStart(f, { guest: false });
  const denied = new Promise(resolve => host.once("bid:denied", resolve));
  host.emit("bid", { amount: 100 });
  assert.deepEqual(await denied, { reason: "Invalid bid." });
});

test("sells to the leader, deducts purse, updates squad and exposes results", async t => {
  const f = await fixture({ players: [player("Bought", "BAT", 1)], timers: { LOT_SECONDS: 1, BID_SECONDS: 1, HOLD_SECONDS: 1, TICK_MS: 10 } });
  t.after(() => f.close());
  const { host } = await createAndStart(f, { guest: false });
  host.emit("bid");
  const sold = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Timed out waiting for sale")), 2000);
    function onState(state) {
      if (state.sold?.team !== "CSK") return;
      clearTimeout(timeout); host.off("auction:state", onState); resolve(state);
    }
    host.on("auction:state", onState);
  });
  assert.equal(sold.teams.CSK.purse, 119);
  assert.equal(sold.teams.CSK.count, 1);
  assert.deepEqual(sold.teams.CSK.squadNames, ["Bought"]);
  assertStateShape(sold);
  const ended = await waitForState(host, state => state.phase === "end");
  assert.deepEqual(Object.keys(ended.results), ["ranking", "awards"]);
  assert.deepEqual(Object.keys(ended.results.ranking[0]), ["team", "owner", "balance", "quality", "budget", "total", "mix", "squadNames"]);
  assert.deepEqual(Object.keys(ended.results.awards), ["bestBargain", "biggestOverspend", "topStarBuy"]);
  assert.deepEqual(Object.keys(ended.sales[0]), ["playerId", "team", "price"]);
  assert.equal(ended.results.ranking[0].team, "CSK");
  assert.equal(ended.sales.length, 1);
});

test("unsold lot advances and the player pool ending ends the auction", async t => {
  const f = await fixture({ players: [player("No sale")], timers: { LOT_SECONDS: 1, BID_SECONDS: 1, HOLD_SECONDS: 1, TICK_MS: 10 } });
  t.after(() => f.close());
  const { host } = await createAndStart(f, { guest: false });
  const unsold = await waitForState(host, state => state.sold?.team === null);
  assert.equal(unsold.sold.price, null);
  assert.deepEqual(unsold.sales, []);
  const ended = await waitForState(host, state => state.phase === "end");
  assert.equal(ended.results.ranking.length, 1);
});

test("reconnecting during an auction receives its current state", async t => {
  const f = await fixture({ players: [player("Current")], timers: { LOT_SECONDS: 1000, BID_SECONDS: 6, HOLD_SECONDS: 4, TICK_MS: 10 } });
  t.after(() => f.close());
  const { host, other, started } = await createAndStart(f);
  host.disconnect();
  const tickingState = await waitForState(other, state => state.secondsLeft < started.secondsLeft);
  assert.equal(tickingState.phase, "auction");
  assert.equal(tickingState.leadTeam, null);
  const resumed = await f.client();
  const auctionState = new Promise(resolve => resumed.once("auction:state", resolve));
  const ack = await emit(resumed, "room:resume", { clientId: "host-id" });
  assert.equal(ack.ok, true);
  assert.equal(ack.team, "CSK");
  assert.equal(ack.state.hostId, "host-id");
  const current = await auctionState;
  assert.equal(current.phase, "auction");
  assert.equal(current.lot.player.name, "Current");
  assertStateShape(current);
});

test("deleting an active room stops its tick timer", async t => {
  const f = await fixture({ players: [player("Current")], timers: { LOT_SECONDS: 1000, BID_SECONDS: 6, HOLD_SECONDS: 4, TICK_MS: 10 } });
  t.after(() => f.close());
  await createAndStart(f, { guest: false });
  const room = f.roomsApi.rooms.get("ABCD");
  const runtime = room.auctionRuntime;
  assert.ok(runtime.timer);
  assert.equal(f.roomsApi.deleteRoom("ABCD"), true);
  assert.equal(runtime.timer, null);
  assert.equal(f.roomsApi.rooms.has("ABCD"), false);
});

test("ends early when the only claimed team fills its 11-player squad", async t => {
  const roles = ["WK", "BAT", "BAT", "BAT", "BAT", "AR", "AR", "BOWL", "BOWL", "BOWL", "BOWL", "BAT"];
  const players = roles.map((role, index) => player(`Pool ${index}`, role, 0.3));
  let time = 0;
  const f = await fixture({ players, timers: { LOT_SECONDS: 1, BID_SECONDS: 1, HOLD_SECONDS: 1, TICK_MS: 5 }, now: () => { time += 1_001; return time; } });
  t.after(() => f.close());
  const { host } = await createAndStart(f, { guest: false });
  let state;
  for (let index = 0; index < 11; index++) {
    const target = index;
    const soldState = waitForState(host, current => current.sold?.team === "CSK" && current.lot.index === target);
    host.emit("bid");
    state = await soldState;
    if (index < 10) await waitForState(host, current => current.lot.index === target + 1);
    else if (state.phase !== "end") state = await waitForState(host, current => current.phase === "end");
  }
  assert.equal(state.phase, "end");
  assert.equal(state.teams.CSK.count, 11);
  assert.equal(state.sales.length, 11);
  assert.equal(state.lot.total, 12);
  assert.equal(state.results.ranking[0].squadNames.length, 11);
});

test("catches auction timer errors without taking down the server", async t => {
  let onError;
  const f = await fixture({
    players: [player("Timer failure")],
    timers: { LOT_SECONDS: 100, BID_SECONDS: 1, HOLD_SECONDS: 1, TICK_MS: 10 },
    onTimerError: error => { onError?.(error); }
  });
  t.after(() => f.close());
  const { host } = await createAndStart(f, { guest: false });
  const errorObserved = new Promise(resolve => { onError = resolve; });
  const runtime = f.roomsApi.rooms.get("ABCD").auctionRuntime;
  runtime.leadTeam = "CSK";
  runtime.teams.delete("CSK");
  const error = await errorObserved;
  assert.ok(error instanceof Error);
  assert.equal(host.connected, true);
});

const manyPlayers = count => Array.from({ length: count }, (_, i) => player("Pool " + i));

async function lobbyWithHost(f) {
  const host = await f.client();
  const created = await emit(host, "room:create", { nickname: "Host", clientId: "host-id" });
  await emit(host, "team:claim", { clientId: "host-id", team: "CSK" });
  await emit(host, "ready", { ready: true });
  return { host, created };
}

test("the lobby state starts with lots 0 and reports the pool size", async t => {
  const f = await fixture({ players: manyPlayers(50) });
  t.after(() => f.close());
  const { created } = await lobbyWithHost(f);
  assert.equal(created.state.lots, 0);
  assert.equal(created.state.poolSize, 50);
});

test("the host can choose 40 lots and the auction uses exactly 40", async t => {
  const f = await fixture({ players: manyPlayers(50) });
  t.after(() => f.close());
  const { host } = await lobbyWithHost(f);
  const set = await emit(host, "lots", { n: 40 });
  assert.equal(set.ok, true);
  assert.equal(set.state.lots, 40);
  const started = await emit(host, "auction:start", { clientId: "host-id" });
  assert.equal(started.ok, true, started.reason);
  assert.equal(started.state.lot.total, 40);
  assert.equal(started.state.rem.length, 39);
});

test("choosing 80 lots with a smaller pool uses the whole pool", async t => {
  const f = await fixture({ players: manyPlayers(50) });
  t.after(() => f.close());
  const { host } = await lobbyWithHost(f);
  assert.equal((await emit(host, "lots", { n: 80 })).ok, true);
  const started = await emit(host, "auction:start", { clientId: "host-id" });
  assert.equal(started.state.lot.total, 50);
});

test("lots 0 means all players", async t => {
  const f = await fixture({ players: manyPlayers(50) });
  t.after(() => f.close());
  const { host } = await lobbyWithHost(f);
  await emit(host, "lots", { n: 40 });
  assert.equal((await emit(host, "lots", { n: 0 })).state.lots, 0);
  const started = await emit(host, "auction:start", { clientId: "host-id" });
  assert.equal(started.state.lot.total, 50);
});

test("lots is rejected for a non-host, for invalid values and after the auction starts", async t => {
  const f = await fixture({ players: manyPlayers(50) });
  t.after(() => f.close());
  const { host } = await lobbyWithHost(f);
  const guest = await f.client();
  await emit(guest, "room:join", { code: "ABCD", nickname: "Guest", clientId: "guest-id" });
  const notHost = await emit(guest, "lots", { n: 40 });
  assert.equal(notHost.ok, false);
  assert.match(notHost.reason, /host/i);
  for (const bad of [41, -1, "40", null, 1e9, {}]) {
    const result = await emit(host, "lots", { n: bad });
    assert.equal(result.ok, false);
  }
  assert.equal((await emit(host, "lots", "40")).ok, false);
  await emit(host, "auction:start", { clientId: "host-id" });
  const late = await emit(host, "lots", { n: 40 });
  assert.equal(late.ok, false);
});

test("TEST_POOL still wins over the host's lot choice", async t => {
  const f = await fixture({ players: manyPlayers(50), poolSize: 7 });
  t.after(() => f.close());
  const { host } = await lobbyWithHost(f);
  await emit(host, "lots", { n: 40 });
  const started = await emit(host, "auction:start", { clientId: "host-id" });
  assert.equal(started.state.lot.total, 7);
});

test("rem lists the players still to come in ascending id order, not auction order", async t => {
  const f = await fixture({ players: manyPlayers(10), shuffle: items => [...items].reverse() });
  t.after(() => f.close());
  const { host } = await lobbyWithHost(f);
  const started = await emit(host, "auction:start", { clientId: "host-id" });
  const current = started.state.lot.player.id;
  assert.equal(current, 9);
  assert.deepEqual(started.state.rem, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(started.state.rem.includes(current), false);
});

test("team state reports overseas count and role mix after a sale", async t => {
  const f = await fixture({ players: [player("Star", "WK", 1, "OS"), player("Next")], shuffle: items => items });
  t.after(() => f.close());
  const { host } = await lobbyWithHost(f);
  const started = await emit(host, "auction:start", { clientId: "host-id" });
  assert.deepEqual(started.state.teams.CSK.mix, { WK: 0, BAT: 0, AR: 0, BOWL: 0 });
  assert.equal(started.state.teams.CSK.overseas, 0);
  const sold = waitForState(host, state => state.sold?.team === "CSK");
  host.emit("bid");
  const state = await sold;
  assert.equal(state.teams.CSK.overseas, 1);
  assert.deepEqual(state.teams.CSK.mix, { WK: 1, BAT: 0, AR: 0, BOWL: 0 });
  assert.equal(state.sales.length, 1);
});


test("pause freezes clock and bids, only its owner resumes, and each team pauses once", async t => {
  const f = await fixture({ timers: { LOT_SECONDS: 100, BID_SECONDS: 100, HOLD_SECONDS: 1, TICK_MS: 20 } });
  t.after(() => f.close());
  const { host, other } = await createAndStart(f);
  assert.equal((await emit(host, "auction:pause", {})).ok, true);
  const runtime = f.roomsApi.rooms.get("ABCD").auctionRuntime;
  const frozen = runtime.secondsLeft;
  const denied = new Promise(resolve => other.once("bid:denied", resolve));
  other.emit("bid");
  assert.equal((await denied).reason, "The clock is paused.");
  assert.equal((await emit(other, "auction:pause", {})).ok, false);
  await wait(45);
  assert.equal(runtime.secondsLeft, frozen);
  assert.equal((await emit(host, "auction:pause", {})).ok, true);
  assert.equal(runtime.paused, null);
  assert.equal((await emit(host, "auction:pause", {})).ok, false);
  assert.equal((await emit(other, "auction:pause", {})).ok, true);
  await waitForState(host, state => state.paused === null);
  assert.equal((await emit(other, "auction:pause", {})).ok, false);
});

test("only host removes during auction; removing leader resets lot and excludes team", async t => {
  const f = await fixture({ timers: { LOT_SECONDS: 100, BID_SECONDS: 100, HOLD_SECONDS: 1, TICK_MS: 20 } });
  t.after(() => f.close());
  const { host, other } = await createAndStart(f);
  assert.equal((await emit(other, "room:remove", { clientId: "host-id" })).ok, false);
  const bid = waitForState(host, state => state.leadTeam === "MI");
  other.emit("bid"); await bid;
  const notice = new Promise(resolve => other.once("room:ended", resolve));
  assert.equal((await emit(host, "room:remove", { clientId: "guest-id" })).ok, true);
  assert.equal((await notice).reason, "The host removed you from the game.");
  const room = f.roomsApi.rooms.get("ABCD");
  assert.equal(room.teams.has("MI"), false);
  assert.equal(room.auctionRuntime.teams.has("MI"), false);
  assert.equal(room.auctionRuntime.leadTeam, null);
  assert.equal(room.auctionRuntime.bid, 1);
  assert.ok(room.auctionRuntime.secondsLeft >= 99);
  assert.equal((await emit(other, "room:resume", { clientId: "guest-id" })).ok, false);
});
