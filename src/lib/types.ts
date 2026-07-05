export interface BotSettings {
  botToken: string;
  targetUserId: string;
  voiceChannelId: string;
}

export interface StoredSettings {
  encryptedToken: string;
  targetUserId: string;
  voiceChannelId: string;
  updatedAt: string;
}

export interface PublicSettings {
  hasToken: boolean;
  targetUserId: string;
  voiceChannelId: string;
  updatedAt: string | null;
}

export type BotStatus = "stopped" | "starting" | "running" | "error";

export interface BotState {
  status: BotStatus;
  message: string;
  inVoiceChannel: boolean;
  targetUserPresent: boolean;
  lastUpdated: string;
}
