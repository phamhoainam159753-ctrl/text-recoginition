# SmartOCR XLA

Ứng dụng web song ngữ (Việt / Anh) kết hợp **Tiền xử lý Ảnh số (XLA — tự cài đặt bằng TypeScript trên `ImageData`)**, **Nhận diện Văn bản Offline (Tesseract.js WASM, tiếng Việt + Anh)** và **Nhận diện Văn bản AI Online (Gemini Vision API)**.

## Tính năng chính

- **Đầu vào đa dạng:** Kéo thả, chọn file (`PNG`, `JPG`, `WebP` ≤ 10MB), dán từ clipboard (`Ctrl+V` / `Cmd+V`), chụp từ camera, cắt (crop) và xoay 90°.
- **XLA Engine tự cài đặt (Chương 1–7):**
  - **5 Preset nhanh:** Ảnh gốc, Tài liệu rõ nét, Khử bóng đổ, Thiếu sáng / Mờ, Trắng đen (Scan).
  - **Phòng thí nghiệm XLA (XLA Lab):** Cân bằng trắng Gray World & Luminance (Ch.5), Gamma LUT & CLAHE (Ch.2), Gaussian / Median / Unsharp Masking (Ch.3), Khử chiếu sáng không đều & Opening/Closing (Ch.6), Phân ngưỡng Otsu / Adaptive (Integral Image), Auto Deskew & Phát hiện dòng chữ (Ch.7 & Ch.6.12).
  - **Quan sát trực quan:** Thanh trượt So sánh Trước/Sau, biểu đồ Histogram mức xám SVG thời gian thực, lớp phủ khung dòng chữ.
- **Nhận diện chữ 2 chế độ (Offline + Online):**
  - **Offline (Tesseract.js WASM):** Đóng gói sẵn bộ ngôn ngữ tiếng Việt + Anh trong `public/tesseract/`, chạy trực tiếp trên trình duyệt không cần Internet và không cần API key.
  - **Online (Gemini Vision API `/api/ocr`):** Hỗ trợ 3 chế độ (`auto`, `plain`, `structured` giữ bảng Markdown), bảo mật `GEMINI_API_KEY` phía server và tự chuyển về Offline nếu mất mạng.
- **Đầu ra & Lịch sử:** Chỉnh sửa trực tiếp, sao chép, tải `.txt` / `.md`, lưu và tìm kiếm lịch sử trên trình duyệt qua IndexedDB.

## Cài đặt & Chạy dự án

1. Cài đặt dependencies:
   ```bash
   npm install
   ```
2. *(Tùy chọn — chỉ cần nếu muốn dùng thêm chế độ AI Online)* Tạo tệp `.env.local` từ `.env.example` và điền API key của bạn:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
   *(Nếu chỉ dùng chế độ **Offline (Tesseract)** thì có thể bỏ qua bước này.)*
3. Chạy môi trường phát triển:
   ```bash
   npm run dev
   ```
4. Chạy bộ kiểm thử và kiểm tra TypeScript:
   ```bash
   npm test
   npx tsc --noEmit
   npm run build
   ```

## Mở nhanh 1 chạm (Tự động cài đặt & chạy trên Windows)

- **Cách dùng đơn giản nhất (cho người mới):** Giải nén thư mục dự án rồi nhấp đúp vào tệp **`Mo-SmartOCR.vbs`** (hoặc biểu tượng `SmartOCR XLA` ngoài Desktop).
  - Lần đầu mở, script tự kiểm tra Node.js, tự cài thư viện (`npm install`), tự đóng gói (`npm run build`), bật server ngầm và mở cửa sổ ứng dụng (App Mode).
  - Từ lần thứ 2 trở đi, app mở lên tức thì và dùng **Offline (Tesseract / VietOCR / TrOCR)** hoàn toàn không cần mạng.
- **Tạo lại shortcut Desktop (nếu cần):**
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts/create-shortcut.ps1
  ```
- **Tắt server chạy ngầm:** Chạy `scripts/Stop-SmartOCR.bat`.

## Deploy lên Vercel & Cài PWA trên Điện thoại

1. **Deploy lên Vercel:**
   - Truy cập [vercel.com/new](https://vercel.com/new), đăng nhập bằng GitHub và import repo `phamhoainam159753-ctrl/text-recoginition`.
   - Trong mục **Environment Variables**, thêm:
     - `GEMINI_API_KEY`: API key Gemini của bạn.
     - `GEMINI_MODEL`: `gemini-2.5-flash` (tùy chọn).
     - `APP_ACCESS_PIN`: Mã PIN bảo vệ (tùy chọn, ví dụ `123456`; để trống nếu muốn mở tự do).
   - Bấm **Deploy** để nhận đường dẫn HTTPS cố định.
2. **Cài đặt như app (PWA):**
   - **Android (Chrome):** Mở link Vercel → bấm menu `⋮` → **Thêm vào Màn hình chính / Cài đặt ứng dụng**.
   - **iPhone / iPad (Safari):** Mở link Vercel → bấm nút **Chia sẻ (Share)** → **Thêm vào MH chính (Add to Home Screen)**.
   - **Laptop (Edge / Chrome):** Bấm biểu tượng **Cài đặt ứng dụng** trên thanh địa chỉ.

## Tài liệu tham khảo

- [Báo cáo Ý tưởng & Định hướng](docs/BAO_CAO_Y_TUONG_VA_DINH_HUONG.md)
- [Tài liệu Thiết kế (Spec)](docs/superpowers/specs/2026-12-16-image-ocr-app-design.md)
- [Kế hoạch Triển khai](docs/superpowers/plans/2026-12-16-smart-ocr-xla-app.md)
