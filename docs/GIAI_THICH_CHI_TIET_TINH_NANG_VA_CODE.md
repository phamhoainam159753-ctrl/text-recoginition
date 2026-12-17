# Giải thích Chi tiết Từng Tính năng, Cách Xây dựng & Kiến thức Áp dụng (Kèm Code Mẫu)

Tài liệu này giải thích cặn kẽ **cách thiết kế, kiến thức chuyên môn đã áp dụng (đặc biệt là 7 chương môn Xử lý Ảnh số — XLA)** và **trích dẫn trực tiếp các đoạn mã nguồn thực tế** đang chạy trong ứng dụng **SmartOCR XLA**, phục vụ trực tiếp cho việc bảo vệ đồ án và trả lời câu hỏi vấn đáp kỹ thuật.

---

## 1. Tính năng Tiếp nhận & Chuẩn hóa Ảnh đầu vào (Input & Geometry)

### Mục đích & Cách làm
Người dùng có thể đưa ảnh vào từ 3 nguồn thực tế: kéo-thả/chọn file (`ImageDropzone.tsx`), dán trực tiếp từ clipboard `Ctrl+V`, hoặc chụp qua camera WebRTC (`CameraModal.tsx`). Trước khi chạy các thuật toán XLA, ứng dụng cung cấp trình chỉnh sửa hình học (`ImageEditor.tsx`) để **xoay 90°** và **cắt vùng chứa văn bản (Crop)**.

### Kiến thức áp dụng
- **Kiểm soát dữ liệu đầu vào:** Xác thực đúng định dạng ảnh (`image/png`, `image/jpeg`, `image/webp`) và giới hạn dung lượng `≤ 10 MB` (`src/lib/image/validation.ts`) để tránh tràn bộ nhớ trình duyệt khi giải mã ma trận pixel.
- **Chuẩn hóa hình học trên HTML5 Canvas:** Cắt bỏ phần nền thừa (mặt bàn, viền sách) giúp các thuật toán thống kê toàn ảnh như **Histogram**, **Otsu** và **Gray World** chỉ tính toán trên đúng vùng chứa chữ, tránh bị sai lệch ngưỡng.

### Code mẫu thực tế (`src/lib/image/validation.ts`)
```ts
export function validateImageFile(file: File): ImageValidationResult {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return { valid: false, errorCode: 'INVALID_FILE' };
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return { valid: false, errorCode: 'FILE_TOO_LARGE' };
  }
  return { valid: true };
}
```

---

## 2. Tính năng Cốt lõi: Tầng Tiền xử lý Ảnh số XLA Engine (Tự cài đặt Chương 1–7)

Toàn bộ thuật toán XLA được **tự cài đặt bằng TypeScript thuần trên mảng pixel `ImageData`**, hoàn toàn **không gọi hàm hộp đen của OpenCV hay thư viện XLA ngoài**.

### 2.1. Chương 1 — Biểu diễn Ảnh số & Chống tràn mức xám (`src/lib/dip/pixel-buffer.ts`)
- **Kiến thức áp dụng:** Ảnh màu trên Canvas là mảng `Uint8ClampedArray` 4 kênh (R, G, B, A). Để xử lý nhanh và chuẩn toán học, ta chuyển về ma trận 1 kênh mức xám `Uint8Array` (giá trị `0..255`), đồng thời luôn dùng `clampByte()` để chống tràn số khi cộng/nhân cường độ sáng.

### 2.2. Chương 5 — Cân bằng trắng Gray World & Chuyển ảnh xám cảm nhận (`src/lib/dip/color.ts`)
- **Vấn đề thực tế:** Ảnh chụp trang sách dưới đèn vàng hoặc giấy cũ thường bị ám màu, làm sai lệch độ tương phản khi tách chữ.
- **Kiến thức áp dụng:** Thuật toán **Thế giới xám (Gray World Assumption)** giả định trung bình màu của một cảnh tự nhiên là màu xám trung tính. Hệ thống tính trung bình 3 kênh $(\bar{R}, \bar{G}, \bar{B})$, tính mức xám chung $avg = (\bar{R}+\bar{G}+\bar{B})/3$, rồi nhân hệ số hiệu chỉnh cho từng pixel. Khi chuyển sang ảnh xám, dùng công thức độ sáng cảm nhận mắt người: $Y = 0.299R + 0.587G + 0.114B$.

