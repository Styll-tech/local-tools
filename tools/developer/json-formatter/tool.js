import { copyToClipboard } from '../../../components/copy.js';
import { downloadBlob } from '../../../components/download.js';
import { showToast } from '../../../components/toast.js';

const SAMPLE_JSON = JSON.stringify(
  {
    app: 'Browser DevTools',
    private: true,
    features: ['format', 'minify', 'validate'],
    limits: { maxUploadMB: 0, serverCalls: 0 }
  },
  null,
  2
);

function formatParseError(err, source) {
  const msg = err && err.message ? err.message : 'Invalid JSON syntax.';
  if (/line\s+\d+/i.test(msg)) return msg;
  const posMatch = msg.match(/position\s+(\d+)/i);
  if (!posMatch) return msg;

  const pos = Number(posMatch[1]);
  if (!Number.isFinite(pos) || pos < 0 || pos > source.length) return msg;

  const before = source.slice(0, pos);
  const lines = before.split('\n');
  const line = lines.length;
  const col = lines[lines.length - 1].length + 1;
  return `${msg} (line ${line}, column ${col})`;
}

function describeValue(value) {
  if (Array.isArray(value)) return `Array (${value.length} items)`;
  if (value !== null && typeof value === 'object') {
    return `Object (${Object.keys(value).length} keys)`;
  }
  return `Primitive (${value === null ? 'null' : typeof value})`;
}

