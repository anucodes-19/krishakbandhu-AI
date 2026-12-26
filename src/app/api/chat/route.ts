import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveSession } from "@/lib/auth";
import {
  isGeniffyConfigured,
  loadFarmMemoryBundle,
  saveChatTurnToGeniffy,
} from "@/lib/geniffy";
import { fetchWeatherForDistrict } from "@/lib/weather";
import {
  buildAskMatiProvidedHistory,
  buildAskMatiSystemPrompt,
} from "@/lib/prompts";
import { generateStructuredJson } from "@/lib/ai";
import type { NextActionItem } from "@/lib/types";

const chatSchema = z.object({
  message: z.string().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      }),
    )
    .max(20)
    .optional(),
});

interface MatiChatJson {
  replyBn: string;
  nextAction: NextActionItem;
}

export async function POST(req: Request) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ error: "প্রথমে কৃষক নির্বাচন করুন।" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = chatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "অনুগ্রহ করে একটি বৈধ বার্তা লিখুন।" },
        { status: 400 },
      );
    }

    const geniffyOk = isGeniffyConfigured();
    // Single Geniffy briefing() call inside loadFarmMemoryBundle() using the farmer message cue.
    const [bundle, weather] = await Promise.all([
      geniffyOk
        ? loadFarmMemoryBundle(session.farmerId, {
            briefingCue: parsed.data.message,
            budgetChars: 3500,
          })
        : Promise.resolve(null),
      fetchWeatherForDistrict(session.districtId).catch(() => null),
    ]);

    const briefingText = bundle?.briefingText ?? "";
    const briefingUnavailable = geniffyOk
      ? Boolean(bundle?.briefingUnavailable)
      : true;
    const listUnavailable = geniffyOk
      ? Boolean(bundle?.listUnavailable)
      : true;
    const openSymptoms = (bundle?.symptoms ?? []).filter((s) => s.status === "open");
    const cycloneHistory = bundle?.cycloneRecords ?? [];
    const providedHistory = buildAskMatiProvidedHistory({
      farmerId: session.farmerId,
      farmer: bundle?.profile ?? null,
      geniffyConfigured: geniffyOk,
      briefingText,
      briefingUnavailable,
      listUnavailable,
      retrievalError: bundle?.error ?? null,
      openSymptoms,
      cycloneHistory,
    });

    const systemPrompt = buildAskMatiSystemPrompt({
      farmer: bundle?.profile ?? null,
      briefingText,
      briefingUnavailable,
      weather,
      openSymptoms,
      cycloneHistory,
    });

    const aiRes = await generateStructuredJson<MatiChatJson>({
      systemPrompt,
      userMessage: parsed.data.message,
      history: parsed.data.history,
    });

    if (!aiRes.ok) {
      return NextResponse.json(
        {
          error: aiRes.error,
          code: aiRes.code,
          briefingUsed: briefingText,
          briefingUnavailable,
          providedHistory,
        },
        { status: aiRes.code === "missing_key" ? 503 : 502 },
      );
    }

    const replyBn = aiRes.data.replyBn?.trim() || "আমি এই মুহূর্তে উত্তর তৈরি করতে পারিনি।";
    const nextAction = aiRes.data.nextAction ?? null;

    // Persist farmer conversation + dated next action back to Geniffy
    if (geniffyOk) {
      await saveChatTurnToGeniffy(session.farmerId, {
        userMessage: parsed.data.message,
        assistantReply: replyBn,
        nextAction,
      });
    }

    return NextResponse.json({
      replyBn,
      nextAction,
      briefingUsed: briefingText,
      briefingUnavailable,
      providedHistory,
      savedToGeniffy: geniffyOk,
      weatherSummary: weather
        ? `${weather.current.temperatureC}°C, ${weather.current.conditionBn}`
        : undefined,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `চ্যাট প্রক্রিয়া ব্যর্থ হয়েছে: ${message}` },
      { status: 500 },
    );
  }
}
