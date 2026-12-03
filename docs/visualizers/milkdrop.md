# Milkdrop feedback scenes

[Documentation home](../README.md) · [All visualizers](README.md)

Three original scenes inspired by the liquid motion, waveform shapes, and persistent trails of classic MilkDrop visualizers. These are native VSXSuite shaders; they do not load MilkDrop preset files.

- **Milkdrop — Liquid tunnel**: rotating waveform rings stretch outward through a warped tunnel.
- **Milkdrop — Mirror bloom**: six mirrored waveform petals leave twisting kaleidoscopic trails.
- **Milkdrop — Plasma pool**: flowing plasma contours mix with an audio-driven scope ring.

Find them in the Atmospheric library category. Shared overlays, master FX, and video export apply. Each scene owns its feedback history, preserves trails on resize, and clears history when playback resets or seeks backward.

| Option | Default | Effect |
| --- | --- | --- |
| Trail retention | 0.96 | Retains more of the previous frame at higher values (0.8–0.99). |
| warp | 0.65 | Strength of the evolving feedback distortion (0–2). |
| speed | 1 | Rate of pattern motion and color cycling (0.1–3). |
| intensity | 1.3 | Brightness of newly drawn shapes (0.1–3). |
| hue | 0 | Palette offset through one color cycle (0–1). |
| Audio response | 1 | Waveform, spectrum, bass, and beat influence (0–2). Zero keeps ambient motion. |
