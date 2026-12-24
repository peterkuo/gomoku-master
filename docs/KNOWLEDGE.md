# Gomoku Master（五子棋大師）專案知識庫

> 最後壓縮日期：2026-12-25
> 本檔僅記錄 **Gomoku Master（GPL-3.0-or-later）專屬**的憲法、決策與踩坑；跨棋種共通規範請見 [KNOWLEDGE-TWO-PLAYER.md](../../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md)。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🏛️ 第一層：憲法原則（不可動底線）

1. **嚴格遵守 GPL-3.0-or-later 授權邊界**：內建 Rapfi Mix9svq NNUE WASM，必須保留 `LICENSE`、`vendor/rapfi/COPYING.md`、`vendor/rapfi/SOURCE.md` 與 `docs/RIGHTS.md`，絕不可回流任何 GPL 資產至 MIT 的 `../gomoku`。
2. **單向同步不可逆**：共用 UI、`locales.js`、`classics.js` 與 `lite-ai.js` 一律由 `node tools/sync-ui.mjs` 從 `../gomoku` 單向拉取；客製差異集中於 `config.js`、`ai.js` 與 `vendor/rapfi/`。
3. **零 COOP/COEP 相依與體積紅線**：維持單執行緒 SIMD128 WASM Web Worker，並確保 `offline.html` 壓在 GitHub 50 MB 警告線以下且不破壞自由／連珠雙 NNUE 權重。

## ⭐ 第二層：核心重點與現行決策

- **雙引擎分工（`lite-ai.js` + Rapfi NNUE WASM）**：L1–L5 沿用輕量版已校準引擎（零冷啟動、體感一致），L6「特級大師」與 `◎ 評估` 全火力呼叫 Rapfi（原生 `YXNBEST 3` 多主變＋依 `opponentLevel` 換算預期勝率）。
- **規則對應協議**：前端切換自由／連珠時，同步對應 Rapfi `rule 0`（Free-style）與 `rule 4`（Renju），確保開局、禁手與 NNUE 權重完全一致。
- **`offline.html` 體積最佳化（`tools/offline.mjs`）**：打包前將 `rapfi.data` 內未使用的其他規則（如 Standard/Caro）權重區段歸零以利壓縮，使 `offline.html` 維持 ~37.3 MB（< 50 MB）且自由＋連珠雙 NNUE 100% 完整。
- **版本組態隔離（`config.js`）**：以 `GOMOKU_CONFIG` 獨立定義 `slug: 'gomoku-master'`、`storagePrefix: 'gomoku-master'` 與公開網址，避免與輕量版共站時快取或設定互相覆蓋。

## 📥 第三層：近期討論收件區（待壓縮）

（目前清空）
