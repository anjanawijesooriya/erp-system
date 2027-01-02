import type { Config } from "@netlify/functions";

/**
 * Netlify Scheduled Function replacement for apps/worker's BullMQ
 * "recycle-bin-purge" job — see netlify.toml for where this is wired up.
 * Just calls the existing /api/cron/recycle-bin-purge route with the
 * CRON_SECRET bearer token.
 */
export default async () => {
  const siteUrl = process.env.URL ?? process.env.DEPLOY_URL;
  const response = await fetch(`${siteUrl}/api/cron/recycle-bin-purge`, {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  if (!response.ok) {
    console.error(`recycle-bin-purge-cron: /api/cron/recycle-bin-purge responded ${response.status}`);
  }
};

export const config: Config = {
  schedule: "30 20 * * *",
};
