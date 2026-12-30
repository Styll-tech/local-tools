const PDF_TARGETS = [
  'compress-pdf',
  'watermark-pdf',
  'page-numbers-pdf',
  'organize-pdf',
  'split-pdf',
  'pdf-to-images',
  'merge-pdf'
];

const IMAGE_TARGETS = [
  'compress-image',
  'resize-image',
  'convert-image',
  'crop-image',
  'metadata-stripper',
  'images-to-pdf',
  'social-resize',
  'carousel-splitter',
  'thumbnail-maker'
];

let pendingHandoff = null;
let lastOutput = null;

export function detectFileKind(file) {
  if (!file) return null;
  const type = String(file.type || '').toLowerCase();
  const name = String(file.name || '').toLowerCase();

  if (type === 'application/pdf' || name.endsWith('.pdf')) {
    return 'pdf';
  }
  if (
    type.startsWith('image/') ||
    /\.(png|jpe?g|webp|avif|bmp|gif)$/i.test(name)
  ) {
    return 'image';
  }
  return null;
}

export function getCompatibleToolIds(kind, excludeToolId = '') {
  const list = kind === 'pdf' ? PDF_TARGETS : kind === 'image' ? IMAGE_TARGETS : [];
  return list.filter((id) => id !== excludeToolId);
}

export function setPendingHandoff(files, targetToolId) {
  const list = Array.isArray(files) ? files.filter(Boolean) : [files].filter(Boolean);
  if (list.length === 0 || !targetToolId) {
    pendingHandoff = null;
    return;
  }
  pendingHandoff = {
    files: list,
    targetToolId
  };
}

export function consumePendingHandoff(targetToolId) {
  if (!pendingHandoff || pendingHandoff.targetToolId !== targetToolId) {
    return null;
  }
  const files = pendingHandoff.files;
  pendingHandoff = null;
  return files;
}

export function getCurrentRouteToolId() {
  const raw = typeof window !== 'undefined' ? window.location.hash || '' : '';
  const match = raw.match(/^#\/tool\/([^/?#]+)/);
  if (!match) return '';
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function setLastOutput(blob, filename, sourceToolId = getCurrentRouteToolId()) {
  if (!(blob instanceof Blob)) return;
  const kind = detectFileKind({ type: blob.type, name: filename });
  if (!kind) return;

  lastOutput = {
    blob,
    filename: filename || (kind === 'pdf' ? 'output.pdf' : 'output.png'),
    kind,
    sourceToolId
  };

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('localtools:output-ready', {
        detail: { ...lastOutput }
      })
    );
  }
}

export function getLastOutput(sourceToolId = '') {
  if (!lastOutput) return null;
  if (sourceToolId && lastOutput.sourceToolId !== sourceToolId) return null;
  return lastOutput;
}

export function clearLastOutput() {
  lastOutput = null;
}
