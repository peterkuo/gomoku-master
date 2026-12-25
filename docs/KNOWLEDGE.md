# Gomoku Master（五子棋大師）專案知識庫

> 最後壓縮日期：2026-12-25
> 本檔為 `gomoku-master` 專案專屬知識（純標準 Markdown、隨專案 Git 保存，換任何 AI 皆可無痛接手；壓縮後建議 ≤ 150 行，不抄錄全域共通規範）。完整規則見 `../webapp-kit/docs/KNOWLEDGE.md`；跨棋種共通經驗見 `../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md`。

## ⚠️ 待裁決衝突／待確認是否過時

- 線上／同機雙人模式的「悔棋」目前仍由單方直接觸發送出（承繼自上游 `../gomoku`），尚未升級為棋類憲法第 7 條要求的「雙方同意方可悔棋」。建議後續先在上游 `../gomoku` 統一升級 P2P 同意協定再單向同步，避免兩端協定不相容。

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

> 僅在使用者明確拍板後才可增修或廢止；壓縮時不得自動刪除或改寫。任何 AI 接手前必先完整閱讀此區。

### 專案願景與「為什麼要做」
- 在零伺服器、可離線開啟的單頁／單檔 Web App 中，提供世界冠軍級 **Rapfi Mix9svq NNUE WASM** 五子棋與連珠禁手對弈體驗，讓棋友在手機與桌機都能隨時挑戰人類天花板並以 Multi-PV 評估復盤。

### 🏛️ 不可動憲法原則
1. **嚴格遵守 GPL-3.0-or-later 授權邊界**：內建 Rapfi Mix9svq NNUE WASM，必須保留 `LICENSE`、`vendor/rapfi/COPYING.md`、`vendor/rapfi/SOURCE.md` 與 `docs/RIGHTS.md`，絕不可回流任何 GPL 資產至 MIT 的 `../gomoku`。
2. **單向同步不可逆**：共用 UI、`locales.js`、`classics.js` 與 `lite-ai.js` 一律由 `node tools/sync-ui.mjs` 從 `../gomoku` 單向拉取；客製差異集中於 `config.js`、`ai.js` 與 `vendor/rapfi/`。
3. **零 COOP/COEP 相依與體積紅線**：維持單執行緒 SIMD128 WASM Web Worker，並確保 `offline.html` 壓在 GitHub 50 MB 警告線以下且不破壞自由／連珠雙 NNUE 權重。
4. **對齊象棋母版與二人對戰憲法**：保留右上角獨立彎箭頭分享彈窗（含 QR、棋盤圖與乾淨網址）、可捲動互動棋譜、名局打譜、擺殘局、`#ioDialog`、依對手實力換算勝率，絕不破壞既有 AI 引擎與分級校準。

### 🗣️ 真人關鍵原話摘錄（原汁原味保留，公開專案不含個資）
- （待使用者後續直接補充原話時原汁原味錄入）

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

> 專門用白話記錄「AI 知道、但真人未必清楚」的平台限制、隱藏假設、技術取捨代價與未來升級選項。

- `2026-12-25`｜單執行緒 SIMD128 WASM 免 COOP/COEP｜多執行緒 WASM 需要伺服器送出 Cross-Origin Isolation 標頭，GitHub Pages 與本機 `file://` 單檔不支援；因此選用單執行緒 SIMD128 版本跑背景 Web Worker，換取零環境門檻與完整離線可用｜未來若主機環境支援 COI 可另評估多執行緒。
- `2026-12-25`｜`offline.html` 歸零未用規則區段｜`rapfi.data` 內含未使用的 Standard 規則權重（`29877697..40223472`），打包前將該區段填零再 gzip 可將單檔壓在 ~37.5 MB（低於 GitHub 50 MB 警告線），自由（`rule 0`）與連珠（`rule 4`）雙 NNUE 100% 完整｜代價是不可直接啟用 Standard 規則（`rule 1`）。
- `2026-12-25`｜外部請求邊界（Zero CDN Drift）｜正式站與單檔皆無外部字體／CSS／JS CDN；僅線上 P2P 房間連線 PeerJS 信令（`wss://0.peerjs.com`），以及正式站連線時送出無參數 GoatCounter 純瀏覽計數。
- `2026-12-25`｜R2 前端升級與 `sync-ui.mjs` 關係｜本輪直接於 `gomoku-master` 補上四層知識庫、版本化 `prefs`、錯誤逃生出口、Design Tokens、R053 分享卡與快捷鍵 `?`；下次執行 `node tools/sync-ui.mjs` 會覆寫 `app.js`/`style.css`/`index.html`/`locales.js`，務必先將對應打磨合流至上游 `../gomoku` 或同步後保留覆寫。

## ⭐ 第三層：核心決策與踩坑解法（按重要度排序）

### 關鍵決策（為何這樣做）
- `2026-12-25`｜雙引擎分工（`lite-ai.js` + Rapfi NNUE WASM）｜L1–L5 沿用輕量版已校準引擎（零冷啟動、體感一致），L6「特級大師」與 `◎ 評估` 全火力呼叫 Rapfi（原生 `YXNBEST 3` 多主變＋依 `opponentLevel` 換算預期勝率）。
- `2026-12-25`｜規則對應協議｜前端自由／連珠對應 Rapfi `rule 0` / `rule 4`，確保開局、禁手與 NNUE 權重完全一致。
- `2026-12-25`｜版本組態隔離（`config.js`）｜獨立定義 `slug: 'gomoku-master'`、`storagePrefix: 'gomoku-master'` 與 `publicUrl`，避免與輕量版共站時快取或設定互相覆蓋。
- `2026-12-25`｜R053 分享按鈕配置｜保留右上角彎箭頭 `#quickShareBtn` 開啟 `#shareDialog`（遵守棋類憲法），並於彈窗頂端新增 `#shareCleanLinkBtn`（優先 `navigator.share`，不支援時降級複製乾淨正式網址 `https://peterkuo.github.io/gomoku-master/`，搭配 1.8s 不擠動版面 Toast）。

### 踩坑與解法（防重踩）
- `2026-12-25`｜`history.mjs` 的 `localStorage` 隔離 regex｜`fixedHTML()` 會將 `localStorage.getItem(` / `setItem(` / `removeItem(` 替換為前綴版本並拒絕其他裸 `localStorage` 出現（含 `.clear()`、參考賦值與註解）；所有持久化呼叫必須直寫這三種方法並逐鍵移除。
- `2026-12-25`｜`verify.mjs` 禁止 `offline.html` 含 `location.reload`｜全域錯誤逃生出口的「重新載入」改用 `location.replace(location.href)`，兼顧 `http(s)` 與 `file://` 重載且通過離線靜態檢查。
- `2026-12-25`｜`level` 讀取浮點數邊界與損毀 JSON 降級｜舊版 `lv >= 1 && lv <= 6` 會放行如 `3.5` 的浮點數；且若 `prefs` 存在但 JSON 損毀，若繼續 fallthrough 到舊鍵遷移會誤讀陳舊設定。現改為 `Number.isInteger(lv)` 驗證，且損毀 JSON 直接返回預設值。
- `2026-12-25`｜`navigator.share`／剪貼簿受限環境的回饋｜當 `navigator.share` 拋出非 `AbortError` 且 `copyText` 回傳 `false`（如無焦點或權限阻擋）時，原本會靜默無提示；現改為降級顯示警告 Toast 提示網址，避免按鈕無回饋。

## 📥 第四層：近期討論收件區（待壓縮）

（目前清空）
