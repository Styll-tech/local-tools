import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { formatFileSize } from '../../../components/fileList.js';
import { createSendToControl } from '../../../components/sendTo.js';
import { showToast } from '../../../components/toast.js';
import { setLastOutput } from '../../../core/handoff.js';
import {
  IMAGE_ACCEPT,
  IMAGE_FORMATS,
  canvasToImageBlob,
  detectImageFormat,
  loadImageFromFile,
  renderTransformedCanvas
} from '../../../core/image.js';
import { stripExtension } from '../../../core/utils.js';

export default {
  id: 'metadata-stripper',
  name: 'Strip Image Metadata',
  category: 'image',
  description: 'Remove EXIF, GPS, and camera metadata from images locally.',
  keywords: ['image', 'exif', 'metadata', 'privacy', 'gps', 'strip', 'clean'],
  icon: '',
  render(container) {
    let lastResult = null;
    let previewUrl = '';

    const root = document.createElement('div');
    root.className = 'stack';

    const dropzone = createDropzone({
      accept: IMAGE_ACCEPT,
      multiple: false,
      label: 'Drop an image here or tap to browse',
      hint: 'Re-encodes cleanly via Canvas to strip EXIF, GPS, and camera tags',
      buttonText: 'Choose image',
      async onFiles(files) {
        await processImage(files[0]);
      },
      onError(message) {
        setStatus(message, 'error');
      }
    });

    const formatRow = document.createElement('div');
    formatRow.className = 'row';

    const formatLabel = document.createElement('label');
    formatLabel.className = 'field-label';
    formatLabel.htmlFor = 'meta-format-select';
    formatLabel.textContent = 'Output format';

    const formatSelect = document.createElement('select');
    formatSelect.id = 'meta-format-select';
    formatSelect.className = 'select';
    formatSelect.style.width = 'auto';
    formatSelect.innerHTML = `
      <option value="original" selected>Keep original format</option>
      <option value="png">PNG</option>
      <option value="jpeg">JPEG</option>
      <option value="webp">WebP</option>
    `;

    formatRow.append(formatLabel, formatSelect);

    const actions = document.createElement('div');
    actions.className = 'row';

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'btn btn-primary';
    downloadBtn.textContent = 'Download Clean Image';
    downloadBtn.hidden = true;

    const sendTo = createSendToControl('metadata-stripper');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';
    clearBtn.disabled = true;

    actions.append(downloadBtn, sendTo.element, clearBtn);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Select an image to strip EXIF and embedded metadata locally.';

    const previewBox = document.createElement('div');
    previewBox.className = 'qr-preview-box';
    previewBox.hidden = true;

    const previewImg = document.createElement('img');
    previewImg.className = 'image-result-thumb';
    previewImg.style.maxHeight = '280px';
    previewImg.alt = 'Cleaned image preview';
    previewBox.appendChild(previewImg);

    function revokePreview() {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = '';
      }
    }

    function setStatus(message, kind = 'info') {
      if (kind === 'error') {
        status.className = 'alert alert-error';
      } else if (kind === 'success') {
        status.className = 'alert alert-success';
      } else {
        status.className = 'alert';
      }
      status.textContent = message;
    }

    async function processImage(file) {
      if (!file) return;
      revokePreview();
      lastResult = null;
      downloadBtn.hidden = true;
      sendTo.reset();

      try {
        const { img, width, height } = await loadImageFromFile(file);
        const chosen = formatSelect.value;
        const targetFmt = chosen === 'original' ? detectImageFormat(file) : chosen;
        const fmtMeta = IMAGE_FORMATS[targetFmt] || IMAGE_FORMATS.png;

        const canvas = renderTransformedCanvas(img, {
          width,
          height,
          background: fmtMeta.alpha ? null : '#ffffff'
        });
        const blob = await canvasToImageBlob(canvas, targetFmt, 0.92);
        const filename = `${stripExtension(file.name, 'image')}-clean.${fmtMeta.ext}`;

        previewUrl = URL.createObjectURL(blob);
        previewImg.src = previewUrl;
        previewBox.hidden = false;

        lastResult = { file, blob, filename };
        setLastOutput(blob, filename, 'metadata-stripper');
        downloadBtn.hidden = false;
        clearBtn.disabled = false;

        const diff = file.size - blob.size;
        const diffNote = diff > 0 ? ` (${formatFileSize(diff)} metadata/overhead removed)` : '';
        showToast('Metadata stripped locally.', 'success');
        setStatus(
          `Cleaned "${file.name}" (${width} × ${height} px): ${formatFileSize(file.size)} → ${formatFileSize(blob.size)}${diffNote}.`,
          'success'
        );
      } catch (err) {
        previewBox.hidden = true;
        clearBtn.disabled = true;
        const msg = (err && err.message) || 'Could not strip metadata from this image.';
        setStatus(msg, 'error');
        showToast(msg, 'error');
      }
    }

    function handleFormatChange() {
      if (lastResult && lastResult.file) {
        processImage(lastResult.file);
      }
    }

    function handleDownload() {
      if (!lastResult) return;
      downloadBlob(lastResult.blob, lastResult.filename);
    }

    function handleClear() {
      revokePreview();
      lastResult = null;
      previewBox.hidden = true;
      downloadBtn.hidden = true;
      sendTo.reset();
      clearBtn.disabled = true;
      dropzone.clearError();
      setStatus('Cleared. Select an image to strip metadata.');
    }

    formatSelect.addEventListener('change', handleFormatChange);
    downloadBtn.addEventListener('click', handleDownload);
    clearBtn.addEventListener('click', handleClear);

    root.append(dropzone.element, formatRow, actions, status, previewBox);
    container.replaceChildren(root);

    return () => {
      revokePreview();
      lastResult = null;
      formatSelect.removeEventListener('change', handleFormatChange);
      downloadBtn.removeEventListener('click', handleDownload);
      clearBtn.removeEventListener('click', handleClear);
      sendTo.destroy();
      dropzone.destroy();
    };
  }
};
