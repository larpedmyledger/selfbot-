import { VoiceMonitorBot } from "./discord-bot";
import { getBotSettings } from "./storage";
import type { BotState, BotStatus } from "./types";

const globalForBot = globalThis as typeof globalThis & {
  __discordBotManager?: BotManager;
};

class BotManager {
  private bot: VoiceMonitorBot | null = null;
  private status: BotStatus = "stopped";
  private message = "Bot is not running";
  private inVoiceChannel = false;
  private targetUserPresent = false;
  private lastUpdated = new Date().toISOString();
  private startPromise: Promise<void> | null = null;

  getState(): BotState {
    return {
      status: this.status,
      message: this.message,
      inVoiceChannel: this.inVoiceChannel,
      targetUserPresent: this.targetUserPresent,
      lastUpdated: this.lastUpdated,
    };
  }

  async ensureRunning(): Promise<BotState> {
    const settings = await getBotSettings();

    if (!settings) {
      this.setState("stopped", "No configuration saved yet");
      return this.getState();
    }

    if (this.bot && this.status === "running") {
      return this.getState();
    }

    if (this.startPromise) {
      await this.startPromise;
      return this.getState();
    }

    this.startPromise = this.startBot(settings);

    try {
      await this.startPromise;
    } finally {
      this.startPromise = null;
    }

    return this.getState();
  }

  async restart(): Promise<BotState> {
    await this.stop();
    return this.ensureRunning();
  }

  async stop(): Promise<void> {
    if (this.bot) {
      await this.bot.stop();
      this.bot = null;
    }

    this.setState("stopped", "Bot stopped");
  }

  private async startBot(
    settings: NonNullable<Awaited<ReturnType<typeof getBotSettings>>>,
  ): Promise<void> {
    this.setState("starting", "Connecting to Discord...");

    try {
      const bot = new VoiceMonitorBot(settings);

      bot.onStateChange = (state) => {
        this.inVoiceChannel = state.inVoiceChannel;
        this.targetUserPresent = state.targetUserPresent;
        this.setState("running", state.message);
      };

      await bot.start();
      this.bot = bot;

      const snapshot = bot.getSnapshot();
      this.inVoiceChannel = snapshot.inVoiceChannel;
      this.targetUserPresent = snapshot.targetUserPresent;
      this.setState("running", "Bot is monitoring the voice channel");
    } catch (error) {
      this.bot = null;
      const errorMessage =
        error instanceof Error ? error.message : "Failed to start bot";
      this.setState("error", errorMessage);
      throw error;
    }
  }

  private setState(status: BotStatus, message: string): void {
    this.status = status;
    this.message = message;
    this.lastUpdated = new Date().toISOString();
  }
}

export function getBotManager(): BotManager {
  if (!globalForBot.__discordBotManager) {
    globalForBot.__discordBotManager = new BotManager();
  }

  return globalForBot.__discordBotManager;
}

export async function ensureBotRunning(): Promise<BotState> {
  return getBotManager().ensureRunning();
}

export async function restartBot(): Promise<BotState> {
  return getBotManager().restart();
}
