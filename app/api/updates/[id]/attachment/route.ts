import { Readable } from "node:stream";
import type { NextRequest } from "next/server";
import { getUpload } from "@/lib/files";
import { getSession } from "@/lib/session";
import { getUpdate, studentCanSee } from "@/lib/updates";

// The file attached to an update. Admins can always open it; a student only if the update is meant for them.
// (The general /api/files route is not used for these, so its rules stay as they are.)
export async function GET(req: NextRequest, ctx: RouteContext<"/api/updates/[id]/attachment">) {
  const { id } = await ctx.params;
  const session = await getSession();
  if (!session) return new Response("Please log in.", { status: 401 });

  const update = await getUpdate(id);
  const file = update?.attachment ? await getUpload(update.attachment.id) : null;
  if (!update || !file) return new Response("File not found.", { status: 404 });

  const allowed = session.role === "admin" || (session.role === "student" && (await studentCanSee(id, session.sub)));
  if (!allowed) return new Response("You can’t open this file.", { status: 403 });

  const inline = req.nextUrl.searchParams.get("inline") === "1" && (file.contentType === "application/pdf" || file.contentType.startsWith("image/"));
  return new Response(Readable.toWeb(file.open()) as ReadableStream, {
    headers: {
      "Content-Type": file.contentType,
      "Content-Length": String(file.size),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "X-Frame-Options": "SAMEORIGIN",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
