import { copyToClipboard } from '../../../components/copy.js';

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
  'eyJzdWIiOiJ1c2VyXzEyMyIsIm5hbWUiOiJBbGljZSBEZXYiLCJyb2xlIjoiYWRtaW4iLCJpYXQiOjE3MDAwMDAwMDAsImV4cCI6MTk5OTk5OTk5OX0.' +
  'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';

function decodeBase64Url(segment) {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  if (!normalized || normalized.length % 4 === 1 || !/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) {
    throw new Error('Invalid Base64URL encoding.');
  }
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function formatDuration(ms) {
  const absSec = Math.floor(Math.abs(ms) / 1000);
  const days = Math.floor(absSec / 86400);
  const hours = Math.floor((absSec % 86400) / 3600);
  const mins = Math.floor((absSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m`;
  return `${absSec}s`;
}

function formatTimestamp(sec) {
  if (typeof sec !== 'number' || !Number.isFinite(sec)) return null;
  try {
    return new Date(sec * 1000).toLocaleString();
  } catch {
    return null;
  }
}

export default {
  id: 'jwt-decoder',
  name: 'JWT Decoder',
  category: 'developer',
  description: 'Decode JWT headers, payloads, and expiration claims locally.',
  keywords: ['jwt', 'token', 'json web token', 'decode', 'auth', 'claims', 'exp'],
  icon: '',
  render(container) {
    const root = document.createElement('div');
    root.className = 'stack';

    const note = document.createElement('div');
    note.className = 'alert';
    note.textContent =
      'Note: Signatures are not verified server-side. Decoding runs 100% locally in your browser.';

    const controls = document.createElement('div');
    controls.className = 'row';

    const sampleBtn = document.createElement('button');
    sampleBtn.type = 'button';
    sampleBtn.className = 'btn btn-secondary';
    sampleBtn.textContent = 'Sample JWT';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';

    controls.append(sampleBtn, clearBtn);

    const tokenField = document.createElement('div');
    tokenField.className = 'field';
    const tokenLabel = document.createElement('label');
    tokenLabel.className = 'field-label';
    tokenLabel.htmlFor = 'jwt-token-input';
    tokenLabel.textContent = 'Encoded JWT (header.payload.signature)';
    const tokenArea = document.createElement('textarea');
    tokenArea.id = 'jwt-token-input';
    tokenArea.className = 'textarea mono-area';
    tokenArea.style.minHeight = '120px';
    tokenArea.placeholder = 'Paste a JWT token here...';
    tokenArea.spellcheck = false;
    tokenField.append(tokenLabel, tokenArea);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');

    const claimsRow = document.createElement('div');
    claimsRow.className = 'row';
    claimsRow.hidden = true;

    const split = document.createElement('div');
    split.className = 'tool-split';

    const headerField = document.createElement('div');
    headerField.className = 'field';
    const headerTop = document.createElement('div');
    headerTop.className = 'results-header';
    const headerLabel = document.createElement('label');
    headerLabel.className = 'field-label';
    headerLabel.htmlFor = 'jwt-header-output';
    headerLabel.textContent = 'Header (JOSE)';
    const copyHeaderBtn = document.createElement('button');
    copyHeaderBtn.type = 'button';
    copyHeaderBtn.className = 'btn btn-ghost';
    copyHeaderBtn.textContent = 'Copy Header';
    headerTop.append(headerLabel, copyHeaderBtn);
    const headerArea = document.createElement('textarea');
    headerArea.id = 'jwt-header-output';
    headerArea.className = 'textarea mono-area';
    headerArea.style.minHeight = '180px';
    headerArea.readOnly = true;
    headerField.append(headerTop, headerArea);

    const payloadField = document.createElement('div');
    payloadField.className = 'field';
    const payloadTop = document.createElement('div');
    payloadTop.className = 'results-header';
    const payloadLabel = document.createElement('label');
    payloadLabel.className = 'field-label';
    payloadLabel.htmlFor = 'jwt-payload-output';
    payloadLabel.textContent = 'Payload (Claims)';
    const copyPayloadBtn = document.createElement('button');
    copyPayloadBtn.type = 'button';
    copyPayloadBtn.className = 'btn btn-ghost';
    copyPayloadBtn.textContent = 'Copy Payload';
    payloadTop.append(payloadLabel, copyPayloadBtn);
    const payloadArea = document.createElement('textarea');
    payloadArea.id = 'jwt-payload-output';
    payloadArea.className = 'textarea mono-area';
    payloadArea.style.minHeight = '180px';
    payloadArea.readOnly = true;
    payloadField.append(payloadTop, payloadArea);

    split.append(headerField, payloadField);

    const sigField = document.createElement('div');
    sigField.className = 'field';
    const sigTop = document.createElement('div');
    sigTop.className = 'results-header';
    const sigLabel = document.createElement('label');
    sigLabel.className = 'field-label';
    sigLabel.htmlFor = 'jwt-sig-output';
    sigLabel.textContent = 'Signature (Base64URL)';
    const copySigBtn = document.createElement('button');
    copySigBtn.type = 'button';
    copySigBtn.className = 'btn btn-ghost';
    copySigBtn.textContent = 'Copy Signature';
    sigTop.append(sigLabel, copySigBtn);
    const sigInput = document.createElement('input');
    sigInput.id = 'jwt-sig-output';
    sigInput.type = 'text';
    sigInput.className = 'input';
    sigInput.style.fontFamily = 'var(--font-mono)';
    sigInput.readOnly = true;
    sigField.append(sigTop, sigInput);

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

    function renderClaims(payload) {
      const badges = [];
      if (typeof payload.exp === 'number' && Number.isFinite(payload.exp)) {
        const diffMs = payload.exp * 1000 - Date.now();
        const expDate = formatTimestamp(payload.exp);
        const badge = document.createElement('span');
        badge.className = diffMs > 0 ? 'badge badge-pass' : 'badge badge-fail';
        badge.textContent = diffMs > 0
          ? `Valid · expires in ${formatDuration(diffMs)} (${expDate})`
          : `Expired ${formatDuration(diffMs)} ago (${expDate})`;
        badges.push(badge);
      }
      if (typeof payload.iat === 'number' && Number.isFinite(payload.iat)) {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = `Issued: ${formatTimestamp(payload.iat)}`;
        badges.push(badge);
      }
      if (typeof payload.nbf === 'number' && Number.isFinite(payload.nbf)) {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = `Not before: ${formatTimestamp(payload.nbf)}`;
        badges.push(badge);
      }

      if (badges.length === 0) {
        claimsRow.hidden = true;
        claimsRow.replaceChildren();
      } else {
        claimsRow.hidden = false;
        claimsRow.replaceChildren(...badges);
      }
    }

    function decode() {
      const raw = tokenArea.value.trim();
      if (!raw) {
        headerArea.value = '';
        payloadArea.value = '';
        sigInput.value = '';
        claimsRow.hidden = true;
        claimsRow.replaceChildren();
        setStatus('Paste a JWT token above to decode its header and payload.');
        return;
      }

      const parts = raw.split('.');
      if (parts.length !== 3) {
        headerArea.value = '';
        payloadArea.value = '';
        sigInput.value = '';
        claimsRow.hidden = true;
        setStatus(`Invalid JWT format: expected 3 dot-separated parts, found ${parts.length}.`, 'error');
        return;
      }

      try {
        const headerObj = JSON.parse(decodeBase64Url(parts[0]));
        const payloadObj = JSON.parse(decodeBase64Url(parts[1]));
        headerArea.value = JSON.stringify(headerObj, null, 2);
        payloadArea.value = JSON.stringify(payloadObj, null, 2);
        sigInput.value = parts[2] || '(unsigned)';
        renderClaims(payloadObj);
        const alg = headerObj.alg ? `alg: ${headerObj.alg}` : 'decoded';
        setStatus(`Decoded JWT (${alg}).`, 'success');
      } catch (err) {
        headerArea.value = '';
        payloadArea.value = '';
        sigInput.value = '';
        claimsRow.hidden = true;
        setStatus(`Could not decode JWT: ${(err && err.message) || 'Malformed token.'}`, 'error');
      }
    }

    function handleSample() {
      tokenArea.value = SAMPLE_JWT;
      decode();
    }

    function handleClear() {
      tokenArea.value = '';
      decode();
      tokenArea.focus();
    }

    const handleCopyHeader = () => copyToClipboard(headerArea.value, { emptyMessage: 'Decode a JWT first.' });
    const handleCopyPayload = () => copyToClipboard(payloadArea.value, { emptyMessage: 'Decode a JWT first.' });
    const handleCopySig = () => copyToClipboard(sigInput.value, { emptyMessage: 'Decode a JWT first.' });

    tokenArea.addEventListener('input', decode);
    sampleBtn.addEventListener('click', handleSample);
    clearBtn.addEventListener('click', handleClear);
    copyHeaderBtn.addEventListener('click', handleCopyHeader);
    copyPayloadBtn.addEventListener('click', handleCopyPayload);
    copySigBtn.addEventListener('click', handleCopySig);

    root.append(note, controls, tokenField, status, claimsRow, split, sigField);
    container.replaceChildren(root);
    decode();

    return () => {
      tokenArea.removeEventListener('input', decode);
      sampleBtn.removeEventListener('click', handleSample);
      clearBtn.removeEventListener('click', handleClear);
      copyHeaderBtn.removeEventListener('click', handleCopyHeader);
      copyPayloadBtn.removeEventListener('click', handleCopyPayload);
      copySigBtn.removeEventListener('click', handleCopySig);
    };
  }
};
