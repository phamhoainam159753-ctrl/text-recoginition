# SmartOCR XLA Web App — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended — supports parallel execution of Wave 1 tasks) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a bilingual (VI/EN) Next.js Web App that preprocesses user images with a from-scratch TypeScript Digital Image Processing (XLA, Chapters 1–7) engine and extracts Vietnamese/English text, handwriting, and tables via a secure Gemini Vision API route, complete with crop/rotate, camera capture, `.txt`/`.md` export, and IndexedDB history.

**Architecture:** Single Next.js App Router (TypeScript + Tailwind CSS) repository split into strictly non-overlapping modules around two frozen contract files (`src/types/ocr.ts` and `src/types/dip.ts`). Wave 0 initializes the repo and contracts; Wave 1 fans out 5 independent subagents in parallel (Backend OCR, XLA/DIP Core Engine, Input & XLA Lab UI, IndexedDB History, Output & Export); Wave 2 wires them into the main workspace and verifies tests and production build.

**Tech Stack:** Next.js (App Router, TypeScript), Tailwind CSS, `@google/genai`, `react-image-crop`, `lucide-react`, Vitest, `@testing-library/react`, `jsdom`, `fake-indexeddb`.

**Spec:** [docs/superpowers/specs/2026-12-16-image-ocr-app-design.md](../specs/2026-12-16-image-ocr-app-design.md)

## Global Constraints

- **Runtime:** Node.js v26.14.0, npm 11.21.3, Windows PowerShell.
- **API Key Security:** `GEMINI_API_KEY` and `GEMINI_MODEL` (default `gemini-2.5-flash`) live strictly in `.env.local` (never `NEXT_PUBLIC_*`) and are only read inside server code (`src/lib/ocr/*`, `src/app/api/ocr/route.ts`).
- **File Limits:** Accepted input MIME types: `image/png`, `image/jpeg`, `image/webp`; max file size `10 * 1024 * 1024` bytes (10MB).
- **XLA Purity:** Every algorithm in `src/lib/dip/*` is implemented directly on pixel arrays (`Uint8Array` / `Uint8ClampedArray`) without external OpenCV/image-processing libraries, and must never mutate input `ImageData` or output `NaN`.
- **UI & i18n:** Default locale `'vi'`, instant toggle to `'en'`, no hardcoded user-facing strings outside `src/lib/i18n/vi.ts` and `en.ts`.
- **Parallelism Rule:** Wave 1 tasks (Tasks 2–6) touch strictly disjoint file paths so 5 subagents can run concurrently without merge conflicts.

## Review Focus

1. **Uniform / all-black / all-white image in XLA algorithms (Gray World, Otsu, CLAHE, Black-hat):** Zero variance or zero channel mean must never produce `NaN` or division-by-zero artifacts; pixels stay valid integers in `[0, 255]`. *(Pinned in Task 3)*
2. **Oversized (>10MB) or unsupported MIME file (`.pdf`, `.svg`, `.txt`):** Rejected cleanly on both client validation and `POST /api/ocr` (`400 INVALID_FILE` / `413 FILE_TOO_LARGE`). *(Pinned in Task 2 & Task 4)*
3. **Missing `GEMINI_API_KEY` on server:** `POST /api/ocr` returns HTTP `500` with `{ errorCode: 'MISSING_API_KEY', message }` without throwing unhandled errors or leaking env details. *(Pinned in Task 2)*
4. **Camera permission denied or missing device:** `CameraModal` catches `NotAllowedError`/`NotFoundError`, shows localized fallback error, and always stops active `MediaStream` tracks on close/unmount. *(Pinned in Task 4)*
5. **History delete/update on non-existent ID or empty query:** `history-db.ts` resolves cleanly without unhandled rejection and `HistoryDrawer` renders empty state. *(Pinned in Task 5)*

---

## Execution Wave Map (Subagent Orchestration)

