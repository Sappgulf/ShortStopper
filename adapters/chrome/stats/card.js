import { t } from "../../../platform/i18n.js";

const BOARD = '"Board", sans-serif';
const TEXT = '"Text", system-ui, sans-serif';

/**
 * The scoreboard as a picture, 1200 by 675.
 * @param {HTMLCanvasElement} canvas
 * @param {{ week: number, streak: number, days: string[], rows: Array<{ name: string, counts: number[] }> }} score
 */
export async function drawCard(canvas, { week, streak, days, rows }) {
  await Promise.all([document.fonts.load(`800 80px ${BOARD}`), document.fonts.load(`600 24px ${TEXT}`)]);
  const c = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
  const { width, height } = canvas;
  const write = (text, x, y, font, color, align = "left", max = undefined) => {
    c.font = font;
    c.fillStyle = color;
    c.textAlign = /** @type {CanvasTextAlign} */ (align);
    c.fillText(text, x, y, max);
  };
  c.textBaseline = "alphabetic";
  c.fillStyle = "#1d4a37";
  c.fillRect(0, 0, width, height);

  /** A number on plates. Returns where it ends. */
  const plates = (value, x, y, size) => {
    for (const char of String(value).padStart(2, "0")) {
      const w = size * 0.72;
      c.fillStyle = "#143629";
      c.fillRect(x, y, w, size * 1.12);
      write(char, x + w / 2, y + size * 0.94, `800 ${size}px ${BOARD}`, "#f6f8f3", "center");
      c.fillStyle = "#0b2219";
      c.fillRect(x, y + size * 0.55, w, 2);
      x += w + 5;
    }
    return x;
  };
  const wrap = (text, x, y, max) => {
    c.font = `600 27px ${TEXT}`;
    const lines = [""];
    for (const word of text.split(" ")) {
      const longer = `${lines.at(-1)} ${word}`.trim();
      if (c.measureText(longer).width > max && lines.at(-1)) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
    lines.slice(0, 3).forEach((line, i) => write(line, x, y + i * 33, `600 27px ${TEXT}`, "#b9cdc1"));
  };

  const left = 60;
  const first = plates(week, left, 56, 104);
  wrap(t("shareWeek"), first + 18, 98, 250);
  const second = plates(streak, 660, 56, 104);
  wrap(t(streak === 1 ? "statsStreakOne" : "statsStreak"), second + 18, 98, width - second - 60);

  // The line score fills the wall between the numbers and the yellow line.
  const top = 222;
  const nameWidth = 190;
  const cell = (width - left * 2 - nameWidth) / (days.length + 1);
  const line = Math.min(62, (height - 96 - top - 34) / rows.length);
  const label = `600 21px ${TEXT}`;
  days.forEach((day, i) => write(day, left + nameWidth + cell * (i + 0.5), top + 14, label, "#b9cdc1", "center", cell - 6));
  write(t("statsTotal"), left + nameWidth + cell * (days.length + 0.5), top + 14, label, "#b9cdc1", "center", cell - 6);
  rows.forEach((row, r) => {
    const y = top + 30 + r * line;
    write(row.name, left, y + line * 0.62, `600 25px ${TEXT}`, "#f6f8f3", "left", nameWidth - 12);
    [...row.counts, row.counts.reduce((a, b) => a + b, 0)].forEach((count, i, all) => {
      const last = i === all.length - 1;
      const x = left + nameWidth + cell * i;
      c.fillStyle = last ? "#f6c83d" : "#143629";
      c.fillRect(x + 2, y + 2, cell - 4, line - 5);
      write(String(count), x + cell / 2, y + line / 2 + line * 0.19, `700 ${Math.round(line * 0.58)}px ${BOARD}`, last ? "#13261e" : count ? "#f6f8f3" : "#7fa08f", "center", cell - 10);
    });
  });

  c.fillStyle = "#f6c83d";
  c.fillRect(0, height - 78, width, 7);
  c.fillStyle = "#143629";
  c.fillRect(0, height - 71, width, 71);
  write("ShortStopper", left, height - 24, `800 40px ${BOARD}`, "#f6f8f3");
  write("short-stopper.vercel.app", width - left, height - 27, `600 23px ${TEXT}`, "#b9cdc1", "right");
}

/** @returns {Promise<Blob>} */
export const toPicture = (canvas) => new Promise((resolve, reject) =>
  canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no picture"))), "image/png"));
