export function formatFileSize(bytes) {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(units.length - 1, Math.floor(Math.log(size) / Math.log(1024)));
  const value = size / 1024 ** exp;
  const formatted = exp === 0 ? String(Math.round(value)) : String(Number(value.toFixed(value >= 10 ? 1 : 2)));
  return `${formatted} ${units[exp]}`;
}

export function createFileList({
  files = [],
  reorderable = true,
  emptyText = 'No files added yet.',
  onChange,
  onRemove
} = {}) {
  let items = Array.isArray(files) ? [...files] : [];
  let dragIndex = -1;

  const element = document.createElement('div');
  element.className = 'file-list-wrap stack';

  function notifyChange() {
    if (typeof onChange === 'function') {
      onChange([...items]);
    }
  }

  function moveItem(fromIndex, toIndex, focusSelector = null) {
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= items.length ||
      toIndex >= items.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const [moved] = items.splice(fromIndex, 1);
    items.splice(toIndex, 0, moved);
    render();
    notifyChange();

    if (focusSelector) {
      const target = element.querySelector(focusSelector);
      if (target && typeof target.focus === 'function') {
        target.focus();
      }
    }
  }

  function removeItem(index) {
    if (index < 0 || index >= items.length) return;
    const [removed] = items.splice(index, 1);
    render();
    if (typeof onRemove === 'function') {
      onRemove(removed, index);
    }
    notifyChange();
  }

  function clearDropHighlights() {
    const highlighted = element.querySelectorAll('.is-drop-target');
    for (const el of highlighted) {
      el.classList.remove('is-drop-target');
    }
  }

  function render() {
    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'file-list-empty muted';
      empty.textContent = emptyText;
      element.replaceChildren(empty);
      return;
    }

    const list = document.createElement('ul');
    list.className = 'file-list';
    list.setAttribute('aria-label', 'Selected files');

    const canReorder = reorderable && items.length > 1;

    items.forEach((file, index) => {
      const li = document.createElement('li');
      li.className = 'file-list-item';
      li.dataset.index = String(index);

      if (canReorder) {
        li.draggable = true;
      }

      const main = document.createElement('div');
      main.className = 'file-item-main';

      if (canReorder) {
        const handle = document.createElement('button');
        handle.type = 'button';
        handle.className = 'btn btn-ghost icon-btn file-item-handle';
        handle.dataset.index = String(index);
        handle.setAttribute(
          'aria-label',
          `Reorder ${file.name || 'file'}. Use Up or Down arrow keys.`
        );
        handle.title = 'Drag or use Up/Down arrows to reorder';
        handle.textContent = '⋮⋮';
        handle.addEventListener('keydown', (event) => {
          if (event.key === 'ArrowUp' && index > 0) {
            event.preventDefault();
            moveItem(index, index - 1, `.file-item-handle[data-index="${index - 1}"]`);
          } else if (event.key === 'ArrowDown' && index < items.length - 1) {
            event.preventDefault();
            moveItem(index, index + 1, `.file-item-handle[data-index="${index + 1}"]`);
          }
        });
        main.appendChild(handle);
      }

      const info = document.createElement('div');
      info.className = 'file-item-info';

      const nameEl = document.createElement('span');
      nameEl.className = 'file-item-name';
      nameEl.textContent = file.name || 'Untitled file';
      nameEl.title = file.name || 'Untitled file';

      const sizeEl = document.createElement('span');
      sizeEl.className = 'file-item-size muted';
      sizeEl.textContent = formatFileSize(file.size);

      info.append(nameEl, sizeEl);
      main.appendChild(info);

      const actions = document.createElement('div');
      actions.className = 'file-item-actions';

      if (canReorder) {
        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'btn btn-ghost icon-btn file-move-up';
        upBtn.dataset.index = String(index);
        upBtn.disabled = index === 0;
        upBtn.setAttribute('aria-label', `Move ${file.name || 'file'} up`);
        upBtn.title = 'Move up';
        upBtn.textContent = '↑';
        upBtn.addEventListener('click', () => {
          moveItem(index, index - 1, `.file-move-up[data-index="${Math.max(0, index - 1)}"]`);
        });

        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'btn btn-ghost icon-btn file-move-down';
        downBtn.dataset.index = String(index);
        downBtn.disabled = index === items.length - 1;
        downBtn.setAttribute('aria-label', `Move ${file.name || 'file'} down`);
        downBtn.title = 'Move down';
        downBtn.textContent = '↓';
        downBtn.addEventListener('click', () => {
          moveItem(index, index + 1, `.file-move-down[data-index="${Math.min(items.length - 1, index + 1)}"]`);
        });

        actions.append(upBtn, downBtn);
      }

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn btn-ghost icon-btn file-remove-btn';
      removeBtn.setAttribute('aria-label', `Remove ${file.name || 'file'}`);
      removeBtn.title = 'Remove file';
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => removeItem(index));

      actions.appendChild(removeBtn);
      li.append(main, actions);

      if (canReorder) {
        li.addEventListener('dragstart', (event) => {
          dragIndex = index;
          li.classList.add('is-dragging');
          if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', String(index));
          }
        });

        li.addEventListener('dragover', (event) => {
          if (dragIndex === -1 || dragIndex === index) return;
          event.preventDefault();
          if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'move';
          }
          clearDropHighlights();
          li.classList.add('is-drop-target');
        });

        li.addEventListener('dragleave', (event) => {
          if (!li.contains(event.relatedTarget)) {
            li.classList.remove('is-drop-target');
          }
        });

        li.addEventListener('drop', (event) => {
          if (dragIndex === -1) return;
          event.preventDefault();
          event.stopPropagation();
          clearDropHighlights();
          const from = dragIndex;
          dragIndex = -1;
          if (from !== index) {
            moveItem(from, index);
          }
        });

        li.addEventListener('dragend', () => {
          dragIndex = -1;
          li.classList.remove('is-dragging');
          clearDropHighlights();
        });
      }

      list.appendChild(li);
    });

    element.replaceChildren(list);
  }

  function getFiles() {
    return [...items];
  }

  function setFiles(nextFiles) {
    items = Array.isArray(nextFiles) ? [...nextFiles] : [];
    render();
    notifyChange();
  }

  function addFiles(moreFiles) {
    const incoming = Array.isArray(moreFiles) ? moreFiles : Array.from(moreFiles || []);
    if (incoming.length === 0) return;
    items = [...items, ...incoming];
    render();
    notifyChange();
  }

  function clear() {
    if (items.length === 0) return;
    items = [];
    render();
    notifyChange();
  }

  render();

  return {
    element,
    getFiles,
    setFiles,
    addFiles,
    clear,
    destroy() {
      items = [];
      element.remove();
    }
  };
}
