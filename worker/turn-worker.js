// Cloudflare Worker: revillion-turn
// Hands out short-lived (4 hour) Metered TURN credentials to Revillion Crew mode.
// Secrets (set in Cloudflare, never in this file): METERED_APP, METERED_SECRET
// METERED_APP is the app name, i.e. the part before ".metered.live".

const ALLOWED_ORIGINS = [
  "https://revillion.uk",
  "https://www.revillion.uk",
  "https://jesseosteele.github.io",
  "https://revillion.firebaseapp.com",
];
const EXPIRY_SECONDS = 4 * 60 * 60;

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function json(body, status, extra) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extra },
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = ALLOWED_ORIGINS.includes(origin);

    if (request.method === "OPTIONS") {
      return allowed
        ? new Response(null, { status: 204, headers: corsHeaders(origin) })
        : new Response(null, { status: 403 });
    }
    if (request.method !== "GET") return json({ error: "method not allowed" }, 405, {});
    // Browsers always send Origin on cross-origin fetches; reject anything else.
    if (!allowed) return json({ error: "forbidden" }, 403, {});

    const cors = corsHeaders(origin);
    if (!env.METERED_APP || !env.METERED_SECRET) {
      return json({ error: "worker not configured" }, 500, cors);
    }

    const app = String(env.METERED_APP).replace(/\.metered\.live.*$/i, "").trim();
    const url =
      "https://" + app + ".metered.live/api/v1/turn/credential?secretKey=" +
      encodeURIComponent(env.METERED_SECRET);

    let r;
    try {
      r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expiryInSeconds: EXPIRY_SECONDS, label: "revillion-crew" }),
      });
    } catch (e) {
      return json({ error: "upstream unreachable" }, 502, cors);
    }
    if (!r.ok) return json({ error: "upstream error", status: r.status }, 502, cors);

    const c = await r.json();
    const username = c.username;
    const credential = c.password;
    if (!username || !credential) return json({ error: "bad upstream reply" }, 502, cors);

    const iceServers = [
      { urls: "stun:stun.relay.metered.ca:80" },
      { urls: "turn:global.relay.metered.ca:80", username, credential },
      { urls: "turn:global.relay.metered.ca:80?transport=tcp", username, credential },
      { urls: "turn:global.relay.metered.ca:443", username, credential },
      { urls: "turns:global.relay.metered.ca:443?transport=tcp", username, credential },
    ];
    return json({ iceServers, expiresIn: EXPIRY_SECONDS }, 200, cors);
  },
};
