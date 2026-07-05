# Discord Voice Bot Dashboard

A Next.js web application for managing a Discord bot that monitors a voice channel. Deploy it on Vercel and connect it to your GitHub repo for automatic deployments.

## How it works

1. Open the dashboard and enter your **bot token**, **target user ID**, and **voice channel ID**.
2. Settings are saved **encrypted** (AES-256-GCM) in Upstash Redis on Vercel, or locally in `.data/` during development.
3. The bot starts automatically after saving.
4. The bot monitors the voice channel continuously:
   - **Target user not in channel** → bot joins
   - **Target user joins** → bot leaves immediately
   - **Target user leaves again** → bot rejoins

## Tech stack

- **Next.js** (App Router) — dashboard and API
- **discord.js** + **@discordjs/voice** — voice channel monitoring
- **Upstash Redis** — persistent encrypted settings on Vercel
- **Vercel Cron** — keepalive to maintain the bot connection on serverless

## Local development

```bash
npm install
cp .env.example .env.local
# Edit .env.local and set ENCRYPTION_KEY (openssl rand -hex 32)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Vercel deployment

### 1. Connect GitHub

Push this repo and import it in [Vercel](https://vercel.com). Every push to your branch triggers a new deployment.

### 2. Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ENCRYPTION_KEY` | Yes | 64-char hex key (`openssl rand -hex 32`) |
| `UPSTASH_REDIS_REST_URL` | Yes (prod) | From Upstash Redis integration |
| `UPSTASH_REDIS_REST_TOKEN` | Yes (prod) | From Upstash Redis integration |
| `CRON_SECRET` | Yes (prod) | Random secret for cron auth |

Add **Upstash Redis** from the [Vercel Marketplace](https://vercel.com/marketplace?category=storage&search=redis) — it sets the Redis env vars automatically.

### 3. Discord bot setup

1. Create an application at [Discord Developer Portal](https://discord.com/developers/applications).
2. Create a bot and copy the token.
3. Enable **Server Members Intent** under Bot → Privileged Gateway Intents.
4. Invite the bot with `Connect` and `Speak` permissions:
   ```
   https://discord.com/api/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=3145728&scope=bot
   ```

### 4. Cron keepalive

`vercel.json` runs `/api/cron/keepalive` every 5 minutes so the bot stays connected on Vercel's serverless runtime. Set `CRON_SECRET` in Vercel — Vercel Cron sends it as `Authorization: Bearer <CRON_SECRET>`.

> **Note:** Vercel Hobby plans have limited cron frequency. For the most reliable always-on behavior, use Vercel Pro or run `npm run start` on a persistent Node.js host.

## API routes

| Route | Method | Description |
|-------|--------|-------------|
| `/api/settings` | GET | Load saved settings (token never returned) |
| `/api/settings` | POST | Save settings and restart the bot |
| `/api/bot/status` | GET | Current bot status |
| `/api/bot/status` | DELETE | Stop the bot |
| `/api/cron/keepalive` | GET | Cron keepalive (requires `CRON_SECRET`) |

## Security

- Bot tokens are encrypted at rest with AES-256-GCM.
- Tokens are never returned by the API after saving.
- Cron endpoint is protected with `CRON_SECRET` in production.

## License

MIT
