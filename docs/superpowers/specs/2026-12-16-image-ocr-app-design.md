# Tài liệu Thiết kế: Ứng dụng Nhận diện Văn bản từ Hình ảnh kết hợp Tiền xử lý Ảnh số (Image OCR & XLA Web App)

Ngày tạo: 2026-12-16  
Phiên bản: 2.0 (Đã tích hợp trọn bộ kiến thức môn Xử lý ảnh số — XLA)  
Trạng thái: Chờ phê duyệt (Draft for Approval)

---

## 1. Mục tiêu & Lý do (Intent & Why)

Xây dựng một **Web App** hiện đại giúp người dùng đưa hình ảnh vào, **tiền xử lý và cải thiện chất lượng ảnh bằng các thuật toán Xử lý ảnh số (XLA) tự cài đặt**, sau đó nhận diện chính xác văn bản (tiếng Việt, tiếng Anh, chữ viết tay, bảng biểu/nhiều cột, ảnh chụp thực tế nền phức tạp) và xuất ra văn bản để chỉnh sửa, sao chép hoặc tải xuống.

Dự án phục vụ đồng thời **2 mục tiêu**:
1. **Ứng dụng thực tế hữu ích:** Mở trình duyệt là thả/dán/chụp ảnh, chọn preset tối ưu (hoặc giữ ảnh gốc), nhận diện chữ chuẩn xác và lưu lịch sử.
2. **Giá trị học thuật & báo cáo môn Xử lý ảnh (XLA):** Trực quan hóa rõ ràng từng bước xử lý ảnh theo giáo trình (Chương 1 → Chương 7) thông qua **Chế độ Phòng thí nghiệm XLA (XLA Lab)** với biểu đồ Histogram, thanh trượt so sánh Trước/Sau và lớp phủ phát hiện vùng dòng chữ — toàn bộ thuật toán XLA được **tự cài đặt bằng TypeScript trên ma trận điểm ảnh (`Canvas ImageData`)** thay vì gọi hộp đen.

Kiến trúc được thiết kế theo từng module độc lập để:
- **Chia việc song song cho nhiều subagent** mà không xung đột file.
- **Dễ mở rộng tính năng mới** về sau (dịch thuật, tóm tắt, quét hàng loạt, xuất `.docx`/`.pdf`, OCR offline, đăng nhập).

---

## 2. Phạm vi (Goals, Non-Goals & Anti-Goals)

### Goals (Tính năng trong MVP)
- **Đầu vào hình ảnh đa dạng:**
  - Kéo thả / chọn file ảnh từ máy (`PNG`, `JPG/JPEG`, `WebP`).
  - Dán ảnh trực tiếp từ clipboard (`Ctrl+V` / `Cmd+V`).
  - Chụp ảnh trực tiếp từ camera thiết bị (WebRTC + fallback `capture="environment"` trên mobile).
  - Cắt (crop) và xoay ảnh (rotate 90° trái/phải) trước khi xử lý.
