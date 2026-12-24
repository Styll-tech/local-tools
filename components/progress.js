let progressCounter = 0;

function clampPercent(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(100, Math.max(0, num));
}

export function createProgress({ label = 'Processing...', value = 0, showPercent = true } = {}) {
  const id = `progress-label-${++progressCounter}`;

  const element = document.createElement('div');
  element.className = 'progress-wrap stack';

  const header = document.createElement('div');
  header.className = 'progress-header';

  const labelEl = document.createElement('span');
  labelEl.id = id;
  labelEl.className = 'progress-label';
  labelEl.textContent = label;

  const percentEl = document.createElement('span');
  percentEl.className = 'progress-percent muted';
  percentEl.hidden = !showPercent;

  header.append(labelEl, percentEl);

  const track = document.createElement('div');
  track.className = 'progress-track';
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', '100');
  track.setAttribute('aria-labelledby', id);

  const fill = document.createElement('div');
  fill.className = 'progress-fill';
  track.appendChild(fill);

  element.append(header, track);

  function setLabel(nextLabel) {
    if (nextLabel !== undefined && nextLabel !== null) {
      labelEl.textContent = String(nextLabel);
    }
  }

  function setProgress(nextValue, nextLabel) {
    const clamped = clampPercent(nextValue);
    const rounded = Math.round(clamped);
    fill.style.width = `${clamped}%`;
    track.setAttribute('aria-valuenow', String(rounded));
    percentEl.textContent = `${rounded}%`;
    if (nextLabel !== undefined) {
      setLabel(nextLabel);
    }
  }

  function reset(nextLabel = label) {
    setProgress(0, nextLabel);
  }

  function show() {
    element.hidden = false;
  }

  function hide() {
    element.hidden = true;
  }

  setProgress(value);

  return {
    element,
    setProgress,
    setLabel,
    reset,
    show,
    hide,
    destroy() {
      element.remove();
    }
  };
}
