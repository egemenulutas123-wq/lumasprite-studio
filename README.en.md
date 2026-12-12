[Türkçe](README.md) / **English**

# LumaSprite Studio

[![Live demo · Vercel](https://img.shields.io/badge/Live%20demo-Vercel-171717?style=for-the-badge&logo=vercel&logoColor=white)](https://lumasprite-studio.vercel.app) · [Project portfolio ↗](https://egemen-portfoy.vercel.app/en/)

Every push to `main` deploys automatically to the existing live demo on Vercel.

**Draw pixels, animate frames, and test your sprite under a moving light.**

LumaSprite Studio is a browser-based pixel art editor and normal map studio. Draw or import a PNG, animate it in layers, and export a matching color and normal atlas for a game project.

![Crystal sprite, animation timeline, and WebGL2 light preview](docs/screenshots/lumasprite-studio.png)

## Why we built it

We wanted to bring pixel drawing, animation, lighting, and game-engine export into one workspace. The studio derives a height field from sprite color and transparency, so you can preview surface relief without drawing each frame’s normal map by hand.

| Feature | What it does |
| --- | --- |
| **Drawing** | Pencil, eraser, fill, palette, custom color, X/Y mirroring, and pixel grid |
| **Layers and animation** | Layer visibility, blank and duplicate frames, frame duration, playback, undo, and redo |
| **PNG and normals** | Add a PNG as a new layer and adjust Sobel depth, softness, and edge sharpness |
| **Lighting** | Move the light with your pointer and adjust elevation and specular strength |
| **Export** | Download matching sprite and normal atlases plus frame metadata in a ZIP |

![Tangent-space normal map for the same crystal sprite](docs/screenshots/lumasprite-normal.png)

## Run locally

Use Node.js 22.12+ and npm.

~~~sh
git clone https://github.com/egemenulutas123-wq/lumasprite-studio.git
cd lumasprite-studio
npm ci
npm run dev
~~~

Open the URL printed by Vite. Start with the sample crystal or create a blank sprite. PNG imports and new canvases support sizes up to **256 × 256 pixels**.

| Shortcut | Action |
| --- | --- |
| `B` / `E` / `G` | Pencil / eraser / fill |
| `Space` | Play or pause |
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Shift + Z` | Redo |

## From pixels to an atlas

1. TypeScript stores each frame as layered RGBA buffers. Canvas 2D composites the visible layers, builds thumbnails, and encodes PNGs.
2. Brightness and alpha produce a height field. Smoothing and the Sobel filter produce a tangent-space normal map.
3. The WebGL2 fragment shader samples color, normal, and height textures. It checks the height along rays toward the light and computes shadows and specular highlights.
4. The two atlases share one layout. A browser-side ZIP writer packages the PNGs and metadata with CRC-32 checksums.

| ZIP entry | Contents |
| --- | --- |
| `sprite-sheet.png` | Composited color frames |
| `normal-map.png` | Matching normal frames with the green channel pointing up (+Y) |
| `frames.json` | Atlas dimensions, frame rectangles measured from the top left, and frame durations in milliseconds |

## Implementation and verification

Bresenham interpolation fills gaps between pointer events. Pausing cancels the pending animation request so fast play/pause changes leave one playback loop. Chrome checks compare shader output with and without shadowing, measure specular response, decode both exported PNGs, and validate ZIP checksums and atlas coordinates.

~~~sh
npm run build
npm run test:browser
~~~

The browser test uses a local Chrome installation. Set `CHROME_PATH` if it is installed in a different location.

## Repository layout

~~~text
src/
├── main.ts         # Editor, timeline, history, and UI
├── project.ts      # Layers, frames, pixel edits, and sample sprite
├── normal.ts       # Height field and Sobel normals
├── lighting.ts     # WebGL2 shaders, textures, and drawing
├── export.ts       # Atlas, metadata, and ZIP export
└── style.css       # Responsive UI
tests/browser.mjs   # Chrome integration tests
docs/screenshots/   # Light preview and normal map
vite.config.ts      # Vite configuration
~~~
