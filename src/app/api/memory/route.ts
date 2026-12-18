import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveSession } from "@/lib/auth";
import {
  correctFarmerMemory,
  deleteFarmerMemory,
  isGeniffyConfigured,
  loadFarmMemoryBundle,
} from "@/lib/geniffy";

const correctSchema = z.object({
  memoryId: z.number().int().positive(),
  text: z.string().min(3).max(1500),
});

const deleteSchema = z.object({
  memoryId: z.number().int().positive(),
});

export async function GET() {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ error: "প্রথমে কৃষক নির্বাচন করুন।" }, { status: 401 });
  }

  try {
    const bundle = await loadFarmMemoryBundle(session.farmerId);
    return NextResponse.json(bundle);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `Geniffy স্মৃতি পড়া যায়নি: ${message}` },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ error: "প্রথমে কৃষক নির্বাচন করুন।" }, { status: 401 });
  }
  if (!isGeniffyConfigured()) {
    return NextResponse.json(
      { error: "Geniffy API key কনফিগার করা নেই (.env.local-এ GENIFFY_API_KEY যোগ করুন)।" },
      { status: 503 },
    );
  }

  try {
    const body = await req.json();
    const parsed = correctSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "সঠিক স্মৃতি আইডি ও সংশোধিত তথ্য দিন।" },
        { status: 400 },
      );
    }

    const result = await correctFarmerMemory(
      session.farmerId,
      parsed.data.memoryId,
      parsed.data.text.trim(),
    );
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `স্মৃতি সংশোধন ব্যর্থ হয়েছে: ${message}` },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ error: "প্রথমে কৃষক নির্বাচন করুন।" }, { status: 401 });
  }
  if (!isGeniffyConfigured()) {
    return NextResponse.json(
      { error: "Geniffy API key কনফিগার করা নেই (.env.local-এ GENIFFY_API_KEY যোগ করুন)।" },
      { status: 503 },
    );
  }

  try {
    const body = await req.json();
    const parsed = deleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "সঠিক স্মৃতি আইডি দিন।" }, { status: 400 });
    }

    await deleteFarmerMemory(session.farmerId, parsed.data.memoryId);
    return NextResponse.json({ ok: true, deletedId: parsed.data.memoryId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `স্মৃতি মুছে ফেলা যায়নি: ${message}` },
      { status: 500 },
    );
  }
}
