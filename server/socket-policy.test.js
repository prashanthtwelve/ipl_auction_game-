import test from "node:test";
import assert from "node:assert/strict";
import { isSameOriginRequest, socketOptionsForEnvironment } from "./socket-policy.js";

function request(headers, encrypted = false) {
  return { headers, socket: { encrypted } };
}

test("production Socket.IO accepts only requests whose Origin matches the forwarded page origin", () => {
  const options = socketOptionsForEnvironment("production");
  const allowed = [];
  options.allowRequest(request({ origin: "https://auction.onrender.com", host: "internal:3000", "x-forwarded-host": "auction.onrender.com", "x-forwarded-proto": "https" }), (_error, accept) => allowed.push(accept));
  options.allowRequest(request({ origin: "https://attacker.example", host: "auction.onrender.com", "x-forwarded-proto": "https" }), (_error, accept) => allowed.push(accept));
  options.allowRequest(request({ host: "auction.onrender.com", "x-forwarded-proto": "https" }), (_error, accept) => allowed.push(accept));
  assert.deepEqual(allowed, [true, false, false]);
  assert.equal(options.cors.origin, false);
  assert.equal(options.maxHttpBufferSize, 10 * 1024);
});

test("development Socket.IO keeps permissive CORS without an origin gate", () => {
  const options = socketOptionsForEnvironment("development");
  assert.equal(options.cors.origin, true);
  assert.equal("allowRequest" in options, false);
});

test("same-origin checks use the direct host and reject malformed origins", () => {
  assert.equal(isSameOriginRequest(request({ origin: "http://localhost:3000", host: "localhost:3000" })), true);
  assert.equal(isSameOriginRequest(request({ origin: "not-an-origin", host: "localhost:3000" })), false);
});
