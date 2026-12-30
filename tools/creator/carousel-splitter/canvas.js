import { computePreviewSize, drawToCanvas, getDrawRect } from '../social-resize/canvas.js';

export const SLIDE_WIDTH = 1080;
export const MIN_SLIDES = 2;
export const MAX_SLIDES = 10;
export const DEFAULT_SLIDES = 3;
export const PREVIEW_MAX_SIDE = 1800;

export const SLIDE_SIZES = [
  { id: 'portrait', label: 'Portrait', ratio: '4:5', width: 1080, height: 1350 },
  { id: 'square', label: 'Square', ratio: '1:1', width: 1080, height: 1080 }
];

export function getSlideSizeById(id) {
  return SLIDE_SIZES.find((size) => size.id === id) || SLIDE_SIZES[0];
}

export function clampSlideCount(value) {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num)) return DEFAULT_SLIDES;
  return Math.min(MAX_SLIDES, Math.max(MIN_SLIDES, num));
}

export function getStripSize(slideCount, slideHeight) {
  const count = clampSlideCount(slideCount);
  const height = Number(slideHeight) || SLIDE_SIZES[0].height;
  return { width: count * SLIDE_WIDTH, height };
}

export function getSlideFilename(baseName, index, ext) {
  const safeBase = String(baseName || '').trim() || 'carousel';
  const num = String(Math.max(0, Math.round(Number(index) || 0)) + 1).padStart(2, '0');
  return `${safeBase}-slide-${num}.${ext || 'jpg'}`;
}

export function getStripLayout(source, slideCount, slideHeight, offsetX = 0.5, offsetY = 0.5) {
  if (!source) {
    throw new Error('Choose an image first.');
  }
  const srcW = source.naturalWidth || source.width || 1;
  const srcH = source.naturalHeight || source.height || 1;
  const slides = clampSlideCount(slideCount);
  const strip = getStripSize(slides, slideHeight);
  const rect = getDrawRect(srcW, srcH, strip.width, strip.height, 'fill', offsetX, offsetY);
  return {
    slides,
    slideW: SLIDE_WIDTH,
    slideH: strip.height,
    stripW: strip.width,
    stripH: strip.height,
    rect
  };
}

export function renderSlideCanvas(canvas, source, {
  slideCount,
  slideHeight,
  index,
  offsetX = 0.5,
  offsetY = 0.5,
  background = '#ffffff'
} = {}) {
  const layout = getStripLayout(source, slideCount, slideHeight, offsetX, offsetY);
  const safeIndex = Math.min(layout.slides - 1, Math.max(0, Math.round(Number(index) || 0)));

  canvas.width = layout.slideW;
  canvas.height = layout.slideH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D is not supported in this browser.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, layout.slideW, layout.slideH);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, layout.slideW, layout.slideH);
  }
  ctx.drawImage(
    source,
    layout.rect.dx - safeIndex * layout.slideW,
    layout.rect.dy,
    layout.rect.drawW,
    layout.rect.drawH
  );
  return layout;
}

export function drawSlideThumbnail(canvas, source, {
  slideCount,
  slideHeight,
  index,
  offsetX = 0.5,
  offsetY = 0.5,
  thumbWidth = 216
} = {}) {
  const layout = getStripLayout(source, slideCount, slideHeight, offsetX, offsetY);
  const safeIndex = Math.min(layout.slides - 1, Math.max(0, Math.round(Number(index) || 0)));
  const w = Math.max(1, Math.round(thumbWidth));
  const scale = w / layout.slideW;
  const h = Math.max(1, Math.round(layout.slideH * scale));

  canvas.width = w;
  canvas.height = h;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(
    source,
    (layout.rect.dx - safeIndex * layout.slideW) * scale,
    layout.rect.dy * scale,
    layout.rect.drawW * scale,
    layout.rect.drawH * scale
  );
}

function fillPill(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius);
  } else {
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
  ctx.fill();
}

export function drawCarouselPreview(canvas, source, {
  slideCount,
  slideHeight,
  offsetX = 0.5,
  offsetY = 0.5
} = {}) {
  const slides = clampSlideCount(slideCount);
  const strip = getStripSize(slides, slideHeight);
  const size = computePreviewSize(strip.width, strip.height, PREVIEW_MAX_SIDE);

  drawToCanvas(canvas, source, {
    width: size.width,
    height: size.height,
    mode: 'fill',
    offsetX,
    offsetY,
    background: '#ffffff'
  });

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cssW = canvas.getBoundingClientRect().width || canvas.clientWidth || Math.min(canvas.width, 960);
  const unit = canvas.width / Math.max(1, cssW);
  const panelW = canvas.width / slides;

  // Slide divider lines (preview only, never exported)
  const coreW = Math.max(1, 2 * unit);
  const casingW = Math.max(coreW + 2, 5 * unit);
  for (let i = 1; i < slides; i += 1) {
    const x = (i * canvas.width) / slides;
    ctx.strokeStyle = 'rgba(9, 9, 11, 0.85)';
    ctx.lineWidth = casingW;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();

    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = coreW;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }

  // Numbered badges 1..N for each slide (preview only)
  const panelCssW = cssW / slides;
  const fontPx = Math.max(8 * unit, Math.min(14 * unit, panelCssW * 0.28 * unit));
  const pillH = fontPx * 1.8;
  ctx.save();
  ctx.font = `600 ${fontPx}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < slides; i += 1) {
    const label = String(i + 1);
    const textW = ctx.measureText(label).width;
    const pillW = Math.min(panelW * 0.84, textW + fontPx * 1.5);
    const top = Math.max(0, Math.min(10 * unit, canvas.height - pillH));
    const cx = (i + 0.5) * panelW;

    ctx.fillStyle = 'rgba(9, 9, 11, 0.82)';
    fillPill(ctx, cx - pillW / 2, top, pillW, pillH, pillH / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, cx, top + pillH / 2);
  }
  ctx.restore();
}
