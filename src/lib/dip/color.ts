import { clampByte, cloneImageData, createImageData } from './pixel-buffer';

export function applyGrayWorldWhiteBalance(imageData: ImageData): ImageData {
  const { data, width, height } = imageData;
  const count = width * height;
  if (count === 0) {
    return cloneImageData(imageData);
  }

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (let i = 0; i < count; i++) {
    const offset = i * 4;
    sumR += data[offset];
    sumG += data[offset + 1];
    sumB += data[offset + 2];
  }

  const meanR = sumR / count;
  const meanG = sumG / count;
  const meanB = sumB / count;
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
