# Ý tưởng, Tư duy Định hướng & Ứng dụng Kiến thức Xử lý Ảnh Số (XLA)

Tài liệu này trình bày rõ **tư duy thiết kế, lý do chọn giải pháp và cách ánh xạ trực tiếp kiến thức môn Xử lý ảnh số (Chương 1 → Chương 7)** vào từng chức năng của ứng dụng **Nhận diện văn bản từ hình ảnh (SmartOCR XLA)**, phục vụ trực tiếp cho việc viết báo cáo và thuyết trình bảo vệ đồ án.

---

## 1. Đặt vấn đề & Ý tưởng cốt lõi (Problem & Core Idea)

### Vấn đề thực tế
Trong thực tế, ảnh chụp tài liệu, trang sách, hóa đơn, ghi chú viết tay hay biển báo bằng điện thoại thường gặp các lỗi thị giác nghiêm trọng:
- **Chiếu sáng không đều / đổ bóng** (một góc trang giấy tối hơn góc còn lại do bóng tay hoặc ánh đèn).
- **Thiếu sáng, tương phản thấp, chữ mờ** (ảnh chụp ngược sáng, chữ in nhạt).
- **Nhiễu hạt** (nhiễu muối tiêu, nhiễu cảm biến khi chụp thiếu sáng).
- **Lệch màu / ám vàng** do đèn phòng hoặc giấy cũ.
- **Ảnh bị xoay hoặc nghiêng góc nhỏ** do cầm máy không thẳng.

### Tư duy giải pháp: Kết hợp Xử lý ảnh số cổ điển (Classical DIP) + AI Vision OCR
Thay vì coi AI (Gemini Vision) là một "hộp đen" giải quyết mọi thứ một cách mù quáng, dự án áp dụng tư duy **Pipeline lai (Hybrid Pipeline)**:
1. **Tầng Tiền xử lý Ảnh số (Classical DIP — tự cài đặt từ gốc):** Làm sạch dữ liệu đầu vào bằng các thuật toán toán học minh bạch (cân bằng trắng, khử bóng đổ, tăng tương phản cục bộ, khử nhiễu, làm sắc nét, phân ngưỡng thích nghi, cân thẳng góc nghiêng).
2. **Tầng Nhận diện ngữ nghĩa (AI Vision OCR):** Đọc văn bản tiếng Việt có dấu, chữ viết tay, và bảo toàn cấu trúc bảng biểu / nhiều cột dựa trên ảnh đã được làm sạch.
3. **Tầng Trực quan hóa học thuật (XLA Lab):** Cho phép người dùng (và giảng viên khi đánh giá) nhìn thấy **trực tiếp ảnh trước/sau, biểu đồ Histogram thay đổi thế nào, và vùng dòng chữ được khoanh ra sao** ở từng bước.

> **Điểm nhấn cho báo cáo:** Toàn bộ thuật toán XLA được **tự cài đặt bằng TypeScript trên mảng pixel `ImageData`** (không gọi hàm có sẵn kiểu hộp đen của thư viện ngoài), giúp chứng minh hiểu sâu bản chất toán học của từng chương học và chạy tức thì ngay trên trình duyệt.

---

## 2. Sơ đồ Luồng Tư duy & Pipeline Xử lý

```mermaid
flowchart LR
    A["1. Đầu vào ảnh<br/>(Kéo thả / Ctrl+V / Camera)"] --> B["2. Chuẩn hóa hình học<br/>(Xoay 90° / Cắt vùng / Resize)"]
    B --> C["3. Tiền xử lý XLA<br/>(Ch.5 Màu → Ch.2 Điểm ảnh →<br/>Ch.3 Lọc → Ch.6 Hình thái →<br/>Ch.7 Phân đoạn & Deskew)"]
    C --> D["4. Quan sát trực quan<br/>(So sánh Trước/Sau,<br/>Histogram, Khung dòng chữ)"]
    C --> E["5. AI Vision OCR<br/>(API Route bảo mật →<br/>Gemini Vision)"]
    E --> F["6. Hậu xử lý & Xuất<br/>(Chỉnh sửa, Copy,<br/>Tải .txt/.md, Lưu IndexedDB)"]
```

---

## 3. Bảng Ánh xạ Kiến thức Giáo trình Xử lý Ảnh (XLA) vào Ứng dụng

