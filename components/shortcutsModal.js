import { createModalHeader } from '../core/utils.js';

const SHORTCUTS = [
  ['Ctrl+K or /', 'Open Command Palette'],
  ['T', 'Toggle Dark / Light Theme'],
  ['B', 'Collapse / Expand Sidebar'],
  ['?', 'Open Keyboard Shortcuts'],
  ['Esc', 'Close modal / palette, or return Home']
];

export function initShortcutsModal() {
  let openState = false;
  let lastFocused = null;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.hidden = true;

  const dialog = document.createElement('div');
  dialog.className = 'modal-dialog stack';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'shortcuts-modal-title');

  const { header, closeBtn } = createModalHeader({
    titleText: 'Keyboard Shortcuts',
    titleId: 'shortcuts-modal-title',
    closeLabel: 'Close shortcuts'
  });

  const list = document.createElement('div');
  list.className = 'shortcut-list';

  for (const [keys, desc] of SHORTCUTS) {
    const row = document.createElement('div');
    row.className = 'shortcut-row';

    const descEl = document.createElement('span');
    descEl.textContent = desc;

    const kbd = document.createElement('kbd');
    kbd.className = 'kbd-hint';
    kbd.style.display = 'inline-block';
    kbd.textContent = keys;

    row.append(descEl, kbd);
    list.appendChild(row);
  }

  const note = document.createElement('p');
  note.className = 'muted results-count';
  note.textContent = 'Single-key shortcuts (/, T, B, ?) are paused while typing inside inputs.';

  dialog.append(header, list, note);
  backdrop.appendChild(dialog);
  document.body.appendChild(backdrop);

  function open() {
    if (openState) return;
    openState = true;
    lastFocused = document.activeElement;
    backdrop.hidden = false;
    closeBtn.focus();
  }

  function close() {
    if (!openState) return;
    openState = false;
    backdrop.hidden = true;
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
    }
    lastFocused = null;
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
  backdrop.addEventListener('click', handleBackdropClick);
  document.addEventListener('keydown', handleKeydown);

  return {
    open,
    close,
    isOpen: () => openState,
    destroy() {
      closeBtn.removeEventListener('click', close);
      backdrop.removeEventListener('click', handleBackdropClick);
      document.removeEventListener('keydown', handleKeydown);
      backdrop.remove();
    }
  };
}
