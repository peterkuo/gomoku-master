# 權利與第三方聲明｜gomoku-master（五子棋大師）

- **專案授權（專案例外）**：本專案因整合 GPL-3.0 五子棋／連珠世界冠軍級引擎 **Rapfi Mix9svq NNUE WASM**，整體依 **GNU General Public License v3.0 or later（GPL-3.0-or-later）** 散布，完整條文見根目錄 [LICENSE](../LICENSE)。若需 MIT 授權版本，請改用輕量版 `../gomoku`。
- **UI 與共用規則層**：單向同步自同層輕量版 `../gomoku`（原創 MIT 程式碼），依相容條款併入本 GPL-3.0 作品。
- **第三方元件**：
  1. **Rapfi Mix9svq NNUE Single-Threaded WASM（`vendor/rapfi/rapfi-single-simd128.js`, `rapfi-single-simd128.wasm`, `rapfi.data`）**：來自 `dhbloo/rapfi` 與 `dhbloo/gomoku-calculator` 官方單執行緒 SIMD128 WebAssembly 建置，內含 Free-style 與 Renju 專用 Mix9svq NNUE 神經網路權重，依 **GPL-3.0-or-later** 授權使用，完整來源保留於 `vendor/rapfi/SOURCE.md` 與 `vendor/rapfi/COPYING.md`。
  2. **`qr.js`**：取自 `@paulmillr/qr` 0.3.0 的 QR 編碼部分，依 **MIT License** 使用（Copyright © 2023 Paul Miller）。
- **TaiOne 筆名商標**：依共用規範 `legal.md` 沿用既有查核紀錄。
- **隱私與統計**：僅在正式站 `https://peterkuo.github.io/gomoku-master/` 連線開啟時以共用 GoatCounter 統計單純頁面瀏覽，不傳送棋譜、盤面或房號。
