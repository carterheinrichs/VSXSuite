# Third-party notices

VSXSuite uses the following third-party libraries and shader code:

## Experimental browser downloader

`@project516/yt-dlp-wasm` 0.7.0 runs yt-dlp in a browser worker. The package declares **AGPL-3.0-or-later AND Unlicense**. Its JavaScript is served unmodified under `/vendor/yt-dlp-wasm/src/`; its Python source is included in the wheel under `/vendor/yt-dlp-wasm/dist/`. The build also publishes the AGPL text, upstream Unlicense, and `SOURCE.txt` alongside those assets. [Source project](https://github.com/Project516/yt-dlp-wasm), [exact npm package](https://www.npmjs.com/package/@project516/yt-dlp-wasm/v/0.7.0), [AGPL license text](docs/licenses/yt-dlp-wasm-AGPL.txt).

The downloader loads pinned Pyodide and Python dependencies from their CDNs. Pyodide is distributed under MPL-2.0; its bundled packages retain their own licenses. The audio-only flow does not request FFmpeg postprocessing. The dependency includes an optional FFmpeg WebAssembly bridge; its upstream core is fetched only if used. The Cloudflare relay is VSXSuite code implementing the package's documented transport protocol, with a narrower YouTube host allowlist and no cookie forwarding.

---

## Three.js (`three`)

3D rendering, WebGL2 render targets, shader passes, and scene utilities (`RoomEnvironment`, `Reflector`, `BufferGeometryUtils`) use [Three.js](https://github.com/mrdoob/three.js), under the MIT License. See `node_modules/three/LICENSE` for the package license file.

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

---

## Tweakpane (`tweakpane`, `@tweakpane/core`)

Interactive parameter controls and folders in the control rack use [Tweakpane](https://github.com/cocopon/tweakpane) and `@tweakpane/core`, by cocopon, under the MIT License.

Copyright (c) 2016 cocopon

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

---

## Mediabunny (`mediabunny`)

Video encoding and WebM muxing use [Mediabunny](https://github.com/Vanilagy/mediabunny), by Vanilagy, under the [Mozilla Public License 2.0 (MPL-2.0)](https://www.mozilla.org/MPL/2.0/).

Copyright (c) 2026-present, Vanilagy and contributors

Its unmodified source and license are distributed in the `mediabunny` npm package; source is available at the linked repository. See `node_modules/mediabunny/LICENSE` for the full license.

---

## webgl-noise (`src/shaders/simplex.ts`)

The 3D simplex noise algorithm in `src/shaders/simplex.ts` is adapted from [webgl-noise](https://github.com/ashima/webgl-noise) by Ashima Arts and Stefan Gustavson, under the MIT License.

Copyright (C) 2011 Ashima Arts. All rights reserved.
Copyright (C) 2011-2016 Stefan Gustavson. All rights reserved.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

---

## Bundled Music Tracks (`music/`)

VSXSuite's software and source code are licensed under the MIT License (see `LICENSE`), but the audio tracks in `music/` (`ansimuz - cyber runner.mp3`, `DesertDev - Red Theads Soundtrack.mp3`, and `Ruskerdax - Pondering the Cosmos.mp3`) are excluded from the repository's MIT License. All rights to these tracks remain with their respective artists and creators (`ansimuz`, `DesertDev`, `Ruskerdax`) under the licenses under which they were originally released.
