window.WebComic = window.WebComic || {};

window.WebComic.Viewer = (() => {
  const PAGE_BASE_WIDTH = 822;
  const PAGE_BASE_HEIGHT = 1200;
  const PAGE_ASPECT_RATIO = PAGE_BASE_WIDTH / PAGE_BASE_HEIGHT;
  const AUTO_HIDE_DELAY = 3000;

  let dom = {};
  let isMangaUnlocked = true;
  let isAnimating = false;
  let isEndCardVisible = false;
  let slideTimerId = null;
  let resizeRafId = null;
  let autoHideTimerId = null;

  let mangaPages = [];
  let blobPageUrls = [];
  let decodedImageCache = [];
  let currentPageIndex = 0;

  function cacheDOM() {
    dom = {
      siteHeader: document.getElementById('siteHeader'),
      viewerSection: document.getElementById('viewerSection'),
      viewerCanvas: document.getElementById('viewerCanvas'),
      viewerLoadingBox: document.getElementById('viewerLoadingBox'),
      viewerLoadingText: document.getElementById('viewerLoadingText'),
      viewerActiveContent: document.getElementById('viewerActiveContent'),
      viewerPasswordBox: document.getElementById('viewerPasswordBox'),
      viewerNoPermissionBox: document.getElementById('viewerNoPermissionBox'),
      viewerNoPermissionMsg: document.getElementById('viewerNoPermissionMsg'),
      viewerControls: document.getElementById('viewerControls'),
      centerTapZone: document.getElementById('centerTapZone'),
      tapZoneNext: document.getElementById('tapZoneNext'),
      tapZonePrev: document.getElementById('tapZonePrev'),
      stageBack: document.getElementById('stageBack'),
      backLeftSlot: document.getElementById('backLeftSlot'),
      backRightSlot: document.getElementById('backRightSlot'),
      backLeftImg: document.getElementById('backLeftImg'),
      backRightImg: document.getElementById('backRightImg'),
      stageFront: document.getElementById('stageFront'),
      frontLeftSlot: document.getElementById('frontLeftSlot'),
      frontRightSlot: document.getElementById('frontRightSlot'),
      frontLeftImg: document.getElementById('frontLeftImg'),
      frontRightImg: document.getElementById('frontRightImg'),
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

  function isSpreadMode() {
    return window.innerWidth > window.innerHeight;
  }

  function normalizeSpreadIndex(idx) {
    if (idx <= 0) return 0;
    return idx % 2 === 1 ? idx : idx - 1;
  }

  function updateViewerDimensions() {
    if (!dom.viewerCanvas) return;

    const isFullscreen = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const spread = isSpreadMode();

    const heightRatio = isFullscreen ? 1.0 : 0.8;
    let targetHeight = Math.floor(viewportH * heightRatio);
    let pageWidth = Math.floor(targetHeight * PAGE_ASPECT_RATIO);
    let totalContentWidth = spread ? pageWidth * 2 : pageWidth;

    if (totalContentWidth > viewportW) {
      totalContentWidth = viewportW;
      pageWidth = spread ? Math.floor(viewportW / 2) : viewportW;
      targetHeight = Math.floor(pageWidth / PAGE_ASPECT_RATIO);
    }

    dom.viewerCanvas.style.height = isFullscreen ? '100vh' : `${targetHeight}px`;

    const slots = [dom.backLeftSlot, dom.backRightSlot, dom.frontLeftSlot, dom.frontRightSlot];
    slots.forEach((slot) => {
      if (slot) {
        slot.style.width = `${pageWidth}px`;
        slot.style.height = `${targetHeight}px`;
      }
    });
  }

  function setSlotImage(slot, img, src, altText) {
    if (!slot || !img) return;
    if (src) {
      slot.removeAttribute('hidden');
      img.src = src;
      img.alt = altText;
      img.style.visibility = 'visible';
    } else {
      slot.removeAttribute('hidden');
      img.removeAttribute('src');
      img.alt = '';
      img.style.visibility = 'hidden';
    }
  }

  function applyPagesToStage(stageEl, leftSlot, rightSlot, leftImg, rightImg, pageIdx, spread) {
    if (!stageEl) return;
    const total = mangaPages.length;

    if (spread) {
      stageEl.classList.add('is-spread');
      stageEl.classList.remove('is-single');

      if (pageIdx === 0) {
        setSlotImage(rightSlot, rightImg, null, '');
        setSlotImage(leftSlot, leftImg, mangaPages[0], '1ページ（表紙）');
      } else {
        const rightIdx = pageIdx;
        const leftIdx = pageIdx + 1;
        setSlotImage(rightSlot, rightImg, mangaPages[rightIdx], `${rightIdx + 1}ページ`);
        setSlotImage(leftSlot, leftImg, leftIdx < total ? mangaPages[leftIdx] : null, `${leftIdx + 1}ページ`);
      }
    } else {
      stageEl.classList.add('is-single');
      stageEl.classList.remove('is-spread');

      if (leftSlot) leftSlot.setAttribute('hidden', '');
      if (leftImg) leftImg.style.visibility = 'hidden';
      setSlotImage(rightSlot, rightImg, mangaPages[pageIdx], `${pageIdx + 1}ページ`);
    }
  }

  function syncBackStageFromFront(spread) {
    const { stageBack, backLeftSlot, backRightSlot, backLeftImg, backRightImg, frontLeftSlot, frontLeftImg, frontRightImg } = dom;
    if (!stageBack) return;

    stageBack.style.visibility = 'visible';
    stageBack.className = `manga-spread-stage stage-back ${spread ? 'is-spread' : 'is-single'}`;

    if (frontLeftSlot && frontLeftSlot.hasAttribute('hidden')) {
      backLeftSlot.setAttribute('hidden', '');
    } else {
      backLeftSlot.removeAttribute('hidden');
    }
    backRightSlot.removeAttribute('hidden');

    if (frontLeftImg.getAttribute('src')) backLeftImg.src = frontLeftImg.src;
    else backLeftImg.removeAttribute('src');
    backLeftImg.style.visibility = frontLeftImg.style.visibility;

    if (frontRightImg.getAttribute('src')) backRightImg.src = frontRightImg.src;
    else backRightImg.removeAttribute('src');
    backRightImg.style.visibility = frontRightImg.style.visibility;
  }

  function finishPendingSlide() {
    if (slideTimerId !== null) {
      clearTimeout(slideTimerId);
      slideTimerId = null;
    }
    if (dom.stageFront) {
      dom.stageFront.style.transition = 'none';
      dom.stageFront.style.transform = 'translateX(0)';
      dom.stageFront.classList.remove('is-sliding');
    }
    if (dom.stageBack) {
      dom.stageBack.style.visibility = 'hidden';
    }
    isAnimating = false;
  }

  function renderMangaPages(direction = 'none') {
    const { stageFront, frontLeftSlot, frontRightSlot, frontLeftImg, frontRightImg, viewerPageSlider, viewerPageIndicator, btnPrevPage, btnNextPage } = dom;
    const total = mangaPages.length;
    if (!stageFront || total === 0) return;

    const spread = isSpreadMode();
    if (spread) {
      currentPageIndex = normalizeSpreadIndex(currentPageIndex);
    }

    updateViewerDimensions();
    finishPendingSlide();

    if (direction === 'next' || direction === 'prev') {
      isAnimating = true;
      syncBackStageFromFront(spread);

      applyPagesToStage(stageFront, frontLeftSlot, frontRightSlot, frontLeftImg, frontRightImg, currentPageIndex, spread);
      stageFront.style.transition = 'none';
      stageFront.style.transform = direction === 'next' ? 'translateX(-100%)' : 'translateX(100%)';
      stageFront.classList.add('is-sliding');

      void stageFront.offsetWidth;
      stageFront.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
      stageFront.style.transform = 'translateX(0)';

      slideTimerId = setTimeout(() => {
        finishPendingSlide();
      }, 290);
    } else {
      applyPagesToStage(stageFront, frontLeftSlot, frontRightSlot, frontLeftImg, frontRightImg, currentPageIndex, spread);
    }

    if (viewerPageSlider) {
      viewerPageSlider.max = String(total);
      viewerPageSlider.value = String(currentPageIndex + 1);
    }

    if (spread) {
      if (currentPageIndex === 0) {
        if (viewerPageIndicator) viewerPageIndicator.textContent = `1 / ${total}`;
        if (btnPrevPage) btnPrevPage.disabled = true;
        if (btnNextPage) btnNextPage.disabled = false;
      } else {
        const rightIdx = currentPageIndex;
        const leftIdx = currentPageIndex + 1;
        if (viewerPageIndicator) {
          viewerPageIndicator.textContent = leftIdx < total ? `${rightIdx + 1}-${leftIdx + 1} / ${total}` : `${rightIdx + 1} / ${total}`;
        }
        if (btnPrevPage) btnPrevPage.disabled = false;
        if (btnNextPage) btnNextPage.disabled = false;
      }
    } else {
      if (viewerPageIndicator) viewerPageIndicator.textContent = `${currentPageIndex + 1} / ${total}`;
      if (btnPrevPage) btnPrevPage.disabled = currentPageIndex <= 0;
      if (btnNextPage) btnNextPage.disabled = false;
    }
  }

  function showEndCard() {
    const { mangaEndCard, viewerPageIndicator, btnNextPage, btnPrevPage } = dom;
    if (!mangaEndCard || isEndCardVisible) return;

    finishPendingSlide();
    isAnimating = true;
    isEndCardVisible = true;

    mangaEndCard.removeAttribute('hidden');
    mangaEndCard.style.transition = 'none';
    mangaEndCard.style.transform = 'translateX(-100%)';

    void mangaEndCard.offsetWidth;
    mangaEndCard.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
    mangaEndCard.style.transform = 'translateX(0)';

    if (viewerPageIndicator) viewerPageIndicator.textContent = '読了';
    if (btnNextPage) btnNextPage.disabled = true;
    if (btnPrevPage) btnPrevPage.disabled = false;

    slideTimerId = setTimeout(() => {
      isAnimating = false;
      slideTimerId = null;
    }, 290);
  }

  function hideEndCard(animate = true) {
    const { mangaEndCard } = dom;
    if (!mangaEndCard || !isEndCardVisible) return;

    finishPendingSlide();
    isEndCardVisible = false;

    if (animate) {
      isAnimating = true;
      mangaEndCard.style.transition = 'transform 0.25s ease';
      mangaEndCard.style.transform = 'translateX(-100%)';
      slideTimerId = setTimeout(() => {
        mangaEndCard.setAttribute('hidden', '');
        isAnimating = false;
        slideTimerId = null;
      }, 260);
    } else {
      mangaEndCard.setAttribute('hidden', '');
    }
  }

  function goNextPage() {
    if (!isMangaUnlocked || isAnimating || isEndCardVisible || mangaPages.length === 0) return;
    if (isSpreadMode()) {
      const nextIdx = currentPageIndex === 0 ? 1 : currentPageIndex + 2;
      if (nextIdx < mangaPages.length) {
        currentPageIndex = nextIdx;
        renderMangaPages('next');
      } else {
        showEndCard();
      }
    } else {
      if (currentPageIndex + 1 < mangaPages.length) {
        currentPageIndex += 1;
        renderMangaPages('next');
      } else {
        showEndCard();
      }
    }
  }

  function goPrevPage() {
    if (!isMangaUnlocked || isAnimating || mangaPages.length === 0) return;

    if (isEndCardVisible) {
      hideEndCard(true);
      renderMangaPages('none');
      return;
    }

    if (isSpreadMode()) {
      if (currentPageIndex <= 0) return;
      currentPageIndex = currentPageIndex === 1 ? 0 : Math.max(0, currentPageIndex - 2);
      renderMangaPages('prev');
    } else {
      if (currentPageIndex > 0) {
        currentPageIndex -= 1;
        renderMangaPages('prev');
      }
    }
  }

  function clearAutoHideTimer() {
    if (autoHideTimerId !== null) {
      clearTimeout(autoHideTimerId);
      autoHideTimerId = null;
    }
  }

  function hideMenus() {
    clearAutoHideTimer();
    if (dom.siteHeader && !dom.siteHeader.classList.contains('is-static-visible')) {
      dom.siteHeader.classList.remove('is-visible');
    }
    if (dom.viewerControls) {
      dom.viewerControls.classList.remove('is-visible');
    }
  }

  function startAutoHideTimer() {
    clearAutoHideTimer();
    autoHideTimerId = setTimeout(() => {
      hideMenus();
    }, AUTO_HIDE_DELAY);
  }

  function toggleMenus() {
    const { siteHeader, viewerControls } = dom;
    if (!siteHeader || siteHeader.classList.contains('is-static-visible')) return;

    const willShow = !siteHeader.classList.contains('is-visible');
    if (willShow) {
      siteHeader.classList.add('is-visible');
      if (isMangaUnlocked && viewerControls) {
        viewerControls.classList.add('is-visible');
      }
      startAutoHideTimer();
    } else {
      hideMenus();
    }
  }

  function extendTimerIfVisible() {
    if (dom.siteHeader && dom.siteHeader.classList.contains('is-visible')) {
      startAutoHideTimer();
    }
  }

  function revokeAllBlobs() {
    blobPageUrls.forEach((u) => URL.revokeObjectURL(u));
    blobPageUrls = [];
    decodedImageCache = [];
  }

  async function preloadPagesAsBlobs(rawUrls) {
    const { viewerLoadingBox, viewerLoadingText, viewerActiveContent } = dom;
    const total = rawUrls.length;
    let loadedCount = 0;

    if (viewerActiveContent) viewerActiveContent.setAttribute('hidden', '');
    if (viewerLoadingBox) viewerLoadingBox.removeAttribute('hidden');
    if (viewerLoadingText) viewerLoadingText.textContent = `漫画データを読み込み中... (0 / ${total})`;

    revokeAllBlobs();

    try {
      const promises = rawUrls.map(async (url) => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Image load failed: ${url}`);
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);

        const img = new Image();
        img.src = objectUrl;
        if (img.decode) await img.decode();
        decodedImageCache.push(img);

        loadedCount += 1;
        if (viewerLoadingText) {
          viewerLoadingText.textContent = `漫画データを読み込み中... (${loadedCount} / ${total})`;
        }
        return objectUrl;
      });

      blobPageUrls = await Promise.all(promises);
      mangaPages = blobPageUrls;

      if (viewerLoadingBox) viewerLoadingBox.setAttribute('hidden', '');
      if (viewerActiveContent) viewerActiveContent.removeAttribute('hidden');
      isMangaUnlocked = true;
      renderMangaPages('none');
    } catch (err) {
      console.error('画像のBlob読み込みに失敗しました:', err);
      if (viewerLoadingText) {
        viewerLoadingText.textContent = '画像の読み込みに失敗しました。再読み込みしてください。';
      }
    }
  }

  async function fetchAuthorizedPages(bookId, inputPassword) {
    const params = new URLSearchParams({
      book_id: bookId,
      password: inputPassword
    });
    const authUrl = `pages-auth.json?${params.toString()}`;

    const res = await fetch(authUrl, {
      method: 'GET'
    });

    if (!res.ok) return null;

    const result = await res.json();
    if (result.status === 'ng' || !Array.isArray(result.pages) || result.pages.length === 0) {
      return null;
    }
    return result.pages;
  }

  function applyState(showBook, isLogin, bookId, rawPages) {
    const { viewerSection, viewerActiveContent, viewerPasswordBox, viewerNoPermissionBox, viewerNoPermissionMsg, siteHeader } = dom;
    if (!viewerSection) return;

    if (showBook === 0) {
      isMangaUnlocked = false;
      viewerSection.setAttribute('hidden', '');
      if (siteHeader) siteHeader.classList.add('is-static-visible');
    } else if (showBook === 1) {
      isMangaUnlocked = false;
      viewerSection.removeAttribute('hidden');
      viewerPasswordBox.setAttribute('hidden', '');
      viewerNoPermissionBox.setAttribute('hidden', '');
      preloadPagesAsBlobs(rawPages);
    } else if (showBook === 2) {
      isMangaUnlocked = false;
      viewerSection.removeAttribute('hidden');
      viewerActiveContent.setAttribute('hidden', '');
      viewerPasswordBox.removeAttribute('hidden');
      viewerNoPermissionBox.setAttribute('hidden', '');

      const pwForm = document.getElementById('viewerPasswordForm');
      const pwInput = document.getElementById('viewerPasswordInput');
      const pwError = document.getElementById('viewerPasswordError');
      const pwSubmitBtn = pwForm ? pwForm.querySelector('button[type="submit"]') : null;

      if (pwForm && pwInput) {
        pwForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const inputVal = pwInput.value.trim();

          // 入力値が空の場合だけフロント側でチェックしてエラー表示
          if (!inputVal) {
            if (pwError) {
              pwError.textContent = 'パスワードを入力してください。';
              pwError.removeAttribute('hidden');
            }
            pwInput.focus();
            return;
          }

          if (pwError) pwError.setAttribute('hidden', '');
          if (pwSubmitBtn) pwSubmitBtn.disabled = true;

          try {
            const authorizedPages = await fetchAuthorizedPages(bookId, inputVal);
            if (authorizedPages) {
              viewerPasswordBox.setAttribute('hidden', '');
              preloadPagesAsBlobs(authorizedPages);
            } else if (pwError) {
              pwError.textContent = 'パスワードが正しくありません。';
              pwError.removeAttribute('hidden');
            }
          } catch (err) {
            console.error('パスワード認証通信エラー:', err);
            if (pwError) {
              pwError.textContent = '通信エラーが発生しました。再度お試しください。';
              pwError.removeAttribute('hidden');
            }
          } finally {
            if (pwSubmitBtn) pwSubmitBtn.disabled = false;
          }
        });
      }    } else if (showBook === 3) {
      isMangaUnlocked = false;
      viewerSection.removeAttribute('hidden');
      viewerActiveContent.setAttribute('hidden', '');
      viewerPasswordBox.setAttribute('hidden', '');
      viewerNoPermissionBox.removeAttribute('hidden');

      if (viewerNoPermissionMsg) {
        viewerNoPermissionMsg.textContent = isLogin === 1
          ? '漫画を見るための権限がありません。'
          : 'ログインしていないため、権限の判定ができません';
      }
    }
  }

  function bindEvents() {
    const { siteHeader, viewerCanvas, viewerControls, centerTapZone, tapZoneNext, tapZonePrev, btnNextPage, btnPrevPage, btnBackFromEndCard, btnReadAgain, viewerPageSlider, btnFullscreen } = dom;

    if (centerTapZone && siteHeader) {
      centerTapZone.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleMenus();
      });
    }

    if (siteHeader) {
      siteHeader.addEventListener('pointerdown', extendTimerIfVisible, { passive: true });
    }

    if (viewerControls) {
      viewerControls.addEventListener('click', (e) => e.stopPropagation());
      viewerControls.addEventListener('pointerdown', extendTimerIfVisible, { passive: true });
    }

    if (tapZoneNext) tapZoneNext.addEventListener('click', goNextPage);
    if (tapZonePrev) tapZonePrev.addEventListener('click', goPrevPage);

    if (btnNextPage) {
      btnNextPage.addEventListener('click', () => {
        extendTimerIfVisible();
        goNextPage();
      });
    }

    if (btnPrevPage) {
      btnPrevPage.addEventListener('click', () => {
        extendTimerIfVisible();
        goPrevPage();
      });
    }

    if (btnBackFromEndCard) btnBackFromEndCard.addEventListener('click', goPrevPage);
    if (btnReadAgain) {
      btnReadAgain.addEventListener('click', () => {
        hideEndCard(false);
        currentPageIndex = 0;
        renderMangaPages('none');
      });
    }

    if (viewerPageSlider) {
      const handleSlider = (e) => {
        if (!isMangaUnlocked || mangaPages.length === 0) return;
        extendTimerIfVisible();
        if (isEndCardVisible) hideEndCard(false);

        const rawPage = Number(e.target.value);
        const targetIndex = rawPage - 1;
        if (targetIndex >= 0 && targetIndex < mangaPages.length) {
          currentPageIndex = targetIndex;
          renderMangaPages('none');
          viewerPageSlider.value = String(rawPage);
        }
      };
      viewerPageSlider.addEventListener('input', handleSlider);
      viewerPageSlider.addEventListener('change', handleSlider);
    }

    if (btnFullscreen && viewerCanvas) {
      btnFullscreen.addEventListener('click', () => {
        extendTimerIfVisible();
        if (!document.fullscreenElement) {
          viewerCanvas.requestFullscreen().catch((err) => console.warn(err));
        } else {
          document.exitFullscreen();
        }
      });

      document.addEventListener('fullscreenchange', () => {
        btnFullscreen.textContent = document.fullscreenElement ? '全画面終了' : '全画面表示';
        renderMangaPages('none');
      });
    }

    document.addEventListener('keydown', (e) => {
      if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (e.key === 'ArrowLeft') goNextPage();
      if (e.key === 'ArrowRight') goPrevPage();
    });

    let touchStartX = 0;
    if (viewerCanvas) {
      viewerCanvas.addEventListener('touchstart', (e) => {
        touchStartX = e.changedTouches[0].screenX;
      }, { passive: true });

      viewerCanvas.addEventListener('touchend', (e) => {
        const diffX = e.changedTouches[0].screenX - touchStartX;
        if (Math.abs(diffX) > 40) {
          if (diffX > 0) goNextPage();
          else goPrevPage();
        }
      }, { passive: true });
    }

    window.addEventListener('resize', () => {
      if (resizeRafId !== null) cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(() => {
        renderMangaPages('none');
        resizeRafId = null;
      });
    }, { passive: true });

    window.addEventListener('pagehide', revokeAllBlobs);
  }

  function init() {
    cacheDOM();
    bindEvents();
  }

  return { init, applyState };
})();