| Wave | Tasks | Mode | Owned Directories / Files |
|---|---|---|---|
| **Wave 0** | Task 1 | Sequential (1 agent) | Project root config, `.env.example`, `src/types/*`, `src/lib/i18n/*` |
| **Wave 1** | Task 2 (Subagent A) | **Parallel** | `src/lib/ocr/*`, `src/app/api/ocr/route.ts`, `tests/ocr/*` |
| **Wave 1** | Task 3 (Subagent B) | **Parallel** | `src/lib/dip/*`, `tests/dip/*` |
| **Wave 1** | Task 4 (Subagent C) | **Parallel** | `src/lib/image/*`, `src/components/input/*`, `src/components/dip/*`, `tests/image/*` |
| **Wave 1** | Task 5 (Subagent D) | **Parallel** | `src/lib/storage/*`, `src/components/history/*`, `tests/storage/*` |
| **Wave 1** | Task 6 (Subagent E) | **Parallel** | `src/lib/export/*`, `src/components/output/*`, `tests/export/*` |
| **Wave 2** | Task 7 | Sequential (1 agent) | `src/components/layout/Header.tsx`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `README.md` |

---

## Wave 0 — Foundation & Frozen Contracts

### Task 1: Project Scaffold, Frozen Type Contracts & Bilingual i18n

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `postcss.config.mjs`, `.gitignore`, `.env.example`
- Create: `src/types/ocr.ts`, `src/types/dip.ts`
- Create: `src/lib/i18n/vi.ts`, `src/lib/i18n/en.ts`, `src/lib/i18n/index.tsx`
- Test: `tests/i18n/i18n.test.ts`

**Interfaces:**
- Consumes: none (Wave 0 root)
- Produces:
  - `src/types/ocr.ts`: `OcrMode`, `Locale`, `OcrResponse`, `OcrErrorCode`, `OcrErrorResponse`, `OcrHistoryItem`, `ALLOWED_IMAGE_TYPES`, `MAX_IMAGE_SIZE_BYTES`
  - `src/types/dip.ts`: `DipPresetId`, `DipPipelineConfig`, `BoundingBox`, `DipPipelineResult`
  - `src/lib/i18n/index.tsx`: `I18nProvider`, `useI18n(): { locale: Locale; setLocale: (l: Locale) => void; t: (key: I18nKey) => string }`, `I18nKey`

- [ ] **Step 1: Initialize Next.js (TypeScript + Tailwind CSS) project and install dependencies**

Run in workspace root:
- Scaffold Next.js App Router (`src/` dir, TypeScript, Tailwind CSS, ESLint) and install runtime deps: `@google/genai`, `react-image-crop`, `lucide-react`.
- Install dev deps: `vitest`, `@vitejs/plugin-react`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `fake-indexeddb`.
- Add `"test": "vitest run"` and `"test:watch": "vitest"` to `package.json`.
- Create `.env.example` containing `GEMINI_API_KEY=` and `GEMINI_MODEL=gemini-2.5-flash`.
- Create `vitest.config.ts` configured with `jsdom` environment, `@/` path alias pointing to `./src`, and `globals: true`.

- [ ] **Step 2: Create frozen contract files `src/types/ocr.ts` and `src/types/dip.ts`**

Implement exact types from Section 7 of the spec plus constants:
- `ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const`
- `MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024`
- All interfaces (`OcrMode`, `Locale`, `OcrResponse`, `OcrErrorCode`, `OcrErrorResponse`, `OcrHistoryItem`, `DipPresetId`, `DipPipelineConfig`, `BoundingBox`, `DipPipelineResult`).

- [ ] **Step 3: Write failing i18n parity test `tests/i18n/i18n.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { vi } from '@/lib/i18n/vi';
import { en } from '@/lib/i18n/en';

describe('i18n dictionaries', () => {
  it('vi and en have identical key sets with non-empty strings', () => {
    const viKeys = Object.keys(vi).sort();
    const enKeys = Object.keys(en).sort();
    expect(viKeys).toEqual(enKeys);
    for (const k of viKeys) {
      expect((vi as Record<string, string>)[k].trim().length).toBeGreaterThan(0);
      expect((en as Record<string, string>)[k].trim().length).toBeGreaterThan(0);
    }
  });
});
```

