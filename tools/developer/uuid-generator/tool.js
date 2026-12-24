import { copyToClipboard } from '../../../components/copy.js';
import { downloadBlob } from '../../../components/download.js';
import { showToast } from '../../../components/toast.js';

function createUuidV4() {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export default {
  id: 'uuid-generator',
  name: 'UUID Generator',
  category: 'developer',
  description: 'Generate cryptographically random UUID v4 identifiers in bulk.',
  keywords: ['uuid', 'guid', 'v4', 'id', 'random', 'identifier'],
  icon: 'ID',
  render(container) {
    const root = document.createElement('div');
    root.className = 'stack';

    const controls = document.createElement('div');
    controls.className = 'row';

    const countLabel = document.createElement('label');
    countLabel.className = 'field-label';
    countLabel.htmlFor = 'uuid-count-input';
    countLabel.textContent = 'Count';

    const countInput = document.createElement('input');
    countInput.id = 'uuid-count-input';
    countInput.type = 'number';
    countInput.className = 'input';
    countInput.style.width = '96px';
    countInput.min = '1';
    countInput.max = '100';
    countInput.value = '5';

    const formatSelect = document.createElement('select');
    formatSelect.className = 'select';
    formatSelect.style.width = 'auto';
    formatSelect.setAttribute('aria-label', 'Output format');
    formatSelect.innerHTML = `
      <option value="lines" selected>Plain lines</option>
      <option value="json">JSON array</option>
    `;

    const upperLabel = document.createElement('label');
    upperLabel.className = 'check-option';
    const upperCheck = document.createElement('input');
    upperCheck.type = 'checkbox';
    const upperText = document.createElement('span');
    upperText.textContent = 'Uppercase';
    upperLabel.append(upperCheck, upperText);

    const noDashLabel = document.createElement('label');
    noDashLabel.className = 'check-option';
    const noDashCheck = document.createElement('input');
    noDashCheck.type = 'checkbox';
    const noDashText = document.createElement('span');
    noDashText.textContent = 'No hyphens';
    noDashLabel.append(noDashCheck, noDashText);

    const generateBtn = document.createElement('button');
    generateBtn.type = 'button';
    generateBtn.className = 'btn btn-primary';
    generateBtn.textContent = 'Generate';

    controls.append(countLabel, countInput, formatSelect, upperLabel, noDashLabel, generateBtn);

    const outputField = document.createElement('div');
    outputField.className = 'field';

    const outputLabel = document.createElement('label');
    outputLabel.className = 'field-label';
    outputLabel.htmlFor = 'uuid-output';
    outputLabel.textContent = 'Generated UUIDs';

    const outputArea = document.createElement('textarea');
    outputArea.id = 'uuid-output';
    outputArea.className = 'textarea mono-area';
    outputArea.readOnly = true;
    outputArea.spellcheck = false;

    outputField.append(outputLabel, outputArea);

    const actions = document.createElement('div');
    actions.className = 'row';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-secondary';
    copyBtn.textContent = 'Copy All';

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'btn btn-secondary';
    downloadBtn.textContent = 'Download';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';

    actions.append(copyBtn, downloadBtn, clearBtn);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');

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

    function generate() {
      const count = Number(countInput.value);
      if (!Number.isInteger(count) || count < 1 || count > 100) {
        outputArea.value = '';
        setStatus('Enter a count between 1 and 100.', 'error');
        countInput.focus();
        return;
      }

      const list = [];
      for (let i = 0; i < count; i += 1) {
        let id = createUuidV4();
        if (noDashCheck.checked) id = id.replace(/-/g, '');
        if (upperCheck.checked) id = id.toUpperCase();
        list.push(id);
      }

      outputArea.value = formatSelect.value === 'json'
        ? JSON.stringify(list, null, 2)
        : list.join('\n');

      setStatus(`Generated ${count === 1 ? '1 UUID v4' : `${count} UUID v4 values`}.`, 'success');
    }

    function handleCopy() {
      copyToClipboard(outputArea.value, {
        emptyMessage: 'Generate UUIDs before copying.'
      });
    }

    function handleDownload() {
      if (!outputArea.value) {
        showToast('Generate UUIDs before downloading.', 'warning');
        return;
      }
      const isJson = formatSelect.value === 'json';
      const mime = isJson ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8';
      const ext = isJson ? 'json' : 'txt';
      downloadBlob(new Blob([outputArea.value], { type: mime }), `uuids.${ext}`);
    }

    function handleClear() {
      outputArea.value = '';
      setStatus('Cleared. Click Generate to create new UUIDs.');
    }

    generateBtn.addEventListener('click', generate);
    formatSelect.addEventListener('change', generate);
    upperCheck.addEventListener('change', generate);
    noDashCheck.addEventListener('change', generate);
    copyBtn.addEventListener('click', handleCopy);
    downloadBtn.addEventListener('click', handleDownload);
    clearBtn.addEventListener('click', handleClear);

    root.append(controls, outputField, actions, status);
    container.replaceChildren(root);
    generate();

    return () => {
      generateBtn.removeEventListener('click', generate);
      formatSelect.removeEventListener('change', generate);
      upperCheck.removeEventListener('change', generate);
      noDashCheck.removeEventListener('change', generate);
      copyBtn.removeEventListener('click', handleCopy);
      downloadBtn.removeEventListener('click', handleDownload);
      clearBtn.removeEventListener('click', handleClear);
    };
  }
};
