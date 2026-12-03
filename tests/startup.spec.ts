import { test, expect } from "@playwright/test";

test("cold startup hides panels until the studio layout is ready", async ({
  page,
}) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/src/main.ts", async (route) => {
    await pending;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator("#startup-status")).toBeVisible();
  for (const selector of ["header", "#library", "#rack", "#queue", "footer"]) {
    await expect(page.locator(selector)).toBeHidden();
  }
  release();
  await expect(page.locator("#startup-status")).toBeHidden();
  await expect(page.locator("#right-panels [data-scene]")).toHaveCount(41);
  await expect(page.locator("#left-panels #catalog")).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();
});

test("graphics startup failures show an error without exposing unfinished panels", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: any[]
    ) {
      if (args[0] === "webgl2") return null;
      return getContext.apply(this, args as any);
    } as typeof getContext;
  });
  await page.goto("/");
  await expect(page.locator("#error")).toBeVisible();
  await expect(page.locator("#error")).toContainText("WebGL2");
  await expect(page.locator("#startup-status")).toBeHidden();
  await expect(page.locator("#library")).toBeHidden();
});
