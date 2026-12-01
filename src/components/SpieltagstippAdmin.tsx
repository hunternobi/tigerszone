"use client";

import { useEffect, useRef, useState } from "react";
import { ImageDown, ImagePlus, Megaphone } from "lucide-react";
import CustomSelect from "@/components/CustomSelect";
import { shareOrDownloadImage } from "@/lib/shareOrDownloadImage";
import {
  loadImage,
  loadImageOrNull,
  renderSpieltagstipp,
} from "@/lib/spieltagstippStory";
import { getTeamName } from "@/lib/teams";
import { formatPostDate } from "@/utils/format";
import type { Game } from "@/types";

const DEFAULT_PHOTO = "/images/jubel.jpg";
const DEFAULT_CREDIT = "Straubing Tigers / Citypress";

/** A picture chosen from the computer; it never leaves the browser. */
function PickFile({
  label,
  file,
  onPick,
}: {
  label: string;
  file: File | null;
  onPick: (file: File | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => onPick(event.target.files?.[0] ?? null)}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="glass-pill glass-interactive flex min-h-[44px] w-full items-center gap-2 px-4 text-left text-sm font-semibold text-white"
      >
        <ImagePlus size={16} className="shrink-0" />
        <span className="min-w-0 flex-1 truncate">
          {file ? `${label}: ${file.name}` : label}
        </span>
      </button>
      {file && (
        <button
          type="button"
          onClick={() => onPick(null)}
          className="mt-1 px-2 text-xs text-white/70 underline"
        >
          Zurücksetzen
        </button>
      )}
    </div>
  );
}

/**
 * Instagram story "Spieltagstipp" for the next game: choose the game, add a photo (and, if the club logos are
 * not stored in public/images/teams yet, the logos), create the picture and share or download it.
 */
export default function SpieltagstippAdmin({ games }: { games: Game[] }) {
  const upcoming = games.filter(
    (game) => game.competition === "DEL" && game.status === "scheduled",
  );
  const [gameId, setGameId] = useState(upcoming[0]?._id ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [homeLogo, setHomeLogo] = useState<File | null>(null);
  const [awayLogo, setAwayLogo] = useState<File | null>(null);
  const [credit, setCredit] = useState(DEFAULT_CREDIT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; blob: Blob } | null>(null);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  const game = upcoming.find((candidate) => candidate._id === gameId);
  if (!game) {
    return (
      <p className="glass-panel-sm p-4 text-sm text-white">
        Kein kommendes Spiel vorhanden.
      </p>
    );
  }

  async function create() {
    if (!game) return;
    setError(null);
    setBusy(true);
    try {
      const fromFile = async (file: File | null, fallback: string | null) => {
        if (!file) return fallback ? loadImageOrNull(fallback) : null;
        const url = URL.createObjectURL(file);
        try {
          return await loadImage(url);
        } finally {
          // The picture is decoded by now; the canvas keeps what it drew.
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
      };
      const [photoImage, home, away, league, sponsor] = await Promise.all([
        fromFile(photo, DEFAULT_PHOTO),
        fromFile(homeLogo, `/images/teams/${game.homeTeamId}.png`),
        fromFile(awayLogo, `/images/teams/${game.awayTeamId}.png`),
        loadImageOrNull("/images/penny-del.png"),
        loadImageOrNull("/images/partners/marien-apotheke.png"),
      ]);
      if (!photoImage) throw new Error("Foto konnte nicht geladen werden.");

      const canvas = await renderSpieltagstipp({
        photo: photoImage,
        homeName: getTeamName(game.homeTeamId),
        awayName: getTeamName(game.awayTeamId),
        homeLogo: home,
        awayLogo: away,
        leagueLogo: league,
        sponsorLogo: sponsor,
        credit,
      });
      const blob: Blob | null = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/png"),
      );
      if (!blob) throw new Error("Bild konnte nicht erstellt werden.");
      setPreview({ url: URL.createObjectURL(blob), blob });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="glass-panel p-4 sm:p-6">
      <div className="flex items-center gap-2">
        <Megaphone size={20} className="shrink-0 text-tigers-secondary" />
        <h3 className="text-lg font-bold text-white">Spieltagstipp (Story)</h3>
      </div>
      <p className="mt-2 text-sm text-white/70">
        Ankündigung für das nächste Spiel im Stil &bdquo;Wer richtig tippt, wird in der
        Story markiert&ldquo;.
      </p>

      <div className="mt-4 space-y-3">
        <CustomSelect
          variant="panel"
          aria-label="Spiel auswählen"
          value={game._id}
          onChange={setGameId}
          options={upcoming.slice(0, 12).map((candidate) => ({
            value: candidate._id,
            label: `${formatPostDate(candidate.kickoff)} · ${getTeamName(candidate.homeTeamId)} – ${getTeamName(candidate.awayTeamId)}`,
          }))}
        />

        <div className="grid gap-2 sm:grid-cols-3">
          <PickFile label="Foto wählen" file={photo} onPick={setPhoto} />
          <PickFile label="Logo Heim" file={homeLogo} onPick={setHomeLogo} />
          <PickFile label="Logo Gast" file={awayLogo} onPick={setAwayLogo} />
        </div>
        <p className="text-xs text-white/60">
          Ohne Auswahl wird ein Foto der Seite genommen. Die Vereinslogos kommen aus{" "}
          <code>public/images/teams/&lt;verein&gt;.png</code>, das Liga-Logo aus{" "}
          <code>public/images/penny-del.png</code>; fehlt eine Datei, steht der Vereinsname
          bzw. nichts an der Stelle.
        </p>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-white/70">
            Fotonachweis
          </span>
          <input
            type="text"
            value={credit}
            onChange={(event) => setCredit(event.target.value)}
            className="h-[46px] w-full rounded-xl border border-white/20 bg-white/15 px-3.5 text-[1rem] text-white focus:border-white/60 focus:outline-none sm:h-11"
          />
        </label>

        <button
          type="button"
          onClick={create}
          disabled={busy}
          className="glass-pill glass-interactive flex min-h-[44px] items-center gap-2 px-5 text-sm font-semibold text-white disabled:opacity-50"
        >
          <ImageDown size={16} />
          {busy ? "Wird erstellt…" : "Story erstellen"}
        </button>
        {error && <p className="text-xs text-red-400">{error}</p>}
      </div>

      {preview && (
        <div className="mt-5">
          {/* eslint-disable-next-line @next/next/no-img-element -- a blob created in the browser */}
          <img
            src={preview.url}
            alt="Vorschau der Story"
            className="mx-auto w-full max-w-[270px] rounded-2xl border border-white/20"
          />
          <button
            type="button"
            onClick={() =>
              shareOrDownloadImage(
                preview.blob,
                `spieltagstipp-${game._id}.png`,
                "Spieltagstipp",
              )
            }
            className="glass-pill glass-interactive mx-auto mt-3 flex min-h-[44px] items-center gap-2 px-5 text-sm font-semibold text-white"
          >
            <ImageDown size={16} />
            Teilen / Speichern
          </button>
        </div>
      )}
    </div>
  );
}
