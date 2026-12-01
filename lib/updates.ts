import "server-only";
import { ObjectId, type Filter } from "mongodb";
import { getDb } from "./db";
import type { FileRef } from "./submission-meta";
import { meantFor, PRIORITY_RANK, type AdminUpdateDTO, type StudentUpdateDTO, type UpdateAudience, type UpdateDTO, type UpdateInput, type UpdatePriority } from "./update-meta";

// Updates (college news for students) and who has read them. Students are only read here, never changed.
type UpdateDoc = {
  _id?: ObjectId;
  title: string;
  message: string;
  priority?: UpdatePriority;
  important?: boolean; // updates saved before priorities existed
  audience: UpdateAudience;
  attachment: FileRef | null;
  postedBy: string;
  postedAt: Date;
  editedAt: Date | null;
  expiresOn?: string | null; // YYYY-MM-DD (Melbourne), the last day it's current
};
type ReadDoc = { studentId: string; updateId: string; readAt: Date };
type StudentFacts = { studentId: string; status: string; createdAt: Date; batchIds: string[] };

let indexesReady: Promise<unknown> | undefined;
async function collections() {
  const db = await getDb();
  const updates = db.collection<UpdateDoc>("studentUpdates");
  const reads = db.collection<ReadDoc>("studentUpdateReads");
  indexesReady ??= Promise.all([
    updates.createIndex({ postedAt: -1 }),
    reads.createIndex({ studentId: 1, updateId: 1 }, { unique: true }),
    reads.createIndex({ updateId: 1 }),
  ]);
  await indexesReady;
  return { db, updates, reads };
}

const ORDER = { postedAt: -1, _id: -1 } as const;
const priorityOf = (d: UpdateDoc): UpdatePriority => d.priority ?? (d.important ? "important" : "normal");
// urgent, then important, then normal — each newest first (the query already sorts by date)
const byPriority = <T extends UpdateDoc>(docs: T[]) => [...docs].sort((a, b) => PRIORITY_RANK[priorityOf(a)] - PRIORITY_RANK[priorityOf(b)]);

const toDTO = (d: UpdateDoc): UpdateDTO => ({
  id: d._id!.toHexString(),
  title: d.title,
  message: d.message,
  priority: priorityOf(d),
  audience: d.audience,
  attachment: d.attachment,
  postedBy: d.postedBy,
  postedAt: d.postedAt.toISOString(),
  editedAt: d.editedAt ? d.editedAt.toISOString() : null,
  expiresOn: d.expiresOn ?? null,
});

// A student's batches: `batchIds`, plus the single `groupId` older records use
async function studentFacts(studentId: string): Promise<StudentFacts | null> {
  const { db } = await collections();
  const d = await db
    .collection<{ studentId: string; status: string; createdAt?: Date; batchIds?: string[]; groupId?: string }>("students")
    .findOne({ studentId }, { projection: { studentId: 1, status: 1, createdAt: 1, batchIds: 1, groupId: 1 } });
  if (!d) return null;
  return { studentId: d.studentId, status: d.status, createdAt: d.createdAt ?? new Date(0), batchIds: [...new Set([...(d.batchIds ?? []), ...(d.groupId ? [d.groupId] : [])])] };
}

// Updates meant for this student
const forStudent = (s: StudentFacts): Filter<UpdateDoc> => ({
  $or: [{ "audience.all": true }, { "audience.batchIds": { $in: s.batchIds } }, { "audience.studentIds": s.studentId }],
});

const asId = (id: string) => (ObjectId.isValid(id) ? new ObjectId(id) : null);

export async function createUpdate(input: UpdateInput & { attachment: FileRef | null }, postedBy: string): Promise<UpdateDTO> {
  const { updates } = await collections();
  const doc: UpdateDoc = {
    title: input.title,
    message: input.message,
    priority: input.priority,
    audience: input.audience,
    attachment: input.attachment,
    postedBy,
    postedAt: new Date(),
    editedAt: null,
    expiresOn: input.expiresOn ?? null,
  };
  const res = await updates.insertOne(doc);
  return toDTO({ ...doc, _id: res.insertedId });
}

