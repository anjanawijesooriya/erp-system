import type { Config } from "@netlify/functions";

/**
 * Netlify Scheduled Function replacement for apps/worker's BullMQ
 * "daily-summary" job — see netlify.toml for where this is wired up. Just
 * calls the existing /api/cron/daily-summary route (same logic used when
 * this was deployed on Vercel Cron) with the CRON_SECRET bearer token.
 */
export default async () => {
  const siteUrl = process.env.URL ?? process.env.DEPLOY_URL;
  const response = await fetch(`${siteUrl}/api/cron/daily-summary`, {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  if (!response.ok) {
    console.error(`daily-summary-cron: /api/cron/daily-summary responded ${response.status}`);
  }
};

export const config: Config = {
  schedule: "30 14 * * *",
};
