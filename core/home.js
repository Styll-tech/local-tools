import { formatFileSize } from '../components/fileList.js';
import { showToast } from '../components/toast.js';
import { detectFileKind, getCompatibleToolIds, setPendingHandoff } from './handoff.js';
import { CATEGORIES, getAll, getByCategory, getById, getCategoryLabel, searchTools } from './registry.js';
import {
  clearRecentTools,
  getFavorites,
  getRecentTools,
  getViewMode,
  removeRecentTool,
  setViewMode,
  toggleFavorite
} from './storage.js';
import { createModalHeader } from './utils.js';

const LOCK_ICON = `
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
    <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
  </svg>
`;

const SEARCH_ICON = `
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="8"></circle>
    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
  </svg>
`;

const GRID_ICON = `
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="7" height="7"></rect>
    <rect x="14" y="3" width="7" height="7"></rect>
    <rect x="14" y="14" width="7" height="7"></rect>
    <rect x="3" y="14" width="7" height="7"></rect>
  </svg>
`;

const LIST_ICON = `
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <line x1="8" y1="6" x2="21" y2="6"></line>
    <line x1="8" y1="12" x2="21" y2="12"></line>
    <line x1="8" y1="18" x2="21" y2="18"></line>
    <line x1="3" y1="6" x2="3.01" y2="6"></line>
    <line x1="3" y1="12" x2="3.01" y2="12"></line>
    <line x1="3" y1="18" x2="3.01" y2="18"></line>
  </svg>
`;

const UPLOAD_ICON = `
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
    <polyline points="17 8 12 3 7 8"></polyline>
    <line x1="12" y1="3" x2="12" y2="15"></line>
  </svg>
`;