**Code mẫu thực tế (`src/lib/dip/color.ts`):**
```ts
export function applyGrayWorldWhiteBalance(imageData: ImageData): ImageData {
  const { data, width, height } = imageData;
  const count = width * height;
  if (count === 0) return cloneImageData(imageData);

  let sumR = 0, sumG = 0, sumB = 0;
  for (let i = 0; i < count; i++) {
    const offset = i * 4;
    sumR += data[offset];
    sumG += data[offset + 1];
    sumB += data[offset + 2];
  }

  const meanR = sumR / count, meanG = sumG / count, meanB = sumB / count;
  const avgGray = (meanR + meanG + meanB) / 3;
  const scaleR = avgGray > 0 && meanR > 0 ? avgGray / meanR : 1;
  const scaleG = avgGray > 0 && meanG > 0 ? avgGray / meanG : 1;
  const scaleB = avgGray > 0 && meanB > 0 ? avgGray / meanB : 1;

  const out = new Uint8ClampedArray(data.length);
  for (let i = 0; i < count; i++) {
    const offset = i * 4;
    out[offset] = clampByte(data[offset] * scaleR);
    out[offset + 1] = clampByte(data[offset + 1] * scaleG);
    out[offset + 2] = clampByte(data[offset + 2] * scaleB);
    out[offset + 3] = data[offset + 3];
  }
  return createImageData(out, width, height);
}
```

### 2.3. Chương 2 — Xử lý Điểm ảnh: Histogram, Gamma LUT & CLAHE (`src/lib/dip/point.ts`)
- **Vấn đề thực tế:** Ảnh chụp thiếu sáng hoặc ngược sáng có dải mức xám bị dồn cục, chữ bị chìm vào nền.
- **Kiến thức áp dụng:**
  - **Biến đổi Gamma bằng Bảng tra (LUT — Lookup Table):** Thay vì tính lũy thừa $s = 255 \cdot (r/255)^\gamma$ hàng triệu lần cho từng pixel, ta tính trước đúng 256 giá trị vào mảng `lut[0..255]` rồi ánh xạ tức thì trong $O(1)$.
  - **CLAHE (Contrast Limited Adaptive Histogram Equalization):** Chia ảnh thành lưới ô cục bộ (`8×8`), cắt ngọn Histogram tại ngưỡng `clipLimit` để không khuếch đại nhiễu vùng nền trắng, sau đó **nội suy song tuyến (Bilinear Interpolation)** giữa 4 ô lân cận để ảnh mượt mà không bị ranh giới ô vuông.

**Code mẫu thực tế (`src/lib/dip/point.ts`):**
```ts
export function applyGammaLut(gray: Uint8Array, gamma: number): Uint8Array {
  const safeGamma = Number.isFinite(gamma) && gamma > 0 ? gamma : 1.0;
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    lut[i] = clampByte(255 * Math.pow(i / 255, safeGamma));
  }

  const out = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) {
    out[i] = lut[gray[i]];
  }
  return out;
}
```

### 2.4. Chương 3 — Lọc Miền Không gian: Gaussian, Median 3×3 & Unsharp Masking (`src/lib/dip/spatial.ts`)
- **Vấn đề thực tế:** Ảnh chụp bằng điện thoại trong điều kiện thiếu sáng có nhiễu hạt (nhiễu muối tiêu / nhiễu cảm biến) hoặc bị nhòe nhẹ do rung tay.
- **Kiến thức áp dụng:**
  - **Tích chập tách biến (Separable Gaussian Blur):** Tách nhân 2D $3\times3$ thành 2 lần quét 1D (ngang rồi dọc) để giảm độ phức tạp tính toán.
  - **Lọc Trung vị (Median Filter 3×3):** Sắp xếp 9 pixel lân cận và lấy phần tử giữa (`win[4]`), loại bỏ nhiễu đốm mà vẫn giữ được độ sắc của cạnh chữ tốt hơn lọc trung bình.
  - **Làm sắc nét (Unsharp Masking):** Trừ đi bản làm mờ để tách lấy thành phần chi tiết biên cao tần, sau đó cộng lại theo hệ số cường độ $k$: $I_{sharp} = I + k \cdot (I - I_{blur})$.

**Code mẫu thực tế (`src/lib/dip/spatial.ts`):**
```ts
export function applyUnsharpMask(
  gray: Uint8Array,
  width: number,
  height: number,
  amount = 1.0
): Uint8Array {
  if (width <= 0 || height <= 0 || gray.length === 0) return new Uint8Array(0);

  const safeAmount = Number.isFinite(amount) && amount >= 0 ? amount : 0;
  const blurred = applyGaussianBlur(gray, width, height);
  const out = new Uint8Array(gray.length);

  for (let i = 0; i < gray.length; i++) {
    const detail = gray[i] - blurred[i];
    out[i] = clampByte(gray[i] + safeAmount * detail);
  }
  return out;
}
```

