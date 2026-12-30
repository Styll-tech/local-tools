import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { formatFileSize } from '../../../components/fileList.js';
import { createSendToControl } from '../../../components/sendTo.js';
import { showToast } from '../../../components/toast.js';
import { IMAGE_ACCEPT, IMAGE_FORMATS, canvasToImageBlob, loadImageFromFile } from '../../../core/image.js';
import { stripExtension } from '../../../core/utils.js';
import {
  PRESETS,
  applyDragDelta,
  clamp01,
  computePreviewSize,
  drawToCanvas,
  getDrawRect,
  getPresetById
} from './canvas.js';

const TOOL_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><rect x="8" y="6" width="8" height="12" rx="1"/></svg>';

export default {
  id: 'social-resize',
  name: 'Resize for Reels, Posts and Stories',
  category: 'creator',
  description: 'Resize and crop images for Reels, Stories, posts, and YouTube thumbnails, then download as JPG or PNG.',
  keywords: ['reels', 'story', 'stories', 'instagram', 'social', 'youtube', 'thumbnail', 'post', 'resize', 'crop', '1080', 'creator'],
  icon: TOOL_ICON,
  render(container) {
    let currentFile = null;
    let loadedImg = null;
    let origW = 0;
    let origH = 0;
    let presetId = PRESETS[0].id;
    let mode = 'fill';
    let bgColor = '#ffffff';
    let offsetX = 0.5;
    let offsetY = 0.5;
    let dragState = null;
    let loadToken = 0;
    let exporting = false;

    const root = document.createElement('div');
    root.className = 'stack social-resize';

    const dropzone = createDropzone({
      accept: IMAGE_ACCEPT,
      multiple: false,
      label: 'Drop an image here or tap to browse',
      hint: 'JPG, PNG, WebP, AVIF, BMP or GIF — 100% on your device',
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
    workspace.className = 'social-resize-workspace';

    // Settings column group
    const settingsGroup = document.createElement('div');
    settingsGroup.className = 'stack social-resize-settings';

    const presetField = document.createElement('div');
    presetField.className = 'field';
    const presetLabel = document.createElement('span');
    presetLabel.className = 'field-label';
    presetLabel.id = 'social-resize-preset-label';
    presetLabel.textContent = 'Preset';

    const presetGrid = document.createElement('div');
    presetGrid.className = 'social-resize-presets';
    presetGrid.setAttribute('role', 'group');
    presetGrid.setAttribute('aria-labelledby', 'social-resize-preset-label');

    for (const preset of PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn social-resize-preset-btn';
      btn.dataset.preset = preset.id;
      btn.setAttribute('aria-pressed', String(preset.id === presetId));

      const nameSpan = document.createElement('span');
      nameSpan.className = 'social-resize-preset-name';
      nameSpan.textContent = preset.label;

      const sizeSpan = document.createElement('span');
      sizeSpan.className = 'social-resize-preset-size';
      sizeSpan.textContent = `${preset.width} × ${preset.height}`;

      btn.append(nameSpan, sizeSpan);
      presetGrid.appendChild(btn);
    }
    presetField.append(presetLabel, presetGrid);

    const modeField = document.createElement('div');
    modeField.className = 'field';
    const modeLabel = document.createElement('span');
    modeLabel.className = 'field-label';
    modeLabel.id = 'social-resize-mode-label';
    modeLabel.textContent = 'Options';

    const modeRow = document.createElement('div');
    modeRow.className = 'social-resize-mode-row';
    modeRow.setAttribute('role', 'group');
    modeRow.setAttribute('aria-labelledby', 'social-resize-mode-label');

    const modeOptions = [
      { id: 'fill', label: 'Crop to fill' },
      { id: 'fit', label: 'Fit with background' }
    ];
    for (const opt of modeOptions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-secondary social-resize-mode-btn';
      btn.dataset.mode = opt.id;
      btn.textContent = opt.label;
      btn.setAttribute('aria-pressed', String(opt.id === mode));
      modeRow.appendChild(btn);
    }

    const modeHint = document.createElement('p');
    modeHint.className = 'muted social-resize-hint';
    modeField.append(modeLabel, modeRow, modeHint);

    const colorField = document.createElement('div');
    colorField.className = 'field social-resize-color-field';
    const colorLabel = document.createElement('label');
    colorLabel.className = 'field-label';
    colorLabel.htmlFor = 'social-resize-bg-color';
    colorLabel.textContent = 'Background colour';

    const colorRow = document.createElement('div');
    colorRow.className = 'social-resize-color-row';
    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.id = 'social-resize-bg-color';
    colorInput.className = 'color-input social-resize-color-input';
    colorInput.value = bgColor;
    const colorValue = document.createElement('span');
    colorValue.className = 'muted social-resize-color-value';
    colorValue.textContent = bgColor.toUpperCase();
    colorRow.append(colorInput, colorValue);
    colorField.append(colorLabel, colorRow);

    settingsGroup.append(presetField, modeField, colorField);

    // Live preview group
    const previewPanel = document.createElement('div');
    previewPanel.className = 'stack social-resize-preview-panel';

    const previewStage = document.createElement('div');
    previewStage.className = 'crop-canvas-wrap social-resize-stage';

    const previewCanvas = document.createElement('canvas');
    previewCanvas.className = 'social-resize-canvas';
    previewCanvas.tabIndex = 0;
    previewCanvas.setAttribute('aria-label', 'Live preview. Drag to reposition the image, or use arrow keys in Crop to fill mode.');
    previewCanvas.hidden = true;

    const emptyPreview = document.createElement('p');
    emptyPreview.className = 'muted social-resize-empty';
    emptyPreview.textContent = 'Choose or drop an image above to see a live preview.';

    previewStage.append(previewCanvas, emptyPreview);

    const previewMeta = document.createElement('div');
    previewMeta.className = 'row social-resize-preview-meta';
    const sizeBadge = document.createElement('span');
    sizeBadge.className = 'badge';
    sizeBadge.textContent = `${PRESETS[0].width} × ${PRESETS[0].height} px`;

    const resetPosBtn = document.createElement('button');
    resetPosBtn.type = 'button';
    resetPosBtn.className = 'btn btn-ghost';
    resetPosBtn.textContent = 'Reset position';
    resetPosBtn.hidden = true;

    previewMeta.append(sizeBadge, resetPosBtn);
    previewPanel.append(previewStage, previewMeta);

    // Export group
    const exportGroup = document.createElement('div');
    exportGroup.className = 'stack social-resize-export';

    const formatField = document.createElement('div');
    formatField.className = 'field';
    const formatLabel = document.createElement('label');
    formatLabel.className = 'field-label';
    formatLabel.htmlFor = 'social-resize-format';
    formatLabel.textContent = 'Download format';
    const formatSelect = document.createElement('select');
    formatSelect.id = 'social-resize-format';
    formatSelect.className = 'select';
    formatSelect.innerHTML = `
      <option value="jpeg" selected>JPG (smaller file)</option>
      <option value="png">PNG (lossless)</option>
    `;
    formatField.append(formatLabel, formatSelect);

    const actionsRow = document.createElement('div');
    actionsRow.className = 'row social-resize-actions';

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'btn btn-primary';
    downloadBtn.textContent = 'Download JPG';
    downloadBtn.disabled = true;

    const sendTo = createSendToControl('social-resize');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';
    clearBtn.disabled = true;

    actionsRow.append(downloadBtn, sendTo.element, clearBtn);
    exportGroup.append(formatField, actionsRow);

    workspace.append(settingsGroup, previewPanel, exportGroup);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Select an image to get started. Everything stays on your device.';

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

    function drawPreview() {
      if (!loadedImg) {
        previewCanvas.hidden = true;
        emptyPreview.hidden = false;
        return;
      }
      const preset = getPresetById(presetId);
      const size = computePreviewSize(preset.width, preset.height);
      try {
        drawToCanvas(previewCanvas, loadedImg, {
          width: size.width,
          height: size.height,
          mode,
          offsetX,
          offsetY,
          background: bgColor
        });
        previewCanvas.hidden = false;
        emptyPreview.hidden = true;
      } catch (err) {
        previewCanvas.hidden = true;
        emptyPreview.hidden = false;
        setStatus((err && err.message) || 'Could not draw preview.', 'error');
      }
    }

    function syncControls() {
      const preset = getPresetById(presetId);

      for (const btn of presetGrid.querySelectorAll('[data-preset]')) {
        const active = btn.dataset.preset === preset.id;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      }

      for (const btn of modeRow.querySelectorAll('[data-mode]')) {
        const active = btn.dataset.mode === mode;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      }

      modeHint.textContent = mode === 'fill'
        ? 'Image fills the frame. Drag on the preview to position it.'
        : 'Whole image fits inside the frame over your background colour.';

      colorField.hidden = mode !== 'fit';
      colorValue.textContent = bgColor.toUpperCase();
      sizeBadge.textContent = `${preset.width} × ${preset.height} px`;
      resetPosBtn.hidden = !(loadedImg && mode === 'fill');

      const canDrag = Boolean(loadedImg && mode === 'fill');
      previewCanvas.classList.toggle('is-draggable', canDrag);
      previewCanvas.classList.toggle('is-dragging', Boolean(dragState));

      downloadBtn.textContent = formatSelect.value === 'png' ? 'Download PNG' : 'Download JPG';
      downloadBtn.disabled = !loadedImg || exporting;
      clearBtn.disabled = !loadedImg || exporting;
    }

    async function handleFileSelected(file) {
      if (!file) return;
      const token = ++loadToken;
      setStatus(`Loading "${file.name}"...`);

      try {
        const { img, width, height } = await loadImageFromFile(file);
        if (token !== loadToken) return;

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
        drawPreview();
        syncControls();
        setStatus(`Loaded "${file.name}" (${width} × ${height} px). Choose a preset and adjust the preview, then download.`, 'success');
      } catch (err) {
        if (token !== loadToken) return;

        currentFile = null;
        loadedImg = null;
        origW = 0;
        origH = 0;
        fileInfo.hidden = true;
        sendTo.reset();
        drawPreview();
        syncControls();
        setStatus((err && err.message) || 'Could not load this image. Try a JPG, PNG, or WebP file.', 'error');
      }
    }

    function handlePresetClick(event) {
      const btn = event.target.closest('button[data-preset]');
      if (!btn) return;
      presetId = btn.dataset.preset || PRESETS[0].id;
      offsetX = 0.5;
      offsetY = 0.5;
      drawPreview();
      syncControls();
    }

    function handleModeClick(event) {
      const btn = event.target.closest('button[data-mode]');
      if (!btn) return;
      const nextMode = btn.dataset.mode === 'fit' ? 'fit' : 'fill';
      mode = nextMode;
      drawPreview();
      syncControls();
    }

    function handleColorInput() {
      bgColor = colorInput.value || '#ffffff';
      drawPreview();
      syncControls();
    }

    function handleFormatChange() {
      syncControls();
    }

    function handleResetPosition() {
      offsetX = 0.5;
      offsetY = 0.5;
      drawPreview();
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
      syncControls();
    }

    function handlePointerDown(event) {
      if (!loadedImg || mode !== 'fill') return;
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
      syncControls();
    }

    function handlePointerMove(event) {
      if (!dragState || dragState.pointerId !== event.pointerId || !loadedImg) return;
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
      if (!loadedImg || mode !== 'fill') return;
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

    async function handleDownload() {
      if (!loadedImg || !currentFile) {
        setStatus('Please choose an image first.', 'error');
        return;
      }
      if (exporting) return;

      const preset = getPresetById(presetId);
      const formatKey = formatSelect.value === 'png' ? 'png' : 'jpeg';
      const fmtMeta = IMAGE_FORMATS[formatKey];
      const filename = `${stripExtension(currentFile.name, 'image')}-${preset.width}x${preset.height}.${fmtMeta.ext}`;

      exporting = true;
      syncControls();
      setStatus(`Exporting ${preset.width} × ${preset.height} ${fmtMeta.label}...`);

      try {
        const outCanvas = document.createElement('canvas');
        drawToCanvas(outCanvas, loadedImg, {
          width: preset.width,
          height: preset.height,
          mode,
          offsetX,
          offsetY,
          background: bgColor
        });
        const blob = await canvasToImageBlob(outCanvas, formatKey, 0.92);
        downloadBlob(blob, filename);
        showToast(`Saved ${preset.width}×${preset.height} ${fmtMeta.label}.`, 'success');
        setStatus(`Downloaded "${filename}" (${preset.width} × ${preset.height} px, ${formatFileSize(blob.size)}).`, 'success');
      } catch (err) {
        const msg = (err && err.message) || 'Could not export image.';
        setStatus(msg, 'error');
        showToast(msg, 'error');
      } finally {
        exporting = false;
        syncControls();
      }
    }

    function handleClear() {
      loadToken += 1;
      currentFile = null;
      loadedImg = null;
      origW = 0;
      origH = 0;
      offsetX = 0.5;
      offsetY = 0.5;
      dragState = null;
      fileInfo.hidden = true;
      dropzone.clearError();
      sendTo.reset();
      drawPreview();
      syncControls();
      setStatus('Cleared. Choose another image to resize for Reels, posts, stories, or thumbnails.');
    }

    presetGrid.addEventListener('click', handlePresetClick);
    modeRow.addEventListener('click', handleModeClick);
    colorInput.addEventListener('input', handleColorInput);
    formatSelect.addEventListener('change', handleFormatChange);
    resetPosBtn.addEventListener('click', handleResetPosition);
    downloadBtn.addEventListener('click', handleDownload);
    clearBtn.addEventListener('click', handleClear);
    previewCanvas.addEventListener('pointerdown', handlePointerDown);
    previewCanvas.addEventListener('pointermove', handlePointerMove);
    previewCanvas.addEventListener('pointerup', endDrag);
    previewCanvas.addEventListener('pointercancel', endDrag);
    previewCanvas.addEventListener('lostpointercapture', endDrag);
    previewCanvas.addEventListener('keydown', handlePreviewKeydown);

    root.append(dropzone.element, fileInfo, workspace, status);
    container.replaceChildren(root);
    syncControls();
    drawPreview();

    return () => {
      loadToken += 1;
      dragState = null;
      loadedImg = null;
      currentFile = null;
      presetGrid.removeEventListener('click', handlePresetClick);
      modeRow.removeEventListener('click', handleModeClick);
      colorInput.removeEventListener('input', handleColorInput);
      formatSelect.removeEventListener('change', handleFormatChange);
      resetPosBtn.removeEventListener('click', handleResetPosition);
      downloadBtn.removeEventListener('click', handleDownload);
      clearBtn.removeEventListener('click', handleClear);
      previewCanvas.removeEventListener('pointerdown', handlePointerDown);
      previewCanvas.removeEventListener('pointermove', handlePointerMove);
      previewCanvas.removeEventListener('pointerup', endDrag);
      previewCanvas.removeEventListener('pointercancel', endDrag);
      previewCanvas.removeEventListener('lostpointercapture', endDrag);
      previewCanvas.removeEventListener('keydown', handlePreviewKeydown);
      dropzone.destroy();
      sendTo.destroy();
    };
  }
};
