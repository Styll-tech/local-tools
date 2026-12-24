const PREFIX = 'app_';

export function getItem(key, fallback = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function setItem(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeItem(key) {
  try {
    localStorage.removeItem(PREFIX + key);
    return true;
  } catch {
    return false;
  }
}

export function getTheme() {
  try {
    const raw = localStorage.getItem('app_theme');
    if (raw === 'light' || raw === 'dark') return raw;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

export function setTheme(theme) {
  const next = theme === 'light' ? 'light' : 'dark';
  try {
    localStorage.setItem('app_theme', next);
  } catch {
    // ignore storage errors
  }
  return next;
}

const FAVORITES_KEY = 'favorites';
const RECENT_KEY = 'recent_tools';
const MAX_RECENT = 6;

function readIdList(key) {
  const raw = getItem(key, []);
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw.filter((id) => typeof id === 'string' && id.trim().length > 0)));
}

export function getFavorites() {
  return readIdList(FAVORITES_KEY);
}

export function isFavorite(toolId) {
  return getFavorites().includes(toolId);
}

export function toggleFavorite(toolId) {
  const current = getFavorites();
  const exists = current.includes(toolId);
  const next = exists ? current.filter((id) => id !== toolId) : [toolId, ...current];
  setItem(FAVORITES_KEY, next);
  return { favorites: next, isFavorite: !exists };
}

export function getRecentTools() {
  return readIdList(RECENT_KEY).slice(0, MAX_RECENT);
}

export function recordRecentTool(toolId) {
  if (!toolId) return [];
  const current = readIdList(RECENT_KEY).filter((id) => id !== toolId);
  const next = [toolId, ...current].slice(0, MAX_RECENT);
  setItem(RECENT_KEY, next);
  return next;
}

export function clearRecentTools() {
  setItem(RECENT_KEY, []);
}

export function removeRecentTool(toolId) {
  const next = getRecentTools().filter((id) => id !== toolId);
  setItem(RECENT_KEY, next);
  return next;
}

export function getViewMode() {
  const val = getItem('view_mode', 'grid');
  return val === 'list' ? 'list' : 'grid';
}

export function setViewMode(mode) {
  const next = mode === 'list' ? 'list' : 'grid';
  setItem('view_mode', next);
  return next;
}

export function getSidebarCollapsed() {
  return Boolean(getItem('sidebar_collapsed', false));
}

export function setSidebarCollapsed(collapsed) {
  const next = Boolean(collapsed);
  setItem('sidebar_collapsed', next);
  return next;
}

export function getStorageSummary() {
  const snippets = getItem('snippets', []);
  return {
    favoritesCount: getFavorites().length,
    recentCount: getRecentTools().length,
    snippetsCount: Array.isArray(snippets) ? snippets.length : 0
  };
}

export function clearAllLocalData() {
  removeItem(FAVORITES_KEY);
  removeItem(RECENT_KEY);
  removeItem('snippets');
  removeItem('view_mode');
  removeItem('sidebar_collapsed');
}
