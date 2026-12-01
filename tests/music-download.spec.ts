import { test, expect } from "@playwright/test";
test.use({ serviceWorkers: "block" });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(WebAssembly, "Suspending", {
      value: () => {},
      configurable: true,
    });
    Object.defineProperty(WebAssembly, "promising", {
      value: () => {},
      configurable: true,
    });
    let file: File | undefined;
    const directory = {
      kind: "directory",
      name: "My Music",
      queryPermission: async () => "granted",
      requestPermission: async () => "granted",
      async *values() {
        if (file) yield { kind: "file", getFile: async () => file };
      },
      async getFileHandle(name: string, options?: { create?: boolean }) {
        if (!options?.create && file?.name !== name)
          throw new DOMException("Not found", "NotFoundError");
        return {
          getFile: async () => file,
          createWritable: async () => ({
            write: async (data: Blob) => {
              file = new File([data], name, { type: "audio/mp4" });
            },
            close: async () => {},
            abort: async () => {},
          }),
        };
      },
    };
    Object.defineProperty(window, "showDirectoryPicker", {
      value: async () => directory,
    });
  });
});

test("browser download writes audio into the chosen folder and adds it to the local library", async ({
  page,
}) => {
  let runtimeRequests = 0;
  await page.route("**/vendor/yt-dlp-wasm/src/worker.mjs", (route) => {
    runtimeRequests++;
    return route.fulfill({
      contentType: "application/javascript",
      body: `
      self.onmessage = ({data}) => {
        let result = null;
        if (data.method === 'init' && !data.options.corsProxy.endsWith('/api/youtube-relay')) throw Error('Missing relay');
        if (data.method === 'extractInfo') result = {id: 'abcdefghijk', duration: 60};
        if (data.method === 'download') {
          if (!data.options.noplaylist || data.options.format.includes('+')) throw Error('Expected native audio only');
          postMessage({type: 'progress', id: data.id, event: {type: 'download', status: 'downloading', downloadedBytes: 100, totalBytes: 100}});
          result = [{name: 'Test audio.m4a', data: new Uint8Array([1,2,3]), mimeType: 'audio/mp4'}];
        }
        postMessage({type: 'result', id: data.id, result});
      };`,
    });
  });
  await page.goto("/?ui=3");
  await expect(page.locator("#catalog-list")).toBeVisible();
  expect(runtimeRequests).toBe(0);
  await page
    .getByRole("button", { name: "Server download", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Choose download folder", exact: true })
    .click();
  await expect(page.locator(".music-download-form [role=status]")).toHaveText(
    "Download folder ready.",
  );
  await page.locator("#youtube-url").fill("https://youtu.be/abcdefghijk");
  await page
    .getByRole("button", { name: "Download audio", exact: true })
    .click();
  await expect(page.locator(".music-download-form [role=status]")).toHaveText(
    "Saved Test audio.m4a to My Music.",
  );
  expect(runtimeRequests).toBe(1);
  await page
    .getByRole("button", { name: "Local library", exact: true })
    .click();
  await expect(
    page.locator(".catalog-track-title").filter({ hasText: "Test audio" }),
  ).toBeVisible();
});

test("runtime initialization can be cancelled without writing a file", async ({
  page,
}) => {
  await page.route("**/vendor/yt-dlp-wasm/src/worker.mjs", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "self.onmessage = () => {};",
    }),
  );
  await page.goto("/?ui=3");
  await page
    .getByRole("button", { name: "Server download", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Choose download folder", exact: true })
    .click();
  await expect(page.locator(".music-download-form [role=status]")).toHaveText(
    "Download folder ready.",
  );
  await page.locator("#youtube-url").fill("https://youtu.be/abcdefghijk");
  await page
    .getByRole("button", { name: "Download audio", exact: true })
    .click();
  await expect(
    page.locator(".music-download-form [role=status]"),
  ).toContainText("Loading browser downloader");
  await page
    .getByRole("button", { name: "Cancel download", exact: true })
    .click();
  await expect(page.locator(".music-download-form [role=status]")).toHaveText(
    "Download cancelled.",
  );
  await expect(
    page.getByRole("button", { name: "Download audio", exact: true }),
  ).toBeEnabled();
  await expect(
    page.locator(".catalog-track-title").filter({ hasText: "Test audio" }),
  ).toHaveCount(0);
});
