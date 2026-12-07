import { test, expect } from "@playwright/test";

test("Mandelbrot renders detail with strong, optional audio response", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  const thumbnail = page.locator('[data-scene="mandelbrot"] img');
  await thumbnail.scrollIntoViewIfNeeded();
  await expect(thumbnail).toHaveJSProperty("complete", true);
  await expect(thumbnail).toHaveJSProperty("naturalWidth", 320);
  const results = await page.evaluate(async () => {
    // @ts-expect-error Vite browser import.
    const T = await import("/node_modules/three/build/three.module.js");
    // @ts-expect-error Vite browser import.
    const { MandelbrotModule } =
      await import("/src/modules/MandelbrotModule.ts");
    // @ts-expect-error Vite browser import.
    const { AudioEngine } = await import("/src/audio/AudioEngine.ts");
    const renderer = new T.WebGLRenderer();
    const audio = new AudioEngine();
    const scene = new MandelbrotModule();
    scene.init(renderer, 128, 80);
    scene.params.speed = 0;
    const results = [];
    for (const [w, h] of [
      [128, 80],
      [80, 128],
    ]) {
      scene.resize(w, h);
      const target = new T.WebGLRenderTarget(w, h);
      const read = new T.WebGLRenderTarget(w, h);
      const render = (level: number, reactivity: number) => {
        scene.reset();
        scene.params.reactivity = reactivity;
        const frame = audio.update(0, 0);
        Object.assign(frame, {
          bass: level,
          subBass: level,
          treble: level,
          mid: level,
          rms: level,
          beat: level,
          kick: level > 0,
        });
        for (let i = 0; i < 120; i++) scene.update(frame, i / 60, 1 / 60);
        scene.render(renderer, target, read);
        const pixels = new Uint8Array(w * h * 4);
        renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
        return pixels;
      };
      const silent = render(0, 1),
        active = render(0.9, 1),
        disabled = render(0.9, 0);
      let difference = 0,
        min = 255,
        max = 0,
        lit = 0;
      for (let i = 0; i < active.length; i += 4) {
        const brightness = (silent[i] + silent[i + 1] + silent[i + 2]) / 3;
        min = Math.min(min, brightness);
        max = Math.max(max, brightness);
        if (brightness > 10) lit++;
        for (let j = 0; j < 3; j++)
          difference += Math.abs(active[i + j] - silent[i + j]);
      }
      results.push({
        difference: difference / (w * h * 3),
        contrast: max - min,
        lit: lit / (w * h),
        disabledMatches: disabled.every(
          (v: number, i: number) => v === silent[i],
        ),
      });
      // Exercise the deep zoom, nested reveal, and chapter boundary on the GPU.
      scene.reset();
      scene.params.speed = 1;
      scene.params.reactivity = 0;
      const frame = audio.update(0, 0);
      const chapters: string[] = [];
      for (let i = 0; i <= 450; i++) {
        scene.update(frame, i / 10, 0.1);
        if ([120, 180, 215, 220, 340, 440].includes(i)) {
          scene.render(renderer, target, read);
          const pixels = new Uint8Array(w * h * 4);
          renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
          if (
            !pixels.some(
              (value: number, index: number) => index % 4 !== 3 && value > 30,
            )
          )
            throw new Error(`Blank recursive chapter at ${i}`);
          chapters.push(Array.from(pixels).join(","));
        }
      }
      if (new Set(chapters).size !== chapters.length)
        throw new Error("Recursive camera stalled");
      scene.params.speed = 0;
      target.dispose();
      read.dispose();
    }
    scene.dispose();
    renderer.dispose();
    audio.dispose();
    return results;
  });
  for (const result of results) {
    expect(result.contrast).toBeGreaterThan(30);
    expect(result.lit).toBeGreaterThan(0.2);
    expect(result.difference).toBeGreaterThan(15);
    expect(result.difference).toBeLessThan(140);
    expect(result.disabledMatches).toBe(true);
  }
  expect(errors).toEqual([]);
});
