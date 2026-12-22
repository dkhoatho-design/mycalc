# MYCALC 680X / 570S EDU — Máy tính khoa học học sinh

**MYCALC** là ứng dụng máy tính khoa học độc lập (không sử dụng tên hay tài sản bản quyền của hãng khác), được thiết kế riêng cho học sinh THCS & THPT sử dụng thuận lợi trên cả **PC (Windows/macOS)** và **điện thoại (Android/iOS)**.

## Tính năng nổi bật
- **Hiển thị công thức tự nhiên (Natural Display):** Phân số, căn bậc hai/bậc n, lũy thừa, `logₐ(b)`, tích phân `∫`, đạo hàm `d/dx`, tổng `Σ`, giá trị tuyệt đối `|x|`.
- **Kết quả chính xác & chuyển đổi linh hoạt:** Rút gọn phân số (`7/2`), căn thức (`3√2`, `√3/2`), bội số của `π`, chuyển `S⇔D`, hỗn số `a b/c`, độ-phút-giây `°′″`, phân tích thừa số nguyên tố `FACT`, chia lấy thương và dư `÷R`, `GCD`/`LCM`, `CALC` và `SOLVE`.
- **10 chế độ toán học:** Tính thường, Số phức (`a+bi` & `r∠θ`), Hệ cơ số (`DEC/HEX/BIN/OCT`), Ma trận (`2×2`, `3×3`), Vectơ (`2D` & `3D Oxyz`), Thống kê 1 biến, Bảng giá trị `f(x)` (`TABLE`), Phương trình & Hệ phương trình (bậc 2, bậc 3 có cực trị; hệ 2 ẩn, 3 ẩn), Bất phương trình bậc 2 & bậc 3, Sổ tay Công thức Toán–Lý–Hóa.
- **Tiện ích học tập & lớp học:** Keylog trực quan, chụp màn hình LCD vào clipboard/PNG, Hướng dẫn bấm máy theo dạng bài kèm nút **Thử bấm mẫu**, 2 kiểu máy (`MYCALC 680X EDU` & `MYCALC 570S EDU`), 5 màu vỏ, phím tắt PC đầy đủ, chạy **offline (PWA)**.

---

## 1. Chạy ngay trên Windows PC (không cần cài Node.js)
- **Mở dạng cửa sổ ứng dụng Desktop:** Nháy đúp file `scripts/Launch-MYCALC-PC.bat`
- **Hoặc mở trực tiếp:** Nháy đúp `www/index.html`
- **Chạy server cục bộ (để test PWA):** Chuột phải `scripts/Start-Local-Server.ps1` → *Run with PowerShell*, sau đó mở `http://127.0.0.1:8765/`.

## 2. Phát hành Web App / PWA cho học sinh (PC + Android + iPhone)
Thư mục `www/` đã hoàn chỉnh 100% (HTML/CSS/JS thuần, không cần bước build). Bạn chỉ cần tải thư mục `www/` lên:
- **Cloudflare Pages** (miễn phí, giống các trang `.pages.dev`)
- hoặc **Netlify Drop** / **GitHub Pages**

Học sinh chỉ cần mở đường link một lần là có thể bấm **Thêm vào màn hình chính / Cài đặt ứng dụng** và dùng **ngoại tuyến hoàn toàn**.

## 3. Đóng gói file cài đặt Windows (`.exe`)
Yêu cầu máy đã cài [Node.js LTS](https://nodejs.org/). Mở PowerShell tại thư mục dự án và chạy:
```powershell
npm install
npm run start:pc     # Chạy thử cửa sổ Electron
npm run build:exe    # Xuất file cài đặt .exe và bản Portable vào thư mục dist-pc/
```

## 4. Đóng gói file cài đặt Android (`.apk`)
Yêu cầu máy đã cài **Node.js LTS** và **Android Studio**. Mở PowerShell tại thư mục dự án và chạy:
```powershell
npm install
npm run android:init # Tạo project Android từ thư mục www/ (chỉ chạy lần đầu)
npm run android:sync # Đồng bộ lại sau mỗi lần sửa code trong www/
npm run android:open # Mở bằng Android Studio → Build → Build APK(s)
```
