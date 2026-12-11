const CONDENSED = '"IBM Plex Sans Condensed","Arial Narrow",sans-serif';
const SANS = '"IBM Plex Sans",Arial,sans-serif';
const MONO = '"IBM Plex Mono",monospace';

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
  g.fillStyle = "#0A140F";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#F1EEE0";
  g.font = `700 112px ${CONDENSED}`;
  g.fillText("AUCTION NIGHT", 60, 150);
  g.fillStyle = "#8DA398";
  g.font = `500 34px ${SANS}`;
  g.fillText("Room " + card.room.toUpperCase() + " · Final standings", 60, 210);
  card.rows.forEach(row => {
    const y = 260 + (row.rank - 1) * 130;
    const winner = row.rank === 1;
    g.fillStyle = winner ? "#1B3326" : "#11201A";
    g.fillRect(60, y, 960, 110);
    g.fillStyle = row.color;
    g.fillRect(60, y, 14, 110);
    g.fillStyle = winner ? "#F1EEE0" : "#8DA398";
    g.font = `700 80px ${CONDENSED}`;
    g.fillText(String(row.rank), 100, y + 82);
    g.fillStyle = "#F1EEE0";
    g.font = `600 40px ${SANS}`;
    g.fillText(row.team + (winner ? "  WINNER" : ""), 180, y + 50);
    g.fillStyle = "#8DA398";
    g.font = `400 28px ${SANS}`;
    g.fillText(row.owner, 180, y + 90);
    g.fillStyle = "#F1EEE0";
    g.font = `600 64px ${MONO}`;
    g.textAlign = "right";
    g.fillText(row.total.toFixed(1), 1000, y + 78);
    g.textAlign = "left";
  });
  return canvas;
}
