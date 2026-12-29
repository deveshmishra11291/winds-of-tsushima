# Winds of Tsushima — Open World Ride & Level 1 Boss Duel

A browser-based 3D *Ghost of Tsushima* tribute built with **Three.js + Vite**.

## Features
- **Open-World Tsushima Valley**: Lush dual-layer wind-swept grass, wildflowers, reflective river, 360° forested hills, snow-capped volcanic peaks, drifting mist, dynamic **Storm / Golden / Sunbreak** weather, Guiding Wind ribbons, and procedural rain/wind/hoof audio.
- **Real SDF-Sculpted Thoroughbred Horse** (`mselin/horse`, GPL-3.0-or-later): Biomechanical walk/trot/canter/gallop gait IK, simulated mane & tail hair, blinking eyes, multiple coat colors (`B`), and **Dismount / Mount / Whistle (`E`)**.
- **AAA Rigged 3D Samurai**: 2-bone analytical IK locking both gauntlets onto 3D leather reins while mounted, grounded *suri-ashi* combat footwork on foot, **custom Sandai Kitetsu katana & matching scabbard** (`Q` to draw/sheathe), and a **3-hit flowing slash combo** (`F` / `Space`).
- **Temple of the Crimson Dragon (Level 1 Arena)**: Multi-tiered crimson & slate pagodas, upturned dragon roofs, glowing shoji screens & lanterns, towering karst spires, wind-swaying serrated maple/sakura/pine leaves, stone bridges & stairs with exact solid wall collision.
- **Level 1 Boss Duel — Khotun Khan**: Meditating inside the temple courtyard with his dragon *guandao* glaive; rises on approach with a Boss Health Bar, **132 BPM Web Audio taiko war drums & shamisen battle music**, arterial **blood spray & courtyard pools**, hitstop freeze, **Parry (`Z` / Right-Click)**, and **Dodge Dash (`X`)**.

## Controls
| Key | Action |
| --- | --- |
| `W A S D` / Arrows | Move & Steer |
| `Shift` | Sprint / Gallop |
| `E` | Dismount / Mount / Whistle Horse |
| `Q` | Draw / Sheathe Sandai Kitetsu |
| `F` / `Space` | 3-Hit Katana Slash Combo |
| `Z` / Right-Click | Guard & Perfect Parry |
| `X` | Dodge Dash |
| `V` | Guiding Wind |
| `G` | Cycle Weather (Storm / Golden / Sunbreak) |
| `B` | Cycle Horse Coat |
| `L` | Toggle Grass Quality |
| `C` | Cinematic Letterbox Bars |
| `M` | Toggle Ambient Audio |
| `R` | Reset Camera |
| Drag / Scroll | Orbit & Zoom Camera |

## Local Development
```bash
npm install
npm run dev
```

## Importing into Google AI Studio Build
Import this repository directly in [Google AI Studio](https://aistudio.google.com/) **Build** mode, or paste `ai-studio-launcher.html` into an HTML preview.

## Third-Party Licenses
See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md), [LICENSE.horse-GPL3.txt](./LICENSE.horse-GPL3.txt), and [LICENSE.samurai-MIT.txt](./LICENSE.samurai-MIT.txt).
