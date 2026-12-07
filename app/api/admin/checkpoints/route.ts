import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/firebase/server";
import {
  createCheckpoint,
  deleteCheckpoint,
  getCheckpoints,
  normalizeGpsUrl,
  normalizePrice,
  updateCheckpoint,
} from "@/lib/firebase/checkpoints";

type CheckpointBody = {
  checkpointId?: string;
  name?: string;
  gpsUrl?: string;
  price?: number | string;
  active?: boolean;
};

const unauthorized = () => NextResponse.json({ error: "Unauthorized." }, { status: 401 });

export async function GET() {
  if (!(await getCurrentAdmin())) return unauthorized();
  try {
    return NextResponse.json(await getCheckpoints());
  } catch {
    return NextResponse.json({ error: "Unable to load checkpoints." }, { status: 502 });
  }
}

export async function POST(request: Request) {
  if (!(await getCurrentAdmin())) return unauthorized();
  const body = (await request.json().catch(() => ({}))) as CheckpointBody;
  const name = String(body.name ?? "").trim();
  const gpsUrl = normalizeGpsUrl(body.gpsUrl);
  const price = normalizePrice(body.price ?? 0);
  if (!name) return NextResponse.json({ error: "Checkpoint name is required." }, { status: 400 });
  if (gpsUrl === null)
    return NextResponse.json({ error: "The GPS link must be an http(s) URL." }, { status: 400 });
  if (price === null)
    return NextResponse.json({ error: "Price must be a positive number." }, { status: 400 });
  try {
    const checkpoint = { name, gpsUrl, price, active: body.active !== false };
    const id = await createCheckpoint(checkpoint);
    return NextResponse.json({ id, ...checkpoint });
  } catch {
    return NextResponse.json({ error: "Unable to create checkpoint." }, { status: 502 });
  }
}

export async function PATCH(request: Request) {
  if (!(await getCurrentAdmin())) return unauthorized();
  const body = (await request.json().catch(() => ({}))) as CheckpointBody;
  if (!body.checkpointId)
    return NextResponse.json({ error: "Checkpoint is required." }, { status: 400 });

  const updates: { name?: string; gpsUrl?: string; price?: number; active?: boolean } = {};
  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name) return NextResponse.json({ error: "Checkpoint name is required." }, { status: 400 });
    updates.name = name;
  }
  if (body.gpsUrl !== undefined) {
    const gpsUrl = normalizeGpsUrl(body.gpsUrl);
    if (gpsUrl === null)
      return NextResponse.json({ error: "The GPS link must be an http(s) URL." }, { status: 400 });
    updates.gpsUrl = gpsUrl;
  }
  if (body.price !== undefined) {
    const price = normalizePrice(body.price);
    if (price === null)
      return NextResponse.json({ error: "Price must be a positive number." }, { status: 400 });
    updates.price = price;
  }
  if (body.active !== undefined) updates.active = Boolean(body.active);

  try {
    await updateCheckpoint(body.checkpointId, updates);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unable to update checkpoint." }, { status: 502 });
  }
}

export async function DELETE(request: Request) {
  if (!(await getCurrentAdmin())) return unauthorized();
  const { checkpointId } = (await request.json().catch(() => ({}))) as CheckpointBody;
  if (!checkpointId)
    return NextResponse.json({ error: "Checkpoint is required." }, { status: 400 });
  try {
    await deleteCheckpoint(checkpointId);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unable to delete checkpoint." }, { status: 502 });
  }
}