- [ ] **Step 4: Run test to verify it fails**

Run: `npx vitest run tests/i18n/i18n.test.ts`  
Expected: FAIL (modules `@/lib/i18n/vi` and `en` not found).

- [ ] **Step 5: Implement `src/lib/i18n/vi.ts`, `src/lib/i18n/en.ts`, and `src/lib/i18n/index.tsx`**

Include complete key sets for: header & mode switch (`quickMode`, `labMode`), dropzone/camera/crop/rotate controls, 5 DIP presets (`original`, `document`, `remove-shadow`, `low-light`, `binarize`), XLA Lab chapter controls (Ch.2/3/5/6/7 labels & tooltips), before/after slider, histogram labels, OCR modes (`auto`, `plain`, `structured`), export buttons, history drawer, and localized error messages (`INVALID_FILE`, `FILE_TOO_LARGE`, `MISSING_API_KEY`, `OCR_FAILED`, camera errors).

- [ ] **Step 6: Run test and verify TypeScript compilation**

Run: `npx vitest run tests/i18n/i18n.test.ts; npx tsc --noEmit`  
Expected: PASS and 0 TypeScript errors.

- [ ] **Step 7: Initialize git repo (if needed) and commit Wave 0**

```powershell
git init; git add .; git commit -m "chore: scaffold Next.js app, frozen contracts, and VI/EN i18n"
```

---

## Wave 1 — Parallel Core Modules (5 Independent Subagents)

> **Parallel Dispatch Note:** Tasks 2, 3, 4, 5, and 6 share ZERO writable files. All 5 subagents can be invoked simultaneously after Task 1 is committed.

### Task 2 (Subagent A): Backend OCR Service & `/api/ocr` Route

**Files:**
- Create: `src/lib/ocr/provider.ts`
- Create: `src/lib/ocr/prompts.ts`
- Create: `src/lib/ocr/gemini-provider.ts`
- Create: `src/app/api/ocr/route.ts`
- Test: `tests/ocr/prompts.test.ts`, `tests/ocr/route.test.ts`

**Interfaces:**
- Consumes: `src/types/ocr.ts` (`OcrMode`, `OcrResponse`, `OcrErrorResponse`, `ALLOWED_IMAGE_TYPES`, `MAX_IMAGE_SIZE_BYTES`)
- Produces:
  - `OcrInput`: `{ buffer: Buffer; mimeType: string; mode: OcrMode }`
  - `OcrProvider`: `{ extractText(input: OcrInput): Promise<OcrResponse> }`
  - `getOcrPrompt(mode: OcrMode): string`
  - `GeminiOcrProvider` implementing `OcrProvider`
  - `POST /api/ocr` accepting `multipart/form-data` (`image: File`, `mode: OcrMode`) and returning `OcrResponse` or `OcrErrorResponse`

- [ ] **Step 1: Write failing tests in `tests/ocr/prompts.test.ts` and `tests/ocr/route.test.ts`**

