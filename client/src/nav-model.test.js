import test from "node:test";
import assert from "node:assert/strict";
import { homeAction, homeLabel, leaveMessage } from "./nav-model.js";

test("the home label becomes New game once the auction is over", () => {
  assert.equal(homeLabel("end"), "New game");
  for (const phase of ["lobby", "auction", null]) assert.equal(homeLabel(phase), "Home");
});

test("home does nothing outside a room, asks first in a live room and leaves straight away after the auction", () => {
  assert.equal(homeAction({ inRoom: false, phase: null }), "none");
  assert.equal(homeAction({ inRoom: false, phase: "end" }), "none");
  assert.equal(homeAction({ inRoom: true, phase: "lobby" }), "confirm");
  assert.equal(homeAction({ inRoom: true, phase: "auction" }), "confirm");
  assert.equal(homeAction({ inRoom: true, phase: "end" }), "leave");
});

test("leave messages match what the server really does", () => {
  assert.match(leaveMessage(true, "lobby"), /someone else becomes the host/i);
  assert.match(leaveMessage(false, "lobby"), /team will be released/i);
  assert.match(leaveMessage(false, "auction"), /reserved.*rejoin with the same code/i);
  assert.match(leaveMessage(true, "auction"), /reserved.*rejoin with the same code/i);
});
