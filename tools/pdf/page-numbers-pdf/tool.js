import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { formatFileSize } from '../../../components/fileList.js';
import { createProgress } from '../../../components/progress.js';
import { createSendToControl } from '../../../components/sendTo.js';
import { showToast } from '../../../components/toast.js';
import { LARGE_PDF_BYTES, loadPdfDocument, yieldToMain } from '../../../core/pdf.js';
import { hexToRgb01, stripExtension } from '../../../core/utils.js';
import { StandardFonts, rgb } from '../../../vendor/pdf-lib/pdf-lib.esm.min.js';

function formatPageLabel(format, num, total) {
  if (format === 'of') return `${num} / ${total}`;
  if (format === 'page') return `Page ${num}`;
  if (format === 'page-of') return `Page ${num} of ${total}`;
  return String(num);
}

export default {
  id: 'page-numbers-pdf',
  name: 'Page Numbers PDF',
  category: 'pdf',
  description: 'Add customizable page numbers to PDF pages locally.',
  keywords: ['pdf', 'page numbers', 'numbering', 'footer', 'header', 'pagination'],
  icon: '#1',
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
      hint: 'Add page numbers to headers or footers',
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

    const optionsGrid = document.createElement('div');
    optionsGrid.className = 'control-grid';

    const posField = document.createElement('div');
    posField.className = 'field';
    const posLabel = document.createElement('label');
    posLabel.className = 'field-label';
    posLabel.htmlFor = 'pn-pos-select';
    posLabel.textContent = 'Position';
    const posSelect = document.createElement('select');
    posSelect.id = 'pn-pos-select';
    posSelect.className = 'select';
    posSelect.innerHTML = `
      <option value="bottom-center" selected>Bottom Center</option>
      <option value="bottom-right">Bottom Right</option>
      <option value="bottom-left">Bottom Left</option>
      <option value="top-center">Top Center</option>
      <option value="top-right">Top Right</option>
      <option value="top-left">Top Left</option>
    `;
    posField.append(posLabel, posSelect);

    const fmtField = document.createElement('div');
    fmtField.className = 'field';
    const fmtLabel = document.createElement('label');
    fmtLabel.className = 'field-label';
    fmtLabel.htmlFor = 'pn-fmt-select';
    fmtLabel.textContent = 'Format';
    const fmtSelect = document.createElement('select');
    fmtSelect.id = 'pn-fmt-select';
    fmtSelect.className = 'select';
    fmtSelect.innerHTML = `
      <option value="number" selected>1, 2, 3</option>
      <option value="of">1 / N</option>
      <option value="page">Page 1</option>
      <option value="page-of">Page 1 of N</option>
    `;
    fmtField.append(fmtLabel, fmtSelect);

    const startField = document.createElement('div');
    startField.className = 'field';
    const startLabel = document.createElement('label');
    startLabel.className = 'field-label';
    startLabel.htmlFor = 'pn-start-input';
    startLabel.textContent = 'Start number';
    const startInput = document.createElement('input');
    startInput.id = 'pn-start-input';
    startInput.type = 'number';
    startInput.className = 'input';
    startInput.min = '1';
    startInput.value = '1';
    startField.append(startLabel, startInput);

    const sizeField = document.createElement('div');
    sizeField.className = 'field';
    const sizeLabel = document.createElement('label');
    sizeLabel.className = 'field-label';
    sizeLabel.htmlFor = 'pn-size-input';
    sizeLabel.textContent = 'Font size (pt)';
    const sizeInput = document.createElement('input');
    sizeInput.id = 'pn-size-input';
    sizeInput.type = 'number';
    sizeInput.className = 'input';
    sizeInput.min = '8';
    sizeInput.max = '36';
    sizeInput.value = '12';
    sizeField.append(sizeLabel, sizeInput);

    const marginField = document.createElement('div');
    marginField.className = 'field';
    const marginLabel = document.createElement('label');
    marginLabel.className = 'field-label';
    marginLabel.htmlFor = 'pn-margin-input';
    marginLabel.textContent = 'Margin (pt)';
    const marginInput = document.createElement('input');
    marginInput.id = 'pn-margin-input';
    marginInput.type = 'number';
    marginInput.className = 'input';
    marginInput.min = '10';
    marginInput.max = '96';
    marginInput.value = '24';
    marginField.append(marginLabel, marginInput);

    const colorField = document.createElement('div');
    colorField.className = 'field';
    const colorLabel = document.createElement('label');
    colorLabel.className = 'field-label';
    colorLabel.htmlFor = 'pn-color-input';
    colorLabel.textContent = 'Color';
    const colorInput = document.createElement('input');
    colorInput.id = 'pn-color-input';
    colorInput.type = 'color';
    colorInput.className = 'color-input';
    colorInput.value = '#1e293b';
    colorField.append(colorLabel, colorInput);

    optionsGrid.append(posField, fmtField, startField, sizeField, marginField, colorField);

    const skipLabel = document.createElement('label');
    skipLabel.className = 'check-option';
    skipLabel.style.alignSelf = 'flex-start';
    const skipCheck = document.createElement('input');
    skipCheck.type = 'checkbox';
    const skipText = document.createElement('span');
    skipText.textContent = 'Skip first page (cover page)';
    skipLabel.append(skipCheck, skipText);

    const actions = document.createElement('div');
    actions.className = 'row';

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'btn btn-primary';
    applyBtn.textContent = 'Add Page Numbers';

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'btn btn-secondary';
    downloadBtn.textContent = 'Download PDF';
    downloadBtn.hidden = true;

    const sendTo = createSendToControl('page-numbers-pdf');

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
    status.textContent = 'Select a PDF file and choose page number options.';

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
        setStatus(`Loaded "${file.name}" (${count} pages). Click Add Page Numbers.`, 'success');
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

      const startNum = Number(startInput.value);
      if (!Number.isInteger(startNum) || startNum < 1) {
        setStatus('Start number must be a whole number of at least 1.', 'error');
        startInput.focus();
        return;
      }

      const fontSize = Math.min(36, Math.max(8, Number(sizeInput.value) || 12));
      const margin = Math.min(96, Math.max(10, Number(marginInput.value) || 24));
      const { r, g, b } = hexToRgb01(colorInput.value);
      const position = posSelect.value;
      const format = fmtSelect.value;
      const skipFirst = skipCheck.checked;

      setBusy(true);
      lastResult = null;
      downloadBtn.hidden = true;
      progress.reset('Loading PDF...');
      progress.show();
      setStatus('Adding page numbers locally...');

      try {
        const pdfDoc = await loadPdfDocument(currentFile);
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const pdfPages = pdfDoc.getPages();
        const numberedTotal = skipFirst ? Math.max(0, pdfPages.length - 1) : pdfPages.length;
        const displayTotal = startNum + Math.max(0, numberedTotal - 1);

        let numberedCount = 0;
        for (let i = 0; i < pdfPages.length; i += 1) {
          if (skipFirst && i === 0) continue;

          const page = pdfPages[i];
          const { width, height } = page.getSize();
          const label = formatPageLabel(format, startNum + numberedCount, displayTotal);
          numberedCount += 1;

          const textWidth = font.widthOfTextAtSize(label, fontSize);
          const textHeight = font.heightAtSize(fontSize);

          let x = (width - textWidth) / 2;
          if (position.endsWith('left')) x = margin;
          else if (position.endsWith('right')) x = Math.max(margin, width - margin - textWidth);

          const y = position.startsWith('top')
            ? Math.max(margin, height - margin - textHeight)
            : margin;

          page.drawText(label, {
            x,
            y,
            size: fontSize,
            font,
            color: rgb(r, g, b)
          });

          if ((i + 1) % 10 === 0 || i === pdfPages.length - 1) {
            const pct = Math.round(((i + 1) / pdfPages.length) * 90);
            progress.setProgress(pct, `Numbering page ${i + 1} of ${pdfPages.length}...`);
            await yieldToMain();
          }
        }

        progress.setProgress(95, 'Saving PDF...');
        await yieldToMain();
        const bytes = await pdfDoc.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const filename = `${stripExtension(currentFile.name, 'document')}-numbered.pdf`;

        progress.setProgress(100, 'Done');
        lastResult = { blob, filename };
        downloadBtn.hidden = false;
        downloadBlob(blob, filename);
        showToast(`Added page numbers to ${numberedCount} pages.`, 'success');
        setStatus(`Saved "${filename}" (${numberedCount} pages numbered, ${formatFileSize(blob.size)}).`, 'success');
      } catch (err) {
        progress.hide();
        const msg = (err && err.message) || 'Could not add page numbers.';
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
      setStatus('Cleared. Select a PDF file to add page numbers.');
    }

    applyBtn.addEventListener('click', handleApply);
    downloadBtn.addEventListener('click', handleDownload);
    clearBtn.addEventListener('click', handleClear);

    root.append(
      dropzone.element,
      fileInfo,
      sizeWarning,
      optionsGrid,
      skipLabel,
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
