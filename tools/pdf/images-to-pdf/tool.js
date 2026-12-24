import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { createFileList, formatFileSize } from '../../../components/fileList.js';
import { createProgress } from '../../../components/progress.js';
import { createSendToControl } from '../../../components/sendTo.js';
import { showToast } from '../../../components/toast.js';
import { yieldToMain } from '../../../core/pdf.js';
import { PDFDocument } from '../../../vendor/pdf-lib/pdf-lib.esm.min.js';

const PAGE_SIZES = {
  a4: [595.28, 841.89],
  letter: [612, 792]
};

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Could not decode image "${file.name}".`));
    };
    img.src = url;
  });
}

async function embedImageFile(pdfDoc, file) {
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());

  if (type === 'image/png' || name.endsWith('.png')) {
    try {
      return await pdfDoc.embedPng(bytes);
    } catch {
      // Fall back to canvas normalization below.
    }
  }

  if (type === 'image/jpeg' || type === 'image/jpg' || name.endsWith('.jpg') || name.endsWith('.jpeg')) {
    try {
      return await pdfDoc.embedJpg(bytes);
    } catch {
      // Fall back to canvas normalization below.
    }
  }

  const img = await loadImageElement(file);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, img.naturalWidth || img.width);
  canvas.height = Math.max(1, img.naturalHeight || img.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);

  const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!pngBlob) {
    throw new Error(`Could not convert image "${file.name}".`);
  }
  return pdfDoc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
}

export default {
  id: 'images-to-pdf',
  name: 'Images to PDF',
  category: 'pdf',
  description: 'Convert PNG, JPG, WebP, and BMP images into a single PDF.',
  keywords: ['images', 'pdf', 'jpg', 'png', 'webp', 'convert', 'photos'],
  icon: 'IMG→',
  render(container) {
    let isBusy = false;
    let lastResult = null;

    const root = document.createElement('div');
    root.className = 'stack';

    const dropzone = createDropzone({
      accept: 'image/png,image/jpeg,image/webp,image/bmp,.png,.jpg,.jpeg,.webp,.bmp',
      multiple: true,
      label: 'Drop images here or tap to browse',
      hint: 'Supports PNG, JPG, WebP, and BMP. Reorder images below.',
      buttonText: 'Choose images',
      onFiles(files) {
        lastResult = null;
        downloadBtn.hidden = true;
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
      reorderable: true,
      emptyText: 'No images added yet.',
      onChange() {
        lastResult = null;
        downloadBtn.hidden = true;
        updateSummary();
      }
    });

    const optionsGrid = document.createElement('div');
    optionsGrid.className = 'control-grid';

    const sizeField = document.createElement('div');
    sizeField.className = 'field';
    const sizeLabel = document.createElement('label');
    sizeLabel.className = 'field-label';
    sizeLabel.htmlFor = 'img2pdf-size';
    sizeLabel.textContent = 'Page size';
    const sizeSelect = document.createElement('select');
    sizeSelect.id = 'img2pdf-size';
    sizeSelect.className = 'select';
    sizeSelect.innerHTML = `
      <option value="a4" selected>A4</option>
      <option value="letter">Letter</option>
      <option value="fit">Fit to image</option>
    `;
    sizeField.append(sizeLabel, sizeSelect);

    const orientField = document.createElement('div');
    orientField.className = 'field';
    const orientLabel = document.createElement('label');
    orientLabel.className = 'field-label';
    orientLabel.htmlFor = 'img2pdf-orient';
    orientLabel.textContent = 'Orientation';
    const orientSelect = document.createElement('select');
    orientSelect.id = 'img2pdf-orient';
    orientSelect.className = 'select';
    orientSelect.innerHTML = `
      <option value="auto" selected>Auto (match image)</option>
      <option value="portrait">Portrait</option>
      <option value="landscape">Landscape</option>
    `;
    orientField.append(orientLabel, orientSelect);

    const marginField = document.createElement('div');
    marginField.className = 'field';
    const marginLabel = document.createElement('label');
    marginLabel.className = 'field-label';
    marginLabel.htmlFor = 'img2pdf-margin';
    marginLabel.textContent = 'Margin';
    const marginSelect = document.createElement('select');
    marginSelect.id = 'img2pdf-margin';
    marginSelect.className = 'select';
    marginSelect.innerHTML = `
      <option value="0">None (0 pt)</option>
      <option value="20" selected>Small (20 pt)</option>
      <option value="40">Medium (40 pt)</option>
    `;
    marginField.append(marginLabel, marginSelect);

    const nameField = document.createElement('div');
    nameField.className = 'field';
    const nameLabel = document.createElement('label');
    nameLabel.className = 'field-label';
    nameLabel.htmlFor = 'img2pdf-filename';
    nameLabel.textContent = 'Output filename';
    const nameInput = document.createElement('input');
    nameInput.id = 'img2pdf-filename';
    nameInput.type = 'text';
    nameInput.className = 'input';
    nameInput.value = 'images.pdf';
    nameField.append(nameLabel, nameInput);

    optionsGrid.append(sizeField, orientField, marginField, nameField);

    const actions = document.createElement('div');
    actions.className = 'row';

    const convertBtn = document.createElement('button');
    convertBtn.type = 'button';
    convertBtn.className = 'btn btn-primary';
    convertBtn.textContent = 'Create PDF';

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'btn btn-secondary';
    downloadBtn.textContent = 'Download PDF';
    downloadBtn.hidden = true;

    const sendTo = createSendToControl('images-to-pdf');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear All';

    actions.append(convertBtn, downloadBtn, sendTo.element, clearBtn);

    const progress = createProgress({ label: 'Preparing...', value: 0 });
    progress.hide();

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Add one or more images, arrange their order, and click Create PDF.';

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
      convertBtn.disabled = busy;
      clearBtn.disabled = busy || fileList.getFiles().length === 0;
      sizeSelect.disabled = busy;
      orientSelect.disabled = busy;
      marginSelect.disabled = busy;
      nameInput.disabled = busy;
      dropzone.setDisabled(busy);
    }

    async function handleConvert() {
      if (isBusy) return;
      const files = fileList.getFiles();
      if (files.length === 0) {
        setStatus('Add at least 1 image first.', 'error');
        return;
      }

      const rawName = nameInput.value.trim() || 'images.pdf';
      const filename = /\.pdf$/i.test(rawName) ? rawName : `${rawName}.pdf`;
      nameInput.value = filename;

      setBusy(true);
      lastResult = null;
      downloadBtn.hidden = true;
      progress.reset('Starting...');
      progress.show();
      setStatus('Converting images to PDF locally...');

      try {
        const pdfDoc = await PDFDocument.create();
        const sizeMode = sizeSelect.value;
        const orientMode = orientSelect.value;
        const margin = Number(marginSelect.value) || 0;

        for (let i = 0; i < files.length; i += 1) {
          const file = files[i];
          const pct = Math.round((i / files.length) * 90);
          progress.setProgress(pct, `Embedding ${file.name} (${i + 1}/${files.length})...`);
          await yieldToMain();

          const embedded = await embedImageFile(pdfDoc, file);
          const imgW = embedded.width;
          const imgH = embedded.height;

          let pageW;
          let pageH;
          if (sizeMode === 'fit') {
            pageW = imgW + margin * 2;
            pageH = imgH + margin * 2;
          } else {
            const [shortSide, longSide] = PAGE_SIZES[sizeMode] || PAGE_SIZES.a4;
            const isLandscape = orientMode === 'landscape' || (orientMode === 'auto' && imgW > imgH);
            pageW = isLandscape ? longSide : shortSide;
            pageH = isLandscape ? shortSide : longSide;
          }

          const page = pdfDoc.addPage([pageW, pageH]);
          const availW = Math.max(1, pageW - margin * 2);
          const availH = Math.max(1, pageH - margin * 2);
          const scale = Math.min(availW / imgW, availH / imgH);
          const drawW = imgW * scale;
          const drawH = imgH * scale;

          page.drawImage(embedded, {
            x: (pageW - drawW) / 2,
            y: (pageH - drawH) / 2,
            width: drawW,
            height: drawH
          });
        }

        progress.setProgress(95, 'Saving PDF...');
        await yieldToMain();
        const bytes = await pdfDoc.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });

        progress.setProgress(100, 'Done');
        lastResult = { blob, filename };
        downloadBtn.hidden = false;
        downloadBlob(blob, filename);
        showToast(`Created "${filename}" (${files.length} pages).`, 'success');
        setStatus(`Created "${filename}" (${files.length} pages, ${formatFileSize(blob.size)}).`, 'success');
      } catch (err) {
        progress.hide();
        const msg = (err && err.message) || 'Could not convert images to PDF.';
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
      lastResult = null;
      downloadBtn.hidden = true;
      fileList.clear();
      dropzone.clearError();
      progress.hide();
      updateSummary();
      setStatus('Cleared. Add images to convert to PDF.');
    }

    convertBtn.addEventListener('click', handleConvert);
    downloadBtn.addEventListener('click', handleDownload);
    clearBtn.addEventListener('click', handleClear);

    root.append(
      dropzone.element,
      summaryText,
      fileList.element,
      optionsGrid,
      actions,
      progress.element,
      status
    );
    container.replaceChildren(root);
    updateSummary();

    return () => {
      lastResult = null;
      convertBtn.removeEventListener('click', handleConvert);
      downloadBtn.removeEventListener('click', handleDownload);
      clearBtn.removeEventListener('click', handleClear);
      dropzone.destroy();
      fileList.destroy();
      progress.destroy();
      sendTo.destroy();
    };
  }
};
