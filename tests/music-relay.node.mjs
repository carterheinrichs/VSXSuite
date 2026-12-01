import { test } from "node:test";
import assert from "node:assert/strict";
import { relay } from "../workers/music-relay.mjs";

const request = (target, headers = {}) =>
  new Request(
    `https://vsx.example/api/youtube-relay?url=${encodeURIComponent(target)}`,
    {
      headers: {
        Origin: "https://vsx.example",
        "CF-Connecting-IP": "192.0.2.1",
        ...headers,
      },
    },
  );
const env = { MUSIC_RELAY_LIMITER: { limit: async () => ({ success: true }) } };

test("relay restricts origin, targets, methods, and request rates", async () => {
  assert.equal(
    (
      await relay(
        request("https://youtube.com", { Origin: "https://other.example" }),
        env,
      )
    ).status,
    403,
  );
  for (const target of [
    "http://youtube.com",
    "https://127.0.0.1",
    "https://youtube.com.evil.example",
    "https://youtube.com:444",
    "https://user@youtube.com",
  ])
    assert.equal((await relay(request(target), env)).status, 403);
  assert.equal((await relay(request("https://youtube.com"), {})).status, 503);
  assert.equal(
    (
      await relay(request("https://youtube.com"), {
        MUSIC_RELAY_LIMITER: { limit: async () => ({ success: false }) },
      })
    ).status,
    429,
  );
});

test("relay streams response with the yt-dlp protocol, strips credentials and preserves redirects without following them", async () => {
  const response = await relay(
    request("https://www.youtube.com/watch?v=abcdefghijk", {
      "X-Ytdlp-Headers": JSON.stringify({
        Cookie: "private",
        Authorization: "secret",
        Range: "bytes=0-99",
      }),
    }),
    env,
    async (url, options) => {
      assert.ok(url.startsWith("https://www.youtube.com/"));
      assert.equal(options.redirect, "manual");
      assert.equal(options.headers.get("cookie"), null);
      assert.equal(options.headers.get("authorization"), null);
      assert.equal(options.headers.get("range"), "bytes=0-99");
      return new Response("audio bytes", {
        status: 302,
        headers: {
          Location: "https://evil.example",
          "Set-Cookie": "secret",
          "Content-Type": "audio/mp4",
        },
      });
    },
  );
  assert.equal(response.headers.get("x-ytdlp-status"), "302");
  assert.equal(response.headers.get("cache-control"), "no-store");
  const headers = new Headers(
    JSON.parse(response.headers.get("x-ytdlp-response-headers")),
  );
  assert.equal(headers.get("set-cookie"), null);
  assert.equal(headers.get("location"), "https://evil.example");
  assert.equal(await response.text(), "audio bytes");
  // A subsequent redirected request is checked against the allowlist again.
  assert.equal((await relay(request("https://evil.example"), env)).status, 403);
});