Test assertions:
- `getOcrPrompt('auto' | 'plain' | 'structured')`: each returns a distinct non-empty prompt; `'structured'` mentions Markdown tables/headings; `'plain'` instructs plain text only; all preserve Vietnamese diacritics verbatim without translating.
- `POST /api/ocr`:
  - Returns `500` `{ errorCode: 'MISSING_API_KEY' }` when `GEMINI_API_KEY` is unset.
  - Returns `400` `{ errorCode: 'INVALID_FILE' }` when `image` is missing or MIME is `application/pdf`.
  - Returns `413` `{ errorCode: 'FILE_TOO_LARGE' }` when file size exceeds `MAX_IMAGE_SIZE_BYTES`.
  - Returns `200` with `{ text, mode, durationMs, model }` when provider mock succeeds.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/ocr`  
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `provider.ts`, `prompts.ts`, `gemini-provider.ts`, and `route.ts`**

- `prompts.ts`: Define crisp system/user OCR prompts for `auto`, `plain`, and `structured` optimized for Vietnamese diacritics, handwriting, complex backgrounds, and multi-column/table layouts.
- `gemini-provider.ts`: Use `GoogleGenAI` from `@google/genai`, default model `process.env.GEMINI_MODEL || 'gemini-2.5-flash'`, pass inline base64 image + prompt, measure `durationMs`, return `OcrResponse`.
- `route.ts`: Check `GEMINI_API_KEY` first, parse `request.formData()`, validate `image` MIME & size against frozen constants, default `mode` to `'auto'` if omitted/invalid, invoke provider (injectable/mockable helper `createOcrProvider()` for clean testing), return structured `NextResponse.json`.

- [ ] **Step 4: Run tests and verify pass**

Run: `npx vitest run tests/ocr`  
Expected: PASS (all OCR unit & route tests green).

- [ ] **Step 5: Commit**

```powershell
git add src/lib/ocr src/app/api/ocr tests/ocr; git commit -m "feat(ocr): add Gemini OCR provider and /api/ocr route"
```

---

### Task 3 (Subagent B): From-Scratch XLA / Digital Image Processing Engine (Chapters 1–7)

**Files:**
- Create: `src/lib/dip/pixel-buffer.ts` (Ch.1)
- Create: `src/lib/dip/color.ts` (Ch.5)
- Create: `src/lib/dip/point.ts` (Ch.2)
- Create: `src/lib/dip/spatial.ts` (Ch.3)
- Create: `src/lib/dip/morphology.ts` (Ch.6)
- Create: `src/lib/dip/segmentation.ts` (Ch.7 + Ch.6.12)
- Create: `src/lib/dip/presets.ts`
- Create: `src/lib/dip/pipeline.ts`
- Test: `tests/dip/dip-algorithms.test.ts`, `tests/dip/pipeline.test.ts`

**Interfaces:**
- Consumes: `src/types/dip.ts` (`DipPresetId`, `DipPipelineConfig`, `BoundingBox`, `DipPipelineResult`)
- Produces:
  - `DIP_PRESETS: Record<Exclude<DipPresetId, 'custom'>, DipPipelineConfig>`
  - `getPresetConfig(id: DipPresetId): DipPipelineConfig`
  - `runDipPipeline(input: ImageData, config: DipPipelineConfig): DipPipelineResult`
  - Pure exported chapter functions for direct unit testing:
    - Ch.1: `cloneImageData`, `rgbaToGray`, `grayToRgba`, `clampByte`
    - Ch.5: `applyGrayWorldWhiteBalance`
    - Ch.2: `computeHistogram`, `applyGammaLut`, `applyClahe`
    - Ch.3: `applyGaussianBlur`, `applyMedianFilter3x3`, `applyUnsharpMask`
    - Ch.6: `erodeGray`, `dilateGray`, `openGray`, `closeGray`, `removeUnevenIllumination`
    - Ch.7: `computeOtsuThreshold`, `applyOtsuThreshold`, `applyAdaptiveThreshold`, `detectCannyEdges`, `estimateDeskewAngle`, `rotateImageDataByAngle`, `detectTextLineBoxes`

- [ ] **Step 1: Write failing mathematical & edge-case tests in `tests/dip/dip-algorithms.test.ts` and `tests/dip/pipeline.test.ts`**

Test assertions (synthetic small matrices where exact ground truth is known):
- **Ch.1 & Ch.5:** `rgbaToGray` converts pure red `(255,0,0)` to `~76`, green `(0,255,0)` to `~150`; `applyGrayWorldWhiteBalance` balances a yellow-tinted image without producing `NaN` on an all-black `(0,0,0)` image.
- **Ch.2:** `computeHistogram` sums to `width * height`; `applyGammaLut` with `gamma = 1.0` is identity and `gamma < 1` brightens midtones; `applyClahe` preserves `[0, 255]` bounds and handles uniform flat image cleanly (no `NaN`).
- **Ch.3:** `applyMedianFilter3x3` removes a single `255` salt-noise pixel surrounded by `0`s; `applyUnsharpMask` increases edge contrast on a step edge.
- **Ch.6:** `erodeGray` shrinks a white 3×3 square to 1×1; `dilateGray` expands a single white pixel to 3×3; `removeUnevenIllumination` flattens a linear brightness gradient while preserving dark text strokes.
- **Ch.7 & Ch.6.12:** `computeOtsuThreshold` on a bimodal image (50% value `30`, 50% value `220`) returns a threshold strictly between `30` and `220` and handles a uniform image without `NaN`; `applyAdaptiveThreshold` outputs only `0` or `255`; `detectTextLineBoxes` finds 2 distinct horizontal bounding boxes on a synthetic 2-line dark-on-light canvas.
- **Pipeline:** `runDipPipeline` does not mutate the input `ImageData`, returns 256-bin `histogramBefore` and `histogramAfter`, `durationMs >= 0`, and executes all 5 presets (`original`, `document`, `remove-shadow`, `low-light`, `binarize`) without error.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/dip`  
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement Ch.1, Ch.5, Ch.2, Ch.3, Ch.6, Ch.7 modules, `presets.ts`, and `pipeline.ts`**

