import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getAllGamesFresh } from "@/lib/games";
import { getStoredLogoIds } from "@/lib/adminLogos";
import { getAllUsersWithGroups } from "@/lib/adminUsers";
import { getAllGroups } from "@/lib/adminGroups";
import { getBonusResult } from "@/lib/adminBonus";
import { getGlobalLeaderboard, getSpieltagsMvp } from "@/lib/leaderboard";
import GameResultForm from "@/components/GameResultForm";
import AdminUserTable from "@/components/AdminUserTable";
import AdminGroupTable from "@/components/AdminGroupTable";
import BonusResultForm from "@/components/BonusResultForm";
import SpieltagsMvpAdmin from "@/components/SpieltagsMvpAdmin";
import SpieltagstippAdmin from "@/components/SpieltagstippAdmin";
import TopDreiAdmin from "@/components/TopDreiAdmin";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "admin") redirect("/");

  const [games, users, groups, bonusResult, spieltagsMvp, topDrei, storedLogoIds] = await Promise.all([
    getAllGamesFresh(),
    getAllUsersWithGroups(),
    getAllGroups(),
    getBonusResult("hauptrunde"),
    getSpieltagsMvp(),
    getGlobalLeaderboard(3),
    getStoredLogoIds(),
  ]);

  return (
    <section className="mx-auto max-w-5xl px-7 py-10 sm:px-6 sm:py-16">
      <h1 className="font-ui text-[2.15rem] leading-[1.06] font-semibold tracking-tight text-white sm:text-5xl">Admin-Bereich</h1>
      <p className="mt-3 text-white">
        Ergebnisse eintragen oder korrigieren. Die Punkteauswertung aller Tipps läuft danach
        automatisch.
      </p>

      {/* Folded by default: the list of all games is long and pushes the other tools far down. */}
      <details className="group mt-8 rounded-[1.75rem] border border-white/15 bg-white/5">
        <summary className="flex min-h-[56px] cursor-pointer items-center justify-between gap-3 px-5 text-lg font-bold text-white">
          <span>
            Ergebnisse{" "}
            <span className="text-sm font-normal text-white/60">
              ({games.filter((game) => game.competition !== "Vorbereitung").length} Spiele)
            </span>
          </span>
          <span className="text-sm font-normal text-white/60 group-open:hidden">
            Aufklappen
          </span>
          <span className="hidden text-sm font-normal text-white/60 group-open:inline">
            Zuklappen
          </span>
        </summary>
        <div className="space-y-4 px-3 pb-4 sm:px-4">
          {games
            .filter((game) => game.competition !== "Vorbereitung")
            .map((game) => (
              <GameResultForm key={game._id} game={game} />
            ))}
        </div>
      </details>

      <h2 className="mt-16 text-2xl font-bold text-white">Spieltagstipp</h2>
      <div className="mt-4">
        <SpieltagstippAdmin games={games} storedLogoIds={storedLogoIds} />
      </div>

      <h2 className="mt-16 text-2xl font-bold text-white">Spieltags-MVP</h2>
      <p className="mt-2 text-white">
        Wer beim letzten ausgewerteten Spieltag das Ergebnis exakt getroffen hat, fertig
        formatiert zum Kopieren für Instagram.
      </p>
      <div className="mt-6">
        <SpieltagsMvpAdmin mvp={spieltagsMvp} />
      </div>

      <h2 className="mt-16 text-2xl font-bold text-white">Gesamtrangliste Top 3</h2>
      <p className="mt-2 text-white">
        Die aktuellen ersten drei der Gesamtrangliste, fertig formatiert für Instagram.
      </p>
      <div className="mt-6">
        <TopDreiAdmin entries={topDrei} />
      </div>

      <h2 className="mt-16 text-2xl font-bold text-white">Bonustipps Hauptrunde</h2>
      <p className="mt-2 text-white">
        Auflösung für Hauptrundensieger, Platzierung, Topscorer und meiste Tore. Wird gespeichert
        und sofort für alle Nutzer ausgewertet.
      </p>
      <div className="mt-6">
        <BonusResultForm round="hauptrunde" initial={bonusResult} />
      </div>

      <div className="mt-16 flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-bold text-white">Benutzerverwaltung</h2>
        <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm font-semibold text-white">
          {users.length} {users.length === 1 ? "Nutzer" : "Nutzer registriert"}
        </span>
      </div>
      <p className="mt-2 text-white">
        Alle registrierten Nutzer und ihre Gruppenmitgliedschaften.
      </p>
      <div className="mt-6">
        <AdminUserTable users={users} currentUserId={session.user.id} />
      </div>

      <h2 className="mt-16 text-2xl font-bold text-white">Gruppen</h2>
      <p className="mt-2 text-white">Alle Tippgruppen mit Ersteller und Mitgliederzahl.</p>
      <div className="mt-6">
        <AdminGroupTable groups={groups} />
      </div>
    </section>
  );
}
