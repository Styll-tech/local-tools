import { copyToClipboard } from '../../../components/copy.js';

const SAMPLE_A = `const config = {
  mode: "dark",
  uploads: false,
  port: 8080
};`;

const SAMPLE_B = `const config = {
  mode: "light",
  uploads: false,
  offline: true,
  port: 3000
};`;

function computeLineDiff(linesA, linesB, { ignoreCase = false, ignoreWhitespace = false } = {}) {
  const norm = (line) => {
    let s = line;
    if (ignoreWhitespace) s = s.trim().replace(/\s+/g, ' ');
    if (ignoreCase) s = s.toLowerCase();
    return s;
  };

  const n = linesA.length;
  const m = linesB.length;

  // Guard against huge inputs causing O(n*m) memory spikes
  if (n * m > 250000) {
    const ops = [];
    const maxLen = Math.max(n, m);
    for (let i = 0; i < maxLen; i += 1) {
      const a = i < n ? linesA[i] : null;
      const b = i < m ? linesB[i] : null;
      if (a !== null && b !== null && norm(a) === norm(b)) {
        ops.push({ type: 'ctx', text: b });
      } else {
        if (a !== null) ops.push({ type: 'del', text: a });
        if (b !== null) ops.push({ type: 'add', text: b });
      }
    }
    return ops;
  }

  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    const na = norm(linesA[i]);
    for (let j = m - 1; j >= 0; j -= 1) {
      if (na === norm(linesB[j])) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (norm(linesA[i]) === norm(linesB[j])) {
      ops.push({ type: 'ctx', text: linesB[j] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: 'del', text: linesA[i] });
      i += 1;
    } else {
      ops.push({ type: 'add', text: linesB[j] });
      j += 1;
    }
  }
  while (i < n) {
    ops.push({ type: 'del', text: linesA[i] });
    i += 1;
  }
  while (j < m) {
    ops.push({ type: 'add', text: linesB[j] });
    j += 1;
  }
  return ops;
}

