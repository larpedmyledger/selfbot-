import { Redis } from "@upstash/redis";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { decrypt, encrypt } from "./encryption";
import type { BotSettings, PublicSettings, StoredSettings } from "./types";

const SETTINGS_KEY = "discord-bot:settings";
const LOCAL_DATA_DIR = path.join(process.cwd(), ".data");
const LOCAL_SETTINGS_PATH = path.join(LOCAL_DATA_DIR, "settings.json");

function getRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    return null;
  }

  return new Redis({ url, token });
}

async function readStoredSettings(): Promise<StoredSettings | null> {
  const redis = getRedis();

  if (redis) {
    return redis.get<StoredSettings>(SETTINGS_KEY);
  }

  try {
    const raw = await readFile(LOCAL_SETTINGS_PATH, "utf8");
    return JSON.parse(raw) as StoredSettings;
  } catch {
    return null;
  }
}

async function writeStoredSettings(settings: StoredSettings): Promise<void> {
  const redis = getRedis();

  if (redis) {
    await redis.set(SETTINGS_KEY, settings);
    return;
  }

  await mkdir(LOCAL_DATA_DIR, { recursive: true });
  await writeFile(LOCAL_SETTINGS_PATH, JSON.stringify(settings, null, 2), "utf8");
}

export async function saveSettings(
  settings: Partial<BotSettings> & {
    targetUserId: string;
    voiceChannelId: string;
  },
): Promise<PublicSettings> {
  const existing = await readStoredSettings();

  let encryptedToken = existing?.encryptedToken ?? "";

  if (settings.botToken) {
    encryptedToken = encrypt(settings.botToken);
  }

  if (!encryptedToken) {
    throw new Error("Bot token is required.");
  }

  const stored: StoredSettings = {
    encryptedToken,
    targetUserId: settings.targetUserId.trim(),
    voiceChannelId: settings.voiceChannelId.trim(),
    updatedAt: new Date().toISOString(),
  };

  await writeStoredSettings(stored);
  return toPublicSettings(stored);
}

export async function getPublicSettings(): Promise<PublicSettings | null> {
  const stored = await readStoredSettings();
  return stored ? toPublicSettings(stored) : null;
}

export async function getBotSettings(): Promise<BotSettings | null> {
  const stored = await readStoredSettings();

  if (!stored) {
    return null;
  }

  return {
    botToken: decrypt(stored.encryptedToken),
    targetUserId: stored.targetUserId,
    voiceChannelId: stored.voiceChannelId,
  };
}

function toPublicSettings(stored: StoredSettings): PublicSettings {
  return {
    hasToken: Boolean(stored.encryptedToken),
    targetUserId: stored.targetUserId,
    voiceChannelId: stored.voiceChannelId,
    updatedAt: stored.updatedAt,
  };
}
