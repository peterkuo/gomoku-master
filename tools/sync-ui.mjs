// One-way UI sync: copies shared MIT UI files from sibling ../gomoku into gomoku-master (GPL-3.0-or-later).
// Never copies back to ../gomoku and never overwrites ai.js, config.js, LICENSE, vendor/, or sw.js.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceApp = resolve(root, '../gomoku');

const SHARED_FILES = ['engine.js', 'classics.js', 'style.css', 'qr.js', 'pvp.js'];

const MASTER_LOCALE_OVERRIDES = {
  en: {
    appTitle: 'Gomoku Master',
    level6: 'Lv.6 Grandmaster',
    soloAiDesc: 'Play against the 6-level Rapfi Mix9svq NNUE WASM grandmaster engine (GPL-3.0)',
    rulesRenjuDesc: 'Renju: Black moves first and cannot play Overline (6+), Double-Four (4-4), or Double-Three (3-3), unless the move forms an exact 5. White has no forbidden moves. Powered by Rapfi Mix9svq NNUE WASM (GNU GPL-3.0-or-later).'
  },
  'zh-TW': {
    appTitle: '五子棋大師',
    level6: 'Lv.6 特級大師',
    soloAiDesc: '挑戰六級 Rapfi Mix9svq NNUE WASM 世界冠軍級引擎（GNU GPL-3.0）',
    rulesRenjuDesc: '禁手規則（連珠）：黑方先手且不得下長連（六子以上）、四四或三三禁手（成恰五連時優先獲勝）；白方無禁手。本特級大師版內建 Rapfi Mix9svq NNUE WASM 引擎，整體採用 GNU GPL-3.0-or-later 授權（若需 MIT 授權請改用輕量版「五子棋」）。'
  },
  'zh-CN': {
    appTitle: '五子棋大师',
    level6: 'Lv.6 特级大师',
    soloAiDesc: '挑战六级 Rapfi Mix9svq NNUE WASM 世界冠军级引擎（GNU GPL-3.0）',
    rulesRenjuDesc: '禁手规则（连珠）：黑方先手且不得下长连（六子以上）、四四或三三禁手（成恰五连时优先获胜）；白方无禁手。本特级大师版内置 Rapfi Mix9svq NNUE WASM 引擎，整体采用 GNU GPL-3.0-or-later 授权（如需 MIT 授权请改用轻量版“五子棋”）。'
  },
  ja: { appTitle: '五目並べマスター', level6: 'Lv.6 グランドマスター' },
  ko: { appTitle: '오목 마스터', level6: 'Lv.6 그랜드마스터' },
  es: { appTitle: 'Maestro de Gomoku', level6: 'Nv.6 Gran Maestro' },
  pt: { appTitle: 'Mestre de Gomoku', level6: 'Nv.6 Grande Mestre' },
  fr: { appTitle: 'Maître de Gomoku', level6: 'Niv.6 Grand Maître' },
  de: { appTitle: 'Gomoku-Meister', level6: 'St.6 Großmeister' },
  it: { appTitle: 'Maestro di Gomoku', level6: 'Lv.6 Grande Maestro' },
  ru: { appTitle: 'Мастер Гомоку', level6: 'Ур.6 Гроссмейстер' },
  tr: { appTitle: 'Gomoku Ustası', level6: 'Sv.6 Büyükusta' },
  ar: { appTitle: 'أستاذ غوموكو', level6: 'مستوى 6 أستاذ كبير' },
  hi: { appTitle: 'गोमोकु मास्टर', level6: 'स्तर 6 ग्रैंडमास्टर' },
  bn: { appTitle: 'গোমোকু মাস্টার', level6: 'স্তর ৬ গ্র্যান্ডমাস্টার' },
  id: { appTitle: 'Master Gomoku', level6: 'Lv.6 Grandmaster' },
  vi: { appTitle: 'Đại kiện tướng Cờ Caro', level6: 'Cấp 6 Đại kiện tướng' },
  th: { appTitle: 'เซียนโกโมกุ', level6: 'ระดับ 6 แกรนด์มาสเตอร์' }
};

