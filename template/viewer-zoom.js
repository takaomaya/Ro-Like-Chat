window.WebComic = window.WebComic || {};

window.WebComic.ViewerZoom = (() => {
  const ZOOM_LEVELS = [1, 2, 3];
  const DOUBLE_CLICK_WINDOW = 300;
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
  let singleTapTimerId = null;
  let pendingSingleFn = null;
  let lastClickTime = 0;
  let lastClickX = 0;
  let lastClickY = 0;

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
    pendingSingleFn = null;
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

  function cycleZoomAt(clientX, clientY, source = 'double-click') {
    clearSingleTapTimer();
    lastClickTime = 0;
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

  function handleTapClick(e, singleFn, label = 'single-tap') {
    const x = e?.clientX ?? e?.changedTouches?.[0]?.clientX ?? 0;
    const y = e?.clientY ?? e?.changedTouches?.[0]?.clientY ?? 0;
    const now = Date.now();
    const dist = Math.hypot(x - lastClickX, y - lastClickY);

    if (singleTapTimerId !== null && now - lastClickTime <= DOUBLE_CLICK_WINDOW && dist <= 45) {
      cycleZoomAt(x, y, `${label}:double`);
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
    if (targetEl) targetEl.style.transformOrigin = '50% 50%';
    console.log('[ViewerZoom] reset')
    applyTransform(withTransition);
  }

function startPan(clientX, clientY, source = 'pointer') {
    isDragging = true;
    movedDuringDrag = false;
    dragStartX = clientX;
    dragStartY = clientY;
    panStartX = panX;
    panStartY = panY;
    console.log('[ViewerZoom] pan start:', { source, x: dragStartX, y: dragStartY, scale: getScale() });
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
    console.log('[ViewerZoom] pan end:', { panX: Math.round(panX), panY: Math.round(panY), movedDuringDrag });
    isDragging = false;
    if (movedDuringDrag) {
      setTimeout(() => { movedDuringDrag = false; }, 0);
    }
  }

  function bindEvents() {
    if (!containerEl || !targetEl) return;

    // 拡大中はブラウザのドラッグ画像ゴーストを抑止
    containerEl.addEventListener('dragstart', (e) => {
      if (isZoomed()) e.preventDefault();
    });

    // document キャプチャ側で拾うことで前面レイヤーによるブロックを防ぐ
    document.addEventListener('pointerdown', (e) => {
const zoomed = isZoomed();
      const inside = containerEl.contains(e.target);
      if (!zoomed || !inside) {
        if (zoomed) {
          console.log('[ViewerZoom] pan skipped (outside container):', {
            targetId: e.target?.id,
            targetClass: e.target?.className
          });
        }
        return;
      }
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      startPan(e.clientX, e.clientY, `pointer:${e.pointerType}`);
    }, { capture: true });

    window.addEventListener('pointermove', (e) => {
      movePan(e.clientX, e.clientY);
    }, { passive: true });

    window.addEventListener('pointerup', endPan, { passive: true });
    window.addEventListener('pointercancel', endPan, { passive: true });

    window.addEventListener('pointerup', () => {
      if (!isDragging) return;
      console.log('[ViewerZoom] pan end:', { panX: Math.round(panX), panY: Math.round(panY), movedDuringDrag });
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
    handleTapClick,
    get wasDragged() { return movedDuringDrag; }
  };
})();