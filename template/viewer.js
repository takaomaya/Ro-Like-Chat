window.WebComic = window.WebComic || {};

window.WebComic.Viewer = (() => {
  const AUTO_HIDE_DELAY = 3000;

  let dom = {};
  let isMangaUnlocked = false;
  let isEndCardVisible = false;
  let resizeRafId = null;
  let autoHideTimerId = null;
  let mangaPages = [];
  let currentPageIndex = 0;

  const isFullscreenActive = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);

  function cacheDOM() {
    dom = {
      siteHeader: document.getElementById('siteHeader'),
      viewerCanvas: document.getElementById('viewerCanvas'),
      viewerControls: document.getElementById('viewerControls'),
      centerTapZone: document.getElementById('centerTapZone'),
      tapZoneNext: document.getElementById('tapZoneNext'),
      tapZonePrev: document.getElementById('tapZonePrev'),
      mangaEndCard: document.getElementById('mangaEndCard'),
      btnBackFromEndCard: document.getElementById('btnBackFromEndCard'),
      btnReadAgain: document.getElementById('btnReadAgain'),
      viewerPageIndicator: document.getElementById('viewerPageIndicator'),
      viewerPageSlider: document.getElementById('viewerPageSlider'),
      btnNextPage: document.getElementById('btnNextPage'),
      btnPrevPage: document.getElementById('btnPrevPage'),
      btnFullscreen: document.getElementById('btnFullscreen')
    };
  }

  function updateUIState(direction = 'none') {
    const { ViewerStage } = window.WebComic;
    const total = mangaPages.length;
    if (!ViewerStage || total === 0) return;

    const spread = ViewerStage.isSpreadMode();
    if (spread) currentPageIndex = ViewerStage.normalizeSpreadIndex(currentPageIndex);

    ViewerStage.render(mangaPages, currentPageIndex, direction);

    if (dom.viewerPageSlider) {
      dom.viewerPageSlider.max = String(total);
      dom.viewerPageSlider.value = String(currentPageIndex + 1);
    }

    if (spread) {
      const leftIdx = currentPageIndex + 1;
      if (dom.viewerPageIndicator) {
        dom.viewerPageIndicator.textContent = currentPageIndex === 0
          ? `1 / ${total}`
          : (leftIdx < total ? `${currentPageIndex + 1}-${leftIdx + 1} / ${total}` : `${currentPageIndex + 1} / ${total}`);
      }
      if (dom.btnPrevPage) dom.btnPrevPage.disabled = currentPageIndex <= 0;
      if (dom.btnNextPage) dom.btnNextPage.disabled = false;
    } else {
      if (dom.viewerPageIndicator) dom.viewerPageIndicator.textContent = `${currentPageIndex + 1} / ${total}`;
      if (dom.btnPrevPage) dom.btnPrevPage.disabled = currentPageIndex <= 0;
      if (dom.btnNextPage) dom.btnNextPage.disabled = false;
    }
  }

  function goNextPage() {
    const { ViewerStage, ViewerZoom } = window.WebComic;
    if (ViewerZoom?.wasDragged) return;
    if (!isMangaUnlocked || ViewerStage.animating || isEndCardVisible || mangaPages.length === 0) return;
    ViewerZoom?.reset(false);

    const nextIdx = ViewerStage.isSpreadMode()
      ? (currentPageIndex === 0 ? 1 : currentPageIndex + 2)
      : currentPageIndex + 1;

    if (nextIdx < mangaPages.length) {
      currentPageIndex = nextIdx;
      updateUIState('next');
    } else {
      isEndCardVisible = true;
      ViewerStage.showEndCard();
      if (dom.viewerPageIndicator) dom.viewerPageIndicator.textContent = '読了';
      if (dom.btnNextPage) dom.btnNextPage.disabled = true;
      if (dom.btnPrevPage) dom.btnPrevPage.disabled = false;
    }
  }

  function goPrevPage() {
    const { ViewerStage, ViewerZoom } = window.WebComic;
    if (ViewerZoom?.wasDragged) return;
    if (!isMangaUnlocked || ViewerStage.animating || mangaPages.length === 0) return;
    ViewerZoom?.reset(false);

    if (isEndCardVisible) {
      isEndCardVisible = false;
      ViewerStage.hideEndCard(true);
      updateUIState('none');
      return;
    }

    if (currentPageIndex <= 0) return;
    currentPageIndex = ViewerStage.isSpreadMode()
      ? (currentPageIndex === 1 ? 0 : Math.max(0, currentPageIndex - 2))
      : currentPageIndex - 1;
    updateUIState('prev');
  }

  function hideMenus() {
    clearTimeout(autoHideTimerId);
    if (dom.siteHeader && !dom.siteHeader.classList.contains('is-static-visible')) {
      dom.siteHeader.classList.remove('is-visible');
    }
    if (dom.viewerControls) dom.viewerControls.classList.remove('is-visible');
  }

  function startAutoHideTimer() {
    clearTimeout(autoHideTimerId);
    autoHideTimerId = setTimeout(hideMenus, AUTO_HIDE_DELAY);
  }

  function toggleMenus() {
    if (window.WebComic.ViewerZoom?.isZoomed()) return;
    if (!dom.siteHeader || dom.siteHeader.classList.contains('is-static-visible')) return;
    if (!dom.siteHeader.classList.contains('is-visible')) {
      dom.siteHeader.classList.add('is-visible');
      if (isMangaUnlocked && dom.viewerControls) dom.viewerControls.classList.add('is-visible');
      startAutoHideTimer();
    } else {
      hideMenus();
    }
  }

  const extendTimer = () => {
    if (dom.siteHeader && dom.siteHeader.classList.contains('is-visible')) startAutoHideTimer();
  };

  function bindEvents() {


    dom.centerTapZone?.addEventListener('click', (e) => {
      e.stopPropagation();
      const zoom = window.WebComic.ViewerZoom;
      if (zoom?.wasDragged) return;
      if (zoom?.handleTapClick) {
        zoom.handleTapClick(e, zoom.isZoomed() ? null : toggleMenus, 'center-menu');
      } else if (!zoom?.isZoomed()) {
        toggleMenus();
      }
    });
    
    dom.tapZoneNext?.addEventListener('click', (e) => {
      const zoom = window.WebComic.ViewerZoom;
      if (zoom?.wasDragged) return;
      if (zoom?.handleTapClick) {
        zoom.handleTapClick(e, zoom.isZoomed() ? null : goNextPage, 'next-page');
      } else if (!zoom?.isZoomed()) {
        goNextPage();
      }
    });
    
    dom.tapZonePrev?.addEventListener('click', (e) => {
      const zoom = window.WebComic.ViewerZoom;
      if (zoom?.wasDragged) return;
      if (zoom?.handleTapClick) {
        zoom.handleTapClick(e, zoom.isZoomed() ? null : goPrevPage, 'prev-page');
      } else if (!zoom?.isZoomed()) {
        goPrevPage();
      }
    });

    dom.siteHeader?.addEventListener('pointerdown', extendTimer, { passive: true });
    dom.viewerControls?.addEventListener('click', (e) => e.stopPropagation());
    dom.viewerControls?.addEventListener('pointerdown', extendTimer, { passive: true });
    dom.btnNextPage?.addEventListener('click', () => { extendTimer(); goNextPage(); });
    dom.btnPrevPage?.addEventListener('click', () => { extendTimer(); goPrevPage(); });
    dom.btnBackFromEndCard?.addEventListener('click', goPrevPage);
    dom.btnReadAgain?.addEventListener('click', () => {
      window.WebComic.ViewerZoom?.reset(false);
      isEndCardVisible = false;
      window.WebComic.ViewerStage.hideEndCard(false);
      currentPageIndex = 0;
      updateUIState('none');
    });

    if (dom.viewerPageSlider) {
      const onSlide = (e) => {
        if (!isMangaUnlocked || mangaPages.length === 0) return;
        extendTimer();
        window.WebComic.ViewerZoom?.reset(false);
        if (isEndCardVisible) { isEndCardVisible = false; window.WebComic.ViewerStage.hideEndCard(false); }
        const raw = Number(e.target.value);
        if (raw >= 1 && raw <= mangaPages.length) {
          currentPageIndex = raw - 1;
          updateUIState('none');
          dom.viewerPageSlider.value = String(raw);
        }
      };
      dom.viewerPageSlider.addEventListener('input', onSlide);
      dom.viewerPageSlider.addEventListener('change', onSlide);
    }

    dom.btnFullscreen?.addEventListener('click', () => {
      extendTimer();
      if (!isFullscreenActive()) dom.viewerCanvas?.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });

    document.addEventListener('fullscreenchange', () => {
      window.WebComic.ViewerZoom?.reset(false);
      const active = isFullscreenActive();
      if (dom.btnFullscreen) dom.btnFullscreen.textContent = active ? '全画面終了' : '全画面表示';
      updateUIState('none');
    });

    document.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'ArrowLeft') goNextPage();
      if (e.key === 'ArrowRight') goPrevPage();
    });

    let touchX = 0;
    dom.viewerCanvas?.addEventListener('touchstart', (e) => { touchX = e.changedTouches[0].screenX; }, { passive: true });
    dom.viewerCanvas?.addEventListener('touchend', (e) => {
      if (window.WebComic.ViewerZoom?.isZoomed()) return;
      const dx = e.changedTouches[0].screenX - touchX;
      if (Math.abs(dx) > 40) dx > 0 ? goNextPage() : goPrevPage();
    }, { passive: true });

    window.addEventListener('resize', () => {
      window.WebComic.ViewerZoom?.reset(false);
      cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(() => updateUIState('none'));
    }, { passive: true });

    if (dom.mangaEndCard) {
      dom.mangaEndCard.addEventListener('click', (e) => {
        if (e.target === dom.mangaEndCard) {
          e.stopPropagation();
          toggleMenus();
        }
      });
    }
  }

  async function exitFullscreenIfActive() {
    if (isFullscreenActive()) {
      try {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
      } catch (err) {
        console.warn('全画面解除エラー:', err);
      }
    }
  }

  function applyState(showBook, isLogin, bookId, rawPages, onAuthUnlocked) {
    window.WebComic.ViewerGate.applyState(showBook, isLogin, bookId, rawPages, (loadedPages) => {
      mangaPages = loadedPages;
      isMangaUnlocked = true;
      updateUIState('none');
      if (typeof onAuthUnlocked === 'function') {
        onAuthUnlocked();
      }
    });
  }

  function init() {
    window.WebComic.ViewerStage.init();
    window.WebComic.ViewerGate.init();
    window.WebComic.ViewerZoom?.init();
    cacheDOM();
    bindEvents();
  }

  return { init, applyState, exitFullscreenIfActive };
})();