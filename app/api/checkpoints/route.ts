// Public, read-only list of active checkpoints for the checkout page.
import { NextResponse } from "next/server";
import { getCheckpoints } from "@/lib/firebase/checkpoints";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const checkpoints = (await getCheckpoints()).filter((checkpoint) => checkpoint.active);
    return NextResponse.json(
      checkpoints.map(({ id, name, gpsUrl, price }) => ({ id, name, gpsUrl, price })),
    );
  } catch {
    return NextResponse.json({ error: "Unable to load checkpoints." }, { status: 502 });
  }
}
