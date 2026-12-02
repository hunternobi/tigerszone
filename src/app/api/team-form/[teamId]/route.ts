import { getDelForm, hasDelForm } from "@/lib/delForm";

// The last results of an opponent for the form pop-up in the tip list. Public: they are plain match results,
// and only the known DEL clubs can be asked for, each loaded from penny-del.org at most once a day.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ teamId: string }> },
) {
  const { teamId } = await params;
  if (!hasDelForm(teamId))
    return new Response("Unbekanntes Team.", { status: 404 });

  const entries = await getDelForm(teamId);
  if (!entries)
    return new Response("Ergebnisse gerade nicht verfügbar.", { status: 502 });
  return Response.json({ entries });
}
