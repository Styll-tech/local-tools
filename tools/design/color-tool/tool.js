import { copyToClipboard } from '../../../components/copy.js';
import {
  getContrastRatio,
  hexToRgb,
  hslToRgb,
  normalizeHex,
  parseHslString,
  parseRgbString,
  rgbToHex,
  rgbToHsl
} from '../../../core/color.js';

export default {
  id: 'color-tool',
  name: 'Color Tool',
  category: 'design',
  description: 'Convert HEX, RGB, and HSL colors, generate shades, and check contrast.',
  keywords: ['color', 'hex', 'rgb', 'hsl', 'palette', 'shades', 'contrast', 'wcag'],
  icon: 'CLR',
  render(container) {
    let currentHex = '#3b82f6';
    let bgHex = '#0b1020';

    const root = document.createElement('div');
    root.className = 'stack';

    const topGrid = document.createElement('div');
    topGrid.className = 'tool-split';

    const previewCard = document.createElement('div');
    previewCard.className = 'design-preview-stage stack';

    const swatchPreview = document.createElement('div');
    swatchPreview.className = 'color-hero-swatch';

    const pickerRow = document.createElement('div');
    pickerRow.className = 'row';

    const pickerLabel = document.createElement('label');
    pickerLabel.className = 'field-label';
    pickerLabel.htmlFor = 'color-picker-input';
    pickerLabel.textContent = 'Pick color';

    const pickerInput = document.createElement('input');
    pickerInput.id = 'color-picker-input';
    pickerInput.type = 'color';
    pickerInput.className = 'color-input';
    pickerInput.style.width = '84px';
    pickerInput.value = currentHex;

    const randomBtn = document.createElement('button');
    randomBtn.type = 'button';
    randomBtn.className = 'btn btn-secondary';
    randomBtn.textContent = 'Random';

    pickerRow.append(pickerLabel, pickerInput, randomBtn);
    previewCard.append(swatchPreview, pickerRow);

    const inputsCol = document.createElement('div');
    inputsCol.className = 'stack';

    function makeFormatRow(id, labelText) {
      const field = document.createElement('div');
      field.className = 'field';
      const label = document.createElement('label');
      label.className = 'field-label';
      label.htmlFor = id;
      label.textContent = labelText;

      const row = document.createElement('div');
      row.className = 'home-search-row';

      const wrap = document.createElement('div');
      wrap.className = 'search-input-wrap';

      const input = document.createElement('input');
      input.id = id;
      input.type = 'text';
      input.className = 'input';
      input.style.fontFamily = 'var(--font-mono)';
      input.autocomplete = 'off';
      input.spellcheck = false;
      wrap.appendChild(input);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'btn btn-secondary';
      copyBtn.textContent = 'Copy';

      row.append(wrap, copyBtn);
      field.append(label, row);
      return { field, input, copyBtn };
    }

    const hexRow = makeFormatRow('color-hex-input', 'HEX');
    const rgbRow = makeFormatRow('color-rgb-input', 'RGB');
    const hslRow = makeFormatRow('color-hsl-input', 'HSL');

    inputsCol.append(hexRow.field, rgbRow.field, hslRow.field);
    topGrid.append(previewCard, inputsCol);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');

    const contrastSection = document.createElement('div');
    contrastSection.className = 'section-divider stack';

    const contrastHeader = document.createElement('div');
    contrastHeader.className = 'row';

    const contrastTitle = document.createElement('h2');
    contrastTitle.className = 'category-title';
    contrastTitle.textContent = 'WCAG Contrast Check';

    const bgLabel = document.createElement('label');
    bgLabel.className = 'field-label';
    bgLabel.htmlFor = 'color-bg-input';
    bgLabel.textContent = 'Against background';

    const bgInput = document.createElement('input');
    bgInput.id = 'color-bg-input';
    bgInput.type = 'color';
    bgInput.className = 'color-input';
    bgInput.style.width = '72px';
    bgInput.value = bgHex;

    const swapContrastBtn = document.createElement('button');
    swapContrastBtn.type = 'button';
    swapContrastBtn.className = 'btn btn-ghost';
    swapContrastBtn.textContent = 'Swap';

    contrastHeader.append(contrastTitle, bgLabel, bgInput, swapContrastBtn);

    const contrastSample = document.createElement('div');
    contrastSample.className = 'contrast-sample';

    const contrastSampleText = document.createElement('p');
    contrastSampleText.style.margin = '0';
    contrastSampleText.style.fontWeight = '700';
    contrastSampleText.textContent = 'Sample text preview — The quick brown fox jumps over the lazy dog.';

    const contrastBadges = document.createElement('div');
    contrastBadges.className = 'row';

    contrastSample.append(contrastSampleText, contrastBadges);
    contrastSection.append(contrastHeader, contrastSample);

    const paletteSection = document.createElement('div');
    paletteSection.className = 'section-divider stack';

    const paletteTitle = document.createElement('h2');
    paletteTitle.className = 'category-title';
    paletteTitle.textContent = 'Shades & Tints (tap to select & copy)';

    const swatchGrid = document.createElement('div');
    swatchGrid.className = 'swatch-grid';

    paletteSection.append(paletteTitle, swatchGrid);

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

    function renderContrast() {
      const ratio = getContrastRatio(currentHex, bgHex);
      const ratioText = `${ratio.toFixed(2)}:1`;
      contrastSample.style.background = bgHex;
      contrastSample.style.color = currentHex;

      const checks = [
        { label: `Ratio ${ratioText}`, pass: ratio >= 4.5 },
        { label: `AA Normal ${ratio >= 4.5 ? 'Pass' : 'Fail'}`, pass: ratio >= 4.5 },
        { label: `AA Large ${ratio >= 3 ? 'Pass' : 'Fail'}`, pass: ratio >= 3 },
        { label: `AAA Normal ${ratio >= 7 ? 'Pass' : 'Fail'}`, pass: ratio >= 7 }
      ];

      const fragment = document.createDocumentFragment();
      for (const item of checks) {
        const badge = document.createElement('span');
        badge.className = item.pass ? 'badge badge-pass' : 'badge badge-fail';
        badge.textContent = item.label;
        fragment.appendChild(badge);
      }
      contrastBadges.replaceChildren(fragment);
    }

    function renderSwatches() {
      const rgb = hexToRgb(currentHex);
      if (!rgb) return;
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      const lightnessSteps = [92, 80, 68, 56, 44, 32, 20, 12];

      const fragment = document.createDocumentFragment();
      for (const l of lightnessSteps) {
        const stepRgb = hslToRgb(hsl.h, hsl.s, l);
        const stepHex = rgbToHex(stepRgb.r, stepRgb.g, stepRgb.b);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'swatch-btn';
        btn.dataset.hex = stepHex;

        const chip = document.createElement('span');
        chip.className = 'swatch-chip';
        chip.style.background = stepHex;

        const code = document.createElement('span');
        code.className = 'swatch-code';
        code.textContent = stepHex.toUpperCase();

        btn.append(chip, code);
        fragment.appendChild(btn);
      }
      swatchGrid.replaceChildren(fragment);
    }

    function applyHex(hex, source = 'picker') {
      const norm = normalizeHex(hex);
      if (!norm) return;
      currentHex = norm;
      const rgb = hexToRgb(norm);
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

      pickerInput.value = norm;
      swatchPreview.style.background = norm;
      if (source !== 'hex') hexRow.input.value = norm.toUpperCase();
      if (source !== 'rgb') rgbRow.input.value = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
      if (source !== 'hsl') hslRow.input.value = `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;

      renderContrast();
      renderSwatches();
      setStatus(`Active color: ${norm.toUpperCase()}`, 'success');
    }

    function handlePickerInput() {
      applyHex(pickerInput.value, 'picker');
    }

    function handleHexInput() {
      const norm = normalizeHex(hexRow.input.value);
      if (!norm) {
        setStatus('Enter a valid 3- or 6-digit HEX color (e.g. #3B82F6).', 'error');
        return;
      }
      applyHex(norm, 'hex');
    }

    function handleRgbInput() {
      const parsed = parseRgbString(rgbRow.input.value);
      if (!parsed) {
        setStatus('Enter a valid RGB color (e.g. rgb(59, 130, 246)).', 'error');
        return;
      }
      applyHex(rgbToHex(parsed.r, parsed.g, parsed.b), 'rgb');
    }

    function handleHslInput() {
      const parsed = parseHslString(hslRow.input.value);
      if (!parsed) {
        setStatus('Enter a valid HSL color (e.g. hsl(217, 91%, 60%)).', 'error');
        return;
      }
      const rgb = hslToRgb(parsed.h, parsed.s, parsed.l);
      applyHex(rgbToHex(rgb.r, rgb.g, rgb.b), 'hsl');
    }

    function handleRandom() {
      const buf = new Uint8Array(3);
      crypto.getRandomValues(buf);
      applyHex(rgbToHex(buf[0], buf[1], buf[2]), 'random');
    }

    function handleBgInput() {
      bgHex = normalizeHex(bgInput.value) || '#0b1020';
      renderContrast();
    }

    function handleSwapColors() {
      const prevFg = currentHex;
      const prevBg = bgHex;
      bgHex = prevFg;
      bgInput.value = bgHex;
      applyHex(prevBg, 'swap');
    }

    function handleSwatchClick(event) {
      const btn = event.target.closest('.swatch-btn');
      if (!btn) return;
      const hex = btn.dataset.hex;
      if (!hex) return;
      applyHex(hex, 'swatch');
      copyToClipboard(hex.toUpperCase(), {
        successMessage: `Copied ${hex.toUpperCase()} to clipboard.`
      });
    }

    const handleCopyHex = () => copyToClipboard(hexRow.input.value);
    const handleCopyRgb = () => copyToClipboard(rgbRow.input.value);
    const handleCopyHsl = () => copyToClipboard(hslRow.input.value);

    pickerInput.addEventListener('input', handlePickerInput);
    hexRow.input.addEventListener('input', handleHexInput);
    rgbRow.input.addEventListener('input', handleRgbInput);
    hslRow.input.addEventListener('input', handleHslInput);
    hexRow.copyBtn.addEventListener('click', handleCopyHex);
    rgbRow.copyBtn.addEventListener('click', handleCopyRgb);
    hslRow.copyBtn.addEventListener('click', handleCopyHsl);
    randomBtn.addEventListener('click', handleRandom);
    bgInput.addEventListener('input', handleBgInput);
    swapContrastBtn.addEventListener('click', handleSwapColors);
    swatchGrid.addEventListener('click', handleSwatchClick);

    root.append(topGrid, status, contrastSection, paletteSection);
    container.replaceChildren(root);
    applyHex(currentHex, 'init');

    return () => {
      pickerInput.removeEventListener('input', handlePickerInput);
      hexRow.input.removeEventListener('input', handleHexInput);
      rgbRow.input.removeEventListener('input', handleRgbInput);
      hslRow.input.removeEventListener('input', handleHslInput);
      hexRow.copyBtn.removeEventListener('click', handleCopyHex);
      rgbRow.copyBtn.removeEventListener('click', handleCopyRgb);
      hslRow.copyBtn.removeEventListener('click', handleCopyHsl);
      randomBtn.removeEventListener('click', handleRandom);
      bgInput.removeEventListener('input', handleBgInput);
      swapContrastBtn.removeEventListener('click', handleSwapColors);
      swatchGrid.removeEventListener('click', handleSwatchClick);
    };
  }
};
