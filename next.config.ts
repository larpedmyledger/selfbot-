import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "discord.js",
    "@discordjs/voice",
    "zlib-sync",
    "bufferutil",
    "utf-8-validate",
  ],
};

export default nextConfig;
