import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { formatFileSize } from '../../../components/fileList.js';
import { createSendToControl } from '../../../components/sendTo.js';
import { showToast } from '../../../components/toast.js';
import { IMAGE_ACCEPT, IMAGE_FORMATS, canvasToImageBlob, loadImageFromFile } from '../../../core/image.js';
import { stripExtension } from '../../../core/utils.js';
import { applyDragDelta, getDrawRect } from '../social-resize/canvas.js';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  DEFAULT_BG_COLOR,
  DEFAULT_LAYOUT_ID,
  LAYOUTS,
  MAX_TEXT_LENGTH,
  SIZE_LIMITS,
  applyLayoutToLayers,
  clamp,
  clampLayerPosition,
  createDefaultLayers,
  drawThumbnail,
  getLayoutById,
  getLayerMetrics,
  hitTestLayers,
  nudgeLayer
} from './canvas.js';

const TOOL_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M6.5 10h8M6.5 14.5h11"/></svg>';

const LAYOUT_ICONS = {
  'bold-left': '<rect x="3" y="6" width="19" height="3.5" rx="1"/><rect x="3" y="12" width="14" height="3" rx="1"/>',
  centered: '<rect x="9" y="7" width="22" height="4" rx="1"/><rect x="13" y="14" width="14" height="3" rx="1"/>',
  'lower-third': '<rect x="3" y="15" width="22" height="3.5" rx="1"/><rect x="3" y="20" width="14" height="2" rx="1"/>'
};

function layoutPreviewSvg(id) {
  const bars = LAYOUT_ICONS[id] || LAYOUT_ICONS['bold-left'];
  return `<svg class="thumbnail-maker-layout-icon" width="40" height="26" viewBox="0 0 40 26" aria-hidden="true"><rect x="0.75" y="0.75" width="38.5" height="24.5" rx="2.5" fill="none" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.5"/><g fill="currentColor">${bars}</g></svg>`;
}

