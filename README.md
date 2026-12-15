# SmartOCR XLA

Ứng dụng web song ngữ (Việt / Anh) kết hợp **Tiền xử lý Ảnh số (XLA — tự cài đặt bằng TypeScript trên `ImageData`)** và **Nhận diện Văn bản AI (Gemini Vision API)**.

## Tính năng chính

- **Đầu vào đa dạng:** Kéo thả, chọn file (`PNG`, `JPG`, `WebP` ≤ 10MB), dán từ clipboard (`Ctrl+V` / `Cmd+V`), chụp từ camera, cắt (crop) và xoay 90°.
- **XLA Engine tự cài đặt (Chương 1–7):**
  - **5 Preset nhanh:** Ảnh gốc, Tài liệu rõ nét, Khử bóng đổ, Thiếu sáng / Mờ, Trắng đen (Scan).
  - **Phòng thí nghiệm XLA (XLA Lab):** Cân bằng trắng Gray World & Luminance (Ch.5), Gamma LUT & CLAHE (Ch.2), Gaussian / Median / Unsharp Masking (Ch.3), Khử chiếu sáng không đều & Opening/Closing (Ch.6), Phân ngưỡng Otsu / Adaptive (Integral Image), Auto Deskew & Phát hiện dòng chữ (Ch.7 & Ch.6.12).
  - **Quan sát trực quan:** Thanh trượt So sánh Trước/Sau, biểu đồ Histogram mức xám SVG thời gian thực, lớp phủ khung dòng chữ.
- **AI Vision OCR (`/api/ocr`):** Hỗ trợ 3 chế độ (`auto`, `plain`, `structured` giữ bảng Markdown), bảo mật `GEMINI_API_KEY` phía server.
- **Đầu ra & Lịch sử:** Chỉnh sửa trực tiếp, sao chép, tải `.txt` / `.md`, lưu và tìm kiếm lịch sử trên trình duyệt qua IndexedDB.

## Cài đặt & Chạy dự án

1. Cài đặt dependencies:
   ```bash
   npm install
   ```
2. Tạo tệp `.env.local` từ `.env.example` và điền API key của bạn:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-2.5-flash
   ```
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

## Tài liệu tham khảo

- [Báo cáo Ý tưởng & Định hướng](docs/BAO_CAO_Y_TUONG_VA_DINH_HUONG.md)
- [Tài liệu Thiết kế (Spec)](docs/superpowers/specs/2026-12-16-image-ocr-app-design.md)
- [Kế hoạch Triển khai](docs/superpowers/plans/2026-12-16-smart-ocr-xla-app.md)
