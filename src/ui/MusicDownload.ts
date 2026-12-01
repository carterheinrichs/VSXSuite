import {
  createBrowserDownloader,
  downloadProgress,
  writeDownloadedAudio,
  youtubeVideoURL,
  type BrowserDownloader,
} from "../audio/BrowserMusicDownload";
import {
  scanMusicDirectory,
  type MusicDirectory,
  type SavedMusicLibrary,
} from "../audio/LocalMusicLibrary";

export function mountMusicDownload(
  parent: HTMLElement,
  signal: AbortSignal,
  getLibrary: () => SavedMusicLibrary | undefined,
  setLibrary: (library: SavedMusicLibrary) => Promise<void>,
) {
  const form = document.createElement("form");
  form.className = "music-download-form";
  const label = document.createElement("label");
  label.htmlFor = "youtube-url";
  label.textContent = "YouTube audio · experimental";
  const input = document.createElement("input");
  input.id = "youtube-url";
  input.type = "url";
  input.required = true;
  input.placeholder = "https://www.youtube.com/watch?v=…";
  const folder = document.createElement("button");
  folder.type = "button";
  folder.textContent = "Choose download folder";
  const download = document.createElement("button");
  download.type = "submit";
  download.textContent = "Download audio";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "Cancel download";
  cancel.hidden = true;
  const destination = document.createElement("p");
  destination.textContent = "Uses your chosen local music folder.";
  const note = document.createElement("p");
  note.textContent =
    "Processing stays in your browser. YouTube requests pass through our relay. First use loads the downloader; YouTube may block requests.";
  const source = document.createElement("a");
  source.href = "/vendor/yt-dlp-wasm/SOURCE.txt";
  source.textContent = "yt-dlp-wasm source and licenses";
  source.target = "_blank";
  source.rel = "noopener noreferrer";
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  form.append(
    label,
    input,
    folder,
    download,
    cancel,
    destination,
    note,
    source,
    status,
  );
  parent.insertBefore(form, parent.querySelector("#catalog-list"));
  let runtime: BrowserDownloader | undefined;
  let initializing: AbortController | undefined;
  let busy = false;
  let cancelled = false;
  const picker = window as typeof window & {
    showDirectoryPicker?: (options: {
      mode: "readwrite";
    }) => Promise<MusicDirectory>;
  };
  if (!picker.showDirectoryPicker) {
    download.disabled = folder.disabled = true;
    status.textContent =
      "Saving to a music folder requires folder write access. Use Chrome or Edge on desktop.";
  }
  folder.addEventListener(
    "click",
    async () => {
      try {
        const directory = await picker.showDirectoryPicker!({
          mode: "readwrite",
        });
        await setLibrary({
          name: directory.name,
          directory,
          files: await scanMusicDirectory(directory),
        });
        destination.textContent = `Save to: ${directory.name}`;
        status.textContent = "Download folder ready.";
      } catch (error) {
        if ((error as Error).name !== "AbortError")
          status.textContent =
            "Could not open that folder. Please choose it again.";
      }
    },
    { signal },
  );
  cancel.addEventListener(
    "click",
    () => {
      cancelled = true;
      initializing?.abort();
      runtime?.terminate();
      runtime = undefined;
      status.textContent = "Download cancelled.";
    },
    { signal },
  );
  signal.addEventListener(
    "abort",
    () => {
      cancelled = true;
      initializing?.abort();
      runtime?.terminate();
    },
    { once: true },
  );
  form.addEventListener(
    "submit",
    async (event) => {
      event.preventDefault();
      if (busy) return;
      busy = true;
      cancelled = false;
      download.disabled = folder.disabled = input.disabled = true;
      form.setAttribute("aria-busy", "true");
      try {
        const url = youtubeVideoURL(input.value);
        const library = getLibrary();
        const directory = library?.directory;
        if (!directory?.getFileHandle)
          throw new Error("Choose a download folder first.");
        let permission = await directory.queryPermission({ mode: "readwrite" });
        if (permission !== "granted")
          permission = await directory.requestPermission({ mode: "readwrite" });
        if (permission !== "granted")
          throw new Error(
            "Allow write access to save audio in your music folder.",
          );
        destination.textContent = `Save to: ${directory.name}`;
        status.textContent =
          "Loading browser downloader… First use can take a moment.";
        cancel.hidden = false;
        initializing = new AbortController();
        runtime ??= await createBrowserDownloader(
          undefined,
          initializing.signal,
        );
        initializing = undefined;
        if (cancelled || signal.aborted) {
          runtime.terminate();
          runtime = undefined;
          return;
        }
        cancel.hidden = false;
        status.textContent = "Reading YouTube audio…";
        const options = {
          noplaylist: true,
          format: "bestaudio[ext=m4a]/bestaudio[ext=opus]",
          outtmpl: "%(title).150B [%(id)s].%(ext)s",
          windowsfilenames: true,
          max_filesize: 200 * 1048576,
          socket_timeout: 30,
          retries: 1,
          fragment_retries: 1,
        };
        const info = await runtime.extractInfo(url, options);
        if (info.is_live || info.duration > 7200)
          throw new Error(
            "This proof of concept supports finished videos up to two hours long.",
          );
        const files = await runtime.download(info, options, {
          onProgress: (progress) => {
            status.textContent = downloadProgress(progress);
          },
        });
        if (cancelled || signal.aborted) return;
        const file = files.find(
          (file) => "data" in file && /\.(m4a|opus)$/i.test(file.name),
        );
        if (!file || !("data" in file))
          throw new Error(
            "No supported audio was downloaded. YouTube may have blocked this request.",
          );
        if (file.data.byteLength > 200 * 1048576)
          throw new Error("Audio exceeds the proof of concept’s 200 MB limit.");
        // Cancel applies to network/processing, not the atomic file write.
        cancel.hidden = true;
        status.textContent = "Saving to your music folder…";
        const name = await writeDownloadedAudio(
          directory,
          file.name,
          new Blob([file.data as Uint8Array<ArrayBuffer>], {
            type: file.mimeType,
          }),
        );
        if (getLibrary()?.directory === directory)
          await setLibrary({
            name: directory.name,
            directory,
            files: await scanMusicDirectory(directory),
          });
        status.textContent = `Saved ${name} to ${directory.name}.`;
        input.value = "";
      } catch (error) {
        runtime?.terminate();
        runtime = undefined;
        if (!cancelled && !signal.aborted)
          status.textContent = `Download failed: ${(error as Error).message}`;
      } finally {
        initializing = undefined;
        busy = false;
        download.disabled = folder.disabled = input.disabled = false;
        cancel.hidden = true;
        form.removeAttribute("aria-busy");
      }
    },
    { signal },
  );
}
