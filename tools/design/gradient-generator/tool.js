import { copyToClipboard } from '../../../components/copy.js';
import { downloadBlob } from '../../../components/download.js';
import { showToast } from '../../../components/toast.js';
import { clamp, rgbToHex } from '../../../core/color.js';

const PRESETS = [
  {
    name: 'Brand Orbit',
    type: 'linear',
    angle: 135,
    stops: [
      { color: '#3b82f6', pos: 0 },
      { color: '#8b5cf6', pos: 100 }
    ]
  },
  {
    name: 'Sunset',
    type: 'linear',
    angle: 120,
    stops: [
      { color: '#f97316', pos: 0 },
      { color: '#ec4899', pos: 55 },
      { color: '#8b5cf6', pos: 100 }
    ]
  },
  {
    name: 'Ocean',
    type: 'linear',
    angle: 160,
    stops: [
      { color: '#06b6d4', pos: 0 },
      { color: '#2563eb', pos: 100 }
    ]
  },
  {
    name: 'Emerald',
    type: 'radial',
    angle: 90,
    stops: [
      { color: '#34d399', pos: 0 },
      { color: '#059669', pos: 100 }
    ]
  }
];

export default {
  id: 'gradient-generator',
  name: 'Gradient Generator',
  category: 'design',
  description: 'Build linear and radial CSS gradients with live preview and presets.',
  keywords: ['gradient', 'css', 'linear', 'radial', 'colors', 'background'],
  icon: 'GRD',
  render(container) {
    let type = 'linear';
    let angle = 135;
    let stops = [
      { color: '#3b82f6', pos: 0 },
      { color: '#8b5cf6', pos: 100 }
    ];

    const root = document.createElement('div');
    root.className = 'stack';

    const previewStage = document.createElement('div');
    previewStage.className = 'gradient-preview-box';

    const presetsRow = document.createElement('div');
    presetsRow.className = 'row';
    for (const preset of PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-ghost';
      btn.dataset.preset = preset.name;
      btn.textContent = preset.name;
      presetsRow.appendChild(btn);
    }

    const controlsGrid = document.createElement('div');
    controlsGrid.className = 'control-grid';

    const typeField = document.createElement('div');
    typeField.className = 'field';
    const typeLabel = document.createElement('label');
    typeLabel.className = 'field-label';
    typeLabel.htmlFor = 'grad-type-select';
    typeLabel.textContent = 'Type';
    const typeSelect = document.createElement('select');
    typeSelect.id = 'grad-type-select';
    typeSelect.className = 'select';
    typeSelect.innerHTML = `
      <option value="linear" selected>Linear</option>
      <option value="radial">Radial</option>
    `;
    typeField.append(typeLabel, typeSelect);

    const angleField = document.createElement('div');
    angleField.className = 'field';
    const angleHeader = document.createElement('div');
    angleHeader.className = 'progress-header';
    const angleLabel = document.createElement('label');
    angleLabel.className = 'field-label';
    angleLabel.htmlFor = 'grad-angle-range';
    angleLabel.textContent = 'Angle';
    const angleVal = document.createElement('span');
    angleVal.className = 'progress-percent';
    angleVal.textContent = '135°';
    angleHeader.append(angleLabel, angleVal);

    const angleRange = document.createElement('input');
    angleRange.id = 'grad-angle-range';
    angleRange.type = 'range';
    angleRange.className = 'range-input';
    angleRange.min = '0';
    angleRange.max = '360';
    angleRange.value = '135';
    angleField.append(angleHeader, angleRange);

    controlsGrid.append(typeField, angleField);

    const stopsHeader = document.createElement('div');
    stopsHeader.className = 'row';

    const stopsTitle = document.createElement('h2');
    stopsTitle.className = 'category-title';
    stopsTitle.textContent = 'Color Stops';

    const addStopBtn = document.createElement('button');
    addStopBtn.type = 'button';
    addStopBtn.className = 'btn btn-secondary';
    addStopBtn.textContent = '+ Add Stop';

    const randomBtn = document.createElement('button');
    randomBtn.type = 'button';
    randomBtn.className = 'btn btn-ghost';
    randomBtn.textContent = 'Randomize';

    stopsHeader.append(stopsTitle, addStopBtn, randomBtn);

    const stopsList = document.createElement('div');
    stopsList.className = 'stack';

    const cssField = document.createElement('div');
    cssField.className = 'field';
    const cssLabel = document.createElement('label');
    cssLabel.className = 'field-label';
    cssLabel.htmlFor = 'grad-css-output';
    cssLabel.textContent = 'CSS Output';
    const cssOutput = document.createElement('textarea');
    cssOutput.id = 'grad-css-output';
    cssOutput.className = 'textarea mono-area';
    cssOutput.style.minHeight = '96px';
    cssOutput.readOnly = true;
    cssField.append(cssLabel, cssOutput);

    const actions = document.createElement('div');
    actions.className = 'row';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-primary';
    copyBtn.textContent = 'Copy CSS';

    const pngBtn = document.createElement('button');
    pngBtn.type = 'button';
    pngBtn.className = 'btn btn-secondary';
    pngBtn.textContent = 'Download PNG';

    actions.append(copyBtn, pngBtn);

    function buildGradientValue() {
      const sorted = [...stops].sort((a, b) => a.pos - b.pos);
      const stopStr = sorted.map((s) => `${s.color} ${s.pos}%`).join(', ');
      return type === 'radial'
        ? `radial-gradient(circle at center, ${stopStr})`
        : `linear-gradient(${angle}deg, ${stopStr})`;
    }

    function updatePreview() {
      const value = buildGradientValue();
      previewStage.style.background = value;
      cssOutput.value = `background: ${value};`;
      angleField.hidden = type !== 'linear';
      angleVal.textContent = `${angle}°`;
    }

    function renderStops() {
      const fragment = document.createDocumentFragment();

      stops.forEach((stop, index) => {
        const row = document.createElement('div');
        row.className = 'stop-row';

        const colorInput = document.createElement('input');
        colorInput.type = 'color';
        colorInput.className = 'color-input';
        colorInput.style.width = '64px';
        colorInput.value = stop.color;
        colorInput.setAttribute('aria-label', `Stop ${index + 1} color`);
        colorInput.addEventListener('input', () => {
          stop.color = colorInput.value;
          updatePreview();
        });

        const posRange = document.createElement('input');
        posRange.type = 'range';
        posRange.className = 'range-input';
        posRange.style.flex = '1 1 140px';
        posRange.min = '0';
        posRange.max = '100';
        posRange.value = String(stop.pos);
        posRange.setAttribute('aria-label', `Stop ${index + 1} position`);

        const posNum = document.createElement('input');
        posNum.type = 'number';
        posNum.className = 'input';
        posNum.style.width = '84px';
        posNum.min = '0';
        posNum.max = '100';
        posNum.value = String(stop.pos);
        posNum.setAttribute('aria-label', `Stop ${index + 1} percentage`);

        posRange.addEventListener('input', () => {
          stop.pos = clamp(Number(posRange.value) || 0, 0, 100);
          posNum.value = String(stop.pos);
          updatePreview();
        });

        posNum.addEventListener('input', () => {
          stop.pos = clamp(Number(posNum.value) || 0, 0, 100);
          posRange.value = String(stop.pos);
          updatePreview();
        });

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'btn btn-ghost icon-btn file-remove-btn';
        removeBtn.disabled = stops.length <= 2;
        removeBtn.setAttribute('aria-label', `Remove stop ${index + 1}`);
        removeBtn.textContent = '×';
        removeBtn.addEventListener('click', () => {
          if (stops.length <= 2) return;
          stops.splice(index, 1);
          renderStops();
          updatePreview();
        });

        row.append(colorInput, posRange, posNum, removeBtn);
        fragment.appendChild(row);
      });

      stopsList.replaceChildren(fragment);
      addStopBtn.disabled = stops.length >= 6;
    }

    function handleTypeChange() {
      type = typeSelect.value === 'radial' ? 'radial' : 'linear';
      updatePreview();
    }

    function handleAngleInput() {
      angle = clamp(Number(angleRange.value) || 0, 0, 360);
      updatePreview();
    }

    function handleAddStop() {
      if (stops.length >= 6) {
        showToast('Maximum 6 color stops.', 'info');
        return;
      }
      const buf = new Uint8Array(3);
      crypto.getRandomValues(buf);
      stops.push({ color: rgbToHex(buf[0], buf[1], buf[2]), pos: 50 });
      renderStops();
      updatePreview();
    }

    function handleRandomize() {
      const buf = new Uint8Array(stops.length * 3);
      crypto.getRandomValues(buf);
      stops = stops.map((s, i) => ({
        ...s,
        color: rgbToHex(buf[i * 3], buf[i * 3 + 1], buf[i * 3 + 2])
      }));
      angle = Math.floor((buf[0] / 255) * 360);
      angleRange.value = String(angle);
      renderStops();
      updatePreview();
    }

    function handlePresetClick(event) {
      const btn = event.target.closest('button[data-preset]');
      if (!btn) return;
      const preset = PRESETS.find((p) => p.name === btn.dataset.preset);
      if (!preset) return;
      type = preset.type;
      angle = preset.angle;
      stops = preset.stops.map((s) => ({ ...s }));
      typeSelect.value = type;
      angleRange.value = String(angle);
      renderStops();
      updatePreview();
    }

    function handleCopy() {
      copyToClipboard(cssOutput.value);
    }

    function handleDownloadPng() {
      const size = 1200;
      const height = 800;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      const sorted = [...stops].sort((a, b) => a.pos - b.pos);

      let grad;
      if (type === 'radial') {
        grad = ctx.createRadialGradient(size / 2, height / 2, 0, size / 2, height / 2, Math.max(size, height) / 2);
      } else {
        const rad = ((angle - 90) * Math.PI) / 180;
        const halfDiag = Math.hypot(size, height) / 2;
        const cx = size / 2;
        const cy = height / 2;
        grad = ctx.createLinearGradient(
          cx - Math.cos(rad) * halfDiag,
          cy - Math.sin(rad) * halfDiag,
          cx + Math.cos(rad) * halfDiag,
          cy + Math.sin(rad) * halfDiag
        );
      }

      for (const stop of sorted) {
        grad.addColorStop(clamp(stop.pos / 100, 0, 1), stop.color);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, height);

      canvas.toBlob((blob) => {
        if (!blob) {
          showToast('Could not export PNG.', 'error');
          return;
        }
        downloadBlob(blob, 'gradient.png');
      }, 'image/png');
    }

    typeSelect.addEventListener('change', handleTypeChange);
    angleRange.addEventListener('input', handleAngleInput);
    addStopBtn.addEventListener('click', handleAddStop);
    randomBtn.addEventListener('click', handleRandomize);
    presetsRow.addEventListener('click', handlePresetClick);
    copyBtn.addEventListener('click', handleCopy);
    pngBtn.addEventListener('click', handleDownloadPng);

    const split = document.createElement('div');
    split.className = 'tool-split';

    const leftCol = document.createElement('div');
    leftCol.className = 'stack';
    leftCol.append(previewStage, cssField, actions);

    const rightCol = document.createElement('div');
    rightCol.className = 'stack';
    rightCol.append(presetsRow, controlsGrid, stopsHeader, stopsList);

    split.append(leftCol, rightCol);
    root.append(split);
    container.replaceChildren(root);
    renderStops();
    updatePreview();

    return () => {
      typeSelect.removeEventListener('change', handleTypeChange);
      angleRange.removeEventListener('input', handleAngleInput);
      addStopBtn.removeEventListener('click', handleAddStop);
      randomBtn.removeEventListener('click', handleRandomize);
      presetsRow.removeEventListener('click', handlePresetClick);
      copyBtn.removeEventListener('click', handleCopy);
      pngBtn.removeEventListener('click', handleDownloadPng);
    };
  }
};
