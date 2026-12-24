# Gomoku Master（五子棋大師）

World-champion-class offline 15×15 Gomoku & Renju PWA powered by **Rapfi Mix9svq NNUE WebAssembly** (`dhbloo/rapfi` + `dhbloo/gomoku-calculator`).

## Highlights

- **Engine**: Single-threaded SIMD128 **Rapfi Mix9svq NNUE** WebAssembly running in a background Web Worker (no `SharedArrayBuffer` / COOP / COEP required — works on GitHub Pages and portable `file://` `offline.html`).
- **Rules**: Full **Free-style** (`rule 0`) and **Renju** (`rule 4`, with Black Overline / 4-4 / 3-3 forbidden-move enforcement and Exact-5 override), each backed by dedicated Mix9svq NNUE networks.
- **6 Grandmaster Levels (Lv.1–Lv.6)**: Scales from friendly Beginner to full-strength Grandmaster with deep VCF/VCT search and calibrated NNUE winrates.
- **Multi-PV Evaluation (`◎ Evaluate`)**: Native `YXNBEST 3` top-3 move recommendations with calibrated win% and forced-win badges.
- **Shared UI**: One-way synced from `../gomoku` via `node tools/sync-ui.mjs` (18 languages, scrollable interactive move log, online WebRTC P2P rooms + QR code, PNG board sharing).

## Development

```bash
node tools/sync-ui.mjs
node tools/offline.mjs
node --test tools/verify.mjs tests/gomoku-master.test.mjs
node tools/preview.mjs
```

## License

**GNU General Public License v3.0 or later (GPL-3.0-or-later)** due to bundled Rapfi NNUE WASM. See [LICENSE](LICENSE), [vendor/rapfi/COPYING.md](vendor/rapfi/COPYING.md), [vendor/rapfi/SOURCE.md](vendor/rapfi/SOURCE.md), and [docs/RIGHTS.md](docs/RIGHTS.md). For an MIT-licensed lightweight edition, use `../gomoku`.
