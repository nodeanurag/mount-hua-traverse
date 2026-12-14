# Mount Hua Traverse (Huashan / 华山) — Design & Architecture Specification

A procedural first-person Three.js + WebGL 2 exploration of **Mount Hua (Huashan)** in Shaanxi, China, paired with an editable 1080p FPV short film pipeline. Inspired by [`khumbu-traverse`](https://github.com/shubhu121/khumbu-traverse.git), this project replaces Himalayan glacial moraines and snowfields with Huashan's signature geology and vertical traverse: **exfoliated granite domes, sheer fault scarps, rock-cut stone staircases, knife-edge ridges, cliffside plank walks, and a layered sea of clouds**.

---

## 1. Core Concept & Route Geography

Rather than a flat valley approach, the experience compresses the iconic Huashan ridge traverse into a continuous **~3.2 km** first-person ascent across four distinct vertical environments:

| Segment (`n` in metres) | Landmark / Setting | Vertical Experience |
| :--- | :--- | :--- |
| `0 – 750` | **Thousand-Foot Gorge & North Approach** | Steep rock-cut granite steps rising out of a narrow shadowed chasm between sheer walls. |
| `750 – 1550` | **North Peak (Cloud Terrace) Saddle** | Emerging above the valley mist onto a sunlit granite shoulder with East, West, and South Peaks on the skyline. |
| `1550 – 2350` | **Black Dragon Ridge (*Canglong Ling*)** | Knife-edge granite spine with steep drop-offs on both flanks, stone balustrades, and iron chain posts. |
| `2350 – 3200` | **Plank Walk (*Changkong Zhandao*) → South Peak** | Cliff-bolted timber plank ledge traversing a sheer vertical face above the sea of clouds, climbing to the South Peak summit pavilion. |

### Coordinate & Scale Conventions
- **Local metres**: `+x` crosses the ridge/gorge laterally, `+n` (mapped to `-z` in Three.js world space) progresses along the traverse toward the South Peak, `+y` is elevation in metres above the lower gorge datum.
- **Regional survey grid (`region`)**: `2049 × 2049` covering a `20 km × 20 km` granite massif (North, East, South, West, and Middle Peaks registered on realistic bearings and relative heights).
- **High-resolution corridor (`corridor` / `highlands`)**: High-density elevation + normal + cliff-face displacement along the walkable spine and adjacent gorge walls so steps, ledges, and vertical fault faces stay crisp at eye level (`1.68 m`).

---

## 2. Technical Architecture (Adapted from `khumbu-traverse`)

### Stack & Runtime Constraints
- **Runtime**: `three` + `vite`, ES modules (`"type": "module"`), targeting **WebGL 2** (`reversedDepthBuffer: true`, `ACESFilmicToneMapping`, `SRGBColorSpace`).
- **Offline Film Tools (optional)**: `playwright-core` + local Chrome + `ffmpeg` / `ffprobe` for rendering the 1920×1080 30 fps FPV film and synthesized 48 kHz stereo soundtrack.
- **Zero external 3D/texture runtime assets**: All heightfields, granite textures, lighting maps, and rock-section volumes are generated deterministically by `scripts/bake.mjs` into `public/generated/*.bin.gz` (or seeded from optional 30m Copernicus/SRTM DEM elevation data during the bake step).

### Directory Layout (Target Project)
```text
mount-hua-traverse/
├── index.html
├── package.json
├── vite.config.js
├── scripts/
│   ├── bake.mjs                 # Deterministic terrain, lighting & texture baker (SHA-256 cached)
│   ├── granite-massif.mjs       # Five-peak domes, exfoliation shells & vertical fault scarps
│   ├── gorge-erosion.mjs        # Chasm incision, vertical water-streak channels & talus cones
│   ├── stone-stairs.mjs         # Carved granite step profiles & balustrade curbs
│   ├── slope-light.mjs          # Horizon-angle sky irradiance & gorge occlusion bake
│   ├── granite-surface.mjs      # Procedural feldspar/quartz/mica grain & weathering maps
│   └── rock-sections.mjs        # 3D Data3DTexture rock fracture/foliation volume
├── src/
│   ├── main.js                  # Pointer-lock walk, stair/ridge collision, adaptive resolution
│   ├── expedition-scene.js      # WebGLRenderer, reversed-depth sort, sky dome & cloud-sea uniforms
│   ├── geography.js             # Peak crests, spine spline trail(n), massif & gorge equations
│   ├── trail-bed.js             # Local stair treads, ridge spine, plank-walk deck & cliff margins
│   ├── terrain.js               # Compressed .bin.gz loader, chunked LOD mesh, custom GLSL shader
│   ├── relief-mesh.js           # Adaptive radial/corridor mesh tessellation
│   ├── terrain-visibility.js    # Horizon edge caching & screened terrain culling
│   ├── cliff-props.js           # Instanced iron chains, stone posts, timber planks & anchors
│   ├── pines.js                 # Instanced gnarled Huashan cliff pines & root clusters
│   ├── boulders.js              # Instanced granite scree, erratic blocks & rockfall clusters
│   ├── cloud-sea.js             # Layered gorge mist & drifting sea-of-clouds shader pass
│   ├── audio.js                 # Opt-in procedural Web Audio (gorge wind, footsteps, temple bell)
│   ├── grid-packing.js          # Quantized RGBA grid pack/unpack helpers
│   └── math.js                  # Seeded PRNG, value noise, fBm, smoothstep, clamp, mix
└── film/
    ├── SPEC.md                  # Shot list & 50s FPV film timing
    ├── flight-path.js           # Spline camera marks skimming ridge, gorge & plank walk
    ├── render.mjs               # Headless Chrome + FFmpeg multi-take capture & audio mux
    └── sound.mjs                # Synthesized stereo wind, cliff echoes & resonant low drone
```

---

## 3. Mount Hua–Specific Systems

### A. Granite Geomorphology (`granite-massif.mjs`, `geography.js`)
Unlike glacial U-shaped valleys with lateral moraines, Huashan consists of Mesozoic **monzogranite domes** sliced by steep tectonic joints:
- **Exfoliation Domes**: Smooth convex upper crowns (`pow`/`smooth` dome profiles) transitioning abruptly into `70°–88°` vertical fault faces.
- **Jointing & Dihedral Gullies**: Orthogonal fracture sets (`u + k*n` rotated joint planes) carving crisp vertical cracks, chimneys, and blocky ledges rather than rounded talus fans.
- **No Snow/Glacier Layer**: Remove `nival` / `snowline` passes; replace with **sun-bleached upper granite**, dark **vertical water-seepage streaks** in concave gullies, and **moss/lichen tinting** inside shaded gorge crevices.

### B. Carved Stairs, Narrow Ridges & Plank Walk (`trail-bed.js`, `cliff-props.js`)
- **Stepped Tread Synthesis**: Along climb zones, `pathGrade(n)` modulates into discrete granite risers (`~0.18 m` rise, `~0.34 m` run) so the camera climbs authentic stone flights rather than smooth dirt ramps.
- **Walkability & Safety Bounds (`canEnter` in `main.js`)**:
  - Support stair-step climbing (`h - previous <= 0.38` on stairs, `<= 0.28` on natural stone) and narrow corridor clamping (`|x - trail(n)| <= halfWidth(n)`, narrowing to `~1.4 m` on Black Dragon Ridge and `~0.55 m` on the Plank Walk).
  - Include a subtle edge-guard / chain boundary so the player feels exposure without unintended infinite falling.
- **Instanced Architectural Props (`cliff-props.js`)**:
  - **Plank Walk**: Weathered timber planks (`InstancedMesh`), recessed rock-cut toe holes, iron wall pitons, and dual safety cables anchored into the vertical cliff face.
  - **Ridges & Stairs**: Carved granite curb blocks, stone post stanchions, and catenary-draped iron chains along exposed drops.
  - **Summit Accent**: Minimalist modular stone archway (*Nan Tianmen* / South Gate) and cliff-edge pavilion silhouette at `n ≈ 3150`.

### C. Granite Shader & WebGL 2 Sampler Budget (`terrain.js`)
- Keep active fragment samplers `<= 16` (WebGL 2 minimum guarantee), packing `trail(n)` and corridor half-width LUTs into unused channels of `noiseTex` just as `khumbu-traverse` does.
- **Material Zones**:
  1. *Exposed Granite*: Pale warm-grey (`#a9a49c` to `#cfc8bc`), triplanar/3D `rock-sections` fracture veins, mica specular sparkle at grazing sun angles.
  2. *Weathered Seepage & Lichen*: Vertical dark mineral streaks on steep wet planes (`normal.y < 0.35`) and muted olive-slate lichen in shadowed gorge walls.
  3. *Chiseled Tread*: Worn pale stone steps with slightly smoother roughness along the carved center path.

### D. Atmosphere & Sea of Clouds (`expedition-scene.js`, `cloud-sea.js`)
- **Dawn / Golden-Hour Sun**: Low sun vector grazing the eastern granite faces, casting deep blue-indigo shadows into the Thousand-Foot Gorge while lighting the South and East Peak crowns in warm amber.
- **Sea of Clouds (*Yunhai*)**: Multi-plane / height-density exponential mist pooling below `y = cloudCeiling` inside the deep gorges, scrolling gently with `uniforms.time` and brightening near the sun direction (forward-scattering halo).

---

## 4. Controls, UX & Diagnostics

- **Desktop**: Click canvas for pointer lock; `WASD` / Arrow keys to walk, `Shift` for brisk climb, `Mouse` to look, `Esc` to release pointer.
- **Touchscreen**: Left-zone virtual thumb drag to walk, right-zone drag to look.
- **Optional HUD / Audio Toggle**: Minimal, unobtrusive bottom/corner indicator only when pointer is unlocked (controls hint + audio toggle `M` + peak bearings overlay toggle `V`), keeping the viewport completely clean while walking.
- **Review / Diagnostic Mode (`?review`)**: Preserve `window.expeditionReview` helpers (`walkableSection`, `surfacePoint`, `terrainDiagnostic`) so automated headless checks can verify that the entire 3.2 km route—from gorge stairs through Black Dragon Ridge and the Plank Walk to South Peak—is 100% walkable without blocked steps or shader errors.

---

## 5. Build & Bake Options (Pre-Implementation Decision)

1. **Option A — Pure Procedural (Zero External Data)**:
   - Author the Five Peaks, gorge, and ridges mathematically in `src/geography.js` and `scripts/granite-massif.mjs`. Self-contained, instant reproducibility, MIT-clean.
2. **Option B — Real Huashan DEM + Procedural Sculpting**:
   - Ingest a cropped 30m Copernicus/SRTM GeoTIFF/heightgrid of Mount Hua (`34.478° N, 110.078° E`) in `scripts/bake.mjs` for authentic macro peak silhouettes, then overlay procedural granite exfoliation, stairs, and cliff detail up close.