Key implementation rules for speed & correctness in browser:
- Use `Uint8Array` for single-channel grayscale buffers (`width * height`) and `Uint8ClampedArray` for RGBA.
- `applyGammaLut`: precompute 256-entry `Uint8Array` LUT.
- `applyGaussianBlur`: separable 1D horizontal + vertical pass (`[1, 4, 6, 4, 1] / 16` or configurable radius).
- `applyAdaptiveThreshold`: use a 2D Integral Image (`Float64Array`) so local mean over any window size runs in $O(1)$ per pixel.
- `removeUnevenIllumination`: estimate illumination surface via separable morphological closing / wide box-max background approximation, then normalize `clampByte((pixel / max(bg, 1)) * 255)`.
- `estimateDeskewAngle`: scan small angles (`-10°` to `+10°` step `0.5°`) using horizontal projection variance (or edge Hough accumulator) on a downsampled binary buffer so it finishes in <30ms.
- `detectTextLineBoxes`: binarize (Otsu/Adaptive) → invert text to foreground → horizontal dilation (kernel ~`15×3`) to merge characters into lines → 8-connected components → filter noise boxes and return sorted top-to-bottom `BoundingBox[]`.
- `pipeline.ts`: execute in canonical XLA order: `Gray World (Ch.5) → Auto Deskew (Ch.7) → Grayscale/Luminance (Ch.5) → Gamma & CLAHE (Ch.2) → Denoise & Sharpen (Ch.3) → Remove Shadow & Morphology (Ch.6) → Threshold (Ch.7) → Text-Line Boxes (Ch.6.12/Ch.7)`.

- [ ] **Step 4: Run tests and verify pass**

Run: `npx vitest run tests/dip`  
Expected: PASS (all XLA algorithm & pipeline tests green).

- [ ] **Step 5: Commit**

```powershell
git add src/lib/dip tests/dip; git commit -m "feat(dip): implement from-scratch XLA engine (Chapters 1-7)"
```

---

### Task 4 (Subagent C): Image Input, Crop/Rotate, Camera & XLA Lab UI

**Files:**
- Create: `src/lib/image/validation.ts`
- Create: `src/lib/image/canvas-utils.ts`
- Create: `src/components/input/ImageDropzone.tsx`
- Create: `src/components/input/CameraModal.tsx`
- Create: `src/components/input/ImageEditor.tsx`
- Create: `src/components/dip/PresetBar.tsx`
- Create: `src/components/dip/DipLabPanel.tsx`
- Create: `src/components/dip/BeforeAfterSlider.tsx`
- Create: `src/components/dip/HistogramChart.tsx`
- Test: `tests/image/validation.test.ts`, `tests/image/components.test.tsx`

