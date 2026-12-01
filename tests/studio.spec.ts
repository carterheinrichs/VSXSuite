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
