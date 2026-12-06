import test from "node:test";
import assert from "node:assert/strict";
import { drawResultCard } from "./card.js";

test("draws the result card at the reference height for 1, 3, and 10 rows", () => {
  const context = {
    fillRect() {},
    fillText() {},
    createRadialGradient() { return { addColorStop() {} }; }
  };
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, "canvas");
      return { width: 0, height: 0, getContext: () => context };
    }
  };
  try {
    for (const count of [1, 3, 10]) {
      const card = drawResultCard({
        room: "ABCD",
        rows: Array.from({ length: count }, (_, index) => ({
          color: "#fff", rank: index + 1, team: "CSK", owner: "Owner", total: 80
        }))
      });
      assert.equal(card.width, 1080);
      assert.equal(card.height, 300 + count * 130 + 60);
    }
  } finally {
    if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
    else delete globalThis.document;
  }
});
