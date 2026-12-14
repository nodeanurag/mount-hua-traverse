# Mount Hua Traverse (华山)

A procedural Three.js + WebGL 2 first-person mountain climb, flying-sword quest, and 50-second FPV short film set across the five granite peaks of Mount Hua (*Huashan*).

- **Play the Traverse**: https://mount-hua-traverse.vercel.app
- **Watch the 50s Interactive Film**: https://mount-hua-traverse.vercel.app/film/flight.html
- **Chess Pavilion Altar Close-Up**: https://mount-hua-traverse.vercel.app/film/flight.html#altar

![North Peak steps and Qingmei Jian shrine](docs/north-peak.png)

## Video Flythrough

<video src="docs/mount-hua-traverse-preview.mp4" controls muted playsinline width="100%"></video>

[![50-second Mount Hua FPV flythrough highlight](docs/flythrough.gif)](https://mount-hua-traverse.vercel.app/film/flight.html)

- [Watch / download 50s 720p preview MP4 with 48 kHz audio](docs/mount-hua-traverse-preview.mp4)
- Or launch the real-time WebGL film player at [mount-hua-traverse.vercel.app/film/flight.html](https://mount-hua-traverse.vercel.app/film/flight.html)

## The Five-Peak Sword Quest

Climb or fly across the 3.2 km granite circuit to claim a unique procedural sword at each of the five summits. Each sword updates your HUD seal, swaps the blade you ride during **Sword Flight**, and points the compass pip toward the next peak. Collecting all five swords tears open a celestial rift across the sky dome.

| Peak | Station | Sword | Style |
| --- | ---: | --- | --- |
| North Peak (北峰) | 26 | **Qingmei Jian** (`青梅剑`) | Jade & cyan plum-blossom *jian* |
| Central Peak (中峰) | 1,300 | **Shuanglong Jian** (`双龙剑`) | Twin-dragon ceremonial bronze *jian* |
| East Peak (东峰) | 1,780 | **Chaoyang Jian** (`朝阳剑`) | Sunrise flamberge solar-gold *jian* |
| South Peak (南峰) | 2,487 | **Duantian Dao** (`断天刀`) | Curved indigo-steel heavy *dao* |
| West Peak (西峰) | 2,832 | **Bailian Jian** (`白莲剑`) | White lotus crystal & rose *jian* |

### Screenshots

| Sky Rift Finale (5/5 Swords) | Chess Pavilion Altar |
| :---: | :---: |
| ![All five swords united and sky rift open](docs/sky-breaks-open.png) | ![Chess Pavilion hovering sword altar](docs/altar-closeup.png) |

| South Peak — Duantian Dao | West Peak — Bailian Jian |
| :---: | :---: |
| ![South Peak Duantian Dao shrine](docs/south-peak-dao.png) | ![West Peak Bailian Jian shrine](docs/west-peak-lotus.png) |

## Controls

- **Move**: `W A S D` or Arrow keys (Left/Right turn)
- **Look**: Click the scene for mouse look (`Esc` to release)
- **Boost**: Hold `Shift` (`12.8 m/s` on foot, `48 m/s` in flight)
- **Sword Flight**: Press `F` (or click **Sword flight**) to take off and land along the ridge, dipping under Nan Tianmen at `2,357 m`
- **Sound**: Press `M` to toggle synthesized `48 kHz` wind, footsteps, temple bells, and sword chimes
- **Replay**: Press `R` or click **Play again** after opening the sky rift
- **Touch**: Drag on the left to move (drag farther to boost) and on the right to look

## Architecture & Tech Stack

- **3D & Shaders**: Three.js (`0.184.0`), WebGL 2 with reversed depth buffer, ACES filmic tone mapping, `InstancedMesh` distance culling, triplanar GLSL granite shader with a `64³` 3D fracture `Data3DTexture`, and procedural sky-dome / cloud-sea / sky-rift shaders.
- **Offline Terrain Baker**: Deterministic seeded math in `scripts/bake.mjs` generating gzipped heightfields, sky-occlusion/drainage masks, mineral textures, and rock-section volumes (`.bin.gz`, decoded at runtime via browser `DecompressionStream`) with SHA-256 cache stamps.
- **Audio Synthesis**: Procedural `48 kHz` stereo Web Audio synthesis in `src/audio.js` shared with the offline film score (`film/score.js`).
- **FPV Film Pipeline**: `film/render.mjs` drives headless Chrome (`--enable-gpu`) via `playwright-core`, pipes 1080p30 sub-frame motion-blurred frames and `48 kHz` WAV audio to `ffmpeg` (`libx264` + AAC), and verifies exports with `ffprobe`.
- **Hosting & Analytics**: Vite (`7.3.8`), pnpm (`11.13.1`), and `@vercel/analytics` deployed on Vercel.

## Local Development

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

| Command | Purpose |
| --- | --- |
| `pnpm bake` | Generate compressed procedural terrain and texture grids into `public/generated/` |
| `pnpm build` | Bake assets and build `index.html` + `film/flight.html` into `dist/` |
| `pnpm preview` | Serve the production build locally |
| `pnpm film:scout` | Render a 4×5 contact sheet (`film/output/scout.jpg`) across all 5 takes |
| `pnpm film:render` | Render `mount-hua-traverse.mp4`, `mount-hua-traverse.wav`, and all 5 take MP4s |

---

Procedural bake and FPV pipeline inspired by [`khumbu-traverse`](https://github.com/shubhu121/khumbu-traverse) (MIT).
