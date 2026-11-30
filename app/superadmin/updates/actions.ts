"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { requireAdmin } from "@/lib/auth";
import { ownedUploads } from "@/lib/files";
import { getBatch } from "@/lib/groups";
import { getStudent } from "@/lib/students";
import { checkUpdate, type AdminUpdateDTO, type UpdateInput } from "@/lib/update-meta";
import { createUpdate, deleteUpdate, editUpdate, getUpdate, listUpdatesForAdmin } from "@/lib/updates";

type Saved = { ok: true; update: AdminUpdateDTO } | { ok: false; error: string };

const refresh = () => {
  revalidatePath("/superadmin/updates");
  revalidatePath("/dashboard", "layout");
};

// Post a new update (id null) or change one. Admin and Super Admin only.
// `attachmentId`: a file the admin uploaded first through /api/files (PDF, JPG or PNG).
export async function saveUpdateAction(id: string | null, input: UpdateInput): Promise<Saved> {
  const admin = await requireAdmin();
  const u = checkUpdate(input);
  if (!u.ok) return u;

  if (u.audience.all !== true) {
    for (const b of u.audience.batchIds) if (!(await getBatch(b))) return { ok: false, error: "A chosen batch no longer exists." };
    for (const s of u.audience.studentIds) if (!(await getStudent(s))) return { ok: false, error: "A chosen student no longer exists." };
  }

  let attachment = null;
  // keeping the file an update already has (any admin may edit any update) needs no new check
  const kept = id ? (await getUpdate(id))?.attachment : null;
  if (u.attachmentId && kept?.id === u.attachmentId) attachment = kept;
  else if (u.attachmentId) {
    [attachment] = await ownedUploads([u.attachmentId], admin.sub);
    if (!attachment) return { ok: false, error: "The attachment couldn’t be added. Upload it again." };
    if (!/\.(pdf|png|jpe?g)$/i.test(attachment.name)) return { ok: false, error: "Attach a PDF, JPG or PNG." };
  }

  const saved = id ? await editUpdate(id, { ...u, attachment }) : await createUpdate({ ...u, attachment }, admin.label);
  if (!saved) return { ok: false, error: "That announcement was already deleted." };
  await logActivity(admin.label, `${id ? "edited" : "posted"} the announcement “${saved.title}”`, "student");
  refresh();
  const [update] = await listUpdatesForAdmin(saved.id);
  return update ? { ok: true, update } : { ok: false, error: "That announcement was already deleted." };
}

export async function deleteUpdateAction(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  if (!(await deleteUpdate(String(id)))) return { ok: false, error: "That announcement was already deleted." };
  await logActivity(admin.label, "deleted an announcement", "student");
  refresh();
  return { ok: true };
}
