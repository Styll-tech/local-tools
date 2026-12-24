import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { formatFileSize } from '../../../components/fileList.js';
import { createSendToControl } from '../../../components/sendTo.js';
import { showToast } from '../../../components/toast.js';
import {
  IMAGE_ACCEPT,
  IMAGE_FORMATS,
  canvasToImageBlob,
  detectImageFormat,
  loadImageFromFile,
  renderTransformedCanvas
} from '../../../core/image.js';
import { stripExtension } from '../../../core/utils.js';

const ASPECT_RATIOS = {
  free: null,
  '1:1': 1,
  '4:3': 4 / 3,
  '16:9': 16 / 9,
  '3:2': 3 / 2
};

export default {
  id: 'crop-image',
  name: 'Crop & Rotate Image',
  category: 'image',
  description: 'Crop, rotate, and flip images with aspect presets locally.',
  keywords: ['image', 'crop', 'rotate', 'flip', 'trim', 'aspect ratio'],
  icon: 'CRP',
  render(container) {
    let currentFile = null;
    let loadedImg = null;
    let transformedCanvas = null;
    let rotateDeg = 0;
    let flipH = false;
    let flipV = false;
    let crop = { x: 0, y: 0, w: 0, h: 0 };
    let dragStart = null;
    let lastResult = null;

    const root = document.createElement('div');
    root.className = 'stack';

    const dropzone = createDropzone({
      accept: IMAGE_ACCEPT,
      multiple: false,
      label: 'Drop an image here or tap to browse',
      hint: 'Drag on the preview or enter exact crop coordinates below',
      buttonText: 'Choose image',
      async onFiles(files) {
        await handleFileSelected(files[0]);
      },
      onError(message) {
        setStatus(message, 'error');
      }
    });

    const transformRow = document.createElement('div');
    transformRow.className = 'row';
    transformRow.hidden = true;

    const rotLeftBtn = document.createElement('button');
    rotLeftBtn.type = 'button';
    rotLeftBtn.className = 'btn btn-secondary';
    rotLeftBtn.textContent = '↺ Rotate -90°';

    const rotRightBtn = document.createElement('button');
    rotRightBtn.type = 'button';
    rotRightBtn.className = 'btn btn-secondary';
    rotRightBtn.textContent = '↻ Rotate +90°';

    const flipHBtn = document.createElement('button');
    flipHBtn.type = 'button';
    flipHBtn.className = 'btn btn-secondary';
    flipHBtn.textContent = '⇄ Flip H';

    const flipVBtn = document.createElement('button');
    flipVBtn.type = 'button';
    flipVBtn.className = 'btn btn-secondary';
    flipVBtn.textContent = '⇅ Flip V';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-ghost';
    resetBtn.textContent = 'Reset';

    transformRow.append(rotLeftBtn, rotRightBtn, flipHBtn, flipVBtn, resetBtn);

    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'crop-canvas-wrap';
    canvasWrap.hidden = true;

    const previewCanvas = document.createElement('canvas');
    previewCanvas.className = 'crop-canvas';
    previewCanvas.setAttribute('aria-label', 'Interactive crop preview');
    canvasWrap.appendChild(previewCanvas);

    const optionsGrid = document.createElement('div');
    optionsGrid.className = 'control-grid';

    const aspectField = document.createElement('div');
    aspectField.className = 'field';
    const aspectLabel = document.createElement('label');
    aspectLabel.className = 'field-label';
    aspectLabel.htmlFor = 'crop-aspect-select';
    aspectLabel.textContent = 'Aspect ratio';
    const aspectSelect = document.createElement('select');
    aspectSelect.id = 'crop-aspect-select';
    aspectSelect.className = 'select';
    aspectSelect.innerHTML = `
      <option value="free" selected>Free</option>
      <option value="1:1">1:1 (Square)</option>
      <option value="4:3">4:3</option>
      <option value="16:9">16:9</option>
      <option value="3:2">3:2</option>
    `;
    aspectField.append(aspectLabel, aspectSelect);

    const formatField = document.createElement('div');
    formatField.className = 'field';
    const formatLabel = document.createElement('label');
    formatLabel.className = 'field-label';
    formatLabel.htmlFor = 'crop-format-select';
    formatLabel.textContent = 'Output format';
    const formatSelect = document.createElement('select');
    formatSelect.id = 'crop-format-select';
    formatSelect.className = 'select';
    formatSelect.innerHTML = `
      <option value="original" selected>Keep original</option>
      <option value="png">PNG</option>
      <option value="jpeg">JPEG</option>
      <option value="webp">WebP</option>
    `;
    formatField.append(formatLabel, formatSelect);

    function makeNumField(id, labelText) {
      const field = document.createElement('div');
      field.className = 'field';
      const label = document.createElement('label');
      label.className = 'field-label';
      label.htmlFor = id;
      label.textContent = labelText;
      const input = document.createElement('input');
      input.id = id;
      input.type = 'number';
      input.className = 'input';
      input.min = '0';
      field.append(label, input);
      return { field, input };
    }

    const xField = makeNumField('crop-x-input', 'X (px)');
    const yField = makeNumField('crop-y-input', 'Y (px)');
    const wField = makeNumField('crop-w-input', 'Width (px)');
    const hField = makeNumField('crop-h-input', 'Height (px)');

    optionsGrid.append(
      aspectField,
      formatField,
      xField.field,
      yField.field,
      wField.field,
      hField.field
    );

    const actions = document.createElement('div');
    actions.className = 'row';

    const cropBtn = document.createElement('button');
    cropBtn.type = 'button';
    cropBtn.className = 'btn btn-primary';
    cropBtn.textContent = 'Crop & Download';

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'btn btn-secondary';
    downloadBtn.textContent = 'Download Again';
    downloadBtn.hidden = true;

    const sendTo = createSendToControl('crop-image');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';
    clearBtn.disabled = true;

    actions.append(cropBtn, downloadBtn, sendTo.element, clearBtn);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Select an image to crop, rotate, or flip.';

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

    function syncInputs() {
      xField.input.value = String(Math.round(crop.x));
      yField.input.value = String(Math.round(crop.y));
      wField.input.value = String(Math.round(crop.w));
      hField.input.value = String(Math.round(crop.h));
    }

    function clampCrop(next) {
      if (!transformedCanvas) return { x: 0, y: 0, w: 0, h: 0 };
      const maxW = transformedCanvas.width;
      const maxH = transformedCanvas.height;
      const x = Math.min(maxW - 1, Math.max(0, Math.round(next.x)));
      const y = Math.min(maxH - 1, Math.max(0, Math.round(next.y)));
      const w = Math.min(maxW - x, Math.max(1, Math.round(next.w)));
      const h = Math.min(maxH - y, Math.max(1, Math.round(next.h)));
      return { x, y, w, h };
    }

    function applyAspectToCrop() {
      if (!transformedCanvas) return;
      const ratio = ASPECT_RATIOS[aspectSelect.value];
      if (!ratio) return;

      const maxW = transformedCanvas.width;
      const maxH = transformedCanvas.height;
      let w = crop.w || maxW;
      let h = Math.round(w / ratio);
      if (h > maxH - crop.y) {
        h = maxH - crop.y;
        w = Math.round(h * ratio);
      }
      if (w > maxW - crop.x) {
        w = maxW - crop.x;
        h = Math.round(w / ratio);
      }
      crop = clampCrop({ x: crop.x, y: crop.y, w: Math.max(1, w), h: Math.max(1, h) });
      syncInputs();
      drawPreview();
    }

    function rebuildTransformed(resetCrop = true) {
      if (!loadedImg) return;
      transformedCanvas = renderTransformedCanvas(loadedImg, {
        rotateDeg,
        flipH,
        flipV
      });
      if (resetCrop) {
        crop = { x: 0, y: 0, w: transformedCanvas.width, h: transformedCanvas.height };
        applyAspectToCrop();
      } else {
        crop = clampCrop(crop);
      }
      syncInputs();
      drawPreview();
    }

    function drawPreview() {
      if (!transformedCanvas) return;
      previewCanvas.width = transformedCanvas.width;
      previewCanvas.height = transformedCanvas.height;
      const ctx = previewCanvas.getContext('2d');
      ctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      ctx.drawImage(transformedCanvas, 0, 0);

      // Dim outside crop area
      ctx.fillStyle = 'rgba(11, 16, 32, 0.55)';
      ctx.fillRect(0, 0, previewCanvas.width, crop.y);
      ctx.fillRect(0, crop.y + crop.h, previewCanvas.width, previewCanvas.height - (crop.y + crop.h));
      ctx.fillRect(0, crop.y, crop.x, crop.h);
      ctx.fillRect(crop.x + crop.w, crop.y, previewCanvas.width - (crop.x + crop.w), crop.h);

      // Crop border
      const strokeW = Math.max(2, Math.round(Math.max(previewCanvas.width, previewCanvas.height) / 220));
      ctx.strokeStyle = '#3B82F6';
      ctx.lineWidth = strokeW;
      ctx.strokeRect(crop.x + strokeW / 2, crop.y + strokeW / 2, Math.max(1, crop.w - strokeW), Math.max(1, crop.h - strokeW));
    }

    async function handleFileSelected(file) {
      if (!file) return;
      lastResult = null;
      downloadBtn.hidden = true;

      try {
        const { img, width, height } = await loadImageFromFile(file);
        currentFile = file;
        loadedImg = img;
        rotateDeg = 0;
        flipH = false;
        flipV = false;
        transformRow.hidden = false;
        canvasWrap.hidden = false;
        clearBtn.disabled = false;
        rebuildTransformed(true);
        setStatus(`Loaded "${file.name}" (${width} × ${height} px). Drag on the image or adjust coordinates.`, 'success');
      } catch (err) {
        currentFile = null;
        loadedImg = null;
        transformedCanvas = null;
        transformRow.hidden = true;
        canvasWrap.hidden = true;
        clearBtn.disabled = true;
        setStatus((err && err.message) || 'Could not load image.', 'error');
      }
    }

    function getCanvasPoint(event) {
      const rect = previewCanvas.getBoundingClientRect();
      const scaleX = previewCanvas.width / Math.max(1, rect.width);
      const scaleY = previewCanvas.height / Math.max(1, rect.height);
      return {
        x: Math.min(previewCanvas.width, Math.max(0, (event.clientX - rect.left) * scaleX)),
        y: Math.min(previewCanvas.height, Math.max(0, (event.clientY - rect.top) * scaleY))
      };
    }

    function handlePointerDown(event) {
      if (!transformedCanvas) return;
      previewCanvas.setPointerCapture(event.pointerId);
      dragStart = getCanvasPoint(event);
    }

    function handlePointerMove(event) {
      if (!dragStart || !transformedCanvas) return;
      const pt = getCanvasPoint(event);
      let x = Math.min(dragStart.x, pt.x);
      let y = Math.min(dragStart.y, pt.y);
      let w = Math.max(1, Math.abs(pt.x - dragStart.x));
      let h = Math.max(1, Math.abs(pt.y - dragStart.y));

      const ratio = ASPECT_RATIOS[aspectSelect.value];
      if (ratio) {
        h = Math.max(1, w / ratio);
        if (pt.y < dragStart.y) {
          y = Math.max(0, dragStart.y - h);
        }
      }

      crop = clampCrop({ x, y, w, h });
      syncInputs();
      drawPreview();
    }

    function handlePointerUp(event) {
      if (!dragStart) return;
      if (previewCanvas.hasPointerCapture(event.pointerId)) {
        previewCanvas.releasePointerCapture(event.pointerId);
      }
      dragStart = null;
    }

    function handleNumericInput() {
      if (!transformedCanvas) return;
      crop = clampCrop({
        x: Number(xField.input.value) || 0,
        y: Number(yField.input.value) || 0,
        w: Number(wField.input.value) || 1,
        h: Number(hField.input.value) || 1
      });
      drawPreview();
    }

    async function handleCropExport() {
      if (!currentFile || !transformedCanvas) {
        setStatus('Please select an image first.', 'error');
        return;
      }

      const safe = clampCrop(crop);
      if (safe.w < 1 || safe.h < 1) {
        setStatus('Crop width and height must be at least 1 pixel.', 'error');
        return;
      }

      const chosen = formatSelect.value;
      const targetFmt = chosen === 'original' ? detectImageFormat(currentFile) : chosen;
      const fmtMeta = IMAGE_FORMATS[targetFmt] || IMAGE_FORMATS.png;

      try {
        const outCanvas = renderTransformedCanvas(transformedCanvas, {
          sx: safe.x,
          sy: safe.y,
          sw: safe.w,
          sh: safe.h,
          width: safe.w,
          height: safe.h,
          background: fmtMeta.alpha ? null : '#ffffff'
        });
        const blob = await canvasToImageBlob(outCanvas, targetFmt, 0.92);
        const filename = `${stripExtension(currentFile.name, 'image')}-cropped.${fmtMeta.ext}`;

        lastResult = { blob, filename };
        downloadBtn.hidden = false;
        downloadBlob(blob, filename);
        showToast(`Exported ${safe.w}×${safe.h} px image.`, 'success');
        setStatus(`Saved "${filename}" (${safe.w} × ${safe.h} px, ${formatFileSize(blob.size)}).`, 'success');
      } catch (err) {
        const msg = (err && err.message) || 'Could not export cropped image.';
        setStatus(msg, 'error');
        showToast(msg, 'error');
      }
    }

    function handleRotLeft() {
      rotateDeg = (rotateDeg + 270) % 360;
      rebuildTransformed(true);
    }

    function handleRotRight() {
      rotateDeg = (rotateDeg + 90) % 360;
      rebuildTransformed(true);
    }

    function handleFlipH() {
      flipH = !flipH;
      rebuildTransformed(true);
    }

    function handleFlipV() {
      flipV = !flipV;
      rebuildTransformed(true);
    }

    function handleReset() {
      if (!loadedImg) return;
      rotateDeg = 0;
      flipH = false;
      flipV = false;
      aspectSelect.value = 'free';
      rebuildTransformed(true);
      setStatus('Reset crop and transforms.');
    }

    function handleDownloadAgain() {
      if (!lastResult) return;
      downloadBlob(lastResult.blob, lastResult.filename);
    }

    function handleClear() {
      currentFile = null;
      loadedImg = null;
      transformedCanvas = null;
      lastResult = null;
      transformRow.hidden = true;
      canvasWrap.hidden = true;
      downloadBtn.hidden = true;
      clearBtn.disabled = true;
      xField.input.value = '';
      yField.input.value = '';
      wField.input.value = '';
      hField.input.value = '';
      dropzone.clearError();
      setStatus('Cleared. Select an image to crop, rotate, or flip.');
    }

    rotLeftBtn.addEventListener('click', handleRotLeft);
    rotRightBtn.addEventListener('click', handleRotRight);
    flipHBtn.addEventListener('click', handleFlipH);
    flipVBtn.addEventListener('click', handleFlipV);
    resetBtn.addEventListener('click', handleReset);
    aspectSelect.addEventListener('change', applyAspectToCrop);
    xField.input.addEventListener('input', handleNumericInput);
    yField.input.addEventListener('input', handleNumericInput);
    wField.input.addEventListener('input', handleNumericInput);
    hField.input.addEventListener('input', handleNumericInput);
    previewCanvas.addEventListener('pointerdown', handlePointerDown);
    previewCanvas.addEventListener('pointermove', handlePointerMove);
    previewCanvas.addEventListener('pointerup', handlePointerUp);
    previewCanvas.addEventListener('pointercancel', handlePointerUp);
    cropBtn.addEventListener('click', handleCropExport);
    downloadBtn.addEventListener('click', handleDownloadAgain);
    clearBtn.addEventListener('click', handleClear);

    root.append(
      dropzone.element,
      transformRow,
      canvasWrap,
      optionsGrid,
      actions,
      status
    );
    container.replaceChildren(root);

    return () => {
      loadedImg = null;
      transformedCanvas = null;
      lastResult = null;
      rotLeftBtn.removeEventListener('click', handleRotLeft);
      rotRightBtn.removeEventListener('click', handleRotRight);
      flipHBtn.removeEventListener('click', handleFlipH);
      flipVBtn.removeEventListener('click', handleFlipV);
      resetBtn.removeEventListener('click', handleReset);
      aspectSelect.removeEventListener('change', applyAspectToCrop);
      xField.input.removeEventListener('input', handleNumericInput);
      yField.input.removeEventListener('input', handleNumericInput);
      wField.input.removeEventListener('input', handleNumericInput);
      hField.input.removeEventListener('input', handleNumericInput);
      previewCanvas.removeEventListener('pointerdown', handlePointerDown);
      previewCanvas.removeEventListener('pointermove', handlePointerMove);
      previewCanvas.removeEventListener('pointerup', handlePointerUp);
      previewCanvas.removeEventListener('pointercancel', handlePointerUp);
      cropBtn.removeEventListener('click', handleCropExport);
      downloadBtn.removeEventListener('click', handleDownloadAgain);
      clearBtn.removeEventListener('click', handleClear);
      dropzone.destroy();
      sendTo.destroy();
    };
  }
};
