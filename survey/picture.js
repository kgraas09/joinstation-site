// The picture you can post: a 1080 by 1920 story with your crowd, your type and who got away.
import { drawCrowd, makeSeats } from "./crowd.js";

const W = 1080;
const H = 1920;

/** Breaks text into lines, shrinking until it fits `max` lines with no word too wide. */
function fit(ctx, text, font, from, to, width, max) {
  for (let size = from; ; size -= 2) {
    ctx.font = font(size);
    const lines = [];
    let line = "";
    for (const word of text.split(/\s+/)) {
      const longer = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(longer).width > width) { lines.push(line); line = word; }
      else line = longer;
    }
    lines.push(line);
    const fits = lines.length <= max && lines.every((l) => ctx.measureText(l).width <= width);
    if (fits || size <= to) return { size, lines };
  }
}

function write(ctx, { size, lines }, y, height) {
  lines.forEach((line, i) => ctx.fillText(line, W / 2, y + i * size * height, W - 80));
  return y + lines.length * size * height;
}

export async function makePicture(type, missed, lit) {
  await Promise.all(["800 60px Unbounded", "700 60px Unbounded", "400 40px Onest", "600 40px Onest"].map((f) => document.fonts.load(f, `A${missed || ""}`)));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0b0712";
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(0, 170);
  drawCrowd(ctx, makeSeats(W, 720, 2.5), lit, 0, null, true);
  ctx.restore();

  // The stage, its front edge bowed toward the room.
  ctx.beginPath();
  ctx.ellipse(W / 2, 985, W * 0.62, 78, 0, Math.PI, 0);
  ctx.lineTo(W * 1.2, H);
  ctx.lineTo(-W * 0.2, H);
  ctx.closePath();
  ctx.fillStyle = "#160f22";
  ctx.fill();
  // Only the curved edge gets a line, or one shows along the bottom of the picture.
  ctx.beginPath();
  ctx.ellipse(W / 2, 985, W * 0.62, 78, 0, Math.PI, 0);
  ctx.strokeStyle = "#3a2c50";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#ece7f5";
  let y = write(ctx, fit(ctx, type.name, (s) => `700 ${s}px Unbounded`, 92, 60, 940, 1), 985, 1.1);
  ctx.fillStyle = "#c9c1db";
  y = write(ctx, fit(ctx, type.line, (s) => `400 ${s}px Onest`, 42, 36, 880, 3), y + 24, 1.35);

  if (missed) {
    ctx.fillStyle = "#c9c1db";
    ctx.font = "600 36px Onest";
    ctx.fillText("The one that got away", W / 2, y + 42);
    board(ctx, missed.toUpperCase(), y + 104);
  }
  ctx.fillStyle = "#ece7f5";
  ctx.font = "600 38px Onest";
  ctx.fillText("joinstation.app/survey", W / 2, 1650);
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/png"));
}

function board(ctx, name, top) {
  const w = 820;
  const h = 210;
  const left = (W - w) / 2;
  ctx.fillStyle = "#35220c";
  ctx.beginPath();
  ctx.roundRect(left, top, w, h, 20);
  ctx.fill();
  ctx.fillStyle = "#ffcf4a";
  const bulb = (x, y) => { ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); };
  for (let i = 0; i <= 26; i++) for (const y of [top + 16, top + h - 16]) bulb(left + 16 + (i * (w - 32)) / 26, y);
  for (let i = 1; i < 6; i++) for (const x of [left + 16, left + w - 16]) bulb(x, top + 16 + (i * (h - 32)) / 6);
  ctx.fillStyle = "#f6f1e4";
  ctx.fillRect(left + 32, top + 32, w - 64, h - 64);
  ctx.fillStyle = "#1a1028";
  const text = fit(ctx, name, (s) => `800 ${s}px Unbounded`, 68, 26, w - 110, 2);
  write(ctx, text, top + h / 2 - (text.lines.length * text.size * 1.1) / 2 + text.size * 0.06, 1.1);
}
