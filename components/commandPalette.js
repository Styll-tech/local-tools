import { getAll, getById, getCategoryLabel, searchTools } from '../core/registry.js';
import { getFavorites, getRecentTools } from '../core/storage.js';
import { createModalHeader } from '../core/utils.js';

const ACTION_ICON = `
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
  </svg>
`;

const SEARCH_ICON = `
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="8"></circle>
    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
  </svg>
`;

export function initCommandPalette({
  triggerButton,
  onToggleTheme,
  onToggleSidebar,
  onClearRecent,
  onOpenShortcuts
} = {}) {
  let isOpen = false;
  let activeIndex = 0;
  let currentEntries = [];
  let lastFocused = null;

  const backdrop = document.createElement('div');
  backdrop.className = 'palette-backdrop';
  backdrop.hidden = true;

  const dialog = document.createElement('div');
  dialog.className = 'palette-dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Command palette tool search');

  const { header: modalHeader } = createModalHeader({
    titleText: 'Quick Search',
    closeLabel: 'Close search',
    onClose: () => close()
  });

  const searchBox = document.createElement('div');
  searchBox.className = 'hero-search-box palette-search-box';

  const searchIcon = document.createElement('span');
  searchIcon.className = 'hero-search-icon';
  searchIcon.innerHTML = SEARCH_ICON;

  const inputLabel = document.createElement('label');
  inputLabel.className = 'sr-only';
  inputLabel.htmlFor = 'palette-search-input';
  inputLabel.textContent = 'Search tools and actions';

  const input = document.createElement('input');
  input.id = 'palette-search-input';
  input.type = 'search';
  input.className = 'input hero-search-input';
  input.placeholder = 'Search tools or actions (theme, sidebar, random)...';
  input.autocomplete = 'off';

  const escHint = document.createElement('kbd');
  escHint.className = 'kbd-hint hero-kbd';
  escHint.textContent = 'Esc';

  searchBox.append(searchIcon, inputLabel, input, escHint);

  const list = document.createElement('div');
  list.className = 'palette-results';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Matching tools and actions');

  const footer = document.createElement('div');
  footer.className = 'palette-footer muted';
  footer.textContent = 'Use Up/Down arrows to navigate, Enter to open, Esc to close.';

  dialog.append(modalHeader, searchBox, list, footer);
  backdrop.appendChild(dialog);
  document.body.appendChild(backdrop);

  function getQuickActions() {
    return [
      {
        kind: 'action',
        id: 'action-theme',
        name: 'Toggle Dark / Light Mode',
        description: 'Switch between dark and light color themes',
        badge: 'Shortcut: T',
        keywords: ['theme', 'dark', 'light', 'mode', 'toggle'],
        run: () => {
          if (typeof onToggleTheme === 'function') onToggleTheme();
        }
      },
      {
        kind: 'action',
        id: 'action-sidebar',
        name: 'Toggle Sidebar',
        description: 'Collapse or expand the tool navigation sidebar',
        badge: 'Shortcut: B',
        keywords: ['sidebar', 'collapse', 'expand', 'toggle', 'menu'],
        run: () => {
          if (typeof onToggleSidebar === 'function') onToggleSidebar();
        }
      },
      {
        kind: 'action',
        id: 'action-clear-recent',
        name: 'Clear Recent History',
        description: 'Remove all recently used tools from local storage',
        badge: 'Action',
        keywords: ['clear', 'recent', 'history', 'reset'],
        run: () => {
          if (typeof onClearRecent === 'function') onClearRecent();
        }
      },
      {
        kind: 'action',
        id: 'action-random',
        name: 'Open Random Tool',
        description: 'Jump to a random tool in LocalTools',
        badge: 'Action',
        keywords: ['random', 'surprise', 'tool', 'open'],
        run: () => {
          const all = getAll();
          if (all.length === 0) return;
          const pick = all[Math.floor(Math.random() * all.length)];
          window.location.hash = `#/tool/${encodeURIComponent(pick.id)}`;
        }
      },
      {
        kind: 'action',
        id: 'action-shortcuts',
        name: 'Keyboard Shortcuts',
        description: 'View all global keyboard shortcuts',
        badge: 'Shortcut: ?',
        keywords: ['keyboard', 'shortcuts', 'help', 'keys'],
        run: () => {
          if (typeof onOpenShortcuts === 'function') onOpenShortcuts();
        }
      }
    ];
  }

  function buildSections() {
    const query = input.value.trim().toLowerCase();
    const actions = getQuickActions();

    if (!query) {
      const sections = [];
      const seenIds = new Set();

      const favTools = getFavorites().map((id) => getById(id)).filter(Boolean);
      if (favTools.length > 0) {
        sections.push({
          label: 'Favorites',
          items: favTools.map((tool) => {
            seenIds.add(tool.id);
            return { kind: 'tool', tool, badge: 'Favorite' };
          })
        });
      }

      const recentTools = getRecentTools()
        .map((id) => getById(id))
        .filter((tool) => tool && !seenIds.has(tool.id));
      if (recentTools.length > 0) {
        sections.push({
          label: 'Recently Used',
          items: recentTools.map((tool) => {
            seenIds.add(tool.id);
            return { kind: 'tool', tool, badge: 'Recent' };
          })
        });
      }

      sections.push({
        label: 'Quick Actions',
        items: actions
      });

      const remaining = getAll().filter((tool) => !seenIds.has(tool.id));
      if (remaining.length > 0) {
        sections.push({
          label: 'All Tools',
          items: remaining.map((tool) => ({
            kind: 'tool',
            tool,
            badge: getCategoryLabel(tool.category)
          }))
        });
      }

      return sections;
    }

    const terms = query.split(/\s+/);
    const matchedTools = searchTools(query).map((tool) => ({
      kind: 'tool',
      tool,
      badge: getCategoryLabel(tool.category)
    }));

    const matchedActions = actions.filter((act) => {
      const hay = [act.name, act.description, ...act.keywords].join(' ').toLowerCase();
      return terms.every((t) => hay.includes(t));
    });

    const sections = [];
    if (matchedTools.length > 0) {
      sections.push({ label: 'Tools', items: matchedTools });
    }
    if (matchedActions.length > 0) {
      sections.push({ label: 'Quick Actions', items: matchedActions });
    }
    return sections;
  }

  function renderResults() {
    const sections = buildSections();
    currentEntries = sections.flatMap((sec) => sec.items);

    if (activeIndex >= currentEntries.length) {
      activeIndex = Math.max(0, currentEntries.length - 1);
    }

    if (currentEntries.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'palette-empty muted';
      empty.textContent = 'No tools or actions match your search.';
      list.replaceChildren(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    let flatIndex = 0;

    for (const section of sections) {
      const groupLabel = document.createElement('div');
      groupLabel.className = 'palette-group-label';
      groupLabel.textContent = section.label;
      fragment.appendChild(groupLabel);

      for (const entry of section.items) {
        const index = flatIndex++;
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'palette-item';
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(index === activeIndex));
        if (index === activeIndex) {
          item.classList.add('is-selected');
        }
        item.dataset.index = String(index);

        const left = document.createElement('span');
        left.className = 'palette-item-main';

        const icon = document.createElement('span');
        if (entry.kind === 'tool') {
          item.dataset.category = entry.tool.category;
          icon.className = 'recent-chip-icon';
          icon.innerHTML = entry.tool.icon;
        } else {
          icon.className = 'recent-chip-icon';
          icon.innerHTML = ACTION_ICON;
        }

        const textWrap = document.createElement('span');
        textWrap.className = 'palette-item-text';

        const name = document.createElement('span');
        name.className = 'palette-item-name';
        name.textContent = entry.kind === 'tool' ? entry.tool.name : entry.name;

        const desc = document.createElement('span');
        desc.className = 'palette-item-desc muted';
        desc.textContent = entry.kind === 'tool' ? entry.tool.description : entry.description;

        textWrap.append(name, desc);
        left.append(icon, textWrap);

        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = entry.badge;

        item.append(left, badge);
        fragment.appendChild(item);
      }
    }

    list.replaceChildren(fragment);
    const selectedEl = list.querySelector('.palette-item.is-selected');
    if (selectedEl && typeof selectedEl.scrollIntoView === 'function') {
      selectedEl.scrollIntoView({ block: 'nearest' });
    }
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    lastFocused = document.activeElement;
    backdrop.hidden = false;
    input.value = '';
    activeIndex = 0;
    renderResults();
    input.focus();
  }

  function close({ restoreFocus = true } = {}) {
    if (!isOpen) return;
    isOpen = false;
    backdrop.hidden = true;
    if (restoreFocus && lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
    }
    lastFocused = null;
  }

  function selectEntry(index) {
    const entry = currentEntries[index];
    if (!entry) return;
    if (entry.kind === 'action') {
      close({ restoreFocus: entry.id !== 'action-shortcuts' });
      entry.run();
      return;
    }
    close({ restoreFocus: false });
    window.location.hash = `#/tool/${encodeURIComponent(entry.tool.id)}`;
  }

  function handleGlobalKeydown(event) {
    const key = typeof event.key === 'string' ? event.key.toLowerCase() : '';
    const isShortcut = (event.ctrlKey || event.metaKey) && !event.altKey && key === 'k';
    if (isShortcut) {
      event.preventDefault();
      if (isOpen) {
        close();
      } else {
        open();
      }
      return;
    }

    if (!isOpen) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (currentEntries.length > 0) {
        activeIndex = (activeIndex + 1) % currentEntries.length;
        renderResults();
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (currentEntries.length > 0) {
        activeIndex = (activeIndex - 1 + currentEntries.length) % currentEntries.length;
        renderResults();
      }
      return;
    }

    if (event.key === 'Enter' && document.activeElement === input) {
      event.preventDefault();
      selectEntry(activeIndex);
    }
  }

  function handleBackdropClick(event) {
    if (event.target === backdrop) {
      close();
    }
  }

  function handleListClick(event) {
    const item = event.target.closest('.palette-item');
    if (!item) return;
    const index = Number(item.dataset.index);
    if (!Number.isNaN(index)) {
      selectEntry(index);
    }
  }

  function handleInput() {
    activeIndex = 0;
    renderResults();
  }

  input.addEventListener('input', handleInput);
  backdrop.addEventListener('click', handleBackdropClick);
  list.addEventListener('click', handleListClick);
  document.addEventListener('keydown', handleGlobalKeydown);

  if (triggerButton) {
    triggerButton.addEventListener('click', open);
  }

  return {
    open,
    close,
    isOpen: () => isOpen,
    destroy() {
      input.removeEventListener('input', handleInput);
      backdrop.removeEventListener('click', handleBackdropClick);
      list.removeEventListener('click', handleListClick);
      document.removeEventListener('keydown', handleGlobalKeydown);
      if (triggerButton) {
        triggerButton.removeEventListener('click', open);
      }
      backdrop.remove();
    }
  };
}
