/**
 * MYCALC Multi-Mode Solvers
 * Equations (Quad/Cubic/Systems 2x2 & 3x3), Inequalities (Quad/Cubic),
 * Matrix (2x2 & 3x3), Vector (2D & 3D Oxyz), Statistics (1-Var), Base-N, Table.
 */
(function (global) {
  'use strict';

  const M = global.MyCalcMath;

  function fmtVal(x) {
    const ex = M.recognizeExactReal(x);
    return ex ? ex.html : M.formatDecimalHTML(x, 8);
  }
  function fmtPlain(x) {
    const ex = M.recognizeExactReal(x);
    return ex ? ex.text : M.formatDecimal(x, 6);
  }

  // ---------- 1. Linear System 2x2 ----------
  function solveLinear2(a1, b1, c1, a2, b2, c2) {
    const D = a1 * b2 - a2 * b1;
    const Dx = c1 * b2 - c2 * b1;
    const Dy = a1 * c2 - a2 * c1;
    if (Math.abs(D) < 1e-12) {
      if (Math.abs(Dx) < 1e-12 && Math.abs(Dy) < 1e-12) {
        return { status: 'infinite', rows: [{ label: 'Kết luận', html: 'Vô số nghiệm' }] };
      }
      return { status: 'none', rows: [{ label: 'Kết luận', html: 'Vô nghiệm' }] };
    }
    const x = Dx / D;
    const y = Dy / D;
    return {
      status: 'ok',
      rows: [
        { label: 'x =', html: fmtVal(x), raw: x },
        { label: 'y =', html: fmtVal(y), raw: y }
      ]
    };
  }

  // ---------- 2. Linear System 3x3 (Gaussian Elimination) ----------
  function solveLinear3(mat) {
    // mat is 3x4 array: [[a1,b1,c1,d1], ...]
    const A = mat.map((r) => r.slice());
    const n = 3;
    for (let col = 0; col < n; col++) {
      let pivot = col;
      for (let r = col + 1; r < n; r++) {
        if (Math.abs(A[r][col]) > Math.abs(A[pivot][col])) pivot = r;
      }
      if (Math.abs(A[pivot][col]) < 1e-12) continue;
      [A[col], A[pivot]] = [A[pivot], A[col]];
      for (let r = col + 1; r < n; r++) {
        const factor = A[r][col] / A[col][col];
        for (let k = col; k <= n; k++) A[r][k] -= factor * A[col][k];
      }
    }
    // Check rank
    for (let r = 0; r < n; r++) {
      const allZero = Math.abs(A[r][0]) < 1e-11 && Math.abs(A[r][1]) < 1e-11 && Math.abs(A[r][2]) < 1e-11;
      if (allZero && Math.abs(A[r][3]) > 1e-10) {
        return { status: 'none', rows: [{ label: 'Kết luận', html: 'Vô nghiệm' }] };
      }
      if (allZero) {
        return { status: 'infinite', rows: [{ label: 'Kết luận', html: 'Vô số nghiệm' }] };
      }
    }
    const sol = [0, 0, 0];
    for (let r = n - 1; r >= 0; r--) {
      if (Math.abs(A[r][r]) < 1e-12) {
        return { status: 'infinite', rows: [{ label: 'Kết luận', html: 'Vô số nghiệm' }] };
      }
      let sum = A[r][n];
      for (let k = r + 1; k < n; k++) sum -= A[r][k] * sol[k];
      sol[r] = sum / A[r][r];
    }
    return {
      status: 'ok',
      rows: [
        { label: 'x =', html: fmtVal(sol[0]), raw: sol[0] },
        { label: 'y =', html: fmtVal(sol[1]), raw: sol[1] },
        { label: 'z =', html: fmtVal(sol[2]), raw: sol[2] }
      ]
    };
  }

  // ---------- 3. Quadratic Equation ax² + bx + c = 0 ----------
  function solveQuadratic(a, b, c) {
    if (Math.abs(a) < 1e-14) {
      if (Math.abs(b) < 1e-14) {
        return {
          rows: [{ label: 'Kết luận', html: Math.abs(c) < 1e-14 ? 'Vô số nghiệm' : 'Vô nghiệm' }]
        };
      }
      const x = -c / b;
      return { rows: [{ label: 'x =', html: fmtVal(x), raw: x }] };
    }
    const delta = b * b - 4 * a * c;
    const rows = [];
    if (Math.abs(delta) < 1e-12) {
      const x = -b / (2 * a);
      rows.push({ label: 'Nghiệm kép x =', html: fmtVal(x), raw: x });
    } else if (delta > 0) {
      const sq = Math.sqrt(delta);
      const x1 = (-b + sq) / (2 * a);
      const x2 = (-b - sq) / (2 * a);
      rows.push({ label: 'x₁ =', html: fmtVal(x1), raw: x1 });
      rows.push({ label: 'x₂ =', html: fmtVal(x2), raw: x2 });
    } else {
      const re = -b / (2 * a);
      const im = Math.sqrt(-delta) / Math.abs(2 * a);
      rows.push({ label: 'x₁ =', html: M.formatComplexHTML(M.C(re, im), true) });
      rows.push({ label: 'x₂ =', html: M.formatComplexHTML(M.C(re, -im), true) });
    }
    const xv = -b / (2 * a);
    const yv = a * xv * xv + b * xv + c;
    const extLabel = a > 0 ? 'Giá trị nhỏ nhất (Min)' : 'Giá trị lớn nhất (Max)';
    rows.push({ label: `${extLabel} tại x =`, html: fmtVal(xv), raw: xv });
    rows.push({ label: `${a > 0 ? 'y_min' : 'y_max'} =`, html: fmtVal(yv), raw: yv });
    return { rows };
  }

  // ---------- 4. Cubic Equation ax³ + bx² + cx + d = 0 ----------
  function solveCubicRoots(a, b, c, d) {
    if (Math.abs(a) < 1e-14) return null;
    const p = (3 * a * c - b * b) / (3 * a * a);
    const q = (2 * b * b * b - 9 * a * b * c + 27 * a * a * d) / (27 * a * a * a);
    const shift = -b / (3 * a);
    const disc = (q * q) / 4 + (p * p * p) / 27;

    if (disc > 1e-12) {
      const sd = Math.sqrt(disc);
      const u = Math.cbrt(-q / 2 + sd);
      const v = Math.cbrt(-q / 2 - sd);
      const x1 = u + v + shift;
      const re = -(u + v) / 2 + shift;
      const im = (Math.sqrt(3) * (u - v)) / 2;
      return { realRoots: [M.cleanZero(x1)], complexRoots: [M.C(re, Math.abs(im)), M.C(re, -Math.abs(im))] };
    } else if (Math.abs(disc) <= 1e-12) {
      const u = Math.cbrt(-q / 2);
      const r1 = M.cleanZero(2 * u + shift);
      const r2 = M.cleanZero(-u + shift);
      return { realRoots: [r1, r2, r2].sort((x, y) => x - y), complexRoots: [] };
    } else {
      const r = Math.sqrt((-p * p * p) / 27);
      const phi = Math.acos(Math.max(-1, Math.min(1, -q / (2 * r))));
      const t = 2 * Math.cbrt(r);
      const x1 = M.cleanZero(t * Math.cos(phi / 3) + shift);
      const x2 = M.cleanZero(t * Math.cos((phi + 2 * Math.PI) / 3) + shift);
      const x3 = M.cleanZero(t * Math.cos((phi + 4 * Math.PI) / 3) + shift);
      return { realRoots: [x1, x2, x3].sort((x, y) => x - y), complexRoots: [] };
    }
  }

  function solveCubic(a, b, c, d) {
    if (Math.abs(a) < 1e-14) return solveQuadratic(b, c, d);
    const res = solveCubicRoots(a, b, c, d);
    const rows = [];
    res.realRoots.forEach((r, idx) => {
      rows.push({ label: `x${idx + 1} =`, html: fmtVal(r), raw: r });
    });
    res.complexRoots.forEach((z, idx) => {
      rows.push({ label: `x${res.realRoots.length + idx + 1} =`, html: M.formatComplexHTML(z, true) });
    });
    // Extrema from derivative 3ax² + 2bx + c = 0
    const dDelta = 4 * b * b - 12 * a * c;
    if (dDelta > 1e-12) {
      const sq = Math.sqrt(dDelta);
      const e1 = (-2 * b - sq) / (6 * a);
      const e2 = (-2 * b + sq) / (6 * a);
      const evalF = (x) => ((a * x + b) * x + c) * x + d;
      const y1 = evalF(e1), y2 = evalF(e2);
      const [xMax, yMax, xMin, yMin] = y1 >= y2 ? [e1, y1, e2, y2] : [e2, y2, e1, y1];
      rows.push({ label: 'Cực đại (x, y):', html: `(${fmtVal(xMax)} ; ${fmtVal(yMax)})` });
      rows.push({ label: 'Cực tiểu (x, y):', html: `(${fmtVal(xMin)} ; ${fmtVal(yMin)})` });
    }
    return { rows };
  }

  // ---------- 5. Polynomial Inequality Solver (Degree 2 & 3) ----------
  function solveInequality(degree, coeffs, op) {
    // op: '>' | '<' | '>=' | '<='
    const strict = op === '>' || op === '<';
    const wantPos = op === '>' || op === '>=';
    const evalP = degree === 2
      ? (x) => (coeffs[0] * x + coeffs[1]) * x + coeffs[2]
      : (x) => ((coeffs[0] * x + coeffs[1]) * x + coeffs[2]) * x + coeffs[3];

    let roots = [];
    if (degree === 2) {
      const [a, b, c] = coeffs;
      if (Math.abs(a) < 1e-14) {
        if (Math.abs(b) < 1e-14) {
          const ok = (wantPos ? (strict ? c > 0 : c >= 0) : (strict ? c < 0 : c <= 0));
          return { html: ok ? 'Mọi x ∈ ℝ' : 'Vô nghiệm (∅)' };
        }
        roots = [-c / b];
      } else {
        const delta = b * b - 4 * a * c;
        if (delta > 1e-12) {
          const sq = Math.sqrt(delta);
          roots = [(-b - sq) / (2 * a), (-b + sq) / (2 * a)];
        } else if (Math.abs(delta) <= 1e-12) {
          roots = [-b / (2 * a)];
        }
      }
    } else {
      const [a, b, c, d] = coeffs;
      if (Math.abs(a) < 1e-14) return solveInequality(2, [b, c, d], op);
      const res = solveCubicRoots(a, b, c, d);
      roots = res.realRoots;
    }

    // Deduplicate sorted roots
    roots.sort((x, y) => x - y);
    const uniq = [];
    for (const r of roots) {
      if (uniq.length === 0 || Math.abs(r - uniq[uniq.length - 1]) > 1e-8) uniq.push(r);
    }

    // Test sign on each interval (-inf, r0), (r0, r1), ..., (rLast, +inf)
    const intervals = [];
    const bounds = [-Infinity, ...uniq, Infinity];
    for (let i = 0; i < bounds.length - 1; i++) {
      const lo = bounds[i], hi = bounds[i + 1];
      let sample;
      if (lo === -Infinity && hi === Infinity) sample = 0;
      else if (lo === -Infinity) sample = hi - 1;
      else if (hi === Infinity) sample = lo + 1;
      else sample = (lo + hi) / 2;

      const val = evalP(sample);
      const pass = wantPos ? val > 0 : val < 0;
      if (pass) intervals.push({ lo, hi, loInc: !strict && lo !== -Infinity, hiInc: !strict && hi !== Infinity });
    }

    // Merge touching intervals when non-strict
    const merged = [];
    for (const seg of intervals) {
      if (merged.length > 0 && !strict && merged[merged.length - 1].hi === seg.lo) {
        merged[merged.length - 1].hi = seg.hi;
        merged[merged.length - 1].hiInc = seg.hiInc;
      } else {
        merged.push(Object.assign({}, seg));
      }
    }

    // Check isolated point solutions when non-strict (e.g., (x-1)² <= 0 -> x = 1)
    const isolatedPoints = [];
    if (!strict) {
      for (const r of uniq) {
        const covered = merged.some((s) => r >= s.lo - 1e-9 && r <= s.hi + 1e-9);
        if (!covered) isolatedPoints.push(r);
      }
    }

    if (merged.length === 1 && merged[0].lo === -Infinity && merged[0].hi === Infinity) {
      return { html: 'Mọi x ∈ ℝ' };
    }
    if (merged.length === 0 && isolatedPoints.length === 0) {
      return { html: 'Vô nghiệm (∅)' };
    }

    // Special neat case: x ≠ r
    if (strict && merged.length === 2 && merged[0].lo === -Infinity && merged[1].hi === Infinity && Math.abs(merged[0].hi - merged[1].lo) < 1e-8) {
      return { html: `x ≠ ${fmtVal(merged[0].hi)}` };
    }

    const parts = merged.map((s) => {
      if (s.lo === -Infinity) return `x ${s.hiInc ? '≤' : '<'} ${fmtVal(s.hi)}`;
      if (s.hi === Infinity) return `x ${s.loInc ? '≥' : '>'} ${fmtVal(s.lo)}`;
      return `${fmtVal(s.lo)} ${s.loInc ? '≤' : '<'} x ${s.hiInc ? '≤' : '<'} ${fmtVal(s.hi)}`;
    });
    for (const pt of isolatedPoints) {
      parts.push(`x = ${fmtVal(pt)}`);
    }
    return { html: parts.join(' &nbsp;hoặc&nbsp; ') };
  }

  // ---------- 6. Matrix Solver (2x2 & 3x3) ----------
  function matAdd(A, B, sign = 1) {
    return A.map((r, i) => r.map((v, j) => v + sign * B[i][j]));
  }
  function matMul(A, B) {
    const n = A.length;
    const out = Array.from({ length: n }, () => Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        let s = 0;
        for (let k = 0; k < n; k++) s += A[i][k] * B[k][j];
        out[i][j] = M.cleanZero(s);
      }
    }
    return out;
  }
  function matTranspose(A) {
    const n = A.length;
    return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (__, j) => A[j][i]));
  }
  function matDet(A) {
    if (A.length === 2) return M.cleanZero(A[0][0] * A[1][1] - A[0][1] * A[1][0]);
    const [[a, b, c], [d, e, f], [g, h, i]] = A;
    return M.cleanZero(a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g));
  }
  function matInv(A) {
    const det = matDet(A);
    if (Math.abs(det) < 1e-12) throw new Error('Ma trận không khả nghịch (det = 0)');
    if (A.length === 2) {
      return [
        [A[1][1] / det, -A[0][1] / det],
        [-A[1][0] / det, A[0][0] / det]
      ];
    }
    const [[a, b, c], [d, e, f], [g, h, i]] = A;
    const cof = [
      [(e * i - f * h), -(d * i - f * g), (d * h - e * g)],
      [-(b * i - c * h), (a * i - c * g), -(a * h - b * g)],
      [(b * f - c * e), -(a * f - c * d), (a * e - b * d)]
    ];
    return matTranspose(cof).map((r) => r.map((v) => M.cleanZero(v / det)));
  }

  // ---------- 7. Vector Solver (2D & 3D Oxyz) ----------
  function vecOps(a, b, angleUnit = 'DEG') {
    const dim = a.length;
    const sum = a.map((v, i) => v + b[i]);
    const diff = a.map((v, i) => v - b[i]);
    const dot = a.reduce((s, v, i) => s + v * b[i], 0);
    const lenA = Math.hypot(...a);
    const lenB = Math.hypot(...b);
    let angle = null;
    if (lenA > 1e-12 && lenB > 1e-12) {
      const cosT = Math.max(-1, Math.min(1, dot / (lenA * lenB)));
      angle = M.fromRad(Math.acos(cosT), angleUnit);
    }
    let cross = null;
    if (dim === 3) {
      cross = [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
      ];
    }
    const isPerp = lenA > 1e-12 && lenB > 1e-12 && Math.abs(dot) < 1e-10;
    const isParallel = dim === 3
      ? (lenA > 1e-12 && lenB > 1e-12 && Math.hypot(...cross) < 1e-10)
      : (lenA > 1e-12 && lenB > 1e-12 && Math.abs(a[0] * b[1] - a[1] * b[0]) < 1e-10);
    return { sum, diff, dot, lenA, lenB, angle, cross, isPerp, isParallel };
  }

  // ---------- 8. 1-Variable Statistics ----------
  function computeStats(entries) {
    // entries: [{ x, f }]
    const expanded = [];
    let n = 0, sumX = 0, sumX2 = 0;
    for (const e of entries) {
      if (!Number.isFinite(e.x) || !Number.isFinite(e.f) || e.f <= 0) continue;
      const f = Math.round(e.f);
      n += f;
      sumX += e.x * f;
      sumX2 += e.x * e.x * f;
      for (let i = 0; i < Math.min(f, 5000); i++) expanded.push(e.x);
    }
    if (n === 0) throw new Error('Chưa có dữ liệu');
    expanded.sort((a, b) => a - b);
    const mean = sumX / n;
    const varPop = Math.max(0, sumX2 / n - mean * mean);
    const sdPop = Math.sqrt(varPop);
    const varSamp = n > 1 ? Math.max(0, (sumX2 - n * mean * mean) / (n - 1)) : 0;
    const sdSamp = Math.sqrt(varSamp);

    function medianOf(arr) {
      const m = arr.length;
      if (m === 0) return 0;
      const mid = Math.floor(m / 2);
      return m % 2 === 1 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
    }
    const med = medianOf(expanded);
    const mid = Math.floor(expanded.length / 2);
    const lower = expanded.slice(0, mid);
    const upper = expanded.length % 2 === 1 ? expanded.slice(mid + 1) : expanded.slice(mid);
    const q1 = lower.length ? medianOf(lower) : expanded[0];
    const q3 = upper.length ? medianOf(upper) : expanded[expanded.length - 1];

    return {
      n, sumX, sumX2, mean, varPop, sdPop, varSamp, sdSamp,
      min: expanded[0], q1, med, q3, max: expanded[expanded.length - 1]
    };
  }

  // ---------- 9. Base-N Conversion ----------
  function parseBaseN(str, base) {
    const clean = str.trim().toUpperCase().replace(/\s+/g, '');
    if (!clean) return 0;
    const v = parseInt(clean, base);
    if (Number.isNaN(v)) throw new Error('Giá trị không hợp lệ');
    return v | 0; // 32-bit signed int
  }
  function formatBaseN(num, base) {
    const n = num | 0;
    if (base === 10) return String(n);
    const u = n >>> 0;
    if (base === 16) return u.toString(16).toUpperCase();
    if (base === 8) return u.toString(8);
    if (base === 2) {
      const b = u.toString(2);
      // Group by 4 bits for readability
      return b.replace(/\B(?=(\d{4})+(?!\d))/g, ' ');
    }
    return String(n);
  }

  // ---------- 10. TVM (Financial Math: Simple, Compound, Periodic Payment) ----------
  function fmtMoney(x) {
    if (!Number.isFinite(x)) return 'Math ERROR';
    const rounded = Math.round(x * 100) / 100;
    const parts = rounded.toFixed(2).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (parts[1] === '00') return parts[0];
    return parts[0] + '.' + parts[1].replace(/0+$/, '');
  }

  function tvmSimple(P, rPercent, n) {
    if (P < 0 || n < 0) throw new Error('Vốn và số kỳ phải ≥ 0');
    const r = rPercent / 100;
    const interest = P * r * n;
    const total = P + interest;
    return { interest, total };
  }

  function tvmCompound(mode, v1, rPercent, n, m = 1, v2 = 0) {
    if (m <= 0) throw new Error('Số lần ghép lãi m phải > 0');
    const r = rPercent / 100;
    const rate = r / m;
    if (mode === 'fv') {
      if (v1 < 0 || n < 0) throw new Error('Vốn và số kỳ phải ≥ 0');
      const fv = v1 * Math.pow(1 + rate, n * m);
      const interest = fv - v1;
      const growth = v1 > 0 ? ((fv / v1) - 1) * 100 : 0;
      return { fv, interest, growth };
    }
    if (mode === 'pv') {
      if (v1 < 0 || n < 0) throw new Error('Giá trị FV và số kỳ phải ≥ 0');
      const factor = Math.pow(1 + rate, n * m);
      if (factor <= 0) throw new Error('Lãi suất không hợp lệ');
      const pv = v1 / factor;
      return { pv, interest: v1 - pv };
    }
    // mode === 'n': find n given PV (v1) and FV (v2)
    if (v1 <= 0 || v2 <= v1 || rate <= 0) {
      throw new Error('Cần FV > PV > 0 và lãi suất r > 0');
    }
    const periods = Math.log(v2 / v1) / (m * Math.log(1 + rate));
    return { n: periods, totalComp: periods * m };
  }

  function tvmPeriodic(mode, amount, rPercent, n) {
    if (amount <= 0 || n <= 0) throw new Error('Số tiền và số kỳ phải > 0');
    const r = rPercent / 100;
    if (mode === 'loan') {
      // Loan installment PMT to repay PV over n periods
      let pmt;
      if (Math.abs(r) < 1e-12) {
        pmt = amount / n;
      } else {
        const pow = Math.pow(1 + r, n);
        pmt = (amount * r * pow) / (pow - 1);
      }
      const totalPaid = pmt * n;
      const totalInterest = totalPaid - amount;
      return { pmt, totalPaid, totalInterest };
    }
    // Savings periodic deposit A each period for n periods
    let fvEnd;
    if (Math.abs(r) < 1e-12) {
      fvEnd = amount * n;
    } else {
      fvEnd = amount * ((Math.pow(1 + r, n) - 1) / r);
    }
    const fvBegin = fvEnd * (1 + r);
    const totalPrincipal = amount * n;
    return {
      fvEnd,
      fvBegin,
      totalPrincipal,
      interestBegin: fvBegin - totalPrincipal,
      interestEnd: fvEnd - totalPrincipal
    };
  }

  // ---------- 11. GEOM (2D Oxy & 3D Oxyz Geometry) ----------
  function vSub(a, b) { return a.map((v, i) => v - b[i]); }
  function vAdd(a, b) { return a.map((v, i) => v + b[i]); }
  function vScale(a, k) { return a.map((v) => v * k); }
  function vDot(a, b) { return a.reduce((s, v, i) => s + v * b[i], 0); }
  function vLen(a) { return Math.hypot(...a); }
  function vCross3(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }
  function fmtPt(p) { return `(${p.map((c) => fmtVal(M.cleanZero(c))).join(' ; ')})`; }

  function geomDistPoints(A, B) {
    const ab = vSub(B, A);
    const dist = vLen(ab);
    const mid = A.map((v, i) => (v + B[i]) / 2);
    return { dist, vec: ab, mid };
  }

  function geomDistPtLine2D(P, a, b, c) {
    const denom = Math.hypot(a, b);
    if (denom < 1e-12) throw new Error('Cần (a, b) ≠ (0, 0)');
    const val = a * P[0] + b * P[1] + c;
    const dist = Math.abs(val) / denom;
    const t = -val / (a * a + b * b);
    const proj = [P[0] + a * t, P[1] + b * t];
    return { dist, proj };
  }

  function geomDistPtPlane3D(P, A, B, C, D) {
    const denom = Math.hypot(A, B, C);
    if (denom < 1e-12) throw new Error('VTPT (A, B, C) ≠ (0, 0, 0)');
    const val = A * P[0] + B * P[1] + C * P[2] + D;
    const dist = Math.abs(val) / denom;
    const t = -val / (A * A + B * B + C * C);
    const proj = [P[0] + A * t, P[1] + B * t, P[2] + C * t];
    return { dist, proj };
  }

  function geomDistPtLine3D(P, P0, u) {
    const uLen = vLen(u);
    if (uLen < 1e-12) throw new Error('VTCP u ≠ (0, 0, 0)');
    const p0p = vSub(P, P0);
    const cr = vCross3(p0p, u);
    const dist = vLen(cr) / uLen;
    const t = vDot(p0p, u) / (uLen * uLen);
    const proj = vAdd(P0, vScale(u, t));
    return { dist, proj };
  }

  function geomAngleVectorsAcute(u, v, angleUnit = 'DEG') {
    const lu = vLen(u), lv = vLen(v);
    if (lu < 1e-12 || lv < 1e-12) throw new Error('Vectơ chỉ phương/pháp tuyến phải khác 0');
    const cosVal = Math.min(1, Math.abs(vDot(u, v)) / (lu * lv));
    const angle = M.fromRad(Math.acos(cosVal), angleUnit);
    return {
      trigVal: cosVal,
      angle,
      isPerp: cosVal < 1e-10,
      isParallel: Math.abs(cosVal - 1) < 1e-10
    };
  }

  function geomAngleLinePlane(u, n, angleUnit = 'DEG') {
    const lu = vLen(u), ln = vLen(n);
    if (lu < 1e-12 || ln < 1e-12) throw new Error('VTCP và VTPT phải khác 0');
    const sinVal = Math.min(1, Math.abs(vDot(u, n)) / (lu * ln));
    const angle = M.fromRad(Math.asin(sinVal), angleUnit);
    return {
      trigVal: sinVal,
      angle,
      isPerp: Math.abs(sinVal - 1) < 1e-10,
      isParallel: sinVal < 1e-10
    };
  }

  function geomPlane3Points(A, B, C) {
    const ab = vSub(B, A);
    const ac = vSub(C, A);
    const n = vCross3(ab, ac);
    if (vLen(n) < 1e-12) throw new Error('3 điểm thẳng hàng (không xác định duy nhất mặt phẳng)');
    let [nx, ny, nz] = n;
    let D = -(nx * A[0] + ny * A[1] + nz * A[2]);
    // Normalize integer coefficients if close to integers
    const arr = [nx, ny, nz, D];
    if (arr.every((v) => Math.abs(v - Math.round(v)) < 1e-8)) {
      const ints = arr.map((v) => Math.round(v));
      let g = ints.reduce((acc, v) => M.gcdInt(acc, v), 0);
      if (g > 1) {
        nx = ints[0] / g; ny = ints[1] / g; nz = ints[2] / g; D = ints[3] / g;
      }
    }
    // Make leading non-zero coefficient positive
    const lead = [nx, ny, nz].find((v) => Math.abs(v) > 1e-10) || 1;
    if (lead < 0) { nx = -nx; ny = -ny; nz = -nz; D = -D; }

    function termStr(coef, name, first) {
      if (Math.abs(coef) < 1e-10) return '';
      const sign = coef < 0 ? (first ? '−' : ' − ') : (first ? '' : ' + ');
      const ac = Math.abs(coef);
      const num = name && Math.abs(ac - 1) < 1e-10 ? '' : fmtPlain(ac);
      return `${sign}${num}${name}`;
    }
    let eq = '';
    const terms = [[nx, 'x'], [ny, 'y'], [nz, 'z'], [D, '']];
    for (const [c, lbl] of terms) {
      const t = termStr(c, lbl, eq === '');
      if (t) eq += t;
    }
    return { n: [nx, ny, nz], D, eqText: `${eq || '0'} = 0` };
  }

  function geomRelLines2D(a1, b1, c1, a2, b2, c2, angleUnit = 'DEG') {
    if (Math.hypot(a1, b1) < 1e-12 || Math.hypot(a2, b2) < 1e-12) {
      throw new Error('Hệ số (a, b) của đường thẳng phải khác (0, 0)');
    }
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1e-12) {
      // Parallel or Coincident: check a1*c2 - a2*c1 and b1*c2 - b2*c1
      const cDet1 = a1 * c2 - a2 * c1;
      const cDet2 = b1 * c2 - b2 * c1;
      if (Math.abs(cDet1) < 1e-10 && Math.abs(cDet2) < 1e-10) {
        return { relation: 'Trùng nhau (Δ₁ ≡ Δ₂)', dist: 0 };
      }
      // Pick a point on Δ1 to compute distance to Δ2
      const pt = Math.abs(a1) >= Math.abs(b1) ? [-c1 / a1, 0] : [0, -c1 / b1];
      const d = geomDistPtLine2D(pt, a2, b2, c2).dist;
      return { relation: 'Song song (Δ₁ ∥ Δ₂)', dist: d };
    }
    const x = (b1 * c2 - b2 * c1) / det;
    const y = (c1 * a2 - c2 * a1) / det;
    const ang = geomAngleVectorsAcute([a1, b1], [a2, b2], angleUnit);
    return {
      relation: ang.isPerp ? 'Cắt nhau & Vuông góc (Δ₁ ⊥ Δ₂)' : 'Cắt nhau',
      point: [M.cleanZero(x), M.cleanZero(y)],
      angle: ang.angle
    };
  }

  function geomRelLinePlane3D(P0, u, A, B, C, D, angleUnit = 'DEG') {
    if (vLen(u) < 1e-12) throw new Error('VTCP u ≠ (0, 0, 0)');
    if (Math.hypot(A, B, C) < 1e-12) throw new Error('VTPT (A, B, C) ≠ (0, 0, 0)');
    const denom = A * u[0] + B * u[1] + C * u[2];
    const f0 = A * P0[0] + B * P0[1] + C * P0[2] + D;
    if (Math.abs(denom) < 1e-12) {
      if (Math.abs(f0) < 1e-10) {
        return { relation: 'Đường thẳng nằm trong (P) (d ⊂ (P))', dist: 0 };
      }
      const dist = Math.abs(f0) / Math.hypot(A, B, C);
      return { relation: 'Song song (d ∥ (P))', dist };
    }
    const t = -f0 / denom;
    const I = vAdd(P0, vScale(u, t));
    const ang = geomAngleLinePlane(u, [A, B, C], angleUnit);
    return {
      relation: ang.isPerp ? 'Cắt nhau & Vuông góc (d ⊥ (P))' : 'Cắt nhau tại 1 điểm',
      t: M.cleanZero(t),
      point: I.map(M.cleanZero),
      angle: ang.angle
    };
  }

  function geomRelLines3D(P1, u1, P2, u2, angleUnit = 'DEG') {
    if (vLen(u1) < 1e-12 || vLen(u2) < 1e-12) throw new Error('VTCP u₁, u₂ phải khác 0');
    const w = vCross3(u1, u2);
    const wLen = vLen(w);
    const p12 = vSub(P2, P1);
    if (wLen < 1e-10) {
      // Parallel or Coincident
      const cr = vCross3(p12, u1);
      const dist = vLen(cr) / vLen(u1);
      if (dist < 1e-9) return { relation: 'Trùng nhau (d₁ ≡ d₂)', dist: 0 };
      return { relation: 'Song song (d₁ ∥ d₂)', dist };
    }
    const mixed = vDot(p12, w);
    const dist = Math.abs(mixed) / wLen;
    const ang = geomAngleVectorsAcute(u1, u2, angleUnit);
    if (dist > 1e-8) {
      return {
        relation: ang.isPerp ? 'Chéo nhau & Vuông góc' : 'Chéo nhau',
        dist,
        angle: ang.angle
      };
    }
    // Intersecting: solve P1 + t*u1 = P2 + s*u2 using cross product: t = ([P1P2, u2] · w) / |w|²
    const t = vDot(vCross3(p12, u2), w) / (wLen * wLen);
    const I = vAdd(P1, vScale(u1, t)).map(M.cleanZero);
    return {
      relation: ang.isPerp ? 'Cắt nhau & Vuông góc (d₁ ⊥ d₂)' : 'Cắt nhau',
      point: I,
      angle: ang.angle
    };
  }

  function geomRelPlanes3D(A1, B1, C1, D1, A2, B2, C2, D2, angleUnit = 'DEG') {
    const n1 = [A1, B1, C1], n2 = [A2, B2, C2];
    if (vLen(n1) < 1e-12 || vLen(n2) < 1e-12) throw new Error('VTPT của 2 mặt phẳng phải khác 0');
    const cr = vCross3(n1, n2);
    if (vLen(cr) < 1e-10) {
      // Find a point on (P1)
      let pt;
      if (Math.abs(A1) >= Math.abs(B1) && Math.abs(A1) >= Math.abs(C1)) pt = [-D1 / A1, 0, 0];
      else if (Math.abs(B1) >= Math.abs(C1)) pt = [0, -D1 / B1, 0];
      else pt = [0, 0, -D1 / C1];
      const dist = geomDistPtPlane3D(pt, A2, B2, C2, D2).dist;
      if (dist < 1e-9) return { relation: 'Trùng nhau ((P) ≡ (Q))', dist: 0 };
      return { relation: 'Song song ((P) ∥ (Q))', dist };
    }
    const ang = geomAngleVectorsAcute(n1, n2, angleUnit);
    return {
      relation: ang.isPerp ? 'Cắt nhau & Vuông góc ((P) ⊥ (Q))' : 'Cắt nhau theo 1 giao tuyến',
      angle: ang.angle,
      dirVec: cr.map(M.cleanZero)
    };
  }

  global.MyCalcSolvers = {
    solveLinear2,
    solveLinear3,
    solveQuadratic,
    solveCubic,
    solveInequality,
    matAdd, matMul, matTranspose, matDet, matInv,
    vecOps,
    computeStats,
    parseBaseN, formatBaseN,
    fmtMoney, tvmSimple, tvmCompound, tvmPeriodic,
    fmtPt, geomDistPoints, geomDistPtLine2D, geomDistPtPlane3D, geomDistPtLine3D,
    geomAngleVectorsAcute, geomAngleLinePlane, geomPlane3Points,
    geomRelLines2D, geomRelLinePlane3D, geomRelLines3D, geomRelPlanes3D,
    fmtVal, fmtPlain
  };
})(window);
