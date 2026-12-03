import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  buildMusicDownloadCommand,
  youtubeVideoURL,
  quoteShellArgument,
} from "../src/audio/MusicDownloadCommand.ts";

test("validates YouTube videos and drops unrelated query parameters", () => {
  assert.equal(
    youtubeVideoURL("https://youtu.be/TDXYmEx64_I?list=anything&t=5"),
    "https://www.youtube.com/watch?v=TDXYmEx64_I",
  );
  for (const value of [
    "https://youtube.com.evil.test/watch?v=TDXYmEx64_I",
    "https://youtube.com/playlist?list=123",
    "https://user@youtube.com/watch?v=TDXYmEx64_I",
    "file:///music",
    "http://youtube.com/watch?v=TDXYmEx64_I",
  ])
    assert.throws(() => youtubeVideoURL(value));
});

test("M4A preserves AAC and Opus extracts source audio without a forced bitrate", () => {
  const m4a = buildMusicDownloadCommand(
    "https://youtu.be/TDXYmEx64_I",
    "C:\\Music",
    "powershell",
  );
  assert.ok(m4a.includes("bestaudio[ext=m4a][acodec^=mp4a]"));
  assert.ok(m4a.includes("abr,asr"));
  assert.ok(!m4a.includes("--audio-quality"));
  assert.ok(!m4a.includes("'-x'"));
  assert.ok(
    m4a.includes("--ignore-config") &&
      m4a.includes("--no-overwrites") &&
      m4a.includes("--no-playlist"),
  );
  const opus = buildMusicDownloadCommand(
    "https://youtu.be/TDXYmEx64_I",
    "/home/me/Music",
    "bash",
    "opus",
  );
  assert.ok(opus.includes("bestaudio[acodec=opus]/bestaudio[ext=m4a]"));
  assert.ok(opus.includes("'-x' '--audio-format' 'best'"));
  for (const path of ["", "Music", "~/Music", "/Music\nwhoami"])
    assert.throws(() =>
      buildMusicDownloadCommand("https://youtu.be/TDXYmEx64_I", path, "bash"),
    );
});

test("destination shell metacharacters remain a single literal argument", () => {
  assert.equal(quoteShellArgument("O'Brien", "powershell"), "'O''Brien'");
  assert.equal(quoteShellArgument("O'Brien", "bash"), `'O'"'"'Brien'`);
  if (process.platform === "win32") {
    const path =
      "C:\\Music\\O'Brien O’Brien $(Write-Output injected); & tracks";
    const command = buildMusicDownloadCommand(
      "https://youtu.be/TDXYmEx64_I",
      path,
      "powershell",
    );
    const result = spawnSync(
      "pwsh",
      [
        "-NoProfile",
        "-Command",
        `function yt-dlp { ConvertTo-Json -InputObject @($args) -Compress }\n${command}`,
      ],
      { encoding: "utf8" },
    );
    assert.equal(result.status, 0, result.stderr);
    const args = JSON.parse(result.stdout);
    assert.equal(args[args.indexOf("-P") + 1], path);
    assert.equal(args.at(-1), "https://www.youtube.com/watch?v=TDXYmEx64_I");
  }
});
