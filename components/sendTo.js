import { getCompatibleToolIds, getLastOutput, setPendingHandoff } from '../core/handoff.js';
import { getById } from '../core/registry.js';

export function createSendToControl(currentToolId) {
  let currentOutput = getLastOutput(currentToolId);
  let menuOpen = false;

  const wrap = document.createElement('div');
  wrap.className = 'send-to-wrap';
  wrap.hidden = !currentOutput;

  const triggerBtn = document.createElement('button');
  triggerBtn.type = 'button';
  triggerBtn.className = 'btn btn-secondary';
  triggerBtn.setAttribute('aria-haspopup', 'menu');
  triggerBtn.setAttribute('aria-expanded', 'false');
  triggerBtn.textContent = 'Send to... ▾';

  const menu = document.createElement('div');
  menu.className = 'send-to-menu';
  menu.setAttribute('role', 'menu');
  menu.hidden = true;

  wrap.append(triggerBtn, menu);

  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    menu.hidden = true;
    triggerBtn.setAttribute('aria-expanded', 'false');
  }

  function renderMenu() {
    if (!currentOutput) {
      menu.replaceChildren();
      return;
    }
    const targetIds = getCompatibleToolIds(currentOutput.kind, currentToolId);
    const frag = document.createDocumentFragment();

    const header = document.createElement('div');
    header.className = 'palette-group-label';
    header.textContent = 'Send to next tool';
    frag.appendChild(header);

    for (const id of targetIds) {
      const tool = getById(id);
      if (!tool) continue;

      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'send-to-item';
      item.setAttribute('role', 'menuitem');
      item.dataset.targetId = tool.id;
      item.dataset.category = tool.category;

      const icon = document.createElement('span');
      icon.className = 'recent-chip-icon';
      icon.innerHTML = tool.icon;

      const label = document.createElement('span');
      label.textContent = tool.name;

      item.append(icon, label);
      frag.appendChild(item);
    }

    menu.replaceChildren(frag);
  }

  function handleTriggerClick(event) {
    event.stopPropagation();
    if (!currentOutput) return;
    if (menuOpen) {
      closeMenu();
    } else {
      renderMenu();
      menuOpen = true;
      menu.classList.remove('is-align-right');
      menu.hidden = false;
      const rect = wrap.getBoundingClientRect();
      const menuRect = menu.getBoundingClientRect();
      if (rect.left + menuRect.width > window.innerWidth - 12) {
        menu.classList.add('is-align-right');
      }
      triggerBtn.setAttribute('aria-expanded', 'true');
    }
  }

  function handleMenuClick(event) {
    const item = event.target.closest('.send-to-item');
    if (!item || !currentOutput) return;
    const targetId = item.dataset.targetId;
    if (!targetId) return;

    const file = new File([currentOutput.blob], currentOutput.filename, {
      type: currentOutput.blob.type || 'application/octet-stream'
    });
    closeMenu();
    setPendingHandoff([file], targetId);
    window.location.hash = `#/tool/${encodeURIComponent(targetId)}`;
  }

  function handleOutputReady(event) {
    const detail = event.detail;
    if (!detail || detail.sourceToolId !== currentToolId) return;
    currentOutput = detail;
    wrap.hidden = false;
    closeMenu();
  }

  function handleDocClick(event) {
    if (menuOpen && !wrap.contains(event.target)) {
      closeMenu();
    }
  }

  function handleDocKeydown(event) {
    if (menuOpen && event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      triggerBtn.focus();
    }
  }

  triggerBtn.addEventListener('click', handleTriggerClick);
  menu.addEventListener('click', handleMenuClick);
  window.addEventListener('localtools:output-ready', handleOutputReady);
  document.addEventListener('click', handleDocClick);
  document.addEventListener('keydown', handleDocKeydown);

  return {
    element: wrap,
    reset() {
      currentOutput = null;
      wrap.hidden = true;
      closeMenu();
    },
    destroy() {
      triggerBtn.removeEventListener('click', handleTriggerClick);
      menu.removeEventListener('click', handleMenuClick);
      window.removeEventListener('localtools:output-ready', handleOutputReady);
      document.removeEventListener('click', handleDocClick);
      document.removeEventListener('keydown', handleDocKeydown);
      wrap.remove();
    }
  };
}
