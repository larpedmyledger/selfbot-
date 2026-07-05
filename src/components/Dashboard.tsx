"use client";

import { FormEvent, useEffect, useState } from "react";
import type { BotState, PublicSettings } from "@/lib/types";

interface SettingsResponse {
  settings: PublicSettings | null;
}

interface SaveResponse {
  settings: PublicSettings;
  bot: BotState;
  message: string;
}

interface StatusResponse {
  bot: BotState;
}

const statusColors: Record<BotState["status"], string> = {
  stopped: "bg-zinc-500",
  starting: "bg-amber-500",
  running: "bg-emerald-500",
  error: "bg-red-500",
};

export default function Dashboard() {
  const [botToken, setBotToken] = useState("");
  const [targetUserId, setTargetUserId] = useState("");
  const [voiceChannelId, setVoiceChannelId] = useState("");
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [bot, setBot] = useState<BotState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchData() {
      try {
        const [settingsRes, statusRes] = await Promise.all([
          fetch("/api/settings"),
          fetch("/api/bot/status"),
        ]);

        if (!settingsRes.ok || !statusRes.ok) {
          throw new Error("Failed to load dashboard data");
        }

        const settingsData = (await settingsRes.json()) as SettingsResponse;
        const statusData = (await statusRes.json()) as StatusResponse;

        if (!active) {
          return;
        }

        setSettings(settingsData.settings);
        setBot(statusData.bot);

        if (settingsData.settings) {
          setTargetUserId(settingsData.settings.targetUserId);
          setVoiceChannelId(settingsData.settings.voiceChannelId);
        }
      } catch (loadError) {
        if (!active) {
          return;
        }

        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load dashboard",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void fetchData();
    const interval = setInterval(() => {
      void fetchData();
    }, 5000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          botToken: botToken || undefined,
          targetUserId,
          voiceChannelId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Failed to save settings");
      }

      const result = data as SaveResponse;
      setSettings(result.settings);
      setBot(result.bot);
      setBotToken("");
      setSuccess(result.message);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Failed to save settings",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#1e1f22] text-[#dbdee1]">
        <p className="text-lg">Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#1e1f22] text-[#dbdee1]">
      <div className="mx-auto max-w-2xl px-6 py-12">
        <header className="mb-10">
          <div className="mb-2 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#5865f2] text-lg font-bold text-white">
              D
            </div>
            <h1 className="text-2xl font-semibold text-white">
              Discord Voice Bot
            </h1>
          </div>
          <p className="text-[#b5bac1]">
            Configure your bot to monitor a voice channel. The bot joins when
            your target user is away and leaves as soon as they join.
          </p>
        </header>

        {bot && (
          <section className="mb-8 rounded-xl border border-[#3f4147] bg-[#2b2d31] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-[#b5bac1]">
                Bot Status
              </h2>
              <span className="flex items-center gap-2 text-sm">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${statusColors[bot.status]}`}
                />
                <span className="capitalize text-white">{bot.status}</span>
              </span>
            </div>
            <p className="mb-4 text-sm text-[#dbdee1]">{bot.message}</p>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-[#1e1f22] p-3">
                <p className="text-[#b5bac1]">Bot in voice channel</p>
                <p className="font-medium text-white">
                  {bot.inVoiceChannel ? "Yes" : "No"}
                </p>
              </div>
              <div className="rounded-lg bg-[#1e1f22] p-3">
                <p className="text-[#b5bac1]">Target user present</p>
                <p className="font-medium text-white">
                  {bot.targetUserPresent ? "Yes" : "No"}
                </p>
              </div>
            </div>
          </section>
        )}

        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#3f4147] bg-[#2b2d31] p-6"
        >
          <h2 className="mb-6 text-lg font-semibold text-white">
            Configuration
          </h2>

          <div className="space-y-5">
            <div>
              <label
                htmlFor="botToken"
                className="mb-1.5 block text-sm font-medium text-[#b5bac1]"
              >
                Discord Bot Token
              </label>
              <input
                id="botToken"
                type="password"
                value={botToken}
                onChange={(event) => setBotToken(event.target.value)}
                placeholder={
                  settings?.hasToken
                    ? "•••••••••••••••• (saved — enter to replace)"
                    : "Paste your bot token"
                }
                className="w-full rounded-lg border border-[#3f4147] bg-[#1e1f22] px-4 py-2.5 text-white placeholder-[#6d6f78] outline-none focus:border-[#5865f2] focus:ring-1 focus:ring-[#5865f2]"
              />
              <p className="mt-1.5 text-xs text-[#6d6f78]">
                Stored encrypted. Never sent back to the browser.
              </p>
            </div>

            <div>
              <label
                htmlFor="targetUserId"
                className="mb-1.5 block text-sm font-medium text-[#b5bac1]"
              >
                Target User Discord ID
              </label>
              <input
                id="targetUserId"
                type="text"
                value={targetUserId}
                onChange={(event) => setTargetUserId(event.target.value)}
                placeholder="e.g. 123456789012345678"
                required
                className="w-full rounded-lg border border-[#3f4147] bg-[#1e1f22] px-4 py-2.5 text-white placeholder-[#6d6f78] outline-none focus:border-[#5865f2] focus:ring-1 focus:ring-[#5865f2]"
              />
            </div>

            <div>
              <label
                htmlFor="voiceChannelId"
                className="mb-1.5 block text-sm font-medium text-[#b5bac1]"
              >
                Voice Channel ID
              </label>
              <input
                id="voiceChannelId"
                type="text"
                value={voiceChannelId}
                onChange={(event) => setVoiceChannelId(event.target.value)}
                placeholder="e.g. 987654321098765432"
                required
                className="w-full rounded-lg border border-[#3f4147] bg-[#1e1f22] px-4 py-2.5 text-white placeholder-[#6d6f78] outline-none focus:border-[#5865f2] focus:ring-1 focus:ring-[#5865f2]"
              />
            </div>
          </div>

          {error && (
            <p className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </p>
          )}

          {success && (
            <p className="mt-5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={saving || (!botToken && !settings?.hasToken)}
            className="mt-6 w-full rounded-lg bg-[#5865f2] px-4 py-3 font-medium text-white transition-colors hover:bg-[#4752c4] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving & starting bot..." : "Save & Start Bot"}
          </button>

          {settings?.updatedAt && (
            <p className="mt-3 text-center text-xs text-[#6d6f78]">
              Last saved: {new Date(settings.updatedAt).toLocaleString()}
            </p>
          )}
        </form>

        <section className="mt-8 rounded-xl border border-[#3f4147] bg-[#2b2d31] p-5 text-sm text-[#b5bac1]">
          <h3 className="mb-2 font-semibold text-white">Setup checklist</h3>
          <ul className="list-inside list-disc space-y-1">
            <li>Enable the <strong className="text-[#dbdee1]">Server Members Intent</strong> in the Discord Developer Portal.</li>
            <li>Invite the bot to your server with Connect and Speak permissions.</li>
            <li>Set <code className="rounded bg-[#1e1f22] px-1">ENCRYPTION_KEY</code> and Redis env vars on Vercel.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
