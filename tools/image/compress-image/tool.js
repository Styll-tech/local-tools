import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { createFileList, formatFileSize } from '../../../components/fileList.js';
import { createProgress } from '../../../components/progress.js';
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
import { yieldToMain } from '../../../core/pdf.js';
import { loadJSZip, stripExtension } from '../../../core/utils.js';

export default {
  id: 'compress-image',
  name: 'Compress Image',
  category: 'image',
  description: 'Compress PNG, JPG, and WebP images locally with size preview.',
  keywords: ['image', 'compress', 'optimize', 'reduce', 'size', 'jpg', 'webp', 'png'],
  icon: 'IMG-',
  render(container) {
    let isBusy = false;
    let results = [];
    let objectUrls = [];

    const root = document.createElement('div');
    root.className = 'stack';

    const dropzone = createDropzone({
      accept: IMAGE_ACCEPT,
      multiple: true,
      label: 'Drop images here or tap to browse',
      hint: 'Supports PNG, JPG, WebP, AVIF, BMP, and GIF',
      buttonText: 'Choose images',
      onFiles(files) {
        fileList.addFiles(files);
        updateSummary();
      },
      onError(message) {
        setStatus(message, 'error');
      }
    });

    const summaryText = document.createElement('p');
    summaryText.className = 'muted results-count';

    const fileList = createFileList({
      reorderable: false,
      emptyText: 'No images added yet.',
      onChange() {
        updateSummary();
      }
    });

    const optionsGrid = document.createElement('div');
    optionsGrid.className = 'control-grid';

    const formatField = document.createElement('div');
    formatField.className = 'field';
    const formatLabel = document.createElement('label');
    formatLabel.className = 'field-label';
    formatLabel.htmlFor = 'cmp-img-format';
    formatLabel.textContent = 'Output format';
    const formatSelect = document.createElement('select');
    formatSelect.id = 'cmp-img-format';
    formatSelect.className = 'select';
    formatSelect.innerHTML = `
      <option value="auto" selected>Auto (keep JPG/WebP, PNG→WebP)</option>
      <option value="webp">WebP (best compression)</option>
      <option value="jpeg">JPEG</option>
      <option value="png">PNG (lossless)</option>
    `;
    formatField.append(formatLabel, formatSelect);

    const maxDimField = document.createElement('div');
    maxDimField.className = 'field';
    const maxDimLabel = document.createElement('label');
    maxDimLabel.className = 'field-label';
    maxDimLabel.htmlFor = 'cmp-img-maxdim';
    maxDimLabel.textContent = 'Max dimension';
    const maxDimSelect = document.createElement('select');
    maxDimSelect.id = 'cmp-img-maxdim';
    maxDimSelect.className = 'select';
    maxDimSelect.innerHTML = `
      <option value="0" selected>Keep original size</option>
      <option value="1920">1920 px</option>
      <option value="1280">1280 px</option>
      <option value="800">800 px</option>
    `;
    maxDimField.append(maxDimLabel, maxDimSelect);

    const qualityField = document.createElement('div');
    qualityField.className = 'field';
    const qualityHeader = document.createElement('div');
    qualityHeader.className = 'progress-header';
    const qualityLabel = document.createElement('label');
    qualityLabel.className = 'field-label';
    qualityLabel.htmlFor = 'cmp-img-quality';
    qualityLabel.textContent = 'Quality';
    const qualityVal = document.createElement('span');
    qualityVal.className = 'progress-percent';
    qualityVal.textContent = '75%';
    qualityHeader.append(qualityLabel, qualityVal);

    const qualityRange = document.createElement('input');
    qualityRange.id = 'cmp-img-quality';
    qualityRange.type = 'range';
    qualityRange.className = 'range-input';
    qualityRange.min = '10';
    qualityRange.max = '100';
    qualityRange.value = '75';
    qualityField.append(qualityHeader, qualityRange);

    const bgField = document.createElement('div');
    bgField.className = 'field';
    const bgLabel = document.createElement('label');
    bgLabel.className = 'field-label';
    bgLabel.htmlFor = 'cmp-img-bg';
    bgLabel.textContent = 'JPEG background';
    const bgInput = document.createElement('input');
    bgInput.id = 'cmp-img-bg';
    bgInput.type = 'color';
    bgInput.className = 'color-input';
    bgInput.value = '#ffffff';
    bgField.append(bgLabel, bgInput);

    optionsGrid.append(formatField, maxDimField, qualityField, bgField);

    const actions = document.createElement('div');
    actions.className = 'row';

    const compressBtn = document.createElement('button');
    compressBtn.type = 'button';
    compressBtn.className = 'btn btn-primary';
    compressBtn.textContent = 'Compress Images';

    const zipBtn = document.createElement('button');
    zipBtn.type = 'button';
    zipBtn.className = 'btn btn-secondary';
    zipBtn.textContent = 'Download All (.zip)';
    zipBtn.hidden = true;

    const sendTo = createSendToControl('compress-image');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear All';

    actions.append(compressBtn, zipBtn, sendTo.element, clearBtn);

    const progress = createProgress({ label: 'Preparing...', value: 0 });
    progress.hide();

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Add one or more images and click Compress Images.';

    const resultsGrid = document.createElement('div');
    resultsGrid.className = 'image-result-grid';

    function revokeUrls() {
      for (const url of objectUrls) {
        URL.revokeObjectURL(url);
      }
      objectUrls = [];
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

    function updateSummary() {
      const files = fileList.getFiles();
      const total = files.reduce((sum, f) => sum + (f.size || 0), 0);
      summaryText.textContent = files.length > 0
        ? `${files.length} ${files.length === 1 ? 'image' : 'images'} selected (${formatFileSize(total)})`
        : '0 images selected';
      clearBtn.disabled = isBusy || files.length === 0;
    }

    function setBusy(busy) {
      isBusy = busy;
      compressBtn.disabled = busy;
      zipBtn.disabled = busy;
      clearBtn.disabled = busy || fileList.getFiles().length === 0;
      dropzone.setDisabled(busy);
    }

    function resolveTargetFormat(file) {
      const mode = formatSelect.value;
      if (mode !== 'auto') return mode;
      const detected = detectImageFormat(file);
      if (detected === 'jpeg' || detected === 'webp' || detected === 'avif') {
        return detected;
      }
      return 'webp';
    }

    async function handleCompress() {
      if (isBusy) return;
      const files = fileList.getFiles();
      if (files.length === 0) {
        setStatus('Add at least 1 image first.', 'error');
        return;
      }

      revokeUrls();
      results = [];
      resultsGrid.replaceChildren();
      zipBtn.hidden = true;
      setBusy(true);
      progress.reset('Starting...');
      progress.show();
      setStatus('Compressing images locally...');

      const quality = Math.min(1, Math.max(0.1, Number(qualityRange.value) / 100));
      const maxDim = Number(maxDimSelect.value) || 0;

      try {
        let totalOrig = 0;
        let totalOut = 0;
        const fragment = document.createDocumentFragment();

        for (let i = 0; i < files.length; i += 1) {
          const file = files[i];
          const pct = Math.round(((i + 1) / files.length) * 100);
          progress.setProgress(pct, `Compressing ${file.name} (${i + 1}/${files.length})...`);
          await yieldToMain();

          const { img, width, height } = await loadImageFromFile(file);
          let targetW = width;
          let targetH = height;
          if (maxDim > 0 && (width > maxDim || height > maxDim)) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            targetW = Math.max(1, Math.round(width * ratio));
            targetH = Math.max(1, Math.round(height * ratio));
          }

          const targetFmt = resolveTargetFormat(file);
          const fmtMeta = IMAGE_FORMATS[targetFmt] || IMAGE_FORMATS.webp;
          const canvas = renderTransformedCanvas(img, {
            width: targetW,
            height: targetH,
            background: fmtMeta.alpha ? null : bgInput.value
          });

          const blob = await canvasToImageBlob(canvas, targetFmt, quality);
          const filename = `${stripExtension(file.name, 'image')}-compressed.${fmtMeta.ext}`;
          const url = URL.createObjectURL(blob);
          objectUrls.push(url);

          totalOrig += file.size;
          totalOut += blob.size;
          results.push({ filename, blob });

          const savedPct = file.size > 0 ? Math.round(((file.size - blob.size) / file.size) * 100) : 0;
          const card = document.createElement('div');
          card.className = 'card image-result-card stack';

          const preview = document.createElement('img');
          preview.className = 'image-result-thumb';
          preview.src = url;
          preview.alt = filename;

          const title = document.createElement('strong');
          title.className = 'file-item-name';
          title.textContent = filename;
          title.title = filename;

          const meta = document.createElement('p');
          meta.className = 'muted results-count';
          meta.textContent = savedPct >= 0
            ? `${targetW}×${targetH} · ${formatFileSize(file.size)} → ${formatFileSize(blob.size)} (${savedPct}% smaller)`
            : `${targetW}×${targetH} · ${formatFileSize(file.size)} → ${formatFileSize(blob.size)}`;

          const dlBtn = document.createElement('button');
          dlBtn.type = 'button';
          dlBtn.className = 'btn btn-secondary';
          dlBtn.textContent = 'Download';
          dlBtn.addEventListener('click', () => downloadBlob(blob, filename));

          card.append(preview, title, meta, dlBtn);
          fragment.appendChild(card);
        }

        resultsGrid.replaceChildren(fragment);
        zipBtn.hidden = results.length <= 1;

        if (results.length === 1) {
          downloadBlob(results[0].blob, results[0].filename);
        } else if (results.length > 1) {
          setLastOutput(results[0].blob, results[0].filename, 'compress-image');
        }

        const totalSaved = totalOrig > 0 ? Math.round(((totalOrig - totalOut) / totalOrig) * 100) : 0;
        const summaryMsg = totalSaved > 0
          ? `Compressed ${results.length} ${results.length === 1 ? 'image' : 'images'}: ${formatFileSize(totalOrig)} → ${formatFileSize(totalOut)} (${totalSaved}% smaller).`
          : `Processed ${results.length} ${results.length === 1 ? 'image' : 'images'} (${formatFileSize(totalOut)}). Try lowering quality or choosing WebP for smaller files.`;

        showToast(`Compressed ${results.length} ${results.length === 1 ? 'image' : 'images'}.`, 'success');
        setStatus(summaryMsg, totalSaved > 0 ? 'success' : 'info');
      } catch (err) {
        progress.hide();
        const msg = (err && err.message) || 'Could not compress images.';
        setStatus(msg, 'error');
        showToast(msg, 'error');
      } finally {
        setBusy(false);
      }
    }

    async function handleDownloadZip() {
      if (isBusy || results.length === 0) return;
      setBusy(true);
      try {
        const JSZip = await loadJSZip();
        const zip = new JSZip();
        for (const item of results) {
          zip.file(item.filename, item.blob);
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        downloadBlob(zipBlob, 'compressed-images.zip');
      } catch (err) {
        showToast((err && err.message) || 'Could not create ZIP archive.', 'error');
      } finally {
        setBusy(false);
      }
    }

    function handleQualityInput() {
      qualityVal.textContent = `${qualityRange.value}%`;
    }

    function handleClear() {
      if (isBusy) return;
      revokeUrls();
      results = [];
      resultsGrid.replaceChildren();
      zipBtn.hidden = true;
      fileList.clear();
      dropzone.clearError();
      progress.hide();
      updateSummary();
      setStatus('Cleared. Add images to compress.');
    }

    qualityRange.addEventListener('input', handleQualityInput);
    compressBtn.addEventListener('click', handleCompress);
    zipBtn.addEventListener('click', handleDownloadZip);
    clearBtn.addEventListener('click', handleClear);

    root.append(
      dropzone.element,
      summaryText,
      fileList.element,
      optionsGrid,
      actions,
      progress.element,
      status,
      resultsGrid
    );
    container.replaceChildren(root);
    updateSummary();

    return () => {
      revokeUrls();
      results = [];
      qualityRange.removeEventListener('input', handleQualityInput);
      compressBtn.removeEventListener('click', handleCompress);
      zipBtn.removeEventListener('click', handleDownloadZip);
      clearBtn.removeEventListener('click', handleClear);
      dropzone.destroy();
      fileList.destroy();
      progress.destroy();
      sendTo.destroy();
    };
  }
};