export default {
  id: 'thumbnail-maker',
  name: 'Thumbnail Maker',
  category: 'creator',
  description: 'Create 1280×720 thumbnails with a photo or plain colour background, draggable title and subtitle text, outlines, shadows and layouts. Download PNG or JPG.',
  keywords: ['thumbnail', 'youtube', '1280x720', 'banner', 'title', 'text', 'cover', 'clickbait', 'creator'],
  icon: TOOL_ICON,
  render(container) {
    let bgMode = 'colour';
    let bgColor = DEFAULT_BG_COLOR;
    let imgOffsetX = 0.5;
    let imgOffsetY = 0.5;
    let layers = createDefaultLayers(DEFAULT_LAYOUT_ID);
    let layoutId = DEFAULT_LAYOUT_ID;
    let selectedKey = 'title';

    let currentFile = null;
    let loadedImg = null;
    let origW = 0;
    let origH = 0;

    let dragState = null;
    let exporting = false;
    let destroyed = false;
    let loadToken = 0;
    let renderRaf = 0;
    let resizeRaf = 0;
    let lastMetrics = null;

    const exportCanvas = document.createElement('canvas');
    const measureCanvas = document.createElement('canvas');
    const measureCtx = measureCanvas.getContext('2d');

    const root = document.createElement('div');
    root.className = 'stack thumbnail-maker';

    const workspace = document.createElement('div');
    workspace.className = 'thumbnail-maker-workspace';

    // Background group
    const backgroundGroup = document.createElement('div');
    backgroundGroup.className = 'stack thumbnail-maker-background';

    const bgModeField = document.createElement('div');
    bgModeField.className = 'field';
    const bgModeLabel = document.createElement('span');
    bgModeLabel.className = 'field-label';
    bgModeLabel.id = 'thumbnail-maker-bg-mode-label';
    bgModeLabel.textContent = 'Background';
    const bgModeRow = document.createElement('div');
    bgModeRow.className = 'thumbnail-maker-mode-row';
    bgModeRow.setAttribute('role', 'group');
    bgModeRow.setAttribute('aria-labelledby', 'thumbnail-maker-bg-mode-label');

    const modeOptions = [
      { id: 'colour', label: 'Plain colour' },
      { id: 'image', label: 'Photo background' }
    ];
    for (const opt of modeOptions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-secondary thumbnail-maker-mode-btn';
      btn.dataset.bgMode = opt.id;
      btn.textContent = opt.label;
      btn.setAttribute('aria-pressed', String(opt.id === bgMode));
      bgModeRow.appendChild(btn);
    }
    bgModeField.append(bgModeLabel, bgModeRow);

    const bgColorField = document.createElement('div');
    bgColorField.className = 'field';
    const bgColorLabel = document.createElement('label');
    bgColorLabel.className = 'field-label';
    bgColorLabel.htmlFor = 'thumbnail-maker-bg-color';
    bgColorLabel.textContent = 'Background colour';
    const bgColorRow = document.createElement('div');
    bgColorRow.className = 'thumbnail-maker-color-row';
    const bgColorInput = document.createElement('input');
    bgColorInput.type = 'color';
    bgColorInput.id = 'thumbnail-maker-bg-color';
    bgColorInput.className = 'color-input thumbnail-maker-color-input';
    bgColorInput.value = bgColor;
    const bgColorValue = document.createElement('span');
    bgColorValue.className = 'muted thumbnail-maker-color-value';
    bgColorValue.textContent = bgColor.toUpperCase();
    bgColorRow.append(bgColorInput, bgColorValue);
    bgColorField.append(bgColorLabel, bgColorRow);

    const dropzoneWrap = document.createElement('div');
    dropzoneWrap.className = 'thumbnail-maker-dropzone';
    const dropzone = createDropzone({
      accept: IMAGE_ACCEPT,
      multiple: false,
      label: 'Drop a background photo or tap to browse',
      hint: 'Optional — or use a plain colour background. 100% on your device.',
      buttonText: 'Choose background photo',
      onFiles(files) {
        handleFileSelected(files[0]);
      },
      onError(message) {
        setStatus(message, 'error');
      }
    });
    dropzoneWrap.appendChild(dropzone.element);

    const fileInfo = document.createElement('div');
    fileInfo.className = 'alert thumbnail-maker-file-info';
    fileInfo.hidden = true;
    const removePhotoBtn = document.createElement('button');
    removePhotoBtn.type = 'button';
    removePhotoBtn.className = 'btn btn-ghost thumbnail-maker-remove-photo';
    removePhotoBtn.textContent = 'Remove photo';
    removePhotoBtn.hidden = true;

    backgroundGroup.append(bgModeField, bgColorField, dropzoneWrap, fileInfo, removePhotoBtn);

    // Layouts group (3 ready-made layouts)
    const layoutGroup = document.createElement('div');
    layoutGroup.className = 'stack thumbnail-maker-layouts';
    const layoutField = document.createElement('div');
    layoutField.className = 'field';
    const layoutLabel = document.createElement('span');
    layoutLabel.className = 'field-label';
    layoutLabel.id = 'thumbnail-maker-layout-label';
    layoutLabel.textContent = 'Ready-made layouts';
    const layoutGrid = document.createElement('div');
    layoutGrid.className = 'thumbnail-maker-layout-grid';
    layoutGrid.setAttribute('role', 'group');
    layoutGrid.setAttribute('aria-labelledby', 'thumbnail-maker-layout-label');

    for (const layout of LAYOUTS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn thumbnail-maker-layout-btn';
      btn.dataset.layout = layout.id;
      btn.title = layout.hint;
      btn.setAttribute('aria-pressed', String(layout.id === layoutId));

      btn.innerHTML = layoutPreviewSvg(layout.id);

      const nameSpan = document.createElement('span');
      nameSpan.className = 'thumbnail-maker-layout-name';
      nameSpan.textContent = layout.name;
      btn.appendChild(nameSpan);
      layoutGrid.appendChild(btn);
    }

    const layoutHint = document.createElement('p');
    layoutHint.className = 'muted thumbnail-maker-hint';
    layoutHint.textContent = 'Applies text position and styling — keeps your wording and background.';
    layoutField.append(layoutLabel, layoutGrid, layoutHint);
    layoutGroup.appendChild(layoutField);

    // Text group
    const textGroup = document.createElement('div');
    textGroup.className = 'stack thumbnail-maker-text';

    const layerField = document.createElement('div');
    layerField.className = 'field';
    const layerLabel = document.createElement('span');
    layerLabel.className = 'field-label';
    layerLabel.id = 'thumbnail-maker-layer-label';
    layerLabel.textContent = 'Editing layer';
    const layerTabs = document.createElement('div');
    layerTabs.className = 'thumbnail-maker-layer-tabs';
    layerTabs.setAttribute('role', 'group');
    layerTabs.setAttribute('aria-labelledby', 'thumbnail-maker-layer-label');

    for (const item of [{ id: 'title', label: 'Title' }, { id: 'subtitle', label: 'Subtitle' }]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-secondary thumbnail-maker-layer-tab';
      btn.dataset.layerTab = item.id;
      btn.textContent = item.label;
      btn.setAttribute('aria-pressed', String(item.id === selectedKey));
      layerTabs.appendChild(btn);
    }
    layerField.append(layerLabel, layerTabs);

    const textField = document.createElement('div');
    textField.className = 'field';
    const textLabel = document.createElement('label');
    textLabel.className = 'field-label';
    textLabel.htmlFor = 'thumbnail-maker-text-input';
    textLabel.textContent = 'Title text';
    const textInput = document.createElement('textarea');
    textInput.id = 'thumbnail-maker-text-input';
    textInput.className = 'textarea thumbnail-maker-textarea';
    textInput.rows = 2;
    textInput.maxLength = MAX_TEXT_LENGTH.title;
    textInput.value = layers.title.text;
    const textHint = document.createElement('p');
    textHint.className = 'muted thumbnail-maker-hint';
    textHint.textContent = 'Drag text on the canvas to move it (or focus the canvas and use arrow keys). Enter adds a line; clear text to hide it.';
    textField.append(textLabel, textInput, textHint);

    function makeSliderField(id, labelText) {
      const field = document.createElement('div');
      field.className = 'field';
      const head = document.createElement('div');
      head.className = 'row thumbnail-maker-slider-head';
      const label = document.createElement('label');
      label.className = 'field-label';
      label.htmlFor = id;
      label.textContent = labelText;
      const valueEl = document.createElement('span');
      valueEl.className = 'muted thumbnail-maker-slider-value';
      head.append(label, valueEl);
      const input = document.createElement('input');
      input.type = 'range';
      input.id = id;
      input.className = 'range-input';
      input.min = '0';
      input.max = '100';
      input.step = '1';
      field.append(head, input);
      return { field, input, valueEl };
    }

    const sizeSlider = makeSliderField('thumbnail-maker-size', 'Text size');

    const colorField = document.createElement('div');
    colorField.className = 'field';
    const colorLabel = document.createElement('label');
    colorLabel.className = 'field-label';
    colorLabel.htmlFor = 'thumbnail-maker-text-color';
    colorLabel.textContent = 'Text colour';
    const colorRow = document.createElement('div');
    colorRow.className = 'thumbnail-maker-color-row';
    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.id = 'thumbnail-maker-text-color';
    colorInput.className = 'color-input thumbnail-maker-color-input';
    colorInput.value = layers.title.color;
    const colorValue = document.createElement('span');
    colorValue.className = 'muted thumbnail-maker-color-value';
    colorRow.append(colorInput, colorValue);
    colorField.append(colorLabel, colorRow);

    const outlineSlider = makeSliderField('thumbnail-maker-outline', 'Outline thickness (0 = none)');
    outlineSlider.input.max = '20';

    const outlineColorField = document.createElement('div');
    outlineColorField.className = 'field';
    const outlineColorLabel = document.createElement('label');
    outlineColorLabel.className = 'field-label';
    outlineColorLabel.htmlFor = 'thumbnail-maker-outline-color';
    outlineColorLabel.textContent = 'Outline colour';
    const outlineColorRow = document.createElement('div');
    outlineColorRow.className = 'thumbnail-maker-color-row';
    const outlineColorInput = document.createElement('input');
    outlineColorInput.type = 'color';
    outlineColorInput.id = 'thumbnail-maker-outline-color';
    outlineColorInput.className = 'color-input thumbnail-maker-color-input';
    outlineColorInput.value = layers.title.outlineColor;
    const outlineColorValue = document.createElement('span');
    outlineColorValue.className = 'muted thumbnail-maker-color-value';
    outlineColorRow.append(outlineColorInput, outlineColorValue);
    outlineColorField.append(outlineColorLabel, outlineColorRow);

    const shadowSlider = makeSliderField('thumbnail-maker-shadow', 'Shadow strength (0 = off)');
    shadowSlider.input.max = '40';

    const alignField = document.createElement('div');
    alignField.className = 'field';
    const alignLabel = document.createElement('span');
    alignLabel.className = 'field-label';
    alignLabel.id = 'thumbnail-maker-align-label';
    alignLabel.textContent = 'Alignment';
    const alignRow = document.createElement('div');
    alignRow.className = 'thumbnail-maker-align-row';
    alignRow.setAttribute('role', 'group');
    alignRow.setAttribute('aria-labelledby', 'thumbnail-maker-align-label');
    for (const item of [
      { id: 'left', label: 'Left' },
      { id: 'center', label: 'Center' },
      { id: 'right', label: 'Right' }
    ]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-secondary thumbnail-maker-align-btn';
      btn.dataset.align = item.id;
      btn.textContent = item.label;
      btn.setAttribute('aria-pressed', String(item.id === 'left'));
      alignRow.appendChild(btn);
    }
    alignField.append(alignLabel, alignRow);

    textGroup.append(layerField, textField, sizeSlider.field, colorField, outlineSlider.field, outlineColorField, shadowSlider.field, alignField);

    // Preview group
    const previewPanel = document.createElement('div');
    previewPanel.className = 'stack thumbnail-maker-preview-panel';

    const previewStage = document.createElement('div');
    previewStage.className = 'crop-canvas-wrap thumbnail-maker-stage';
    const previewCanvas = document.createElement('canvas');
    previewCanvas.className = 'thumbnail-maker-canvas';
    previewCanvas.width = CANVAS_WIDTH;
    previewCanvas.height = CANVAS_HEIGHT;
    previewCanvas.tabIndex = 0;
    previewCanvas.setAttribute('aria-label', 'Thumbnail preview at 1280 by 720. Drag the title or subtitle to move it, or focus and use arrow keys.');
    previewStage.appendChild(previewCanvas);

    const previewMeta = document.createElement('div');
    previewMeta.className = 'row thumbnail-maker-preview-meta';
    const sizeBadge = document.createElement('span');
    sizeBadge.className = 'badge';
    sizeBadge.textContent = `${CANVAS_WIDTH} × ${CANVAS_HEIGHT} px`;
    const centerBtn = document.createElement('button');
    centerBtn.type = 'button';
    centerBtn.className = 'btn btn-ghost thumbnail-maker-center-btn';
    centerBtn.textContent = 'Center on canvas';
    previewMeta.append(sizeBadge, centerBtn);
    previewPanel.append(previewStage, previewMeta);

    // Export group
    const exportGroup = document.createElement('div');
    exportGroup.className = 'stack thumbnail-maker-export';

    const formatField = document.createElement('div');
    formatField.className = 'field';
    const formatLabel = document.createElement('label');
    formatLabel.className = 'field-label';
    formatLabel.htmlFor = 'thumbnail-maker-format';
    formatLabel.textContent = 'Download format';
    const formatSelect = document.createElement('select');
    formatSelect.id = 'thumbnail-maker-format';
    formatSelect.className = 'select';
    formatSelect.innerHTML = `
      <option value="png" selected>PNG (lossless, crisp text)</option>
      <option value="jpeg">JPG (smaller file)</option>
    `;
    formatField.append(formatLabel, formatSelect);

    const actionsRow = document.createElement('div');
    actionsRow.className = 'row thumbnail-maker-actions';

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'btn btn-primary';
    downloadBtn.textContent = 'Download PNG';

    const sendTo = createSendToControl('thumbnail-maker');

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-ghost thumbnail-maker-reset-btn';
    resetBtn.textContent = 'Reset text';

    actionsRow.append(downloadBtn, sendTo.element, resetBtn);

    const exportHint = document.createElement('p');
    exportHint.className = 'muted thumbnail-maker-hint';
    exportHint.textContent = 'Exports exactly 1280 × 720 px. Selection outlines and labels are never included in downloads.';
    exportGroup.append(formatField, actionsRow, exportHint);

    workspace.append(previewPanel, textGroup, backgroundGroup, layoutGroup, exportGroup);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Pick a background colour or upload a photo, then drag the title and subtitle into place. Everything stays on your device.';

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

    function getRenderState() {
      return { bgMode, bgColor, imgOffsetX, imgOffsetY, layers };
    }

    function renderPreviewNow() {
      if (destroyed) return;
      try {
        const cssWidth = previewCanvas.getBoundingClientRect().width;
        lastMetrics = drawThumbnail(previewCanvas, getRenderState(), {
          source: loadedImg,
          forExport: false,
          selectedKey,
          cssWidth
        });
        for (const key of ['title', 'subtitle']) {
          const m = lastMetrics[key];
          if (m && layers[key]) {
            layers[key].x = m.nx;
            layers[key].y = m.ny;
          }
        }
      } catch (err) {
        setStatus((err && err.message) || 'Could not draw preview.', 'error');
      }
    }

    function scheduleRender() {
      if (renderRaf || destroyed) return;
      renderRaf = requestAnimationFrame(() => {
        renderRaf = 0;
        if (!destroyed) renderPreviewNow();
      });
    }

    function syncControls() {
      for (const btn of bgModeRow.querySelectorAll('[data-bg-mode]')) {
        const active = btn.dataset.bgMode === bgMode;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      }
      bgColorField.hidden = bgMode !== 'colour';
      bgColorValue.textContent = bgColor.toUpperCase();
      if (bgColorInput.value !== bgColor) bgColorInput.value = bgColor;

      fileInfo.hidden = !loadedImg;
      removePhotoBtn.hidden = !loadedImg;
      dropzoneWrap.hidden = false;

      for (const btn of layoutGrid.querySelectorAll('[data-layout]')) {
        const active = btn.dataset.layout === layoutId;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
        btn.disabled = exporting;
      }

      for (const btn of layerTabs.querySelectorAll('[data-layer-tab]')) {
        const active = btn.dataset.layerTab === selectedKey;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      }

      const layer = layers[selectedKey] || layers.title;
      const key = layers[selectedKey] ? selectedKey : 'title';
      const limits = SIZE_LIMITS[key];

      textLabel.textContent = key === 'title' ? 'Title text' : 'Subtitle text';
      textInput.maxLength = MAX_TEXT_LENGTH[key];
      if (textInput.value !== layer.text) textInput.value = layer.text;

      sizeSlider.input.min = String(limits.min);
      sizeSlider.input.max = String(limits.max);
      sizeSlider.input.value = String(Math.round(layer.size));
      sizeSlider.valueEl.textContent = `${Math.round(layer.size)} px`;

      if (colorInput.value !== layer.color) colorInput.value = layer.color;
      colorValue.textContent = String(layer.color || '').toUpperCase();

      outlineSlider.input.value = String(Math.round(layer.outlineWidth || 0));
      outlineSlider.valueEl.textContent = layer.outlineWidth > 0 ? `${Math.round(layer.outlineWidth)} px` : 'Off';

      outlineColorInput.disabled = !(layer.outlineWidth > 0);
      if (outlineColorInput.value !== layer.outlineColor) outlineColorInput.value = layer.outlineColor;
      outlineColorValue.textContent = String(layer.outlineColor || '').toUpperCase();

      shadowSlider.input.value = String(Math.round(layer.shadow || 0));
      shadowSlider.valueEl.textContent = layer.shadow > 0 ? `${Math.round(layer.shadow)} px` : 'Off';

      for (const btn of alignRow.querySelectorAll('[data-align]')) {
        const active = btn.dataset.align === layer.align;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      }

      const canDownload = (bgMode === 'colour' || Boolean(loadedImg)) && !exporting;
      downloadBtn.disabled = !canDownload;
      downloadBtn.textContent = formatSelect.value === 'png' ? 'Download PNG' : 'Download JPG';
      formatSelect.disabled = exporting;
      resetBtn.disabled = exporting;
      centerBtn.disabled = exporting;
      removePhotoBtn.disabled = exporting;
      previewCanvas.classList.toggle('is-dragging', Boolean(dragState));
    }

    function selectLayer(key) {
      if (key !== 'title' && key !== 'subtitle') return;
      selectedKey = key;
      syncControls();
      renderPreviewNow();
    }

    function updateLayer(patch) {
      const layer = layers[selectedKey];
      if (!layer) return;
      Object.assign(layer, patch);
      layoutId = null;
      if (measureCtx) clampLayerPosition(measureCtx, layer, selectedKey);
      syncControls();
      scheduleRender();
    }

    async function handleFileSelected(file) {
      if (!file || destroyed) return;
      const token = ++loadToken;
      setStatus(`Loading "${file.name}"...`);

      try {
        const { img, width, height } = await loadImageFromFile(file);
        if (token !== loadToken || destroyed) return;

        currentFile = file;
        loadedImg = img;
        origW = width;
        origH = height;
        imgOffsetX = 0.5;
        imgOffsetY = 0.5;
        bgMode = 'image';

        fileInfo.textContent = `${file.name} — ${width} × ${height} px (${formatFileSize(file.size)})`;
        dropzone.clearError();
        sendTo.reset();
        renderPreviewNow();
        syncControls();
        setStatus(`Loaded "${file.name}". Drag the title or subtitle to move them, or drag the photo background to reframe it.`, 'success');
      } catch (err) {
        if (token !== loadToken || destroyed) return;

        currentFile = null;
        loadedImg = null;
        origW = 0;
        origH = 0;
        if (bgMode === 'image') bgMode = 'colour';
        renderPreviewNow();
        syncControls();
        setStatus((err && err.message) || 'Could not load this image. Try a JPG, PNG, or WebP file.', 'error');
      }
    }

    function handleRemovePhoto() {
      if (exporting) return;
      loadToken += 1;
      currentFile = null;
      loadedImg = null;
      origW = 0;
      origH = 0;
      imgOffsetX = 0.5;
      imgOffsetY = 0.5;
      bgMode = 'colour';
      fileInfo.textContent = '';
      dropzone.clearError();
      sendTo.reset();
      renderPreviewNow();
      syncControls();
      setStatus('Photo removed. Using plain colour background now.', 'info');
    }

    function handleBgModeClick(event) {
      const btn = event.target.closest('button[data-bg-mode]');
      if (!btn || exporting) return;
      const next = btn.dataset.bgMode === 'image' ? 'image' : 'colour';
      bgMode = next;
      renderPreviewNow();
      syncControls();
      if (next === 'image' && !loadedImg) {
        setStatus('Choose or drop a background photo below, or switch back to Plain colour to download without one.');
      } else {
        setStatus(next === 'colour' ? 'Using plain colour background.' : 'Photo background active.');
      }
    }

    function handleBgColorInput() {
      bgColor = bgColorInput.value || DEFAULT_BG_COLOR;
      renderPreviewNow();
      syncControls();
    }

    function handleLayoutClick(event) {
      const btn = event.target.closest('button[data-layout]');
      if (!btn || exporting) return;
      const nextId = btn.dataset.layout;
      const layout = getLayoutById(nextId);
      if (!layout) return;

      layoutId = layout.id;
      layers = applyLayoutToLayers(layout.id, layers);
      if (measureCtx) {
        clampLayerPosition(measureCtx, layers.title, 'title');
        clampLayerPosition(measureCtx, layers.subtitle, 'subtitle');
      }
      renderPreviewNow();
      syncControls();
      setStatus(`${layout.name} layout applied — wording and background unchanged.`);
    }

    function handleLayerTabClick(event) {
      const btn = event.target.closest('button[data-layer-tab]');
      if (!btn) return;
      selectLayer(btn.dataset.layerTab);
    }

    function handleTextInput() {
      const layer = layers[selectedKey];
      if (!layer) return;
      layer.text = textInput.value.slice(0, MAX_TEXT_LENGTH[selectedKey]);
      if (measureCtx) clampLayerPosition(measureCtx, layer, selectedKey);
      scheduleRender();
    }

    function handleSizeInput() {
      const key = selectedKey;
      const limits = SIZE_LIMITS[key];
      updateLayer({ size: clamp(Number(sizeSlider.input.value), limits.min, limits.max) });
    }

    function handleColorInputChange() {
      updateLayer({ color: colorInput.value || '#ffffff' });
    }

    function handleOutlineInput() {
      updateLayer({ outlineWidth: clamp(Number(outlineSlider.input.value), 0, 20) });
    }

    function handleOutlineColorInput() {
      updateLayer({ outlineColor: outlineColorInput.value || '#000000' });
    }

    function handleShadowInput() {
      updateLayer({ shadow: clamp(Number(shadowSlider.input.value), 0, 40) });
    }

    function handleAlignClick(event) {
      const btn = event.target.closest('button[data-align]');
      if (!btn || exporting) return;
      const align = btn.dataset.align;
      if (align !== 'left' && align !== 'center' && align !== 'right') return;

      const x = align === 'left' ? 0.06 : align === 'right' ? 0.94 : 0.5;
      updateLayer({ align, x });
    }

    function handleFormatChange() {
      syncControls();
    }

    function handleCenterSelected() {
      if (exporting) return;
      const layer = layers[selectedKey];
      if (!layer || !measureCtx) return;
      const m = getLayerMetrics(measureCtx, layer, selectedKey);
      let targetX = CANVAS_WIDTH / 2;
      if (layer.align === 'left') targetX = CANVAS_WIDTH / 2 - m.textW / 2;
      else if (layer.align === 'right') targetX = CANVAS_WIDTH / 2 + m.textW / 2;
      layer.x = targetX / CANVAS_WIDTH;
      clampLayerPosition(measureCtx, layer, selectedKey);
      layoutId = null;
      renderPreviewNow();
      syncControls();
    }

    function handleResetText() {
      if (exporting) return;
      layers = createDefaultLayers(DEFAULT_LAYOUT_ID);
      layoutId = DEFAULT_LAYOUT_ID;
      selectedKey = 'title';
      renderPreviewNow();
      syncControls();
      setStatus('Text, positions, and layout styles reset to Bold Left. Background unchanged.');
    }

    function getCanvasPoint(event) {
      const rect = previewCanvas.getBoundingClientRect();
      return {
        px: ((event.clientX - rect.left) * CANVAS_WIDTH) / Math.max(1, rect.width),
        py: ((event.clientY - rect.top) * CANVAS_HEIGHT) / Math.max(1, rect.height),
        unit: CANVAS_WIDTH / Math.max(1, rect.width)
      };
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
      syncControls();
    }

    function handlePointerDown(event) {
      if (exporting || destroyed) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      try {
        previewCanvas.focus({ preventScroll: true });
      } catch {
        previewCanvas.focus();
      }

      const { px, py, unit } = getCanvasPoint(event);
      const padPx = Math.max(8, 12 * unit);
      const hitKey = hitTestLayers(lastMetrics, layers, px, py, padPx);

      if (hitKey) {
        selectedKey = hitKey;
        const m = lastMetrics[hitKey];
        dragState = {
          pointerId: event.pointerId,
          kind: 'layer',
          key: hitKey,
          grabDX: px - m.xPx,
          grabDY: py - m.yPx
        };
      } else if (bgMode === 'image' && loadedImg) {
        dragState = {
          pointerId: event.pointerId,
          kind: 'bg',
          lastX: event.clientX,
          lastY: event.clientY
        };
      } else {
        return;
      }

      if (previewCanvas.setPointerCapture) {
        try {
          previewCanvas.setPointerCapture(event.pointerId);
        } catch {
          // Fallback to normal pointer events on the canvas.
        }
      }
      syncControls();
      renderPreviewNow();
    }

    function handlePointerMove(event) {
      if (!dragState || dragState.pointerId !== event.pointerId || destroyed) return;
      event.preventDefault();

      if (dragState.kind === 'layer') {
        const layer = layers[dragState.key];
        if (!layer) return;
        const { px, py } = getCanvasPoint(event);
        layer.x = (px - dragState.grabDX) / CANVAS_WIDTH;
        layer.y = (py - dragState.grabDY) / CANVAS_HEIGHT;
        if (measureCtx) clampLayerPosition(measureCtx, layer, dragState.key);
        layoutId = null;
        scheduleRender();
        syncControls();
        return;
      }

      if (dragState.kind === 'bg' && loadedImg) {
        const rect = previewCanvas.getBoundingClientRect();
        const dx = (event.clientX - dragState.lastX) * (CANVAS_WIDTH / Math.max(1, rect.width));
        const dy = (event.clientY - dragState.lastY) * (CANVAS_HEIGHT / Math.max(1, rect.height));
        dragState.lastX = event.clientX;
        dragState.lastY = event.clientY;

        const drawRect = getDrawRect(origW, origH, CANVAS_WIDTH, CANVAS_HEIGHT, 'fill', imgOffsetX, imgOffsetY);
        imgOffsetX = applyDragDelta(imgOffsetX, dx, drawRect.overflowX);
        imgOffsetY = applyDragDelta(imgOffsetY, dy, drawRect.overflowY);
        scheduleRender();
      }
    }

    function handlePreviewKeydown(event) {
      if (exporting || destroyed) return;
      const step = event.shiftKey ? 20 : 4;
      let dx = 0;
      let dy = 0;
      if (event.key === 'ArrowLeft') dx = -step;
      else if (event.key === 'ArrowRight') dx = step;
      else if (event.key === 'ArrowUp') dy = -step;
      else if (event.key === 'ArrowDown') dy = step;
      else return;

      event.preventDefault();
      if (!measureCtx) return;
      nudgeLayer(measureCtx, layers[selectedKey], selectedKey, dx, dy);
      layoutId = null;
      renderPreviewNow();
      syncControls();
    }

    async function handleDownload() {
      if (exporting || destroyed) return;
      if (bgMode === 'image' && !loadedImg) {
        setStatus('Choose a background photo first, or switch to Plain colour to download without a photo.', 'error');
        return;
      }

      const formatKey = formatSelect.value === 'jpeg' ? 'jpeg' : 'png';
      const fmt = IMAGE_FORMATS[formatKey];
      const baseName = bgMode === 'image' && currentFile
        ? stripExtension(currentFile.name, 'thumbnail')
        : 'thumbnail';
      const filename = `${baseName}-1280x720.${fmt.ext}`;

      exporting = true;
      syncControls();
      setStatus(`Exporting ${CANVAS_WIDTH} × ${CANVAS_HEIGHT} ${fmt.label} thumbnail...`);

      try {
        drawThumbnail(exportCanvas, getRenderState(), {
          source: loadedImg,
          forExport: true
        });
        const blob = await canvasToImageBlob(exportCanvas, formatKey, 0.92);
        if (destroyed) return;

        downloadBlob(blob, filename);
        showToast(`Saved ${CANVAS_WIDTH}×${CANVAS_HEIGHT} ${fmt.label}.`, 'success');
        setStatus(`Downloaded "${filename}" (${CANVAS_WIDTH} × ${CANVAS_HEIGHT} px, ${formatFileSize(blob.size)}).`, 'success');
      } catch (err) {
        if (destroyed) return;
        const msg = (err && err.message) || 'Could not export thumbnail.';
        setStatus(msg, 'error');
        showToast(msg, 'error');
      } finally {
        if (!destroyed) {
          exporting = false;
          syncControls();
        }
      }
    }

    function handleWindowResize() {
      if (destroyed || resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        if (!destroyed) renderPreviewNow();
      });
    }

    bgModeRow.addEventListener('click', handleBgModeClick);
    bgColorInput.addEventListener('input', handleBgColorInput);
    removePhotoBtn.addEventListener('click', handleRemovePhoto);
    layoutGrid.addEventListener('click', handleLayoutClick);
    layerTabs.addEventListener('click', handleLayerTabClick);
    textInput.addEventListener('input', handleTextInput);
    sizeSlider.input.addEventListener('input', handleSizeInput);
    colorInput.addEventListener('input', handleColorInputChange);
    outlineSlider.input.addEventListener('input', handleOutlineInput);
    outlineColorInput.addEventListener('input', handleOutlineColorInput);
    shadowSlider.input.addEventListener('input', handleShadowInput);
    alignRow.addEventListener('click', handleAlignClick);
    formatSelect.addEventListener('change', handleFormatChange);
    centerBtn.addEventListener('click', handleCenterSelected);
    resetBtn.addEventListener('click', handleResetText);
    downloadBtn.addEventListener('click', handleDownload);
    previewCanvas.addEventListener('pointerdown', handlePointerDown);
    previewCanvas.addEventListener('pointermove', handlePointerMove);
    previewCanvas.addEventListener('pointerup', endDrag);
    previewCanvas.addEventListener('pointercancel', endDrag);
    previewCanvas.addEventListener('lostpointercapture', endDrag);
    previewCanvas.addEventListener('keydown', handlePreviewKeydown);
    window.addEventListener('resize', handleWindowResize);

    root.append(workspace, status);
    container.replaceChildren(root);
    renderPreviewNow();
    syncControls();

    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!destroyed) scheduleRender();
      }).catch(() => {});
    }

    return () => {
      destroyed = true;
      loadToken += 1;
      dragState = null;
      loadedImg = null;
      currentFile = null;
      lastMetrics = null;
      if (renderRaf) cancelAnimationFrame(renderRaf);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      renderRaf = 0;
      resizeRaf = 0;
      exportCanvas.width = 0;
      exportCanvas.height = 0;
      measureCanvas.width = 0;
      measureCanvas.height = 0;

      bgModeRow.removeEventListener('click', handleBgModeClick);
      bgColorInput.removeEventListener('input', handleBgColorInput);
      removePhotoBtn.removeEventListener('click', handleRemovePhoto);
      layoutGrid.removeEventListener('click', handleLayoutClick);
      layerTabs.removeEventListener('click', handleLayerTabClick);
      textInput.removeEventListener('input', handleTextInput);
      sizeSlider.input.removeEventListener('input', handleSizeInput);
      colorInput.removeEventListener('input', handleColorInputChange);
      outlineSlider.input.removeEventListener('input', handleOutlineInput);
      outlineColorInput.removeEventListener('input', handleOutlineColorInput);
      shadowSlider.input.removeEventListener('input', handleShadowInput);
      alignRow.removeEventListener('click', handleAlignClick);
      formatSelect.removeEventListener('change', handleFormatChange);
      centerBtn.removeEventListener('click', handleCenterSelected);
      resetBtn.removeEventListener('click', handleResetText);
      downloadBtn.removeEventListener('click', handleDownload);
      previewCanvas.removeEventListener('pointerdown', handlePointerDown);
      previewCanvas.removeEventListener('pointermove', handlePointerMove);
      previewCanvas.removeEventListener('pointerup', endDrag);
      previewCanvas.removeEventListener('pointercancel', endDrag);
      previewCanvas.removeEventListener('lostpointercapture', endDrag);
      previewCanvas.removeEventListener('keydown', handlePreviewKeydown);
      window.removeEventListener('resize', handleWindowResize);

      dropzone.destroy();
      sendTo.destroy();
    };
  }
};