// Changes the content and audience; the posted date, who posted it and who has read it stay
export async function editUpdate(id: string, input: UpdateInput & { attachment: FileRef | null }): Promise<UpdateDTO | null> {
  const _id = asId(id);
  if (!_id) return null;
  const { updates } = await collections();
  const doc = await updates.findOneAndUpdate(
    { _id },
    { $set: { title: input.title, message: input.message, priority: input.priority, audience: input.audience, attachment: input.attachment, expiresOn: input.expiresOn ?? null, editedAt: new Date() }, $unset: { important: "" } },
    { returnDocument: "after" },
  );
  return doc ? toDTO(doc) : null;
}

export async function deleteUpdate(id: string): Promise<boolean> {
  const _id = asId(id);
  if (!_id) return false;
  const { updates, reads } = await collections();
  const res = await updates.deleteOne({ _id });
  await reads.deleteMany({ updateId: id });
  return res.deletedCount === 1;
}

export async function getUpdate(id: string): Promise<UpdateDTO | null> {
  const _id = asId(id);
  if (!_id) return null;
  const doc = await (await collections()).updates.findOne({ _id });
  return doc ? toDTO(doc) : null;
}

// Staff list: important first, then newest, with how many active students in the audience have read each.
// Active students and the read records are loaded once and matched in memory (not two queries per update).
// `onlyId`: just that update's row (after saving one).
export async function listUpdatesForAdmin(onlyId?: string): Promise<AdminUpdateDTO[]> {
  const { db, updates, reads } = await collections();
  const one = onlyId ? asId(onlyId) : null;
  if (onlyId && !one) return [];
  const docs = byPriority(await updates.find(one ? { _id: one } : {}).sort(ORDER).toArray());
  if (!docs.length) return [];
  const active = (
    await db
      .collection<{ studentId: string; status: string; batchIds?: string[]; groupId?: string }>("students")
      .find({ status: "Active" }, { projection: { studentId: 1, batchIds: 1, groupId: 1 } })
      .toArray()
  ).map((d) => ({ studentId: d.studentId, batchIds: [...(d.batchIds ?? []), ...(d.groupId ? [d.groupId] : [])] }));
  const readers = new Map<string, Set<string>>();
  for (const r of await reads.find({ updateId: { $in: docs.map((d) => d._id!.toHexString()) } }, { projection: { updateId: 1, studentId: 1 } }).toArray()) {
    if (!readers.has(r.updateId)) readers.set(r.updateId, new Set());
    readers.get(r.updateId)!.add(r.studentId);
  }
  return docs.map((d) => {
    const id = d._id!.toHexString();
    const audience = active.filter((s) => meantFor(d.audience, s));
    const read = readers.get(id);
    return { ...toDTO(d), total: audience.length, seen: read ? audience.filter((s) => read.has(s.studentId)).length : 0 };
  });
}

// A student's list: every update meant for them (also ones from before they joined); "new" = unread and posted
// after their account was made
export async function listUpdatesForStudent(studentId: string): Promise<StudentUpdateDTO[]> {
  const s = await studentFacts(studentId);
  if (!s) return [];
  const { updates, reads } = await collections();
  const docs = byPriority(await updates.find(forStudent(s)).sort(ORDER).toArray());
  const read = new Set((await reads.find({ studentId, updateId: { $in: docs.map((d) => d._id!.toHexString()) } }).toArray()).map((r) => r.updateId));
  return docs.map((d) => ({ ...toDTO(d), isNew: d.postedAt >= s.createdAt && !read.has(d._id!.toHexString()) }));
}

// The badge number: only ids are fetched (it runs on every page change and once a minute)
export async function countUnread(studentId: string): Promise<number> {
  const s = await studentFacts(studentId);
  if (!s) return 0;
  const { updates, reads } = await collections();
  const ids = (await updates.find({ ...forStudent(s), postedAt: { $gte: s.createdAt } }, { projection: { _id: 1 } }).toArray()).map((d) => d._id!.toHexString());
  if (!ids.length) return 0;
  return ids.length - (await reads.countDocuments({ studentId, updateId: { $in: ids } }));
}

export async function markRead(studentId: string, updateIds: string[]) {
  if (!updateIds.length) return;
  const { reads } = await collections();
  const readAt = new Date();
  await reads.bulkWrite(
    [...new Set(updateIds)].map((updateId) => ({
      updateOne: { filter: { studentId, updateId }, update: { $setOnInsert: { studentId, updateId, readAt } }, upsert: true },
    })),
  );
}

export async function studentCanSee(updateId: string, studentId: string): Promise<boolean> {
  const [u, s] = await Promise.all([getUpdate(updateId), studentFacts(studentId)]);
  return !!u && !!s && meantFor(u.audience, s);
}
