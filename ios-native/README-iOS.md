# Hướng dẫn chạy & đóng gói MYCALC trên iOS (iPhone / iPad)

Do quy định của Apple, để biên dịch file cài đặt gốc `.ipa` bắt buộc phải dùng **macOS + Xcode** (không thể biên dịch `.ipa` trực tiếp trên Windows). Vì vậy MYCALC hỗ trợ **2 cách dùng chuẩn cho iOS**:

---

## Cách 1: Cài đặt WebApp PWA toàn màn hình trên iPhone/iPad (Khuyên dùng — Không cần Mac, miễn phí 100%)
MYCALC đã được tối ưu riêng cho **iOS Safari** (`apple-touch-icon` 180×180, `viewport-fit=cover`, vùng an toàn tai thỏ/Dynamic Island, chặn tự nhận diện số điện thoại, khóa nảy trang và chạy **offline 100%**):

1. Tải file **`dist/MYCALC-WebApp.zip`** lên **Cloudflare Pages** (https://pages.cloudflare.com — miễn phí) hoặc **Netlify Drop** (https://app.netlify.com/drop — chỉ cần kéo thả file `.zip` là có link HTTPS ngay trong 15 giây!).
2. Trên iPhone / iPad, mở đường link vừa tạo bằng trình duyệt **Safari**.
3. Chạm biểu tượng **Chia sẻ (`↑`)** → chọn **Thêm vào MH chính (Add to Home Screen)** → nhấn **Thêm**.
4. Mở biểu tượng **MYCALC** ngoài màn hình chính: ứng dụng chạy **toàn màn hình không có thanh địa chỉ**, hoạt động **ngoại tuyến hoàn toàn** giống app gốc!

---

## Cách 2: Biên dịch ứng dụng iOS Native (`.ipa`) trên macOS + Xcode
### Cách 2A — Mở nhanh bằng Xcode + SwiftUI (`ios-native/`)
1. Trên máy Mac, mở **Xcode** → *Create New Project → iOS App (SwiftUI)* với Bundle Identifier `edu.mycalc.app`.
2. Thay file app mặc định bằng [MyCalcApp.swift](./MyCalcApp.swift) và cấu hình [Info.plist](./Info.plist).
3. Kéo thư mục `www/` vào Xcode (chọn **Create folder references** màu xanh dương) và đặt `www/icons/icon-512.png` làm AppIcon.
4. Chọn iPhone thật hoặc Simulator rồi nhấn **Run (⌘R)** hoặc **Product → Archive** để xuất `.ipa`.

### Cách 2B — Dùng Capacitor iOS
Trên máy Mac (đã cài Node.js + Xcode + CocoaPods), mở Terminal tại thư mục `mycalc/`:
```bash
npm install
npm run ios:init
npm run ios:sync
npm run ios:open
```