### 2.5. Chương 6 — Xử lý Hình thái học: Co/Giãn, Mở/Đóng & Khử bóng đổ (`src/lib/dip/morphology.ts`)
- **Vấn đề thực tế:** Ảnh chụp sách hay bị **bóng tay / ánh sáng loang lổ** khiến một góc sáng trắng, góc kia xám tối — nếu phân ngưỡng toàn cục sẽ bị mất chữ ở góc tối hoặc đen mảng lớn.
- **Kiến thức áp dụng:**
  - Cài đặt phép **Co (`erodeGray` — lọc min)** và **Giãn (`dilateGray` — lọc max)** tách biến (ngang + dọc) để đạt tốc độ cao trên trình duyệt; kết hợp thành **Mở (`openGray`)** để xóa nhiễu chấm trắng li ti và **Đóng (`closeGray`)** để nối nét chữ bị đứt.
  - **Khử chiếu sáng không đều (`removeUnevenIllumination`):** Dùng phần tử cấu trúc kích thước lớn (`kernelSize = 31`) chạy phép Đóng (với nền sáng) hoặc Mở (với nền tối) để ước lượng riêng **mặt nền chiếu sáng loang lổ**, sau đó trừ ảnh gốc khỏi nền ước lượng để đưa toàn trang giấy về độ sáng đồng đều.

**Code mẫu thực tế (`src/lib/dip/morphology.ts`):**
```ts
export function removeUnevenIllumination(
  gray: Uint8Array,
  width: number,
  height: number,
  kernelSize = 31
): Uint8Array {
  if (width <= 0 || height <= 0 || gray.length === 0) return new Uint8Array(0);

  let sum = 0;
  for (let i = 0; i < gray.length; i++) sum += gray[i];
  const mean = sum / gray.length;

  const out = new Uint8Array(gray.length);
  if (mean < 100) {
    // Ảnh nền tối: ước lượng nền tối bằng phép Mở (Opening)
    const bg = openGray(gray, width, height, kernelSize);
    for (let i = 0; i < gray.length; i++) {
      out[i] = clampByte(gray[i] - bg[i] + mean);
    }
  } else {
    // Ảnh trang giấy sáng: ước lượng nền giấy bằng phép Đóng (Closing)
    const bg = closeGray(gray, width, height, kernelSize);
    for (let i = 0; i < gray.length; i++) {
      out[i] = clampByte(255 - (bg[i] - gray[i]));
    }
  }
  return out;
}
```

### 2.6. Chương 7 & Chương 6.12 — Phân đoạn Ảnh: Otsu, Adaptive Threshold (Integral Image), Deskew & Khoanh dòng chữ (`src/lib/dip/segmentation.ts`)
- **Kiến thức áp dụng:**
  - **Ngưỡng tự động Otsu (`computeOtsuThreshold`):** Duyệt 256 mức ngưỡng để cực đại hóa phương sai liên lớp $\sigma_B^2(t) = \omega_0(t)\omega_1(t)[\mu_0(t)-\mu_1(t)]^2$, tự động tách chữ và nền.
  - **Ngưỡng thích nghi dùng Ảnh tích phân (`applyAdaptiveThreshold`):** Với ảnh ánh sáng không đều, mỗi pixel so sánh với trung bình cửa sổ `15×15` xung quanh nó. Nhờ tiền tính mảng **Ảnh tích phân (Integral Image / Summed-Area Table)**, việc tính tổng vùng `15×15` cho mỗi pixel chỉ tốn **4 phép cộng/trừ $O(1)$** thay vì 225 phép lặp!
  - **Cân thẳng trang nghiêng (`estimateDeskewAngle` + `rotateImageDataByAngle`):** Quét góc nghiêng nhỏ và tối ưu hóa phương sai chiếu ngang (horizontal projection) để xoay thẳng dòng chữ.
  - **Phát hiện vùng dòng chữ (`detectTextLineBoxes` — Chương 6.12):** Nhị phân hóa chữ, sau đó **giãn mạnh theo phương ngang (`hRadius = 7`) và nhẹ theo phương dọc (`vRadius = 1`)** để nối các ký tự rời rạc thành từng dải dòng chữ liên thông, rồi trích xuất khung bao (Bounding Box) bằng thuật toán loang BFS 4/8-lân cận.

