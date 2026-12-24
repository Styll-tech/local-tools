import { copyToClipboard } from '../../../components/copy.js';
import { downloadBlob } from '../../../components/download.js';
import { showToast } from '../../../components/toast.js';
import qrcode from '../../../vendor/qrcode-generator/qrcode.mjs';
import { stringToBytes } from '../../../vendor/qrcode-generator/qrcode_UTF8.mjs';

qrcode.stringToBytes = stringToBytes;

function buildQrSvg(qr, { size, margin, fgColor, bgColor }) {
  const count = qr.getModuleCount();
  const total = count + margin * 2;
  const rects = [];

  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (qr.isDark(row, col)) {
        rects.push(`<rect x="${col + margin}" y="${row + margin}" width="1" height="1"/>`);
      }
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="Generated QR code">`,
    `<rect width="${total}" height="${total}" fill="${bgColor}"/>`,
    `<g fill="${fgColor}">${rects.join('')}</g>`,
    '</svg>'
  ].join('');
}

function renderQrToCanvas(qr, { size, margin, fgColor, bgColor }) {
  const count = qr.getModuleCount();
  const total = count + margin * 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, size, size);

  const cell = size / total;
  ctx.fillStyle = fgColor;
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (qr.isDark(row, col)) {
        const x = Math.floor((col + margin) * cell);
        const y = Math.floor((row + margin) * cell);
        const nextX = Math.floor((col + margin + 1) * cell);
        const nextY = Math.floor((row + margin + 1) * cell);
        ctx.fillRect(x, y, Math.max(1, nextX - x), Math.max(1, nextY - y));
      }
    }
  }

  return canvas;
}

export default {
  id: 'qr-generator',
  name: 'QR Generator',
  category: 'utilities',
  description: 'Create scannable QR codes for URLs, text, or Wi-Fi locally.',
  keywords: ['qr', 'qrcode', 'barcode', 'url', 'wifi', 'svg', 'png'],
  icon: 'QR',
  render(container) {
    let currentQr = null;
    let currentSvg = '';

    const root = document.createElement('div');
    root.className = 'stack';

    const split = document.createElement('div');
    split.className = 'tool-split';

    const leftCol = document.createElement('div');
    leftCol.className = 'stack';

    const textField = document.createElement('div');
    textField.className = 'field';

    const textLabel = document.createElement('label');
    textLabel.className = 'field-label';
    textLabel.htmlFor = 'qr-text-input';
    textLabel.textContent = 'Text or URL';

    const textInput = document.createElement('textarea');
    textInput.id = 'qr-text-input';
    textInput.className = 'textarea mono-area';
    textInput.style.minHeight = '140px';
    textInput.placeholder = 'https://example.com';
    textInput.value = 'https://example.com';

    textField.append(textLabel, textInput);

    const optionsGrid = document.createElement('div');
    optionsGrid.className = 'control-grid';

    const ecField = document.createElement('div');
    ecField.className = 'field';
    const ecLabel = document.createElement('label');
    ecLabel.className = 'field-label';
    ecLabel.htmlFor = 'qr-ec-select';
    ecLabel.textContent = 'Error correction';
    const ecSelect = document.createElement('select');
    ecSelect.id = 'qr-ec-select';
    ecSelect.className = 'select';
    ecSelect.innerHTML = `
      <option value="L">L (7%)</option>
      <option value="M" selected>M (15%)</option>
      <option value="Q">Q (25%)</option>
      <option value="H">H (30%)</option>
    `;
    ecField.append(ecLabel, ecSelect);

    const sizeField = document.createElement('div');
    sizeField.className = 'field';
    const sizeLabel = document.createElement('label');
    sizeLabel.className = 'field-label';
    sizeLabel.htmlFor = 'qr-size-select';
    sizeLabel.textContent = 'Size (px)';
    const sizeSelect = document.createElement('select');
    sizeSelect.id = 'qr-size-select';
    sizeSelect.className = 'select';
    sizeSelect.innerHTML = `
      <option value="200">200 × 200</option>
      <option value="280" selected>280 × 280</option>
      <option value="360">360 × 360</option>
      <option value="512">512 × 512</option>
    `;
    sizeField.append(sizeLabel, sizeSelect);

    const fgField = document.createElement('div');
    fgField.className = 'field';
    const fgLabel = document.createElement('label');
    fgLabel.className = 'field-label';
    fgLabel.htmlFor = 'qr-fg-input';
    fgLabel.textContent = 'Foreground';
    const fgInput = document.createElement('input');
    fgInput.id = 'qr-fg-input';
    fgInput.type = 'color';
    fgInput.className = 'color-input';
    fgInput.value = '#000000';
    fgField.append(fgLabel, fgInput);

    const bgField = document.createElement('div');
    bgField.className = 'field';
    const bgLabel = document.createElement('label');
    bgLabel.className = 'field-label';
    bgLabel.htmlFor = 'qr-bg-input';
    bgLabel.textContent = 'Background';
    const bgInput = document.createElement('input');
    bgInput.id = 'qr-bg-input';
    bgInput.type = 'color';
    bgInput.className = 'color-input';
    bgInput.value = '#ffffff';
    bgField.append(bgLabel, bgInput);

    optionsGrid.append(ecField, sizeField, fgField, bgField);

    const actions = document.createElement('div');
    actions.className = 'row';

    const pngBtn = document.createElement('button');
    pngBtn.type = 'button';
    pngBtn.className = 'btn btn-primary';
    pngBtn.textContent = 'Download PNG';

    const svgBtn = document.createElement('button');
    svgBtn.type = 'button';
    svgBtn.className = 'btn btn-secondary';
    svgBtn.textContent = 'Download SVG';

    const copySvgBtn = document.createElement('button');
    copySvgBtn.type = 'button';
    copySvgBtn.className = 'btn btn-secondary';
    copySvgBtn.textContent = 'Copy SVG';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';

    actions.append(pngBtn, svgBtn, copySvgBtn, clearBtn);
    leftCol.append(textField, optionsGrid, actions);

    const rightCol = document.createElement('div');
    rightCol.className = 'stack';

    const previewBox = document.createElement('div');
    previewBox.className = 'qr-preview-box';

    const previewFrame = document.createElement('div');
    previewFrame.className = 'qr-preview-frame';

    const previewPlaceholder = document.createElement('p');
    previewPlaceholder.className = 'muted';
    previewPlaceholder.style.margin = '0';
    previewPlaceholder.textContent = 'QR preview appears here.';
    previewPlaceholder.hidden = true;

    previewBox.append(previewFrame, previewPlaceholder);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');

    rightCol.append(previewBox, status);
    split.append(leftCol, rightCol);
    root.appendChild(split);
    container.replaceChildren(root);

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

    function getOptions() {
      return {
        ec: ecSelect.value || 'M',
        size: Number(sizeSelect.value) || 280,
        margin: 4,
        fgColor: fgInput.value || '#000000',
        bgColor: bgInput.value || '#ffffff'
      };
    }

    function updateQr() {
      const text = textInput.value;
      if (!text.trim()) {
        currentQr = null;
        currentSvg = '';
        previewFrame.hidden = true;
        previewFrame.replaceChildren();
        previewPlaceholder.textContent = 'QR preview appears here.';
        previewPlaceholder.hidden = false;
        setStatus('Enter text or a URL to generate a QR code.');
        return;
      }

      const opts = getOptions();
      try {
        const qr = qrcode(0, opts.ec);
        qr.addData(text);
        qr.make();

        currentQr = qr;
        currentSvg = buildQrSvg(qr, opts);
        previewFrame.style.background = opts.bgColor;
        previewFrame.innerHTML = currentSvg;
        previewFrame.hidden = false;
        previewPlaceholder.hidden = true;

        const modules = qr.getModuleCount();
        setStatus(`QR code ready (${modules}×${modules} modules, level ${opts.ec}).`, 'success');
      } catch {
        currentQr = null;
        currentSvg = '';
        previewFrame.hidden = true;
        previewFrame.replaceChildren();
        previewPlaceholder.textContent = 'Unable to generate QR code for this input.';
        previewPlaceholder.hidden = false;
        setStatus(
          'Text is too long for a QR code at this error correction level. Shorten the text or lower error correction to L.',
          'error'
        );
      }
    }

    function handleDownloadPng() {
      if (!currentQr) {
        showToast('Enter text to generate a QR code first.', 'warning');
        return;
      }
      const opts = getOptions();
      const canvas = renderQrToCanvas(currentQr, opts);
      canvas.toBlob((blob) => {
        if (!blob) {
          showToast('Could not export PNG image.', 'error');
          return;
        }
        downloadBlob(blob, 'qrcode.png');
      }, 'image/png');
    }

    function handleDownloadSvg() {
      if (!currentSvg) {
        showToast('Enter text to generate a QR code first.', 'warning');
        return;
      }
      downloadBlob(new Blob([currentSvg], { type: 'image/svg+xml;charset=utf-8' }), 'qrcode.svg');
    }

    function handleCopySvg() {
      copyToClipboard(currentSvg, {
        emptyMessage: 'Enter text to generate a QR code first.'
      });
    }

    function handleClear() {
      textInput.value = '';
      updateQr();
      textInput.focus();
    }

    textInput.addEventListener('input', updateQr);
    ecSelect.addEventListener('change', updateQr);
    sizeSelect.addEventListener('change', updateQr);
    fgInput.addEventListener('input', updateQr);
    bgInput.addEventListener('input', updateQr);
    pngBtn.addEventListener('click', handleDownloadPng);
    svgBtn.addEventListener('click', handleDownloadSvg);
    copySvgBtn.addEventListener('click', handleCopySvg);
    clearBtn.addEventListener('click', handleClear);

    updateQr();

    return () => {
      textInput.removeEventListener('input', updateQr);
      ecSelect.removeEventListener('change', updateQr);
      sizeSelect.removeEventListener('change', updateQr);
      fgInput.removeEventListener('input', updateQr);
      bgInput.removeEventListener('input', updateQr);
      pngBtn.removeEventListener('click', handleDownloadPng);
      svgBtn.removeEventListener('click', handleDownloadSvg);
      copySvgBtn.removeEventListener('click', handleCopySvg);
      clearBtn.removeEventListener('click', handleClear);
    };
  }
};
