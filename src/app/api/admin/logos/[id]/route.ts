import { auth } from "@/auth";
import { dbConnect } from "@/lib/mongodb";
import {
  isPhotoId,
  isStoredId,
  MAX_LOGO_BYTES,
  MAX_PHOTO_BYTES,
  sniffImageType,
} from "@/lib/teamLogos";
import { TeamLogoModel } from "@/models/TeamLogo";

// Club and league logos for the Spieltagstipp story. Only admins can read or store them: these files belong to
// the clubs and the league, so they are not served from /public.

async function requireAdmin() {
  const session = await auth();
  return session?.user?.role === "admin";
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await requireAdmin()))
    return new Response("Nicht autorisiert.", { status: 401 });
  const { id } = await params;
  if (!isStoredId(id))
    return new Response("Unbekanntes Logo.", { status: 404 });

  await dbConnect();
  // lean() returns the stored bytes as a BSON Binary; its .buffer holds them.
  const logo = await TeamLogoModel.findOne({ logoId: id }).lean<{
    contentType: string;
    data: { buffer: Uint8Array };
  } | null>();
  if (!logo) return new Response("Kein Logo gespeichert.", { status: 404 });

  const bytes = Buffer.from(logo.data.buffer);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": logo.contentType,
      // Private: no shared cache may keep it. The admin's browser may reuse it briefly.
      "Cache-Control": "private, max-age=300",
    },
  });
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await requireAdmin()))
    return new Response("Nicht autorisiert.", { status: 401 });
  const { id } = await params;
  if (!isStoredId(id))
    return new Response("Unbekanntes Logo.", { status: 404 });

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length === 0) return new Response("Leere Datei.", { status: 400 });
  const limit = isPhotoId(id) ? MAX_PHOTO_BYTES : MAX_LOGO_BYTES;
  if (bytes.length > limit) {
    return new Response(`Datei ist größer als ${limit / (1024 * 1024)} MB.`, {
      status: 413,
    });
  }
  const contentType = sniffImageType(bytes);
  if (!contentType) {
    return new Response("Nur PNG-, JPEG- oder WebP-Bilder.", { status: 415 });
  }

  await dbConnect();
  await TeamLogoModel.findOneAndUpdate(
    { logoId: id },
    { logoId: id, contentType, data: Buffer.from(bytes) },
    { upsert: true },
  );
  return Response.json({ ok: true, id, contentType, size: bytes.length });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await requireAdmin()))
    return new Response("Nicht autorisiert.", { status: 401 });
  const { id } = await params;
  if (!isStoredId(id))
    return new Response("Unbekanntes Logo.", { status: 404 });

  await dbConnect();
  await TeamLogoModel.deleteOne({ logoId: id });
  return Response.json({ ok: true, id });
}
