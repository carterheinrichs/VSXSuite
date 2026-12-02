export type DownloadShell = "powershell" | "bash";
export type DownloadAudio = "m4a" | "opus";

export function youtubeVideoURL(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Enter a YouTube video URL.");
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    ![
      "youtube.com",
      "www.youtube.com",
      "m.youtube.com",
      "music.youtube.com",
      "youtu.be",
    ].includes(url.hostname)
  )
    throw new Error("Enter an HTTPS YouTube video URL.");
  const id =
    url.hostname === "youtu.be"
      ? url.pathname.slice(1)
      : url.pathname === "/watch"
        ? url.searchParams.get("v")
        : /^\/(shorts|live|embed)\/([\w-]{11})$/.exec(url.pathname)?.[2];
  if (!/^[\w-]{11}$/.test(id ?? ""))
    throw new Error("Enter a single video URL, rather than a playlist.");
  return `https://www.youtube.com/watch?v=${id}`;
}

export function quoteShellArgument(
  value: string,
  shell: DownloadShell,
): string {
  return shell === "powershell"
    ? `'${value.replace(/['\u2018\u2019]/g, (quote) => quote + quote)}'`
    : `'${value.replace(/'/g, "'\"'\"'")}'`;
}

export function buildMusicDownloadCommand(
  url: string,
  directory: string,
  shell: DownloadShell,
  audio: DownloadAudio = "m4a",
): string {
  if (
    !["powershell", "bash"].includes(shell) ||
    !["m4a", "opus"].includes(audio)
  )
    throw new Error("Choose a supported terminal and audio format.");
  const video = youtubeVideoURL(url);
  const folder = directory.trim();
  if (!folder || /[\x00-\x1f\x7f]/.test(folder))
    throw new Error("Enter the full path to your music folder on one line.");
  const absolute =
    shell === "powershell"
      ? /^(?:[A-Za-z]:[\\/]|\\\\[^\\]+\\[^\\]+)/.test(folder) ||
        folder.startsWith("/")
      : folder.startsWith("/");
  if (!absolute)
    throw new Error(
      "Paste the full absolute folder path, rather than a folder name or ~ shortcut.",
    );
  const args = [
    "--ignore-config",
    "--no-playlist",
    "--no-overwrites",
    "--windows-filenames",
    "-f",
    audio === "m4a"
      ? "bestaudio[ext=m4a][acodec^=mp4a]"
      : "bestaudio[acodec=opus]/bestaudio[ext=m4a][acodec^=mp4a]",
    "-S",
    "abr,asr",
    ...(audio === "opus" ? ["-x", "--audio-format", "best"] : []),
    "-P",
    folder,
    "-o",
    "%(title).150B [%(id)s].%(ext)s",
    "--",
    video,
  ];
  return `yt-dlp ${args.map((arg) => quoteShellArgument(arg, shell)).join(" ")}`;
}