Dưới đây là mối liên hệ trực tiếp giữa **7 chương trong giáo trình XLA** và các chức năng cụ thể trong phần mềm:

| Chương trong giáo trình | Kiến thức / Chương trình tham chiếu | Thuật toán tự cài đặt trong app | Vấn đề thực tế giải quyết cho OCR |
|---|---|---|---|
| **Chương 1:** Giới thiệu về Xử lý ảnh số | Ma trận điểm ảnh, lấy mẫu, lượng tử hóa, không gian ảnh xám/nhị phân, vùng liên thông 4/8-lân cận *(CT 1.2, 1.3, 1.5, 1.8)* | Chuyển đổi `ImageData` thành ma trận `Uint8Array` (1 kênh xám) & `Uint8ClampedArray` (RGBA), chuẩn hóa kích thước lấy mẫu an toàn, chuẩn hóa chống tràn số `clamp(0..255)` | Nền tảng biểu diễn dữ liệu ảnh cho toàn bộ pipeline; đảm bảo ảnh camera lớn không gây tràn bộ nhớ hay chậm xử lý |
| **Chương 2:** Xử lý điểm ảnh | Biến đổi Gamma, Cân bằng Histogram, **CLAHE**, Phân ngưỡng Otsu *(CT 2.11, 2.14, 2.16, 2.17)* | Bảng tra **LUT (Lookup Table)** cho biến đổi Độ sáng/Tương phản/Gamma ($s = c \cdot r^\gamma$); tính Histogram 256 mức xám; thuật toán **CLAHE** chia lưới ô cục bộ + giới hạn độ dốc `clipLimit` + nội suy song tuyến | Cứu ảnh chụp thiếu sáng, chữ in mờ; tăng độ tương phản cục bộ mà không làm cháy sáng vùng nền trắng; vẽ biểu đồ Histogram Trước/Sau |
| **Chương 3:** Xử lý miền không gian | Tích chập 2D, Lọc Gaussian, Lọc trung vị (Median), Làm sắc bằng Laplacian & **Unsharp Masking** *(CT 3.1, 3.4, 3.5, 3.8, 3.10)* | Cài đặt tích chập 2D tách biến (separable Gaussian kernel) tăng tốc, lọc **Median 3×3** (sắp xếp lân cận), và **Unsharp Masking**: $I_{sharp} = I + k \cdot (I - I_{blur})$ | Khử nhiễu hạt (nhiễu muối tiêu/cảm biến) bằng Median/Gaussian; làm rõ cạnh nét chữ bị nhòe do rung tay bằng Unsharp Masking |
| **Chương 4:** Xử lý miền tần số *(Định hướng phân tích & mở rộng)* | Biến đổi Fourier 2D (DFT/FFT), lọc thông thấp/cao *(Giáo trình Ch.4)* | Phân tích so sánh hiệu năng miền không gian vs. miền tần số trong báo cáo; định hướng mở rộng khử nhiễu tuần hoàn (vân sọc màn hình Moiré) bằng FFT 2D chạy trên Web Worker ở Phase 2 | Giải thích rõ cơ sở lựa chọn kỹ thuật: với ảnh tài liệu thông thường, lọc không gian tách biến nhanh hơn và ít gây hiệu ứng vòng (ringing) quanh nét chữ hơn lọc tần số lý tưởng |
| **Chương 5:** Xử lý ảnh màu | Chuyển đổi không gian màu, Cân bằng trắng (**Thế giới xám — Gray World**), tăng tương phản trên kênh độ sáng *(CT 5.3, 5.5, 5.7)* | Thuật toán **Gray World White Balance** cân bằng hệ số 3 kênh R/G/B theo trung bình toàn ảnh; chuyển ảnh xám theo độ sáng cảm nhận $Y = 0.299R + 0.587G + 0.114B$ | Khử ám vàng/xanh của đèn phòng hoặc giấy cũ trước khi tách chữ; giữ màu tự nhiên khi chỉ tăng tương phản trên kênh độ sáng |
| **Chương 6:** Xử lý hình thái học | Co/Giãn (Erosion/Dilation), Mở/Đóng (Opening/Closing), **Top-hat & Black-hat khử chiếu sáng không đều**, **Tìm từ & dòng chữ trên trang sách** *(CT 6.2, 6.4, 6.6, 6.12)* | Cài đặt phép Co (lọc min) / Giãn (lọc max) trên ảnh xám & nhị phân; Mở/Đóng làm sạch nhiễu đốm nhỏ & nối nét chữ đứt; ước lượng nền bằng phép Đóng/Mở kích thước lớn (**Black-hat / Background Normalization**); Giãn theo phương ngang để gom ký tự thành **khung dòng chữ** | **Khử bóng đổ & ánh sáng không đều** cực kỳ hiệu quả trên ảnh chụp sách/hóa đơn; làm sạch đốm nhiễu li ti trên nền trắng; khoanh vùng trực quan từng dòng chữ |
| **Chương 7:** Phân đoạn ảnh | **Otsu** tự tính phương sai giữa 2 lớp, Ngưỡng thích nghi (Adaptive Threshold), **Canny**, **Biến đổi Hough đường thẳng** *(CT 7.1, 7.2, 7.4, 7.5)* | Cài đặt **Otsu** tối ưu hóa phương sai liên lớp $\sigma_B^2(t)$; **Adaptive Threshold** dùng ảnh tích phân (*Integral Image*) chạy $O(1)$ mỗi pixel; **Canny** phát hiện cạnh; ước lượng góc nghiêng văn bản (**Deskew**) và tách vùng liên thông (*Connected Components*) | Tách chữ đen khỏi nền giấy ngay cả khi ánh sáng loang lổ; tự động xoay thẳng trang tài liệu bị chụp nghiêng; cung cấp khung bao (Bounding Box) cho từng dòng chữ |

