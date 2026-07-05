export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureBotRunning } = await import("./src/lib/bot-manager");
    ensureBotRunning().catch((error) => {
      console.error("Failed to auto-start Discord bot:", error);
    });
  }
}
