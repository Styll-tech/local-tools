import { consumePendingHandoff, getCurrentRouteToolId } from '../core/handoff.js';
import { showToast } from './toast.js';

const UPLOAD_ICON = `
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
    <polyline points="17 8 12 3 7 8"></polyline>
    <line x1="12" y1="3" x2="12" y2="15"></line>
  </svg>
`;

function matchesAccept(file, accept) {
  if (!accept || !String(accept).trim()) return true;

  const tokens = String(accept)
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);

  if (tokens.length === 0) return true;

  const fileName = (file.name || '').toLowerCase();
  const fileType = (file.type || '').toLowerCase();

  return tokens.some((token) => {
    if (token.startsWith('.')) {
      return fileName.endsWith(token);
    }
    if (token.endsWith('/*')) {
      const prefix = token.slice(0, -1);
      return fileType.startsWith(prefix);
    }
    return fileType === token;
  });
}

function formatLimit(bytes) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} B`;
}

export function createDropzone({
  accept = '',
  multiple = false,
  maxSizeBytes = 0,
  label = '',
  hint = '',
  buttonText = '',
  onFiles,
  onError
} = {}) {
  let disabled = false;
  let dragDepth = 0;
  let destroyed = false;

  const element = document.createElement('div');
  element.className = 'dropzone-wrap stack';

  const zone = document.createElement('div');
  zone.className = 'dropzone';
  zone.setAttribute('role', 'button');
  zone.tabIndex = 0;

  const defaultLabel = label || (multiple ? 'Drop files here or tap to browse' : 'Drop a file here or tap to browse');
  const defaultHint = hint || (accept ? `Accepted: ${accept}` : 'Runs 100% locally in your browser');
  const defaultBtnText = buttonText || (multiple ? 'Choose files' : 'Choose file');

  zone.setAttribute('aria-label', defaultLabel);

  const input = document.createElement('input');
  input.type = 'file';
  input.className = 'sr-only';
  input.tabIndex = -1;
  if (accept) input.accept = accept;
  input.multiple = Boolean(multiple);

  const iconWrap = document.createElement('div');
  iconWrap.className = 'dropzone-icon';
  iconWrap.innerHTML = UPLOAD_ICON;

  const titleEl = document.createElement('p');
  titleEl.className = 'dropzone-title';
  titleEl.textContent = defaultLabel;

  const hintEl = document.createElement('p');
  hintEl.className = 'dropzone-hint muted';
  hintEl.textContent = defaultHint;

  const browseBtn = document.createElement('button');
  browseBtn.type = 'button';
  browseBtn.className = 'btn btn-secondary dropzone-btn';
  browseBtn.textContent = defaultBtnText;

  const errorEl = document.createElement('div');
  errorEl.className = 'alert alert-error dropzone-error';
  errorEl.setAttribute('role', 'alert');
  errorEl.hidden = true;

  zone.append(input, iconWrap, titleEl, hintEl, browseBtn);
  element.append(zone, errorEl);

  function reportError(message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
    if (typeof onError === 'function') {
      onError(message);
    } else {
      showToast(message, 'error');
    }
  }

  function clearError() {
    errorEl.textContent = '';
    errorEl.hidden = true;
  }

  function processFiles(fileList) {
    if (disabled) return;
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) {
      reportError('No files were selected.');
      return;
    }

    const valid = [];
    const rejectedType = [];
    const rejectedSize = [];

    for (const file of incoming) {
      if (!matchesAccept(file, accept)) {
        rejectedType.push(file.name || 'file');
        continue;
      }
      if (maxSizeBytes > 0 && file.size > maxSizeBytes) {
        rejectedSize.push(file.name || 'file');
        continue;
      }
      valid.push(file);
    }

    if (valid.length === 0) {
      if (rejectedType.length > 0) {
        reportError(`Unsupported file type: ${rejectedType[0]}.`);
      } else if (rejectedSize.length > 0) {
        reportError(`File exceeds the ${formatLimit(maxSizeBytes)} limit: ${rejectedSize[0]}.`);
      } else {
        reportError('Could not read the selected file.');
      }
      return;
    }

    clearError();

    if (rejectedType.length > 0 || rejectedSize.length > 0) {
      const skipped = rejectedType.length + rejectedSize.length;
      showToast(`Skipped ${skipped} unsupported ${skipped === 1 ? 'file' : 'files'}.`, 'warning');
    }

    let selected = valid;
    if (!multiple && valid.length > 1) {
      selected = [valid[0]];
      showToast('Only one file is allowed. Using the first file.', 'info');
    }

    if (typeof onFiles === 'function') {
      onFiles(selected);
    }
  }

  function openPicker() {
    if (disabled) return;
    input.click();
  }

  function setDisabled(nextDisabled) {
    disabled = Boolean(nextDisabled);
    input.disabled = disabled;
    browseBtn.disabled = disabled;
    zone.classList.toggle('is-disabled', disabled);
    zone.setAttribute('aria-disabled', String(disabled));
    zone.tabIndex = disabled ? -1 : 0;
  }

  function handleZoneClick(event) {
    if (disabled) return;
    if (event.target === input) return;
    openPicker();
  }

  function handleZoneKeydown(event) {
    if (disabled) return;
    if (event.target !== zone) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openPicker();
    }
  }

  function handleInputChange() {
    if (input.files && input.files.length > 0) {
      processFiles(input.files);
    }
    input.value = '';
  }

  function handleDragEnter(event) {
    if (disabled) return;
    event.preventDefault();
    dragDepth += 1;
    zone.classList.add('is-dragover');
  }

  function handleDragOver(event) {
    if (disabled) return;
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  function handleDragLeave(event) {
    if (disabled) return;
    event.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      zone.classList.remove('is-dragover');
    }
  }

  function handleDrop(event) {
    if (disabled) return;
    event.preventDefault();
    dragDepth = 0;
    zone.classList.remove('is-dragover');
    const files = event.dataTransfer ? event.dataTransfer.files : null;
    processFiles(files);
  }

  zone.addEventListener('click', handleZoneClick);
  zone.addEventListener('keydown', handleZoneKeydown);
  zone.addEventListener('dragenter', handleDragEnter);
  zone.addEventListener('dragover', handleDragOver);
  zone.addEventListener('dragleave', handleDragLeave);
  zone.addEventListener('drop', handleDrop);
  input.addEventListener('change', handleInputChange);

  queueMicrotask(() => {
    if (destroyed) return;
    const routeId = getCurrentRouteToolId();
    if (!routeId) return;
    const handedOff = consumePendingHandoff(routeId);
    if (handedOff && handedOff.length > 0) {
      processFiles(handedOff);
    }
  });

  return {
    element,
    input,
    openPicker,
    setDisabled,
    clearError,
    destroy() {
      destroyed = true;
      zone.removeEventListener('click', handleZoneClick);
      zone.removeEventListener('keydown', handleZoneKeydown);
      zone.removeEventListener('dragenter', handleDragEnter);
      zone.removeEventListener('dragover', handleDragOver);
      zone.removeEventListener('dragleave', handleDragLeave);
      zone.removeEventListener('drop', handleDrop);
      input.removeEventListener('change', handleInputChange);
      element.remove();
    }
  };
}
