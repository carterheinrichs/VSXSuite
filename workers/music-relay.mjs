// Implements yt-dlp-wasm's X-Ytdlp transport protocol. No Python, media
// processing, filesystem, or persistence runs on the Worker.
const allowedHost = (host) =>
  ["youtube.com", "googlevideo.com", "ytimg.com", "youtube-nocookie.com"].some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  ) || host === "youtubei.googleapis.com";

export async function relay(request, env, upstreamFetch = fetch) {
  const page = new URL(request.url);
  const origin = request.headers.get("Origin");
  // Same-origin GET fetches need not include Origin; Fetch Metadata identifies them.
  if (
    (origin && origin !== page.origin) ||
    (!origin && request.headers.get("Sec-Fetch-Site") !== "same-origin")
  )
    return new Response("Same-origin access required.", { status: 403 });
  if (!["GET", "POST", "HEAD", "OPTIONS"].includes(request.method))
    return new Response("Method not allowed.", { status: 405 });
  const cors = {
    "Access-Control-Allow-Origin": page.origin,
    "Access-Control-Expose-Headers":
      "X-Ytdlp-Status, X-Ytdlp-Reason, X-Ytdlp-Response-Headers",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  if (request.method === "OPTIONS")
    return new Response(null, {
      status: 204,
      headers: {
        ...cors,
        "Access-Control-Allow-Methods": "GET, POST, HEAD",
        "Access-Control-Allow-Headers": "X-Ytdlp-Headers",
      },
    });
  if (!env.MUSIC_RELAY_LIMITER)
    return new Response("Music relay is not configured.", { status: 503 });
  const key = request.headers.get("CF-Connecting-IP");
  if (!key || !(await env.MUSIC_RELAY_LIMITER.limit({ key })).success)
    return new Response("Download request limit reached. Try again later.", {
      status: 429,
    });
  let target;
  let forwarded;
  try {
    target = new URL(page.searchParams.get("url"));
    if (
      target.protocol !== "https:" ||
      target.port ||
      target.username ||
      target.password ||
      !allowedHost(target.hostname)
    )
      return new Response("Only YouTube media targets are allowed.", {
        status: 403,
      });
    const raw = request.headers.get("X-Ytdlp-Headers") || "{}";
    if (raw.length > 16384)
      return new Response("Headers too large.", { status: 400 });
    forwarded = new Headers(JSON.parse(raw));
    for (const name of [...forwarded.keys()]) {
      // yt-dlp needs user-agent, referer, origin and range; never forward
      // credentials or proxy/control headers supplied by the client.
      if (
        ![
          "accept",
          "accept-language",
          "content-type",
          "user-agent",
          "referer",
          "origin",
          "range",
          "x-youtube-client-name",
          "x-youtube-client-version",
          "x-goog-visitor-id",
        ].includes(name)
      )
        forwarded.delete(name);
    }
  } catch {
    return new Response("Invalid relay request.", { status: 400 });
  }
  try {
    const upstream = await upstreamFetch(target.href, {
      method: request.method,
      headers: forwarded,
      body: request.method === "POST" ? request.body : undefined,
      redirect: "manual",
    });
    const responseHeaders = [...upstream.headers].filter(
      ([name]) => name !== "set-cookie",
    );
    const ascii = JSON.stringify(responseHeaders).replace(
      /[\u0080-\uffff]/g,
      (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
    );
    return new Response(request.method === "HEAD" ? null : upstream.body, {
      headers: {
        ...cors,
        "X-Ytdlp-Status": String(upstream.status),
        "X-Ytdlp-Reason": upstream.statusText,
        "X-Ytdlp-Response-Headers": ascii,
      },
    });
  } catch {
    return new Response("YouTube could not be reached through the relay.", {
      status: 502,
      headers: cors,
    });
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === "/api/youtube-relay")
      return relay(request, env);
    return env.ASSETS.fetch(request);
  },
};
