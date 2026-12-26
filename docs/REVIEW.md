# 產品評審團審查意見：`gomoku-master`

> 修繕進度：已於 v003 完成 Top 3 與關鍵 Bug 修繕
> 審閱日期：2026-12-26｜審閱模式：多觀點產品評審團（唯讀審閱，未修改任何程式碼）
> 綜合評分：**81 / 100**（🟡 75-89 堪用待打磨）｜美學 84 · 介面合理性 76 · 極簡 71 · 傳播 82 · 護城河 91
> 一句總評：手握世界冠軍級離線 NNUE 神級引擎卻沒做冷啟動提示，還用重複的棋譜分享視窗與 24px 迷你膠囊絆倒自己。

---

## 1. 一句總評與五維短評

> **總評（81 / 100｜🟡 75-89 堪用待打磨）**：技術底層強到像開外掛（離線單檔直接跑世界冠軍級 Rapfi NNUE），但前端門面把「棋譜儲存」與「分享」疊床架屋、24px 迷你膠囊按鈕違反觸控體感，更致命的是首次開啟 `◎ 評估` 載入 38MB 引擎時畫面零回饋，白白讓神級引擎看起來像當機。

| 評審維度 | 分數 | 一句短評 |
| :--- | :---: | :--- |
| 🎨 **美學與視覺質感** | **84** | 無印紙感配色（`#f4f1e8`／`#38574a`）與木紋棋盤極具氣質、零廉價 emoji，但行動版頂欄控制項過密易擠成兩行、迷你膠囊破壞尺規統一。 |
| 🖐️ **介面合理性與互動** | **76** | 桌機雙欄對齊象棋母版極順，但 `◎ 評估` 冷啟動無進度回饋、狀態列膠囊僅 24px 高、線上悔棋未接雙方同意、缺乏方向鍵打譜。 |
| ✂️ **80/20 極簡克制** | **71** | 首屏免遮罩 1 秒開戰，但 75 顆按鈕＋9 個選單過重；`#modesDialog` 同時存在 `#ioModeBtn` 與 `#notationModeBtn` 嚴重重疊，且 `#language` 霸佔頂欄。 |
| 🚀 **病毒傳播與分享** | **82** | 960px 棋盤圖匯出、QR Code、R053 乾淨網址與 P2P 房號邀請一應俱全，惜高光勝利／解題完成當下缺順手分享引導，且 PNG 誤刪最後一手標記。 |
| 🎯 **差異化護城河** | **91** | 免 COOP/COEP 離線跑自由＋連珠雙 NNUE 權重、原生 `YXNBEST 3` 勝率依對手等級換算＋17 局經典打譜猜棋，護城河深不見底，只差預設 Lv.4 把招牌藏起來。 |

---

## 2. 七問直擊

### 賣點是什麼？
- **一句話定位**：免伺服器、免環境設定、連 `file://` 單檔離線都能下的**世界冠軍級 Rapfi Mix9svq NNUE 五子棋／連珠教練兼對戰台**。
- **最受益族群**：想練連珠禁手（`rule 4`）與算殺（VCF/VCT）的進階棋友、需要看 `◎ 評估` Top-3 勝率復盤的學習者，以及想掃 QR 碼零註冊對弈或觀戰的雙人玩家。
- **賣點隱憂**：`config.js` 預設 `defaultLevel: 4`，而 `ai.js` 第 614 行明確寫死 `Lv.1–5` 直接走輕量版 `lite-ai.js`（繞過 `ai.js` 裡留著卻沒用到的 `LEVELS[1..5]` 設定）；這導致多數玩家進站第一局下的只是輕量 AI，除非自己切到 `Lv.6` 或按 `◎ 評估`，否則根本體會不到它跟一般輕量五子棋網站的差別。

