/**
 * The "Spieltagstipp" Instagram story (1080 x 1920): photo, headline "Wer richtig tippt, wird in der Story
 * markiert", the two clubs with "VS", "Jetzt tippen!" and the sponsor. Drawn on a canvas in the browser, like the
 * other story exports in the admin area.
 */

export const WIDTH = 1080;
export const HEIGHT = 1920;
const FONT = "Poppins, Arial, sans-serif";

let poppinsLoaded: Promise<void> | null = null;

function ensurePoppinsLoaded(): Promise<void> {
  if (!poppinsLoaded) {
    poppinsLoaded = Promise.all(
      [500, 600, 700, 800].map(async (weight) => {
        const font = new FontFace(
          "Poppins",
          `url(/fonts/poppins-${weight}.woff2)`,
          { weight: String(weight) },
        );
        await font.load();
        document.fonts.add(font);
      }),
    ).then(() => undefined);
  }
  return poppinsLoaded;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Bild konnte nicht geladen werden: ${src}`));
    img.src = src;
  });
}

/** An image that may not exist (club logos are optional files): null instead of an error. */
export const loadImageOrNull = (src: string) => loadImage(src).catch(() => null);

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
) {
  const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
}

/** Draws a logo inside a box, scaled to fit and centred. */
function drawContained(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  maxWidth: number,
  maxHeight: number,
) {
  const scale = Math.min(maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
}

/** Text with extra space between the letters (canvas letterSpacing is not available everywhere). */
function drawSpaced(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  spacing: number,
) {
  const widths = [...text].map((char) => ctx.measureText(char).width);
  const total = widths.reduce((sum, w) => sum + w, 0) + spacing * (text.length - 1);
  let x = centerX - total / 2;
  ctx.textAlign = "left";
  [...text].forEach((char, index) => {
    ctx.fillText(char, x, y);
    x += widths[index] + spacing;
  });
}

interface Segment {
  text: string;
  weight: number;
}

/** One right-aligned line of the headline made of light and heavy parts. */
function drawRightAligned(
  ctx: CanvasRenderingContext2D,
  segments: Segment[],
  rightX: number,
  baseline: number,
  size: number,
) {
  const widths = segments.map((segment) => {
    ctx.font = `${segment.weight} ${size}px ${FONT}`;
    return ctx.measureText(segment.text).width;
  });
  let x = rightX - widths.reduce((sum, w) => sum + w, 0);
  ctx.textAlign = "left";
  segments.forEach((segment, index) => {
    ctx.font = `${segment.weight} ${size}px ${FONT}`;
    ctx.fillText(segment.text, x, baseline);
    x += widths[index];
  });
  return widths.reduce((sum, w) => sum + w, 0);
}

/** A club: its logo, or (without a logo file) its name in big letters. */
function drawClub(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  name: string,
  cx: number,
  cy: number,
) {
  if (logo) {
    drawContained(ctx, logo, cx, cy, 300, 320);
    return;
  }
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const words = name.split(" ");
  const lines = words.length > 2 ? [words.slice(0, 2).join(" "), words.slice(2).join(" ")] : words;
  const size = 54;
  ctx.font = `800 ${size}px ${FONT}`;
  lines.forEach((line, index) => {
    ctx.fillText(line.toUpperCase(), cx, cy + (index - (lines.length - 1) / 2) * (size + 8));
  });
  ctx.textBaseline = "alphabetic";
}

export interface SpieltagstippInput {
  /** The photo behind everything (an uploaded picture or a site photo). */
  photo: HTMLImageElement;
  homeName: string;
  awayName: string;
  homeLogo: HTMLImageElement | null;
  awayLogo: HTMLImageElement | null;
  /** The league logo, optional. */
  leagueLogo: HTMLImageElement | null;
  sponsorLogo: HTMLImageElement | null;
  credit: string;
}

export async function renderSpieltagstipp(input: SpieltagstippInput): Promise<HTMLCanvasElement> {
  await ensurePoppinsLoaded();
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas wird nicht unterstützt.");

  // Photo with a veil: dark at the top for the headline, strong navy at the bottom for the call to action.
  drawCover(ctx, input.photo, WIDTH, HEIGHT);
  const veil = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  veil.addColorStop(0, "rgba(10,15,61,0.35)");
  veil.addColorStop(0.45, "rgba(10,15,61,0.12)");
  veil.addColorStop(0.72, "rgba(10,15,61,0.35)");
  veil.addColorStop(1, "rgba(34,40,150,0.95)");
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";

  // Advertising label (top left)
  ctx.font = `700 27px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText("*Werbung", 108, 138);

  // "SPIELTAGSTIPP"
  ctx.font = `600 38px ${FONT}`;
  drawSpaced(ctx, "SPIELTAGSTIPP", WIDTH / 2, 196, 24);

  // "powered by" + sponsor logo, centred as a pair
  if (input.sponsorLogo) {
    // The sponsor logo is taller than wide: its height is fixed, its width follows.
    const logoHeight = 150;
    const logoWidth = logoHeight * (input.sponsorLogo.naturalWidth / input.sponsorLogo.naturalHeight);
    ctx.font = `italic 500 46px ${FONT}`;
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    const poweredWidth = ctx.measureText("powered by").width;
    const gap = 36;
    const startX = (WIDTH - (poweredWidth + gap + logoWidth)) / 2;
    ctx.textAlign = "left";
    ctx.fillText("powered by", startX, 326);
    ctx.drawImage(input.sponsorLogo, startX + poweredWidth + gap, 312 - logoHeight / 2, logoWidth, logoHeight);
    ctx.fillStyle = "#ffffff";
  }

  // Headline, right aligned: light words and heavy words
  const lines: Segment[][] = [
    [
      { text: "WER ", weight: 500 },
      { text: "RICHTIG", weight: 800 },
    ],
    [
      { text: "TIPPT", weight: 800 },
      { text: ", WIRD", weight: 500 },
    ],
    [{ text: "IN DER STORY", weight: 500 }],
    [{ text: "MARKIERT", weight: 500 }],
  ];
  // The size follows the longest line so it ends at about three quarters of the width.
  let size = 104;
  const measure = (candidate: number) =>
    Math.max(
      ...lines.map((line) =>
        line.reduce((sum, segment) => {
          ctx.font = `${segment.weight} ${candidate}px ${FONT}`;
          return sum + ctx.measureText(segment.text).width;
        }, 0),
      ),
    );
  while (measure(size) > 770 && size > 60) size -= 2;
  const rightX = WIDTH - 40;
  lines.forEach((line, index) => {
    drawRightAligned(ctx, line, rightX, 530 + index * (size * 1.18), size);
  });

  // League logo
  if (input.leagueLogo) drawContained(ctx, input.leagueLogo, WIDTH / 2, 1015, 260, 130);

  // Clubs and "VS"
  const clubY = 1250;
  drawClub(ctx, input.homeLogo, input.homeName, 250, clubY);
  drawClub(ctx, input.awayLogo, input.awayName, 835, clubY);
  ctx.fillStyle = "#ffffff";
  ctx.font = `italic 800 128px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("VS", WIDTH / 2, clubY + 44);

  // Call to action with a hand-drawn style arrow
  ctx.font = `800 108px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText("JETZT TIPPEN!", 160, 1556);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(1004, 1536);
  ctx.bezierCurveTo(1060, 1620, 1020, 1700, 912, 1706);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(952, 1670);
  ctx.lineTo(906, 1707);
  ctx.lineTo(958, 1740);
  ctx.stroke();

  // Photo credit
  ctx.font = `700 31px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(input.credit.toUpperCase(), WIDTH / 2, 1808);

  return canvas;
}
