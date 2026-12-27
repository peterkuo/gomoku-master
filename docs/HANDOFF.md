# Gomoku Master（五子棋大師）專案交接現況

> 最後更新：2026-12-27｜現行版本：`v004`｜授權：`GPL-3.0-or-later`
> 正式站：https://peterkuo.github.io/gomoku-master/
> 閱讀順序：`AGENTS.md` → `docs/HANDOFF.md` → `docs/KNOWLEDGE.md` → `../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md`

## 目前狀態

- **已完成（v004 — Wave 2 對齊 `TWO-PLAYER-GAME-SPEC.md` v2＋`R163` 護眼配色，原地保留 Rapfi NNUE 引擎與 `lite-ai.js`）**：
  - **手機 `390×844` 5 層 Flex 直列與 `R110` 導流連結**：直向 `main` 改採 5 層 Flex（`.topbar` 單行 `≤ 52px`、窄螢幕隱藏版本號與模式徽章、`.board-stage` 移至 `#moveLog` 上方且 `flex: 0 0 auto`、`#moveLog` 獨佔彈性區、`#playBar button` 硬鎖 `46–56px`），橫向維持左欄滿版棋盤＋右欄 `19rem` Grid；`footer`（`<!-- web:install -->` 外）補回 `https://peterkuo.github.io/webApps/` 連結清除 `R110` warn。
  - **`R163` 護眼背景與功能區配色**：於「？」偏好設定新增 6 組校準色票與自訂 `<input type="color">`（WCAG 亮度推導 `--surface`/`--btn`/`--line`/`--ink`/`--danger` 及語意徽章），持久化於 `gomoku-master.prefs`，深色微降棋盤亮度濾鏡並附 18 語系 `evalBasisNote`。
  - **`v2` 體驗升級（保留 `ai.js`/`lite-ai.js`/`vendor/` 零更動）**：新增 `#evalBar` 勝率條（桌機左緣 `12px` / 手機上緣 `4px`）、`#reviewStrip` 賽後手動掃描 3 大失誤覆盤（序列呼叫 Rapfi `evaluateMovesAsync`、繪製迷你勝率曲線與寫入本機 `gomoku-master.mistakes` 錯題本）、猜招防洩題＋`±3%` 好手同認＋錯題記錄、分享挑戰題 `challenge=1`（開啟即進猜招不破梗）與線上離房 3 秒二次確認（`R099`）。
  - **18 語系與離線單檔**：補齊 20 個 v2＋R163＋`otherApps` 語系鍵，重建 `offline.html`（v004）；驗收 `verify.mjs`＋`gomoku-master.test.mjs` **25/25 PASS**、`stability-lint` **0 error, 0 warn**、`stability-smoke` **8/8 gates PASS**。
- **已完成（v003 — 依 `docs/REVIEW.md` 完成 Top 3 與關鍵體驗修繕）**：
  - **NNUE 評估載入／計算回饋與消除手機版面跳動**：於 `app.js` 補齊 `evalLoading` 狀態，首次喚醒 38MB Rapfi WASM 或深算時立即於 `#statusMeta` 顯示「載入 NNUE 引擎中…／NNUE 計算中…」並於 `#evalBtn`/`#studyEvalBtn` 加上脈衝回饋與 `aria-busy`；將 `#evalStrengthSelect` 與 `#language` 收斂至 `#helpDialog` 頂部設定區，徹底消除手機開啟 `◎ 評估` 時撐高底欄擠縮棋盤的跳動，並讓手機頂欄更透氣。
  - **消除選單重複入口與彰顯 NNUE 賣點**：自 `#modesDialog` 移除重複的 `#notationModeBtn`（瘦身為 5 項），自 `#ioDialog` 移除與 `#shareDialog` 重複的複製按鈕；全 18 語系 `level6` 明確標註 `· NNUE` 並補齊 9 個新 UI/協定字串（共 18 語系完整無漏譯）。
  - **觸控熱區 ≥44px、線上悔棋同意協定、鍵盤打譜與分享細節**：將狀態列 `.mini-pill`/`.mini-sel` 與打譜 `.study-pills .pill-btn` 放大至 `44px` 觸控熱區且支援換行；線上雙人悔棋改走現有 `#pvpConsentBanner` 雙方同意協定（`undo_req` / `undo_res`）；新增打譜與復盤 `ArrowLeft` / `ArrowRight` / `Home` / `End` 鍵盤快捷鍵；修正 `renderBoardPngFile()` 保留最後一手標記點；對局獲勝或猜棋通關時於狀態列旁浮現 `#winShareBtn` 順手分享。
  - **驗收狀態（v003）**：重建 `offline.html` 後通過 `node --test tools/verify.mjs tests/gomoku-master.test.mjs`（**25/25 PASS**）、`stability-lint.mjs gomoku-master`（**0 error, 0 warn**）與 `stability-smoke.mjs gomoku-master`（**5/5 gates PASS**）。
