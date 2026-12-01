import { test, expect } from "@playwright/test";

// Opt-in network check against the local Cloudflare runtime. The normal suite
// uses deterministic mocks; this exercises the actual Pyodide worker and relay.
test.use({ serviceWorkers: "block" });
test("real browser runtime extracts and downloads Creative Commons audio", async ({
  page,
}) => {
  test.skip(
    !process.env.VSX_DOWNLOAD_LIVE,
    "Run npm run dev:cloudflare, then set VSX_DOWNLOAD_LIVE=1.",
  );
  test.setTimeout(180000);
  await page.goto("http://127.0.0.1:8787");
  const result = await page.evaluate(async () => {
    const moduleURL = new URL(
      "/vendor/yt-dlp-wasm/src/browser.mjs",
      location.href,
    ).href;
    const { createYtDlp } = await import(/* @vite-ignore */ moduleURL);
    const runtime = await createYtDlp({
      corsProxy: new URL("/api/youtube-relay", location.href).href,
    });
    try {
      const files = await runtime.download(
        // Big Buck Bunny, Blender Foundation (CC BY 3.0).
        "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
        {
          noplaylist: true,
          format: "bestaudio[ext=m4a]",
          socket_timeout: 20,
          retries: 0,
        },
      );
      return files.map((file: { name: string; data: Uint8Array }) => ({
        name: file.name,
        bytes: file.data.byteLength,
      }));
    } finally {
      runtime.terminate();
    }
  });
  expect(
    result.some(
      (file: { name: string; bytes: number }) =>
        file.name.endsWith(".m4a") && file.bytes > 0,
    ),
  ).toBe(true);
});
