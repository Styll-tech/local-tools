import { setLastOutput } from '../core/handoff.js';
import { showToast } from './toast.js';

function sanitizeFilename(filename) {
  const raw = filename == null ? '' : String(filename).trim();
  const cleaned = raw.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim();
  return cleaned || 'download';
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read file data.'));
    reader.readAsDataURL(blob);
  });
}

function getCapacitorPlugins() {
  const cap = typeof window !== 'undefined' ? window.Capacitor : null;
  if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) {
    return null;
  }
  return cap.Plugins || null;
}

function triggerBrowserDownload(blob, safeName) {
  let url = '';
  try {
    url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeName;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1500);

    return true;
  } catch {
    if (url) {
      URL.revokeObjectURL(url);
    }
    showToast('Could not download file.', 'error');
    return false;
  }
}

async function saveWithCapacitor(plugins, blob, safeName) {
  const { Filesystem, Share } = plugins;
  if (!Filesystem || typeof Filesystem.writeFile !== 'function') {
    return false;
  }

  const base64 = await blobToBase64(blob);
  const canShare = Boolean(Share && typeof Share.share === 'function');
  const directory = canShare ? 'CACHE' : 'DOCUMENTS';

  const writeResult = await Filesystem.writeFile({
    path: safeName,
    data: base64,
    directory,
    recursive: true
  });

  if (canShare && writeResult && writeResult.uri) {
    try {
      await Share.share({
        title: safeName,
        url: writeResult.uri,
        dialogTitle: 'Save or share file'
      });
    } catch (err) {
      const msg = String(err?.message || '');
      if (!/cancel|abort/i.test(msg)) {
        throw err;
      }
    }
    return true;
  }

  showToast(`Saved "${safeName}" to Documents.`, 'success');
  return true;
}

export function downloadBlob(blob, filename = 'download') {
  if (!(blob instanceof Blob)) {
    showToast('Nothing to download.', 'error');
    return false;
  }

  const safeName = sanitizeFilename(filename);
  setLastOutput(blob, safeName);
  const plugins = getCapacitorPlugins();

  if (plugins && plugins.Filesystem) {
    saveWithCapacitor(plugins, blob, safeName).catch(() => {
      triggerBrowserDownload(blob, safeName);
    });
    return true;
  }

  return triggerBrowserDownload(blob, safeName);
}

export async function shareBlob(blob, filename = 'file') {
  if (!(blob instanceof Blob)) {
    showToast('Nothing to share.', 'error');
    return false;
  }

  const safeName = sanitizeFilename(filename);
  const plugins = getCapacitorPlugins();

  if (plugins && plugins.Filesystem) {
    try {
      return await saveWithCapacitor(plugins, blob, safeName);
    } catch {
      return triggerBrowserDownload(blob, safeName);
    }
  }

  try {
    const file = new File([blob], safeName, { type: blob.type || 'application/octet-stream' });
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.canShare === 'function' &&
      typeof navigator.share === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({ files: [file], title: safeName });
      return true;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return false;
    }
  }

  return triggerBrowserDownload(blob, safeName);
}