### 操作方式與介面配置合理、最佳化了嗎？
- **桌機橫向（≥720px）動線 1→2→3 順暢**：左欄滿版棋盤、右欄 `19rem` 由上到下依序為「對局資訊 → 狀態列 → 可捲動互動棋譜 `#moveLog` → 底部操作列」，視覺與操作都像實體木盤配記錄紙。
- **但實作上有四個明顯手感扣分點**：
  1. **NNUE 冷啟動與深算「黑盒靜默」**：`triggerAI()` 有 `aiThinking` 更新 `#statusText`，但 `refreshEval()`（`app.js` 第 650–675 行）完全沒有「計算／載入 NNUE 中」狀態。使用者按下 `#evalBtn`（尤其首次喚醒 38MB WASM 或選 `Maximum` 算 2.4 秒）時，按鈕只亮起綠底、棋盤與狀態列毫無動靜，體感像按了沒反應。
  2. **觸控熱區不達標與版面擠動**：`style.css` 雖將主按鈕設為 `--tap-min: 44px`，但 `.status-right` 裡的 `#resumeAiBtn`、`#backToStudyBtn`、`#pvpRulesBtn`、`#forbiddenToggleBtn`（`.mini-pill`）與 `#localAssistSelect`（`.mini-sel`）高度僅 **`24px`**；`.study-pills .pill-btn` 僅 `30px`；`.move-chip` 僅 `26px`。手機單手點擊極易誤觸或點空。此外，行動版在 `#playBar` 點開 `#evalBtn` 時，`.action-bar.eval-open .eval-mini-sel` 會突然長在操作列底下（`order: 10`），撐高第 5 列並瞬間擠縮 `.board-wrap` 棋盤尺寸。
  3. **線上雙人悔棋違背憲法與直覺**：`#pvpConsentBanner` 已經實作了漂亮的雙方同意橫幅（目前用於 `assist_req`），但 `undoBtn.onclick`（`app.js` 第 803 行）在 `mode === 'online'` 仍是單方直接 `E.undoMove(state)` 並廣播 `{ type: 'undo' }`，對手完全不能拒絕。
  4. **桌面鍵盤流半殘**：`document` `keydown` 只綁了 `?`（開關說明），而 `<svg id="boardSvg" role="application">` 與打譜列 `#studyBar` 完全不支援 `←` / `→` 方向鍵前後步進，打譜複盤只能一顆一顆用滑鼠點。

### KISS 了嗎？最簡了嗎？
- **優點**：無登入牆、無蓋版教學，開站 1 秒就能點星位開局；`#newGameQuickBtn` 改為二次確認視窗，避免手滑誤清盤面。
- **過度複雜與重複之處**：
  1. **「分享」與「棋譜進出」入口重複打架**：右上角已經有獨立分享鍵 `#quickShareBtn` 開啟 `#shareDialog`；但按下方 `#menuBtn` 打開 `#modesDialog` 後，裡面竟然同時並列 `#ioModeBtn`（「保存／載入棋譜」→ 開 `#ioDialog`）與 `#notationModeBtn`（「分享與棋譜」→ 又開一次 `#shareDialog`）！點進 `#ioDialog` 跟 `#shareDialog`，兩邊都重複放著「複製棋譜（`#ioCopyMovesBtn` / `#copyNotationBtn`）」與「複製盤面連結（`#ioCopyUrlBtn` / `#copyShareUrlBtn`）」，資訊架構明顯冗餘。
  2. **低頻設定佔據手機首屏黃金位**：`#language`（18 語系切換屬於一輩子設一次的設定）長駐 `.topbar` 右上角，讓原本就塞了標題＋模式徽章＋版號＋難度＋分享＋說明的頂欄在 390px 手機上極易折行壓縮。
  3. **行動版底部 6 鍵過窄＋工程術語**：`.action-bar` 在手機端硬塞 6 欄（`Undo / Forward / Swap / Evaluate / New game / Modes`），文字空間僅約 54px 寬，英文與長語系極易出現 `…` 截斷；而 `#evalStrengthSelect` 的「Fast / Deep / Maximum」對多數玩家來說太技術向，應退為低頻設定或長按／說明區調整。

