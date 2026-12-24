'use strict';

// Gomoku Master AI adapter:
// - Levels 1-5 directly delegate to the calibrated lightweight engine (GomokuLiteAI from lite-ai.js)
//   for instant response with zero 38MB NNUE WASM cold-start wait.
// - Level 6 ("Grandmaster") and Evaluate (YXNBEST 3) run full-strength Rapfi Mix9svq NNUE
//   Single-Threaded WASM (GPL-3.0-or-later) in a background Web Worker in browsers
//   (works on HTTP/HTTPS PWA AND file:// offline HTML), or directly in Node.js for tests.

const GomokuAI = (() => {
  const E = typeof GomokuEngine !== 'undefined' ? GomokuEngine : require('./engine.js');
  const LiteAI = typeof GomokuLiteAI !== 'undefined'
    ? GomokuLiteAI
    : (typeof require === 'function' ? (() => { try { return require('./lite-ai.js'); } catch { return null; } })() : null);
  const { SIZE, CELLS, EMPTY, BLACK, WHITE, RULES, DIRS, inBounds, oppOf } = E;

  // 6 Grandmaster-calibrated Rapfi Mix9svq NNUE levels
  const LEVELS = {
    1: { maxDepth: 1,  maxNode: 30,    timeMs: 80,   multiPv: 4, pickPool: 4 },
    2: { maxDepth: 2,  maxNode: 200,   timeMs: 120,  multiPv: 3, pickPool: 2 },
    3: { maxDepth: 4,  maxNode: 2500,  timeMs: 250,  multiPv: 1, pickPool: 1 },
    4: { maxDepth: 6,  maxNode: 15000, timeMs: 500,  multiPv: 1, pickPool: 1 },
    5: { maxDepth: 10, maxNode: 80000, timeMs: 1000, multiPv: 1, pickPool: 1 },
    6: { maxDepth: 64, maxNode: 0,     timeMs: 2000, multiPv: 1, pickPool: 1 } // Full World-Champion Rapfi Mix9svq NNUE
  };

  const EVAL_PROFILES = {
    fast:  { timeMs: 450,  maxDepth: 10, maxNode: 0 },
    deep:  { timeMs: 1100, maxDepth: 16, maxNode: 0 },
    ultra: { timeMs: 2400, maxDepth: 24, maxNode: 0 }
  };

  const engineInfo = {
    evaluator: null,
    weights: [],
    ready: false
  };

  // =========================================================================
  // 1. SCORE / WINRATE HELPERS
  // =========================================================================
  function parseEvalStr(evalStr) {
    if (!evalStr || evalStr === '-') return { score: 0, mate: null };
    const s = String(evalStr).trim();
    if (s.startsWith('+M')) {
      const ply = parseInt(s.slice(2), 10) || 1;
      return { score: 40000 - ply, mate: ply };
    }
    if (s.startsWith('-M')) {
      const ply = parseInt(s.slice(2), 10) || 1;
      return { score: -40000 + ply, mate: -ply };
    }
    const n = Number(s);
    return { score: Number.isFinite(n) ? n : 0, mate: null };
  }

  const OPPONENT_ELO_OFFSET = { 1: 480, 2: 320, 3: 195, 4: 105, 5: 45, 6: 0 };

  function adjustWinPctForOpponent(baseWinPct, isForcedWin, isForcedLoss, opponentLevel) {
    const lv = Math.max(1, Math.min(6, Math.round(Number(opponentLevel) || 6)));
    if (isForcedWin) return 99;
    const elo = OPPONENT_ELO_OFFSET[lv] || 0;
    if (elo <= 0) return baseWinPct;
    if (isForcedLoss) return Math.min(15, Math.max(1, baseWinPct));
    const p = Math.max(0.01, Math.min(0.99, baseWinPct / 100));
    const logit = Math.log(p / (1 - p));
    const deltaLogit = (elo / 400) * Math.LN10;
    const adj = Math.round(100 / (1 + Math.exp(-(logit + deltaLogit))));
    return Math.max(1, Math.min(99, adj));
  }

  function evalToWinPct(score, winrate, mate) {
    if (mate !== null) return mate > 0 ? 99 : 1;
    if (typeof winrate === 'number' && Number.isFinite(winrate) && winrate >= 0 && winrate <= 1) {
      return Math.max(1, Math.min(99, Math.round(winrate * 100)));
    }
    if (score >= 25000) return 99;
    if (score <= -25000) return 1;
    const pct = Math.round(100 / (1 + Math.exp(-score / 220)));
    return Math.max(1, Math.min(99, pct));
  }

  function ruleToGomocup(rule) {
    return rule === RULES.RENJU ? 4 : 0;
  }

  function buildYxBoardCommand(state) {
    if (!state.baseBoard) {
      if (!state.history || state.history.length === 0) return 'YXBOARD DONE';
      const parts = ['YXBOARD'];
      for (let i = 0; i < state.history.length; i++) {
        const m = state.history[i];
        // Gomocup protocol: 1 = own stone (side to move), 2 = opponent stone
        const side = m.color === state.turn ? 1 : 2;
        parts.push(m.c + ',' + m.r + ',' + side);
      }
      parts.push('DONE');
      return parts.join(' ');
    }
    const blacks = [];
    const whites = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const v = state.board[r * SIZE + c];
        if (v === BLACK) blacks.push([c, r, BLACK === state.turn ? 1 : 2]);
        else if (v === WHITE) whites.push([c, r, WHITE === state.turn ? 1 : 2]);
      }
    }
    if (blacks.length === 0 && whites.length === 0) return 'YXBOARD DONE';
    const parts = ['YXBOARD'];
    const maxLen = Math.max(blacks.length, whites.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < blacks.length) parts.push(blacks[i].join(','));
      if (i < whites.length) parts.push(whites[i].join(','));
    }
    parts.push('DONE');
    return parts.join(' ');
  }

  // =========================================================================
  // 2. EMBEDDED ASSET DECOMPRESSION (FOR PORTABLE offline.html)
  // =========================================================================
  function base64ToUint8(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function gunzipBytes(gzBytes) {
    if (typeof DecompressionStream !== 'undefined' && typeof Blob !== 'undefined') {
      const stream = new Blob([gzBytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const buf = await new Response(stream).arrayBuffer();
      return new Uint8Array(buf);
    }
    throw Error('DecompressionStream unavailable');
  }

  let cachedEmbedBuffers = null;

  async function getEmbedBuffers() {
    if (cachedEmbedBuffers) return cachedEmbedBuffers;
    const embed = typeof window !== 'undefined' ? window.__GOMOKU_MASTER_EMBED__ : null;
    if (!embed || !embed.workerJs || !embed.js || !embed.wasmGzB64 || !embed.dataGzB64) {
      return null;
    }
    const [wasmBytes, dataBytes] = await Promise.all([
      gunzipBytes(base64ToUint8(embed.wasmGzB64)),
      gunzipBytes(base64ToUint8(embed.dataGzB64))
    ]);
    cachedEmbedBuffers = {
      workerJs: embed.workerJs,
      jsText: embed.js,
      wasmBytes,
      dataBytes
    };
    return cachedEmbedBuffers;
  }

  // =========================================================================
  // 3. ENGINE BACKEND (BROWSER WORKER / NODE DIRECT)
  // =========================================================================
  let backendPromise = null;
  let activeJob = null;

  function observeMessageLine(line) {
    if (!line.startsWith('MESSAGE ')) return;
    if (line.includes('Evaluator set to ')) {
      engineInfo.evaluator = line.split('Evaluator set to ')[1].replace(/\.$/, '').trim();
    } else if (line.includes('load weight from ')) {
      const w = line.split('load weight from ')[1].trim();
      if (w && !engineInfo.weights.includes(w)) engineInfo.weights.push(w);
    }
  }

  function createBrowserBackend() {
    return (async () => {
      const embed = await getEmbedBuffers();
      let worker;
      if (embed) {
        const blob = new Blob([embed.workerJs], { type: 'text/javascript' });
        const blobUrl = URL.createObjectURL(blob);
        worker = new Worker(blobUrl);
        URL.revokeObjectURL(blobUrl);
      } else {
        worker = new Worker('./vendor/rapfi/rapfi-worker.js');
      }

      const listeners = new Set();
      let readyResolve, readyReject;
      const readyPromise = new Promise((res, rej) => { readyResolve = res; readyReject = rej; });

      worker.onmessage = (ev) => {
        const data = ev.data;
        if (!data) return;
        if (data.type === 'ready') {
          engineInfo.ready = true;
          readyResolve();
        } else if (data.type === 'fatal') {
          readyReject(Error(data.message || 'Rapfi worker init failed'));
        } else if (data.type === 'stdout') {
          observeMessageLine(data.line);
          for (const fn of listeners) fn(data.line);
        }
      };
      worker.onerror = (err) => {
        readyReject(Error((err && err.message) || 'Rapfi worker error'));
      };

      if (embed) {
        // Slice copies so cachedEmbedBuffers remains reusable if worker is terminated on cancel
        const wasmCopy = embed.wasmBytes.slice().buffer;
        const dataCopy = embed.dataBytes.slice().buffer;
        worker.postMessage(
          { type: 'init-embed', jsText: embed.jsText, wasmBuf: wasmCopy, dataBuf: dataCopy },
          [wasmCopy, dataCopy]
        );
      } else {
        const baseUrl = new URL('./vendor/rapfi/', location.href).href;
        worker.postMessage({ type: 'init-url', baseUrl });
      }

      await readyPromise;
      return {
        isWorker: true,
        started: false,
        currentRule: -1,
        send(cmd) { worker.postMessage({ type: 'cmd', cmd }); },
        onLine(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        close() {
          listeners.clear();
          try { worker.terminate(); } catch {}
        }
      };
    })();
  }

  function createNodeBackend() {
    return (async () => {
      const fs = require('node:fs');
      const path = require('node:path');
      const dir = path.join(__dirname, 'vendor', 'rapfi');
      const Rapfi = require(path.join(dir, 'rapfi-single-simd128.js'));
      const dataBuf = fs.readFileSync(path.join(dir, 'rapfi.data'));
      const ab = dataBuf.buffer.slice(dataBuf.byteOffset, dataBuf.byteOffset + dataBuf.byteLength);

      const listeners = new Set();
      const inst = await Rapfi({
        locateFile(file) {
          return path.join(dir, /^rapfi.*\.data$/.test(file) ? 'rapfi.data' : file);
        },
        getPreloadedPackage() { return ab; },
        wasmMemory: new WebAssembly.Memory({ initial: 1024, maximum: 8192 }),
        onReceiveStdout(line) {
          const s = String(line);
          observeMessageLine(s);
          for (const fn of listeners) fn(s);
        },
        onReceiveStderr() {}
      });
      engineInfo.ready = true;
      return {
        isWorker: false,
        started: false,
        currentRule: -1,
        send(cmd) { inst.sendCommand(cmd); },
        onLine(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        close() {
          listeners.clear();
        }
      };
    })();
  }

  function getBackend() {
    if (!backendPromise) {
      const isNode = typeof process !== 'undefined' && process.versions && process.versions.node && typeof Worker === 'undefined';
      backendPromise = (isNode ? createNodeBackend() : createBrowserBackend()).catch(err => {
        backendPromise = null;
        throw err;
      });
    }
    return backendPromise;
  }

  function resetBackend() {
    const p = backendPromise;
    backendPromise = null;
    if (p) {
      p.then(b => { if (b && b.close) b.close(); }).catch(() => {});
    }
  }

  function waitForLine(engine, predicate, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        unsub();
        reject(Error('Rapfi command timeout'));
      }, timeoutMs);
      const unsub = engine.onLine(line => {
        if (done) return;
        if (predicate(line)) {
          done = true;
          clearTimeout(timer);
          unsub();
          resolve(line);
        }
      });
    });
  }

  async function ensureConfigured(engine, ruleNum) {
    if (!engine.started || engine.currentRule !== ruleNum) {
      engine.send('INFO HASH_SIZE 32768');
      engine.send('INFO THREAD_NUM 1');
      engine.send('INFO PONDERING 0');
      engine.send('INFO SWAPABLE 0');
      engine.send('INFO SHOW_DETAIL 2');
      engine.send('INFO RULE ' + ruleNum);
      const okPromise = waitForLine(engine, line => line === 'OK', 20000);
      engine.send('START ' + SIZE);
      await okPromise;
      engine.started = true;
      engine.currentRule = ruleNum;
    }
  }

  // Serialized Rapfi search runner with clean abort support
  function runRapfiSearch({ state, multiPv, maxDepth, maxNode, timeMs, signal }) {
    const prev = activeJob;
    if (prev && prev.cancel) prev.cancel();

    let settled = false;
    let cancelFn = null;

    const jobPromise = (async () => {
      if (prev) await prev.promise.catch(() => {});
      if (signal && signal.aborted) return null;

      const engine = await getBackend();
      if (signal && signal.aborted) return null;

      const ruleNum = ruleToGomocup(state.rule);
      await ensureConfigured(engine, ruleNum);
      if (signal && signal.aborted) return null;

      return new Promise(resolve => {
        let abortTimer = null;
        let currentPvIdx = 0;
        let currentPvObj = null;
        const pvByDepth = new Map();
        const latestPv = new Map();
        let maxSeenDepth = 1;

        const finish = (result) => {
          if (settled) return;
          settled = true;
          if (abortTimer) clearInterval(abortTimer);
          unsub();
          resolve(result);
        };

        cancelFn = () => {
          if (settled) return;
          if (engine.isWorker) {
            // Single-threaded WASM runs synchronously inside the worker; terminate to stop immediately.
            resetBackend();
          }
          finish(null);
        };

        const unsub = engine.onLine(line => {
          if (settled) return;
          if (line.startsWith('INFO ')) {
            const rest = line.slice(5);
            const sp = rest.indexOf(' ');
            if (sp === -1) return;
            const key = rest.slice(0, sp);
            const val = rest.slice(sp + 1);
            if (key === 'PV') {
              if (val === 'DONE') {
                if (currentPvObj && currentPvObj.bestMove) {
                  const d = currentPvObj.depth || 1;
                  if (d > maxSeenDepth) maxSeenDepth = d;
                  if (!pvByDepth.has(d)) pvByDepth.set(d, new Map());
                  pvByDepth.get(d).set(currentPvIdx, { ...currentPvObj });
                  latestPv.set(currentPvIdx, { ...currentPvObj });
                }
                currentPvObj = null;
              } else {
                currentPvIdx = parseInt(val, 10) || 0;
                currentPvObj = { pvIdx: currentPvIdx, depth: 1, evalStr: '0', winrate: 0.5, bestMove: null };
              }
            } else if (currentPvObj) {
              if (key === 'DEPTH') currentPvObj.depth = parseInt(val, 10) || 1;
              else if (key === 'EVAL') currentPvObj.evalStr = val;
              else if (key === 'WINRATE') currentPvObj.winrate = parseFloat(val);
              else if (key === 'BESTLINE') {
                const m = /^(\d+),(\d+)/.exec(val.trim());
                if (m) currentPvObj.bestMove = { c: Number(m[1]), r: Number(m[2]) };
              }
            }
            return;
          }

          const moveMatch = /^(\d+),(\d+)$/.exec(line.trim());
          if (moveMatch) {
            const bestMove = { c: Number(moveMatch[1]), r: Number(moveMatch[2]) };
            // Pick deepest complete PV map
            let chosenMap = latestPv;
            if (pvByDepth.size > 0) {
              const depths = [...pvByDepth.keys()].sort((a, b) => b - a);
              const bestD = depths.find(d => pvByDepth.get(d).size >= multiPv) ?? depths[0];
              chosenMap = pvByDepth.get(bestD);
            }
            finish({ bestMove, pvs: [...chosenMap.values()], depth: maxSeenDepth });
          }
        });

        abortTimer = setInterval(() => {
          if (signal && signal.aborted) cancelFn();
        }, 30);

        engine.send('INFO TIMEOUT_TURN ' + Math.max(50, Math.round(timeMs)));
        engine.send('INFO TIMEOUT_MATCH 2147483647');
        engine.send('INFO TIME_LEFT 2147483647');
        engine.send('INFO MAX_DEPTH ' + (maxDepth > 0 ? maxDepth : 64));
        engine.send('INFO MAX_NODE ' + (maxNode > 0 ? maxNode : 0));
        engine.send(buildYxBoardCommand(state));
        engine.send('YXNBEST ' + Math.max(1, multiPv));
      });
    })();

    const wrapper = { promise: jobPromise, cancel: () => { if (cancelFn) cancelFn(); } };
    activeJob = wrapper;
    return jobPromise.finally(() => {
      if (activeJob === wrapper) activeJob = null;
    });
  }

  // =========================================================================
  // 4. SYNCHRONOUS FALLBACK (NEVER BLOCKS OR ERRORS IF WASM IS UNAVAILABLE)
  // =========================================================================
  function scorePointSync(board, r, c, color, rule) {
    const idx = r * SIZE + c;
    board[idx] = color;
    const exactOnly = rule === RULES.RENJU && color === BLACK;
    let five = false, live4 = 0, dead4 = 0, live3 = 0, dead3 = 0, live2 = 0;

    for (let d = 0; d < 4; d++) {
      const [dr, dc] = DIRS[d];
      let neg = 0, nr = r - dr, nc = c - dc;
      while (inBounds(nr, nc) && board[nr * SIZE + nc] === color) { neg++; nr -= dr; nc -= dc; }
      const openNeg = inBounds(nr, nc) && board[nr * SIZE + nc] === EMPTY;
      let pos = 0, pr = r + dr, pc = c + dc;
      while (inBounds(pr, pc) && board[pr * SIZE + pc] === color) { pos++; pr += dr; pc += dc; }
      const openPos = inBounds(pr, pc) && board[pr * SIZE + pc] === EMPTY;
      const len = 1 + neg + pos;
      if (exactOnly ? len === 5 : len >= 5) { five = true; break; }
      if (exactOnly && len >= 6) continue;
      const open = (openNeg ? 1 : 0) + (openPos ? 1 : 0);
      if (len === 4 && open === 2) live4++;
      else if (len === 4 && open === 1) dead4++;
      else if (len === 3 && open === 2) live3++;
      else if (len === 3 && open === 1) dead3++;
      else if (len === 2 && open === 2) live2++;
    }
    board[idx] = EMPTY;

    if (five) return { score: 2500000, five: true, live4: 0 };
    let score = 0;
    if (live4 >= 1) score += 500000;
    if (dead4 >= 2) score += 450000;
    if (dead4 >= 1 && live3 >= 1) score += 380000;
    if (live3 >= 2) score += 200000;
    score += dead4 * 15000 + live3 * 19000 + dead3 * 850 + live2 * 1300;
    return { score, five: false, live4 };
  }

  function isBoardEmpty(board) {
    if (!board) return true;
    for (let i = 0; i < CELLS; i++) {
      if (board[i] !== EMPTY) return false;
    }
    return true;
  }

  function rankMovesSync(state, topN = 3) {
    if (!state || state.status !== 'playing') return [];
    if (isBoardEmpty(state.board)) {
      return [{ r: 7, c: 7, score: 50, winPct: 52, forcedWin: false }];
    }
    const board = new Uint8Array(state.board);
    const side = state.turn;
    const opp = oppOf(side);
    const rule = state.rule;
    const seen = new Uint8Array(CELLS);

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (board[r * SIZE + c] !== EMPTY) {
          for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              const nr = r + dr, nc = c + dc;
              if (inBounds(nr, nc) && board[nr * SIZE + nc] === EMPTY) {
                seen[nr * SIZE + nc] = 1;
              }
            }
          }
        }
      }
    }

    const list = [];
    for (let i = 0; i < CELLS; i++) {
      if (!seen[i]) continue;
      const r = (i / SIZE) | 0, c = i % SIZE;
      if (!E.isLegalMove(state, r, c)) continue;
      const own = scorePointSync(board, r, c, side, rule);
      const oppRes = scorePointSync(board, r, c, opp, rule);
      const center = (14 - Math.abs(r - 7) - Math.abs(c - 7)) * 5;
      const sc = own.five ? 3000000 : (oppRes.five ? 2000000 + own.score : Math.round(own.score * 1.15 + oppRes.score + center));
      const winPct = own.five || own.live4 >= 1 ? 99 : Math.max(1, Math.min(99, Math.round(100 / (1 + Math.exp(-(own.score - oppRes.score) / 24000)))));
      list.push({ r, c, score: sc, winPct, forcedWin: own.five || own.live4 >= 1 });
    }
    if (list.length === 0) {
      const legal = E.listLegalMoves(state);
      return legal.slice(0, topN).map(([r, c]) => ({ r, c, score: 0, winPct: 50, forcedWin: false }));
    }
    list.sort((a, b) => b.score - a.score);
    return list.slice(0, topN);
  }

  function chooseMove(state, level = 4, opts = {}) {
    if (LiteAI && typeof LiteAI.chooseMove === 'function') {
      return LiteAI.chooseMove(state, level, opts);
    }
    const ranked = rankMovesSync(state, 1);
    return ranked.length > 0 ? ranked[0] : null;
  }

  function evaluateMoves(state, level = 6, opts = {}) {
    if (LiteAI && typeof LiteAI.evaluateMoves === 'function') {
      return LiteAI.evaluateMoves(state, level, opts);
    }
    const oppLevel = opts && opts.opponentLevel != null
      ? Math.max(1, Math.min(6, Math.round(Number(opts.opponentLevel) || 6)))
      : 6;
    return rankMovesSync(state, 3).map(m => ({
      ...m,
      winPct: adjustWinPctForOpponent(m.winPct, m.forcedWin, !m.forcedWin && m.winPct <= 5, oppLevel)
    }));
  }

  // =========================================================================
  // 5. PUBLIC ASYNC RAPFI NNUE API
  // =========================================================================
  function formatPvList(state, searchRes, limit, opponentLevel = 6) {
    const out = [];
    const seen = new Set();

    const pushEntry = (r, c, evalStr, winrate, depth) => {
      if (!E.isLegalMove(state, r, c)) return;
      const key = r * SIZE + c;
      if (seen.has(key)) return;
      seen.add(key);
      const { score, mate } = parseEvalStr(evalStr);
      const baseWinPct = evalToWinPct(score, winrate, mate);
      const forcedWin = mate !== null && mate > 0;
      const isForcedLoss = !forcedWin && ((mate !== null && mate < 0) || score <= -1000 || baseWinPct <= 5);
      const winPct = adjustWinPctForOpponent(baseWinPct, forcedWin, isForcedLoss, opponentLevel);
      out.push({
        r,
        c,
        score,
        winPct,
        forcedWin,
        evalStr: evalStr || String(score),
        depth: depth || 1
      });
    };

    if (searchRes && Array.isArray(searchRes.pvs)) {
      const sorted = [...searchRes.pvs].sort((a, b) => {
        const ea = parseEvalStr(a.evalStr).score;
        const eb = parseEvalStr(b.evalStr).score;
        return eb - ea;
      });
      for (const pv of sorted) {
        if (pv.bestMove) {
          pushEntry(pv.bestMove.r, pv.bestMove.c, pv.evalStr, pv.winrate, pv.depth);
        }
      }
    }

    if (searchRes && searchRes.bestMove) {
      const bm = searchRes.bestMove;
      const key = bm.r * SIZE + bm.c;
      if (!seen.has(key)) {
        pushEntry(bm.r, bm.c, '0', 0.5, searchRes.depth || 1);
      } else {
        // Ensure Rapfi's chosen best move is ordered first if scores tie
        const idx = out.findIndex(m => m.r === bm.r && m.c === bm.c);
        if (idx > 0 && out[idx].score >= out[0].score) {
          const [item] = out.splice(idx, 1);
          out.unshift(item);
        }
      }
    }

    return out.slice(0, limit);
  }

  async function chooseMoveAsync(state, level = 4, opts = {}) {
    if (!state || state.status !== 'playing') return null;
    if (isBoardEmpty(state.board)) {
      return { r: 7, c: 7, score: 50, winPct: 52, forcedWin: false, depth: 1 };
    }

    const lv = Math.max(1, Math.min(6, Number(level) || 4));

    // Levels 1-5: immediately delegate to calibrated GomokuLiteAI (zero WASM cold-start)
    if (lv <= 5 && LiteAI && typeof LiteAI.chooseMove === 'function') {
      if (opts.signal && opts.signal.aborted) return null;
      return LiteAI.chooseMove(state, lv, opts);
    }

    // Level 6 (Grandmaster): full-strength Rapfi Mix9svq NNUE WASM
    const cfg = LEVELS[lv] || LEVELS[6];
    try {
      const res = await runRapfiSearch({
        state,
        multiPv: cfg.multiPv,
        maxDepth: opts.maxDepth || cfg.maxDepth,
        maxNode: opts.maxNode ?? cfg.maxNode,
        timeMs: opts.timeMs || cfg.timeMs,
        signal: opts.signal || null
      });
      if (opts.signal && opts.signal.aborted) return null;
      if (!res) return null;

      const list = formatPvList(state, res, Math.max(cfg.pickPool, 1));
      if (list.length === 0) return chooseMove(state, 6, opts);

      if (cfg.pickPool > 1 && list.length > 1) {
        // For beginner/casual levels, avoid picking a forced-loss blunder if a winning move exists
        if (list[0].forcedWin) return list[0];
        const pool = list.slice(0, Math.min(cfg.pickPool, list.length));
        return pool[Math.floor(Math.random() * pool.length)];
      }
      return list[0];
    } catch {
      if (opts.signal && opts.signal.aborted) return null;
      return chooseMove(state, 6, opts);
    }
  }

  async function evaluateMovesAsync(state, level = 6, opts = {}) {
    if (!state || state.status !== 'playing') return [];
    const oppLevel = opts && opts.opponentLevel != null
      ? Math.max(1, Math.min(6, Math.round(Number(opts.opponentLevel) || 6)))
      : 6;
    if (isBoardEmpty(state.board)) {
      return [{
        r: 7,
        c: 7,
        score: 50,
        winPct: adjustWinPctForOpponent(52, false, false, oppLevel),
        forcedWin: false,
        depth: 1
      }];
    }

    const profile = EVAL_PROFILES[opts.profile] || EVAL_PROFILES.deep;
    const limit = opts.limit || 3;
    try {
      const res = await runRapfiSearch({
        state,
        multiPv: limit,
        maxDepth: opts.maxDepth || profile.maxDepth,
        maxNode: opts.maxNode ?? profile.maxNode,
        timeMs: opts.timeMs || profile.timeMs,
        signal: opts.signal || null
      });
      if (opts.signal && opts.signal.aborted) return null;
      if (!res) return [];

      const list = formatPvList(state, res, limit, oppLevel);
      if (list.length === 0) return evaluateMoves(state, level, opts);
      return list;
    } catch {
      if (opts.signal && opts.signal.aborted) return null;
      return evaluateMoves(state, level, opts);
    }
  }

  function getEngineInfo() {
    return { ...engineInfo, weights: [...engineInfo.weights] };
  }

  async function shutdown() {
    if (activeJob && activeJob.cancel) activeJob.cancel();
    resetBackend();
  }

  return {
    LEVELS,
    EVAL_PROFILES,
    OPPONENT_ELO_OFFSET,
    chooseMove,
    evaluateMoves,
    chooseMoveAsync,
    evaluateMovesAsync,
    getEngineInfo,
    shutdown
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = GomokuAI;
}
