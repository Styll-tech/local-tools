import { copyToClipboard } from '../../../components/copy.js';
import { downloadBlob } from '../../../components/download.js';
import { showToast } from '../../../components/toast.js';

function computeStats(text) {
  const chars = text.length;
  const charsNoSpaces = text.replace(/\s/g, '').length;
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const lines = text === '' ? 0 : text.split(/\r\n|\r|\n/).length;
  const sentences = trimmed ? trimmed.split(/[.!?]+(?:\s|$)/).filter((s) => s.trim().length > 0).length : 0;
  const minutes = words / 200;
  let readingTime = '0 sec';
  if (words > 0) {
    readingTime = minutes < 1 ? `${Math.max(1, Math.round(minutes * 60))} sec` : `${Math.ceil(minutes)} min`;
  }
  return { words, chars, charsNoSpaces, lines, sentences, readingTime };
}

function toTitleCase(text) {
  return text.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

function toSentenceCase(text) {
  return text.toLowerCase().replace(/(^\s*[a-z]|[.!?]\s+[a-z])/g, (m) => m.toUpperCase());
}

function splitWords(text) {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function toCamelCase(text) {
  return text
    .split(/\r?\n/)
    .map((line) => {
      const words = splitWords(line);
      if (words.length === 0) return '';
      return words
        .map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()))
        .join('');
    })
    .join('\n');
}

function toSnakeCase(text) {
  return text
    .split(/\r?\n/)
    .map((line) => splitWords(line).map((w) => w.toLowerCase()).join('_'))
    .join('\n');
}

function toSlug(text) {
  return text
    .split(/\r?\n/)
    .map((line) =>
      line
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
    )
    .join('\n');
}

