// Every 10 minutes (Worker cron): if the homelab stops pushing status, email me once,
// and again when it recovers. Runs on Cloudflare, so it still works when the lab is down.
import { EmailMessage } from "cloudflare:email";

const STALE_MIN = 20;

export async function watchdog(env) {
  if (!env.STATUS || !env.ALERT || !env.ALERT_TO) return;
  const stored = await env.STATUS.get("status", "json");
  const at = stored?.latest?.at || 0;
  const ageMin = Math.round((Date.now() - at) / 60000);
  const state = (await env.STATUS.get("watchdog", "json")) || { down: false };

  if (ageMin > STALE_MIN && !state.down) {
    await send(env, "Homelab is silent", `No status push from the homelab for ${ageMin} minutes.\nLast seen: ${at ? new Date(at).toISOString() : "never"}.\n\nhttps://ayush.ca/homelab/`);
    await env.STATUS.put("watchdog", JSON.stringify({ down: true, since: at }));
  } else if (ageMin <= STALE_MIN && state.down) {
    const mins = state.since ? Math.round((Date.now() - state.since) / 60000) : "?";
    await send(env, "Homelab is back", `Status pushes resumed after about ${mins} minutes.\n\nhttps://ayush.ca/homelab/`);
    await env.STATUS.put("watchdog", JSON.stringify({ down: false }));
  }
}

async function send(env, subject, body) {
  const from = "alerts@ayush.ca";
  const raw = [
    `From: ayush.ca alerts <${from}>`,
    `To: <${env.ALERT_TO}>`,
    `Subject: [ayush.ca] ${subject}`,
    `Message-ID: <${crypto.randomUUID()}@ayush.ca>`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "",
    body,
  ].join("\r\n");
  await env.ALERT.send(new EmailMessage(from, env.ALERT_TO, raw));
}
