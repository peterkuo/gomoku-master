'use strict';

// Pure JS 15x15 Gomoku / Renju game engine.
// Supports Free-style (5+ wins) and Renju Forbidden Moves (Black: overline 6+, 4-4, 3-3; exact 5 overrides).
const GomokuEngine = (() => {
  const SIZE = 15;
  const CELLS = SIZE * SIZE;
  const EMPTY = 0;
  const BLACK = 1;
  const WHITE = 2;
  const RULES = Object.freeze({ FREE: 'free', RENJU: 'renju' });
  const STAR_POINTS = Object.freeze([
    [3, 3], [3, 11], [7, 7], [11, 3], [11, 11]
  ]);
  const DIRS = Object.freeze([
    [0, 1],  // horizontal
    [1, 0],  // vertical
    [1, 1],  // diagonal down-right
    [1, -1]  // diagonal down-left
  ]);
  const COLS = 'ABCDEFGHIJKLMNO';

  const inBounds = (r, c) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;
  const idxOf = (r, c) => r * SIZE + c;
  const oppOf = color => (color === BLACK ? WHITE : BLACK);

  function coordLabel(r, c) {
    if (!inBounds(r, c)) return '';
    return COLS[c] + String(SIZE - r);
  }

  function parseCoord(str) {
    if (typeof str !== 'string') return null;
    const s = str.trim().toUpperCase();
    if (s.length < 2 || s.length > 3) return null;
    const c = COLS.indexOf(s[0]);
    const rowNum = Number(s.slice(1));
    if (c < 0 || !Number.isInteger(rowNum)) return null;
    const r = SIZE - rowNum;
    if (!inBounds(r, c)) return null;
    return { r, c };
  }

  function encodeBoard(board) {
    let out = '';
    let i = 0;
    while (i < CELLS) {
      const v = board[i];
      const ch = v === BLACK ? 'B' : (v === WHITE ? 'W' : '.');
      let j = i + 1;
      while (j < CELLS && board[j] === v) j++;
      const run = j - i;
      out += (run > 1 ? String(run) : '') + ch;
      i = j;
    }
    return out;
  }

  function decodeBoard(str) {
    if (typeof str !== 'string' || !str.trim()) return null;
    const s = str.trim();
    const board = new Uint8Array(CELLS);
    let idx = 0;
    const re = /(\d*)([.BWbw12])/g;
    let m;
    let consumed = 0;
    while ((m = re.exec(s)) !== null) {
      if (m.index !== consumed) return null;
      consumed = re.lastIndex;
      const count = m[1] ? Number(m[1]) : 1;
      if (!Number.isInteger(count) || count < 1 || idx + count > CELLS) return null;
      const ch = m[2].toUpperCase();
      const val = (ch === 'B' || ch === '1') ? BLACK : ((ch === 'W' || ch === '2') ? WHITE : EMPTY);
      for (let k = 0; k < count; k++) board[idx++] = val;
    }
    if (consumed !== s.length || idx !== CELLS) return null;
    return board;
  }

  function createState(rule = RULES.FREE) {
    const normalizedRule = rule === RULES.RENJU ? RULES.RENJU : RULES.FREE;
    return {
      rule: normalizedRule,
      board: new Uint8Array(CELLS),
      baseBoard: null,
      baseTurn: BLACK,
      turn: BLACK,
      history: [],
      redoStack: [],
      status: 'playing', // 'playing' | 'win' | 'draw'
      winner: EMPTY,
      winLine: null
    };
  }

  function loadCustomPosition(source, turn = BLACK, rule = RULES.FREE) {
    const normalizedRule = rule === RULES.RENJU ? RULES.RENJU : RULES.FREE;
    const normalizedTurn = turn === WHITE ? WHITE : BLACK;
    const board = new Uint8Array(CELLS);

    if (source instanceof Uint8Array || Array.isArray(source)) {
      if (source.length !== CELLS) return null;
      for (let i = 0; i < CELLS; i++) {
        const v = source[i];
        board[i] = v === BLACK ? BLACK : (v === WHITE ? WHITE : EMPTY);
      }
    } else if (typeof source === 'string') {
      const dec = decodeBoard(source);
      if (!dec) return null;
      board.set(dec);
    } else if (source && typeof source === 'object') {
      if (Array.isArray(source.black)) {
        for (const item of source.black) {
          const pt = typeof item === 'string' ? parseCoord(item) : (Array.isArray(item) ? { r: item[0], c: item[1] } : item);
          if (!pt || !inBounds(pt.r, pt.c)) return null;
          if (board[pt.r * SIZE + pt.c] !== EMPTY) return null;
          board[pt.r * SIZE + pt.c] = BLACK;
        }
      }
      if (Array.isArray(source.white)) {
        for (const item of source.white) {
          const pt = typeof item === 'string' ? parseCoord(item) : (Array.isArray(item) ? { r: item[0], c: item[1] } : item);
          if (!pt || !inBounds(pt.r, pt.c)) return null;
          if (board[pt.r * SIZE + pt.c] !== EMPTY) return null;
          board[pt.r * SIZE + pt.c] = WHITE;
        }
      }
    } else {
      return null;
    }

    const st = {
      rule: normalizedRule,
      board,
      baseBoard: new Uint8Array(board),
      baseTurn: normalizedTurn,
      turn: normalizedTurn,
      history: [],
      redoStack: [],
      status: 'playing',
      winner: EMPTY,
      winLine: null
    };

    // Detect existing win or full board
    let occupied = 0;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const v = board[r * SIZE + c];
        if (v === EMPTY) continue;
        occupied++;
        if (st.status === 'playing') {
          const wl = checkWinAt(board, r, c, v, normalizedRule);
          if (wl) {
            st.status = 'win';
            st.winner = v;
            st.winLine = wl;
          }
        }
      }
    }
    if (st.status === 'playing' && occupied >= CELLS) {
      st.status = 'draw';
    }
    return st;
  }

  function cloneState(state) {
    return {
      rule: state.rule,
      board: new Uint8Array(state.board),
      baseBoard: state.baseBoard ? new Uint8Array(state.baseBoard) : null,
      baseTurn: state.baseTurn || BLACK,
      turn: state.turn,
      history: state.history.map(m => ({ r: m.r, c: m.c, color: m.color })),
      redoStack: state.redoStack.map(m => ({ r: m.r, c: m.c, color: m.color })),
      status: state.status,
      winner: state.winner,
      winLine: state.winLine ? state.winLine.map(pt => [pt[0], pt[1]]) : null
    };
  }

  function positionKey(state) {
    let s = state.rule + ':' + state.turn + ':';
    for (let i = 0; i < CELLS; i++) s += state.board[i];
    return s;
  }

  // Count contiguous stones of `color` through (r, c) along (dr, dc), assuming (r, c) is `color`.
  function contiguousRun(board, r, c, dr, dc, color) {
    let neg = 0;
    let nr = r - dr, nc = c - dc;
    while (inBounds(nr, nc) && board[nr * SIZE + nc] === color) {
      neg++;
      nr -= dr;
      nc -= dc;
    }
    let pos = 0;
    let pr = r + dr, pc = c + dc;
    while (inBounds(pr, pc) && board[pr * SIZE + pc] === color) {
      pos++;
      pr += dr;
      pc += dc;
    }
    return { len: 1 + neg + pos, neg, pos };
  }

  function extractRunCoords(r, c, dr, dc, neg, pos) {
    const line = [];
    for (let k = -neg; k <= pos; k++) {
      line.push([r + k * dr, c + k * dc]);
    }
    return line;
  }

  // Check if placing `color` at (r, c) wins on `board` under `rule`.
  // Assumes board[r*SIZE+c] === color already.
  function checkWinAt(board, r, c, color, rule) {
    const exactOnly = rule === RULES.RENJU && color === BLACK;
    for (let d = 0; d < 4; d++) {
      const [dr, dc] = DIRS[d];
      const { len, neg, pos } = contiguousRun(board, r, c, dr, dc, color);
      if (exactOnly ? len === 5 : len >= 5) {
        return extractRunCoords(r, c, dr, dc, neg, pos);
      }
    }
    return null;
  }

  // Check if (r, c) is an exact-5 along axis d when `board` already has BLACK at (r, c).
  function isExactFiveOnAxis(board, r, c, dr, dc) {
    return contiguousRun(board, r, c, dr, dc, BLACK).len === 5;
  }

  // Check if placing BLACK at (er, ec) creates an exact-5 along axis (dr, dc) that INCLUDES (r, c).
  function emptyMakesExactFiveThrough(board, r, c, er, ec, dr, dc) {
    const eIdx = er * SIZE + ec;
    if (board[eIdx] !== EMPTY) return false;
    board[eIdx] = BLACK;
    const { len, neg, pos } = contiguousRun(board, er, ec, dr, dc, BLACK);
    board[eIdx] = EMPTY;
    if (len !== 5) return false;
    // Verify (r, c) lies within [er - neg*dr .. er + pos*dr]
    const step = dr !== 0 ? (r - er) / dr : (c - ec) / dc;
    return step >= -neg && step <= pos;
  }

  // Count how many Renju fours BLACK at (r, c) creates along axis (dr, dc).
  // Assumes board[r*SIZE+c] === BLACK.
  // Returns 0, 1 (one four, including a single live four _BBBB_), or 2 (single-line double four like B_BBB_B).
  function countFoursOnAxis(board, r, c, dr, dc) {
    const wins = [];
    for (let k = -4; k <= 4; k++) {
      if (k === 0) continue;
      const er = r + k * dr;
      const ec = c + k * dc;
      if (!inBounds(er, ec) || board[er * SIZE + ec] !== EMPTY) continue;
      if (emptyMakesExactFiveThrough(board, r, c, er, ec, dr, dc)) {
        wins.push(k);
      }
    }
    if (wins.length === 0) return 0;
    if (wins.length === 1) return 1;
    // Two winning spots on the same axis: it is 1 Live Four iff they are the exact endpoints
    // of a contiguous 4-stone run containing (r, c); otherwise it's 2 separate fours on one line.
    const { len, neg, pos } = contiguousRun(board, r, c, dr, dc, BLACK);
    if (len === 4 && wins.length === 2 && wins[0] === -neg - 1 && wins[1] === pos + 1) {
      return 1;
    }
    return 2;
  }

  // Check if BLACK at (r, c) forms a Live Four (_BBBB_ with both ends making exact-5) along axis (dr, dc).
  // Assumes board[r*SIZE+c] === BLACK.
  function isLiveFourOnAxis(board, r, c, dr, dc) {
    const { len, neg, pos } = contiguousRun(board, r, c, dr, dc, BLACK);
    if (len !== 4) return false;
    const r1 = r - (neg + 1) * dr, c1 = c - (neg + 1) * dc;
    const r2 = r + (pos + 1) * dr, c2 = c + (pos + 1) * dc;
    if (!inBounds(r1, c1) || !inBounds(r2, c2)) return false;
    if (board[r1 * SIZE + c1] !== EMPTY || board[r2 * SIZE + c2] !== EMPTY) return false;
    return (
      emptyMakesExactFiveThrough(board, r, c, r1, c1, dr, dc) &&
      emptyMakesExactFiveThrough(board, r, c, r2, c2, dr, dc)
    );
  }

  // Check if BLACK at (r, c) forms a Renju Open Three (活三) along axis (dr, dc).
  // Assumes board[r*SIZE+c] === BLACK.
  // An Open Three exists iff this axis is not already a Four, and there is an empty cell e on this axis
  // within ±4 such that playing BLACK at e is legal (not forbidden) AND forms a Live Four on this axis
  // containing (r, c).
  function hasOpenThreeOnAxis(board, r, c, dr, dc, depth) {
    if (countFoursOnAxis(board, r, c, dr, dc) > 0) return false;
    for (let k = -4; k <= 4; k++) {
      if (k === 0) continue;
      const er = r + k * dr;
      const ec = c + k * dc;
      if (!inBounds(er, ec) || board[er * SIZE + ec] !== EMPTY) continue;
      // Check if placing BLACK at (er, ec) forms a Live Four on this axis containing (r, c)
      const eIdx = er * SIZE + ec;
      board[eIdx] = BLACK;
      const run = contiguousRun(board, er, ec, dr, dc, BLACK);
      const step = dr !== 0 ? (r - er) / dr : (c - ec) / dc;
      const includesOrigin = step >= -run.neg && step <= run.pos;
      const live4 = includesOrigin && isLiveFourOnAxis(board, er, ec, dr, dc);
      board[eIdx] = EMPTY;
      if (!live4) continue;
      // Verify that (er, ec) itself is not a forbidden move for Black!
      if (depth < 4 && getForbiddenReasonOnBoard(board, er, ec, depth + 1) !== null) {
        continue;
      }
      return true;
    }
    return false;
  }

  // Core Renju forbidden-move detector for BLACK at empty cell (r, c) on `board`.
  // Returns null if legal, or 'overline' | 'double-four' | 'double-three'.
  function getForbiddenReasonOnBoard(board, r, c, depth = 0) {
    if (!inBounds(r, c)) return null;
    const idx = r * SIZE + c;
    if (board[idx] !== EMPTY) return null;

    board[idx] = BLACK;

    // 1. Exact 5 on ANY axis overrides all forbidden rules (Black wins immediately!).
    let hasOverline = false;
    for (let d = 0; d < 4; d++) {
      const [dr, dc] = DIRS[d];
      const len = contiguousRun(board, r, c, dr, dc, BLACK).len;
      if (len === 5) {
        board[idx] = EMPTY;
        return null;
      }
      if (len >= 6) hasOverline = true;
    }

    // 2. Overline (6+) without exact 5 is forbidden.
    if (hasOverline) {
      board[idx] = EMPTY;
      return 'overline';
    }

    // 3. Double-Four (四四): 2 or more fours across the 4 axes (or 2 on the same axis).
    let fours = 0;
    for (let d = 0; d < 4; d++) {
      const [dr, dc] = DIRS[d];
      fours += countFoursOnAxis(board, r, c, dr, dc);
      if (fours >= 2) {
        board[idx] = EMPTY;
        return 'double-four';
      }
    }

    // 4. Double-Three (三三): 2 or more valid Open Threes across the 4 axes.
    let openThrees = 0;
    for (let d = 0; d < 4; d++) {
      const [dr, dc] = DIRS[d];
      if (hasOpenThreeOnAxis(board, r, c, dr, dc, depth)) {
        openThrees++;
        if (openThrees >= 2) {
          board[idx] = EMPTY;
          return 'double-three';
        }
      }
    }

    board[idx] = EMPTY;
    return null;
  }

  function getForbiddenReason(state, r, c) {
    if (!state || state.status !== 'playing') return null;
    if (state.rule !== RULES.RENJU || state.turn !== BLACK) return null;
    return getForbiddenReasonOnBoard(state.board, r, c, 0);
  }

  function isLegalMove(state, r, c) {
    if (!state || state.status !== 'playing') return false;
    if (!inBounds(r, c)) return false;
    if (state.board[r * SIZE + c] !== EMPTY) return false;
    if (state.rule === RULES.RENJU && state.turn === BLACK) {
      if (getForbiddenReasonOnBoard(state.board, r, c, 0) !== null) return false;
    }
    return true;
  }

  function getAllForbiddenPoints(state) {
    const out = [];
    if (!state || state.status !== 'playing' || state.rule !== RULES.RENJU || state.turn !== BLACK) {
      return out;
    }
    // Only intersections near existing Black stones can be forbidden
    const board = state.board;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (board[r * SIZE + c] !== EMPTY) continue;
        // Quick neighbor filter: must have at least one Black stone within Chebyshev distance 2
        let nearBlack = false;
        for (let dr = -2; dr <= 2 && !nearBlack; dr++) {
          const nr = r + dr;
          if (nr < 0 || nr >= SIZE) continue;
          for (let dc = -2; dc <= 2; dc++) {
            const nc = c + dc;
            if (nc < 0 || nc >= SIZE) continue;
            if (board[nr * SIZE + nc] === BLACK) { nearBlack = true; break; }
          }
        }
        if (!nearBlack) continue;
        const reason = getForbiddenReasonOnBoard(board, r, c, 0);
        if (reason) out.push({ r, c, reason });
      }
    }
    return out;
  }

  function applyMove(state, r, c, options = {}) {
    if (!state || state.status !== 'playing') {
      return { ok: false, reason: 'game-over' };
    }
    if (!inBounds(r, c)) {
      return { ok: false, reason: 'out-of-bounds' };
    }
    const idx = r * SIZE + c;
    if (state.board[idx] !== EMPTY) {
      return { ok: false, reason: 'occupied' };
    }
    const color = state.turn;
    if (state.rule === RULES.RENJU && color === BLACK) {
      const forbidden = getForbiddenReasonOnBoard(state.board, r, c, 0);
      if (forbidden) {
        return { ok: false, reason: forbidden };
      }
    }

    state.board[idx] = color;
    const move = { r, c, color };
    state.history.push(move);
    if (!options.preserveRedo) state.redoStack.length = 0;

    const winLine = checkWinAt(state.board, r, c, color, state.rule);
    if (winLine) {
      state.status = 'win';
      state.winner = color;
      state.winLine = winLine;
    } else {
      let full = !state.baseBoard && state.history.length >= CELLS;
      if (state.baseBoard) {
        full = true;
        for (let i = 0; i < CELLS; i++) {
          if (state.board[i] === EMPTY) { full = false; break; }
        }
      }
      if (full) {
        state.status = 'draw';
        state.winner = EMPTY;
        state.winLine = null;
      } else {
        state.turn = oppOf(color);
      }
    }

    return { ok: true, move };
  }

  function undoMove(state) {
    if (!state || state.history.length === 0) return null;
    const last = state.history.pop();
    state.board[last.r * SIZE + last.c] = EMPTY;
    state.redoStack.push(last);
    state.status = 'playing';
    state.winner = EMPTY;
    state.winLine = null;
    state.turn = last.color;
    return last;
  }

  function redoMove(state) {
    if (!state || state.redoStack.length === 0) return null;
    const next = state.redoStack.pop();
    const res = applyMove(state, next.r, next.c, { preserveRedo: true });
    if (!res.ok) {
      state.redoStack.push(next);
      return null;
    }
    return res.move;
  }

  function listLegalMoves(state) {
    const out = [];
    if (!state || state.status !== 'playing') return out;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (isLegalMove(state, r, c)) out.push([r, c]);
      }
    }
    return out;
  }

  function parseNotationOrPosition(raw, defaultRule = RULES.FREE) {
    const fallbackRule = defaultRule === RULES.RENJU ? RULES.RENJU : RULES.FREE;
    if (typeof raw !== 'string') return { ok: false, reason: 'empty' };
    const trimmed = raw.trim();
    if (!trimmed) return { ok: false, reason: 'empty' };

    // 1. Share URL or query string (?pos=... / ?m=... / full http(s)://... URL)
    const qIdx = trimmed.indexOf('?');
    if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('?') || /(?:^|&)(?:pos|m)=/i.test(trimmed)) {
      const qs = qIdx >= 0 ? trimmed.slice(qIdx + 1).split('#')[0] : trimmed.split('#')[0];
      const params = new URLSearchParams(qs);
      const urlPos = params.get('pos');
      const urlMoves = params.get('m');
      const urlRule = params.get('rule');
      const urlTurn = params.get('turn');
      const rule = urlRule === RULES.RENJU ? RULES.RENJU : (urlRule === RULES.FREE ? RULES.FREE : fallbackRule);

      if (urlPos) {
        const decoded = decodeBoard(urlPos);
        if (!decoded) return { ok: false, reason: 'invalid-board' };
        const turn = (urlTurn === 'w' || urlTurn === '2') ? WHITE : BLACK;
        const st = loadCustomPosition(decoded, turn, rule);
        if (!st) return { ok: false, reason: 'invalid-board' };
        if (urlMoves) {
          const toks = urlMoves.split(/[,;\s]+/).map(s => s.trim()).filter(Boolean);
          for (let i = 0; i < toks.length; i++) {
            const pt = parseCoord(toks[i]);
            if (!pt) return { ok: false, reason: 'invalid-coord', moveIndex: i };
            const res = applyMove(st, pt.r, pt.c);
            if (!res.ok) return { ok: false, reason: res.reason, moveIndex: i };
          }
        }
        return { ok: true, kind: 'position', state: st };
      }

      if (urlMoves !== null) {
        const toks = urlMoves.split(/[,;\s]+/).map(s => s.trim()).filter(Boolean);
        if (toks.length === 0) return { ok: false, reason: 'empty' };
        const st = createState(rule);
        for (let i = 0; i < toks.length; i++) {
          const pt = parseCoord(toks[i]);
          if (!pt) return { ok: false, reason: 'invalid-coord', moveIndex: i };
          const res = applyMove(st, pt.r, pt.c);
          if (!res.ok) return { ok: false, reason: res.reason, moveIndex: i };
        }
        return { ok: true, kind: 'moves', state: st };
      }

      return { ok: false, reason: 'invalid-url' };
    }

    // 2. Direct RLE board string (single line)
    if (!/\s/.test(trimmed)) {
      const decoded = decodeBoard(trimmed);
      if (decoded) {
        const st = loadCustomPosition(decoded, BLACK, fallbackRule);
        if (!st) return { ok: false, reason: 'invalid-board' };
        return { ok: true, kind: 'position', state: st };
      }
    }

    // 3. Move transcript (optional header line + "1. H8 2. I9 ..." or "H8 I9 ...")
    let rule = fallbackRule;
    const lines = trimmed.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length > 1) {
      const first = lines[0];
      if (/renju|連珠|连珠|禁手/i.test(first)) rule = RULES.RENJU;
      else if (/free|自由/i.test(first)) rule = RULES.FREE;
      // Drop header line if it doesn't start with a move number or coordinate
      const firstTok = first.split(/[\s,;]+/)[0] || '';
      const strippedFirst = firstTok.replace(/^\d+[.)]?/, '');
      if (!parseCoord(strippedFirst) && !/^\d+[.)]$/.test(firstTok)) {
        lines.shift();
      }
    }

    const body = lines.join(' ');
    const rawTokens = body.split(/[\s,;/→>]+/).filter(Boolean);
    const coords = [];
    for (const tok of rawTokens) {
      // Skip standalone move index markers like "1." or "12)" or "#3"
      if (/^#?\d+[.)]?$/.test(tok)) continue;
      const cleaned = tok.replace(/^#?\d+[.)]/, '');
      const pt = parseCoord(cleaned);
      if (!pt) return { ok: false, reason: 'invalid-coord', token: tok };
      coords.push(pt);
    }

    if (coords.length === 0) return { ok: false, reason: 'invalid-format' };

    const st = createState(rule);
    for (let i = 0; i < coords.length; i++) {
      const res = applyMove(st, coords[i].r, coords[i].c);
      if (!res.ok) return { ok: false, reason: res.reason, moveIndex: i };
    }
    return { ok: true, kind: 'moves', state: st };
  }

  return {
    SIZE,
    CELLS,
    EMPTY,
    BLACK,
    WHITE,
    RULES,
    STAR_POINTS,
    DIRS,
    inBounds,
    idxOf,
    oppOf,
    coordLabel,
    parseCoord,
    encodeBoard,
    decodeBoard,
    createState,
    loadCustomPosition,
    cloneState,
    positionKey,
    contiguousRun,
    checkWinAt,
    getForbiddenReasonOnBoard,
    getForbiddenReason,
    isLegalMove,
    getAllForbiddenPoints,
    applyMove,
    undoMove,
    redoMove,
    listLegalMoves,
    parseNotationOrPosition
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = GomokuEngine;
}