export default {
  id: 'text-utilities',
  name: 'Text Utilities',
  category: 'text',
  description: 'Count words and reading time, convert case, sort lines, and find/replace.',
  keywords: ['text', 'word count', 'character count', 'case', 'slug', 'sort', 'duplicates', 'find', 'replace', 'reading time'],
  icon: 'TXT',
  render(container) {
    let previousText = null;

    const root = document.createElement('div');
    root.className = 'stack';

    const statsGrid = document.createElement('div');
    statsGrid.className = 'stats-grid';

    const statDefs = [
      ['words', 'Words'],
      ['chars', 'Characters'],
      ['charsNoSpaces', 'No spaces'],
      ['lines', 'Lines'],
      ['sentences', 'Sentences'],
      ['readingTime', 'Read time']
    ];
    const statEls = {};
    for (const [key, label] of statDefs) {
      const card = document.createElement('div');
      card.className = 'stat-card';
      const val = document.createElement('span');
      val.className = 'stat-value';
      val.textContent = '0';
      const lbl = document.createElement('span');
      lbl.className = 'stat-label muted';
      lbl.textContent = label;
      card.append(val, lbl);
      statsGrid.appendChild(card);
      statEls[key] = val;
    }

    const textField = document.createElement('div');
    textField.className = 'field';
    const textLabel = document.createElement('label');
    textLabel.className = 'field-label';
    textLabel.htmlFor = 'txt-main-input';
    textLabel.textContent = 'Text';
    const textArea = document.createElement('textarea');
    textArea.id = 'txt-main-input';
    textArea.className = 'textarea mono-area';
    textArea.placeholder = 'Paste or type text here...';
    textField.append(textLabel, textArea);

    const caseRow = document.createElement('div');
    caseRow.className = 'row';
    const caseOps = [
      ['upper', 'UPPERCASE'],
      ['lower', 'lowercase'],
      ['title', 'Title Case'],
      ['sentence', 'Sentence case'],
      ['camel', 'camelCase'],
      ['snake', 'snake_case'],
      ['slug', 'Slug']
    ];
    for (const [op, label] of caseOps) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-secondary';
      btn.dataset.op = op;
      btn.textContent = label;
      caseRow.appendChild(btn);
    }

    const lineRow = document.createElement('div');
    lineRow.className = 'row';
    const lineOps = [
      ['sort-asc', 'Sort A→Z'],
      ['sort-desc', 'Sort Z→A'],
      ['dedupe', 'Remove Duplicates'],
      ['no-empty', 'Remove Empty Lines'],
      ['trim', 'Trim Lines'],
      ['reverse', 'Reverse Lines']
    ];
    for (const [op, label] of lineOps) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-ghost';
      btn.dataset.op = op;
      btn.textContent = label;
      lineRow.appendChild(btn);
    }

    const findGrid = document.createElement('div');
    findGrid.className = 'control-grid';

    const findField = document.createElement('div');
    findField.className = 'field';
    const findLabel = document.createElement('label');
    findLabel.className = 'field-label';
    findLabel.htmlFor = 'txt-find-input';
    findLabel.textContent = 'Find';
    const findInput = document.createElement('input');
    findInput.id = 'txt-find-input';
    findInput.type = 'text';
    findInput.className = 'input';
    findInput.placeholder = 'Text to find...';
    findField.append(findLabel, findInput);

    const replaceField = document.createElement('div');
    replaceField.className = 'field';
    const replaceLabel = document.createElement('label');
    replaceLabel.className = 'field-label';
    replaceLabel.htmlFor = 'txt-replace-input';
    replaceLabel.textContent = 'Replace with';
    const replaceInput = document.createElement('input');
    replaceInput.id = 'txt-replace-input';
    replaceInput.type = 'text';
    replaceInput.className = 'input';
    replaceInput.placeholder = 'Replacement text...';
    replaceField.append(replaceLabel, replaceInput);

    const caseCheckLabel = document.createElement('label');
    caseCheckLabel.className = 'check-option';
    const caseCheck = document.createElement('input');
    caseCheck.type = 'checkbox';
    const caseCheckText = document.createElement('span');
    caseCheckText.textContent = 'Case sensitive';
    caseCheckLabel.append(caseCheck, caseCheckText);

    const replaceBtn = document.createElement('button');
    replaceBtn.type = 'button';
    replaceBtn.className = 'btn btn-primary';
    replaceBtn.textContent = 'Replace All';

    findGrid.append(findField, replaceField, caseCheckLabel, replaceBtn);

    const actions = document.createElement('div');
    actions.className = 'row';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-secondary';
    copyBtn.textContent = 'Copy Text';

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'btn btn-secondary';
    downloadBtn.textContent = 'Download .txt';

    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'btn btn-ghost';
    undoBtn.textContent = 'Undo';
    undoBtn.disabled = true;

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';

    actions.append(copyBtn, downloadBtn, undoBtn, clearBtn);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Type or paste text above to inspect stats or apply transforms.';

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

    function updateStats() {
      const stats = computeStats(textArea.value);
      for (const [key] of statDefs) {
        statEls[key].textContent = String(stats[key]);
      }
    }

    function applyTransform(nextText, message) {
      previousText = textArea.value;
      undoBtn.disabled = false;
      textArea.value = nextText;
      updateStats();
      setStatus(message, 'success');
    }

    function handleOpClick(event) {
      const btn = event.target.closest('button[data-op]');
      if (!btn) return;
      const raw = textArea.value;
      if (!raw) {
        setStatus('Enter some text first.', 'error');
        textArea.focus();
        return;
      }

      const op = btn.dataset.op;
      const lines = raw.split(/\r?\n/);

      switch (op) {
        case 'upper':
          applyTransform(raw.toUpperCase(), 'Converted to UPPERCASE.');
          break;
        case 'lower':
          applyTransform(raw.toLowerCase(), 'Converted to lowercase.');
          break;
        case 'title':
          applyTransform(toTitleCase(raw), 'Converted to Title Case.');
          break;
        case 'sentence':
          applyTransform(toSentenceCase(raw), 'Converted to Sentence case.');
          break;
        case 'camel':
          applyTransform(toCamelCase(raw), 'Converted to camelCase.');
          break;
        case 'snake':
          applyTransform(toSnakeCase(raw), 'Converted to snake_case.');
          break;
        case 'slug':
          applyTransform(toSlug(raw), 'Converted to URL slug.');
          break;
        case 'sort-asc':
          applyTransform([...lines].sort((a, b) => a.localeCompare(b)).join('\n'), 'Sorted lines A→Z.');
          break;
        case 'sort-desc':
          applyTransform([...lines].sort((a, b) => b.localeCompare(a)).join('\n'), 'Sorted lines Z→A.');
          break;
        case 'dedupe': {
          const unique = Array.from(new Set(lines));
          const removed = lines.length - unique.length;
          applyTransform(unique.join('\n'), `Removed ${removed} duplicate ${removed === 1 ? 'line' : 'lines'}.`);
          break;
        }
        case 'no-empty': {
          const nonEmpty = lines.filter((l) => l.trim().length > 0);
          const removed = lines.length - nonEmpty.length;
          applyTransform(nonEmpty.join('\n'), `Removed ${removed} empty ${removed === 1 ? 'line' : 'lines'}.`);
          break;
        }
        case 'trim':
          applyTransform(lines.map((l) => l.trim()).join('\n'), 'Trimmed whitespace on each line.');
          break;
        case 'reverse':
          applyTransform([...lines].reverse().join('\n'), 'Reversed line order.');
          break;
        default:
          break;
      }
    }

    function handleReplaceAll() {
      const raw = textArea.value;
      if (!raw) {
        setStatus('Enter some text first.', 'error');
        textArea.focus();
        return;
      }
      const query = findInput.value;
      if (!query) {
        setStatus('Enter text to find.', 'error');
        findInput.focus();
        return;
      }

      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const flags = caseCheck.checked ? 'g' : 'gi';
      const regex = new RegExp(escaped, flags);
      const matches = raw.match(regex);
      if (!matches || matches.length === 0) {
        setStatus(`No matches found for "${query}".`, 'error');
        return;
      }

      const replacement = replaceInput.value;
      const next = raw.replace(regex, () => replacement);
      applyTransform(next, `Replaced ${matches.length} ${matches.length === 1 ? 'occurrence' : 'occurrences'}.`);
    }

    function handleUndo() {
      if (previousText === null) return;
      const current = textArea.value;
      textArea.value = previousText;
      previousText = current;
      updateStats();
      setStatus('Restored previous text.');
    }

    function handleCopy() {
      copyToClipboard(textArea.value, {
        emptyMessage: 'Enter some text before copying.'
      });
    }

    function handleDownload() {
      if (!textArea.value) {
        showToast('Enter some text before downloading.', 'warning');
        return;
      }
      downloadBlob(new Blob([textArea.value], { type: 'text/plain;charset=utf-8' }), 'text.txt');
    }

    function handleClear() {
      if (textArea.value) {
        previousText = textArea.value;
        undoBtn.disabled = false;
      }
      textArea.value = '';
      updateStats();
      setStatus('Cleared.');
      textArea.focus();
    }

    textArea.addEventListener('input', updateStats);
    caseRow.addEventListener('click', handleOpClick);
    lineRow.addEventListener('click', handleOpClick);
    replaceBtn.addEventListener('click', handleReplaceAll);
    undoBtn.addEventListener('click', handleUndo);
    copyBtn.addEventListener('click', handleCopy);
    downloadBtn.addEventListener('click', handleDownload);
    clearBtn.addEventListener('click', handleClear);

    root.append(statsGrid, textField, caseRow, lineRow, findGrid, actions, status);
    container.replaceChildren(root);
    updateStats();

    return () => {
      textArea.removeEventListener('input', updateStats);
      caseRow.removeEventListener('click', handleOpClick);
      lineRow.removeEventListener('click', handleOpClick);
      replaceBtn.removeEventListener('click', handleReplaceAll);
      undoBtn.removeEventListener('click', handleUndo);
      copyBtn.removeEventListener('click', handleCopy);
      downloadBtn.removeEventListener('click', handleDownload);
      clearBtn.removeEventListener('click', handleClear);
    };
  }
};
