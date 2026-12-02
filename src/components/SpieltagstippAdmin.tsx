"use client";

import { useRef, useState } from "react";
import { ImageDown, Megaphone, Trash2, Upload } from "lucide-react";
import CustomSelect from "@/components/CustomSelect";
import { shareOrDownloadImage } from "@/lib/shareOrDownloadImage";
import {
  DEFAULT_CREDIT,
  OVERLAY_SRC,
  loadImage,
  loadImageOrNull,
  renderSpieltagstipp,
  storyVariantFor,
} from "@/lib/spieltagstippStory";
import {
  LEAGUE_LOGO_ID,
  LOGO_IDS,
  PHOTO_IDS,
  isLogoId,
  logoLabel,
} from "@/lib/teamLogos";
import { getTeamName } from "@/lib/teams";
import { formatPostDate } from "@/utils/format";
import type { Game } from "@/types";

const DEFAULT_PHOTO = "/images/jubel.jpg";

/** A photo shrunk to at most 2000 px (JPEG), so any original fits the upload limit. */
async function shrinkPhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const scale = Math.min(
      1,
      2000 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    canvas
      .getContext("2d")
      ?.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9),
    );
    if (!blob) throw new Error("Foto konnte nicht verkleinert werden.");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Instagram story "Spieltagstipp" for a game: choose the game, upload the logos (and background photos) once, export.
 * Logos and the background photo follow the game by themselves.
 */
