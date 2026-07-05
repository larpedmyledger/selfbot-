import {
  getVoiceConnection,
  joinVoiceChannel,
  VoiceConnectionStatus,
} from "@discordjs/voice";
import {
  ChannelType,
  Client,
  Events,
  GatewayIntentBits,
  type VoiceBasedChannel,
  type VoiceState,
} from "discord.js";
import type { BotSettings } from "./types";

export class VoiceMonitorBot {
  private client: Client | null = null;
  private settings: BotSettings;
  private guildId: string | null = null;
  private isJoining = false;
  private isLeaving = false;

  onStateChange?: (state: {
    inVoiceChannel: boolean;
    targetUserPresent: boolean;
    message: string;
  }) => void;

  constructor(settings: BotSettings) {
    this.settings = settings;
  }

  async start(): Promise<void> {
    if (this.client) {
      await this.stop();
    }

    this.client = new Client({
      intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
    });

    this.client.on(Events.ClientReady, async () => {
      this.emitState("Bot connected to Discord");
      await this.syncVoiceState();
    });

    this.client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
      await this.handleVoiceStateUpdate(oldState, newState);
    });

    this.client.on(Events.Error, (error) => {
      console.error("Discord client error:", error);
      this.emitState(`Discord error: ${error.message}`);
    });

    await this.client.login(this.settings.botToken);
  }

  async stop(): Promise<void> {
    if (!this.client) {
      return;
    }

    const guildId = this.guildId;
    if (guildId) {
      getVoiceConnection(guildId)?.destroy();
    }

    this.client.removeAllListeners();
    await this.client.destroy();
    this.client = null;
    this.guildId = null;
  }

  getSnapshot() {
    return {
      inVoiceChannel: this.isBotInTargetChannel(),
      targetUserPresent: this.isTargetUserInChannel(),
    };
  }

  private async handleVoiceStateUpdate(
    oldState: VoiceState,
    newState: VoiceState,
  ): Promise<void> {
    const channelId = this.settings.voiceChannelId;
    const targetUserId = this.settings.targetUserId;

    const affectsChannel =
      oldState.channelId === channelId || newState.channelId === channelId;
    const affectsTarget =
      oldState.id === targetUserId || newState.id === targetUserId;

    if (!affectsChannel && !affectsTarget) {
      return;
    }

    await this.syncVoiceState();
  }

  private async syncVoiceState(): Promise<void> {
    if (!this.client?.isReady()) {
      return;
    }

    const channel = await this.getTargetChannel();
    if (!channel) {
      this.emitState("Voice channel not found. Check the channel ID.");
      return;
    }

    this.guildId = channel.guild.id;

    if (this.isTargetUserInChannel()) {
      await this.leaveVoiceChannel();
      this.emitState("Target user joined — bot left the voice channel");
      return;
    }

    await this.joinVoiceChannel(channel);
    this.emitState("Target user not in channel — bot joined the voice channel");
  }

  private async getTargetChannel(): Promise<VoiceBasedChannel | null> {
    if (!this.client?.isReady()) {
      return null;
    }

    try {
      const channel = await this.client.channels.fetch(
        this.settings.voiceChannelId,
      );

      if (
        !channel ||
        (channel.type !== ChannelType.GuildVoice &&
          channel.type !== ChannelType.GuildStageVoice)
      ) {
        return null;
      }

      return channel;
    } catch (error) {
      console.error("Failed to fetch voice channel:", error);
      return null;
    }
  }

  private isTargetUserInChannel(): boolean {
    const channel = this.client?.channels.cache.get(
      this.settings.voiceChannelId,
    );

    if (
      !channel ||
      (channel.type !== ChannelType.GuildVoice &&
        channel.type !== ChannelType.GuildStageVoice)
    ) {
      return false;
    }

    return channel.members.has(this.settings.targetUserId);
  }

  private isBotInTargetChannel(): boolean {
    if (!this.client?.user) {
      return false;
    }

    const guildId = this.guildId;
    if (!guildId) {
      return false;
    }

    const botVoiceState = this.client.guilds.cache
      .get(guildId)
      ?.voiceStates.cache.get(this.client.user.id);

    return botVoiceState?.channelId === this.settings.voiceChannelId;
  }

  private async joinVoiceChannel(channel: VoiceBasedChannel): Promise<void> {
    if (this.isBotInTargetChannel() || this.isJoining) {
      return;
    }

    this.isJoining = true;

    try {
      const existing = getVoiceConnection(channel.guild.id);
      if (existing) {
        existing.destroy();
      }

      const connection = joinVoiceChannel({
        channelId: channel.id,
        guildId: channel.guild.id,
        adapterCreator: channel.guild.voiceAdapterCreator,
        selfDeaf: false,
        selfMute: true,
      });

      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error("Voice connection timed out"));
        }, 15_000);

        connection.on(VoiceConnectionStatus.Ready, () => {
          clearTimeout(timeout);
          resolve();
        });

        connection.on(VoiceConnectionStatus.Disconnected, () => {
          clearTimeout(timeout);
          reject(new Error("Voice connection disconnected"));
        });
      });
    } catch (error) {
      console.error("Failed to join voice channel:", error);
    } finally {
      this.isJoining = false;
    }
  }

  private async leaveVoiceChannel(): Promise<void> {
    if (!this.isBotInTargetChannel() || this.isLeaving) {
      return;
    }

    this.isLeaving = true;

    try {
      const guildId = this.guildId;
      if (guildId) {
        getVoiceConnection(guildId)?.destroy();
      }
    } catch (error) {
      console.error("Failed to leave voice channel:", error);
    } finally {
      this.isLeaving = false;
    }
  }

  private emitState(message: string): void {
    this.onStateChange?.({
      inVoiceChannel: this.isBotInTargetChannel(),
      targetUserPresent: this.isTargetUserInChannel(),
      message,
    });
  }
}
