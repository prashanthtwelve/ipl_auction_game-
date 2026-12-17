import { COLORS } from "./theme.js";
const CONDENSED = 'Newsreader,Georgia,serif';
const SANS = '"Hanken Grotesk",Arial,sans-serif';
const MONO = '"JetBrains Mono",monospace';

// Font strings the card uses, so the page can load them before drawing.
export const CARD_FONT_LOADS = [
  `700 112px ${CONDENSED}`,
  `500 34px ${SANS}`,
  `700 80px ${CONDENSED}`,
  `600 40px ${SANS}`,
  `400 28px ${SANS}`,
  `600 64px ${MONO}`
];

export function drawResultCard(card) {
  const W = 1080;
  const H = 300 + card.rows.length * 130 + 60;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d");
  g.fillStyle = COLORS.paper;
  g.fillRect(0, 0, W, H);
  g.fillStyle = COLORS.ink;
  g.font = `700 112px ${CONDENSED}`;
  g.fillText("AUCTION NIGHT", 60, 150);
  g.fillStyle = COLORS.mute;
  g.font = `500 34px ${SANS}`;
  g.fillText("Room " + card.room.toUpperCase() + " · Final standings", 60, 210);
  card.rows.forEach(row => {
    const y = 260 + (row.rank - 1) * 130;
    const winner = row.rank === 1;
    g.fillStyle = winner ? COLORS.paper3 : COLORS.paper2;
    g.fillRect(60, y, 960, 110);
    g.fillStyle = row.color;
    g.fillRect(60, y, 14, 110);
    g.fillStyle = winner ? COLORS.ink : COLORS.mute;
    g.font = `700 80px ${CONDENSED}`;
    g.fillText(String(row.rank), 100, y + 82);
    g.fillStyle = COLORS.ink;
    g.font = `600 40px ${SANS}`;
    g.fillText(row.team + (winner ? "  WINNER" : ""), 180, y + 50);
    g.fillStyle = COLORS.mute;
    g.font = `400 28px ${SANS}`;
    g.fillText(row.owner, 180, y + 90);
    g.fillStyle = COLORS.ink;
    g.font = `600 64px ${MONO}`;
    g.textAlign = "right";
    g.fillText(row.total.toFixed(1), 1000, y + 78);
    g.textAlign = "left";
  });
  return canvas;
}
