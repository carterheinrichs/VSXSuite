import { test, expect } from "@playwright/test";

test("Stitch desktop keeps live controls and library navigation connected", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-revision", "3");
  await expect(page.locator("#right-panels [data-scene]")).toHaveCount(44);
  await expect(page.locator("#left-panels #catalog")).toBeVisible();
  await expect(page.locator("#left-panels #queue")).toBeVisible();
  await page.screenshot({ path: "test-results/studio/stitch-desktop.png" });
  const left = (await page.locator("#left-panels").boundingBox())!;
  const right = (await page.locator("#right-panels").boundingBox())!;
  expect(left.x + left.width).toBeLessThan(right.x);
  await page.getByRole("searchbox").fill("aurora");
  await expect(page.locator("[data-scene]")).toHaveCount(1);
  await page.locator('[data-scene="aurora"]').click();
  await expect(page.locator('[data-scene="aurora"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator("#export-open").click();
  await expect(page.locator("#export-dialog")).toBeVisible();
  await page.getByRole("button", { name: "Close export" }).click();
  await page.locator("#music-open").click();
  await expect(page.locator("#music-page #catalog")).toBeVisible();
  await page.locator("#visualizer-open").click();
  await expect(page.locator("#left-panels #catalog")).toBeVisible();
  await expect(page.locator("#left-panels #queue")).toBeVisible();
  await page.locator("#focus").click();
  await expect(page.locator("#left-panels")).toBeHidden();
  await page.locator("#focus").click();
  await expect(page.locator("#left-panels")).toBeVisible();
});

test("Stitch mobile shows one panel and allows an unobstructed stage", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator("[data-scene]")).toHaveCount(44);
  await page.screenshot({ path: "test-results/studio/stitch-mobile.png" });
  const nav = page.getByRole("navigation", { name: "Studio panels" });
  for (const [label, id] of [
    ["Catalog", "catalog"],
    ["Controls", "rack"],
    ["Queue", "queue"],
    ["Visualizers", "library"],
  ]) {
    await nav.getByRole("button", { name: label, exact: true }).click();
    await expect(page.locator(`#${id}`)).toBeVisible();
    for (const other of ["catalog", "rack", "queue", "library"].filter(
      (value) => value !== id,
    )) {
      await expect(page.locator(`#${other}`)).toBeHidden();
    }
    const panel = (await page.locator(`#${id}`).boundingBox())!;
    const dock = (await page.locator("footer").boundingBox())!;
    expect(panel.y + panel.height).toBeLessThanOrEqual(dock.y);
  }
  await nav.getByRole("button", { name: "Visualizers", exact: true }).click();
  await expect(page.locator("#library")).toBeHidden();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("Figma routes keep export, library, effects and assets usable across sizes", async ({
  page,
}) => {
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 884 });
    await page.goto("/");
    await expect(page.locator("[data-scene]")).toHaveCount(44);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: `test-results/studio/figma-player-${width}.png`,
    });
    await page.locator("#export-open").click();
    await expect(page.locator("#studio-export-geometry")).toHaveText(
      "16:9 · 2560×1440",
    );
    await page.locator("#export-portrait").check();
    await expect(page.locator("#studio-export-geometry")).toHaveText(
      "9:16 · 1440×2560",
    );
    await page.screenshot({
      path: `test-results/studio/figma-export-${width}.png`,
    });
    await page.getByRole("button", { name: "Close export" }).click();
    await page.evaluate(() => {
      location.hash = "music";
    });
    await expect(page.locator("#music-page #catalog")).toBeVisible();
    await page
      .getByRole("searchbox", { name: "Filter tracks" })
      .fill("no such song");
    await expect(
      page.locator("#catalog-list .catalog-row:visible"),
    ).toHaveCount(0);
    await page.getByRole("searchbox", { name: "Filter tracks" }).fill("");
    await expect(
      page.locator("#catalog-list .catalog-row:visible"),
    ).toHaveCount(3);
    await page.screenshot({
      path: `test-results/studio/figma-library-${width}.png`,
    });
    await page.evaluate(() => {
      location.hash = "effects";
    });
    await expect(page.locator("#rack")).toBeVisible();
    await expect(page.locator("#studio-effects-heading")).toBeVisible();
    await expect(page.locator("#library")).toBeHidden();
    if (width < 760) {
      const canvas = (await page.locator("#stage").boundingBox())!;
      const rack = (await page.locator("#rack").boundingBox())!;
      expect(rack.y).toBeGreaterThanOrEqual(canvas.y + canvas.height);
    }
    await page.screenshot({
      path: `test-results/studio/figma-effects-${width}.png`,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const assets = await page.locator("img.studio-icon").evaluateAll((images) =>
      images.map((image) => ({
        src: (image as HTMLImageElement).src,
        loaded:
          (image as HTMLImageElement).complete &&
          (image as HTMLImageElement).naturalWidth > 0,
      })),
    );
    expect(assets.every((asset) => asset.loaded)).toBe(true);
  }
});

