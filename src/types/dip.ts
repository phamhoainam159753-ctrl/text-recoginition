export type DipPresetId =
  | 'original'
  | 'document'
  | 'remove-shadow'
  | 'low-light'
  | 'binarize'
  | 'custom';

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
