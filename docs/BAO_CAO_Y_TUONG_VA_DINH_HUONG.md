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

## 5. Định hướng Cấu trúc Kiến trúc & Chi tiết từng Chức năng của Ứng dụng

Phần này trình bày rõ **kiến trúc phân tầng tổng thể**, **tổ chức mã nguồn** và **cấu trúc thiết kế chi tiết của 8 nhóm chức năng** trong **SmartOCR XLA**, làm cơ sở kỹ thuật cho báo cáo đồ án và bảo trì, mở rộng về sau.

### 5.1. Kiến trúc phân tầng tổng thể & Tổ chức thư mục

Ứng dụng được thiết kế theo mô hình **4 tầng tách biệt trách nhiệm (Separation of Concerns)** trên nền tảng Next.js App Router:

```mermaid
flowchart TB
    subgraph UI["1. Tầng Giao diện (UI Layer - Client)"]
        L["layout.tsx / page.tsx"]
        C["components: layout, input, dip, output, history, auth, pwa"]
    end

    subgraph CORE["2. Tầng Nghiệp vụ & Thuật toán Client (Core Logic)"]
        DIP["lib/dip/* (Ch.1-Ch.7 trên ImageData)"]
        OCR_OFF["lib/ocr/offline-{tesseract,vietocr,trocr}.ts + line-cropper.ts"]
        IMG["lib/image/* (validation, canvas-utils)"]
        EXP["lib/export/* & lib/i18n/*"]
        TYPES["types/{dip,ocr}.ts"]
    end

    subgraph SERVER["3. Tầng API & Bảo mật Server (Server & AI Layer)"]
        API_OCR["api/ocr/route.ts"]
        API_PIN["api/pin/route.ts"]
        OCR_LIB["lib/ocr/* (OcrProvider, Gemini + fallback, prompts)"]
        PIN_LIB["lib/auth/pin.ts (SHA-256 + timingSafeEqual)"]
    end

    subgraph STORAGE["4. Tầng Lưu trữ & Vận hành (Storage & Delivery)"]
        IDB["lib/storage/history-db.ts (IndexedDB)"]
        ASSETS["public/{tesseract,models/vietocr,ort}/*"]
        PWA["app/manifest.ts & public/sw.js"]
        WIN["scripts/*.ps1 & Launcher Windows"]
    end

    UI --> CORE
    OCR_OFF --> DIP
    OCR_OFF --> ASSETS
    UI --> API_OCR
    UI --> API_PIN
    UI --> IDB
    API_OCR --> OCR_LIB
    API_OCR --> PIN_LIB
    API_PIN --> PIN_LIB
```

**Cây thư mục mã nguồn chính:**

```text
src/
├── app/
│   ├── layout.tsx, page.tsx, globals.css, manifest.ts
│   └── api/
│       ├── ocr/route.ts               # Endpoint POST nhận diện văn bản
│       └── pin/route.ts               # Endpoint GET/POST kiểm tra & xác thực PIN
├── components/
│   ├── auth/PinGateModal.tsx          # Cổng nhập PIN bảo vệ (tùy chọn)
│   ├── dip/                           # PresetBar, DipLabPanel, BeforeAfterSlider, HistogramChart
│   ├── history/HistoryDrawer.tsx      # Ngăn kéo tra cứu lịch sử cục bộ
│   ├── input/                         # ImageDropzone, CameraModal, ImageEditor
│   ├── layout/Header.tsx              # Thanh tiêu đề, đổi ngôn ngữ VI/EN, mở lịch sử
│   ├── output/                        # ResultPanel, ExportToolbar
│   └── pwa/PwaRegistrar.tsx           # Đăng ký Service Worker cho PWA
├── lib/
│   ├── auth/pin.ts                    # Băm SHA-256 & so sánh an toàn thời gian hằng
│   ├── dip/                           # pixel-buffer, color, point, spatial, morphology, segmentation, presets, pipeline
│   ├── export/text-export.ts          # Định dạng & tải xuống .txt / .md
│   ├── i18n/                          # index.tsx (I18nProvider, useI18n), vi.ts, en.ts
│   ├── image/                         # validation.ts, canvas-utils.ts
│   ├── ocr/                           # provider, gemini-provider, prompts, offline-{tesseract,vietocr,trocr}, line-cropper
│   └── storage/history-db.ts          # Giao tiếp IndexedDB (smart-ocr-xla-db)
└── types/                             # dip.ts, ocr.ts
public/                                # sw.js, icon.svg, icons/*, tesseract/*, models/vietocr/*, ort/*
scripts/                               # launch-local.ps1, stop-local.ps1, create-shortcut.ps1
tests/                                 # Bộ kiểm thử đơn vị & tích hợp Vitest theo từng phân hệ
```

