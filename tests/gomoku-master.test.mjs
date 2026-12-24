import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const E = require('../engine.js');
const LiteAI = require('../lite-ai.js');
const AI = require('../ai.js');

after(async () => {
  await AI.shutdown();
});

function buildState(rule, moves) {
  const st = E.createState(rule);
  for (const [r, c] of moves) {
    const res = E.applyMove(st, r, c);
    assert.ok(res.ok, `Failed to apply setup move (${r}, ${c}): ${res.reason}`);
  }
  return st;
}

test('L1-L5 delegate immediately to GomokuLiteAI without cold-starting Rapfi WASM', async () => {
  assert.equal(AI.getEngineInfo().ready, false, 'Rapfi WASM must not be loaded before L1-L5 tests');

  // 1. Free-style midgame across L1-L5
  const freeSt = buildState(E.RULES.FREE, [
    [7, 7], [6, 8],
    [8, 8], [6, 7]
  ]);
  for (let lv = 1; lv <= 5; lv++) {
    const move = await AI.chooseMoveAsync(freeSt, lv);
    assert.ok(move && E.isLegalMove(freeSt, move.r, move.c), `L${lv} must return a legal Free-style move`);
    assert.ok(Number.isInteger(move.winPct) && move.winPct >= 1 && move.winPct <= 99, `L${lv} valid winPct`);
  }

  // 2. L5 blocks immediate 4-in-a-row threat via GomokuLiteAI
  const blockSt = buildState(E.RULES.FREE, [
    [7, 7], [7, 6],
    [7, 8], [8, 6],
    [7, 9], [9, 6],
    [7, 10]
  ]);
  assert.equal(blockSt.turn, E.WHITE);
  const blockMove = await AI.chooseMoveAsync(blockSt, 5);
  assert.ok(blockMove);
  assert.equal(blockMove.r, 7);
  assert.equal(blockMove.c, 11);

  // 3. L5 respects Renju 3-3 forbidden point via GomokuLiteAI
  const renjuSt = buildState(E.RULES.RENJU, [
    [7, 6], [0, 0],
    [7, 8], [0, 1],
    [6, 7], [0, 2],
    [8, 7], [0, 3]
  ]);
  assert.equal(E.getForbiddenReason(renjuSt, 7, 7), 'double-three');
  const renjuMove = await AI.chooseMoveAsync(renjuSt, 5);
  assert.ok(renjuMove && E.isLegalMove(renjuSt, renjuMove.r, renjuMove.c));
  assert.notDeepEqual([renjuMove.r, renjuMove.c], [7, 7]);

  // Verify Rapfi WASM was NEVER initialized during any L1-L5 call
  const info = AI.getEngineInfo();
  assert.equal(info.ready, false, 'L1-L5 must NOT initialize Rapfi WASM');
  assert.equal(info.evaluator, null);
  assert.equal(info.weights.length, 0);
  assert.ok(typeof LiteAI.chooseMove === 'function', 'lite-ai.js must export GomokuLiteAI');
});

test('L6 Rapfi NNUE WASM initializes, loads Mix9svq evaluator, and finds Free-style win-in-1', async () => {
  // Black has 4 in a row at (7,5),(7,6),(7,7),(7,8) with (7,4) and (7,9) open -> Black to move
  const st = buildState(E.RULES.FREE, [
    [7, 5], [0, 0],
    [7, 6], [0, 1],
    [7, 7], [0, 2],
    [7, 8], [0, 3]
  ]);
  const res = await AI.chooseMoveAsync(st, 6, { timeMs: 400 });
  assert.ok(res, 'Expected a move from Rapfi');
  assert.ok(E.isLegalMove(st, res.r, res.c), 'Returned move must be legal');
  assert.ok((res.r === 7 && res.c === 4) || (res.r === 7 && res.c === 9),
    `Expected winning move (7,4) or (7,9), got (${res.r},${res.c})`);
  assert.equal(res.winPct, 99, 'Win-in-1 must report 99% winrate');

  const info = AI.getEngineInfo();
  assert.equal(info.ready, true);
  assert.equal(info.evaluator, 'mix9svq', 'Expected mix9svq NNUE evaluator');
  assert.ok(info.weights.some(w => w.includes('mix9svqfreestyle')),
    `Expected freestyle NNUE weight, got: ${info.weights.join(', ')}`);
});

test('L6 Rapfi NNUE WASM blocks opponent immediate 4-in-a-row threat', async () => {
  const st = buildState(E.RULES.FREE, [
    [7, 7], [7, 6],
    [7, 8], [8, 6],
    [7, 9], [9, 6],
    [7, 10]
  ]);
  assert.equal(st.turn, E.WHITE);
  const res = await AI.chooseMoveAsync(st, 6, { timeMs: 400 });
  assert.ok(res);
  assert.equal(res.r, 7);
  assert.equal(res.c, 11);
});

test('L6 Rapfi NNUE WASM solves a 5-ply VCF forced win', async () => {
  const st = buildState(E.RULES.FREE, [
    [7, 5], [7, 4],
    [7, 6], [0, 0],
    [7, 7], [0, 2],
    [5, 8], [2, 0],
    [8, 8], [2, 2]
  ]);
  assert.equal(st.turn, E.BLACK);
  const res = await AI.chooseMoveAsync(st, 6, { timeMs: 800 });
  assert.ok(res);
  assert.ok(E.isLegalMove(st, res.r, res.c));
  assert.equal(res.r, 7, `Expected VCF start (7,8), got (${res.r},${res.c})`);
  assert.equal(res.c, 8, `Expected VCF start (7,8), got (${res.r},${res.c})`);
  assert.equal(res.forcedWin, true, `Expected forcedWin=true, got evalStr=${res.evalStr}`);
  assert.equal(res.winPct, 99);
});

