import { copyToClipboard } from '../../../components/copy.js';

export default {
  id: 'url-encoder',
  name: 'URL Encoder / Decoder',
  category: 'developer',
  description: 'Encode, decode, and parse URLs and query parameters.',
  keywords: ['url', 'encode', 'decode', 'uri', 'percent', 'query', 'params'],
  icon: '%20',
  render(container) {
    const root = document.createElement('div');
    root.className = 'stack';

    const controls = document.createElement('div');
    controls.className = 'row';

    const modeSelect = document.createElement('select');
    modeSelect.className = 'select';
    modeSelect.style.width = 'auto';
    modeSelect.setAttribute('aria-label', 'Encoding mode');
    modeSelect.innerHTML = `
      <option value="component" selected>Component (encodeURIComponent)</option>
      <option value="full">Full URL (encodeURI)</option>
    `;

    const plusLabel = document.createElement('label');
    plusLabel.className = 'check-option';
    const plusCheck = document.createElement('input');
    plusCheck.type = 'checkbox';
    const plusText = document.createElement('span');
    plusText.textContent = 'Use + for spaces';
    plusLabel.append(plusCheck, plusText);

    const encodeBtn = document.createElement('button');
    encodeBtn.type = 'button';
    encodeBtn.className = 'btn btn-primary';
    encodeBtn.textContent = 'Encode';

    const decodeBtn = document.createElement('button');
    decodeBtn.type = 'button';
    decodeBtn.className = 'btn btn-secondary';
    decodeBtn.textContent = 'Decode';

    const parseBtn = document.createElement('button');
    parseBtn.type = 'button';
    parseBtn.className = 'btn btn-secondary';
    parseBtn.textContent = 'Parse URL';

    const swapBtn = document.createElement('button');
    swapBtn.type = 'button';
    swapBtn.className = 'btn btn-ghost';
    swapBtn.textContent = 'Swap';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';

    controls.append(modeSelect, plusLabel, encodeBtn, decodeBtn, parseBtn, swapBtn, clearBtn);

    const split = document.createElement('div');
    split.className = 'tool-split';

    const inputField = document.createElement('div');
    inputField.className = 'field';
    const inputLabel = document.createElement('label');
    inputLabel.className = 'field-label';
    inputLabel.htmlFor = 'url-input';
    inputLabel.textContent = 'Input';
    const inputArea = document.createElement('textarea');
    inputArea.id = 'url-input';
    inputArea.className = 'textarea mono-area';
    inputArea.placeholder = 'https://example.com/search?q=hello world&tag=dev';
    inputArea.spellcheck = false;
    inputField.append(inputLabel, inputArea);

    const outputField = document.createElement('div');
    outputField.className = 'field';
    const outputLabel = document.createElement('label');
    outputLabel.className = 'field-label';
    outputLabel.htmlFor = 'url-output';
    outputLabel.textContent = 'Output';
    const outputArea = document.createElement('textarea');
    outputArea.id = 'url-output';
    outputArea.className = 'textarea mono-area';
    outputArea.readOnly = true;
    outputArea.placeholder = 'Encoded or decoded result appears here...';
    outputArea.spellcheck = false;
    outputField.append(outputLabel, outputArea);

    split.append(inputField, outputField);

    const actions = document.createElement('div');
    actions.className = 'row';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-secondary';
    copyBtn.textContent = 'Copy Output';
    actions.appendChild(copyBtn);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Enter text or a URL above, then choose Encode, Decode, or Parse URL.';

    const parsedBox = document.createElement('div');
    parsedBox.className = 'stack';
    parsedBox.hidden = true;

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

    function renderParsedUrl(urlObj) {
      const list = document.createElement('div');
      list.className = 'kv-list';

      const rows = [
        ['Protocol', urlObj.protocol],
        ['Host', urlObj.host],
        ['Pathname', urlObj.pathname],
        ['Hash', urlObj.hash || '(none)']
      ];

      for (const [key, val] of urlObj.searchParams.entries()) {
        rows.push([`param: ${key}`, val]);
      }

      for (const [k, v] of rows) {
        const row = document.createElement('div');
        row.className = 'kv-row';
        const keyEl = document.createElement('span');
        keyEl.className = 'kv-key muted';
        keyEl.textContent = k;
        const valEl = document.createElement('span');
        valEl.className = 'kv-val';
        valEl.textContent = v;
        row.append(keyEl, valEl);
        list.appendChild(row);
      }

      const heading = document.createElement('h2');
      heading.className = 'category-title';
      heading.textContent = 'Parsed URL Parts';

      parsedBox.replaceChildren(heading, list);
      parsedBox.hidden = false;
    }

    function handleEncode() {
      const raw = inputArea.value;
      if (!raw) {
        setStatus('Please enter text or a URL to encode.', 'error');
        inputArea.focus();
        return;
      }
      parsedBox.hidden = true;
      let encoded = modeSelect.value === 'full' ? encodeURI(raw) : encodeURIComponent(raw);
      if (plusCheck.checked) {
        encoded = encoded.replace(/%20/g, '+');
      }
      outputArea.value = encoded;
      setStatus(`Encoded (${encoded.length} chars).`, 'success');
    }

    function handleDecode() {
      const raw = inputArea.value;
      if (!raw) {
        setStatus('Please enter an encoded string to decode.', 'error');
        inputArea.focus();
        return;
      }
      parsedBox.hidden = true;
      try {
        const prepared = plusCheck.checked ? raw.replace(/\+/g, ' ') : raw;
        const decoded = modeSelect.value === 'full' ? decodeURI(prepared) : decodeURIComponent(prepared);
        outputArea.value = decoded;
        setStatus(`Decoded (${decoded.length} chars).`, 'success');
      } catch {
        setStatus('Invalid URL encoding: malformed % sequence.', 'error');
      }
    }

    function handleParse() {
      const raw = inputArea.value.trim();
      if (!raw) {
        setStatus('Please enter a full URL to parse.', 'error');
        inputArea.focus();
        return;
      }
      try {
        const urlObj = new URL(raw);
        renderParsedUrl(urlObj);
        setStatus(`Parsed URL (${Array.from(urlObj.searchParams.keys()).length} query params).`, 'success');
      } catch {
        parsedBox.hidden = true;
        setStatus('Enter a valid full URL (for example, https://example.com/path?a=1).', 'error');
      }
    }

    function handleSwap() {
      if (!outputArea.value) return;
      inputArea.value = outputArea.value;
      outputArea.value = '';
      parsedBox.hidden = true;
      setStatus('Moved output into input.');
      inputArea.focus();
    }

    function handleClear() {
      inputArea.value = '';
      outputArea.value = '';
      parsedBox.hidden = true;
      parsedBox.replaceChildren();
      setStatus('Cleared.');
      inputArea.focus();
    }

    function handleCopy() {
      copyToClipboard(outputArea.value, {
        emptyMessage: 'Nothing to copy yet.'
      });
    }

    encodeBtn.addEventListener('click', handleEncode);
    decodeBtn.addEventListener('click', handleDecode);
    parseBtn.addEventListener('click', handleParse);
    swapBtn.addEventListener('click', handleSwap);
    clearBtn.addEventListener('click', handleClear);
    copyBtn.addEventListener('click', handleCopy);

    root.append(controls, split, actions, status, parsedBox);
    container.replaceChildren(root);

    return () => {
      encodeBtn.removeEventListener('click', handleEncode);
      decodeBtn.removeEventListener('click', handleDecode);
      parseBtn.removeEventListener('click', handleParse);
      swapBtn.removeEventListener('click', handleSwap);
      clearBtn.removeEventListener('click', handleClear);
      copyBtn.removeEventListener('click', handleCopy);
    };
  }
};
