import { COLORS } from "./theme.js";
import test from "node:test";
import assert from "node:assert/strict";
import { CARD_FONT_LOADS, drawResultCard } from "./card.js";

test("draws the result card at the reference height for 1, 3, and 10 rows", () => {
  let gradientCalls = 0;
  const context = {
    fillRect() {},
    fillText() {},
    createRadialGradient() { gradientCalls += 1; return { addColorStop() {} }; }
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
          color: COLORS.white, rank: index + 1, team: "CSK", owner: "Owner", total: 80
        }))
      });
      assert.equal(card.width, 1080);
      assert.equal(card.height, 300 + count * 130 + 60);
    }
    assert.equal(gradientCalls, 0, "the card background must be a flat fill");
  } finally {
    if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
    else delete globalThis.document;
  }
});

test("the card draws with the approved catalogue colors and fonts", () => {
  const fills = [];
  const fonts = [];
  const context = {
    set fillStyle(value) { fills.push(value); },
    set font(value) { fonts.push(value); },
    fillRect() {},
    fillText() {}
  };
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) };
  try {
    drawResultCard({ room: "ABCD", rows: [{ color: COLORS.white, rank: 1, team: "CSK", owner: "Owner", total: 80 }] });
  } finally {
    if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
    else delete globalThis.document;
  }
  assert.ok(fills.includes(COLORS.paper) && fills.includes(COLORS.paper3));
  assert.ok(fonts.every(font => /Newsreader|Hanken Grotesk|JetBrains Mono/.test(font)));
  for (const font of fonts) assert.ok(CARD_FONT_LOADS.includes(font), font);
});
