import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { io as createClient } from "socket.io-client";
import { attachRoomHandlers } from "./rooms.js";
import { registerHealthRoute } from "./health.js";

test("/health reports the room and connected-client counts", async t => {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, { maxHttpBufferSize: 10 * 1024 });
  const roomsApi = attachRoomHandlers(io, { codeFactory: () => "ABCD" });
  registerHealthRoute(app, io, roomsApi);
  await new Promise(resolve => httpServer.listen(0, "127.0.0.1", resolve));
  const client = createClient(`http://127.0.0.1:${httpServer.address().port}`, { forceNew: true, reconnection: false, auth: { deviceSecret: "test-browser-proof-with-at-least-32-characters" } });
  t.after(async () => {
    roomsApi.stopAuctions();
    client.disconnect();
    await new Promise(resolve => io.close(resolve));
  });
  await new Promise((resolve, reject) => {
    client.once("connect", resolve);
    client.once("connect_error", reject);
  });
  const created = await new Promise(resolve => {
    client.emit("room:create", { nickname: "Host", clientId: "health-client" }, resolve);
  });
  assert.equal(created.ok, true);

  const response = await fetch(`http://127.0.0.1:${httpServer.address().port}/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok", rooms: 1, connectedClients: 1 });
});
