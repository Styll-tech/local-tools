import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { formatFileSize } from '../../../components/fileList.js';
import { createProgress } from '../../../components/progress.js';
import { createSendToControl } from '../../../components/sendTo.js';
import { showToast } from '../../../components/toast.js';
import {
  LARGE_PDF_BYTES,
  loadPdfDocument,
  openPdfForRender,
  renderPdfPageToCanvas,
  yieldToMain
} from '../../../core/pdf.js';
import { stripExtension } from '../../../core/utils.js';
import { PDFDocument } from '../../../vendor/pdf-lib/pdf-lib.esm.min.js';

export default {
  id: 'compress-pdf',
  name: 'Compress PDF',
  category: 'pdf',
  description: 'Reduce PDF file size locally with lossless or image compression.',
  keywords: ['pdf', 'compress', 'reduce', 'size', 'optimize', 'shrink'],
  icon: 'ZIP',
  render(container) {
    let currentFile = null;
    let totalPages = 0;
    let isBusy = false;
    let lastResult = null;

    const root = document.createElement('div');
    root.className = 'stack';

    const dropzone = createDropzone({
      accept: '.pdf,application/pdf',
      multiple: false,
      label: 'Drop a PDF file here or tap to browse',
      hint: 'Optimize PDF structure or recompress pages as JPEG',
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
      'Large PDF (> 50 MB) may use significant memory on mobile devices. Pages process one by one.';

    const optionsGrid = document.createElement('div');
    optionsGrid.className = 'control-grid';

    const modeField = document.createElement('div');
    modeField.className = 'field';
    const modeLabel = document.createElement('label');
    modeLabel.className = 'field-label';
    modeLabel.htmlFor = 'cmp-mode-select';
    modeLabel.textContent = 'Compression mode';
    const modeSelect = document.createElement('select');
    modeSelect.id = 'cmp-mode-select';
    modeSelect.className = 'select';
    modeSelect.innerHTML = `
      <option value="lossless" selected>Lossless (keep selectable text)</option>
      <option value="rasterize">Strong (rasterize pages as JPEG)</option>
    `;
    modeField.append(modeLabel, modeSelect);

    const qualityField = document.createElement('div');
    qualityField.className = 'field';
    qualityField.hidden = true;
    const qualityLabel = document.createElement('label');
    qualityLabel.className = 'field-label';
    qualityLabel.htmlFor = 'cmp-quality-select';
    qualityLabel.textContent = 'JPEG quality';
    const qualitySelect = document.createElement('select');
    qualitySelect.id = 'cmp-quality-select';
    qualitySelect.className = 'select';
    qualitySelect.innerHTML = `
      <option value="0.85">High (0.85)</option>
      <option value="0.7" selected>Balanced (0.70)</option>
      <option value="0.5">Small (0.50)</option>
    `;
    qualityField.append(qualityLabel, qualitySelect);

    const scaleField = document.createElement('div');
    scaleField.className = 'field';
    scaleField.hidden = true;
    const scaleLabel = document.createElement('label');
    scaleLabel.className = 'field-label';
    scaleLabel.htmlFor = 'cmp-scale-select';
    scaleLabel.textContent = 'Render scale';
    const scaleSelect = document.createElement('select');
    scaleSelect.id = 'cmp-scale-select';
    scaleSelect.className = 'select';
    scaleSelect.innerHTML = `
      <option value="1" selected>1x (72 DPI — smallest)</option>
      <option value="1.5">1.5x (108 DPI — sharper)</option>
    `;
    scaleField.append(scaleLabel, scaleSelect);

    const stripMetaLabel = document.createElement('label');
    stripMetaLabel.className = 'check-option';
    const stripMetaCheck = document.createElement('input');
    stripMetaCheck.type = 'checkbox';
    stripMetaCheck.checked = true;
    const stripMetaText = document.createElement('span');
    stripMetaText.textContent = 'Strip metadata';
    stripMetaLabel.append(stripMetaCheck, stripMetaText);

    optionsGrid.append(modeField, qualityField, scaleField, stripMetaLabel);

    const modeNote = document.createElement('p');
    modeNote.className = 'muted results-count';

    const actions = document.createElement('div');
    actions.className = 'row';

    const compressBtn = document.createElement('button');
    compressBtn.type = 'button';
    compressBtn.className = 'btn btn-primary';
    compressBtn.textContent = 'Compress PDF';

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'btn btn-secondary';
    downloadBtn.textContent = 'Download Compressed PDF';
    downloadBtn.hidden = true;

    const sendTo = createSendToControl('compress-pdf');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';
    clearBtn.disabled = true;

    actions.append(compressBtn, downloadBtn, sendTo.element, clearBtn);

    const progress = createProgress({ label: 'Preparing...', value: 0 });
    progress.hide();

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Select a PDF file to compress.';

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

    function syncMode() {
      const isRaster = modeSelect.value === 'rasterize';
      qualityField.hidden = !isRaster;
      scaleField.hidden = !isRaster;
      stripMetaLabel.hidden = isRaster;
      modeNote.textContent = isRaster
        ? 'Strong mode converts each page to a JPEG image (best for scanned PDFs; text will no longer be selectable).'
        : 'Lossless mode optimizes PDF object streams and keeps text selectable.';
    }

    function setBusy(busy) {
      isBusy = busy;
      compressBtn.disabled = busy;
      clearBtn.disabled = busy || !currentFile;
      modeSelect.disabled = busy;
      qualitySelect.disabled = busy;
      scaleSelect.disabled = busy;
      dropzone.setDisabled(busy);
    }

    async function handleFileSelected(file) {
      if (!file) return;
      lastResult = null;
      downloadBtn.hidden = true;

      try {
        const doc = await loadPdfDocument(file);
        const count = doc.getPageCount();
        if (count === 0) {
          throw new Error('This PDF has no pages.');
        }
        currentFile = file;
        totalPages = count;
        fileInfo.textContent = `${file.name} — ${count} ${count === 1 ? 'page' : 'pages'} (${formatFileSize(file.size)})`;
        fileInfo.hidden = false;
        sizeWarning.hidden = file.size <= LARGE_PDF_BYTES;
        clearBtn.disabled = false;
        setStatus(`Loaded "${file.name}" (${formatFileSize(file.size)}). Click Compress PDF.`, 'success');
      } catch (err) {
        currentFile = null;
        totalPages = 0;
        fileInfo.hidden = true;
        sizeWarning.hidden = true;
        clearBtn.disabled = true;
        setStatus((err && err.message) || 'Could not read this PDF.', 'error');
      }
    }

    async function compressLossless(file) {
      progress.setProgress(30, 'Optimizing PDF structure...');
      await yieldToMain();
      const pdfDoc = await loadPdfDocument(file);
      if (stripMetaCheck.checked) {
        pdfDoc.setTitle('');
        pdfDoc.setAuthor('');
        pdfDoc.setSubject('');
        pdfDoc.setKeywords([]);
        pdfDoc.setCreator('');
        pdfDoc.setProducer('');
      }
      progress.setProgress(75, 'Saving optimized PDF...');
      await yieldToMain();
      const bytes = await pdfDoc.save({ useObjectStreams: true, addDefaultPage: false });
      return new Blob([bytes], { type: 'application/pdf' });
    }

    async function compressRasterize(file) {
      const quality = Number(qualitySelect.value) || 0.7;
      const scale = Number(scaleSelect.value) || 1;
      const outDoc = await PDFDocument.create();
      const canvas = document.createElement('canvas');

      let pdfJsDoc = null;
      try {
        pdfJsDoc = await openPdfForRender(file);
        const count = pdfJsDoc.numPages;

        for (let i = 1; i <= count; i += 1) {
          const pct = Math.round((i / count) * 90);
          progress.setProgress(pct, `Compressing page ${i} of ${count}...`);
          await yieldToMain();

          const page = await pdfJsDoc.getPage(i);
          const baseViewport = page.getViewport({ scale: 1 });
          if (typeof page.cleanup === 'function') page.cleanup();

          await renderPdfPageToCanvas(pdfJsDoc, i, { scale, canvas });
          const jpgBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
          if (!jpgBlob) {
            throw new Error(`Could not compress page ${i}.`);
          }

          const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
          const embedded = await outDoc.embedJpg(jpgBytes);
          const outPage = outDoc.addPage([baseViewport.width, baseViewport.height]);
          outPage.drawImage(embedded, {
            x: 0,
            y: 0,
            width: baseViewport.width,
            height: baseViewport.height
          });
        }

        progress.setProgress(95, 'Saving compressed PDF...');
        await yieldToMain();
        const bytes = await outDoc.save({ useObjectStreams: true });
        return new Blob([bytes], { type: 'application/pdf' });
      } finally {
        if (pdfJsDoc && typeof pdfJsDoc.destroy === 'function') {
          pdfJsDoc.destroy().catch(() => {});
        }
      }
    }

    async function handleCompress() {
      if (isBusy) return;
      if (!currentFile) {
        setStatus('Please select a PDF file first.', 'error');
        return;
      }

      setBusy(true);
      lastResult = null;
      downloadBtn.hidden = true;
      progress.reset('Starting compression...');
      progress.show();
      setStatus('Compressing PDF locally...');

      try {
        const blob = modeSelect.value === 'rasterize'
          ? await compressRasterize(currentFile)
          : await compressLossless(currentFile);

        const filename = `${stripExtension(currentFile.name, 'document')}-compressed.pdf`;
        progress.setProgress(100, 'Done');
        lastResult = { blob, filename };
        downloadBtn.hidden = false;

        const origSize = currentFile.size;
        const newSize = blob.size;
        const diffPct = origSize > 0 ? Math.round(((origSize - newSize) / origSize) * 100) : 0;

        downloadBlob(blob, filename);

        if (diffPct > 0) {
          showToast(`Reduced size by ${diffPct}% (${formatFileSize(newSize)}).`, 'success');
          setStatus(
            `Compressed "${currentFile.name}" from ${formatFileSize(origSize)} to ${formatFileSize(newSize)} (${diffPct}% smaller).`,
            'success'
          );
        } else {
          showToast('Compression finished.', 'info');
          const hint = modeSelect.value === 'rasterize'
            ? 'Rasterized output was larger than the original (common for text-only PDFs); try Lossless mode or lower quality/scale.'
            : 'This PDF is already tightly compressed; try Strong mode for scanned pages.';
          setStatus(
            `Saved "${filename}" (${formatFileSize(newSize)} vs ${formatFileSize(origSize)} original). ${hint}`,
            'info'
          );
        }
      } catch (err) {
        progress.hide();
        const msg = (err && err.message) || 'Could not compress this PDF.';
        setStatus(msg, 'error');
        showToast(msg, 'error');
      } finally {
        setBusy(false);
      }
    }

    function handleDownload() {
      if (!lastResult) return;
      downloadBlob(lastResult.blob, lastResult.filename);
    }

    function handleClear() {
      if (isBusy) return;
      currentFile = null;
      totalPages = 0;
      lastResult = null;
      fileInfo.hidden = true;
      sizeWarning.hidden = true;
      downloadBtn.hidden = true;
      dropzone.clearError();
      progress.hide();
      clearBtn.disabled = true;
      setStatus('Cleared. Select a PDF file to compress.');
    }

    modeSelect.addEventListener('change', syncMode);
    compressBtn.addEventListener('click', handleCompress);
    downloadBtn.addEventListener('click', handleDownload);
    clearBtn.addEventListener('click', handleClear);

    root.append(
      dropzone.element,
      fileInfo,
      sizeWarning,
      optionsGrid,
      modeNote,
      actions,
      progress.element,
      status
    );
    container.replaceChildren(root);
    syncMode();

    return () => {
      lastResult = null;
      modeSelect.removeEventListener('change', syncMode);
      compressBtn.removeEventListener('click', handleCompress);
      downloadBtn.removeEventListener('click', handleDownload);
      clearBtn.removeEventListener('click', handleClear);
      dropzone.destroy();
      progress.destroy();
      sendTo.destroy();
    };
  }
};
