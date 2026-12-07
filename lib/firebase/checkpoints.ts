import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getFirebaseAdminApp } from "@/lib/firebase/admin";

/** A pickup place customers can choose at checkout ("checkpoint" delivery). */
export type Checkpoint = {
  id: string;
  name: string;
  /** Optional map link (Google Maps, etc.). Empty string when not set. */
  gpsUrl: string;
  price: number;
  active: boolean;
};

const COLLECTION = "delivery_checkpoints";

function db() {
  const app = getFirebaseAdminApp();
  if (!app) throw new Error("Firebase Admin is not configured.");
  return getFirestore(app);
}

function checkpointFrom(id: string, data: FirebaseFirestore.DocumentData): Checkpoint {
  return {
    id,
    name: String(data.name ?? ""),
    gpsUrl: String(data.gpsUrl ?? ""),
    price: Number(data.price) || 0,
    active: data.active !== false,
  };
}

/** Accepts an empty value or an http(s) URL; returns the cleaned URL, or null if invalid. */
export function normalizeGpsUrl(value: unknown): string | null {
  const text = String(value ?? "").trim();
  if (!text) return "";
  try {
    const url = new URL(text);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function normalizePrice(value: unknown): number | null {
  const price = Number(value);
  return Number.isFinite(price) && price >= 0 ? Math.round(price) : null;
}

export async function getCheckpoints(): Promise<Checkpoint[]> {
  const snapshot = await db().collection(COLLECTION).get();
  return snapshot.docs
    .map((doc) => checkpointFrom(doc.id, doc.data()))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getCheckpointById(id: string): Promise<Checkpoint | undefined> {
  if (!id) return undefined;
  const snapshot = await db().collection(COLLECTION).doc(id).get();
  return snapshot.exists ? checkpointFrom(snapshot.id, snapshot.data()!) : undefined;
}

export async function createCheckpoint(checkpoint: Omit<Checkpoint, "id">) {
  const ref = db().collection(COLLECTION).doc();
  await ref.set({
    ...checkpoint,
    created_at: FieldValue.serverTimestamp(),
    updated_at: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

export async function updateCheckpoint(id: string, updates: Partial<Omit<Checkpoint, "id">>) {
  await db()
    .collection(COLLECTION)
    .doc(id)
    .set({ ...updates, updated_at: FieldValue.serverTimestamp() }, { merge: true });
}

export async function deleteCheckpoint(id: string) {
  await db().collection(COLLECTION).doc(id).delete();
}