export default function SpieltagstippAdmin({
  games,
  storedLogoIds,
}: {
  games: Game[];
  storedLogoIds: string[];
}) {
  // Only games still ahead: a played game stays "scheduled" until its result is entered, so the status alone
  // would keep an old game at the top. The first one is the next game and is preselected.
  const [now] = useState(() => Date.now());
  const upcoming = games.filter(
    (game) =>
      game.competition === "DEL" &&
      game.status === "scheduled" &&
      new Date(game.kickoff).getTime() > now,
  );
  const [gameId, setGameId] = useState(upcoming[0]?._id ?? "");
  const [stored, setStored] = useState(() => new Set(storedLogoIds));
  // Changes with every upload, so the browser does not show an old copy of a replaced picture.
  const [version, setVersion] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const game = upcoming.find((candidate) => candidate._id === gameId);
  if (!game) {
    return (
      <p className="glass-panel-sm p-4 text-sm text-white">
        Kein kommendes Spiel vorhanden.
      </p>
    );
  }

  const storedUrl = (id: string) =>
    stored.has(id) ? `/api/admin/logos/${id}?v=${version}` : null;
  const photos = PHOTO_IDS.filter((id) => stored.has(id));
  const logoCount = LOGO_IDS.filter((id) => stored.has(id)).length;
  const missing = [game.homeTeamId, game.awayTeamId, LEAGUE_LOGO_ID].filter(
    (id) => !stored.has(id),
  );

  /** Logos are matched by their file name (eisbaeren-berlin.png); every other picture is a background photo. */
  async function upload(files: File[]) {
    setUploading(true);
    setMessage(null);
    const added = new Set<string>();
    const problems: string[] = [];
    const freePhotoSlots = PHOTO_IDS.filter((id) => !stored.has(id));
    let logos = 0;
    let photoCount = 0;

    for (const file of files) {
      const name = file.name.replace(/\.[^.]+$/, "").toLowerCase();
      try {
        let id: string;
        let body: Blob = file;
        let isLogo = false;
        if (isLogoId(name)) {
          id = name;
          isLogo = true;
        } else {
          const slot = freePhotoSlots.shift();
          if (!slot) throw new Error("alle 8 Foto-Plätze sind belegt");
          id = slot;
          body = await shrinkPhoto(file).catch(() => {
            throw new Error("kein lesbares Bild");
          });
        }
        const response = await fetch(`/api/admin/logos/${id}`, {
          method: "PUT",
          body,
        });
        if (!response.ok) throw new Error(await response.text());
        added.add(id);
        if (isLogo) logos += 1;
        else photoCount += 1;
      } catch (err) {
        problems.push(
          `${file.name}: ${err instanceof Error ? err.message : "Fehler"}`,
        );
      }
    }

    if (added.size > 0) {
      setStored((current) => new Set([...current, ...added]));
      setVersion((current) => current + 1);
    }
    setMessage(
      [
        added.size > 0
          ? `Gespeichert: ${logos} Logo(s), ${photoCount} Foto(s).`
          : "",
        ...problems,
      ]
        .filter(Boolean)
        .join(" "),
    );
    setUploading(false);
    if (input.current) input.current.value = "";
  }

  async function removePhotos() {
    await Promise.all(
      photos.map((id) => fetch(`/api/admin/logos/${id}`, { method: "DELETE" })),
    );
    setStored((current) => {
      const next = new Set(current);
      photos.forEach((id) => next.delete(id));
      return next;
    });
    setVersion((current) => current + 1);
  }

  async function exportStory() {
    if (!game) return;
    setError(null);
    setExporting(true);
    try {
      const variant = storyVariantFor(game.homeTeamId, game.awayTeamId);
      // The same game always gets the same photo, different games get different ones.
      const photo = photos.length
        ? photos[
            [...game._id].reduce((sum, char) => sum + char.charCodeAt(0), 0) %
              photos.length
          ]
        : null;
      const load = (url: string | null) => (url ? loadImageOrNull(url) : null);
      const [photoImage, home, away, league, overlay] = await Promise.all([
        loadImageOrNull(photo ? storedUrl(photo)! : DEFAULT_PHOTO),
        load(storedUrl(game.homeTeamId)),
        load(storedUrl(game.awayTeamId)),
        load(storedUrl(LEAGUE_LOGO_ID)),
        loadImage(OVERLAY_SRC[variant]),
      ]);
      if (!photoImage) throw new Error("Foto konnte nicht geladen werden.");

      const canvas = await renderSpieltagstipp({
        photo: photoImage,
        homeName: getTeamName(game.homeTeamId),
        awayName: getTeamName(game.awayTeamId),
        homeLogo: home,
        awayLogo: away,
        leagueLogo: league,
        overlay,
        variant,
        credit: DEFAULT_CREDIT,
      });
      const blob: Blob | null = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/png"),
      );
      if (!blob) throw new Error("Bild konnte nicht erstellt werden.");
      await shareOrDownloadImage(
        blob,
        `spieltagstipp-${game._id}.png`,
        "Spieltagstipp",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export fehlgeschlagen.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="glass-panel p-4 sm:p-6">
      <div className="flex items-center gap-2">
        <Megaphone size={20} className="shrink-0 text-tigers-secondary" />
        <h3 className="text-lg font-bold text-white">Spieltagstipp (Story)</h3>
      </div>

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

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={input}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(event) => upload([...(event.target.files ?? [])])}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => input.current?.click()}
            className="glass-pill glass-interactive flex min-h-[44px] items-center gap-2 px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            <Upload size={16} />
            {uploading ? "Wird hochgeladen…" : "Logos hochladen"}
          </button>
          <span className="text-xs text-white/70">
            {logoCount} von {LOGO_IDS.length} Logos
            {photos.length > 0 &&
              ` · ${photos.length} Hintergrundfoto${photos.length === 1 ? "" : "s"}`}
          </span>
          {photos.length > 0 && (
            <button
              type="button"
              onClick={removePhotos}
              className="flex min-h-[44px] items-center gap-1 text-xs text-white/60 underline"
            >
              <Trash2 size={12} />
              Fotos entfernen
            </button>
          )}
        </div>
        {message && <p className="text-xs text-white/80">{message}</p>}
        {missing.length > 0 && (
          <p className="text-xs text-amber-200">
            Für dieses Spiel fehlen noch: {missing.map(logoLabel).join(", ")}
          </p>
        )}

        <button
          type="button"
          onClick={exportStory}
          disabled={exporting}
          className="glass-pill glass-interactive flex min-h-[44px] items-center gap-2 px-5 text-sm font-semibold text-white disabled:opacity-50"
        >
          <ImageDown size={16} />
          {exporting ? "Wird erstellt…" : "Als Story exportieren"}
        </button>
        {error && <p className="text-xs text-red-400">{error}</p>}
      </div>
    </div>
  );
}
