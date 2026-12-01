"use server";

import { requireStudent } from "@/lib/auth";
import { markRead, studentCanSee } from "@/lib/updates";

// The student opened Updates: the updates they were shown are now read (only ones meant for them)
export async function markUpdatesReadAction(ids: string[]): Promise<void> {
  const session = await requireStudent();
  const wanted = [...new Set((Array.isArray(ids) ? ids : []).map(String))].slice(0, 500);
  const allowed: string[] = [];
  for (const id of wanted) if (await studentCanSee(id, session.sub)) allowed.push(id);
  await markRead(session.sub, allowed);
}
