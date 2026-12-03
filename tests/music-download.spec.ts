import { test, expect } from "@playwright/test";
test.use({ serviceWorkers: "block" });

test("prepares a local command without contacting YouTube and clears stale commands", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (/youtube|googlevideo|api\/|vendor\/yt-dlp/.test(request.url()))
      unexpected.push(request.url());
  });
  await page.goto("/?ui=3");
  await page
    .getByRole("button", { name: "Download command", exact: true })
    .click();
  await page
    .getByLabel("YouTube video URL", { exact: true })
    .fill("https://youtu.be/TDXYmEx64_I");
  await page
    .getByLabel("Full path to music folder", { exact: true })
    .fill("C:\\Music\\O'Brien");
  await page.getByLabel("Terminal", { exact: true }).selectOption("powershell");
  await page
    .getByRole("button", { name: "Prepare command", exact: true })
    .click();
  const output = page.getByLabel("yt-dlp command", { exact: true });
  await expect(output).toHaveValue(/bestaudio\[ext=m4a\]/);
  const command = await output.inputValue();
  expect(command).toContain("'C:\\Music\\O''Brien'");
  await page.getByRole("button", { name: "Copy command", exact: true }).click();
  await expect(
    page.locator(".music-download-form [role=status]"),
  ).toContainText("Command copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    command,
  );
  await page.getByLabel("Audio format", { exact: true }).selectOption("opus");
  await expect(output).toHaveValue("");
  await expect(
    page.getByRole("button", { name: "Copy command", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Prepare command", exact: true })
    .click();
  await expect(output).toHaveValue(/--audio-format/);
  await page
    .getByRole("button", { name: "Refresh music folder", exact: true })
    .click();
  await expect(
    page.locator(".music-download-form [role=status]"),
  ).toContainText("Connect a folder");
  expect(unexpected).toEqual([]);
  await page.reload();
  await page
    .getByRole("button", { name: "Download command", exact: true })
    .click();
  await expect(
    page.getByLabel("Full path to music folder", { exact: true }),
  ).toHaveValue("C:\\Music\\O'Brien");
});
