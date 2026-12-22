/**
 * MYCALC Core Math Engine
 * Supports:
 *  - Exact Rational / Radical / Pi recognition (S<=>D, mixed fractions)
 *  - Complex numbers (a+bi & r∠θ)
 *  - Numerical Derivative, Adaptive Simpson Integral, Summation Σ
 *  - Equation solver (SOLVE), Prime Factorization (FACT), GCD/LCM, ÷R
 *  - DMS conversion, Permutations/Combinations, Angle units (DEG/RAD/GRAD)
 */
(function (global) {
  'use strict';

  const EPS = 1e-11;

  // ---------- Complex helpers ----------
  function C(re, im = 0) {
    return { re: cleanZero(re), im: cleanZero(im) };
  }
  function isComplexObj(v) {
    return v && typeof v === 'object' && typeof v.re === 'number' && typeof v.im === 'number';
  }
  function toC(v) {
    if (isComplexObj(v)) return v;
    if (typeof v === 'number') return C(v, 0);
    throw new Error('Math ERROR');
  }
  function cleanZero(x) {
    if (!Number.isFinite(x)) return x;
    return Math.abs(x) < 1e-13 ? 0 : x;
  }
  function cAdd(a, b) { return C(a.re + b.re, a.im + b.im); }
  function cSub(a, b) { return C(a.re - b.re, a.im - b.im); }
  function cMul(a, b) { return C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re); }
  function cDiv(a, b) {
    const d = b.re * b.re + b.im * b.im;
    if (d === 0) throw new Error('Math ERROR');
    return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
  }
  function cAbs(a) { return Math.hypot(a.re, a.im); }
  function cArg(a) { return Math.atan2(a.im, a.re); }
  function cConj(a) { return C(a.re, -a.im); }
  function cExp(a) {
    const r = Math.exp(a.re);
    return C(r * Math.cos(a.im), r * Math.sin(a.im));
  }
  function cLn(a) {
    const r = cAbs(a);
    if (r === 0) throw new Error('Math ERROR');
    return C(Math.log(r), cArg(a));
  }
  function cPow(a, b) {
    if (a.im === 0 && b.im === 0) {
      if (a.re === 0) {
        if (b.re > 0) return C(0, 0);
        if (b.re === 0) return C(1, 0);
        throw new Error('Math ERROR');
      }
      if (a.re > 0) return C(Math.pow(a.re, b.re), 0);
      if (Number.isInteger(b.re)) return C(Math.pow(a.re, b.re), 0);
      // Fractional odd root of negative real (e.g. (-8)^(1/3) = -2)
      const frac = approxRational(b.re, 1000, 1e-10);
      if (frac && Math.abs(frac.q % 2) === 1) {
        const mag = Math.pow(Math.abs(a.re), b.re);
        return C(frac.p % 2 === 0 ? mag : -mag, 0);
      }
    }
    if (a.re === 0 && a.im === 0) {
      if (b.re > 0 && b.im === 0) return C(0, 0);
      throw new Error('Math ERROR');
    }
    return cExp(cMul(b, cLn(a)));
  }
  function cSqrt(a) {
    if (a.im === 0 && a.re >= 0) return C(Math.sqrt(a.re), 0);
    const r = cAbs(a);
    const re = Math.sqrt((r + a.re) / 2);
    const im = (a.im < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (r - a.re) / 2));
    return C(re, im);
  }

  // ---------- Angle helpers ----------
  function toRad(val, unit) {
    if (unit === 'DEG') return (val * Math.PI) / 180;
    if (unit === 'GRAD') return (val * Math.PI) / 200;
    return val;
  }
  function fromRad(val, unit) {
    if (unit === 'DEG') return (val * 180) / Math.PI;
    if (unit === 'GRAD') return (val * 200) / Math.PI;
    return val;
  }

  // ---------- Integer & Number Theory ----------
  function gcdInt(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    while (b !== 0) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a;
  }
  function lcmInt(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    if (a === 0 || b === 0) return 0;
    return Math.round((a / gcdInt(a, b)) * b);
  }
  function factorial(n) {
    if (!Number.isFinite(n) || n < 0 || Math.abs(n - Math.round(n)) > 1e-10) {
      throw new Error('Math ERROR');
    }
    const k = Math.round(n);
    if (k > 170) throw new Error('Math ERROR');
    let res = 1;
    for (let i = 2; i <= k; i++) res *= i;
    return res;
  }
  function nPr(n, r) {
    if (n < 0 || r < 0 || r > n || !Number.isInteger(n) || !Number.isInteger(r)) {
      throw new Error('Math ERROR');
    }
    let res = 1;
    for (let i = 0; i < r; i++) res *= (n - i);
    if (!Number.isFinite(res)) throw new Error('Math ERROR');
    return res;
  }
  function nCr(n, r) {
    if (n < 0 || r < 0 || r > n || !Number.isInteger(n) || !Number.isInteger(r)) {
      throw new Error('Math ERROR');
    }
    r = Math.min(r, n - r);
    let res = 1;
    for (let i = 1; i <= r; i++) {
      res = (res * (n - r + i)) / i;
    }
    return Math.round(res);
  }
  function primeFactorize(num) {
    if (!Number.isFinite(num) || !Number.isInteger(num) || Math.abs(num) > 1e12) return null;
    if (Math.abs(num) <= 1) return { sign: num < 0 ? -1 : 1, factors: [], raw: num };
    const sign = num < 0 ? -1 : 1;
    let n = Math.abs(num);
    const factors = [];
    let d = 2;
    while (d * d <= n) {
      let cnt = 0;
      while (n % d === 0) {
        n /= d;
        cnt++;
      }
      if (cnt > 0) factors.push({ p: d, exp: cnt });
      d = d === 2 ? 3 : d + 2;
    }
    if (n > 1) factors.push({ p: n, exp: 1 });
    return { sign, factors, raw: num };
  }
  function formatPrimeFactorsHTML(pf) {
    if (!pf || pf.factors.length === 0) return String(pf ? pf.raw : '');
    const prefix = pf.sign < 0 ? '−' : '';
    const parts = pf.factors.map((f) =>
      f.exp === 1 ? `${f.p}` : `${f.p}<sup>${f.exp}</sup>`
    );
    return prefix + parts.join('×');
  }
  function toDMS(val) {
    if (!Number.isFinite(val)) return null;
    const sign = val < 0 ? '−' : '';
    let abs = Math.abs(val);
    let d = Math.floor(abs + 1e-12);
    let rem = (abs - d) * 60;
    let m = Math.floor(rem + 1e-10);
    let s = (rem - m) * 60;
    if (Math.abs(s - 60) < 1e-4) { s = 0; m++; }
    if (m >= 60) { m -= 60; d++; }
    const sRounded = Math.round(s * 100) / 100;
    return `${sign}${d}°${m}′${sRounded}″`;
  }

  // ---------- Exact Rational / Radical / Pi Recognition ----------
  function approxRational(x, maxDen = 10000, tol = 1e-10) {
    if (!Number.isFinite(x)) return null;
    const sign = x < 0 ? -1 : 1;
    const ax = Math.abs(x);
    if (ax === 0) return { p: 0, q: 1 };
    if (ax > 1e9) return null;

    let h1 = 1, h2 = 0, k1 = 0, k2 = 1;
    let b = ax;
    for (let i = 0; i < 32; i++) {
      const a = Math.floor(b);
      const h = a * h1 + h2;
      const k = a * k1 + k2;
      if (k > maxDen) break;
      h2 = h1; h1 = h;
      k2 = k1; k1 = k;
      if (Math.abs(ax - h1 / k1) <= tol * Math.max(1, ax)) {
        const g = gcdInt(h1, k1);
        return { p: sign * (h1 / g), q: k1 / g };
      }
      const frac = b - a;
      if (frac < 1e-13) break;
      b = 1 / frac;
    }
    if (k1 > 0 && Math.abs(ax - h1 / k1) <= tol * Math.max(1, ax)) {
      const g = gcdInt(h1, k1);
      return { p: sign * (h1 / g), q: k1 / g };
    }
    return null;
  }

  function extractSquareFactor(n) {
    let out = 1;
    let inside = n;
    for (let d = 2; d * d <= inside; d++) {
      while (inside % (d * d) === 0) {
        out *= d;
        inside /= (d * d);
      }
    }
    return { out, inside };
  }

  function recognizeExactReal(val) {
    if (!Number.isFinite(val)) return null;
    if (Math.abs(val) < 1e-13) return { kind: 'int', p: 0, q: 1, text: '0', html: '0' };

    // 1. Exact integer or fraction
    const rat = approxRational(val, 10000, 1e-11);
    if (rat) {
      if (rat.q === 1) {
        return { kind: 'int', p: rat.p, q: 1, text: String(rat.p), html: formatSignText(String(rat.p)) };
      }
      const sign = rat.p < 0 ? '−' : '';
      const ap = Math.abs(rat.p);
      return {
        kind: 'frac',
        p: rat.p,
        q: rat.q,
        text: `${rat.p}/${rat.q}`,
        html: `${sign}<span class="r-frac"><span class="r-num">${ap}</span><span class="r-den">${rat.q}</span></span>`
      };
    }

    // 2. Exact rational multiple of Pi: (p/q) * π
    const piRat = approxRational(val / Math.PI, 1000, 1e-11);
    if (piRat && piRat.p !== 0) {
      const sign = piRat.p < 0 ? '−' : '';
      const ap = Math.abs(piRat.p);
      const numStr = ap === 1 ? 'π' : `${ap}π`;
      if (piRat.q === 1) {
        return { kind: 'pi', text: `${sign}${numStr}`, html: `${sign}${numStr}` };
      }
      return {
        kind: 'pi',
        text: `${sign}${numStr}/${piRat.q}`,
        html: `${sign}<span class="r-frac"><span class="r-num">${numStr}</span><span class="r-den">${piRat.q}</span></span>`
      };
    }

    // 3. Exact single square root multiple: ± (a√k)/b
    const sq = val * val;
    if (sq > 1e-9 && sq < 1e9) {
      const sqRat = approxRational(sq, 2000, 1e-10);
      if (sqRat && sqRat.p > 0) {
        // sqrt(P/Q) = sqrt(P*Q) / Q
        const prod = sqRat.p * sqRat.q;
        if (prod <= 2000000) {
          const { out, inside } = extractSquareFactor(prod);
          if (inside > 1 && inside <= 500) {
            const g = gcdInt(out, sqRat.q);
            const numCoeff = out / g;
            const den = sqRat.q / g;
            const sign = val < 0 ? '−' : '';
            const radHTML = `<span class="r-sqrt"><span class="m-rad-wrap r-rad-wrap"><svg class="m-rad-svg" viewBox="0 0 18 40" preserveAspectRatio="none" aria-hidden="true"><path d="M 1 25 L 4.8 22.5 L 9.2 38.5 L 17 0.4 L 18.5 0.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="miter" stroke-linecap="butt" vector-effect="non-scaling-stroke"/></svg></span><span class="r-rad-body">${inside}</span></span>`;
            const numHTML = numCoeff === 1 ? radHTML : `${numCoeff}${radHTML}`;
            const numTxt = numCoeff === 1 ? `√${inside}` : `${numCoeff}√${inside}`;
            if (den === 1) {
              return { kind: 'radical', text: `${sign}${numTxt}`, html: `${sign}${numHTML}` };
            }
            return {
              kind: 'radical',
              text: `${sign}${numTxt}/${den}`,
              html: `${sign}<span class="r-frac"><span class="r-num">${numHTML}</span><span class="r-den">${den}</span></span>`
            };
          }
        }
      }
    }

    // 4. Exact quadratic surd (a ± b√k) / d for common k
    const commonK = [2, 3, 5, 6, 7, 10, 11, 13, 15];
    for (const k of commonK) {
      const sk = Math.sqrt(k);
      for (const d of [1, 2, 3, 4, 6]) {
        const scaled = val * d;
        for (let b = -12; b <= 12; b++) {
          if (b === 0) continue;
          const a = Math.round(scaled - b * sk);
          if (Math.abs(a) > 30) continue;
          if (Math.abs((a + b * sk) / d - val) < 1e-10) {
            if (a === 0) continue;
            const g = gcdInt(gcdInt(a, b), d);
            const A = a / g, B = b / g, D = d / g;
            const bSign = B < 0 ? '−' : '+';
            const absB = Math.abs(B);
            const radHTML = `<span class="r-sqrt"><span class="m-rad-wrap r-rad-wrap"><svg class="m-rad-svg" viewBox="0 0 18 40" preserveAspectRatio="none" aria-hidden="true"><path d="M 1 25 L 4.8 22.5 L 9.2 38.5 L 17 0.4 L 18.5 0.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="miter" stroke-linecap="butt" vector-effect="non-scaling-stroke"/></svg></span><span class="r-rad-body">${k}</span></span>`;
            const bPart = absB === 1 ? radHTML : `${absB}${radHTML}`;
            const bPartTxt = absB === 1 ? `√${k}` : `${absB}√${k}`;
            const aStr = A < 0 ? `−${Math.abs(A)}` : `${A}`;
            const exprHTML = `${aStr}${bSign}${bPart}`;
            const exprTxt = `${aStr}${bSign}${bPartTxt}`;
            if (D === 1) {
              return { kind: 'surd', text: exprTxt, html: exprHTML };
            }
            return {
              kind: 'surd',
              text: `(${exprTxt})/${D}`,
              html: `<span class="r-frac"><span class="r-num">${exprHTML}</span><span class="r-den">${D}</span></span>`
            };
          }
        }
      }
    }

    return null;
  }

  function formatSignText(str) {
    return str.replace(/-/g, '−');
  }

  function formatDecimal(val, maxDigits = 10) {
    if (!Number.isFinite(val)) {
      if (Number.isNaN(val)) return 'Math ERROR';
      return val > 0 ? '∞' : '−∞';
    }
    val = cleanZero(val);
    if (val === 0) return '0';
    const abs = Math.abs(val);
    const sign = val < 0 ? '−' : '';
    if (abs >= 1e10 || abs < 1e-4) {
      const expStr = abs.toExponential(Math.min(maxDigits - 1, 8));
      const [m, e] = expStr.split('e');
      const cleanM = parseFloat(m).toString();
      const expNum = parseInt(e, 10);
      return `${sign}${cleanM}×10^${expNum}`;
    }
    const str = Number(abs.toPrecision(maxDigits)).toString();
    return sign + str;
  }

  function formatDecimalHTML(val, maxDigits = 10) {
    const s = formatDecimal(val, maxDigits);
    const idx = s.indexOf('×10^');
    if (idx !== -1) {
      const base = s.slice(0, idx);
      const exp = formatSignText(s.slice(idx + 4));
      return `${base}<span class="r-sci">×10<sup>${exp}</sup></span>`;
    }
    return s;
  }

  function formatMixedFractionHTML(exact) {
    if (!exact || exact.kind !== 'frac') return null;
    const sign = exact.p < 0 ? '−' : '';
    const ap = Math.abs(exact.p);
    const whole = Math.floor(ap / exact.q);
    const rem = ap % exact.q;
    if (whole === 0 || rem === 0) return null;
    return `${sign}${whole}<span class="r-frac r-mixed"><span class="r-num">${rem}</span><span class="r-den">${exact.q}</span></span>`;
  }

  function formatComplexHTML(c, preferExact = true, polar = false, angleUnit = 'DEG') {
    if (polar) {
      const r = cAbs(c);
      const ang = fromRad(cArg(c), angleUnit);
      const rExact = preferExact ? recognizeExactReal(r) : null;
      const aExact = preferExact ? recognizeExactReal(ang) : null;
      const rHtml = rExact ? rExact.html : formatDecimalHTML(r, 8);
      const aHtml = aExact ? aExact.html : formatDecimalHTML(ang, 8);
      return `${rHtml}∠${aHtml}`;
    }
    const re = cleanZero(c.re);
    const im = cleanZero(c.im);
    if (im === 0) {
      const ex = preferExact ? recognizeExactReal(re) : null;
      return ex ? ex.html : formatDecimalHTML(re, 10);
    }
    const reEx = preferExact ? recognizeExactReal(re) : null;
    const imEx = preferExact ? recognizeExactReal(Math.abs(im)) : null;
    const imMag = imEx ? (imEx.text === '1' ? '' : imEx.html) : (Math.abs(im) === 1 ? '' : formatDecimalHTML(Math.abs(im), 8));
    if (re === 0) {
      return `${im < 0 ? '−' : ''}${imMag}<i>i</i>`;
    }
    const reHtml = reEx ? reEx.html : formatDecimalHTML(re, 8);
    const op = im < 0 ? ' − ' : ' + ';
    return `${reHtml}${op}${imMag}<i>i</i>`;
  }

  // ---------- Numerical Calculus ----------
  function numericalDerivative(fn, x) {
    const h = Math.max(1e-5, Math.abs(x) * 1e-5);
    // 4th-order central difference
    const f1 = fn(x - 2 * h);
    const f2 = fn(x - h);
    const f3 = fn(x + h);
    const f4 = fn(x + 2 * h);
    const d = (f1 - 8 * f2 + 8 * f3 - f4) / (12 * h);
    if (!Number.isFinite(d)) throw new Error('Math ERROR');
    return cleanZero(d);
  }

  function adaptiveSimpson(fn, a, b, tol = 1e-9, maxDepth = 14) {
    if (a === b) return 0;
    const sign = a > b ? -1 : 1;
    if (a > b) { const t = a; a = b; b = t; }
    const fa = fn(a), fb = fn(b), fm = fn((a + b) / 2);
    const whole = ((b - a) / 6) * (fa + 4 * fm + fb);

    function recurse(lo, hi, flo, fhi, fmid, sWhole, eps, depth) {
      const mid = (lo + hi) / 2;
      const lm = (lo + mid) / 2;
      const rm = (mid + hi) / 2;
      const flm = fn(lm);
      const frm = fn(rm);
      const left = ((mid - lo) / 6) * (flo + 4 * flm + fmid);
      const right = ((hi - mid) / 6) * (fmid + 4 * frm + fhi);
      const delta = left + right - sWhole;
      if (depth <= 0 || Math.abs(delta) <= 15 * eps) {
        return left + right + delta / 15;
      }
      return (
        recurse(lo, mid, flo, fmid, flm, left, eps / 2, depth - 1) +
        recurse(mid, hi, fmid, fhi, frm, right, eps / 2, depth - 1)
      );
    }

    const res = sign * recurse(a, b, fa, fb, fm, whole, tol, maxDepth);
    if (!Number.isFinite(res)) throw new Error('Math ERROR');
    return cleanZero(res);
  }

  // ---------- Expression AST Evaluator ----------
  // Supports token stream produced by ExprTree.toEvalTokens()
  function evaluateTokens(tokens, env) {
    const ctx = Object.assign({
      angleUnit: 'DEG',
      complexMode: false,
      vars: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, X: 0, Y: 0, M: 0, Ans: 0 }
    }, env || {});

    // Check top-level ÷R (Euclidean division with remainder)
    const divRIdx = findTopLevelToken(tokens, 'op', '÷R');
    if (divRIdx !== -1) {
      const leftVal = evalRealOnly(tokens.slice(0, divRIdx), ctx);
      const rightVal = evalRealOnly(tokens.slice(divRIdx + 1), ctx);
      if (!Number.isInteger(leftVal) || !Number.isInteger(rightVal) || rightVal === 0) {
        throw new Error('Math ERROR');
      }
      const q = Math.trunc(leftVal / rightVal);
      const r = leftVal - q * rightVal;
      return { type: 'divR', q, r, numeric: q };
    }

    const val = parseExpression(tokens, ctx);
    if (isComplexObj(val)) {
      if (Math.abs(val.im) < 1e-12) {
        const re = cleanZero(val.re);
        if (!Number.isFinite(re)) throw new Error('Math ERROR');
        const exact = recognizeExactReal(re);
        return { type: 'real', value: re, exact };
      }
      if (!ctx.complexMode) {
        throw new Error('Math ERROR');
      }
      return { type: 'complex', value: val };
    }
    throw new Error('Syntax ERROR');
  }

  function findTopLevelToken(tokens, type, value) {
    let depth = 0;
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.type === 'lparen' || t.type === 'func') depth++;
      else if (t.type === 'rparen') depth = Math.max(0, depth - 1);
      else if (depth === 0 && t.type === type && t.value === value) return i;
    }
    return -1;
  }

  function evalRealOnly(tokens, ctx) {
    const v = parseExpression(tokens, ctx);
    if (Math.abs(v.im) > 1e-10 || !Number.isFinite(v.re)) throw new Error('Math ERROR');
    return v.re;
  }

  function parseExpression(rawTokens, ctx) {
    if (!rawTokens || rawTokens.length === 0) throw new Error('Syntax ERROR');
    // Insert implicit multiplication tokens where appropriate
    const tokens = insertImplicitMul(rawTokens);
    let pos = 0;

    function peek() { return tokens[pos] || null; }
    function consume() { return tokens[pos++]; }

    function parseAddSub() {
      let left = parseMulDiv();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseMulDiv();
        left = op === '+' ? cAdd(left, right) : cSub(left, right);
      }
      return left;
    }

    function parseMulDiv() {
      let left = parsePolar();
      while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const op = consume().value;
        const right = parsePolar();
        left = op === '*' ? cMul(left, right) : cDiv(left, right);
      }
      return left;
    }

    function parsePolar() {
      let left = parseCombinatorics();
      while (peek() && peek().type === 'op' && peek().value === '∠') {
        consume();
        const right = parseCombinatorics();
        if (!ctx.complexMode) throw new Error('Math ERROR');
        const r = left.re;
        const theta = toRad(right.re, ctx.angleUnit);
        left = C(r * Math.cos(theta), r * Math.sin(theta));
      }
      return left;
    }

    function parseCombinatorics() {
      let left = parseUnary();
      while (peek() && peek().type === 'op' && (peek().value === 'nPr' || peek().value === 'nCr')) {
        const op = consume().value;
        const right = parseUnary();
        if (Math.abs(left.im) > 1e-10 || Math.abs(right.im) > 1e-10) throw new Error('Math ERROR');
        left = C(op === 'nPr' ? nPr(left.re, right.re) : nCr(left.re, right.re), 0);
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const v = parseUnary();
        return op === '-' ? C(-v.re, -v.im) : v;
      }
      return parsePower();
    }

    function parsePower() {
      let base = parsePostfix();
      if (peek() && peek().type === 'op' && peek().value === '^') {
        consume();
        const exp = parseUnary();
        base = cPow(base, exp);
      }
      return base;
    }

    function parsePostfix() {
      let val = parsePrimary();
      while (peek() && peek().type === 'postfix') {
        const pf = consume().value;
        if (pf === '!') {
          if (Math.abs(val.im) > 1e-10) throw new Error('Math ERROR');
          val = C(factorial(val.re), 0);
        } else if (pf === '%') {
          val = cDiv(val, C(100, 0));
        } else if (pf === '°') {
          // Degree symbol inside expression: if RAD mode convert deg to rad; in DEG keep value
          if (ctx.angleUnit === 'RAD') val = C((val.re * Math.PI) / 180, 0);
          else if (ctx.angleUnit === 'GRAD') val = C((val.re * 200) / 180, 0);
        } else if (pf === 'sup') {
          const expVal = parseExpression(pf.tokens || [], ctx);
          val = cPow(val, expVal);
        }
      }
      while (peek() && peek().type === 'supNode') {
        const node = consume();
        const expVal = parseExpression(node.expTokens, ctx);
        val = cPow(val, expVal);
      }
      return val;
    }

    function parsePrimary() {
      const t = peek();
      if (!t) throw new Error('Syntax ERROR');

      if (t.type === 'number') {
        consume();
        const n = Number(t.value);
        if (!Number.isFinite(n)) throw new Error('Syntax ERROR');
        return C(n, 0);
      }

      if (t.type === 'const') {
        consume();
        if (t.value === 'π') return C(Math.PI, 0);
        if (t.value === 'e') return C(Math.E, 0);
        if (t.value === 'i') {
          if (!ctx.complexMode) throw new Error('Math ERROR');
          return C(0, 1);
        }
        if (t.value === 'Ran#') return C(Math.round(Math.random() * 1000) / 1000, 0);
      }

      if (t.type === 'var') {
        consume();
        const raw = ctx.vars[t.value];
        if (raw === undefined) return C(0, 0);
        return toC(raw);
      }

      if (t.type === 'lparen') {
        consume();
        const v = parseAddSub();
        if (peek() && peek().type === 'rparen') consume();
        return v;
      }

      if (t.type === 'fracNode') {
        consume();
        const num = parseExpression(t.numTokens, ctx);
        const den = parseExpression(t.denTokens, ctx);
        return cDiv(num, den);
      }

      if (t.type === 'sqrtNode') {
        consume();
        const body = parseExpression(t.bodyTokens, ctx);
        return cSqrt(body);
      }

      if (t.type === 'nrootNode') {
        consume();
        const idx = parseExpression(t.indexTokens, ctx);
        const body = parseExpression(t.bodyTokens, ctx);
        if (Math.abs(idx.im) > 1e-10 || idx.re === 0) throw new Error('Math ERROR');
        return cPow(body, C(1 / idx.re, 0));
      }

      if (t.type === 'logbaseNode') {
        consume();
        const base = parseExpression(t.baseTokens, ctx);
        const arg = parseExpression(t.argTokens, ctx);
        if (Math.abs(base.im) > 1e-10 || base.re <= 0 || base.re === 1) throw new Error('Math ERROR');
        return cDiv(cLn(arg), C(Math.log(base.re), 0));
      }

      if (t.type === 'absNode') {
        consume();
        const body = parseExpression(t.bodyTokens, ctx);
        return C(cAbs(body), 0);
      }

      if (t.type === 'derivNode') {
        consume();
        const atVal = evalRealOnly(t.atTokens, ctx);
        const fn = (x) => {
          const subCtx = Object.assign({}, ctx, {
            complexMode: false,
            vars: Object.assign({}, ctx.vars, { X: x })
          });
          return evalRealOnly(t.exprTokens, subCtx);
        };
        return C(numericalDerivative(fn, atVal), 0);
      }

      if (t.type === 'integNode') {
        consume();
        const lo = evalRealOnly(t.lowTokens, ctx);
        const hi = evalRealOnly(t.highTokens, ctx);
        const fn = (x) => {
          const subCtx = Object.assign({}, ctx, {
            complexMode: false,
            vars: Object.assign({}, ctx.vars, { X: x })
          });
          return evalRealOnly(t.exprTokens, subCtx);
        };
        return C(adaptiveSimpson(fn, lo, hi), 0);
      }

      if (t.type === 'sumNode') {
        consume();
        const lo = Math.round(evalRealOnly(t.lowTokens, ctx));
        const hi = Math.round(evalRealOnly(t.highTokens, ctx));
        if (hi - lo > 100000) throw new Error('Math ERROR');
        let acc = 0;
        for (let k = lo; k <= hi; k++) {
          const subCtx = Object.assign({}, ctx, {
            complexMode: false,
            vars: Object.assign({}, ctx.vars, { X: k })
          });
          acc += evalRealOnly(t.exprTokens, subCtx);
        }
        return C(acc, 0);
      }

      if (t.type === 'func') {
        consume();
        const name = t.value;
        // Parse comma-separated arguments until ')' or end
        const args = [];
        if (!(peek() && peek().type === 'rparen')) {
          args.push(parseAddSub());
          while (peek() && peek().type === 'comma') {
            consume();
            args.push(parseAddSub());
          }
        }
        if (peek() && peek().type === 'rparen') consume();
        return applyFunction(name, args, ctx);
      }

      throw new Error('Syntax ERROR');
    }

    const result = parseAddSub();
    if (pos < tokens.length) {
      // Allow trailing unmatched ')'? No, signal syntax error
      throw new Error('Syntax ERROR');
    }
    return result;
  }

  function applyFunction(name, args, ctx) {
    if (args.length === 0) throw new Error('Syntax ERROR');
    const a = args[0];
    const r = a.re;
    const isReal = Math.abs(a.im) < 1e-12;

    switch (name) {
      case 'sin': {
        if (!isReal) throw new Error('Math ERROR');
        const rad = toRad(r, ctx.angleUnit);
        return C(cleanZero(Math.sin(rad)), 0);
      }
      case 'cos': {
        if (!isReal) throw new Error('Math ERROR');
        const rad = toRad(r, ctx.angleUnit);
        return C(cleanZero(Math.cos(rad)), 0);
      }
      case 'tan': {
        if (!isReal) throw new Error('Math ERROR');
        const rad = toRad(r, ctx.angleUnit);
        if (Math.abs(Math.cos(rad)) < 1e-13) throw new Error('Math ERROR');
        return C(cleanZero(Math.tan(rad)), 0);
      }
      case 'asin': {
        if (!isReal || r < -1 || r > 1) throw new Error('Math ERROR');
        return C(fromRad(Math.asin(r), ctx.angleUnit), 0);
      }
      case 'acos': {
        if (!isReal || r < -1 || r > 1) throw new Error('Math ERROR');
        return C(fromRad(Math.acos(r), ctx.angleUnit), 0);
      }
      case 'atan': {
        if (!isReal) throw new Error('Math ERROR');
        return C(fromRad(Math.atan(r), ctx.angleUnit), 0);
      }
      case 'sinh': return C(Math.sinh(r), 0);
      case 'cosh': return C(Math.cosh(r), 0);
      case 'tanh': return C(Math.tanh(r), 0);
      case 'ln': return cLn(a);
      case 'log': return cDiv(cLn(a), C(Math.LN10, 0));
      case 'sqrt': return cSqrt(a);
      case 'cbrt': {
        if (!isReal) return cPow(a, C(1 / 3, 0));
        return C(Math.cbrt(r), 0);
      }
      case 'Abs': return C(cAbs(a), 0);
      case 'Arg': return C(fromRad(cArg(a), ctx.angleUnit), 0);
      case 'Conjg': return cConj(a);
      case 'ReP': return C(a.re, 0);
      case 'ImP': return C(a.im, 0);
      case 'Int': return C(Math.trunc(r), 0);
      case 'Intg': return C(Math.floor(r), 0);
      case 'GCD': {
        if (args.length < 2) throw new Error('Syntax ERROR');
        return C(gcdInt(args[0].re, args[1].re), 0);
      }
      case 'LCM': {
        if (args.length < 2) throw new Error('Syntax ERROR');
        return C(lcmInt(args[0].re, args[1].re), 0);
      }
      case 'RanInt': {
        if (args.length < 2) throw new Error('Syntax ERROR');
        const lo = Math.ceil(Math.min(args[0].re, args[1].re));
        const hi = Math.floor(Math.max(args[0].re, args[1].re));
        return C(Math.floor(Math.random() * (hi - lo + 1)) + lo, 0);
      }
      case 'Pol': {
        if (args.length < 2) throw new Error('Syntax ERROR');
        const x = args[0].re, y = args[1].re;
        return C(Math.hypot(x, y), 0);
      }
      case 'Rec': {
        if (args.length < 2) throw new Error('Syntax ERROR');
        const rad = toRad(args[1].re, ctx.angleUnit);
        return C(args[0].re * Math.cos(rad), 0);
      }
      default:
        throw new Error('Syntax ERROR');
    }
  }

  function endsValue(t) {
    return (
      t.type === 'number' ||
      t.type === 'const' ||
      t.type === 'var' ||
      t.type === 'rparen' ||
      t.type === 'postfix' ||
      t.type === 'supNode' ||
      t.type === 'fracNode' ||
      t.type === 'sqrtNode' ||
      t.type === 'nrootNode' ||
      t.type === 'logbaseNode' ||
      t.type === 'absNode' ||
      t.type === 'derivNode' ||
      t.type === 'integNode' ||
      t.type === 'sumNode'
    );
  }

  function startsValue(t) {
    return (
      t.type === 'number' ||
      t.type === 'const' ||
      t.type === 'var' ||
      t.type === 'lparen' ||
      t.type === 'func' ||
      t.type === 'fracNode' ||
      t.type === 'sqrtNode' ||
      t.type === 'nrootNode' ||
      t.type === 'logbaseNode' ||
      t.type === 'absNode' ||
      t.type === 'derivNode' ||
      t.type === 'integNode' ||
      t.type === 'sumNode'
    );
  }

  function insertImplicitMul(tokens) {
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const cur = tokens[i];
      if (out.length > 0) {
        const prev = out[out.length - 1];
        if (endsValue(prev) && startsValue(cur)) {
          // Don't insert * between two adjacent numbers (already merged by tokenizer)
          if (!(prev.type === 'number' && cur.type === 'number')) {
            out.push({ type: 'op', value: '*' });
          }
        }
      }
      out.push(cur);
    }
    return out;
  }

  // ---------- Numerical Equation Solver (SOLVE) ----------
  function solveEquationTokens(lhsTokens, rhsTokens, initialX = 0, env = {}) {
    const evalDiff = (x) => {
      const subCtx = Object.assign({}, env, {
        complexMode: false,
        vars: Object.assign({}, env.vars || {}, { X: x })
      });
      const l = evalRealOnly(lhsTokens, subCtx);
      const r = rhsTokens && rhsTokens.length > 0 ? evalRealOnly(rhsTokens, subCtx) : 0;
      return l - r;
    };

    const seeds = [initialX, 0, 1, -1, 2, -2, 5, -5, 10, -10, 0.5, -0.5];
    for (const s of seeds) {
      let x = s;
      for (let iter = 0; iter < 60; iter++) {
        let fx;
        try { fx = evalDiff(x); } catch { break; }
        if (!Number.isFinite(fx)) break;
        if (Math.abs(fx) < 1e-10) {
          return { x: cleanZero(x), residual: Math.abs(fx) };
        }
        const h = Math.max(1e-6, Math.abs(x) * 1e-6);
        let dfx;
        try {
          dfx = (evalDiff(x + h) - evalDiff(x - h)) / (2 * h);
        } catch { break; }
        if (!Number.isFinite(dfx) || Math.abs(dfx) < 1e-14) {
          x += 0.137;
          continue;
        }
        const step = fx / dfx;
        if (!Number.isFinite(step)) break;
        x -= Math.max(-50, Math.min(50, step));
      }
    }
    throw new Error('Can\'t Solve');
  }

  global.MyCalcMath = {
    C, cAdd, cSub, cMul, cDiv, cAbs, cArg, cConj, cPow, cSqrt,
    toRad, fromRad, cleanZero,
    gcdInt, lcmInt, factorial, nPr, nCr, primeFactorize, formatPrimeFactorsHTML, toDMS,
    approxRational, recognizeExactReal, formatDecimal, formatDecimalHTML,
    formatMixedFractionHTML, formatComplexHTML,
    evaluateTokens, solveEquationTokens, findTopLevelToken
  };
})(window);