- **Module Xử lý ảnh số (XLA Engine — tự cài đặt bằng TypeScript trên `ImageData`):**
  - **Chế độ Preset nhanh (1 chạm):**
    1. `original` — Ảnh gốc (chỉ chuẩn hóa kích thước).
    2. `document` — Tài liệu rõ nét (Cân bằng trắng + CLAHE nhẹ + Unsharp Masking).
    3. `remove-shadow` — Khử bóng đổ / chiếu sáng không đều (Top-hat / Black-hat + kéo dãn tương phản).
    4. `low-light` — Ảnh mờ / thiếu sáng (Biến đổi Gamma + Lọc Gaussian/Median khử nhiễu + Làm sắc nét).
    5. `binarize` — Quét trắng đen tài liệu (Ảnh xám + Ngưỡng thích nghi / Otsu + Lọc hình thái học Opening/Closing).
  - **Chế độ Phòng thí nghiệm XLA (XLA Lab Mode):**
    - Bật/tắt và chỉnh tham số từng bước trong pipeline theo giáo trình:
      - *Chương 5 (Ảnh màu):* Cân bằng trắng (Gray World), Chuyển ảnh xám chuẩn độ sáng (Luminance), Tăng tương phản trên kênh độ sáng.
      - *Chương 2 (Điểm ảnh):* Biến đổi Độ sáng / Tương phản / Gamma ($\gamma$), Cân bằng Histogram & **CLAHE**.
      - *Chương 3 (Miền không gian):* Lọc làm mịn (Gaussian / Median khử nhiễu muối tiêu), Làm sắc nét (**Unsharp Masking** / Laplacian).
      - *Chương 6 (Hình thái học):* **Top-hat / Black-hat** khử chiếu sáng không đều, Co/Giãn (Erosion/Dilation), Mở/Đóng (Opening/Closing) làm sạch nét chữ.
      - *Chương 7 (Phân đoạn & Hình học):* Phân ngưỡng tự động **Otsu** & **Ngưỡng thích nghi (Adaptive Threshold)**, Phát hiện biên **Canny**, **Tự động cân thẳng trang nghiêng (Hough Deskew)**, và **Phát hiện vùng/dòng chữ (Connected Components + Dilate ngang — ứng dụng Chương 6.12)** hiển thị trực quan bằng khung overlay.
    - **Công cụ quan sát trực quan (dùng trực tiếp khi báo cáo):**
      - Thanh trượt **So sánh Trước / Sau (Before/After Slider)**.
      - Biểu đồ **Histogram mức xám Trước & Sau** cập nhật thời gian thực.
      - Nút bật/tắt **Lớp phủ phát hiện dòng chữ (Text Region Overlay)** và hiển thị thông số thời gian xử lý (ms).
- **Nhận diện văn bản chất lượng cao (AI Vision OCR):**
  - Gửi ảnh (sau tiền xử lý XLA hoặc ảnh gốc) tới API Route `/api/ocr` dùng **Gemini API** (`@google/genai`).
  - 3 chế độ trích xuất: `auto` (Tự động), `plain` (Văn bản thuần), `structured` (Giữ cấu trúc tiêu đề & bảng biểu Markdown).
- **Đầu ra & Quản lý lịch sử:**
  - Hiển thị văn bản kết quả có thể chỉnh sửa trực tiếp, đếm số từ/ký tự.
  - Nút **Copy nhanh** và tải xuống **`.txt`** / **`.md`**.
  - Lưu lịch sử trên trình duyệt bằng **IndexedDB** (ảnh thu nhỏ nén + văn bản + preset XLA đã dùng + thời gian), hỗ trợ tìm kiếm, xem lại, cập nhật và xóa.
- **Giao diện song ngữ:** Chuyển đổi tức thì **Tiếng Việt** (mặc định) và **Tiếng Anh**, responsive cho cả máy tính & điện thoại.

### Non-Goals (Để mở rộng sau MVP)
- Đăng nhập / quản lý tài khoản / phân quyền / database phía server.
- Quét hàng loạt nhiều ảnh (batch OCR) hoặc tách trang PDF.
- Xuất `.docx` / `.pdf` (đã thiết kế sẵn điểm mở rộng ở `src/lib/export/`).
- Lọc miền tần số FFT 2D nặng trên ảnh độ phân giải cực cao (có thể bổ sung sau dưới dạng Web Worker nếu cần; trong MVP tập trung vào các kỹ thuật miền không gian, điểm ảnh, màu, hình thái học và phân đoạn có tác động trực tiếp nhất đến chất lượng OCR).

### Anti-Goals (Những điều cần tránh)
- **Không lộ `GEMINI_API_KEY` ra trình duyệt:** Chỉ đọc từ `.env.local` phía server.
- **Không làm treo giao diện (UI freeze) khi xử lý ảnh lớn:** Tự động giới hạn kích thước preview/xử lý hợp lý (ví dụ max cạnh 1600px cho bước preview real-time, debounce thanh trượt) để thao tác luôn mượt.
- **Không ép người dùng thường phải chỉnh tay từng bộ lọc:** Mặc định ở chế độ gọn nhẹ (Preset 1 chạm), chỉ mở bảng XLA Lab khi bấm nút chuyển chế độ.

---

## 3. Ràng buộc & Môi trường (Constraints)

