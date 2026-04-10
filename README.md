# 🧩 3D Maze

A fully three-dimensional, first-person maze game built with [Three.js](https://threejs.org/). Navigate procedurally generated 3D mazes, explore in first person, and race to find the exit — all in your browser.

> **Play it now** — just open `index.html` in a browser or host it on any static file server. No build step required.

---

## ✨ Features

| Feature | Description |
|---|---|
| **First-Person 3D Navigation** | Explore mazes in true first person with pointer-lock controls (desktop) or dual-touch controls (mobile) |
| **Procedural Maze Generation** | Mazes are generated on the fly with configurable sizes from 2×2×2 to 12×12×12 |
| **Difficulty Presets** | Quick-select Easy (3), Medium (6), or Hard (10) difficulty |
| **2D Minimap** | Real-time minimap with fog-of-war that reveals explored areas |
| **5 Visual Themes** | Default, Neon, Ocean, Sunset, and Monochrome — switch any time in options |
| **Procedural Audio** | Web Audio API-powered ambient drone, footstep sounds, completion fanfare, and new-maze whoosh — no audio files needed |
| **Live Timer** | On-screen timer tracking your solve time |
| **Leaderboard** | Per-size top-3 best times stored in localStorage |
| **Compass** | 3D compass that always points toward the exit |
| **Particle Effects** | Floating dust particles, colorful trail behind the player, and sparkly exit marker |
| **PWA / Installable** | Service Worker caching for offline play; add to your home screen on mobile |
| **Responsive** | Adapts to desktop, tablet, and phone with orientation-lock prompts |
| **Settings Persistence** | Theme, volume, mute state, camera mode, and maze size are remembered across sessions |

---

## 🛠 Tech Stack

- **[Three.js](https://threejs.org/) (r181)** — 3D rendering
- **Vanilla JavaScript (ES Modules)** — zero build step
- **Web Audio API** — procedural sound generation
- **Canvas 2D** — minimap rendering
- **Service Worker** — offline-first PWA caching
- **GLTF Models** — wall and compass arrow assets

---

## 📁 Project Structure

```
3d-maze/
├── index.html              # Single-page app entry point
├── manifest.json           # PWA manifest
├── service-worker.js       # Offline caching
├── icons/                  # PWA icons (152, 192, 512)
├── models/
│   ├── arrow.glb           # 3D compass arrow
│   └── wall.glb            # Wall segment model
├── textures/
│   └── dot.png             # Particle sprite
└── js/
    ├── game.js             # Main game loop, UI, themes, leaderboard
    ├── maze.js             # Procedural maze generation algorithm
    ├── controls.js         # Pointer-lock & touch input controls
    ├── audio.js            # Procedural audio manager (Web Audio API)
    ├── minimap.js          # 2D canvas minimap with fog-of-war
    ├── compassManager.js   # 3D compass pointing to exit
    ├── dust.js             # Floating dust particle effect
    ├── trail.js            # Player trail particle effect
    ├── storage.js          # localStorage helper
    ├── sampleUniformSphere.js  # Uniform sphere sampling utility
    ├── THREE.MeshLine.js   # MeshLine library for path history
    └── detectmobilebrowser.js  # Mobile device detection
```

---

## 🚀 Getting Started

### Option 1 — Open Directly

Just open `index.html` in any modern browser. That's it.

### Option 2 — Local Server (recommended for Service Worker)

```bash
# Using Python
python -m http.server 8000

# Using Node.js
npx serve .

# Using PHP
php -S localhost:8000
```

Then visit `http://localhost:8000`.

---

## 🎮 Controls

### Desktop
| Key / Action | Function |
|---|---|
| `W A S D` | Move forward / left / backward / right |
| Mouse | Look around |
| `M` | Toggle minimap |
| `P` / `Esc` | Pause |

### Mobile
| Gesture | Function |
|---|---|
| Left side drag | Move |
| Right side drag | Look around |
| Tap compass | Pause |

---

## 🎨 Themes

Switch themes from the **Options** panel during gameplay:

| Theme | Description |
|---|---|
| **Default** | Classic dark look |
| **Neon** | Purple-tinted, glowing atmosphere with fog |
| **Ocean** | Cool blue tones with underwater-like fog |
| **Sunset** | Warm orange and amber lighting |
| **Monochrome** | Grayscale, minimal aesthetic |

---

## 📱 PWA Support

3D Maze is a fully installable Progressive Web App:

1. Open the game in Chrome / Safari
2. Tap **"Add to Home Screen"** (or install from the browser menu)
3. Play offline anytime — all assets are cached by the Service Worker

---

## 🧑‍💻 Contributing

Contributions are welcome! Feel free to:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

---

<p align="center">
  Made with ❤️ and Three.js
</p>