### 有達到預期的目標嗎？
- **技術與離線目標 100% 達標**：從 `README.md` 與 `HANDOFF.md` 對照程式實作，單執行緒 SIMD128 Rapfi Mix9svq WASM、自由／連珠雙權重、禁手判定、Multi-PV `YXNBEST 3`、`opponentLevel` 勝率換算、QR／PNG／P2P 連線與 `file://` 單檔離線全部真材實料且有測試覆蓋。
- **預期落差在「產品感知與交接未竟項」**：
  1. `README.md` 宣稱「6 Grandmaster Levels... with deep VCF/VCT search and calibrated NNUE winrates」，但實際 `Lv.1–5` 走的是 `lite-ai.js`，只有 `Lv.6` 與 `◎ 評估` 跑 NNUE（雖然 `HANDOFF.md` 有註明，但 UI 選單上完全看不出 `Lv.6` 才是 Rapfi 本體）。
  2. `KNOWLEDGE.md` 自列待裁決的「雙人悔棋雙方同意協定」在 `v002` 仍未接線。

### 有更好的做法嗎？
- **結構升級 1（整合為單一「棋譜與分享」抽屜或分頁）**：把 `#ioDialog` 的「匯入文字／網址」與「下載 `.txt`」併入 `#shareDialog`（或改名為「棋譜與分享」的兩個清楚區塊：`匯出／分享` vs `匯入盤面`），並直接從 `#modesDialog` 拿掉重複的 `#notationModeBtn`，讓 6 項選單瘦身成俐落的 5 項（AI 對戰、雙人對戰、名局打譜、擺殘局、匯入／匯出棋譜）。
- **結構升級 2（顯性彰顯「世界冠軍 NNUE」賣點與算力回饋）**：在 `#levelSelect` 明確標註 `Lv.6 特級大師 · Rapfi NNUE`（或狀態列在啟用 NNUE 時顯示小巧精簡的引擎微標），並替 `refreshEval()` 補上即時「NNUE 計算中…」回饋與失敗／逾時提示；同時在擊敗 Lv.6 或猜棋過關時，於狀態列旁浮現一顆不搶戲的「分享這局」小按鈕，把技術實力直接轉化為口碑傳播。

---

## 3. 六大評審犀利點評

- **🎨 美學與視覺總監**：和紙暖底 `#f4f1e8` 配松針綠 `#38574a` 與木紋 SVG 棋盤很耐看，數字也做了等寬不抖動；但頂欄 `.topbar` 為了塞進語言選單被迫折行，且狀態列那堆 `24px` 圓角膠囊跟下方剛硬的矩形操作列放在一起，像兩套不同時期拼貼的設計。
- **🖐️ 互動與介面合理性審查員**：桌機右欄把棋譜、狀態、操作收在一起很棒，但行動版按下 `◎ 評估` 會在底欄下面多長出一條 `#evalStrengthSelect`，直接把上方棋盤擠縮跳動一次；更別提 38MB NNUE 首次初始化完全沒提示，玩家連自己有沒有按到都不知道。
- **✂️ 80/20 減法極簡師**：`#modesDialog` 裡放「保存／載入棋譜」又放「分享與棋譜」，而右上角本來就有一顆分享鈕，這叫選擇疲勞！把 `#language` 收進「？」設定、合併 `#ioDialog` 的複製功能到 `#shareDialog` 頂多留一個「匯入棋譜」入口，首頁跟選單立刻清爽三成。
- **🚀 病毒傳播與分享顧問**：你們有全站最強的分享基底（含浮水印的 960px PNG、SVG QR、盤面短網址、P2P 觀戰房），但兩處敗筆很可惜：一是在 `renderBoardPngFile()` 把最後一手標記（`data-share-omit`）也濾掉了，分享出去的殘局／絕殺圖看不出最後下哪裡；二是打贏 Lv.6 的爽感瞬間沒有順手引導分享。
- **😈 魔鬼代言人**：號稱「World-champion NNUE 6 級分級」，結果預設 Lv.4 根本沒跑 Rapfi，而真正跑 Rapfi 的 Lv.6 沒進度條、手機 6 欄底欄又窄到標籤快被截斷。如果使用者開局前 30 秒就因為無聲卡頓或誤點 24px 小膠囊而關掉分頁，你裡面包了再強的 SIMD128 權重都等於零。
- **🎯 領域／目標族群專家（連珠／五子棋友）**：對棋友來說，有自由／連珠雙規則切換、禁手紅叉、可點擊跳轉的 `#moveLog` 與 17 局經典猜棋模式非常對味；唯獨打譜不能按鍵盤 `←` / `→`、線上對弈對手可以單方硬悔棋、且連珠規則切換藏在 `新局` 彈窗裡，對真正下棋的人來說都差臨門一腳。

