/**
 * MYCALC 680X / 570S EDU — Main Application Controller
 * Connects Natural Display AST, Exact Math Engine, 10 Modes, Keylog,
 * LCD Screenshot, Student Guides, Formula Handbook, Keyboard Shortcuts, & PWA.
 */
(function (global) {
  'use strict';

  const M = global.MyCalcMath;
  const T = global.MyCalcTree;
  const S = global.MyCalcSolvers;
  const X = global.MyCalcExtras;

  const MODES = [
    { id: '1', key: '1', icon: '±×', name: 'Tính thường', short: '1: Tính thường' },
    { id: '2', key: '2', icon: 'a+bi', name: 'Số phức', short: '2: Số phức' },
    { id: '3', key: '3', icon: '01₁₆', name: 'Hệ cơ số', short: '3: Hệ cơ số' },
    { id: '4', key: '4', icon: '[M]', name: 'Ma trận', short: '4: Ma trận' },
    { id: '5', key: '5', icon: 'Oxyz', name: 'Vectơ Oxyz', short: '5: Vectơ Oxyz' },
    { id: '6', key: '6', icon: 'x̄ σ', name: 'Thống kê', short: '6: Thống kê' },
    { id: '7', key: '7', icon: 'f(x)', name: 'Bảng giá trị', short: '7: Bảng giá trị' },
    { id: '8', key: '8', icon: 'ax²', name: 'PT / Hệ PT', short: '8: PT / Hệ PT' },
    { id: '9', key: '9', icon: 'x>0', name: 'Bất PT', short: '9: Bất PT' },
    { id: 'A', key: '0', icon: 'CT', name: 'Công thức', short: 'A: Công thức' },
    { id: 'B', key: 'DMS', icon: '₫%', name: 'TVM Tài chính', short: 'B: TVM' },
    { id: 'C', key: 'INV', icon: '△∠', name: 'GEOM Hình học', short: 'C: GEOM' }
  ];

  const SHELL_THEMES = [
    { id: 'charcoal', bg: '#3f4146', name: 'Đen xám' },
    { id: 'cream', bg: '#f5efe0', name: 'Trắng kem' },
    { id: 'pink', bg: '#f8d7e5', name: 'Hồng nhạt' },
    { id: 'sky', bg: '#cfe6fc', name: 'Xanh nhạt' },
    { id: 'cement', bg: '#a7aeb5', name: 'Xám xi măng' }
  ];

  // ---------- Persistent Settings ----------
  const DEFAULT_SETTINGS = {
    model: '580x',
    theme: 'charcoal',
    angleUnit: 'DEG',
    lcdCaptureStyle: 'lcd',
    highContrastKey: false,
    sound: true,
    touchLcd: true,
    zoom: 1,
    showKeylog: false
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem('mycalc_settings_v2');
      return raw ? Object.assign({}, DEFAULT_SETTINGS, JSON.parse(raw)) : Object.assign({}, DEFAULT_SETTINGS);
    } catch {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }
  function saveSettings() {
    try {
      localStorage.setItem('mycalc_settings_v2', JSON.stringify(state.settings));
    } catch { /* ignore storage quota errors */ }
  }

  // ---------- Application State ----------
  const state = {
    settings: loadSettings(),
    mode: '1', // '1'..'9'
    menuOpen: false,
    shift: false,
    alpha: false,
    stoPending: false,
    editor: T.createEditor(),
    evaluated: false,
    lastResult: null,      // { type, value, exact, ... }
    displayFormat: 'exact', // 'exact' | 'decimal' | 'mixed' | 'dms' | 'fact' | 'eng' | 'polar'
    vars: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, X: 0, Y: 0, Z: 0, M: 0, Ans: 0, PreAns: 0 },
    lastClearedRoot: null,
    history: [],           // [{ rootClone, exprText, resultHTML, resultObj }]
    historyIndex: -1,
    keylog: [],            // [{ cap }]
    lastHighlightedBtn: null,
    deferredInstallPrompt: null,
    // Solver sub-states
    eqnTab: 'quad',        // 'sys2' | 'sys3' | 'quad' | 'cubic'
    ineqTab: 'quad',       // 'quad' | 'cubic'
    ineqOp: '>',
    matSize: 2,
    vecDim: 3,
    baseVal: 255,
    baseCur: 10,
    activeSolverInput: null,
    solverInputFresh: true,
    // Statistics real-calculator table state (Mode 6)
    statRows: [{ x: '', f: '1' }],
    statShowFreq: false,
    statView: 'table',
    statCursor: { row: 0, col: 'x' },
    statEditing: false,
    statBuffer: '',
    // TVM (Mode B) & GEOM (Mode C) sub-states
    tvmTab: 'simple',      // 'simple' | 'compound' | 'periodic'
    tvmCompMode: 'fv',     // 'fv' | 'pv' | 'n'
    tvmPerMode: 'loan',    // 'loan' | 'save'
    geomTab: 'dist',       // 'dist' | 'angle' | 'inter' | 'rel'
    geomDistSub: 'pt_plane',
    geomAngleSub: 'lines',
    geomInterSub: 'lines2',
    geomRelSub: 'lines3'
  };

  // ---------- DOM References ----------
  const $ = (id) => document.getElementById(id);
  const elShell = $('calc-shell');
  const elStage = $('calc-stage');
  const elModelTitle = $('model-title');
  const elModelSub = $('model-sub');
  const elFlagShift = $('flag-shift');
  const elFlagAlpha = $('flag-alpha');
  const elFlagSto = $('flag-sto');
  const elFlagMem = $('flag-mem');
  const elFlagAngle = $('flag-angle');
  const elModeName = $('lcd-mode-name');
  const elLcdMain = $('lcd-main');
  const elLcdPanel = $('lcd-panel');
  const elLcdExpr = $('lcd-expr');
  const elLcdExprWrap = $('lcd-expr-wrap');
  const elLcdResult = $('lcd-result');
  const elKeylogDock = $('keylog-dock');
  const elKeylogBody = $('keylog-body');
  const elKeylogCount = $('keylog-count');
  const elToast = $('toast');
  const elModalBackdrop = $('modal-backdrop');
  const elModalTitle = $('modal-title');
  const elModalBody = $('modal-body');

  let toastTimer = null;
  function showToast(msg) {
    elToast.textContent = msg;
    elToast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elToast.classList.remove('show'), 2300);
  }

  // ---------- Rendering & Viewport Auto-Fit ----------
  function fitCalculatorToViewport() {
    if (!elShell) return;
    const natW = Math.max(elShell.offsetWidth, elShell.scrollWidth) || 392;
    const natH = Math.max(elShell.offsetHeight, elShell.scrollHeight) || 804;
    const keylogH = elKeylogDock && !elKeylogDock.classList.contains('hidden')
      ? elKeylogDock.offsetHeight + 8
      : 0;
    const vw = Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth);
    const vh = Math.min(window.innerHeight, document.documentElement.clientHeight || window.innerHeight);
    const availW = Math.max(200, vw - 12);
    const availH = Math.max(240, vh - keylogH - 12);
    const fitScale = Math.min(availW / natW, availH / natH);
    // Keep calculator strictly within device viewport (never overflows screen)
    const desired = Math.min(state.settings.zoom, fitScale);
    const finalScale = Math.max(0.4, Math.min(desired, 1.35));
    document.documentElement.style.setProperty('--calc-scale', finalScale.toFixed(4));
  }

  function applySettingsToDOM() {
    const s = state.settings;
    elShell.dataset.theme = s.theme;
    elShell.dataset.model = s.model;
    elModelTitle.textContent = s.model === '580x' ? '580X EDU' : '570S EDU';
    if (elModelSub) elModelSub.textContent = s.model === '580x' ? 'Máy tính khoa học học sinh' : 'Phiên bản phổ thông cổ điển';
    elFlagAngle.textContent = s.angleUnit === 'DEG' ? 'D' : s.angleUnit === 'RAD' ? 'R' : 'G';
    elKeylogDock.classList.toggle('hidden', !s.showKeylog);
    $('zoom-indicator').textContent = s.zoom === 1
      ? 'Freeware · MYCALC EDU · v1.3.1'
      : `Freeware · MYCALC EDU · ${Math.round(s.zoom * 100)}%`;
    requestAnimationFrame(fitCalculatorToViewport);
  }

  function renderStatusFlags() {
    elFlagShift.classList.toggle('hidden', !state.shift);
    elFlagAlpha.classList.toggle('hidden', !state.alpha);
    elFlagSto.classList.toggle('hidden', !state.stoPending);
    const hasMem = Math.abs(typeof state.vars.M === 'number' ? state.vars.M : (state.vars.M.re || 0)) > 1e-12;
    elFlagMem.classList.toggle('hidden', !hasMem);
    elFlagAngle.textContent = state.settings.angleUnit === 'DEG' ? 'D' : state.settings.angleUnit === 'RAD' ? 'R' : 'G';

    const shiftBtn = document.querySelector('[data-key="SHIFT"]');
    const alphaBtn = document.querySelector('[data-key="ALPHA"]');
    if (shiftBtn) shiftBtn.classList.toggle('is-toggled-shift', state.shift);
    if (alphaBtn) alphaBtn.classList.toggle('is-toggled-alpha', state.alpha);

    const modeObj = MODES.find((m) => m.id === state.mode) || MODES[0];
    elModeName.textContent = state.menuOpen ? 'CHỌN CHẾ ĐỘ' : modeObj.short;
  }

  function renderLCD() {
    renderStatusFlags();
    if (state.menuOpen) {
      elLcdMain.classList.add('hidden');
      elLcdPanel.classList.remove('hidden');
      renderModeMenu();
      return;
    }

    if (state.mode === '1' || state.mode === '2') {
      elLcdPanel.classList.add('hidden');
      elLcdMain.classList.remove('hidden');
      elLcdExpr.innerHTML = T.renderToHTML(state.editor.root, state.editor.cursor, !state.evaluated);
      renderResultLine();
      // Keep cursor scrolled into view
      const cur = elLcdExpr.querySelector('.m-cursor');
      if (cur && cur.scrollIntoView) {
        cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    } else {
      elLcdMain.classList.add('hidden');
      elLcdPanel.classList.remove('hidden');
      renderActiveSolverPanel();
    }
  }

  function renderResultLine() {
    const res = state.lastResult;
    elLcdResult.classList.remove('is-error');
    if (!res) {
      elLcdResult.innerHTML = '';
      return;
    }
    if (res.type === 'error') {
      elLcdResult.classList.add('is-error');
      elLcdResult.textContent = res.message;
      return;
    }
    if (res.type === 'info') {
      elLcdResult.innerHTML = `<span style="font-size:16px;">${res.html}</span>`;
      return;
    }
    if (res.type === 'divR') {
      elLcdResult.innerHTML = `<span style="font-size:19px;">Q = ${res.q} , &nbsp; R = ${res.r}</span>`;
      return;
    }
    if (res.type === 'complex') {
      const polar = state.displayFormat === 'polar';
      const preferExact = state.displayFormat !== 'decimal';
      const tag = polar ? '<span class="lcd-hint-tag">r∠θ</span>' : '';
      elLcdResult.innerHTML = `${tag}${M.formatComplexHTML(res.value, preferExact, polar, state.settings.angleUnit)}`;
      return;
    }
    if (res.type === 'real') {
      const fmt = state.displayFormat;
      if (fmt === 'fact') {
        const pf = M.primeFactorize(res.value);
        if (pf && pf.factors.length > 0) {
          elLcdResult.innerHTML = `<span class="lcd-hint-tag">FACT</span>${M.formatPrimeFactorsHTML(pf)}`;
          return;
        }
      }
      if (fmt === 'dms') {
        const dms = M.toDMS(res.value);
        if (dms) {
          elLcdResult.innerHTML = `<span class="lcd-hint-tag">DMS</span>${dms}`;
          return;
        }
      }
      if (fmt === 'mixed' && res.exact) {
        const mix = M.formatMixedFractionHTML(res.exact);
        if (mix) {
          elLcdResult.innerHTML = `<span class="lcd-hint-tag">a b/c</span>${mix}`;
          return;
        }
      }
      if (fmt === 'eng') {
        const val = res.value;
        if (val === 0) {
          elLcdResult.innerHTML = '0';
          return;
        }
        const exp3 = Math.floor(Math.log10(Math.abs(val)) / 3) * 3;
        const mant = val / Math.pow(10, exp3);
        const expStr = String(exp3).replace('-', '−');
        elLcdResult.innerHTML = `<span class="lcd-hint-tag">ENG</span>${M.formatDecimalHTML(mant, 8)}<span class="r-sci">×10<sup>${expStr}</sup></span>`;
        return;
      }
      if (fmt === 'exact' && res.exact) {
        elLcdResult.innerHTML = res.exact.html;
        return;
      }
      elLcdResult.innerHTML = M.formatDecimalHTML(res.value, 10);
    }
  }

  // ---------- Keylog ----------
  function pushKeylog(cap) {
    if (!cap) return;
    state.keylog.push(cap);
    if (state.keylog.length > 120) state.keylog.shift();
    renderKeylog();
  }

  function renderKeylog() {
    elKeylogCount.textContent = `${state.keylog.length} phím`;
    if (state.keylog.length === 0) {
      elKeylogBody.innerHTML = '<span class="keylog-empty">Các phím bạn bấm sẽ hiện tại đây để dễ ôn tập hoặc chép vào vở…</span>';
      return;
    }
    elKeylogBody.innerHTML = state.keylog
      .map((c, idx) => `<span class="kcap${idx === state.keylog.length - 1 ? ' kcap-last' : ''}">${escHTML(c)}</span>`)
      .join('');
    elKeylogBody.scrollTop = elKeylogBody.scrollHeight;
  }

  function escHTML(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ---------- Key Highlight & Sound ----------
  function feedbackButton(btnEl, isSpecial = false) {
    if (state.settings.sound) X.playKeyClick(isSpecial);
    if (!btnEl) return;
    btnEl.classList.add('is-pressed');
    setTimeout(() => btnEl.classList.remove('is-pressed'), 100);

    if (state.settings.highContrastKey) {
      if (state.lastHighlightedBtn) state.lastHighlightedBtn.classList.remove('hi-last');
      btnEl.classList.add('hi-last');
      state.lastHighlightedBtn = btnEl;
    } else if (state.lastHighlightedBtn) {
      state.lastHighlightedBtn.classList.remove('hi-last');
      state.lastHighlightedBtn = null;
    }
  }

  // ---------- Main Key Dispatcher ----------
  function handleKey(key, btnEl = null) {
    const cap = btnEl ? btnEl.dataset.cap : key;
    feedbackButton(btnEl, ['EQ', 'AC', 'DEL', 'MENU', 'SHIFT', 'ALPHA'].includes(key));

    // Menu selection mode (supports D-pad arrows + '=' or direct key / click!)
    if (state.menuOpen) {
      if (key === 'MENU' || key === 'AC' || key === 'ON') {
        state.menuOpen = false;
        renderLCD();
        return;
      }
      if (['LEFT', 'RIGHT', 'UP', 'DOWN'].includes(key)) {
        const curIdx = Math.max(0, MODES.findIndex((m) => m.id === state.menuHighlightId));
        let nextIdx = curIdx;
        if (key === 'LEFT') nextIdx = (curIdx - 1 + MODES.length) % MODES.length;
        else if (key === 'RIGHT') nextIdx = (curIdx + 1) % MODES.length;
        else if (key === 'UP') nextIdx = (curIdx - 4 + MODES.length) % MODES.length;
        else if (key === 'DOWN') nextIdx = (curIdx + 4) % MODES.length;
        state.menuHighlightId = MODES[nextIdx].id;
        renderModeMenu();
        return;
      }
      if (key === 'EQ') {
        selectMode(state.menuHighlightId || state.mode);
        return;
      }
      const found = MODES.find((m) => m.key === key || m.id === key);
      if (found) {
        selectMode(found.id);
        return;
      }
      return;
    }

    // Global keys valid in any mode
    if (key === 'MENU') {
      if (state.shift) {
        state.shift = false;
        openSettingsModal();
        renderStatusFlags();
        return;
      }
      state.menuOpen = true;
      state.menuHighlightId = state.mode;
      pushKeylog('MENU');
      renderLCD();
      return;
    }
    if (key === 'FORMULAS') {
      if (state.shift) {
        state.shift = false;
        openGuidesModal();
      } else {
        openFormulasModal();
      }
      renderStatusFlags();
      return;
    }
    if (key === 'ON') {
      state.shift = false;
      state.alpha = false;
      state.stoPending = false;
      state.menuOpen = false;
      T.clear(state.editor);
      state.evaluated = false;
      state.lastResult = null;
      state.displayFormat = 'exact';
      if (state.mode !== '1' && state.mode !== '2') state.mode = '1';
      pushKeylog('ON');
      renderLCD();
      return;
    }

    // If in a solver mode (3..9), route keypad clicks directly into the active LCD input!
    if (state.mode !== '1' && state.mode !== '2') {
      handleSolverKey(key, cap);
      return;
    }

    // Modifier toggles
    if (key === 'SHIFT') {
      state.shift = !state.shift;
      state.alpha = false;
      pushKeylog('SHIFT');
      renderStatusFlags();
      return;
    }
    if (key === 'ALPHA') {
      state.alpha = !state.alpha;
      state.shift = false;
      pushKeylog('ALPHA');
      renderStatusFlags();
      return;
    }

    // STO pending: store current Ans/result into variable A-F, X, Y, Z, M
    if (state.stoPending) {
      const varKeyMap = {
        NEG: 'A', DMS: 'B', INV: 'C', SIN: 'D', COS: 'E', TAN: 'F',
        LPAREN: 'X', RPAREN: 'Y', SD: 'Z', MPLUS: 'M', VAR_X: 'X'
      };
      const targetVar = varKeyMap[key];
      state.stoPending = false;
      if (targetVar) {
        const valToStore = getNumericResultForStore();
        state.vars[targetVar] = valToStore;
        state.evaluated = true;
        state.lastResult = {
          type: 'info',
          html: `Ans → <b>${targetVar}</b> (${formatStoredVal(valToStore)})`
        };
        pushKeylog(`→${targetVar}`);
        showToast(`Đã lưu vào biến ${targetVar}`);
        renderLCD();
        return;
      }
    }

    const isShift = state.shift;
    const isAlpha = state.alpha;
    state.shift = false;
    state.alpha = false;

    pushKeylog(cap);

    // Navigation & History
    if (key === 'LEFT') {
      if (state.evaluated) {
        state.evaluated = false;
      } else {
        T.moveLeft(state.editor);
      }
      renderLCD();
      return;
    }
    if (key === 'RIGHT') {
      if (state.evaluated) {
        state.evaluated = false;
        state.editor.cursor = { seq: state.editor.root, index: 0 };
      } else {
        T.moveRight(state.editor);
      }
      renderLCD();
      return;
    }
    if (key === 'UP') {
      if (!state.evaluated && T.moveUp(state.editor)) {
        renderLCD();
        return;
      }
      recallHistory(-1);
      return;
    }
    if (key === 'DOWN') {
      if (!state.evaluated && T.moveDown(state.editor)) {
        renderLCD();
        return;
      }
      recallHistory(1);
      return;
    }

    if (key === 'AC') {
      if (!T.isEmpty(state.editor)) state.lastClearedRoot = T.cloneSeq(state.editor.root);
      T.clear(state.editor);
      state.evaluated = false;
      state.lastResult = null;
      state.displayFormat = 'exact';
      state.historyIndex = -1;
      if (isShift) {
        state.lastResult = { type: 'info', html: '<span style="color:#64748b;">MYCALC 580X · Nhấn ON để bật</span>' };
      }
      renderLCD();
      return;
    }

    if (key === 'DEL') {
      if (isAlpha && state.lastClearedRoot) {
        state.editor.root = T.cloneSeq(state.lastClearedRoot);
        state.editor.cursor = { seq: state.editor.root, index: state.editor.root.items.length };
        state.evaluated = false;
        showToast('Đã hoàn tác biểu thức (UNDO)');
        renderLCD();
        return;
      }
      if (state.evaluated) {
        state.evaluated = false;
      }
      T.backspace(state.editor);
      renderLCD();
      return;
    }

    // Evaluate (=)
    if (key === 'EQ') {
      evaluateCurrentExpression(isShift);
      return;
    }

    // S<=>D / a b/c / z
    if (key === 'SD') {
      if (isAlpha) {
        prepareFreshInput(false);
        T.insertChar(state.editor, 'Z', 'var');
        renderLCD();
        return;
      }
      if (state.lastResult && state.lastResult.type === 'real') {
        if (isShift) {
          state.displayFormat = state.displayFormat === 'mixed' ? 'exact' : 'mixed';
        } else {
          state.displayFormat = state.displayFormat === 'exact' ? 'decimal' : 'exact';
        }
        renderLCD();
        return;
      }
      if (state.lastResult && state.lastResult.type === 'complex') {
        state.displayFormat = state.displayFormat === 'polar' ? 'exact' : 'polar';
        renderLCD();
        return;
      }
      return;
    }

    // ENG / ∠ / i
    if (key === 'ENG') {
      if (isShift) {
        prepareFreshInput(true);
        T.insertChar(state.editor, '∠', 'op');
        renderLCD();
        return;
      }
      if (isAlpha) {
        prepareFreshInput(false);
        T.insertChar(state.editor, 'i', 'const');
        renderLCD();
        return;
      }
      if (state.lastResult && state.lastResult.type === 'real') {
        state.displayFormat = state.displayFormat === 'eng' ? 'decimal' : 'eng';
        renderLCD();
      }
      return;
    }

    // DMS / FACT / B
    if (key === 'DMS') {
      if (isAlpha) {
        prepareFreshInput(false);
        T.insertChar(state.editor, 'B', 'var');
        renderLCD();
        return;
      }
      if (isShift) {
        if (state.lastResult && state.lastResult.type === 'real') {
          if (!Number.isInteger(state.lastResult.value)) {
            showToast('FACT chỉ áp dụng cho số nguyên!');
          } else {
            state.displayFormat = state.displayFormat === 'fact' ? 'exact' : 'fact';
            renderLCD();
          }
        } else {
          showToast('Hãy bấm một số nguyên rồi nhấn = trước khi dùng FACT');
        }
        return;
      }
      if (state.evaluated && state.lastResult && state.lastResult.type === 'real') {
        state.displayFormat = state.displayFormat === 'dms' ? 'decimal' : 'dms';
        renderLCD();
      } else {
        prepareFreshInput(false);
        T.insertChar(state.editor, '°', 'postfix');
        renderLCD();
      }
      return;
    }

    // CALC / SOLVE / =
    if (key === 'CALC') {
      if (isAlpha) {
        if (state.evaluated) state.evaluated = false;
        T.insertChar(state.editor, '=', 'char');
        renderLCD();
        return;
      }
      if (isShift) {
        runSolveWorkflow();
        return;
      }
      runCalcWorkflow();
      return;
    }

    // STO / RECALL (SHIFT + STO)
    if (key === 'STO' || key === 'RCL') {
      if (isShift || key === 'RCL') {
        openVariablesModal();
        return;
      }
      state.stoPending = true;
      showToast('Chọn phím biến A–F, x, y, z hoặc M để lưu');
      renderStatusFlags();
      return;
    }

    // M+ / M- / M
    if (key === 'MPLUS') {
      if (isAlpha) {
        prepareFreshInput(false);
        T.insertChar(state.editor, 'M', 'var');
        renderLCD();
        return;
      }
      const val = getNumericResultForStore();
      if (typeof val === 'number') {
        state.vars.M = (typeof state.vars.M === 'number' ? state.vars.M : 0) + (isShift ? -val : val);
        showToast(`${isShift ? 'M−' : 'M+'} thành công (M = ${M.formatDecimal(state.vars.M, 8)})`);
        renderStatusFlags();
      }
      return;
    }

    // OPTN
    if (key === 'OPTN') {
      openOptnModal();
      return;
    }

    // Quick SHIFT shortcuts on 7 (CONST), 8 (CONV), 9 (RESET), 0 (Rnd)
    if (isShift && key === '7') { openConstantsModal(); return; }
    if (isShift && key === '8') { openUnitConvModal(); return; }
    if (isShift && key === '9') { resetVariables(); return; }
    if (isShift && key === '0') {
      if (state.lastResult && state.lastResult.type === 'real') {
        const rounded = Math.round(state.lastResult.value * 1e6) / 1e6;
        state.lastResult = { type: 'real', value: rounded, exact: M.recognizeExactReal(rounded) };
        state.vars.Ans = rounded;
        renderLCD();
      }
      return;
    }

    // ---------- Expression Input Keys ----------
    const isBinaryOp = ['ADD', 'SUB', 'MUL', 'DIV'].includes(key) && !isShift && !isAlpha;
    const isPostfixOp = ['SQ', 'POW', 'INV'].includes(key) && !isAlpha;

    // Digits 0-9 & dot
    if (/^[0-9]$/.test(key)) {
      prepareFreshInput(false);
      T.insertChar(state.editor, key, 'char');
      renderLCD();
      return;
    }
    if (key === 'DOT') {
      prepareFreshInput(false);
      if (isShift) {
        T.insertChar(state.editor, 'Ran#', 'const');
      } else if (isAlpha) {
        T.insertFunc(state.editor, 'RanInt', 'RanInt(');
      } else {
        T.insertChar(state.editor, '.', 'char');
      }
      renderLCD();
      return;
    }

    // Operators + - * / (matching 580 legends: × -> nPr/GCD, ÷ -> nCr/LCM, + -> Pol/Int, − -> Rec/Intg)
    if (key === 'ADD') {
      if (isShift) { prepareFreshInput(false); T.insertFunc(state.editor, 'Pol', 'Pol('); }
      else if (isAlpha) { prepareFreshInput(false); T.insertFunc(state.editor, 'Int', 'Int('); }
      else { prepareFreshInput(true); T.insertChar(state.editor, '+', 'op'); }
      renderLCD();
      return;
    }
    if (key === 'SUB') {
      if (isShift) { prepareFreshInput(false); T.insertFunc(state.editor, 'Rec', 'Rec('); }
      else if (isAlpha) { prepareFreshInput(false); T.insertFunc(state.editor, 'Intg', 'Intg('); }
      else { prepareFreshInput(true); T.insertChar(state.editor, '-', 'op'); }
      renderLCD();
      return;
    }
    if (key === 'MUL') {
      if (isShift) { prepareFreshInput(true); T.insertChar(state.editor, 'nPr', 'op'); }
      else if (isAlpha) { prepareFreshInput(false); T.insertFunc(state.editor, 'GCD', 'GCD('); }
      else { prepareFreshInput(true); T.insertChar(state.editor, '*', 'op'); }
      renderLCD();
      return;
    }
    if (key === 'DIV') {
      if (isShift) { prepareFreshInput(true); T.insertChar(state.editor, 'nCr', 'op'); }
      else if (isAlpha) { prepareFreshInput(false); T.insertFunc(state.editor, 'LCM', 'LCM('); }
      else { prepareFreshInput(true); T.insertChar(state.editor, '/', 'op'); }
      renderLCD();
      return;
    }

    // ×10^x / π / e
    if (key === 'EXP10') {
      if (isShift) { prepareFreshInput(false); T.insertChar(state.editor, 'π', 'const'); }
      else if (isAlpha) { prepareFreshInput(false); T.insertChar(state.editor, 'e', 'const'); }
      else { prepareFreshInput(false); T.insertChar(state.editor, '×10', 'char'); }
      renderLCD();
      return;
    }

    // Ans / % / PreAns
    if (key === 'ANS') {
      if (isShift) {
        prepareFreshInput(true);
        T.insertChar(state.editor, '%', 'postfix');
      } else {
        prepareFreshInput(false);
        T.insertChar(state.editor, isAlpha ? 'PreAns' : 'Ans', 'var');
      }
      renderLCD();
      return;
    }

    // Fraction / a b/c / ÷R
    if (key === 'FRAC') {
      if (isAlpha) {
        prepareFreshInput(true);
        T.insertChar(state.editor, '÷R', 'op');
      } else if (isShift && state.evaluated && state.lastResult && state.lastResult.type === 'real') {
        state.displayFormat = state.displayFormat === 'mixed' ? 'exact' : 'mixed';
      } else {
        prepareFreshInput(false);
        T.insertFrac(state.editor);
      }
      renderLCD();
      return;
    }

    // Sqrt / ³√ / ⁿ√
    if (key === 'SQRT') {
      prepareFreshInput(false);
      if (isShift) T.insertNRoot(state.editor, '3');
      else if (isAlpha) T.insertNRoot(state.editor);
      else T.insertSqrt(state.editor);
      renderLCD();
      return;
    }

    // x² / x³
    if (key === 'SQ') {
      prepareFreshInput(true);
      T.insertSup(state.editor, isShift ? '3' : '2');
      renderLCD();
      return;
    }

    // x^■ / ⁿ√■
    if (key === 'POW') {
      if (isShift) {
        prepareFreshInput(false);
        T.insertNRoot(state.editor);
      } else {
        prepareFreshInput(true);
        T.insertSup(state.editor);
      }
      renderLCD();
      return;
    }

    // x⁻¹ / x! / C
    if (key === 'INV') {
      if (isAlpha) {
        prepareFreshInput(false);
        T.insertChar(state.editor, 'C', 'var');
      } else if (isShift) {
        prepareFreshInput(true);
        T.insertChar(state.editor, '!', 'postfix');
      } else {
        prepareFreshInput(true);
        T.insertSup(state.editor, '-1');
      }
      renderLCD();
      return;
    }

    // Integral / Deriv / :
    if (key === 'INTEG') {
      prepareFreshInput(false);
      if (isShift) T.insertDeriv(state.editor);
      else if (isAlpha) T.insertChar(state.editor, ',', 'char');
      else T.insertInteg(state.editor);
      renderLCD();
      return;
    }

    // Variable X / Σ (SHIFT) / Π (ALPHA)
    if (key === 'VAR_X') {
      prepareFreshInput(false);
      if (isShift) T.insertSum(state.editor);
      else if (isAlpha) T.insertSum(state.editor);
      else T.insertChar(state.editor, 'X', 'var');
      renderLCD();
      return;
    }

    // log_■□ / 10^■
    if (key === 'LOGBASE') {
      prepareFreshInput(false);
      if (isShift) { T.insertChar(state.editor, '1', 'char'); T.insertChar(state.editor, '0', 'char'); T.insertSup(state.editor); }
      else T.insertLogBase(state.editor);
      renderLCD();
      return;
    }

    // log (via keyboard shortcut)
    if (key === 'LOG') {
      prepareFreshInput(false);
      T.insertFunc(state.editor, 'log', 'log(');
      renderLCD();
      return;
    }

    // ln / e^■
    if (key === 'LN') {
      prepareFreshInput(false);
      if (isShift) { T.insertChar(state.editor, 'e', 'const'); T.insertSup(state.editor); }
      else T.insertFunc(state.editor, 'ln', 'ln(');
      renderLCD();
      return;
    }

    // (−) / log / A
    if (key === 'NEG') {
      prepareFreshInput(false);
      if (isAlpha) T.insertChar(state.editor, 'A', 'var');
      else if (isShift) T.insertFunc(state.editor, 'log', 'log(');
      else T.insertChar(state.editor, '-', 'op');
      renderLCD();
      return;
    }

    // sin / cos / tan (with ALPHA D, E, F)
    if (key === 'SIN') {
      prepareFreshInput(false);
      if (isAlpha) T.insertChar(state.editor, 'D', 'var');
      else if (isShift) T.insertFunc(state.editor, 'asin', 'sin⁻¹(');
      else T.insertFunc(state.editor, 'sin', 'sin(');
      renderLCD();
      return;
    }
    if (key === 'COS') {
      prepareFreshInput(false);
      if (isAlpha) T.insertChar(state.editor, 'E', 'var');
      else if (isShift) T.insertFunc(state.editor, 'acos', 'cos⁻¹(');
      else T.insertFunc(state.editor, 'cos', 'cos(');
      renderLCD();
      return;
    }
    if (key === 'TAN') {
      prepareFreshInput(false);
      if (isAlpha) T.insertChar(state.editor, 'F', 'var');
      else if (isShift) T.insertFunc(state.editor, 'atan', 'tan⁻¹(');
      else T.insertFunc(state.editor, 'tan', 'tan(');
      renderLCD();
      return;
    }

    // ( / Abs / x
    if (key === 'LPAREN') {
      prepareFreshInput(false);
      if (isShift) T.insertAbs(state.editor);
      else if (isAlpha) T.insertChar(state.editor, 'X', 'var');
      else T.insertChar(state.editor, '(', 'char');
      renderLCD();
      return;
    }

    // ) / , / y
    if (key === 'RPAREN') {
      prepareFreshInput(false);
      if (isShift) T.insertChar(state.editor, ',', 'char');
      else if (isAlpha) T.insertChar(state.editor, 'Y', 'var');
      else T.insertChar(state.editor, ')', 'char');
      renderLCD();
      return;
    }

    // Silence lint on unused flags
    void isBinaryOp;
    void isPostfixOp;
  }

  function prepareFreshInput(continueWithAns) {
    if (!state.evaluated) return;
    state.evaluated = false;
    const prevWasError = state.lastResult && state.lastResult.type === 'error';
    T.clear(state.editor);
    state.lastResult = null;
    state.displayFormat = 'exact';
    if (continueWithAns && !prevWasError) {
      T.insertChar(state.editor, 'Ans', 'var');
    }
  }

  function getNumericResultForStore() {
    if (state.lastResult) {
      if (state.lastResult.type === 'real') return state.lastResult.value;
      if (state.lastResult.type === 'complex') return state.lastResult.value;
      if (state.lastResult.type === 'divR') return state.lastResult.q;
    }
    return state.vars.Ans || 0;
  }

  function formatStoredVal(v) {
    if (typeof v === 'number') return M.formatDecimal(v, 8);
    return M.formatComplexHTML(v, false);
  }

  function evaluateCurrentExpression(forceDecimal = false) {
    if (T.isEmpty(state.editor)) return;
    try {
      const tokens = T.toEvalTokens(state.editor.root);
      // If user typed '=' in expression, suggest SOLVE
      if (M.findTopLevelToken(tokens, 'op', '=') !== -1) {
        runSolveWorkflow();
        return;
      }
      const res = M.evaluateTokens(tokens, {
        angleUnit: state.settings.angleUnit,
        complexMode: state.mode === '2',
        vars: state.vars
      });
      state.vars.PreAns = state.vars.Ans;
      if (res.type === 'real') state.vars.Ans = res.value;
      else if (res.type === 'complex') state.vars.Ans = res.value;
      else if (res.type === 'divR') state.vars.Ans = res.q;

      state.lastResult = res;
      state.evaluated = true;
      state.displayFormat = forceDecimal ? 'decimal' : 'exact';

      // Push to history
      const exprText = elLcdExpr.textContent || '';
      state.history.push({
        rootClone: T.cloneSeq(state.editor.root),
        exprText,
        resultObj: res
      });
      if (state.history.length > 40) state.history.shift();
      state.historyIndex = state.history.length;
    } catch (err) {
      state.lastResult = { type: 'error', message: err.message || 'Syntax ERROR' };
      state.evaluated = true;
    }
    renderLCD();
  }

  function recallHistory(dir) {
    if (state.history.length === 0) return;
    if (state.historyIndex < 0) state.historyIndex = state.history.length;
    const next = state.historyIndex + dir;
    if (next < 0 || next >= state.history.length) return;
    state.historyIndex = next;
    const h = state.history[next];
    state.editor.root = T.cloneSeq(h.rootClone);
    state.editor.cursor = { seq: state.editor.root, index: state.editor.root.items.length };
    state.lastResult = h.resultObj;
    state.evaluated = true;
    state.displayFormat = 'exact';
    renderLCD();
  }

  // ---------- CALC & SOLVE Modals ----------
  function runCalcWorkflow() {
    if (T.isEmpty(state.editor)) {
      showToast('Hãy nhập biểu thức chứa biến (vd: 2x + 3) trước khi nhấn CALC');
      return;
    }
    const used = T.findUsedVariables(state.editor.root);
    if (used.length === 0) {
      evaluateCurrentExpression(false);
      return;
    }
    openModal('Tính giá trị biểu thức (CALC)', `
      <div class="set-desc">Nhập giá trị cho các biến xuất hiện trong biểu thức:</div>
      ${used.map((v) => `
        <div class="prompt-field">
          <label for="calc-v-${v}">${v === 'X' ? 'x' : v === 'Y' ? 'y' : v} =</label>
          <input id="calc-v-${v}" type="number" step="any" value="${typeof state.vars[v] === 'number' ? state.vars[v] : 0}" />
        </div>
      `).join('')}
      <div class="modal-actions">
        <button class="btn-secondary" id="calc-cancel">Hủy</button>
        <button class="btn-primary" id="calc-run">Tính ngay</button>
      </div>
    `);
    $('calc-cancel').onclick = closeModal;
    $('calc-run').onclick = () => {
      for (const v of used) {
        const num = parseFloat($(`calc-v-${v}`).value);
        state.vars[v] = Number.isFinite(num) ? num : 0;
      }
      closeModal();
      evaluateCurrentExpression(false);
    };
  }

  function runSolveWorkflow() {
    if (T.isEmpty(state.editor)) {
      showToast('Nhập phương trình ẩn x (vd: 2x+5=17) rồi bấm SHIFT + CALC');
      return;
    }
    openModal('Giải phương trình tìm x (SOLVE)', `
      <div class="set-desc">Nhập giá trị dự đoán ban đầu cho x (để tìm nghiệm gần giá trị này):</div>
      <div class="prompt-field">
        <label for="solve-x0">x₀ =</label>
        <input id="solve-x0" type="number" step="any" value="${typeof state.vars.X === 'number' ? state.vars.X : 0}" />
      </div>
      <div class="modal-actions">
        <button class="btn-secondary" id="solve-cancel">Hủy</button>
        <button class="btn-primary" id="solve-go">Tìm nghiệm x</button>
      </div>
    `);
    $('solve-cancel').onclick = closeModal;
    $('solve-go').onclick = () => {
      const x0 = parseFloat($('solve-x0').value) || 0;
      closeModal();
      try {
        const tokens = T.toEvalTokens(state.editor.root);
        const eqIdx = M.findTopLevelToken(tokens, 'op', '=');
        const lhs = eqIdx !== -1 ? tokens.slice(0, eqIdx) : tokens;
        const rhs = eqIdx !== -1 ? tokens.slice(eqIdx + 1) : [];
        const sol = M.solveEquationTokens(lhs, rhs, x0, {
          angleUnit: state.settings.angleUnit,
          vars: state.vars
        });
        state.vars.X = sol.x;
        state.vars.Ans = sol.x;
        const ex = M.recognizeExactReal(sol.x);
        state.lastResult = {
          type: 'info',
          html: `x = ${ex ? ex.html : M.formatDecimalHTML(sol.x, 10)}`
        };
        state.evaluated = true;
      } catch (err) {
        state.lastResult = { type: 'error', message: err.message || 'Can\'t Solve' };
        state.evaluated = true;
      }
      renderLCD();
    };
  }

  // ---------- Mode Switching & Interactive LCD Panels ----------
  function selectMode(id) {
    state.menuOpen = false;
    if (id === 'A') {
      openFormulasModal();
      renderLCD();
      return;
    }
    state.mode = id;
    if (id === '1' || id === '2') {
      state.evaluated = false;
      state.lastResult = null;
    }
    renderLCD();
  }

  // Crisp monochrome calculator-style SVG icons familiar to Vietnamese students
  const MODE_ICONS = {
    // 1: × ÷ / + −
    '1': `<svg class="mt-svg" viewBox="0 0 36 28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M7 4l7 7M14 4l-7 7M22 7.5h9M10.5 16v8M6.5 20h8M22 20h9"/><circle cx="26.5" cy="4" r="1.4" fill="currentColor" stroke="none"/><circle cx="26.5" cy="11" r="1.4" fill="currentColor" stroke="none"/></svg>`,
    // 2: [i | ∠] Complex
    '2': `<svg class="mt-svg" viewBox="0 0 36 28" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="30" height="20" rx="1.5"/><line x1="17" y1="4" x2="17" y2="24"/><text x="10" y="19" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-weight="700" font-size="14" fill="currentColor" stroke="none">i</text><path d="M29 9l-8 10h9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    // 3: 2 8 / 10 16 Base-N
    '3': `<svg class="mt-svg" viewBox="0 0 36 28"><text x="10" y="12" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="900" font-size="11" fill="currentColor">2</text><text x="25" y="12" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="900" font-size="11" fill="currentColor">8</text><text x="10" y="24" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="900" font-size="10.5" fill="currentColor">10</text><text x="25" y="24" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="900" font-size="10.5" fill="currentColor">16</text></svg>`,
    // 4: [ ⊞ ] Matrix
    '4': `<svg class="mt-svg" viewBox="0 0 36 28" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 4H5v20h4M27 4h4v20h-4"/><rect x="11" y="7" width="5" height="5"/><rect x="20" y="7" width="5" height="5"/><rect x="11" y="16" width="5" height="5"/><rect x="20" y="16" width="5" height="5"/></svg>`,
    // 5: 3D Vector arrows (↑ ↗ →)
    '5': `<svg class="mt-svg" viewBox="0 0 36 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 22V6M6.5 9.5L10 6l3.5 3.5"/><path d="M10 22h17M23.5 18.5L27 22l-3.5 3.5"/><path d="M10 22L24 8M19 8h5v5"/></svg>`,
    // 6: Histogram bar chart (Statistics)
    '6': `<svg class="mt-svg" viewBox="0 0 36 28" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 4v19h27" stroke-linecap="round"/><rect x="9" y="16" width="4" height="7"/><rect x="14" y="12" width="4" height="11"/><rect x="19" y="8" width="4" height="15"/><rect x="24" y="14" width="4" height="9"/></svg>`,
    // 7: Table / Spreadsheet f(x)
    '7': `<svg class="mt-svg" viewBox="0 0 36 28" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="28" height="20" rx="1.5"/><line x1="4" y1="10" x2="32" y2="10"/><line x1="18" y1="4" x2="18" y2="24"/><line x1="8" y1="15" x2="14" y2="15"/><line x1="22" y1="15" x2="28" y2="15"/><line x1="8" y1="20" x2="14" y2="20"/><line x1="22" y1="20" x2="28" y2="20"/></svg>`,
    // 8: x y / = 0 (Equation / System)
    '8': `<svg class="mt-svg" viewBox="0 0 36 28"><text x="11" y="12" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="900" font-size="11.5" fill="currentColor">x</text><text x="24" y="12" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="900" font-size="11.5" fill="currentColor">y</text><text x="18" y="24" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="900" font-size="12" fill="currentColor">= 0</text></svg>`,
    // 9: x y / > 0 (Inequality)
    '9': `<svg class="mt-svg" viewBox="0 0 36 28"><text x="11" y="12" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="900" font-size="11.5" fill="currentColor">x</text><text x="24" y="12" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="900" font-size="11.5" fill="currentColor">y</text><text x="18" y="24" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="900" font-size="12" fill="currentColor">&gt; 0</text></svg>`,
    // A: Open book / Formula Handbook
    'A': `<svg class="mt-svg" viewBox="0 0 36 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M18 7c-3-2-8-2-12-1v16c4-1 9-1 12 1 3-2 8-2 12-1V6c-4-1-9-1-12 1z"/><line x1="18" y1="7" x2="18" y2="23"/><line x1="9" y1="11" x2="14" y2="11"/><line x1="9" y1="15" x2="14" y2="15"/><line x1="22" y1="11" x2="27" y2="11"/><line x1="22" y1="15" x2="27" y2="15"/></svg>`,
    // B: TVM Balance / % Growth
    'B': `<svg class="mt-svg" viewBox="0 0 36 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 21l7-7 5 4 11-11"/><path d="M23 7h6v6"/><text x="13" y="26" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="900" font-size="8.5" fill="currentColor" stroke="none">TVM %</text></svg>`,
    // C: GEOM Triangle & Angle
    'C': `<svg class="mt-svg" viewBox="0 0 36 28" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><polygon points="6,23 30,23 14,5"/><path d="M12,23a6,6 0 0 0 -1.5,-4.2"/><rect x="23" y="18" width="5" height="5" stroke-width="1.5"/></svg>`
  };

  function renderModeMenu() {
    const activeId = state.menuHighlightId || state.mode;
    const curModeObj = MODES.find((m) => m.id === activeId) || MODES[0];
    elLcdPanel.innerHTML = `
      <div class="menu-screen">
        <div class="menu-grid">
          ${MODES.map((m) => `
            <button class="menu-tile${activeId === m.id ? ' active' : ''}" data-mode-id="${m.id}" data-mode-label="${escHTML(m.id + ': ' + m.name)}" title="${escHTML(m.id + ': ' + m.name)}">
              ${MODE_ICONS[m.id] || ''}
              <span class="mt-badge">${m.id}</span>
            </button>
          `).join('')}
        </div>
        <div id="menu-caption" class="menu-caption">${escHTML(curModeObj.id + ': ' + curModeObj.name)}</div>
      </div>
    `;
    const capEl = $('menu-caption');
    elLcdPanel.querySelectorAll('.menu-tile').forEach((btn) => {
      btn.onmouseenter = () => {
        state.menuHighlightId = btn.dataset.modeId;
        if (capEl) capEl.textContent = btn.dataset.modeLabel;
      };
      btn.onclick = () => selectMode(btn.dataset.modeId);
    });
  }

  function renderActiveSolverPanel() {
    state.activeSolverInput = null;
    state.solverInputFresh = true;
    switch (state.mode) {
      case '3': renderBaseNPanel(); break;
      case '4': renderMatrixPanel(); break;
      case '5': renderVectorPanel(); break;
      case '6': renderStatsPanel(); break;
      case '7': renderTablePanel(); break;
      case '8': renderEqnPanel(); break;
      case '9': renderIneqPanel(); break;
      case 'B': renderTvmPanel(); break;
      case 'C': renderGeomPanel(); break;
      default: selectMode('1'); return;
    }
    bindSolverInputs();
  }

  function getSolverInputs() {
    return Array.from(elLcdPanel.querySelectorAll('input.solver-input'));
  }

  function setActiveSolverInput(inp, fresh = true) {
    getSolverInputs().forEach((el) => el.classList.remove('active-cell'));
    state.activeSolverInput = inp || null;
    state.solverInputFresh = fresh;
    if (inp) {
      inp.classList.add('active-cell');
      if (inp.scrollIntoView) inp.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  function bindSolverInputs() {
    const inputs = getSolverInputs();
    inputs.forEach((inp) => {
      inp.addEventListener('focus', () => setActiveSolverInput(inp, true));
      inp.addEventListener('click', () => setActiveSolverInput(inp, true));
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          triggerSolverAction(true);
        }
      });
    });
    if (inputs.length > 0) {
      setActiveSolverInput(inputs[0], true);
    }
  }

  function triggerSolverAction(advance = false) {
    const actionBtn =
      $('eq-solve') || $('iq-go') || $('vec-calc') || $('st-run') || $('tb-run') || $('bn-go') || $('tvm-run') || $('geom-run');
    if (actionBtn) actionBtn.click();
    if (advance) {
      const inputs = getSolverInputs();
      if (inputs.length > 1 && state.activeSolverInput) {
        const idx = inputs.indexOf(state.activeSolverInput);
        if (idx !== -1 && idx < inputs.length - 1) {
          setActiveSolverInput(inputs[idx + 1], true);
        }
      }
    }
  }

  function handleSolverKey(key, cap) {
    if (key === 'SHIFT') {
      state.shift = !state.shift;
      state.alpha = false;
      pushKeylog('SHIFT');
      renderStatusFlags();
      return;
    }
    if (key === 'ALPHA') {
      state.alpha = !state.alpha;
      state.shift = false;
      pushKeylog('ALPHA');
      renderStatusFlags();
      return;
    }

    const isShift = state.shift;
    const isAlpha = state.alpha;
    state.shift = false;
    state.alpha = false;
    renderStatusFlags();
    pushKeylog(cap);

    // Mode 6 (Statistics) uses its own real-calculator spreadsheet handler (= advances to next term)
    if (state.mode === '6') {
      handleStatsKey(key, cap);
      return;
    }

    // Base-N quick base switching keys (DEC / HEX / BIN / OCT)
    if (state.mode === '3') {
      const baseSwitch = { SQ: 10, POW: 16, LOGBASE: 2, LN: 8 };
      if (baseSwitch[key]) {
        state.baseCur = baseSwitch[key];
        renderActiveSolverPanel();
        return;
      }
    }

    const inputs = getSolverInputs();
    if (inputs.length === 0) return;
    if (!state.activeSolverInput || !elLcdPanel.contains(state.activeSolverInput)) {
      setActiveSolverInput(inputs[0], true);
    }
    const inp = state.activeSolverInput;
    const isFormulaField = inp.id === 'tb-fx';
    const isStatsField = inp.id === 'st-data';
    const isBaseField = inp.id === 'bn-input';

    // Arrow navigation between cells
    if (key === 'LEFT' || key === 'UP') {
      const idx = inputs.indexOf(inp);
      setActiveSolverInput(inputs[(idx - 1 + inputs.length) % inputs.length], true);
      return;
    }
    if (key === 'RIGHT' || key === 'DOWN') {
      const idx = inputs.indexOf(inp);
      setActiveSolverInput(inputs[(idx + 1) % inputs.length], true);
      return;
    }

    // Clear & Delete
    if (key === 'AC') {
      inp.value = '';
      state.solverInputFresh = false;
      return;
    }
    if (key === 'DEL') {
      inp.value = inp.value.slice(0, -1);
      state.solverInputFresh = false;
      return;
    }

    // Evaluate (=)
    if (key === 'EQ') {
      triggerSolverAction(!isBaseField && !isStatsField);
      return;
    }

    // Helper to insert text into active solver input
    const insertText = (txt, allowReplace = true) => {
      if (allowReplace && state.solverInputFresh) {
        inp.value = txt;
        state.solverInputFresh = false;
      } else {
        inp.value += txt;
        state.solverInputFresh = false;
      }
    };

    // Digits 0-9
    if (/^[0-9]$/.test(key)) {
      if (isBaseField) {
        const d = parseInt(key, 10);
        if (d >= state.baseCur) {
          showToast(`Chữ số ${key} không hợp lệ trong hệ cơ số ${state.baseCur}`);
          return;
        }
      }
      insertText(key, true);
      return;
    }

    // Hex letters A-F in Base-N HEX mode
    if (isBaseField && state.baseCur === 16) {
      const hexMap = { NEG: 'A', DMS: 'B', INV: 'C', SIN: 'D', COS: 'E', TAN: 'F' };
      if (hexMap[key]) {
        insertText(hexMap[key], true);
        return;
      }
    }

    // Decimal dot
    if (key === 'DOT') {
      if (isBaseField) return;
      if (state.solverInputFresh) {
        insertText('0.', true);
      } else if (isFormulaField || isStatsField || !inp.value.includes('.')) {
        insertText('.', false);
      }
      return;
    }

    // Sign / Minus
    if (key === 'NEG' || key === 'SUB') {
      if (isFormulaField) {
        insertText('-', state.solverInputFresh);
        return;
      }
      if (isStatsField) {
        insertText('-', false);
        return;
      }
      if (state.solverInputFresh || inp.value === '' || inp.value === '0') {
        inp.value = '-';
        state.solverInputFresh = false;
      } else if (inp.value.startsWith('-')) {
        inp.value = inp.value.slice(1);
      } else {
        inp.value = '-' + inp.value;
      }
      return;
    }

    // Fraction slash in numeric coefficient fields (e.g. 1/2)
    if ((key === 'FRAC' || key === 'DIV') && !isBaseField && !isFormulaField && !isStatsField) {
      if (!inp.value.includes('/')) insertText('/', false);
      return;
    }

    // Stats mode separators
    if (isStatsField) {
      if (key === 'ADD' || (key === 'RPAREN' && isShift)) { insertText(', ', false); return; }
      if (key === 'INTEG' || key === 'DIV') { insertText(':', false); return; }
      return;
    }

    // Formula input in Table mode (f(x))
    if (isFormulaField) {
      if (key === 'VAR_X' || (key === 'LPAREN' && isAlpha)) { insertText('x', true); return; }
      if (key === 'ADD') { insertText('+', false); return; }
      if (key === 'MUL') { insertText('*', false); return; }
      if (key === 'DIV' || key === 'FRAC') { insertText('/', false); return; }
      if (key === 'SQ') { insertText(isShift ? '^3' : '^2', false); return; }
      if (key === 'POW') { insertText('^', false); return; }
      if (key === 'SQRT') { insertText(isShift ? 'cbrt(' : 'sqrt(', true); return; }
      if (key === 'LPAREN') { insertText(isShift ? 'abs(' : '(', true); return; }
      if (key === 'RPAREN') { insertText(')', false); return; }
      if (key === 'SIN') { insertText(isShift ? 'asin(' : 'sin(', true); return; }
      if (key === 'COS') { insertText(isShift ? 'acos(' : 'cos(', true); return; }
      if (key === 'TAN') { insertText(isShift ? 'atan(' : 'tan(', true); return; }
      if (key === 'LN') { insertText(isShift ? 'e^(' : 'ln(', true); return; }
      if (key === 'LOG' || (key === 'NEG' && isShift)) { insertText('log(', true); return; }
      if (key === 'EXP10') { insertText(isShift ? 'pi' : isAlpha ? 'e' : '*10^', true); return; }
    }
  }

  // --- Mode 3: Base-N ---
  function renderBaseNPanel() {
    const v = state.baseVal;
    elLcdPanel.innerHTML = `
      <div class="solver-head">
        <span class="solver-title">Chuyển đổi Hệ cơ số (32-bit)</span>
        <button class="stab" id="bn-back">← Tính thường</button>
      </div>
      <div class="solver-row" style="margin-bottom:6px;">
        <select id="bn-base" class="solver-input" style="width:64px;">
          <option value="10" ${state.baseCur === 10 ? 'selected' : ''}>DEC</option>
          <option value="16" ${state.baseCur === 16 ? 'selected' : ''}>HEX</option>
          <option value="2" ${state.baseCur === 2 ? 'selected' : ''}>BIN</option>
          <option value="8" ${state.baseCur === 8 ? 'selected' : ''}>OCT</option>
        </select>
        <input id="bn-input" class="solver-input wide" value="${S.formatBaseN(v, state.baseCur).replace(/\s+/g, '')}" />
        <button id="bn-go" class="solver-btn">Đổi</button>
      </div>
      <div class="solver-out">
        <div class="sout-row"><span class="sout-lbl">DEC (10)</span><span class="sout-val">${S.formatBaseN(v, 10)}</span></div>
        <div class="sout-row"><span class="sout-lbl">HEX (16)</span><span class="sout-val">${S.formatBaseN(v, 16)}</span></div>
        <div class="sout-row"><span class="sout-lbl">OCT (8)</span><span class="sout-val">${S.formatBaseN(v, 8)}</span></div>
        <div class="sout-row"><span class="sout-lbl">BIN (2)</span><span class="sout-val" style="font-size:12px;">${S.formatBaseN(v, 2)}</span></div>
      </div>
    `;
    $('bn-back').onclick = () => selectMode('1');
    const convert = () => {
      try {
        state.baseCur = parseInt($('bn-base').value, 10);
        state.baseVal = S.parseBaseN($('bn-input').value, state.baseCur);
        renderActiveSolverPanel();
      } catch (e) {
        showToast(e.message);
      }
    };
    $('bn-go').onclick = convert;
    $('bn-base').onchange = () => { state.baseCur = parseInt($('bn-base').value, 10); renderActiveSolverPanel(); };
  }

  // --- Mode 4: Matrix ---
  function renderMatrixPanel() {
    const n = state.matSize;
    const makeGrid = (prefix, defaults) => {
      let h = `<div style="display:grid;grid-template-columns:repeat(${n},1fr);gap:3px;">`;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const val = defaults[i] && defaults[i][j] !== undefined ? defaults[i][j] : (i === j ? 1 : 0);
          h += `<input id="${prefix}-${i}-${j}" class="solver-input" style="width:100%;" type="text" inputmode="decimal" value="${val}" />`;
        }
      }
      return h + '</div>';
    };
    const defA = n === 2 ? [[1, 2], [3, 4]] : [[1, 2, 0], [0, 1, 1], [2, 0, 1]];
    const defB = n === 2 ? [[2, 0], [1, 3]] : [[1, 0, 2], [1, 1, 0], [0, 2, 1]];

    elLcdPanel.innerHTML = `
      <div class="solver-head">
        <span class="solver-title">Ma trận (${n}×${n})</span>
        <div>
          <button class="stab${n === 2 ? ' active' : ''}" id="m-sz2">2×2</button>
          <button class="stab${n === 3 ? ' active' : ''}" id="m-sz3">3×3</button>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:6px;">
        <div><div class="sout-lbl" style="margin-bottom:2px;">Ma trận A</div>${makeGrid('ma', defA)}</div>
        <div><div class="sout-lbl" style="margin-bottom:2px;">Ma trận B</div>${makeGrid('mb', defB)}</div>
      </div>
      <div class="solver-tabs">
        <button class="solver-btn" data-mop="add">A+B</button>
        <button class="solver-btn" data-mop="sub">A−B</button>
        <button class="solver-btn" data-mop="mul">A×B</button>
        <button class="solver-btn" data-mop="det">det(A)</button>
        <button class="solver-btn" data-mop="inv">A⁻¹</button>
        <button class="solver-btn sec" data-mop="tr">Aᵀ</button>
      </div>
      <div id="mat-out" class="solver-out"><span style="color:#64748b;font-size:11px;">Chạm ô rồi bấm phím số, sau đó chọn phép toán ở trên…</span></div>
    `;
    $('m-sz2').onclick = () => { state.matSize = 2; renderActiveSolverPanel(); };
    $('m-sz3').onclick = () => { state.matSize = 3; renderActiveSolverPanel(); };

    const readMat = (prefix) => {
      const mat = [];
      for (let i = 0; i < n; i++) {
        const row = [];
        for (let j = 0; j < n; j++) row.push(numVal(`${prefix}-${i}-${j}`));
        mat.push(row);
      }
      return mat;
    };
    const renderMatHTML = (mat) => `
      <table class="lcd-table">
        ${mat.map((r) => `<tr>${r.map((v) => `<td>${S.fmtVal(v)}</td>`).join('')}</tr>`).join('')}
      </table>
    `;

    elLcdPanel.querySelectorAll('[data-mop]').forEach((btn) => {
      btn.onclick = () => {
        try {
          const A = readMat('ma'), B = readMat('mb');
          const op = btn.dataset.mop;
          const out = $('mat-out');
          if (op === 'det') {
            out.innerHTML = `<div class="sout-row"><span class="sout-lbl">det(A) =</span><span class="sout-val">${S.fmtVal(S.matDet(A))}</span></div>`;
          } else {
            const R = op === 'add' ? S.matAdd(A, B, 1)
              : op === 'sub' ? S.matAdd(A, B, -1)
              : op === 'mul' ? S.matMul(A, B)
              : op === 'inv' ? S.matInv(A)
              : S.matTranspose(A);
            out.innerHTML = renderMatHTML(R);
          }
        } catch (e) {
          $('mat-out').innerHTML = `<span style="color:#b91c1c;font-weight:700;">${e.message}</span>`;
        }
      };
    });
  }

  // --- Mode 5: Vector Oxyz ---
  function renderVectorPanel() {
    const d = state.vecDim;
    const labels = d === 3 ? ['x', 'y', 'z'] : ['x', 'y'];
    const defA = d === 3 ? [1, 2, -1] : [3, 4];
    const defB = d === 3 ? [2, -1, 0] : [1, -2];
    elLcdPanel.innerHTML = `
      <div class="solver-head">
        <span class="solver-title">Vectơ ${d === 3 ? 'Oxyz (3D)' : 'Oxy (2D)'}</span>
        <div>
          <button class="stab${d === 2 ? ' active' : ''}" id="v-d2">2D</button>
          <button class="stab${d === 3 ? ' active' : ''}" id="v-d3">3D Oxyz</button>
        </div>
      </div>
      <div class="solver-row" style="margin-bottom:4px;">
        <span class="sout-lbl"><b>u</b> = (</span>
        ${labels.map((l, i) => `<input id="va-${i}" class="solver-input" style="width:48px;" type="text" inputmode="decimal" value="${defA[i]}" placeholder="${l}" />`).join('')}
        <span class="sout-lbl">)</span>
      </div>
      <div class="solver-row" style="margin-bottom:6px;">
        <span class="sout-lbl"><b>v</b> = (</span>
        ${labels.map((l, i) => `<input id="vb-${i}" class="solver-input" style="width:48px;" type="text" inputmode="decimal" value="${defB[i]}" placeholder="${l}" />`).join('')}
        <span class="sout-lbl">)</span>
        <button id="vec-calc" class="solver-btn">Tính</button>
      </div>
      <div id="vec-out" class="solver-out"></div>
    `;
    $('v-d2').onclick = () => { state.vecDim = 2; renderActiveSolverPanel(); };
    $('v-d3').onclick = () => { state.vecDim = 3; renderActiveSolverPanel(); };

    const runVec = () => {
      const a = labels.map((_, i) => numVal(`va-${i}`));
      const b = labels.map((_, i) => numVal(`vb-${i}`));
      const r = S.vecOps(a, b, state.settings.angleUnit);
      const fmtV = (v) => `(${v.map((c) => S.fmtVal(c)).join(' ; ')})`;
      const unitSym = state.settings.angleUnit === 'DEG' ? '°' : ` ${state.settings.angleUnit}`;
      $('vec-out').innerHTML = `
        <div class="sout-row"><span class="sout-lbl"><b>u</b> · <b>v</b> (vô hướng)</span><span class="sout-val">${S.fmtVal(r.dot)}</span></div>
        ${r.cross ? `<div class="sout-row"><span class="sout-lbl">[<b>u</b>, <b>v</b>] (có hướng)</span><span class="sout-val">${fmtV(r.cross)}</span></div>` : ''}
        <div class="sout-row"><span class="sout-lbl">|<b>u</b>| ; |<b>v</b>|</span><span class="sout-val">${S.fmtVal(r.lenA)} ; ${S.fmtVal(r.lenB)}</span></div>
        <div class="sout-row"><span class="sout-lbl">Góc (<b>u</b>, <b>v</b>)</span><span class="sout-val">${r.angle !== null ? M.formatDecimalHTML(r.angle, 6) + unitSym : '—'}</span></div>
        <div class="sout-row"><span class="sout-lbl"><b>u</b> + <b>v</b></span><span class="sout-val">${fmtV(r.sum)}</span></div>
        ${r.isPerp ? '<div class="sout-row"><span class="sout-lbl">Nhận xét</span><span class="sout-val"><b>u</b> ⊥ <b>v</b> (Vuông góc)</span></div>' : ''}
        ${r.isParallel ? '<div class="sout-row"><span class="sout-lbl">Nhận xét</span><span class="sout-val"><b>u</b> ∥ <b>v</b> (Cùng phương)</span></div>' : ''}
      `;
    };
    $('vec-calc').onclick = runVec;
    runVec();
  }

  // --- Mode 6: Statistics (Real-Calculator Row-by-Row Sequence Entry) ---
  function parseStatNum(raw) {
    const s = String(raw || '').trim().replace(/−/g, '-').replace(/,/g, '.');
    if (!s) return NaN;
    if (s.includes('/')) {
      const [n, d] = s.split('/').map(Number);
      if (Number.isFinite(n) && Number.isFinite(d) && d !== 0) return n / d;
    }
    return parseFloat(s);
  }

  function getValidStatEntries() {
    const out = [];
    for (const r of state.statRows) {
      const x = parseStatNum(r.x);
      if (!Number.isFinite(x)) continue;
      const fRaw = state.statShowFreq ? parseStatNum(r.f) : 1;
      const f = Number.isFinite(fRaw) && fRaw > 0 ? fRaw : 1;
      out.push({ x, f });
    }
    return out;
  }

  function ensureTrailingStatRow() {
    if (state.statRows.length === 0) {
      state.statRows.push({ x: '', f: '1' });
    }
    const last = state.statRows[state.statRows.length - 1];
    if (String(last.x).trim() !== '') {
      state.statRows.push({ x: '', f: '1' });
    }
  }

  function commitStatBuffer() {
    if (!state.statEditing) return;
    const { row, col } = state.statCursor;
    if (!state.statRows[row]) state.statRows[row] = { x: '', f: '1' };
    const val = state.statBuffer.trim();
    if (col === 'x') {
      state.statRows[row].x = val;
      if (val !== '' && !String(state.statRows[row].f || '').trim()) {
        state.statRows[row].f = '1';
      }
    } else {
      state.statRows[row].f = val || '1';
    }
    state.statEditing = false;
    state.statBuffer = '';
    ensureTrailingStatRow();
  }

  function handleStatsKey(key, cap) {
    if (key === 'OPTN') {
      commitStatBuffer();
      if (state.statView === 'table') {
        if (getValidStatEntries().length === 0) {
          showToast('Hãy nhập ít nhất 1 số hạng rồi nhấn =');
          return;
        }
        state.statView = 'result';
      } else {
        state.statView = 'table';
      }
      renderActiveSolverPanel();
      return;
    }

    // In Result view: AC / LEFT / EQ returns to data table
    if (state.statView === 'result') {
      if (key === 'AC' || key === 'LEFT' || key === 'EQ') {
        state.statView = 'table';
        renderActiveSolverPanel();
      }
      return;
    }

    ensureTrailingStatRow();
    const maxRow = state.statRows.length - 1;
    if (state.statCursor.row > maxRow) state.statCursor.row = maxRow;
    if (!state.statShowFreq) state.statCursor.col = 'x';

    // Arrow navigation inside table
    if (key === 'UP') {
      commitStatBuffer();
      state.statCursor.row = Math.max(0, state.statCursor.row - 1);
      renderActiveSolverPanel();
      return;
    }
    if (key === 'DOWN') {
      commitStatBuffer();
      state.statCursor.row = Math.min(state.statRows.length - 1, state.statCursor.row + 1);
      renderActiveSolverPanel();
      return;
    }
    if (key === 'LEFT' || key === 'RIGHT') {
      if (state.statShowFreq) {
        commitStatBuffer();
        state.statCursor.col = state.statCursor.col === 'x' ? 'f' : 'x';
        renderActiveSolverPanel();
      }
      return;
    }

    // "=" commits current number and moves straight to the NEXT term (just like a real calculator!)
    if (key === 'EQ') {
      const { row, col } = state.statCursor;
      if (state.statEditing) {
        const val = state.statBuffer.trim();
        if (val !== '' && !Number.isFinite(parseStatNum(val))) {
          showToast('Giá trị nhập không hợp lệ');
          return;
        }
        commitStatBuffer();
      } else {
        // Pressing = on a filled cell advances down; on an empty last row opens results if data exists
        const rowObj = state.statRows[row];
        const curVal = String((rowObj && rowObj[col]) || '').trim();
        if (curVal === '' && row === state.statRows.length - 1 && getValidStatEntries().length > 0) {
          state.statView = 'result';
          renderActiveSolverPanel();
          return;
        }
      }
      ensureTrailingStatRow();
      state.statCursor.row = Math.min(row + 1, state.statRows.length - 1);
      renderActiveSolverPanel();
      return;
    }

    // DEL: backspace current buffer or clear existing cell
    if (key === 'DEL') {
      if (state.statEditing) {
        state.statBuffer = state.statBuffer.slice(0, -1);
      } else {
        const { row, col } = state.statCursor;
        const rowObj = state.statRows[row];
        const cur = String((rowObj && rowObj[col]) || '');
        if (cur.length > 0) {
          state.statEditing = true;
          state.statBuffer = cur.slice(0, -1);
        } else if (state.statRows.length > 1 && row < state.statRows.length - 1) {
          state.statRows.splice(row, 1);
          state.statCursor.row = Math.min(row, state.statRows.length - 1);
        }
      }
      renderActiveSolverPanel();
      return;
    }

    // AC: clear current cell value
    if (key === 'AC') {
      const { row, col } = state.statCursor;
      state.statEditing = false;
      state.statBuffer = '';
      if (state.statRows[row]) {
        if (col === 'x') state.statRows[row].x = '';
        else state.statRows[row].f = '1';
      }
      renderActiveSolverPanel();
      return;
    }

    // Number & Sign & Fraction input into active cell
    const startOrAppend = (ch) => {
      if (!state.statEditing) {
        state.statEditing = true;
        state.statBuffer = ch;
      } else {
        state.statBuffer += ch;
      }
      renderActiveSolverPanel();
    };

    if (/^[0-9]$/.test(key)) {
      startOrAppend(key);
      return;
    }
    if (key === 'DOT') {
      if (!state.statEditing) {
        startOrAppend('0.');
      } else if (!state.statBuffer.includes('.')) {
        startOrAppend('.');
      }
      return;
    }
    if (key === 'NEG' || key === 'SUB') {
      if (!state.statEditing || state.statBuffer === '') {
        state.statEditing = true;
        state.statBuffer = '-';
      } else if (state.statBuffer.startsWith('-')) {
        state.statBuffer = state.statBuffer.slice(1);
      } else {
        state.statBuffer = '-' + state.statBuffer;
      }
      renderActiveSolverPanel();
      return;
    }
    if (key === 'FRAC' || key === 'DIV') {
      if (state.statEditing && !state.statBuffer.includes('/')) {
        startOrAppend('/');
      }
      return;
    }
    void cap;
  }

  function renderStatsPanel() {
    ensureTrailingStatRow();
    const entries = getValidStatEntries();

    if (state.statView === 'result') {
      let bodyHTML = '';
      try {
        const r = S.computeStats(entries);
        bodyHTML = `
          <div class="solver-out">
            <div class="sout-row"><span class="sout-lbl">Trung bình x̄</span><span class="sout-val">${S.fmtVal(r.mean)}</span></div>
            <div class="sout-row"><span class="sout-lbl">Cỡ mẫu n ; Σx ; Σx²</span><span class="sout-val">${r.n} ; ${M.formatDecimalHTML(r.sumX, 6)} ; ${M.formatDecimalHTML(r.sumX2, 6)}</span></div>
            <div class="sout-row"><span class="sout-lbl">Phương sai σ²x ; s²x</span><span class="sout-val">${M.formatDecimalHTML(r.varPop, 6)} ; ${M.formatDecimalHTML(r.varSamp, 6)}</span></div>
            <div class="sout-row"><span class="sout-lbl">Độ lệch chuẩn σx ; sx</span><span class="sout-val">${M.formatDecimalHTML(r.sdPop, 6)} ; ${M.formatDecimalHTML(r.sdSamp, 6)}</span></div>
            <div class="sout-row"><span class="sout-lbl">Q₁ ; Med ; Q₃</span><span class="sout-val">${S.fmtVal(r.q1)} ; ${S.fmtVal(r.med)} ; ${S.fmtVal(r.q3)}</span></div>
            <div class="sout-row"><span class="sout-lbl">Min ; Max</span><span class="sout-val">${S.fmtVal(r.min)} ; ${S.fmtVal(r.max)}</span></div>
          </div>
        `;
      } catch (e) {
        bodyHTML = `<div class="solver-out"><span style="color:#b91c1c;font-weight:700;">${e.message}</span></div>`;
      }
      elLcdPanel.innerHTML = `
        <div class="solver-head">
          <span class="solver-title">Kết quả Thống kê 1 biến</span>
          <button class="solver-btn" id="st-back-tbl">← Nhập tiếp (AC)</button>
        </div>
        ${bodyHTML}
      `;
      $('st-back-tbl').onclick = () => {
        state.statView = 'table';
        renderActiveSolverPanel();
      };
      return;
    }

    // Table view
    const showF = state.statShowFreq;
    let summaryText = 'Nhập số rồi bấm = để qua số kế tiếp';
    if (entries.length > 0) {
      try {
        const r = S.computeStats(entries);
        summaryText = `n = ${r.n}  |  x̄ = ${S.fmtPlain(r.mean)}  |  σx = ${M.formatDecimal(r.sdPop, 5)}`;
      } catch { /* ignore */ }
    }

    elLcdPanel.innerHTML = `
      <div class="solver-head">
        <span class="solver-title">Thống kê 1 biến</span>
        <div style="display:flex;gap:4px;">
          <button class="stab${showF ? ' active' : ''}" id="st-freq" title="Bật/tắt cột Tần số">Freq: ${showF ? 'Bật' : 'Tắt'}</button>
          <button class="stab" id="st-clear" title="Xóa toàn bộ bảng">Xóa</button>
          <button class="solver-btn" id="st-res" title="Hoặc nhấn phím OPTN">Kết quả</button>
        </div>
      </div>
      <div id="st-wrap" class="stat-table-wrap">
        <table class="stat-table">
          <thead>
            <tr>
              <th style="width:30px;">#</th>
              <th>x</th>
              ${showF ? '<th style="width:58px;">Freq</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${state.statRows.map((r, i) => {
              const isActiveX = state.statCursor.row === i && state.statCursor.col === 'x';
              const isActiveF = showF && state.statCursor.row === i && state.statCursor.col === 'f';
              const dispX = isActiveX && state.statEditing ? state.statBuffer + '▎' : (r.x !== '' ? r.x : (isActiveX ? '▎' : ''));
              const dispF = isActiveF && state.statEditing ? state.statBuffer + '▎' : (r.f || '1');
              return `
                <tr>
                  <td class="stat-idx">${i + 1}</td>
                  <td class="stat-cell${isActiveX ? ' active' : ''}" data-srow="${i}" data-scol="x">${escHTML(dispX)}</td>
                  ${showF ? `<td class="stat-cell${isActiveF ? ' active' : ''}" data-srow="${i}" data-scol="f">${escHTML(dispF)}</td>` : ''}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
      <div class="stat-mini-bar">
        <span>${escHTML(summaryText)}</span>
        <span style="color:#2563eb;">OPTN: Chi tiết</span>
      </div>
    `;

    // Scroll active cell into view
    const activeCell = elLcdPanel.querySelector('.stat-cell.active');
    if (activeCell && activeCell.scrollIntoView) {
      activeCell.scrollIntoView({ block: 'nearest' });
    }

    elLcdPanel.querySelectorAll('.stat-cell').forEach((td) => {
      td.onclick = () => {
        commitStatBuffer();
        state.statCursor = { row: parseInt(td.dataset.srow, 10), col: td.dataset.scol };
        renderActiveSolverPanel();
      };
    });
    $('st-freq').onclick = () => {
      commitStatBuffer();
      state.statShowFreq = !state.statShowFreq;
      if (!state.statShowFreq) state.statCursor.col = 'x';
      renderActiveSolverPanel();
    };
    $('st-clear').onclick = () => {
      state.statRows = [{ x: '', f: '1' }];
      state.statCursor = { row: 0, col: 'x' };
      state.statEditing = false;
      state.statBuffer = '';
      renderActiveSolverPanel();
    };
    $('st-res').onclick = () => {
      commitStatBuffer();
      if (getValidStatEntries().length === 0) {
        showToast('Hãy nhập ít nhất 1 số hạng rồi nhấn =');
        return;
      }
      state.statView = 'result';
      renderActiveSolverPanel();
    };
  }

  // --- Mode 7: Table f(x) ---
  function renderTablePanel() {
    elLcdPanel.innerHTML = `
      <div class="solver-head">
        <span class="solver-title">Bảng giá trị f(x) (TABLE)</span>
        <button class="solver-btn" id="tb-run">Lập bảng</button>
      </div>
      <div class="solver-row" style="margin-bottom:4px;">
        <span class="sout-lbl">f(x)=</span>
        <input id="tb-fx" class="solver-input" style="flex:1;text-align:left;" value="x^2 - 4*x + 3" />
      </div>
      <div class="solver-row" style="margin-bottom:6px;">
        <span class="sout-lbl">Từ</span><input id="tb-start" class="solver-input" style="width:52px;" type="text" inputmode="decimal" value="0" />
        <span class="sout-lbl">Đến</span><input id="tb-end" class="solver-input" style="width:52px;" type="text" inputmode="decimal" value="4" />
        <span class="sout-lbl">Bước</span><input id="tb-step" class="solver-input" style="width:52px;" type="text" inputmode="decimal" value="0.5" />
      </div>
      <div id="tb-out" style="max-height:92px;overflow-y:auto;"></div>
    `;
    const run = () => {
      try {
        const exprStr = $('tb-fx').value.trim();
        const start = numVal('tb-start');
        const end = numVal('tb-end');
        const step = numVal('tb-step');
        if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(step) || step <= 0) {
          throw new Error('Bước nhảy Step phải > 0');
        }
        const tokens = parseSimpleFormulaString(exprStr);
        const rows = [];
        for (let i = 0; i < 65; i++) {
          const x = start + i * step;
          if (x > end + 1e-9) break;
          let yHtml = 'ERROR';
          try {
            const res = M.evaluateTokens(tokens, {
              angleUnit: state.settings.angleUnit,
              complexMode: false,
              vars: Object.assign({}, state.vars, { X: x })
            });
            yHtml = res.type === 'real' ? (res.exact ? res.exact.html : M.formatDecimalHTML(res.value, 7)) : 'ERROR';
          } catch { yHtml = 'ERROR'; }
          rows.push({ x: M.cleanZero(x), yHtml });
        }
        $('tb-out').innerHTML = `
          <table class="lcd-table">
            <thead><tr><th>x</th><th>f(x)</th></tr></thead>
            <tbody>
              ${rows.map((r) => `<tr><td>${M.formatDecimalHTML(r.x, 7)}</td><td>${r.yHtml}</td></tr>`).join('')}
            </tbody>
          </table>
        `;
      } catch (e) {
        $('tb-out').innerHTML = `<span style="color:#b91c1c;font-weight:700;">${e.message}</span>`;
      }
    };
    $('tb-run').onclick = run;
    run();
  }

  // Simple text tokenizer for Table mode f(x) input (supports ^, sin, cos, tan, sqrt, ln, log, pi, e, x)
  function parseSimpleFormulaString(str) {
    const tokens = [];
    let i = 0;
    const s = str.replace(/\s+/g, '');
    while (i < s.length) {
      const ch = s[i];
      if (/[0-9.]/.test(ch)) {
        let num = '';
        while (i < s.length && /[0-9.]/.test(s[i])) num += s[i++];
        tokens.push({ type: 'number', value: num });
        continue;
      }
      if (/[a-zA-Zπ]/.test(ch)) {
        let word = '';
        while (i < s.length && /[a-zA-Zπ]/.test(s[i])) word += s[i++];
        const lw = word.toLowerCase();
        if (lw === 'x') tokens.push({ type: 'var', value: 'X' });
        else if (lw === 'pi' || word === 'π') tokens.push({ type: 'const', value: 'π' });
        else if (lw === 'e') tokens.push({ type: 'const', value: 'e' });
        else if (['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'ln', 'log', 'sqrt', 'cbrt', 'abs'].includes(lw)) {
          const fnName = lw === 'abs' ? 'Abs' : lw;
          if (s[i] === '(') i++;
          tokens.push({ type: 'func', value: fnName });
        } else {
          throw new Error(`Không hiểu ký hiệu "${word}"`);
        }
        continue;
      }
      if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
        tokens.push({ type: 'op', value: ch });
        i++;
        continue;
      }
      if (ch === '×') { tokens.push({ type: 'op', value: '*' }); i++; continue; }
      if (ch === '÷') { tokens.push({ type: 'op', value: '/' }); i++; continue; }
      if (ch === '−') { tokens.push({ type: 'op', value: '-' }); i++; continue; }
      if (ch === '(') { tokens.push({ type: 'lparen', value: '(' }); i++; continue; }
      if (ch === ')') { tokens.push({ type: 'rparen', value: ')' }); i++; continue; }
      if (ch === ',') { tokens.push({ type: 'comma', value: ',' }); i++; continue; }
      throw new Error(`Ký tự không hợp lệ "${ch}"`);
    }
    return tokens;
  }

  // --- Mode 8: Equations & Systems ---
  function renderEqnPanel() {
    const tab = state.eqnTab;
    let formHTML = '';
    if (tab === 'quad') {
      formHTML = `
        <div class="solver-row">
          <input id="eq-a" class="solver-input" type="text" inputmode="decimal" value="1" /><span>x² +</span>
          <input id="eq-b" class="solver-input" type="text" inputmode="decimal" value="-5" /><span>x +</span>
          <input id="eq-c" class="solver-input" type="text" inputmode="decimal" value="6" /><span>= 0</span>
          <button id="eq-solve" class="solver-btn">Giải</button>
        </div>
      `;
    } else if (tab === 'cubic') {
      formHTML = `
        <div class="solver-row">
          <input id="eq-a" class="solver-input" style="width:46px;" type="text" inputmode="decimal" value="1" /><span>x³+</span>
          <input id="eq-b" class="solver-input" style="width:46px;" type="text" inputmode="decimal" value="-3" /><span>x²+</span>
          <input id="eq-c" class="solver-input" style="width:46px;" type="text" inputmode="decimal" value="0" /><span>x+</span>
          <input id="eq-d" class="solver-input" style="width:46px;" type="text" inputmode="decimal" value="2" /><span>=0</span>
          <button id="eq-solve" class="solver-btn">Giải</button>
        </div>
      `;
    } else if (tab === 'sys2') {
      formHTML = `
        <div class="solver-row" style="margin-bottom:3px;">
          <input id="s2-a1" class="solver-input" type="text" inputmode="decimal" value="2" /><span>x +</span>
          <input id="s2-b1" class="solver-input" type="text" inputmode="decimal" value="1" /><span>y =</span>
          <input id="s2-c1" class="solver-input" type="text" inputmode="decimal" value="5" />
        </div>
        <div class="solver-row">
          <input id="s2-a2" class="solver-input" type="text" inputmode="decimal" value="1" /><span>x +</span>
          <input id="s2-b2" class="solver-input" type="text" inputmode="decimal" value="-1" /><span>y =</span>
          <input id="s2-c2" class="solver-input" type="text" inputmode="decimal" value="1" />
          <button id="eq-solve" class="solver-btn">Giải</button>
        </div>
      `;
    } else {
      const def3 = [[1, 1, 1, 6], [2, -1, 1, 3], [1, 2, -1, 2]];
      formHTML = def3.map((r, i) => `
        <div class="solver-row" style="margin-bottom:2px;">
          <input id="s3-${i}-0" class="solver-input" style="width:44px;" type="text" inputmode="decimal" value="${r[0]}" /><span>x+</span>
          <input id="s3-${i}-1" class="solver-input" style="width:44px;" type="text" inputmode="decimal" value="${r[1]}" /><span>y+</span>
          <input id="s3-${i}-2" class="solver-input" style="width:44px;" type="text" inputmode="decimal" value="${r[2]}" /><span>z=</span>
          <input id="s3-${i}-3" class="solver-input" style="width:44px;" type="text" inputmode="decimal" value="${r[3]}" />
        </div>
      `).join('') + `<button id="eq-solve" class="solver-btn" style="margin-top:3px;">Giải hệ 3 ẩn</button>`;
    }

    elLcdPanel.innerHTML = `
      <div class="solver-tabs">
        <button class="stab${tab === 'quad' ? ' active' : ''}" data-etab="quad">PT bậc 2</button>
        <button class="stab${tab === 'cubic' ? ' active' : ''}" data-etab="cubic">PT bậc 3</button>
        <button class="stab${tab === 'sys2' ? ' active' : ''}" data-etab="sys2">Hệ 2 ẩn</button>
        <button class="stab${tab === 'sys3' ? ' active' : ''}" data-etab="sys3">Hệ 3 ẩn</button>
      </div>
      <div class="solver-grid">${formHTML}</div>
      <div id="eq-out" class="solver-out"></div>
    `;
    elLcdPanel.querySelectorAll('[data-etab]').forEach((b) => {
      b.onclick = () => { state.eqnTab = b.dataset.etab; renderActiveSolverPanel(); };
    });

    const solve = () => {
      let res;
      if (tab === 'quad') {
        res = S.solveQuadratic(numVal('eq-a'), numVal('eq-b'), numVal('eq-c'));
      } else if (tab === 'cubic') {
        res = S.solveCubic(numVal('eq-a'), numVal('eq-b'), numVal('eq-c'), numVal('eq-d'));
      } else if (tab === 'sys2') {
        res = S.solveLinear2(numVal('s2-a1'), numVal('s2-b1'), numVal('s2-c1'), numVal('s2-a2'), numVal('s2-b2'), numVal('s2-c2'));
      } else {
        const mat = [0, 1, 2].map((i) => [0, 1, 2, 3].map((j) => numVal(`s3-${i}-${j}`)));
        res = S.solveLinear3(mat);
      }
      $('eq-out').innerHTML = res.rows
        .map((r) => `<div class="sout-row"><span class="sout-lbl">${r.label}</span><span class="sout-val">${r.html}</span></div>`)
        .join('');
    };
    $('eq-solve').onclick = solve;
    solve();
  }

  // --- Mode 9: Inequalities ---
  function renderIneqPanel() {
    const tab = state.ineqTab;
    const ops = [
      { v: '>', lbl: '> 0' },
      { v: '<', lbl: '< 0' },
      { v: '>=', lbl: '≥ 0' },
      { v: '<=', lbl: '≤ 0' }
    ];
    elLcdPanel.innerHTML = `
      <div class="solver-tabs">
        <button class="stab${tab === 'quad' ? ' active' : ''}" id="iq-2">Bất PT bậc 2</button>
        <button class="stab${tab === 'cubic' ? ' active' : ''}" id="iq-3">Bất PT bậc 3</button>
        ${ops.map((o) => `<button class="stab${state.ineqOp === o.v ? ' active' : ''}" data-iop="${o.v}">${o.lbl}</button>`).join('')}
      </div>
      <div class="solver-row" style="margin-bottom:6px;">
        ${tab === 'quad'
          ? `<input id="iq-a" class="solver-input" type="text" inputmode="decimal" value="1" /><span>x²+</span>
             <input id="iq-b" class="solver-input" type="text" inputmode="decimal" value="-3" /><span>x+</span>
             <input id="iq-c" class="solver-input" type="text" inputmode="decimal" value="2" />`
          : `<input id="iq-a" class="solver-input" style="width:44px;" type="text" inputmode="decimal" value="1" /><span>x³+</span>
             <input id="iq-b" class="solver-input" style="width:44px;" type="text" inputmode="decimal" value="-6" /><span>x²+</span>
             <input id="iq-c" class="solver-input" style="width:44px;" type="text" inputmode="decimal" value="11" /><span>x+</span>
             <input id="iq-d" class="solver-input" style="width:44px;" type="text" inputmode="decimal" value="-6" />`
        }
        <button id="iq-go" class="solver-btn">Giải</button>
      </div>
      <div id="iq-out" class="solver-out"></div>
    `;
    $('iq-2').onclick = () => { state.ineqTab = 'quad'; renderActiveSolverPanel(); };
    $('iq-3').onclick = () => { state.ineqTab = 'cubic'; renderActiveSolverPanel(); };
    elLcdPanel.querySelectorAll('[data-iop]').forEach((b) => {
      b.onclick = () => { state.ineqOp = b.dataset.iop; renderActiveSolverPanel(); };
    });
    const run = () => {
      const coeffs = tab === 'quad'
        ? [numVal('iq-a'), numVal('iq-b'), numVal('iq-c')]
        : [numVal('iq-a'), numVal('iq-b'), numVal('iq-c'), numVal('iq-d')];
      const res = S.solveInequality(tab === 'quad' ? 2 : 3, coeffs, state.ineqOp);
      $('iq-out').innerHTML = `<div class="sout-row"><span class="sout-lbl">Tập nghiệm</span><span class="sout-val">${res.html}</span></div>`;
    };
    $('iq-go').onclick = run;
    run();
  }

  // --- Mode B: TVM (Toán Tài Chính: Lãi đơn, Lãi kép, Số tiền TT hàng kỳ) ---
  function renderTvmPanel() {
    const tab = state.tvmTab;
    let bodyHTML = '';

    if (tab === 'simple') {
      bodyHTML = `
        <div class="solver-grid">
          <div class="solver-row">
            <span class="sout-lbl">Vốn gốc P:</span>
            <input id="tvm-p" class="solver-input" style="width:98px;" type="text" inputmode="decimal" value="10000000" />
            <span class="sout-lbl">r (%/kỳ):</span>
            <input id="tvm-r" class="solver-input" style="width:52px;" type="text" inputmode="decimal" value="6" />
          </div>
          <div class="solver-row">
            <span class="sout-lbl">Số kỳ n:</span>
            <input id="tvm-n" class="solver-input" style="width:64px;" type="text" inputmode="decimal" value="3" />
            <button id="tvm-run" class="solver-btn">Tính lãi đơn</button>
          </div>
        </div>
      `;
    } else if (tab === 'compound') {
      const cm = state.tvmCompMode;
      bodyHTML = `
        <div class="solver-tabs">
          <button class="stab${cm === 'fv' ? ' active' : ''}" data-tcm="fv">Tìm Tổng (FV)</button>
          <button class="stab${cm === 'pv' ? ' active' : ''}" data-tcm="pv">Tìm Vốn (PV)</button>
          <button class="stab${cm === 'n' ? ' active' : ''}" data-tcm="n">Tìm Số kỳ (n)</button>
        </div>
        <div class="solver-grid">
          <div class="solver-row">
            <span class="sout-lbl">${cm === 'pv' ? 'Mục tiêu FV:' : 'Vốn gốc PV:'}</span>
            <input id="tvm-v1" class="solver-input" style="width:96px;" type="text" inputmode="decimal" value="${cm === 'pv' ? '20000000' : '10000000'}" />
            <span class="sout-lbl">r (%):</span>
            <input id="tvm-r" class="solver-input" style="width:48px;" type="text" inputmode="decimal" value="7" />
          </div>
          <div class="solver-row">
            ${cm === 'n'
              ? `<span class="sout-lbl">Mục tiêu FV:</span><input id="tvm-v2" class="solver-input" style="width:96px;" type="text" inputmode="decimal" value="20000000" />`
              : `<span class="sout-lbl">Số kỳ n:</span><input id="tvm-n" class="solver-input" style="width:52px;" type="text" inputmode="decimal" value="5" />`
            }
            <span class="sout-lbl">Ghép m/kỳ:</span>
            <input id="tvm-m" class="solver-input" style="width:40px;" type="text" inputmode="decimal" value="1" />
            <button id="tvm-run" class="solver-btn">Tính</button>
          </div>
        </div>
      `;
    } else {
      const pm = state.tvmPerMode;
      bodyHTML = `
        <div class="solver-tabs">
          <button class="stab${pm === 'loan' ? ' active' : ''}" data-tpm="loan">Vay trả góp (Tìm PMT)</button>
          <button class="stab${pm === 'save' ? ' active' : ''}" data-tpm="save">Gửi góp đều (Tìm FV)</button>
        </div>
        <div class="solver-grid">
          <div class="solver-row">
            <span class="sout-lbl">${pm === 'loan' ? 'Số tiền vay:' : 'Gửi mỗi kỳ:'}</span>
            <input id="tvm-amt" class="solver-input" style="width:98px;" type="text" inputmode="decimal" value="${pm === 'loan' ? '10000000' : '1000000'}" />
            <span class="sout-lbl">r (%/kỳ):</span>
            <input id="tvm-r" class="solver-input" style="width:50px;" type="text" inputmode="decimal" value="1" />
          </div>
          <div class="solver-row">
            <span class="sout-lbl">Số kỳ n:</span>
            <input id="tvm-n" class="solver-input" style="width:58px;" type="text" inputmode="decimal" value="12" />
            <button id="tvm-run" class="solver-btn">${pm === 'loan' ? 'Tính TT hàng kỳ' : 'Tính tích lũy'}</button>
          </div>
        </div>
      `;
    }

    elLcdPanel.innerHTML = `
      <div class="solver-tabs">
        <button class="stab${tab === 'simple' ? ' active' : ''}" data-ttab="simple">1: Lãi đơn</button>
        <button class="stab${tab === 'compound' ? ' active' : ''}" data-ttab="compound">2: Lãi kép</button>
        <button class="stab${tab === 'periodic' ? ' active' : ''}" data-ttab="periodic">3: TT hàng kỳ</button>
      </div>
      ${bodyHTML}
      <div id="tvm-out" class="solver-out"></div>
    `;

    elLcdPanel.querySelectorAll('[data-ttab]').forEach((b) => {
      b.onclick = () => { state.tvmTab = b.dataset.ttab; renderActiveSolverPanel(); };
    });
    elLcdPanel.querySelectorAll('[data-tcm]').forEach((b) => {
      b.onclick = () => { state.tvmCompMode = b.dataset.tcm; renderActiveSolverPanel(); };
    });
    elLcdPanel.querySelectorAll('[data-tpm]').forEach((b) => {
      b.onclick = () => { state.tvmPerMode = b.dataset.tpm; renderActiveSolverPanel(); };
    });

    const run = () => {
      try {
        const out = $('tvm-out');
        if (tab === 'simple') {
          const r = S.tvmSimple(numVal('tvm-p'), numVal('tvm-r'), numVal('tvm-n'));
          out.innerHTML = `
            <div class="sout-row"><span class="sout-lbl">Tiền lãi đơn I</span><span class="sout-val">${S.fmtMoney(r.interest)}</span></div>
            <div class="sout-row"><span class="sout-lbl">Tổng nhận (Gốc + Lãi)</span><span class="sout-val">${S.fmtMoney(r.total)}</span></div>
          `;
        } else if (tab === 'compound') {
          const cm = state.tvmCompMode;
          const r = S.tvmCompound(cm, numVal('tvm-v1'), numVal('tvm-r'), cm === 'n' ? 1 : numVal('tvm-n'), numVal('tvm-m') || 1, cm === 'n' ? numVal('tvm-v2') : 0);
          if (cm === 'fv') {
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">Tổng nhận (FV)</span><span class="sout-val">${S.fmtMoney(r.fv)}</span></div>
              <div class="sout-row"><span class="sout-lbl">Tiền lãi kép (I)</span><span class="sout-val">${S.fmtMoney(r.interest)}</span></div>
              <div class="sout-row"><span class="sout-lbl">Tăng trưởng</span><span class="sout-val">+${M.formatDecimal(r.growth, 5)}%</span></div>
            `;
          } else if (cm === 'pv') {
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">Vốn gốc cần có (PV)</span><span class="sout-val">${S.fmtMoney(r.pv)}</span></div>
              <div class="sout-row"><span class="sout-lbl">Tiền lãi sinh ra</span><span class="sout-val">${S.fmtMoney(r.interest)}</span></div>
            `;
          } else {
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">Số kỳ cần thiết (n)</span><span class="sout-val">${M.formatDecimal(r.n, 6)} kỳ</span></div>
              <div class="sout-row"><span class="sout-lbl">Làm tròn lên (nguyên)</span><span class="sout-val">${Math.ceil(r.n)} kỳ</span></div>
            `;
          }
        } else {
          const pm = state.tvmPerMode;
          const r = S.tvmPeriodic(pm, numVal('tvm-amt'), numVal('tvm-r'), numVal('tvm-n'));
          if (pm === 'loan') {
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">Số tiền TT mỗi kỳ (PMT)</span><span class="sout-val">${S.fmtMoney(r.pmt)}</span></div>
              <div class="sout-row"><span class="sout-lbl">Tổng tiền phải trả</span><span class="sout-val">${S.fmtMoney(r.totalPaid)}</span></div>
              <div class="sout-row"><span class="sout-lbl">Tổng tiền lãi vay</span><span class="sout-val">${S.fmtMoney(r.totalInterest)}</span></div>
            `;
          } else {
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">Nhận cuối (Gửi đầu kỳ)</span><span class="sout-val">${S.fmtMoney(r.fvBegin)}</span></div>
              <div class="sout-row"><span class="sout-lbl">Nhận cuối (Gửi cuối kỳ)</span><span class="sout-val">${S.fmtMoney(r.fvEnd)}</span></div>
              <div class="sout-row"><span class="sout-lbl">Tổng gốc đã góp</span><span class="sout-val">${S.fmtMoney(r.totalPrincipal)}</span></div>
            `;
          }
        }
      } catch (e) {
        $('tvm-out').innerHTML = `<span style="color:#b91c1c;font-weight:700;">${e.message}</span>`;
      }
    };
    $('tvm-run').onclick = run;
    run();
  }

  // --- Mode C: GEOM (Hình học Oxy & Oxyz: Khoảng cách, Góc, Giao điểm, Vị trí tương đối) ---
  function renderGeomPanel() {
    const tab = state.geomTab;
    const unitSym = state.settings.angleUnit === 'DEG' ? '°' : ` ${state.settings.angleUnit}`;
    const inp = (id, val, w = 40, ph = '') =>
      `<input id="${id}" class="solver-input" style="width:${w}px;" type="text" inputmode="decimal" value="${val}" placeholder="${ph}" />`;

    let subTabsHTML = '';
    let formHTML = '';

    if (tab === 'dist') {
      const sub = state.geomDistSub;
      subTabsHTML = `
        <button class="stab${sub === 'pts' ? ' active' : ''}" data-gsub="pts">2 Điểm</button>
        <button class="stab${sub === 'pt_line2' ? ' active' : ''}" data-gsub="pt_line2">M→ĐT (2D)</button>
        <button class="stab${sub === 'pt_plane' ? ' active' : ''}" data-gsub="pt_plane">M→MP (3D)</button>
        <button class="stab${sub === 'pt_line3' ? ' active' : ''}" data-gsub="pt_line3">M→ĐT (3D)</button>
      `;
      if (sub === 'pts') {
        formHTML = `
          <div class="solver-row"><span class="sout-lbl">A=</span>${inp('g-ax', 1)}${inp('g-ay', 2)}${inp('g-az', 0)}</div>
          <div class="solver-row"><span class="sout-lbl">B=</span>${inp('g-bx', 4)}${inp('g-by', 6)}${inp('g-bz', 0)}<button id="geom-run" class="solver-btn">Tính</button></div>
        `;
      } else if (sub === 'pt_line2') {
        formHTML = `
          <div class="solver-row"><span class="sout-lbl">M(x,y):</span>${inp('g-mx', 1)}${inp('g-my', 2)}</div>
          <div class="solver-row"><span class="sout-lbl">Δ:</span>${inp('g-a', 3)}<span>x+</span>${inp('g-b', 4)}<span>y+</span>${inp('g-c', -1)}<span>=0</span><button id="geom-run" class="solver-btn">Tính</button></div>
        `;
      } else if (sub === 'pt_plane') {
        formHTML = `
          <div class="solver-row"><span class="sout-lbl">M:</span>${inp('g-mx', 1)}${inp('g-my', 2)}${inp('g-mz', 3)}</div>
          <div class="solver-row"><span class="sout-lbl">(P):</span>${inp('g-a', 2, 34)}<span>x+</span>${inp('g-b', -1, 34)}<span>y+</span>${inp('g-c', 2, 34)}<span>z+</span>${inp('g-d', 3, 34)}<span>=0</span><button id="geom-run" class="solver-btn">Tính</button></div>
        `;
      } else {
        formHTML = `
          <div class="solver-row"><span class="sout-lbl">M:</span>${inp('g-mx', 1)}${inp('g-my', 0)}${inp('g-mz', 1)} <span class="sout-lbl">P₀:</span>${inp('g-px', 0)}${inp('g-py', 0)}${inp('g-pz', 0)}</div>
          <div class="solver-row"><span class="sout-lbl">VTCP u:</span>${inp('g-ux', 1)}${inp('g-uy', 1)}${inp('g-uz', 0)}<button id="geom-run" class="solver-btn">Tính</button></div>
        `;
      }
    } else if (tab === 'angle') {
      const sub = state.geomAngleSub;
      subTabsHTML = `
        <button class="stab${sub === 'lines' ? ' active' : ''}" data-gsub="lines">2 Đường thẳng</button>
        <button class="stab${sub === 'planes' ? ' active' : ''}" data-gsub="planes">2 Mặt phẳng</button>
        <button class="stab${sub === 'line_plane' ? ' active' : ''}" data-gsub="line_plane">ĐT & MP</button>
      `;
      const l1 = sub === 'planes' ? 'n₁:' : 'u₁:';
      const l2 = sub === 'lines' ? 'u₂:' : (sub === 'planes' ? 'n₂:' : 'n(P):');
      formHTML = `
        <div class="solver-row"><span class="sout-lbl">${l1}</span>${inp('g-u1', 1)}${inp('g-u2', 1)}${inp('g-u3', 0)}</div>
        <div class="solver-row"><span class="sout-lbl">${l2}</span>${inp('g-v1', 1)}${inp('g-v2', 0)}${inp('g-v3', 0)}<button id="geom-run" class="solver-btn">Tính góc</button></div>
      `;
    } else if (tab === 'inter') {
      const sub = state.geomInterSub;
      subTabsHTML = `
        <button class="stab${sub === 'lines2' ? ' active' : ''}" data-gsub="lines2">2 ĐT (Oxy)</button>
        <button class="stab${sub === 'line_plane' ? ' active' : ''}" data-gsub="line_plane">ĐT ∩ MP</button>
        <button class="stab${sub === 'plane3' ? ' active' : ''}" data-gsub="plane3">MP qua 3 điểm</button>
      `;
      if (sub === 'lines2') {
        formHTML = `
          <div class="solver-row"><span class="sout-lbl">Δ₁:</span>${inp('g-a1', 1)}<span>x+</span>${inp('g-b1', 1)}<span>y+</span>${inp('g-c1', -3)}<span>=0</span></div>
          <div class="solver-row"><span class="sout-lbl">Δ₂:</span>${inp('g-a2', 1)}<span>x+</span>${inp('g-b2', -1)}<span>y+</span>${inp('g-c2', -1)}<span>=0</span><button id="geom-run" class="solver-btn">Tìm</button></div>
        `;
      } else if (sub === 'line_plane') {
        formHTML = `
          <div class="solver-row"><span class="sout-lbl">P₀:</span>${inp('g-px', 1, 34)}${inp('g-py', 0, 34)}${inp('g-pz', 0, 34)} <span class="sout-lbl">u:</span>${inp('g-ux', 1, 34)}${inp('g-uy', 1, 34)}${inp('g-uz', 1, 34)}</div>
          <div class="solver-row"><span class="sout-lbl">(P):</span>${inp('g-a', 1, 34)}<span>x+</span>${inp('g-b', 1, 34)}<span>y+</span>${inp('g-c', 1, 34)}<span>z+</span>${inp('g-d', -4, 34)}<span>=0</span><button id="geom-run" class="solver-btn">Tìm</button></div>
        `;
      } else {
        formHTML = `
          <div class="solver-row"><span class="sout-lbl">A:</span>${inp('g-ax', 1, 34)}${inp('g-ay', 0, 34)}${inp('g-az', 0, 34)} <span class="sout-lbl">B:</span>${inp('g-bx', 0, 34)}${inp('g-by', 2, 34)}${inp('g-bz', 0, 34)}</div>
          <div class="solver-row"><span class="sout-lbl">C:</span>${inp('g-cx', 0, 34)}${inp('g-cy', 0, 34)}${inp('g-cz', 3, 34)}<button id="geom-run" class="solver-btn">Viết PT (P)</button></div>
        `;
      }
    } else {
      // Relative position (Vị trí tương đối)
      const sub = state.geomRelSub;
      subTabsHTML = `
        <button class="stab${sub === 'lines2' ? ' active' : ''}" data-gsub="lines2">2 ĐT (2D)</button>
        <button class="stab${sub === 'lines3' ? ' active' : ''}" data-gsub="lines3">2 ĐT (3D)</button>
        <button class="stab${sub === 'planes' ? ' active' : ''}" data-gsub="planes">2 MP (3D)</button>
        <button class="stab${sub === 'line_plane' ? ' active' : ''}" data-gsub="line_plane">ĐT & MP</button>
      `;
      if (sub === 'lines2') {
        formHTML = `
          <div class="solver-row"><span class="sout-lbl">Δ₁:</span>${inp('g-a1', 2)}<span>x+</span>${inp('g-b1', -1)}<span>y+</span>${inp('g-c1', 1)}<span>=0</span></div>
          <div class="solver-row"><span class="sout-lbl">Δ₂:</span>${inp('g-a2', 4)}<span>x+</span>${inp('g-b2', -2)}<span>y+</span>${inp('g-c2', -5)}<span>=0</span><button id="geom-run" class="solver-btn">Xét</button></div>
        `;
      } else if (sub === 'lines3') {
        formHTML = `
          <div class="solver-row"><span class="sout-lbl">P₁:</span>${inp('g-p1x', 0, 32)}${inp('g-p1y', 0, 32)}${inp('g-p1z', 0, 32)} <span class="sout-lbl">u₁:</span>${inp('g-u1x', 1, 32)}${inp('g-u1y', 0, 32)}${inp('g-u1z', 0, 32)}</div>
          <div class="solver-row"><span class="sout-lbl">P₂:</span>${inp('g-p2x', 0, 32)}${inp('g-p2y', 1, 32)}${inp('g-p2z', 2, 32)} <span class="sout-lbl">u₂:</span>${inp('g-u2x', 0, 32)}${inp('g-u2y', 1, 32)}${inp('g-u2z', 0, 32)}<button id="geom-run" class="solver-btn">Xét</button></div>
        `;
      } else if (sub === 'planes') {
        formHTML = `
          <div class="solver-row"><span class="sout-lbl">(P):</span>${inp('g-a1', 1, 32)}<span>x+</span>${inp('g-b1', 2, 32)}<span>y+</span>${inp('g-c1', -2, 32)}<span>z+</span>${inp('g-d1', 1, 32)}<span>=0</span></div>
          <div class="solver-row"><span class="sout-lbl">(Q):</span>${inp('g-a2', 2, 32)}<span>x+</span>${inp('g-b2', 4, 32)}<span>y+</span>${inp('g-c2', -4, 32)}<span>z+</span>${inp('g-d2', 8, 32)}<span>=0</span><button id="geom-run" class="solver-btn">Xét</button></div>
        `;
      } else {
        formHTML = `
          <div class="solver-row"><span class="sout-lbl">P₀:</span>${inp('g-px', 1, 34)}${inp('g-py', 0, 34)}${inp('g-pz', 0, 34)} <span class="sout-lbl">u:</span>${inp('g-ux', 1, 34)}${inp('g-uy', -1, 34)}${inp('g-uz', 0, 34)}</div>
          <div class="solver-row"><span class="sout-lbl">(P):</span>${inp('g-a', 1, 34)}<span>x+</span>${inp('g-b', 1, 34)}<span>y+</span>${inp('g-c', 1, 34)}<span>z+</span>${inp('g-d', -3, 34)}<span>=0</span><button id="geom-run" class="solver-btn">Xét</button></div>
        `;
      }
    }

    elLcdPanel.innerHTML = `
      <div class="solver-tabs">
        <button class="stab${tab === 'dist' ? ' active' : ''}" data-gtab="dist">Khoảng cách</button>
        <button class="stab${tab === 'angle' ? ' active' : ''}" data-gtab="angle">Góc</button>
        <button class="stab${tab === 'inter' ? ' active' : ''}" data-gtab="inter">Giao điểm</button>
        <button class="stab${tab === 'rel' ? ' active' : ''}" data-gtab="rel">Vị trí TĐ</button>
      </div>
      <div class="solver-tabs">${subTabsHTML}</div>
      <div class="solver-grid">${formHTML}</div>
      <div id="geom-out" class="solver-out"></div>
    `;

    elLcdPanel.querySelectorAll('[data-gtab]').forEach((b) => {
      b.onclick = () => { state.geomTab = b.dataset.gtab; renderActiveSolverPanel(); };
    });
    elLcdPanel.querySelectorAll('[data-gsub]').forEach((b) => {
      b.onclick = () => {
        if (tab === 'dist') state.geomDistSub = b.dataset.gsub;
        else if (tab === 'angle') state.geomAngleSub = b.dataset.gsub;
        else if (tab === 'inter') state.geomInterSub = b.dataset.gsub;
        else state.geomRelSub = b.dataset.gsub;
        renderActiveSolverPanel();
      };
    });

    const run = () => {
      try {
        const out = $('geom-out');
        if (tab === 'dist') {
          const sub = state.geomDistSub;
          if (sub === 'pts') {
            const r = S.geomDistPoints([numVal('g-ax'), numVal('g-ay'), numVal('g-az')], [numVal('g-bx'), numVal('g-by'), numVal('g-bz')]);
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">Khoảng cách AB</span><span class="sout-val">${S.fmtVal(r.dist)}</span></div>
              <div class="sout-row"><span class="sout-lbl">Trung điểm M</span><span class="sout-val">${S.fmtPt(r.mid)}</span></div>
              <div class="sout-row"><span class="sout-lbl">Vectơ AB</span><span class="sout-val">${S.fmtPt(r.vec)}</span></div>
            `;
          } else if (sub === 'pt_line2') {
            const r = S.geomDistPtLine2D([numVal('g-mx'), numVal('g-my')], numVal('g-a'), numVal('g-b'), numVal('g-c'));
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">d(M, Δ)</span><span class="sout-val">${S.fmtVal(r.dist)}</span></div>
              <div class="sout-row"><span class="sout-lbl">Hình chiếu H</span><span class="sout-val">${S.fmtPt(r.proj)}</span></div>
            `;
          } else if (sub === 'pt_plane') {
            const r = S.geomDistPtPlane3D([numVal('g-mx'), numVal('g-my'), numVal('g-mz')], numVal('g-a'), numVal('g-b'), numVal('g-c'), numVal('g-d'));
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">d(M, (P))</span><span class="sout-val">${S.fmtVal(r.dist)}</span></div>
              <div class="sout-row"><span class="sout-lbl">Hình chiếu H</span><span class="sout-val">${S.fmtPt(r.proj)}</span></div>
            `;
          } else {
            const r = S.geomDistPtLine3D([numVal('g-mx'), numVal('g-my'), numVal('g-mz')], [numVal('g-px'), numVal('g-py'), numVal('g-pz')], [numVal('g-ux'), numVal('g-uy'), numVal('g-uz')]);
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">d(M, d)</span><span class="sout-val">${S.fmtVal(r.dist)}</span></div>
              <div class="sout-row"><span class="sout-lbl">Hình chiếu H</span><span class="sout-val">${S.fmtPt(r.proj)}</span></div>
            `;
          }
        } else if (tab === 'angle') {
          const sub = state.geomAngleSub;
          const u = [numVal('g-u1'), numVal('g-u2'), numVal('g-u3')];
          const v = [numVal('g-v1'), numVal('g-v2'), numVal('g-v3')];
          const r = sub === 'line_plane'
            ? S.geomAngleLinePlane(u, v, state.settings.angleUnit)
            : S.geomAngleVectorsAcute(u, v, state.settings.angleUnit);
          const trigLbl = sub === 'line_plane' ? 'sin φ' : 'cos φ';
          out.innerHTML = `
            <div class="sout-row"><span class="sout-lbl">Góc φ</span><span class="sout-val">${M.formatDecimalHTML(r.angle, 6)}${unitSym}</span></div>
            <div class="sout-row"><span class="sout-lbl">${trigLbl}</span><span class="sout-val">${S.fmtVal(r.trigVal)}</span></div>
            ${r.isPerp ? '<div class="sout-row"><span class="sout-lbl">Nhận xét</span><span class="sout-val">Vuông góc (90°)</span></div>' : ''}
            ${r.isParallel ? '<div class="sout-row"><span class="sout-lbl">Nhận xét</span><span class="sout-val">Cùng phương / Song song (0°)</span></div>' : ''}
          `;
        } else if (tab === 'inter') {
          const sub = state.geomInterSub;
          if (sub === 'lines2') {
            const r = S.geomRelLines2D(numVal('g-a1'), numVal('g-b1'), numVal('g-c1'), numVal('g-a2'), numVal('g-b2'), numVal('g-c2'), state.settings.angleUnit);
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">Kết quả</span><span class="sout-val">${r.relation}</span></div>
              ${r.point ? `<div class="sout-row"><span class="sout-lbl">Giao điểm I</span><span class="sout-val">${S.fmtPt(r.point)}</span></div>` : ''}
              ${r.dist !== undefined && !r.point ? `<div class="sout-row"><span class="sout-lbl">Khoảng cách</span><span class="sout-val">${S.fmtVal(r.dist)}</span></div>` : ''}
            `;
          } else if (sub === 'line_plane') {
            const r = S.geomRelLinePlane3D([numVal('g-px'), numVal('g-py'), numVal('g-pz')], [numVal('g-ux'), numVal('g-uy'), numVal('g-uz')], numVal('g-a'), numVal('g-b'), numVal('g-c'), numVal('g-d'), state.settings.angleUnit);
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">Kết quả</span><span class="sout-val">${r.relation}</span></div>
              ${r.point ? `<div class="sout-row"><span class="sout-lbl">Giao điểm I</span><span class="sout-val">${S.fmtPt(r.point)}</span></div><div class="sout-row"><span class="sout-lbl">Tham số t</span><span class="sout-val">${S.fmtVal(r.t)}</span></div>` : ''}
              ${r.dist !== undefined ? `<div class="sout-row"><span class="sout-lbl">Khoảng cách</span><span class="sout-val">${S.fmtVal(r.dist)}</span></div>` : ''}
            `;
          } else {
            const r = S.geomPlane3Points([numVal('g-ax'), numVal('g-ay'), numVal('g-az')], [numVal('g-bx'), numVal('g-by'), numVal('g-bz')], [numVal('g-cx'), numVal('g-cy'), numVal('g-cz')]);
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">VTPT n</span><span class="sout-val">${S.fmtPt(r.n)}</span></div>
              <div class="sout-row"><span class="sout-lbl">PT (P)</span><span class="sout-val">${escHTML(r.eqText)}</span></div>
            `;
          }
        } else {
          const sub = state.geomRelSub;
          if (sub === 'lines2') {
            const r = S.geomRelLines2D(numVal('g-a1'), numVal('g-b1'), numVal('g-c1'), numVal('g-a2'), numVal('g-b2'), numVal('g-c2'), state.settings.angleUnit);
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">Vị trí TĐ</span><span class="sout-val">${r.relation}</span></div>
              ${r.point ? `<div class="sout-row"><span class="sout-lbl">Giao điểm I</span><span class="sout-val">${S.fmtPt(r.point)}</span></div><div class="sout-row"><span class="sout-lbl">Góc</span><span class="sout-val">${M.formatDecimalHTML(r.angle, 5)}${unitSym}</span></div>` : ''}
              ${r.dist !== undefined ? `<div class="sout-row"><span class="sout-lbl">Khoảng cách</span><span class="sout-val">${S.fmtVal(r.dist)}</span></div>` : ''}
            `;
          } else if (sub === 'lines3') {
            const r = S.geomRelLines3D(
              [numVal('g-p1x'), numVal('g-p1y'), numVal('g-p1z')],
              [numVal('g-u1x'), numVal('g-u1y'), numVal('g-u1z')],
              [numVal('g-p2x'), numVal('g-p2y'), numVal('g-p2z')],
              [numVal('g-u2x'), numVal('g-u2y'), numVal('g-u2z')],
              state.settings.angleUnit
            );
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">Vị trí TĐ</span><span class="sout-val">${r.relation}</span></div>
              ${r.point ? `<div class="sout-row"><span class="sout-lbl">Giao điểm I</span><span class="sout-val">${S.fmtPt(r.point)}</span></div>` : ''}
              ${r.dist !== undefined ? `<div class="sout-row"><span class="sout-lbl">Khoảng cách d</span><span class="sout-val">${S.fmtVal(r.dist)}</span></div>` : ''}
              ${r.angle !== undefined ? `<div class="sout-row"><span class="sout-lbl">Góc (d₁, d₂)</span><span class="sout-val">${M.formatDecimalHTML(r.angle, 5)}${unitSym}</span></div>` : ''}
            `;
          } else if (sub === 'planes') {
            const r = S.geomRelPlanes3D(
              numVal('g-a1'), numVal('g-b1'), numVal('g-c1'), numVal('g-d1'),
              numVal('g-a2'), numVal('g-b2'), numVal('g-c2'), numVal('g-d2'),
              state.settings.angleUnit
            );
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">Vị trí TĐ</span><span class="sout-val">${r.relation}</span></div>
              ${r.dist !== undefined ? `<div class="sout-row"><span class="sout-lbl">Khoảng cách d</span><span class="sout-val">${S.fmtVal(r.dist)}</span></div>` : ''}
              ${r.angle !== undefined ? `<div class="sout-row"><span class="sout-lbl">Góc ((P),(Q))</span><span class="sout-val">${M.formatDecimalHTML(r.angle, 5)}${unitSym}</span></div>` : ''}
              ${r.dirVec ? `<div class="sout-row"><span class="sout-lbl">VTCP giao tuyến</span><span class="sout-val">${S.fmtPt(r.dirVec)}</span></div>` : ''}
            `;
          } else {
            const r = S.geomRelLinePlane3D([numVal('g-px'), numVal('g-py'), numVal('g-pz')], [numVal('g-ux'), numVal('g-uy'), numVal('g-uz')], numVal('g-a'), numVal('g-b'), numVal('g-c'), numVal('g-d'), state.settings.angleUnit);
            out.innerHTML = `
              <div class="sout-row"><span class="sout-lbl">Vị trí TĐ</span><span class="sout-val">${r.relation}</span></div>
              ${r.point ? `<div class="sout-row"><span class="sout-lbl">Giao điểm I</span><span class="sout-val">${S.fmtPt(r.point)}</span></div><div class="sout-row"><span class="sout-lbl">Góc (d,(P))</span><span class="sout-val">${M.formatDecimalHTML(r.angle, 5)}${unitSym}</span></div>` : ''}
              ${r.dist !== undefined ? `<div class="sout-row"><span class="sout-lbl">Khoảng cách d</span><span class="sout-val">${S.fmtVal(r.dist)}</span></div>` : ''}
            `;
          }
        }
      } catch (e) {
        $('geom-out').innerHTML = `<span style="color:#b91c1c;font-weight:700;">${e.message}</span>`;
      }
    };
    $('geom-run').onclick = run;
    run();
  }

  function numVal(id) {
    const el = $(id);
    if (!el) return 0;
    const raw = String(el.value || '').trim().replace(/−/g, '-').replace(/,/g, '.');
    if (!raw) return 0;
    if (raw.includes('/')) {
      const [n, d] = raw.split('/').map(Number);
      if (Number.isFinite(n) && Number.isFinite(d) && d !== 0) return n / d;
    }
    const v = parseFloat(raw);
    return Number.isFinite(v) ? v : 0;
  }

  // ---------- Modals ----------
  function openModal(title, html) {
    elModalTitle.textContent = title;
    elModalBody.innerHTML = html;
    elModalBackdrop.classList.remove('hidden');
  }
  function closeModal() {
    elModalBackdrop.classList.add('hidden');
  }

  function openUtilitiesModal() {
    openModal('Tiện ích MYCALC', `
      <div class="util-grid">
        <button class="util-card" id="u-shot">
          <strong>📸 Chụp màn hình LCD</strong>
          <span>Sao chép ảnh / tải PNG dán vào vở</span>
        </button>
        <button class="util-card" id="u-keylog">
          <strong>⌨️ ${state.settings.showKeylog ? 'Ẩn Keylog' : 'Hiện Keylog'}</strong>
          <span>Ghi lại trực quan từng phím đã bấm</span>
        </button>
        <button class="util-card" id="u-guides">
          <strong>🎓 Hướng dẫn bấm máy</strong>
          <span>Từng bước theo dạng bài THCS & THPT</span>
        </button>
        <button class="util-card" id="u-formulas">
          <strong>📖 Sổ tay Công thức</strong>
          <span>Tra nhanh Toán, Vật Lý, Hóa Học</span>
        </button>
        <button class="util-card" id="u-history">
          <strong>🕘 Lịch sử tính toán</strong>
          <span>Xem & dùng lại các phép tính trước</span>
        </button>
        <button class="util-card" id="u-settings">
          <strong>⚙️ Cài đặt máy tính</strong>
          <span>Màu vỏ, góc, âm thanh, trình chiếu</span>
        </button>
        <button class="util-card" id="u-zoom">
          <strong>🔍 Phóng to / Thu nhỏ</strong>
          <span>Hiện tại: ${Math.round(state.settings.zoom * 100)}%</span>
        </button>
        <button class="util-card" id="u-full">
          <strong>⛶ Toàn màn hình</strong>
          <span>Tập trung học tập / chiếu lớp học</span>
        </button>
        <button class="util-card" id="u-kbd">
          <strong>💻 Phím tắt PC</strong>
          <span>Bảng phím tắt nhanh cho máy tính</span>
        </button>
        <button class="util-card" id="u-install">
          <strong>📲 Cài App (PC & ĐT)</strong>
          <span>Thêm ra màn hình chính dùng offline</span>
        </button>
      </div>
    `);
    $('u-shot').onclick = async () => {
      closeModal();
      await captureLCDNow();
    };
    $('u-keylog').onclick = () => {
      toggleKeylog();
      closeModal();
    };
    $('u-guides').onclick = openGuidesModal;
    $('u-formulas').onclick = openFormulasModal;
    $('u-history').onclick = openHistoryModal;
    $('u-settings').onclick = openSettingsModal;
    $('u-zoom').onclick = () => {
      const steps = [0.9, 1, 1.12, 1.25];
      const idx = steps.indexOf(state.settings.zoom);
      state.settings.zoom = steps[(idx + 1) % steps.length];
      saveSettings();
      applySettingsToDOM();
      showToast(`Tỷ lệ hiển thị: ${Math.round(state.settings.zoom * 100)}%`);
      closeModal();
    };
    $('u-full').onclick = () => {
      closeModal();
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    };
    $('u-kbd').onclick = openShortcutsModal;
    $('u-install').onclick = openInstallModal;
  }

  async function captureLCDNow() {
    try {
      const exprText = state.mode === '1' || state.mode === '2'
        ? (elLcdExpr.textContent || '')
        : (elModeName.textContent || '');
      const resultText = state.mode === '1' || state.mode === '2'
        ? (elLcdResult.textContent || '')
        : 'MYCALC Solver';
      const out = await X.exportLCDImage({
        style: state.settings.lcdCaptureStyle,
        modelName: state.settings.model === '580x' ? 'MYCALC 580X EDU' : 'MYCALC 570S EDU',
        statusText: `Math  ${state.settings.angleUnit}`,
        modeLabel: elModeName.textContent,
        exprText,
        resultText
      });
      if (out.method === 'clipboard') {
        showToast('Đã chụp màn hình LCD vào bộ nhớ tạm (Ctrl+V để dán)!');
      } else {
        showToast('Đã tải xuống ảnh màn hình LCD (.png)!');
      }
    } catch {
      showToast('Không thể chụp màn hình LCD lúc này.');
    }
  }

  function openCopyrightModal() {
    openModal('Thông báo bản quyền', `
      <div class="copyright-card">
        <div>MYCALC ver1.3.1</div>
        <div>Tác giả: Đoàn Khoa Thọ</div>
        <div>THPT Châu Văn Liêm</div>
        <div>Mọi đóng góp ý kiến xin mail về</div>
        <div><a href="mailto:dkthocvl@gmail.com">dkthocvl@gmail.com</a></div>
      </div>
      <div class="modal-actions">
        <button class="btn-primary" id="cr-ok">Đóng</button>
      </div>
    `);
    $('cr-ok').onclick = closeModal;
  }

  function renderThemeSwatchesHTML(currentTheme) {
    return `
      <div class="swatch-row">
        ${SHELL_THEMES.map((t) => `
          <button class="swatch-item" data-th="${t.id}" title="${t.name}">
            <span class="swatch${currentTheme === t.id ? ' active' : ''}" style="background:${t.bg};"></span>
            <span>${t.name}</span>
          </button>
        `).join('')}
      </div>
    `;
  }

  function openModelModal() {
    const cur = state.settings.model;
    openModal('Kiểu máy & Màu vỏ MYCALC', `
      <div class="set-group">
        <div class="set-label">Màu vỏ máy</div>
        ${renderThemeSwatchesHTML(state.settings.theme)}
      </div>
      <div class="set-label">Kiểu máy</div>
      <div class="info-card" style="cursor:pointer;border-color:${cur === '580x' ? '#2563eb' : '#e2e8f0'}" id="pick-580x">
        <div class="info-card-head">
          <strong>MYCALC 580X EDU</strong>
          <span class="lvl-tag">${cur === '580x' ? 'Đang dùng' : 'Phổ biến'}</span>
        </div>
        <div class="guide-tip">Bố cục phím 580 chuẩn học sinh VN: phím tròn SHIFT/ALPHA/MENU/ON, D-pad thoi ở giữa, DEL/AC xanh dương nổi bật.</div>
      </div>
      <div class="info-card" style="cursor:pointer;border-color:${cur === '570s' ? '#2563eb' : '#e2e8f0'}" id="pick-570s">
        <div class="info-card-head">
          <strong>MYCALC 570S EDU</strong>
          <span class="lvl-tag">${cur === '570s' ? 'Đang dùng' : 'Cổ điển'}</span>
        </div>
        <div class="guide-tip">Màn hình LCD ánh xanh lá dịu mắt cổ điển kết hợp cùng bố cục phím thân thiện.</div>
      </div>
    `);
    elModalBody.querySelectorAll('[data-th]').forEach((b) => {
      b.onclick = () => {
        state.settings.theme = b.dataset.th;
        saveSettings();
        applySettingsToDOM();
        const found = SHELL_THEMES.find((t) => t.id === b.dataset.th);
        showToast(`Đã đổi màu vỏ: ${found ? found.name : b.dataset.th}`);
        openModelModal();
      };
    });
    $('pick-580x').onclick = () => {
      state.settings.model = '580x';
      saveSettings();
      applySettingsToDOM();
      closeModal();
      showToast('Đã chuyển sang MYCALC 580X EDU');
    };
    $('pick-570s').onclick = () => {
      state.settings.model = '570s';
      saveSettings();
      applySettingsToDOM();
      closeModal();
      showToast('Đã chuyển sang MYCALC 570S EDU');
    };
  }

  function openSettingsModal() {
    const s = state.settings;
    openModal('Cài đặt MYCALC', `
      <div class="set-group">
        <div class="set-label">Màu vỏ máy</div>
        ${renderThemeSwatchesHTML(s.theme)}
      </div>

      <div class="set-group">
        <div class="set-label">Đơn vị góc</div>
        <div class="pill-row">
          ${['DEG', 'RAD', 'GRAD'].map((u) => `<button class="opt-pill${s.angleUnit === u ? ' active' : ''}" data-ang="${u}">${u === 'DEG' ? 'Độ (DEG)' : u === 'RAD' ? 'Radian (RAD)' : 'Grad (GRAD)'}</button>`).join('')}
        </div>
      </div>

      <div class="set-group">
        <div class="set-label">Kiểu chụp màn hình LCD</div>
        <div class="pill-row">
          <button class="opt-pill${s.lcdCaptureStyle === 'lcd' ? ' active' : ''}" data-capstyle="lcd">Chỉ màn hình LCD (in ấn)</button>
          <button class="opt-pill${s.lcdCaptureStyle === 'frame' ? ' active' : ''}" data-capstyle="frame">Kèm khung MYCALC</button>
        </div>
      </div>

      <div class="set-group">
        <div class="toggle-row">
          <div>
            <div class="set-label">Nổi bật phím vừa bấm (Trình chiếu)</div>
            <div class="set-desc">Giữ màu vàng nổi bật ở phím cuối cùng để dễ quan sát trên lớp</div>
          </div>
          <label class="switch"><input id="set-hc" type="checkbox" ${s.highContrastKey ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
      </div>

      <div class="set-group">
        <div class="toggle-row">
          <div>
            <div class="set-label">Âm thanh bấm phím</div>
            <div class="set-desc">Tiếng click nhẹ khi bấm trên PC hoặc điện thoại</div>
          </div>
          <label class="switch"><input id="set-snd" type="checkbox" ${s.sound ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
      </div>

      <div class="set-group">
        <div class="toggle-row">
          <div>
            <div class="set-label">Chạm trực tiếp màn hình LCD</div>
            <div class="set-desc">Chạm vào tử số, mẫu số, căn hoặc số mũ để đặt con trỏ nhanh</div>
          </div>
          <label class="switch"><input id="set-touch" type="checkbox" ${s.touchLcd ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
      </div>

      <div class="modal-actions">
        <button class="btn-secondary" id="set-reset">Đặt lại máy (Reset)</button>
        <button class="btn-primary" id="set-done">Xong</button>
      </div>
    `);

    elModalBody.querySelectorAll('[data-th]').forEach((b) => {
      b.onclick = () => {
        state.settings.theme = b.dataset.th;
        saveSettings();
        applySettingsToDOM();
        openSettingsModal();
      };
    });
    elModalBody.querySelectorAll('[data-ang]').forEach((b) => {
      b.onclick = () => {
        state.settings.angleUnit = b.dataset.ang;
        saveSettings();
        applySettingsToDOM();
        renderLCD();
        openSettingsModal();
      };
    });
    elModalBody.querySelectorAll('[data-capstyle]').forEach((b) => {
      b.onclick = () => {
        state.settings.lcdCaptureStyle = b.dataset.capstyle;
        saveSettings();
        openSettingsModal();
      };
    });
    $('set-hc').onchange = (e) => {
      state.settings.highContrastKey = e.target.checked;
      if (!e.target.checked && state.lastHighlightedBtn) {
        state.lastHighlightedBtn.classList.remove('hi-last');
        state.lastHighlightedBtn = null;
      }
      saveSettings();
    };
    $('set-snd').onchange = (e) => { state.settings.sound = e.target.checked; saveSettings(); };
    $('set-touch').onchange = (e) => { state.settings.touchLcd = e.target.checked; saveSettings(); };
    $('set-reset').onclick = () => {
      resetVariables();
      T.clear(state.editor);
      state.lastResult = null;
      state.evaluated = false;
      state.mode = '1';
      state.menuOpen = false;
      renderLCD();
      closeModal();
    };
    $('set-done').onclick = closeModal;
  }

  function openFormulasModal() {
    const all = global.MyCalcFormulas || [];
    let filterSubj = 'all';
    let query = '';

    const renderList = () => {
      const q = query.trim().toLowerCase();
      const filtered = all.filter((f) => {
        if (filterSubj !== 'all' && f.subject !== filterSubj) return false;
        if (q && !(f.title.toLowerCase().includes(q) || f.formula.toLowerCase().includes(q))) return false;
        return true;
      });
      $('for-list').innerHTML = filtered.length
        ? filtered.map((f) => `
            <div class="info-card">
              <div class="info-card-head">
                <strong>${escHTML(f.title)}</strong>
                <span class="lvl-tag">${f.level}</span>
              </div>
              <pre class="formula-pre">${escHTML(f.formula)}</pre>
            </div>
          `).join('')
        : '<div class="set-desc">Không tìm thấy công thức phù hợp.</div>';
    };

    openModal('Sổ tay Công thức Toán – Lý – Hóa', `
      <input id="for-search" class="search-box" placeholder="Tìm nhanh: hằng đẳng thức, đạo hàm, mol, điện trở…" />
      <div class="pill-row">
        <button class="opt-pill active" data-fs="all">Tất cả</button>
        <button class="opt-pill" data-fs="toan">Toán học</button>
        <button class="opt-pill" data-fs="ly">Vật Lý</button>
        <button class="opt-pill" data-fs="hoa">Hóa Học</button>
      </div>
      <div id="for-list" style="display:flex;flex-direction:column;gap:8px;"></div>
    `);
    $('for-search').oninput = (e) => { query = e.target.value; renderList(); };
    elModalBody.querySelectorAll('[data-fs]').forEach((b) => {
      b.onclick = () => {
        filterSubj = b.dataset.fs;
        elModalBody.querySelectorAll('[data-fs]').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        renderList();
      };
    });
    renderList();
  }

  function openGuidesModal() {
    const guides = global.MyCalcGuides || [];
    openModal('Hướng dẫn bấm máy cho học sinh', `
      <div class="set-desc">Nhấn <b>Thử bấm mẫu</b> ở mỗi dạng bài để xem kết quả chạy trực tiếp trên máy tính MYCALC!</div>
      ${guides.map((g) => `
        <div class="info-card">
          <div class="info-card-head">
            <strong>${escHTML(g.title)}</strong>
            <span class="lvl-tag">${g.level}</span>
          </div>
          <div class="guide-tip">${escHTML(g.desc)}</div>
          <div class="guide-keys">${g.keys.map((k) => `<span class="kcap">${escHTML(k)}</span>`).join('')}</div>
          <div class="guide-tip">💡 ${escHTML(g.tip)}</div>
          <button class="demo-btn" data-demo="${g.demo}">▶ Thử bấm mẫu</button>
        </div>
      `).join('')}
    `);
    elModalBody.querySelectorAll('[data-demo]').forEach((b) => {
      b.onclick = () => {
        closeModal();
        runGuideDemo(b.dataset.demo);
      };
    });
  }

  function runGuideDemo(demoId) {
    state.menuOpen = false;
    state.shift = false;
    state.alpha = false;
    if (demoId === 'open_eqn') {
      state.eqnTab = 'quad';
      selectMode('8');
      showToast('Đã mở chế độ giải PT bậc 2 mẫu!');
      return;
    }
    if (demoId === 'open_table') {
      selectMode('7');
      showToast('Đã mở Bảng giá trị f(x) = x² − 4x + 3!');
      return;
    }

    state.mode = '1';
    T.clear(state.editor);
    state.evaluated = false;
    state.lastResult = null;

    if (demoId === 'sqrt9_half') {
      T.insertSqrt(state.editor);
      T.insertChar(state.editor, '9', 'char');
      T.moveRight(state.editor);
      T.insertChar(state.editor, '+', 'op');
      T.insertChar(state.editor, '1', 'char');
      T.insertFrac(state.editor);
      T.insertChar(state.editor, '2', 'char');
      evaluateCurrentExpression(false);
    } else if (demoId === 'fact360') {
      for (const d of '360') T.insertChar(state.editor, d, 'char');
      evaluateCurrentExpression(false);
      state.displayFormat = 'fact';
      renderLCD();
    } else if (demoId === 'gcd_demo') {
      T.insertFunc(state.editor, 'GCD', 'GCD(');
      for (const ch of '48,180)') T.insertChar(state.editor, ch, 'char');
      evaluateCurrentExpression(false);
    } else if (demoId === 'integ_demo') {
      T.insertInteg(state.editor);
      T.insertChar(state.editor, 'X', 'var');
      T.insertSup(state.editor, '2');
      T.moveRight(state.editor);
      T.insertChar(state.editor, '0', 'char');
      T.moveRight(state.editor);
      T.insertChar(state.editor, '1', 'char');
      evaluateCurrentExpression(false);
    } else if (demoId === 'solve_demo') {
      T.insertChar(state.editor, '2', 'char');
      T.insertChar(state.editor, 'X', 'var');
      T.insertChar(state.editor, '+', 'op');
      T.insertChar(state.editor, '5', 'char');
      T.insertChar(state.editor, '=', 'char');
      T.insertChar(state.editor, '1', 'char');
      T.insertChar(state.editor, '7', 'char');
      renderLCD();
      runSolveWorkflow();
    }
  }

  function openVariablesModal() {
    const names = ['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y', 'Z', 'M', 'Ans'];
    openModal('Bộ nhớ biến (RECALL)', `
      <div class="set-desc">Nhấn vào biến bất kỳ để chèn vào biểu thức hiện tại (dùng phím <b>STO</b> rồi chọn biến A–F, x, y, z, M để lưu):</div>
      <div class="util-grid">
        ${names.map((v) => `
          <button class="util-card" data-insvar="${v}">
            <strong>${v === 'X' ? 'x' : v === 'Y' ? 'y' : v === 'Z' ? 'z' : v}</strong>
            <span>= ${escHTML(formatStoredVal(state.vars[v] || 0))}</span>
          </button>
        `).join('')}
      </div>
    `);
    elModalBody.querySelectorAll('[data-insvar]').forEach((b) => {
      b.onclick = () => {
        closeModal();
        prepareFreshInput(false);
        T.insertChar(state.editor, b.dataset.insvar, 'var');
        renderLCD();
      };
    });
  }

  function openUnitConvModal() {
    const convs = [
      { label: 'km/h → m/s (chia 3.6)', factor: '/3.6' },
      { label: 'm/s → km/h (nhân 3.6)', factor: '*3.6' },
      { label: 'inch → cm (× 2.54)', factor: '*2.54' },
      { label: 'cm → inch (÷ 2.54)', factor: '/2.54' },
      { label: 'cal → J (× 4.1868)', factor: '*4.1868' },
      { label: 'atm → Pa (× 101325)', factor: '*101325' }
    ];
    openModal('Chuyển đổi đơn vị (CONV)', `
      <div class="set-desc">Nhấn để áp dụng phép đổi đơn vị trực tiếp lên giá trị hiện tại:</div>
      ${convs.map((c, i) => `
        <button class="hist-item" data-conv="${i}" style="width:100%;text-align:left;">
          <strong>${c.label}</strong>
        </button>
      `).join('')}
    `);
    elModalBody.querySelectorAll('[data-conv]').forEach((b) => {
      b.onclick = () => {
        const c = convs[parseInt(b.dataset.conv, 10)];
        closeModal();
        prepareFreshInput(true);
        T.insertChar(state.editor, c.factor[0], 'op');
        for (const ch of c.factor.slice(1)) T.insertChar(state.editor, ch, 'char');
        evaluateCurrentExpression(true);
      };
    });
  }

  function openOptnModal() {
    const items = [
      { label: 'GCD(a, b) — Ước chung lớn nhất', fn: () => T.insertFunc(state.editor, 'GCD', 'GCD(') },
      { label: 'LCM(a, b) — Bội chung nhỏ nhất', fn: () => T.insertFunc(state.editor, 'LCM', 'LCM(') },
      { label: '÷R — Phép chia lấy thương & dư', fn: () => T.insertChar(state.editor, '÷R', 'op') },
      { label: 'sinh(x) / cosh(x) / tanh(x)', fn: () => T.insertFunc(state.editor, 'sinh', 'sinh(') },
      { label: 'Arg(z) — Góc số phức', fn: () => T.insertFunc(state.editor, 'Arg', 'Arg(') },
      { label: 'Conjg(z) — Số phức liên hợp', fn: () => T.insertFunc(state.editor, 'Conjg', 'Conjg(') }
    ];
    openModal('Hàm mở rộng (OPTN)', `
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${items.map((it, idx) => `<button class="util-card" data-opti="${idx}"><strong>${it.label}</strong></button>`).join('')}
      </div>
    `);
    elModalBody.querySelectorAll('[data-opti]').forEach((b) => {
      b.onclick = () => {
        const idx = parseInt(b.dataset.opti, 10);
        closeModal();
        prepareFreshInput(idx === 2);
        items[idx].fn();
        renderLCD();
      };
    });
  }

  function openConstantsModal() {
    const consts = [
      { sym: 'g', name: 'Gia tốc trọng trường (m/s²)', val: '9.80665' },
      { sym: 'c', name: 'Tốc độ ánh sáng (m/s)', val: '299792458' },
      { sym: 'N_A', name: 'Hằng số Avogadro (mol⁻¹)', val: '6.02214e23' },
      { sym: 'h', name: 'Hằng số Planck (J·s)', val: '6.62607e-34' },
      { sym: 'R', name: 'Hằng số khí lý tưởng', val: '8.31446' },
      { sym: 'e_q', name: 'Điện tích nguyên tố (C)', val: '1.60218e-19' }
    ];
    openModal('Hằng số Khoa học (CONST)', `
      <div class="set-desc">Chạm vào hằng số để chèn giá trị vào biểu thức:</div>
      ${consts.map((c, i) => `
        <button class="hist-item" data-cid="${i}" style="width:100%;text-align:left;">
          <div><strong>${c.sym}</strong> — ${c.name}</div>
          <span style="font-family:monospace;font-weight:700;">${c.val}</span>
        </button>
      `).join('')}
    `);
    elModalBody.querySelectorAll('[data-cid]').forEach((b) => {
      b.onclick = () => {
        const c = consts[parseInt(b.dataset.cid, 10)];
        closeModal();
        prepareFreshInput(false);
        const [mant, exp] = c.val.split('e');
        for (const ch of mant) T.insertChar(state.editor, ch, 'char');
        if (exp) {
          T.insertChar(state.editor, '×10', 'char');
          for (const ch of exp) T.insertChar(state.editor, ch, ch === '-' ? 'op' : 'char');
        }
        renderLCD();
      };
    });
  }

  function openHistoryModal() {
    openModal('Lịch sử tính toán', state.history.length === 0
      ? '<div class="set-desc">Chưa có phép tính nào trong phiên này.</div>'
      : `
        <div style="display:flex;flex-direction:column;gap:7px;">
          ${state.history.slice().reverse().map((h, idx) => {
            const realIdx = state.history.length - 1 - idx;
            const resTxt = h.resultObj.type === 'real'
              ? (h.resultObj.exact ? h.resultObj.exact.html : M.formatDecimalHTML(h.resultObj.value, 8))
              : h.resultObj.type === 'complex'
                ? M.formatComplexHTML(h.resultObj.value, true)
                : h.resultObj.type === 'divR'
                  ? `Q=${h.resultObj.q}, R=${h.resultObj.r}`
                  : '';
            return `
              <button class="hist-item" data-hidx="${realIdx}" style="width:100%;text-align:left;">
                <span>${escHTML(h.exprText)}</span>
                <strong>= ${resTxt}</strong>
              </button>
            `;
          }).join('')}
        </div>
      `);
    elModalBody.querySelectorAll('[data-hidx]').forEach((b) => {
      b.onclick = () => {
        const idx = parseInt(b.dataset.hidx, 10);
        const h = state.history[idx];
        state.mode = '1';
        state.menuOpen = false;
        state.editor.root = T.cloneSeq(h.rootClone);
        state.editor.cursor = { seq: state.editor.root, index: state.editor.root.items.length };
        state.lastResult = h.resultObj;
        state.evaluated = true;
        closeModal();
        renderLCD();
      };
    });
  }

  function openShortcutsModal() {
    openModal('Phím tắt trên Máy tính (PC)', `
      <table class="kbd-table">
        <tr><td><kbd>0–9</kbd>, <kbd>.</kbd>, <kbd>+</kbd> <kbd>-</kbd> <kbd>*</kbd> <kbd>/</kbd></td><td>Nhập số và phép tính</td></tr>
        <tr><td><kbd>Enter</kbd> / <kbd>=</kbd></td><td>Tính kết quả (=)</td></tr>
        <tr><td><kbd>Backspace</kbd> / <kbd>Esc</kbd></td><td>Xóa ký tự (DEL) / Xóa màn hình (AC)</td></tr>
        <tr><td><kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd></td><td>Di chuyển con trỏ & xem lịch sử</td></tr>
        <tr><td><kbd>F1</kbd> / <kbd>F2</kbd></td><td>Bật/tắt SHIFT / ALPHA</td></tr>
        <tr><td><kbd>f</kbd> / <kbd>r</kbd> / <kbd>q</kbd> / <kbd>^</kbd></td><td>Phân số (■/□), Căn (√), Bình phương (x²), Lũy thừa (xⁿ)</td></tr>
        <tr><td><kbd>s</kbd> / <kbd>k</kbd> / <kbd>t</kbd> / <kbd>l</kbd> / <kbd>n</kbd></td><td>sin, cos, tan, log, ln</td></tr>
        <tr><td><kbd>x</kbd> / <kbd>a</kbd> / <kbd>p</kbd> / <kbd>d</kbd></td><td>Biến x, Ans, số π, chuyển đổi S⇔D</td></tr>
        <tr><td><kbd>m</kbd></td><td>Mở MENU chọn 10 chế độ toán</td></tr>
      </table>
    `);
  }

  function openInstallModal() {
    const canInstallNow = Boolean(state.deferredInstallPrompt);
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    openModal('Cài đặt MYCALC (iOS, Android & PC)', `
      ${canInstallNow ? `
        <button id="pwa-install-btn" class="btn-primary" style="width:100%;padding:11px;">📲 Cài đặt MYCALC ngay lên thiết bị</button>
      ` : ''}
      <div class="info-card" style="${isIOS ? 'border-color:#2563eb;background:#eff6ff;' : ''}">
        <div class="info-card-head"><strong>Trên iPhone / iPad (iOS)</strong><span class="lvl-tag">Toàn màn hình & Offline</span></div>
        <div class="guide-tip">
          1. Mở trang WebApp MYCALC bằng trình duyệt <b>Safari</b>.<br>
          2. Chạm nút <b>Chia sẻ (biểu tượng mũi tên lên ↑)</b> ở thanh dưới.<br>
          3. Chọn <b>Thêm vào MH chính (Add to Home Screen)</b> → nhấn <b>Thêm</b>.<br>
          → Biểu tượng <b>MYCALC</b> sẽ xuất hiện như App thật, chạy toàn màn hình và <b>không cần Internet</b>!
        </div>
      </div>
      <div class="info-card">
        <div class="info-card-head"><strong>Trên Android</strong><span class="lvl-tag">APK hoặc PWA</span></div>
        <div class="guide-tip">• Cài trực tiếp file <code>MYCALC.apk</code> hoặc mở bằng Chrome → menu ⋮ → <b>Cài đặt ứng dụng</b>.</div>
      </div>
      <div class="info-card">
        <div class="info-card-head"><strong>Trên PC (Windows / macOS)</strong><span class="lvl-tag">EXE hoặc PWA</span></div>
        <div class="guide-tip">• Chạy trực tiếp <code>MYCALC.exe</code> trên Windows, hoặc nhấn biểu tượng <b>Cài đặt ứng dụng</b> trên thanh địa chỉ Chrome / Edge / Safari.</div>
      </div>
    `);
    const btn = $('pwa-install-btn');
    if (btn) {
      btn.onclick = async () => {
        state.deferredInstallPrompt.prompt();
        await state.deferredInstallPrompt.userChoice;
        state.deferredInstallPrompt = null;
        closeModal();
      };
    }
  }

  function toggleKeylog() {
    state.settings.showKeylog = !state.settings.showKeylog;
    saveSettings();
    applySettingsToDOM();
  }

  function resetVariables() {
    for (const k of Object.keys(state.vars)) state.vars[k] = 0;
    showToast('Đã đặt lại toàn bộ bộ nhớ biến về 0');
    renderStatusFlags();
  }

  // ---------- Event Binding ----------
  function bindEvents() {
    // Prevent keypad buttons from stealing focus away from active LCD solver inputs
    elShell.addEventListener('mousedown', (e) => {
      if (e.target.closest('[data-key]')) {
        e.preventDefault();
      }
    });

    // Keypad clicks
    elShell.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-key]');
      if (!btn) return;
      handleKey(btn.dataset.key, btn);
    });

    // Click angle badge to cycle DEG -> RAD -> GRAD
    elFlagAngle.addEventListener('click', () => {
      const order = ['DEG', 'RAD', 'GRAD'];
      state.settings.angleUnit = order[(order.indexOf(state.settings.angleUnit) + 1) % 3];
      saveSettings();
      applySettingsToDOM();
      showToast(`Đơn vị góc: ${state.settings.angleUnit}`);
    });

    // Touch / click direct cursor placement on LCD expression
    elLcdExprWrap.addEventListener('click', (e) => {
      if (!state.settings.touchLcd) return;
      const target = e.target.closest('[data-seq]');
      if (!target) return;
      if (state.evaluated) state.evaluated = false;
      T.setCursorById(state.editor, target.dataset.seq, parseInt(target.dataset.idx, 10) || 0);
      renderLCD();
    });

    // Header quick buttons & clickable MYCALC brand copyright
    const btnBrand = $('btn-brand-about');
    if (btnBrand) btnBrand.onclick = openCopyrightModal;
    const btnFor = $('btn-open-formulas');
    if (btnFor) btnFor.onclick = openFormulasModal;
    $('btn-open-utils').onclick = openUtilitiesModal;
    $('btn-open-models').onclick = openModelModal;
    $('btn-open-guides').onclick = openGuidesModal;

    // Modal close
    $('modal-close').onclick = closeModal;
    elModalBackdrop.addEventListener('click', (e) => {
      if (e.target === elModalBackdrop) closeModal();
    });

    // Keylog buttons
    $('btn-kl-collapse').onclick = () => {
      elKeylogDock.classList.toggle('collapsed');
      $('btn-kl-collapse').textContent = elKeylogDock.classList.contains('collapsed') ? '▼' : '▲';
      requestAnimationFrame(fitCalculatorToViewport);
    };
    $('btn-kl-close').onclick = toggleKeylog;
    $('btn-kl-undo').onclick = () => { state.keylog.pop(); renderKeylog(); };
    $('btn-kl-clear').onclick = () => { state.keylog = []; renderKeylog(); };
    $('btn-kl-copy').onclick = async () => {
      if (state.keylog.length === 0) {
        showToast('Keylog đang trống');
        return;
      }
      const txt = state.keylog.map((k) => `[${k}]`).join(' ');
      try {
        await navigator.clipboard.writeText(txt);
        showToast('Đã sao chép chuỗi phím bấm!');
      } catch {
        showToast(txt);
      }
    };

    // Physical PC Keyboard support
    document.addEventListener('keydown', (e) => {
      // Do not intercept typing inside modals or solver inputs
      if (!elModalBackdrop.classList.contains('hidden')) {
        if (e.key === 'Escape') closeModal();
        return;
      }
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.ctrlKey || e.metaKey) return;

      const k = e.key;
      let mapped = null;
      if (/^[0-9]$/.test(k)) mapped = k;
      else if (k === '.') mapped = 'DOT';
      else if (k === '+') mapped = 'ADD';
      else if (k === '-') mapped = 'SUB';
      else if (k === '*') mapped = 'MUL';
      else if (k === '/') mapped = 'DIV';
      else if (k === '(') mapped = 'LPAREN';
      else if (k === ')') mapped = 'RPAREN';
      else if (k === 'Enter' || k === '=') mapped = 'EQ';
      else if (k === 'Backspace') mapped = 'DEL';
      else if (k === 'Escape' || k === 'Delete') mapped = 'AC';
      else if (k === 'ArrowLeft') mapped = 'LEFT';
      else if (k === 'ArrowRight') mapped = 'RIGHT';
      else if (k === 'ArrowUp') mapped = 'UP';
      else if (k === 'ArrowDown') mapped = 'DOWN';
      else if (k === 'F1') mapped = 'SHIFT';
      else if (k === 'F2') mapped = 'ALPHA';
      else if (k === '^') mapped = 'POW';
      else {
        const lower = k.toLowerCase();
        const mapLetter = {
          m: 'MENU', s: 'SIN', k: 'COS', t: 'TAN', l: 'LOG', n: 'LN',
          r: 'SQRT', q: 'SQ', f: 'FRAC', e: 'EXP10', x: 'VAR_X',
          a: 'ANS', d: 'SD', o: 'OPTN', c: 'CALC'
        };
        if (lower === 'p') {
          e.preventDefault();
          prepareFreshInput(false);
          T.insertChar(state.editor, 'π', 'const');
          pushKeylog('π');
          renderLCD();
          return;
        }
        mapped = mapLetter[lower] || null;
      }

      if (mapped) {
        e.preventDefault();
        const btnEl = document.querySelector(`[data-key="${mapped}"]`);
        handleKey(mapped, btnEl);
      }
    });

    // PWA Install event & Offline status
    global.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
    });
    const updateOnline = () => {
      $('offline-status').textContent = navigator.onLine
        ? 'Sẵn sàng dùng ngoại tuyến'
        : 'Đang hoạt động ngoại tuyến (Offline)';
    };
    global.addEventListener('online', updateOnline);
    global.addEventListener('offline', updateOnline);
    global.addEventListener('resize', fitCalculatorToViewport);
    global.addEventListener('orientationchange', () => setTimeout(fitCalculatorToViewport, 80));
    updateOnline();
  }

  // ---------- Service Worker Registration ----------
  function registerPWA() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  // ---------- Init ----------
  function init() {
    applySettingsToDOM();
    bindEvents();
    renderKeylog();
    renderLCD();
    registerPWA();
  }

  init();
})(window);
