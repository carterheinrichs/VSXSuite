import { AudioEngine } from "./audio/AudioEngine";
import { VisualizerHost } from "./core/VisualizerHost";
import { ViszSuiteUI } from "./ui/ViszSuiteUI";
try {
  const audio = new AudioEngine();
  const host = new VisualizerHost(
    document.querySelector<HTMLCanvasElement>("#stage")!,
    audio,
  );
  const ui = new ViszSuiteUI(host, audio);
  delete document.body.dataset.startup;
  document.querySelector<HTMLElement>("#startup-status")!.hidden = true;
  window.addEventListener(
    "pagehide",
    () => {
      ui.dispose();
      host.dispose();
    },
    { once: true },
  );
} catch (error) {
  document.body.dataset.startup = "error";
  document.querySelector<HTMLElement>("#startup-status")!.hidden = true;
  const element = document.querySelector<HTMLElement>("#error")!;
  element.hidden = false;
  element.textContent =
    error instanceof Error ? error.message : "Unable to initialize graphics.";
}

if (
  "serviceWorker" in navigator &&
  window.location.protocol.startsWith("http")
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((err) => {
      console.warn("Service worker registration failed:", err);
    });
  });
}
