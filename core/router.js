import { renderHome } from './home.js';
import { getById, getCategoryLabel } from './registry.js';
import { isFavorite, recordRecentTool, toggleFavorite } from './storage.js';

const APP_NAME = 'LocalTools';
const DEFAULT_DESCRIPTION = 'All-in-one browser tools that run 100% on your device. No uploads, no accounts.';

let activeCleanup = null;
let renderToken = 0;

function runCleanup() {
  if (typeof activeCleanup === 'function') {
    try {
      activeCleanup();
    } catch (err) {
      console.error('Tool cleanup error:', err);
    }
  }
  activeCleanup = null;
}

function setMetaTag(selector, content) {
  const el = document.querySelector(selector);
  if (el) {
    el.setAttribute('content', content);
  }
}

function updateMeta(title, description) {
  const desc = description || DEFAULT_DESCRIPTION;
  document.title = title;
  setMetaTag('meta[name="description"]', desc);
  setMetaTag('meta[property="og:title"]', title);
  setMetaTag('meta[property="og:description"]', desc);
  setMetaTag('meta[name="twitter:title"]', title);
  setMetaTag('meta[name="twitter:description"]', desc);
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function parseHash() {
  const raw = window.location.hash || '#/';
  const path = raw.startsWith('#') ? raw.slice(1) : raw;
  const withLeadingSlash = path.startsWith('/') ? path : `/${path}`;
  const normalized = withLeadingSlash.length > 1 ? withLeadingSlash.replace(/\/+$/, '') : withLeadingSlash;

  if (normalized === '/' || normalized === '') {
    return { name: 'home' };
  }

  const toolMatch = normalized.match(/^\/tool\/([^/]+)$/);
  if (toolMatch) {
    return { name: 'tool', id: safeDecode(toolMatch[1]) };
  }

  return { name: 'not-found', path: normalized };
}

function renderHomeRoute(container, onOpenPalette) {
  updateMeta(`${APP_NAME} – Free online tools that run on your device`, DEFAULT_DESCRIPTION);
  activeCleanup = renderHome(container, { onOpenPalette });
}

function renderMessageCard(container, { title, message, isError = false }) {
  const card = document.createElement('section');
  card.className = 'card stack';

  const alert = document.createElement('div');
  alert.className = isError ? 'alert alert-error stack' : 'alert stack';

  const heading = document.createElement('h1');
  heading.textContent = title;

  const body = document.createElement('p');
  body.textContent = message;

  const actions = document.createElement('div');
  actions.className = 'row';

  const homeLink = document.createElement('a');
  homeLink.href = '#/';
  homeLink.className = 'btn btn-secondary';
  homeLink.textContent = 'Back to Home';

  actions.appendChild(homeLink);
  alert.append(heading, body, actions);
  card.appendChild(alert);
  container.replaceChildren(card);
}

async function renderTool(container, id, token) {
  const entry = getById(id);
  if (!entry) {
    updateMeta(`Tool not found – ${APP_NAME}`, DEFAULT_DESCRIPTION);
    renderMessageCard(container, {
      title: 'Tool not found',
      message: `No tool matches "${id}". Choose an available tool from the sidebar or return home.`,
      isError: true
    });
    return;
  }

  const loading = document.createElement('section');
  loading.className = 'card';
  loading.textContent = `Loading ${entry.name}...`;
  container.replaceChildren(loading);

  try {
    const mod = await entry.load();
    if (token !== renderToken) return;

    const tool = mod?.default;
    if (!tool || typeof tool.render !== 'function') {
      throw new Error('Invalid tool module contract.');
    }

    updateMeta(`${tool.name} – ${APP_NAME}`, tool.description);
    recordRecentTool(tool.id);

    const wrapper = document.createElement('section');
    wrapper.className = `card stack tool-${tool.id}`;

    const header = document.createElement('header');
    header.className = 'tool-header';

    const titleRow = document.createElement('div');
    titleRow.className = 'tool-title-row';

    const title = document.createElement('h1');
    title.className = 'tool-title';
    title.textContent = tool.name;

    const catBadge = document.createElement('span');
    catBadge.className = 'badge';
    catBadge.textContent = getCategoryLabel(tool.category);

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = 'btn btn-ghost tool-fav-btn';

    function syncFavBtn(favorited) {
      favBtn.classList.toggle('is-favorited', favorited);
      favBtn.setAttribute('aria-pressed', String(favorited));
      favBtn.textContent = favorited ? '★ Favorited' : '☆ Favorite';
    }

    syncFavBtn(isFavorite(tool.id));

    function handleFavClick() {
      const res = toggleFavorite(tool.id);
      syncFavBtn(res.isFavorite);
    }

    favBtn.addEventListener('click', handleFavClick);
    titleRow.append(title, catBadge, favBtn);

    const desc = document.createElement('p');
    desc.className = 'tool-description';
    desc.textContent = tool.description;

    header.append(titleRow, desc);

    const body = document.createElement('div');
    body.className = 'stack';

    wrapper.append(header, body);
    container.replaceChildren(wrapper);

    const returnedCleanup = tool.render(body);
    activeCleanup = () => {
      favBtn.removeEventListener('click', handleFavClick);
      if (typeof returnedCleanup === 'function') returnedCleanup();
      if (typeof tool.destroy === 'function') tool.destroy();
    };
  } catch (err) {
    if (token !== renderToken) return;
    console.error('Failed to render tool:', err);
    updateMeta(`Error – ${APP_NAME}`, DEFAULT_DESCRIPTION);
    renderMessageCard(container, {
      title: `Could not load ${entry.name}`,
      message: 'Something went wrong while loading this tool. Please try again or return home.',
      isError: true
    });
  }
}

export function initRouter({ container, onRouteChange, onOpenPalette }) {
  async function handleRoute() {
    const token = ++renderToken;
    runCleanup();

    const route = parseHash();
    if (typeof onRouteChange === 'function') {
      onRouteChange(route);
    }

    if (route.name === 'home') {
      renderHomeRoute(container, onOpenPalette);
      return;
    }

    if (route.name === 'tool') {
      await renderTool(container, route.id, token);
      return;
    }

    updateMeta(`Page not found – ${APP_NAME}`, DEFAULT_DESCRIPTION);
    renderMessageCard(container, {
      title: 'Page not found',
      message: `The route "${route.path}" does not exist.`,
      isError: true
    });
  }

  window.addEventListener('hashchange', handleRoute);
  handleRoute();

  return () => {
    window.removeEventListener('hashchange', handleRoute);
    runCleanup();
  };
}
