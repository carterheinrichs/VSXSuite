import { test, expect } from "@playwright/test";

test("MilkDrop-inspired scenes render, react to audio and accept customization", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  const results = await page.evaluate(async () => {
    // @ts-expect-error Vite browser module.
    const T = await import("/node_modules/three/build/three.module.js");
    // @ts-expect-error Vite browser module.
    const M = await import("/src/modules/MilkdropModules.ts");
    // @ts-expect-error Vite browser module.
    const { AudioEngine } = await import("/src/audio/AudioEngine.ts");
    const renderer = new T.WebGLRenderer();
    const audio = new AudioEngine();
    const results = [];
    for (const mode of [0, 1, 2]) {
      const scene = new M.MilkdropModule(`milkdrop-${mode}`, "Feedback", mode);
      scene.init(renderer, 128, 80);
      for (const [w, h] of [
        [128, 80],
        [80, 128],
      ]) {
        scene.resize(w, h);
        const target = new T.WebGLRenderTarget(w, h);
        const read = new T.WebGLRenderTarget(w, h);
        const capture = () => {
          scene.reset();
          scene.update(audio.frame, 1, 1 / 60);
          scene.render(renderer, target, read);
          const pixels = new Uint8Array(w * h * 4);
          renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
          return pixels;
        };
        scene.params.hue = 0;
        audio.bytes.fill(0, 0, 512);
        audio.texture.needsUpdate = true;
        Object.assign(audio.frame, { bass: 0, rms: 0 });
        const silent = capture();
        audio.bytes.fill(180, 0, 512);
        audio.texture.needsUpdate = true;
        Object.assign(audio.frame, { bass: 0.8, rms: 0.7 });
        const active = capture();
        scene.params.hue = 0.5;
        const custom = capture();
        const repeated = capture();
        results.push({
          id: scene.id,
          reset: custom.every((v: number, i: number) => v === repeated[i]),
          lit: active.some((v: number, i: number) => i % 4 !== 3 && v > 25),
          reactive: active.some((v: number, i: number) => v !== silent[i]),
          custom: custom.some((v: number, i: number) => v !== active[i]),
        });
        target.dispose();
        read.dispose();
      }
      scene.dispose();
    }
    audio.dispose();
    renderer.dispose();
    return results;
  });
  for (const result of results) {
    expect(result.reset, result.id).toBe(true);
    expect(result.lit, result.id).toBe(true);
    expect(result.reactive, result.id).toBe(true);
    expect(result.custom, result.id).toBe(true);
  }
  expect(errors).toEqual([]);
});

test("Milkdrop rings stay continuous across the polar angle seam", async ({
  page,
}) => {
  await page.goto("/");
  const differences = await page.evaluate(async () => {
    // @ts-expect-error Vite browser module.
    const T = await import("/node_modules/three/build/three.module.js");
    // @ts-expect-error Vite browser module.
    const { MilkdropModule } = await import("/src/modules/MilkdropModules.ts");
    // @ts-expect-error Vite browser module.
    const { AudioEngine } = await import("/src/audio/AudioEngine.ts");
    const renderer = new T.WebGLRenderer();
    const audio = new AudioEngine();
    // Both spectrum and waveform have unequal endpoints, as real audio does.
    for (let i = 0; i < audio.bytes.length; i++)
      audio.bytes[i] = i % 512 < 256 ? 32 : 224;
    audio.texture.needsUpdate = true;
    const size = 512;
    const target = new T.WebGLRenderTarget(size, size);
    const pixels = new Uint8Array(size * size * 4);
    const differences = [];
    for (const mode of [0]) {
      const scene = new MilkdropModule("seam", "Seam", mode);
      scene.init(renderer, size, size);
      scene.params.persistence = 0.8;
      scene.params.intensity = 3;
      // Flatten the analytic ring at the seam so its slope does not mask a tear.
      scene.update(audio.frame, Math.PI / 1.3, 1 / 60);
      scene.render(renderer, target);
      renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
      let maximum = 0;
      let brightness = 0;
      // Adjacent rows straddle atan's branch cut on the left of the ring.
      for (let x = 24; x < 220; x++) {
        for (let channel = 0; channel < 3; channel++) {
          const below = pixels[((size / 2 - 1) * size + x) * 4 + channel];
          const above = pixels[((size / 2) * size + x) * 4 + channel];
          const nextBelow = pixels[((size / 2 - 2) * size + x) * 4 + channel];
          const nextAbove = pixels[((size / 2 + 1) * size + x) * 4 + channel];
          // Allow the normal slope of a thin ring; detect an extra jump at the seam.
          const slope = Math.max(
            Math.abs(below - nextBelow),
            Math.abs(nextAbove - above),
          );
          maximum = Math.max(maximum, Math.abs(above - below) - slope);
          brightness = Math.max(brightness, above, below);
        }
      }
      differences.push({ mode, maximum, brightness });
      scene.dispose();
    }
    target.dispose();
    audio.dispose();
    renderer.dispose();
    return differences;
  });
  for (const result of differences) {
    expect(result.brightness, `mode ${result.mode} is visible`).toBeGreaterThan(
      20,
    );
    expect(result.maximum, `mode ${result.mode} seam`).toBeLessThan(15);
  }
});
