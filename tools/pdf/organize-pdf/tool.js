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
import { PDFDocument, degrees } from '../../../vendor/pdf-lib/pdf-lib.esm.min.js';

export default {
  id: 'organize-pdf',
  name: 'Organize PDF',
  category: 'pdf',
  description: 'Reorder, rotate, delete, duplicate, extract, or insert blank pages.',
  keywords: ['pdf', 'organize', 'reorder', 'rotate', 'delete', 'extract', 'blank', 'duplicate'],
  icon: 'ORG',
  render(container) {
    let currentFile = null;
    let pages = [];
    let initialPages = [];
    let nextUid = 1;
    let dragIndex = -1;
    let isBusy = false;
    let loadToken = 0;

    const root = document.createElement('div');
    root.className = 'stack';

    const dropzone = createDropzone({
      accept: '.pdf,application/pdf',
      multiple: false,
      label: 'Drop a PDF file here or tap to browse',
      hint: 'Reorder, rotate, delete, duplicate, extract, or insert blank pages',
      buttonText: 'Choose PDF file',
      async onFiles(files) {
        await loadFile(files[0]);
      },
      onError(message) {
        setStatus(message, 'error');
      }
    });

    const sizeWarning = document.createElement('div');
    sizeWarning.className = 'alert';
    sizeWarning.hidden = true;
    sizeWarning.textContent =
      'Large PDF (> 50 MB) may use significant memory on mobile devices. Thumbnails load page by page.';

    const toolbar = document.createElement('div');
    toolbar.className = 'row';
    toolbar.hidden = true;

    const rotateAllBtn = document.createElement('button');
    rotateAllBtn.type = 'button';
    rotateAllBtn.className = 'btn btn-secondary';
    rotateAllBtn.textContent = 'Rotate All +90°';

    const addBlankEndBtn = document.createElement('button');
    addBlankEndBtn.type = 'button';
    addBlankEndBtn.className = 'btn btn-secondary';
    addBlankEndBtn.textContent = 'Insert Blank Page';

    const selectAllBtn = document.createElement('button');
    selectAllBtn.type = 'button';
    selectAllBtn.className = 'btn btn-ghost';
    selectAllBtn.textContent = 'Select All';

    const deleteSelectedBtn = document.createElement('button');
    deleteSelectedBtn.type = 'button';
    deleteSelectedBtn.className = 'btn btn-ghost';
    deleteSelectedBtn.textContent = 'Delete Selected';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-ghost';
    resetBtn.textContent = 'Reset';

    toolbar.append(rotateAllBtn, addBlankEndBtn, selectAllBtn, deleteSelectedBtn, resetBtn);

    const saveRow = document.createElement('div');
    saveRow.className = 'row';
    saveRow.hidden = true;

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn btn-primary';
    saveBtn.textContent = 'Save Organized PDF';

    const extractBtn = document.createElement('button');
    extractBtn.type = 'button';
    extractBtn.className = 'btn btn-secondary';
    extractBtn.textContent = 'Extract Selected';

    const sendTo = createSendToControl('organize-pdf');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';

    saveRow.append(saveBtn, extractBtn, sendTo.element, clearBtn);

    const progress = createProgress({ label: 'Loading pages...', value: 0 });
    progress.hide();

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Select a PDF file to organize its pages.';

    const pageGrid = document.createElement('div');
    pageGrid.className = 'pdf-page-grid';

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
      saveBtn.disabled = busy;
      extractBtn.disabled = busy;
      clearBtn.disabled = busy;
      rotateAllBtn.disabled = busy;
      addBlankEndBtn.disabled = busy;
      selectAllBtn.disabled = busy;
      deleteSelectedBtn.disabled = busy;
      resetBtn.disabled = busy;
      dropzone.setDisabled(busy);
    }

    function updateSelectionButtons() {
      const selectedCount = pages.filter((p) => p.selected).length;
      extractBtn.textContent = selectedCount > 0 ? `Extract Selected (${selectedCount})` : 'Extract Selected';
      selectAllBtn.textContent = selectedCount === pages.length && pages.length > 0 ? 'Clear Selection' : 'Select All';
    }

    function movePage(fromIndex, toIndex) {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= pages.length ||
        toIndex >= pages.length ||
        fromIndex === toIndex
      ) {
        return;
      }
      const [moved] = pages.splice(fromIndex, 1);
      pages.splice(toIndex, 0, moved);
      renderGrid();
    }

    function renderGrid() {
      updateSelectionButtons();
      if (pages.length === 0) {
        pageGrid.replaceChildren();
        return;
      }

      const fragment = document.createDocumentFragment();

      pages.forEach((item, index) => {
        const card = document.createElement('div');
        card.className = 'card pdf-page-card stack';
        card.draggable = !isBusy;
        card.dataset.index = String(index);

        const topRow = document.createElement('div');
        topRow.className = 'pdf-page-top';

        const selectLabel = document.createElement('label');
        selectLabel.className = 'pdf-page-select';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = item.selected;
        checkbox.setAttribute('aria-label', `Select page ${index + 1}`);
        checkbox.addEventListener('change', () => {
          item.selected = checkbox.checked;
          updateSelectionButtons();
        });

        const title = document.createElement('span');
        title.className = 'pdf-page-label';
        title.textContent = item.sourceIndex === null
          ? `#${index + 1} Blank`
          : `#${index + 1} (Orig ${item.sourceIndex + 1})`;

        selectLabel.append(checkbox, title);

        const rotBadge = document.createElement('span');
        rotBadge.className = 'badge';
        rotBadge.textContent = `${item.rotation}°`;
        rotBadge.hidden = item.rotation === 0;

        topRow.append(selectLabel, rotBadge);

        const thumbWrap = document.createElement('div');
        thumbWrap.className = 'pdf-thumb-wrap';

        if (item.thumbUrl) {
          const img = document.createElement('img');
          img.className = 'pdf-thumb-img';
          img.src = item.thumbUrl;
          img.alt = `Page ${index + 1} preview`;
          img.style.transform = `rotate(${item.rotation}deg)`;
          thumbWrap.appendChild(img);
        } else {
          const blank = document.createElement('div');
          blank.className = 'pdf-thumb-blank muted';
          blank.textContent = item.sourceIndex === null ? 'Blank Page' : 'Loading...';
          thumbWrap.appendChild(blank);
        }

        const actions = document.createElement('div');
        actions.className = 'pdf-page-actions';

        const leftBtn = document.createElement('button');
        leftBtn.type = 'button';
        leftBtn.className = 'btn btn-ghost icon-btn';
        leftBtn.disabled = index === 0 || isBusy;
        leftBtn.setAttribute('aria-label', `Move page ${index + 1} earlier`);
        leftBtn.title = 'Move earlier';
        leftBtn.textContent = '←';
        leftBtn.addEventListener('click', () => movePage(index, index - 1));

        const rightBtn = document.createElement('button');
        rightBtn.type = 'button';
        rightBtn.className = 'btn btn-ghost icon-btn';
        rightBtn.disabled = index === pages.length - 1 || isBusy;
        rightBtn.setAttribute('aria-label', `Move page ${index + 1} later`);
        rightBtn.title = 'Move later';
        rightBtn.textContent = '→';
        rightBtn.addEventListener('click', () => movePage(index, index + 1));

        const rotLeftBtn = document.createElement('button');
        rotLeftBtn.type = 'button';
        rotLeftBtn.className = 'btn btn-ghost icon-btn';
        rotLeftBtn.disabled = isBusy;
        rotLeftBtn.setAttribute('aria-label', `Rotate page ${index + 1} left`);
        rotLeftBtn.title = 'Rotate -90°';
        rotLeftBtn.textContent = '↺';
        rotLeftBtn.addEventListener('click', () => {
          item.rotation = (item.rotation + 270) % 360;
          renderGrid();
        });

        const rotRightBtn = document.createElement('button');
        rotRightBtn.type = 'button';
        rotRightBtn.className = 'btn btn-ghost icon-btn';
        rotRightBtn.disabled = isBusy;
        rotRightBtn.setAttribute('aria-label', `Rotate page ${index + 1} right`);
        rotRightBtn.title = 'Rotate +90°';
        rotRightBtn.textContent = '↻';
        rotRightBtn.addEventListener('click', () => {
          item.rotation = (item.rotation + 90) % 360;
          renderGrid();
        });

        const dupBtn = document.createElement('button');
        dupBtn.type = 'button';
        dupBtn.className = 'btn btn-ghost icon-btn';
        dupBtn.disabled = isBusy;
        dupBtn.setAttribute('aria-label', `Duplicate page ${index + 1}`);
        dupBtn.title = 'Duplicate page';
        dupBtn.textContent = '+';
        dupBtn.addEventListener('click', () => {
          pages.splice(index + 1, 0, {
            ...item,
            uid: nextUid++,
            selected: false
          });
          renderGrid();
        });

        const blankAfterBtn = document.createElement('button');
        blankAfterBtn.type = 'button';
        blankAfterBtn.className = 'btn btn-ghost icon-btn';
        blankAfterBtn.disabled = isBusy;
        blankAfterBtn.setAttribute('aria-label', `Insert blank page after page ${index + 1}`);
        blankAfterBtn.title = 'Insert blank page after';
        blankAfterBtn.textContent = '▯+';
        blankAfterBtn.addEventListener('click', () => {
          pages.splice(index + 1, 0, {
            uid: nextUid++,
            sourceIndex: null,
            rotation: 0,
            selected: false,
            width: item.width || 595.28,
            height: item.height || 841.89,
            thumbUrl: ''
          });
          renderGrid();
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-ghost icon-btn file-remove-btn';
        delBtn.disabled = isBusy;
        delBtn.setAttribute('aria-label', `Delete page ${index + 1}`);
        delBtn.title = 'Delete page';
        delBtn.textContent = '×';
        delBtn.addEventListener('click', () => {
          if (pages.length <= 1) {
            setStatus('A PDF must keep at least 1 page.', 'error');
            return;
          }
          pages.splice(index, 1);
          renderGrid();
        });

        actions.append(leftBtn, rightBtn, rotLeftBtn, rotRightBtn, dupBtn, blankAfterBtn, delBtn);
        card.append(topRow, thumbWrap, actions);

        card.addEventListener('dragstart', (event) => {
          if (isBusy) return;
          dragIndex = index;
          card.classList.add('is-dragging');
          if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', String(index));
          }
        });

        card.addEventListener('dragover', (event) => {
          if (dragIndex === -1 || dragIndex === index) return;
          event.preventDefault();
          card.classList.add('is-drop-target');
        });

        card.addEventListener('dragleave', (event) => {
          if (!card.contains(event.relatedTarget)) {
            card.classList.remove('is-drop-target');
          }
        });

        card.addEventListener('drop', (event) => {
          if (dragIndex === -1) return;
          event.preventDefault();
          event.stopPropagation();
          card.classList.remove('is-drop-target');
          const from = dragIndex;
          dragIndex = -1;
          if (from !== index) {
            movePage(from, index);
          }
        });

        card.addEventListener('dragend', () => {
          dragIndex = -1;
          card.classList.remove('is-dragging');
          for (const el of pageGrid.querySelectorAll('.is-drop-target')) {
            el.classList.remove('is-drop-target');
          }
        });

        fragment.appendChild(card);
      });

      pageGrid.replaceChildren(fragment);
    }

    async function loadFile(file) {
      if (!file) return;
      const token = ++loadToken;
      currentFile = null;
      pages = [];
      initialPages = [];
      toolbar.hidden = true;
      saveRow.hidden = true;
      pageGrid.replaceChildren();
      sizeWarning.hidden = file.size <= LARGE_PDF_BYTES;

      progress.reset('Reading PDF...');
      progress.show();
      setStatus(`Loading "${file.name}"...`);

      let pdfJsDoc = null;
      try {
        const pdfLibDoc = await loadPdfDocument(file);
        if (token !== loadToken) return;

        const count = pdfLibDoc.getPageCount();
        if (count === 0) {
          throw new Error('This PDF has no pages.');
        }

        currentFile = file;
        const libPages = pdfLibDoc.getPages();
        pages = libPages.map((p, idx) => {
          const { width, height } = p.getSize();
          return {
            uid: nextUid++,
            sourceIndex: idx,
            rotation: 0,
            selected: false,
            width,
            height,
            thumbUrl: ''
          };
        });
        initialPages = pages.map((p) => ({ ...p }));

        toolbar.hidden = false;
        saveRow.hidden = false;
        renderGrid();

        pdfJsDoc = await openPdfForRender(file);
        if (token !== loadToken) return;

        const canvas = document.createElement('canvas');
        for (let i = 0; i < count; i += 1) {
          if (token !== loadToken) return;
          const pct = Math.round(((i + 1) / count) * 100);
          progress.setProgress(pct, `Rendering thumbnail ${i + 1} of ${count}...`);
          await renderPdfPageToCanvas(pdfJsDoc, i + 1, { scale: 0.35, canvas });
          const thumbUrl = canvas.toDataURL('image/jpeg', 0.75);
          for (const item of pages) {
            if (item.sourceIndex === i) item.thumbUrl = thumbUrl;
          }
          for (const item of initialPages) {
            if (item.sourceIndex === i) item.thumbUrl = thumbUrl;
          }
          if ((i + 1) % 4 === 0 || i === count - 1) {
            renderGrid();
            await yieldToMain();
          }
        }

        progress.hide();
        setStatus(`Loaded "${file.name}" (${count} pages, ${formatFileSize(file.size)}).`, 'success');
      } catch (err) {
        if (token !== loadToken) return;
        progress.hide();
        currentFile = null;
        pages = [];
        initialPages = [];
        toolbar.hidden = true;
        saveRow.hidden = true;
        pageGrid.replaceChildren();
        setStatus((err && err.message) || 'Could not load this PDF.', 'error');
      } finally {
        if (pdfJsDoc && typeof pdfJsDoc.destroy === 'function') {
          pdfJsDoc.destroy().catch(() => {});
        }
      }
    }

    async function exportPages(targetPages, suffix) {
      if (isBusy || !currentFile) return;
      if (targetPages.length === 0) {
        setStatus('Select at least 1 page first.', 'error');
        return;
      }

      setBusy(true);
      progress.reset('Building PDF...');
      progress.show();
      setStatus('Building organized PDF locally...');

      try {
        const srcDoc = await loadPdfDocument(currentFile);
        const outDoc = await PDFDocument.create();

        const sourceIndices = Array.from(
          new Set(targetPages.map((p) => p.sourceIndex).filter((idx) => idx !== null))
        );
        const copiedMap = new Map();
        if (sourceIndices.length > 0) {
          const copied = await outDoc.copyPages(srcDoc, sourceIndices);
          sourceIndices.forEach((srcIdx, i) => {
            copiedMap.set(srcIdx, copied[i]);
          });
        }

        for (let i = 0; i < targetPages.length; i += 1) {
          const item = targetPages[i];
          if (item.sourceIndex === null) {
            outDoc.addPage([item.width || 595.28, item.height || 841.89]);
          } else {
            let copiedPage = copiedMap.get(item.sourceIndex);
            if (copiedPage) {
              copiedMap.delete(item.sourceIndex);
            } else {
              [copiedPage] = await outDoc.copyPages(srcDoc, [item.sourceIndex]);
            }
            const page = outDoc.addPage(copiedPage);
            if (item.rotation !== 0) {
              const baseAngle = page.getRotation().angle || 0;
              page.setRotation(degrees((baseAngle + item.rotation) % 360));
            }
          }

          if ((i + 1) % 5 === 0 || i === targetPages.length - 1) {
            const pct = Math.round(((i + 1) / targetPages.length) * 90);
            progress.setProgress(pct, `Writing page ${i + 1} of ${targetPages.length}...`);
            await yieldToMain();
          }
        }

        progress.setProgress(95, 'Saving PDF...');
        await yieldToMain();
        const bytes = await outDoc.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const filename = `${stripExtension(currentFile.name, 'document')}-${suffix}.pdf`;

        progress.setProgress(100, 'Done');
        downloadBlob(blob, filename);
        showToast(`Saved "${filename}" (${targetPages.length} pages).`, 'success');
        setStatus(`Saved "${filename}" (${targetPages.length} pages, ${formatFileSize(blob.size)}).`, 'success');
      } catch (err) {
        progress.hide();
        const msg = (err && err.message) || 'Could not save organized PDF.';
        setStatus(msg, 'error');
        showToast(msg, 'error');
      } finally {
        setBusy(false);
        renderGrid();
      }
    }

    function handleRotateAll() {
      if (isBusy || pages.length === 0) return;
      for (const item of pages) {
        item.rotation = (item.rotation + 90) % 360;
      }
      renderGrid();
    }

    function handleAddBlankEnd() {
      if (isBusy || pages.length === 0) return;
      const last = pages[pages.length - 1];
      pages.push({
        uid: nextUid++,
        sourceIndex: null,
        rotation: 0,
        selected: false,
        width: last?.width || 595.28,
        height: last?.height || 841.89,
        thumbUrl: ''
      });
      renderGrid();
    }

    function handleSelectAll() {
      if (isBusy || pages.length === 0) return;
      const allSelected = pages.every((p) => p.selected);
      for (const item of pages) {
        item.selected = !allSelected;
      }
      renderGrid();
    }

    function handleDeleteSelected() {
      if (isBusy || pages.length === 0) return;
      const remaining = pages.filter((p) => !p.selected);
      if (remaining.length === pages.length) {
        setStatus('Select one or more pages to delete.', 'error');
        return;
      }
      if (remaining.length === 0) {
        setStatus('A PDF must keep at least 1 page.', 'error');
        return;
      }
      pages = remaining;
      renderGrid();
    }

    function handleReset() {
      if (isBusy || initialPages.length === 0) return;
      pages = initialPages.map((p) => ({ ...p, uid: nextUid++, selected: false }));
      renderGrid();
      setStatus('Reset pages to original order.');
    }

    function handleClear() {
      if (isBusy) return;
      loadToken += 1;
      currentFile = null;
      pages = [];
      initialPages = [];
      toolbar.hidden = true;
      saveRow.hidden = true;
      sizeWarning.hidden = true;
      pageGrid.replaceChildren();
      dropzone.clearError();
      progress.hide();
      setStatus('Cleared. Select a PDF file to organize.');
    }

    function handleSave() {
      exportPages(pages, 'organized');
    }

    function handleExtract() {
      exportPages(pages.filter((p) => p.selected), 'extracted');
    }

    rotateAllBtn.addEventListener('click', handleRotateAll);
    addBlankEndBtn.addEventListener('click', handleAddBlankEnd);
    selectAllBtn.addEventListener('click', handleSelectAll);
    deleteSelectedBtn.addEventListener('click', handleDeleteSelected);
    resetBtn.addEventListener('click', handleReset);
    saveBtn.addEventListener('click', handleSave);
    extractBtn.addEventListener('click', handleExtract);
    clearBtn.addEventListener('click', handleClear);

    root.append(
      dropzone.element,
      sizeWarning,
      toolbar,
      saveRow,
      progress.element,
      status,
      pageGrid
    );
    container.replaceChildren(root);

    return () => {
      loadToken += 1;
      rotateAllBtn.removeEventListener('click', handleRotateAll);
      addBlankEndBtn.removeEventListener('click', handleAddBlankEnd);
      selectAllBtn.removeEventListener('click', handleSelectAll);
      deleteSelectedBtn.removeEventListener('click', handleDeleteSelected);
      resetBtn.removeEventListener('click', handleReset);
      saveBtn.removeEventListener('click', handleSave);
      extractBtn.removeEventListener('click', handleExtract);
      clearBtn.removeEventListener('click', handleClear);
      dropzone.destroy();
      progress.destroy();
      sendTo.destroy();
    };
  }
};