test("studio volume survives source changes without enabling live monitoring", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-scene]")).toHaveCount(44);
  const result = await page.evaluate(`(async () => {
    const { AudioEngine } = await import('/src/audio/AudioEngine.ts');
    const audio = new AudioEngine();
    audio.volume = 0.23;
    await audio.synth();
    const first = audio.output.gain.value;
    audio.volume = 0;
    const muted = audio.output.gain.value;
    audio.sourceKind = 'system';
    audio.volume = 0.7;
    const system = audio.output.gain.value;
    audio.sourceKind = 'mic';
    audio.volume = 0.8;
    const mic = audio.output.gain.value;
    audio.sourceKind = 'synth';
    await audio.synth();
    const resumed = audio.output.gain.value;
    audio.dispose();
    return { first, muted, system, mic, resumed };
  })()`);
  expect(result.first).toBeCloseTo(0.23);
  expect(result.muted).toBe(0);
  expect(result.system).toBe(0);
  expect(result.mic).toBe(0);
  expect(result.resumed).toBeCloseTo(0.8);
});

test("library visits expand the catalog and select its mobile section", async ({
  page,
}) => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 884 });
    await page.goto("/");
    await expect(page.locator("[data-scene]")).toHaveCount(44);
    if (width < 760) {
      await page
        .getByRole("navigation", { name: "Studio panels" })
        .getByRole("button", { name: "Catalog", exact: true })
        .click();
    }
    await page.locator("#catalog-toggle").click();
    await expect(page.locator("#catalog-content")).toHaveJSProperty(
      "inert",
      true,
    );
    await page.evaluate(() => {
      location.hash = "music";
    });
    await expect(page.locator("#catalog-toggle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(page.locator("#catalog-content")).toHaveJSProperty(
      "inert",
      false,
    );
    await expect(page.locator("#catalog-list")).toBeVisible();
    if (width < 760) {
      await page
        .getByRole("navigation", { name: "Music library sections" })
        .getByRole("button", { name: "Queue", exact: true })
        .click();
      await expect(page.locator("#music-queue-slot")).toBeVisible();
    }
    await page.locator("#visualizer-open").click();
    await page.evaluate(() => {
      location.hash = "music";
    });
    await expect(page.locator("#catalog-list")).toBeVisible();
    if (width < 760) {
      await expect(
        page
          .getByRole("navigation", { name: "Music library sections" })
          .getByRole("button", { name: "Catalog", exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("#music-queue-slot")).toBeHidden();
    }
  }
});

