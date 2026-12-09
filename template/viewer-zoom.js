window.WebComic = window.WebComic || {};

window.WebComic.ViewerZoom = (() => {
  const ZOOM_LEVELS = [1, 2, 3];
  const DOUBLE_TAP_DELAY = 350;
  const DOUBLE_TAP_MAX_DIST = 40;
  const SINGLE_TAP_DELAY = 260;

  let containerEl = null;
  let targetEl = null;
  let levelIndex = 0;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let movedDuringDrag = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let panStartX = 0;
  let panStartY = 0;
  let lastTapTime = 0;
  let lastTapX = 0;
  let lastTapY = 0;
  let suppressNextDblClick = false;
  let singleTapTimerId = null;

  const getScale = () => ZOOM_LEVELS[levelIndex] || 1;
  const isZoomed = () => getScale() > 1;

  function clearSingleTapTimer() {
    if (singleTapTimerId !== null) {
      clearTimeout(singleTapTimerId);
      singleTapTimerId = null;
    }
  }

  function clampPan(nextX, nextY) {
    const scale = getScale();
    if (scale <= 1 || !containerEl) return { x: 0, y: 0 };

    const rect = containerEl.getBoundingClientRect();
    const maxPanX = (rect.width * (scale - 1)) / 2;
    const maxPanY = (rect.height * (scale - 1)) / 2;

    return {
      x: Math.max(-maxPanX, Math.min(maxPanX, nextX)),
      y: Math.max(-maxPanY, Math.min(maxPanY, nextY))
    };
  }

  function applyTransform(withTransition = true) {
    if (!targetEl) return;
    const scale = getScale();
    const clamped = clampPan(panX, panY);
    panX = clamped.x;
    panY = clamped.y;

    targetEl.style.transition = withTransition ? 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
    targetEl.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${scale})`;
  }

  function setOriginFromPoint(clientX, clientY) {
    if (!containerEl || !targetEl) return;
    const rect = containerEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const ox = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const oy = Math.max(0, Math.min(rect.height, clientY - rect.top));
    targetEl.style.transformOrigin = `${ox}px ${oy}px`;
  }

  function cycleZoomAt(clientX, clientY) {
    clearSingleTapTimer();
    levelIndex = (levelIndex + 1) % ZOOM_LEVELS.length;
    if (!isZoomed()) {
      panX = 0;
      panY = 0;
      if (targetEl) targetEl.style.transformOrigin = '50% 50%';
    } else {
      setOriginFromPoint(clientX, clientY);
    }
    applyTransform(true);
  }

  // シングルタップ処理を遅延実行（ダブルクリック/ダブルタップ時にキャンセル可能）
  function scheduleSingleTap(fn) {
    clearSingleTapTimer();
    singleTapTimerId = setTimeout(() => {
      singleTapTimerId = null;
      if (typeof fn === 'function') fn();
    }, SINGLE_TAP_DELAY);
  }

  function reset(withTransition = false) {
    clearSingleTapTimer();
    levelIndex = 0;
    panX = 0;
    panY = 0;
    isDragging = false;
    movedDuringDrag = false;
    if (targetEl) {
      targetEl.style.transformOrigin = '50% 50%';
    }
    applyTransform(withTransition);
  }

  function bindEvents() {
    if (!containerEl) return;

    containerEl.addEventListener('dblclick', (e) => {
      if (suppressNextDblClick) {
        suppressNextDblClick = false;
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      cycleZoomAt(e.clientX, e.clientY);
    });

    containerEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const now = Date.now();
      const dist = Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY);

      if (now - lastTapTime > 0 && now - lastTapTime <= DOUBLE_TAP_DELAY && dist <= DOUBLE_TAP_MAX_DIST) {
        lastTapTime = 0;
        suppressNextDblClick = true;
        setTimeout(() => { suppressNextDblClick = false; }, 400);
        e.stopPropagation();
        cycleZoomAt(e.clientX, e.clientY);
        return;
      }

      lastTapTime = now;
      lastTapX = e.clientX;
      lastTapY = e.clientY;

      if (!isZoomed()) return;
      isDragging = true;
      movedDuringDrag = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      panStartX = panX;
      panStartY = panY;
    });

    window.addEventListener('pointermove', (e) => {
      if (!isDragging || !isZoomed()) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 6) movedDuringDrag = true;

      const clamped = clampPan(panStartX + dx, panStartY + dy);
      panX = clamped.x;
      panY = clamped.y;
      applyTransform(false);
    }, { passive: true });

    window.addEventListener('pointerup', () => {
      if (!isDragging) return;
      isDragging = false;
      if (movedDuringDrag) {
        setTimeout(() => { movedDuringDrag = false; }, 0);
      }
    }, { passive: true });
  }

  function init() {
    containerEl = document.getElementById('mangaStageContainer');
    targetEl = document.getElementById('stageFront');
    reset(false);
    bindEvents();
  }

  return {
    init,
    reset,
    isZoomed,
    scheduleSingleTap,
    get wasDragged() { return movedDuringDrag; }
  };
})();