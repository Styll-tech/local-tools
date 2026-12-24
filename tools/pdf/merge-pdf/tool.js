import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { createFileList, formatFileSize } from '../../../components/fileList.js';
import { createProgress } from '../../../components/progress.js';
import { createSendToControl } from '../../../components/sendTo.js';
import { showToast } from '../../../components/toast.js';
import { LARGE_PDF_BYTES, mergePdfFiles } from '../../../core/pdf.js';

function normalizePdfFilename(name) {
  const trimmed = String(name || '').trim() || 'merged.pdf';
  return /\.pdf$/i.test(trimmed) ? trimmed : `${trimmed}.pdf`;
}

export default {
  id: 'merge-pdf',
  name: 'Merge PDF',
  category: 'pdf',
  description: 'Combine multiple PDF files into one document in your browser.',
  keywords: ['pdf', 'merge', 'combine', 'join', 'pages'],
  icon: 'PDF+',
  render(container) {
    let isMerging = false;
    let lastResult = null;

    const root = document.createElement('div');
    root.className = 'stack';

    const dropzone = createDropzone({
      accept: '.pdf,application/pdf',
      multiple: true,
      label: 'Drop PDF files here or tap to browse',
      hint: 'Add 2 or more PDFs. Drag or use arrows to set the merge order.',
      buttonText: 'Choose PDF files',
      onFiles(files) {
        lastResult = null;
        downloadAgainBtn.hidden = true;
        fileList.addFiles(files);
        updateSummary();
      },
      onError(message) {
        setStatus(message, 'error');
      }
    });

    const summaryRow = document.createElement('div');
    summaryRow.className = 'results-header';

    const summaryText = document.createElement('p');
    summaryText.className = 'muted results-count';
    summaryRow.appendChild(summaryText);

    const sizeWarning = document.createElement('div');
    sizeWarning.className = 'alert';
    sizeWarning.hidden = true;
    sizeWarning.textContent =
      'Large PDFs (> 50 MB total) may use significant memory on mobile devices. Processing runs page by page.';

    const fileList = createFileList({
      reorderable: true,
      emptyText: 'No PDF files added yet. Add at least 2 PDFs above.',
      onChange() {
        lastResult = null;
        downloadAgainBtn.hidden = true;
        updateSummary();
      }
    });

    const optionsRow = document.createElement('div');
    optionsRow.className = 'home-search-row';

    const nameWrap = document.createElement('div');
    nameWrap.className = 'search-input-wrap field';

    const nameLabel = document.createElement('label');
    nameLabel.className = 'field-label';
    nameLabel.htmlFor = 'merge-pdf-filename';
    nameLabel.textContent = 'Output filename';

    const nameInput = document.createElement('input');
    nameInput.id = 'merge-pdf-filename';
    nameInput.type = 'text';
    nameInput.className = 'input';
    nameInput.value = 'merged.pdf';
    nameInput.placeholder = 'merged.pdf';
    nameInput.autocomplete = 'off';

    nameWrap.append(nameLabel, nameInput);
    optionsRow.appendChild(nameWrap);

    const actions = document.createElement('div');
    actions.className = 'row';

    const mergeBtn = document.createElement('button');
    mergeBtn.type = 'button';
    mergeBtn.className = 'btn btn-primary';
    mergeBtn.textContent = 'Merge PDFs';

    const downloadAgainBtn = document.createElement('button');
    downloadAgainBtn.type = 'button';
    downloadAgainBtn.className = 'btn btn-secondary';
    downloadAgainBtn.textContent = 'Download Merged PDF';
    downloadAgainBtn.hidden = true;

    const sendTo = createSendToControl('merge-pdf');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear All';

    actions.append(mergeBtn, downloadAgainBtn, sendTo.element, clearBtn);

    const progress = createProgress({ label: 'Preparing...', value: 0 });
    progress.hide();

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Add at least 2 PDF files, arrange their order, and click Merge PDFs.';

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
      const totalBytes = files.reduce((sum, file) => sum + (file.size || 0), 0);
      const countLabel = files.length === 1 ? '1 file' : `${files.length} files`;
      summaryText.textContent = files.length > 0
        ? `${countLabel} selected (${formatFileSize(totalBytes)} total)`
        : '0 files selected';

      sizeWarning.hidden = totalBytes <= LARGE_PDF_BYTES;
      clearBtn.disabled = isMerging || files.length === 0;
    }

    function setBusy(busy) {
      isMerging = busy;
      mergeBtn.disabled = busy;
      clearBtn.disabled = busy || fileList.getFiles().length === 0;
      nameInput.disabled = busy;
      dropzone.setDisabled(busy);
    }

    async function handleMerge() {
      if (isMerging) return;
      const files = fileList.getFiles();
      if (files.length < 2) {
        setStatus('Add at least 2 PDF files to merge.', 'error');
        return;
      }

      const filename = normalizePdfFilename(nameInput.value);
      nameInput.value = filename;

      setBusy(true);
      lastResult = null;
      downloadAgainBtn.hidden = true;
      progress.reset('Starting merge...');
      progress.show();
      setStatus('Merging PDFs locally in your browser...');

      try {
        const result = await mergePdfFiles(files, {
          onProgress(percent, label) {
            progress.setProgress(percent, label);
          }
        });

        lastResult = { ...result, filename };
        downloadAgainBtn.hidden = false;
        downloadBlob(result.blob, filename);
        showToast(`Merged ${result.fileCount} PDFs (${result.pageCount} pages).`, 'success');
        setStatus(
          `Merged ${result.fileCount} files (${result.pageCount} pages, ${formatFileSize(result.blob.size)}) into "${filename}".`,
          'success'
        );
      } catch (err) {
        progress.hide();
        const message = (err && err.message) || 'Could not merge the selected PDFs.';
        setStatus(message, 'error');
        showToast(message, 'error');
      } finally {
        setBusy(false);
      }
    }

    function handleDownloadAgain() {
      if (!lastResult) return;
      const filename = normalizePdfFilename(nameInput.value || lastResult.filename);
      downloadBlob(lastResult.blob, filename);
    }

    function handleClear() {
      if (isMerging) return;
      lastResult = null;
      downloadAgainBtn.hidden = true;
      fileList.clear();
      dropzone.clearError();
      progress.hide();
      progress.reset('Preparing...');
      updateSummary();
      setStatus('Cleared. Add at least 2 PDF files to merge.');
    }

    mergeBtn.addEventListener('click', handleMerge);
    downloadAgainBtn.addEventListener('click', handleDownloadAgain);
    clearBtn.addEventListener('click', handleClear);

    root.append(
      dropzone.element,
      summaryRow,
      sizeWarning,
      fileList.element,
      optionsRow,
      actions,
      progress.element,
      status
    );
    container.replaceChildren(root);
    updateSummary();

    return () => {
      lastResult = null;
      mergeBtn.removeEventListener('click', handleMerge);
      downloadAgainBtn.removeEventListener('click', handleDownloadAgain);
      clearBtn.removeEventListener('click', handleClear);
      dropzone.destroy();
      fileList.destroy();
      progress.destroy();
      sendTo.destroy();
    };
  }
};
