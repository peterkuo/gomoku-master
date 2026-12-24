'use strict';

// 17 curated, 100% legal Gomoku / Renju studies across 3 categories:
//   - opening: 8 classic Renju openings (經典珠型開局) starting at H8
//   - tactic:  4 midgame tactical studies (中盤妙手)
//   - endgame: 5 preset-board VCF / endgame puzzles (詰連珠／算殺殘局)
// Every study is verified legal under its declared Free/Renju rule in tests/gomoku.test.mjs.
const GomokuClassics = (() => {
  const GAMES = [
    // =========================================================================
    // 1. Classic Renju Openings (經典珠型開局)
    // =========================================================================
    {
      id: 'kagetsu',
      cat: 'opening',
      rule: 'renju',
      title: {
        en: 'Kagetsu (Flower Moon)',
        'zh-TW': '花月開局（Kagetsu）',
        'zh-CN': '花月开局（Kagetsu）',
        ja: '花月（かげつ）'
      },
      note: {
        en: '1.H8 2.I9 3.I8 — The strongest Black opening in Renju. Black builds flexible central diagonals while White defends at G8.',
        'zh-TW': '1.H8 2.I9 3.I8 — 連珠中最著名的黑方必勝珠型之一，第 4 手白走 G8 是最頑強防禦。',
        'zh-CN': '1.H8 2.I9 3.I8 — 连珠中最著名的黑方必胜珠型之一，第 4 手白走 G8 是最顽强防御。'
      },
      moves: ['H8', 'I9', 'I8', 'G8', 'G7', 'J7', 'I7', 'H7', 'H9', 'H10', 'G9', 'F10']
    },
    {
      id: 'hogetsu',
      cat: 'opening',
      rule: 'renju',
      title: {
        en: 'Hogetsu (Cattail Moon)',
        'zh-TW': '蒲月開局（Hogetsu）',
        'zh-CN': '蒲月开局（Hogetsu）',
        ja: '蒲月（ほげつ）'
      },
      note: {
        en: '1.H8 2.I9 3.I7 — Twin powerhouse to Kagetsu. Black forms a compact knight-diagonal frame with fierce attacking potential.',
        'zh-TW': '1.H8 2.I9 3.I7 — 與花月齊名的連珠兩大強攻開局，黑棋陣形緊湊、後續進攻路線多變。',
        'zh-CN': '1.H8 2.I9 3.I7 — 与花月齐名的连珠两大强攻开局，黑棋阵形紧凑、后续进攻路线多变。'
      },
      moves: ['H8', 'I9', 'I7', 'G9', 'H7', 'J7', 'G8', 'F8', 'H9', 'H6', 'G7', 'F6']
    },
    {
      id: 'kansei',
      cat: 'opening',
      rule: 'renju',
      title: {
        en: 'Kansei (Cold Star)',
        'zh-TW': '寒星開局（Kansei）',
        'zh-CN': '寒星开局（Kansei）',
        ja: '寒星（かんせい）'
      },
      note: {
        en: '1.H8 2.H9 3.H10 — Classic direct-line opening where White counters from the flank to neutralize Black’s vertical axis.',
        'zh-TW': '1.H8 2.H9 3.H10 — 經典直指開局，黑棋縱向展開，白棋以側翼斜角牽制對攻。',
        'zh-CN': '1.H8 2.H9 3.H10 — 经典直指开局，黑棋纵向展开，白棋以侧翼斜角牵制对攻。'
      },
      moves: ['H8', 'H9', 'H10', 'G9', 'I9', 'J9', 'I8', 'G10', 'I7', 'I10', 'H7', 'H6']
    },
    {
      id: 'keigetsu',
      cat: 'opening',
      rule: 'renju',
      title: {
        en: 'Keigetsu (Valley Moon)',
        'zh-TW': '溪月開局（Keigetsu）',
        'zh-CN': '溪月开局（Keigetsu）',
        ja: '渓月（けいげつ）'
      },
      note: {
        en: '1.H8 2.H9 3.I10 — Sharp direct opening featuring an early knight’s leap to I10 and dynamic flank battles.',
        'zh-TW': '1.H8 2.H9 3.I10 — 攻防均衡的直指開局，第 3 手跳馬 I10 形成靈活的斜線張力。',
        'zh-CN': '1.H8 2.H9 3.I10 — 攻防均衡的直指开局，第 3 手跳马 I10 形成灵活的斜线张力。'
      },
      moves: ['H8', 'H9', 'I10', 'I9', 'J8', 'G9', 'G8', 'F8', 'I8', 'K8', 'I7', 'I6']
    },
    {
      id: 'shagetsu',
      cat: 'opening',
      rule: 'renju',
      title: {
        en: 'Shagetsu (Slanted Moon)',
        'zh-TW': '斜月開局（Shagetsu）',
        'zh-CN': '斜月开局（Shagetsu）',
        ja: '斜月（しゃげつ）'
      },
      note: {
        en: '1.H8 2.H9 3.I7 — One of the most balanced tournament openings, prized for rich midgame tactical complexity.',
        'zh-TW': '1.H8 2.H9 3.I7 — 賽事中最常見的均衡珠型之一，中盤變化極為豐富。',
        'zh-CN': '1.H8 2.H9 3.I7 — 赛事中最常见的均衡珠型之一，中盘变化极为丰富。'
      },
      moves: ['H8', 'H9', 'I7', 'G9', 'I8', 'I9', 'G7', 'F6', 'H7', 'J7', 'J8', 'K8']
    },
    {
      id: 'ungetsu',
      cat: 'opening',
      rule: 'renju',
      title: {
        en: 'Ungetsu (Cloud Moon)',
        'zh-TW': '雲月開局（Ungetsu）',
        'zh-CN': '云月开局（Ungetsu）',
        ja: '雲月（うんげつ）'
      },
      note: {
        en: '1.H8 2.I9 3.H9 — Aggressive indirect opening creating immediate central contact and double-wing pressure.',
        'zh-TW': '1.H8 2.I9 3.H9 — 積極的斜指開局，黑棋緊貼白子展開中央肉搏與雙翼施壓。',
        'zh-CN': '1.H8 2.I9 3.H9 — 积极的斜指开局，黑棋紧贴白子展开中央肉搏与双翼施压。'
      },
      moves: ['H8', 'I9', 'H9', 'G8', 'I8', 'J8', 'G9', 'F10', 'I7', 'J6', 'H7', 'H6']
    },
    {
      id: 'myojo',
      cat: 'opening',
      rule: 'renju',
      title: {
        en: 'Myojo (Morning Star)',
        'zh-TW': '明星開局（Myojo）',
        'zh-CN': '明星开局（Myojo）',
        ja: '明星（みょうじょう）'
      },
      note: {
        en: '1.H8 2.H9 3.J10 — Wide diagonal extension that invites White into the center before launching counter-threats.',
        'zh-TW': '1.H8 2.H9 3.J10 — 大斜飛展開的直指珠型，空間開闊且極考驗雙方聯絡感。',
        'zh-CN': '1.H8 2.H9 3.J10 — 大斜飞展开的直指珠型，空间开阔且极考验双方联络感。'
      },
      moves: ['H8', 'H9', 'J10', 'I9', 'I8', 'G8', 'G9', 'F10', 'I7', 'I6', 'J8', 'K8']
    },
    {
      id: 'shogetsu',
      cat: 'opening',
      rule: 'renju',
      title: {
        en: 'Shogetsu (Pine Moon)',
        'zh-TW': '松月開局（Shogetsu）',
        'zh-CN': '松月开局（Shogetsu）',
        ja: '松月（しょうげつ）'
      },
      note: {
        en: '1.H8 2.H9 3.H7 — Solid vertical anchor where Black seeks steady territory and clean four-three continuations.',
        'zh-TW': '1.H8 2.H9 3.H7 — 穩健厚實的直指開局，黑棋先築起縱向根基再伺機轉向四三進攻。',
        'zh-CN': '1.H8 2.H9 3.H7 — 稳健厚实的直指开局，黑棋先筑起纵向根基再伺机转向四三进攻。'
      },
      moves: ['H8', 'H9', 'H7', 'I8', 'G8', 'F8', 'G9', 'F10', 'I7', 'J6', 'I9', 'J10']
    },

    // =========================================================================
    // 2. Midgame Tactics (中盤妙手)
    // =========================================================================
    {
      id: 'tactic_43_fork',
      cat: 'tactic',
      rule: 'renju',
      title: {
        en: 'Legal 4-3 Fork (Renju Killer)',
        'zh-TW': '經典四三殺（連珠合法絕殺）',
        'zh-CN': '经典四三杀（连珠合法绝杀）',
        ja: '四三の決め手（連珠合法勝ち）'
      },
      note: {
        en: 'In Renju, 3-3 and 4-4 are forbidden for Black — but a 4-3 fork is 100% legal and unstoppable! Watch Black set up J7.',
        'zh-TW': '連珠規則禁止黑棋三三、四四，但「四三」完全合法且無法同時防守！看第 11 手 J7 一舉定勝負。',
        'zh-CN': '连珠规则禁止黑棋三三、四四，但“四三”完全合法且无法同时防守！看第 11 手 J7 一举定胜负。'
      },
      moves: ['H8', 'F7', 'I8', 'J9', 'H9', 'G8', 'G7', 'J10', 'H7', 'K10', 'I7', 'K7', 'J7']
    },
    {
      id: 'tactic_double3_free',
      cat: 'tactic',
      rule: 'free',
      title: {
        en: 'Free-style Double-Three Fork',
        'zh-TW': '自由規則雙活三絕殺',
        'zh-CN': '自由规则双活三绝杀',
        ja: '自由ルール・三三の必殺'
      },
      note: {
        en: 'Under Free-style rules, Black can strike with a double open-three at H8→I7→J8→H9, creating two unstoppable threats at once.',
        'zh-TW': '自由規則下無禁手限制，黑棋第 9 手 I8 同時形成橫、縱兩條活三，白棋顧此失彼。',
        'zh-CN': '自由规则下无禁手限制，黑棋第 9 手 I8 同时形成横、纵两条活三，白棋顾此失彼。'
      },
      moves: ['H8', 'G9', 'I9', 'F9', 'G8', 'E9', 'I7', 'D9', 'I8']
    },
    {
      id: 'tactic_counter_four',
      cat: 'tactic',
      rule: 'renju',
      title: {
        en: 'Defensive Block with Counter-Four',
        'zh-TW': '防禦兼反沖四奪先手',
        'zh-CN': '防御兼反冲四夺先手',
        ja: '受けつつ反撃の四（先手奪取）'
      },
      note: {
        en: 'Never defend passively when you can counter-attack! White blocks Black’s open three at J8 while creating an immediate rush-4.',
        'zh-TW': '最強的防守往往是反攻！面對黑棋活三，白棋第 8 手 J8 既封鎖黑三又反手沖四搶回主導權。',
        'zh-CN': '最强的防守往往是反攻！面对黑棋活三，白棋第 8 手 J8 既封锁黑三又反手冲四抢回主导权。'
      },
      moves: ['H8', 'J9', 'I8', 'J10', 'G8', 'J11', 'F7', 'J8', 'J12', 'K7']
    },
    {
      id: 'tactic_renju_trap',
      cat: 'tactic',
      rule: 'renju',
      title: {
        en: 'White’s Forbidden-Point Trap',
        'zh-TW': '白棋追禁手陷阱（逼成三三）',
        'zh-CN': '白棋追禁手陷阱（逼成三三）',
        ja: '白の禁手追い込み戦術'
      },
      note: {
        en: 'White uses Renju rules as a weapon: by building a vertical threat through Black’s 3-3 point (H8), Black is banned from blocking!',
        'zh-TW': '善用禁手反制黑棋：白棋故意將攻勢指向黑棋的三三禁手點，令黑棋看得到卻落不下子。',
        'zh-CN': '善用禁手反制黑棋：白棋故意将攻势指向黑棋的三三禁手点，令黑棋看得到却落不下子。'
      },
      moves: ['G8', 'H10', 'F8', 'H11', 'H7', 'H12', 'H6', 'H9', 'H13', 'I9']
    },

    // =========================================================================
    // 3. VCF / Endgame Puzzles (詰連珠／算殺殘局)
    // =========================================================================
    {
      id: 'vcf_3ply',
      cat: 'endgame',
      rule: 'free',
      title: {
        en: 'VCF #1: 3-Ply Four-to-Live-Four',
        'zh-TW': '詰連珠 #1：三步沖四轉活四',
        'zh-CN': '诘连珠 #1：三步冲四转活四',
        ja: '詰連珠 #1：3手連続四追い'
      },
      note: {
        en: 'Black to move: 1.I8 rush-4 forces 2.J8, then 3.I7 bridges I6–I10 for an instant 5-in-a-row win!',
        'zh-TW': '黑先算殺：1.I8 橫向沖四逼白應 J8，接著 3.I7 瞬間貫穿 I6–I10 五連勝！',
        'zh-CN': '黑先算杀：1.I8 横向冲四逼白应 J8，接着 3.I7 瞬间贯穿 I6–I10 五连胜！'
      },
      setup: {
        black: ['F8', 'G8', 'H8', 'I9', 'I10', 'I6'],
        white: ['E8', 'G9', 'H9', 'G7', 'H7', 'J10']
      },
      turn: 1,
      moves: ['I8', 'J8', 'I7']
    },
    {
      id: 'vcf_5ply_ladder',
      cat: 'endgame',
      rule: 'free',
      title: {
        en: 'VCF #2: 5-Ply Continuous Four Ladder',
        'zh-TW': '詰連珠 #2：五步階梯連續沖四',
        'zh-CN': '诘连珠 #2：五步阶梯连续冲四',
        ja: '詰連珠 #2：5手梯子四追い詰め'
      },
      note: {
        en: 'Black to move: launch a 5-ply VCF! 1.I8 forces J8, 3.I7 forces I6, and 5.J7 completes a winning Live Four.',
        'zh-TW': '黑先算殺：經典五步階梯 VCF！1.I8 沖四、3.I7 縱向沖四、5.J7 橫向成活四一舉擊潰白棋。',
        'zh-CN': '黑先算杀：经典五步阶梯 VCF！1.I8 冲四、3.I7 纵向冲四、5.J7 横向成活四一举击溃白棋。'
      },
      setup: {
        black: ['F8', 'G8', 'H8', 'I10', 'I9', 'G7', 'H7'],
        white: ['E8', 'I11', 'J10', 'F9', 'G9', 'H6', 'J9']
      },
      turn: 1,
      moves: ['I8', 'J8', 'I7', 'I6', 'J7', 'K7', 'F7']
    },
    {
      id: 'vcf_renju_43',
      cat: 'endgame',
      rule: 'renju',
      title: {
        en: 'VCF #3: Renju Rush-4 into Legal 4-3',
        'zh-TW': '詰連珠 #3：連珠沖四接四三殺',
        'zh-CN': '诘连珠 #3：连珠冲四接四三杀',
        ja: '詰連珠 #3：連珠・四追いからの四三'
      },
      note: {
        en: 'Renju rules, Black to move: 1.I8 forces J8, then 3.I7 creates a legal 4-3 fork (vertical rush-4 + horizontal open-3) to win!',
        'zh-TW': '連珠規則黑先：1.I8 沖四先手開路，第 3 手 I7 走出完全合法的四三絕殺（縱四橫活三）！',
        'zh-CN': '连珠规则黑先：1.I8 冲四先手开路，第 3 手 I7 走出完全合法的四三绝杀（纵四横活三）！'
      },
      setup: {
        black: ['F8', 'G8', 'H8', 'I10', 'I9', 'G7', 'H7'],
        white: ['E8', 'I11', 'J10', 'F9', 'G9', 'H6', 'J9']
      },
      turn: 1,
      moves: ['I8', 'J8', 'I7', 'I6', 'J7', 'K7', 'F7']
    },
    {
      id: 'vcf_white_counter',
      cat: 'endgame',
      rule: 'renju',
      title: {
        en: 'VCF #4: White’s Counter-VCF',
        'zh-TW': '詰連珠 #4：白先反殺算殺',
        'zh-CN': '诘连珠 #4：白先反杀算杀',
        ja: '詰連珠 #4：白番の逆転四追い'
      },
      note: {
        en: 'White to move! Black has a dangerous attack ready, so White strikes immediately with 1.I8 rush-4 and finishes with 3.I7!',
        'zh-TW': '白先算殺！黑棋已布好殺陣，白棋唯有立刻發動 1.I8 沖四搶先手，第 3 手 I7 五連反敗為勝！',
        'zh-CN': '白先算杀！黑棋已布好杀阵，白棋唯有立刻发动 1.I8 冲四抢先手，第 3 手 I7 五连反败为胜！'
      },
      setup: {
        black: ['E8', 'D6', 'E6', 'F6', 'E5', 'G10', 'H10'],
        white: ['F8', 'G8', 'H8', 'I9', 'I10', 'I6']
      },
      turn: 2,
      moves: ['I8', 'J8', 'I7']
    },
    {
      id: 'vcf_7ply_deep',
      cat: 'endgame',
      rule: 'free',
      title: {
        en: 'VCF #5: 7-Ply Cross-Board Finale',
        'zh-TW': '詰連珠 #5：七步連環大算殺',
        'zh-CN': '诘连珠 #5：七步连环大算杀',
        ja: '詰連珠 #5：7手連環四追い詰め'
      },
      note: {
        en: 'Black to move: a 7-ply chain of forced fours — 1.I8 → 3.I7 → 5.J7 builds the diagonal, then 7.L5 completes an unstoppable Live Four!',
        'zh-TW': '黑先算殺：一口氣連衝三手四（1.I8 → 3.I7 → 5.J7）暗度陳倉串起斜線，最後 7.L5 成斜活四完美收官！',
        'zh-CN': '黑先算杀：一口气连冲三手四（1.I8 → 3.I7 → 5.J7）暗度陈仓串起斜线，最后 7.L5 成斜活四完美收官！'
      },
      setup: {
        black: ['F8', 'G8', 'H8', 'I10', 'I9', 'G7', 'H7', 'K6'],
        white: ['E8', 'I11', 'F7', 'J10', 'G9', 'H6', 'K10', 'E6']
      },
      turn: 1,
      moves: ['I8', 'J8', 'I7', 'I6', 'J7', 'K7', 'L5', 'H9', 'M4']
    }
  ];

  function getTitle(game, lang) {
    return (game.title && (game.title[lang] || game.title.en)) || game.id;
  }

  function getNote(game, lang) {
    return (game.note && (game.note[lang] || game.note.en)) || '';
  }

  return {
    GAMES,
    getTitle,
    getNote
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = GomokuClassics;
}
