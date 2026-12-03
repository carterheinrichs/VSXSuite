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
    for (const mode of [
      "liquid",
      "terrain",
      "particles",
      "ink",
      "sculpture",
      "shockwaves",
    ] as const) {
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
        const capture = (time = 1, reset = true) => {
          if (reset) scene.reset();
          scene.update(audio.frame, time, 1 / 60);
          scene.render(renderer, target, read);
          const pixels = new Uint8Array(w * h * 4);
          renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
          return pixels;
        };
        scene.params.hue = 0;
        audio.bytes.fill(0, 0, 512);
        audio.texture.needsUpdate = true;
        Object.assign(audio.frame, {
          bass: 0,
          mid: 0,
          treble: 0,
          rms: 0,
          beat: 0,
          kick: false,
          lowAttack: 0,
        });
        const silent = capture();
        audio.bytes.fill(180, 0, 512);
        audio.texture.needsUpdate = true;
        Object.assign(audio.frame, {
          bass: 0.8,
          mid: 0.6,
          treble: 0.5,
          rms: 0.7,
          beat: 1,
          kick: true,
          lowAttack: 0.8,
        });
        const active = capture();
        if (mode === "liquid") {
          // Measure surface changes without the RMS brightness multiplier.
          audio.frame.rms = 0;
          const displaced = capture();
          let difference = 0;
          for (let i = 0; i < displaced.length; i++)
            if (i % 4 !== 3) difference += Math.abs(displaced[i] - silent[i]);
          results.push({
            id: "mercury displacement",
            strongResponse: difference / (w * h * 3) > 8,
          });
          scene.params.reactivity = 0;
          const unreactive = capture();
          Object.assign(audio.frame, {
            bass: 0,
            mid: 0,
            treble: 0,
            beat: 0,
            kick: false,
            lowAttack: 0,
          });
          audio.bytes.fill(0, 0, 512);
          audio.texture.needsUpdate = true;
          const quiet = capture();
          results.push({
            id: "mercury response disabled",
            disabled: quiet.every(
              (v: number, i: number) => v === unreactive[i],
            ),
          });
          scene.params.reactivity = 1;
          Object.assign(audio.frame, {
            bass: 0.8,
            mid: 0.6,
            treble: 0.5,
            rms: 0.7,
            beat: 1,
            kick: true,
            lowAttack: 0.8,
          });
          audio.bytes.fill(180, 0, 512);
          audio.texture.needsUpdate = true;
        }
        scene.params.hue = 0.5;
        const custom = capture();
        const repeated = capture();
        const moved = capture(2);
        if (mode === "shockwaves") {
          Object.assign(audio.frame, {
            bass: 0,
            rms: 0,
            beat: 0,
            kick: false,
            lowAttack: 0,
          });
          const lingering = capture(2.5, false);
          const cleared = capture(2.5);
          results.push({
            id: "impact lifetime",
            retains: lingering.some((v: number, i: number) => v !== cleared[i]),
          });
          const expired = capture(7, false);
          const empty = capture(7);
          results.push({
            id: "impact expiry",
            expires: expired.every((v: number, i: number) => v === empty[i]),
          });
        }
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
    const pool = new M.WideRangeModule(
      "impact-pool",
      "Impact pool",
      "shockwaves",
    );
    pool.init(renderer, 128, 80);
    // Count live ripple events to verify bursts and retriggers independently of bloom.
    const count = () =>
      pool.pass.material.uniforms.uImpacts.value.filter(
        (hit: { w: number }) => hit.w > 0,
      ).length;
    Object.assign(audio.frame, {
      bass: 0.1,
      rms: 0.1,
      beat: 0.2,
      kick: false,
      lowAttack: 0.25,
    });
    pool.update(audio.frame, 1, 1 / 60);
    const ordinary = count();
    pool.update(audio.frame, 1.3, 0.3);
    const rolling = count();
    Object.assign(audio.frame, {
      bass: 1,
      rms: 1,
      beat: 1,
      kick: true,
      lowAttack: 1,
    });
    pool.update(audio.frame, 1.5, 0.2);
    const dropped = count();
    // A fresh attack can fire while the beat envelope remains high.
    Object.assign(audio.frame, { lowAttack: 0.2, kick: false });
    pool.update(audio.frame, 1.6, 0.1);
    Object.assign(audio.frame, { lowAttack: 0.9 });
    pool.update(audio.frame, 1.7, 0.1);
    results.push({
      id: "pool bursts",
      ordinary: ordinary >= 3,
      rolling: rolling > ordinary,
      drop: dropped - rolling >= 10,
      freshAttack: count() > dropped,
    });
    pool.reset();
    results.push({ id: "pool reset", cleared: count() === 0 });
    pool.dispose();
    audio.dispose();
    renderer.dispose();
    return results;
  });
  for (const result of results)
    for (const [key, value] of Object.entries(result))
      if (key !== "id") expect(value, `${result.id}: ${key}`).toBe(true);
  expect(errors).toEqual([]);
});
