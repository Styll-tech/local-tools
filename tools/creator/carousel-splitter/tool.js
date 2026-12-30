import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { formatFileSize } from '../../../components/fileList.js';
import { createProgress } from '../../../components/progress.js';
import { createSendToControl } from '../../../components/sendTo.js';
import { showToast } from '../../../components/toast.js';
import { setLastOutput } from '../../../core/handoff.js';
import { IMAGE_ACCEPT, IMAGE_FORMATS, canvasToImageBlob, loadImageFromFile } from '../../../core/image.js';
import { loadJSZip, stripExtension } from '../../../core/utils.js';
import { applyDragDelta, clamp01, getDrawRect } from '../social-resize/canvas.js';
import {
  DEFAULT_SLIDES,
  MAX_SLIDES,
  MIN_SLIDES,
  SLIDE_SIZES,
  SLIDE_WIDTH,
  drawCarouselPreview,
  drawSlideThumbnail,
  getSlideFilename,
  getSlideSizeById,
  getStripSize,
  renderSlideCanvas
} from './canvas.js';

const TOOL_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="5" height="14" rx="1"/><rect x="9.5" y="5" width="5" height="14" rx="1"/><rect x="16.5" y="5" width="5" height="14" rx="1"/></svg>';

function nextTick() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export default {
  id: 'carousel-splitter',
  name: 'Carousel Splitter',
  category: 'creator',
  description: 'Split one wide image into 2 to 10 numbered 1080×1350 or 1080×1080 carousel slides, then download slides one by one or all as a ZIP.',
  keywords: ['carousel', 'splitter', 'split', 'instagram', 'slides', 'seamless', 'panorama', 'swipe', 'post', '1080', 'zip', 'creator'],
  icon: TOOL_ICON,
  render(container) {
    let currentFile = null;
    let loadedImg = null;
    let origW = 0;
    let origH = 0;
    let slideCount = DEFAULT_SLIDES;
    let sizeId = SLIDE_SIZES[0].id;
    let offsetX = 0.5;
    let offsetY = 0.5;
    let dragState = null;
    let loadToken = 0;
    let busy = false;
    let destroyed = false;
    let thumbRaf = 0;
    let resizeRaf = 0;
    let slideCards = [];

    const exportCanvas = document.createElement('canvas');

    const root = document.createElement('div');
    root.className = 'stack carousel-splitter';

    const dropzone = createDropzone({
      accept: IMAGE_ACCEPT,
      multiple: false,
      label: 'Drop one wide image here or tap to browse',
      hint: 'Panoramic or wide images work best — JPG, PNG, WebP, AVIF, BMP or GIF. 100% on your device.',
      buttonText: 'Choose image',
      onFiles(files) {
        handleFileSelected(files[0]);
      },
      onError(message) {
        setStatus(message, 'error');
      }
    });

    const fileInfo = document.createElement('div');
    fileInfo.className = 'alert';
    fileInfo.hidden = true;

    const workspace = document.createElement('div');
    workspace.className = 'carousel-splitter-workspace';

    // Settings column
    const settingsGroup = document.createElement('div');
    settingsGroup.className = 'stack carousel-splitter-settings';

    const countField = document.createElement('div');
    countField.className = 'field';
    const countLabel = document.createElement('label');
    countLabel.className = 'field-label';
    countLabel.htmlFor = 'carousel-splitter-count';
    countLabel.textContent = 'Number of slides (2–10)';
    const countSelect = document.createElement('select');
    countSelect.id = 'carousel-splitter-count';
    countSelect.className = 'select';
    for (let n = MIN_SLIDES; n <= MAX_SLIDES; n += 1) {
      const opt = document.createElement('option');
      opt.value = String(n);
      opt.textContent = `${n} slides`;
      opt.selected = n === slideCount;
      countSelect.appendChild(opt);
    }
    countField.append(countLabel, countSelect);

    const sizeField = document.createElement('div');
    sizeField.className = 'field';
    const sizeLabel = document.createElement('span');
    sizeLabel.className = 'field-label';
    sizeLabel.id = 'carousel-splitter-size-label';
    sizeLabel.textContent = 'Slide size';
    const sizeGrid = document.createElement('div');
    sizeGrid.className = 'carousel-splitter-size-grid';
    sizeGrid.setAttribute('role', 'group');
    sizeGrid.setAttribute('aria-labelledby', 'carousel-splitter-size-label');
    for (const size of SLIDE_SIZES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn carousel-splitter-size-btn';
      btn.dataset.size = size.id;
      btn.setAttribute('aria-pressed', String(size.id === sizeId));

      const nameSpan = document.createElement('span');
      nameSpan.className = 'carousel-splitter-size-name';
      nameSpan.textContent = `${size.label} (${size.ratio})`;

      const dimSpan = document.createElement('span');
      dimSpan.className = 'carousel-splitter-size-dim';
      dimSpan.textContent = `${size.width} × ${size.height}`;

      btn.append(nameSpan, dimSpan);
      sizeGrid.appendChild(btn);
    }
    const stripInfo = document.createElement('p');
    stripInfo.className = 'muted carousel-splitter-hint';
    sizeField.append(sizeLabel, sizeGrid, stripInfo);

    function makePositionSlider(id, labelText) {
      const field = document.createElement('div');
      field.className = 'field';
      const head = document.createElement('div');
      head.className = 'row carousel-splitter-slider-head';
      const label = document.createElement('label');
      label.className = 'field-label';
      label.htmlFor = id;
      label.textContent = labelText;
      const value = document.createElement('span');
      value.className = 'muted carousel-splitter-slider-value';
      value.textContent = '50%';
      head.append(label, value);

      const input = document.createElement('input');
      input.type = 'range';
      input.className = 'range-input';
      input.id = id;
      input.min = '0';
      input.max = '100';
      input.step = '1';
      input.value = '50';
      input.disabled = true;
      field.append(head, input);
      return { field, input, value };
    }

    const posX = makePositionSlider('carousel-splitter-pos-x', 'Horizontal position');
    const posY = makePositionSlider('carousel-splitter-pos-y', 'Vertical position');

    const dragHint = document.createElement('p');
    dragHint.className = 'muted carousel-splitter-hint';
    dragHint.textContent = 'Crop to fill: drag the preview or use the sliders to line your image up with the slide dividers.';

    settingsGroup.append(countField, sizeField, posX.field, posY.field, dragHint);

    // Live preview group
    const previewPanel = document.createElement('div');
    previewPanel.className = 'stack carousel-splitter-preview-panel';

    const previewStage = document.createElement('div');
    previewStage.className = 'crop-canvas-wrap carousel-splitter-stage';

    const previewCanvas = document.createElement('canvas');
    previewCanvas.className = 'carousel-splitter-canvas';
    previewCanvas.tabIndex = 0;
    previewCanvas.setAttribute('aria-label', 'Live carousel preview with slide dividers. Drag to reposition the image, or use arrow keys.');
    previewCanvas.hidden = true;

    const emptyPreview = document.createElement('p');
    emptyPreview.className = 'muted carousel-splitter-empty';
    emptyPreview.textContent = 'Choose or drop a wide image above to preview your carousel and slide dividers.';

    previewStage.append(previewCanvas, emptyPreview);

    const previewMeta = document.createElement('div');
    previewMeta.className = 'row carousel-splitter-preview-meta';
    const sizeBadge = document.createElement('span');
    sizeBadge.className = 'badge';
    sizeBadge.textContent = `${getStripSize(slideCount, getSlideSizeById(sizeId).height).width} × ${getSlideSizeById(sizeId).height} px strip`;

    const resetPosBtn = document.createElement('button');
    resetPosBtn.type = 'button';
    resetPosBtn.className = 'btn btn-ghost';
    resetPosBtn.textContent = 'Reset position';
    resetPosBtn.disabled = true;

    previewMeta.append(sizeBadge, resetPosBtn);
    previewPanel.append(previewStage, previewMeta);

    // Export group
    const exportGroup = document.createElement('div');
    exportGroup.className = 'stack carousel-splitter-export';

    const formatField = document.createElement('div');
    formatField.className = 'field';
    const formatLabel = document.createElement('label');
    formatLabel.className = 'field-label';
    formatLabel.htmlFor = 'carousel-splitter-format';
    formatLabel.textContent = 'Download format';
    const formatSelect = document.createElement('select');
    formatSelect.id = 'carousel-splitter-format';
    formatSelect.className = 'select';
    formatSelect.innerHTML = `
      <option value="jpeg" selected>JPG (smaller file)</option>
      <option value="png">PNG (lossless)</option>
    `;
    formatField.append(formatLabel, formatSelect);

    const actionsRow = document.createElement('div');
    actionsRow.className = 'row carousel-splitter-actions';

    const zipBtn = document.createElement('button');
    zipBtn.type = 'button';
    zipBtn.className = 'btn btn-primary';
    zipBtn.textContent = 'Download all as ZIP';
    zipBtn.disabled = true;

    const sendTo = createSendToControl('carousel-splitter');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';
    clearBtn.disabled = true;

    actionsRow.append(zipBtn, sendTo.element, clearBtn);

    const exportHint = document.createElement('p');
    exportHint.className = 'muted carousel-splitter-hint';
    exportHint.textContent = 'Files are numbered 01, 02, … in order so they sort correctly when uploading. Dividers are not included in downloads.';

    exportGroup.append(formatField, actionsRow, exportHint);
    workspace.append(settingsGroup, previewPanel, exportGroup);

    // Individual slide downloads
    const slidesSection = document.createElement('div');
    slidesSection.className = 'stack carousel-splitter-slides';
    slidesSection.hidden = true;

    const slidesHead = document.createElement('div');
    slidesHead.className = 'row carousel-splitter-slides-head';
    const slidesTitle = document.createElement('h2');
    slidesTitle.className = 'carousel-splitter-subtitle';
    slidesTitle.textContent = 'Download slides one by one';
    const slidesMeta = document.createElement('span');
    slidesMeta.className = 'muted carousel-splitter-hint';
    slidesHead.append(slidesTitle, slidesMeta);

    const slidesGrid = document.createElement('div');
    slidesGrid.className = 'carousel-splitter-slides-grid';
    slidesSection.append(slidesHead, slidesGrid);

    const progress = createProgress({ label: 'Preparing slides...', value: 0 });
    progress.hide();

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Select one wide image to split into carousel slides. Everything stays on your device.';

    function setStatus(message, kind = 'info') {
      if (kind === 'error') {
        status.className = 'alert alert-error';
        status.setAttribute('role', 'alert');
      } else if (kind === 'success') {
        status.className = 'alert alert-success';
        status.setAttribute('role', 'status');
      } else {
        status.className = 'alert';
        status.setAttribute('role', 'status');
      }
      status.textContent = message;
    }

    function getFormatMeta() {
      return formatSelect.value === 'png' ? IMAGE_FORMATS.png : IMAGE_FORMATS.jpeg;
    }

    function getBaseName() {
      return stripExtension(currentFile ? currentFile.name : 'carousel', 'carousel');
    }

    function syncSliders() {
      const size = getSlideSizeById(sizeId);
      const strip = getStripSize(slideCount, size.height);
      const rect = loadedImg
        ? getDrawRect(origW, origH, strip.width, strip.height, 'fill', offsetX, offsetY)
        : { overflowX: 0, overflowY: 0 };
      const canMove = Boolean(loadedImg && !busy);

      posX.input.value = String(Math.round(offsetX * 100));
      posY.input.value = String(Math.round(offsetY * 100));
      posX.value.textContent = `${Math.round(offsetX * 100)}%`;
      posY.value.textContent = `${Math.round(offsetY * 100)}%`;
      posX.input.disabled = !canMove || rect.overflowX <= 1;
      posY.input.disabled = !canMove || rect.overflowY <= 1;

      if (!loadedImg) {
        dragHint.textContent = 'Crop to fill: drag the preview or use the sliders to line your image up with the slide dividers.';
      } else if (rect.overflowX > 1 && rect.overflowY > 1) {
        dragHint.textContent = 'Drag the preview (or use sliders / arrow keys) to position your image across the slide dividers.';
      } else if (rect.overflowX > 1) {
        dragHint.textContent = 'Your image fills the strip height. Drag left/right to align it with the slide dividers.';
      } else if (rect.overflowY > 1) {
        dragHint.textContent = 'Your image fills the strip width. Drag up/down to choose which part of the image stays visible.';
      } else {
        dragHint.textContent = 'Your image matches the strip proportions and fills it exactly.';
      }
    }

    function scheduleThumbnails() {
      if (thumbRaf || destroyed) return;
      thumbRaf = requestAnimationFrame(() => {
        thumbRaf = 0;
        if (!loadedImg || destroyed) return;
        const size = getSlideSizeById(sizeId);
        for (const item of slideCards) {
          drawSlideThumbnail(item.canvas, loadedImg, {
            slideCount,
            slideHeight: size.height,
            index: item.index,
            offsetX,
            offsetY
          });
        }
      });
    }

    function syncCardMeta() {
      const fmt = getFormatMeta();
      const baseName = getBaseName();
      for (const item of slideCards) {
        const filename = getSlideFilename(baseName, item.index, fmt.ext);
        item.nameEl.textContent = filename;
        item.nameEl.title = filename;
        item.btn.disabled = !loadedImg || busy;
        item.btn.setAttribute('aria-label', `Download slide ${item.index + 1} as ${filename}`);
      }
      slidesMeta.textContent = loadedImg
        ? `${slideCount} slides · ${SLIDE_WIDTH} × ${getSlideSizeById(sizeId).height} px · ${fmt.label}`
        : '';
    }

    function drawPreview() {
      if (!loadedImg) {
        previewCanvas.hidden = true;
        emptyPreview.hidden = false;
        return;
      }
      previewCanvas.hidden = false;
      emptyPreview.hidden = true;
      const size = getSlideSizeById(sizeId);
      try {
        drawCarouselPreview(previewCanvas, loadedImg, {
          slideCount,
          slideHeight: size.height,
          offsetX,
          offsetY
        });
      } catch (err) {
        previewCanvas.hidden = true;
        emptyPreview.hidden = false;
        setStatus((err && err.message) || 'Could not draw preview.', 'error');
      }
      syncSliders();
      syncCardMeta();
      scheduleThumbnails();
    }

    function buildSlideCards() {
      slideCards = [];
      const fragment = document.createDocumentFragment();

      for (let i = 0; i < slideCount; i += 1) {
        const card = document.createElement('div');
        card.className = 'card carousel-splitter-slide-card';

        const canvas = document.createElement('canvas');
        canvas.className = 'carousel-splitter-thumb';
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `Preview of slide ${i + 1}`);

        const title = document.createElement('strong');
        title.className = 'file-item-name';
        title.textContent = `Slide ${i + 1}`;

        const nameEl = document.createElement('p');
        nameEl.className = 'muted carousel-splitter-file-name';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-secondary carousel-splitter-card-btn';
        btn.dataset.slideIndex = String(i);
        btn.textContent = 'Download';

        card.append(canvas, title, nameEl, btn);
        fragment.appendChild(card);
        slideCards.push({ card, canvas, nameEl, btn, index: i });
      }

      slidesGrid.replaceChildren(fragment);
    }

    function syncControls() {
      const size = getSlideSizeById(sizeId);
      const strip = getStripSize(slideCount, size.height);

      for (const btn of sizeGrid.querySelectorAll('[data-size]')) {
        const active = btn.dataset.size === size.id;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
        btn.disabled = busy;
      }

      countSelect.disabled = busy;
      formatSelect.disabled = busy;
      zipBtn.disabled = !loadedImg || busy;
      clearBtn.disabled = !loadedImg || busy;
      resetPosBtn.disabled = !loadedImg || busy;
      dropzone.setDisabled(busy);

      const stripW = strip.width;
      stripInfo.textContent = `${slideCount} slides → ${stripW} × ${size.height} px total canvas (before slicing)`;
      sizeBadge.textContent = `${stripW} × ${size.height} px strip`;
      previewCanvas.classList.toggle('is-dragging', Boolean(dragState));
      slidesSection.hidden = !loadedImg;

      syncSliders();
      syncCardMeta();
    }

    async function handleFileSelected(file) {
      if (!file || busy || destroyed) return;
      const token = ++loadToken;
      setStatus(`Loading "${file.name}"...`);

      try {
        const { img, width, height } = await loadImageFromFile(file);
        if (token !== loadToken || destroyed) return;

        currentFile = file;
        loadedImg = img;
        origW = width;
        origH = height;
        offsetX = 0.5;
        offsetY = 0.5;
        dragState = null;

        fileInfo.textContent = `${file.name} — ${width} × ${height} px (${formatFileSize(file.size)})`;
        fileInfo.hidden = false;
        dropzone.clearError();
        sendTo.reset();
        buildSlideCards();
        drawPreview();
        syncControls();
        setStatus(`Loaded "${file.name}" (${width} × ${height} px). Choose slides and size, drag the preview to line up with the dividers, then download.`, 'success');
      } catch (err) {
        if (token !== loadToken || destroyed) return;

        currentFile = null;
        loadedImg = null;
        origW = 0;
        origH = 0;
        slideCards = [];
        slidesGrid.replaceChildren();
        fileInfo.hidden = true;
        sendTo.reset();
        drawPreview();
        syncControls();
        setStatus((err && err.message) || 'Could not load this image. Try a JPG, PNG, or WebP file.', 'error');
      }
    }

    function handleCountChange() {
      slideCount = Math.min(MAX_SLIDES, Math.max(MIN_SLIDES, Number(countSelect.value) || DEFAULT_SLIDES));
      countSelect.value = String(slideCount);
      buildSlideCards();
      drawPreview();
      syncControls();
    }

    function handleSizeClick(event) {
      const btn = event.target.closest('button[data-size]');
      if (!btn || busy) return;
      sizeId = btn.dataset.size || SLIDE_SIZES[0].id;
      drawPreview();
      syncControls();
    }

    function handlePosXInput() {
      offsetX = clamp01(Number(posX.input.value) / 100);
      drawPreview();
    }

    function handlePosYInput() {
      offsetY = clamp01(Number(posY.input.value) / 100);
      drawPreview();
    }

    function handleResetPosition() {
      offsetX = 0.5;
      offsetY = 0.5;
      drawPreview();
    }

    function handleFormatChange() {
      syncCardMeta();
    }

    function endDrag(event) {
      if (!dragState || (event && dragState.pointerId !== event.pointerId)) return;
      if (event && previewCanvas.hasPointerCapture && previewCanvas.hasPointerCapture(event.pointerId)) {
        try {
          previewCanvas.releasePointerCapture(event.pointerId);
        } catch {
          // Pointer capture already released by the browser.
        }
      }
      dragState = null;
      previewCanvas.classList.remove('is-dragging');
    }

    function handlePointerDown(event) {
      if (!loadedImg || busy) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      dragState = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
      if (previewCanvas.setPointerCapture) {
        try {
          previewCanvas.setPointerCapture(event.pointerId);
        } catch {
          // Fallback to normal pointer events on the canvas.
        }
      }
      previewCanvas.classList.add('is-dragging');
    }

    function handlePointerMove(event) {
      if (!dragState || dragState.pointerId !== event.pointerId || !loadedImg || busy) return;
      event.preventDefault();

      const rect = previewCanvas.getBoundingClientRect();
      const scaleX = previewCanvas.width / Math.max(1, rect.width);
      const scaleY = previewCanvas.height / Math.max(1, rect.height);
      const dx = (event.clientX - dragState.lastX) * scaleX;
      const dy = (event.clientY - dragState.lastY) * scaleY;
      dragState.lastX = event.clientX;
      dragState.lastY = event.clientY;

      const drawRect = getDrawRect(origW, origH, previewCanvas.width, previewCanvas.height, 'fill', offsetX, offsetY);
      offsetX = applyDragDelta(offsetX, dx, drawRect.overflowX);
      offsetY = applyDragDelta(offsetY, dy, drawRect.overflowY);
      drawPreview();
    }

    function handlePreviewKeydown(event) {
      if (!loadedImg || busy) return;
      const step = event.shiftKey ? 0.08 : 0.02;
      let handled = true;
      if (event.key === 'ArrowLeft') offsetX = clamp01(offsetX - step);
      else if (event.key === 'ArrowRight') offsetX = clamp01(offsetX + step);
      else if (event.key === 'ArrowUp') offsetY = clamp01(offsetY - step);
      else if (event.key === 'ArrowDown') offsetY = clamp01(offsetY + step);
      else handled = false;

      if (handled) {
        event.preventDefault();
        drawPreview();
      }
    }

    async function handleDownloadSlide(index) {
      if (!loadedImg || !currentFile || busy || destroyed) return;

      const size = getSlideSizeById(sizeId);
      const snapCount = slideCount;
      const snapH = size.height;
      const snapOX = offsetX;
      const snapOY = offsetY;
      const formatKey = formatSelect.value === 'png' ? 'png' : 'jpeg';
      const fmt = IMAGE_FORMATS[formatKey];
      const filename = getSlideFilename(getBaseName(), index, fmt.ext);

      busy = true;
      syncControls();
      setStatus(`Preparing slide ${index + 1} of ${snapCount}...`);

      try {
        renderSlideCanvas(exportCanvas, loadedImg, {
          slideCount: snapCount,
          slideHeight: snapH,
          index,
          offsetX: snapOX,
          offsetY: snapOY,
          background: fmt.alpha ? null : '#ffffff'
        });
        const blob = await canvasToImageBlob(exportCanvas, formatKey, 0.92);
        if (destroyed) return;

        downloadBlob(blob, filename);
        showToast(`Downloaded slide ${index + 1}.`, 'success');
        setStatus(`Downloaded "${filename}" (${SLIDE_WIDTH} × ${snapH} px, ${formatFileSize(blob.size)}).`, 'success');
      } catch (err) {
        if (destroyed) return;
        const msg = (err && err.message) || 'Could not export this slide.';
        setStatus(msg, 'error');
        showToast(msg, 'error');
      } finally {
        if (!destroyed) {
          busy = false;
          syncControls();
        }
      }
    }

    function handleSlidesGridClick(event) {
      const btn = event.target.closest('button[data-slide-index]');
      if (!btn || btn.disabled) return;
      handleDownloadSlide(Number(btn.dataset.slideIndex));
    }

    async function handleDownloadZip() {
      if (!loadedImg || !currentFile || busy || destroyed) return;

      const size = getSlideSizeById(sizeId);
      const snapCount = slideCount;
      const snapH = size.height;
      const snapOX = offsetX;
      const snapOY = offsetY;
      const formatKey = formatSelect.value === 'png' ? 'png' : 'jpeg';
      const fmt = IMAGE_FORMATS[formatKey];
      const baseName = getBaseName();

      busy = true;
      syncControls();
      progress.reset('Starting...');
      progress.show();
      setStatus(`Rendering ${snapCount} slides at ${SLIDE_WIDTH} × ${snapH} px...`);

      try {
        const JSZip = await loadJSZip();
        if (destroyed || !loadedImg) return;
        const zip = new JSZip();
        let firstSlide = null;

        for (let i = 0; i < snapCount; i += 1) {
          if (destroyed || !loadedImg) return;
          await nextTick();

          renderSlideCanvas(exportCanvas, loadedImg, {
            slideCount: snapCount,
            slideHeight: snapH,
            index: i,
            offsetX: snapOX,
            offsetY: snapOY,
            background: fmt.alpha ? null : '#ffffff'
          });
          const blob = await canvasToImageBlob(exportCanvas, formatKey, 0.92);
          if (destroyed) return;

          const filename = getSlideFilename(baseName, i, fmt.ext);
          zip.file(filename, blob);
          if (!firstSlide) firstSlide = { blob, filename };
          progress.setProgress(Math.round(((i + 1) / snapCount) * 85), `Rendered slide ${i + 1} of ${snapCount}`);
        }

        progress.setProgress(92, 'Packaging ZIP archive...');
        const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
        if (destroyed) return;

        progress.setProgress(100, 'Done');
        const zipName = `${baseName}-carousel-${snapCount}-slides.zip`;
        if (firstSlide) {
          setLastOutput(firstSlide.blob, firstSlide.filename, 'carousel-splitter');
        }
        downloadBlob(zipBlob, zipName);
        showToast(`Saved ${snapCount} slides as a ZIP.`, 'success');
        setStatus(`Downloaded "${zipName}" (${snapCount} numbered ${fmt.label} slides, ${formatFileSize(zipBlob.size)}).`, 'success');
      } catch (err) {
        if (destroyed) return;
        const msg = (err && err.message) || 'Could not create ZIP archive.';
        setStatus(msg, 'error');
        showToast(msg, 'error');
      } finally {
        progress.hide();
        if (!destroyed) {
          busy = false;
          syncControls();
        }
      }
    }

    function handleClear() {
      if (busy) return;
      loadToken += 1;
      currentFile = null;
      loadedImg = null;
      origW = 0;
      origH = 0;
      offsetX = 0.5;
      offsetY = 0.5;
      dragState = null;
      slideCards = [];
      slidesGrid.replaceChildren();
      fileInfo.hidden = true;
      dropzone.clearError();
      sendTo.reset();
      progress.hide();
      drawPreview();
      syncControls();
      setStatus('Cleared. Choose a wide image to split into carousel slides.');
    }

    function handleWindowResize() {
      if (!loadedImg || destroyed || resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        if (!loadedImg || destroyed) return;
        drawPreview();
      });
    }

    countSelect.addEventListener('change', handleCountChange);
    sizeGrid.addEventListener('click', handleSizeClick);
    posX.input.addEventListener('input', handlePosXInput);
    posY.input.addEventListener('input', handlePosYInput);
    formatSelect.addEventListener('change', handleFormatChange);
    resetPosBtn.addEventListener('click', handleResetPosition);
    zipBtn.addEventListener('click', handleDownloadZip);
    clearBtn.addEventListener('click', handleClear);
    slidesGrid.addEventListener('click', handleSlidesGridClick);
    previewCanvas.addEventListener('pointerdown', handlePointerDown);
    previewCanvas.addEventListener('pointermove', handlePointerMove);
    previewCanvas.addEventListener('pointerup', endDrag);
    previewCanvas.addEventListener('pointercancel', endDrag);
    previewCanvas.addEventListener('lostpointercapture', endDrag);
    previewCanvas.addEventListener('keydown', handlePreviewKeydown);
    window.addEventListener('resize', handleWindowResize);

    root.append(dropzone.element, fileInfo, workspace, slidesSection, progress.element, status);
    container.replaceChildren(root);
    syncControls();
    drawPreview();

    return () => {
      destroyed = true;
      loadToken += 1;
      dragState = null;
      loadedImg = null;
      currentFile = null;
      slideCards = [];
      if (thumbRaf) cancelAnimationFrame(thumbRaf);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      thumbRaf = 0;
      resizeRaf = 0;
      exportCanvas.width = 0;
      exportCanvas.height = 0;

      countSelect.removeEventListener('change', handleCountChange);
      sizeGrid.removeEventListener('click', handleSizeClick);
      posX.input.removeEventListener('input', handlePosXInput);
      posY.input.removeEventListener('input', handlePosYInput);
      formatSelect.removeEventListener('change', handleFormatChange);
      resetPosBtn.removeEventListener('click', handleResetPosition);
      zipBtn.removeEventListener('click', handleDownloadZip);
      clearBtn.removeEventListener('click', handleClear);
      slidesGrid.removeEventListener('click', handleSlidesGridClick);
      previewCanvas.removeEventListener('pointerdown', handlePointerDown);
      previewCanvas.removeEventListener('pointermove', handlePointerMove);
      previewCanvas.removeEventListener('pointerup', endDrag);
      previewCanvas.removeEventListener('pointercancel', endDrag);
      previewCanvas.removeEventListener('lostpointercapture', endDrag);
      previewCanvas.removeEventListener('keydown', handlePreviewKeydown);
      window.removeEventListener('resize', handleWindowResize);

      dropzone.destroy();
      sendTo.destroy();
      progress.destroy();
    };
  }
};