> **⚡ 評審團觀點衝突點**：
> - **✂️ 極簡師 vs 🎯 領域專家／家族憲法**：極簡師主張把 `#evalStrengthSelect`（Fast/Deep/Maximum）與 `#swapBtn`（攻守交換）一併收進二級選單，讓手機底部從 6 鍵減為 4 鍵；但領域專家反對拿掉 `#swapBtn`（象棋母版核心對齊且連珠三手交換前必須能換邊），最終折衷為：**保留底部核心操作列，但合併選單內重複的分享／棋譜視窗，並把 `#language` 與評估深度這類低頻設定收斂，且絕不更動棋盤與核心打譜動線**。

---

## 4. 🏆 Top 3 最該改的高槓桿升級建議

### 🥇 第 1 優先：替 `◎ 評估` 與 NNUE 初次載入補上即時狀態回饋，並消除手機開啟評估時的版面跳動
- **影響位置**：`app.js`（`refreshEval()`、`updateStatus()`、`#statusText` / `#evalBtn`）與 `style.css`（`.action-bar.eval-open .eval-mini-sel`）。
- **為什麼扣分**：目前 `evalOn` 開啟時若 Rapfi WASM 尚未就緒或正跑 `deep`/`ultra` 搜尋，畫面 1～3 秒毫無動靜；同時手機版把 `#evalStrengthSelect` 塞在 `#playBar` 下方第 2 列（`order: 10`），每次開關評估都會擠壓 `.board-wrap` 高度造成棋盤縮放抖動。
- **改了會多爽**：在 `refreshEval()` 開始時於 `#statusMeta` 或 `#evalBtn` 顯示精簡「NNUE 計算中…」微狀態；並把 `#evalStrengthSelect` 移進 `#helpDialog`（或改為長駐但不擠動棋盤的彈出式微調），讓手機點擊 `◎ 評估` 棋盤穩如泰山、體感瞬間專業十倍。

### 🥈 第 2 優先：打通「複製／分享／匯入」重複入口並把 `#language` 收進「？」
- **影響位置**：`#modesDialog`（`#ioModeBtn`、`#notationModeBtn`）、`#ioDialog`、`#shareDialog` 與 `.topbar`（`#language`）。
- **為什麼扣分**：`#modesDialog` 內同時有功能高度重疊的兩個棋譜彈窗，與右上角 `#quickShareBtn` 三重重複；且 `#language` 在手機窄螢幕搶走頂欄空間，讓標題、徽章與 `v002 by TaiOne` 容易擠成兩列。
- **改了會多爽**：把 `#language` 移入 `#helpDialog` 頂端（設一次即記憶）；將 `#modesDialog` 精簡為 5 項，刪除重複的 `#notationModeBtn`（右上角 `#quickShareBtn` 已負責分享），並把 `#ioDialog` 收斂為純粹的「匯入／匯出棋譜檔案」或直接整併為單一彈窗，減少一次決策、頂欄瞬間透氣。

### 🥉 第 3 優先：放大狀態列觸控熱區至 ≥44px ＋ 補齊線上雙人悔棋同意與打譜方向鍵
- **影響位置**：`style.css`（`.mini-pill`、`.mini-sel`、`#forbiddenToggleBtn`、`#resumeAiBtn`、`#backToStudyBtn`、`#localAssistSelect`）與 `app.js`（`undoBtn.onclick`、`keydown` 事件）。
- **為什麼扣分**：`24px` 高的狀態列膠囊在手機上極難單手精準點擊；線上模式 `undoBtn` 未經過 `#pvpConsentBanner` 同意協定，破壞公平性；打譜模式沒有 `ArrowLeft` / `ArrowRight` 快捷鍵，電腦端複盤體驗割裂。
- **改了會多爽**：將可點擊膠囊高度拉到足夠熱區（或維持精簡外觀但用 `::after` 擴展 44px 點擊區，且在手機上自動換行不擠壓棋盤）、讓線上悔棋走現成 `#pvpConsentBanner`、加上左右鍵換步與 PNG 保留最後一手標記，無論手機單手或桌機鍵盤流都順滑到底。

