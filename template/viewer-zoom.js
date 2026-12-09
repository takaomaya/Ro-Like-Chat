window.WebComic = window.WebComic || {};

window.WebComic.ViewerZoom = (() => {
  const ZOOM_LEVELS = [1, 2, 3];
  const DOUBLE_CLICK_WINDOW = 380;
  const DOUBLE_CLICK_MAX_DIST = 80;
  const PAN_MARGIN_Y = 48;

  let containerEl = null;
  let canvasEl = null;
  let targetEl = null;
  let backImgEls = [];
  let savedTargetPosition = null;
  let savedTargetZIndex = null;
  let savedTargetTouchAction = null;
  let savedBoundsTouchAction = null;
  let savedImgVisibilities = [];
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
  let lastCycleTimestamp = 0;

  const getScale = () => ZOOM_LEVELS[levelIndex] || 1;
  const isZoomed = () => getScale() > 1;
  const getBoundsEl = () => containerEl || canvasEl;

  function syncZoomLayerState() {
    if (!targetEl) return;
    const boundsEl = getBoundsEl();

    if (isZoomed()) {
      if (savedTargetPosition === null) {
        savedTargetPosition = targetEl.style.position;
      }
      if (savedTargetZIndex === null) {
        savedTargetZIndex = targetEl.style.zIndex;
      }
      if (savedTargetTouchAction === null) {
        savedTargetTouchAction = targetEl.style.touchAction;
      }
      if (!targetEl.style.position) {
        targetEl.style.position = 'relative';
      }
      targetEl.style.zIndex = '20';
      targetEl.style.touchAction = 'none';

      if (boundsEl && savedBoundsTouchAction === null) {
        savedBoundsTouchAction = boundsEl.style.touchAction;
        boundsEl.style.touchAction = 'none';
      }

      if (savedImgVisibilities.length === 0 && backImgEls.length > 0) {
        savedImgVisibilities = backImgEls.map((el) => el.style.visibility);
      }
      backImgEls.forEach((el) => {
        el.style.visibility = 'hidden';
      });
    } else {
      targetEl.style.position = savedTargetPosition ?? '';
      targetEl.style.zIndex = savedTargetZIndex ?? '';
      savedTargetPosition = null;
      savedTargetZIndex = null;

      if (savedTargetTouchAction !== null) {
        targetEl.style.touchAction = savedTargetTouchAction;
        savedTargetTouchAction = null;
      }
      if (boundsEl && savedBoundsTouchAction !== null) {
        boundsEl.style.touchAction = savedBoundsTouchAction;
        savedBoundsTouchAction = null;
      }

      if (backImgEls.length > 0) {
        backImgEls.forEach((el, idx) => {
          el.style.visibility = savedImgVisibilities[idx] ?? '';
        });
        savedImgVisibilities = [];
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
    syncZoomLayerState();

    const scale = getScale();
    if (scale <= 1) {
      panX = 0;
      panY = 0;
      isDragging = false;
      movedDuringDrag = false;
      targetEl.style.transition = withTransition ? 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
      targetEl.style.transform = '';
      if (!withTransition) {
        targetEl.style.transformOrigin = '';
      }
      return;
    }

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
    const now = Date.now();
    if (now - lastCycleTimestamp < 120) return;
    lastCycleTimestamp = now;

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
    const dt = now - lastClickTime;

    if (singleTapTimerId !== null && dt <= DOUBLE_CLICK_WINDOW && dist <= DOUBLE_CLICK_MAX_DIST) {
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

  function preventQuickDownloadOnTargetImages() {
    const targetIds = ['frontLeftImg', 'frontRightImg', 'backLeftImg', 'backRightImg'];
    targetIds.forEach((id) => {
      const img = document.getElementById(id);
      if (!img) return;
      img.draggable = false;
      img.addEventListener('contextmenu', (e) => {
        e.preventDefault();
      });
      img.addEventListener('dragstart', (e) => {
        e.preventDefault();
      });
    });
  }

  function bindEvents() {
    if (!targetEl) return;

    (canvasEl || containerEl)?.addEventListener('dragstart', (e) => {
      if (isZoomed()) e.preventDefault();
    });

    (canvasEl || containerEl)?.addEventListener('dblclick', (e) => {
      if (!isZoomed() || movedDuringDrag) return;
      if (e.target?.closest('#viewerControls, #siteHeader, button, input, a, select, textarea')) return;
      cycleZoomAt(e.clientX, e.clientY);
    });

    document.addEventListener('click', (e) => {
      if (!isZoomed() || movedDuringDrag) return;
      if (e.target?.closest('#viewerControls, #siteHeader, button, input, a, select, textarea')) return;
      if (!isPanStartTarget(e.target)) return;
      if (singleTapTimerId === null && Date.now() - lastCycleTimestamp > 150) {
        handleTapClick(e, null);
      }
    }, { capture: true });

    document.addEventListener('pointerdown', (e) => {
      if (!isZoomed()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!isPanStartTarget(e.target)) return;
      startPan(e.clientX, e.clientY);
    }, { capture: true });

    window.addEventListener('pointermove', (e) => {
      if (isDragging && isZoomed()) {
        e.preventDefault();
      }
      movePan(e.clientX, e.clientY);
    }, { passive: false });

    window.addEventListener('pointerup', endPan, { passive: true });
    window.addEventListener('pointercancel', endPan, { passive: true });
  }

  function init() {
    containerEl = document.getElementById('mangaStageContainer');
    canvasEl = document.getElementById('viewerCanvas');
    targetEl = document.getElementById('stageFront');
    backImgEls = ['backLeftImg', 'backRightImg']
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    reset(false);
    bindEvents();
    preventQuickDownloadOnTargetImages();
  }

  return {
    init,
    reset,
    isZoomed,
    handleTapClick,
    get wasDragged() { return movedDuringDrag; }
  };
})();