function patchAppJs(src) {
  let code = src.replaceAll('\r\n', '\n');

  // 1. Edition-specific storage keys and default level
  code = code
    .replace("const LANG_KEY = 'gomoku.language';", "const LANG_KEY = 'gomoku-master.language';")
    .replace("const LEVEL_KEY = 'gomoku.level';", "const LEVEL_KEY = 'gomoku-master.level';")
    .replace("const RULE_KEY = 'gomoku.rule';", "const RULE_KEY = 'gomoku-master.rule';")
    .replace("const EVAL_STRENGTH_KEY = 'gomoku.evalStrength';", "const EVAL_STRENGTH_KEY = 'gomoku-master.evalStrength';")
    .replace('let savedLevel = 3;', 'let savedLevel = 4;')
    .replace("'TaiOne Gomoku'", "'TaiOne Gomoku Master'")
    .replaceAll("'gomoku-board.png'", "'gomoku-master-board.png'")
    .replaceAll("'gomoku-notation.txt'", "'gomoku-master-notation.txt'");

  // 2. Patch refreshEval / renderAll / cancelAI / triggerAI to use async Rapfi NNUE WASM
  const targetBlock = `  function refreshEval() {
    evalResults = [];
    if (evalOn && state.status === 'playing' && !aiThinking && canUseEval()) {
      evalResults = AI.evaluateMoves(state, 6, {
        timeMs: evalBudgetMs(),
        opponentLevel: mode === 'ai' ? aiLevel : 6
      });
    }
  }

  function renderAll() {
    refreshEval();
    updateStatus();
    if (mode === 'study') renderStudyBar();
    else if (mode === 'setup') updateSetupUI();
    else renderMoveLog();
    renderBoard();
  }

  function cancelAI() {
    if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    aiThinking = false;
  }

  function triggerAI() {
    if (mode !== 'ai' || state.status !== 'playing') return;
    if (state.turn === humanColor) return;
    cancelAI();
    aiThinking = true;
    updateStatus();
    aiTimer = setTimeout(() => {
      aiTimer = null;
      const move = AI.chooseMove(state, aiLevel);
      aiThinking = false;
      if (move) {
        E.applyMove(state, move.r, move.c);
      }
      renderAll();
    }, 50);
  }`;

  const replacementBlock = `  let aiAbort = null;
  let aiSeq = 0;
  let evalAbort = null;
  let evalSeq = 0;

  function cancelEval() {
    evalSeq++;
    if (evalAbort) { evalAbort.abort(); evalAbort = null; }
  }

  function refreshEval() {
    cancelEval();
    evalResults = [];
    if (!(evalOn && state.status === 'playing' && !aiThinking && canUseEval())) return;
    const oppLevel = mode === 'ai' ? aiLevel : 6;
    if (typeof AI.evaluateMovesAsync !== 'function') {
      evalResults = AI.evaluateMoves(state, 6, { timeMs: evalBudgetMs(), opponentLevel: oppLevel });
      return;
    }
    const seq = ++evalSeq;
    const snapKey = E.positionKey(state);
    const snapshot = E.cloneState(state);
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : { signal: { aborted: false }, abort() { this.signal.aborted = true; } };
    evalAbort = ac;
    AI.evaluateMovesAsync(snapshot, 6, {
      timeMs: evalBudgetMs(),
      profile: evalStrength,
      opponentLevel: oppLevel,
      signal: ac.signal
    }).then(res => {
      if (seq !== evalSeq || ac.signal.aborted || !evalOn || aiThinking || !canUseEval()) return;
      if (E.positionKey(state) !== snapKey) return;
      evalResults = Array.isArray(res) ? res : [];
      renderBoard();
    }).catch(() => {});
  }

  function renderAll() {
    refreshEval();
    updateStatus();
    if (mode === 'study') renderStudyBar();
    else if (mode === 'setup') updateSetupUI();
    else renderMoveLog();
    renderBoard();
  }

  function cancelAI() {
    aiSeq++;
    if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    if (aiAbort) { aiAbort.abort(); aiAbort = null; }
    aiThinking = false;
  }

  function triggerAI() {
    if (mode !== 'ai' || state.status !== 'playing') return;
    if (state.turn === humanColor) return;
    cancelAI();
    cancelEval();
    aiThinking = true;
    updateStatus();
    const seq = ++aiSeq;
    const snapKey = E.positionKey(state);
    const snapshot = E.cloneState(state);
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : { signal: { aborted: false }, abort() { this.signal.aborted = true; } };
    aiAbort = ac;
    aiTimer = setTimeout(() => {
      aiTimer = null;
      const runner = typeof AI.chooseMoveAsync === 'function'
        ? AI.chooseMoveAsync(snapshot, aiLevel, { signal: ac.signal })
        : Promise.resolve(AI.chooseMove(snapshot, aiLevel));
      runner.then(move => {
        if (seq !== aiSeq || ac.signal.aborted) return;
        aiThinking = false;
        aiAbort = null;
        if (move && E.positionKey(state) === snapKey) {
          E.applyMove(state, move.r, move.c);
        }
        renderAll();
      }).catch(() => {
        if (seq !== aiSeq) return;
        aiThinking = false;
        aiAbort = null;
        const fallback = AI.chooseMove(state, aiLevel);
        if (fallback && E.positionKey(state) === snapKey) {
          E.applyMove(state, fallback.r, fallback.c);
        }
        renderAll();
      });
    }, 30);
  }`;

  if (!code.includes(targetBlock)) {
    throw Error('Failed to patch app.js: target AI/eval block not found in ../gomoku/app.js');
  }
  return code.replace(targetBlock, replacementBlock);
}

