# Rapfi Mix9svq NNUE Single-Threaded WASM — Source & Provenance

- **Upstream Repositories**:
  - Engine: `https://github.com/dhbloo/rapfi` (Rapfi — Gomoku/Renju AI engine, © Haobin Duan and contributors)
  - WebAssembly Build & Distribution: `https://github.com/dhbloo/gomoku-calculator` (`https://gomoku-calculator.pages.dev/build/`)
- **Bundled Files**:
  - `rapfi-single-simd128.js` (39,563 bytes) — Emscripten single-threaded SIMD128 loader & Gomocup protocol bridge
  - `rapfi-single-simd128.wasm` (1,105,309 bytes) — Rapfi single-threaded SIMD128 WebAssembly binary (requires no `SharedArrayBuffer` / COOP / COEP headers; works on GitHub Pages and `file://` offline HTML)
  - `rapfi.data` (40,306,406 bytes) — Official Emscripten preloaded data package containing `config.toml`, classical fallback models, and Mix9svq NNUE networks:
    - `mix9svqfreestyle_bsmix.bin.lz4` (Free-style rule 0 NNUE)
    - `mix9svqrenju_bs15_black.bin.lz4` & `mix9svqrenju_bs15_white.bin.lz4` (Renju rule 4 NNUE)
    - `mix9svqstandard_bs15.bin.lz4` (Standard rule 1 NNUE)
  - `rapfi-worker.js` — Web Worker adapter for `gomoku-master` (supports both HTTP/HTTPS asset loading and embedded `offline.html` zero-fetch boot)
- **License**: **GNU General Public License v3.0 or later (GPL-3.0-or-later)** — full license text is included in [`LICENSE`](../../LICENSE).
