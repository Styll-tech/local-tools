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
  loadImageFromFile,
  renderTransformedCanvas
} from '../../../core/image.js';
import { yieldToMain } from '../../../core/pdf.js';
import { loadJSZip, stripExtension } from '../../../core/utils.js';

export default {
  id: 'convert-image',
  name: 'Convert Image',
  category: 'image',
  description: 'Convert images between PNG, JPG, WebP, AVIF, and BMP locally.',
  keywords: ['image', 'convert', 'png', 'jpg', 'jpeg', 'webp', 'avif', 'bmp'],
  icon: 'FMT',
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
      hint: 'Convert to PNG, JPEG, WebP, AVIF, or BMP locally',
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
    formatLabel.htmlFor = 'conv-img-format';
    formatLabel.textContent = 'Target format';
    const formatSelect = document.createElement('select');
    formatSelect.id = 'conv-img-format';
    formatSelect.className = 'select';
    formatSelect.innerHTML = `
      <option value="png" selected>PNG</option>
      <option value="jpeg">JPEG</option>
      <option value="webp">WebP</option>
      <option value="avif">AVIF</option>
      <option value="bmp">BMP</option>
    `;
    formatField.append(formatLabel, formatSelect);

    const qualityField = document.createElement('div');
    qualityField.className = 'field';
    qualityField.hidden = true;
    const qualityHeader = document.createElement('div');
    qualityHeader.className = 'progress-header';
    const qualityLabel = document.createElement('label');
    qualityLabel.className = 'field-label';
    qualityLabel.htmlFor = 'conv-img-quality';
    qualityLabel.textContent = 'Quality';
    const qualityVal = document.createElement('span');
    qualityVal.className = 'progress-percent';
    qualityVal.textContent = '90%';
    qualityHeader.append(qualityLabel, qualityVal);

    const qualityRange = document.createElement('input');
    qualityRange.id = 'conv-img-quality';
    qualityRange.type = 'range';
    qualityRange.className = 'range-input';
    qualityRange.min = '10';
    qualityRange.max = '100';
    qualityRange.value = '90';
    qualityField.append(qualityHeader, qualityRange);

    const bgField = document.createElement('div');
    bgField.className = 'field';
    bgField.hidden = true;
    const bgLabel = document.createElement('label');
    bgLabel.className = 'field-label';
    bgLabel.htmlFor = 'conv-img-bg';
    bgLabel.textContent = 'Background fill';
    const bgInput = document.createElement('input');
    bgInput.id = 'conv-img-bg';
    bgInput.type = 'color';
    bgInput.className = 'color-input';
    bgInput.value = '#ffffff';
    bgField.append(bgLabel, bgInput);

    optionsGrid.append(formatField, qualityField, bgField);

    const actions = document.createElement('div');
    actions.className = 'row';

    const convertBtn = document.createElement('button');
    convertBtn.type = 'button';
    convertBtn.className = 'btn btn-primary';
    convertBtn.textContent = 'Convert Images';

    const zipBtn = document.createElement('button');
    zipBtn.type = 'button';
    zipBtn.className = 'btn btn-secondary';
    zipBtn.textContent = 'Download All (.zip)';
    zipBtn.hidden = true;

    const sendTo = createSendToControl('convert-image');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear All';

    actions.append(convertBtn, zipBtn, sendTo.element, clearBtn);

    const progress = createProgress({ label: 'Preparing...', value: 0 });
    progress.hide();

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Add one or more images, choose a target format, and click Convert Images.';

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

    function syncFormatOptions() {
      const fmt = IMAGE_FORMATS[formatSelect.value] || IMAGE_FORMATS.png;
      qualityField.hidden = !fmt.lossy;
      bgField.hidden = fmt.alpha;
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
      convertBtn.disabled = busy;
      zipBtn.disabled = busy;
      clearBtn.disabled = busy || fileList.getFiles().length === 0;
      formatSelect.disabled = busy;
      dropzone.setDisabled(busy);
    }

    async function handleConvert() {
      if (isBusy) return;
      const files = fileList.getFiles();
      if (files.length === 0) {
        setStatus('Add at least 1 image first.', 'error');
        return;
      }

      const targetFmt = formatSelect.value;
      const fmtMeta = IMAGE_FORMATS[targetFmt] || IMAGE_FORMATS.png;
      const quality = Math.min(1, Math.max(0.1, Number(qualityRange.value) / 100));

      revokeUrls();
      results = [];
      resultsGrid.replaceChildren();
      zipBtn.hidden = true;
      setBusy(true);
      progress.reset('Starting...');
      progress.show();
      setStatus(`Converting to ${fmtMeta.label} locally...`);

      try {
        const fragment = document.createDocumentFragment();

        for (let i = 0; i < files.length; i += 1) {
          const file = files[i];
          const pct = Math.round(((i + 1) / files.length) * 100);
          progress.setProgress(pct, `Converting ${file.name} (${i + 1}/${files.length})...`);
          await yieldToMain();

          const { img, width, height } = await loadImageFromFile(file);
          const canvas = renderTransformedCanvas(img, {
            width,
            height,
            background: fmtMeta.alpha ? null : bgInput.value
          });

          const blob = await canvasToImageBlob(canvas, targetFmt, quality);
          const filename = `${stripExtension(file.name, 'image')}.${fmtMeta.ext}`;
          const url = URL.createObjectURL(blob);
          objectUrls.push(url);
          results.push({ filename, blob });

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
          meta.textContent = `${width}×${height} · ${fmtMeta.label} · ${formatFileSize(blob.size)}`;

          const dlBtn = document.createElement('button');
          dlBtn.type = 'button';
          dlBtn.className = 'btn btn-secondary';
          dlBtn.textContent = `Download ${fmtMeta.label}`;
          dlBtn.addEventListener('click', () => downloadBlob(blob, filename));

          card.append(preview, title, meta, dlBtn);
          fragment.appendChild(card);
        }

        resultsGrid.replaceChildren(fragment);
        zipBtn.hidden = results.length <= 1;

        if (results.length === 1) {
          downloadBlob(results[0].blob, results[0].filename);
        } else if (results.length > 1) {
          setLastOutput(results[0].blob, results[0].filename, 'convert-image');
        }

        showToast(`Converted ${results.length} ${results.length === 1 ? 'image' : 'images'} to ${fmtMeta.label}.`, 'success');
        setStatus(`Converted ${results.length} ${results.length === 1 ? 'image' : 'images'} to ${fmtMeta.label}.`, 'success');
      } catch (err) {
        progress.hide();
        const msg = (err && err.message) || 'Could not convert images.';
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
        downloadBlob(zipBlob, `converted-${formatSelect.value}.zip`);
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
      setStatus('Cleared. Add images to convert.');
    }

    formatSelect.addEventListener('change', syncFormatOptions);
    qualityRange.addEventListener('input', handleQualityInput);
    convertBtn.addEventListener('click', handleConvert);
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
    syncFormatOptions();
    updateSummary();

    return () => {
      revokeUrls();
      results = [];
      formatSelect.removeEventListener('change', syncFormatOptions);
      qualityRange.removeEventListener('input', handleQualityInput);
      convertBtn.removeEventListener('click', handleConvert);
      zipBtn.removeEventListener('click', handleDownloadZip);
      clearBtn.removeEventListener('click', handleClear);
      dropzone.destroy();
      fileList.destroy();
      progress.destroy();
      sendTo.destroy();
    };
  }
};
