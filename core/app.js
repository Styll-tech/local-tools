import { initCommandPalette } from '../components/commandPalette.js';
import { initDataModal } from '../components/dataModal.js';
import { initShortcutsModal } from '../components/shortcutsModal.js';
import { CATEGORIES, getByCategory } from './registry.js';
import { initRouter } from './router.js';
import {
  clearRecentTools,
  getSidebarCollapsed,
  getTheme,
  setSidebarCollapsed,
  setTheme
} from './storage.js';

const SUN_ICON = `
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="5"></circle>
    <line x1="12" y1="1" x2="12" y2="3"></line>
    <line x1="12" y1="21" x2="12" y2="23"></line>
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
    <line x1="1" y1="12" x2="3" y2="12"></line>
    <line x1="21" y1="12" x2="23" y2="12"></line>
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
  </svg>
`;

const MOON_ICON = `
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
  </svg>
`;

const HOME_ICON = `
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
    <polyline points="9 22 9 12 15 12 15 22"></polyline>
  </svg>
`;

function applyTheme(theme) {
  const resolved = setTheme(theme);
  document.documentElement.setAttribute('data-theme', resolved);

  const nextLabel = resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  const iconMarkup = resolved === 'dark' ? SUN_ICON : MOON_ICON;

  const toggleBtn = document.getElementById('theme-toggle');
  const iconEl = document.getElementById('theme-icon');
  if (toggleBtn && iconEl) {
    toggleBtn.setAttribute('aria-label', nextLabel);
    toggleBtn.setAttribute('title', `${nextLabel} (T)`);
    iconEl.innerHTML = iconMarkup;
  }

  const bottomThemeBtn = document.getElementById('bottom-theme-btn');
  const bottomThemeIcon = document.getElementById('bottom-theme-icon');
  const bottomThemeLabel = document.getElementById('bottom-theme-label');
  if (bottomThemeBtn && bottomThemeIcon) {
    bottomThemeBtn.setAttribute('aria-label', nextLabel);
    bottomThemeIcon.innerHTML = iconMarkup;
    if (bottomThemeLabel) {
      bottomThemeLabel.textContent = resolved === 'dark' ? 'Light' : 'Dark';
    }
  }
}

function applySidebarCollapsed(collapsed) {
  const resolved = setSidebarCollapsed(collapsed);
  const shell = document.querySelector('.app-shell');
  const btn = document.getElementById('sidebar-collapse-btn');
  if (shell) {
    shell.classList.toggle('is-sidebar-collapsed', resolved);
  }
  if (btn) {
    btn.setAttribute('aria-expanded', String(!resolved));
    btn.setAttribute('aria-label', resolved ? 'Expand sidebar (B)' : 'Collapse sidebar (B)');
    btn.setAttribute('title', resolved ? 'Expand sidebar (B)' : 'Collapse sidebar (B)');
  }
}

function renderSidebar(navEl) {
  const fragment = document.createDocumentFragment();

  const homeGroup = document.createElement('div');
  homeGroup.className = 'nav-group';

  const homeLink = document.createElement('a');
  homeLink.href = '#/';
  homeLink.className = 'nav-link';
  homeLink.dataset.route = 'home';
  homeLink.title = 'Home';
  homeLink.setAttribute('aria-label', 'Home');

  const homeIcon = document.createElement('span');
  homeIcon.className = 'nav-link-icon';
  homeIcon.innerHTML = HOME_ICON;

  const homeText = document.createElement('span');
  homeText.className = 'nav-link-label';
  homeText.textContent = 'Home';

  homeLink.append(homeIcon, homeText);
  homeGroup.appendChild(homeLink);
  fragment.appendChild(homeGroup);

  for (const category of CATEGORIES) {
    const tools = getByCategory(category.id);
    if (tools.length === 0) continue;

    const group = document.createElement('div');
    group.className = 'nav-group';

    const label = document.createElement('div');
    label.className = 'nav-group-label';
    label.textContent = category.label;
    group.appendChild(label);

    for (const tool of tools) {
      const link = document.createElement('a');
      link.href = `#/tool/${encodeURIComponent(tool.id)}`;
      link.className = 'nav-link';
      link.dataset.toolId = tool.id;
      link.dataset.category = tool.category;
      link.title = tool.name;
      link.setAttribute('aria-label', tool.name);

      const icon = document.createElement('span');
      icon.className = 'nav-link-icon';
      icon.innerHTML = tool.icon;

      const name = document.createElement('span');
      name.className = 'nav-link-label';
      name.textContent = tool.name;

      link.append(icon, name);
      group.appendChild(link);
    }

    fragment.appendChild(group);
  }

  navEl.replaceChildren(fragment);
}