### 5.2. Định hướng cấu trúc chi tiết từng chức năng

#### 5.2.1. Chức năng Tiếp nhận & Chuẩn hóa Ảnh đầu vào (Input & Geometry)
- **Mục tiêu:** Cho phép đưa ảnh tài liệu vào ứng dụng linh hoạt từ nhiều nguồn (tệp máy tính, clipboard, camera) và chuẩn hóa vùng chứa chữ trước khi chạy thuật toán XLA.
- **Thành phần Giao diện:**
  - `ImageDropzone.tsx`: Hỗ trợ kéo-thả tệp, chọn tệp từ hộp thoại và lắng nghe sự kiện dán `Ctrl+V` / `Cmd+V`.
  - `CameraModal.tsx`: Mở luồng camera trực tiếp qua WebRTC (`getUserMedia`) và chụp khung hình tại chỗ.
  - `ImageEditor.tsx`: Cung cấp thao tác xoay 90° và cắt vùng quan tâm (Crop) thông qua `react-image-crop`.
- **Xử lý & Kiểm soát dữ liệu:**
  - `src/lib/image/validation.ts`: Kiểm tra định dạng MIME hợp lệ (`image/png`, `image/jpeg`, `image/webp`) và giới hạn dung lượng `MAX_IMAGE_SIZE_BYTES = 10 MB`.
  - `src/lib/image/canvas-utils.ts`: Vẽ ảnh lên HTML5 Canvas, thực hiện xoay/cắt hình học, trích xuất mảng `ImageData` chuẩn cho XLA Engine và tạo ảnh thu nhỏ (thumbnail) nén để lưu lịch sử.
- **Luồng dữ liệu:** Ảnh đầu vào → Kiểm tra hợp lệ (`validation.ts`) → Chuẩn hóa hình học (Xoay/Cắt trên Canvas) → Sinh `ImageData` gốc gửi sang tầng XLA.
- **Tệp kiểm thử:** `tests/image/validation.test.ts`, `tests/image/components.test.tsx`.

#### 5.2.2. Chức năng Tiền xử lý Ảnh số XLA Engine & Phòng thí nghiệm XLA (DIP Pipeline & Lab)
- **Mục tiêu:** Tự cài đặt minh bạch các thuật toán Xử lý ảnh số (Chương 1–7) trên `ImageData` để làm sạch ảnh trước khi OCR, đồng thời trực quan hóa sự biến đổi của ảnh và mức xám.
- **Thành phần Giao diện:**
  - `PresetBar.tsx`: 5 cấu hình nhanh 1 chạm (*Ảnh gốc*, *Tài liệu rõ nét*, *Khử bóng đổ*, *Thiếu sáng / Mờ*, *Trắng đen (Scan)*).
  - `DipLabPanel.tsx`: Bảng điều khiển bật/tắt và tinh chỉnh tham số từng bước xử lý theo đúng thứ tự các chương XLA.
  - `BeforeAfterSlider.tsx`: Thanh trượt so sánh trực tiếp ảnh trước và sau xử lý, hỗ trợ bật lớp phủ khung dòng chữ (`textLineBoxes`).
  - `HistogramChart.tsx`: Biểu đồ SVG hiển thị phân bố 256 mức xám trước/sau theo thời gian thực.
- **Cấu trúc thuật toán (`src/lib/dip/` & `src/types/dip.ts`):**
  - `pixel-buffer.ts` (Ch.1): Chuyển đổi qua lại `ImageData` ↔ mảng xám `Uint8Array`, nhân bản buffer và hàm `clampByte()`.
  - `color.ts` (Ch.5): `applyGrayWorldWhiteBalance()` cân bằng trắng 3 kênh R/G/B.
  - `point.ts` (Ch.2): `applyGammaLut()`, `applyClahe()` (CLAHE theo lưới ô + `clipLimit`), `computeHistogram()`.
  - `spatial.ts` (Ch.3): `applyGaussianBlur()`, `applyMedianFilter3x3()`, `applyUnsharpMask()`.
  - `morphology.ts` (Ch.6): `erodeGray()`, `dilateGray()`, `openGray()`, `closeGray()`, `removeUnevenIllumination()`.
  - `segmentation.ts` (Ch.7 & Ch.6.12): `applyOtsuThreshold()`, `applyAdaptiveThreshold()` (dùng Integral Image), `estimateDeskewAngle()`, `rotateImageDataByAngle()`, `detectTextLineBoxes()`.
  - `presets.ts` & `pipeline.ts`: Định nghĩa bộ tham số mẫu và hàm điều phối trung tâm `runDipPipeline(input, config)`.
