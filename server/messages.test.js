import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { io as createClient } from "socket.io-client";
import { attachRoomHandlers } from "./rooms.js";

async function fixture({ now } = {}) {
  const httpServer = createServer();
  const io = new Server(httpServer);
  const roomsApi = attachRoomHandlers(io, { codeFactory: () => "ABCD", now });
  await new Promise(resolve => httpServer.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${httpServer.address().port}`;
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

function ack(socket, event, payload) {
  return new Promise(resolve => socket.emit(event, payload, resolve));
}

function waitFor(socket, event, trigger) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off(event, receive);
      reject(new Error("Timed out waiting for " + event));
    }, 1500);
    function receive(payload) {
      clearTimeout(timeout);
      resolve(payload);
    }
    socket.once(event, receive);
    trigger();
  });
}

function watch(socket, event) {
  const messages = [];
  const receive = payload => messages.push(payload);
  socket.on(event, receive);
  return { messages, stop: () => socket.off(event, receive) };
}

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function createRoom(socket, clientId = "host-id", nickname = "Host") {
  const result = await ack(socket, "room:create", { clientId, nickname });
  assert.equal(result.ok, true);
  return result;
}

test("chat trims text and uses the room member nickname", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  await createRoom(host);
  const message = await waitFor(host, "chat:message", () => host.emit("chat", { text: "  Hello room!  " }));
  assert.deepEqual(message, { name: "Host", text: "Hello room!", team: null });
});

test("empty, non-string, null, and malformed chat payloads are ignored", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  await createRoom(host);
  const received = watch(host, "chat:message");
  host.emit("chat", { text: "   " });
  host.emit("chat", { text: 17 });
  host.emit("chat", null);
  host.emit("chat", {});
  await pause(30);
  received.stop();
  assert.deepEqual(received.messages, []);
});

test("chat is cut to 120 characters after trimming", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  await createRoom(host);
  const message = await waitFor(host, "chat:message", () => host.emit("chat", { text: "  " + "x".repeat(200) + "  " }));
  assert.equal(message.text.length, 120);
  assert.equal(message.text, "x".repeat(120));
});

test("silently ignores a fourth chat message within five seconds", async t => {
  const f = await fixture({ now: () => 10_000 }); t.after(() => f.close());
  const host = await f.client();
  await createRoom(host);
  const received = watch(host, "chat:message");
  host.emit("chat", { text: "one" });
  host.emit("chat", { text: "two" });
  host.emit("chat", { text: "three" });
  host.emit("chat", { text: "four" });
  await pause(35);
  received.stop();
  assert.deepEqual(received.messages.map(message => message.text), ["one", "two", "three"]);
});

test("chat names include the team and are capped at 24 characters", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  await createRoom(host, "host-id", "1234567890123456");
  await ack(host, "team:claim", { clientId: "host-id", team: "PBKS" });
  const teamName = await waitFor(host, "chat:message", () => host.emit("chat", { text: "team" }));
  assert.equal(teamName.name, "1234567890123456 (PBKS)");

  f.roomsApi.rooms.get("ABCD").members.get("host-id").nickname = "N".repeat(40);
  const truncated = await waitFor(host, "chat:message", () => host.emit("chat", { text: "truncate" }));
  assert.equal(truncated.name, "N".repeat(24));
  assert.equal(truncated.name.length, 24);
});

test("spectators can chat", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  const spectator = await f.client();
  await createRoom(host);
  await ack(spectator, "room:join", { code: "ABCD", clientId: "spectator-id", nickname: "Watcher" });
  const message = await waitFor(host, "chat:message", () => spectator.emit("chat", { text: "hello" }));
  assert.deepEqual(message, { name: "Watcher", text: "hello", team: null });
});

test("chat and reactions from a client outside a room are ignored", async t => {
  const f = await fixture(); t.after(() => f.close());
  const host = await f.client();
  const outsider = await f.client();
  await createRoom(host);
  const hostChat = watch(host, "chat:message");
  const hostReaction = watch(host, "react:fx");
  const outsiderChat = watch(outsider, "chat:message");
  const outsiderReaction = watch(outsider, "react:fx");
  outsider.emit("chat", { text: "not in a room" });
  outsider.emit("react", { emoji: "🔥" });
  await pause(30);
  hostChat.stop(); hostReaction.stop(); outsiderChat.stop(); outsiderReaction.stop();
  assert.deepEqual(hostChat.messages, []);
  assert.deepEqual(hostReaction.messages, []);
  assert.deepEqual(outsiderChat.messages, []);
  assert.deepEqual(outsiderReaction.messages, []);
});

test("accepts only the four exact reaction emoji", async t => {
  let time = 1000;
  const f = await fixture({ now: () => time }); t.after(() => f.close());
  const host = await f.client();
  const watcher = await f.client();
  await createRoom(host);
  await ack(watcher, "room:join", { code: "ABCD", clientId: "watcher-id", nickname: "Watcher" });

  for (const emoji of ["🔥", "👏", "😱", "😂"]) {
    time += 300;
    const reaction = await waitFor(watcher, "react:fx", () => host.emit("react", { emoji }));
    assert.deepEqual(reaction, { emoji, nickname: "Host" });
  }

  const received = watch(watcher, "react:fx");
  for (const emoji of ["🧨", "🔥 ", "❤️", 4, null, {}]) host.emit("react", { emoji });
  host.emit("react", null);
  await pause(30);
  received.stop();
  assert.deepEqual(received.messages, []);
});

test("rate-limits a client's reactions for less than 300 milliseconds", async t => {
  let time = 5000;
  const f = await fixture({ now: () => time }); t.after(() => f.close());
  const host = await f.client();
  const watcher = await f.client();
  await createRoom(host);
  await ack(watcher, "room:join", { code: "ABCD", clientId: "watcher-id", nickname: "Watcher" });

  const first = await waitFor(watcher, "react:fx", () => host.emit("react", { emoji: "🔥" }));
  assert.deepEqual(first, { emoji: "🔥", nickname: "Host" });
  const received = watch(watcher, "react:fx");
  time = 5299;
  host.emit("react", { emoji: "👏" });
  await pause(25);
  assert.equal(received.messages.length, 0);

  time = 5300;
  const atBoundary = await waitFor(watcher, "react:fx", () => host.emit("react", { emoji: "👏" }));
  received.stop();
  assert.deepEqual(atBoundary, { emoji: "👏", nickname: "Host" });
});

test("chat and reactions remain available during auction and end phases", async t => {
  let time = 1000;
  const f = await fixture({ now: () => time }); t.after(() => f.close());
  const host = await f.client();
  await createRoom(host);
  await ack(host, "team:claim", { clientId: "host-id", team: "CSK" });
  await ack(host, "ready", { ready: true });
  await ack(host, "auction:start", { clientId: "host-id" });
  const room = f.roomsApi.rooms.get("ABCD");
  const chat = watch(host, "chat:message");
  const react = watch(host, "react:fx");
  host.emit("chat", { text: "during auction" });
  host.emit("react", { emoji: "🔥" });
  await pause(30);
  assert.equal(chat.messages.length, 1);
  assert.equal(react.messages.length, 1);
  room.phase = "end";
  time += 300;
  host.emit("chat", { text: "during end" });
  host.emit("react", { emoji: "👏" });
  await pause(30);
  chat.stop(); react.stop();
  assert.equal(chat.messages.length, 2);
  assert.equal(react.messages.length, 2);
});