---

## 4. Tư duy Định hướng Thiết kế từng Chức năng (Feature Design Rationale)

### 4.1. Nhóm chức năng Đầu vào (Input & Geometry)
- **Tư duy:** Người dùng OCR thường gặp 3 tình huống: có sẵn ảnh trên máy (kéo thả/chọn file), vừa chụp màn hình (dán `Ctrl+V` ngay lập tức), hoặc cầm điện thoại chụp trang giấy (Camera).
- **Tại sao cần Cắt (Crop) và Xoay 90° trước khi xử lý?**
  - Loại bỏ phần nền thừa (mặt bàn, viền sách) giúp thuật toán **Histogram / Otsu / Gray World** chỉ tính toán trên đúng vùng chứa văn bản, tránh sai lệch thống kê mức xám, đồng thời giảm nhiễu cho AI OCR.

### 4.2. Nhóm chức năng Tiền xử lý XLA: Thiết kế 2 tầng (Preset Nhanh + Phòng thí nghiệm XLA)
- **Tư duy UX vs. Học thuật:**
  - Nếu giao diện chỉ toàn thanh trượt kỹ thuật (Gamma, ClipLimit, Kernel Size...), người dùng bình thường sẽ bị choáng ngợp.
  - Nếu giấu hết thuật toán đi, khi báo cáo môn XLA sẽ khó chứng minh sự đóng góp của từng chương học.
- **Giải pháp 2 tầng:**
  - **Tầng 1 (Preset 1 chạm):** Gói sẵn các chuỗi pipeline tối ưu cho 5 kịch bản thực tế (*Ảnh gốc*, *Tài liệu rõ nét*, *Khử bóng đổ*, *Ảnh thiếu sáng/mờ*, *Quét trắng đen*).
  - **Tầng 2 (Phòng thí nghiệm XLA):** Bật mở khi cần tinh chỉnh sâu hoặc trình diễn báo cáo — cho phép bật/tắt từng bước theo đúng thứ tự xử lý chuẩn: *Cân bằng màu → Điểm ảnh → Khử nhiễu/Làm nét → Hình thái học → Phân đoạn & Cân thẳng*, kèm **Thanh trượt So sánh Trước/Sau** và **Biểu đồ Histogram**.

### 4.3. Nhóm chức năng Nhận diện chữ (AI Vision OCR)
- **Tư duy kiến trúc:**
  - Không gọi trực tiếp API từ trình duyệt để tránh lộ `GEMINI_API_KEY`. Mọi yêu cầu đi qua Next.js API Route `/api/ocr`.
  - Tách sẵn giao diện trừu tượng `OcrProvider` để sau này có thể cắm thêm các engine khác (ví dụ Tesseract.js chạy offline hoặc model AI khác) mà không sửa giao diện.
  - Phân tách 3 chế độ trích xuất (`Tự động`, `Văn bản thuần`, `Cấu trúc & Bảng Markdown`) vì nhu cầu đọc hóa đơn/bảng biểu khác hoàn toàn nhu cầu đọc đoạn văn bình thường.

