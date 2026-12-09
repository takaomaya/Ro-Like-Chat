window.WebComic = window.WebComic || {};

window.WebComic.ViewerZoom = (() => {
  const ZOOM_LEVELS = [1, 2, 3];
  const SINGLE_TAP_DELAY = 250;
  const USE_ALERT_ON_HIT = false;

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
  let lastTouchTime = 0;
  let lastTouchX = 0;
  let lastTouchY = 0;
  let singleTapTimerId = null;

  const getScale = () => ZOOM_LEVELS[levelIndex] || 1;
  const isZoomed = () => getScale() > 1;

  function notifyHit(source, x, y) {
    const scale = getScale();
    const msg = `[ViewerZoom HIT] via=${source} scale=${scale}x pos=(${Math.round(x)}, ${Math.round(y)})`;
    console.log(msg);
    if (USE_ALERT_ON_HIT) {
      alert(msg);
    }
  }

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

  function cycleZoomAt(clientX, clientY, source = 'unknown') {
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
    notifyHit(source, clientX, clientY);
  }

  function scheduleSingleTap(fn, label = 'single-tap') {
    clearSingleTapTimer();
    console.log(`[ViewerZoom] scheduleSingleTap(${label}) queued`);
    singleTapTimerId = setTimeout(() => {
      singleTapTimerId = null;
      console.log(`[ViewerZoom] scheduleSingleTap(${label}) fired`);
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
    if (targetEl) targetEl.style.transformOrigin = '50% 50%';
    applyTransform(withTransition);
  }

  function bindEvents() {
    if (!containerEl) {
      console.warn('[ViewerZoom] #mangaStageContainer が見つかりません');
      return;
    }
    if (!targetEl) {
      console.warn('[ViewerZoom] #stageFront が見つかりません');
      return;
    }

    containerEl.addEventListener('click', (e) => {
      console.log('[ViewerZoom] container click target:', e.target?.id || e.target?.tagName);
    });

    containerEl.addEventListener('dblclick', (e) => {
      console.log('[ViewerZoom] container dblclick target:', e.target?.id || e.target?.tagName);
      e.preventDefault();
      e.stopPropagation();
      cycleZoomAt(e.clientX, e.clientY, 'dblclick');
    });

    containerEl.addEventListener('touchend', (e) => {
      if (!e.changedTouches || e.changedTouches.length === 0) return;
      const t = e.changedTouches[0];
      const now = Date.now();
      const dist = Math.hypot(t.clientX - lastTouchX, t.clientY - lastTouchY);
      console.log('[ViewerZoom] container touchend dt:', now - lastTouchTime, 'dist:', Math.round(dist));

      if (lastTouchTime > 0 && now - lastTouchTime <= 320 && dist <= 40) {
        lastTouchTime = 0;
        e.preventDefault();
        cycleZoomAt(t.clientX, t.clientY, 'double-tap');
        return;
      }

      lastTouchTime = now;
      lastTouchX = t.clientX;
      lastTouchY = t.clientY;
    }, { passive: false });

    containerEl.addEventListener('pointerdown', (e) => {
      console.log('[ViewerZoom] container pointerdown type:', e.pointerType, 'target:', e.target?.id || e.target?.tagName);
      if (!isZoomed()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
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
    console.log('[ViewerZoom] init:', { containerEl: Boolean(containerEl), targetEl: Boolean(targetEl) });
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