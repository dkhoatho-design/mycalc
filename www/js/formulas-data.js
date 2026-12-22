/**
 * MYCALC Formula Handbook Data (Toán - Lý - Hóa THCS & THPT)
 */
(function (global) {
  'use strict';

  global.MyCalcFormulas = [
    // --- TOÁN HỌC ---
    { subject: 'toan', level: 'THCS', title: '7 Hằng đẳng thức đáng nhớ', formula: '(a ± b)² = a² ± 2ab + b²\na² − b² = (a − b)(a + b)\n(a ± b)³ = a³ ± 3a²b + 3ab² ± b³\na³ ± b³ = (a ± b)(a² ∓ ab + b²)' },
    { subject: 'toan', level: 'THCS', title: 'Phương trình bậc 2 & Hệ thức Vi-ét', formula: 'ax² + bx + c = 0 (a ≠ 0),  Δ = b² − 4ac\nx₁ + x₂ = −b/a  ;  x₁·x₂ = c/a' },
    { subject: 'toan', level: 'THCS', title: 'Hệ thức lượng trong tam giác vuông', formula: 'a² = b² + c²  (Py-ta-go)\nb² = a·b′ ;  h² = b′·c′ ;  a·h = b·c\n1/h² = 1/b² + 1/c²' },
    { subject: 'toan', level: 'THPT', title: 'Công thức Lượng giác cơ bản', formula: 'sin²x + cos²x = 1  ;  1 + tan²x = 1/cos²x\nsin(a ± b) = sin a cos b ± cos a sin b\ncos(a ± b) = cos a cos b ∓ sin a sin b\nsin 2x = 2 sin x cos x ; cos 2x = 2cos²x − 1' },
    { subject: 'toan', level: 'THPT', title: 'Công thức Mũ & Logarit', formula: 'a^m · a^n = a^(m+n)  ;  (a^m)^n = a^(m·n)\nlog_a(xy) = log_a x + log_a y\nlog_a(x/y) = log_a x − log_a y\nlog_a(b) = ln(b) / ln(a)  (Đổi cơ số)' },
    { subject: 'toan', level: 'THPT', title: 'Đạo hàm thường gặp', formula: '(x^n)′ = n·x^(n−1)  ;  (√x)′ = 1 / (2√x)\n(sin x)′ = cos x  ;  (cos x)′ = −sin x\n(e^x)′ = e^x  ;  (ln x)′ = 1/x\n(u·v)′ = u′v + uv′ ; (u/v)′ = (u′v − uv′)/v²' },
    { subject: 'toan', level: 'THPT', title: 'Nguyên hàm cơ bản', formula: '∫ x^n dx = x^(n+1)/(n+1) + C  (n ≠ −1)\n∫ (1/x) dx = ln|x| + C\n∫ e^x dx = e^x + C\n∫ sin x dx = −cos x + C ; ∫ cos x dx = sin x + C' },
    { subject: 'toan', level: 'THPT', title: 'Hình học không gian Oxyz', formula: 'AB = √((xB−xA)² + (yB−yA)² + (zB−zA)²)\na⃗ · b⃗ = x₁x₂ + y₁y₂ + z₁z₂\nKhoảng cách M đến (P): d = |Ax₀+By₀+Cz₀+D| / √(A²+B²+C²)' },
    { subject: 'toan', level: 'THPT', title: 'Cấp số cộng & Cấp số nhân', formula: 'CSC: u_n = u₁ + (n−1)d ; S_n = n(u₁+u_n)/2\nCSN: u_n = u₁·q^(n−1) ; S_n = u₁(1−q^n)/(1−q)' },
    { subject: 'toan', level: 'THPT', title: 'Tổ hợp – Chỉnh hợp – Xác suất', formula: 'P_n = n!  ;  A_n^k = n! / (n−k)!\nC_n^k = n! / (k!(n−k)!)\nP(A) = n(A) / n(Ω)' },

    // --- VẬT LÝ ---
    { subject: 'ly', level: 'THCS', title: 'Định luật Ôm & Công suất điện', formula: 'I = U / R  ;  P = U·I = I²R = U²/R\nA = P·t = U·I·t  ;  Q = I²·R·t (Jun–Len-xơ)' },
    { subject: 'ly', level: 'THCS', title: 'Cơ học: Vận tốc, Công, Nhiệt lượng', formula: 'v = s / t  ;  P = m·g  ;  d = P/V = 10D\nA = F·s  ;  P_cs = A / t\nQ = m·c·Δt' },
    { subject: 'ly', level: 'THPT', title: 'Chuyển động biến đổi đều & Niu-tơn', formula: 'v = v₀ + a·t  ;  s = v₀t + ½at²\nv² − v₀² = 2a·s  ;  F⃗ = m·a⃗' },
    { subject: 'ly', level: 'THPT', title: 'Dao động điều hòa & Con lắc', formula: 'x = A cos(ωt + φ)  ;  v_max = ωA ; a_max = ω²A\nCon lắc lò xo: T = 2π√(m/k)\nCon lắc đơn: T = 2π√(l/g)' },
    { subject: 'ly', level: 'THPT', title: 'Sóng cơ & Sóng điện từ', formula: 'λ = v·T = v / f\nGiao thoa ánh sáng: i = λ·D / a\nNăng lượng phôtôn: ε = h·f = h·c / λ' },
    { subject: 'ly', level: 'THPT', title: 'Mạch điện xoay chiều RLC', formula: 'Z_L = ωL  ;  Z_C = 1/(ωC)\nZ = √(R² + (Z_L − Z_C)²)\ncos φ = R / Z  ;  P = U·I·cos φ' },

    // --- HÓA HỌC ---
    { subject: 'hoa', level: 'THCS', title: 'Công thức tính số mol (n)', formula: 'n = m / M  (chất rắn/lỏng)\nn = V / 24,79  (khí ở đkc 25°C, 1 bar)\nn = V / 22,4  (khí ở đktc 0°C, 1 atm)\nn = C_M · V_dd' },
    { subject: 'hoa', level: 'THCS', title: 'Nồng độ phần trăm & Nồng độ mol', formula: 'C% = (m_ct / m_dd) × 100%\nC_M = n / V_dd  (mol/L)\nD = m_dd / V_dd  ;  C_M = (10 · D · C%) / M' },
    { subject: 'hoa', level: 'THPT', title: 'Tỉ khối chất khí & Khối lượng mol TB', formula: 'd_(A/B) = M_A / M_B  ;  d_(A/kk) = M_A / 29\nM̄ = (n₁M₁ + n₂M₂) / (n₁ + n₂)' },
    { subject: 'hoa', level: 'THPT', title: 'Độ pH & Dung dịch điện li', formula: 'pH = −log[H⁺]  ;  pOH = −log[OH⁻]\npH + pOH = 14  (ở 25°C)\n[H⁺]·[OH⁻] = 10⁻¹⁴' },
    { subject: 'hoa', level: 'THCS', title: 'Nguyên tử khối phổ biến', formula: 'H=1, C=12, N=14, O=16, Na=23, Mg=24, Al=27\nS=32, Cl=35.5, K=39, Ca=40, Fe=56, Cu=64, Zn=65, Ag=108, Ba=137' }
  ];
})(window);