- **Môi trường:** Windows, Node.js `v26.14.0`, npm `11.21.3`, Git `2.56.1`.
- **Bảo mật:** `GEMINI_API_KEY` và `GEMINI_MODEL` cấu hình qua `.env.local` (git-ignored), cung cấp `.env.example`.
- **Hiệu năng trình duyệt:** Ảnh đầu vào tối đa 10MB; thuật toán XLA chạy trên `Uint8ClampedArray` tối ưu bằng bảng tra (Lookup Table - LUT cho biến đổi điểm ảnh) và integral image (cho Adaptive Threshold / Box filter) để đảm bảo phản hồi nhanh.

---

## 4. Các phương án đã cân nhắc (Approaches)

| Phương án | Mô tả | Ưu điểm | Trade-off |
|---|---|---|---|
| **A. Next.js (TypeScript) + XLA Engine tự cài đặt trên Canvas `ImageData`** *(Đã chọn)* | 1 repo duy nhất; thuật toán XLA viết bằng TypeScript thuần trên ma trận pixel; `/api/ocr` gọi Gemini SDK | Không cần chạy 2 server; xem trước Trước/Sau & Histogram tức thì không tốn mạng; chứng minh hiểu sâu bản chất toán học XLA khi báo cáo; cực dễ chia subagent | Phải tự viết chuẩn các phép toán ma trận pixel (nhưng có unit test Vitest kiểm chứng chặt chẽ) |
| **B. Next.js + Backend Python (FastAPI + OpenCV/NumPy)** | Tách dịch vụ Python chạy OpenCV giống trên Colab | Tận dụng hàm có sẵn của OpenCV | Phải chạy song song 2 server, mỗi lần kéo thanh trượt phải gửi ảnh qua mạng nên chậm khi demo real-time |
| **C. Frontend thuần (Vite, không backend)** | Người dùng tự nhập Gemini API Key | Deploy static miễn phí | Lộ/bất tiện quản lý API key; khó mở rộng tính năng server sau này |

---

## 5. Kiến trúc hệ thống & Chiến lược phân chia Subagent

### Cấu trúc thư mục

```text
src/
├── app/
│   ├── layout.tsx                  # Root layout, font, i18n provider
│   ├── page.tsx                    # Trang chính tích hợp toàn bộ luồng OCR + XLA
│   ├── globals.css                 # Tailwind CSS + design tokens
│   └── api/
│       └── ocr/
│           └── route.ts            # POST /api/ocr — nhận ảnh & mode, gọi Gemini
├── types/
│   ├── ocr.ts                      # Hợp đồng dữ liệu OCR, History, Locale (FROZEN)
│   └── dip.ts                      # Hợp đồng dữ liệu Pipeline XLA, Presets, Metrics (FROZEN)
├── lib/
│   ├── dip/                        # MODULE XỬ LÝ ẢNH SỐ (Tự cài đặt thuần TypeScript)
│   │   ├── pixel-buffer.ts         # Kiểu GrayImage / RgbaImage, chuyển đổi ImageData <-> ma trận
│   │   ├── color.ts                # Ch.5: Gray World White Balance, RGB->Gray (Luminance), YCbCr/Lab contrast
│   │   ├── point.ts                # Ch.2: Brightness/Contrast/Gamma (LUT), Histogram, HistEq, CLAHE
│   │   ├── spatial.ts              # Ch.3: Convolution 2D, Gaussian, Median, Laplacian, Unsharp Masking
│   │   ├── morphology.ts           # Ch.6: Erosion, Dilation, Opening, Closing, Top-hat, Black-hat
│   │   ├── segmentation.ts         # Ch.7: Otsu, Adaptive Threshold (Integral Image), Canny, Hough Deskew, Text-Line Boxes
│   │   ├── presets.ts              # 5 Preset nhanh cấu hình sẵn từ các bước trên
│   │   └── pipeline.ts             # Bộ điều phối chạy tuần tự pipeline + trả về Histogram & Metrics
│   ├── ocr/
│   │   ├── provider.ts             # Interface OcrProvider (mở rộng được nhiều engine)
│   │   ├── gemini-provider.ts      # Implementation gọi @google/genai
│   │   └── prompts.ts              # Prompt tối ưu cho 3 chế độ (auto/plain/structured)
│   ├── image/
│   │   ├── canvas-utils.ts         # Crop, rotate, tạo thumbnail nén, xuất Blob từ Canvas
│   │   └── validation.ts           # Kiểm tra định dạng & dung lượng ảnh
│   ├── storage/
│   │   └── history-db.ts           # Wrapper IndexedDB cho lịch sử OCR
│   ├── export/
│   │   └── text-export.ts          # Xuất .txt, .md, copy clipboard
│   └── i18n/
│       ├── index.ts                # Context & hook song ngữ VI/EN
│       ├── vi.ts                   # Từ điển Tiếng Việt (gồm cả thuật ngữ XLA chuẩn)
│       └── en.ts                   # Từ điển Tiếng Anh
└── components/
    ├── layout/
    │   └── Header.tsx              # Logo, nút chuyển Chế độ Thường / XLA Lab, Lịch sử, VI/EN
    ├── input/
    │   ├── ImageDropzone.tsx       # Kéo thả, chọn file, lắng nghe Ctrl+V
    │   ├── CameraModal.tsx         # Chụp ảnh từ camera
    │   └── ImageEditor.tsx         # Xem ảnh, cắt (crop), xoay 90°
    ├── dip/
    │   ├── PresetBar.tsx           # Thanh chọn nhanh 5 Preset tiền xử lý XLA
    │   ├── DipLabPanel.tsx         # Bảng điều khiển chi tiết từng chương (Ch.2,3,5,6,7)
    │   ├── BeforeAfterSlider.tsx   # Thanh kéo so sánh ảnh Trước / Sau + lớp phủ vùng chữ
    │   └── HistogramChart.tsx      # Biểu đồ SVG hiển thị Histogram mức xám Trước & Sau
    ├── output/
    │   ├── ResultPanel.tsx         # Trình chỉnh sửa văn bản kết quả, loading/error, đếm từ
    │   └── ExportToolbar.tsx       # Chọn chế độ OCR, Copy nhanh, tải .txt / .md
    └── history/
        └── HistoryDrawer.tsx       # Ngăn kéo lịch sử IndexedDB (tìm kiếm, xem lại, xóa)
```

