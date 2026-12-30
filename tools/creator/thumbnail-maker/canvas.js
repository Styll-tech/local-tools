import { getDrawRect } from '../social-resize/canvas.js';

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const EDGE_MARGIN = 24;
export const FONT_FAMILY = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
export const DEFAULT_LAYOUT_ID = 'bold-left';
export const DEFAULT_BG_COLOR = '#1e3a8a';

export const SIZE_LIMITS = {
  title: { min: 24, max: 160 },
  subtitle: { min: 16, max: 96 }
};

export const MAX_TEXT_LENGTH = {
  title: 140,
  subtitle: 120
};

export const LAYOUTS = [
  {
    id: 'bold-left',
    name: 'Bold Left',
    hint: 'Big left-aligned headline with a strong outline',
    title: {
      text: 'BOLD HEADLINE',
      size: 92,
      color: '#ffffff',
      outlineWidth: 8,
      outlineColor: '#000000',
      shadow: 22,
      align: 'left',
      x: 0.06,
      y: 0.39,
      boxWidth: 0.88,
      weight: 800
    },
    subtitle: {
      text: 'Add a punchy subtitle here',
      size: 40,
      color: '#fde047',
      outlineWidth: 5,
      outlineColor: '#000000',
      shadow: 14,
      align: 'left',
      x: 0.06,
      y: 0.7,
      boxWidth: 0.88,
      weight: 600
    }
  },
  {
    id: 'centered',
    name: 'Centered',
    hint: 'Impactful centered title and subtitle',
    title: {
      text: 'BIG ANNOUNCEMENT',
      size: 104,
      color: '#ffffff',
      outlineWidth: 8,
      outlineColor: '#000000',
      shadow: 24,
      align: 'center',
      x: 0.5,
      y: 0.39,
      boxWidth: 0.88,
      weight: 800
    },
    subtitle: {
      text: 'Your subtitle goes right below',
      size: 44,
      color: '#fde047',
      outlineWidth: 5,
      outlineColor: '#000000',
      shadow: 14,
      align: 'center',
      x: 0.5,
      y: 0.67,
      boxWidth: 0.88,
      weight: 600
    }
  },
  {
    id: 'lower-third',
    name: 'Lower Third',
    hint: 'Clean bottom-left text with a soft shadow',
    title: {
      text: 'Clean Lower Title',
      size: 78,
      color: '#ffffff',
      outlineWidth: 0,
      outlineColor: '#000000',
      shadow: 24,
      align: 'left',
      x: 0.06,
      y: 0.65,
      boxWidth: 0.88,
      weight: 800
    },
    subtitle: {
      text: 'Subtitle sits neatly underneath',
      size: 36,
      color: '#e2e8f0',
      outlineWidth: 0,
      outlineColor: '#000000',
      shadow: 16,
      align: 'left',
      x: 0.06,
      y: 0.83,
      boxWidth: 0.88,
      weight: 600
    }
  }
];

export function clamp(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  if (min > max) return (min + max) / 2;
  return Math.min(max, Math.max(min, num));
}

export function clamp01(value) {
  return clamp(value, 0, 1);
}

export function getLayoutById(id) {
  return LAYOUTS.find((layout) => layout.id === id) || null;
}

export function createDefaultLayers(layoutId = DEFAULT_LAYOUT_ID) {
  const layout = getLayoutById(layoutId) || LAYOUTS[0];
  return {
    title: { ...layout.title },
    subtitle: { ...layout.subtitle }
  };
}

export function applyLayoutToLayers(layoutId, currentLayers = {}) {
  const next = createDefaultLayers(layoutId);
  for (const key of ['title', 'subtitle']) {
    const existingText = currentLayers[key] ? currentLayers[key].text : undefined;
    if (typeof existingText === 'string') next[key].text = existingText;
  }
  return next;
}

export function getWrapWidth(layer) {
  const fraction = clamp(layer.boxWidth || 0.88, 0.2, 0.94);
  return Math.min(fraction * CANVAS_WIDTH, CANVAS_WIDTH - EDGE_MARGIN * 2);
}

export function wrapLines(text, maxWidth, measure) {
  const paragraphs = String(text || '')
    .replace(/\r\n?/g, '\n')
    .slice(0, 400)
    .split('\n');
  const out = [];
  const limit = Math.max(10, maxWidth);

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push('');
      continue;
    }

    let current = '';
    for (const word of words) {
      if (measure(word) > limit) {
        if (current) {
          out.push(current);
          current = '';
        }
        let chunk = '';
        for (const ch of word) {
          if (chunk && measure(chunk + ch) > limit) {
            out.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
        continue;
      }

      const candidate = current ? `${current} ${word}` : word;
      if (!current || measure(candidate) <= limit) {
        current = candidate;
      } else {
        out.push(current);
        current = word;
      }
    }
    if (current) out.push(current);
  }

  return out.length ? out : [''];
}

