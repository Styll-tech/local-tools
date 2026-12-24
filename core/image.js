export const IMAGE_ACCEPT =
  'image/png,image/jpeg,image/webp,image/avif,image/bmp,image/gif,.png,.jpg,.jpeg,.webp,.avif,.bmp,.gif';

export const IMAGE_FORMATS = {
  png: { label: 'PNG', mime: 'image/png', ext: 'png', lossy: false, alpha: true },
  jpeg: { label: 'JPEG', mime: 'image/jpeg', ext: 'jpg', lossy: true, alpha: false },
  webp: { label: 'WebP', mime: 'image/webp', ext: 'webp', lossy: true, alpha: true },
  avif: { label: 'AVIF', mime: 'image/avif', ext: 'avif', lossy: true, alpha: true },
  bmp: { label: 'BMP', mime: 'image/bmp', ext: 'bmp', lossy: false, alpha: false }
};

export function detectImageFormat(file) {
  const type = (file?.type || '').toLowerCase();
  const name = (file?.name || '').toLowerCase();
  if (type === 'image/jpeg' || type === 'image/jpg' || name.endsWith('.jpg') || name.endsWith('.jpeg')) {
    return 'jpeg';
  }
  if (type === 'image/webp' || name.endsWith('.webp')) return 'webp';
  if (type === 'image/avif' || name.endsWith('.avif')) return 'avif';
  if (type === 'image/bmp' || name.endsWith('.bmp')) return 'bmp';
  return 'png';
}

export function loadImageFromFile(file) {
  if (!(file instanceof Blob) || file.size === 0) {
    return Promise.reject(new Error('The selected image file is empty.'));
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (!width || !height) {
        reject(new Error(`Image "${file.name || 'file'}" has invalid dimensions.`));
        return;
      }
      resolve({ img, width, height });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Could not decode "${file.name || 'image'}". The file may be damaged or unsupported.`));
    };
    img.src = url;
  });
}

export function encodeCanvasToBmpBlob(canvas) {
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d');
  const { data } = ctx.getImageData(0, 0, width, height);

  const rowStride = Math.ceil((width * 3) / 4) * 4;
  const pixelArraySize = rowStride * height;
  const fileSize = 54 + pixelArraySize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // BITMAPFILEHEADER (14 bytes)
  view.setUint8(0, 0x42); // 'B'
  view.setUint8(1, 0x4d); // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);

  // BITMAPINFOHEADER (40 bytes)
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true); // positive = bottom-up
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelArraySize, true);

  for (let y = 0; y < height; y += 1) {
    const srcRow = height - 1 - y;
    const dstOffset = 54 + y * rowStride;
    for (let x = 0; x < width; x += 1) {
      const srcIdx = (srcRow * width + x) * 4;
      const dstIdx = dstOffset + x * 3;
      bytes[dstIdx] = data[srcIdx + 2];     // B
      bytes[dstIdx + 1] = data[srcIdx + 1]; // G
      bytes[dstIdx + 2] = data[srcIdx];     // R
    }
  }

  return new Blob([buffer], { type: 'image/bmp' });
}

export async function canvasToImageBlob(canvas, formatKey, quality = 0.9) {
  const fmt = IMAGE_FORMATS[formatKey] || IMAGE_FORMATS.png;
  if (fmt.mime === 'image/bmp') {
    return encodeCanvasToBmpBlob(canvas);
  }

  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, fmt.mime, fmt.lossy ? quality : undefined);
  });

  if (!blob) {
    throw new Error(`Could not encode image as ${fmt.label}.`);
  }

  if (fmt.mime === 'image/avif' && blob.type !== 'image/avif') {
    throw new Error('AVIF encoding is not supported in this browser. Try WebP, JPEG, or PNG.');
  }
  if (fmt.mime === 'image/webp' && blob.type !== 'image/webp') {
    throw new Error('WebP encoding is not supported in this browser. Try JPEG or PNG.');
  }

  return blob;
}

export function renderTransformedCanvas(
  source,
  {
    width,
    height,
    sx = 0,
    sy = 0,
    sw,
    sh,
    rotateDeg = 0,
    flipH = false,
    flipV = false,
    background = null
  } = {}
) {
  const srcW = sw || source.naturalWidth || source.width;
  const srcH = sh || source.naturalHeight || source.height;
  const targetW = Math.max(1, Math.round(width || srcW));
  const targetH = Math.max(1, Math.round(height || srcH));

  const normalizedRot = ((rotateDeg % 360) + 360) % 360;
  const swapAxes = normalizedRot === 90 || normalizedRot === 270;

  const canvas = document.createElement('canvas');
  canvas.width = swapAxes ? targetH : targetW;
  canvas.height = swapAxes ? targetW : targetH;

  const ctx = canvas.getContext('2d');
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  if (normalizedRot !== 0) {
    ctx.rotate((normalizedRot * Math.PI) / 180);
  }
  ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  ctx.drawImage(source, sx, sy, srcW, srcH, -targetW / 2, -targetH / 2, targetW, targetH);
  ctx.restore();

  return canvas;
}
