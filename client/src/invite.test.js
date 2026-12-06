import test from "node:test";
import assert from "node:assert/strict";
import { buildInviteLink, parseRoomParam } from "./invite.js";

test("parses a valid room code", () => {
  assert.equal(parseRoomParam("?room=ABCD"), "ABCD");
});

test("normalizes a lowercase room code", () => {
  assert.equal(parseRoomParam("?room=abcd"), "ABCD");
});

test("rejects room codes that are too short or too long", () => {
  assert.equal(parseRoomParam("?room=ABC"), null);
  assert.equal(parseRoomParam("?room=ABCDE"), null);
});

test("rejects room codes with forbidden characters", () => {
  for (const code of ["ABCO", "ABC0", "ABCI", "ABC1", "ſBCD", "ßABC"]) {
    assert.equal(parseRoomParam("?room=" + code), null);
  }
});

test("returns null when the room parameter is missing", () => {
  assert.equal(parseRoomParam("?other=ABCD"), null);
  assert.equal(parseRoomParam(""), null);
});

test("builds an invite link from the origin and room code", () => {
  assert.equal(buildInviteLink("http://192.168.1.10:5173", "ABCD"), "http://192.168.1.10:5173/?room=ABCD");
});