### Phân chia Subagent chạy song song (Zero-Conflict Parallelism)

- **Wave 0 (Foundation — 1 agent):** Khởi tạo Next.js + Tailwind + Vitest + `.env.example`, khóa 2 file hợp đồng `src/types/ocr.ts`, `src/types/dip.ts` và bộ từ điển `src/lib/i18n/*`.
- **Wave 1 (5 Subagent chạy song song, ranh giới file hoàn toàn tách biệt):**
  1. **Subagent A (Backend OCR):** `src/lib/ocr/*` + `src/app/api/ocr/route.ts` + unit tests.
  2. **Subagent B (XLA/DIP Core Engine):** `src/lib/dip/*` + unit tests toán học kiểm chứng từng thuật toán (Ch.2, 3, 5, 6, 7).
  3. **Subagent C (Image Input, Editor & XLA Lab UI):** `src/lib/image/*` + `src/components/input/*` + `src/components/dip/*` + component tests.
  4. **Subagent D (History IndexedDB & Drawer):** `src/lib/storage/history-db.ts` + `src/components/history/HistoryDrawer.tsx` + tests.
  5. **Subagent E (Output & Export):** `src/lib/export/text-export.ts` + `src/components/output/*` + tests.
- **Wave 2 (Integration & Verification — 1 agent):** Ghép nối toàn bộ tại `src/app/layout.tsx`, `src/app/page.tsx`, `src/components/layout/Header.tsx`, chạy toàn bộ unit test + build + kiểm thử trực quan trên trình duyệt.

---

## 6. Phác thảo giao diện (Desktop — Mobile tự xếp dọc 1 cột)