test("mobile dock keeps transport below panels and now playing below the header", async ({
  page,
}) => {
  for (const viewport of [
    { width: 412, height: 924 },
    { width: 320, height: 740 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.locator("[data-scene]")).toHaveCount(44);
    const nav = page.getByRole("navigation", { name: "Studio panels" });
    const badge = page.locator("#studio-stage-label");
    const footer = page.locator("footer");
    const header = (await page.locator("body > header").boundingBox())!;
    await expect(footer).toHaveCSS("background-color", "rgb(29, 27, 31)");
    const geometry = async () => ({
      badge: (await badge.boundingBox())!,
      footer: (await footer.boundingBox())!,
      nav: (await nav.boundingBox())!,
    });
    for (const [label, id] of [
      ["Visualizers", "library"],
      ["Controls", "rack"],
      ["Catalog", "catalog"],
      ["Queue", "queue"],
    ]) {
      if (
        (await nav
          .getByRole("button", { name: label, exact: true })
          .getAttribute("aria-pressed")) !== "true"
      ) {
        await nav.getByRole("button", { name: label, exact: true }).click();
      }
      const panel = page.locator(`#${id}`);
      await expect(panel).toBeVisible();
      const box = (await panel.boundingBox())!;
      const expanded = await geometry();
      expect(box.y).toBeGreaterThan(67);
      expect(box.y + box.height + 8).toBeCloseTo(expanded.footer.y, 0);
      expect(expanded.badge.y).toBeCloseTo(header.y + header.height + 12, 0);
      expect(expanded.footer.y + expanded.footer.height + 8).toBeCloseTo(
        expanded.nav.y,
        0,
      );
      expect(expanded.nav.x).toBe(0);
      expect(expanded.nav.width).toBe(viewport.width);
      expect(expanded.nav.y + expanded.nav.height).toBeCloseTo(
        viewport.height,
        0,
      );
      expect(expanded.footer.x).toBe(12);
      expect(expanded.footer.width).toBe(viewport.width - 24);
      await page.locator(`#${id}-toggle`).click();
      await expect(panel).toHaveClass(/is-collapsed/);
      await expect
        .poll(async () => (await panel.boundingBox())!.height)
        .toBe(60);
      const folded = await geometry();
      expect(folded.badge.y).toBeCloseTo(expanded.badge.y, 0);
      expect(folded.footer.y).toBeCloseTo(expanded.footer.y, 0);
      await page.locator(`#${id}-toggle`).click();
      await nav.getByRole("button", { name: label, exact: true }).click();
      await expect(panel).toBeHidden();
      const closed = await geometry();
      expect(closed.badge.y).toBeCloseTo(expanded.badge.y, 0);
    }
    await nav.getByRole("button", { name: "Controls", exact: true }).click();
    await expect(page.locator("#play .playback-label")).toBeHidden();
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Pause", exact: true }),
    ).toBeVisible();
    await expect(page.locator("#play .playback-icon")).toHaveText("Ⅱ");
    await expect(page.locator("#play .playback-label")).toBeHidden();
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await expect(page.locator("#play .playback-icon")).toHaveText("▶");
    await page.screenshot({
      path: `test-results/studio/mobile-dock-${viewport.width}.png`,
    });
  }
});

