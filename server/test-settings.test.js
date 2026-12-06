import test from "node:test";
import assert from "node:assert/strict";
import { LOT_SECONDS, BID_SECONDS, HOLD_SECONDS } from "./auction.js";
import { readTestSettings } from "./test-settings.js";

test("ignores invalid TEST_POOL values", () => {
  for (const value of ["0", "-1", "1.5", "four", "131"]) {
    assert.equal(readTestSettings({ TEST_POOL: value }, 130).poolSize, null);
  }
});

test("accepts TEST_POOL at both valid bounds", () => {
  assert.equal(readTestSettings({ TEST_POOL: "1" }, 130).poolSize, 1);
  assert.equal(readTestSettings({ TEST_POOL: "130" }, 130).poolSize, 130);
});

test("defaults preserve the existing full pool and auction timers", () => {
  assert.deepEqual(readTestSettings({}, 130), { poolSize: null, fast: false, timers: null });
  assert.deepEqual([LOT_SECONDS, BID_SECONDS, HOLD_SECONDS], [15, 12, 4]);
});

test("FAST=1 maps to the shortened timer settings", () => {
  assert.deepEqual(readTestSettings({ FAST: "1" }, 130).timers, {
    LOT_SECONDS: 4,
    BID_SECONDS: 3,
    HOLD_SECONDS: 2
  });
  assert.equal(readTestSettings({ FAST: "true" }, 130).fast, false);
});