```text
+-------------------------------------------------------------------------+
| [Logo] SmartOCR XLA   [Chế độ: Nhanh | Phòng thí nghiệm XLA] [Lịch sử] [VI/EN] |
+-------------------------------------------------------------------------+
| KHUNG ẢNH & TIỀN XỬ LÝ XLA         | VĂN BẢN KẾT QUẢ                    |
| Preset: [Gốc][Tài liệu][Khử bóng]  | Chế độ: [Tự động v] [Copy][.txt][.md] |
|         [Thiếu sáng][Trắng đen]    | +--------------------------------+ |
| +--------------------------------+ | |                                | |
| |   Ảnh Trước  |  Ảnh Sau XLA    | | |  Văn bản nhận diện hiển thị    | |
| |   <=== Kéo so sánh ===>        | | |  tại đây để chỉnh sửa trực     | |
| |   [ ] Hiện khung dòng chữ      | | |  tiếp...                       | |
| +--------------------------------+ | |                                | |
| [Xoay L][Xoay R][Cắt][Chụp mới]    | +--------------------------------+ |
| [     Nhận diện văn bản (OCR)    ] | 124 từ | XLA: 38ms | OCR: 1.2s    |
+-------------------------------------------------------------------------+
| (Khi bật "Phòng thí nghiệm XLA" — mở rộng panel dưới hoặc tab bên cạnh) |
| [Ch.5 Màu] [Ch.2 Điểm ảnh] [Ch.3 Lọc] [Ch.6 Hình thái] [Ch.7 Phân đoạn] |
| • Gamma: [---o---] 1.2  • CLAHE: [x]  • Top-hat khử bóng: [x]          |
| • Histogram Trước / Sau: [Biểu đồ SVG trực quan]                        |
+-------------------------------------------------------------------------+
```

---

## 7. Hợp đồng dữ liệu cốt lõi (Frozen Contracts)

### `src/types/ocr.ts`
```ts
export type OcrMode = 'auto' | 'plain' | 'structured';
export type Locale = 'vi' | 'en';

export interface OcrResponse {
  text: string;
  mode: OcrMode;
  durationMs: number;
  model: string;
}

export interface OcrErrorResponse {
  errorCode: 'INVALID_FILE' | 'FILE_TOO_LARGE' | 'MISSING_API_KEY' | 'OCR_FAILED';
  message: string;
}

export interface OcrHistoryItem {
  id: string;
  createdAt: number;
  fileName: string;
  thumbnailDataUrl: string;
  mode: OcrMode;
  dipPreset: DipPresetId;
  text: string;
}
```

### `src/types/dip.ts`
```ts
export type DipPresetId = 'original' | 'document' | 'remove-shadow' | 'low-light' | 'binarize' | 'custom';

export interface DipPipelineConfig {
  preset: DipPresetId;
  // Ch.5: Xử lý ảnh màu
  whiteBalance: boolean;           // Gray World
  grayscale: boolean;              // Luminance 0.299R + 0.587G + 0.114B
  // Ch.2: Xử lý điểm ảnh
  gamma: number;                   // 0.4 -> 2.5 (mặc định 1.0)
  clahe: boolean;                  // Cân bằng histogram thích nghi giới hạn tương phản
  claheClipLimit: number;          // Mặc định 2.0
  // Ch.3: Lọc miền không gian
  denoise: 'none' | 'gaussian' | 'median';
  sharpen: boolean;                // Unsharp Masking
  sharpenAmount: number;           // 0.0 -> 2.0
  // Ch.6: Hình thái học
  removeShadow: boolean;           // Background division / Black-hat chiếu sáng không đều
  morphology: 'none' | 'open' | 'close';
  // Ch.7: Phân đoạn & Hình học
  threshold: 'none' | 'otsu' | 'adaptive';
  autoDeskew: boolean;             // Cân thẳng góc nghiêng bằng biến đổi Hough / Projection
  detectTextLines: boolean;        // Tìm khung vùng/dòng chữ (Ch.6.12 + Connected Components)
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DipPipelineResult {
  processedImageData: ImageData;
  histogramBefore: number[];       // 256 bins
  histogramAfter: number[];        // 256 bins
  deskewAngleDeg: number;
  textLineBoxes: BoundingBox[];
  durationMs: number;
}
```

---

## 8. Các quyết định kỹ thuật mặc định (Builder Calls)

1. **Model Gemini mặc định:** `gemini-2.5-flash` (đổi được qua biến môi trường `GEMINI_MODEL`).
2. **Thư viện Crop:** `react-image-crop` kết hợp Canvas API cho crop/rotate.
3. **Kiểm thử:** `Vitest` + `@testing-library/react` (đặc biệt test toán học từng thuật toán XLA với ma trận đầu vào nhỏ biết trước kết quả để đảm bảo đúng công thức giáo trình).
4. **Biểu đồ Histogram:** Vẽ bằng SVG nhẹ tự viết (không cần cài thư viện chart nặng) để hiển thị mượt theo thời gian thực.