**Interfaces:**
- Consumes:
  - `src/types/ocr.ts` (`ALLOWED_IMAGE_TYPES`, `MAX_IMAGE_SIZE_BYTES`)
  - `src/types/dip.ts` (`DipPresetId`, `DipPipelineConfig`, `BoundingBox`)
  - `src/lib/i18n/index.tsx` (`useI18n`)
- Produces:
  - `validateImageFile(file: File): { valid: true } | { valid: false; errorCode: 'INVALID_FILE' | 'FILE_TOO_LARGE' }`
  - `loadImageToImageData(source: File | Blob, maxDimension?: number): Promise<{ imageData: ImageData; width: number; height: number }>`
  - `rotateImageData90(input: ImageData, direction: 'cw' | 'ccw'): ImageData`
  - `cropImageData(input: ImageData, rect: BoundingBox): ImageData`
  - `imageDataToBlob(imageData: ImageData, mimeType?: string, quality?: number): Promise<Blob>`
  - `createThumbnailDataUrl(imageData: ImageData, maxWidth?: number): string`
  - UI Components: `ImageDropzone`, `CameraModal`, `ImageEditor`, `PresetBar`, `DipLabPanel`, `BeforeAfterSlider`, `HistogramChart`

- [ ] **Step 1: Write failing tests in `tests/image/validation.test.ts` and `tests/image/components.test.tsx`**

Test assertions:
- `validateImageFile`: accepts `image/png`, `image/jpeg`, `image/webp` under 10MB; rejects `application/pdf` with `INVALID_FILE`; rejects 11MB `image/png` with `FILE_TOO_LARGE`.
- `PresetBar`: renders all 5 presets and calls `onSelectPreset('remove-shadow')` on click.
- `HistogramChart`: renders SVG paths for `histogramBefore` and `histogramAfter` (256 bins) without crashing on empty arrays.
- `CameraModal`: when `navigator.mediaDevices.getUserMedia` rejects with `NotAllowedError`, displays localized error message and does not crash.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/image`  
Expected: FAIL.

- [ ] **Step 3: Implement `validation.ts`, `canvas-utils.ts`, input components, and DIP UI components**

- `ImageDropzone`: supports drag-and-drop, file `<input>`, global `paste` event (`Ctrl+V` / `Cmd+V`), and button to open `CameraModal`.
- `CameraModal`: requests rear camera (`facingMode: 'environment'`), renders live `<video>`, captures frame to `Blob`, stops all tracks on close/unmount, handles denied/missing camera with fallback file input.
- `ImageEditor`: uses `react-image-crop` for optional crop mode + 90° left/right rotate controls.
- `PresetBar`: 5 quick-preset pills (`original`, `document`, `remove-shadow`, `low-light`, `binarize`).
- `DipLabPanel`: grouped by textbook chapters (`Ch.5 Color`, `Ch.2 Point`, `Ch.3 Spatial`, `Ch.6 Morphology`, `Ch.7 Segmentation`) with toggles/sliders emitting updated `DipPipelineConfig`.
- `BeforeAfterSlider`: split-screen range slider comparing original vs. processed canvas URL, plus optional SVG overlay drawing `textLineBoxes`.
- `HistogramChart`: lightweight inline SVG drawing normalized before (muted gray) and after (accent blue) 256-bin histograms.

- [ ] **Step 4: Run tests and verify pass**

Run: `npx vitest run tests/image`  
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/image src/components/input src/components/dip tests/image; git commit -m "feat(ui): add image input, camera, crop/rotate, and XLA Lab UI"
```

---

### Task 5 (Subagent D): IndexedDB History Storage & HistoryDrawer

**Files:**
- Create: `src/lib/storage/history-db.ts`
- Create: `src/components/history/HistoryDrawer.tsx`
- Test: `tests/storage/history-db.test.ts`

