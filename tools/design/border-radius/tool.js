import { copyToClipboard } from '../../../components/copy.js';

const PRESETS = [
  { name: 'Card 16px', unit: 'px', tl: 16, tr: 16, br: 16, bl: 16 },
  { name: 'Pill', unit: 'px', tl: 999, tr: 999, br: 999, bl: 999 },
  { name: 'Circle 50%', unit: '%', tl: 50, tr: 50, br: 50, bl: 50 },
  { name: 'Leaf', unit: 'px', tl: 48, tr: 8, br: 48, bl: 8 },
  { name: 'Ticket', unit: 'px', tl: 24, tr: 24, br: 0, bl: 0 }
];

export default {
  id: 'border-radius',
  name: 'Border Radius Generator',
  category: 'design',
  description: 'Customize CSS border-radius corners and shapes visually.',
  keywords: ['border radius', 'corners', 'rounded', 'css', 'shape', 'pill'],
  icon: 'RAD',
  render(container) {
    const state = { unit: 'px', tl: 16, tr: 16, br: 16, bl: 16, linked: true };

    const root = document.createElement('div');
    root.className = 'stack';

    const stage = document.createElement('div');
    stage.className = 'design-preview-stage';

    const previewBox = document.createElement('div');
    previewBox.className = 'design-preview-box';
    previewBox.style.background = 'linear-gradient(135deg, var(--blue), var(--violet))';
    previewBox.style.color = '#ffffff';
    previewBox.style.borderColor = 'transparent';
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

    const topControls = document.createElement('div');
    topControls.className = 'row';

    const unitLabel = document.createElement('label');
    unitLabel.className = 'field-label';
    unitLabel.htmlFor = 'rad-unit-select';
    unitLabel.textContent = 'Unit';

    const unitSelect = document.createElement('select');
    unitSelect.id = 'rad-unit-select';
    unitSelect.className = 'select';
    unitSelect.style.width = 'auto';
    unitSelect.innerHTML = `
      <option value="px" selected>px</option>
      <option value="%">%</option>
    `;

    const linkLabel = document.createElement('label');
    linkLabel.className = 'check-option';
    const linkCheck = document.createElement('input');
    linkCheck.type = 'checkbox';
    linkCheck.checked = state.linked;
    const linkText = document.createElement('span');
    linkText.textContent = 'Link all corners';
    linkLabel.append(linkCheck, linkText);

    topControls.append(unitLabel, unitSelect, linkLabel);

    const cornersGrid = document.createElement('div');
    cornersGrid.className = 'control-grid';

    function makeCorner(id, labelText, key) {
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
      header.append(label, valEl);

      const input = document.createElement('input');
      input.id = id;
      input.type = 'range';
      input.className = 'range-input';
      input.min = '0';
      input.max = '120';
      input.value = String(state[key]);

      field.append(header, input);
      return { field, input, valEl, key };
    }

    const corners = [
      makeCorner('rad-tl', 'Top Left', 'tl'),
      makeCorner('rad-tr', 'Top Right', 'tr'),
      makeCorner('rad-br', 'Bottom Right', 'br'),
      makeCorner('rad-bl', 'Bottom Left', 'bl')
    ];

    for (const c of corners) {
      cornersGrid.appendChild(c.field);
    }

    const cssField = document.createElement('div');
    cssField.className = 'field';
    const cssLabel = document.createElement('label');
    cssLabel.className = 'field-label';
    cssLabel.htmlFor = 'rad-css-output';
    cssLabel.textContent = 'CSS Output';
    const cssOutput = document.createElement('textarea');
    cssOutput.id = 'rad-css-output';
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

    function syncInputs() {
      const maxVal = state.unit === '%' ? 50 : 120;
      unitSelect.value = state.unit;
      linkCheck.checked = state.linked;
      for (const c of corners) {
        c.input.max = String(Math.max(maxVal, state[c.key]));
        c.input.value = String(state[c.key]);
      }
    }

    function update() {
      const u = state.unit;
      for (const c of corners) {
        c.valEl.textContent = `${state[c.key]}${u}`;
      }

      const allEqual = state.tl === state.tr && state.tr === state.br && state.br === state.bl;
      const value = allEqual
        ? `${state.tl}${u}`
        : `${state.tl}${u} ${state.tr}${u} ${state.br}${u} ${state.bl}${u}`;

      previewBox.style.borderRadius = value;
      cssOutput.value = `border-radius: ${value};`;
    }

    function handleCornerInput(corner) {
      const val = Number(corner.input.value) || 0;
      if (state.linked) {
        state.tl = val;
        state.tr = val;
        state.br = val;
        state.bl = val;
        syncInputs();
      } else {
        state[corner.key] = val;
      }
      update();
    }

    function handleUnitChange() {
      state.unit = unitSelect.value === '%' ? '%' : 'px';
      const cap = state.unit === '%' ? 50 : 120;
      state.tl = Math.min(cap, state.tl);
      state.tr = Math.min(cap, state.tr);
      state.br = Math.min(cap, state.br);
      state.bl = Math.min(cap, state.bl);
      syncInputs();
      update();
    }

    function handleLinkChange() {
      state.linked = linkCheck.checked;
      if (state.linked) {
        state.tr = state.tl;
        state.br = state.tl;
        state.bl = state.tl;
        syncInputs();
        update();
      }
    }

    function handlePresetClick(event) {
      const btn = event.target.closest('button[data-preset]');
      if (!btn) return;
      const preset = PRESETS.find((p) => p.name === btn.dataset.preset);
      if (!preset) return;
      state.unit = preset.unit;
      state.tl = preset.tl;
      state.tr = preset.tr;
      state.br = preset.br;
      state.bl = preset.bl;
      state.linked = preset.tl === preset.tr && preset.tr === preset.br && preset.br === preset.bl;
      syncInputs();
      update();
    }

    function handleReset() {
      Object.assign(state, { unit: 'px', tl: 16, tr: 16, br: 16, bl: 16, linked: true });
      syncInputs();
      update();
    }

    function handleCopy() {
      copyToClipboard(cssOutput.value);
    }

    const cornerHandlers = corners.map((c) => {
      const fn = () => handleCornerInput(c);
      c.input.addEventListener('input', fn);
      return { input: c.input, fn };
    });

    unitSelect.addEventListener('change', handleUnitChange);
    linkCheck.addEventListener('change', handleLinkChange);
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
    rightCol.append(presetsRow, topControls, cornersGrid);

    split.append(leftCol, rightCol);
    root.append(split);
    container.replaceChildren(root);
    syncInputs();
    update();

    return () => {
      for (const item of cornerHandlers) {
        item.input.removeEventListener('input', item.fn);
      }
      unitSelect.removeEventListener('change', handleUnitChange);
      linkCheck.removeEventListener('change', handleLinkChange);
      presetsRow.removeEventListener('click', handlePresetClick);
      copyBtn.removeEventListener('click', handleCopy);
      resetBtn.removeEventListener('click', handleReset);
    };
  }
};