export default {
  id: 'json-formatter',
  name: 'JSON Formatter',
  category: 'developer',
  description: 'Format, minify, validate, and inspect JSON locally.',
  keywords: ['json', 'format', 'beautify', 'minify', 'validate', 'lint', 'pretty'],
  icon: '{ }',
  render(container) {
    const root = document.createElement('div');
    root.className = 'stack';

    const controls = document.createElement('div');
    controls.className = 'row';

    const indentWrap = document.createElement('div');
    indentWrap.className = 'row';

    const indentLabel = document.createElement('label');
    indentLabel.className = 'field-label';
    indentLabel.htmlFor = 'json-indent-select';
    indentLabel.textContent = 'Indent';

    const indentSelect = document.createElement('select');
    indentSelect.id = 'json-indent-select';
    indentSelect.className = 'select';
    indentSelect.style.width = 'auto';
    indentSelect.innerHTML = `
      <option value="2" selected>2 spaces</option>
      <option value="4">4 spaces</option>
      <option value="tab">Tab</option>
    `;
    indentWrap.append(indentLabel, indentSelect);

    const formatBtn = document.createElement('button');
    formatBtn.type = 'button';
    formatBtn.className = 'btn btn-primary';
    formatBtn.textContent = 'Format';

    const minifyBtn = document.createElement('button');
    minifyBtn.type = 'button';
    minifyBtn.className = 'btn btn-secondary';
    minifyBtn.textContent = 'Minify';

    const validateBtn = document.createElement('button');
    validateBtn.type = 'button';
    validateBtn.className = 'btn btn-secondary';
    validateBtn.textContent = 'Validate';

    const sampleBtn = document.createElement('button');
    sampleBtn.type = 'button';
    sampleBtn.className = 'btn btn-ghost';
    sampleBtn.textContent = 'Sample';

    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'btn btn-ghost';
    loadBtn.textContent = 'Load .json';

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.json,application/json,text/plain';
    fileInput.className = 'sr-only';
    fileInput.tabIndex = -1;

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';

    controls.append(
      indentWrap,
      formatBtn,
      minifyBtn,
      validateBtn,
      sampleBtn,
      loadBtn,
      fileInput,
      clearBtn
    );

    const split = document.createElement('div');
    split.className = 'tool-split';

    const inputField = document.createElement('div');
    inputField.className = 'field';

    const inputLabel = document.createElement('label');
    inputLabel.className = 'field-label';
    inputLabel.htmlFor = 'json-input';
    inputLabel.textContent = 'Input JSON (paste or drop a .json file)';

    const inputArea = document.createElement('textarea');
    inputArea.id = 'json-input';
    inputArea.className = 'textarea mono-area';
    inputArea.placeholder = '{"hello": "world"}';
    inputArea.spellcheck = false;

    inputField.append(inputLabel, inputArea);

    const outputField = document.createElement('div');
    outputField.className = 'field';

    const outputLabel = document.createElement('label');
    outputLabel.className = 'field-label';
    outputLabel.htmlFor = 'json-output';
    outputLabel.textContent = 'Output';

    const outputArea = document.createElement('textarea');
    outputArea.id = 'json-output';
    outputArea.className = 'textarea mono-area';
    outputArea.readOnly = true;
    outputArea.placeholder = 'Formatted or minified JSON appears here...';
    outputArea.spellcheck = false;

    outputField.append(outputLabel, outputArea);
    split.append(inputField, outputField);

    const outputActions = document.createElement('div');
    outputActions.className = 'row';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-secondary';
    copyBtn.textContent = 'Copy Output';

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'btn btn-secondary';
    downloadBtn.textContent = 'Download .json';

    outputActions.append(copyBtn, downloadBtn);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Paste JSON or load a .json file, then choose Format, Minify, or Validate.';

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

    function getIndent() {
      const val = indentSelect.value;
      if (val === 'tab') return '\t';
      return Number(val) || 2;
    }

    function parseInput() {
      const raw = inputArea.value;
      if (!raw.trim()) {
        setStatus('Please enter or load JSON first.', 'error');
        inputArea.focus();
        return null;
      }
      try {
        return { raw, parsed: JSON.parse(raw) };
      } catch (err) {
        setStatus(`Invalid JSON: ${formatParseError(err, raw)}`, 'error');
        return null;
      }
    }

    function handleFormat() {
      const res = parseInput();
      if (!res) return;
      const formatted = JSON.stringify(res.parsed, null, getIndent());
      outputArea.value = formatted;
      setStatus(`Valid JSON formatted (${describeValue(res.parsed)}, ${formatted.length} chars).`, 'success');
    }

    function handleMinify() {
      const res = parseInput();
      if (!res) return;
      const minified = JSON.stringify(res.parsed);
      outputArea.value = minified;
      setStatus(`Valid JSON minified (${describeValue(res.parsed)}, ${minified.length} chars).`, 'success');
    }

    function handleValidate() {
      const res = parseInput();
      if (!res) return;
      setStatus(`Valid JSON: ${describeValue(res.parsed)}.`, 'success');
    }

    function handleSample() {
      inputArea.value = SAMPLE_JSON;
      handleFormat();
    }

    function handleClear() {
      inputArea.value = '';
      outputArea.value = '';
      setStatus('Cleared. Paste JSON or load a .json file.');
      inputArea.focus();
    }

    function handleCopy() {
      copyToClipboard(outputArea.value, {
        emptyMessage: 'Format or minify JSON before copying.'
      });
    }

    function handleDownload() {
      const text = outputArea.value;
      if (!text) {
        showToast('Format or minify JSON before downloading.', 'warning');
        return;
      }
      downloadBlob(new Blob([text], { type: 'application/json;charset=utf-8' }), 'formatted.json');
    }

    async function loadFile(file) {
      if (!file) return;
      try {
        const text = await file.text();
        inputArea.value = text;
        handleFormat();
      } catch {
        setStatus('Could not read the selected file.', 'error');
      }
    }

    function handleLoadClick() {
      fileInput.click();
    }

    function handleFileChange() {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      loadFile(file);
    }

    function handleDragOver(event) {
      event.preventDefault();
    }

    function handleDrop(event) {
      const files = event.dataTransfer && event.dataTransfer.files;
      if (!files || files.length === 0) return;
      event.preventDefault();
      loadFile(files[0]);
    }

    formatBtn.addEventListener('click', handleFormat);
    minifyBtn.addEventListener('click', handleMinify);
    validateBtn.addEventListener('click', handleValidate);
    sampleBtn.addEventListener('click', handleSample);
    loadBtn.addEventListener('click', handleLoadClick);
    fileInput.addEventListener('change', handleFileChange);
    clearBtn.addEventListener('click', handleClear);
    copyBtn.addEventListener('click', handleCopy);
    downloadBtn.addEventListener('click', handleDownload);
    inputArea.addEventListener('dragover', handleDragOver);
    inputArea.addEventListener('drop', handleDrop);

    root.append(controls, split, outputActions, status);
    container.replaceChildren(root);

    return () => {
      formatBtn.removeEventListener('click', handleFormat);
      minifyBtn.removeEventListener('click', handleMinify);
      validateBtn.removeEventListener('click', handleValidate);
      sampleBtn.removeEventListener('click', handleSample);
      loadBtn.removeEventListener('click', handleLoadClick);
      fileInput.removeEventListener('change', handleFileChange);
      clearBtn.removeEventListener('click', handleClear);
      copyBtn.removeEventListener('click', handleCopy);
      downloadBtn.removeEventListener('click', handleDownload);
      inputArea.removeEventListener('dragover', handleDragOver);
      inputArea.removeEventListener('drop', handleDrop);
    };
  }
};
