import { copyToClipboard } from '../../../components/copy.js';
import { downloadBlob } from '../../../components/download.js';
import { showToast } from '../../../components/toast.js';
import { getItem, setItem } from '../../../core/storage.js';

const STORAGE_KEY = 'snippets';

const LANGUAGES = [
  'JavaScript',
  'TypeScript',
  'HTML',
  'CSS',
  'Python',
  'SQL',
  'Bash',
  'JSON',
  'Markdown',
  'Plain Text'
];

function createId() {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `snip_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeSnippet(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const title = String(raw.title || '').trim();
  const code = String(raw.code || '');
  if (!title || !code.trim()) return null;

  const tags = Array.isArray(raw.tags)
    ? raw.tags.map((t) => String(t).trim()).filter(Boolean)
    : String(raw.tags || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

  return {
    id: String(raw.id || createId()),
    title,
    language: String(raw.language || 'Plain Text').trim() || 'Plain Text',
    tags,
    code,
    updatedAt: Number(raw.updatedAt) || Date.now()
  };
}

function loadSnippets() {
  const stored = getItem(STORAGE_KEY, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizeSnippet).filter(Boolean);
}

function formatDate(ts) {
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return '';
  }
}

export default {
  id: 'snippet-vault',
  name: 'Snippet Vault',
  category: 'developer',
  description: 'Save, search, edit, copy, and export code snippets in localStorage.',
  keywords: ['snippet', 'vault', 'code', 'notes', 'storage', 'save', 'templates'],
  icon: '</>',
  render(container) {
    let snippets = loadSnippets();
    let editingId = null;
    let pendingDeleteId = null;
    let searchQuery = '';
    let filterLang = 'all';

    const root = document.createElement('div');
    root.className = 'stack';

    // Form section
    const form = document.createElement('form');
    form.className = 'card stack';
    form.noValidate = true;

    const formTitle = document.createElement('h2');
    formTitle.className = 'category-title';
    formTitle.textContent = 'Add Snippet';

    const metaGrid = document.createElement('div');
    metaGrid.className = 'control-grid';

    const titleField = document.createElement('div');
    titleField.className = 'field';
    const titleLabel = document.createElement('label');
    titleLabel.className = 'field-label';
    titleLabel.htmlFor = 'snip-title-input';
    titleLabel.textContent = 'Title';
    const titleInput = document.createElement('input');
    titleInput.id = 'snip-title-input';
    titleInput.type = 'text';
    titleInput.className = 'input';
    titleInput.placeholder = 'e.g. Debounce helper';
    titleInput.autocomplete = 'off';
    titleField.append(titleLabel, titleInput);

    const langField = document.createElement('div');
    langField.className = 'field';
    const langLabel = document.createElement('label');
    langLabel.className = 'field-label';
    langLabel.htmlFor = 'snip-lang-select';
    langLabel.textContent = 'Language';
    const langSelect = document.createElement('select');
    langSelect.id = 'snip-lang-select';
    langSelect.className = 'select';
    for (const lang of LANGUAGES) {
      const opt = document.createElement('option');
      opt.value = lang;
      opt.textContent = lang;
      langSelect.appendChild(opt);
    }
    langField.append(langLabel, langSelect);

    const tagsField = document.createElement('div');
    tagsField.className = 'field';
    const tagsLabel = document.createElement('label');
    tagsLabel.className = 'field-label';
    tagsLabel.htmlFor = 'snip-tags-input';
    tagsLabel.textContent = 'Tags (comma-separated)';
    const tagsInput = document.createElement('input');
    tagsInput.id = 'snip-tags-input';
    tagsInput.type = 'text';
    tagsInput.className = 'input';
    tagsInput.placeholder = 'dom, utils';
    tagsInput.autocomplete = 'off';
    tagsField.append(tagsLabel, tagsInput);

    metaGrid.append(titleField, langField, tagsField);

    const codeField = document.createElement('div');
    codeField.className = 'field';
    const codeLabel = document.createElement('label');
    codeLabel.className = 'field-label';
    codeLabel.htmlFor = 'snip-code-input';
    codeLabel.textContent = 'Code / Snippet';
    const codeArea = document.createElement('textarea');
    codeArea.id = 'snip-code-input';
    codeArea.className = 'textarea mono-area';
    codeArea.style.minHeight = '160px';
    codeArea.placeholder = 'Paste or write your snippet here...';
    codeArea.spellcheck = false;
    codeField.append(codeLabel, codeArea);

    const formActions = document.createElement('div');
    formActions.className = 'row';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'btn btn-primary';
    saveBtn.textContent = 'Save Snippet';

    const cancelEditBtn = document.createElement('button');
    cancelEditBtn.type = 'button';
    cancelEditBtn.className = 'btn btn-secondary';
    cancelEditBtn.textContent = 'Cancel Edit';
    cancelEditBtn.hidden = true;

    const clearFormBtn = document.createElement('button');
    clearFormBtn.type = 'button';
    clearFormBtn.className = 'btn btn-ghost';
    clearFormBtn.textContent = 'Clear Form';

    formActions.append(saveBtn, cancelEditBtn, clearFormBtn);
    form.append(formTitle, metaGrid, codeField, formActions);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');
    status.textContent = 'Snippets are saved locally in your browser (localStorage).';

    // Search, filter & backup bar
    const filterRow = document.createElement('div');
    filterRow.className = 'home-search-row';

    const searchWrap = document.createElement('div');
    searchWrap.className = 'search-input-wrap';
    const searchLabel = document.createElement('label');
    searchLabel.className = 'sr-only';
    searchLabel.htmlFor = 'snip-search-input';
    searchLabel.textContent = 'Search snippets';
    const searchInput = document.createElement('input');
    searchInput.id = 'snip-search-input';
    searchInput.type = 'search';
    searchInput.className = 'input';
    searchInput.placeholder = 'Search snippets by title, tag, language, or code...';
    searchInput.autocomplete = 'off';
    searchWrap.append(searchLabel, searchInput);

    const filterSelect = document.createElement('select');
    filterSelect.className = 'select';
    filterSelect.style.width = 'auto';
    filterSelect.setAttribute('aria-label', 'Filter by language');

    const exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'btn btn-secondary';
    exportBtn.textContent = 'Export JSON';

    const importBtn = document.createElement('button');
    importBtn.type = 'button';
    importBtn.className = 'btn btn-secondary';
    importBtn.textContent = 'Import JSON';

    const importInput = document.createElement('input');
    importInput.type = 'file';
    importInput.accept = '.json,application/json';
    importInput.className = 'sr-only';
    importInput.tabIndex = -1;

    filterRow.append(searchWrap, filterSelect, exportBtn, importBtn, importInput);

    const countText = document.createElement('p');
    countText.className = 'muted results-count';

    const listEl = document.createElement('div');
    listEl.className = 'snippet-list stack';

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

    function persist() {
      const ok = setItem(STORAGE_KEY, snippets);
      if (!ok) {
        setStatus('Could not save to localStorage (storage may be full or disabled).', 'error');
        showToast('Could not save to localStorage.', 'error');
      }
      return ok;
    }

    function resetForm() {
      editingId = null;
      formTitle.textContent = 'Add Snippet';
      saveBtn.textContent = 'Save Snippet';
      cancelEditBtn.hidden = true;
      titleInput.value = '';
      langSelect.value = LANGUAGES[0];
      tagsInput.value = '';
      codeArea.value = '';
    }

    function syncLanguageFilter() {
      const prev = filterLang;
      const langs = Array.from(new Set(snippets.map((s) => s.language))).sort((a, b) => a.localeCompare(b));
      const frag = document.createDocumentFragment();

      const allOpt = document.createElement('option');
      allOpt.value = 'all';
      allOpt.textContent = `All languages (${snippets.length})`;
      frag.appendChild(allOpt);

      for (const lang of langs) {
        const opt = document.createElement('option');
        opt.value = lang;
        opt.textContent = lang;
        frag.appendChild(opt);
      }

      filterSelect.replaceChildren(frag);
      filterLang = langs.includes(prev) ? prev : 'all';
      filterSelect.value = filterLang;
    }

    function getFilteredSnippets() {
      const q = searchQuery.trim().toLowerCase();
      const terms = q ? q.split(/\s+/) : [];

      return snippets.filter((snip) => {
        if (filterLang !== 'all' && snip.language !== filterLang) {
          return false;
        }
        if (terms.length === 0) return true;
        const haystack = [snip.title, snip.language, ...snip.tags, snip.code].join(' ').toLowerCase();
        return terms.every((t) => haystack.includes(t));
      });
    }

    function renderList() {
      syncLanguageFilter();
      const matches = getFilteredSnippets();
      countText.textContent = snippets.length === 0
        ? '0 snippets saved'
        : `Showing ${matches.length} of ${snippets.length} ${snippets.length === 1 ? 'snippet' : 'snippets'}`;

      exportBtn.disabled = snippets.length === 0;

      if (snippets.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'card empty-state stack';
        const h = document.createElement('h3');
        h.textContent = 'No snippets saved yet';
        const p = document.createElement('p');
        p.className = 'muted';
        p.textContent = 'Add your first code snippet above or import a JSON backup.';
        empty.append(h, p);
        listEl.replaceChildren(empty);
        return;
      }

      if (matches.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'card empty-state stack';
        const h = document.createElement('h3');
        h.textContent = 'No matching snippets';
        const p = document.createElement('p');
        p.className = 'muted';
        p.textContent = 'Try a different search term or language filter.';
        empty.append(h, p);
        listEl.replaceChildren(empty);
        return;
      }

      const frag = document.createDocumentFragment();

      for (const snip of matches) {
        const card = document.createElement('article');
        card.className = 'card snippet-card stack';

        const header = document.createElement('div');
        header.className = 'snippet-header';

        const titleWrap = document.createElement('div');
        titleWrap.className = 'snippet-title-wrap';

        const titleEl = document.createElement('h3');
        titleEl.className = 'tool-card-title';
        titleEl.textContent = snip.title;

        const metaRow = document.createElement('div');
        metaRow.className = 'row snippet-meta';

        const langBadge = document.createElement('span');
        langBadge.className = 'badge';
        langBadge.textContent = snip.language;
        metaRow.appendChild(langBadge);

        for (const tag of snip.tags) {
          const tagBadge = document.createElement('span');
          tagBadge.className = 'badge snippet-tag';
          tagBadge.textContent = `#${tag}`;
          metaRow.appendChild(tagBadge);
        }

        const dateEl = document.createElement('span');
        dateEl.className = 'muted results-count';
        dateEl.textContent = formatDate(snip.updatedAt);
        metaRow.appendChild(dateEl);

        titleWrap.append(titleEl, metaRow);

        const actions = document.createElement('div');
        actions.className = 'row';

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn btn-secondary';
        copyBtn.textContent = 'Copy';
        copyBtn.addEventListener('click', () => {
          copyToClipboard(snip.code, {
            successMessage: `Copied "${snip.title}".`
          });
        });

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn btn-secondary';
        editBtn.textContent = 'Edit';
        editBtn.addEventListener('click', () => {
          editingId = snip.id;
          pendingDeleteId = null;
          formTitle.textContent = `Edit Snippet: ${snip.title}`;
          saveBtn.textContent = 'Update Snippet';
          cancelEditBtn.hidden = false;
          titleInput.value = snip.title;
          langSelect.value = LANGUAGES.includes(snip.language) ? snip.language : LANGUAGES[0];
          tagsInput.value = snip.tags.join(', ');
          codeArea.value = snip.code;
          titleInput.focus();
          setStatus(`Editing "${snip.title}".`);
        });

        actions.append(copyBtn, editBtn);

        if (pendingDeleteId === snip.id) {
          const confirmDelBtn = document.createElement('button');
          confirmDelBtn.type = 'button';
          confirmDelBtn.className = 'btn btn-danger';
          confirmDelBtn.textContent = 'Confirm Delete';
          confirmDelBtn.addEventListener('click', () => {
            snippets = snippets.filter((item) => item.id !== snip.id);
            if (editingId === snip.id) resetForm();
            pendingDeleteId = null;
            if (persist()) {
              showToast(`Deleted "${snip.title}".`, 'info');
              setStatus(`Deleted "${snip.title}".`, 'success');
            }
            renderList();
          });

          const cancelDelBtn = document.createElement('button');
          cancelDelBtn.type = 'button';
          cancelDelBtn.className = 'btn btn-ghost';
          cancelDelBtn.textContent = 'Cancel';
          cancelDelBtn.addEventListener('click', () => {
            pendingDeleteId = null;
            renderList();
          });

          actions.append(confirmDelBtn, cancelDelBtn);
        } else {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'btn btn-ghost file-remove-btn';
          delBtn.textContent = 'Delete';
          delBtn.addEventListener('click', () => {
            pendingDeleteId = snip.id;
            renderList();
          });
          actions.appendChild(delBtn);
        }

        header.append(titleWrap, actions);

        const pre = document.createElement('pre');
        pre.className = 'snippet-code-preview';
        const codeEl = document.createElement('code');
        codeEl.textContent = snip.code;
        pre.appendChild(codeEl);

        card.append(header, pre);
        frag.appendChild(card);
      }

      listEl.replaceChildren(frag);
    }

    function handleSubmit(event) {
      event.preventDefault();
      const title = titleInput.value.trim();
      const code = codeArea.value;

      if (!title) {
        setStatus('Please enter a snippet title.', 'error');
        titleInput.focus();
        return;
      }
      if (!code.trim()) {
        setStatus('Please enter snippet code.', 'error');
        codeArea.focus();
        return;
      }

      const tags = tagsInput.value
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const language = langSelect.value || 'Plain Text';

      if (editingId) {
        const idx = snippets.findIndex((s) => s.id === editingId);
        if (idx !== -1) {
          snippets[idx] = {
            ...snippets[idx],
            title,
            language,
            tags,
            code,
            updatedAt: Date.now()
          };
          if (persist()) {
            showToast(`Updated "${title}".`, 'success');
            setStatus(`Updated "${title}".`, 'success');
          }
          resetForm();
          renderList();
          return;
        }
      }

      const created = {
        id: createId(),
        title,
        language,
        tags,
        code,
        updatedAt: Date.now()
      };
      snippets.unshift(created);
      if (persist()) {
        showToast(`Saved "${title}".`, 'success');
        setStatus(`Saved "${title}" to localStorage.`, 'success');
      }
      resetForm();
      renderList();
    }

    function handleCancelEdit() {
      resetForm();
      setStatus('Edit cancelled.');
    }

    function handleClearForm() {
      resetForm();
      setStatus('Form cleared.');
      titleInput.focus();
    }

    function handleSearchInput() {
      searchQuery = searchInput.value;
      renderList();
    }

    function handleFilterChange() {
      filterLang = filterSelect.value || 'all';
      renderList();
    }

    function handleExport() {
      if (snippets.length === 0) {
        showToast('No snippets to export.', 'warning');
        return;
      }
      const json = JSON.stringify(snippets, null, 2);
      downloadBlob(new Blob([json], { type: 'application/json;charset=utf-8' }), 'snippets-backup.json');
    }

    function handleImportClick() {
      importInput.click();
    }

    async function handleImportChange() {
      const file = importInput.files && importInput.files[0];
      importInput.value = '';
      if (!file) return;

      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!Array.isArray(parsed)) {
          throw new Error('Backup file must contain a JSON array of snippets.');
        }
        const valid = parsed.map(normalizeSnippet).filter(Boolean);
        if (valid.length === 0) {
          throw new Error('No valid snippets found in the selected file.');
        }

        const existingIds = new Set(snippets.map((s) => s.id));
        let added = 0;
        for (const item of valid) {
          const nextItem = existingIds.has(item.id) ? { ...item, id: createId() } : item;
          existingIds.add(nextItem.id);
          snippets.unshift(nextItem);
          added += 1;
        }

        if (persist()) {
          showToast(`Imported ${added} ${added === 1 ? 'snippet' : 'snippets'}.`, 'success');
          setStatus(`Imported ${added} ${added === 1 ? 'snippet' : 'snippets'} from "${file.name}".`, 'success');
        }
        renderList();
      } catch (err) {
        const msg = (err && err.message) || 'Could not import snippets JSON.';
        setStatus(msg, 'error');
        showToast(msg, 'error');
      }
    }

    form.addEventListener('submit', handleSubmit);
    cancelEditBtn.addEventListener('click', handleCancelEdit);
    clearFormBtn.addEventListener('click', handleClearForm);
    searchInput.addEventListener('input', handleSearchInput);
    filterSelect.addEventListener('change', handleFilterChange);
    exportBtn.addEventListener('click', handleExport);
    importBtn.addEventListener('click', handleImportClick);
    importInput.addEventListener('change', handleImportChange);

    root.append(form, status, filterRow, countText, listEl);
    container.replaceChildren(root);
    renderList();

    return () => {
      form.removeEventListener('submit', handleSubmit);
      cancelEditBtn.removeEventListener('click', handleCancelEdit);
      clearFormBtn.removeEventListener('click', handleClearForm);
      searchInput.removeEventListener('input', handleSearchInput);
      filterSelect.removeEventListener('change', handleFilterChange);
      exportBtn.removeEventListener('click', handleExport);
      importBtn.removeEventListener('click', handleImportClick);
      importInput.removeEventListener('change', handleImportChange);
    };
  }
};
