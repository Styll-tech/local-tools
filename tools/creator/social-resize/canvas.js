export const PRESETS = [
  { id: 'reel-story', label: 'Reel/Story', width: 1080, height: 1920 },
  { id: 'square', label: 'Square', width: 1080, height: 1080 },
  { id: 'portrait', label: 'Portrait', width: 1080, height: 1350 },
  { id: 'youtube-thumbnail', label: 'YouTube thumbnail', width: 1280, height: 720 }
];

export function getPresetById(id) {
  return PRESETS.find((preset) => preset.id === id) || PRESETS[0];
}

export function clamp01(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0.5;
  return Math.min(1, Math.max(0, num));
}

export function computePreviewSize(targetW, targetH, maxSide = 840) {
  const w = Math.max(1, Number(targetW) || 1);
  const h = Math.max(1, Number(targetH) || 1);
  const scale = Math.min(1, maxSide / Math.max(w, h));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale))
  };
}

export function getDrawRect(srcW, srcH, targetW, targetH, mode = 'fill', offsetX = 0.5, offsetY = 0.5) {
  const safeSrcW = Math.max(1, Number(srcW) || 1);
  const safeSrcH = Math.max(1, Number(srcH) || 1);
  const safeTargetW = Math.max(1, Number(targetW) || 1);
  const safeTargetH = Math.max(1, Number(targetH) || 1);

  const scale = mode === 'fit'
    ? Math.min(safeTargetW / safeSrcW, safeTargetH / safeSrcH)
    : Math.max(safeTargetW / safeSrcW, safeTargetH / safeSrcH);

  const drawW = safeSrcW * scale;
  const drawH = safeSrcH * scale;
  const overflowX = Math.max(0, drawW - safeTargetW);
  const overflowY = Math.max(0, drawH - safeTargetH);

  if (mode === 'fit') {
    return {
      dx: (safeTargetW - drawW) / 2,
      dy: (safeTargetH - drawH) / 2,
      drawW,
      drawH,
      overflowX: 0,
      overflowY: 0
    };
  }

  return {
    dx: -clamp01(offsetX) * overflowX,
    dy: -clamp01(offsetY) * overflowY,
    drawW,
    drawH,
    overflowX,
    overflowY
  };
}

export function applyDragDelta(offset, deltaPx, overflowPx) {
  if (!Number.isFinite(overflowPx) || overflowPx <= 0) {
    return clamp01(offset);
  }
  return clamp01(clamp01(offset) - deltaPx / overflowPx);
}

export function drawToCanvas(canvas, source, {
  width,
  height,
  mode = 'fill',
  offsetX = 0.5,
  offsetY = 0.5,
  background = '#ffffff'
} = {}) {
  const targetW = Math.max(1, Math.round(width));
  const targetH = Math.max(1, Math.round(height));
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D is not supported in this browser.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = background || '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);

  const srcW = source.naturalWidth || source.width;
  const srcH = source.naturalHeight || source.height;
  const rect = getDrawRect(srcW, srcH, targetW, targetH, mode, offsetX, offsetY);
  ctx.drawImage(source, rect.dx, rect.dy, rect.drawW, rect.drawH);
  return rect;
}