- **Luồng dữ liệu 8 bước trong `runDipPipeline()`:**
  1. Tính `histogramBefore` từ ảnh xám ban đầu.
  2. **Cân bằng trắng Gray World** (Ch.5) nếu `whiteBalance` bật.
  3. **Tự động cân thẳng `autoDeskew`** (Ch.7): Ước lượng góc nghiêng `deskewAngleDeg` và xoay ảnh.
  4. **Chuyển xám & Điểm ảnh** (Ch.5 & Ch.2): Áp dụng `applyGammaLut` và `applyClahe`.
  5. **Lọc không gian** (Ch.3): Khử nhiễu (`gaussian` hoặc `median`) và làm sắc nét (`applyUnsharpMask`).
  6. **Hình thái học** (Ch.6): Khử chiếu sáng không đều (`removeUnevenIllumination`) và phép Mở/Đóng (`openGray`/`closeGray`).
  7. **Phân ngưỡng** (Ch.7): `applyOtsuThreshold` hoặc `applyAdaptiveThreshold`.
  8. **Đo lường đầu ra**: Phát hiện `textLineBoxes` (Ch.6.12), tính `histogramAfter` và ghi nhận `durationMs`.
- **Tệp kiểm thử:** `tests/dip/dip-algorithms.test.ts`, `tests/dip/pipeline.test.ts`.

#### 5.2.3. Chức năng Nhận diện Văn bản Đa động cơ (Offline Tesseract / VietOCR / TrOCR & Online Gemini AI)
- **Mục tiêu:** Đảm bảo ứng dụng chạy **hoàn toàn offline** trên trình duyệt cho cả chữ in và chữ viết tay, đồng thời giữ tùy chọn AI Vision Online (Gemini) khi cần đọc bảng biểu phức tạp có kết nối mạng.
- **Thành phần Giao diện:**
  - `ExportToolbar.tsx` & `ResultPanel.tsx`: Cho phép chọn 4 động cơ OCR (`Offline Tesseract - Chữ in`, `Offline VietOCR - Viết tay Việt`, `Offline TrOCR - Viết tay Anh`, `Online Gemini AI`), 3 chế độ `OcrMode` (`auto`, `plain`, `structured`), hiển thị tiến độ `%` khi xử lý offline và cảnh báo khi mất mạng.
- **Xử lý Offline trên trình duyệt (`src/lib/ocr/`):**
  - `offline-tesseract.ts`: Dùng `tesseract.js` (WASM) kèm bộ ngôn ngữ `vie.traineddata.gz` + `eng.traineddata.gz` đặt sẵn trong `public/tesseract/` (không phụ thuộc CDN ngoài), tái sử dụng worker giữa các lần chạy.
  - `line-cropper.ts`: Kết nối trực tiếp với XLA Chương 6.12 (`detectTextLineBoxes()`) để tách ảnh thành từng dòng chữ có padding `4px` trước khi đưa vào model chữ viết tay.
  - `offline-vietocr.ts`: Chạy model VietOCR (`encoder_fp16.onnx`, `decoder_fp16.onnx`, `vocab.txt` tại `public/models/vietocr/`) qua `onnxruntime-web` (`public/ort/`) để giải mã từng dòng chữ viết tay tiếng Việt.
  - `offline-trocr.ts`: Chạy `Xenova/trocr-small-handwritten` qua `@huggingface/transformers`, tự động lưu vào Browser Cache API sau lần tải đầu tiên.
- **Xử lý Server & Abstraction (`src/app/api/ocr/route.ts`, `src/lib/ocr/`):**
  - `provider.ts`, `gemini-provider.ts`, `prompts.ts`: Triển khai `OcrProvider` với chuỗi model dự phòng (`gemini-3.5-flash-lite` → `gemini-3-flash-preview` → `gemini-3.5-flash`) khi gặp lỗi `503`/`429`/`404`, đặt `maxDuration = 60` và không làm lộ `GEMINI_API_KEY`.
