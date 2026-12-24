import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { formatFileSize } from '../../../components/fileList.js';
import { createProgress } from '../../../components/progress.js';
import { createSendToControl } from '../../../components/sendTo.js';
import { showToast } from '../../../components/toast.js';
import { setLastOutput } from '../../../core/handoff.js';
import {
  LARGE_PDF_BYTES,
  openPdfForRender,
  renderPdfPageToCanvas,
  yieldToMain
} from '../../../core/pdf.js';
import { loadJSZip, parsePageSelection, stripExtension } from '../../../core/utils.js';

const FORMAT_META = {
  png: { mime: 'image/png', ext: 'png' },
  jpeg: { mime: 'image/jpeg', ext: 'jpg' },
  webp: { mime: 'image/webp', ext: 'webp' }
};

export default {
  id: 'pdf-to-images',
  name: 'PDF to Images',
  category: 'pdf',
  description: 'Render PDF pages as PNG, JPEG, or WebP images locally.',
  keywords: ['pdf', 'images', 'png', 'jpg', 'jpeg', 'webp', 'export', 'render'],
  icon: '→IMG',
  render(container) {
    let currentFile = null;
    let totalPages = 0;
    let isBusy = false;
    let renderedItems = [];
    let objectUrls = [];

    const root = document.createElement('div');
    root.className = 'stack';

    const dropzone = createDropzone({
      accept: '.pdf,application/pdf',
      multiple: false,
      label: 'Drop a PDF file here or tap to browse',
      hint: 'Export pages as PNG, JPEG, or WebP images',
      buttonText: 'Choose PDF file',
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

    const sizeWarning = document.createElement('div');
    sizeWarning.className = 'alert';
    sizeWarning.hidden = true;
    sizeWarning.textContent =
      'Large PDF (> 50 MB) may use significant memory on mobile devices. Pages render one by one.';

    const optionsGrid = document.createElement('div');
    optionsGrid.className = 'control-grid';

    const formatField = document.createElement('div');
    formatField.className = 'field';
    const formatLabel = document.createElement('label');
    formatLabel.className = 'field-label';
    formatLabel.htmlFor = 'pdf2img-format';
    formatLabel.textContent = 'Image format';
    const formatSelect = document.createElement('select');
    formatSelect.id = 'pdf2img-format';
    formatSelect.className = 'select';
    formatSelect.innerHTML = `
      <option value="png" selected>PNG (lossless)</option>
      <option value="jpeg">JPEG (smaller)</option>
      <option value="webp">WebP</option>
    `;
    formatField.append(formatLabel, formatSelect);

    const scaleField = document.createElement('div');
    scaleField.className = 'field';
    const scaleLabel = document.createElement('label');
    scaleLabel.className = 'field-label';
    scaleLabel.htmlFor = 'pdf2img-scale';
    scaleLabel.textContent = 'Resolution';
    const scaleSelect = document.createElement('select');
    scaleSelect.id = 'pdf2img-scale';
    scaleSelect.className = 'select';
    scaleSelect.innerHTML = `
      <option value="1">1x (72 DPI)</option>
      <option value="1.5" selected>1.5x (108 DPI)</option>
      <option value="2">2x (144 DPI)</option>
    `;
    scaleField.append(scaleLabel, scaleSelect);

    const qualityField = document.createElement('div');
    qualityField.className = 'field';
    qualityField.hidden = true;
    const qualityLabel = document.createElement('label');
    qualityLabel.className = 'field-label';
    qualityLabel.htmlFor = 'pdf2img-quality';
    qualityLabel.textContent = 'Quality (0.6–1.0)';
    const qualityInput = document.createElement('input');
    qualityInput.id = 'pdf2img-quality';
    qualityInput.type = 'number';
    qualityInput.className = 'input';
    qualityInput.min = '0.5';
    qualityInput.max = '1';
    qualityInput.step = '0.05';
    qualityInput.value = '0.9';
    qualityField.append(qualityLabel, qualityInput);

    const pagesField = document.createElement('div');
    pagesField.className = 'field';
    const pagesLabel = document.createElement('label');
    pagesLabel.className = 'field-label';
    pagesLabel.htmlFor = 'pdf2img-pages';
    pagesLabel.textContent = 'Pages (blank = all)';
    const pagesInput = document.createElement('input');
    pagesInput.id = 'pdf2img-pages';
    pagesInput.type = 'text';
    pagesInput.className = 'input';
    pagesInput.placeholder = 'All pages (or e.g. 1-3, 5)';
    pagesInput.autocomplete = 'off';
    pagesField.append(pagesLabel, pagesInput);

    optionsGrid.append(formatField, scaleField, qualityField, pagesField);

    const actions = document.createElement('div');
    actions.className = 'row';

    const renderBtn = document.createElement('button');
    renderBtn.type = 'button';
    renderBtn.className = 'btn btn-primary';
    renderBtn.textContent = 'Convert to Images';

    const zipBtn = document.createElement('button');
    zipBtn.type = 'button';
    zipBtn.className = 'btn btn-secondary';
    zipBtn.textContent = 'Download All (.zip)';
    zipBtn.hidden = true;

    const sendTo = createSendToControl('pdf-to-images');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';
    clearBtn.disabled = true;

    actions.append(renderBtn, zipBtn, sendTo.element, clearBtn);

    const progress = createProgress({ label: 'Preparing...', value: 0 });
    progress.hide();

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Select a PDF file to render its pages as images.';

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

    function syncFormat() {
      qualityField.hidden = formatSelect.value === 'png';
    }

    function setBusy(busy) {
      isBusy = busy;
      renderBtn.disabled = busy;
      zipBtn.disabled = busy;
      clearBtn.disabled = busy || !currentFile;
      formatSelect.disabled = busy;
      scaleSelect.disabled = busy;
      qualityInput.disabled = busy;
      pagesInput.disabled = busy;
      dropzone.setDisabled(busy);
    }

    async function handleFileSelected(file) {
      if (!file) return;
      revokeUrls();
      renderedItems = [];
      resultsGrid.replaceChildren();
      zipBtn.hidden = true;

      let pdfJsDoc = null;
      try {
        pdfJsDoc = await openPdfForRender(file);
        const count = pdfJsDoc.numPages;
        if (count === 0) {
          throw new Error('This PDF has no pages.');
        }
        currentFile = file;
        totalPages = count;
        fileInfo.textContent = `${file.name} — ${count} ${count === 1 ? 'page' : 'pages'} (${formatFileSize(file.size)})`;
        fileInfo.hidden = false;
        sizeWarning.hidden = file.size <= LARGE_PDF_BYTES;
        clearBtn.disabled = false;
        setStatus(`Loaded "${file.name}" (${count} pages). Click Convert to Images.`, 'success');
      } catch (err) {
        currentFile = null;
        totalPages = 0;
        fileInfo.hidden = true;
        sizeWarning.hidden = true;
        clearBtn.disabled = true;
        setStatus((err && err.message) || 'Could not read this PDF.', 'error');
      } finally {
        if (pdfJsDoc && typeof pdfJsDoc.destroy === 'function') {
          pdfJsDoc.destroy().catch(() => {});
        }
      }
    }

    async function handleConvert() {
      if (isBusy) return;
      if (!currentFile) {
        setStatus('Please select a PDF file first.', 'error');
        return;
      }

      let pageIndices;
      try {
        if (!pagesInput.value.trim()) {
          pageIndices = Array.from({ length: totalPages }, (_, i) => i);
        } else {
          pageIndices = parsePageSelection(pagesInput.value, totalPages);
        }
      } catch (err) {
        setStatus(err.message, 'error');
        return;
      }

      const fmt = FORMAT_META[formatSelect.value] || FORMAT_META.png;
      const scale = Number(scaleSelect.value) || 1.5;
      const quality = Math.min(1, Math.max(0.5, Number(qualityInput.value) || 0.9));

      revokeUrls();
      renderedItems = [];
      resultsGrid.replaceChildren();
      zipBtn.hidden = true;
      setBusy(true);
      progress.reset('Opening PDF...');
      progress.show();
      setStatus('Rendering PDF pages locally...');

      let pdfJsDoc = null;
      try {
        pdfJsDoc = await openPdfForRender(currentFile);
        const baseName = stripExtension(currentFile.name, 'page');
        const canvas = document.createElement('canvas');
        const fragment = document.createDocumentFragment();

        for (let i = 0; i < pageIndices.length; i += 1) {
          const pageNum = pageIndices[i] + 1;
          const pct = Math.round(((i + 1) / pageIndices.length) * 100);
          progress.setProgress(pct, `Rendering page ${pageNum} (${i + 1}/${pageIndices.length})...`);
          await yieldToMain();

          const { width, height } = await renderPdfPageToCanvas(pdfJsDoc, pageNum, { scale, canvas });
          const blob = await new Promise((resolve) => canvas.toBlob(resolve, fmt.mime, quality));
          if (!blob) {
            throw new Error(`Could not encode page ${pageNum} as ${fmt.ext.toUpperCase()}.`);
          }

          const filename = `${baseName}-page-${String(pageNum).padStart(String(totalPages).length, '0')}.${fmt.ext}`;
          const url = URL.createObjectURL(blob);
          objectUrls.push(url);
          renderedItems.push({ filename, blob, pageNum, width, height });

          const card = document.createElement('div');
          card.className = 'card image-result-card stack';

          const img = document.createElement('img');
          img.className = 'image-result-thumb';
          img.src = url;
          img.alt = `Page ${pageNum}`;

          const meta = document.createElement('p');
          meta.className = 'muted results-count';
          meta.textContent = `Page ${pageNum} · ${width}×${height} · ${formatFileSize(blob.size)}`;

          const dlBtn = document.createElement('button');
          dlBtn.type = 'button';
          dlBtn.className = 'btn btn-secondary';
          dlBtn.textContent = `Download ${fmt.ext.toUpperCase()}`;
          dlBtn.addEventListener('click', () => downloadBlob(blob, filename));

          card.append(img, meta, dlBtn);
          fragment.appendChild(card);
        }

        resultsGrid.replaceChildren(fragment);
        zipBtn.hidden = renderedItems.length === 0;
        if (renderedItems.length > 0) {
          setLastOutput(renderedItems[0].blob, renderedItems[0].filename, 'pdf-to-images');
        }
        showToast(`Rendered ${renderedItems.length} ${renderedItems.length === 1 ? 'image' : 'images'}.`, 'success');
        setStatus(`Rendered ${renderedItems.length} ${renderedItems.length === 1 ? 'page' : 'pages'} as ${fmt.ext.toUpperCase()}.`, 'success');
      } catch (err) {
        progress.hide();
        const msg = (err && err.message) || 'Could not render PDF pages.';
        setStatus(msg, 'error');
        showToast(msg, 'error');
      } finally {
        if (pdfJsDoc && typeof pdfJsDoc.destroy === 'function') {
          pdfJsDoc.destroy().catch(() => {});
        }
        setBusy(false);
      }
    }

    async function handleDownloadZip() {
      if (isBusy || renderedItems.length === 0) return;
      setBusy(true);
      try {
        const JSZip = await loadJSZip();
        const zip = new JSZip();
        for (const item of renderedItems) {
          zip.file(item.filename, item.blob);
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const zipName = `${stripExtension(currentFile?.name, 'pdf')}-images.zip`;
        downloadBlob(zipBlob, zipName);
      } catch (err) {
        showToast((err && err.message) || 'Could not create ZIP archive.', 'error');
      } finally {
        setBusy(false);
      }
    }

    function handleClear() {
      if (isBusy) return;
      revokeUrls();
      currentFile = null;
      totalPages = 0;
      renderedItems = [];
      fileInfo.hidden = true;
      sizeWarning.hidden = true;
      zipBtn.hidden = true;
      resultsGrid.replaceChildren();
      dropzone.clearError();
      progress.hide();
      clearBtn.disabled = true;
      setStatus('Cleared. Select a PDF file to render.');
    }

    formatSelect.addEventListener('change', syncFormat);
    renderBtn.addEventListener('click', handleConvert);
    zipBtn.addEventListener('click', handleDownloadZip);
    clearBtn.addEventListener('click', handleClear);

    root.append(
      dropzone.element,
      fileInfo,
      sizeWarning,
      optionsGrid,
      actions,
      progress.element,
      status,
      resultsGrid
    );
    container.replaceChildren(root);
    syncFormat();

    return () => {
      revokeUrls();
      renderedItems = [];
      formatSelect.removeEventListener('change', syncFormat);
      renderBtn.removeEventListener('click', handleConvert);
      zipBtn.removeEventListener('click', handleDownloadZip);
      clearBtn.removeEventListener('click', handleClear);
      dropzone.destroy();
      progress.destroy();
      sendTo.destroy();
    };
  }
};
