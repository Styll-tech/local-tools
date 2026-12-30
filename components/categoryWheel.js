import gsap from '../vendor/gsap/index.js';
import Draggable from '../vendor/gsap/Draggable.js';
import InertiaPlugin from '../vendor/gsap/InertiaPlugin.js';

gsap.registerPlugin(Draggable, InertiaPlugin);

const DESKTOP_MEDIA = '(min-width: 960px)';
// Arms point straight up at rotation 0, so CSS rotation -90 puts an arm at 9 o'clock and 0 at 12 o'clock.
const DESKTOP_ANCHOR = -90; // 9 o'clock
const MOBILE_ANCHOR = 0; // 12 o'clock (top peak of bottom half-circle)

const CATEGORY_META = {
  pdf: {
    description: 'Merge, split, compress, convert and organize PDF pages right inside your browser — nothing is ever uploaded.',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/></svg>'
  },
  image: {
    description: 'Compress, resize, crop, and convert images locally with presets for posts, stories and thumbnails.',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>'
  },
  creator: {
    description: 'Create click-worthy thumbnails, slice carousels, resize social graphics and check captions and hashtags.',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'
  },
  design: {
    description: 'Tune colors, gradients, shadows, glassmorphism and CSS effects visually with instant code output.',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>'
  },
  text: {
    description: 'Count words and characters, convert letter case and compare text versions side by side.',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>'
  },
  utilities: {
    description: 'Handy everyday helpers: QR codes, secure passwords, random pickers and privacy-friendly calculators.',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>'
  },
  developer: {
    description: 'Format JSON, test regex, encode Base64, generate UUIDs and inspect developer data in milliseconds.',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>'
  }
};

function wrapSigned(deg) {
  return ((deg + 180) % 360 + 360) % 360 - 180;
}

function isModalOrDrawerOpen() {
  return Boolean(
    document.querySelector(
      '.modal-backdrop:not([hidden]), .palette-backdrop:not([hidden]), #sidebar-backdrop:not([hidden])'
    )
  );
}

