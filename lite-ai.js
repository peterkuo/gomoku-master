'use strict';

// Superhuman Pure-JS Gomoku / Renju AI Engine
// Features:
// - Dedicated VCF Solver (Victory by Continuous Fours, up to 20 plies) for both attack & defense
// - Fixed-size Typed-Array Zobrist Transposition Table (65,536 entries, zero GC)
// - Principal Variation Search (PVS) with iterative deepening & tactical move ordering
// - Full Renju forbidden-move compliance (Overline, 4-4, 3-3, Exact-5 override)
const GomokuLiteAI = (() => {
  const E = typeof GomokuEngine !== 'undefined' ? GomokuEngine : require('./engine.js');
  const { SIZE, CELLS, EMPTY, BLACK, WHITE, RULES, DIRS, inBounds, oppOf } = E;

  const WIN_SCORE = 10000000;
  const VCF_WIN_BASE = 9000000;

  const LEVEL_CONFIG = {
    1: { depth: 1, maxCandidates: 8,  timeMs: 40,  noise: 700000, tactical: false, vcfPly: 0,  defVcfPly: 0 },
    2: { depth: 1, maxCandidates: 10, timeMs: 60,  noise: 0,      tactical: true,  vcfPly: 0,  defVcfPly: 0 },
    3: { depth: 2, maxCandidates: 8,  timeMs: 120, noise: 15500,  tactical: true,  vcfPly: 0,  defVcfPly: 0 },
    4: { depth: 2, maxCandidates: 10, timeMs: 180, noise: 0,      tactical: true,  vcfPly: 6,  defVcfPly: 0 },
    5: { depth: 3, maxCandidates: 10, timeMs: 280, noise: 0,      tactical: true,  vcfPly: 12, defVcfPly: 6 },
    6: { depth: 4, maxCandidates: 14, timeMs: 880, noise: 0,      tactical: true,  vcfPly: 20, defVcfPly: 16 }
  };

  function getConfig(level) {
    const lv = Math.max(1, Math.min(6, Number(level) || 3));
    return LEVEL_CONFIG[lv];
  }

  // =========================================================================
  // 1. ZOBRIST HASHING & FIXED-SIZE TRANSPOSITION TABLES (ZERO GC)
  // =========================================================================
  const zobLo = [null, new Uint32Array(CELLS), new Uint32Array(CELLS)];
  const zobHi = [null, new Uint32Array(CELLS), new Uint32Array(CELLS)];
  let zobSideLo = 0, zobSideHi = 0;
  let zobRuleLo = 0, zobRuleHi = 0;

  (() => {
    let seed = 0x9E3779B9;
    const next32 = () => {
      seed = (seed + 0x6D2B79F5) >>> 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return (t ^ (t >>> 14)) >>> 0;
    };
    for (let c = 1; c <= 2; c++) {
      for (let i = 0; i < CELLS; i++) {
        zobLo[c][i] = next32();
        zobHi[c][i] = next32();
      }
    }
    zobSideLo = next32();
    zobSideHi = next32();
    zobRuleLo = next32();
    zobRuleHi = next32();
  })();

  function computeHash(board, side, rule) {
    let lo = 0, hi = 0;
    for (let i = 0; i < CELLS; i++) {
      const cell = board[i];
      if (cell !== EMPTY) {
        lo = (lo ^ zobLo[cell][i]) >>> 0;
        hi = (hi ^ zobHi[cell][i]) >>> 0;
      }
    }
    if (side === WHITE) {
      lo = (lo ^ zobSideLo) >>> 0;
      hi = (hi ^ zobSideHi) >>> 0;
    }
    if (rule === RULES.RENJU) {
      lo = (lo ^ zobRuleLo) >>> 0;
      hi = (hi ^ zobRuleHi) >>> 0;
    }
    return { lo, hi };
  }

  // Main PVS Transposition Table (65,536 entries)
  const TT_SIZE = 65536;
  const TT_MASK = TT_SIZE - 1;
  const TT_EXACT = 1;
  const TT_LOWER = 2;
  const TT_UPPER = 3;

  const ttKeyLo = new Uint32Array(TT_SIZE);
  const ttKeyHi = new Uint32Array(TT_SIZE);
  const ttScore = new Int32Array(TT_SIZE);
  const ttDepth = new Int8Array(TT_SIZE);
  const ttFlag = new Uint8Array(TT_SIZE);
  const ttMove = new Int16Array(TT_SIZE);
  const ttGen = new Uint8Array(TT_SIZE);
  let currentGen = 1;

  // Dedicated VCF Transposition Table (32,768 entries)
  const VCF_TT_SIZE = 32768;
  const VCF_TT_MASK = VCF_TT_SIZE - 1;
  const vcfKeyLo = new Uint32Array(VCF_TT_SIZE);
  const vcfKeyHi = new Uint32Array(VCF_TT_SIZE);
  const vcfGen = new Uint8Array(VCF_TT_SIZE);
  const vcfVal = new Int16Array(VCF_TT_SIZE); // >=0: winning move idx; -1: no VCF at this depth
  const vcfDep = new Uint8Array(VCF_TT_SIZE);
  let currentVcfGen = 1;

  function bumpGen() {
    currentGen = (currentGen + 1) & 255;
    if (currentGen === 0) {
      ttGen.fill(0);
      currentGen = 1;
    }
  }

  function bumpVcfGen() {
    currentVcfGen = (currentVcfGen + 1) & 255;
    if (currentVcfGen === 0) {
      vcfGen.fill(0);
      currentVcfGen = 1;
    }
  }

  // =========================================================================
  // 2. AXIS PATTERN ANALYSIS & TACTICAL SCORING
  // =========================================================================
  function analyzeAxis(board, r, c, dr, dc, color, rule) {
    let neg = 0;
    let nr = r - dr, nc = c - dc;
    while (inBounds(nr, nc) && board[nr * SIZE + nc] === color) {
      neg++;
      nr -= dr;
      nc -= dc;
    }
    const openNeg = inBounds(nr, nc) && board[nr * SIZE + nc] === EMPTY;

    let pos = 0;
    let pr = r + dr, pc = c + dc;
    while (inBounds(pr, pc) && board[pr * SIZE + pc] === color) {
      pos++;
      pr += dr;
      pc += dc;
    }
    const openPos = inBounds(pr, pc) && board[pr * SIZE + pc] === EMPTY;

    const len = 1 + neg + pos;
    const exactOnly = rule === RULES.RENJU && color === BLACK;
    if (exactOnly ? len === 5 : len >= 5) {
      return { five: true, live4: false, dead4: false, live3: false, dead3: false, live2: false, dead2: false };
    }
    if (exactOnly && len >= 6) {
      return { five: false, live4: false, dead4: false, live3: false, dead3: false, live2: false, dead2: false };
    }

    const openEnds = (openNeg ? 1 : 0) + (openPos ? 1 : 0);

    let negGapStones = 0;
    let negAfterOpen = false;
    if (openNeg) {
      let gr = nr - dr, gc = nc - dc;
      while (inBounds(gr, gc) && board[gr * SIZE + gc] === color) {
        negGapStones++;
        gr -= dr;
        gc -= dc;
      }
      negAfterOpen = inBounds(gr, gc) && board[gr * SIZE + gc] === EMPTY;
    }

    let posGapStones = 0;
    let posAfterOpen = false;
    if (openPos) {
      let gr = pr + dr, gc = pc + dc;
      while (inBounds(gr, gc) && board[gr * SIZE + gc] === color) {
        posGapStones++;
        gr += dr;
        gc += dc;
      }
      posAfterOpen = inBounds(gr, gc) && board[gr * SIZE + gc] === EMPTY;
    }

    const live4 = len === 4 && openEnds === 2;
    const dead4 =
      (len === 4 && openEnds === 1) ||
      (openNeg && negGapStones > 0 && (exactOnly ? len + negGapStones === 4 : len + negGapStones >= 4)) ||
      (openPos && posGapStones > 0 && (exactOnly ? len + posGapStones === 4 : len + posGapStones >= 4));

    const live3 =
      (len === 3 && openEnds === 2) ||
      (!dead4 && openNeg && openPos && (
        (negGapStones === 3 - len && negAfterOpen) ||
        (posGapStones === 3 - len && posAfterOpen)
      ));

    const dead3 = !live3 && !dead4 && !live4 && (
      (len === 3 && openEnds === 1) ||
      (openNeg && negGapStones > 0 && len + negGapStones === 3 && (openPos || negAfterOpen)) ||
      (openPos && posGapStones > 0 && len + posGapStones === 3 && (openNeg || posAfterOpen))
    );

    const live2 = !live3 && !dead3 && !dead4 && !live4 && (
      (len === 2 && openEnds === 2) ||
      (len === 1 && openEnds === 2 && ((negGapStones === 1 && negAfterOpen) || (posGapStones === 1 && posAfterOpen)))
    );

    const dead2 = !live2 && !live3 && !dead3 && !dead4 && !live4 && len === 2 && openEnds === 1;

    return { five: false, live4, dead4, live3, dead3, live2, dead2 };
  }

  function scorePointForColor(board, r, c, color, rule) {
    const idx = r * SIZE + c;
    board[idx] = color;
    let five = false;
    let live4 = 0, dead4 = 0, live3 = 0, dead3 = 0, live2 = 0, dead2 = 0;

    for (let d = 0; d < 4; d++) {
      const [dr, dc] = DIRS[d];
      const info = analyzeAxis(board, r, c, dr, dc, color, rule);
      if (info.five) { five = true; break; }
      if (info.live4) live4++;
      else if (info.dead4) dead4++;
      else if (info.live3) live3++;
      else if (info.dead3) dead3++;
      else if (info.live2) live2++;
      else if (info.dead2) dead2++;
    }
    board[idx] = EMPTY;

    if (five) return { score: 2500000, five: true, live4: 0, dead4: 0, live3: 0 };

    let score = 0;
    if (live4 >= 1) score += 500000;
    if (dead4 >= 2) score += 450000;
    if (dead4 >= 1 && live3 >= 1) score += 380000;
    if (live3 >= 2) score += 200000;
    score += dead4 * 15000 + live3 * 19000 + dead3 * 850 + live2 * 1300 + dead2 * 200;
    return { score, five: false, live4, dead4, live3 };
  }

  // =========================================================================
  // 3. VCF SOLVER (VICTORY BY CONTINUOUS FOURS, UP TO 20+ PLIES)
  // =========================================================================

  // Check if placing `color` at empty (r, c) wins immediately on `board`.
  function isImmediateWin(board, r, c, color, rule) {
    const idx = r * SIZE + c;
    if (board[idx] !== EMPTY) return false;
    board[idx] = color;
    const exactOnly = rule === RULES.RENJU && color === BLACK;
    let won = false;
    for (let d = 0; d < 4; d++) {
      const [dr, dc] = DIRS[d];
      let cnt = 1;
      let nr = r - dr, nc = c - dc;
      while (inBounds(nr, nc) && board[nr * SIZE + nc] === color) { cnt++; nr -= dr; nc -= dc; }
      let pr = r + dr, pc = c + dc;
      while (inBounds(pr, pc) && board[pr * SIZE + pc] === color) { cnt++; pr += dr; pc += dc; }
      if (exactOnly ? cnt === 5 : cnt >= 5) { won = true; break; }
    }
    board[idx] = EMPTY;
    return won;
  }

  // Find all empty squares where `color` can win in 1 move (at most 2 needed).
  function findImmediateWins(board, color, rule) {
    const wins = [];
    const seen = new Uint8Array(CELLS);
    const checkRenju = rule === RULES.RENJU && color === BLACK;
    for (let i = 0; i < CELLS; i++) {
      if (board[i] !== color) continue;
      const r = (i / SIZE) | 0, c = i % SIZE;
      for (let d = 0; d < 4; d++) {
        const [dr, dc] = DIRS[d];
        for (let k = -4; k <= 4; k++) {
          if (k === 0) continue;
          const nr = r + k * dr, nc = c + k * dc;
          if (!inBounds(nr, nc)) continue;
          const ni = nr * SIZE + nc;
          if (board[ni] !== EMPTY || seen[ni]) continue;
          seen[ni] = 1;
          if (isImmediateWin(board, nr, nc, color, rule)) {
            if (!checkRenju || E.getForbiddenReasonOnBoard(board, nr, nc, 0) === null) {
              wins.push(ni);
              if (wins.length >= 2) return wins;
            }
          }
        }
      }
    }
    return wins;
  }

  // Assuming `board[idx]` has just been set to `color`, find all empty cells within ±4 on the 4 axes
  // through (r, c) where `color` would immediately complete a winning 5-in-a-row.
  function findFourThreatsFromMove(board, r, c, color, rule) {
    const blocks = [];
    const exactOnly = rule === RULES.RENJU && color === BLACK;
    for (let d = 0; d < 4; d++) {
      const [dr, dc] = DIRS[d];
      for (let k = -4; k <= 4; k++) {
        if (k === 0) continue;
        const er = r + k * dr, ec = c + k * dc;
        if (!inBounds(er, ec)) continue;
        const ei = er * SIZE + ec;
        if (board[ei] !== EMPTY) continue;
        board[ei] = color;
        let cnt = 1;
        let nr = er - dr, nc = ec - dc;
        while (inBounds(nr, nc) && board[nr * SIZE + nc] === color) { cnt++; nr -= dr; nc -= dc; }
        let pr = er + dr, pc = ec + dc;
        while (inBounds(pr, pc) && board[pr * SIZE + pc] === color) { cnt++; pr += dr; pc += dc; }
        board[ei] = EMPTY;
        if (exactOnly ? cnt === 5 : cnt >= 5) {
          // Verify (r, c) is part of this 5-run
          const step = dr !== 0 ? (r - er) / dr : (c - ec) / dc;
          const neg = dr !== 0 ? (er - nr) / dr - 1 : (ec - nc) / dc - 1;
          const pos = dr !== 0 ? (pr - er) / dr - 1 : (pc - ec) / dc - 1;
          if (step >= -neg && step <= pos) {
            if (!blocks.includes(ei)) {
              blocks.push(ei);
              if (blocks.length >= 2) return blocks;
            }
          }
        }
      }
    }
    return blocks;
  }

  // Generate all legal four-creating moves for `attacker`:
  // Each entry: { idx, blockIdx, isLive4 } (blockIdx === -1 if live4 / double-four).
  function generateFourMoves(board, attacker, rule, restrictIdx) {
    const moves = [];
    const seen = new Uint8Array(CELLS);
    const checkRenju = rule === RULES.RENJU && attacker === BLACK;

    if (restrictIdx >= 0) {
      // Attacker must play restrictIdx (blocking opponent's counter-five)
      const r = (restrictIdx / SIZE) | 0, c = restrictIdx % SIZE;
      if (board[restrictIdx] !== EMPTY) return moves;
      if (checkRenju && E.getForbiddenReasonOnBoard(board, r, c, 0) !== null) return moves;
      board[restrictIdx] = attacker;
      const blocks = findFourThreatsFromMove(board, r, c, attacker, rule);
      board[restrictIdx] = EMPTY;
      if (blocks.length >= 2) {
        moves.push({ idx: restrictIdx, blockIdx: -1, isLive4: true });
      } else if (blocks.length === 1) {
        moves.push({ idx: restrictIdx, blockIdx: blocks[0], isLive4: false });
      }
      return moves;
    }

    // Scan empty cells within distance 2 of attacker's stones
    for (let i = 0; i < CELLS; i++) {
      if (board[i] !== attacker) continue;
      const r = (i / SIZE) | 0, c = i % SIZE;
      const rMin = Math.max(0, r - 2), rMax = Math.min(SIZE - 1, r + 2);
      const cMin = Math.max(0, c - 2), cMax = Math.min(SIZE - 1, c + 2);
      for (let nr = rMin; nr <= rMax; nr++) {
        for (let nc = cMin; nc <= cMax; nc++) {
          const ni = nr * SIZE + nc;
          if (board[ni] !== EMPTY || seen[ni]) continue;
          seen[ni] = 1;
          // Quick check: must have at least 2 attacker stones along some axis within ±4
          board[ni] = attacker;
          const blocks = findFourThreatsFromMove(board, nr, nc, attacker, rule);
          board[ni] = EMPTY;
          if (blocks.length === 0) continue;
          if (checkRenju && E.getForbiddenReasonOnBoard(board, nr, nc, 0) !== null) continue;
          if (blocks.length >= 2) {
            moves.push({ idx: ni, blockIdx: -1, isLive4: true });
          } else {
            moves.push({ idx: ni, blockIdx: blocks[0], isLive4: false });
          }
        }
      }
    }
    // Live-4 / Double-4 first!
    if (moves.length > 1) {
      moves.sort((a, b) => (b.isLive4 ? 1 : 0) - (a.isLive4 ? 1 : 0));
    }
    return moves;
  }

  // Recursive VCF DFS. Returns winning move idx (0..224) if attacker has a forced VCF win, or -1.
  function vcfDfs(board, attacker, rule, depth, hashLo, hashHi, deadline, ctx) {
    ctx.nodes++;
    if (ctx.nodes > ctx.maxNodes || ((ctx.nodes & 63) === 0 && Date.now() >= deadline)) {
      ctx.aborted = true;
      return -1;
    }

    // 1. Check attacker immediate win-in-1
    const myWins = findImmediateWins(board, attacker, rule);
    if (myWins.length > 0) return myWins[0];

    if (depth <= 1) return -1;

    // TT probe
    const slot = (hashLo ^ (hashHi >>> 3)) & VCF_TT_MASK;
    if (vcfGen[slot] === currentVcfGen && vcfKeyLo[slot] === hashLo && vcfKeyHi[slot] === hashHi) {
      if (vcfVal[slot] >= 0) return vcfVal[slot];
      if (vcfDep[slot] >= depth) return -1;
    }

    const defender = oppOf(attacker);
    // 2. Check if defender has an immediate win-in-1 (counter-four)
    const oppWins = findImmediateWins(board, defender, rule);
    if (oppWins.length >= 2) {
      // Defender already has an unstoppable double threat!
      vcfKeyLo[slot] = hashLo; vcfKeyHi[slot] = hashHi;
      vcfGen[slot] = currentVcfGen; vcfVal[slot] = -1; vcfDep[slot] = depth;
      return -1;
    }
    const restrictIdx = oppWins.length === 1 ? oppWins[0] : -1;

    const fourMoves = generateFourMoves(board, attacker, rule, restrictIdx);
    const checkDefRenju = rule === RULES.RENJU && defender === BLACK;

    for (let i = 0; i < fourMoves.length; i++) {
      const fm = fourMoves[i];
      if (fm.isLive4) {
        // Live-4 or Double-4 (and we already handled any defender win-in-1 via restrictIdx!)
        vcfKeyLo[slot] = hashLo; vcfKeyHi[slot] = hashHi;
        vcfGen[slot] = currentVcfGen; vcfVal[slot] = fm.idx; vcfDep[slot] = depth;
        return fm.idx;
      }

      const bIdx = fm.blockIdx;
      const br = (bIdx / SIZE) | 0, bc = bIdx % SIZE;

      // Apply attacker four-move
      board[fm.idx] = attacker;
      const h1Lo = (hashLo ^ zobLo[attacker][fm.idx]) >>> 0;
      const h1Hi = (hashHi ^ zobHi[attacker][fm.idx]) >>> 0;

      // If the ONLY blocking square is forbidden for defender (Black in Renju), attacker wins!
      if (checkDefRenju && E.getForbiddenReasonOnBoard(board, br, bc, 0) !== null) {
        board[fm.idx] = EMPTY;
        vcfKeyLo[slot] = hashLo; vcfKeyHi[slot] = hashHi;
        vcfGen[slot] = currentVcfGen; vcfVal[slot] = fm.idx; vcfDep[slot] = depth;
        return fm.idx;
      }

      // If defender's forced block wins the game for defender, this line fails!
      if (isImmediateWin(board, br, bc, defender, rule)) {
        board[fm.idx] = EMPTY;
        continue;
      }

      // Apply defender's forced block
      board[bIdx] = defender;
      const h2Lo = (h1Lo ^ zobLo[defender][bIdx]) >>> 0;
      const h2Hi = (h1Hi ^ zobHi[defender][bIdx]) >>> 0;

      const sub = vcfDfs(board, attacker, rule, depth - 2, h2Lo, h2Hi, deadline, ctx);

      board[bIdx] = EMPTY;
      board[fm.idx] = EMPTY;

      if (ctx.aborted) return -1;
      if (sub >= 0) {
        vcfKeyLo[slot] = hashLo; vcfKeyHi[slot] = hashHi;
        vcfGen[slot] = currentVcfGen; vcfVal[slot] = fm.idx; vcfDep[slot] = depth;
        return fm.idx;
      }
    }

    vcfKeyLo[slot] = hashLo; vcfKeyHi[slot] = hashHi;
    vcfGen[slot] = currentVcfGen; vcfVal[slot] = -1; vcfDep[slot] = depth;
    return -1;
  }

  // Internal VCF entry point with iterative deepening (finds shortest mate first, reports aborted flag).
  function findVCFInternal(board, attacker, rule, maxPly = 18, timeMs = 180) {
    if (maxPly < 2) return { found: null, aborted: false };
    bumpVcfGen();
    const { lo, hi } = computeHash(board, attacker, rule);
    const deadline = Date.now() + timeMs;
    for (let d = 3; d <= maxPly; d += 2) {
      const ctx = { nodes: 0, maxNodes: 18000, aborted: false };
      const idx = vcfDfs(board, attacker, rule, d, lo, hi, deadline, ctx);
      if (idx >= 0) {
        return { found: { r: (idx / SIZE) | 0, c: idx % SIZE, idx, ply: d }, aborted: false };
      }
      if (ctx.aborted || Date.now() >= deadline) {
        return { found: null, aborted: true };
      }
    }
    return { found: null, aborted: false };
  }

  function findVCF(board, attacker, rule, maxPly = 18, timeMs = 180) {
    return findVCFInternal(board, attacker, rule, maxPly, timeMs).found;
  }

  // =========================================================================
  // 4. CANDIDATE GENERATION & STATIC EVALUATION
  // =========================================================================
  function generateCandidates(board, side, rule, maxCount, ttBestIdx = -1) {
    const opp = oppOf(side);
    const seen = new Uint8Array(CELLS);
    let anyStone = false;

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (board[r * SIZE + c] !== EMPTY) {
          anyStone = true;
          const rMin = Math.max(0, r - 2), rMax = Math.min(SIZE - 1, r + 2);
          const cMin = Math.max(0, c - 2), cMax = Math.min(SIZE - 1, c + 2);
          for (let nr = rMin; nr <= rMax; nr++) {
            for (let nc = cMin; nc <= cMax; nc++) {
              const ni = nr * SIZE + nc;
              if (board[ni] === EMPTY) seen[ni] = 1;
            }
          }
        }
      }
    }

    if (!anyStone) {
      return [{
        r: 7, c: 7, idx: 7 * SIZE + 7, orderScore: 1000,
        own: { score: 0, five: false, live4: 0, dead4: 0, live3: 0 },
        opp: { score: 0, five: false, live4: 0, dead4: 0, live3: 0 }
      }];
    }

    const list = [];
    const checkRenjuSelf = rule === RULES.RENJU && side === BLACK;
    const checkRenjuOpp = rule === RULES.RENJU && opp === BLACK;

    for (let i = 0; i < CELLS; i++) {
      if (!seen[i]) continue;
      const r = (i / SIZE) | 0;
      const c = i % SIZE;
      if (checkRenjuSelf && E.getForbiddenReasonOnBoard(board, r, c, 0) !== null) continue;

      const own = scorePointForColor(board, r, c, side, rule);
      let oppThreat;
      if (checkRenjuOpp && E.getForbiddenReasonOnBoard(board, r, c, 0) !== null) {
        oppThreat = { score: 0, five: false, live4: 0, dead4: 0, live3: 0 };
      } else {
        oppThreat = scorePointForColor(board, r, c, opp, rule);
      }

      const centerBonus = (14 - Math.abs(r - 7) - Math.abs(c - 7)) * 5;
      const ttBonus = i === ttBestIdx ? 120000 : 0;
      const orderScore = own.score * 1.15 + oppThreat.score + centerBonus + ttBonus;
      list.push({ r, c, idx: i, orderScore, own, opp: oppThreat });
    }

    if (list.length === 0) {
      for (let i = 0; i < CELLS; i++) {
        if (board[i] !== EMPTY) continue;
        const r = (i / SIZE) | 0, c = i % SIZE;
        if (checkRenjuSelf && E.getForbiddenReasonOnBoard(board, r, c, 0) !== null) continue;
        list.push({
          r, c, idx: i, orderScore: 0,
          own: { score: 0, five: false, live4: 0, dead4: 0, live3: 0 },
          opp: { score: 0, five: false, live4: 0, dead4: 0, live3: 0 }
        });
        if (list.length >= maxCount) break;
      }
    }

    list.sort((a, b) => b.orderScore - a.orderScore);
    if (maxCount && list.length > maxCount) list.length = maxCount;
    return list;
  }

  function evaluateBoard(board, perspective, sideToMove, rule) {
    let blackScore = 0;
    let whiteScore = 0;
    let blackLive3 = 0, blackDead4 = 0;
    let whiteLive3 = 0, whiteDead4 = 0;

    for (let d = 0; d < 4; d++) {
      const [dr, dc] = DIRS[d];
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const color = board[r * SIZE + c];
          if (color === EMPTY) continue;
          const pr = r - dr, pc = c - dc;
          if (inBounds(pr, pc) && board[pr * SIZE + pc] === color) continue;

          let len = 1;
          let er = r + dr, ec = c + dc;
          while (inBounds(er, ec) && board[er * SIZE + ec] === color) {
            len++;
            er += dr;
            ec += dc;
          }

          const openStart = inBounds(pr, pc) && board[pr * SIZE + pc] === EMPTY;
          const openEnd = inBounds(er, ec) && board[er * SIZE + ec] === EMPTY;
          const open = (openStart ? 1 : 0) + (openEnd ? 1 : 0);

          const exactOnly = rule === RULES.RENJU && color === BLACK;
          let pts = 0;
          if (exactOnly ? len === 5 : len >= 5) {
            pts = WIN_SCORE;
          } else if (len === 4) {
            if (open === 2) pts = 220000;
            else if (open === 1) {
              pts = 20000;
              if (color === BLACK) blackDead4++; else whiteDead4++;
            }
          } else if (len === 3) {
            if (open === 2) {
              pts = 16000;
              if (color === BLACK) blackLive3++; else whiteLive3++;
            } else if (open === 1) pts = 1200;
          } else if (len === 2) {
            if (open === 2) pts = 1050;
            else if (open === 1) pts = 150;
          } else if (len === 1 && open === 2) {
            pts = 20;
          }

          if (openEnd && len < 4) {
            let gapLen = 0;
            let gr = er + dr, gc = ec + dc;
            while (inBounds(gr, gc) && board[gr * SIZE + gc] === color) {
              gapLen++;
              gr += dr;
              gc += dc;
            }
            if (gapLen > 0) {
              const sum = len + gapLen;
              const openAfter = inBounds(gr, gc) && board[gr * SIZE + gc] === EMPTY;
              if (sum >= 4 && (!exactOnly || sum === 4)) {
                pts += 17000;
                if (color === BLACK) blackDead4++; else whiteDead4++;
              } else if (sum === 3 && openStart && openAfter) {
                pts += 11000;
                if (color === BLACK) blackLive3++; else whiteLive3++;
              } else if (sum === 3 && (openStart || openAfter)) {
                pts += 750;
              } else if (sum === 2 && openStart && openAfter) {
                pts += 500;
              }
            }
          }

          if (color === BLACK) blackScore += pts;
          else whiteScore += pts;
        }
      }
    }

    // Combination threat bonuses (Double-4, 4-3 fork, Double-3)
    if (blackDead4 >= 2) blackScore += 180000;
    if (blackDead4 >= 1 && blackLive3 >= 1) blackScore += 140000;
    if (blackLive3 >= 2) blackScore += 80000;
    if (whiteDead4 >= 2) whiteScore += 180000;
    if (whiteDead4 >= 1 && whiteLive3 >= 1) whiteScore += 140000;
    if (whiteLive3 >= 2) whiteScore += 80000;

    if (sideToMove === BLACK) blackScore = Math.round(blackScore * 1.18);
    else whiteScore = Math.round(whiteScore * 1.18);

    return perspective === BLACK ? (blackScore - whiteScore) : (whiteScore - blackScore);
  }

  // =========================================================================
  // 5. PRINCIPAL VARIATION SEARCH (PVS) WITH ZOBRIST TT
  // =========================================================================
  function pvs(board, depth, ply, alpha, beta, side, rule, hashLo, hashHi, maxCandidates, deadline, stateRef) {
    stateRef.nodes++;
    if ((stateRef.nodes & 63) === 0 && Date.now() >= deadline) {
      stateRef.aborted = true;
      return 0;
    }

    const origAlpha = alpha;
    const slot = (hashLo ^ (hashHi >>> 3)) & TT_MASK;
    let ttBestIdx = -1;

    if (ttGen[slot] === currentGen && ttKeyLo[slot] === hashLo && ttKeyHi[slot] === hashHi) {
      ttBestIdx = ttMove[slot];
      if (ttDepth[slot] >= depth) {
        const s = ttScore[slot];
        const f = ttFlag[slot];
        if (f === TT_EXACT) return s;
        if (f === TT_LOWER && s > alpha) alpha = s;
        else if (f === TT_UPPER && s < beta) beta = s;
        if (alpha >= beta) return s;
      }
    }

    const candidates = generateCandidates(board, side, rule, maxCandidates, ttBestIdx);
    if (candidates.length === 0) return 0;

    // Immediate win check
    if (candidates[0].own.five) {
      return WIN_SCORE - ply * 100;
    }

    if (depth <= 0) {
      return evaluateBoard(board, side, side, rule);
    }

    // Must-block check
    const oppWins = candidates.filter(c => c.opp.five);
    const searchList = oppWins.length > 0 ? oppWins : candidates;

    let bestScore = -Infinity;
    let bestMoveIdx = searchList[0].idx;
    const opp = oppOf(side);
    const nextMaxCand = Math.max(8, maxCandidates - 2);

    for (let i = 0; i < searchList.length; i++) {
      const m = searchList[i];
      const idx = m.idx;
      board[idx] = side;
      const nLo = (hashLo ^ zobLo[side][idx] ^ zobSideLo) >>> 0;
      const nHi = (hashHi ^ zobHi[side][idx] ^ zobSideHi) >>> 0;

      let score;
      if (m.own.five) {
        score = WIN_SCORE - ply * 100;
      } else if (i === 0) {
        score = -pvs(board, depth - 1, ply + 1, -beta, -alpha, opp, rule, nLo, nHi, nextMaxCand, deadline, stateRef);
      } else {
        // Null-window search
        score = -pvs(board, depth - 1, ply + 1, -alpha - 1, -alpha, opp, rule, nLo, nHi, nextMaxCand, deadline, stateRef);
        if (!stateRef.aborted && score > alpha && score < beta) {
          score = -pvs(board, depth - 1, ply + 1, -beta, -alpha, opp, rule, nLo, nHi, nextMaxCand, deadline, stateRef);
        }
      }

      board[idx] = EMPTY;
      if (stateRef.aborted) return 0;

      if (score > bestScore) {
        bestScore = score;
        bestMoveIdx = idx;
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }

    // Store in TT
    ttKeyLo[slot] = hashLo;
    ttKeyHi[slot] = hashHi;
    ttScore[slot] = bestScore;
    ttDepth[slot] = depth;
    ttMove[slot] = bestMoveIdx;
    ttGen[slot] = currentGen;
    ttFlag[slot] = bestScore <= origAlpha ? TT_UPPER : (bestScore >= beta ? TT_LOWER : TT_EXACT);

    return bestScore;
  }

  const OPPONENT_ELO_OFFSET = { 1: 480, 2: 320, 3: 195, 4: 105, 5: 45, 6: 0 };

  function scoreToWinPct(score) {
    if (score >= VCF_WIN_BASE * 0.5) return 99;
    if (score <= -VCF_WIN_BASE * 0.5) return 1;
    const pct = Math.round(100 / (1 + Math.exp(-score / 24000)));
    return Math.max(1, Math.min(99, pct));
  }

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

  // =========================================================================
  // 6. ROOT RANKING (VCF ATTACK + VCF DEFENSE + ITERATIVE PVS)
  // =========================================================================
  function rankMoves(state, level = 3, topN = 3, opts = {}) {
    if (!state || state.status !== 'playing') return [];
    const cfg = getConfig(level);
    const timeMs = opts.timeMs || cfg.timeMs;
    const totalDeadline = Date.now() + timeMs;
    const board = new Uint8Array(state.board);
    const side = state.turn;
    const rule = state.rule;
    const opp = oppOf(side);

    let boardEmpty = true;
    for (let i = 0; i < CELLS; i++) {
      if (board[i] !== EMPTY) { boardEmpty = false; break; }
    }
    if (boardEmpty) {
      return [{ r: 7, c: 7, score: 500, winPct: 52, forcedWin: false }];
    }

    const candidates = generateCandidates(board, side, rule, cfg.maxCandidates);
    if (candidates.length === 0) return [];

    // Immediate tactical checks for Levels 2-6
    if (cfg.tactical) {
      // 1. Immediate win-in-1
      const wins = candidates.filter(c => c.own.five);
      if (wins.length > 0) {
        return wins.slice(0, topN).map(m => ({ r: m.r, c: m.c, score: WIN_SCORE, winPct: 99, forcedWin: true }));
      }
      // 2. Must-block opponent's immediate win-in-1
      const blocks = candidates.filter(c => c.opp.five);
      if (blocks.length > 0) {
        return blocks.slice(0, topN).map(m => ({
          r: m.r,
          c: m.c,
          score: blocks.length === 1 ? Math.round(m.orderScore / 20) : -500000,
          winPct: blocks.length === 1 ? scoreToWinPct(m.own.score - 5000) : 5,
          forcedWin: false
        }));
      }
      // 3. Unstoppable Live-4 by us
      const myLive4 = candidates.filter(c => c.own.live4 >= 1);
      if (myLive4.length > 0) {
        return myLive4.slice(0, topN).map(m => ({ r: m.r, c: m.c, score: WIN_SCORE - 500, winPct: 99, forcedWin: true }));
      }
    }

    // 4. Attacking VCF Solver (Levels 3-6)
    if (cfg.vcfPly > 0) {
      const vcfBudget = Math.min(380, Math.round(timeMs * 0.32));
      const vcf = findVCF(board, side, rule, cfg.vcfPly, vcfBudget);
      if (vcf) {
        const out = [{
          r: vcf.r,
          c: vcf.c,
          score: VCF_WIN_BASE - vcf.ply * 100,
          winPct: 99,
          forcedWin: true,
          vcfPly: vcf.ply
        }];
        if (topN > 1) {
          for (const m of candidates) {
            if (out.length >= topN) break;
            if (m.r === vcf.r && m.c === vcf.c) continue;
            out.push({ r: m.r, c: m.c, score: Math.round(m.orderScore), winPct: scoreToWinPct(m.orderScore), forcedWin: false });
          }
        }
        return out;
      }
    }

    // Level 1: quick heuristic + mild noise (never illegal)
    if (cfg.depth === 1 && !cfg.tactical) {
      const scored = candidates.map(m => {
        const s = Math.round(m.orderScore + (Math.random() - 0.5) * cfg.noise);
        return { r: m.r, c: m.c, score: s, winPct: scoreToWinPct(s), forcedWin: false };
      });
      scored.sort((a, b) => b.score - a.score);
      return scored.slice(0, topN);
    }

    // 5. Defensive VCF Check (Levels 4-6): if opponent has a forced VCF, prioritize moves that refute it!
    let searchCandidates = candidates;
    if (cfg.defVcfPly > 0) {
      const defCheckBudget = Math.min(200, Math.round(timeMs * 0.16));
      const oppVcf = findVCF(board, opp, rule, cfg.defVcfPly, defCheckBudget);
      if (oppVcf) {
        const safeMoves = [];
        const testPly = Math.min(cfg.defVcfPly, oppVcf.ply + 2);
        const testList = candidates.slice(0, 14);
        if (!testList.some(m => m.idx === oppVcf.idx)) {
          const checkRenjuSelf = rule === RULES.RENJU && side === BLACK;
          if (!checkRenjuSelf || E.getForbiddenReasonOnBoard(board, oppVcf.r, oppVcf.c, 0) === null) {
            testList.unshift({
              r: oppVcf.r, c: oppVcf.c, idx: oppVcf.idx, orderScore: 500000,
              own: scorePointForColor(board, oppVcf.r, oppVcf.c, side, rule),
              opp: scorePointForColor(board, oppVcf.r, oppVcf.c, opp, rule)
            });
          }
        }
        const perMoveBudget = Math.max(30, Math.floor(Math.min(420, timeMs * 0.30) / testList.length));
        for (let i = 0; i < testList.length; i++) {
          const m = testList[i];
          board[m.idx] = side;
          const res = findVCFInternal(board, opp, rule, testPly, perMoveBudget);
          board[m.idx] = EMPTY;
          if (!res.found && !res.aborted) safeMoves.push(m);
        }
        if (safeMoves.length > 0) {
          searchCandidates = safeMoves;
        }
      }
    }

    // 6. Iterative Deepening PVS with Zobrist TT
    bumpGen();
    const { lo: rootLo, hi: rootHi } = computeHash(board, side, rule);
    const deadline = Math.max(Date.now() + 25, totalDeadline);

    let bestRanked = searchCandidates.map(m => ({
      r: m.r,
      c: m.c,
      idx: m.idx,
      score: Math.round(m.orderScore),
      winPct: scoreToWinPct(m.orderScore),
      forcedWin: false
    }));

    for (let d = 1; d <= cfg.depth; d++) {
      const stateRef = { nodes: 0, aborted: false };
      const iterResults = [];
      let alpha = -Infinity;
      const beta = Infinity;

      for (let i = 0; i < bestRanked.length; i++) {
        const m = bestRanked[i];
        board[m.idx] = side;
        const nLo = (rootLo ^ zobLo[side][m.idx] ^ zobSideLo) >>> 0;
        const nHi = (rootHi ^ zobHi[side][m.idx] ^ zobSideHi) >>> 0;
        const score = -pvs(board, d - 1, 1, -beta, -alpha, opp, rule, nLo, nHi, Math.max(8, cfg.maxCandidates - 2), deadline, stateRef);
        board[m.idx] = EMPTY;

        if (stateRef.aborted) break;
        iterResults.push({
          r: m.r,
          c: m.c,
          idx: m.idx,
          score,
          winPct: scoreToWinPct(score),
          forcedWin: score >= VCF_WIN_BASE * 0.5
        });
        if (score > alpha && i === 0) {
          // Keep wide window so top-3 evaluation retains accurate relative scores
          alpha = score - 60000;
        }
      }

      if (!stateRef.aborted && iterResults.length === bestRanked.length) {
        iterResults.sort((a, b) => b.score - a.score);
        bestRanked = iterResults;
        if (bestRanked[0].score >= VCF_WIN_BASE * 0.5) break;
      } else {
        break;
      }
      if (Date.now() >= deadline) break;
    }

    if (cfg.noise > 0 && bestRanked.length > 1) {
      const topScore = bestRanked[0].score;
      const close = bestRanked.filter(m => topScore - m.score <= cfg.noise);
      if (close.length > 1) {
        const pick = close[Math.floor(Math.random() * close.length)];
        const rest = bestRanked.filter(m => m !== pick);
        bestRanked = [pick, ...rest];
      }
    }

    return bestRanked.slice(0, topN).map(({ r, c, score, winPct, forcedWin, vcfPly }) => ({
      r, c, score, winPct, forcedWin: Boolean(forcedWin), ...(vcfPly ? { vcfPly } : {})
    }));
  }

  function chooseMove(state, level = 3, opts = {}) {
    const ranked = rankMoves(state, level, 1, opts);
    return ranked.length > 0 ? ranked[0] : null;
  }

  // Always runs the strongest engine (Level 6 + VCF) for consistent evaluation!
  function evaluateMoves(state, level = 6, opts = {}) {
    const ranked = rankMoves(state, 6, 3, opts);
    const oppLevel = opts && opts.opponentLevel != null
      ? Math.max(1, Math.min(6, Math.round(Number(opts.opponentLevel) || 6)))
      : 6;
    if (oppLevel >= 6) return ranked;
    return ranked.map(m => {
      const isForcedLoss = !m.forcedWin && (m.score <= -120000 || m.winPct <= 5);
      return {
        ...m,
        winPct: adjustWinPctForOpponent(m.winPct, m.forcedWin, isForcedLoss, oppLevel)
      };
    });
  }

  return {
    LEVEL_CONFIG,
    OPPONENT_ELO_OFFSET,
    chooseMove,
    evaluateMoves,
    findVCF,
    generateCandidates,
    evaluateBoard
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = GomokuLiteAI;
}
