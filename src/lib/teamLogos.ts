import { TEAMS } from "@/lib/teams";

/** The league logo is stored under this id next to the club logos. */
export const LEAGUE_LOGO_ID = "penny-del";

export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

/** Opponents of the preseason friendlies only: no Spieltagstipp story is made for them, so no logo is needed. */
const WITHOUT_LOGO = [
  "steinbach-black-wings-linz",
  "ceske-budejovice",
  "mountfield-hk",
];

/** Every logo that can be stored: the DEL clubs of lib/teams and the league. */
export const LOGO_IDS: string[] = [
  ...TEAMS.map((team) => team._id).filter((id) => !WITHOUT_LOGO.includes(id)),
  LEAGUE_LOGO_ID,
];

export const isLogoId = (id: string) => LOGO_IDS.includes(id);

/** Name of a logo in the admin list. */
export const logoLabel = (id: string) =>
  id === LEAGUE_LOGO_ID
    ? "PENNY DEL"
    : (TEAMS.find((team) => team._id === id)?.name ?? id);

/** Picture type from the first bytes of a file; null if it is not a PNG, JPEG or WebP picture. */
export function sniffImageType(bytes: Uint8Array): string | null {
  const startsWith = (...values: number[]) =>
    values.every((value, index) => bytes[index] === value);
  if (startsWith(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (startsWith(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (
    startsWith(0x52, 0x49, 0x46, 0x46) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}
