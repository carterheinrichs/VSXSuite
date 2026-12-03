import { test, expect } from "@playwright/test";

test("Audius search, gated downloads and connected folder requirement", async ({
  page,
}) => {
  await page.route("https://api.audius.co/v1/tracks/search?**", (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: "abc",
            title: "Free song",
            user: { name: "Artist" },
            is_downloadable: true,
          },
          {
            id: "def",
            title: "Restricted song",
            user: { name: "Artist" },
            is_downloadable: false,
          },
        ],
      },
    }),
  );
  await page.goto("/?ui=3#music");
  await page.getByRole("searchbox", { name: "Song or artist" }).fill("song");
  await page.getByRole("button", { name: "Search Audius" }).click();
  await expect(page.locator("#audius-results")).toContainText("Free song");
  await expect(
    page.getByRole("button", { name: "Download unavailable" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Download to folder" }).click();
  await expect(page.locator("#audius-status")).toContainText(
    "Connect a folder",
  );
});

test("Audius search errors are recoverable", async ({ page }) => {
  await page.route("https://api.audius.co/v1/tracks/search?**", (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.goto("/#music");
  await page.getByRole("searchbox", { name: "Song or artist" }).fill("song");
  await page.getByRole("button", { name: "Search Audius" }).click();
  await expect(page.locator("#audius-status")).toContainText("unavailable");
});

test("downloads into the connected folder and prevents overwrites", async ({
  page,
}) => {
  await page.route("https://api.audius.co/v1/tracks/search?**", (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: "abc",
            title: "New song",
            user: { name: "Artist" },
            is_downloadable: true,
          },
        ],
      },
    }),
  );
  await page.route("https://api.audius.co/v1/tracks/abc/download?**", (route) =>
    route.fulfill({
      contentType: "audio/mpeg",
      body: Buffer.from([0xff, 0xfb, 0x90, 0x00]),
    }),
  );
  await page.goto("/#music");
  await page.evaluate(async () => {
    const directory = await (
      await navigator.storage.getDirectory()
    ).getDirectoryHandle("downloads", { create: true });
    // @ts-expect-error Vite source module
    const { saveLibrary } = await import("/src/audio/LocalMusicLibrary.ts");
    await saveLibrary({ name: "downloads", directory, files: [] });
  });
  await page.reload();
  await expect(page.locator("#folder-status")).toContainText("downloads:");
  await page.getByRole("searchbox", { name: "Song or artist" }).fill("song");
  await page.getByRole("button", { name: "Search Audius" }).click();
  await page.getByRole("button", { name: "Download to folder" }).click();
  await expect(page.locator("#audius-status")).toContainText("Saved New song");
  await expect(page.locator("#folder-status")).toContainText("1 audio tracks");
  const size = await page.evaluate(async () => {
    const directory = await (
      await navigator.storage.getDirectory()
    ).getDirectoryHandle("downloads");
    return (
      await (
        await directory.getFileHandle("New song - Artist [Audius-abc].mp3")
      ).getFile()
    ).size;
  });
  expect(size).toBe(4);
  await expect(
    page.locator(".catalog-track-title").filter({ hasText: "New song" }),
  ).toHaveText("New song - Artist");
  await page.getByRole("button", { name: "Download to folder" }).click();
  await expect(page.locator("#audius-status")).toContainText("already exists");
});
