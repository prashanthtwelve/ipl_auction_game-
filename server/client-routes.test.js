import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { registerClientRoutes } from "./client-routes.js";

test("static fallback serves index.html for client routes but not API or Socket.IO paths", async t => {
  const clientDist = await mkdtemp(path.join(tmpdir(), "auction-client-dist-"));
  await writeFile(path.join(clientDist, "index.html"), "built client index");
  await writeFile(path.join(clientDist, "app.js"), "built client asset");

  const app = express();
  registerClientRoutes(app, clientDist);
  const httpServer = createServer(app);
  await new Promise(resolve => httpServer.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${httpServer.address().port}`;
  t.after(async () => {
    await new Promise(resolve => httpServer.close(resolve));
    await rm(clientDist, { recursive: true, force: true });
  });

  const root = await fetch(baseUrl + "/");
  assert.equal(root.status, 200);
  assert.equal(await root.text(), "built client index");
  const deepLink = await fetch(baseUrl + "/room/ABCD/results");
  assert.equal(deepLink.status, 200);
  assert.equal(await deepLink.text(), "built client index");
  const asset = await fetch(baseUrl + "/app.js");
  assert.equal(await asset.text(), "built client asset");
  assert.equal((await fetch(baseUrl + "/api/missing")).status, 404);
  assert.equal((await fetch(baseUrl + "/socket.io/missing")).status, 404);
});
