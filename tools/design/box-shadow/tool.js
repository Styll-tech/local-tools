import { copyToClipboard } from '../../../components/copy.js';
import { hexToRgbaString } from '../../../core/color.js';

const PRESETS = [
  { name: 'Soft', x: 0, y: 8, blur: 24, spread: -4, color: '#0f172a', opacity: 0.22, inset: false },
  { name: 'Elevated', x: 0, y: 18, blur: 40, spread: -8, color: '#0f172a', opacity: 0.35, inset: false },
  { name: 'Sharp', x: 8, y: 8, blur: 0, spread: 0, color: '#3b82f6', opacity: 0.85, inset: false },
  { name: 'Glow', x: 0, y: 0, blur: 32, spread: 4, color: '#3b82f6', opacity: 0.55, inset: false },
  { name: 'Inset', x: 0, y: 4, blur: 14, spread: 0, color: '#0f172a', opacity: 0.35, inset: true }
];

export default {
  id: 'box-shadow',
  name: 'Box Shadow Generator',
  category: 'design',
  description: 'Design CSS box shadows visually with live preview and presets.',
  keywords: ['box shadow', 'shadow', 'css', 'elevation', 'blur', 'spread'],
  icon: 'SHD',
  render(container) {
    const state = { ...PRESETS[0] };

    const root = document.createElement('div');
    root.className = 'stack';

    const stage = document.createElement('div');
    stage.className = 'design-preview-stage';

    const previewBox = document.createElement('div');
    previewBox.className = 'design-preview-box';
    previewBox.textContent = 'Preview';
    stage.appendChild(previewBox);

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

    function makeSlider(id, labelText, min, max, step, value, unit = 'px') {
      const field = document.createElement('div');
      field.className = 'field';
      const header = document.createElement('div');
      header.className = 'progress-header';
      const label = document.createElement('label');
      label.className = 'field-label';
      label.htmlFor = id;
      label.textContent = labelText;
      const valEl = document.createElement('span');
      valEl.className = 'progress-percent';
      valEl.textContent = `${value}${unit}`;
      header.append(label, valEl);

      const input = document.createElement('input');
      input.id = id;
      input.type = 'range';
      input.className = 'range-input';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(value);

      field.append(header, input);
      return { field, input, valEl, unit };
    }

    const xCtrl = makeSlider('shd-x', 'Horizontal (X)', -60, 60, 1, state.x);
    const yCtrl = makeSlider('shd-y', 'Vertical (Y)', -60, 60, 1, state.y);
    const blurCtrl = makeSlider('shd-blur', 'Blur', 0, 100, 1, state.blur);
    const spreadCtrl = makeSlider('shd-spread', 'Spread', -40, 40, 1, state.spread);
    const opacityCtrl = makeSlider('shd-opacity', 'Opacity', 0, 1, 0.05, state.opacity, '');

    const colorField = document.createElement('div');
    colorField.className = 'field';
    const colorLabel = document.createElement('label');
    colorLabel.className = 'field-label';
    colorLabel.htmlFor = 'shd-color';
    colorLabel.textContent = 'Shadow color';
    const colorInput = document.createElement('input');
    colorInput.id = 'shd-color';
    colorInput.type = 'color';
    colorInput.className = 'color-input';
    colorInput.value = state.color;
    colorField.append(colorLabel, colorInput);

    const insetLabel = document.createElement('label');
    insetLabel.className = 'check-option';
    const insetCheck = document.createElement('input');
    insetCheck.type = 'checkbox';
    insetCheck.checked = state.inset;
    const insetText = document.createElement('span');
    insetText.textContent = 'Inset shadow';
    insetLabel.append(insetCheck, insetText);

    controlsGrid.append(
      xCtrl.field,
      yCtrl.field,
      blurCtrl.field,
      spreadCtrl.field,
      opacityCtrl.field,
      colorField,
      insetLabel
    );

    const cssField = document.createElement('div');
    cssField.className = 'field';
    const cssLabel = document.createElement('label');
    cssLabel.className = 'field-label';
    cssLabel.htmlFor = 'shd-css-output';
    cssLabel.textContent = 'CSS Output';
    const cssOutput = document.createElement('textarea');
    cssOutput.id = 'shd-css-output';
    cssOutput.className = 'textarea mono-area';
    cssOutput.style.minHeight = '84px';
    cssOutput.readOnly = true;
    cssField.append(cssLabel, cssOutput);

    const actions = document.createElement('div');
    actions.className = 'row';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-primary';
    copyBtn.textContent = 'Copy CSS';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-ghost';
    resetBtn.textContent = 'Reset';

    actions.append(copyBtn, resetBtn);

    function syncControls() {
      xCtrl.input.value = String(state.x);
      yCtrl.input.value = String(state.y);
      blurCtrl.input.value = String(state.blur);
      spreadCtrl.input.value = String(state.spread);
      opacityCtrl.input.value = String(state.opacity);
      colorInput.value = state.color;
      insetCheck.checked = state.inset;
    }

    function update() {
      xCtrl.valEl.textContent = `${state.x}px`;
      yCtrl.valEl.textContent = `${state.y}px`;
      blurCtrl.valEl.textContent = `${state.blur}px`;
      spreadCtrl.valEl.textContent = `${state.spread}px`;
      opacityCtrl.valEl.textContent = String(state.opacity);

      const rgba = hexToRgbaString(state.color, state.opacity);
      const prefix = state.inset ? 'inset ' : '';
      const shadowValue = `${prefix}${state.x}px ${state.y}px ${state.blur}px ${state.spread}px ${rgba}`;

      previewBox.style.boxShadow = shadowValue;
      cssOutput.value = `box-shadow: ${shadowValue};`;
    }

    function handleInput() {
      state.x = Number(xCtrl.input.value) || 0;
      state.y = Number(yCtrl.input.value) || 0;
      state.blur = Number(blurCtrl.input.value) || 0;
      state.spread = Number(spreadCtrl.input.value) || 0;
      state.opacity = Number(opacityCtrl.input.value);
      state.color = colorInput.value || '#0f172a';
      state.inset = insetCheck.checked;
      update();
    }

    function handlePresetClick(event) {
      const btn = event.target.closest('button[data-preset]');
      if (!btn) return;
      const preset = PRESETS.find((p) => p.name === btn.dataset.preset);
      if (!preset) return;
      Object.assign(state, preset);
      syncControls();
      update();
    }

    function handleReset() {
      Object.assign(state, PRESETS[0]);
      syncControls();
      update();
    }

    function handleCopy() {
      copyToClipboard(cssOutput.value);
    }

    xCtrl.input.addEventListener('input', handleInput);
    yCtrl.input.addEventListener('input', handleInput);
    blurCtrl.input.addEventListener('input', handleInput);
    spreadCtrl.input.addEventListener('input', handleInput);
    opacityCtrl.input.addEventListener('input', handleInput);
    colorInput.addEventListener('input', handleInput);
    insetCheck.addEventListener('change', handleInput);
    presetsRow.addEventListener('click', handlePresetClick);
    copyBtn.addEventListener('click', handleCopy);
    resetBtn.addEventListener('click', handleReset);

    const split = document.createElement('div');
    split.className = 'tool-split';

    const leftCol = document.createElement('div');
    leftCol.className = 'stack';
    leftCol.append(stage, cssField, actions);

    const rightCol = document.createElement('div');
    rightCol.className = 'stack';
    rightCol.append(presetsRow, controlsGrid);

    split.append(leftCol, rightCol);
    root.append(split);
    container.replaceChildren(root);
    update();

    return () => {
      xCtrl.input.removeEventListener('input', handleInput);
      yCtrl.input.removeEventListener('input', handleInput);
      blurCtrl.input.removeEventListener('input', handleInput);
      spreadCtrl.input.removeEventListener('input', handleInput);
      opacityCtrl.input.removeEventListener('input', handleInput);
      colorInput.removeEventListener('input', handleInput);
      insetCheck.removeEventListener('change', handleInput);
      presetsRow.removeEventListener('click', handlePresetClick);
      copyBtn.removeEventListener('click', handleCopy);
      resetBtn.removeEventListener('click', handleReset);
    };
  }
};