---

## 5. 💎 最值得保留、千萬別改壞的原亮點

1. **免 COOP/COEP 單執行緒 SIMD128 Rapfi NNUE WASM 雙架構（`ai.js` + `offline.html`）**：能在 GitHub Pages 與本機 `file://` 單檔零環境門檻啟動自由（`rule 0`）＋連珠（`rule 4`）雙神經網路，還把單檔壓在 37.5 MB 紅線內，這是全站最無可取代的核心資產，千萬別動它的 Worker 與歸零壓縮打包邏輯。
2. **依對手等級動態換算預期勝率（`OPPONENT_ELO_OFFSET`）＋ `YXNBEST 3` 盤面徽章**：不同於一般引擎只吐冷冰冰的絕對分數，它會依對手是 Lv.1 還是 Lv.6 換算實際勝率，且盤面 Top-3 圓形徽章可以直接點擊落子，教學體感極佳。
3. **無印暖色系美學與桌機雙欄對齊（`style.css`）**：從 `#f4f1e8` 紙感背景、SVG 木紋棋盤、等寬數字到桌機左盤右譜的 1:1 象棋母版配置，完成度已經非常高。
4. **防禦性工程底盤（`v002`）**：版本化 `gomoku-master.prefs`（含損毀 JSON 安全降級）、全域 `#errorEscapeBanner` 逃生出口與完整 18 語系／25 項自動化測試，維持這種品質水準即可放心往上疊代。

---

## 6. 📋 給開發窗口的討論起手式（精準改版指令）

> **致 `gomoku-master` 開發窗口（注意本專案受 `sync-ui.mjs` 單向同步規範約束，請評估在上游 `../gomoku` 同步修改或於本案保留差異）：**
> 請針對以下四項高槓桿體驗缺口安排討論與排程（先確認做法再動工）：
> 1. **補齊 `◎ 評估` 計算回饋與消除手機抖動**：在 `app.js` 的 `refreshEval()` 執行期間於 `#statusMeta`（或 `#evalBtn`）顯示 NNUE 計算中提示，避免首次載入 38MB WASM 時無聲卡頓；並評估將手機版會撐高底欄擠動棋盤的 `#evalStrengthSelect` 收進 `#helpDialog` 或改為不擠動盤面的選單。
> 2. **消除選單重複與頂欄瘦身**：`#modesDialog` 內 `#ioModeBtn` 與 `#notationModeBtn` 功能和右上角 `#quickShareBtn` 高度重疊，建議移除 `#notationModeBtn` 並整併重複的「複製連結／複製棋譜」按鈕；同時評估將低頻的 `#language` 選單從 `.topbar` 收進 `#helpDialog`，並在 `#levelSelect` 明確標註 `Lv.6` 為 Rapfi NNUE 世界冠軍引擎。
> 3. **修正 24px 觸控熱區與線上雙人悔棋**：補大 `.mini-pill` / `.mini-sel`（`#forbiddenToggleBtn`、`#resumeAiBtn`、`#backToStudyBtn`、`#localAssistSelect`）的手機可點擊熱區至 ≥44px；將 `undoBtn` 在 `mode === 'online'` 改走現成 `#pvpConsentBanner` 雙方同意協定（順便清掉 `KNOWLEDGE.md` 待裁決項）。
> 4. **細節加分**：替 `renderBoardPngFile()` 保留最後一手指示點（勿全拿掉 `data-share-omit`）、補上打譜／復盤的 `←` / `→` 方向鍵支援，並在擊敗 Lv.6 或猜棋成功時提供順手的「分享戰果」小提示。
