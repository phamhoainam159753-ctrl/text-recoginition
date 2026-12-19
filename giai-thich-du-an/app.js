(() => {
  const PIPELINE_STEPS = [
    {
      num: 'Bước 0',
      name: 'Histogram gốc',
      chapter: 'Ch.2 (CT 2.11)',
      file: 'src/lib/dip/pipeline.ts → point.ts',
      input: 'ImageData đầu vào (RGBA 4 kênh)',
      action:
        'Chuyển ảnh đầu vào sang mảng mức xám 1 kênh Uint8Array bằng rgbaToGray() rồi tính phân bố 256 mức xám bằng computeHistogram() để lưu làm histogramBefore.',
      output: 'histogramBefore[0..255] + bản sao ảnh làm việc (workingRgba).',
    },
    {
      num: 'Bước 1',
      name: 'Cân bằng trắng',
      chapter: 'Ch.5 (CT 5.5)',
      file: 'src/lib/dip/color.ts',
      input: 'workingRgba (nếu config.whiteBalance = true)',
      action:
        'Chạy applyGrayWorldWhiteBalance(): tính trung bình 3 kênh R, G, B toàn ảnh, tính avgGray = (meanR + meanG + meanB)/3, sau đó nhân từng kênh với hệ số scale = avgGray / meanChannel và clampByte().',
      output: 'Ảnh màu đã giảm ám vàng/xanh do đèn phòng hoặc giấy cũ.',
    },
    {
      num: 'Bước 2',
      name: 'Auto Deskew',
      chapter: 'Ch.7 (CT 7.4)',
      file: 'src/lib/dip/segmentation.ts',
      input: 'preDeskewGray = rgbaToGray(workingRgba)',
      action:
        'Chạy estimateDeskewAngle() tối ưu hóa phương sai chiếu ngang để tìm góc nghiêng nhỏ. Nếu |deskewAngleDeg| ≥ 0.01°, xoay ảnh bằng rotateImageDataByAngle().',
      output: 'Ảnh thẳng hàng ngang + giá trị deskewAngleDeg.',
    },
    {
      num: 'Bước 3',
      name: 'Ảnh xám Y',
      chapter: 'Ch.1 & Ch.5 (CT 5.3)',
      file: 'src/lib/dip/pixel-buffer.ts',
      input: 'workingRgba (khi có ít nhất 1 phép xử lý xám)',
      action:
        'Lấy ma trận mức xám 1 kênh theo độ sáng cảm nhận mắt người Y = 0.299R + 0.587G + 0.114B. Nếu không có phép xử lý xám nào bật, giữ nguyên workingRgba và bỏ qua các bước 4–7.',
      output: 'Mảng 1 kênh gray: Uint8Array (0..255).',
    },
    {
      num: 'Bước 4',
      name: 'Gamma & CLAHE',
      chapter: 'Ch.2 (CT 2.11, 2.14)',
      file: 'src/lib/dip/point.ts',
      input: 'gray + config.gamma / config.clahe / config.claheClipLimit',
      action:
        'Nếu |gamma - 1.0| > 1e-3 thì tra bảng LUT 256 phần tử bằng applyGammaLut(). Nếu clahe bật thì chia lưới 8×8 ô, cắt ngọn Histogram tại clipLimit, phân phối lại phần dư và nội suy song tuyến giữa các ô.',
      output: 'Ảnh xám sáng đều hơn, tương phản cục bộ rõ nét.',
    },
    {
      num: 'Bước 5',
      name: 'Khử nhiễu & Nét',
      chapter: 'Ch.3 (CT 3.4, 3.5, 3.10)',
      file: 'src/lib/dip/spatial.ts',
      input: 'gray + config.denoise / config.sharpenAmount',
      action:
        'Khử nhiễu bằng applyGaussianBlur() (tích chập tách biến) hoặc applyMedianFilter3x3() (lấy phần tử giữa win[4] trong 9 lân cận). Nếu sharpen bật thì chạy applyUnsharpMask(): I_sharp = I + k · (I - I_blur).',
      output: 'Ảnh giảm nhiễu hạt và rõ biên nét chữ.',
    },
    {
      num: 'Bước 6',
      name: 'Khử bóng & Hình thái',
      chapter: 'Ch.6 (CT 6.2, 6.4, 6.6)',
      file: 'src/lib/dip/morphology.ts',
      input: 'gray + config.removeShadow / config.morphology',
      action:
        'removeUnevenIllumination(kernelSize = 31): nếu độ sáng trung bình mean < 100 (nền tối) dùng phép Mở để ước lượng nền rồi trừ; nếu nền sáng dùng phép Đóng ước lượng nền bg rồi chuẩn hóa clampByte((gray[i] / max(bg[i], 1)) * 255). Sau đó áp dụng openGray() hoặc closeGray() kích thước 3 nếu được chọn.',
      output: 'Trang giấy phẳng sáng, giảm hẳn bóng tay/đèn loang lổ.',
    },
    {
      num: 'Bước 7',
      name: 'Phân ngưỡng',
      chapter: 'Ch.7 (CT 7.1, 7.2)',
      file: 'src/lib/dip/segmentation.ts',
      input: 'gray + config.threshold',
      action:
        'Otsu (applyOtsuThreshold): tìm ngưỡng t tối đa hóa phương sai liên lớp. Adaptive (applyAdaptiveThreshold, windowSize=15, c=10): tiền tính Ảnh tích phân (Integral Image) để lấy trung bình cục bộ O(1) mỗi pixel.',
      output: 'Ảnh nhị phân chữ đen (0) / nền trắng (255).',
    },
    {
      num: 'Bước 8',
      name: 'Khoanh dòng & Đo',
      chapter: 'Ch.6.12 & Ch.7',
      file: 'src/lib/dip/segmentation.ts → pipeline.ts',
      input: 'finalGray + workingRgba',
      action:
        'Nếu config.detectTextLines bật, detectTextLineBoxes() nhị phân hóa chữ, giãn mạnh theo phương ngang (hRadius=7, vRadius=1) để nối ký tự thành dòng và gom khung bao (Bounding Box). Cuối cùng tính histogramAfter và durationMs.',
      output: '{ processedImageData, histogramBefore, histogramAfter, deskewAngleDeg, textLineBoxes, durationMs }.',
    },
  ];

  const PRESETS = {
    original: {
      title: 'Ảnh gốc (original)',
      desc: 'Không chạy thuật toán XLA nào — dùng để so sánh A/B với ảnh đã qua xử lý.',
      cfg: {
        whiteBalance: false,
        grayscale: false,
        gamma: 1.0,
        clahe: false,
        claheClipLimit: 2.0,
        denoise: 'none',
        sharpen: false,
        sharpenAmount: 0,
        removeShadow: false,
        morphology: 'none',
        threshold: 'none',
        autoDeskew: false,
        detectTextLines: false,
      },
    },
    document: {
      title: 'Tài liệu rõ nét (document)',
      desc: 'Cấu hình cân bằng mặc định cho trang sách, văn bản in chụp bằng điện thoại.',
      cfg: {
        whiteBalance: true,
        grayscale: true,
        gamma: 1.0,
        clahe: true,
        claheClipLimit: 1.5,
        denoise: 'none',
        sharpen: true,
        sharpenAmount: 0.5,
        removeShadow: false,
        morphology: 'none',
        threshold: 'none',
        autoDeskew: true,
        detectTextLines: true,
      },
    },
    'remove-shadow': {
      title: 'Khử bóng đổ (remove-shadow)',
      desc: 'Ưu tiên khử chiếu sáng không đều bằng phép Đóng/Mở hình thái học (kernel 31) trước khi làm nét.',
      cfg: {
        whiteBalance: true,
        grayscale: true,
        gamma: 1.0,
        clahe: true,
        claheClipLimit: 1.4,
        denoise: 'none',
        sharpen: true,
        sharpenAmount: 0.4,
        removeShadow: true,
        morphology: 'none',
        threshold: 'none',
        autoDeskew: false,
        detectTextLines: true,
      },
    },
    'low-light': {
      title: 'Thiếu sáng / Mờ (low-light)',
      desc: 'Giảm gamma xuống 0.7 để kéo sáng vùng tối, tăng mạnh CLAHE (2.0) và Unsharp Masking (0.5).',
      cfg: {
        whiteBalance: true,
        grayscale: true,
        gamma: 0.7,
        clahe: true,
        claheClipLimit: 2.0,
        denoise: 'none',
        sharpen: true,
        sharpenAmount: 0.5,
        removeShadow: false,
        morphology: 'none',
        threshold: 'none',
        autoDeskew: false,
        detectTextLines: true,
      },
    },
    binarize: {
      title: 'Trắng đen / Scan (binarize)',
      desc: 'Tách hẳn chữ đen nền trắng bằng ngưỡng thích nghi Adaptive Threshold (Integral Image) giống máy scan.',
      cfg: {
        whiteBalance: false,
        grayscale: true,
        gamma: 1.0,
        clahe: false,
        claheClipLimit: 2.0,
        denoise: 'none',
        sharpen: true,
        sharpenAmount: 0.4,
        removeShadow: false,
        morphology: 'none',
        threshold: 'adaptive',
        autoDeskew: false,
        detectTextLines: true,
      },
    },
  };

  const OCR_FLOWS = {
    tesseract: {
      badge: 'OFFLINE — Không cần mạng / không cần PIN',
      badgeClass: 'badge--green',
      title: 'Tesseract.js WASM (Chữ in Tiếng Việt + Anh)',
      file: 'src/lib/ocr/offline-tesseract.ts',
      steps: [
        'Ảnh sau XLA (Blob)',
        'getOfflineWorker() → public/tesseract/',
        'Nạp vie + eng traineddata.gz',
        'setParameters(PSM)',
        'worker.recognize(image)',
        'OcrResponse (client)',
      ],
      notes: [
        'Dùng workerPath=/tesseract/worker.min.js, corePath=/tesseract, langPath=/tesseract/lang-data và workerBlobURL: false để chạy hoàn toàn nội bộ, không phụ thuộc CDN.',
        'Tái sử dụng singleton workerPromise giữa các lần nhận diện để lần thứ 2 trở đi nhanh hơn.',
        'Khi mode = "structured", chuyển tessedit_pageseg_mode sang PSM.SINGLE_BLOCK và bật preserve_interword_spaces = "1"; các chế độ khác dùng PSM.AUTO.',
      ],
    },
    vietocr: {
      badge: 'OFFLINE — Đóng gói sẵn ONNX nội bộ',
      badgeClass: 'badge--green',
      title: 'VietOCR ONNX (Chữ viết tay Tiếng Việt)',
      file: 'src/lib/ocr/offline-vietocr.ts + line-cropper.ts',
      steps: [
        'ImageData sau XLA',
        'cropTextLinesFromImageData() (Ch.6.12, pad 4px)',
        'Resize cao 32px → Tensor [1,3,32,W]',
        'encoder_fp16.onnx → memory',
        'decoder_fp16.onnx tự hồi quy (SOS→EOS)',
        'Ánh xạ vocab.txt → ghép \\n',
      ],
      notes: [
        'Dùng onnxruntime-web với ort.env.wasm.wasmPaths = "/ort/" và numThreads = 1.',
        'Tài nguyên cục bộ: public/models/vietocr/{encoder_fp16.onnx, decoder_fp16.onnx, vocab.txt}.',
        'Hằng số thực tế trong code: TARGET_HEIGHT = 32, MAX_LINE_WIDTH = 1024, MAX_DECODE_STEPS = 128, SOS_TOKEN_ID = 1n, EOS_TOKEN_ID = 2n.',
      ],
    },
    trocr: {
      badge: 'OFFLINE sau lần tải đầu (Browser Cache API)',
      badgeClass: 'badge--green',
      title: 'TrOCR (Chữ viết tay Tiếng Anh)',
      file: 'src/lib/ocr/offline-trocr.ts + line-cropper.ts',
      steps: [
        'ImageData sau XLA',
        'cropTextLinesFromImageData() (Ch.6.12)',
        'Tải model Xenova/trocr-small-handwritten',
        'Lưu vào Cache API trình duyệt',
        'pipeline("image-to-text") từng dòng',
        'Ghép văn bản bằng \\n',
      ],
      notes: [
        'Đặt env.allowLocalModels = false, env.useBrowserCache = true và env.backends.onnx.wasm.wasmPaths = "/ort/" (numThreads = 1).',
        'Lưu ý thực tế: cần có Internet ở lần khởi tạo đầu tiên để tải trọng số Xenova/trocr-small-handwritten từ Hugging Face; các lần sau chạy từ cache trình duyệt.',
      ],
    },
    gemini: {
      badge: 'ONLINE — Yêu cầu GEMINI_API_KEY phía server',
      badgeClass: 'badge--amber',
      title: 'Gemini Vision API (Đa năng & Bảng Markdown)',
      file: 'src/app/api/ocr/route.ts + src/lib/ocr/gemini-provider.ts',
      steps: [
        'FormData(image, mode) + header x-access-pin',
        'POST /api/ocr kiểm tra PIN (401)',
        'Kiểm tra Key (500) / MIME (400) / ≤10MB (413)',
        'GeminiOcrProvider + getOcrPrompt(mode)',
        'Fallback model nếu lỗi 503/429/404',
        'Mất mạng → client tự rơi về Tesseract',
      ],
      notes: [
        'Không gọi API trực tiếp từ trình duyệt để tránh lộ GEMINI_API_KEY. API Route đặt maxDuration = 60.',
        'Chuỗi model dự phòng thực tế trong gemini-provider.ts: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite" → "gemini-3-flash-preview" → "gemini-3.5-flash".',
        'Hỗ trợ 3 chế độ prompt trong prompts.ts: auto (linh hoạt bố cục), plain (văn bản thuần, không Markdown), structured (giữ tiêu đề/danh sách/bảng Markdown).',
      ],
    },
  };

  /* -------- Sidebar mobile toggle & active link -------- */
  const sidebar = document.getElementById('sidebar');
  const menuBtn = document.getElementById('menuBtn');
  if (menuBtn && sidebar) {
    menuBtn.addEventListener('click', () => {
      sidebar.classList.toggle('open');
    });
    sidebar.querySelectorAll('.nav-link').forEach((link) => {
      link.addEventListener('click', () => sidebar.classList.remove('open'));
    });
  }

  /* -------- Sidebar search -------- */
  const searchInput = document.getElementById('navSearch');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      document.querySelectorAll('.nav-link').forEach((link) => {
        const text = (link.textContent || '').toLowerCase();
        link.classList.toggle('is-hidden', Boolean(q) && !text.includes(q));
      });
    });
  }

  /* -------- Active section observer -------- */
  const navLinks = Array.from(document.querySelectorAll('.nav-link'));
  const sections = navLinks
    .map((l) => document.querySelector(l.getAttribute('href')))
    .filter(Boolean);

  if ('IntersectionObserver' in window && sections.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((en) => en.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length === 0) return;
        const id = '#' + visible[0].target.id;
        navLinks.forEach((l) => l.classList.toggle('active', l.getAttribute('href') === id));
      },
      { rootMargin: '-15% 0px -65% 0px', threshold: 0.01 }
    );
    sections.forEach((s) => observer.observe(s));
  }

  /* -------- Copy buttons for code blocks -------- */
  document.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const block = btn.closest('.code-block');
      const code = block ? block.querySelector('pre code')?.textContent || '' : '';
      try {
        await navigator.clipboard.writeText(code);
        const old = btn.textContent;
        btn.textContent = 'Đã chép';
        setTimeout(() => {
          btn.textContent = old;
        }, 1400);
      } catch {
        btn.textContent = 'Lỗi chép';
      }
    });
  });

  /* -------- Interactive 8-step pipeline stepper -------- */
  const stepperEl = document.getElementById('pipelineStepper');
  const detailEl = document.getElementById('pipelineDetail');

  function renderPipelineStep(index) {
    if (!detailEl) return;
    const step = PIPELINE_STEPS[index];
    detailEl.innerHTML = `
      <div class="step-detail__meta">
        <span class="badge badge--blue">${step.num}</span>
        <span class="badge badge--gray">${step.chapter}</span>
        <span class="badge badge--gray"><code>${step.file}</code></span>
      </div>
      <h4>${step.name}</h4>
      <p><strong>Đầu vào:</strong> ${step.input}</p>
      <p><strong>Xử lý:</strong> ${step.action}</p>
      <p><strong>Đầu ra:</strong> ${step.output}</p>
    `;
    if (stepperEl) {
      stepperEl.querySelectorAll('.step-btn').forEach((b, i) => {
        b.classList.toggle('active', i === index);
      });
    }
  }

  if (stepperEl) {
    stepperEl.innerHTML = PIPELINE_STEPS.map(
      (s, i) => `
      <button type="button" class="step-btn${i === 0 ? ' active' : ''}" data-step="${i}">
        <span class="step-btn__num">${s.num}</span>
        <span class="step-btn__name">${s.name}</span>
      </button>`
    ).join('');
    stepperEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.step-btn');
      if (!btn) return;
      renderPipelineStep(Number(btn.dataset.step));
    });
    renderPipelineStep(0);
  }

  /* -------- Preset Inspector -------- */
  const presetTabs = document.getElementById('presetTabs');
  const presetOut = document.getElementById('presetOutput');

  function renderPreset(id) {
    const p = PRESETS[id];
    if (!p || !presetOut) return;
    const rows = Object.entries(p.cfg)
      .map(
        ([k, v]) => `
        <tr>
          <td><code>${k}</code></td>
          <td><code>${String(v)}</code></td>
        </tr>`
      )
      .join('');
    presetOut.innerHTML = `
      <p><strong>${p.title}</strong> — ${p.desc}</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Tham số trong DipPipelineConfig</th><th>Giá trị</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
    if (presetTabs) {
      presetTabs.querySelectorAll('.pill-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.preset === id);
      });
    }
  }

  if (presetTabs) {
    presetTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.pill-btn');
      if (!btn) return;
      renderPreset(btn.dataset.preset);
    });
    renderPreset('document');
  }

  /* -------- OCR Engine Flow Switcher -------- */
  const ocrTabs = document.getElementById('ocrTabs');
  const ocrOut = document.getElementById('ocrFlowOutput');

  function renderOcrFlow(key) {
    const f = OCR_FLOWS[key];
    if (!f || !ocrOut) return;
    const chain = f.steps
      .map((s, idx) => {
        const cls =
          key === 'gemini' && idx === 3
            ? 'flow-node flow-node--amber'
            : key !== 'gemini' && idx >= 1 && idx <= 4
              ? 'flow-node flow-node--green'
              : 'flow-node';
        return `<span class="${cls}">${s}</span>${idx < f.steps.length - 1 ? '<span class="flow-arrow">→</span>' : ''}`;
      })
      .join('');
    const notes = f.notes.map((n) => `<li>${n}</li>`).join('');
    ocrOut.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;margin-bottom:0.45rem;">
        <span class="badge ${f.badgeClass}">${f.badge}</span>
        <code>${f.file}</code>
      </div>
      <h4 style="margin:0.2rem 0 0.5rem;">${f.title}</h4>
      <div class="flow-chain">${chain}</div>
      <ul>${notes}</ul>
    `;
    if (ocrTabs) {
      ocrTabs.querySelectorAll('.pill-btn').forEach((b) => {
        const active = b.dataset.engine === key;
        b.classList.remove('active', 'active-green', 'active-amber');
        if (active) {
          b.classList.add(key === 'gemini' ? 'active-amber' : 'active-green');
        }
      });
    }
  }

  if (ocrTabs) {
    ocrTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.pill-btn');
      if (!btn) return;
      renderOcrFlow(btn.dataset.engine);
    });
    renderOcrFlow('tesseract');
  }

  /* -------- Live Mini XLA Lab (real JS algorithms) -------- */
  const origCanvas = document.getElementById('labOriginalCanvas');
  const procCanvas = document.getElementById('labProcessedCanvas');
  const histBeforeSvg = document.getElementById('histBeforeSvg');
  const histAfterSvg = document.getElementById('histAfterSvg');
  const labStats = document.getElementById('labStats');
  const chkShadow = document.getElementById('labShadow');
  const chkMedian = document.getElementById('labMedian');
  const rngGamma = document.getElementById('labGamma');
  const gammaVal = document.getElementById('labGammaVal');
  const selThresh = document.getElementById('labThreshold');

  function clampByte(v) {
    return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
  }

  function rgbaToGray(imgData) {
    const { data, width, height } = imgData;
    const gray = new Uint8Array(width * height);
    for (let i = 0; i < gray.length; i++) {
      const o = i * 4;
      gray[i] = clampByte(0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2]);
    }
    return gray;
  }

  function computeHistogram(gray) {
    const h = new Array(256).fill(0);
    for (let i = 0; i < gray.length; i++) h[gray[i]]++;
    return h;
  }

  function applyGammaLut(gray, gamma) {
    const lut = new Uint8Array(256);
    for (let i = 0; i < 256; i++) lut[i] = clampByte(255 * Math.pow(i / 255, gamma));
    const out = new Uint8Array(gray.length);
    for (let i = 0; i < gray.length; i++) out[i] = lut[gray[i]];
    return out;
  }

  function applyMedian3x3(gray, w, h) {
    const out = new Uint8Array(gray.length);
    const win = new Uint8Array(9);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let k = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = Math.min(h - 1, Math.max(0, y + dy));
          for (let dx = -1; dx <= 1; dx++) {
            const xx = Math.min(w - 1, Math.max(0, x + dx));
            win[k++] = gray[yy * w + xx];
          }
        }
        win.sort();
        out[y * w + x] = win[4];
      }
    }
    return out;
  }

  function separableExtremum(gray, w, h, ksize, isMin) {
    const half = Math.floor(ksize / 2);
    const temp = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        let best = isMin ? 255 : 0;
        const x0 = Math.max(0, x - half);
        const x1 = Math.min(w - 1, x + half);
        for (let kx = x0; kx <= x1; kx++) {
          const v = gray[row + kx];
          if (isMin ? v < best : v > best) best = v;
        }
        temp[row + x] = best;
      }
    }
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - half);
      const y1 = Math.min(h - 1, y + half);
      const row = y * w;
      for (let x = 0; x < w; x++) {
        let best = isMin ? 255 : 0;
        for (let ky = y0; ky <= y1; ky++) {
          const v = temp[ky * w + x];
          if (isMin ? v < best : v > best) best = v;
        }
        out[row + x] = best;
      }
    }
    return out;
  }

  function removeUneven(gray, w, h, ksize = 21) {
    const dilated = separableExtremum(gray, w, h, ksize, false);
    const bg = separableExtremum(dilated, w, h, ksize, true);
    const out = new Uint8Array(gray.length);
    for (let i = 0; i < gray.length; i++) {
      out[i] = clampByte((gray[i] / Math.max(bg[i], 1)) * 255);
    }
    return out;
  }

  function otsuThreshold(gray) {
    const hist = computeHistogram(gray);
    const total = gray.length;
    let sumTotal = 0;
    for (let t = 0; t < 256; t++) sumTotal += t * hist[t];
    let wB = 0;
    let sumB = 0;
    let maxVar = -1;
    let bestT = 128;
    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (wB === 0) continue;
      const wF = total - wB;
      if (wF === 0) break;
      sumB += t * hist[t];
      const mB = sumB / wB;
      const mF = (sumTotal - sumB) / wF;
      const v = wB * wF * (mB - mF) * (mB - mF);
      if (v > maxVar) {
        maxVar = v;
        bestT = t;
      }
    }
    const out = new Uint8Array(total);
    for (let i = 0; i < total; i++) out[i] = gray[i] > bestT ? 255 : 0;
    return { out, threshold: bestT };
  }

  function adaptiveThreshold(gray, w, h, windowSize = 15, c = 10) {
    const stride = w + 1;
    const integral = new Float64Array(stride * (h + 1));
    for (let y = 0; y < h; y++) {
      let rowSum = 0;
      for (let x = 0; x < w; x++) {
        rowSum += gray[y * w + x];
        integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + rowSum;
      }
    }
    const half = Math.floor(windowSize / 2);
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - half);
      const y1 = Math.min(h - 1, y + half);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - half);
        const x1 = Math.min(w - 1, x + half);
        const count = (x1 - x0 + 1) * (y1 - y0 + 1);
        const sum =
          integral[(y1 + 1) * stride + (x1 + 1)] -
          integral[y0 * stride + (x1 + 1)] -
          integral[(y1 + 1) * stride + x0] +
          integral[y0 * stride + x0];
        out[y * w + x] = gray[y * w + x] > sum / count - c ? 255 : 0;
      }
    }
    return out;
  }

  function drawHistogram(svgEl, hist, color) {
    if (!svgEl) return;
    const maxVal = Math.max(1, ...hist);
    const bars = hist
      .map((val, i) => {
        const h = (val / maxVal) * 96;
        return `<rect x="${i}" y="${100 - h}" width="1" height="${h}" fill="${color}" />`;
      })
      .join('');
    svgEl.innerHTML = bars;
  }

  function drawSampleDocument(canvas) {
    const ctx = canvas.getContext('2d');
    const { width: w, height: h } = canvas;
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#f5ebd6');
    grad.addColorStop(0.55, '#dcd0b8');
    grad.addColorStop(1, '#7a7265');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#1f2933';
    ctx.font = 'bold 20px "Be Vietnam Pro", Arial, sans-serif';
    ctx.fillText('SmartOCR XLA', 20, 38);

    ctx.font = '14px "Be Vietnam Pro", Arial, sans-serif';
    ctx.fillText('Xử lý ảnh số Chương 1–7', 20, 72);
    ctx.fillText('Khử bóng đổ & Adaptive', 20, 102);
    ctx.fillText('Nhận diện Offline + AI', 20, 132);
    ctx.fillText('0123456789 — FIT.HNUE', 20, 162);

    // Deterministic salt-and-pepper noise speckles
    const img = ctx.getImageData(0, 0, w, h);
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < w * h; i++) {
      const r = rand();
      if (r < 0.008) {
        const o = i * 4;
        const v = r < 0.004 ? 255 : 0;
        img.data[o] = v;
        img.data[o + 1] = v;
        img.data[o + 2] = v;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function runMiniLab() {
    if (!origCanvas || !procCanvas) return;
    const w = origCanvas.width;
    const h = origCanvas.height;
    const octx = origCanvas.getContext('2d');
    const pctx = procCanvas.getContext('2d');
    const src = octx.getImageData(0, 0, w, h);

    const t0 = performance.now();
    const grayBefore = rgbaToGray(src);
    const histBefore = computeHistogram(grayBefore);

    let g = new Uint8Array(grayBefore);
    const gamma = Number(rngGamma?.value || 1);
    if (gammaVal) gammaVal.textContent = gamma.toFixed(2);
    if (Math.abs(gamma - 1) > 0.01) g = applyGammaLut(g, gamma);
    if (chkMedian?.checked) g = applyMedian3x3(g, w, h);
    if (chkShadow?.checked) g = removeUneven(g, w, h, 21);

    let extra = '';
    const threshMode = selThresh?.value || 'none';
    if (threshMode === 'otsu') {
      const res = otsuThreshold(g);
      g = res.out;
      extra = ` · Ngưỡng Otsu = ${res.threshold}`;
    } else if (threshMode === 'adaptive') {
      g = adaptiveThreshold(g, w, h, 15, 10);
      extra = ' · Adaptive 15×15, C=10';
    }

    const outImg = pctx.createImageData(w, h);
    for (let i = 0; i < g.length; i++) {
      const o = i * 4;
      outImg.data[o] = g[i];
      outImg.data[o + 1] = g[i];
      outImg.data[o + 2] = g[i];
      outImg.data[o + 3] = 255;
    }
    pctx.putImageData(outImg, 0, 0);

    const histAfter = computeHistogram(g);
    drawHistogram(histBeforeSvg, histBefore, '#627d98');
    drawHistogram(histAfterSvg, histAfter, '#1d4ed8');
    if (labStats) {
      labStats.textContent = `Thời gian chạy trên ${w}×${h}px: ${(performance.now() - t0).toFixed(1)} ms${extra}`;
    }
  }

  if (origCanvas && procCanvas) {
    drawSampleDocument(origCanvas);
    [chkShadow, chkMedian, rngGamma, selThresh].forEach((el) => {
      el?.addEventListener('input', runMiniLab);
      el?.addEventListener('change', runMiniLab);
    });
    runMiniLab();
  }
})();
