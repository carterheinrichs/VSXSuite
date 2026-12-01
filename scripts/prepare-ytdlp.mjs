import { cp, mkdir, readFile, writeFile } from "node:fs/promises";

// Serve the module worker and wheel as static assets, without bundling Python
// or loading any of the downloader during ordinary music playback.
const source = new URL(
  "../node_modules/@project516/yt-dlp-wasm/",
  import.meta.url,
);
const target = new URL("../public/vendor/yt-dlp-wasm/", import.meta.url);
await mkdir(target, { recursive: true });
for (const name of ["src", "dist", "LICENSE.upstream", "package.json"]) {
  await cp(new URL(name, source), new URL(name, target), { recursive: true });
}
await cp(
  new URL("../docs/licenses/yt-dlp-wasm-AGPL.txt", import.meta.url),
  new URL("LICENSE", target),
);
await writeFile(
  new URL("SOURCE.txt", target),
  "yt-dlp-wasm 0.7.0, AGPL-3.0-or-later AND Unlicense\nSource project: https://github.com/Project516/yt-dlp-wasm\nExact package: https://www.npmjs.com/package/@project516/yt-dlp-wasm/v/0.7.0\nThe src folder contains JavaScript source; the wheel contains Python source.\nVSXSuite source: https://github.com/carterheinrichs/VSXSuite\n",
);
// The worker uses pinned CDN versions of Pyodide and its Python dependencies.
const manifest = JSON.parse(
  await readFile(new URL("package.json", source), "utf8"),
);
console.log(
  `Prepared browser yt-dlp ${manifest.version} (loaded only on download).`,
);
