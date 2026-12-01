/**
 * The "Spieltagstipp" Instagram story (1080 x 1920).
 *
 * The design is a transparent picture (public/images/spieltagstipp-overlay.png, 2160 x 3840) that is laid 1:1 over
 * the photo: "*Werbung", "SPIELTAGSTIPP powered by Marien Apotheke", the headline, "VS", "Jetzt tippen!" and the
 * arrow. The club logos, the league logo and the photo credit are cut out of it; they are drawn into exactly
 * those places, so the picture only changes where it has to (the clubs, the photo and the credit).
 */

export const WIDTH = 1080;
export const HEIGHT = 1920;
const FONT = "Poppins, Arial, sans-serif";

export const DEFAULT_CREDIT = "Straubing Tigers / Citypress";

/** Over every background photo: #000957 at 30 % (the fixed rule for all graphics). */
const VEIL_COLOR = "rgba(0, 9, 87, 0.3)";

type Box = { x: number; y: number; width: number; height: number };

/** The two designs: the normal one and the one for games with double points. */
export type StoryVariant = "standard" | "derby";

export const OVERLAY_SRC: Record<StoryVariant, string> = {
  standard: "/images/spieltagstipp-overlay.png",
  derby: "/images/spieltagstipp-overlay-derby.png",
};

/** The Tigers' opponents whose games count double (München, Augsburg, Nürnberg, Ingolstadt). */
const DOUBLE_POINTS_OPPONENTS = [
  "ehc-red-bull-muenchen",
  "augsburger-panther",
  "nuernberg-ice-tigers",
  "erc-ingolstadt",
];

export const storyVariantFor = (
  homeTeamId: string,
  awayTeamId: string,
): StoryVariant =>
  DOUBLE_POINTS_OPPONENTS.some((id) => id === homeTeamId || id === awayTeamId)
    ? "derby"
    : "standard";

interface Layout {
  home: Box;
  away: Box;
  league: Box;
  credit: { centerX: number; baseline: number; width: number };
}

/** The places that are cut out of each overlay (in story pixels). */
const LAYOUTS: Record<StoryVariant, Layout> = {
  standard: {
    home: { x: 178, y: 1114, width: 232, height: 269 },
    away: { x: 662, y: 1114, width: 316, height: 269 },
    league: { x: 419.5, y: 954, width: 258, height: 135 },
    credit: { centerX: 540, baseline: 1830, width: 474 },
  },
  // The clubs sit where they do in the normal design; league logo and credit were measured on the overlay.
  derby: {
    home: { x: 178, y: 1114, width: 232, height: 269 },
    away: { x: 662, y: 1114, width: 316, height: 269 },
    league: { x: 427, y: 956, width: 244, height: 119 },
    credit: { centerX: 540, baseline: 1823, width: 510 },
  },
};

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
    img.onerror = () =>
      reject(new Error(`Bild konnte nicht geladen werden: ${src}`));
    img.src = src;
  });
}

/** An image that may not exist (club logos are optional files): null instead of an error. */
export const loadImageOrNull = (src: string) =>
  loadImage(src).catch(() => null);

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

/** The part of a picture that is not transparent (logo files often have empty margins that are not even). */
function visibleBounds(img: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx)
    return { x: 0, y: 0, width: img.naturalWidth, height: img.naturalHeight };
  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(
    0,
    0,
    canvas.width,
    canvas.height,
  );

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return { x: 0, y: 0, width, height };
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

/**
 * A logo scaled to fit its box and centred in it by what can be seen: the empty margins of the file are cut
 * away first, so the logo sits in the middle of the box however its file is cropped.
 */
function drawInBox(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  box: Box,
) {
  const part = visibleBounds(img);
  const scale = Math.min(box.width / part.width, box.height / part.height);
  const w = part.width * scale;
  const h = part.height * scale;
  ctx.drawImage(
    img,
    part.x,
    part.y,
    part.width,
    part.height,
    box.x + (box.width - w) / 2,
    box.y + (box.height - h) / 2,
    w,
    h,
  );
}

/** A club: its logo, or (without a logo file) its name in big letters. */
function drawClub(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  name: string,
  box: Box,
) {
  if (logo) {
    drawInBox(ctx, logo, box);
    return;
  }
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const words = name.split(" ");
  const lines =
    words.length > 2
      ? [words.slice(0, 2).join(" "), words.slice(2).join(" ")]
      : words;
  const size = 50;
  ctx.font = `800 ${size}px ${FONT}`;
  lines.forEach((line, index) => {
    ctx.fillText(
      line.toUpperCase(),
      box.x + box.width / 2,
      box.y + box.height / 2 + (index - (lines.length - 1) / 2) * (size + 8),
    );
  });
  ctx.textBaseline = "alphabetic";
}

export interface SpieltagstippInput {
  /** The photo behind everything (an uploaded picture or a site photo). */
  photo: HTMLImageElement;
  /** The transparent design (OVERLAY_SRC[variant]). */
  overlay: HTMLImageElement;
  variant: StoryVariant;
  homeName: string;
  awayName: string;
  homeLogo: HTMLImageElement | null;
  awayLogo: HTMLImageElement | null;
  /** The league logo, optional. */
  leagueLogo: HTMLImageElement | null;
  credit: string;
}

export async function renderSpieltagstipp(
  input: SpieltagstippInput,
): Promise<HTMLCanvasElement> {
  await ensurePoppinsLoaded();
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas wird nicht unterstützt.");

  // The photo with the veil that is the rule for all graphics: #000957 (RGB 0 / 9 / 87) at 30 % opacity.
  drawCover(ctx, input.photo, WIDTH, HEIGHT);
  ctx.fillStyle = VEIL_COLOR;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // The call to action at the bottom stands on a blue fade, as in the original design.
  const fade = ctx.createLinearGradient(0, HEIGHT * 0.68, 0, HEIGHT);
  fade.addColorStop(0, "rgba(34,40,150,0)");
  fade.addColorStop(1, "rgba(34,40,150,0.95)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, HEIGHT * 0.68, WIDTH, HEIGHT * 0.32);

  // The design, 1:1
  ctx.drawImage(input.overlay, 0, 0, WIDTH, HEIGHT);

  // Into the cut-out places: clubs, league logo, photo credit
  const layout = LAYOUTS[input.variant];
  drawClub(ctx, input.homeLogo, input.homeName, layout.home);
  drawClub(ctx, input.awayLogo, input.awayName, layout.away);
  if (input.leagueLogo) drawInBox(ctx, input.leagueLogo, layout.league);

  // The credit has the size of the original line ("STRAUBING TIGERS / CITYPRESS" is 474 px wide in the normal
  // design), whatever the text is.
  ctx.font = `700 100px ${FONT}`;
  const referenceWidth = ctx.measureText(DEFAULT_CREDIT.toUpperCase()).width;
  const creditSize = (100 * layout.credit.width) / referenceWidth;
  ctx.font = `700 ${creditSize}px ${FONT}`;
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.fillText(
    input.credit.toUpperCase(),
    layout.credit.centerX,
    layout.credit.baseline,
  );

  return canvas;
}
