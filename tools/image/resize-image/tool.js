import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { formatFileSize } from '../../../components/fileList.js';
import { createSendToControl } from '../../../components/sendTo.js';
import { showToast } from '../../../components/toast.js';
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
  id: 'resize-image',
  name: 'Resize Image',
  category: 'image',
  description: 'Resize images by exact pixels or percentage with aspect ratio lock.',
  keywords: ['image', 'resize', 'scale', 'dimensions', 'width', 'height', 'pixels'],
  icon: 'RES',
  render(container) {
    let currentFile = null;
    let loadedImg = null;
    let origW = 0;
    let origH = 0;
    let lastResult = null;
    let previewUrl = '';

    const root = document.createElement('div');
    root.className = 'stack';

    const dropzone = createDropzone({
      accept: IMAGE_ACCEPT,
      multiple: false,
      label: 'Drop an image here or tap to browse',
      hint: 'Resize by exact pixels or percentage locally',
      buttonText: 'Choose image',
      async onFiles(files) {
        await handleFileSelected(files[0]);
      },
      onError(message) {
        setStatus(message, 'error');
      }
    });

    const fileInfo = document.createElement('div');
    fileInfo.className = 'alert';
    fileInfo.hidden = true;

    const optionsGrid = document.createElement('div');
    optionsGrid.className = 'control-grid';

    const widthField = document.createElement('div');
    widthField.className = 'field';
    const widthLabel = document.createElement('label');
    widthLabel.className = 'field-label';
    widthLabel.htmlFor = 'resize-width-input';
    widthLabel.textContent = 'Width (px)';
    const widthInput = document.createElement('input');
    widthInput.id = 'resize-width-input';
    widthInput.type = 'number';
    widthInput.className = 'input';
    widthInput.min = '1';
    widthInput.max = '10000';
    widthField.append(widthLabel, widthInput);

    const heightField = document.createElement('div');
    heightField.className = 'field';
    const heightLabel = document.createElement('label');
    heightLabel.className = 'field-label';
    heightLabel.htmlFor = 'resize-height-input';
    heightLabel.textContent = 'Height (px)';
    const heightInput = document.createElement('input');
    heightInput.id = 'resize-height-input';
    heightInput.type = 'number';
    heightInput.className = 'input';
    heightInput.min = '1';
    heightInput.max = '10000';
    heightField.append(heightLabel, heightInput);

    const formatField = document.createElement('div');
    formatField.className = 'field';
    const formatLabel = document.createElement('label');
    formatLabel.className = 'field-label';
    formatLabel.htmlFor = 'resize-format-select';
    formatLabel.textContent = 'Output format';
    const formatSelect = document.createElement('select');
    formatSelect.id = 'resize-format-select';
    formatSelect.className = 'select';
    formatSelect.innerHTML = `
      <option value="original" selected>Keep original</option>
      <option value="png">PNG</option>
      <option value="jpeg">JPEG</option>
      <option value="webp">WebP</option>
    `;
    formatField.append(formatLabel, formatSelect);

    const lockLabel = document.createElement('label');
    lockLabel.className = 'check-option';
    const lockCheck = document.createElement('input');
    lockCheck.type = 'checkbox';
    lockCheck.checked = true;
    const lockText = document.createElement('span');
    lockText.textContent = 'Lock aspect ratio';
    lockLabel.append(lockCheck, lockText);

    optionsGrid.append(widthField, heightField, formatField, lockLabel);

    const presetsRow = document.createElement('div');
    presetsRow.className = 'row';
    for (const pct of [25, 50, 75, 150, 200]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-ghost';
      btn.dataset.scale = String(pct);
      btn.textContent = `${pct}%`;
      presetsRow.appendChild(btn);
    }

    const actions = document.createElement('div');
    actions.className = 'row';

    const resizeBtn = document.createElement('button');
    resizeBtn.type = 'button';
    resizeBtn.className = 'btn btn-primary';
    resizeBtn.textContent = 'Resize & Download';

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'btn btn-secondary';
    downloadBtn.textContent = 'Download Again';
    downloadBtn.hidden = true;

    const sendTo = createSendToControl('resize-image');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';
    clearBtn.disabled = true;

    actions.append(resizeBtn, downloadBtn, sendTo.element, clearBtn);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Select an image to resize.';

    const previewBox = document.createElement('div');
    previewBox.className = 'qr-preview-box';
    previewBox.hidden = true;

    const previewImg = document.createElement('img');
    previewImg.className = 'image-result-thumb';
    previewImg.style.maxHeight = '280px';
    previewImg.alt = 'Resized image preview';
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

    async function handleFileSelected(file) {
      if (!file) return;
      revokePreview();
      lastResult = null;
      downloadBtn.hidden = true;

      try {
        const { img, width, height } = await loadImageFromFile(file);
        currentFile = file;
        loadedImg = img;
        origW = width;
        origH = height;
        widthInput.value = String(width);
        heightInput.value = String(height);
        fileInfo.textContent = `${file.name} — ${width} × ${height} px (${formatFileSize(file.size)})`;
        fileInfo.hidden = false;
        clearBtn.disabled = false;

        previewUrl = URL.createObjectURL(file);
        previewImg.src = previewUrl;
        previewBox.hidden = false;

        setStatus(`Loaded "${file.name}" (${width} × ${height} px). Set target dimensions and click Resize & Download.`, 'success');
      } catch (err) {
        currentFile = null;
        loadedImg = null;
        origW = 0;
        origH = 0;
        fileInfo.hidden = true;
        previewBox.hidden = true;
        clearBtn.disabled = true;
        setStatus((err && err.message) || 'Could not load image.', 'error');
      }
    }

    function handleWidthInput() {
      if (!lockCheck.checked || !origW || !origH) return;
      const w = Number(widthInput.value);
      if (Number.isFinite(w) && w > 0) {
        heightInput.value = String(Math.max(1, Math.round((w / origW) * origH)));
      }
    }

    function handleHeightInput() {
      if (!lockCheck.checked || !origW || !origH) return;
      const h = Number(heightInput.value);
      if (Number.isFinite(h) && h > 0) {
        widthInput.value = String(Math.max(1, Math.round((h / origH) * origW)));
      }
    }

    function handlePresetClick(event) {
      const btn = event.target.closest('button[data-scale]');
      if (!btn) return;
      if (!origW || !origH) {
        setStatus('Select an image first.', 'error');
        return;
      }
      const pct = Number(btn.dataset.scale) / 100;
      widthInput.value = String(Math.max(1, Math.round(origW * pct)));
      heightInput.value = String(Math.max(1, Math.round(origH * pct)));
    }

    async function handleResize() {
      if (!currentFile || !loadedImg) {
        setStatus('Please select an image first.', 'error');
        return;
      }

      const targetW = Math.round(Number(widthInput.value));
      const targetH = Math.round(Number(heightInput.value));
      if (!Number.isFinite(targetW) || !Number.isFinite(targetH) || targetW < 1 || targetH < 1 || targetW > 10000 || targetH > 10000) {
        setStatus('Enter width and height between 1 and 10000 pixels.', 'error');
        return;
      }

      const chosen = formatSelect.value;
      const targetFmt = chosen === 'original' ? detectImageFormat(currentFile) : chosen;
      const fmtMeta = IMAGE_FORMATS[targetFmt] || IMAGE_FORMATS.png;

      try {
        const canvas = renderTransformedCanvas(loadedImg, {
          width: targetW,
          height: targetH,
          background: fmtMeta.alpha ? null : '#ffffff'
        });
        const blob = await canvasToImageBlob(canvas, targetFmt, 0.92);
        const filename = `${stripExtension(currentFile.name, 'image')}-${targetW}x${targetH}.${fmtMeta.ext}`;

        revokePreview();
        previewUrl = URL.createObjectURL(blob);
        previewImg.src = previewUrl;
        previewBox.hidden = false;

        lastResult = { blob, filename };
        downloadBtn.hidden = false;
        downloadBlob(blob, filename);
        showToast(`Resized to ${targetW}×${targetH} px.`, 'success');
        setStatus(`Resized to ${targetW} × ${targetH} px (${formatFileSize(blob.size)}) as "${filename}".`, 'success');
      } catch (err) {
        const msg = (err && err.message) || 'Could not resize image.';
        setStatus(msg, 'error');
        showToast(msg, 'error');
      }
    }

    function handleDownloadAgain() {
      if (!lastResult) return;
      downloadBlob(lastResult.blob, lastResult.filename);
    }

    function handleClear() {
      revokePreview();
      currentFile = null;
      loadedImg = null;
      origW = 0;
      origH = 0;
      lastResult = null;
      widthInput.value = '';
      heightInput.value = '';
      fileInfo.hidden = true;
      previewBox.hidden = true;
      downloadBtn.hidden = true;
      dropzone.clearError();
      clearBtn.disabled = true;
      setStatus('Cleared. Select an image to resize.');
    }

    widthInput.addEventListener('input', handleWidthInput);
    heightInput.addEventListener('input', handleHeightInput);
    presetsRow.addEventListener('click', handlePresetClick);
    resizeBtn.addEventListener('click', handleResize);
    downloadBtn.addEventListener('click', handleDownloadAgain);
    clearBtn.addEventListener('click', handleClear);

    root.append(
      dropzone.element,
      fileInfo,
      optionsGrid,
      presetsRow,
      actions,
      status,
      previewBox
    );
    container.replaceChildren(root);

    return () => {
      revokePreview();
      lastResult = null;
      loadedImg = null;
      widthInput.removeEventListener('input', handleWidthInput);
      heightInput.removeEventListener('input', handleHeightInput);
      presetsRow.removeEventListener('click', handlePresetClick);
      resizeBtn.removeEventListener('click', handleResize);
      downloadBtn.removeEventListener('click', handleDownloadAgain);
      clearBtn.removeEventListener('click', handleClear);
      dropzone.destroy();
      sendTo.destroy();
    };
  }
};
