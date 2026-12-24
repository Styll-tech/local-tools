import { copyToClipboard } from '../../../components/copy.js';
import { createProgress } from '../../../components/progress.js';

const SETS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.<>?'
};

const AMBIGUOUS = new Set(['0', 'O', '1', 'l', 'I']);

function randomInt(max) {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % max;
}

function buildPassword(length, activeSets) {
  const pool = activeSets.join('');
  const chars = [];

  for (const set of activeSets) {
    if (chars.length < length) {
      chars.push(set[randomInt(set.length)]);
    }
  }

  while (chars.length < length) {
    chars.push(pool[randomInt(pool.length)]);
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

function evaluateStrength(password) {
  if (!password) {
    return { score: 0, label: 'Empty', bits: 0 };
  }

  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^A-Za-z0-9]/.test(password)) poolSize += 28;

  const bits = Math.round(password.length * Math.log2(Math.max(poolSize, 1)));
  const score = Math.min(100, Math.round((bits / 96) * 100));

  let label = 'Very Weak';
  if (bits >= 80) label = 'Very Strong';
  else if (bits >= 60) label = 'Strong';
  else if (bits >= 40) label = 'Fair';
  else if (bits >= 25) label = 'Weak';

  return { score, label, bits };
}

export default {
  id: 'password-generator',
  name: 'Password Generator',
  category: 'utilities',
  description: 'Generate strong random passwords and check password strength.',
  keywords: ['password', 'generator', 'strength', 'random', 'security', 'entropy'],
  icon: '***',
  render(container) {
    const root = document.createElement('div');
    root.className = 'stack';

    const primaryField = document.createElement('div');
    primaryField.className = 'field';

    const primaryLabel = document.createElement('label');
    primaryLabel.className = 'field-label';
    primaryLabel.htmlFor = 'pw-primary-input';
    primaryLabel.textContent = 'Generated password (or type any password to check strength)';

    const primaryRow = document.createElement('div');
    primaryRow.className = 'home-search-row';

    const primaryWrap = document.createElement('div');
    primaryWrap.className = 'search-input-wrap';

    const primaryInput = document.createElement('input');
    primaryInput.id = 'pw-primary-input';
    primaryInput.type = 'text';
    primaryInput.className = 'input';
    primaryInput.style.fontFamily = 'var(--font-mono)';
    primaryInput.autocomplete = 'off';
    primaryInput.spellcheck = false;
    primaryWrap.appendChild(primaryInput);

    const generateBtn = document.createElement('button');
    generateBtn.type = 'button';
    generateBtn.className = 'btn btn-primary';
    generateBtn.textContent = 'Generate';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-secondary';
    copyBtn.textContent = 'Copy';

    primaryRow.append(primaryWrap, generateBtn, copyBtn);
    primaryField.append(primaryLabel, primaryRow);

    const strengthBar = createProgress({ label: 'Strength: —', value: 0 });

    const lengthField = document.createElement('div');
    lengthField.className = 'field';

    const lengthHeader = document.createElement('div');
    lengthHeader.className = 'progress-header';

    const lengthLabel = document.createElement('label');
    lengthLabel.className = 'field-label';
    lengthLabel.htmlFor = 'pw-length-range';
    lengthLabel.textContent = 'Length';

    const lengthValue = document.createElement('span');
    lengthValue.className = 'progress-percent';
    lengthValue.textContent = '16 chars';

    lengthHeader.append(lengthLabel, lengthValue);

    const lengthRange = document.createElement('input');
    lengthRange.id = 'pw-length-range';
    lengthRange.type = 'range';
    lengthRange.className = 'range-input';
    lengthRange.min = '6';
    lengthRange.max = '128';
    lengthRange.value = '16';

    lengthField.append(lengthHeader, lengthRange);

    const optionsGrid = document.createElement('div');
    optionsGrid.className = 'control-grid';

    function makeCheck(labelText, checked = true) {
      const label = document.createElement('label');
      label.className = 'check-option';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = checked;
      const span = document.createElement('span');
      span.textContent = labelText;
      label.append(input, span);
      return { label, input };
    }

    const upperOpt = makeCheck('Uppercase (A-Z)', true);
    const lowerOpt = makeCheck('Lowercase (a-z)', true);
    const numOpt = makeCheck('Numbers (0-9)', true);
    const symOpt = makeCheck('Symbols (!@#$...)', true);
    const ambigOpt = makeCheck('Exclude ambiguous (0O1lI)', false);

    const countWrap = document.createElement('div');
    countWrap.className = 'field';
    const countLabel = document.createElement('label');
    countLabel.className = 'field-label';
    countLabel.htmlFor = 'pw-count-input';
    countLabel.textContent = 'Batch count (1–10)';
    const countInput = document.createElement('input');
    countInput.id = 'pw-count-input';
    countInput.type = 'number';
    countInput.className = 'input';
    countInput.min = '1';
    countInput.max = '10';
    countInput.value = '1';
    countWrap.append(countLabel, countInput);

    optionsGrid.append(
      upperOpt.label,
      lowerOpt.label,
      numOpt.label,
      symOpt.label,
      ambigOpt.label,
      countWrap
    );

    const batchField = document.createElement('div');
    batchField.className = 'field';
    batchField.hidden = true;

    const batchLabel = document.createElement('label');
    batchLabel.className = 'field-label';
    batchLabel.htmlFor = 'pw-batch-output';
    batchLabel.textContent = 'Generated batch';

    const batchArea = document.createElement('textarea');
    batchArea.id = 'pw-batch-output';
    batchArea.className = 'textarea mono-area';
    batchArea.style.minHeight = '140px';
    batchArea.readOnly = true;

    const copyBatchBtn = document.createElement('button');
    copyBatchBtn.type = 'button';
    copyBatchBtn.className = 'btn btn-secondary';
    copyBatchBtn.textContent = 'Copy All';

    const batchActions = document.createElement('div');
    batchActions.className = 'row';
    batchActions.appendChild(copyBatchBtn);

    batchField.append(batchLabel, batchArea, batchActions);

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

    function updateStrength() {
      const { score, label, bits } = evaluateStrength(primaryInput.value);
      strengthBar.setProgress(score, `Strength: ${label} (~${bits} bits)`);
    }

    function getActiveSets() {
      const rawSets = [];
      if (upperOpt.input.checked) rawSets.push(SETS.upper);
      if (lowerOpt.input.checked) rawSets.push(SETS.lower);
      if (numOpt.input.checked) rawSets.push(SETS.numbers);
      if (symOpt.input.checked) rawSets.push(SETS.symbols);

      if (!ambigOpt.input.checked) return rawSets;

      return rawSets
        .map((set) => [...set].filter((ch) => !AMBIGUOUS.has(ch)).join(''))
        .filter((set) => set.length > 0);
    }

    function generate() {
      const activeSets = getActiveSets();
      if (activeSets.length === 0) {
        setStatus('Select at least one character type.', 'error');
        return;
      }

      const length = Math.min(128, Math.max(6, Number(lengthRange.value) || 16));
      lengthRange.value = String(length);
      lengthValue.textContent = `${length} chars`;

      const count = Number(countInput.value);
      if (!Number.isInteger(count) || count < 1 || count > 10) {
        setStatus('Enter a batch count between 1 and 10.', 'error');
        return;
      }

      const list = [];
      for (let i = 0; i < count; i += 1) {
        list.push(buildPassword(length, activeSets));
      }

      primaryInput.value = list[0];
      updateStrength();

      if (count > 1) {
        batchArea.value = list.join('\n');
        batchField.hidden = false;
      } else {
        batchArea.value = '';
        batchField.hidden = true;
      }

      setStatus(`Generated ${count === 1 ? '1 password' : `${count} passwords`} locally using Web Crypto.`, 'success');
    }

    function handleRangeInput() {
      lengthValue.textContent = `${lengthRange.value} chars`;
      generate();
    }

    function handleCopyPrimary() {
      copyToClipboard(primaryInput.value, {
        emptyMessage: 'Generate or enter a password first.'
      });
    }

    function handleCopyBatch() {
      copyToClipboard(batchArea.value, {
        emptyMessage: 'No batch passwords to copy.'
      });
    }

    generateBtn.addEventListener('click', generate);
    copyBtn.addEventListener('click', handleCopyPrimary);
    copyBatchBtn.addEventListener('click', handleCopyBatch);
    primaryInput.addEventListener('input', updateStrength);
    lengthRange.addEventListener('input', handleRangeInput);
    upperOpt.input.addEventListener('change', generate);
    lowerOpt.input.addEventListener('change', generate);
    numOpt.input.addEventListener('change', generate);
    symOpt.input.addEventListener('change', generate);
    ambigOpt.input.addEventListener('change', generate);
    countInput.addEventListener('change', generate);

    root.append(primaryField, strengthBar.element, lengthField, optionsGrid, batchField, status);
    container.replaceChildren(root);
    generate();

    return () => {
      generateBtn.removeEventListener('click', generate);
      copyBtn.removeEventListener('click', handleCopyPrimary);
      copyBatchBtn.removeEventListener('click', handleCopyBatch);
      primaryInput.removeEventListener('input', updateStrength);
      lengthRange.removeEventListener('input', handleRangeInput);
      upperOpt.input.removeEventListener('change', generate);
      lowerOpt.input.removeEventListener('change', generate);
      numOpt.input.removeEventListener('change', generate);
      symOpt.input.removeEventListener('change', generate);
      ambigOpt.input.removeEventListener('change', generate);
      countInput.removeEventListener('change', generate);
      strengthBar.destroy();
    };
  }
};
