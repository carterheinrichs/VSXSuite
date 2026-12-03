import {
  buildMusicDownloadCommand,
  type DownloadAudio,
  type DownloadShell,
} from "../audio/MusicDownloadCommand";
import type { SavedMusicLibrary } from "../audio/LocalMusicLibrary";

export function mountMusicDownload(
  parent: HTMLElement,
  signal: AbortSignal,
  getLibrary: () => SavedMusicLibrary | undefined,
  refreshLibrary: () => void,
) {
  const form = document.createElement("form");
  form.className = "music-download-form";
  const field = (text: string, id: string) => {
    const label = document.createElement("label");
    label.htmlFor = id;
    label.textContent = text;
    return label;
  };
  const input = document.createElement("input");
  input.id = "youtube-url";
  input.type = "url";
  input.required = true;
  input.placeholder = "https://www.youtube.com/watch?v=…";
  const directory = document.createElement("input");
  directory.id = "download-directory";
  directory.required = true;
  directory.autocomplete = "off";
  const shell = document.createElement("select");
  shell.id = "download-shell";
  for (const [value, title] of [
    ["powershell", "PowerShell (Windows / cross-platform)"],
    ["bash", "Bash / zsh (macOS / Linux)"],
  ])
    shell.add(new Option(title, value));
  shell.value = /Windows/i.test(navigator.userAgent) ? "powershell" : "bash";
  const profile = document.createElement("select");
  profile.id = "download-audio";
  profile.add(new Option("AAC / M4A · recommended compatibility", "m4a"));
  profile.add(
    new Option("Opus preferred · original quality (FFmpeg needed)", "opus"),
  );
  const chosen = document.createElement("p");
  const explanation = document.createElement("p");
  explanation.textContent =
    "Best available source bitrate, no upsampling or re-encoding. M4A keeps native AAC; Opus mode extracts the original audio with FFmpeg and falls back to M4A.";
  const pathHelp = document.createElement("p");
  pathHelp.textContent =
    "Your browser cannot read the full disk path of a chosen folder. Paste that folder’s path here; it stays on this device.";
  const prepare = document.createElement("button");
  prepare.type = "submit";
  prepare.textContent = "Prepare command";
  const output = document.createElement("textarea");
  output.id = "music-download-command";
  output.readOnly = true;
  output.rows = 6;
  output.spellcheck = false;
  const copy = document.createElement("button");
  copy.type = "button";
  copy.textContent = "Copy command";
  copy.disabled = true;
  const refresh = document.createElement("button");
  refresh.type = "button";
  refresh.textContent = "Refresh music folder";
  const instructions = document.createElement("p");
  instructions.textContent =
    "Install yt-dlp and a supported JavaScript runtime locally. Copy the command, paste it into the selected terminal, and run it. When it finishes, refresh the music folder here. If you imported files instead of connecting a folder, import the new audio file.";
  const install = document.createElement("a");
  install.href = "https://github.com/yt-dlp/yt-dlp#installation";
  install.target = "_blank";
  install.rel = "noopener noreferrer";
  install.textContent = "yt-dlp installation instructions";
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const describe = () => {
    const library = getLibrary();
    chosen.textContent = library
      ? `Selected library: ${library.name}. Use its full folder path below.`
      : "Choose your music folder in Music library, then paste its full path below.";
    directory.placeholder =
      shell.value === "powershell"
        ? "C:\\Users\\you\\Music"
        : "/home/you/Music";
  };
  try {
    directory.value = localStorage.getItem("vsx-download-directory") ?? "";
  } catch {
    /* storage is optional */
  }
  form.append(
    field("YouTube video URL", input.id),
    input,
    chosen,
    field("Full path to music folder", directory.id),
    directory,
    pathHelp,
    field("Terminal", shell.id),
    shell,
    field("Audio format", profile.id),
    profile,
    explanation,
    prepare,
    field("yt-dlp command", output.id),
    output,
    copy,
    instructions,
    install,
    refresh,
    status,
  );
  parent.insertBefore(form, parent.querySelector("#catalog-list"));
  describe();
  const observer = new MutationObserver(describe);
  observer.observe(document.body, {
    attributes: true,
    attributeFilter: ["data-catalog-mode"],
  });
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  for (const control of [input, directory, shell, profile])
    control.addEventListener(
      "input",
      () => {
        output.value = "";
        copy.disabled = true;
        status.textContent = "";
        describe();
      },
      { signal },
    );
  form.addEventListener(
    "submit",
    (event) => {
      event.preventDefault();
      try {
        output.value = buildMusicDownloadCommand(
          input.value,
          directory.value,
          shell.value as DownloadShell,
          profile.value as DownloadAudio,
        );
        copy.disabled = false;
        try {
          localStorage.setItem(
            "vsx-download-directory",
            directory.value.trim(),
          );
        } catch {
          /* storage is optional */
        }
        status.textContent =
          "Command ready. Run it in your terminal; this page does not execute commands.";
      } catch (error) {
        output.value = "";
        copy.disabled = true;
        status.textContent = (error as Error).message;
      }
    },
    { signal },
  );
  copy.addEventListener(
    "click",
    async () => {
      if (!output.value) return;
      try {
        await navigator.clipboard.writeText(output.value);
        status.textContent =
          "Command copied. Paste it into your terminal to download the audio.";
      } catch {
        output.focus();
        output.select();
        status.textContent =
          "Copy is unavailable. The command is selected; copy it manually.";
      }
    },
    { signal },
  );
  refresh.addEventListener(
    "click",
    () => {
      if (getLibrary()?.directory) {
        refreshLibrary();
        status.textContent =
          "Checking your connected folder. See the Music library folder status for the result.";
      } else
        status.textContent =
          "Connect a folder in Music library, or choose audio files again to import your download.";
    },
    { signal },
  );
}