- **Luồng dữ liệu:**
  - **Chế độ Offline (`offline` / `handwriting-vi` / `handwriting-en`):** Ảnh sau XLA → cắt dòng qua `line-cropper.ts` (với chữ viết tay) hoặc đưa thẳng vào `Tesseract` → trả `OcrResponse` ngay trên trình duyệt (không gọi API, không yêu cầu PIN).
  - **Chế độ Online (`online`):** Client gửi `FormData(image, mode)` + header `x-access-pin` → `POST /api/ocr` xác thực PIN (`401`) → kiểm tra key (`500`), MIME (`400`), dung lượng ≤ 10 MB (`413`) → gọi Gemini Vision; nếu mất mạng sẽ tự động fallback sang `Tesseract Offline`.
- **Tệp kiểm thử:** `tests/ocr/prompts.test.ts`, `tests/ocr/route.test.ts`.

#### 5.2.4. Chức năng Hiển thị, Chỉnh sửa & Xuất Kết quả (Output & Export)
- **Mục tiêu:** Giúp người dùng rà soát, hiệu chỉnh ngay nội dung nhận diện được và xuất sang các định dạng văn bản phổ biến.
- **Thành phần Giao diện:**
  - `ResultPanel.tsx`: Vùng hiển thị và chỉnh sửa văn bản trực tiếp, kèm thông tin model và thời gian xử lý.
  - `ExportToolbar.tsx`: Các nút thao tác nhanh gồm Sao chép (Copy to Clipboard), Tải tệp `.txt` và Tải tệp `.md`.
- **Xử lý Logic:** `src/lib/export/text-export.ts` chuẩn hóa tên tệp, tạo Blob nội dung `.txt`/`.md` và kích hoạt tải xuống an toàn phía trình duyệt.
- **Tệp kiểm thử:** `tests/export/result-panel.test.tsx`, `tests/export/text-export.test.ts`.

#### 5.2.5. Chức năng Lưu trữ & Tra cứu Lịch sử Cục bộ (Local History — IndexedDB)
- **Mục tiêu:** Lưu bền vững kết quả OCR ngay trên trình duyệt mà không cần cơ sở dữ liệu máy chủ, đảm bảo quyền riêng tư và vượt qua giới hạn ~5 MB của `localStorage`.
- **Thành phần Giao diện:** `HistoryDrawer.tsx` cung cấp ngăn kéo xem danh sách lịch sử, thanh tìm kiếm theo tên tệp hoặc nội dung, nạp lại bản ghi cũ và xóa từng mục/toàn bộ.
- **Xử lý Lưu trữ (`src/lib/storage/history-db.ts`):**
  - Khởi tạo cơ sở dữ liệu IndexedDB tên `smart-ocr-xla-db` (phiên bản `1`), object store `history` với `keyPath: 'id'` và chỉ mục `createdAt`.
  - Cung cấp các hàm giao dịch bất đồng bộ (`saveHistoryItem`, `listHistoryItems`, xóa mục) trên mô hình dữ liệu `OcrHistoryItem` (`id`, `createdAt`, `fileName`, `thumbnailDataUrl`, `mode`, `dipPreset`, `text`).
- **Tệp kiểm thử:** `tests/storage/history-db.test.ts` (kiểm thử với `fake-indexeddb`).

#### 5.2.6. Chức năng Bảo mật Truy cập tùy chọn (Access PIN Gate)
- **Mục tiêu:** Ngăn người lạ sử dụng trái phép API Gemini khi triển khai ứng dụng công khai trên Internet (Vercel), đồng thời vẫn cho phép mở tự do khi không đặt biến `APP_ACCESS_PIN`.
- **Thành phần Giao diện:** `PinGateModal.tsx` hiển thị hộp thoại khóa truy cập, hỗ trợ bàn phím chữ và số trên cả thiết bị di động lẫn máy tính.
- **Xử lý Server & Mật mã (`src/lib/auth/pin.ts`, `src/app/api/pin/route.ts`):**
  - `pin.ts`: Cung cấp `getConfiguredPin()`, `isPinProtectionEnabled()`, và `verifyAccessPin()` (băm SHA-256 hai chuỗi rồi so sánh bằng `crypto.timingSafeEqual` để chống tấn công dò thời gian).
  - `api/pin/route.ts`: `GET` trả `{ required: boolean }` với header `Cache-Control: no-store`; `POST` kiểm tra PIN và trả mã `200` hoặc `401`.