test("preview resolution follows the displayed canvas aspect ratio", async ({
  page,
}) => {
  const matchesCanvas = async () => {
    await expect
      .poll(async () =>
        page.locator("#stage").evaluate((canvas) => {
          const stage = canvas as HTMLCanvasElement;
          // Buffer dimensions are integers and adaptive quality may scale them down.
          // Allow one pixel of rounding on each axis, not a change in aspect ratio.
          const expectedWidth =
            (stage.clientWidth / stage.clientHeight) * stage.height;
          return (
            Math.abs(stage.width - expectedWidth) /
            (1 + stage.clientWidth / stage.clientHeight)
          );
        }),
      )
      .toBeLessThanOrEqual(1);
  };
  for (const viewport of [
    { width: 1280, height: 884 },
    { width: 390, height: 884 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.locator("[data-scene]")).toHaveCount(44);
    await matchesCanvas();
    await page.evaluate(() => {
      location.hash = "effects";
    });
    await expect(page.locator("#studio-effects-heading")).toBeVisible();
    await matchesCanvas();
    // A layout-only resize must update the GPU buffer without a window event.
    await page.locator("#stage").evaluate((canvas) => {
      canvas.style.width = "300px";
      canvas.style.height = "300px";
    });
    await matchesCanvas();
    await page.locator("#stage").evaluate((canvas) => {
      canvas.style.removeProperty("width");
      canvas.style.removeProperty("height");
    });
    await matchesCanvas();
    await page.screenshot({
      path: `test-results/studio/aspect-correct-preview-${viewport.width}.png`,
    });
    await page.locator("#studio-effects-heading a").click();
    await matchesCanvas();
  }
});

test("export and transport icons are centered and the seek control stays inside its card", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-scene]")).toHaveCount(44);
  // Check the painted SVG bounds as well as their image boxes: the original
  // assets had extra whitespace below/right of the actual icon paths.
  const iconOffsets = await page.evaluate(async () => {
    const result = [];
    for (const name of ["close", "next"]) {
      const source = await (await fetch(`/studio/${name}.svg`)).text();
      const svg = new DOMParser().parseFromString(source, "image/svg+xml")
        .documentElement as unknown as SVGSVGElement;
      svg.style.position = "absolute";
      svg.style.visibility = "hidden";
      document.body.append(svg);
      const bounds = svg.getBBox();
      const view = svg.viewBox.baseVal;
      result.push({
        x: bounds.x + bounds.width / 2 - view.x - view.width / 2,
        y: bounds.y + bounds.height / 2 - view.y - view.height / 2,
      });
      svg.remove();
    }
    return result;
  });
  for (const offset of iconOffsets) {
    expect(Math.abs(offset.x)).toBeLessThan(0.01);
    expect(Math.abs(offset.y)).toBeLessThan(0.01);
  }
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  for (const width of [1280, 412, 320]) {
    await page.setViewportSize({ width, height: 924 });
    if (width < 760) {
      const play = (await page.locator("#play").boundingBox())!;
      const next = (await page.locator("#playback-next").boundingBox())!;
      expect(play.width).toBe(next.width);
      expect(play.height).toBe(next.height);
      for (const [button, icon] of [
        ["#play", "#play .playback-icon"],
        ["#playback-next", "#playback-next img"],
      ]) {
        const { outer, inner } = await page.locator(button).evaluate(
          (element, selector) => ({
            outer: element.getBoundingClientRect().toJSON(),
            inner: document
              .querySelector(selector)!
              .getBoundingClientRect()
              .toJSON(),
          }),
          icon,
        );
        expect(inner.width).toBeGreaterThan(0);
        expect(inner.height).toBeGreaterThan(0);
        expect(inner.x + inner.width / 2).toBeCloseTo(
          outer.x + outer.width / 2,
          0,
        );
        expect(inner.y + inner.height / 2).toBeCloseTo(
          outer.y + outer.height / 2,
          0,
        );
      }
    }
    for (const progress of [0, 0.5, 1]) {
      await page.locator("#seek").evaluate((input, fraction) => {
        const seek = input as HTMLInputElement;
        seek.value = String(Number(seek.max) * fraction);
        seek.dispatchEvent(new Event("input", { bubbles: true }));
      }, progress);
      await expect(page.locator("#seek")).toHaveCSS(
        "--seek-progress",
        `${progress * 100}%`,
      );
      const footer = (await page.locator("footer").boundingBox())!;
      const seek = (await page.locator("#seek").boundingBox())!;
      expect(seek.x).toBeGreaterThan(footer.x + 8);
      expect(seek.x + seek.width).toBeLessThan(footer.x + footer.width - 8);
      expect(seek.y + seek.height).toBeLessThanOrEqual(
        footer.y + footer.height - 8,
      );
    }
    await page.screenshot({
      path: `test-results/studio/transport-alignment-${width}.png`,
    });
    await page.locator("#export-open").click();
    const button = (await page
      .locator("#export-dialog [data-close]")
      .boundingBox())!;
    const icon = (await page
      .locator("#export-dialog [data-close] img")
      .boundingBox())!;
    expect(icon.x + icon.width / 2).toBeCloseTo(button.x + button.width / 2, 0);
    expect(icon.y + icon.height / 2).toBeCloseTo(
      button.y + button.height / 2,
      0,
    );
    await page.getByRole("button", { name: "Close export" }).click();
    if (width < 760) {
      for (const [hash, panel] of [
        ["music", "#music-page"],
        ["effects", "#rack"],
      ]) {
        await page.evaluate((value) => {
          location.hash = value;
        }, hash);
        await expect(page.locator(panel)).toBeVisible();
        const box = (await page.locator(panel).boundingBox())!;
        const footer = (await page.locator("footer").boundingBox())!;
        expect(box.y + box.height).toBeLessThanOrEqual(footer.y);
      }
      await page.evaluate(() => {
        location.hash = "";
      });
    }
  }
});

test("studio navigation clears filters and restores collapsed route panels", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#catalog-list .catalog-row")).toHaveCount(3);
  await page.locator("#queue-toggle").click();
  await page.evaluate(() => {
    location.hash = "music";
  });
  await expect(page.locator("#queue-toggle")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  const filter = page.getByRole("searchbox", { name: "Filter tracks" });
  await filter.fill("download");
  await expect(page.locator("#catalog-list .catalog-row:visible")).toHaveCount(
    0,
  );
  await page.evaluate(() => {
    location.hash = "";
  });
  await expect(page.locator("#catalog-list .catalog-row:visible")).toHaveCount(
    3,
  );
  await expect(page.locator("#studio-track-search")).toHaveValue("");
  await page.locator("#rack-toggle").click();
  await page.locator("#focus").click();
  await page.evaluate(() => {
    location.hash = "effects";
  });
  await expect(page.locator("body")).not.toHaveClass(/focus-mode/);
  await expect(page.locator("#rack-toggle")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(page.locator("#rack-controls")).toBeVisible();
});

test("compact studio keeps volume and mobile controls reachable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/");
  await page.locator(".studio-options summary").click();
  await expect(page.locator("#studio-volume")).toBeVisible();
  await expect(page.locator("#playback-mode")).toBeVisible();
  await expect(page.locator("#about-open")).toBeVisible();
  await page.locator(".studio-options summary").click();
  await expect(page.locator("#scene-search")).toBeVisible();
});
