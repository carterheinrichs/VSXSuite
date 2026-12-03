# Liquid surfaces, terrain, particles, ink, sculpture, and impacts

[Documentation home](../README.md) · [All visualizers](README.md)

Six contrasting scenes with shared controls, audio response, and support for the usual overlays, master FX, and video exports.

- **Liquid mercury** (Atmospheric): a shaded, rippling surface with moving highlights and caustic patterns. Bass expands and deepens ripples, mids warp the surface, waveform and spectrum displace it, and beats and attacks sharpen highlights.
- **Synthwave terrain** (Geometric): projected terrain rows with dark occlusion, spectral peaks, luminous grid accents, and a striped horizon sun. Bass brightens the landscape.
- **Orbital swarm** (Geometric): 96 glowing particles orbit through a rotating three-dimensional cloud. Bass expands orbits and spectral energy brightens individual particles.

- **Chromatic ink** (Atmospheric): layered pigments and fine veins swirl across a warm paper background. Bass distorts the flow and the waveform bends its contours.
- **Folded prism** (Geometric): a rotating hollow octahedron with twisting facets, moving slots, and reflective edges. Bass expands and turns its shell, mids twist its facets, and beats and attacks punch its silhouette, slots, and edge glow.
- **Impact pool** (Atmospheric): percussion attacks launch expanding colored ripples from changing locations. Each hit launches three to six ripples; sudden bass and energy surges launch ten. Up to 32 impacts overlap and fade; a faint standing-wave field remains between hits.

| Option | Default | Effect |
| --- | --- | --- |
| speed | 1 | Animation rate (0.1–3). |
| detail | 1 | Ripple frequency, terrain grid density, particle size, ink scale, sculpture slots, or standing-wave density (0.5–2). |
| intensity | 1.3 | Overall brightness (0.1–3). |
| hue | 0 | Palette offset through one color cycle (0–1). |
| Audio response | 1 | Music influence (0–2). Zero keeps ambient animation. |

Liquid mercury, Synthwave terrain, Orbital swarm, Chromatic ink, and Folded prism calculate motion directly from time. Impact pool retains 32 recent ripples and clears them on reset or backward seek.
