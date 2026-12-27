'use strict';

(() => {
  const el = id => document.getElementById(id);
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const LANG_KEY = 'gomoku-master.language';
  const LEVEL_KEY = 'gomoku-master.level';
  const RULE_KEY = 'gomoku-master.rule';
  const EVAL_STRENGTH_KEY = 'gomoku-master.evalStrength';
  const PREFS_KEY = 'gomoku-master.prefs';
  const MISTAKES_KEY = 'gomoku-master.mistakes';
  const PREFS_SCHEMA = 1;

  // R163: Eye-care background + functional chrome palettes (preset + custom luminance-adaptive hex)
  const BG_PRESETS = {
    warm: { bg: '#f4f1e8', surface: '#fbf9f3', btn: '#e7e2d5', active: '#dcd5c4', ink: '#2c2a26', muted: '#5c564c', line: '#d6cfc0', accent: '#38574a', accentInk: '#ffffff', danger: '#a53d33', dark: false },
    parchment: { bg: '#dfd9cb', surface: '#e8e2d5', btn: '#d5cebe', active: '#c8c0ae', ink: '#27231e', muted: '#524b41', line: '#c4bba8', accent: '#355245', accentInk: '#ffffff', danger: '#a82622', dark: false },
    sage: { bg: '#d3dfd4', surface: '#dfe9e0', btn: '#c8d6c9', active: '#bacab9', ink: '#1e2820', muted: '#465448', line: '#b4c6b6', accent: '#2c5540', accentInk: '#ffffff', danger: '#a42622', dark: false },
    slate: { bg: '#d4dce3', surface: '#e0e7ed', btn: '#c8d2dc', active: '#b9c5d1', ink: '#1d252d', muted: '#47535f', line: '#b2beca', accent: '#2b4f6e', accentInk: '#ffffff', danger: '#a42622', dark: false },
    walnut: { bg: '#231f1b', surface: '#2e2923', btn: '#3a332b', active: '#473e34', ink: '#f3ece0', muted: '#c2b6a3', line: '#4d443a', accent: '#7da68d', accentInk: '#141c17', danger: '#ff8c82', dark: true },
    charcoal: { bg: '#161918', surface: '#202523', btn: '#2a312e', active: '#353e3a', ink: '#eef1ed', muted: '#b1bbb5', line: '#3b4440', accent: '#7bb396', accentInk: '#111814', danger: '#ff8c82', dark: true }
  };

  function hexToRgb(hex) {
    const clean = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!clean) return null;
    const n = parseInt(clean[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    const clamp = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + clamp(r) + clamp(g) + clamp(b);
  }
  function relLum([r, g, b]) {
    const f = c => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function deriveCustomPalette(hex) {
    const rgb = hexToRgb(hex) || [244, 241, 232];
    const dark = relLum(rgb) < 0.32;
    const sh = d => rgbToHex(rgb[0] + d, rgb[1] + d, rgb[2] + d);
    return {
      bg: rgbToHex(...rgb),
      surface: sh(dark ? 14 : 11),
      btn: sh(dark ? 26 : -14),
      active: sh(dark ? 38 : -26),
      line: sh(dark ? 44 : -32),
      ink: dark ? '#f2f0eb' : '#1f1d1a',
      muted: dark ? '#c2beb5' : '#4a4640',
      accent: dark ? '#7cb396' : '#2f5242',
      accentInk: dark ? '#101814' : '#ffffff',
      danger: dark ? '#ff8c82' : '#a82622',
      dark
    };
  }
  function applyBgTheme(themeKey, customHex) {
    const p = themeKey === 'custom' ? deriveCustomPalette(customHex) : (BG_PRESETS[themeKey] || BG_PRESETS.warm);
    const root = document.documentElement.style;
    root.setProperty('--bg', p.bg);
    root.setProperty('--surface', p.surface);
    root.setProperty('--btn', p.btn);
    root.setProperty('--btn-active', p.active);
    root.setProperty('--ink', p.ink);
    root.setProperty('--muted', p.muted);
    root.setProperty('--line', p.line);
    root.setProperty('--accent', p.accent);
    root.setProperty('--accent-ink', p.accentInk);
    root.setProperty('--danger', p.danger);
    root.setProperty('--danger-bg', p.dark ? '#4c2623' : '#f5dedc');
    root.setProperty('--dialog-bg', p.surface);
    root.setProperty('--badge-renju-bg', p.dark ? '#42331f' : '#f5e6cc');
    root.setProperty('--badge-renju-fg', p.dark ? '#f3d099' : '#7c4a0a');
    root.setProperty('--badge-pvp-bg', p.dark ? '#213146' : '#e4ebf5');
    root.setProperty('--badge-pvp-fg', p.dark ? '#a7cdf5' : '#244a75');
    root.setProperty('--warn-bg', p.dark ? '#3d301d' : '#f5e6cc');
    root.setProperty('--warn-border', p.dark ? '#695232' : '#d4b078');
    root.setProperty('--warn-fg', p.dark ? '#f2cf95' : '#5c3708');
    root.setProperty('--primary-soft-bg', p.dark ? '#23382c' : '#e9f0ec');
    root.setProperty('--primary-soft-border', p.dark ? '#4f7a62' : '#96b0a2');
    root.setProperty('--error-bg', p.dark ? '#33201e' : '#fff9f8');
    document.body.dataset.bgDark = p.dark ? '1' : '0';
    for (const sw of document.querySelectorAll('.bg-swatch')) {
      sw.setAttribute('aria-checked', sw.dataset.bgTheme === themeKey ? 'true' : 'false');
    }
    if (el('bgColorPicker')) {
      el('bgColorPicker').value = themeKey === 'custom' && /^#[0-9a-f]{6}$/i.test(customHex || '') ? customHex : p.bg;
    }
  }

  function loadMistakes() {
    try {
      const raw = safeStorageGet(MISTAKES_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter(x => x && Array.isArray(x.moves)).slice(0, 50) : [];
    } catch { return []; }
  }
  function saveMistakeEntry(entry) {
    try {
      const list = loadMistakes();
      const key = `${entry.rule}|${entry.moves[0] || ''}|${(entry.setup || []).join('')}`;
      const filtered = list.filter(x => `${x.rule}|${x.moves[0] || ''}|${(x.setup || []).join('')}` !== key);
      filtered.unshift({ ...entry, ts: Date.now() });
      safeStorageSet(MISTAKES_KEY, JSON.stringify(filtered.slice(0, 50)));
    } catch {}
  }

  // Safe storage helpers (strictly use getItem/setItem/removeItem for archive isolation).
  function safeStorageGet(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function safeStorageSet(key, val) {
    try { localStorage.setItem(key, String(val)); } catch {}
  }
  function safeStorageRemove(key) {
    try { localStorage.removeItem(key); } catch {}
  }

  function sanitizePrefs(raw, E) {
    const out = {
      schemaVersion: PREFS_SCHEMA,
      language: null,
      level: 4,
      rule: E.RULES.FREE,
      evalStrength: 'deep',
      showForbidden: true,
      bgTheme: 'warm',
      bgCustom: '#f4f1e8'
    };
    if (!raw || typeof raw !== 'object') return out;
    if (typeof raw.language === 'string') {
      const m = matchLanguage(raw.language);
      if (m) out.language = m;
    }
    if (typeof raw.level === 'number' && Number.isInteger(raw.level) && raw.level >= 1 && raw.level <= 6) {
      out.level = raw.level;
    } else if (typeof raw.level === 'string') {
      const lv = Number(raw.level);
      if (Number.isInteger(lv) && lv >= 1 && lv <= 6) out.level = lv;
    }
    if (raw.rule === E.RULES.RENJU || raw.rule === E.RULES.FREE) out.rule = raw.rule;
    if (raw.evalStrength === 'fast' || raw.evalStrength === 'deep' || raw.evalStrength === 'ultra') {
      out.evalStrength = raw.evalStrength;
    }
    if (typeof raw.showForbidden === 'boolean') out.showForbidden = raw.showForbidden;
    if (raw.bgTheme === 'custom' || (typeof raw.bgTheme === 'string' && Object.hasOwn(BG_PRESETS, raw.bgTheme))) {
      out.bgTheme = raw.bgTheme;
    }
    if (typeof raw.bgCustom === 'string' && /^#[0-9a-f]{6}$/i.test(raw.bgCustom)) {
      out.bgCustom = raw.bgCustom;
    }
    return out;
  }

  const E = GomokuEngine;
  const AI = GomokuAI;
  const Classics = typeof GomokuClassics !== 'undefined' ? GomokuClassics : { GAMES: [], getTitle: g => g.id, getNote: () => '' };
  const P2P = GomokuP2P;

  // --- Load versioned preferences with corrupt-JSON fallback & legacy key migration ---
  let prefs = sanitizePrefs(null, E);
  (() => {
    const rawJson = safeStorageGet(PREFS_KEY);
    if (rawJson !== null) {
      try {
        const parsed = JSON.parse(rawJson);
        if (parsed && typeof parsed === 'object') {
          prefs = sanitizePrefs(parsed, E);
          return;
        }
      } catch {}
      // Corrupt JSON falls back safely to defaults (do not fall through to stale legacy keys).
      prefs = sanitizePrefs(null, E);
      return;
    }
    // Migrate legacy individual keys safely for pre-schemaVersion users
    const legacyLv = Number(safeStorageGet(LEVEL_KEY));
    prefs = sanitizePrefs({
      language: safeStorageGet(LANG_KEY),
      level: Number.isInteger(legacyLv) && legacyLv >= 1 && legacyLv <= 6 ? legacyLv : 4,
      rule: safeStorageGet(RULE_KEY),
      evalStrength: safeStorageGet(EVAL_STRENGTH_KEY),
      showForbidden: true
    }, E);
  })();

  function savePrefs(patch) {
    prefs = sanitizePrefs({ ...prefs, ...patch, schemaVersion: PREFS_SCHEMA }, E);
    safeStorageSet(PREFS_KEY, JSON.stringify(prefs));
    if ('language' in patch) {
      if (prefs.language) safeStorageSet(LANG_KEY, prefs.language);
      else safeStorageRemove(LANG_KEY);
    }
    if ('level' in patch) safeStorageSet(LEVEL_KEY, String(prefs.level));
    if ('rule' in patch) safeStorageSet(RULE_KEY, prefs.rule);
    if ('evalStrength' in patch) safeStorageSet(EVAL_STRENGTH_KEY, prefs.evalStrength);
  }

  function resetAllPrefs() {
    safeStorageRemove(PREFS_KEY);
    safeStorageRemove(LANG_KEY);
    safeStorageRemove(LEVEL_KEY);
    safeStorageRemove(RULE_KEY);
    safeStorageRemove(EVAL_STRENGTH_KEY);
  }

  // --- Global error recovery escape hatch ---
  let errorEscapeShown = false;
  function showErrorEscape(err) {
    if (errorEscapeShown) return;
    const msg = String((err && (err.message || err.reason || err)) || '');
    if (/AbortError|ResizeObserver loop/i.test(msg)) return;
    errorEscapeShown = true;
    const banner = el('errorEscapeBanner');
    if (banner) banner.hidden = false;
  }
  window.addEventListener('error', ev => {
    if (ev && ev.message === 'Script error.' && !ev.error) return;
    showErrorEscape(ev && (ev.error || ev.message));
  });
  window.addEventListener('unhandledrejection', ev => {
    showErrorEscape(ev && ev.reason);
  });

  // --- Language setup ---
  const languageEl = el('language');
  let langChoice = matchLanguage(new URLSearchParams(location.search).get('lang')) || prefs.language;
  el('version').textContent = RELEASE;
  languageEl.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) languageEl.add(new Option(text.name, code));

  function currentLang() {
    return langChoice || detectLanguage(navigator.languages, navigator.language);
  }
  function tr(key) {
    const t = messages[currentLang()] || messages.en;
    return t[key] || messages.en[key] || key;
  }

  // --- App state ---
  let mode = 'ai'; // 'ai' | 'local' | 'online' | 'study' | 'setup'
  let aiLevel = prefs.level;
  let humanColor = E.BLACK;
  let state = E.createState(prefs.rule);
  let aiThinking = false;
  let aiTimer = null;
  let evalOn = false;
  let evalLoading = false;
  let evalResults = [];
  let evalStrength = prefs.evalStrength;
  let showForbidden = prefs.showForbidden;
  let toastTimer = null;
  let toastFadeTimer = null;
  let lastActionEl = null;

  // Study mode state
  let studyGame = null;
  let studyStates = [];
  let studyPly = 0;
  let studyGuess = false;
  let studyEvalPausedByGuess = false;
  let studyAutoTimer = null;
  let studyCat = 'all';
  let studyReturnBackup = null;

  // Endgame setup state
  let setupBoard = new Uint8Array(E.CELLS);
  let setupTurn = E.BLACK;
  let setupRule = prefs.rule;
  let setupBrush = E.BLACK;
  let setupPrevMode = 'ai';
  let setupPrevState = null;

  // Dialog draft state for New Game
  let draftRule = prefs.rule;
  let draftSide = E.BLACK;

  // Online P2P & 2P Computer Assist state
  let pvpSession = null;
  let pvpRole = null; // 'host' | 'guest' | 'spectator'
  let pvpMyColor = E.BLACK;
  let pvpConnected = false;
  let pvpSpectatorCount = 0;
  let localAssistMode = 'off';
  let pvpAssistMode = 'off';
  let pendingConsent = null;

  function canUseEval() {
    if (mode === 'setup') return false;
    if (mode === 'ai' || mode === 'study') return true;
    if (mode === 'local') return P2P.canUseAssist(localAssistMode, state.turn);
    if (mode === 'online') {
      if (!pvpSession || !pvpConnected || pvpRole === 'spectator') return false;
      return P2P.canUseAssist(pvpAssistMode, pvpMyColor);
    }
    return false;
  }

  function assistLabel(m) {
    const norm = P2P.normalizeAssistMode(m);
    if (norm === 'both') return tr('assistBoth');
    if (norm === 'black') return tr('assistBlack');
    if (norm === 'white') return tr('assistWhite');
    return tr('assistOff');
  }

  function hideConsentBanner() {
    pendingConsent = null;
    el('pvpConsentBanner').hidden = true;
    el('pvpConsentText').textContent = '';
  }

  function showConsentBanner(req) {
    if (typeof req === 'string') {
      pendingConsent = { type: 'assist', assist: req };
    } else {
      pendingConsent = req;
    }
    if (pendingConsent.type === 'undo') {
      el('pvpConsentText').textContent = tr('undoReqPrompt');
    } else {
      el('pvpConsentText').textContent = tr('assistReqPrompt').replace('{mode}', assistLabel(pendingConsent.assist));
    }
    el('pvpConsentBanner').hidden = false;
  }

  function closeAllDialogs() {
    for (const d of document.querySelectorAll('dialog[open]')) {
      try { d.close(); } catch {}
    }
  }

  window.__gomokuCanUpdate = () => state.history.length === 0 && !pvpSession;

  // Track last clicked interactive element for anchored toast
  document.addEventListener('pointerdown', ev => {
    const btn = ev.target && ev.target.closest ? ev.target.closest('button, select') : null;
    if (btn) lastActionEl = btn;
  }, true);

  // --- Populate selects ---
  const levelSelect = el('levelSelect');
  for (let lv = 1; lv <= 6; lv++) {
    levelSelect.add(new Option('Lv.' + lv, String(lv)));
  }
  levelSelect.value = String(aiLevel);
  el('evalStrengthSelect').value = evalStrength;
  el('pvpRuleSelect').value = state.rule;
  el('pvpLocalRuleSelect').value = state.rule;

  // --- Anchored Top-Layer Toast (#appToast) ---
  function showToast(msg, opts = {}) {
    if (!msg) return;
    const toast = el('appToast');
    if (!toast) return;
    const prefix = opts.warn ? '⚠ ' : '✓ ';
    toast.textContent = prefix + msg;
    toast.classList.toggle('is-warn', Boolean(opts.warn));
    toast.classList.remove('is-leaving');
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    if (toastFadeTimer) { clearTimeout(toastFadeTimer); toastFadeTimer = null; }
    if (typeof toast.showPopover === 'function') {
      try {
        if (toast.matches(':popover-open')) toast.hidePopover();
        toast.showPopover();
      } catch {
        toast.classList.add('is-open');
      }
    } else {
      const openDialogs = document.querySelectorAll('dialog[open]');
      const host = openDialogs.length ? openDialogs[openDialogs.length - 1] : document.body;
      if (toast.parentNode !== host) host.appendChild(toast);
      toast.classList.add('is-open');
    }

    const target = opts.anchor || lastActionEl || document.activeElement;
    const rect = target && target.getBoundingClientRect ? target.getBoundingClientRect() : null;
    if (rect && (rect.width > 0 || rect.height > 0)) {
      toast.classList.add('anchored');
      const tw = toast.offsetWidth || 180;
      const th = toast.offsetHeight || 36;
      const vw = window.innerWidth || 360;
      const vh = window.innerHeight || 640;
      let left = rect.left + rect.width / 2 - tw / 2;
      left = Math.max(10, Math.min(vw - tw - 10, left));
      let top = rect.top - th - 8;
      if (top < 10) top = Math.min(vh - th - 10, rect.bottom + 8);
      toast.style.left = Math.round(left) + 'px';
      toast.style.top = Math.round(top) + 'px';
      toast.style.bottom = 'auto';
    } else {
      toast.classList.remove('anchored');
      toast.style.left = '';
      toast.style.top = '';
      toast.style.bottom = '';
    }

    const totalMs = opts.ms || 1800;
    const fadeLead = Math.min(220, Math.max(0, totalMs - 100));
    toastFadeTimer = setTimeout(() => {
      toast.classList.add('is-leaving');
      toastFadeTimer = null;
    }, totalMs - fadeLead);
    toastTimer = setTimeout(() => {
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
      toast.classList.remove('is-open', 'is-leaving');
      toastTimer = null;
    }, totalMs);
  }

  async function copyText(str, okMsg, anchorEl) {
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(str);
        copied = true;
      }
    } catch {}
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = str;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        const openDialogs = document.querySelectorAll('dialog[open]');
        const host = openDialogs.length ? openDialogs[openDialogs.length - 1] : document.body;
        host.appendChild(ta);
        ta.focus();
        ta.select();
        copied = Boolean(document.execCommand('copy'));
        ta.remove();
      } catch {}
    }
    if (copied && okMsg) showToast(okMsg, { anchor: anchorEl });
    return copied;
  }

  // --- SVG helpers ---
  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    }
    return node;
  }

  const PAD = 30;
  const STEP = 30; // 14 * 30 = 420, + 2*30 = 480
  const coordXY = (r, c) => ({ x: PAD + c * STEP, y: PAD + r * STEP });

  function renderBoard() {
    const svg = el('boardSvg');
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    const defs = svgEl('defs');
    const wood = svgEl('linearGradient', { id: 'woodBg', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
    wood.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#eccd92' }));
    wood.appendChild(svgEl('stop', { offset: '55%', 'stop-color': '#dfb874' }));
    wood.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#cfa159' }));
    defs.appendChild(wood);

    const blackGrad = svgEl('radialGradient', { id: 'blackStone', cx: '34%', cy: '30%', r: '68%' });
    blackGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#5c6066' }));
    blackGrad.appendChild(svgEl('stop', { offset: '38%', 'stop-color': '#232629' }));
    blackGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#0b0c0e' }));
    defs.appendChild(blackGrad);

    const whiteGrad = svgEl('radialGradient', { id: 'whiteStone', cx: '34%', cy: '28%', r: '70%' });
    whiteGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#ffffff' }));
    whiteGrad.appendChild(svgEl('stop', { offset: '65%', 'stop-color': '#ebe7dc' }));
    whiteGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#cfc8b8' }));
    defs.appendChild(whiteGrad);

    svg.appendChild(defs);

    // Board surface
    svg.appendChild(svgEl('rect', { x: 0, y: 0, width: 480, height: 480, rx: 10, fill: 'url(#woodBg)' }));

    // Grid lines
    const gridGroup = svgEl('g', { stroke: '#5a4122', 'stroke-width': 1.15, 'stroke-linecap': 'square' });
    const start = PAD, end = PAD + (E.SIZE - 1) * STEP;
    for (let i = 0; i < E.SIZE; i++) {
      const p = PAD + i * STEP;
      const sw = (i === 0 || i === E.SIZE - 1) ? 1.8 : 1.05;
      gridGroup.appendChild(svgEl('line', { x1: start, y1: p, x2: end, y2: p, 'stroke-width': sw }));
      gridGroup.appendChild(svgEl('line', { x1: p, y1: start, x2: p, y2: end, 'stroke-width': sw }));
    }
    svg.appendChild(gridGroup);

    // Edge coordinates
    const coordGroup = svgEl('g', {
      fill: '#6e512d',
      'font-size': 9.5,
      'font-family': 'system-ui, sans-serif',
      'text-anchor': 'middle',
      'dominant-baseline': 'central'
    });
    const cols = 'ABCDEFGHIJKLMNO';
    for (let i = 0; i < E.SIZE; i++) {
      const p = PAD + i * STEP;
      const tCol = svgEl('text', { x: p, y: 12 });
      tCol.textContent = cols[i];
      coordGroup.appendChild(tCol);
      const tRow = svgEl('text', { x: 12, y: p });
      tRow.textContent = String(E.SIZE - i);
      coordGroup.appendChild(tRow);
    }
    svg.appendChild(coordGroup);

    // Star points (hoshi)
    const starGroup = svgEl('g', { fill: '#4b3419' });
    for (const [r, c] of E.STAR_POINTS) {
      const { x, y } = coordXY(r, c);
      starGroup.appendChild(svgEl('circle', { cx: x, cy: y, r: 3.4 }));
    }
    svg.appendChild(starGroup);

    // Winning line highlight
    if (state.winLine && state.winLine.length >= 5) {
      const first = coordXY(state.winLine[0][0], state.winLine[0][1]);
      const last = coordXY(state.winLine[state.winLine.length - 1][0], state.winLine[state.winLine.length - 1][1]);
      svg.appendChild(svgEl('line', {
        x1: first.x, y1: first.y, x2: last.x, y2: last.y,
        stroke: '#f5b82e', 'stroke-width': 8, 'stroke-linecap': 'round', opacity: 0.65
      }));
    }

    // Faint red X on forbidden points for Black in Renju mode
    if (showForbidden && state.status === 'playing' && state.rule === E.RULES.RENJU && state.turn === E.BLACK) {
      const forb = E.getAllForbiddenPoints(state);
      const fg = svgEl('g', { stroke: '#b4352a', 'stroke-width': 2.0, 'stroke-linecap': 'round', opacity: 0.72, 'data-share-omit': '1' });
      for (const pt of forb) {
        const { x, y } = coordXY(pt.r, pt.c);
        const s = 5.2;
        fg.appendChild(svgEl('line', { x1: x - s, y1: y - s, x2: x + s, y2: y + s }));
        fg.appendChild(svgEl('line', { x1: x + s, y1: y - s, x2: x - s, y2: y + s }));
      }
      svg.appendChild(fg);
    }

    // Stones
    const stoneGroup = svgEl('g');
    const winSet = new Set((state.winLine || []).map(([r, c]) => r * E.SIZE + c));
    const lastMove = state.history.length > 0 ? state.history[state.history.length - 1] : null;

    for (let r = 0; r < E.SIZE; r++) {
      for (let c = 0; c < E.SIZE; c++) {
        const cell = state.board[r * E.SIZE + c];
        if (cell === E.EMPTY) continue;
        const { x, y } = coordXY(r, c);
        stoneGroup.appendChild(svgEl('circle', {
          cx: x + 1.2, cy: y + 1.8, r: 12.6, fill: 'rgba(28, 18, 6, 0.28)'
        }));
        const isWin = winSet.has(r * E.SIZE + c);
        stoneGroup.appendChild(svgEl('circle', {
          cx: x, cy: y, r: 12.6,
          fill: cell === E.BLACK ? 'url(#blackStone)' : 'url(#whiteStone)',
          stroke: isWin ? '#f5b82e' : (cell === E.WHITE ? '#9a9384' : '#0a0a0a'),
          'stroke-width': isWin ? 2.4 : 0.7
        }));
        if (lastMove && lastMove.r === r && lastMove.c === c) {
          stoneGroup.appendChild(svgEl('circle', {
            cx: x, cy: y, r: 3.4,
            fill: cell === E.BLACK ? '#f2c14e' : '#c64638'
          }));
        }
      }
    }
    svg.appendChild(stoneGroup);

    // Interactive click targets on empty cells (or all 225 cells in setup mode)
    const hitGroup = svgEl('g', { 'data-share-omit': '1' });
    for (let r = 0; r < E.SIZE; r++) {
      for (let c = 0; c < E.SIZE; c++) {
        if (mode !== 'setup' && state.board[r * E.SIZE + c] !== E.EMPTY) continue;
        const { x, y } = coordXY(r, c);
        const rect = svgEl('rect', {
          x: x - STEP / 2, y: y - STEP / 2, width: STEP, height: STEP,
          class: 'board-hit', 'data-r': r, 'data-c': c
        });
        rect.addEventListener('click', () => handleCellClick(r, c));
        hitGroup.appendChild(rect);
      }
    }
    svg.appendChild(hitGroup);

    // Move Evaluation circular badges (top 3) — clicking a badge plays that move!
    if (evalOn && state.status === 'playing' && evalResults.length > 0 && canUseEval()) {
      const eg = svgEl('g', { 'data-share-omit': '1' });
      evalResults.forEach((ev, idx) => {
        if (state.board[ev.r * E.SIZE + ev.c] !== E.EMPTY) return;
        const { x, y } = coordXY(ev.r, ev.c);
        const bg = ev.forcedWin ? '#1f7a4c' : (idx === 0 ? '#2b6e52' : (idx === 1 ? '#487d8a' : '#7b7466'));
        const g = svgEl('g', { class: 'eval-badge-hit' });
        g.appendChild(svgEl('circle', {
          cx: x, cy: y, r: 12.2, fill: bg, opacity: 0.94, stroke: '#ffffff', 'stroke-width': 1.3
        }));
        const label = svgEl('text', {
          x, y: y + 0.5, fill: '#ffffff', 'font-size': ev.forcedWin ? 7.8 : 8.5, 'font-weight': 700,
          'text-anchor': 'middle', 'dominant-baseline': 'central', 'pointer-events': 'none'
        });
        label.textContent = ev.forcedWin ? tr('forcedWinTag') : (ev.winPct + '%');
        g.appendChild(label);
        g.addEventListener('click', () => handleCellClick(ev.r, ev.c));
        eg.appendChild(g);
      });
      svg.appendChild(eg);
    }
  }

  // --- Scrollable Interactive Move Log ---
  function renderMoveLog() {
    const logEl = el('moveLog');
    while (logEl.firstChild) logEl.removeChild(logEl.firstChild);

    const played = state.history;
    const future = [];
    for (let i = state.redoStack.length - 1; i >= 0; i--) future.push(state.redoStack[i]);
    const total = played.length + future.length;

    if (total === 0) {
      const empty = document.createElement('span');
      empty.className = 'move-log-empty';
      empty.textContent = tr('moveLogEmpty');
      logEl.appendChild(empty);
      return;
    }

    const canJump = !aiThinking && mode !== 'online';

    const startChip = document.createElement('button');
    startChip.type = 'button';
    startChip.className = 'move-chip' + (played.length === 0 ? ' active' : '');
    startChip.textContent = tr('moveLogStart');
    startChip.disabled = !canJump;
    startChip.onclick = () => jumpToPly(0);
    logEl.appendChild(startChip);

    let activeChip = played.length === 0 ? startChip : null;

    for (let i = 0; i < total; i++) {
      const m = i < played.length ? played[i] : future[i - played.length];
      const ply = i + 1;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'move-chip' +
        (ply === played.length ? ' active' : '') +
        (ply > played.length ? ' is-future' : '');
      chip.disabled = !canJump;

      const dot = document.createElement('span');
      dot.className = 'chip-dot ' + (m.color === E.BLACK ? 'black' : 'white');
      chip.appendChild(dot);

      const txt = document.createTextNode(ply + '. ' + E.coordLabel(m.r, m.c));
      chip.appendChild(txt);
      chip.onclick = () => jumpToPly(ply);
      logEl.appendChild(chip);

      if (ply === played.length) activeChip = chip;
    }

    if (activeChip && typeof activeChip.scrollIntoView === 'function') {
      activeChip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  function jumpToPly(targetPly) {
    if (aiThinking || mode === 'online') return;
    cancelAI();
    const cur = state.history.length;
    if (targetPly === cur) return;
    while (state.history.length > targetPly) {
      if (!E.undoMove(state)) break;
    }
    while (state.history.length < targetPly) {
      if (!E.redoMove(state)) break;
    }
    renderAll();
  }

  function updateStatus() {
    // Toggle bars per mode
    el('playBar').hidden = (mode === 'study' || mode === 'setup');
    el('moveLog').hidden = (mode === 'study' || mode === 'setup');
    el('studyBar').hidden = mode !== 'study';
    el('setupBar').hidden = mode !== 'setup';

    // Mode badge shows mode + Free/Renju rule
    const ruleTxt = state.rule === E.RULES.RENJU ? tr('ruleRenju') : tr('ruleFree');
    const modeBadge = el('modeBadge');
    if (mode === 'online' && pvpSession) {
      const roleTxt = pvpRole === 'spectator'
        ? tr('pvpSpectating')
        : ('#' + pvpSession.roomCode);
      modeBadge.textContent = roleTxt + ' · ' + ruleTxt;
      modeBadge.className = 'mode-badge is-pvp';
    } else if (mode === 'study') {
      modeBadge.textContent = tr('modeStudy') + ' · ' + ruleTxt;
      modeBadge.className = 'mode-badge' + (state.rule === E.RULES.RENJU ? ' is-renju' : '');
    } else if (mode === 'setup') {
      modeBadge.textContent = tr('modeSetup') + ' · ' + ruleTxt;
      modeBadge.className = 'mode-badge' + (state.rule === E.RULES.RENJU ? ' is-renju' : '');
    } else if (mode === 'local') {
      modeBadge.textContent = tr('modeLocal') + ' · ' + ruleTxt;
      modeBadge.className = 'mode-badge' + (state.rule === E.RULES.RENJU ? ' is-renju' : '');
    } else {
      modeBadge.textContent = tr('modeAi') + ' · ' + ruleTxt;
      modeBadge.className = 'mode-badge' + (state.rule === E.RULES.RENJU ? ' is-renju' : '');
    }

    const evalAllowed = canUseEval();
    if (!evalAllowed && evalOn && mode === 'online') evalOn = false;

    el('levelSelect').hidden = mode !== 'ai';
    el('swapBtn').disabled = aiThinking || mode !== 'ai';
    el('evalSlot').hidden = mode === 'online' && pvpRole === 'spectator';
    el('playBar').classList.toggle('eval-open', evalOn && evalAllowed);

    el('localAssistSelect').hidden = mode !== 'local';
    el('localAssistSelect').value = localAssistMode;
    el('pvpRulesBtn').hidden = !(mode === 'online' && pvpSession && pvpRole !== 'spectator');
    el('pvpMidAssistRow').hidden = pvpRole === 'spectator';
    el('pvpMidAssistSelect').value = pvpAssistMode;

    const forbBtn = el('forbiddenToggleBtn');
    forbBtn.hidden = state.rule !== E.RULES.RENJU || mode === 'setup';
    forbBtn.classList.toggle('active', showForbidden);

    // Show "▶ Let AI move" when reviewing history (or after swap/undo) on AI's turn
    const canResumeAi = mode === 'ai' && state.status === 'playing' && !aiThinking && state.turn !== humanColor;
    el('resumeAiBtn').hidden = !canResumeAi;
    el('backToStudyBtn').hidden = !(mode === 'ai' && studyReturnBackup);
    const showWinShare = (state.status === 'win' && mode !== 'setup') ||
      (mode === 'study' && studyGuess && studyStates.length > 1 && studyPly === studyStates.length - 1);
    if (el('winShareBtn')) el('winShareBtn').hidden = !showWinShare;

    const dot = el('turnDot');
    const st = el('statusText');
    if (state.status === 'win') {
      dot.className = 'stone-dot ' + (state.winner === E.BLACK ? 'black' : 'white');
      st.textContent = state.winner === E.BLACK ? tr('winBlack') : tr('winWhite');
    } else if (state.status === 'draw') {
      dot.className = 'stone-dot white';
      st.textContent = tr('drawGame');
    } else if (aiThinking) {
      dot.className = 'stone-dot ' + (state.turn === E.BLACK ? 'black' : 'white');
      st.textContent = tr('aiThinking');
    } else if (mode === 'online' && pvpSession && pvpRole !== 'spectator') {
      dot.className = 'stone-dot ' + (state.turn === E.BLACK ? 'black' : 'white');
      const turnLabel = state.turn === E.BLACK ? tr('turnBlack') : tr('turnWhite');
      const specTxt = pvpSpectatorCount > 0 ? ' · ' + tr('pvpSpectators') + ' ' + pvpSpectatorCount : '';
      st.textContent = turnLabel + specTxt;
    } else {
      dot.className = 'stone-dot ' + (state.turn === E.BLACK ? 'black' : 'white');
      st.textContent = state.turn === E.BLACK ? tr('turnBlack') : tr('turnWhite');
    }

    const totalPlies = state.history.length + state.redoStack.length;
    const metaEl = el('statusMeta');
    if (evalLoading && evalOn && evalAllowed) {
      const info = typeof AI.getEngineInfo === 'function' ? AI.getEngineInfo() : null;
      metaEl.textContent = (info && !info.ready) ? tr('evalLoadingWasm') : tr('evalLoading');
      metaEl.classList.add('is-loading');
    } else {
      metaEl.classList.remove('is-loading');
      metaEl.textContent = state.redoStack.length > 0
        ? (state.history.length + ' / ' + totalPlies)
        : (tr('movesCount') + ' ' + state.history.length);
    }

    el('undoBtn').disabled = aiThinking || state.history.length === 0 || (mode === 'online' && pvpRole === 'spectator');
    el('redoBtn').disabled = aiThinking || state.redoStack.length === 0 || mode === 'online';
    el('evalBtn').setAttribute('aria-pressed', (evalOn && evalAllowed) ? 'true' : 'false');
    el('evalBtn').classList.toggle('is-loading', Boolean(evalLoading && evalOn && evalAllowed));
    el('evalBtn').setAttribute('aria-busy', (evalLoading && evalOn && evalAllowed) ? 'true' : 'false');
    if (el('studyEvalBtn')) {
      el('studyEvalBtn').disabled = mode === 'study' && studyGuess;
      el('studyEvalBtn').classList.toggle('is-loading', Boolean(evalLoading && evalOn && evalAllowed));
      el('studyEvalBtn').setAttribute('aria-busy', (evalLoading && evalOn && evalAllowed) ? 'true' : 'false');
    }
    syncEvalBar();
    syncReviewStrip();
  }

  function syncEvalBar() {
    const bar = el('evalBar');
    const fill = el('evalBarFill');
    if (!bar || !fill) return;
    const show = evalOn && state.status === 'playing' && canUseEval() && !(mode === 'study' && studyGuess) && mode !== 'setup';
    bar.hidden = !show;
    if (!show) return;
    let blackPct = 50;
    if (evalResults && evalResults.length > 0 && typeof evalResults[0].winPct === 'number') {
      const sidePct = Math.max(1, Math.min(99, evalResults[0].winPct));
      blackPct = state.turn === E.BLACK ? sidePct : (100 - sidePct);
    }
    const isWide = window.matchMedia && window.matchMedia('(min-width: 720px) and (orientation: landscape)').matches;
    if (isWide) {
      fill.style.width = '100%';
      fill.style.height = `${blackPct}%`;
    } else {
      fill.style.height = '100%';
      fill.style.width = `${blackPct}%`;
    }
    const lbl = tr('evalBarLabel').replace('{pct}', String(Math.round(blackPct)));
    bar.setAttribute('title', lbl);
    bar.setAttribute('aria-label', lbl);
  }

  let reviewScanning = false;
  let reviewAbort = null;
  function syncReviewStrip() {
    const strip = el('reviewStrip');
    const btn = el('reviewMistakesBtn');
    if (!strip || !btn) return;
    const eligible = mode === 'ai' && (state.status === 'win' || state.status === 'draw') && state.history.length >= 4;
    strip.hidden = !eligible;
    if (!eligible && el('reviewResults')) {
      el('reviewResults').hidden = true;
      if (el('reviewCloseBtn')) el('reviewCloseBtn').hidden = true;
      if (el('reviewProgressText')) el('reviewProgressText').hidden = true;
    }
  }

  async function runPostgameReview() {
    if (reviewScanning) return;
    if (reviewAbort) reviewAbort.abort();
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : { signal: { aborted: false }, abort() { this.signal.aborted = true; } };
    reviewAbort = ac;
    reviewScanning = true;
    const prog = el('reviewProgressText');
    const resBox = el('reviewResults');
    const closeBtn = el('reviewCloseBtn');
    const listEl = el('reviewList');
    const chartEl = el('reviewChart');
    const scanBtn = el('reviewMistakesBtn');
    if (scanBtn) scanBtn.disabled = true;
    const baseState = E.cloneState(state);
    while (baseState.history.length > 0) E.undoMove(baseState);
    const total = state.history.length;
    if (prog) { prog.hidden = false; prog.textContent = tr('reviewScanning').replace('{i}', '0').replace('{n}', String(total)); }
    if (resBox) resBox.hidden = true;

    try {
      const cur = E.cloneState(baseState);
      const winCurve = [];
      const drops = [];
      for (let i = 0; i < total; i++) {
        if (ac.signal.aborted) return;
        const m = state.history[i];
        const snapBefore = E.cloneState(cur);
        const beforeRes = await AI.evaluateMovesAsync(snapBefore, 1, { profile: 'fast', timeMs: 140, opponentLevel: 6, signal: ac.signal });
        if (ac.signal.aborted) return;
        const bestSidePct = beforeRes && beforeRes[0] ? beforeRes[0].winPct : 50;
        const bestMoveCoord = beforeRes && beforeRes[0] ? E.coordLabel(beforeRes[0].r, beforeRes[0].c) : E.coordLabel(m.r, m.c);
        const beforeBlackPct = snapBefore.turn === E.BLACK ? bestSidePct : (100 - bestSidePct);
        if (i === 0) winCurve.push(beforeBlackPct);

        const moveCoord = E.coordLabel(m.r, m.c);
        const turnColor = cur.turn;
        const boardSnap = Array.from(cur.board);
        E.applyMove(cur, m.r, m.c);
        let afterBlackPct = 50;
        if (cur.status === 'win') afterBlackPct = cur.winner === E.BLACK ? 99 : 1;
        else if (cur.status === 'draw') afterBlackPct = 50;
        else {
          const afterRes = await AI.evaluateMovesAsync(E.cloneState(cur), 1, { profile: 'fast', timeMs: 140, opponentLevel: 6, signal: ac.signal });
          if (ac.signal.aborted) return;
          const afterOppPct = afterRes && afterRes[0] ? afterRes[0].winPct : 50;
          afterBlackPct = cur.turn === E.BLACK ? afterOppPct : (100 - afterOppPct);
        }
        winCurve.push(afterBlackPct);
        if (turnColor === humanColor) {
          const drop = turnColor === E.BLACK ? (beforeBlackPct - afterBlackPct) : (afterBlackPct - beforeBlackPct);
          if (drop >= 8) {
            drops.push({ ply: i, moveCoord, drop: Math.round(drop), setup: boardSnap, turn: turnColor, rule: cur.rule, bestMoveCoord });
          }
        }
        if (prog) prog.textContent = tr('reviewScanning').replace('{i}', String(i + 1)).replace('{n}', String(total));
      }

      drops.sort((a, b) => b.drop - a.drop);
      const top3 = drops.slice(0, 3);
      for (const d of top3) {
        saveMistakeEntry({
          id: `m-${d.ply}-${d.bestMoveCoord}`,
          cat: 'mistakes',
          title: { en: `#${d.ply + 1} ${d.moveCoord} (−${d.drop}%)`, 'zh-TW': `第 ${d.ply + 1} 步 ${d.moveCoord}（−${d.drop}%）` },
          note: { en: `Best: ${d.bestMoveCoord}`, 'zh-TW': `建議著點：${d.bestMoveCoord}` },
          rule: d.rule,
          setup: d.setup,
          turn: d.turn,
          moves: [d.bestMoveCoord]
        });
      }

      if (chartEl && winCurve.length > 1) {
        while (chartEl.firstChild) chartEl.removeChild(chartEl.firstChild);
        chartEl.appendChild(svgEl('line', { x1: 0, y1: 22, x2: 280, y2: 22, stroke: 'var(--line)', 'stroke-width': 1, 'stroke-dasharray': '4 3' }));
        const pts = winCurve.map((pct, idx) => {
          const x = (idx / Math.max(1, winCurve.length - 1)) * 280;
          const y = 4 + ((100 - Math.max(0, Math.min(100, pct))) / 100) * 36;
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        }).join(' ');
        chartEl.appendChild(svgEl('polyline', { fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2, points: pts }));
      }
      if (listEl) {
        while (listEl.firstChild) listEl.removeChild(listEl.firstChild);
        if (top3.length === 0) {
          const empty = document.createElement('span');
          empty.className = 'muted';
          empty.textContent = tr('reviewNone');
          listEl.appendChild(empty);
        } else {
          for (const d of top3) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'review-mistake-btn';
            b.textContent = tr('reviewMistakeItem').replace('{ply}', String(d.ply + 1)).replace('{move}', d.moveCoord).replace('{drop}', String(d.drop));
            b.onclick = () => {
              evalOn = true;
              jumpToPly(d.ply);
            };
            listEl.appendChild(b);
          }
        }
      }
      if (resBox) resBox.hidden = false;
      if (closeBtn) closeBtn.hidden = false;
      if (prog) prog.hidden = true;
    } finally {
      reviewScanning = false;
      if (scanBtn) scanBtn.disabled = false;
    }
  }

  function evalBudgetMs() {
    if (evalStrength === 'fast') return 450;
    if (evalStrength === 'ultra') return 2200;
    return 1100;
  }

  let aiAbort = null;
  let aiSeq = 0;
  let evalAbort = null;
  let evalSeq = 0;

  function cancelEval() {
    evalSeq++;
    evalLoading = false;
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
    evalLoading = true;
    AI.evaluateMovesAsync(snapshot, 6, {
      timeMs: evalBudgetMs(),
      profile: evalStrength,
      opponentLevel: oppLevel,
      signal: ac.signal
    }).then(res => {
      if (seq !== evalSeq || ac.signal.aborted || !evalOn || aiThinking || !canUseEval()) return;
      evalLoading = false;
      if (E.positionKey(state) !== snapKey) {
        updateStatus();
        return;
      }
      evalResults = Array.isArray(res) ? res : [];
      updateStatus();
      renderBoard();
    }).catch(() => {
      if (seq !== evalSeq || ac.signal.aborted) return;
      evalLoading = false;
      updateStatus();
      showToast(tr('evalFailed'), { warn: true });
    });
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
  }

  function handleCellClick(r, c) {
    if (mode === 'setup') {
      const idx = E.idxOf(r, c);
      setupBoard[idx] = setupBoard[idx] === setupBrush ? E.EMPTY : setupBrush;
      state = E.loadCustomPosition(setupBoard, setupTurn, setupRule);
      renderAll();
      return;
    }

    if (mode === 'study') {
      if (!studyGuess || studyPly >= studyStates.length - 1 || !studyGame) return;
      const expected = String(studyGame.moves[studyPly] || '').toUpperCase();
      const clicked = E.coordLabel(r, c);
      if (clicked === expected) {
        stopStudyAuto();
        setStudyPly(studyPly + 1);
        el('studyStatus').textContent = tr('studyGuessRight');
        return;
      }
      const curState = studyStates[studyPly];
      const expectedStudy = studyGame;
      const expectedPly = studyPly;
      const boardSnap = Array.from(curState.board);
      const turnColor = curState.turn;
      const ruleNow = curState.rule;
      (async () => {
        let isGood = false;
        try {
          const ePt = E.parseCoord(expected);
          const sUser = E.cloneState(curState);
          const sBook = E.cloneState(curState);
          const okU = E.applyMove(sUser, r, c).ok;
          const okB = ePt && E.applyMove(sBook, ePt.r, ePt.c).ok;
          if (okU && okB) {
            const rUser = sUser.status === 'win' ? [{ winPct: 1 }] : await AI.evaluateMovesAsync(sUser, 1, { profile: 'fast', timeMs: 140, opponentLevel: 6 });
            const rBook = sBook.status === 'win' ? [{ winPct: 1 }] : await AI.evaluateMovesAsync(sBook, 1, { profile: 'fast', timeMs: 140, opponentLevel: 6 });
            const userPct = 100 - (rUser && rUser[0] ? rUser[0].winPct : 50);
            const bookPct = 100 - (rBook && rBook[0] ? rBook[0].winPct : 50);
            if (userPct >= bookPct - 3) isGood = true;
          }
        } catch {}
        if (mode !== 'study' || !studyGuess || studyGame !== expectedStudy || studyPly !== expectedPly) return;
        if (isGood) {
          stopStudyAuto();
          setStudyPly(studyPly + 1);
          el('studyStatus').textContent = tr('studyGuessGood').replace('{move}', clicked).replace('{main}', expected);
        } else {
          saveMistakeEntry({
            id: `g-${studyGame.id || 'c'}-${expectedPly}`,
            cat: 'mistakes',
            title: { en: `${Classics.getTitle(studyGame, 'en')} · #${expectedPly + 1}`, 'zh-TW': `${Classics.getTitle(studyGame, 'zh-TW')} · 第 ${expectedPly + 1} 步` },
            note: { en: `Expected: ${expected}`, 'zh-TW': `原譜著點：${expected}` },
            rule: ruleNow,
            setup: boardSnap,
            turn: turnColor,
            moves: [expected]
          });
          el('studyStatus').textContent = tr('studyGuessWrong');
        }
      })();
      return;
    }

    if (aiThinking || state.status !== 'playing') return;
    if (mode === 'online') {
      if (!pvpSession || !pvpConnected || pvpRole === 'spectator') return;
      if (state.turn !== pvpMyColor) return;
    } else if (mode === 'ai' && state.turn !== humanColor) {
      // Allow playing from a reviewed historical position on AI's turn by switching human side? No, let user click board directly to branch!
      // If reviewing history (redoStack > 0), allow branching freely; otherwise wait for AI.
      if (state.redoStack.length === 0) return;
    }

    const plyBefore = state.history.length;
    const colorBefore = state.turn;
    const res = E.applyMove(state, r, c);
    if (!res.ok) {
      if (res.reason === 'overline') showToast(tr('forbiddenOverline'), { warn: true });
      else if (res.reason === 'double-four') showToast(tr('forbiddenDoubleFour'), { warn: true });
      else if (res.reason === 'double-three') showToast(tr('forbiddenDoubleThree'), { warn: true });
      return;
    }

    if (mode === 'online' && pvpSession) {
      const pkt = { type: 'move', ply: plyBefore, r, c, color: colorBefore };
      pvpSession.send(pkt);
      if (pvpRole === 'host') pvpSession.sendToSpectators(pkt);
    }

    renderAll();
    if (mode === 'ai' && state.status === 'playing' && state.turn !== humanColor) {
      triggerAI();
    }
  }

  function startNewGame(ruleOverride) {
    cancelAI();
    stopStudyAuto();
    studyReturnBackup = null;
    if (mode === 'study' || mode === 'setup') mode = 'ai';
    const nextRule = ruleOverride || state.rule;
    savePrefs({ rule: nextRule });
    state = E.createState(nextRule);
    el('pvpRuleSelect').value = state.rule;
    el('pvpLocalRuleSelect').value = state.rule;

    if (mode === 'online' && pvpSession && pvpConnected && pvpRole !== 'spectator') {
      const pkt = { type: 'newgame', rule: state.rule };
      pvpSession.send(pkt);
      if (pvpRole === 'host') pvpSession.sendToSpectators(pkt);
    }

    renderAll();
    if (mode === 'ai' && state.turn !== humanColor) triggerAI();
  }

  // --- Joined Action Bar Controls ---
  el('undoBtn').onclick = () => {
    if (aiThinking || state.history.length === 0) return;
    if (mode === 'online') {
      if (!pvpSession || !pvpConnected || pvpRole === 'spectator') return;
      pvpSession.send({ type: 'undo_req', ply: state.history.length });
      showToast(tr('undoReqSent'), { anchor: el('undoBtn') });
      return;
    }
    if (mode === 'ai') {
      E.undoMove(state);
      if (state.history.length > 0 && state.turn !== humanColor) E.undoMove(state);
    } else {
      E.undoMove(state);
    }
    renderAll();
  };

  el('redoBtn').onclick = () => {
    if (aiThinking || state.redoStack.length === 0 || mode === 'online') return;
    E.redoMove(state);
    if (mode === 'ai' && state.redoStack.length > 0 && state.turn !== humanColor) {
      E.redoMove(state);
    }
    renderAll();
  };

  el('swapBtn').onclick = () => {
    if (mode !== 'ai' || aiThinking) return;
    humanColor = E.oppOf(humanColor);
    renderAll();
    if (state.status === 'playing' && state.turn !== humanColor) triggerAI();
  };

  el('resumeAiBtn').onclick = () => {
    triggerAI();
  };

  if (el('winShareBtn')) {
    el('winShareBtn').onclick = () => openShareDialog();
  }

  el('evalBtn').onclick = () => {
    if (!canUseEval()) {
      showToast(tr('assistLockedToast'), { warn: true, anchor: el('evalBtn') });
      return;
    }
    evalOn = !evalOn;
    renderAll();
  };

  el('localAssistSelect').onchange = () => {
    localAssistMode = P2P.normalizeAssistMode(el('localAssistSelect').value);
    el('pvpLocalAssistSelect').value = localAssistMode;
    if (!canUseEval()) evalOn = false;
    renderAll();
  };

  el('pvpRulesBtn').onclick = () => openPvpModal();

  el('evalStrengthSelect').onchange = () => {
    evalStrength = el('evalStrengthSelect').value || 'deep';
    savePrefs({ evalStrength });
    if (evalOn) renderAll();
  };

  el('forbiddenToggleBtn').onclick = () => {
    showForbidden = !showForbidden;
    savePrefs({ showForbidden });
    renderAll();
  };

  levelSelect.onchange = () => {
    const lv = Number(levelSelect.value);
    aiLevel = Number.isInteger(lv) && lv >= 1 && lv <= 6 ? lv : 4;
    savePrefs({ level: aiLevel });
    if (evalOn && mode === 'ai') renderAll();
  };

  // --- New Game Dialog ---
  const newGameDialog = el('newGameDialog');
  function syncNewGameDialog() {
    el('optRuleFree').setAttribute('aria-pressed', draftRule === E.RULES.FREE ? 'true' : 'false');
    el('optRuleRenju').setAttribute('aria-pressed', draftRule === E.RULES.RENJU ? 'true' : 'false');
    el('optSideBlack').setAttribute('aria-pressed', draftSide === E.BLACK ? 'true' : 'false');
    el('optSideWhite').setAttribute('aria-pressed', draftSide === E.WHITE ? 'true' : 'false');
    el('newGameSideRow').hidden = mode !== 'ai';
  }

  el('newGameQuickBtn').onclick = () => {
    draftRule = state.rule;
    draftSide = humanColor;
    syncNewGameDialog();
    newGameDialog.showModal();
  };
  el('optRuleFree').onclick = () => { draftRule = E.RULES.FREE; syncNewGameDialog(); };
  el('optRuleRenju').onclick = () => { draftRule = E.RULES.RENJU; syncNewGameDialog(); };
  el('optSideBlack').onclick = () => { draftSide = E.BLACK; syncNewGameDialog(); };
  el('optSideWhite').onclick = () => { draftSide = E.WHITE; syncNewGameDialog(); };
  el('newGameBtn').onclick = () => {
    if (mode === 'ai') humanColor = draftSide;
    newGameDialog.close();
    startNewGame(draftRule);
  };

  // --- Modes Dialog ---
  const modesDialog = el('modesDialog');
  el('menuBtn').onclick = () => modesDialog.showModal();
  el('soloAiBtn').onclick = () => {
    modesDialog.close();
    leavePvp();
    stopStudyAuto();
    studyReturnBackup = null;
    mode = 'ai';
    startNewGame(state.rule);
  };
  el('pvpModeBtn').onclick = () => {
    modesDialog.close();
    stopStudyAuto();
    openPvpModal();
  };
  el('studyLibraryBtn').onclick = () => {
    modesDialog.close();
    openStudyDialog();
  };
  el('endgameBtn').onclick = () => {
    modesDialog.close();
    enterSetupMode();
  };
  el('ioModeBtn').onclick = () => {
    modesDialog.close();
    openIoDialog();
  };
  if (el('notationModeBtn')) {
    el('notationModeBtn').onclick = () => {
      modesDialog.close();
      openShareDialog();
    };
  }

  // --- Study Mode (名局打譜) ---
  const studyDialog = el('studyDialog');

  function stopStudyAuto() {
    if (studyAutoTimer) { clearInterval(studyAutoTimer); studyAutoTimer = null; }
    const btn = el('studyPlayBtn');
    if (btn) btn.setAttribute('aria-pressed', 'false');
    const lbl = el('studyPlayLabel');
    if (lbl) lbl.textContent = tr('studyPlay');
  }

  function setStudyPly(nextPly) {
    if (!studyStates.length) return;
    studyPly = Math.max(0, Math.min(studyStates.length - 1, nextPly));
    state = E.cloneState(studyStates[studyPly]);
    renderAll();
  }

  function loadStudyGame(game, initialPly = 0) {
    stopStudyAuto();
    cancelAI();
    if (mode === 'online') leavePvp();
    studyGame = game;
    studyGuess = false;
    studyReturnBackup = null;
    el('studyStatus').textContent = '';

    const rule = game.rule === E.RULES.RENJU ? E.RULES.RENJU : E.RULES.FREE;
    let cur = game.setup
      ? E.loadCustomPosition(game.setup, game.turn || E.BLACK, rule)
      : E.createState(rule);
    if (!cur) cur = E.createState(rule);

    studyStates = [E.cloneState(cur)];
    for (let i = 0; i < game.moves.length; i++) {
      const pt = E.parseCoord(game.moves[i]);
      if (!pt) break;
      const res = E.applyMove(cur, pt.r, pt.c);
      if (!res.ok) break;
      studyStates.push(E.cloneState(cur));
    }

    mode = 'study';
    if (studyDialog.open) studyDialog.close();
    setStudyPly(initialPly);
  }

  function renderStudyBar() {
    if (!studyGame) return;
    const lang = currentLang();
    el('studyTitle').textContent = Classics.getTitle(studyGame, lang);
    const note = Classics.getNote(studyGame, lang);
    const noteEl = el('studyNote');
    noteEl.textContent = note;
    noteEl.hidden = !note;

    const movesBox = el('studyMoves');
    while (movesBox.firstChild) movesBox.removeChild(movesBox.firstChild);

    const startChip = document.createElement('button');
    startChip.type = 'button';
    startChip.className = 'move-chip' + (studyPly === 0 ? ' active' : '');
    startChip.textContent = tr('studyStartChip');
    startChip.onclick = () => { stopStudyAuto(); el('studyStatus').textContent = ''; setStudyPly(0); };
    movesBox.appendChild(startChip);

    let activeChip = studyPly === 0 ? startChip : null;
    for (let i = 1; i < studyStates.length; i++) {
      const st = studyStates[i];
      const m = st.history[st.history.length - 1];
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'move-chip' + (i === studyPly ? ' active' : '');
      const dot = document.createElement('span');
      dot.className = 'chip-dot ' + (m.color === E.BLACK ? 'black' : 'white');
      chip.appendChild(dot);
      chip.appendChild(document.createTextNode(i + '. ' + E.coordLabel(m.r, m.c)));
      chip.onclick = () => {
        stopStudyAuto();
        el('studyStatus').textContent = '';
        setStudyPly(i);
      };
      movesBox.appendChild(chip);
      if (i === studyPly) activeChip = chip;
    }

    el('studyFirstBtn').disabled = studyPly === 0;
    el('studyPrevBtn').disabled = studyPly === 0;
    el('studyNextBtn').disabled = studyPly >= studyStates.length - 1;
    el('studyEvalBtn').setAttribute('aria-pressed', evalOn ? 'true' : 'false');
    el('studyGuessBtn').setAttribute('aria-pressed', studyGuess ? 'true' : 'false');

    if (activeChip && typeof activeChip.scrollIntoView === 'function') {
      try { activeChip.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch {}
    }
  }

  function renderStudyLibrary() {
    const lang = currentLang();
    const catsEl = el('studyCats');
    while (catsEl.firstChild) catsEl.removeChild(catsEl.firstChild);
    const mistakeList = loadMistakes();
    const cats = [
      ['all', tr('studyCatAll')],
      ['opening', tr('studyCatOpening')],
      ['tactic', tr('studyCatTactic')],
      ['endgame', tr('studyCatEndgame')],
      ['mistakes', tr('cat_mistakes') + ' (' + mistakeList.length + ')']
    ];
    for (const [key, label] of cats) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pill-btn';
      btn.setAttribute('aria-pressed', String(studyCat === key));
      btn.textContent = label;
      btn.onclick = () => { studyCat = key; renderStudyLibrary(); };
      catsEl.appendChild(btn);
    }

    const q = (el('studySearch').value || '').trim().toLowerCase();
    const listEl = el('studyList');
    while (listEl.firstChild) listEl.removeChild(listEl.firstChild);

    const sourceGames = studyCat === 'mistakes' ? mistakeList : Classics.GAMES;
    if (studyCat === 'mistakes' && mistakeList.length === 0) {
      const emptyP = document.createElement('p');
      emptyP.className = 'muted';
      emptyP.textContent = tr('mistakesEmpty');
      listEl.appendChild(emptyP);
    }
    const getGameTitle = g => (g && g.title && typeof g.title === 'object') ? (g.title[lang] || g.title['zh-TW'] || g.title.en || g.id) : Classics.getTitle(g, lang);
    const getGameNote = g => (g && g.note && typeof g.note === 'object') ? (g.note[lang] || g.note['zh-TW'] || g.note.en || '') : Classics.getNote(g, lang);

    for (const g of sourceGames) {
      if (studyCat !== 'all' && studyCat !== 'mistakes' && g.cat !== studyCat) continue;
      const title = getGameTitle(g);
      const note = getGameNote(g);
      if (q && !title.toLowerCase().includes(q) && !note.toLowerCase().includes(q) && !String(g.id || '').includes(q)) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'study-item';
      const strong = document.createElement('strong');
      strong.textContent = title;
      const span = document.createElement('span');
      span.textContent = note;
      btn.appendChild(strong);
      btn.appendChild(span);
      btn.onclick = () => loadStudyGame(g);
      listEl.appendChild(btn);
    }
  }

  function openStudyDialog() {
    el('studySearch').placeholder = tr('studySearchPlaceholder');
    renderStudyLibrary();
    studyDialog.showModal();
  }

  el('studySearch').oninput = () => renderStudyLibrary();
  el('studyFirstBtn').onclick = () => { stopStudyAuto(); el('studyStatus').textContent = ''; setStudyPly(0); };
  el('studyPrevBtn').onclick = () => { stopStudyAuto(); el('studyStatus').textContent = ''; setStudyPly(studyPly - 1); };
  el('studyNextBtn').onclick = () => { stopStudyAuto(); el('studyStatus').textContent = ''; setStudyPly(studyPly + 1); };
  el('studyPlayBtn').onclick = () => {
    if (studyAutoTimer) {
      stopStudyAuto();
      return;
    }
    if (studyPly >= studyStates.length - 1) setStudyPly(0);
    el('studyPlayBtn').setAttribute('aria-pressed', 'true');
    el('studyPlayLabel').textContent = tr('studyPause');
    studyAutoTimer = setInterval(() => {
      if (mode !== 'study' || studyPly >= studyStates.length - 1) {
        stopStudyAuto();
        return;
      }
      setStudyPly(studyPly + 1);
    }, 1100);
  };
  el('studyEvalBtn').onclick = () => {
    if (mode === 'study' && studyGuess) return;
    evalOn = !evalOn;
    renderAll();
  };
  el('studyGuessBtn').onclick = () => {
    studyGuess = !studyGuess;
    if (studyGuess) {
      stopStudyAuto();
      if (evalOn) { studyEvalPausedByGuess = true; evalOn = false; cancelEval(); evalResults = []; }
    } else if (studyEvalPausedByGuess) {
      evalOn = true;
      studyEvalPausedByGuess = false;
    }
    el('studyStatus').textContent = studyGuess ? tr('studyGuessPrompt') : '';
    renderAll();
  };
  el('studyTakeoverBtn').onclick = () => {
    if (!studyGame || !studyStates.length) return;
    stopStudyAuto();
    if (studyEvalPausedByGuess) { evalOn = true; studyEvalPausedByGuess = false; }
    studyGuess = false;
    studyReturnBackup = { game: studyGame, ply: studyPly };
    state = E.cloneState(studyStates[studyPly]);
    mode = 'ai';
    humanColor = state.turn;
    renderAll();
  };
  el('backToStudyBtn').onclick = () => {
    if (!studyReturnBackup) return;
    const { game, ply } = studyReturnBackup;
    loadStudyGame(game, ply);
  };
  el('studyShareBtn').onclick = () => openShareDialog();
  el('studyListBtn').onclick = () => openStudyDialog();
  el('studyExitBtn').onclick = () => {
    stopStudyAuto();
    studyReturnBackup = null;
    mode = 'ai';
    startNewGame(state.rule);
  };

  // --- Endgame Setup Mode (擺殘局) ---
  function enterSetupMode() {
    cancelAI();
    stopStudyAuto();
    if (mode === 'online') leavePvp();
    setupPrevMode = (mode === 'setup' || mode === 'study') ? 'ai' : mode;
    setupPrevState = E.cloneState(state);
    setupBoard = new Uint8Array(state.board);
    setupTurn = state.turn;
    setupRule = state.rule;
    setupBrush = E.BLACK;
    mode = 'setup';
    evalOn = false;
    state = E.loadCustomPosition(setupBoard, setupTurn, setupRule);
    renderAll();
  }

  function updateSetupUI() {
    el('setupBrushBlack').setAttribute('aria-pressed', String(setupBrush === E.BLACK));
    el('setupBrushWhite').setAttribute('aria-pressed', String(setupBrush === E.WHITE));
    el('setupBrushEmpty').setAttribute('aria-pressed', String(setupBrush === E.EMPTY));
    el('setupTurnBtn').textContent = setupTurn === E.BLACK ? tr('setupTurnBlack') : tr('setupTurnWhite');
    el('setupRuleBtn').textContent = setupRule === E.RULES.RENJU ? tr('ruleRenju') : tr('ruleFree');
  }

  el('setupBrushBlack').onclick = () => { setupBrush = E.BLACK; updateSetupUI(); };
  el('setupBrushWhite').onclick = () => { setupBrush = E.WHITE; updateSetupUI(); };
  el('setupBrushEmpty').onclick = () => { setupBrush = E.EMPTY; updateSetupUI(); };
  el('setupTurnBtn').onclick = () => {
    setupTurn = E.oppOf(setupTurn);
    state = E.loadCustomPosition(setupBoard, setupTurn, setupRule);
    renderAll();
  };
  el('setupRuleBtn').onclick = () => {
    setupRule = setupRule === E.RULES.RENJU ? E.RULES.FREE : E.RULES.RENJU;
    state = E.loadCustomPosition(setupBoard, setupTurn, setupRule);
    renderAll();
  };
  el('setupShareBtn').onclick = () => openShareDialog();
  el('setupClearBtn').onclick = () => {
    setupBoard = new Uint8Array(E.CELLS);
    state = E.loadCustomPosition(setupBoard, setupTurn, setupRule);
    renderAll();
  };
  el('setupCancelBtn').onclick = () => {
    mode = setupPrevMode || 'ai';
    if (setupPrevState) state = setupPrevState;
    renderAll();
  };
  el('setupStartBtn').onclick = () => {
    const next = E.loadCustomPosition(setupBoard, setupTurn, setupRule);
    if (!next || next.status === 'draw') {
      showToast(tr('setupInvalid'), { warn: true, anchor: el('setupStartBtn') });
      return;
    }
    if (next.status === 'win') {
      showToast(tr('setupAlreadyWon'), { warn: true, anchor: el('setupStartBtn') });
      return;
    }
    state = next;
    mode = 'ai';
    humanColor = setupTurn;
    studyReturnBackup = null;
    savePrefs({ rule: setupRule });
    renderAll();
  };

  // --- Save / Load Notation Dialog (#ioDialog) ---
  const ioDialog = el('ioDialog');

  function openIoDialog() {
    el('ioImportInput').placeholder = tr('ioImportPlaceholder');
    ioDialog.showModal();
  }

  if (el('ioCopyMovesBtn')) {
    el('ioCopyMovesBtn').onclick = () => {
      copyText(buildNotationText(), tr('copiedNotation'), el('ioCopyMovesBtn'));
    };
  }

  if (el('ioCopyUrlBtn')) {
    el('ioCopyUrlBtn').onclick = () => {
      copyText(buildPositionUrl(), tr('copiedLink'), el('ioCopyUrlBtn'));
    };
  }

  el('ioDownloadTxtBtn').onclick = () => {
    const txt = buildNotationText() + '\n';
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const dlUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', dlUrl);
    a.setAttribute('download', 'gomoku-master-notation.txt');
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(dlUrl), 1000);
    showToast(tr('ioDownloadedTxt'), { anchor: el('ioDownloadTxtBtn') });
  };

  el('ioImportBtn').onclick = () => {
    const raw = el('ioImportInput').value;
    const res = E.parseNotationOrPosition(raw, state.rule);
    if (!res.ok) {
      let msg = tr('ioImportInvalid');
      if (res.reason === 'empty') msg = tr('ioImportEmpty');
      else if (res.reason === 'overline') msg = tr('forbiddenOverline');
      else if (res.reason === 'double-four') msg = tr('forbiddenDoubleFour');
      else if (res.reason === 'double-three') msg = tr('forbiddenDoubleThree');
      showToast(msg, { warn: true, anchor: el('ioImportBtn') });
      return;
    }
    cancelAI();
    stopStudyAuto();
    if (mode === 'online') leavePvp();
    state = res.state;
    mode = (mode === 'local') ? 'local' : 'ai';
    humanColor = state.turn;
    studyReturnBackup = null;
    evalOn = false;
    el('ioImportInput').value = '';
    ioDialog.close();
    renderAll();
    showToast(tr('ioImportLoaded'));
  };

  // --- Share & QR Dialogs ---
  const shareDialog = el('shareDialog');
  const qrDialog = el('qrDialog');

  function buildPositionUrl() {
    const isChallenge = Boolean(el('shareChallengeCheck') && el('shareChallengeCheck').checked);
    const chSuffix = isChallenge ? '&challenge=1' : '';
    const isCustom = Boolean(state.baseBoard) || mode === 'setup';
    if (isCustom && !isChallenge) {
      const pos = E.encodeBoard(state.board);
      const turn = state.turn === E.WHITE ? 'w' : 'b';
      if (location.protocol === 'file:') {
        return '?pos=' + pos + '&turn=' + turn + '&rule=' + state.rule;
      }
      const u = new URL(location.href);
      u.searchParams.delete('room');
      u.searchParams.delete('m');
      u.searchParams.delete('challenge');
      u.searchParams.set('pos', pos);
      u.searchParams.set('turn', turn);
      u.searchParams.set('rule', state.rule);
      return u.toString();
    }
    const movesArr = (mode === 'study' && studyGame)
      ? studyGame.moves
      : state.history.map(m => E.coordLabel(m.r, m.c));
    const movesStr = movesArr.join(',');
    if (location.protocol === 'file:') {
      return '?rule=' + state.rule + (movesStr ? '&m=' + movesStr : '') + chSuffix;
    }
    const u = new URL(location.href);
    u.searchParams.delete('room');
    u.searchParams.delete('pos');
    u.searchParams.delete('turn');
    u.searchParams.set('rule', state.rule);
    if (movesStr) u.searchParams.set('m', movesStr);
    else u.searchParams.delete('m');
    if (isChallenge && movesStr) u.searchParams.set('challenge', '1');
    else u.searchParams.delete('challenge');
    return u.toString();
  }

  function buildNotationText() {
    const header = tr('appTitle') + ' (' + (state.rule === E.RULES.RENJU ? tr('ruleRenju') : tr('ruleFree')) + ')';
    if (state.history.length === 0) return header;
    const moves = state.history.map((m, i) => (i + 1) + '. ' + E.coordLabel(m.r, m.c)).join(' ');
    return header + '\n' + moves;
  }

  function renderQrInto(container, url) {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (typeof QrEncode !== 'function') return;
    try {
      const svgStr = QrEncode(url, 'svg', { border: 2, scale: 1 });
      const doc = new DOMParser().parseFromString(svgStr, 'image/svg+xml');
      if (doc.documentElement && doc.documentElement.nodeName.toLowerCase() === 'svg') {
        container.appendChild(document.importNode(doc.documentElement, true));
      }
    } catch {}
  }

  function openQrDialog(url, captionText) {
    renderQrInto(el('qrBox'), url);
    el('qrCaption').textContent = captionText || tr('qrCaption');
    qrDialog.showModal();
  }

  function openShareDialog() {
    const hasMoves = (mode === 'study' && studyGame && studyGame.moves.length > 0) || state.history.length > 0;
    if (el('shareChallengeRow')) el('shareChallengeRow').hidden = !hasMoves;
    if (!hasMoves && el('shareChallengeCheck')) el('shareChallengeCheck').checked = false;
    const roomBox = el('shareRoomBox');
    if (mode === 'online' && pvpSession) {
      roomBox.hidden = false;
      el('shareRoomDesc').textContent = '#' + pvpSession.roomCode + ' · ' + (pvpRole === 'spectator' ? tr('pvpSpectating') : tr('pvpConnected'));
    } else {
      roomBox.hidden = true;
    }
    shareDialog.showModal();
  }

  function buildCleanShareUrl() {
    if (typeof GOMOKU_CONFIG !== 'undefined' && GOMOKU_CONFIG.publicUrl) {
      return GOMOKU_CONFIG.publicUrl;
    }
    if (location.protocol === 'file:') return 'https://peterkuo.github.io/gomoku-master/';
    return location.origin + location.pathname;
  }

  el('quickShareBtn').onclick = () => openShareDialog();

  el('shareCleanLinkBtn').onclick = async () => {
    const btn = el('shareCleanLinkBtn');
    const url = buildCleanShareUrl();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: tr('appTitle'), url });
        showToast(tr('sharedBoard'), { anchor: btn });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const copied = await copyText(url, tr('copiedLink'), btn);
    if (!copied) showToast(url, { warn: true, anchor: btn, ms: 2600 });
  };

  el('shareRoomLinkBtn').onclick = () => {
    if (!pvpSession) return;
    copyText(buildInviteUrl(pvpSession.roomCode), tr('copiedLink'), el('shareRoomLinkBtn'));
  };

  el('shareRoomQrBtn').onclick = () => {
    if (!pvpSession) return;
    openQrDialog(buildInviteUrl(pvpSession.roomCode), '#' + pvpSession.roomCode);
  };

  el('showQrBtn').onclick = () => {
    openQrDialog(buildPositionUrl(), tr('qrCaption'));
  };

  el('copyShareUrlBtn').onclick = () => {
    copyText(buildPositionUrl(), tr('copiedLink'), el('copyShareUrlBtn'));
  };

  el('copyNotationBtn').onclick = () => {
    copyText(buildNotationText(), tr('copiedNotation'), el('copyNotationBtn'));
  };

  async function renderBoardPngFile() {
    if (typeof XMLSerializer === 'undefined') return null;
    try {
      const clone = el('boardSvg').cloneNode(true);
      clone.setAttribute('xmlns', SVG_NS);
      clone.setAttribute('width', '960');
      clone.setAttribute('height', '960');
      for (const node of clone.querySelectorAll('[data-share-omit]')) node.remove();
      const svgText = new XMLSerializer().serializeToString(clone);
      const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);
      try {
        const img = await new Promise((resolve, reject) => {
          const elImg = new Image();
          elImg.onload = () => resolve(elImg);
          elImg.onerror = reject;
          elImg.setAttribute('src', svgUrl);
        });
        const footerH = 60;
        const canvas = document.createElement('canvas');
        canvas.width = 960;
        canvas.height = 960 + footerH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        ctx.fillStyle = '#f4f1e8';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, 960, 960);
        ctx.fillStyle = '#e7e2d5';
        ctx.fillRect(0, 960, 960, footerH);
        ctx.fillStyle = '#2c2a26';
        ctx.font = '600 26px system-ui, -apple-system, sans-serif';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        const caption = tr('appTitle') + ' · ' + (state.rule === E.RULES.RENJU ? tr('ruleRenju') : tr('ruleFree')) + ' (' + state.history.length + ')';
        ctx.fillText(caption, 24, 960 + footerH / 2);
        ctx.fillStyle = '#6c655a';
        ctx.font = '500 22px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('TaiOne Gomoku Master', 936, 960 + footerH / 2);

        const pngBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!pngBlob) return null;
        return new File([pngBlob], 'gomoku-master-board.png', { type: 'image/png' });
      } finally {
        URL.revokeObjectURL(svgUrl);
      }
    } catch {
      return null;
    }
  }

  el('shareBoardBtn').onclick = async () => {
    const btn = el('shareBoardBtn');
    const url = buildPositionUrl();
    const file = await renderBoardPngFile();
    if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ title: tr('appTitle'), url, files: [file] });
        showToast(tr('sharedBoard'), { anchor: btn });
        return;
      } catch {}
    }
    if (file) {
      const dlUrl = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.setAttribute('href', dlUrl);
      a.setAttribute('download', 'gomoku-master-board.png');
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(dlUrl), 1000);
      await copyText(url, null, btn);
      showToast(tr('downloadedPng'), { anchor: btn });
    } else {
      await copyText(url, tr('copiedLink'), btn);
    }
  };

  // --- Two-Player Dialog (Online P2P + Same Device) ---
  const pvpDialog = el('pvpDialog');

  function setPvpTab(tab) {
    el('pvpTabCreate').setAttribute('aria-pressed', tab === 'create' ? 'true' : 'false');
    el('pvpTabJoin').setAttribute('aria-pressed', tab === 'join' ? 'true' : 'false');
    el('pvpTabLocal').setAttribute('aria-pressed', tab === 'local' ? 'true' : 'false');
    el('pvpPaneCreate').hidden = tab !== 'create';
    el('pvpPaneJoin').hidden = tab !== 'join';
    el('pvpPaneLocal').hidden = tab !== 'local';
  }
  el('pvpTabCreate').onclick = () => setPvpTab('create');
  el('pvpTabJoin').onclick = () => setPvpTab('join');
  el('pvpTabLocal').onclick = () => setPvpTab('local');

  function setPvpError(msg) {
    const e = el('pvpErrorText');
    if (!msg) { e.hidden = true; e.textContent = ''; }
    else { e.textContent = msg; e.hidden = false; }
  }

  function buildInviteUrl(code) {
    if (location.protocol === 'file:') return '?room=' + code;
    const u = new URL(location.href);
    u.searchParams.delete('m');
    u.searchParams.set('room', code);
    return u.toString();
  }

  function openPvpModal() {
    setPvpError('');
    el('pvpRuleSelect').value = state.rule;
    el('pvpLocalRuleSelect').value = state.rule;
    const active = Boolean(pvpSession);
    el('pvpLobbyView').hidden = active;
    el('pvpActiveView').hidden = !active;
    if (!active) setPvpTab('create');
    if (location.protocol === 'file:') {
      setPvpError(tr('pvpOfflineNote'));
    }
    if (!pvpDialog.open) pvpDialog.showModal();
  }

  function buildSyncPayload(kind) {
    return {
      type: kind,
      rule: state.rule,
      assist: pvpAssistMode,
      hostColor: pvpMyColor,
      moves: state.history.map(m => [m.r, m.c]),
      turn: state.turn
    };
  }

  function applySyncPayload(msg) {
    state = E.createState(msg.rule === E.RULES.RENJU ? E.RULES.RENJU : E.RULES.FREE);
    el('pvpRuleSelect').value = state.rule;
    pvpAssistMode = P2P.normalizeAssistMode(msg.assist);
    el('pvpMidAssistSelect').value = pvpAssistMode;
    if (Array.isArray(msg.moves)) {
      for (const pair of msg.moves) {
        if (Array.isArray(pair) && pair.length === 2) E.applyMove(state, pair[0], pair[1]);
      }
    }
    if (!canUseEval()) evalOn = false;
    renderAll();
  }

  function leavePvp() {
    if (pvpSession) {
      pvpSession.close();
      pvpSession = null;
    }
    hideConsentBanner();
    pvpRole = null;
    pvpConnected = false;
    pvpSpectatorCount = 0;
    pvpAssistMode = 'off';
    if (location.protocol !== 'file:') {
      const u = new URL(location.href);
      if (u.searchParams.has('room')) {
        u.searchParams.delete('room');
        history.replaceState(null, '', u);
      }
    }
  }

  function startPvp(role, code, ruleForHost, assistForHost) {
    leavePvp();
    cancelAI();
    mode = 'online';
    pvpRole = role;
    pvpMyColor = role === 'host' ? E.BLACK : E.WHITE;
    pvpConnected = false;
    pvpSpectatorCount = 0;
    pvpAssistMode = role === 'host' ? P2P.normalizeAssistMode(assistForHost) : 'off';
    el('pvpMidAssistSelect').value = pvpAssistMode;
    evalOn = false;
    if (role === 'host') {
      state = E.createState(ruleForHost || state.rule);
    }
    el('pvpCodeDisplay').textContent = code;
    renderQrInto(el('pvpQrBox'), buildInviteUrl(code));
    el('pvpLobbyView').hidden = true;
    el('pvpActiveView').hidden = false;
    el('pvpModalStatus').textContent = tr('pvpWaiting');
    setPvpError('');

    const cb = {
      onStatus(st, detail) {
        if (st === 'waiting' || st === 'signaling' || st === 'connecting') {
          el('pvpModalStatus').textContent = tr('pvpWaiting');
        } else if (st === 'connected') {
          pvpConnected = true;
          el('pvpModalStatus').textContent = tr('pvpConnected');
          if (pvpRole === 'host') pvpSession.send(buildSyncPayload('hello'));
          if (pvpDialog.open) pvpDialog.close();
          renderAll();
        } else if (st === 'disconnected') {
          pvpConnected = false;
          el('pvpModalStatus').textContent = tr('pvpDisconnected');
          showToast(tr('pvpDisconnected'), { warn: true });
          updateStatus();
        } else if (st === 'error') {
          pvpConnected = false;
          const msg = detail === 'roomNotFound' ? tr('pvpErrorNotFound')
            : detail === 'roomTaken' ? tr('pvpErrorTaken')
            : tr('pvpErrorGeneric');
          setPvpError(msg);
          el('pvpModalStatus').textContent = msg;
        }
      },
      onSpectator(ev, count, sendOne) {
        pvpSpectatorCount = count;
        if (ev === 'joined' && sendOne) sendOne(buildSyncPayload('spectate'));
        updateStatus();
      },
      onMessage(msg) {
        if (!msg || !msg.type) return;
        if (msg.type === 'hello') {
          pvpRole = 'guest';
          pvpMyColor = msg.hostColor === E.BLACK ? E.WHITE : E.BLACK;
          applySyncPayload(msg);
        } else if (msg.type === 'spectate') {
          pvpRole = 'spectator';
          applySyncPayload(msg);
        } else if (msg.type === 'move') {
          const expected = pvpRole === 'spectator' ? null : E.oppOf(pvpMyColor);
          const v = P2P.validateIncomingMove(E, state, msg, expected);
          if (!v.ok) return;
          E.applyMove(state, msg.r, msg.c);
          if (pvpRole === 'host') pvpSession.sendToSpectators(msg);
          renderAll();
        } else if (msg.type === 'undo') {
          if (state.history.length > 0) E.undoMove(state);
          if (pvpRole === 'host') pvpSession.sendToSpectators(msg);
          renderAll();
        } else if (msg.type === 'undo_req') {
          if (pvpRole !== 'spectator' && state.history.length > 0) {
            showConsentBanner({ type: 'undo', ply: msg.ply });
          }
        } else if (msg.type === 'undo_res') {
          if (msg.accept) {
            if (state.history.length > 0) E.undoMove(state);
            hideConsentBanner();
            if (pvpRole === 'host') pvpSession.sendToSpectators({ type: 'undo', ply: state.history.length });
            renderAll();
            showToast(tr('undoAccepted'));
          } else {
            showToast(tr('undoDeclined'), { warn: true });
          }
        } else if (msg.type === 'newgame') {
          state = E.createState(msg.rule === E.RULES.RENJU ? E.RULES.RENJU : E.RULES.FREE);
          if (pvpRole === 'host') pvpSession.sendToSpectators(msg);
          renderAll();
        } else if (msg.type === 'assist_req') {
          if (pvpRole !== 'spectator') {
            showConsentBanner(P2P.normalizeAssistMode(msg.assist));
          }
        } else if (msg.type === 'assist_res') {
          if (msg.accept) {
            pvpAssistMode = P2P.normalizeAssistMode(msg.assist);
            el('pvpMidAssistSelect').value = pvpAssistMode;
            if (!canUseEval()) evalOn = false;
            hideConsentBanner();
            closeAllDialogs();
            if (pvpRole === 'host') pvpSession.sendToSpectators({ type: 'assist_sync', assist: pvpAssistMode });
            renderAll();
            showToast(tr('assistUpdated').replace('{mode}', assistLabel(pvpAssistMode)));
          } else {
            el('pvpMidAssistSelect').value = pvpAssistMode;
            showToast(tr('assistDeclined'), { warn: true });
          }
        } else if (msg.type === 'assist_sync') {
          pvpAssistMode = P2P.normalizeAssistMode(msg.assist);
          el('pvpMidAssistSelect').value = pvpAssistMode;
          updateStatus();
        }
      }
    };

    pvpSession = role === 'host'
      ? P2P.createRoom('gomoku', code, cb)
      : P2P.joinRoom('gomoku', code, cb);
    renderAll();
  }

  el('pvpCreateBtn').onclick = () => {
    const code = P2P.generateRoomCode();
    const rule = el('pvpRuleSelect').value === E.RULES.RENJU ? E.RULES.RENJU : E.RULES.FREE;
    const assist = P2P.normalizeAssistMode(el('pvpAssistSelect').value);
    startPvp('host', code, rule, assist);
  };

  el('pvpJoinBtn').onclick = () => {
    const code = P2P.sanitizeRoomCode(el('pvpCodeInput').value);
    if (code.length < 4) {
      setPvpError(tr('pvpEnterCode'));
      return;
    }
    startPvp('guest', code);
  };

  el('pvpStartLocalBtn').onclick = () => {
    leavePvp();
    mode = 'local';
    localAssistMode = P2P.normalizeAssistMode(el('pvpLocalAssistSelect').value);
    el('localAssistSelect').value = localAssistMode;
    evalOn = false;
    const rule = el('pvpLocalRuleSelect').value === E.RULES.RENJU ? E.RULES.RENJU : E.RULES.FREE;
    pvpDialog.close();
    startNewGame(rule);
  };

  el('pvpMidAssistSelect').onchange = () => {
    const next = P2P.normalizeAssistMode(el('pvpMidAssistSelect').value);
    if (next === pvpAssistMode) return;
    if (!pvpSession || pvpRole === 'spectator') return;
    if (!pvpConnected) {
      pvpAssistMode = next;
      renderAll();
      return;
    }
    el('pvpMidAssistSelect').value = pvpAssistMode;
    pvpSession.send({ type: 'assist_req', assist: next });
    showToast(tr('assistReqSent'), { anchor: el('pvpMidAssistSelect') });
  };

  el('pvpAcceptBtn').onclick = () => {
    if (!pendingConsent || !pvpSession || !pvpConnected) {
      hideConsentBanner();
      return;
    }
    const req = pendingConsent;
    hideConsentBanner();
    if (req.type === 'undo') {
      if (state.history.length > 0) E.undoMove(state);
      pvpSession.send({ type: 'undo_res', accept: true, ply: state.history.length });
      if (pvpRole === 'host') pvpSession.sendToSpectators({ type: 'undo', ply: state.history.length });
      renderAll();
      showToast(tr('undoAccepted'));
      return;
    }
    const next = P2P.normalizeAssistMode(req.assist);
    pvpAssistMode = next;
    el('pvpMidAssistSelect').value = pvpAssistMode;
    if (!canUseEval()) evalOn = false;
    pvpSession.send({ type: 'assist_res', accept: true, assist: next });
    if (pvpRole === 'host') pvpSession.sendToSpectators({ type: 'assist_sync', assist: next });
    closeAllDialogs();
    renderAll();
    showToast(tr('assistUpdated').replace('{mode}', assistLabel(pvpAssistMode)));
  };

  el('pvpDeclineBtn').onclick = () => {
    if (pendingConsent && pvpSession && pvpConnected) {
      if (pendingConsent.type === 'undo') {
        pvpSession.send({ type: 'undo_res', accept: false });
      } else {
        pvpSession.send({ type: 'assist_res', accept: false, assist: pendingConsent.assist });
      }
    }
    hideConsentBanner();
  };

  el('pvpCopyBtn').onclick = () => {
    if (!pvpSession) return;
    copyText(buildInviteUrl(pvpSession.roomCode), tr('copiedLink'), el('pvpCopyBtn'));
  };

  let leaveArmed = false;
  let leaveArmTimer = null;
  const resetLeaveArm = () => {
    leaveArmed = false;
    if (leaveArmTimer) { clearTimeout(leaveArmTimer); leaveArmTimer = null; }
    el('pvpLeaveBtn').textContent = tr('pvpDisconnect');
  };
  el('pvpLeaveBtn').onclick = () => {
    if (pvpConnected && pvpRole !== 'spectator' && !leaveArmed) {
      leaveArmed = true;
      el('pvpLeaveBtn').textContent = tr('pvpLeaveConfirm');
      leaveArmTimer = setTimeout(resetLeaveArm, 3000);
      return;
    }
    resetLeaveArm();
    leavePvp();
    mode = 'ai';
    if (pvpDialog.open) pvpDialog.close();
    startNewGame(state.rule);
  };

  // --- Translate UI ---
  const helpDialog = el('helpDialog');

  function translate() {
    const code = currentLang();
    const t = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appTitle;
    languageEl.options[0].textContent = t.auto;
    languageEl.value = langChoice || 'auto';
    for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', t[id]);
    el('pvpCloseBtn').setAttribute('aria-label', t.close);
    el('quickShareBtn').setAttribute('aria-label', t.share);
    el('quickShareBtn').title = t.share;
    levelSelect.setAttribute('aria-label', t.difficulty);
    el('evalStrengthSelect').setAttribute('aria-label', t.evalStrength);
    el('localAssistSelect').setAttribute('aria-label', t.assistRule);
    for (let lv = 1; lv <= 6; lv++) {
      levelSelect.options[lv - 1].textContent = t['level' + lv];
    }
    el('pvpCodeInput').placeholder = t.pvpEnterCode;
    el('ioImportInput').placeholder = t.ioImportPlaceholder;
    if (pendingConsent) {
      el('pvpConsentText').textContent = pendingConsent.type === 'undo'
        ? t.undoReqPrompt
        : t.assistReqPrompt.replace('{mode}', assistLabel(pendingConsent.assist));
    }
    for (const node of document.querySelectorAll('[data-text]')) {
      const val = t[node.dataset.text];
      if (val) node.textContent = val;
    }
    updateStatus();
    if (mode === 'study') renderStudyBar();
    else if (mode === 'setup') updateSetupUI();
    else renderMoveLog();
    if (studyDialog.open) renderStudyLibrary();
    if (evalOn) renderBoard();
  }

  languageEl.onchange = () => {
    langChoice = matchLanguage(languageEl.value);
    savePrefs({ language: langChoice });
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!langChoice) translate(); });
  el('help').onclick = () => helpDialog.showModal();
  if (el('errorEscapeReload')) {
    el('errorEscapeReload').onclick = () => { location.replace(location.href); };
  }
  if (el('errorEscapeReset')) {
    el('errorEscapeReset').onclick = () => {
      resetAllPrefs();
      location.replace(location.href);
    };
  }
  document.addEventListener('keydown', ev => {
    if (ev.defaultPrevented || ev.isComposing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (ev.target && ev.target.isContentEditable)) return;
    if (ev.key === '?') {
      ev.preventDefault();
      if (helpDialog.open) helpDialog.close();
      else if (!document.querySelector('dialog[open]')) helpDialog.showModal();
      return;
    }
    if (document.querySelector('dialog[open]')) return;
    if (mode === 'study' && studyStates.length > 0) {
      if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        stopStudyAuto();
        el('studyStatus').textContent = '';
        setStudyPly(studyPly - 1);
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        stopStudyAuto();
        el('studyStatus').textContent = '';
        setStudyPly(studyPly + 1);
      } else if (ev.key === 'Home') {
        ev.preventDefault();
        stopStudyAuto();
        el('studyStatus').textContent = '';
        setStudyPly(0);
      } else if (ev.key === 'End') {
        ev.preventDefault();
        stopStudyAuto();
        el('studyStatus').textContent = '';
        setStudyPly(studyStates.length - 1);
      }
    } else if ((mode === 'ai' || mode === 'local') && !aiThinking) {
      if (ev.key === 'ArrowLeft' && state.history.length > 0) {
        ev.preventDefault();
        jumpToPly(state.history.length - 1);
      } else if (ev.key === 'ArrowRight' && state.redoStack.length > 0) {
        ev.preventDefault();
        jumpToPly(state.history.length + 1);
      }
    }
  });

  // Wire R163 eye-care background swatches & custom picker + review strip
  applyBgTheme(prefs.bgTheme, prefs.bgCustom);
  for (const sw of document.querySelectorAll('.bg-swatch')) {
    sw.onclick = () => {
      savePrefs({ bgTheme: sw.dataset.bgTheme });
      applyBgTheme(prefs.bgTheme, prefs.bgCustom);
    };
  }
  if (el('bgColorPicker')) {
    el('bgColorPicker').oninput = () => {
      savePrefs({ bgTheme: 'custom', bgCustom: el('bgColorPicker').value });
      applyBgTheme('custom', prefs.bgCustom);
    };
  }
  if (el('reviewMistakesBtn')) el('reviewMistakesBtn').onclick = () => runPostgameReview();
  if (el('reviewCloseBtn')) {
    el('reviewCloseBtn').onclick = () => {
      if (reviewAbort) reviewAbort.abort();
      if (el('reviewResults')) el('reviewResults').hidden = true;
      if (el('reviewCloseBtn')) el('reviewCloseBtn').hidden = true;
    };
  }
  window.addEventListener('resize', () => syncEvalBar());

  // --- Load shared URL position or room on startup ---
  const params = new URLSearchParams(location.search);
  const urlRule = params.get('rule');
  const urlPos = params.get('pos');
  const urlTurn = params.get('turn');
  const urlMoves = params.get('m');
  const urlChallenge = params.get('challenge') === '1';
  const parsedRule = urlRule === E.RULES.RENJU ? E.RULES.RENJU : (urlRule === E.RULES.FREE ? E.RULES.FREE : state.rule);
  if (urlChallenge && urlMoves) {
    const tokens = urlMoves.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    const chGame = { id: 'shared-challenge', cat: 'tactic', rule: parsedRule, moves: tokens, title: tr('studyMode'), note: tr('studyGuessPrompt') };
    translate();
    loadStudyGame(chGame, 0);
    studyGuess = true;
    if (evalOn) { studyEvalPausedByGuess = true; evalOn = false; }
    el('studyStatus').textContent = tr('studyGuessPrompt');
    renderAll();
  } else if (urlPos) {
    const decoded = E.decodeBoard(urlPos);
    if (decoded) {
      const tColor = (urlTurn === 'w' || urlTurn === '2') ? E.WHITE : E.BLACK;
      const custom = E.loadCustomPosition(decoded, tColor, parsedRule);
      if (custom) {
        state = custom;
        humanColor = tColor;
      }
    }
  } else {
    if (urlRule === E.RULES.RENJU || urlRule === E.RULES.FREE) {
      state = E.createState(urlRule);
    }
    if (urlMoves) {
      const tokens = urlMoves.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
      for (const tok of tokens) {
        const pt = E.parseCoord(tok);
        if (pt) {
          if (!E.applyMove(state, pt.r, pt.c).ok) break;
        }
      }
    }
  }

  if (!(urlChallenge && urlMoves)) {
    translate();
    renderAll();
  }

  const roomParam = P2P.sanitizeRoomCode(params.get('room'));
  if (roomParam.length >= 4 && location.protocol !== 'file:') {
    el('pvpCodeInput').value = roomParam;
    openPvpModal();
    startPvp('guest', roomParam);
  }
})();