### 4.4. Nhóm chức năng Kết quả, Xuất file & Lịch sử (Output & Persistence)
- **Tư duy:** OCR hiếm khi là bước cuối cùng — người dùng luôn cần rà soát/sửa vài chữ nhỏ, copy sang Word/Chat, hoặc tải thành file `.txt`/`.md`.
- **Tại sao chọn IndexedDB cho lịch sử?**
  - `localStorage` bị giới hạn ~5MB và chỉ lưu chuỗi text, không phù hợp lưu kèm ảnh thu nhỏ.
  - `IndexedDB` chạy ngay trên trình duyệt (không cần cài database server), lưu được hàng trăm lịch sử kèm ảnh thumbnail nén, tìm kiếm tức thì và giữ nguyên quyền riêng tư dữ liệu trên máy người dùng.

### 4.5. Giao diện Song ngữ (VI / EN) & Kiến trúc sẵn sàng mở rộng
- Từ điển tách riêng (`vi.ts`, `en.ts`) dùng thuật ngữ XLA chuẩn xác bằng cả tiếng Việt lẫn tiếng Anh (ví dụ: *Cân bằng Histogram cục bộ (CLAHE)*, *Khử bóng đổ (Black-hat)*, *Phân ngưỡng Otsu*).
- Mọi module đều độc lập về ranh giới file, cho phép mở rộng dễ dàng ở các phiên bản sau.

---

## 5. Kịch bản Demo khi Báo cáo (Presentation Walkthrough)

Để bài báo cáo thuyết phục nhất trước giảng viên, có thể trình diễn theo 4 bước ngắn gọn (khoảng 3–5 phút):
1. **Ca thử 1 — Ảnh chụp trang sách bị đổ bóng / ánh sáng không đều:**
   - Dán ảnh vào app → Bật **Phòng thí nghiệm XLA** → Chọn preset **Khử bóng đổ** (hoặc bật lần lượt *Cân bằng trắng → Black-hat khử nền → Adaptive Threshold*).
   - Kéo **thanh trượt Trước/Sau** và chỉ vào **biểu đồ Histogram** (từ phân bố hẹp/lệch chuyển sang tách rõ 2 đỉnh nền-chữ).
   - Bật **Khung phát hiện dòng chữ** (ứng dụng Chương 6.12) để minh họa phân đoạn cấu trúc trang.
2. **Ca thử 2 — Ảnh chữ viết tay tiếng Việt / bảng biểu phức tạp:**
   - Chọn chế độ trích xuất **Giữ cấu trúc & bảng biểu (Markdown)** → Bấm **Nhận diện chữ** → Cho thấy kết quả bảng biểu & dấu tiếng Việt chính xác.
3. **Ca thử 3 — Chỉnh sửa, Xuất file & Lịch sử:**
   - Chỉnh trực tiếp văn bản, bấm **Copy**, tải `.md`, và mở **Lịch sử** để chứng minh dữ liệu được lưu cục bộ bền vững.
4. **Chứng minh kiến trúc mở rộng:**
   - Nêu rõ cấu trúc module tách biệt (`lib/dip`, `lib/ocr`, `lib/storage`, `lib/export`) và khả năng cắm thêm tính năng mới.

---

## 6. Lộ trình Mở rộng Sau MVP (Future Roadmap)

- **Giai đoạn 2 (Mở rộng Xử lý ảnh & Tài liệu):**
  - Bổ sung lọc **Miền tần số (FFT 2D)** chạy trên Web Worker để khử nhiễu sọc màn hình (Moiré).
  - Xử lý hàng loạt nhiều ảnh (Batch OCR) và đọc trực tiếp file PDF nhiều trang.
  - Xuất trực tiếp sang **Word (`.docx`)** và **PDF có lớp văn bản tìm kiếm được**.
- **Giai đoạn 3 (Tính năng AI hậu xử lý & Hệ sinh thái):**
  - Dịch văn bản trực tiếp sau khi OCR, tóm tắt nội dung, trích xuất dữ liệu có cấu trúc (JSON/CSV từ hóa đơn).
  - Tùy chọn thêm **OCR Offline** (Tesseract.js / ONNX) qua interface `OcrProvider`.
  - Đồng bộ tài khoản & lịch sử đám mây (nếu mở rộng thành sản phẩm công khai).