export function renderHome(container) {
  let activeCategory = 'all';
  let searchQuery = '';
  let viewMode = getViewMode();
  let dragDepth = 0;
  let pickerOpen = false;
  let wheel = null;
  let wheelToken = 0;

  const root = document.createElement('div');
  root.className = 'stack home-view';

  const hero = document.createElement('section');
  hero.className = 'home-hero';

  const privacyBadge = document.createElement('span');
  privacyBadge.className = 'badge home-privacy-badge';
  privacyBadge.innerHTML = LOCK_ICON;

  const privacyText = document.createElement('span');
  privacyText.textContent = 'Your files never leave your device.';
  privacyBadge.appendChild(privacyText);

  const title = document.createElement('h1');
  title.className = 'home-title';
  title.textContent = 'Every tool you need. Nothing leaves your device.';

  const subtitle = document.createElement('p');
  subtitle.className = 'tool-description';
  subtitle.textContent = 'Fast, private browser tools with zero uploads and zero accounts. Drop a PDF or image anywhere to start.';

  const searchBox = document.createElement('div');
  searchBox.className = 'hero-search-box';

  const searchIcon = document.createElement('span');
  searchIcon.className = 'hero-search-icon';
  searchIcon.innerHTML = SEARCH_ICON;

  const searchLabel = document.createElement('label');
  searchLabel.className = 'sr-only';
  searchLabel.htmlFor = 'home-search-input';
  searchLabel.textContent = 'Search tools';

  const searchInput = document.createElement('input');
  searchInput.id = 'home-search-input';
  searchInput.type = 'search';
  searchInput.className = 'input hero-search-input';
  searchInput.placeholder = 'Search tools by name, category, or keyword...';
  searchInput.autocomplete = 'off';

  const kbdHint = document.createElement('kbd');
  kbdHint.className = 'kbd-hint hero-kbd';
  kbdHint.textContent = 'Ctrl+K';

  searchBox.append(searchIcon, searchLabel, searchInput, kbdHint);

  const filterBar = document.createElement('div');
  filterBar.className = 'filter-pills';
  filterBar.setAttribute('role', 'group');
  filterBar.setAttribute('aria-label', 'Filter tools by category');

  const allTools = getAll();
  const populatedCategories = CATEGORIES.map((cat) => ({
    id: cat.id,
    label: cat.label,
    count: allTools.filter((tool) => tool.category === cat.id).length
  })).filter((cat) => cat.count > 0);

  const filterOptions = [
    { id: 'all', label: 'All', count: allTools.length },
    { id: 'favorites', label: 'Favorites', count: getFavorites().filter((id) => getById(id)).length },
    ...populatedCategories
  ];

  const pillButtons = [];
  for (const option of filterOptions) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'filter-pill';
    btn.dataset.category = option.id;
    btn.setAttribute('aria-pressed', String(option.id === activeCategory));
    if (option.id === activeCategory) {
      btn.classList.add('is-active');
    }

    const labelSpan = document.createElement('span');
    labelSpan.textContent = option.label;

    const countSpan = document.createElement('span');
    countSpan.className = 'pill-count';
    countSpan.textContent = String(option.count);

    btn.append(labelSpan, countSpan);
    pillButtons.push(btn);
    filterBar.appendChild(btn);
  }

  const controlsStatsRow = document.createElement('div');
  controlsStatsRow.className = 'controls-stats-row';

  const viewToggleGroup = document.createElement('div');
  viewToggleGroup.className = 'view-toggle-group';
  viewToggleGroup.setAttribute('role', 'group');
  viewToggleGroup.setAttribute('aria-label', 'Layout view');

  const gridViewBtn = document.createElement('button');
  gridViewBtn.type = 'button';
  gridViewBtn.className = 'view-toggle-btn';
  gridViewBtn.dataset.view = 'grid';
  gridViewBtn.innerHTML = `${GRID_ICON}<span>Grid</span>`;

  const listViewBtn = document.createElement('button');
  listViewBtn.type = 'button';
  listViewBtn.className = 'view-toggle-btn';
  listViewBtn.dataset.view = 'list';
  listViewBtn.innerHTML = `${LIST_ICON}<span>List</span>`;

  viewToggleGroup.append(gridViewBtn, listViewBtn);

  const resultsCount = document.createElement('p');
  resultsCount.className = 'muted results-count';
  resultsCount.setAttribute('role', 'status');

  controlsStatsRow.append(viewToggleGroup, resultsCount);
  hero.append(privacyBadge, title, subtitle, searchBox, filterBar, controlsStatsRow);

  const quickSections = document.createElement('div');
  quickSections.className = 'category-groups stack';

  const resultsContainer = document.createElement('div');
  resultsContainer.className = 'category-groups stack';

  // Global drag-and-drop overlay + quick tool picker modal
  const dropOverlay = document.createElement('div');
  dropOverlay.className = 'global-drop-overlay';
  dropOverlay.hidden = true;

  const dropBox = document.createElement('div');
  dropBox.className = 'global-drop-box';
  const dropIcon = document.createElement('div');
  dropIcon.className = 'dropzone-icon';
  dropIcon.innerHTML = UPLOAD_ICON;
  const dropTitle = document.createElement('h2');
  dropTitle.className = 'modal-title';
  dropTitle.textContent = 'Drop PDF or image to open in a tool';
  const dropHint = document.createElement('p');
  dropHint.className = 'muted';
  dropHint.textContent = 'Processed 100% locally in your browser.';
  dropBox.append(dropIcon, dropTitle, dropHint);
  dropOverlay.appendChild(dropBox);

  const pickerBackdrop = document.createElement('div');
  pickerBackdrop.className = 'modal-backdrop';
  pickerBackdrop.hidden = true;

  const pickerDialog = document.createElement('div');
  pickerDialog.className = 'modal-dialog picker-dialog stack';
  pickerDialog.setAttribute('role', 'dialog');
  pickerDialog.setAttribute('aria-modal', 'true');
  pickerDialog.setAttribute('aria-labelledby', 'handoff-picker-title');

  const { header: pickerHeader, closeBtn: pickerCloseBtn } = createModalHeader({
    titleText: 'Choose a tool for your file',
    titleId: 'handoff-picker-title',
    closeLabel: 'Close tool picker'
  });

  const pickerFileMeta = document.createElement('div');
  pickerFileMeta.className = 'file-list-item';

  const pickerList = document.createElement('div');
  pickerList.className = 'picker-tool-grid';

  pickerDialog.append(pickerHeader, pickerFileMeta, pickerList);
  pickerBackdrop.appendChild(pickerDialog);

  document.body.append(dropOverlay, pickerBackdrop);

  function syncViewToggle() {
    gridViewBtn.classList.toggle('is-active', viewMode === 'grid');
    gridViewBtn.setAttribute('aria-pressed', String(viewMode === 'grid'));
    listViewBtn.classList.toggle('is-active', viewMode === 'list');
    listViewBtn.setAttribute('aria-pressed', String(viewMode === 'list'));
  }

  function createToolCard(tool, favSet) {
    const favorited = favSet.has(tool.id);

    const card = document.createElement('article');
    card.className = 'tool-card';
    card.dataset.category = tool.category;

    const makeFavBtn = (extraClass = '') => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = [
        'btn btn-ghost icon-btn fav-btn',
        favorited ? 'is-favorited' : '',
        extraClass
      ]
        .filter(Boolean)
        .join(' ');
      btn.dataset.favId = tool.id;
      btn.setAttribute('aria-pressed', String(favorited));
      btn.setAttribute(
        'aria-label',
        favorited ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`
      );
      btn.title = favorited ? 'Remove from favorites' : 'Add to favorites';
      btn.textContent = favorited ? '★' : '☆';
      return btn;
    };

    const top = document.createElement('div');
    top.className = 'tool-card-top';

    const icon = document.createElement('span');
    icon.className = 'tool-card-icon';
    icon.innerHTML = tool.icon;

    top.append(icon, makeFavBtn());

    const body = document.createElement('div');
    body.className = 'tool-card-body';

    const name = document.createElement('h3');
    name.className = 'tool-card-title';

    const link = document.createElement('a');
    link.href = `#/tool/${encodeURIComponent(tool.id)}`;
    link.className = 'tool-card-link';
    link.textContent = tool.name;
    name.appendChild(link);

    const desc = document.createElement('p');
    desc.className = 'tool-card-desc';
    desc.textContent = tool.description;

    body.append(name, desc);

    const footer = document.createElement('div');
    footer.className = 'tool-card-footer';

    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = getCategoryLabel(tool.category);

    const openBtn = document.createElement('a');
    openBtn.href = `#/tool/${encodeURIComponent(tool.id)}`;
    openBtn.className = 'btn btn-secondary tool-card-open-btn';
    openBtn.textContent = 'Open →';

    footer.append(badge, openBtn, makeFavBtn('tool-card-list-fav'));

    card.append(top, body, footer);
    return card;
  }

  function updateFavoritePillCount(favSet) {
    const favPill = pillButtons.find((btn) => btn.dataset.category === 'favorites');
    const countEl = favPill ? favPill.querySelector('.pill-count') : null;
    if (countEl) {
      countEl.textContent = String(favSet.size);
    }
  }

  function renderQuickSections(favSet) {
    const showQuick = activeCategory === 'all' && !searchQuery.trim();
    if (!showQuick) {
      quickSections.hidden = true;
      quickSections.replaceChildren();
      return;
    }

    const favTools = getFavorites().map((id) => getById(id)).filter(Boolean);
    const recentTools = getRecentTools().map((id) => getById(id)).filter(Boolean);

    if (favTools.length === 0 && recentTools.length === 0) {
      quickSections.hidden = true;
      quickSections.replaceChildren();
      return;
    }

    const frag = document.createDocumentFragment();

    if (recentTools.length > 0) {
      const sec = document.createElement('section');
      sec.className = 'recent-strip-section stack';
      sec.setAttribute('aria-labelledby', 'home-recent-heading');

      const header = document.createElement('div');
      header.className = 'recent-strip-header';

      const h2 = document.createElement('h2');
      h2.id = 'home-recent-heading';
      h2.className = 'recent-strip-title';
      h2.textContent = 'Recently Used';

      const clearRecentBtn = document.createElement('button');
      clearRecentBtn.type = 'button';
      clearRecentBtn.className = 'btn btn-ghost recent-clear-btn';
      clearRecentBtn.dataset.action = 'clear-recent';
      clearRecentBtn.textContent = 'Clear';

      header.append(h2, clearRecentBtn);

      const strip = document.createElement('div');
      strip.className = 'recent-strip';

      for (const tool of recentTools) {
        const chip = document.createElement('div');
        chip.className = 'recent-chip';
        chip.dataset.category = tool.category;

        const link = document.createElement('a');
        link.href = `#/tool/${encodeURIComponent(tool.id)}`;
        link.className = 'recent-chip-link';

        const icon = document.createElement('span');
        icon.className = 'recent-chip-icon';
        icon.innerHTML = tool.icon;

        const label = document.createElement('span');
        label.textContent = tool.name;

        link.append(icon, label);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'recent-chip-remove';
        removeBtn.dataset.removeRecent = tool.id;
        removeBtn.setAttribute('aria-label', `Remove ${tool.name} from recently used`);
        removeBtn.title = 'Remove';
        removeBtn.textContent = '×';

        chip.append(link, removeBtn);
        strip.appendChild(chip);
      }

      sec.append(header, strip);
      frag.appendChild(sec);
    }

    if (favTools.length > 0) {
      const sec = document.createElement('section');
      sec.className = 'category-section stack';
      sec.setAttribute('aria-labelledby', 'home-favorites-heading');

      const header = document.createElement('div');
      header.className = 'category-header';

      const h2 = document.createElement('h2');
      h2.id = 'home-favorites-heading';
      h2.className = 'category-title';
      h2.textContent = 'Favorites';

      const countBadge = document.createElement('span');
      countBadge.className = 'badge';
      countBadge.textContent = favTools.length === 1 ? '1 tool' : `${favTools.length} tools`;

      header.append(h2, countBadge);

      const grid = document.createElement('div');
      grid.className = viewMode === 'list' ? 'tool-grid is-list-view' : 'tool-grid';
      for (const tool of favTools) {
        grid.appendChild(createToolCard(tool, favSet));
      }

      sec.append(header, grid);
      frag.appendChild(sec);
    }

    quickSections.hidden = false;
    quickSections.replaceChildren(frag);
  }

  function buildWheelToolCards(categoryId) {
    const favSet = new Set(getFavorites().filter((id) => getById(id)));
    const frag = document.createDocumentFragment();
    for (const tool of getByCategory(categoryId)) {
      frag.appendChild(createToolCard(tool, favSet));
    }
    return frag;
  }

  function syncWheelSearchState() {
    if (wheel) wheel.setSearchActive(Boolean(searchQuery.trim()) || activeCategory !== 'all');
  }

  function setBackgroundInert(inert) {
    hero.inert = inert;
    quickSections.inert = inert;
    resultsContainer.inert = inert;
  }

  function initCategoryWheel() {
    const token = ++wheelToken;
    import('../components/categoryWheel.js')
      .then(({ createCategoryWheel }) => {
        if (token !== wheelToken || !root.isConnected) return;
        const instance = createCategoryWheel({
          categories: populatedCategories,
          createToolCards: buildWheelToolCards,
          onModeChange: setBackgroundInert
        });
        wheel = instance;
        hero.after(instance.stage);
        instance.relayout();
        syncWheelSearchState();
      })
      .catch((err) => {
        console.error('Category wheel failed to load:', err);
        showToast('Category wheel could not load. All tools are still available below.', 'info');
      });
  }

  function updateResults() {
    syncViewToggle();
    const favIds = getFavorites().filter((id) => getById(id));
    const favSet = new Set(favIds);
    updateFavoritePillCount(favSet);
    renderQuickSections(favSet);
    syncWheelSearchState();
    if (wheel) wheel.refreshOpenCategory();

    const baseMatches = activeCategory === 'favorites'
      ? searchTools(searchQuery, 'all').filter((tool) => favSet.has(tool.id))
      : searchTools(searchQuery, activeCategory);

    const totalLabel = baseMatches.length === 1 ? '1 tool' : `${baseMatches.length} tools`;
    resultsCount.textContent = searchQuery.trim()
      ? `${totalLabel} for "${searchQuery.trim()}" · 100% offline · 0 uploads`
      : `${totalLabel} · 100% offline · 0 uploads`;

    if (baseMatches.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'card empty-state stack';

      const emptyIcon = document.createElement('div');
      emptyIcon.className = 'empty-state-icon';
      emptyIcon.innerHTML = SEARCH_ICON;

      const emptyTitle = document.createElement('h2');
      emptyTitle.textContent = activeCategory === 'favorites' && !searchQuery.trim()
        ? 'No favorite tools yet'
        : 'No matching tools found';

      const emptyText = document.createElement('p');
      emptyText.className = 'muted';
      emptyText.textContent = activeCategory === 'favorites' && !searchQuery.trim()
        ? 'Tap the star icon on any tool card to pin it to Favorites.'
        : 'Try a different keyword or reset the category filter.';

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'btn btn-secondary';
      resetBtn.textContent = activeCategory === 'favorites' && !searchQuery.trim() ? 'Show all tools' : 'Reset filters';
      resetBtn.addEventListener('click', () => {
        searchQuery = '';
        activeCategory = 'all';
        searchInput.value = '';
        syncPills();
        updateResults();
        searchInput.focus();
      });

      empty.append(emptyIcon, emptyTitle, emptyText, resetBtn);
      resultsContainer.className = 'stack';
      resultsContainer.replaceChildren(empty);
      return;
    }

    const grouped = new Map();
    for (const cat of CATEGORIES) {
      grouped.set(cat.id, []);
    }
    for (const tool of baseMatches) {
      if (!grouped.has(tool.category)) {
        grouped.set(tool.category, []);
      }
      grouped.get(tool.category).push(tool);
    }

    resultsContainer.className = 'category-groups stack';
    const fragment = document.createDocumentFragment();

    for (const [categoryId, tools] of grouped.entries()) {
      if (tools.length === 0) continue;

      const section = document.createElement('section');
      section.className = 'category-section stack';
      const headingId = `category-heading-${categoryId}`;
      section.setAttribute('aria-labelledby', headingId);

      const sectionHeader = document.createElement('div');
      sectionHeader.className = 'category-header';

      const heading = document.createElement('h2');
      heading.id = headingId;
      heading.className = 'category-title';
      heading.textContent = getCategoryLabel(categoryId);

      const countBadge = document.createElement('span');
      countBadge.className = 'badge';
      countBadge.textContent = tools.length === 1 ? '1 tool' : `${tools.length} tools`;

      sectionHeader.append(heading, countBadge);

      const grid = document.createElement('div');
      grid.className = viewMode === 'list' ? 'tool-grid is-list-view' : 'tool-grid';

      for (const tool of tools) {
        grid.appendChild(createToolCard(tool, favSet));
      }

      section.append(sectionHeader, grid);
      fragment.appendChild(section);
    }

    resultsContainer.replaceChildren(fragment);
  }

  function syncPills() {
    for (const btn of pillButtons) {
      const active = btn.dataset.category === activeCategory;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }

  function closePicker() {
    if (!pickerOpen) return;
    pickerOpen = false;
    pickerBackdrop.hidden = true;
    pickerList.replaceChildren();
  }

  function openPickerForFiles(files) {
    const first = files[0];
    const kind = detectFileKind(first);
    if (!kind) {
      showToast('Drop a PDF or image file (PNG, JPG, WebP, AVIF, BMP, GIF).', 'warning');
      return;
    }

    const compatibleIds = getCompatibleToolIds(kind);
    const tools = compatibleIds.map((id) => getById(id)).filter(Boolean);
    if (tools.length === 0) return;

    const fileMain = document.createElement('div');
    fileMain.className = 'file-item-info';
    const fileNameEl = document.createElement('span');
    fileNameEl.className = 'file-item-name';
    fileNameEl.textContent = files.length === 1 ? first.name : `${files.length} files (${first.name}, ...)`;
    const fileSizeEl = document.createElement('span');
    fileSizeEl.className = 'file-item-size muted';
    const totalBytes = files.reduce((sum, f) => sum + (f.size || 0), 0);
    fileSizeEl.textContent = `${kind.toUpperCase()} · ${formatFileSize(totalBytes)}`;
    fileMain.append(fileNameEl, fileSizeEl);

    const fileBadge = document.createElement('span');
    fileBadge.className = 'badge';
    fileBadge.textContent = `${tools.length} matching tools`;
    pickerFileMeta.replaceChildren(fileMain, fileBadge);

    const frag = document.createDocumentFragment();
    for (const tool of tools) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'picker-tool-card';
      item.dataset.category = tool.category;

      const top = document.createElement('div');
      top.className = 'picker-tool-card-top';

      const icon = document.createElement('span');
      icon.className = 'tool-card-icon';
      icon.innerHTML = tool.icon;

      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = getCategoryLabel(tool.category);

      top.append(icon);

      const name = document.createElement('span');
      name.className = 'picker-tool-card-title';
      name.textContent = tool.name;

      const desc = document.createElement('span');
      desc.className = 'picker-tool-card-desc';
      desc.textContent = tool.description;

      const footer = document.createElement('div');
      footer.className = 'picker-tool-card-footer';

      const openPill = document.createElement('span');
      openPill.className = 'btn btn-secondary tool-card-open-btn';
      openPill.textContent = 'Open →';

      footer.append(badge, openPill);
      item.append(top, name, desc, footer);
      item.addEventListener('click', () => {
        closePicker();
        setPendingHandoff(files, tool.id);
        window.location.hash = `#/tool/${encodeURIComponent(tool.id)}`;
      });
      frag.appendChild(item);
    }

    pickerList.replaceChildren(frag);
    pickerOpen = true;
    pickerBackdrop.hidden = false;
    pickerCloseBtn.focus();
  }

  function hasFilesTransfer(event) {
    const types = event.dataTransfer && event.dataTransfer.types;
    return Boolean(types && Array.from(types).includes('Files'));
  }

  function handleDocDragEnter(event) {
    if (!hasFilesTransfer(event)) return;
    event.preventDefault();
    dragDepth += 1;
    dropOverlay.hidden = false;
  }

  function handleDocDragOver(event) {
    if (!hasFilesTransfer(event)) return;
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  function handleDocDragLeave(event) {
    if (!hasFilesTransfer(event)) return;
    event.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      dropOverlay.hidden = true;
    }
  }

  function handleDocDrop(event) {
    if (!hasFilesTransfer(event)) return;
    event.preventDefault();
    dragDepth = 0;
    dropOverlay.hidden = true;
    const files = Array.from(event.dataTransfer?.files || []);
    if (files.length > 0) {
      openPickerForFiles(files);
    }
  }

  function handlePickerKeydown(event) {
    if (pickerOpen && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closePicker();
    }
  }

  function handlePickerBackdropClick(event) {
    if (event.target === pickerBackdrop) {
      closePicker();
    }
  }

  function handleSearchInput(event) {
    searchQuery = event.target.value;
    updateResults();
  }

  function handleFilterClick(event) {
    const btn = event.target.closest('.filter-pill');
    if (!btn) return;
    activeCategory = btn.dataset.category || 'all';
    syncPills();
    updateResults();
  }

  function handleViewToggleClick(event) {
    const btn = event.target.closest('.view-toggle-btn');
    if (!btn) return;
    viewMode = setViewMode(btn.dataset.view);
    updateResults();
  }

  function handleRootClick(event) {
    const favBtn = event.target.closest('.fav-btn');
    if (favBtn && favBtn.dataset.favId) {
      event.preventDefault();
      event.stopPropagation();
      toggleFavorite(favBtn.dataset.favId);
      updateResults();
      return;
    }

    const removeRecentBtn = event.target.closest('button[data-remove-recent]');
    if (removeRecentBtn) {
      removeRecentTool(removeRecentBtn.dataset.removeRecent);
      updateResults();
      return;
    }

    const clearRecentBtn = event.target.closest('button[data-action="clear-recent"]');
    if (clearRecentBtn) {
      clearRecentTools();
      updateResults();
    }
  }

  function handleDataCleared() {
    viewMode = getViewMode();
    updateResults();
  }

  searchInput.addEventListener('input', handleSearchInput);
  filterBar.addEventListener('click', handleFilterClick);
  viewToggleGroup.addEventListener('click', handleViewToggleClick);
  root.addEventListener('click', handleRootClick);
  pickerCloseBtn.addEventListener('click', closePicker);
  pickerBackdrop.addEventListener('click', handlePickerBackdropClick);
  document.addEventListener('keydown', handlePickerKeydown);
  document.addEventListener('dragenter', handleDocDragEnter);
  document.addEventListener('dragover', handleDocDragOver);
  document.addEventListener('dragleave', handleDocDragLeave);
  document.addEventListener('drop', handleDocDrop);
  window.addEventListener('localtools:data-cleared', handleDataCleared);

  root.append(hero, quickSections, resultsContainer);
  container.replaceChildren(root);
  updateResults();
  initCategoryWheel();

  return () => {
    wheelToken += 1;
    if (wheel) {
      wheel.destroy();
      wheel = null;
    }
    searchInput.removeEventListener('input', handleSearchInput);
    filterBar.removeEventListener('click', handleFilterClick);
    viewToggleGroup.removeEventListener('click', handleViewToggleClick);
    root.removeEventListener('click', handleRootClick);
    pickerCloseBtn.removeEventListener('click', closePicker);
    pickerBackdrop.removeEventListener('click', handlePickerBackdropClick);
    document.removeEventListener('keydown', handlePickerKeydown);
    document.removeEventListener('dragenter', handleDocDragEnter);
    document.removeEventListener('dragover', handleDocDragOver);
    document.removeEventListener('dragleave', handleDocDragLeave);
    document.removeEventListener('drop', handleDocDrop);
    window.removeEventListener('localtools:data-cleared', handleDataCleared);
    dropOverlay.remove();
    pickerBackdrop.remove();
  };
}
