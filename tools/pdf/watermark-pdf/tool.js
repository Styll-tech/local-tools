import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { formatFileSize } from '../../../components/fileList.js';
import { createProgress } from '../../../components/progress.js';
import { createSendToControl } from '../../../components/sendTo.js';
import { showToast } from '../../../components/toast.js';
import { LARGE_PDF_BYTES, loadPdfDocument, yieldToMain } from '../../../core/pdf.js';
import { hexToRgb01, parsePageSelection, stripExtension } from '../../../core/utils.js';
import { StandardFonts, degrees, rgb } from '../../../vendor/pdf-lib/pdf-lib.esm.min.js';

export default {
  id: 'watermark-pdf',
  name: 'Watermark PDF',
  category: 'pdf',
  description: 'Add a custom text watermark across PDF pages locally.',
  keywords: ['pdf', 'watermark', 'stamp', 'text', 'confidential', 'draft'],
  icon: 'WM',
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
      hint: 'Add a text watermark across all or selected pages',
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
      'Large PDF (> 50 MB) may use significant memory on mobile devices. Processing runs page by page.';

    const textField = document.createElement('div');
    textField.className = 'field';
    const textLabel = document.createElement('label');
    textLabel.className = 'field-label';
    textLabel.htmlFor = 'wm-text-input';
    textLabel.textContent = 'Watermark text';
    const textInput = document.createElement('input');
    textInput.id = 'wm-text-input';
    textInput.type = 'text';
    textInput.className = 'input';
    textInput.value = 'CONFIDENTIAL';
    textInput.placeholder = 'CONFIDENTIAL';
    textField.append(textLabel, textInput);

    const optionsGrid = document.createElement('div');
    optionsGrid.className = 'control-grid';

    const placeField = document.createElement('div');
    placeField.className = 'field';
    const placeLabel = document.createElement('label');
    placeLabel.className = 'field-label';
    placeLabel.htmlFor = 'wm-place-select';
    placeLabel.textContent = 'Placement';
    const placeSelect = document.createElement('select');
    placeSelect.id = 'wm-place-select';
    placeSelect.className = 'select';
    placeSelect.innerHTML = `
      <option value="center" selected>Center</option>
      <option value="tiled">Tiled grid</option>
      <option value="top">Top</option>
      <option value="bottom">Bottom</option>
    `;
    placeField.append(placeLabel, placeSelect);

    const sizeField = document.createElement('div');
    sizeField.className = 'field';
    const sizeLabel = document.createElement('label');
    sizeLabel.className = 'field-label';
    sizeLabel.htmlFor = 'wm-size-input';
    sizeLabel.textContent = 'Font size (pt)';
    const sizeInput = document.createElement('input');
    sizeInput.id = 'wm-size-input';
    sizeInput.type = 'number';
    sizeInput.className = 'input';
    sizeInput.min = '12';
    sizeInput.max = '140';
    sizeInput.value = '48';
    sizeField.append(sizeLabel, sizeInput);

    const opacityField = document.createElement('div');
    opacityField.className = 'field';
    const opacityLabel = document.createElement('label');
    opacityLabel.className = 'field-label';
    opacityLabel.htmlFor = 'wm-opacity-input';
    opacityLabel.textContent = 'Opacity (0.05–1.0)';
    const opacityInput = document.createElement('input');
    opacityInput.id = 'wm-opacity-input';
    opacityInput.type = 'number';
    opacityInput.className = 'input';
    opacityInput.min = '0.05';
    opacityInput.max = '1';
    opacityInput.step = '0.05';
    opacityInput.value = '0.25';
    opacityField.append(opacityLabel, opacityInput);

    const angleField = document.createElement('div');
    angleField.className = 'field';
    const angleLabel = document.createElement('label');
    angleLabel.className = 'field-label';
    angleLabel.htmlFor = 'wm-angle-input';
    angleLabel.textContent = 'Rotation (deg)';
    const angleInput = document.createElement('input');
    angleInput.id = 'wm-angle-input';
    angleInput.type = 'number';
    angleInput.className = 'input';
    angleInput.min = '-180';
    angleInput.max = '180';
    angleInput.value = '-45';
    angleField.append(angleLabel, angleInput);

    const colorField = document.createElement('div');
    colorField.className = 'field';
    const colorLabel = document.createElement('label');
    colorLabel.className = 'field-label';
    colorLabel.htmlFor = 'wm-color-input';
    colorLabel.textContent = 'Color';
    const colorInput = document.createElement('input');
    colorInput.id = 'wm-color-input';
    colorInput.type = 'color';
    colorInput.className = 'color-input';
    colorInput.value = '#dc2626';
    colorField.append(colorLabel, colorInput);

    const pagesField = document.createElement('div');
    pagesField.className = 'field';
    const pagesLabel = document.createElement('label');
    pagesLabel.className = 'field-label';
    pagesLabel.htmlFor = 'wm-pages-input';
    pagesLabel.textContent = 'Pages (blank = all)';
    const pagesInput = document.createElement('input');
    pagesInput.id = 'wm-pages-input';
    pagesInput.type = 'text';
    pagesInput.className = 'input';
    pagesInput.placeholder = 'All pages (or e.g. 1-3)';
    pagesField.append(pagesLabel, pagesInput);

    optionsGrid.append(placeField, sizeField, opacityField, angleField, colorField, pagesField);

    const actions = document.createElement('div');
    actions.className = 'row';

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'btn btn-primary';
    applyBtn.textContent = 'Apply Watermark';

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'btn btn-secondary';
    downloadBtn.textContent = 'Download PDF';
    downloadBtn.hidden = true;

    const sendTo = createSendToControl('watermark-pdf');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';
    clearBtn.disabled = true;

    actions.append(applyBtn, downloadBtn, sendTo.element, clearBtn);

    const progress = createProgress({ label: 'Preparing...', value: 0 });
    progress.hide();

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Select a PDF file and configure your watermark.';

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

    function setBusy(busy) {
      isBusy = busy;
      applyBtn.disabled = busy;
      clearBtn.disabled = busy || !currentFile;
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
        setStatus(`Loaded "${file.name}" (${count} pages). Click Apply Watermark.`, 'success');
      } catch (err) {
        currentFile = null;
        totalPages = 0;
        fileInfo.hidden = true;
        sizeWarning.hidden = true;
        clearBtn.disabled = true;
        setStatus((err && err.message) || 'Could not read this PDF.', 'error');
      }
    }

    async function handleApply() {
      if (isBusy) return;
      if (!currentFile) {
        setStatus('Please select a PDF file first.', 'error');
        return;
      }

      const text = textInput.value.trim();
      if (!text) {
        setStatus('Enter watermark text first.', 'error');
        textInput.focus();
        return;
      }

      let targetIndices;
      try {
        targetIndices = pagesInput.value.trim()
          ? parsePageSelection(pagesInput.value, totalPages)
          : Array.from({ length: totalPages }, (_, i) => i);
      } catch (err) {
        setStatus(err.message, 'error');
        return;
      }

      const fontSize = Math.min(140, Math.max(12, Number(sizeInput.value) || 48));
      const opacity = Math.min(1, Math.max(0.05, Number(opacityInput.value) || 0.25));
      const angle = Math.min(180, Math.max(-180, Number(angleInput.value) || 0));
      const { r, g, b } = hexToRgb01(colorInput.value);
      const placement = placeSelect.value;

      setBusy(true);
      lastResult = null;
      downloadBtn.hidden = true;
      progress.reset('Loading PDF...');
      progress.show();
      setStatus('Applying watermark locally...');

      try {
        const pdfDoc = await loadPdfDocument(currentFile);
        const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

        let textWidth;
        try {
          textWidth = font.widthOfTextAtSize(text, fontSize);
        } catch {
          throw new Error('Watermark text contains unsupported characters. Use standard letters, numbers, or punctuation.');
        }

        const textHeight = font.heightAtSize(fontSize);
        const pdfPages = pdfDoc.getPages();
        const rad = (angle * Math.PI) / 180;

        for (let i = 0; i < targetIndices.length; i += 1) {
          const page = pdfPages[targetIndices[i]];
          const { width, height } = page.getSize();

          const drawCenteredAt = (cx, cy) => {
            const dx = (textWidth / 2) * Math.cos(rad) - (textHeight / 3) * Math.sin(rad);
            const dy = (textWidth / 2) * Math.sin(rad) + (textHeight / 3) * Math.cos(rad);
            page.drawText(text, {
              x: cx - dx,
              y: cy - dy,
              size: fontSize,
              font,
              color: rgb(r, g, b),
              opacity,
              rotate: degrees(angle)
            });
          };

          if (placement === 'tiled') {
            const stepX = Math.max(textWidth + 60, width / 2.5);
            const stepY = Math.max(textHeight + 80, height / 3.5);
            for (let y = stepY / 2; y < height; y += stepY) {
              for (let x = stepX / 2; x < width; x += stepX) {
                drawCenteredAt(x, y);
              }
            }
          } else if (placement === 'top') {
            drawCenteredAt(width / 2, height - Math.max(48, textHeight + 24));
          } else if (placement === 'bottom') {
            drawCenteredAt(width / 2, Math.max(48, textHeight + 24));
          } else {
            drawCenteredAt(width / 2, height / 2);
          }

          if ((i + 1) % 5 === 0 || i === targetIndices.length - 1) {
            const pct = Math.round(((i + 1) / targetIndices.length) * 90);
            progress.setProgress(pct, `Watermarking page ${i + 1} of ${targetIndices.length}...`);
            await yieldToMain();
          }
        }

        progress.setProgress(95, 'Saving PDF...');
        await yieldToMain();
        const bytes = await pdfDoc.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const filename = `${stripExtension(currentFile.name, 'document')}-watermarked.pdf`;

        progress.setProgress(100, 'Done');
        lastResult = { blob, filename };
        downloadBtn.hidden = false;
        downloadBlob(blob, filename);
        showToast(`Watermarked ${targetIndices.length} pages.`, 'success');
        setStatus(`Saved "${filename}" (${targetIndices.length} pages watermarked, ${formatFileSize(blob.size)}).`, 'success');
      } catch (err) {
        progress.hide();
        const msg = (err && err.message) || 'Could not watermark this PDF.';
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
      setStatus('Cleared. Select a PDF file to watermark.');
    }

    applyBtn.addEventListener('click', handleApply);
    downloadBtn.addEventListener('click', handleDownload);
    clearBtn.addEventListener('click', handleClear);

    root.append(
      dropzone.element,
      fileInfo,
      sizeWarning,
      textField,
      optionsGrid,
      actions,
      progress.element,
      status
    );
    container.replaceChildren(root);

    return () => {
      lastResult = null;
      applyBtn.removeEventListener('click', handleApply);
      downloadBtn.removeEventListener('click', handleDownload);
      clearBtn.removeEventListener('click', handleClear);
      dropzone.destroy();
      progress.destroy();
      sendTo.destroy();
    };
  }
};
