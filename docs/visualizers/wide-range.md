# Liquid mercury, Synthwave terrain, and Orbital swarm

[Documentation home](../README.md) · [All visualizers](README.md)

Three contrasting scenes with shared controls, audio response, and support for the usual overlays, master FX, and video exports.

- **Liquid mercury** (Atmospheric): a shaded, rippling surface with moving highlights and caustic patterns. Bass deepens ripples; treble brightens reflections.
- **Synthwave terrain** (Geometric): projected terrain rows with dark occlusion, spectral peaks, luminous grid accents, and a striped horizon sun. Bass brightens the landscape.
- **Orbital swarm** (Geometric): 96 glowing particles orbit through a rotating three-dimensional cloud. Bass expands orbits and spectral energy brightens individual particles.

| Option | Default | Effect |
| --- | --- | --- |
| speed | 1 | Animation rate (0.1–3). |
| detail | 1 | Ripple frequency, terrain grid density, or particle size (0.5–2). |
| intensity | 1.3 | Overall brightness (0.1–3). |
| hue | 0 | Palette offset through one color cycle (0–1). |
| Audio response | 1 | Music influence (0–2). Zero keeps ambient animation. |

These scenes calculate motion directly from time, so seeking and exporting do not depend on accumulated frame history.
