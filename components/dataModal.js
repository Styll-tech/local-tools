import { clearAllLocalData, getStorageSummary } from '../core/storage.js';
import { createModalHeader } from '../core/utils.js';
import { showToast } from './toast.js';

export function initDataModal({ onDataCleared } = {}) {
  let openState = false;
  let confirmingClear = false;
  let lastFocused = null;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.hidden = true;

  const dialog = document.createElement('div');
  dialog.className = 'modal-dialog stack';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'data-modal-title');

  const { header, closeBtn } = createModalHeader({
    titleText: 'Privacy, Offline & Local Data',
    titleId: 'data-modal-title',
    closeLabel: 'Close modal'
  });

  const guarantee = document.createElement('div');
  guarantee.className = 'alert alert-success';
  guarantee.textContent =
    'LocalTools runs 100% in your browser. Files, snippets, and preferences never leave your device.';

  const summaryList = document.createElement('div');
  summaryList.className = 'kv-list';

  const actions = document.createElement('div');
  actions.className = 'row';

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'btn btn-danger';
  clearBtn.textContent = 'Clear Local Data';

  const confirmBtn = document.createElement('button');
  confirmBtn.type = 'button';
  confirmBtn.className = 'btn btn-danger';
  confirmBtn.textContent = 'Confirm Clear All Data';
  confirmBtn.hidden = true;

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn btn-secondary';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.hidden = true;

  actions.append(clearBtn, confirmBtn, cancelBtn);
  dialog.append(header, guarantee, summaryList, actions);
  backdrop.appendChild(dialog);
  document.body.appendChild(backdrop);

  async function renderSummary() {
    const summary = getStorageSummary();
    let swStatus = 'Browser cache only';
    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && reg.active) {
          swStatus = 'Offline Ready (Service Worker active)';
        }
      } catch {
        // ignore
      }
    }

    const rows = [
      ['Offline Status', swStatus],
      ['Favorites', `${summary.favoritesCount} pinned`],
      ['Recently Used', `${summary.recentCount} tools`],
      ['Saved Snippets', `${summary.snippetsCount} snippets`]
    ];

    const frag = document.createDocumentFragment();
    for (const [k, v] of rows) {
      const row = document.createElement('div');
      row.className = 'kv-row';
      const keyEl = document.createElement('span');
      keyEl.className = 'kv-key muted';
      keyEl.textContent = k;
      const valEl = document.createElement('span');
      valEl.className = 'kv-val';
      valEl.textContent = v;
      row.append(keyEl, valEl);
      frag.appendChild(row);
    }
    summaryList.replaceChildren(frag);
  }

  function syncConfirmButtons() {
    clearBtn.hidden = confirmingClear;
    confirmBtn.hidden = !confirmingClear;
    cancelBtn.hidden = !confirmingClear;
  }

  function open() {
    if (openState) return;
    openState = true;
    confirmingClear = false;
    syncConfirmButtons();
    lastFocused = document.activeElement;
    backdrop.hidden = false;
    renderSummary();
    closeBtn.focus();
  }

  function close() {
    if (!openState) return;
    openState = false;
    confirmingClear = false;
    syncConfirmButtons();
    backdrop.hidden = true;
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
    }
    lastFocused = null;
  }

  function handleClearClick() {
    confirmingClear = true;
    syncConfirmButtons();
  }

  function handleCancelClick() {
    confirmingClear = false;
    syncConfirmButtons();
  }

  function handleConfirmClick() {
    clearAllLocalData();
    confirmingClear = false;
    syncConfirmButtons();
    renderSummary();
    showToast('Cleared favorites, recent history, snippets, and layout preferences.', 'info');
    if (typeof onDataCleared === 'function') {
      onDataCleared();
    }
  }

  function handleBackdropClick(event) {
    if (event.target === backdrop) close();
  }

  function handleKeydown(event) {
    if (openState && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  }

  closeBtn.addEventListener('click', close);
  clearBtn.addEventListener('click', handleClearClick);
  cancelBtn.addEventListener('click', handleCancelClick);
  confirmBtn.addEventListener('click', handleConfirmClick);
  backdrop.addEventListener('click', handleBackdropClick);
  document.addEventListener('keydown', handleKeydown);

  return {
    open,
    close,
    isOpen: () => openState,
    destroy() {
      closeBtn.removeEventListener('click', close);
      clearBtn.removeEventListener('click', handleClearClick);
      cancelBtn.removeEventListener('click', handleCancelClick);
      confirmBtn.removeEventListener('click', handleConfirmClick);
      backdrop.removeEventListener('click', handleBackdropClick);
      document.removeEventListener('keydown', handleKeydown);
      backdrop.remove();
    }
  };
}
