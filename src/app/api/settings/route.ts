import { NextResponse } from "next/server";
import { getPublicSettings, getBotSettings, saveSettings } from "@/lib/storage";
import { restartBot } from "@/lib/bot-manager";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getPublicSettings();
    return NextResponse.json({ settings });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const botToken = body.botToken
      ? String(body.botToken).trim()
      : undefined;
    const targetUserId = String(body.targetUserId ?? "").trim();
    const voiceChannelId = String(body.voiceChannelId ?? "").trim();

    if (!targetUserId || !voiceChannelId) {
      return NextResponse.json(
        { error: "Target user ID and voice channel ID are required." },
        { status: 400 },
      );
    }

    if (!botToken) {
      const existing = await getBotSettings();
      if (!existing) {
        return NextResponse.json(
          { error: "Bot token is required for the initial setup." },
          { status: 400 },
        );
      }
    }

    if (!/^\d{17,20}$/.test(targetUserId)) {
      return NextResponse.json(
        { error: "Target user ID must be a valid Discord snowflake." },
        { status: 400 },
      );
    }

    if (!/^\d{17,20}$/.test(voiceChannelId)) {
      return NextResponse.json(
        { error: "Voice channel ID must be a valid Discord snowflake." },
        { status: 400 },
      );
    }

    const settings = await saveSettings({
      botToken,
      targetUserId,
      voiceChannelId,
    });

    const botState = await restartBot();

    return NextResponse.json({
      settings,
      bot: botState,
      message: "Settings saved and bot started.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