test('L6 Rapfi NNUE WASM respects Renju (rule 4) forbidden moves and loads Renju NNUE weights', async () => {
  const st = buildState(E.RULES.RENJU, [
    [7, 6], [0, 0],
    [7, 8], [0, 1],
    [6, 7], [0, 2],
    [8, 7], [0, 3]
  ]);
  assert.equal(st.turn, E.BLACK);
  assert.equal(E.getForbiddenReason(st, 7, 7), 'double-three', 'Setup sanity: (7,7) must be 3-3 forbidden');

  const res = await AI.chooseMoveAsync(st, 6, { timeMs: 600 });
  assert.ok(res);
  assert.ok(E.isLegalMove(st, res.r, res.c), `Rapfi must not play forbidden move (${res.r},${res.c})`);
  assert.notDeepEqual([res.r, res.c], [7, 7], 'Rapfi must avoid 3-3 forbidden point (7,7)');

  const info = AI.getEngineInfo();
  assert.ok(info.weights.some(w => w.includes('mix9svqrenju')),
    `Expected renju NNUE weight, got: ${info.weights.join(', ')}`);
});

test('evaluateMovesAsync (YXNBEST 3) runs Rapfi NNUE WASM in both Free and Renju modes', async () => {
  for (const rule of [E.RULES.FREE, E.RULES.RENJU]) {
    const st = buildState(rule, [
      [7, 7], [6, 8],
      [8, 8], [6, 7]
    ]);
    const top = await AI.evaluateMovesAsync(st, 6, { profile: 'fast', timeMs: 500 });
    assert.ok(Array.isArray(top), `Expected array of moves for ${rule}`);
    assert.equal(top.length, 3, `Expected 3 evaluated moves for ${rule}, got ${top.length}`);
    const seen = new Set();
    for (const m of top) {
      assert.ok(E.isLegalMove(st, m.r, m.c), `Illegal evaluated move (${m.r},${m.c}) in ${rule}`);
      const key = m.r * E.SIZE + m.c;
      assert.ok(!seen.has(key), 'Evaluated moves must be distinct');
      seen.add(key);
      assert.ok(Number.isInteger(m.winPct) && m.winPct >= 1 && m.winPct <= 99,
        `Invalid winPct: ${m.winPct}`);
      assert.ok(typeof m.evalStr === 'string', 'Rapfi evaluateMovesAsync must include evalStr');
    }
  }
});

test('Synchronous chooseMove and evaluateMoves delegate cleanly to GomokuLiteAI', () => {
  const st = buildState(E.RULES.RENJU, [
    [7, 7], [7, 8],
    [8, 8], [6, 7]
  ]);
  const m = AI.chooseMove(st, 4);
  assert.ok(m && E.isLegalMove(st, m.r, m.c));
  const top = AI.evaluateMoves(st, 6);
  assert.ok(Array.isArray(top) && top.length === 3);
  for (const item of top) assert.ok(E.isLegalMove(st, item.r, item.c));
});

test('L6 Rapfi NNUE WASM solves custom-loaded VCF puzzle from classics.js (empty history, non-empty baseBoard)', async () => {
  const Classics = require('../classics.js');
  const puzzle = Classics.GAMES.find(g => g.id === 'vcf_3ply');
  assert.ok(puzzle);
  const st = E.loadCustomPosition(puzzle.setup, puzzle.turn, puzzle.rule);
  assert.equal(st.history.length, 0);
  const res = await AI.chooseMoveAsync(st, 6, { timeMs: 800 });
  assert.ok(res && E.isLegalMove(st, res.r, res.c));
  assert.equal(E.coordLabel(res.r, res.c), 'I8');
  assert.equal(res.forcedWin, true);
  assert.equal(res.winPct, 99);
});

test('evaluateMovesAsync adapts expected win% to opponentLevel (L1 > L3 > L6 on opening)', async () => {
  const emptySt = E.createState(E.RULES.FREE);
  const e1 = await AI.evaluateMovesAsync(emptySt, 6, { opponentLevel: 1 });
  const e3 = await AI.evaluateMovesAsync(emptySt, 6, { opponentLevel: 3 });
  const e6 = await AI.evaluateMovesAsync(emptySt, 6, { opponentLevel: 6 });
  assert.ok(e1[0].winPct > e3[0].winPct, `Expected L1 (${e1[0].winPct}%) > L3 (${e3[0].winPct}%)`);
  assert.ok(e3[0].winPct > e6[0].winPct, `Expected L3 (${e3[0].winPct}%) > L6 (${e6[0].winPct}%)`);

  const openSt = buildState(E.RULES.FREE, [[7, 7], [6, 8]]);
  const o1 = await AI.evaluateMovesAsync(openSt, 6, { profile: 'fast', timeMs: 350, opponentLevel: 1 });
  const o3 = await AI.evaluateMovesAsync(openSt, 6, { profile: 'fast', timeMs: 350, opponentLevel: 3 });
  const o6 = await AI.evaluateMovesAsync(openSt, 6, { profile: 'fast', timeMs: 350, opponentLevel: 6 });
  assert.ok(o1.length >= 1 && o3.length >= 1 && o6.length >= 1);
  assert.ok(o1[0].winPct > o3[0].winPct, `Expected Rapfi L1 (${o1[0].winPct}%) > L3 (${o3[0].winPct}%)`);
  assert.ok(o3[0].winPct > o6[0].winPct, `Expected Rapfi L3 (${o3[0].winPct}%) > L6 (${o6[0].winPct}%)`);
});
