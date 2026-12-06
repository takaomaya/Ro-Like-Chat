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

  function cacheDOM() {
    dom = {
      siteHeader: document.getElementById('siteHeader'),
      viewerCanvas: document.getElementById('viewerCanvas'),
      viewerControls: document.getElementById('viewerControls'),
      centerTapZone: document.getElementById('centerTapZone'),
      tapZoneNext: document.getElementById('tapZoneNext'),
      tapZonePrev: document.getElementById('tapZonePrev'),
      mangaEndCard: document.getElementById('mangaEndCard'), // ← この1行を追加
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
    const { ViewerStage } = window.WebComic;
    if (!isMangaUnlocked || ViewerStage.animating || isEndCardVisible || mangaPages.length === 0) return;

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
    const { ViewerStage } = window.WebComic;
    if (!isMangaUnlocked || ViewerStage.animating || mangaPages.length === 0) return;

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
    dom.centerTapZone?.addEventListener('click', (e) => { e.stopPropagation(); toggleMenus(); });
    dom.siteHeader?.addEventListener('pointerdown', extendTimer, { passive: true });
    dom.viewerControls?.addEventListener('click', (e) => e.stopPropagation());
    dom.viewerControls?.addEventListener('pointerdown', extendTimer, { passive: true });
    dom.tapZoneNext?.addEventListener('click', goNextPage);
    dom.tapZonePrev?.addEventListener('click', goPrevPage);
    dom.btnNextPage?.addEventListener('click', () => { extendTimer(); goNextPage(); });
    dom.btnPrevPage?.addEventListener('click', () => { extendTimer(); goPrevPage(); });
    dom.btnBackFromEndCard?.addEventListener('click', goPrevPage);
    dom.btnReadAgain?.addEventListener('click', () => {
      isEndCardVisible = false;
      window.WebComic.ViewerStage.hideEndCard(false);
      currentPageIndex = 0;
      updateUIState('none');
    });

    if (dom.viewerPageSlider) {
      const onSlide = (e) => {
        if (!isMangaUnlocked || mangaPages.length === 0) return;
        extendTimer();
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
      if (!document.fullscreenElement) dom.viewerCanvas?.requestFullscreen().catch(() => {});
      else document.exitFullscreen();
    });

    document.addEventListener('fullscreenchange', () => {
      if (dom.btnFullscreen) dom.btnFullscreen.textContent = document.fullscreenElement ? '全画面終了' : '全画面表示';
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
      const dx = e.changedTouches[0].screenX - touchX;
      if (Math.abs(dx) > 40) dx > 0 ? goNextPage() : goPrevPage();
    }, { passive: true });

    window.addEventListener('resize', () => {
      cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(() => updateUIState('none'));
    }, { passive: true });

    if (dom.centerTapZone && dom.siteHeader) {
      dom.centerTapZone.addEventListener('click', (e) => { e.stopPropagation(); toggleMenus(); });
    }

    // エンドカード表示中も、カード枠の外側（余白）をクリックしたらメニュー（全画面終了ボタン等）を開閉
    if (dom.mangaEndCard) {
      dom.mangaEndCard.addEventListener('click', (e) => {
        if (e.target === dom.mangaEndCard) {
          e.stopPropagation();
          toggleMenus();
        }
      });
    }
  }

  // 全画面表示中であれば解除する共通ユーティリティ
  // （SNSシェア、埋め込みタグモーダル、印刷モーダル、外部リンク遷移等の直前に呼び出す）
  async function exitFullscreenIfActive() {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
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
    cacheDOM();
    bindEvents();
  }

  return { init, applyState, exitFullscreenIfActive };
})();
