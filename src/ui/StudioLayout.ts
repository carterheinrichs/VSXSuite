import type { AudioEngine } from "../audio/AudioEngine";
import type { VisualizerHost } from "../core/VisualizerHost";

const element = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;

function icon(name: string) {
  const image = document.createElement("img");
  image.src = `/studio/${name}.svg`;
  image.alt = "";
  image.className = "studio-icon";
  return image;
}

/** Arrange the existing live controls without duplicating player or pane state. */
export function mountStudioLayout(
  host: VisualizerHost,
  audio: AudioEngine,
  signal: AbortSignal,
) {
  const left = document.createElement("div");
  left.id = "left-panels";
  element("#catalog").before(left);
  left.append(element("#catalog"), element("#queue"));
  element("#right-panels").prepend(element("#library"));

  const libraryLink = document.createElement("a");
  libraryLink.className = "studio-library-link";
  libraryLink.href = "#music";
  libraryLink.append(icon("folder"), "Import local audio");
  element("#catalog-content").append(libraryLink);
  const sourceTabs = document.createElement("div");
  sourceTabs.className = "studio-source-tabs";
  sourceTabs.setAttribute("role", "group");
  sourceTabs.setAttribute("aria-label", "Catalog source");
  const selectSource = (mode: string) => {
    document.body.dataset.catalogMode = mode;
    sourceTabs
      .querySelectorAll<HTMLButtonElement>("button")
      .forEach((button) => {
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.source === mode),
        );
      });
  };
  for (const [mode, label] of [
    ["local", "Local library"],
    ["download", "Download command"],
  ]) {
    const button = document.createElement("button");
    button.textContent = label;
    button.dataset.source = mode;
    button.addEventListener("click", () => selectSource(mode), { signal });
    sourceTabs.append(button);
  }
  selectSource("local");
  element("#catalog-content").prepend(sourceTabs);

  const title = document.createElement("div");
  title.id = "studio-now-playing";
  title.className = "studio-live-badge";
  element(".brand").after(title);
  const badge = title.cloneNode() as HTMLElement;
  badge.id = "studio-stage-label";
  document.body.append(badge);

  const sourceLabel = element("#source-label");
  const footer = element("footer");
  const track = document.createElement("div");
  track.className = "studio-track";
  const heading = document.createElement("div");
  heading.className = "studio-track-heading";
  const times = document.createElement("div");
  times.className = "studio-times";
  times.append(element("#elapsed"), " / ", element("#duration"));
  heading.append(element("#source-label"), times);
  track.append(heading, element(".timeline"));
  footer.insertBefore(track, element(".stats"));
  const actions = document.createElement("div");
  actions.className = "studio-audio-actions";
  const volume = document.createElement("label");
  volume.className = "studio-volume";
  const slider = document.createElement("input");
  slider.id = "studio-volume";
  slider.type = "range";
  slider.min = "0";
  slider.max = "1";
  slider.step = "0.01";
  slider.value = String(audio.volume);
  slider.setAttribute("aria-label", "Volume");
  slider.addEventListener(
    "input",
    () => {
      audio.volume = Number(slider.value);
    },
    { signal },
  );
  volume.append(icon("volume"), slider);
  actions.append(volume, element("#file"));
  const options = document.createElement("details");
  options.className = "studio-options";
  const summary = document.createElement("summary");
  summary.textContent = "More";
  const optionsPanel = document.createElement("div");
  optionsPanel.className = "studio-options-panel";
  options.append(summary, optionsPanel);
  element(".view-actions").append(options);
  const playbackMode = element("#playback-mode");
  const about = element("#about-open");
  const modeHome = document.createComment("playback mode home");
  const aboutHome = document.createComment("about home");
  playbackMode.before(modeHome);
  about.before(aboutHome);
  const compact = matchMedia("(max-width: 1150px)");
  const mobile = matchMedia("(max-width: 760px)");
  const arrangeOptions = () => {
    if (compact.matches) optionsPanel.append(volume);
    else actions.prepend(volume);
    if (mobile.matches) optionsPanel.append(playbackMode, about);
    else {
      modeHome.after(playbackMode);
      aboutHome.after(about);
    }
    if (!compact.matches) options.open = false;
  };
  compact.addEventListener("change", arrangeOptions, { signal });
  mobile.addEventListener("change", arrangeOptions, { signal });
  arrangeOptions();
  footer.append(actions);
  element("#file").replaceChildren(icon("open"), "OPEN AUDIO");
  element("#playback-next").replaceChildren(icon("next"));
  element("#export-open").replaceChildren("Export", icon("export"));
  element("#choose-folder").replaceChildren(icon("folder"), "Choose folder");
  element("#export-dialog [data-close]").replaceChildren(icon("close"));

  const nav = element("#studio-navigation");
  // On mobile the panels and transport share a bottom dock; the now-playing
  // badge is positioned independently below the header.
  const dock = document.createElement("div");
  dock.id = "studio-dock";
  dock.append(badge, left, element("#right-panels"), footer, nav);
  document.body.append(dock);
  nav.hidden = false;
  document.body.dataset.panel = "library";
  const panels = ["catalog", "library", "rack", "queue"];
  for (const panel of panels) {
    const tab = element<HTMLButtonElement>(
      `#studio-navigation [data-panel="${panel}"]`,
    );
    tab.prepend(icon(panel === "library" ? "visuals" : panel));
    nav.append(tab);
    tab.addEventListener(
      "click",
      () => {
        const open = document.body.dataset.panel !== panel;
        document.body.dataset.panel = open ? panel : "";
        nav.querySelectorAll<HTMLButtonElement>("button").forEach((button) => {
          button.setAttribute("aria-pressed", String(open && button === tab));
        });
      },
      { signal },
    );
  }
  const settingsLink = document.createElement("a");
  settingsLink.href = "#effects";
  settingsLink.className = "studio-settings-link";
  settingsLink.setAttribute("aria-label", "Open effect settings");
  settingsLink.append(icon("rack"));
  element("#rack .panel-heading").append(settingsLink);

  // Source card remains in the library view; the shared catalog and queue move
  // in and out through bindMusicPage's existing navigation lifecycle.
  const music = element("#music-page");
  const source = document.createElement("section");
  source.className = "studio-source-card";
  for (const child of [...music.children]) {
    if (!["music-catalog-slot", "music-queue-slot"].includes(child.id))
      source.append(child);
  }
  music.prepend(source);
  const libraryTabs = document.createElement("nav");
  libraryTabs.className = "studio-library-tabs";
  libraryTabs.setAttribute("aria-label", "Music library sections");
  document.body.dataset.musicPanel = "catalog";
  for (const [panel, label] of [
    ["catalog", "Catalog"],
    ["queue", "Queue"],
    ["download", "Download"],
  ]) {
    const button = document.createElement("button");
    button.textContent = label;
    button.setAttribute("aria-pressed", String(panel === "catalog"));
    button.addEventListener(
      "click",
      () => {
        document.body.dataset.musicPanel = panel;
        selectSource(panel === "download" ? "download" : "local");
        libraryTabs
          .querySelectorAll("button")
          .forEach((tab) =>
            tab.setAttribute("aria-pressed", String(tab === button)),
          );
      },
      { signal },
    );
    libraryTabs.append(button);
  }
  source.after(libraryTabs);
  const description = source.querySelector("p");
  if (description)
    description.textContent =
      "Choose a folder to browse audio tracks and subfolders, or pick audio files. Music stays on this device and is saved in this browser. Connected folders are checked for new files on load.";
  const filter = document.createElement("input");
  filter.type = "search";
  filter.id = "studio-track-search";
  filter.placeholder = "Filter tracks…";
  filter.setAttribute("aria-label", "Filter tracks");
  element("#catalog .panel-heading").append(filter);
  const applyFilter = () => {
    const query = filter.value.toLocaleLowerCase();
    document
      .querySelectorAll<HTMLElement>("#catalog-list .catalog-row")
      .forEach((row) => {
        row.hidden = !row
          .querySelector(".catalog-track-title")
          ?.textContent?.toLocaleLowerCase()
          .includes(query);
      });
  };
  filter.addEventListener("input", applyFilter, { signal });
  const observer = new MutationObserver(applyFilter);
  observer.observe(element("#catalog-list"), { childList: true });
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });

  const exportHeading = element("#export-dialog .dialog-heading");
  exportHeading.querySelector(".eyebrow")!.remove();
  const exportBadge = title.cloneNode() as HTMLElement;
  exportBadge.id = "studio-export-track";
  exportHeading.append(exportBadge);
  for (const [id, label] of [
    ["export-quality", "Resolution"],
    ["export-fps", "Frame rate"],
  ]) {
    const select = element(`#${id}`);
    const wrapper = document.createElement("label");
    wrapper.className = "studio-export-field";
    select.before(wrapper);
    wrapper.append(label, select);
  }
  const geometry = document.createElement("span");
  geometry.id = "studio-export-geometry";
  element(".export-portrait").append(geometry);
  const updateGeometry = () => {
    const portrait = element<HTMLInputElement>("#export-portrait").checked;
    const preset = element<HTMLSelectElement>("#export-quality").value;
    const height = preset === "4k" ? 2160 : preset === "1440p" ? 1440 : 1080;
    const width = (height * 16) / 9;
    geometry.textContent = portrait
      ? `9:16 · ${height}×${width}`
      : `16:9 · ${width}×${height}`;
  };
  element("#export-quality").addEventListener("change", updateGeometry, {
    signal,
  });
  element("#export-portrait").addEventListener("change", updateGeometry, {
    signal,
  });
  updateGeometry();

  const effectsHeader = document.createElement("div");
  effectsHeader.id = "studio-effects-heading";
  const back = document.createElement("a");
  back.href = "#";
  back.textContent = "← Back to visualizer";
  const h1 = document.createElement("h1");
  h1.textContent = "Effect Settings";
  effectsHeader.append(back, h1);
  document.body.append(effectsHeader);
  const navigate = () => {
    if (location.hash === "#music") {
      document.body.dataset.musicPanel = "catalog";
      selectSource("local");
      libraryTabs.querySelectorAll("button").forEach((button, index) => {
        button.setAttribute("aria-pressed", String(index === 0));
      });
    }
    if (location.hash !== "#music") {
      filter.value = "";
      applyFilter();
    }
    if (location.hash === "#effects") {
      if (element("#rack").classList.contains("is-collapsed"))
        element<HTMLButtonElement>("#rack-toggle").click();
      document.body.classList.remove("focus-mode");
      element("#focus").textContent = "Hide controls";
      element("#focus").setAttribute("aria-pressed", "false");
    }
    document.body.classList.toggle(
      "effects-page",
      location.hash === "#effects",
    );
    // The renderer measures the live canvas after route-dependent layout settles.
    requestAnimationFrame(() => {
      if (!signal.aborted) host.resize();
    });
  };
  window.addEventListener("hashchange", navigate, { signal });
  navigate();
  return () => {
    const name =
      audio.transportState === "idle"
        ? "Demo beat · press Play"
        : audio.sourceName;
    const scene =
      host.modules.find((module) => module.id === host.settings.scene)?.name ??
      "";
    title.textContent = `${name} · ${scene}`;
    badge.textContent = `${scene} · ${name}`;
    exportBadge.textContent = name;
    sourceLabel.textContent = audio.nowPlayingText;
  };
}
