# Gomoku Master（五子棋大師）專案交接現況

> 最後更新：2026-12-25｜現行版本：`v001`｜授權：`GPL-3.0-or-later`
> 正式站：https://peterkuo.github.io/gomoku-master/
> 閱讀順序：`AGENTS.md` → `docs/HANDOFF.md` → `docs/KNOWLEDGE.md` → `../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md`

## 目前狀態

- **已完成**：整合單執行緒 SIMD128 **Rapfi Mix9svq NNUE WASM** 引擎於背景 Web Worker（免 COOP/COEP），完整支援自由規則（`rule 0`）與連珠禁手規則（`rule 4`）雙神經網路權重；承繼輕量版 `lite-ai.js` 跑 L1–L5，L6 與 `◎ 評估`（原生 `YXNBEST 3`）全火力跑 Rapfi 並支援 `opponentLevel` 預期勝率換算。
- **驗收狀態**：`verify.mjs`＋`gomoku-master.test.mjs` 全綠燈；`offline.html` 透過未用規則區段歸零壓縮至 GitHub 50 MB 警告線以下（~37.3 MB）。

## 常用指令

```powershell
# 從 ../gomoku 單向同步共用 UI 與 lite-ai.js（絕不反向寫回）
node tools/sync-ui.mjs

# 建置單檔離線版與完整測試
node tools/offline.mjs
node --test tools/verify.mjs tests/gomoku-master.test.mjs

# 本機／區網預覽（預設 http://127.0.0.1:4173/）
node tools/preview.mjs
node tools/preview.mjs --lan <LAN_IP>
```

## 已知限制

- 內含 Mix9svq NNUE 權重檔（`vendor/rapfi/rapfi.data`），首次載入流量較大；舊裝置若不支援 WASM SIMD128 會自動回退至 `lite-ai.js` 備援。
- 因內建 Rapfi（GPL-3.0），全站採 **GPL-3.0-or-later** 授權；需 MIT 輕量版請改用 `../gomoku`。

## 下一步

1. GitHub Pages 上線後實測手機／桌機瀏覽器載入 Rapfi Worker（自由／連珠雙規則切換）與 `offline.html` 離線執行。
2. 確認 GoatCounter `/gomoku-master/` 正式站收件，並於 `webApps` 公開目錄同步登錄。
3. 日後上游 `../gomoku` 更新共用介面或 `ai.js` 時，依 `sync-ui.mjs → offline.mjs → verify.mjs` 順序重發。