export function createCategoryWheel({ categories = [], createToolCards, onModeChange } = {}) {
  const list = Array.isArray(categories) ? categories.filter(Boolean) : [];
  const count = list.length;

  if (count === 0) {
    const emptyStage = document.createElement('div');
    emptyStage.hidden = true;
    return {
      stage: emptyStage,
      relayout() {},
      setSearchActive() {},
      refreshOpenCategory() {},
      destroy() {}
    };
  }

  const stepAngle = 360 / count;
  let destroyed = false;
  let reducedMotion = Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const desktopQuery = window.matchMedia(DESKTOP_MEDIA);
  let isDesktop = desktopQuery.matches;

  const state = {
    mode: 'closed', // 'closed' | 'opening' | 'open' | 'closing'
    selectedIndex: 0,
    angle: 0,
    targetAngle: 0,
    tweening: false,
    stageVisible: true,
    searchActive: false,
    shown: true
  };

  let rotProxy = { angle: 0 };
  let draggable = null;
  let rotateTween = null;
  let infoTween = null;
  let openTl = null;
  let dockTween = null;
  let wheelAccum = 0;
  let wheelLastStep = 0;
  let wheelResetTimer = null;
  let resizeRaf = null;
  let scrollRaf = null;

  // ---------- Stage & left info panel ----------
  const stage = document.createElement('section');
  stage.className = 'wheel-stage';
  stage.setAttribute('aria-label', 'Browse tool categories');

  const info = document.createElement('div');
  info.className = 'wheel-info';

  const infoIcon = document.createElement('div');
  infoIcon.className = 'wheel-info-icon';
  infoIcon.setAttribute('aria-hidden', 'true');

  const infoKicker = document.createElement('div');
  infoKicker.className = 'wheel-info-kicker';

  const infoTitle = document.createElement('h2');
  infoTitle.className = 'wheel-info-title';

  const infoDesc = document.createElement('p');
  infoDesc.className = 'wheel-info-desc';

  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'btn btn-primary wheel-open-btn';

  const hint = document.createElement('p');
  hint.className = 'wheel-hint muted';
  hint.id = 'wheel-controls-hint';
  hint.textContent = 'Drag to spin · ↑/↓ keys step · Scroll over wheel · Enter opens';

  const infoInner = document.createElement('div');
  infoInner.className = 'wheel-info-inner stack';
  infoInner.append(infoIcon, infoKicker, infoTitle, infoDesc, openBtn, hint);
  info.appendChild(infoInner);

  // ---------- Fixed wheel layer ----------
  const layer = document.createElement('div');
  layer.className = 'wheel-layer';

  const shell = document.createElement('div');
  shell.className = 'wheel-shell';

  const clip = document.createElement('div');
  clip.className = 'wheel-clip';

  const disc = document.createElement('div');
  disc.className = 'wheel-disc wheel-widget';
  disc.id = 'category-wheel-disc';
  disc.setAttribute('role', 'listbox');
  disc.setAttribute('aria-label', 'Tool category wheel');
  disc.setAttribute('aria-describedby', hint.id);

  const dial = document.createElement('div');
  dial.className = 'wheel-dial';
  dial.setAttribute('aria-hidden', 'true');
  disc.appendChild(dial);

  const items = list.map((cat, index) => {
    const meta = CATEGORY_META[cat.id] || { description: `${cat.label} tools — all run privately in your browser.`, icon: '' };
    const itemEl = document.createElement('div');
    itemEl.className = 'wheel-item';

    const arm = document.createElement('div');
    arm.className = 'wheel-arm';

    const counter = document.createElement('div');
    counter.className = 'wheel-item-counter';

    const center = document.createElement('div');
    center.className = 'wheel-item-center';

    const option = document.createElement('div');
    option.className = 'wheel-option';
    option.id = `wheel-option-${cat.id}`;
    option.dataset.index = String(index);
    option.dataset.category = cat.id;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', index === 0 ? 'true' : 'false');
    option.setAttribute('aria-label', `${cat.label} (${cat.count} ${cat.count === 1 ? 'tool' : 'tools'})`);

    const discBadge = document.createElement('div');
    discBadge.className = 'wheel-option-disc';
    discBadge.style.setProperty('--cat-color', `var(--cat-${cat.id}-color, var(--accent))`);
    discBadge.style.setProperty('--cat-bg', `var(--cat-${cat.id}-bg, var(--accent-soft))`);
    discBadge.style.setProperty('--cat-border', `var(--cat-${cat.id}-border, var(--accent-border))`);
    const iconSpan = document.createElement('span');
    iconSpan.className = 'wheel-option-icon';
    iconSpan.setAttribute('aria-hidden', 'true');
    iconSpan.innerHTML = meta.icon;
    discBadge.appendChild(iconSpan);

    const label = document.createElement('span');
    label.className = 'wheel-option-label';
    label.textContent = cat.label;

    option.append(discBadge, label);
    center.appendChild(option);
    counter.appendChild(center);
    arm.appendChild(counter);
    itemEl.appendChild(arm);
    disc.appendChild(itemEl);

    return { cat, meta, itemEl, counter, option, discBadge };
  });

  // ---------- Expanded category panel ----------
  const panelShell = document.createElement('div');
  panelShell.className = 'wheel-panel-shell';
  panelShell.setAttribute('aria-hidden', 'true');
  const panelEcho = document.createElement('div');
  panelEcho.className = 'wheel-panel-echo';
  panelEcho.setAttribute('aria-hidden', 'true');
  panelShell.appendChild(panelEcho);

  const panelContent = document.createElement('div');
  panelContent.className = 'wheel-panel-content';
  panelContent.setAttribute('role', 'region');
  panelContent.style.pointerEvents = 'none';
  panelContent.style.visibility = 'hidden';
  panelContent.style.opacity = '0';

  const panelHeader = document.createElement('div');
  panelHeader.className = 'wheel-panel-header';
  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'btn btn-secondary wheel-back-btn';
  backBtn.textContent = '← Back';

  const panelHeadText = document.createElement('div');
  panelHeadText.className = 'wheel-panel-head-text';
  const panelTitleRow = document.createElement('div');
  panelTitleRow.className = 'wheel-panel-title-row';
  const panelTitle = document.createElement('h2');
  panelTitle.className = 'wheel-panel-title';
  const panelCountBadge = document.createElement('span');
  panelCountBadge.className = 'badge wheel-panel-count';
  panelTitleRow.append(panelTitle, panelCountBadge);
  const panelDesc = document.createElement('p');
  panelDesc.className = 'muted wheel-panel-desc';
  panelHeadText.append(panelTitleRow, panelDesc);
  panelHeader.append(backBtn, panelHeadText);

  const panelBody = document.createElement('div');
  panelBody.className = 'wheel-panel-body';
  const panelGrid = document.createElement('div');
  panelGrid.className = 'tool-grid wheel-panel-grid';
  panelBody.appendChild(panelGrid);
  panelContent.append(panelHeader, panelBody);

  shell.appendChild(clip);
  clip.appendChild(disc);
  layer.append(shell, panelShell, panelContent);
  stage.append(info, layer);

  // ---------- Helpers ----------
  function anchorAngle() {
    return isDesktop ? DESKTOP_ANCHOR : MOBILE_ANCHOR;
  }

  function metaFor(cat) {
    return CATEGORY_META[cat.id] || { description: `${cat.label} tools — 100% on your device.`, icon: '' };
  }

  function snapAngle(value) {
    return Math.round(value / stepAngle) * stepAngle;
  }

  function getDiscSize() {
    const w = disc.offsetWidth || shell.offsetWidth;
    return w > 0 ? w : isDesktop ? 480 : 256;
  }

  function focusWheel() {
    if (destroyed || state.mode !== 'closed' || !state.shown) return;
    try {
      disc.focus({ preventScroll: true });
    } catch {
      disc.focus();
    }
  }

  function computeSelectedIndex(angle) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < count; i++) {
      const dist = Math.abs(wrapSigned(angle + i * stepAngle));
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function applyAngle(angle) {
    if (destroyed) return;
    state.angle = angle;
    rotProxy.angle = angle;
    gsap.set(disc, { rotation: angle });
    const anchor = anchorAngle();
    for (let i = 0; i < count; i++) {
      gsap.set(items[i].counter, { rotation: -(angle + anchor + i * stepAngle) });
    }

    const idx = computeSelectedIndex(angle);
    disc.setAttribute('aria-activedescendant', items[idx].option.id);
    if (idx !== state.selectedIndex) {
      applySelection(idx, true);
    }
  }

  function applySelection(idx, animateInfo) {
    state.selectedIndex = idx;
    for (let i = 0; i < count; i++) {
      const selected = i === idx;
      items[i].option.classList.toggle('is-selected', selected);
      items[i].option.setAttribute('aria-selected', String(selected));
      gsap.to(items[i].option, {
        scale: selected ? 1.24 : 1,
        duration: reducedMotion ? 0 : 0.28,
        ease: 'back.out(2)',
        overwrite: 'auto'
      });
    }

    const cat = list[idx];
    const meta = metaFor(cat);
    stage.style.setProperty('--wheel-cat-color', `var(--cat-${cat.id}-color, var(--accent))`);
    stage.style.setProperty('--wheel-cat-bg', `var(--cat-${cat.id}-bg, var(--accent-soft))`);
    stage.style.setProperty('--wheel-cat-border', `var(--cat-${cat.id}-border, var(--accent-border))`);
    infoIcon.style.setProperty('--cat-color', `var(--cat-${cat.id}-color, var(--accent))`);
    infoIcon.style.setProperty('--cat-bg', `var(--cat-${cat.id}-bg, var(--accent-soft))`);
    infoIcon.innerHTML = meta.icon;
    infoKicker.textContent = `CATEGORY · ${cat.count} ${cat.count === 1 ? 'TOOL' : 'TOOLS'}`;
    infoTitle.textContent = cat.label;
    infoDesc.textContent = meta.description;
    openBtn.textContent = `Open ${cat.label} →`;
    openBtn.setAttribute('aria-label', `Open ${cat.label} category (${cat.count} tools)`);

    if (infoTween) infoTween.kill();
    if (animateInfo && !reducedMotion) {
      infoTween = gsap.fromTo(
        infoInner,
        { autoAlpha: 0.35, y: 8 },
        { autoAlpha: 1, y: 0, duration: 0.24, ease: 'power2.out', overwrite: true }
      );
    }
  }

  function killRotationTweens() {
    if (rotateTween) {
      rotateTween.kill();
      rotateTween = null;
    }
    state.tweening = false;
    if (draggable && draggable.tween) {
      draggable.tween.kill();
    }
    gsap.killTweensOf(rotProxy);
  }

  function tweenToAngle(target, { onDone } = {}) {
    killRotationTweens();
    state.targetAngle = target;
    if (reducedMotion) {
      applyAngle(target);
      draggable?.update();
      onDone?.();
      return;
    }
    state.tweening = true;
    rotProxy.angle = state.angle;
    rotateTween = gsap.to(rotProxy, {
      angle: target,
      duration: 0.52,
      ease: 'power3.out',
      onUpdate() {
        applyAngle(rotProxy.angle);
        draggable?.update();
      },
      onComplete() {
        state.tweening = false;
        applyAngle(target);
        draggable?.update();
        onDone?.();
      },
      onInterrupt() {
        state.tweening = false;
      }
    });
  }

  function stepBy(direction) {
    if (destroyed || state.mode !== 'closed' || !state.shown) return;
    const base = state.tweening ? snapAngle(state.targetAngle) : snapAngle(state.angle);
    // Base angles are anchor + i*step; rotating disc by -(i*step) brings item i to anchor.
    const next = direction > 0 ? base - stepAngle : base + stepAngle;
    tweenToAngle(next);
  }

  function rotateToIndex(index) {
    if (destroyed || state.mode !== 'closed') return;
    if (index === state.selectedIndex && !state.tweening) return;
    const desiredMod = -index * stepAngle;
    const delta = wrapSigned(desiredMod - state.angle);
    tweenToAngle(state.angle + delta);
  }

  // ---------- Draggable with rotation inertia ----------
  function createDraggable() {
    try {
      const instances = Draggable.create(disc, {
        type: 'rotation',
        inertia: !reducedMotion,
        snap: { rotation: (v) => snapAngle(v) },
        onPress() {
          if (state.mode !== 'closed' || !state.shown) return;
          focusWheel();
          killRotationTweens();
        },
        onDrag() {
          applyAngle(this.rotation);
        },
        onDragEnd() {
          const self = this;
          requestAnimationFrame(() => {
            if (destroyed || state.mode !== 'closed') return;
            const hasActiveThrow = self.tween && self.tween.isActive && self.tween.isActive();
            if (!hasActiveThrow) {
              tweenToAngle(snapAngle(state.angle));
            }
          });
        },
        onThrowUpdate() {
          applyAngle(this.rotation);
        },
        onThrowComplete() {
          applyAngle(snapAngle(state.angle));
          if (Math.abs(state.angle - snapAngle(state.angle)) > 0.05) {
            tweenToAngle(snapAngle(state.angle));
          }
        },
        onClick(event) {
          if (destroyed || state.mode !== 'closed' || !state.shown) return;
          const target = event?.target || this.pointerEvent?.target;
          const optionEl = target && target.closest ? target.closest('.wheel-option') : null;
          if (!optionEl) {
            focusWheel();
            return;
          }
          const idx = Number(optionEl.dataset.index);
          if (Number.isNaN(idx)) return;
          focusWheel();
          if (idx === state.selectedIndex) {
            openSelected();
          } else {
            rotateToIndex(idx);
          }
        }
      });
      draggable = instances[0] || null;
    } catch {
      draggable = null;
    }
  }

  // ---------- Dock visibility (scroll / search / filter) ----------
  function computeShouldShow() {
    return state.stageVisible && !state.searchActive && state.mode === 'closed';
  }

  function syncDock(animate = true) {
    if (destroyed) return;
    const show = computeShouldShow();
    state.shown = show;
    disc.inert = !(show && state.mode === 'closed');
    disc.tabIndex = show && state.mode === 'closed' ? 0 : -1;

    if (dockTween) dockTween.kill();
    const offDistance = getDiscSize() + 80;
    const props = isDesktop ? { x: show ? 0 : offDistance, y: 0 } : { x: 0, y: show ? 0 : offDistance };
    if (!animate || reducedMotion) {
      gsap.set(shell, props);
    } else {
      dockTween = gsap.to(shell, {
        ...props,
        duration: 0.42,
        ease: 'power3.out',
        overwrite: true
      });
    }
  }

  function checkStageInView() {
    if (destroyed) return;
    syncShellVerticalPosition();
    const rect = stage.getBoundingClientRect();
    const headerBottom = document.querySelector('.app-header')?.getBoundingClientRect().bottom || 0;
    const inView = rect.bottom > headerBottom + 20 && rect.top < window.innerHeight - 20;
    if (inView !== state.stageVisible) {
      state.stageVisible = inView;
      syncDock();
    }
  }

  function syncShellVerticalPosition() {
    if (!isDesktop) {
      shell.style.top = '';
      return;
    }
    const rect = stage.getBoundingClientRect();
    const centerY = rect.top + rect.height / 2;
    const size = getDiscSize();
    shell.style.top = `${Math.round(centerY - size / 2)}px`;
  }

  function handleScroll() {
    if (destroyed || scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = null;
      if (destroyed) return;
      checkStageInView();
    });
  }

  // ---------- Geometry & responsive layout ----------
  function layoutGeometry(resetToAnchor = false) {
    isDesktop = desktopQuery.matches;
    const anchor = anchorAngle();
    stage.classList.toggle('is-mobile', !isDesktop);

    // Measure base disc size from CSS custom property / offsetWidth (untransformed box)
    const size = getDiscSize();
    const radius = size / 2;
    const rSeg = isDesktop ? Math.max(60, radius - 70) : Math.max(64, radius - 16);
    disc.style.setProperty('--arm-r', `${rSeg}px`);

    for (let i = 0; i < count; i++) {
      const base = anchor + i * stepAngle;
      gsap.set(items[i].itemEl, { rotation: base });
    }

    let nextAngle = state.angle;
    if (resetToAnchor) {
      nextAngle = -state.selectedIndex * stepAngle;
    }
    applyAngle(nextAngle);
    draggable?.update();
    if (state.mode === 'closed') {
      syncDock(false);
    }
  }

  // ---------- Open / close choreography ----------
  function getTargetRect() {
    const main = document.getElementById('main-content');
    const mainRect = main ? main.getBoundingClientRect() : { left: 0, top: 58 };
    const headerBottom = document.querySelector('.app-header')?.getBoundingClientRect().bottom || 0;
    const bottomNav = document.querySelector('.mobile-bottom-nav');
    const bottomNavVisible = bottomNav && getComputedStyle(bottomNav).display !== 'none';
    const bottomNavHeight = bottomNavVisible ? bottomNav.offsetHeight || 64 : 0;
    const left = Math.max(0, mainRect.left);
    const top = Math.max(headerBottom, 0);
    return {
      left,
      top,
      width: Math.max(280, window.innerWidth - left),
      height: Math.max(260, window.innerHeight - bottomNavHeight - top)
    };
  }

  function populatePanel(index) {
    const cat = list[index];
    const meta = metaFor(cat);
    panelShell.style.setProperty('--cat-color', `var(--cat-${cat.id}-color, var(--accent))`);
    panelShell.style.setProperty('--cat-border', `var(--cat-${cat.id}-border, var(--accent-border))`);
    panelContent.style.setProperty('--cat-color', `var(--cat-${cat.id}-color, var(--accent))`);
    panelContent.style.setProperty('--wheel-cat-color', `var(--cat-${cat.id}-color, var(--accent))`);
    panelEcho.innerHTML = meta.icon;
    panelTitle.textContent = cat.label;
    panelCountBadge.textContent = `${cat.count} ${cat.count === 1 ? 'tool' : 'tools'}`;
    panelDesc.textContent = meta.description;
    panelContent.setAttribute('aria-label', `${cat.label} tools`);
    panelBody.scrollTop = 0;

    if (typeof createToolCards === 'function') {
      const frag = createToolCards(cat.id);
      panelGrid.replaceChildren(frag);
    } else {
      panelGrid.replaceChildren();
    }
  }

  function buildOpenTimeline(startRect, target) {
    if (openTl) openTl.kill();

    // Fixed inner frame so inner cards never reflow while shell morphs
    gsap.set(panelContent, {
      left: target.left,
      top: target.top,
      width: target.width,
      height: target.height,
      autoAlpha: 0
    });
    panelContent.style.pointerEvents = 'none';

    gsap.set(panelShell, {
      left: startRect.left,
      top: startRect.top,
      width: startRect.width,
      height: startRect.height,
      borderRadius: '999px',
      autoAlpha: 1
    });
    gsap.set(panelEcho, { autoAlpha: 1, scale: 1 });

    const midSize = Math.min(230, target.width * 0.5, target.height * 0.5);
    const midLeft = target.left + (target.width - midSize) / 2;
    const midTop = target.top + (target.height - midSize) / 2;

    const tl = gsap.timeline({
      paused: true,
      onComplete: onOpenComplete,
      onReverseComplete: onCloseComplete
    });

    // Wheel slides away off the right (or bottom on phones) at the same time as flight
    const offDistance = getDiscSize() + 80;
    tl.to(
      shell,
      isDesktop ? { x: offDistance, duration: 0.62, ease: 'power3.inOut' } : { y: offDistance, duration: 0.62, ease: 'power3.inOut' },
      0
    );

    // Left info fades out
    tl.to(info, { autoAlpha: 0, y: -10, duration: 0.26, ease: 'power2.in' }, 0);

    // Selected segment merges into flying shell
    tl.to(items[state.selectedIndex].option, { autoAlpha: 0, duration: 0.14 }, 0);

    // Phase 1: fly to the centre
    tl.to(
      panelShell,
      {
        left: midLeft,
        top: midTop,
        width: midSize,
        height: midSize,
        borderRadius: '40px',
        duration: 0.38,
        ease: 'power2.inOut'
      },
      0
    );

    // Phase 2: grow to fill the whole area
    tl.to(
      panelShell,
      {
        left: target.left,
        top: target.top,
        width: target.width,
        height: target.height,
        borderRadius: '16px',
        duration: 0.5,
        ease: 'power3.inOut'
      },
      0.34
    );
    tl.to(panelEcho, { autoAlpha: 0, scale: 0.75, duration: 0.2, ease: 'power1.out' }, 0.32);

    // Category's tools appear inside the expanded panel
    tl.to(panelContent, { autoAlpha: 1, duration: 0.28, ease: 'power1.out' }, 0.58);
    const cards = panelGrid.querySelectorAll('.tool-card');
    if (cards.length) {
      tl.fromTo(
        cards,
        { y: 14, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.26, stagger: 0.028, ease: 'power2.out' },
        0.62
      );
    }

    return tl;
  }

  function openSelected() {
    if (destroyed || state.mode !== 'closed' || !state.shown) return;
    state.mode = 'opening';
    killRotationTweens();
    draggable?.disable();
    disc.inert = true;
    disc.tabIndex = -1;
    openBtn.disabled = true;
    onModeChange?.(true);

    const target = getTargetRect();
    const startRect = items[state.selectedIndex].discBadge.getBoundingClientRect();
    populatePanel(state.selectedIndex);
    openTl = buildOpenTimeline(startRect, target);

    if (reducedMotion) {
      openTl.progress(1, true);
      onOpenComplete();
    } else {
      openTl.play(0);
    }
  }

  function onOpenComplete() {
    if (destroyed) return;
    state.mode = 'open';
    panelContent.style.pointerEvents = 'auto';
    try {
      backBtn.focus({ preventScroll: true });
    } catch {
      backBtn.focus();
    }
  }

  function closeCategory() {
    if (destroyed || (state.mode !== 'open' && state.mode !== 'opening')) return;
    state.mode = 'closing';
    panelContent.style.pointerEvents = 'none';
    if (!openTl) {
      onCloseComplete();
      return;
    }
    if (reducedMotion) {
      openTl.progress(0, true);
      onCloseComplete();
    } else {
      openTl.timeScale(1).reverse();
    }
  }

  function onCloseComplete() {
    if (destroyed) return;
    if (openTl) {
      openTl.kill();
      openTl = null;
    }
    gsap.set(panelShell, { autoAlpha: 0 });
    gsap.set(panelContent, { autoAlpha: 0 });
    panelContent.style.pointerEvents = 'none';
    panelGrid.replaceChildren();
    gsap.set(info, { clearProps: 'all' });
    gsap.set(items[state.selectedIndex].option, { autoAlpha: 1 });

    state.mode = 'closed';
    openBtn.disabled = false;
    draggable?.enable();
    syncDock(true);
    onModeChange?.(false);
    focusWheel();
  }

  function refreshOpenCategory() {
    if (destroyed || state.mode !== 'open' || typeof createToolCards !== 'function') return;
    const scrollTop = panelBody.scrollTop;
    panelGrid.replaceChildren(createToolCards(list[state.selectedIndex].id));
    panelBody.scrollTop = scrollTop;
    gsap.set(panelGrid.querySelectorAll('.tool-card'), { clearProps: 'opacity,visibility,transform' });
  }

  // ---------- Event handlers ----------
  function handleWidgetKeydown(event) {
    if (destroyed || state.mode !== 'closed' || !state.shown) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isModalOrDrawerOpen()) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      event.stopPropagation();
      stepBy(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      event.stopPropagation();
      stepBy(-1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      openSelected();
    }
  }

  function handleWheel(event) {
    if (destroyed || state.mode !== 'closed' || !state.shown) return;
    // Only capture wheel while pointer is over the wheel itself
    event.preventDefault();
    event.stopPropagation();

    let delta = event.deltaY;
    if (Math.abs(delta) < 1 && Math.abs(event.deltaX) > 0) delta = event.deltaX;
    if (event.deltaMode === 1) delta *= 33;
    else if (event.deltaMode === 2) delta *= 120;

    const now = performance.now();
    if (wheelResetTimer) clearTimeout(wheelResetTimer);
    wheelResetTimer = setTimeout(() => { wheelAccum = 0; }, 200);

    if (now - wheelLastStep < 170) return;
    wheelAccum += delta;
    if (Math.abs(wheelAccum) < 20) return;

    const dir = wheelAccum > 0 ? 1 : -1;
    wheelAccum = 0;
    wheelLastStep = now;
    stepBy(dir);
  }

  function handleDocKeydownCapture(event) {
    if (destroyed || (state.mode !== 'open' && state.mode !== 'opening' && state.mode !== 'closing')) return;
    if (event.key !== 'Escape') return;
    if (isModalOrDrawerOpen()) return;
    event.preventDefault();
    event.stopPropagation();
    closeCategory();
  }

  function handlePanelClick(event) {
    // Back button and tool links (hash links navigate via router normally)
    if (event.target.closest('.wheel-back-btn')) {
      closeCategory();
    }
  }

  function handleOpenBtnClick() {
    openSelected();
  }

  function handleDiscPointerDown() {
    focusWheel();
  }

  function handleMediaChange() {
    if (destroyed) return;
    layoutGeometry(true);
  }

  function handleMotionChange(event) {
    reducedMotion = Boolean(event.matches);
    if (draggable) {
      draggable.vars.inertia = !reducedMotion;
    }
    if (reducedMotion && rotateTween) {
      applyAngle(state.targetAngle);
      killRotationTweens();
    }
  }

  function handleResize() {
    if (destroyed || resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = null;
      if (destroyed) return;
      layoutGeometry(false);
      if (state.mode === 'open') {
        const target = getTargetRect();
        gsap.set(panelShell, { left: target.left, top: target.top, width: target.width, height: target.height });
        gsap.set(panelContent, { left: target.left, top: target.top, width: target.width, height: target.height });
      }
      checkStageInView();
    });
  }

  window.addEventListener('scroll', handleScroll, { passive: true });

  if (typeof desktopQuery.addEventListener === 'function') desktopQuery.addEventListener('change', handleMediaChange);
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (typeof motionQuery.addEventListener === 'function') motionQuery.addEventListener('change', handleMotionChange);

  disc.addEventListener('keydown', handleWidgetKeydown);
  disc.addEventListener('wheel', handleWheel, { passive: false });
  disc.addEventListener('pointerdown', handleDiscPointerDown);
  panelContent.addEventListener('click', handlePanelClick);
  openBtn.addEventListener('click', handleOpenBtnClick);
  document.addEventListener('keydown', handleDocKeydownCapture, true);
  window.addEventListener('resize', handleResize, { passive: true });

  // Initial layout & focus without scrolling
  layoutGeometry(true);
  applySelection(0, false);
  applyAngle(0);
  createDraggable();
  syncDock(false);

  requestAnimationFrame(() => {
    if (destroyed) return;
    checkStageInView();
    syncDock(false);
    focusWheel();
  });

  return {
    stage,
    relayout() {
      if (destroyed) return;
      layoutGeometry(true);
      checkStageInView();
    },
    setSearchActive(active) {
      const next = Boolean(active);
      if (next === state.searchActive) return;
      state.searchActive = next;
      stage.hidden = next;
      syncDock(!next);
      if (!next) {
        requestAnimationFrame(() => {
          if (destroyed) return;
          checkStageInView();
          state.stageVisible = true;
          syncDock(true);
        });
      }
    },
    refreshOpenCategory,
    destroy() {
      if (destroyed) return;
      if (state.mode !== 'closed') onModeChange?.(false);
      destroyed = true;

      window.removeEventListener('scroll', handleScroll);
      if (typeof desktopQuery.removeEventListener === 'function') desktopQuery.removeEventListener('change', handleMediaChange);
      if (typeof motionQuery.removeEventListener === 'function') motionQuery.removeEventListener('change', handleMotionChange);

      disc.removeEventListener('keydown', handleWidgetKeydown);
      disc.removeEventListener('wheel', handleWheel);
      disc.removeEventListener('pointerdown', handleDiscPointerDown);
      panelContent.removeEventListener('click', handlePanelClick);
      openBtn.removeEventListener('click', handleOpenBtnClick);
      document.removeEventListener('keydown', handleDocKeydownCapture, true);
      window.removeEventListener('resize', handleResize);

      if (wheelResetTimer) clearTimeout(wheelResetTimer);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);

      if (draggable) {
        draggable.kill();
        draggable = null;
      }
      if (rotateTween) rotateTween.kill();
      if (infoTween) infoTween.kill();
      if (dockTween) dockTween.kill();
      if (openTl) openTl.kill();
      gsap.killTweensOf(rotProxy);
      for (const item of items) gsap.killTweensOf(item.option);
      gsap.killTweensOf(panelShell);
      gsap.killTweensOf(panelContent);
      gsap.killTweensOf(panelGrid.querySelectorAll('.tool-card'));
      gsap.killTweensOf(info);

      panelGrid.replaceChildren();
      stage.remove();
    }
  };
}