**Interfaces:**
- Consumes: `src/types/ocr.ts` (`OcrHistoryItem`), `src/lib/i18n/index.tsx` (`useI18n`)
- Produces:
  - `saveHistoryItem(item: OcrHistoryItem): Promise<void>`
  - `listHistoryItems(query?: string): Promise<OcrHistoryItem[]>` (newest `createdAt` first; case-insensitive substring filter on `text` and `fileName`)
  - `updateHistoryText(id: string, text: string): Promise<void>`
  - `deleteHistoryItem(id: string): Promise<void>`
  - `clearHistory(): Promise<void>`
  - `HistoryDrawer` props: `{ isOpen: boolean; items: OcrHistoryItem[]; onClose: () => void; onSelect: (item: OcrHistoryItem) => void; onDelete: (id: string) => void; onClearAll: () => void; searchQuery: string; onSearchChange: (q: string) => void }`

- [ ] **Step 1: Write failing tests in `tests/storage/history-db.test.ts`**

Import `fake-indexeddb/auto` at top of test file. Test assertions:
- `saveHistoryItem` + `listHistoryItems()` returns items sorted descending by `createdAt`.
- `listHistoryItems('hóa đơn')` filters by Vietnamese text or filename case-insensitively.
- `updateHistoryText(id, 'new text')` persists updated text; calling on a non-existent ID resolves cleanly without throwing.
- `deleteHistoryItem(id)` removes the record; calling on a non-existent ID resolves cleanly.
- `clearHistory()` empties the store.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/storage`  
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/storage/history-db.ts` and `src/components/history/HistoryDrawer.tsx`**

- Use IndexedDB database `'smart-ocr-xla-db'` (v1), object store `'history'` with `keyPath: 'id'` and index `'createdAt'`.
- `HistoryDrawer`: slide-over panel with search bar, item cards showing thumbnail, filename, timestamp, preset badge, text preview, click-to-load, delete button, clear-all confirmation, and clean empty state.

- [ ] **Step 4: Run tests and verify pass**

Run: `npx vitest run tests/storage`  
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/storage src/components/history tests/storage; git commit -m "feat(history): add IndexedDB persistence and HistoryDrawer"
```

---

### Task 6 (Subagent E): Result Panel & Text Export (`.txt` / `.md` / Clipboard)

**Files:**
- Create: `src/lib/export/text-export.ts`
- Create: `src/components/output/ExportToolbar.tsx`
- Create: `src/components/output/ResultPanel.tsx`
- Test: `tests/export/text-export.test.ts`, `tests/export/result-panel.test.tsx`

**Interfaces:**
- Consumes: `src/types/ocr.ts` (`OcrMode`), `src/lib/i18n/index.tsx` (`useI18n`)
- Produces:
  - `countWords(text: string): number`
  - `buildExportFilename(originalName: string, ext: 'txt' | 'md'): string`
  - `copyTextToClipboard(text: string): Promise<boolean>`
  - `downloadTextFile(text: string, filename: string, ext: 'txt' | 'md'): void`
  - `ExportToolbar` props: `{ mode: OcrMode; onModeChange: (m: OcrMode) => void; text: string; fileName: string; disabled?: boolean }`
  - `ResultPanel` props: `{ text: string; onTextChange: (val: string) => void; mode: OcrMode; onModeChange: (m: OcrMode) => void; fileName: string; isLoading: boolean; error: string | null; dipDurationMs?: number; ocrDurationMs?: number }`

- [ ] **Step 1: Write failing tests in `tests/export/text-export.test.ts` and `tests/export/result-panel.test.tsx`**

Test assertions:
- `countWords('Xin chào thế giới') === 4`; `countWords('   ') === 0`.
- `buildExportFilename('hoa-don.jpg', 'md') === 'hoa-don.md'`; `buildExportFilename('', 'txt') === 'ocr-result.txt'`.
- `ResultPanel`: renders editable textarea bound to `text`, shows loading indicator when `isLoading=true`, displays error banner when `error` is set, and disables Copy/Download buttons when `text` is empty.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/export`  
Expected: FAIL.

