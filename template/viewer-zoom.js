window.WebComic = window.WebComic || {};

window.WebComic.ViewerZoom = (() => {
  const ZOOM_LEVELS = [1, 2, 3];
  const DOUBLE_CLICK_WINDOW = 300;
  const PAN_MARGIN_Y = 48; // 上下方向に持たせる余裕（px）
  const ZOOMED_BG_COLOR = '#ffffff'; // 拡大中に背面ページの透けを防ぐ背景色

  let containerEl = null;
  let canvasEl = null;
  let targetEl = null;
  let backStageEl = null;
  let savedTargetBg = '';
  let savedBackVisibility = '';
  let levelIndex = 0;
  let originX = 0;
  let originY = 0;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let movedDuringDrag = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let panStartX = 0;
  let panStartY = 0;
  let singleTapTimerId = null;
  let pendingSingleFn = null;
  let lastClickTime = 0;
  let lastClickX = 0;
  let lastClickY = 0;

  const getScale = () => ZOOM_LEVELS[levelIndex] || 1;
  const isZoomed = () => getScale() > 1;
  const getBoundsEl = () => containerEl || canvasEl;

  function syncBackdropVisibility() {
    if (!targetEl) return;
    if (isZoomed()) {
      if (savedTargetBg === '' && targetEl.style.backgroundColor !== ZOOMED_BG_COLOR) {
        savedTargetBg = targetEl.style.backgroundColor;
      }
      targetEl.style.backgroundColor = ZOOMED_BG_COLOR;

      if (backStageEl) {
        if (savedBackVisibility === '' && backStageEl.style.visibility !== 'hidden') {
          savedBackVisibility = backStageEl.style.visibility;
        }
        backStageEl.style.visibility = 'hidden';
      }
    } else {
      targetEl.style.backgroundColor = savedTargetBg;
      savedTargetBg = '';

      if (backStageEl) {
        backStageEl.style.visibility = savedBackVisibility;
        savedBackVisibility = '';
      }
    }
  }

  function clearSingleTapTimer() {
    if (singleTapTimerId !== null) {
      clearTimeout(singleTapTimerId);
      singleTapTimerId = null;
    }
    pendingSingleFn = null;
  }

  function clampPan(nextX, nextY) {
    const scale = getScale();
    const boundsEl = getBoundsEl();
    if (scale <= 1 || !boundsEl) return { x: 0, y: 0 };

    const rect = boundsEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };

    const k = scale - 1;
    const maxPanX = originX * k;
    const minPanX = -(rect.width - originX) * k;

    const maxPanY = originY * k + PAN_MARGIN_Y;
    const minPanY = -(rect.height - originY) * k - PAN_MARGIN_Y;

    const clampedX = minPanX <= maxPanX
      ? Math.max(minPanX, Math.min(maxPanX, nextX))
      : (minPanX + maxPanX) / 2;

    const clampedY = minPanY <= maxPanY
      ? Math.max(minPanY, Math.min(maxPanY, nextY))
      : (minPanY + maxPanY) / 2;

    return { x: clampedX, y: clampedY };
  }

  function applyTransform(withTransition = true) {
    if (!targetEl) return;
    syncBackdropVisibility();

    const scale = getScale();
    const clamped = clampPan(panX, panY);
    panX = clamped.x;
    panY = clamped.y;

    targetEl.style.transition = withTransition ? 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
    targetEl.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${scale})`;
  }

  function setOriginFromPoint(clientX, clientY) {
    const boundsEl = getBoundsEl();
    if (!boundsEl || !targetEl) return;
    const rect = boundsEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    originX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    originY = Math.max(0, Math.min(rect.height, clientY - rect.top));
    targetEl.style.transformOrigin = `${originX}px ${originY}px`;
  }

  function resetOriginToCenter() {
    const boundsEl = getBoundsEl();
    if (boundsEl) {
      const rect = boundsEl.getBoundingClientRect();
      originX = rect.width / 2;
      originY = rect.height / 2;
    } else {
      originX = 0;
      originY = 0;
    }
    if (targetEl) targetEl.style.transformOrigin = '50% 50%';
  }

  function cycleZoomAt(clientX, clientY) {
    clearSingleTapTimer();
    lastClickTime = 0;
    levelIndex = (levelIndex + 1) % ZOOM_LEVELS.length;
    if (!isZoomed()) {
      panX = 0;
      panY = 0;
      resetOriginToCenter();
    } else {
      setOriginFromPoint(clientX, clientY);
    }
    applyTransform(true);
  }

  function handleTapClick(e, singleFn) {
    const x = e?.clientX ?? e?.changedTouches?.[0]?.clientX ?? 0;
    const y = e?.clientY ?? e?.changedTouches?.[0]?.clientY ?? 0;
    const now = Date.now();
    const dist = Math.hypot(x - lastClickX, y - lastClickY);

    if (singleTapTimerId !== null && now - lastClickTime <= DOUBLE_CLICK_WINDOW && dist <= 45) {
      cycleZoomAt(x, y);
      return;
    }

    clearSingleTapTimer();
    lastClickTime = now;
    lastClickX = x;
    lastClickY = y;
    pendingSingleFn = typeof singleFn === 'function' ? singleFn : null;

    singleTapTimerId = setTimeout(() => {
      const fn = pendingSingleFn;
      clearSingleTapTimer();
      if (typeof fn === 'function') fn();
    }, DOUBLE_CLICK_WINDOW);
  }

  function reset(withTransition = false) {
    clearSingleTapTimer();
    lastClickTime = 0;
    levelIndex = 0;
    panX = 0;
    panY = 0;
    isDragging = false;
    movedDuringDrag = false;
    resetOriginToCenter();
    applyTransform(withTransition);
  }

  function isPanStartTarget(target) {
    if (!target) return false;
    if (target.closest('#viewerControls, #siteHeader, button, input, a, select, textarea')) {
      return false;
    }
    if (canvasEl) {
      return canvasEl.contains(target);
    }
    return containerEl ? containerEl.contains(target) : false;
  }

  function startPan(clientX, clientY) {
    isDragging = true;
    movedDuringDrag = false;
    dragStartX = clientX;
    dragStartY = clientY;
    panStartX = panX;
    panStartY = panY;
  }

  function movePan(clientX, clientY) {
    if (!isDragging || !isZoomed()) return;
    const dx = clientX - dragStartX;
    const dy = clientY - dragStartY;
    if (Math.hypot(dx, dy) > 4) movedDuringDrag = true;

    const clamped = clampPan(panStartX + dx, panStartY + dy);
    panX = clamped.x;
    panY = clamped.y;
    applyTransform(false);
  }

  function endPan() {
    if (!isDragging) return;
    isDragging = false;
    if (movedDuringDrag) {
      setTimeout(() => { movedDuringDrag = false; }, 0);
    }
  }

  function bindEvents() {
    if (!targetEl) return;

    (canvasEl || containerEl)?.addEventListener('dragstart', (e) => {
      if (isZoomed()) e.preventDefault();
    });

    document.addEventListener('pointerdown', (e) => {
      if (!isZoomed()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!isPanStartTarget(e.target)) return;
      startPan(e.clientX, e.clientY);
    }, { capture: true });

    window.addEventListener('pointermove', (e) => {
      movePan(e.clientX, e.clientY);
    }, { passive: true });

    window.addEventListener('pointerup', endPan, { passive: true });
    window.addEventListener('pointercancel', endPan, { passive: true });
  }

  function init() {
    containerEl = document.getElementById('mangaStageContainer');
    canvasEl = document.getElementById('viewerCanvas');
    targetEl = document.getElementById('stageFront');
    backStageEl = document.getElementById('stageBack');
    reset(false);
    bindEvents();
  }

  return {
    init,
    reset,
    isZoomed,
    handleTapClick,
    get wasDragged() { return movedDuringDrag; }
  };
})();