/**
 * MYCALC Student Step-by-Step Calculator Guides
 * Interactive learning recipes tailored for Vietnamese THCS & THPT students.
 */
(function (global) {
  'use strict';

  global.MyCalcGuides = [
    {
      id: 'frac-sqrt',
      level: 'THCS',
      title: 'Tính phân số, căn thức & đổi S⇔D',
      desc: 'Tính chính xác biểu thức √9 + 1/2 dưới dạng phân số tối giản rồi đổi sang số thập phân.',
      keys: ['√■', '9', '▶', '+', '■/□', '1', '▼', '2', '='],
      tip: 'Sau khi có kết quả 7/2, nhấn phím S⇔D để chuyển sang 3.5 và nhấn SHIFT + S⇔D để đổi sang hỗn số 3 1/2.',
      demo: 'sqrt9_half'
    },
    {
      id: 'prime-fact',
      level: 'THCS',
      title: 'Phân tích số ra thừa số nguyên tố (FACT)',
      desc: 'Phân tích số 360 thành tích các thừa số nguyên tố (2³×3²×5).',
      keys: ['3', '6', '0', '=', 'SHIFT', '°′″ (FACT)'],
      tip: 'Rất hữu ích khi rút gọn phân số, tìm ƯCLN và BCNN lớp 6–9.',
      demo: 'fact360'
    },
    {
      id: 'gcd-lcm',
      level: 'THCS',
      title: 'Tìm ƯCLN (GCD), BCNN (LCM) & Chia có dư (÷R)',
      desc: 'Tính ƯCLN của 48 và 180 trực tiếp trên màn hình.',
      keys: ['ALPHA', '× (GCD)', '4', '8', 'SHIFT', ') (,)', '1', '8', '0', ')', '='],
      tip: 'Để chia lấy thương và dư, dùng ALPHA + ■/□ (÷R), ví dụ: 17 ÷R 5 → Q=3, R=2.',
      demo: 'gcd_demo'
    },
    {
      id: 'quad-eqn',
      level: 'THCS & THPT',
      title: 'Giải phương trình bậc 2 & Tìm cực trị Parabol',
      desc: 'Giải nhanh x² − 5x + 6 = 0 kèm tọa độ đỉnh (giá trị lớn nhất/nhỏ nhất).',
      keys: ['MENU', '8 (PT/Hệ PT)', 'PT bậc 2', 'Nhập a=1, b=-5, c=6', 'Giải'],
      tip: 'MYCALC tự động hiển thị cả nghiệm thực, nghiệm phức và điểm cực trị (Min/Max) của hàm bậc 2.',
      demo: 'open_eqn'
    },
    {
      id: 'table-fx',
      level: 'THPT',
      title: 'Lập bảng giá trị hàm số f(x) (TABLE)',
      desc: 'Khảo sát nhanh GTLN/GTNN hoặc tìm nghiệm gần đúng của f(x) = x² − 4x + 3 trên [0; 4].',
      keys: ['MENU', '7 (Bảng giá trị)', 'Nhập x² − 4x + 3', 'Start=0, End=4, Step=0.5'],
      tip: 'Học sinh THPT thường dùng chế độ TABLE để kiểm tra cực trị, đồng biến/nghịch biến và trắc nghiệm hàm số.',
      demo: 'open_table'
    },
    {
      id: 'integral-deriv',
      level: 'THPT',
      title: 'Tính Tích phân xác định & Đạo hàm tại điểm',
      desc: 'Tính ∫₀¹ x² dx = 1/3 bằng phím tích phân trực quan.',
      keys: ['∫', 'x', 'x²', '▶', '0', '▲', '1', '='],
      tip: 'Nhấn SHIFT + ∫ để bấm đạo hàm d/dx tại một điểm x₀ bất kỳ.',
      demo: 'integ_demo'
    },
    {
      id: 'solve-x',
      level: 'THPT',
      title: 'Tìm nghiệm x bằng lệnh SOLVE',
      desc: 'Giải nhanh phương trình 2x + 5 = 17 mà không cần biến đổi tay.',
      keys: ['2', 'x', '+', '5', 'ALPHA', 'CALC (=)', '1', '7', 'SHIFT', 'CALC (SOLVE)'],
      tip: 'Dùng phím ALPHA + CALC để gõ dấu "=" trong phương trình, sau đó bấm SHIFT + CALC để máy tự tìm x.',
      demo: 'solve_demo'
    }
  ];
})(window);