- [ ] **Step 3: Implement `text-export.ts`, `ExportToolbar.tsx`, and `ResultPanel.tsx`**

- `downloadTextFile`: creates UTF-8 Blob (`text/plain;charset=utf-8` or `text/markdown;charset=utf-8`), triggers anchor download, and revokes Object URL.
- `ExportToolbar`: OCR mode selector (`auto` / `plain` / `structured`), Copy button with 2-second "Copied" feedback state, Download `.txt` and `.md` buttons.
- `ResultPanel`: clean editor textarea, word & character counter, XLA/OCR timing badges.

- [ ] **Step 4: Run tests and verify pass**

Run: `npx vitest run tests/export`  
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/export src/components/output tests/export; git commit -m "feat(output): add editable ResultPanel and .txt/.md export"
```

---

## Wave 2 — Integration, Polish & Full Verification

### Task 7: Workspace Integration, Header, Responsive Layout & End-to-End Verification

**Files:**
- Create: `src/components/layout/Header.tsx`
- Modify: `src/app/layout.tsx`
- Modify: `src/app/page.tsx`
- Modify: `src/app/globals.css`
- Create: `README.md`

**Interfaces:**
- Consumes: All modules produced in Tasks 1–6 (`I18nProvider`, `runDipPipeline`, `DIP_PRESETS`, `ImageDropzone`, `CameraModal`, `ImageEditor`, `PresetBar`, `DipLabPanel`, `BeforeAfterSlider`, `HistogramChart`, `HistoryDrawer`, `ResultPanel`, `history-db`, `/api/ocr`).
- Produces: Complete runnable Next.js application.

- [ ] **Step 1: Implement `src/components/layout/Header.tsx` and update `src/app/layout.tsx` & `src/app/globals.css`**

- `Header`: brand logo/title, mode toggle (**Quick Mode** vs. **XLA Lab Mode**), History button with count badge, and **VI / EN** language switcher.
- `layout.tsx`: wrap children in `<I18nProvider>`, set Vietnamese-friendly sans-serif font (`Inter` / `Be Vietnam Pro` via `next/font/google`) and page metadata.

- [ ] **Step 2: Wire complete interactive flow in `src/app/page.tsx`**

- Manage state: `rawImageData`, `workingImageData` (after crop/rotate), `dipConfig`, `dipResult`, `showTextBoxes`, `isLabMode`, `ocrMode`, `resultText`, `isOcrLoading`, `ocrError`, `historyItems`, `activeHistoryId`, `isHistoryOpen`.
- Re-run `runDipPipeline` (debounced ~80ms on slider changes) whenever `workingImageData` or `dipConfig` changes; render `BeforeAfterSlider` and `HistogramChart` from `dipResult`.
- On **Recognize Text (OCR)**: export `dipResult.processedImageData` (or `workingImageData` if `original`) via `imageDataToBlob`, POST `FormData` to `/api/ocr`, populate `resultText`, and auto-save a new `OcrHistoryItem` (with compressed thumbnail) to IndexedDB.
- Editing `resultText` when an item is active updates the saved history entry via `updateHistoryText`.
- Selecting a history item restores its text, filename, and metadata into the editor.

- [ ] **Step 3: Write concise `README.md`**

Include setup steps (`npm install`, copy `.env.example` to `.env.local` and set `GEMINI_API_KEY`, `npm run dev`, `npm test`) and link to `docs/BAO_CAO_Y_TUONG_VA_DINH_HUONG.md`.

- [ ] **Step 4: Run full verification suite (tests + typecheck + production build)**

Run:
```powershell
npx vitest run; npx tsc --noEmit; npm run build
```
Expected: All test suites PASS, 0 TypeScript errors, Next.js production build succeeds cleanly.

- [ ] **Step 5: Commit Wave 2**

```powershell
git add src/components/layout src/app README.md; git commit -m "feat: integrate SmartOCR XLA workspace and verify build"
```