function updateActiveNav(navEl, route) {
  const links = navEl.querySelectorAll('.nav-link');
  let activeLink = null;
  for (const link of links) {
    const isHome = route.name === 'home' && link.dataset.route === 'home';
    const isTool = route.name === 'tool' && link.dataset.toolId === route.id;
    const active = isHome || isTool;
    link.classList.toggle('is-active', active);
    if (active) {
      link.setAttribute('aria-current', 'page');
      activeLink = link;
    } else {
      link.removeAttribute('aria-current');
    }
  }

  if (activeLink && route.name === 'tool' && typeof activeLink.scrollIntoView === 'function') {
    activeLink.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  const bottomHome = document.querySelector('.bottom-nav-item[data-bottom-route="home"]');
  if (bottomHome) {
    const isHome = route.name === 'home';
    bottomHome.classList.toggle('is-active', isHome);
    if (isHome) {
      bottomHome.setAttribute('aria-current', 'page');
    } else {
      bottomHome.removeAttribute('aria-current');
    }
  }
}

function setupMobileDrawer() {
  const sidebar = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const openBtn = document.getElementById('menu-toggle');
  const bottomMenuBtn = document.getElementById('bottom-menu-btn');
  const closeBtn = document.getElementById('sidebar-close');

  function setOpen(open) {
    sidebar.classList.toggle('is-open', open);
    backdrop.hidden = !open;
    openBtn.setAttribute('aria-expanded', String(open));
    if (bottomMenuBtn) {
      bottomMenuBtn.setAttribute('aria-expanded', String(open));
      bottomMenuBtn.classList.toggle('is-active', open);
    }
  }

  openBtn.addEventListener('click', () => setOpen(true));
  if (bottomMenuBtn) {
    bottomMenuBtn.addEventListener('click', () => {
      setOpen(!sidebar.classList.contains('is-open'));
    });
  }
  closeBtn.addEventListener('click', () => setOpen(false));
  backdrop.addEventListener('click', () => setOpen(false));

  return {
    isOpen: () => sidebar.classList.contains('is-open'),
    close: () => setOpen(false),
    focusOpenBtn: () => openBtn.focus()
  };
}

function isTypingTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function updateOfflineBadge(ready) {
  const dot = document.getElementById('offline-status-dot');
  const text = document.getElementById('offline-status-text');
  if (dot) {
    dot.classList.toggle('is-pending', !ready);
  }
  if (text) {
    text.textContent = ready ? 'Offline Ready' : 'Local Only';
  }
}

function init() {
  applyTheme(getTheme());
  applySidebarCollapsed(getSidebarCollapsed());

  const toggleTheme = () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  };

  const toggleSidebar = () => {
    const shell = document.querySelector('.app-shell');
    const collapsed = shell ? shell.classList.contains('is-sidebar-collapsed') : false;
    applySidebarCollapsed(!collapsed);
  };

  const themeToggle = document.getElementById('theme-toggle');
  themeToggle.addEventListener('click', toggleTheme);

  const bottomThemeBtn = document.getElementById('bottom-theme-btn');
  if (bottomThemeBtn) {
    bottomThemeBtn.addEventListener('click', toggleTheme);
  }

  const collapseBtn = document.getElementById('sidebar-collapse-btn');
  if (collapseBtn) {
    collapseBtn.addEventListener('click', toggleSidebar);
  }

  const navEl = document.getElementById('sidebar-nav');
  renderSidebar(navEl);

  const drawer = setupMobileDrawer();
  const shortcutsModal = initShortcutsModal();
  const dataModal = initDataModal({
    onDataCleared() {
      applySidebarCollapsed(false);
      window.dispatchEvent(new CustomEvent('localtools:data-cleared'));
    }
  });

  const paletteTrigger = document.getElementById('palette-trigger');
  const palette = initCommandPalette({
    triggerButton: paletteTrigger,
    onToggleTheme: toggleTheme,
    onToggleSidebar: toggleSidebar,
    onClearRecent: () => {
      clearRecentTools();
      window.dispatchEvent(new CustomEvent('localtools:data-cleared'));
    },
    onOpenShortcuts: () => shortcutsModal.open()
  });

  const bottomSearchBtn = document.getElementById('bottom-search-btn');
  if (bottomSearchBtn) {
    bottomSearchBtn.addEventListener('click', () => palette.open());
  }

  const offlineBtn = document.getElementById('offline-status-btn');
  if (offlineBtn) {
    offlineBtn.addEventListener('click', () => {
      drawer.close();
      dataModal.open();
    });
  }

  const shortcutsTrigger = document.getElementById('shortcuts-trigger');
  if (shortcutsTrigger) {
    shortcutsTrigger.addEventListener('click', () => shortcutsModal.open());
  }

  const sidebarShortcutsBtn = document.getElementById('sidebar-shortcuts-btn');
  if (sidebarShortcutsBtn) {
    sidebarShortcutsBtn.addEventListener('click', () => {
      drawer.close();
      shortcutsModal.open();
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented) return;

    if (event.key === 'Escape') {
      if (drawer.isOpen()) {
        drawer.close();
        drawer.focusOpenBtn();
        return;
      }
      if (
        !palette.isOpen() &&
        !dataModal.isOpen() &&
        !shortcutsModal.isOpen() &&
        !document.querySelector('.modal-backdrop:not([hidden])') &&
        window.location.hash &&
        window.location.hash !== '#/'
      ) {
        window.location.hash = '#/';
      }
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isTypingTarget(event.target)) return;

    if (event.key === '/') {
      event.preventDefault();
      palette.open();
    } else if (event.key === '?') {
      event.preventDefault();
      if (shortcutsModal.isOpen()) shortcutsModal.close();
      else shortcutsModal.open();
    } else if (event.key.toLowerCase() === 't') {
      event.preventDefault();
      toggleTheme();
    } else if (event.key.toLowerCase() === 'b') {
      event.preventDefault();
      toggleSidebar();
    }
  });

  const viewEl = document.getElementById('app-view');

  initRouter({
    container: viewEl,
    onOpenPalette: () => palette.open(),
    onRouteChange(route) {
      updateActiveNav(navEl, route);
      drawer.close();
    }
  });

  if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
    navigator.serviceWorker
      .register('./service-worker.js', { updateViaCache: 'none' })
      .then(() => navigator.serviceWorker.ready)
      .then(() => updateOfflineBadge(true))
      .catch(() => updateOfflineBadge(false));
  }
}

init();
