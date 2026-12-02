import { unstable_cache } from "next/cache";
import { berlinDay, decodeEntities, fetchPage } from "@/lib/pennyDel";
import { TEAMS } from "@/lib/teams";
import type { TeamFormEntry } from "@/lib/teamForm";

/**
 * The last DEL results of an opponent, read from its schedule page on penny-del.org (one page holds the whole
 * season). Our own database only has the Tigers' games. A page is loaded only when someone opens that team's
 * form, and at most once a day.
 */

/** Our team id -> the club's address on penny-del.org. The Tigers are not listed: their form is our own data. */
const DEL_SLUGS: Record<string, string> = {
  "adler-mannheim": "adler-mannheim",
  "augsburger-panther": "augsburger-panther",
  "ehc-red-bull-muenchen": "ehc-red-bull-muenchen",
  "eisbaeren-berlin": "eisbaeren-berlin",
  "erc-ingolstadt": "erc-ingolstadt",
  "fischtown-pinguins-bremerhaven": "pinguins-bremerhaven",
  "grizzlys-wolfsburg": "grizzlys-wolfsburg",
  "iserlohn-roosters": "iserlohn-roosters",
  "koelner-haie": "koelner-haie",
  "krefeld-pinguine": "krefeld-pinguine",
  "loewen-frankfurt": "loewen-frankfurt",
  "nuernberg-ice-tigers": "nuernberg-ice-tigers",
  "schwenninger-wild-wings": "schwenninger-wild-wings",
};

export const hasDelForm = (teamId: string) => teamId in DEL_SLUGS;

/** penny-del.org's team name -> our team id (it leaves out the "Fischtown" of Bremerhaven). */
function teamIdByName(name: string): string | undefined {
  if (name === "Pinguins Bremerhaven") return "fischtown-pinguins-bremerhaven";
  return TEAMS.find((team) => team.name === name)?._id;
}

/**
 * Finished games of a schedule table, newest first. Games of today are left out: while one is running the
 * page shows its score so far, which would then be kept for the whole day.
 */
function parseSchedule(
  pageHtml: string,
  teamId: string,
  today: string,
): TeamFormEntry[] {
  const entries: TeamFormEntry[] = [];
  for (const [, row] of pageHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const date = row.match(/(\d{2})\.(\d{2})\.(\d{4})/);
    const result = row.match(/team-result__teams-score">([\s\S]*?)<\/div>/);
    if (!date || !result) continue;
    const day = `${date[3]}-${date[2]}-${date[1]}`;
    if (day >= today) continue;

    const score = result[1]
      .replace(/<[^>]+>|&nbsp;/g, " ")
      .match(/(\d+)\s*-\s*(\d+)\s*(?:\((OT|SO)\))?/);
    const [homeTeamId, awayTeamId] = [
      ...row.matchAll(/<img alt="([^"]+)"[^>]*team_\d+/g),
    ].map((match) => teamIdByName(decodeEntities(match[1]).trim()));
    if (!score || !homeTeamId || !awayTeamId) continue;
    if (homeTeamId !== teamId && awayTeamId !== teamId) continue;

    const homeScore = Number(score[1]);
    const awayScore = Number(score[2]);
    const home = homeTeamId === teamId;
    const won = home ? homeScore > awayScore : awayScore > homeScore;
    const overtime = score[3] !== undefined;
    const matchday = row.match(/<td[^>]*>\s*(\d{1,2})\s*<\/td>/)?.[1];
    entries.push({
      id: `${day}-${homeTeamId}-${awayTeamId}`,
      kickoff: `${day}T12:00:00.000Z`,
      matchday: matchday ? Number(matchday) : undefined,
      homeTeamId,
      awayTeamId,
      homeScore,
      awayScore,
      extra: score[3] === "OT" ? "n. V." : score[3] === "SO" ? "n. P." : "",
      outcome: won ? (overtime ? "OTW" : "W") : overtime ? "OTL" : "L",
    });
  }
  return entries.sort((a, b) => b.kickoff.localeCompare(a.kickoff));
}

// The day is part of the cache key, so the first request after midnight (German time) loads fresh results.
// A failure throws and is therefore not cached.
const cachedForm = unstable_cache(
  async (teamId: string, day: string) => {
    const page = await fetchPage(`/teams/${DEL_SLUGS[teamId]}/spielplan`);
    const entries = parseSchedule(page, teamId, day);
    if (entries.length === 0)
      throw new Error(`penny-del.org: no results found for ${teamId}`);
    return entries.slice(0, 5);
  },
  ["penny-del-team-form-v1"],
  { revalidate: 86400, tags: ["del-stats"] },
);

/** The opponent's last five DEL games, or null if penny-del.org cannot be read right now. */
export async function getDelForm(
  teamId: string,
): Promise<TeamFormEntry[] | null> {
  try {
    return await cachedForm(teamId, berlinDay());
  } catch (error) {
    console.error("getDelForm failed:", error);
    return null;
  }
}
