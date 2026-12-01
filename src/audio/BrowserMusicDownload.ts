import type {
  YtDlp,
  YtDlpOptions,
  YtDlpProgress,
} from "@project516/yt-dlp-wasm";
import type { MusicDirectory } from "./LocalMusicLibrary";

export function youtubeVideoURL(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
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

export type BrowserDownloader = Pick<
  YtDlp,
  "extractInfo" | "download" | "terminate"
>;

export async function createBrowserDownloader(
  onLog: YtDlpOptions["onLog"],
  signal?: AbortSignal,
): Promise<BrowserDownloader> {
  const wasm = WebAssembly as typeof WebAssembly & {
    Suspending?: unknown;
    promising?: unknown;
  };
  if (!wasm.Suspending || !wasm.promising)
    throw new Error(
      "Browser downloads need WebAssembly JSPI. Try a current Chrome or Edge browser.",
    );
  // Own the worker so cancellation and timeouts can terminate it even while
  // Pyodide is initializing. The upstream high-level API exposes it only later.
  const workerURL = new URL(
    "/vendor/yt-dlp-wasm/src/worker.mjs",
    location.href,
  );
  const worker = new Worker(workerURL, { type: "module" });
  let nextId = 0;
  let closed = false;
  const pending = new Map<
    number,
    {
      resolve(value: unknown): void;
      reject(error: Error): void;
      timer: ReturnType<typeof setTimeout>;
      progress?: (event: YtDlpProgress) => void;
    }
  >();
  const terminate = (error = new Error("Download cancelled.")) => {
    closed = true;
    worker.terminate();
    for (const call of pending.values()) {
      clearTimeout(call.timer);
      call.reject(error);
    }
    pending.clear();
  };
  const request = <T>(
    method: string,
    params: Record<string, unknown>,
    timeout: number,
    progress?: (event: YtDlpProgress) => void,
  ): Promise<T> => {
    if (closed)
      return Promise.reject(new Error("Downloader was stopped. Please retry."));
    return new Promise<T>((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(
        () =>
          terminate(
            new Error(
              `${method === "init" ? "Loading the browser runtime" : "YouTube request"} timed out. Please retry.`,
            ),
          ),
        timeout,
      );
      pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject,
        timer,
        progress,
      });
      worker.postMessage({ id, method, ...params });
    });
  };
  worker.onmessage = ({ data }) => {
    if (data.type === "log") {
      onLog?.(data.line, data.stream);
      return;
    }
    const call = pending.get(data.id);
    if (!call) return;
    if (data.type === "progress") {
      call.progress?.(data.event);
      return;
    }
    clearTimeout(call.timer);
    pending.delete(data.id);
    if (data.type === "error") call.reject(new Error(data.error.message));
    else call.resolve(data.result);
  };
  worker.onerror = () =>
    terminate(new Error("Browser downloader worker failed to start."));
  const abort = () => terminate();
  signal?.addEventListener("abort", abort, { once: true });
  try {
    if (signal?.aborted) throw new Error("Download cancelled.");
    await request(
      "init",
      {
        options: {
          corsProxy: new URL("/api/youtube-relay", location.href).href,
        },
      },
      90_000,
    );
  } catch (error) {
    terminate();
    throw error;
  } finally {
    signal?.removeEventListener("abort", abort);
  }
  return {
    extractInfo: (url, options = {}) =>
      request("extractInfo", { url, options }, 90_000),
    download: (url, options = {}, { onProgress } = {}) =>
      request("download", { url, options }, 10 * 60_000, onProgress),
    terminate: () => terminate(),
  };
}

export function downloadProgress(event: YtDlpProgress): string {
  if (event.type !== "download") return "Preparing audio…";
  if (event.status === "finished") return "Saving audio…";
  const mb = ((event.downloadedBytes ?? 0) / 1048576).toFixed(1);
  return event.totalBytes
    ? `Downloading audio: ${Math.min(100, Math.round(((event.downloadedBytes ?? 0) / event.totalBytes) * 100))}%`
    : `Downloading audio: ${mb} MB`;
}

/** Avoid replacing an existing song, including a previously downloaded video. */
export async function writeDownloadedAudio(
  directory: MusicDirectory,
  filename: string,
  audio: Blob,
): Promise<string> {
  if (!directory.getFileHandle)
    throw new Error("Choose a writable music folder first.");
  const safeName = filename
    .split(/[\\/]/)
    .pop()!
    .replace(/[<>:"|?*\x00-\x1f]/g, "_")
    .replace(/[. ]+$/, "")
    .slice(0, 200);
  if (!safeName || !/\.(m4a|opus|mp3|ogg|flac|wav|aac|webm)$/i.test(safeName))
    throw new Error("The download did not produce an audio file.");
  const dot = safeName.lastIndexOf(".");
  for (let index = 0; index < 1000; index++) {
    const name = index
      ? `${safeName.slice(0, dot)} (${index})${safeName.slice(dot)}`
      : safeName;
    try {
      await directory.getFileHandle(name);
      continue;
    } catch (error) {
      if ((error as Error).name !== "NotFoundError") throw error;
    }
    const handle = await directory.getFileHandle(name, { create: true });
    const writer = await handle.createWritable();
    try {
      await writer.write(audio);
      await writer.close();
    } catch (error) {
      await writer.abort().catch(() => {});
      throw error;
    }
    return name;
  }
  throw new Error("Too many files with the same name.");
}
