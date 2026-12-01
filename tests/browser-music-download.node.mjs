import { test } from "node:test";
import assert from "node:assert/strict";
import {
  youtubeVideoURL,
  writeDownloadedAudio,
} from "../src/audio/BrowserMusicDownload.ts";

test("only single HTTPS YouTube videos are accepted", () => {
  assert.equal(
    youtubeVideoURL("https://youtu.be/abcdefghijk?list=example"),
    "https://www.youtube.com/watch?v=abcdefghijk",
  );
  for (const url of [
    "https://evil.example/watch?v=abcdefghijk",
    "https://youtube.com.evil.example",
    "https://youtube.com/playlist?list=example",
    "file:///music",
  ])
    assert.throws(() => youtubeVideoURL(url));
});

test("existing audio is preserved and failed writes abort", async () => {
  const files = new Map([["Song.m4a", "original"]]);
  let aborted = false;
  const directory = {
    async getFileHandle(name, options) {
      if (!options?.create && !files.has(name))
        throw new DOMException("Missing", "NotFoundError");
      return {
        async createWritable() {
          return {
            async write(blob) {
              if (name === "Bad.m4a") throw new Error("Disk full");
              files.set(name, await blob.text());
            },
            async close() {},
            async abort() {
              aborted = true;
            },
          };
        },
      };
    },
  };
  assert.equal(
    await writeDownloadedAudio(directory, "Song.m4a", new Blob(["new"])),
    "Song (1).m4a",
  );
  assert.equal(files.get("Song.m4a"), "original");
  assert.equal(files.get("Song (1).m4a"), "new");
  await assert.rejects(
    writeDownloadedAudio(directory, "Bad.m4a", new Blob(["new"])),
    /Disk full/,
  );
  assert.equal(aborted, true);
});