- **Luồng dữ liệu:** Khi mở trang → gọi `GET /api/pin` → nếu `required: true` hiển thị `PinGateModal` → người dùng nhập PIN → `POST /api/pin` xác nhận → lưu PIN tạm trong phiên để gắn vào header `x-access-pin` khi gọi `POST /api/ocr`.
- **Tệp kiểm thử:** `tests/auth/pin.test.ts`, `tests/ocr/route.test.ts`.

#### 5.2.7. Chức năng Song ngữ (i18n) & Khung Ứng dụng
- **Mục tiêu:** Cung cấp trải nghiệm song ngữ Việt/Anh nhất quán với bộ thuật ngữ XLA chuẩn xác trên toàn bộ giao diện.
- **Thành phần Giao diện & Ngữ cảnh:** `src/app/layout.tsx` (nạp font `Be Vietnam Pro`, bọc `I18nProvider` và `PwaRegistrar`) và `Header.tsx` (nút chuyển đổi nhanh `VI`/`EN`, nút mở ngăn kéo Lịch sử).
- **Xử lý Logic (`src/lib/i18n/`):** `index.tsx` xuất `I18nProvider` và hook `useI18n()`; toàn bộ nhãn giao diện được tách thành 2 từ điển độc lập `vi.ts` và `en.ts`.
- **Tệp kiểm thử:** `tests/i18n/i18n.test.ts`.

#### 5.2.8. Chức năng Cài đặt PWA Đa thiết bị & Khởi chạy 1 chạm trên Windows
- **Mục tiêu:** Cho phép dùng ứng dụng như phần mềm độc lập trên điện thoại/máy tính qua HTTPS (PWA) và khởi động nhanh chỉ với 1 lần nhấp chuột trên Windows.
- **Thành phần PWA:** `src/app/manifest.ts` khai báo thông tin ứng dụng web, `public/sw.js` (`smart-ocr-xla-v3`) thực hiện precache trang chính cùng chiến lược cache-first cho `/_next/static/`, `/tesseract/`, `/models/` và `/ort/` để mở và dùng app khi mất mạng hoàn toàn; `src/components/pwa/PwaRegistrar.tsx` đăng ký Worker khi chạy trên trình duyệt.
- **Bộ khởi chạy Windows 1 chạm:**
  - `Start-SmartOCR.vbs` gọi ngầm `scripts/launch-local.ps1` (không hiện cửa sổ CMD): kiểm tra port `3000`, tự động khởi động server production và mở trình duyệt ở chế độ App Mode.
  - `Stop-SmartOCR.bat` gọi `scripts/stop-local.ps1` để dừng server chạy ngầm; `scripts/create-shortcut.ps1` tạo lối tắt ngoài Desktop.

### 5.3. Bảng tổng hợp Ánh xạ Chức năng — Module — Kiểm thử

| Nhóm chức năng | Thành phần UI | Module Xử lý / API / Lưu trữ | Tệp Kiểm thử (Vitest) |
|---|---|---|---|
| **1. Đầu vào & Chuẩn hóa ảnh** | `ImageDropzone`, `CameraModal`, `ImageEditor` | `lib/image/validation.ts`, `lib/image/canvas-utils.ts` | `tests/image/validation.test.ts`, `tests/image/components.test.tsx` |
| **2. XLA Engine & Lab (Ch.1–7)** | `PresetBar`, `DipLabPanel`, `BeforeAfterSlider`, `HistogramChart` | `lib/dip/*` (`pipeline`, `point`, `spatial`, `morphology`, `segmentation`, `color`, `presets`) | `tests/dip/dip-algorithms.test.ts`, `tests/dip/pipeline.test.ts` |
| **3. OCR Đa động cơ (Offline + Online)** | Khối chọn động cơ & OCR trong `ExportToolbar`, `ResultPanel`, `page.tsx` | `lib/ocr/{offline-tesseract,offline-vietocr,offline-trocr,line-cropper}.ts`, `api/ocr/route.ts`, `lib/ocr/{provider,gemini-provider,prompts}.ts` | `tests/ocr/prompts.test.ts`, `tests/ocr/route.test.ts` |
| **4. Kết quả & Xuất tệp** | `ResultPanel`, `ExportToolbar` | `lib/export/text-export.ts` | `tests/export/result-panel.test.tsx`, `tests/export/text-export.test.ts` |
| **5. Lịch sử cục bộ** | `HistoryDrawer` | `lib/storage/history-db.ts` (IndexedDB) | `tests/storage/history-db.test.ts` |
| **6. Bảo mật Access PIN** | `PinGateModal` | `api/pin/route.ts`, `lib/auth/pin.ts` | `tests/auth/pin.test.ts`, `tests/ocr/route.test.ts` |
| **7. Song ngữ & Khung app** | `Header`, `RootLayout` (`layout.tsx`) | `lib/i18n/{index.tsx,vi.ts,en.ts}` | `tests/i18n/i18n.test.ts` |
| **8. PWA & Windows Launcher** | `PwaRegistrar` | `app/manifest.ts`, `public/sw.js`, `scripts/*.ps1`, `Start-SmartOCR.vbs` | Kiểm tra build production (`npm run build`) |