export function getLayerFont(layer) {
  const size = Math.max(8, Number(layer.size) || 40);
  return `${layer.weight || 700} ${size}px ${FONT_FAMILY}`;
}

export function getLayerMetrics(ctx, layer, key = 'title') {
  const align = layer.align === 'center' || layer.align === 'right' ? layer.align : 'left';
  const size = clamp(layer.size, 8, 200);
  ctx.font = getLayerFont(layer);

  const rawText = String(layer.text || '');
  const hasText = rawText.trim().length > 0;
  const lines = hasText
    ? wrapLines(rawText, getWrapWidth(layer), (s) => ctx.measureText(s).width)
    : [];
  const lineHeight = Math.round(size * 1.16);
  const textW = lines.length ? lines.reduce((m, line) => Math.max(m, ctx.measureText(line).width), 0) : 0;
  const textH = lines.length * lineHeight;
  const outline = clamp(layer.outlineWidth || 0, 0, 30);

  const xPxRaw = (Number.isFinite(Number(layer.x)) ? Number(layer.x) : 0.5) * CANVAS_WIDTH;
  const yPxRaw = (Number.isFinite(Number(layer.y)) ? Number(layer.y) : 0.5) * CANVAS_HEIGHT;

  let minX = EDGE_MARGIN + textW / 2;
  let maxX = CANVAS_WIDTH - EDGE_MARGIN - textW / 2;
  if (align === 'left') {
    minX = EDGE_MARGIN;
    maxX = CANVAS_WIDTH - EDGE_MARGIN - textW;
  } else if (align === 'right') {
    minX = EDGE_MARGIN + textW;
    maxX = CANVAS_WIDTH - EDGE_MARGIN;
  }

  let minY = EDGE_MARGIN + textH / 2;
  let maxY = CANVAS_HEIGHT - EDGE_MARGIN - textH / 2;
  if (!hasText) {
    minY = EDGE_MARGIN;
    maxY = CANVAS_HEIGHT - EDGE_MARGIN;
  }

  const xPx = clamp(xPxRaw, minX, maxX);
  const yPx = clamp(yPxRaw, minY, maxY);

  let left = xPx - textW / 2;
  if (align === 'left') left = xPx;
  else if (align === 'right') left = xPx - textW;

  const top = yPx - textH / 2;

  return {
    key,
    align,
    size,
    hasContent: hasText && lines.length > 0,
    lines,
    lineHeight,
    textW,
    textH,
    outline,
    xPx,
    yPx,
    nx: xPx / CANVAS_WIDTH,
    ny: yPx / CANVAS_HEIGHT,
    left,
    top,
    right: left + textW,
    bottom: top + textH,
    drawX: xPx,
    firstLineY: top + lineHeight / 2
  };
}

export function clampLayerPosition(ctx, layer, key = 'title') {
  const metrics = getLayerMetrics(ctx, layer, key);
  layer.x = metrics.nx;
  layer.y = metrics.ny;
  return metrics;
}

export function nudgeLayer(ctx, layer, key, dxPx, dyPx) {
  const current = getLayerMetrics(ctx, layer, key);
  layer.x = (current.xPx + dxPx) / CANVAS_WIDTH;
  layer.y = (current.yPx + dyPx) / CANVAS_HEIGHT;
  return clampLayerPosition(ctx, layer, key);
}

export function hitTestLayers(metricsMap, layers, px, py, basePadPx = 10) {
  const order = ['subtitle', 'title'];
  for (const key of order) {
    const layer = layers[key];
    const m = metricsMap && metricsMap[key];
    if (!layer || !m || !m.hasContent) continue;
    const pad = basePadPx + m.outline / 2;
    if (px >= m.left - pad && px <= m.right + pad && py >= m.top - pad && py <= m.bottom + pad) {
      return key;
    }
  }
  return null;
}

function setLayerFontOnCtx(ctx, layer) {
  ctx.font = getLayerFont(layer);
  ctx.textBaseline = 'middle';
  ctx.textAlign = layer.align === 'center' || layer.align === 'right' ? layer.align : 'left';
}

function drawLayerBlock(ctx, layer, metrics) {
  if (!metrics.hasContent) return;

  ctx.save();
  setLayerFontOnCtx(ctx, layer);
  const x = metrics.drawX;
  const ys = metrics.lines.map((_, i) => metrics.firstLineY + i * metrics.lineHeight);

  if (Number(layer.shadow) > 0) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.62)';
    ctx.shadowBlur = Number(layer.shadow) || 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.round((Number(layer.shadow) || 0) * 0.25);
    ctx.fillStyle = layer.color || '#ffffff';
    metrics.lines.forEach((line, i) => ctx.fillText(line, x, ys[i]));
    ctx.restore();
  }

  if (metrics.outline > 0) {
    ctx.strokeStyle = layer.outlineColor || '#000000';
    ctx.lineWidth = metrics.outline;
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    metrics.lines.forEach((line, i) => ctx.strokeText(line, x, ys[i]));
  }

  ctx.fillStyle = layer.color || '#ffffff';
  metrics.lines.forEach((line, i) => ctx.fillText(line, x, ys[i]));

  ctx.restore();
}

