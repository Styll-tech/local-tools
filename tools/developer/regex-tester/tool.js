import { copyToClipboard } from '../../../components/copy.js';

const PRESETS = [
  { name: 'Email', pattern: '[\\w.+-]+@[\\w-]+\\.[\\w.-]+', flags: 'gi', sample: 'Contact support@example.com or sales@dev.io today.' },
  { name: 'URL', pattern: 'https?:\\/\\/[^\\s/$.?#].[^\\s]*', flags: 'gi', sample: 'Visit https://example.com/docs?v=2 or http://localhost:8080.' },
  { name: 'Hex Color', pattern: '#(?:[0-9a-fA-F]{3}){1,2}\\b', flags: 'g', sample: 'Brand colors: #3B82F6, #8B5CF6, and #0B1020.' },
  { name: 'Date', pattern: '(\\d{4})-(\\d{2})-(\\d{2})', flags: 'g', sample: 'Releases: 2026-01-15 and 2026-12-18.' }
];

const MAX_MATCHES = 500;

export default {
  id: 'regex-tester',
  name: 'Regex Tester',
  category: 'developer',
  description: 'Test regular expressions with live match highlighting and capture groups.',
  keywords: ['regex', 'regexp', 'regular expression', 'match', 'test', 'replace', 'groups'],
  icon: '.*',
  render(container) {
    const root = document.createElement('div');
    root.className = 'stack';

    const presetsRow = document.createElement('div');
    presetsRow.className = 'row';
    for (const preset of PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-ghost';
      btn.dataset.preset = preset.name;
      btn.textContent = preset.name;
      presetsRow.appendChild(btn);
    }

    const patternField = document.createElement('div');
    patternField.className = 'field';
    const patternLabel = document.createElement('label');
    patternLabel.className = 'field-label';
    patternLabel.htmlFor = 'rx-pattern-input';
    patternLabel.textContent = 'Regular expression pattern';
    const patternInput = document.createElement('input');
    patternInput.id = 'rx-pattern-input';
    patternInput.type = 'text';
    patternInput.className = 'input';
    patternInput.style.fontFamily = 'var(--font-mono)';
    patternInput.placeholder = 'e.g. (\\w+)@([\\w.]+)';
    patternInput.value = '(\\w+)@([\\w.]+)';
    patternInput.autocomplete = 'off';
    patternInput.spellcheck = false;
    patternField.append(patternLabel, patternInput);

    const flagsRow = document.createElement('div');
    flagsRow.className = 'row';
    const flagDefs = [
      ['g', 'g (global)', true],
      ['i', 'i (ignore case)', true],
      ['m', 'm (multiline)', false],
      ['s', 's (dotAll)', false],
      ['u', 'u (unicode)', false]
    ];
    const flagChecks = {};
    for (const [flag, labelText, checked] of flagDefs) {
      const label = document.createElement('label');
      label.className = 'check-option';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = checked;
      const span = document.createElement('span');
      span.textContent = labelText;
      label.append(input, span);
      flagsRow.appendChild(label);
      flagChecks[flag] = input;
    }

    const split = document.createElement('div');
    split.className = 'tool-split';

    const testField = document.createElement('div');
    testField.className = 'field';
    const testLabel = document.createElement('label');
    testLabel.className = 'field-label';
    testLabel.htmlFor = 'rx-test-input';
    testLabel.textContent = 'Test string';
    const testArea = document.createElement('textarea');
    testArea.id = 'rx-test-input';
    testArea.className = 'textarea mono-area';
    testArea.value = 'Email alice@example.com or bob@test.org for details.';
    testArea.placeholder = 'Enter text to test against the pattern...';
    testArea.spellcheck = false;
    testField.append(testLabel, testArea);

    const highlightField = document.createElement('div');
    highlightField.className = 'field';
    const highlightLabel = document.createElement('span');
    highlightLabel.className = 'field-label';
    highlightLabel.textContent = 'Highlighted matches';
    const highlightBox = document.createElement('div');
    highlightBox.className = 'regex-preview';
    highlightField.append(highlightLabel, highlightBox);

    split.append(testField, highlightField);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');

    const replaceSection = document.createElement('div');
    replaceSection.className = 'section-divider stack';

    const replaceRow = document.createElement('div');
    replaceRow.className = 'home-search-row';

    const replaceWrap = document.createElement('div');
    replaceWrap.className = 'search-input-wrap field';
    const replaceLabel = document.createElement('label');
    replaceLabel.className = 'field-label';
    replaceLabel.htmlFor = 'rx-replace-input';
    replaceLabel.textContent = 'Replace with (supports $1, $2, $&)';
    const replaceInput = document.createElement('input');
    replaceInput.id = 'rx-replace-input';
    replaceInput.type = 'text';
    replaceInput.className = 'input';
    replaceInput.style.fontFamily = 'var(--font-mono)';
    replaceInput.placeholder = '[$1 at $2]';
    replaceWrap.append(replaceLabel, replaceInput);

    const copyReplacedBtn = document.createElement('button');
    copyReplacedBtn.type = 'button';
    copyReplacedBtn.className = 'btn btn-secondary';
    copyReplacedBtn.style.alignSelf = 'flex-end';
    copyReplacedBtn.textContent = 'Copy Replaced';

    replaceRow.append(replaceWrap, copyReplacedBtn);

    const replaceOutput = document.createElement('textarea');
    replaceOutput.className = 'textarea mono-area';
    replaceOutput.style.minHeight = '110px';
    replaceOutput.readOnly = true;
    replaceOutput.setAttribute('aria-label', 'Replaced output');

    replaceSection.append(replaceRow, replaceOutput);

    const matchesTitle = document.createElement('h2');
    matchesTitle.className = 'category-title';
    matchesTitle.textContent = 'Match Details';

    const matchesList = document.createElement('div');
    matchesList.className = 'kv-list';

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

    function getFlags() {
      return Object.entries(flagChecks)
        .filter(([, el]) => el.checked)
        .map(([flag]) => flag)
        .join('');
    }

    function evaluate() {
      const pattern = patternInput.value;
      const text = testArea.value;
      const flags = getFlags();

      if (!pattern) {
        highlightBox.textContent = text;
        replaceOutput.value = text;
        matchesList.replaceChildren();
        setStatus('Enter a regular expression pattern above.');
        return;
      }

      let regex;
      try {
        regex = new RegExp(pattern, flags);
      } catch (err) {
        highlightBox.textContent = text;
        replaceOutput.value = '';
        matchesList.replaceChildren();
        const msg = /^Invalid regular expression/i.test(err?.message || '')
          ? err.message
          : `Invalid regular expression: ${err?.message || 'Syntax error.'}`;
        setStatus(msg, 'error');
        return;
      }

      const matches = [];
      if (regex.global) {
        let m;
        while ((m = regex.exec(text)) !== null && matches.length < MAX_MATCHES) {
          matches.push({
            index: m.index,
            value: m[0],
            groups: m.slice(1),
            named: m.groups || null
          });
          if (m[0].length === 0) {
            regex.lastIndex += 1;
          }
        }
      } else {
        const m = regex.exec(text);
        if (m) {
          matches.push({
            index: m.index,
            value: m[0],
            groups: m.slice(1),
            named: m.groups || null
          });
        }
      }

      // Render highlighted text safely without innerHTML
      const frag = document.createDocumentFragment();
      let cursor = 0;
      for (const m of matches) {
        if (m.index > cursor) {
          frag.appendChild(document.createTextNode(text.slice(cursor, m.index)));
        }
        if (m.value.length > 0) {
          const mark = document.createElement('mark');
          mark.className = 'regex-match';
          mark.textContent = m.value;
          frag.appendChild(mark);
        }
        cursor = m.index + m.value.length;
      }
      if (cursor < text.length) {
        frag.appendChild(document.createTextNode(text.slice(cursor)));
      }
      highlightBox.replaceChildren(frag);

      // Replace preview
      try {
        const replaceRegex = new RegExp(pattern, flags);
        replaceOutput.value = text.replace(replaceRegex, replaceInput.value);
      } catch {
        replaceOutput.value = '';
      }

      // Match details list
      const listFrag = document.createDocumentFragment();
      matches.slice(0, 50).forEach((m, idx) => {
        const row = document.createElement('div');
        row.className = 'kv-row';

        const key = document.createElement('span');
        key.className = 'kv-key muted';
        key.textContent = `Match #${idx + 1} @ ${m.index}`;

        const val = document.createElement('span');
        val.className = 'kv-val';
        const groupText = m.groups.length > 0
          ? ` | groups: ${m.groups.map((g, gi) => `$${gi + 1}=${JSON.stringify(g ?? '')}`).join(', ')}`
          : '';
        val.textContent = `${JSON.stringify(m.value)}${groupText}`;

        row.append(key, val);
        listFrag.appendChild(row);
      });
      matchesList.replaceChildren(listFrag);

      if (matches.length === 0) {
        setStatus('No matches found.');
      } else {
        const capNote = matches.length >= MAX_MATCHES ? ` (capped at ${MAX_MATCHES})` : '';
        setStatus(`Found ${matches.length} ${matches.length === 1 ? 'match' : 'matches'}${capNote}.`, 'success');
      }
    }

    function handlePresetClick(event) {
      const btn = event.target.closest('button[data-preset]');
      if (!btn) return;
      const preset = PRESETS.find((p) => p.name === btn.dataset.preset);
      if (!preset) return;
      patternInput.value = preset.pattern;
      testArea.value = preset.sample;
      for (const [flag, el] of Object.entries(flagChecks)) {
        el.checked = preset.flags.includes(flag);
      }
      evaluate();
    }

    function handleCopyReplaced() {
      copyToClipboard(replaceOutput.value, {
        emptyMessage: 'Nothing to copy.'
      });
    }

    patternInput.addEventListener('input', evaluate);
    testArea.addEventListener('input', evaluate);
    replaceInput.addEventListener('input', evaluate);
    presetsRow.addEventListener('click', handlePresetClick);
    copyReplacedBtn.addEventListener('click', handleCopyReplaced);
    for (const el of Object.values(flagChecks)) {
      el.addEventListener('change', evaluate);
    }

    root.append(
      presetsRow,
      patternField,
      flagsRow,
      split,
      status,
      replaceSection,
      matchesTitle,
      matchesList
    );
    container.replaceChildren(root);
    evaluate();

    return () => {
      patternInput.removeEventListener('input', evaluate);
      testArea.removeEventListener('input', evaluate);
      replaceInput.removeEventListener('input', evaluate);
      presetsRow.removeEventListener('click', handlePresetClick);
      copyReplacedBtn.removeEventListener('click', handleCopyReplaced);
      for (const el of Object.values(flagChecks)) {
        el.removeEventListener('change', evaluate);
      }
    };
  }
};