- **已完成（v002 — R2 規範升級、R053 分享、UI 打磨與 CI）**：
  - 升級 `docs/KNOWLEDGE.md` 為最新四層結構（≤ 150 行），同步更新 `AGENTS.md` 必讀提醒與 `收尾` SOP。
  - **防禦性前端**：導入版本化 `gomoku-master.prefs`（`schemaVersion: 1`，自動遷移舊獨立鍵；損毀 JSON 直接安全降級預設值，不落入陳舊舊鍵），`level` 嚴格檢查整數 `1..6`，`showForbidden` 一併持久化；新增全域 `window.onerror` / `unhandledrejection` 逃生出口（`#errorEscapeBanner`，提供重新載入 `location.replace(location.href)` 與重設設定，通過 `offline.html` 與 `history.mjs` 靜態隔離驗證）。
  - **UI 一致性與無障礙打磨**：補齊 CSS Design Tokens（`--radius: 12px`、`--tap-min: 44px`），調深 `--muted` 至 `#5c564c` 確保全元件對比度達 WCAG AA ≥ 4.5:1；主要按鈕與選單全面達 ≥ 44px 觸控高度（桌機右欄微寬至 `19rem` 避免選單截斷）；新增 `@media (prefers-reduced-motion: reduce)`、柔和 hover/active 回饋與細緻陰影、彈窗標題分割線。
  - **R053 分享與微互動契約**：保留右上角獨立彎箭頭 `#quickShareBtn` 開啟 `#shareDialog`（遵守棋類憲法），於彈窗頂端高動機處新增 `#shareCleanLinkBtn`（優先 `navigator.share`，失敗/不支援時降級複製乾淨正式網址 `https://peterkuo.github.io/gomoku-master/` 並於複製受限時提示網址）；Toast 改為 1.8 秒平順淡出且零版面擠動；新增 `?` 開關說明快捷鍵（搭配既有 `Esc`、`Ctrl/⌘+S`）。
  - **Open Graph & 18 語系**：補齊 `og:type`、`og:title`、`og:description`、`og:url`、`og:image`；補齊 5 個新 UI/錯誤逃生字串之全部 18 語系翻譯。
  - **歷史封存與 CI**：已封存上一版 `v001`（`3f1e188`）至 `history/v001.html` 與 `history/index.json`；新增 `tools/smoke.mjs` 與 `.github/workflows/verify.yml` GitHub Actions CI。
- **核心引擎（維持不變）**：單執行緒 SIMD128 **Rapfi Mix9svq NNUE WASM**（背景 Web Worker，免 COOP/COEP），自由（`rule 0`）與連珠禁手（`rule 4`）雙神經網路；L1–L5 沿用 `lite-ai.js`，L6 與 `◎ 評估`（`YXNBEST 3`）全火力跑 Rapfi 並支援 `opponentLevel`。
- **驗收狀態（v002）**：
  - `node --test tools/verify.mjs tests/gomoku-master.test.mjs`：**25/25 PASS**（含 18 語系、`offline.html`、Archive 隔離與 Rapfi NNUE WASM 雙權重／VCF／禁手／YXNBEST 3／`opponentLevel`）。
  - 系統 Edge CDP 無頭瀏覽器煙霧測試：**桌面 `1280×800` 與手機 `390×844` 全 PASS**（0 錯誤、0px 水平溢位、主按鍵 ≥ 44px、棋盤 770×770 / 370×370、落子+AI 回應、R053 分享+1.8s Toast 無版面擠動、`?`/`Esc`、歷史版本 `v001`、`localStorage` schemaVersion 還原與損毀 JSON 降級、錯誤逃生出口、`file://offline.html`）。

## 常用指令

```powershell
# 建置單檔離線版與完整測試
node tools/offline.mjs
node --test tools/verify.mjs tests/gomoku-master.test.mjs

# 封存已發布舊版 / 準備下一預覽版
node tools/history.mjs <full-40-char-commit-sha>
node tools/prepare-preview.mjs

# 本機／區網預覽（預設 http://127.0.0.1:4173/）
node tools/preview.mjs
node tools/preview.mjs --lan <LAN_IP>
```

## 已知限制與維護提醒

- **同步提醒**：本輪 R2 升級直接修改 `app.js`、`style.css`、`index.html`、`locales.js`。日後若執行 `node tools/sync-ui.mjs` 從 `../gomoku` 單向同步，會覆寫上述檔案；請先將 R2 升級合流至上游 `../gomoku`，或同步後手動保留本輪改動。
- **線上雙人悔棋協定**：已於 `v003` 完成雙方同意協定（`undo_req` / `undo_res` + `#pvpConsentBanner`），日後若需與上游 `../gomoku` 單向同步請先合流。
- **體積與授權**：內含 Mix9svq NNUE 權重，`offline.html` 約 37.5 MB（低於 GitHub 50 MB 警告線）；因內建 Rapfi（GPL-3.0），全站採 **GPL-3.0-or-later** 授權。

## 下一步

1. 由協調者統一批次同步 `webApps` 公開清單至 `v002`。
2. 確認 GitHub Actions `Verify Web App` workflow 與 GitHub Pages `v002` 部署狀態。
3. 視需要於上游 `../gomoku` 合流 R2 防禦性前端、Design Tokens、R053 分享與「雙人悔棋雙方同意」協定後再單向同步。
