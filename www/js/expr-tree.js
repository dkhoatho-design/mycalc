/**
 * MYCALC Natural Display Expression Tree (Editable Math AST)
 * Allows textbook-style math input (fractions, roots, powers, log_a(b),
 * integrals, derivatives, summations, |x|) with full arrow-key & touch cursor navigation.
 */
(function (global) {
  'use strict';

  let seqIdCounter = 1;

  function createSeq(parent = null, slot = null) {
    return {
      id: 's' + (seqIdCounter++),
      type: 'seq',
      items: [],
      parent,
      slot
    };
  }

  function createEditor() {
    const root = createSeq(null, null);
    return {
      root,
      cursor: { seq: root, index: 0 }
    };
  }

  function cloneSeq(seq, parent = null, slot = null) {
    const copy = createSeq(parent, slot);
    for (const item of seq.items) {
      if (item.type === 'char' || item.type === 'func' || item.type === 'const' || item.type === 'var' || item.type === 'op' || item.type === 'postfix') {
        copy.items.push(Object.assign({}, item));
      } else if (item.type === 'frac') {
        const n = { type: 'frac' };
        n.num = cloneSeq(item.num, n, 'num');
        n.den = cloneSeq(item.den, n, 'den');
        copy.items.push(n);
      } else if (item.type === 'sqrt') {
        const n = { type: 'sqrt' };
        n.body = cloneSeq(item.body, n, 'body');
        copy.items.push(n);
      } else if (item.type === 'nroot') {
        const n = { type: 'nroot' };
        n.index = cloneSeq(item.index, n, 'index');
        n.body = cloneSeq(item.body, n, 'body');
        copy.items.push(n);
      } else if (item.type === 'sup') {
        const n = { type: 'sup' };
        n.exp = cloneSeq(item.exp, n, 'exp');
        copy.items.push(n);
      } else if (item.type === 'logbase') {
        const n = { type: 'logbase' };
        n.base = cloneSeq(item.base, n, 'base');
        n.arg = cloneSeq(item.arg, n, 'arg');
        copy.items.push(n);
      } else if (item.type === 'abs') {
        const n = { type: 'abs' };
        n.body = cloneSeq(item.body, n, 'body');
        copy.items.push(n);
      } else if (item.type === 'deriv') {
        const n = { type: 'deriv' };
        n.expr = cloneSeq(item.expr, n, 'expr');
        n.at = cloneSeq(item.at, n, 'at');
        copy.items.push(n);
      } else if (item.type === 'integ') {
        const n = { type: 'integ' };
        n.expr = cloneSeq(item.expr, n, 'expr');
        n.low = cloneSeq(item.low, n, 'low');
        n.high = cloneSeq(item.high, n, 'high');
        copy.items.push(n);
      } else if (item.type === 'sum') {
        const n = { type: 'sum' };
        n.expr = cloneSeq(item.expr, n, 'expr');
        n.low = cloneSeq(item.low, n, 'low');
        n.high = cloneSeq(item.high, n, 'high');
        copy.items.push(n);
      }
    }
    return copy;
  }

  function isEmpty(editor) {
    return editor.root.items.length === 0;
  }

  function clear(editor) {
    editor.root = createSeq(null, null);
    editor.cursor = { seq: editor.root, index: 0 };
  }

  function insertItem(editor, item) {
    const { seq, index } = editor.cursor;
    seq.items.splice(index, 0, item);
    editor.cursor.index = index + 1;
  }

  function insertChar(editor, text, kind = 'char') {
    insertItem(editor, { type: kind, value: text });
  }

  function insertFunc(editor, name, label) {
    insertItem(editor, { type: 'func', value: name, label: label || `${name}(` });
  }

  // Pull preceding simple term (digits/var/const) into numerator when pressing fraction key
  function pullPrecedingTerm(seq, index) {
    if (index === 0) return [];
    const pulled = [];
    let i = index - 1;
    const last = seq.items[i];
    if (last.type === 'char' && /[0-9.]/.test(last.value)) {
      while (i >= 0 && seq.items[i].type === 'char' && /[0-9.]/.test(seq.items[i].value)) {
        pulled.unshift(seq.items[i]);
        i--;
      }
      seq.items.splice(i + 1, pulled.length);
      return pulled;
    }
    if (last.type === 'var' || last.type === 'const' || last.type === 'sqrt') {
      pulled.push(seq.items.splice(i, 1)[0]);
      return pulled;
    }
    return [];
  }

  function insertFrac(editor) {
    const { seq, index } = editor.cursor;
    const pulled = pullPrecedingTerm(seq, index);
    const newIndex = index - pulled.length;
    const node = { type: 'frac' };
    node.num = createSeq(node, 'num');
    node.den = createSeq(node, 'den');
    for (const item of pulled) {
      if (item.parent) item.parent = node.num;
      node.num.items.push(item);
    }
    seq.items.splice(newIndex, 0, node);
    if (pulled.length > 0) {
      editor.cursor = { seq: node.den, index: 0 };
    } else {
      editor.cursor = { seq: node.num, index: 0 };
    }
  }

  function insertSqrt(editor) {
    const node = { type: 'sqrt' };
    node.body = createSeq(node, 'body');
    insertItem(editor, node);
    editor.cursor = { seq: node.body, index: 0 };
  }

  function insertNRoot(editor, presetIndex = null) {
    const node = { type: 'nroot' };
    node.index = createSeq(node, 'index');
    node.body = createSeq(node, 'body');
    if (presetIndex) {
      for (const ch of String(presetIndex)) {
        node.index.items.push({ type: 'char', value: ch });
      }
    }
    insertItem(editor, node);
    editor.cursor = { seq: presetIndex ? node.body : node.index, index: 0 };
  }

  function insertSup(editor, presetExp = null) {
    const node = { type: 'sup' };
    node.exp = createSeq(node, 'exp');
    if (presetExp) {
      for (const ch of String(presetExp)) {
        node.exp.items.push({ type: ch === '-' ? 'op' : 'char', value: ch });
      }
    }
    insertItem(editor, node);
    if (!presetExp) {
      editor.cursor = { seq: node.exp, index: 0 };
    }
  }

  function insertLogBase(editor) {
    const node = { type: 'logbase' };
    node.base = createSeq(node, 'base');
    node.arg = createSeq(node, 'arg');
    insertItem(editor, node);
    editor.cursor = { seq: node.base, index: 0 };
  }

  function insertAbs(editor) {
    const node = { type: 'abs' };
    node.body = createSeq(node, 'body');
    insertItem(editor, node);
    editor.cursor = { seq: node.body, index: 0 };
  }

  function insertDeriv(editor) {
    const node = { type: 'deriv' };
    node.expr = createSeq(node, 'expr');
    node.at = createSeq(node, 'at');
    insertItem(editor, node);
    editor.cursor = { seq: node.expr, index: 0 };
  }

  function insertInteg(editor) {
    const node = { type: 'integ' };
    node.expr = createSeq(node, 'expr');
    node.low = createSeq(node, 'low');
    node.high = createSeq(node, 'high');
    insertItem(editor, node);
    editor.cursor = { seq: node.expr, index: 0 };
  }

  function insertSum(editor) {
    const node = { type: 'sum' };
    node.expr = createSeq(node, 'expr');
    node.low = createSeq(node, 'low');
    node.high = createSeq(node, 'high');
    insertItem(editor, node);
    editor.cursor = { seq: node.expr, index: 0 };
  }

  // ---------- Structured Child Order Helpers ----------
  function getNodeSlots(node) {
    switch (node.type) {
      case 'frac': return [node.num, node.den];
      case 'sqrt': return [node.body];
      case 'nroot': return [node.index, node.body];
      case 'sup': return [node.exp];
      case 'logbase': return [node.base, node.arg];
      case 'abs': return [node.body];
      case 'deriv': return [node.expr, node.at];
      case 'integ': return [node.expr, node.low, node.high];
      case 'sum': return [node.expr, node.low, node.high];
      default: return null;
    }
  }

  function findParentSeq(root, targetNode) {
    function walk(seq) {
      const idx = seq.items.indexOf(targetNode);
      if (idx !== -1) return { seq, index: idx };
      for (const item of seq.items) {
        const slots = getNodeSlots(item);
        if (slots) {
          for (const child of slots) {
            const found = walk(child);
            if (found) return found;
          }
        }
      }
      return null;
    }
    return walk(root);
  }

  function findSeqById(root, id) {
    if (root.id === id) return root;
    for (const item of root.items) {
      const slots = getNodeSlots(item);
      if (slots) {
        for (const child of slots) {
          const found = findSeqById(child, id);
          if (found) return found;
        }
      }
    }
    return null;
  }

  // ---------- Cursor Navigation ----------
  function moveLeft(editor) {
    const { seq, index } = editor.cursor;
    if (index > 0) {
      const prev = seq.items[index - 1];
      const slots = getNodeSlots(prev);
      if (slots) {
        const lastSlot = slots[slots.length - 1];
        editor.cursor = { seq: lastSlot, index: lastSlot.items.length };
      } else {
        editor.cursor.index = index - 1;
      }
      return true;
    }
    if (seq.parent) {
      const slots = getNodeSlots(seq.parent);
      const slotIdx = slots.indexOf(seq);
      if (slotIdx > 0) {
        const prevSlot = slots[slotIdx - 1];
        editor.cursor = { seq: prevSlot, index: prevSlot.items.length };
        return true;
      }
      const loc = findParentSeq(editor.root, seq.parent);
      if (loc) {
        editor.cursor = { seq: loc.seq, index: loc.index };
        return true;
      }
    }
    return false;
  }

  function moveRight(editor) {
    const { seq, index } = editor.cursor;
    if (index < seq.items.length) {
      const next = seq.items[index];
      const slots = getNodeSlots(next);
      if (slots) {
        editor.cursor = { seq: slots[0], index: 0 };
      } else {
        editor.cursor.index = index + 1;
      }
      return true;
    }
    if (seq.parent) {
      const slots = getNodeSlots(seq.parent);
      const slotIdx = slots.indexOf(seq);
      if (slotIdx < slots.length - 1) {
        const nextSlot = slots[slotIdx + 1];
        editor.cursor = { seq: nextSlot, index: 0 };
        return true;
      }
      const loc = findParentSeq(editor.root, seq.parent);
      if (loc) {
        editor.cursor = { seq: loc.seq, index: loc.index + 1 };
        return true;
      }
    }
    return false;
  }

  function moveUp(editor) {
    let curSeq = editor.cursor.seq;
    while (curSeq && curSeq.parent) {
      const p = curSeq.parent;
      if (p.type === 'frac' && curSeq === p.den) {
        editor.cursor = { seq: p.num, index: Math.min(editor.cursor.index, p.num.items.length) };
        return true;
      }
      if ((p.type === 'integ' || p.type === 'sum') && curSeq === p.low) {
        editor.cursor = { seq: p.high, index: p.high.items.length };
        return true;
      }
      if (p.type === 'nroot' && curSeq === p.body) {
        editor.cursor = { seq: p.index, index: p.index.items.length };
        return true;
      }
      const loc = findParentSeq(editor.root, p);
      curSeq = loc ? loc.seq : null;
    }
    return false;
  }

  function moveDown(editor) {
    let curSeq = editor.cursor.seq;
    while (curSeq && curSeq.parent) {
      const p = curSeq.parent;
      if (p.type === 'frac' && curSeq === p.num) {
        editor.cursor = { seq: p.den, index: Math.min(editor.cursor.index, p.den.items.length) };
        return true;
      }
      if ((p.type === 'integ' || p.type === 'sum') && curSeq === p.high) {
        editor.cursor = { seq: p.low, index: p.low.items.length };
        return true;
      }
      if (p.type === 'nroot' && curSeq === p.index) {
        editor.cursor = { seq: p.body, index: 0 };
        return true;
      }
      const loc = findParentSeq(editor.root, p);
      curSeq = loc ? loc.seq : null;
    }
    return false;
  }

  function backspace(editor) {
    const { seq, index } = editor.cursor;
    if (index > 0) {
      const prev = seq.items[index - 1];
      const slots = getNodeSlots(prev);
      if (slots) {
        const allEmpty = slots.every((s) => s.items.length === 0);
        if (allEmpty) {
          seq.items.splice(index - 1, 1);
          editor.cursor.index = index - 1;
        } else {
          // Move inside last non-empty slot to delete from its end
          const lastSlot = slots[slots.length - 1];
          editor.cursor = { seq: lastSlot, index: lastSlot.items.length };
          if (lastSlot.items.length > 0) backspace(editor);
        }
      } else {
        seq.items.splice(index - 1, 1);
        editor.cursor.index = index - 1;
      }
      return;
    }
    // Cursor at start of a structured slot: if all slots empty, remove parent node
    if (seq.parent) {
      const slots = getNodeSlots(seq.parent);
      const loc = findParentSeq(editor.root, seq.parent);
      if (loc) {
        if (slots.every((s) => s.items.length === 0)) {
          loc.seq.items.splice(loc.index, 1);
          editor.cursor = { seq: loc.seq, index: loc.index };
        } else if (seq.parent.type === 'frac' && seq === seq.parent.num && seq.parent.den.items.length === 0) {
          // Unwrap numerator into parent
          const items = seq.parent.num.items;
          loc.seq.items.splice(loc.index, 1, ...items);
          editor.cursor = { seq: loc.seq, index: loc.index + items.length };
        } else {
          moveLeft(editor);
        }
      }
    }
  }

  function setCursorById(editor, seqId, index) {
    const seq = findSeqById(editor.root, seqId);
    if (seq) {
      editor.cursor = {
        seq,
        index: Math.max(0, Math.min(index, seq.items.length))
      };
      return true;
    }
    return false;
  }

  // ---------- Tokenizer (Tree -> MathCore Tokens) ----------
  function toEvalTokens(seq) {
    const tokens = [];
    let numBuf = '';

    function flushNum() {
      if (numBuf.length > 0) {
        tokens.push({ type: 'number', value: numBuf });
        numBuf = '';
      }
    }

    for (let i = 0; i < seq.items.length; i++) {
      const item = seq.items[i];
      if (item.type === 'char' && /[0-9.]/.test(item.value)) {
        numBuf += item.value;
        continue;
      }
      flushNum();

      if (item.type === 'char') {
        if (item.value === '(') tokens.push({ type: 'lparen', value: '(' });
        else if (item.value === ')') tokens.push({ type: 'rparen', value: ')' });
        else if (item.value === ',') tokens.push({ type: 'comma', value: ',' });
        else if (item.value === '=') tokens.push({ type: 'op', value: '=' });
        else if (item.value === '×10') {
          // Scientific notation marker handled via *10^
          tokens.push({ type: 'op', value: '*' });
          tokens.push({ type: 'number', value: '10' });
          tokens.push({ type: 'op', value: '^' });
        }
      } else if (item.type === 'op') {
        tokens.push({ type: 'op', value: item.value });
      } else if (item.type === 'postfix') {
        tokens.push({ type: 'postfix', value: item.value });
      } else if (item.type === 'const') {
        tokens.push({ type: 'const', value: item.value });
      } else if (item.type === 'var') {
        tokens.push({ type: 'var', value: item.value });
      } else if (item.type === 'func') {
        tokens.push({ type: 'func', value: item.value });
      } else if (item.type === 'frac') {
        tokens.push({
          type: 'fracNode',
          numTokens: toEvalTokens(item.num),
          denTokens: toEvalTokens(item.den)
        });
      } else if (item.type === 'sqrt') {
        tokens.push({ type: 'sqrtNode', bodyTokens: toEvalTokens(item.body) });
      } else if (item.type === 'nroot') {
        tokens.push({
          type: 'nrootNode',
          indexTokens: toEvalTokens(item.index),
          bodyTokens: toEvalTokens(item.body)
        });
      } else if (item.type === 'sup') {
        tokens.push({ type: 'supNode', expTokens: toEvalTokens(item.exp) });
      } else if (item.type === 'logbase') {
        tokens.push({
          type: 'logbaseNode',
          baseTokens: toEvalTokens(item.base),
          argTokens: toEvalTokens(item.arg)
        });
      } else if (item.type === 'abs') {
        tokens.push({ type: 'absNode', bodyTokens: toEvalTokens(item.body) });
      } else if (item.type === 'deriv') {
        tokens.push({
          type: 'derivNode',
          exprTokens: toEvalTokens(item.expr),
          atTokens: toEvalTokens(item.at)
        });
      } else if (item.type === 'integ') {
        tokens.push({
          type: 'integNode',
          exprTokens: toEvalTokens(item.expr),
          lowTokens: toEvalTokens(item.low),
          highTokens: toEvalTokens(item.high)
        });
      } else if (item.type === 'sum') {
        tokens.push({
          type: 'sumNode',
          exprTokens: toEvalTokens(item.expr),
          lowTokens: toEvalTokens(item.low),
          highTokens: toEvalTokens(item.high)
        });
      }
    }
    flushNum();
    return tokens;
  }

  function findUsedVariables(seq, outSet = new Set()) {
    for (const item of seq.items) {
      if (item.type === 'var' && item.value !== 'Ans') {
        outSet.add(item.value);
      } else {
        const slots = getNodeSlots(item);
        if (slots) {
          for (const s of slots) findUsedVariables(s, outSet);
        }
      }
    }
    return Array.from(outSet);
  }

  // ---------- HTML Renderer (Textbook Natural Display) ----------
  function esc(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderDisplayOp(op) {
    if (op === '*') return '×';
    if (op === '/') return '÷';
    if (op === '-') return '−';
    if (op === 'nPr') return 'P';
    if (op === 'nCr') return 'C';
    return op;
  }

  function renderToHTML(root, cursor, showCursor = true) {
    function renderSeq(seq, isBox = false) {
      const isCursorHere = showCursor && cursor && cursor.seq === seq;
      let html = '';
      if (seq.items.length === 0) {
        if (isCursorHere) {
          html += `<span class="m-slot m-slot-active" data-seq="${seq.id}" data-idx="0"><span class="m-cursor"></span></span>`;
        } else if (isBox) {
          html += `<span class="m-slot m-slot-empty" data-seq="${seq.id}" data-idx="0">□</span>`;
        } else {
          html += `<span class="m-slot" data-seq="${seq.id}" data-idx="0"></span>`;
        }
        return html;
      }

      for (let i = 0; i <= seq.items.length; i++) {
        if (isCursorHere && cursor.index === i) {
          html += `<span class="m-cursor"></span>`;
        }
        if (i < seq.items.length) {
          html += renderItem(seq.items[i], seq.id, i);
        }
      }
      return html;
    }

    function renderItem(item, seqId, idx) {
      const attrs = `data-seq="${seqId}" data-idx="${idx + 1}"`;
      if (item.type === 'char') {
        if (item.value === '×10') {
          return `<span class="m-tok m-sci10" ${attrs}>×10</span>`;
        }
        return `<span class="m-tok" ${attrs}>${esc(item.value)}</span>`;
      }
      if (item.type === 'op') {
        const cls = item.value === 'nPr' || item.value === 'nCr' ? 'm-tok m-comb' : 'm-tok m-op';
        return `<span class="${cls}" ${attrs}>${esc(renderDisplayOp(item.value))}</span>`;
      }
      if (item.type === 'postfix') {
        return `<span class="m-tok" ${attrs}>${esc(item.value)}</span>`;
      }
      if (item.type === 'const') {
        const cls = item.value === 'i' || item.value === 'e' ? 'm-tok m-italic' : 'm-tok';
        return `<span class="${cls}" ${attrs}>${esc(item.value)}</span>`;
      }
      if (item.type === 'var') {
        const cls = item.value === 'Ans' ? 'm-tok m-ans' : 'm-tok m-var';
        return `<span class="${cls}" ${attrs}>${esc(item.value === 'X' ? 'x' : item.value === 'Y' ? 'y' : item.value)}</span>`;
      }
      if (item.type === 'func') {
        return `<span class="m-tok m-func" ${attrs}>${esc(item.label || item.value + '(')}</span>`;
      }
      if (item.type === 'frac') {
        return `<span class="m-frac" ${attrs}><span class="m-num" data-seq="${item.num.id}" data-idx="${item.num.items.length}">${renderSeq(item.num, true)}</span><span class="m-den" data-seq="${item.den.id}" data-idx="${item.den.items.length}">${renderSeq(item.den, true)}</span></span>`;
      }
      if (item.type === 'sqrt') {
        return `<span class="m-sqrt" ${attrs}><span class="m-rad-wrap"><svg class="m-rad-svg" viewBox="0 0 18 40" preserveAspectRatio="none" aria-hidden="true"><path d="M 1 25 L 4.8 22.5 L 9.2 38.5 L 17 0.4 L 18.5 0.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="miter" stroke-linecap="butt" vector-effect="non-scaling-stroke"/></svg></span><span class="m-rad-body" data-seq="${item.body.id}" data-idx="${item.body.items.length}">${renderSeq(item.body, true)}</span></span>`;
      }
      if (item.type === 'nroot') {
        return `<span class="m-nroot" ${attrs}><span class="m-root-idx" data-seq="${item.index.id}" data-idx="${item.index.items.length}">${renderSeq(item.index, true)}</span><span class="m-rad-wrap"><svg class="m-rad-svg" viewBox="0 0 18 40" preserveAspectRatio="none" aria-hidden="true"><path d="M 1 25 L 4.8 22.5 L 9.2 38.5 L 17 0.4 L 18.5 0.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="miter" stroke-linecap="butt" vector-effect="non-scaling-stroke"/></svg></span><span class="m-rad-body" data-seq="${item.body.id}" data-idx="${item.body.items.length}">${renderSeq(item.body, true)}</span></span>`;
      }
      if (item.type === 'sup') {
        return `<span class="m-sup" data-seq="${item.exp.id}" data-idx="${item.exp.items.length}">${renderSeq(item.exp, true)}</span>`;
      }
      if (item.type === 'logbase') {
        return `<span class="m-logbase" ${attrs}>log<span class="m-sub" data-seq="${item.base.id}" data-idx="${item.base.items.length}">${renderSeq(item.base, true)}</span>(<span data-seq="${item.arg.id}" data-idx="${item.arg.items.length}">${renderSeq(item.arg, true)}</span>)</span>`;
      }
      if (item.type === 'abs') {
        return `<span class="m-abs" ${attrs}><span class="m-abs-body" data-seq="${item.body.id}" data-idx="${item.body.items.length}">${renderSeq(item.body, true)}</span></span>`;
      }
      if (item.type === 'deriv') {
        return `<span class="m-deriv" ${attrs}><span class="m-frac m-mini-frac"><span class="m-num">d</span><span class="m-den">dx</span></span><span class="m-paren">(</span><span class="m-grp" data-seq="${item.expr.id}" data-idx="${item.expr.items.length}">${renderSeq(item.expr, true)}</span><span class="m-paren">)</span><span class="m-at"><span class="m-at-bar"></span><span class="m-at-sub">x=<span data-seq="${item.at.id}" data-idx="${item.at.items.length}">${renderSeq(item.at, true)}</span></span></span></span>`;
      }
      if (item.type === 'integ') {
        return `<span class="m-integ" ${attrs}><span class="m-int-sym">∫</span><span class="m-int-lims"><span class="m-lim m-lim-hi" data-seq="${item.high.id}" data-idx="${item.high.items.length}">${renderSeq(item.high, true)}</span><span class="m-lim m-lim-lo" data-seq="${item.low.id}" data-idx="${item.low.items.length}">${renderSeq(item.low, true)}</span></span><span class="m-paren">(</span><span class="m-grp" data-seq="${item.expr.id}" data-idx="${item.expr.items.length}">${renderSeq(item.expr, true)}</span><span class="m-paren">)</span><span class="m-dx">dx</span></span>`;
      }
      if (item.type === 'sum') {
        return `<span class="m-sum" ${attrs}><span class="m-sum-col"><span class="m-lim" data-seq="${item.high.id}" data-idx="${item.high.items.length}">${renderSeq(item.high, true)}</span><span class="m-sum-sym">∑</span><span class="m-lim">x=<span data-seq="${item.low.id}" data-idx="${item.low.items.length}">${renderSeq(item.low, true)}</span></span></span><span class="m-paren">(</span><span class="m-grp" data-seq="${item.expr.id}" data-idx="${item.expr.items.length}">${renderSeq(item.expr, true)}</span><span class="m-paren">)</span></span>`;
      }
      return '';
    }

    return `<span class="m-expr" data-seq="${root.id}" data-idx="${root.items.length}">${renderSeq(root, false)}</span>`;
  }

  global.MyCalcTree = {
    createEditor,
    cloneSeq,
    isEmpty,
    clear,
    insertChar,
    insertFunc,
    insertFrac,
    insertSqrt,
    insertNRoot,
    insertSup,
    insertLogBase,
    insertAbs,
    insertDeriv,
    insertInteg,
    insertSum,
    moveLeft,
    moveRight,
    moveUp,
    moveDown,
    backspace,
    setCursorById,
    toEvalTokens,
    findUsedVariables,
    renderToHTML
  };
})(window);
