import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveSession } from "@/lib/auth";
import { forgetFarmerSpace, isGeniffyConfigured } from "@/lib/geniffy";

const forgetSchema = z.object({
  confirm: z.literal(true),
});

export async function POST(req: Request) {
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
    const parsed = forgetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "নিশ্চিতকরণ প্রয়োজন।" }, { status: 400 });
    }

    await forgetFarmerSpace(session.farmerId);
    return NextResponse.json({ ok: true, forgottenSpace: session.farmerId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `স্মৃতি মুছে ফেলা যায়নি: ${message}` },
      { status: 500 },
    );
  }
}
