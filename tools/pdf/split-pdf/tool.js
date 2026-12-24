import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { formatFileSize } from '../../../components/fileList.js';
import { createProgress } from '../../../components/progress.js';
import { createSendToControl } from '../../../components/sendTo.js';
import { showToast } from '../../../components/toast.js';
import { LARGE_PDF_BYTES, loadPdfDocument, yieldToMain } from '../../../core/pdf.js';
import { loadJSZip, parsePageSelection, parseSplitRanges, stripExtension } from '../../../core/utils.js';
import { PDFDocument } from '../../../vendor/pdf-lib/pdf-lib.esm.min.js';

export default {
  id: 'split-pdf',
  name: 'Split PDF',
  category: 'pdf',
  description: 'Split a PDF into separate files by page ranges or fixed intervals.',
  keywords: ['pdf', 'split', 'extract', 'pages', 'ranges', 'zip'],
  icon: 'PDF/',
  render(container) {
    let currentFile = null;
    let totalPages = 0;
    let isBusy = false;
    let lastOutput = null;

    const root = document.createElement('div');
    root.className = 'stack';

    const dropzone = createDropzone({
      accept: '.pdf,application/pdf',
      multiple: false,
      label: 'Drop a PDF file here or tap to browse',
      hint: 'Split by page ranges, fixed intervals, or extract selected pages',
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

    const modeField = document.createElement('div');
    modeField.className = 'field';
    const modeLabel = document.createElement('label');
    modeLabel.className = 'field-label';
    modeLabel.htmlFor = 'split-mode-select';
    modeLabel.textContent = 'Split mode';
    const modeSelect = document.createElement('select');
    modeSelect.id = 'split-mode-select';
    modeSelect.className = 'select';
    modeSelect.innerHTML = `
      <option value="interval" selected>Every N pages</option>
      <option value="ranges">Custom ranges (separate PDFs)</option>
      <option value="extract">Extract pages (single PDF)</option>
    `;
    modeField.append(modeLabel, modeSelect);

    const intervalField = document.createElement('div');
    intervalField.className = 'field';
    const intervalLabel = document.createElement('label');
    intervalLabel.className = 'field-label';
    intervalLabel.htmlFor = 'split-interval-input';
    intervalLabel.textContent = 'Pages per file';
    const intervalInput = document.createElement('input');
    intervalInput.id = 'split-interval-input';
    intervalInput.type = 'number';
    intervalInput.className = 'input';
    intervalInput.min = '1';
    intervalInput.value = '1';
    intervalField.append(intervalLabel, intervalInput);

    const rangeField = document.createElement('div');
    rangeField.className = 'field';
    rangeField.hidden = true;
    const rangeLabel = document.createElement('label');
    rangeLabel.className = 'field-label';
    rangeLabel.htmlFor = 'split-range-input';
    rangeLabel.textContent = 'Page ranges (e.g. 1-3, 4-6, 7)';
    const rangeInput = document.createElement('input');
    rangeInput.id = 'split-range-input';
    rangeInput.type = 'text';
    rangeInput.className = 'input';
    rangeInput.placeholder = '1-3, 4-6';
    rangeInput.autocomplete = 'off';
    rangeField.append(rangeLabel, rangeInput);

    optionsGrid.append(modeField, intervalField, rangeField);

    const actions = document.createElement('div');
    actions.className = 'row';

    const splitBtn = document.createElement('button');
    splitBtn.type = 'button';
    splitBtn.className = 'btn btn-primary';
    splitBtn.textContent = 'Split PDF';

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'btn btn-secondary';
    downloadBtn.textContent = 'Download Output';
    downloadBtn.hidden = true;

    const sendTo = createSendToControl('split-pdf');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';
    clearBtn.disabled = true;

    actions.append(splitBtn, downloadBtn, sendTo.element, clearBtn);

    const progress = createProgress({ label: 'Preparing...', value: 0 });
    progress.hide();

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Select a PDF file to split.';

    const partsList = document.createElement('div');
    partsList.className = 'kv-list';
    partsList.hidden = true;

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

    function syncModeFields() {
      const mode = modeSelect.value;
      intervalField.hidden = mode !== 'interval';
      rangeField.hidden = mode === 'interval';
      rangeLabel.textContent = mode === 'extract'
        ? 'Pages to extract (e.g. 1, 3-5)'
        : 'Page ranges (e.g. 1-3, 4-6, 7)';
    }

    function setBusy(busy) {
      isBusy = busy;
      splitBtn.disabled = busy;
      clearBtn.disabled = busy || !currentFile;
      modeSelect.disabled = busy;
      intervalInput.disabled = busy;
      rangeInput.disabled = busy;
      dropzone.setDisabled(busy);
    }

    async function handleFileSelected(file) {
      if (!file) return;
      lastOutput = null;
      downloadBtn.hidden = true;
      partsList.hidden = true;
      partsList.replaceChildren();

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
        if (!rangeInput.value.trim()) {
          rangeInput.value = count > 1 ? `1-${Math.ceil(count / 2)}, ${Math.ceil(count / 2) + 1}-${count}` : '1';
        }
        setStatus(`Loaded "${file.name}" (${count} pages). Choose split options and click Split PDF.`, 'success');
      } catch (err) {
        currentFile = null;
        totalPages = 0;
        fileInfo.hidden = true;
        sizeWarning.hidden = true;
        clearBtn.disabled = true;
        setStatus((err && err.message) || 'Could not read this PDF.', 'error');
      }
    }

    function buildGroups() {
      const mode = modeSelect.value;
      if (mode === 'interval') {
        const step = Number(intervalInput.value);
        if (!Number.isInteger(step) || step < 1) {
          throw new Error('Pages per file must be a whole number of at least 1.');
        }
        const groups = [];
        for (let start = 0; start < totalPages; start += step) {
          const group = [];
          for (let i = start; i < Math.min(totalPages, start + step); i += 1) {
            group.push(i);
          }
          groups.push(group);
        }
        return groups;
      }

      if (mode === 'extract') {
        const indices = parsePageSelection(rangeInput.value, totalPages);
        return [indices];
      }

      return parseSplitRanges(rangeInput.value, totalPages);
    }

    function renderParts(parts) {
      if (parts.length <= 1 || parts.length > 20) {
        partsList.hidden = true;
        partsList.replaceChildren();
        return;
      }

      const fragment = document.createDocumentFragment();
      for (const part of parts) {
        const row = document.createElement('div');
        row.className = 'kv-row';

        const label = document.createElement('span');
        label.className = 'kv-val';
        label.textContent = `${part.filename} (${part.pageCount} ${part.pageCount === 1 ? 'page' : 'pages'}, ${formatFileSize(part.blob.size)})`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-secondary';
        btn.textContent = 'Download';
        btn.addEventListener('click', () => downloadBlob(part.blob, part.filename));

        row.append(label, btn);
        fragment.appendChild(row);
      }

      partsList.replaceChildren(fragment);
      partsList.hidden = false;
    }

    async function handleSplit() {
      if (isBusy) return;
      if (!currentFile) {
        setStatus('Please select a PDF file first.', 'error');
        return;
      }

      let groups;
      try {
        groups = buildGroups();
      } catch (err) {
        setStatus(err.message, 'error');
        return;
      }

      setBusy(true);
      lastOutput = null;
      downloadBtn.hidden = true;
      partsList.hidden = true;
      partsList.replaceChildren();
      progress.reset('Loading PDF...');
      progress.show();
      setStatus('Splitting PDF locally...');

      try {
        const srcDoc = await loadPdfDocument(currentFile);
        const baseName = stripExtension(currentFile.name, 'document');
        const parts = [];

        for (let i = 0; i < groups.length; i += 1) {
          const indices = groups[i];
          const pct = Math.round((i / groups.length) * 85);
          progress.setProgress(pct, `Creating part ${i + 1} of ${groups.length}...`);
          await yieldToMain();

          const outDoc = await PDFDocument.create();
          const copied = await outDoc.copyPages(srcDoc, indices);
          for (const page of copied) {
            outDoc.addPage(page);
          }
          const bytes = await outDoc.save();
          const partNum = String(i + 1).padStart(String(groups.length).length, '0');
          const filename = groups.length === 1
            ? `${baseName}-extracted.pdf`
            : `${baseName}-part-${partNum}.pdf`;

          parts.push({
            filename,
            pageCount: indices.length,
            blob: new Blob([bytes], { type: 'application/pdf' })
          });
        }

        if (parts.length === 1) {
          progress.setProgress(100, 'Done');
          lastOutput = { blob: parts[0].blob, filename: parts[0].filename };
          downloadBtn.textContent = 'Download PDF';
          downloadBtn.hidden = false;
          downloadBlob(lastOutput.blob, lastOutput.filename);
          showToast(`Created "${lastOutput.filename}" (${parts[0].pageCount} pages).`, 'success');
          setStatus(`Created "${lastOutput.filename}" (${parts[0].pageCount} pages, ${formatFileSize(lastOutput.blob.size)}).`, 'success');
        } else {
          progress.setProgress(90, 'Packaging ZIP archive...');
          await yieldToMain();
          const JSZip = await loadJSZip();
          const zip = new JSZip();
          for (const part of parts) {
            zip.file(part.filename, part.blob);
          }
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          const zipName = `${baseName}-split.zip`;

          progress.setProgress(100, 'Done');
          lastOutput = { blob: zipBlob, filename: zipName };
          downloadBtn.textContent = 'Download ZIP';
          downloadBtn.hidden = false;
          renderParts(parts);
          downloadBlob(zipBlob, zipName);
          showToast(`Split into ${parts.length} PDFs.`, 'success');
          setStatus(`Split into ${parts.length} PDFs (${formatFileSize(zipBlob.size)} ZIP).`, 'success');
        }
      } catch (err) {
        progress.hide();
        const msg = (err && err.message) || 'Could not split this PDF.';
        setStatus(msg, 'error');
        showToast(msg, 'error');
      } finally {
        setBusy(false);
      }
    }

    function handleDownload() {
      if (!lastOutput) return;
      downloadBlob(lastOutput.blob, lastOutput.filename);
    }

    function handleClear() {
      if (isBusy) return;
      currentFile = null;
      totalPages = 0;
      lastOutput = null;
      fileInfo.hidden = true;
      sizeWarning.hidden = true;
      downloadBtn.hidden = true;
      partsList.hidden = true;
      partsList.replaceChildren();
      dropzone.clearError();
      progress.hide();
      progress.reset('Preparing...');
      clearBtn.disabled = true;
      setStatus('Cleared. Select a PDF file to split.');
    }

    modeSelect.addEventListener('change', syncModeFields);
    splitBtn.addEventListener('click', handleSplit);
    downloadBtn.addEventListener('click', handleDownload);
    clearBtn.addEventListener('click', handleClear);

    root.append(
      dropzone.element,
      fileInfo,
      sizeWarning,
      optionsGrid,
      actions,
      progress.element,
      status,
      partsList
    );
    container.replaceChildren(root);
    syncModeFields();

    return () => {
      lastOutput = null;
      modeSelect.removeEventListener('change', syncModeFields);
      splitBtn.removeEventListener('click', handleSplit);
      downloadBtn.removeEventListener('click', handleDownload);
      clearBtn.removeEventListener('click', handleClear);
      dropzone.destroy();
      progress.destroy();
      sendTo.destroy();
    };
  }
};
