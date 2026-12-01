import { test, expect } from "@playwright/test";

test("Stitch desktop keeps live controls and library navigation connected", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-revision", "3");
  await expect(page.locator("#right-panels [data-scene]")).toHaveCount(35);
  await expect(page.locator("#left-panels #catalog")).toBeVisible();
  await expect(page.locator("#left-panels #queue")).toBeVisible();
  await page.screenshot({ path: "artifacts/stitch-desktop.png" });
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
  await expect(page.locator("[data-scene]")).toHaveCount(35);
  await page.screenshot({ path: "artifacts/stitch-mobile.png" });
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
    await expect(page.locator("[data-scene]")).toHaveCount(35);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `artifacts/figma-player-${width}.png` });
    await page.locator("#export-open").click();
    await expect(page.locator("#studio-export-geometry")).toHaveText(
      "16:9 · 2560×1440",
    );
    await page.locator("#export-portrait").check();
    await expect(page.locator("#studio-export-geometry")).toHaveText(
      "9:16 · 1440×2560",
    );
    await page.screenshot({ path: `artifacts/figma-export-${width}.png` });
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
    await page.screenshot({ path: `artifacts/figma-library-${width}.png` });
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
    await page.screenshot({ path: `artifacts/figma-effects-${width}.png` });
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
  await expect(page.locator("[data-scene]")).toHaveCount(35);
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
    await expect(page.locator("[data-scene]")).toHaveCount(35);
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