---

## 6. Kịch bản Demo khi Báo cáo (Presentation Walkthrough)

Để bài báo cáo thuyết phục nhất trước giảng viên, có thể trình diễn theo 4 bước ngắn gọn (khoảng 3–5 phút):
1. **Ca thử 1 — So sánh A/B (Ảnh gốc vs. Sau XLA) trên OCR Offline:**
   - Dán ảnh chụp trang sách bị đổ bóng / thiếu sáng vào app → Để preset **Ảnh gốc** và chạy **Offline (Tesseract)** để thấy chữ dễ bị sai/rớt do nền tối.
   - Bật **Phòng thí nghiệm XLA** → Chọn preset **Khử bóng đổ** (hoặc bật *Cân bằng trắng → Black-hat khử nền → Adaptive Threshold*).
   - Kéo **thanh trượt Trước/Sau**, chỉ vào **biểu đồ Histogram** (từ phân bố hẹp chuyển sang tách rõ 2 đỉnh nền–chữ) và chạy lại **Offline (Tesseract)** để chứng minh thuật toán XLA tự cài đặt làm tăng độ chính xác OCR rõ rệt.
2. **Ca thử 2 — Chữ viết tay Tiếng Việt Offline (XLA Ch.6.12 + VietOCR) & Bảng biểu Online:**
   - Bật **Khung phát hiện dòng chữ** (`detectTextLineBoxes()` — Chương 6.12) để minh họa cách hệ thống tự tách từng dòng chữ làm đầu vào cho **Offline (VietOCR - Viết tay Việt)** (hoặc **TrOCR** với tiếng Anh).
   - Với hóa đơn/bảng biểu phức tạp, chuyển sang **Online (Gemini AI)** + chế độ **Giữ cấu trúc & bảng biểu (Markdown)** để trình diễn khả năng xuất bảng chuẩn.
3. **Ca thử 3 — Chỉnh sửa, Xuất file & Lịch sử:**
   - Chỉnh trực tiếp văn bản, bấm **Copy**, tải `.md`, và mở **Lịch sử** để chứng minh dữ liệu được lưu cục bộ bền vững.
4. **Chứng minh kiến trúc mở rộng:**
   - Nêu rõ cấu trúc module tách biệt (`lib/dip`, `lib/ocr`, `lib/storage`, `lib/export`) và khả năng cắm thêm tính năng mới.

---

## 7. Lộ trình Mở rộng Sau MVP (Future Roadmap)

- **Giai đoạn 2 (Mở rộng Xử lý ảnh & Tài liệu):**
  - Bổ sung lọc **Miền tần số (FFT 2D)** chạy trên Web Worker để khử nhiễu sọc màn hình (Moiré).
  - Xử lý hàng loạt nhiều ảnh (Batch OCR) và đọc trực tiếp file PDF nhiều trang.
  - Xuất trực tiếp sang **Word (`.docx`)** và **PDF có lớp văn bản tìm kiếm được**.
- **Giai đoạn 3 (Tính năng AI hậu xử lý & Hệ sinh thái):**
  - Dịch văn bản trực tiếp sau khi OCR, tóm tắt nội dung, trích xuất dữ liệu có cấu trúc (JSON/CSV từ hóa đơn).
  - Hỗ trợ nhận diện VLM cục bộ trên máy cá nhân (Ollama / Qwen2.5-VL) qua `OcrProvider` cho các trang chữ viết tay dày đặc không cần cắt dòng.
  - Đồng bộ tài khoản & lịch sử đám mây (nếu mở rộng thành sản phẩm công khai).
