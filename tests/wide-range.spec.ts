import { test, expect } from "@playwright/test";

test("wide-range scenes render, react to audio and accept customization", async ({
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
    const M = await import("/src/modules/WideRangeModules.ts");
    // @ts-expect-error Vite browser module.
    const { AudioEngine } = await import("/src/audio/AudioEngine.ts");
    const renderer = new T.WebGLRenderer();
    const audio = new AudioEngine();
    const results = [];
    for (const mode of ["liquid", "terrain", "particles"] as const) {
      const scene = new M.WideRangeModule(
        `wide-range-${mode}`,
        "Wide range",
        mode,
      );
      scene.init(renderer, 128, 80);
      for (const [w, h] of [
        [128, 80],
        [80, 128],
      ]) {
        scene.resize(w, h);
        const target = new T.WebGLRenderTarget(w, h);
        const read = new T.WebGLRenderTarget(w, h);
        const capture = (time = 1) => {
          scene.reset();
          scene.update(audio.frame, time, 1 / 60);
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
        const moved = capture(2);
        results.push({
          id: scene.id,
          animated: moved.some((v: number, i: number) => v !== custom[i]),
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
    expect(result.animated, result.id).toBe(true);
    expect(result.reset, result.id).toBe(true);
    expect(result.lit, result.id).toBe(true);
    expect(result.reactive, result.id).toBe(true);
    expect(result.custom, result.id).toBe(true);
  }
  expect(errors).toEqual([]);
});
