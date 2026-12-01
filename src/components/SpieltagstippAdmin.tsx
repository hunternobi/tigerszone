"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ImageDown, ImagePlus, Megaphone, Upload } from "lucide-react";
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
import { LEAGUE_LOGO_ID, LOGO_IDS, isLogoId, logoLabel } from "@/lib/teamLogos";
import { getTeamName } from "@/lib/teams";
import { formatPostDate } from "@/utils/format";
import type { Game } from "@/types";

const DEFAULT_PHOTO = "/images/jubel.jpg";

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
/** The stored logos (club and league): one upload, kept in the database, readable by admins only. */
function LogoManager({
  stored,
  onStored,
}: {
  stored: Set<string>;
  onStored: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  /** Files are matched by their name: "eisbaeren-berlin.png" is the logo of Eisbären Berlin. */
  async function upload(files: File[]) {
    setBusy(true);
    setMessage(null);
    const done: string[] = [];
    const problems: string[] = [];
    for (const file of files) {
      const id = file.name.replace(/\.[^.]+$/, "").toLowerCase();
      if (!isLogoId(id)) {
        problems.push(`${file.name}: Name passt zu keinem Verein`);
        continue;
      }
      const response = await fetch(`/api/admin/logos/${id}`, {
        method: "PUT",
        body: file,
      });
      if (response.ok) {
        done.push(id);
        onStored(id);
      } else {
        problems.push(`${file.name}: ${await response.text()}`);
      }
    }
    setMessage(
      [
        done.length > 0 ? `${done.length} Logo(s) gespeichert.` : "",
        ...problems,
      ]
        .filter(Boolean)
        .join(" "),
    );
    setBusy(false);
    if (input.current) input.current.value = "";
  }

  const missing = LOGO_IDS.filter((id) => !stored.has(id));
  return (
    <details className="group rounded-2xl border border-white/15 bg-white/5 p-3">
      <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 text-sm font-semibold text-white">
        <span>
          Logos ({LOGO_IDS.length - missing.length} von {LOGO_IDS.length}{" "}
          gespeichert)
        </span>
        <span className="text-xs font-normal text-white/60">
          {missing.length === 0 ? "vollständig" : `${missing.length} fehlen`}
        </span>
      </summary>

      <p className="mt-2 text-xs text-white/70">
        Einmal hochladen, dann stehen sie jedem Admin zur Verfügung. Die Dateien
        heißen wie die Vereine, zum Beispiel <code>eisbaeren-berlin.png</code>;
        das Liga-Logo <code>{LEAGUE_LOGO_ID}.png</code>. Du kannst mehrere
        Dateien auf einmal auswählen.
      </p>

      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        className="hidden"
        onChange={(event) => upload([...(event.target.files ?? [])])}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="glass-pill glass-interactive mt-3 flex min-h-[44px] items-center gap-2 px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        <Upload size={16} />
        {busy ? "Wird hochgeladen…" : "Logos auswählen und hochladen"}
      </button>
      {message && <p className="mt-2 text-xs text-white/80">{message}</p>}

      <ul className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
        {LOGO_IDS.map((id) => (
          <li key={id} className="flex items-center gap-2 text-white/85">
            {stored.has(id) ? (
              <Check size={14} className="shrink-0 text-emerald-400" />
            ) : (
              <span className="inline-block w-[14px] shrink-0 text-center text-white/40">
                –
              </span>
            )}
            <span className={stored.has(id) ? "" : "text-white/55"}>
              {logoLabel(id)}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function SpieltagstippAdmin({
  games,
  storedLogoIds,
}: {
  games: Game[];
  storedLogoIds: string[];
}) {
  const upcoming = games.filter(
    (game) => game.competition === "DEL" && game.status === "scheduled",
  );
  const [gameId, setGameId] = useState(upcoming[0]?._id ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [homeLogo, setHomeLogo] = useState<File | null>(null);
  const [awayLogo, setAwayLogo] = useState<File | null>(null);
  const [credit, setCredit] = useState(DEFAULT_CREDIT);
  const [stored, setStored] = useState(() => new Set(storedLogoIds));
  // Changes with every upload, so the browser does not show an old copy of a replaced logo.
  const [logoVersion, setLogoVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; blob: Blob } | null>(
    null,
  );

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

  /** Address of a stored logo, or null if it has not been uploaded (then the club name is drawn). */
  const storedLogoUrl = (id: string) =>
    stored.has(id) ? `/api/admin/logos/${id}?v=${logoVersion}` : null;

  async function create() {
    if (!game) return;
    const variant = storyVariantFor(game.homeTeamId, game.awayTeamId);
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
      const [photoImage, home, away, league, overlay] = await Promise.all([
        fromFile(photo, DEFAULT_PHOTO),
        fromFile(homeLogo, storedLogoUrl(game.homeTeamId)),
        fromFile(awayLogo, storedLogoUrl(game.awayTeamId)),
        fromFile(null, storedLogoUrl(LEAGUE_LOGO_ID)),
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
        Ankündigung für das nächste Spiel im Stil &bdquo;Wer richtig tippt, wird
        in der Story markiert&ldquo;.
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

        <p className="text-xs text-white/70">
          Design:{" "}
          <strong className="text-white">
            {storyVariantFor(game.homeTeamId, game.awayTeamId) === "derby"
              ? "Doppelte Punkte (München, Augsburg, Nürnberg, Ingolstadt)"
              : "Standard"}
          </strong>
        </p>

        <div className="grid gap-2 sm:grid-cols-3">
          <PickFile label="Foto wählen" file={photo} onPick={setPhoto} />
          <PickFile label="Logo Heim" file={homeLogo} onPick={setHomeLogo} />
          <PickFile label="Logo Gast" file={awayLogo} onPick={setAwayLogo} />
        </div>
        <p className="text-xs text-white/60">
          Ohne Auswahl wird ein Foto der Seite genommen. Die Logos der Vereine
          und der Liga kommen aus dem Speicher unten; fehlt eins, steht der
          Vereinsname bzw. nichts an der Stelle. &bdquo;Logo Heim&ldquo; und
          &bdquo;Logo Gast&ldquo; ersetzen sie nur für diese eine Story.
        </p>

        <LogoManager
          stored={stored}
          onStored={(id) => {
            setStored((current) => new Set(current).add(id));
            setLogoVersion((version) => version + 1);
          }}
        />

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
