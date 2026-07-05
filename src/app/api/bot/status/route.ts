import { NextResponse } from "next/server";
import { ensureBotRunning, getBotManager } from "@/lib/bot-manager";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const state = await ensureBotRunning();
    return NextResponse.json({ bot: state });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to get bot status";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await getBotManager().stop();
    return NextResponse.json({ message: "Bot stopped." });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to stop bot";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
