const VALID_TYPES = new Set(['info', 'success', 'warning', 'error']);
const MAX_TOASTS = 4;
const DEFAULT_DURATION = 3200;

let containerEl = null;

function getContainer() {
  if (containerEl && document.body.contains(containerEl)) {
    return containerEl;
  }
  containerEl = document.createElement('div');
  containerEl.className = 'toast-container';
  containerEl.setAttribute('aria-live', 'polite');
  containerEl.setAttribute('aria-atomic', 'false');
  document.body.appendChild(containerEl);
  return containerEl;
}

function normalizeType(type) {
  if (type === 'danger') return 'error';
  return VALID_TYPES.has(type) ? type : 'info';
}

export function showToast(message, type = 'info', options = {}) {
  const text = message == null ? '' : String(message).trim();
  if (!text) {
    return { dismiss() {} };
  }

  const normalizedType = normalizeType(type);
  const duration = typeof options.duration === 'number' ? options.duration : DEFAULT_DURATION;
  const container = getContainer();

  while (container.children.length >= MAX_TOASTS) {
    const oldest = container.firstElementChild;
    if (oldest && typeof oldest._dismiss === 'function') {
      oldest._dismiss();
    } else if (oldest) {
      oldest.remove();
    } else {
      break;
    }
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${normalizedType}`;
  toast.setAttribute('role', normalizedType === 'error' ? 'alert' : 'status');

  const msgEl = document.createElement('span');
  msgEl.className = 'toast-message';
  msgEl.textContent = text;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn-ghost icon-btn toast-close';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');
  closeBtn.textContent = '×';

  let timerId = null;
  let dismissed = false;

  function dismiss() {
    if (dismissed) return;
    dismissed = true;
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    closeBtn.removeEventListener('click', dismiss);
    toast.remove();
  }

  toast._dismiss = dismiss;
  closeBtn.addEventListener('click', dismiss);

  toast.append(msgEl, closeBtn);
  container.appendChild(toast);

  if (Number.isFinite(duration) && duration > 0) {
    timerId = setTimeout(dismiss, duration);
  }

  return { dismiss };
}
