import { getSession } from "@/lib/session";
import { countUnread } from "@/lib/updates";

// The number on the student's Updates menu item (fetched by UpdatesBadge)
export async function GET() {
  const session = await getSession();
  if (session?.role !== "student") return Response.json({ error: "Please log in." }, { status: 401 });
  return Response.json({ count: await countUnread(session.sub) }, { headers: { "Cache-Control": "private, no-store" } });
}
