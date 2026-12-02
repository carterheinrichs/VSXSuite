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

## YouTube audio command helper

Open **Download command** in the studio catalog (or **Download** in Music library), paste a YouTube video URL, enter the full path to the music folder you connected, and choose **Prepare command**. Select PowerShell or Bash/zsh, copy the command, and run it locally. The app never executes it. The last destination path is remembered only in this browser's local storage.

Browsers expose a selected folder's name, not its absolute disk path. Paste the full path from your file manager, such as `C:\Users\you\Music` or `/home/you/Music`. Match it to the connected folder; the app cannot verify they are the same. Use **Refresh music folder** after the command finishes. If you imported file copies instead of connecting a folder, import the downloaded audio file again.

The recommended **AAC / M4A** profile selects the best available native AAC audio in an M4A container, sorted by source audio bitrate and sample rate. It downloads audio only, without re-encoding or upsampling. M4A/AAC is the compatibility-first choice for browser playback. Bitrate depends on the formats YouTube actually offers; forcing 320 kbps would not improve a lower-bitrate source.

The optional **Opus preferred** profile selects the best available Opus audio and uses FFmpeg to extract it into an audio container without re-encoding, falling back to native M4A if Opus is unavailable. Choose it when the playback browser supports Opus. Both profiles keep the source quality; neither creates lossless quality from a lossy source. See [yt-dlp format selection and sorting](https://github.com/yt-dlp/yt-dlp#format-selection).

Install a current [yt-dlp](https://github.com/yt-dlp/yt-dlp#installation) and its recommended JavaScript runtime on the user's computer. The Opus extraction profile also needs FFmpeg/ffprobe. The generated command ignores local yt-dlp configuration to keep its behavior predictable, disables playlists, and avoids overwriting existing files. YouTube may still require authentication or restrict a video; local yt-dlp output provides the relevant guidance. Only download audio you have permission to save.

This feature generates text entirely on the device. No YouTube requests, Python/WASM runtime, relay, authentication cookies, or audio processing are hosted by VSXSuite. Cloudflare serves the static app using the existing build/preview commands; there are no music relay bindings to configure.

Validate the command helper with `npm run test:downloads`, the UI with `npx playwright test tests/music-download.spec.ts`, and the app with `npm run build`.

[Documentation](docs/README.md) · [Visualizer guides](docs/visualizers/README.md)
