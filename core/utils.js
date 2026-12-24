let jsZipPromise = null;

const MODAL_LOGO_SVG = `
  <svg class="brand-logo" width="24" height="24" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <rect width="64" height="64" rx="14" fill="#0B1020"></rect>
    <defs>
      <linearGradient id="modalPlanetGrad" x1="18" y1="18" x2="46" y2="46" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#3B82F6"></stop>
        <stop offset="100%" stop-color="#8B5CF6"></stop>
      </linearGradient>
    </defs>
    <circle cx="32" cy="32" r="13" fill="url(#modalPlanetGrad)"></circle>
    <ellipse cx="32" cy="32" rx="23" ry="9" transform="rotate(-24 32 32)" stroke="#FFFFFF" stroke-width="2.75"></ellipse>
    <circle cx="49" cy="22" r="3.5" fill="#3B82F6"></circle>
  </svg>
`;

const MODAL_CLOSE_SVG = `
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
    <line x1="18" y1="6" x2="6" y2="18"></line>
    <line x1="6" y1="6" x2="18" y2="18"></line>
  </svg>
`;

export function createModalHeader({ titleText, titleId = '', closeLabel = 'Close modal', onClose } = {}) {
  const header = document.createElement('div');
  header.className = 'modal-header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'modal-title-wrap';
  titleWrap.innerHTML = MODAL_LOGO_SVG;

  const title = document.createElement('h2');
  if (titleId) title.id = titleId;
  title.className = 'modal-title';
  title.textContent = titleText || '';
  titleWrap.appendChild(title);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn-ghost theme-toggle-btn modal-close-btn';
  closeBtn.setAttribute('aria-label', closeLabel);
  closeBtn.title = closeLabel;
  closeBtn.innerHTML = MODAL_CLOSE_SVG;
  if (typeof onClose === 'function') {
    closeBtn.addEventListener('click', onClose);
  }

  header.append(titleWrap, closeBtn);
  return { header, title, closeBtn };
}

export function stripExtension(filename, fallback = 'document') {
  const raw = String(filename || '').trim();
  if (!raw) return fallback;
  const stripped = raw.replace(/\.[^/.]+$/, '').trim();
  return stripped || fallback;
}

export function hexToRgb01(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return { r: 0, g: 0, b: 0 };
  }
  return {
    r: parseInt(clean.slice(0, 2), 16) / 255,
    g: parseInt(clean.slice(2, 4), 16) / 255,
    b: parseInt(clean.slice(4, 6), 16) / 255
  };
}

function parseSingleRangeToken(token, totalPages) {
  const trimmed = token.trim();
  if (!trimmed) {
    throw new Error('Empty page range token.');
  }

  if (/^\d+$/.test(trimmed)) {
    const page = Number(trimmed);
    if (page < 1 || page > totalPages) {
      throw new Error(`Page ${page} is out of range (1–${totalPages}).`);
    }
    return [page - 1];
  }

  const match = trimmed.match(/^(\d+)\s*-\s*(\d+)$/);
  if (!match) {
    throw new Error(`Invalid page range "${trimmed}". Use formats like 1-3, 5.`);
  }

  const start = Number(match[1]);
  const end = Number(match[2]);
  if (start < 1 || end > totalPages || start > end) {
    throw new Error(`Invalid range "${trimmed}" for a ${totalPages}-page PDF.`);
  }

  const indices = [];
  for (let p = start; p <= end; p += 1) {
    indices.push(p - 1);
  }
  return indices;
}

export function parsePageSelection(input, totalPages) {
  const raw = String(input || '').trim();
  if (!raw) {
    throw new Error('Enter page numbers or ranges (for example, 1-3, 5).');
  }

  const tokens = raw.split(',').map((t) => t.trim()).filter(Boolean);
  if (tokens.length === 0) {
    throw new Error('Enter page numbers or ranges (for example, 1-3, 5).');
  }

  const seen = new Set();
  const result = [];
  for (const token of tokens) {
    const indices = parseSingleRangeToken(token, totalPages);
    for (const idx of indices) {
      if (!seen.has(idx)) {
        seen.add(idx);
        result.push(idx);
      }
    }
  }
  return result;
}

export function parseSplitRanges(input, totalPages) {
  const raw = String(input || '').trim();
  if (!raw) {
    throw new Error('Enter one or more page ranges (for example, 1-3, 4-6).');
  }

  const tokens = raw.split(',').map((t) => t.trim()).filter(Boolean);
  if (tokens.length === 0) {
    throw new Error('Enter one or more page ranges (for example, 1-3, 4-6).');
  }

  return tokens.map((token) => parseSingleRangeToken(token, totalPages));
}

export function loadJSZip() {
  if (window.JSZip) {
    return Promise.resolve(window.JSZip);
  }
  if (jsZipPromise) {
    return jsZipPromise;
  }

  jsZipPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('../vendor/jszip/jszip.min.js', import.meta.url).href;
    script.async = true;
    script.onload = () => {
      if (window.JSZip) {
        resolve(window.JSZip);
      } else {
        jsZipPromise = null;
        reject(new Error('Could not initialize ZIP library.'));
      }
    };
    script.onerror = () => {
      jsZipPromise = null;
      reject(new Error('Could not load local ZIP library.'));
    };
    document.head.appendChild(script);
  });

  return jsZipPromise;
}