**Code mẫu thực tế — Ngưỡng thích nghi dùng Integral Image (`src/lib/dip/segmentation.ts`):**
```ts
const stride = width + 1;
const integral = new Float64Array(stride * (height + 1));

for (let y = 0; y < height; y++) {
  let rowSum = 0;
  const srcRow = y * width, dstRow = (y + 1) * stride, prevRow = y * stride;
  for (let x = 0; x < width; x++) {
    rowSum += gray[srcRow + x];
    integral[dstRow + x + 1] = integral[prevRow + x + 1] + rowSum;
  }
}

for (let y = 0; y < height; y++) {
  const y0 = Math.max(0, y - half), y1 = Math.min(height - 1, y + half);
  for (let x = 0; x < width; x++) {
    const x0 = Math.max(0, x - half), x1 = Math.min(width - 1, x + half);
    const count = (x1 - x0 + 1) * (y1 - y0 + 1);
    const sum =
      integral[(y1 + 1) * stride + (x1 + 1)] -
      integral[y0 * stride + (x1 + 1)] -
      integral[(y1 + 1) * stride + x0] +
      integral[y0 * stride + x0];
    out[y * width + x] = gray[y * width + x] > (sum / count) - c ? 255 : 0;
  }
}
```

### 2.7. Kết nối trực quan: Preset 1 chạm, Phòng thí nghiệm XLA & Histogram
- **Cách làm:** `runDipPipeline()` (`src/lib/dip/pipeline.ts`) chạy tuần tự 8 bước theo đúng thứ tự chuẩn (Màu → Deskew → Gamma/CLAHE → Lọc nhiễu/Nét → Hình thái học → Phân ngưỡng → Khoanh dòng chữ) và trả về `histogramBefore`, `histogramAfter`, `deskewAngleDeg`, `textLineBoxes`, `durationMs`.
- **Giá trị học thuật:** Giao diện `BeforeAfterSlider.tsx` và `HistogramChart.tsx` giúp giảng viên thấy ngay sự dịch chuyển phân bố mức xám trên đồ thị SVG khi bật từng thuật toán.

---

## 3. Tính năng Nhận diện Văn bản Đa động cơ (3 Engine Offline + 1 Engine Online)

### 3.1. Bộ tách dòng chữ kết nối XLA với Chữ viết tay (`src/lib/ocr/line-cropper.ts`)
- **Tại sao phải tự viết file này?** Các mô hình chữ viết tay (`VietOCR`, `TrOCR`) **chỉ đọc được ảnh 1 dòng chữ đơn lẻ**, không tự đọc được nguyên trang giấy. Ta dùng trực tiếp hàm `detectTextLineBoxes()` (Chương 6.12) để tự động tách trang giấy thành từng ảnh dòng chữ có lề đệm `4px` (giữ trọn dấu mũ/dấu nặng tiếng Việt).

**Code mẫu thực tế (`src/lib/ocr/line-cropper.ts`):**
```ts
const gray = rgbaToGray(imageData);
const rawBoxes = detectTextLineBoxes(gray, width, height);

const boxes: BoundingBox[] =
  rawBoxes.length > 0
    ? [...rawBoxes].sort((a, b) => a.y - b.y || a.x - b.x)
    : [{ x: 0, y: 0, width, height }];
```

### 3.2. Nhận diện Chữ viết tay Tiếng Việt Offline — VietOCR ONNX (`src/lib/ocr/offline-vietocr.ts`)
- **Cách làm:** Dùng `onnxruntime-web` chạy 2 mạng nơ-ron định dạng ONNX (`encoder_fp16.onnx` và `decoder_fp16.onnx`) ngay trên WebAssembly của trình duyệt. Mỗi dòng ảnh sau khi cắt bởi `line-cropper.ts` được chuẩn hóa chiều cao về `32px`, đưa vào Encoder để trích xuất đặc trưng `memory`, rồi Decoder giải mã tự hồi quy từng ký tự dựa trên từ điển `vocab.txt` (233 ký tự tiếng Việt có dấu) cho đến khi gặp token `<eos>`.

**Code mẫu thực tế (`src/lib/ocr/offline-vietocr.ts`):**
```ts
const imageTensor = lineCanvasToTensor(canvas); // [1, 3, 32, targetWidth]
const encOut = await resources.encoder.run({ image: imageTensor });
const memory = encOut.memory;

const tokens: bigint[] = [SOS_TOKEN_ID];
for (let step = 0; step < MAX_DECODE_STEPS; step += 1) {
  const tokenTensor = new ort.Tensor('int64', BigInt64Array.from(tokens), [tokens.length, 1]);
  const decOut = await resources.decoder.run({ tokens: tokenTensor, memory });
  const nextId = BigInt(argmax(decOut.logits.data as Float32Array));
  if (nextId === EOS_TOKEN_ID) break;
  tokens.push(nextId);
}
```