function countWords(text) {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export default {
  id: 'diff-checker',
  name: 'Diff Checker',
  category: 'text',
  description: 'Compare two texts line by line with added and removed highlights.',
  keywords: ['diff', 'compare', 'text', 'changes', 'merge', 'lines'],
  icon: '',
  render(container) {
    let lastUnifiedDiff = '';

    const root = document.createElement('div');
    root.className = 'stack';

    const controls = document.createElement('div');
    controls.className = 'row';

    const wsLabel = document.createElement('label');
    wsLabel.className = 'check-option';
    const wsCheck = document.createElement('input');
    wsCheck.type = 'checkbox';
    const wsText = document.createElement('span');
    wsText.textContent = 'Ignore whitespace';
    wsLabel.append(wsCheck, wsText);

    const caseLabel = document.createElement('label');
    caseLabel.className = 'check-option';
    const caseCheck = document.createElement('input');
    caseCheck.type = 'checkbox';
    const caseText = document.createElement('span');
    caseText.textContent = 'Ignore case';
    caseLabel.append(caseCheck, caseText);

    const swapBtn = document.createElement('button');
    swapBtn.type = 'button';
    swapBtn.className = 'btn btn-secondary';
    swapBtn.textContent = 'Swap';

    const sampleBtn = document.createElement('button');
    sampleBtn.type = 'button';
    sampleBtn.className = 'btn btn-secondary';
    sampleBtn.textContent = 'Sample';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-secondary';
    copyBtn.textContent = 'Copy Diff';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';

    controls.append(wsLabel, caseLabel, swapBtn, sampleBtn, copyBtn, clearBtn);

    const split = document.createElement('div');
    split.className = 'tool-split';

    const leftField = document.createElement('div');
    leftField.className = 'field';
    const leftLabel = document.createElement('label');
    leftLabel.className = 'field-label';
    leftLabel.htmlFor = 'diff-left-input';
    leftLabel.textContent = 'Original Text';
    const leftArea = document.createElement('textarea');
    leftArea.id = 'diff-left-input';
    leftArea.className = 'textarea mono-area';
    leftArea.placeholder = 'Paste original text...';
    leftArea.spellcheck = false;
    leftField.append(leftLabel, leftArea);

    const rightField = document.createElement('div');
    rightField.className = 'field';
    const rightLabel = document.createElement('label');
    rightLabel.className = 'field-label';
    rightLabel.htmlFor = 'diff-right-input';
    rightLabel.textContent = 'Modified Text';
    const rightArea = document.createElement('textarea');
    rightArea.id = 'diff-right-input';
    rightArea.className = 'textarea mono-area';
    rightArea.placeholder = 'Paste modified text...';
    rightArea.spellcheck = false;
    rightField.append(rightLabel, rightArea);

    split.append(leftField, rightField);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');

    const diffView = document.createElement('div');
    diffView.className = 'diff-view';
    diffView.setAttribute('aria-label', 'Line diff output');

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

    function updateDiff() {
      const a = leftArea.value;
      const b = rightArea.value;

      if (!a && !b) {
        lastUnifiedDiff = '';
        const empty = document.createElement('div');
        empty.className = 'diff-line diff-line-ctx';
        empty.textContent = 'Enter text in both boxes above to compare differences.';
        diffView.replaceChildren(empty);
        setStatus('Ready. Paste original and modified text above.');
        return;
      }

      const linesA = a === '' ? [] : a.split(/\r?\n/);
      const linesB = b === '' ? [] : b.split(/\r?\n/);
      const ops = computeLineDiff(linesA, linesB, {
        ignoreCase: caseCheck.checked,
        ignoreWhitespace: wsCheck.checked
      });

      let addedLines = 0;
      let removedLines = 0;
      let addedWords = 0;
      let removedWords = 0;
      const unifiedLines = [];
      const frag = document.createDocumentFragment();

      for (const op of ops) {
        const row = document.createElement('div');
        const prefix = document.createElement('span');
        prefix.className = 'diff-prefix';
        const text = document.createElement('span');
        text.textContent = op.text;

        if (op.type === 'add') {
          addedLines += 1;
          addedWords += countWords(op.text);
          row.className = 'diff-line diff-line-add';
          prefix.textContent = '+';
          unifiedLines.push(`+ ${op.text}`);
        } else if (op.type === 'del') {
          removedLines += 1;
          removedWords += countWords(op.text);
          row.className = 'diff-line diff-line-del';
          prefix.textContent = '-';
          unifiedLines.push(`- ${op.text}`);
        } else {
          row.className = 'diff-line diff-line-ctx';
          prefix.textContent = ' ';
          unifiedLines.push(`  ${op.text}`);
        }

        row.append(prefix, text);
        frag.appendChild(row);
      }

      lastUnifiedDiff = unifiedLines.join('\n');
      diffView.replaceChildren(frag);

      if (addedLines === 0 && removedLines === 0) {
        setStatus('No differences found — both texts match.', 'success');
      } else {
        setStatus(
          `+${addedLines} added (${addedWords} words) · -${removedLines} removed (${removedWords} words).`,
          'success'
        );
      }
    }

    function handleSwap() {
      const tmp = leftArea.value;
      leftArea.value = rightArea.value;
      rightArea.value = tmp;
      updateDiff();
    }

    function handleSample() {
      leftArea.value = SAMPLE_A;
      rightArea.value = SAMPLE_B;
      updateDiff();
    }

    function handleCopy() {
      copyToClipboard(lastUnifiedDiff, {
        emptyMessage: 'Enter text to compare before copying diff.'
      });
    }

    function handleClear() {
      leftArea.value = '';
      rightArea.value = '';
      updateDiff();
      leftArea.focus();
    }

    leftArea.addEventListener('input', updateDiff);
    rightArea.addEventListener('input', updateDiff);
    wsCheck.addEventListener('change', updateDiff);
    caseCheck.addEventListener('change', updateDiff);
    swapBtn.addEventListener('click', handleSwap);
    sampleBtn.addEventListener('click', handleSample);
    copyBtn.addEventListener('click', handleCopy);
    clearBtn.addEventListener('click', handleClear);

    root.append(controls, split, status, diffView);
    container.replaceChildren(root);
    updateDiff();

    return () => {
      leftArea.removeEventListener('input', updateDiff);
      rightArea.removeEventListener('input', updateDiff);
      wsCheck.removeEventListener('change', updateDiff);
      caseCheck.removeEventListener('change', updateDiff);
      swapBtn.removeEventListener('click', handleSwap);
      sampleBtn.removeEventListener('click', handleSample);
      copyBtn.removeEventListener('click', handleCopy);
      clearBtn.removeEventListener('click', handleClear);
    };
  }
};