function strokeRoundedBox(ctx, x, y, w, h, r) {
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
  ctx.stroke();
}

function drawSelectionOverlay(ctx, metrics, label, cssWidth) {
  const cssW = cssWidth || 960;
  const unit = CANVAS_WIDTH / Math.max(1, cssW);
  const pad = Math.max(8 * unit, metrics.outline / 2 + 6 * unit);
  const x = metrics.left - pad;
  const y = metrics.top - pad;
  const w = (metrics.right - metrics.left) + pad * 2;
  const h = (metrics.bottom - metrics.top) + pad * 2;

  ctx.save();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(9, 9, 11, 0.6)';
  ctx.lineWidth = 4.5 * unit;
  strokeRoundedBox(ctx, x, y, w, h, 4 * unit);

  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 2 * unit;
  ctx.setLineDash([7 * unit, 5 * unit]);
  strokeRoundedBox(ctx, x, y, w, h, 4 * unit);
  ctx.setLineDash([]);

  const fontSize = 12 * unit;
  ctx.font = `600 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const textW = ctx.measureText(label).width;
  const pillH = 22 * unit;
  const pillW = textW + 16 * unit;
  const pillX = Math.max(4 * unit, Math.min(x, CANVAS_WIDTH - pillW - 4 * unit));
  let pillY = y - pillH - 4 * unit;
  if (pillY < 4 * unit) pillY = Math.min(y + 4 * unit, CANVAS_HEIGHT - pillH - 4 * unit);

  ctx.fillStyle = '#3b82f6';
  ctx.beginPath();
  const r = pillH / 2;
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(pillX, pillY, pillW, pillH, r);
  } else {
    ctx.rect(pillX, pillY, pillW, pillH);
  }
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, pillX + 8 * unit, pillY + pillH / 2 + fontSize * 0.04);
  ctx.restore();
}

function drawMissingPhotoHint(ctx, cssWidth) {
  const cssW = cssWidth || 960;
  const unit = CANVAS_WIDTH / Math.max(1, cssW);
  const text = 'Choose a background photo, or switch to Plain colour';
  const fontSize = Math.max(14 * unit, 26);
  ctx.save();
  ctx.font = `600 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const textW = ctx.measureText(text).width;
  const pillW = Math.min(CANVAS_WIDTH - 32, textW + 44);
  const pillH = 54;
  const x = (CANVAS_WIDTH - pillW) / 2;
  const y = CANVAS_HEIGHT - pillH - 20;

  ctx.fillStyle = 'rgba(9, 9, 11, 0.72)';
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, pillW, pillH, 12);
  } else {
    ctx.rect(x, y, pillW, pillH);
  }
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, CANVAS_WIDTH / 2, y + pillH / 2);
  ctx.restore();
}

export function drawThumbnail(canvas, state, {
  source = null,
  forExport = false,
  selectedKey = null,
  cssWidth = 0
} = {}) {
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D is not supported in this browser.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = state.bgColor || DEFAULT_BG_COLOR;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  if (state.bgMode === 'image' && source) {
    const srcW = source.naturalWidth || source.width || 1;
    const srcH = source.naturalHeight || source.height || 1;
    const rect = getDrawRect(srcW, srcH, CANVAS_WIDTH, CANVAS_HEIGHT, 'fill', state.imgOffsetX, state.imgOffsetY);
    ctx.drawImage(source, rect.dx, rect.dy, rect.drawW, rect.drawH);
  }

  const metricsMap = {};
  for (const key of ['title', 'subtitle']) {
    const layer = state.layers && state.layers[key];
    if (!layer) continue;
    const metrics = getLayerMetrics(ctx, layer, key);
    drawLayerBlock(ctx, layer, metrics);
    metricsMap[key] = metrics;
  }

  if (!forExport) {
    if (state.bgMode === 'image' && !source) {
      drawMissingPhotoHint(ctx, cssWidth);
    }
    if (selectedKey && metricsMap[selectedKey] && metricsMap[selectedKey].hasContent) {
      drawSelectionOverlay(
        ctx,
        metricsMap[selectedKey],
        selectedKey === 'title' ? 'Title' : 'Subtitle',
        cssWidth
      );
    }
  }

  return metricsMap;
}