### 3.3. Nhận diện Chữ in Offline — Tesseract.js (`src/lib/ocr/offline-tesseract.ts`)
- **Cách làm:** Đóng gói sẵn `worker.min.js`, WASM LSTM và dữ liệu ngôn ngữ `vie.traineddata.gz` + `eng.traineddata.gz` tại `public/tesseract/` để không phụ thuộc CDN ngoài khi mất mạng; tái sử dụng Worker để tăng tốc từ lần nhận diện thứ 2.

### 3.4. Nhận diện Chữ viết tay Tiếng Anh Offline — TrOCR (`src/lib/ocr/offline-trocr.ts`)
- **Cách làm:** Dùng `@huggingface/transformers` chạy mô hình `Xenova/trocr-small-handwritten` kết hợp với từng dòng cắt từ `line-cropper.ts`. Trình duyệt tự lưu model vào Cache API sau lần tải đầu tiên.

### 3.5. Nhận diện AI Vision Online & Cơ chế Fallback (`src/lib/ocr/gemini-provider.ts`, `src/app/api/ocr/route.ts`)
- **Cách làm:** Gọi Gemini Vision API ở phía server (Next.js API Route) để giữ bí mật `GEMINI_API_KEY`. Tích hợp danh sách model dự phòng (`gemini-3.5-flash-lite` → `gemini-3-flash-preview` → `gemini-3.5-flash`) để tự động chuyển hướng nếu gặp lỗi quá tải `503`/`429`/`404`. Nếu trình duyệt mất mạng giữa chừng, frontend tự fallback về `Tesseract Offline`.

---

## 4. Lưu trữ Lịch sử Cục bộ (IndexedDB) & Xuất Kết quả

- **Lịch sử (`src/lib/storage/history-db.ts`):** Dùng **IndexedDB** (`smart-ocr-xla-db`, object store `history`, index `createdAt`) thay cho `localStorage` (vốn giới hạn ~5 MB và chỉ lưu chuỗi), giúp lưu được hàng trăm lịch sử kèm ảnh thu nhỏ (thumbnail) nén và tìm kiếm tức thì ngay trên máy người dùng.
- **Xuất kết quả (`src/lib/export/text-export.ts`, `ResultPanel.tsx`):** Cho phép sửa trực tiếp văn bản nhận diện được, sao chép nhanh hoặc tải xuống định dạng `.txt` / `.md`.

---

## 5. Bảo mật Access PIN, PWA Offline & Khởi chạy 1 chạm

### 5.1. Cổng PIN tùy chọn (`src/lib/auth/pin.ts`)
- **Kiến thức áp dụng:** Chỉ kích hoạt khi dùng chế độ Online (bảo vệ quota Gemini API). Mã PIN được băm bằng **SHA-256** và so sánh bằng **`crypto.timingSafeEqual`** để chống tấn công dò thời gian (timing attack).

**Code mẫu thực tế (`src/lib/auth/pin.ts`):**
```ts
const candidateHash = crypto.createHash('sha256').update(trimmedCandidate).digest();
const configuredHash = crypto.createHash('sha256').update(configured).digest();
return crypto.timingSafeEqual(candidateHash, configuredHash);
```

### 5.2. PWA Offline (`public/sw.js`, `src/app/manifest.ts`)
- **Cách làm:** Service Worker (`smart-ocr-xla-v3`) precache trang chủ, bộ Tesseract và từ điển VietOCR, áp dụng chiến lược **Cache-First** cho `/_next/static/`, `/tesseract/`, `/models/`, `/ort/` và **Network-First fallback Cache** cho trang HTML, giúp mở app được cả khi ngắt mạng hoàn toàn.

### 5.3. Khởi chạy 1 chạm trên Windows (`Mo-SmartOCR.vbs` + `scripts/launch-local.ps1`)
- **Cách làm:** Nhấp đúp `Mo-SmartOCR.vbs` sẽ tự kiểm tra Node.js (hỗ trợ cài qua `winget` nếu thiếu), tự chạy `npm install` + `npm run build` ở lần đầu tiên, bật server production chạy ngầm trên port `3000` và mở trình duyệt Edge/Chrome ở chế độ cửa sổ ứng dụng (`--app=http://localhost:3000`).