export function syncUi() {
  for (const rel of SHARED_FILES) {
    copyFileSync(resolve(sourceApp, rel), resolve(root, rel));
  }

  // Sync and transform ../gomoku/ai.js -> lite-ai.js (rename global export to GomokuLiteAI to avoid collision)
  let liteAi = readFileSync(resolve(sourceApp, 'ai.js'), 'utf8').replaceAll('\r\n', '\n');
  if (!liteAi.includes('const GomokuAI = (() => {') || !liteAi.includes('module.exports = GomokuAI;')) {
    throw Error('Failed to transform ../gomoku/ai.js: expected GomokuAI declaration and module.exports');
  }
  liteAi = liteAi
    .replace('const GomokuAI = (() => {', 'const GomokuLiteAI = (() => {')
    .replace('module.exports = GomokuAI;', 'module.exports = GomokuLiteAI;');
  writeFileSync(resolve(root, 'lite-ai.js'), liteAi);

  // Sync and patch app.js for async Rapfi NNUE WASM
  const patchedApp = patchAppJs(readFileSync(resolve(sourceApp, 'app.js'), 'utf8'));
  writeFileSync(resolve(root, 'app.js'), patchedApp);

  // Sync index.html with Gomoku Master metadata, config.js, URLs, and GPL-3.0 license link
  let html = readFileSync(resolve(sourceApp, 'index.html'), 'utf8').replaceAll('\r\n', '\n');
  html = html
    .replace('<title>Gomoku</title>', '<title>Gomoku Master</title>')
    .replace(
      'content="Gomoku — a calm, offline-ready 15x15 Five in a Row game with Free-style and Renju rules, VCF/PVS 6-level AI, move evaluation, and online P2P rooms."',
      'content="Gomoku Master — offline 15x15 Gomoku & Renju powered by Rapfi Mix9svq NNUE WASM (world-champion AI) with Multi-PV evaluation, move history, and online P2P rooms."'
    )
    .replace(
      '<script defer src="./engine.js"></script>',
      '<script defer src="./config.js"></script>\n  <script defer src="./engine.js"></script>\n  <script defer src="./lite-ai.js"></script>'
    )
    .replaceAll('https://peterkuo.github.io/gomoku/', 'https://peterkuo.github.io/gomoku-master/')
    .replace('download="gomoku.html"', 'download="gomoku-master.html"')
    .replace('data-text="appTitle">Gomoku</strong>', 'data-text="appTitle">Gomoku Master</strong>')
    .replace('© 2026 TaiOne · MIT License', '© 2026 TaiOne · GNU GPL-3.0-or-later (Rapfi NNUE WASM)');
  writeFileSync(resolve(root, 'index.html'), html);

  // Sync locales.js from ../gomoku and apply Gomoku Master overrides across all 18 languages
  const req = createRequire(import.meta.url);
  const srcLocalesPath = resolve(sourceApp, 'locales.js');
  delete req.cache[srcLocalesPath];
  const { messages } = req(srcLocalesPath);
  const merged = {};
  for (const [code, base] of Object.entries(messages)) {
    const ov = MASTER_LOCALE_OVERRIDES[code] || {};
    merged[code] = { ...base, ...ov };
    if (!ov.soloAiDesc && merged[code].soloAiDesc) {
      merged[code].soloAiDesc = merged[code].soloAiDesc + ' (Rapfi NNUE WASM · GPL-3.0)';
    }
  }
  const tail = readFileSync(srcLocalesPath, 'utf8')
    .replaceAll('\r\n', '\n')
    .split('\nfunction matchLanguage')[1];
  writeFileSync(
    resolve(root, 'locales.js'),
    `'use strict';\n\nconst messages = ${JSON.stringify(merged, null, 2)};\n\nfunction matchLanguage${tail}`
  );

  console.log('Synced UI from ../gomoku -> gomoku-master (engine.js, classics.js, lite-ai.js, app.js, style.css, qr.js, pvp.js, index.html, locales.js).');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) syncUi();
