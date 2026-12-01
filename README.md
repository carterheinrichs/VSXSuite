# VSXSuite

VSXSuite is a local-first music visualizer with 35 audio-reactive scenes, text and logo overlays, and full-song video export. It runs in your browser; audio stays on your device.

## Run

Install a current Node.js LTS release and npm, then run:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Press **Play** for the built-in beat, choose a catalog track, or open or drag in an audio file. Pick a visualizer from the library and adjust its controls in the rack.

**Music library** opens a separate in-app view where you can choose a local folder, including subfolders. Audio filenames appear without extensions, with duration when the browser can read it and file type/size on hover. Use **+** to queue songs. Playback and the queue continue when switching between the music library and visualizer. The library is saved locally in browser storage and restored after reloading. Supported browsers can reconnect a chosen folder and scan for added or removed files on each page load. If folder permission needs renewing, use **Refresh folder**. On phones or browsers without folder access, use **Choose audio files** to save copies; select files again to import new music. Clearing browser site data removes the saved library. The queue lasts for the current tab session.

To build and preview the production app:

```sh
npm run build
npm run preview
```

Requires WebGL2 and floating-point render targets. Microphone and system audio capture require HTTPS or localhost.

## Experimental YouTube audio downloads

In the studio UI, open **Server download** in the catalog or Music library, choose a download folder, paste a YouTube video URL, and click **Download audio**. The folder is the same locally saved library used for playback. Browsers can require write permission again after a restart. A completed download refreshes that library, and is available under **Local library**. Existing filenames are preserved by giving new downloads a numbered suffix.

yt-dlp runs in a browser Web Worker through Pyodide/WebAssembly. It loads only when you download, so normal playback does not initialize Python or FFmpeg. Downloads select native M4A/Opus audio without transcoding. The returned audio is written to the chosen folder through the File System Access API. Desktop Chrome/Edge with WebAssembly JSPI and writable folder support are the initial target. The first download fetches a substantial Python runtime and dependencies; later requests can reuse the running worker and HTTP cache. Audio temporarily lives in browser memory, so this PoC limits downloads to finished videos up to two hours and 200 MB (yt-dlp enforces known sizes; the returned file is checked again before saving).

YouTube does not generally allow direct browser requests. A small **same-origin Cloudflare Worker relay** forwards those network requests; it does no extraction, audio processing, or persistent storage. Audio passes through the relay, so this feature is not a strictly browser-only network flow. The relay permits only HTTPS YouTube/media hosts, strips credentials, checks origin, and limits each client IP to 60 requests per minute. Those checks reduce casual abuse; an origin header is not authentication. There are no accounts, cookies, playlists, paid services, or separate download servers in this PoC. Only save audio you have permission to download.

To test the complete Cloudflare application locally:

```sh
npm install
npm run dev:cloudflare
```

Open `http://127.0.0.1:8787`. Ordinary `npm run dev` still runs the visualizer through Vite, but has no relay; use the Cloudflare command for actual downloads. `wrangler.jsonc` adds the relay entry point, asset binding and rate-limit binding. Building does not deploy anything. Deploy through your existing Cloudflare workflow after review. The browser package declares Node 25+ for its Node runtime; VSXSuite does not execute that Node entry point. Browser asset preparation and the app build also work with Node 24.

Cloudflare's free Workers plan currently includes 100,000 requests/day and no egress charge; each relay call uses that quota. Paid Workers starts at $5/month. No storage services are needed. See [Cloudflare pricing](https://developers.cloudflare.com/workers/platform/pricing/). Keep the free plan if avoiding usage bills is the priority; the per-IP limiter is not an account-wide spending cap.

**Reliability limitation:** [yt-dlp-wasm](https://github.com/Project516/yt-dlp-wasm) warns that YouTube often blocks shared Cloudflare IPs. Local success does not prove the deployed relay will work. This remains experimental until tested from the actual deployment. No residential proxy subscription or hosted fallback is configured. YouTube can also change extraction requirements independently of the app.

Validation in this workspace: the real browser initialized Pyodide/yt-dlp and made requests through the local Worker, but live downloads returned “video unavailable” or timed out. A complete live YouTube download has therefore **not** been verified. The app provides cancellation during runtime initialization and timeouts for stalled requests. Mocked browser folder-save/library-refresh checks and relay/write unit checks pass.

Checks:

```sh
npm run test:downloads
npx playwright test tests/music-download.spec.ts
npx wrangler deploy --dry-run
```

The deterministic UI check mocks the downloader and writable folder. For a real browser/Pyodide/network smoke test, leave `npm run dev:cloudflare` running, set `VSX_DOWNLOAD_LIVE=1`, and run `npx playwright test tests/music-download-live.spec.ts`. This requests audio from Blender Foundation's Big Buck Bunny (CC BY 3.0) into browser memory without writing a user file.

The browser runtime is pinned to `@project516/yt-dlp-wasm` 0.7.0. Its source and license link is exposed in the download form; see [third-party notices](THIRD_PARTY_NOTICES.md).

[Documentation](docs/README.md) · [Visualizer guides](docs/visualizers/README.md)
