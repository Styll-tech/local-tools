import { copyToClipboard } from '../../../components/copy.js';
import { downloadBlob } from '../../../components/download.js';
import { createDropzone } from '../../../components/dropzone.js';
import { showToast } from '../../../components/toast.js';

const MAX_FILE_BYTES = 10 * 1024 * 1024;

function bytesToBase64(bytes, urlSafe = false) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  let encoded = btoa(binary);
  if (urlSafe) {
    encoded = encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return encoded;
}

function base64ToBytes(input) {
  const cleaned = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!cleaned) {
    throw new Error('Please enter Base64 text to decode.');
  }
  if (cleaned.length % 4 === 1 || !/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned)) {
    throw new Error('Invalid Base64 characters or length.');
  }
  const padded = cleaned.padEnd(cleaned.length + ((4 - (cleaned.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export default {
  id: 'base64',
  name: 'Base64 Encoder / Decoder',
  category: 'developer',
  description: 'Encode and decode UTF-8 text or files to Base64 locally.',
  keywords: ['base64', 'encode', 'decode', 'utf8', 'data url', 'binary'],
  icon: 'B64',
  render(container) {
    const root = document.createElement('div');
    root.className = 'stack';

    const controls = document.createElement('div');
    controls.className = 'row';

    const encodeBtn = document.createElement('button');
    encodeBtn.type = 'button';
    encodeBtn.className = 'btn btn-primary';
    encodeBtn.textContent = 'Encode';

    const decodeBtn = document.createElement('button');
    decodeBtn.type = 'button';
    decodeBtn.className = 'btn btn-secondary';
    decodeBtn.textContent = 'Decode';

    const swapBtn = document.createElement('button');
    swapBtn.type = 'button';
    swapBtn.className = 'btn btn-ghost';
    swapBtn.textContent = 'Swap';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';

    const urlSafeLabel = document.createElement('label');
    urlSafeLabel.className = 'check-option';
    const urlSafeCheck = document.createElement('input');
    urlSafeCheck.type = 'checkbox';
    const urlSafeText = document.createElement('span');
    urlSafeText.textContent = 'URL-safe (- / _)';
    urlSafeLabel.append(urlSafeCheck, urlSafeText);

    controls.append(encodeBtn, decodeBtn, swapBtn, clearBtn, urlSafeLabel);

    const split = document.createElement('div');
    split.className = 'tool-split';

    const inputField = document.createElement('div');
    inputField.className = 'field';
    const inputLabel = document.createElement('label');
    inputLabel.className = 'field-label';
    inputLabel.htmlFor = 'b64-input';
    inputLabel.textContent = 'Input';
    const inputArea = document.createElement('textarea');
    inputArea.id = 'b64-input';
    inputArea.className = 'textarea mono-area';
    inputArea.placeholder = 'Enter plain text to encode or Base64 to decode...';
    inputArea.spellcheck = false;
    inputField.append(inputLabel, inputArea);

    const outputField = document.createElement('div');
    outputField.className = 'field';
    const outputLabel = document.createElement('label');
    outputLabel.className = 'field-label';
    outputLabel.htmlFor = 'b64-output';
    outputLabel.textContent = 'Output';
    const outputArea = document.createElement('textarea');
    outputArea.id = 'b64-output';
    outputArea.className = 'textarea mono-area';
    outputArea.readOnly = true;
    outputArea.placeholder = 'Result appears here...';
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
    downloadBtn.textContent = 'Download .txt';

    outputActions.append(copyBtn, downloadBtn);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Enter text above or drop a file below to convert to Base64.';

    const fileSection = document.createElement('div');
    fileSection.className = 'section-divider stack';

    const fileHeader = document.createElement('div');
    fileHeader.className = 'row';

    const fileTitle = document.createElement('h2');
    fileTitle.className = 'category-title';
    fileTitle.textContent = 'File to Base64';

    const dataUrlLabel = document.createElement('label');
    dataUrlLabel.className = 'check-option';
    const dataUrlCheck = document.createElement('input');
    dataUrlCheck.type = 'checkbox';
    const dataUrlText = document.createElement('span');
    dataUrlText.textContent = 'Include Data URL prefix';
    dataUrlLabel.append(dataUrlCheck, dataUrlText);

    fileHeader.append(fileTitle, dataUrlLabel);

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

    const dropzone = createDropzone({
      multiple: false,
      maxSizeBytes: MAX_FILE_BYTES,
      label: 'Drop any file here to encode as Base64 (max 10 MB)',
      hint: 'Processed 100% locally in your browser',
      buttonText: 'Choose file',
      async onFiles(files) {
        const file = files[0];
        if (!file) return;
        try {
          const buffer = await file.arrayBuffer();
          const bytes = new Uint8Array(buffer);
          const b64 = bytesToBase64(bytes, !dataUrlCheck.checked && urlSafeCheck.checked);
          const mime = file.type || 'application/octet-stream';
          outputArea.value = dataUrlCheck.checked ? `data:${mime};base64,${b64}` : b64;
          setStatus(`Encoded "${file.name}" (${bytes.length} bytes) to Base64.`, 'success');
        } catch {
          setStatus('Could not read the selected file.', 'error');
        }
      },
      onError(message) {
        setStatus(message, 'error');
      }
    });

    fileSection.append(fileHeader, dropzone.element);

    function handleEncode() {
      const raw = inputArea.value;
      if (!raw) {
        setStatus('Please enter text to encode.', 'error');
        inputArea.focus();
        return;
      }
      try {
        const bytes = new TextEncoder().encode(raw);
        const encoded = bytesToBase64(bytes, urlSafeCheck.checked);
        outputArea.value = encoded;
        setStatus(`Encoded ${bytes.length} UTF-8 bytes to Base64 (${encoded.length} chars).`, 'success');
      } catch {
        setStatus('Could not encode the input text.', 'error');
      }
    }

    function handleDecode() {
      const raw = inputArea.value;
      if (!raw.trim()) {
        setStatus('Please enter Base64 text to decode.', 'error');
        inputArea.focus();
        return;
      }
      try {
        const stripped = raw.trim().replace(/^data:[^;]+;base64,/i, '');
        const bytes = base64ToBytes(stripped);
        const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        outputArea.value = decoded;
        setStatus(`Decoded ${bytes.length} bytes to UTF-8 text.`, 'success');
      } catch (err) {
        const msg = err instanceof TypeError
          ? 'Decoded bytes are not valid UTF-8 text.'
          : (err && err.message) || 'Invalid Base64 input.';
        setStatus(msg, 'error');
      }
    }

    function handleSwap() {
      if (!outputArea.value) return;
      inputArea.value = outputArea.value;
      outputArea.value = '';
      setStatus('Moved output into input.');
      inputArea.focus();
    }

    function handleClear() {
      inputArea.value = '';
      outputArea.value = '';
      dropzone.clearError();
      setStatus('Cleared.');
      inputArea.focus();
    }

    function handleCopy() {
      copyToClipboard(outputArea.value, {
        emptyMessage: 'Nothing to copy yet.'
      });
    }

    function handleDownload() {
      if (!outputArea.value) {
        showToast('Nothing to download yet.', 'warning');
        return;
      }
      downloadBlob(new Blob([outputArea.value], { type: 'text/plain;charset=utf-8' }), 'base64-output.txt');
    }

    encodeBtn.addEventListener('click', handleEncode);
    decodeBtn.addEventListener('click', handleDecode);
    swapBtn.addEventListener('click', handleSwap);
    clearBtn.addEventListener('click', handleClear);
    copyBtn.addEventListener('click', handleCopy);
    downloadBtn.addEventListener('click', handleDownload);

    root.append(controls, split, outputActions, status, fileSection);
    container.replaceChildren(root);

    return () => {
      encodeBtn.removeEventListener('click', handleEncode);
      decodeBtn.removeEventListener('click', handleDecode);
      swapBtn.removeEventListener('click', handleSwap);
      clearBtn.removeEventListener('click', handleClear);
      copyBtn.removeEventListener('click', handleCopy);
      downloadBtn.removeEventListener('click', handleDownload);
      dropzone.destroy();
    };
  }
};
