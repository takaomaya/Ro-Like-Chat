window.WebComic = window.WebComic || {};

window.WebComic.ViewerStage = (() => {
  const PAGE_BASE_WIDTH = 822;
  const PAGE_BASE_HEIGHT = 1200;
  const PAGE_ASPECT_RATIO = PAGE_BASE_WIDTH / PAGE_BASE_HEIGHT;

  let dom = {};
  let slideTimerId = null;
  let isAnimating = false;

  function init() {
    dom = {
      viewerCanvas: document.getElementById('viewerCanvas'),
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
      mangaEndCard: document.getElementById('mangaEndCard')
    };
  }

  function clearSlideTimer() {
    if (slideTimerId !== null) {
      clearTimeout(slideTimerId);
      slideTimerId = null;
    }
  }

  function isSpreadMode() {
    return window.innerWidth > window.innerHeight;
  }

  function normalizeSpreadIndex(idx) {
    if (idx <= 0) return 0;
    return idx % 2 === 1 ? idx : idx - 1;
  }

  function updateDimensions() {
    if (!dom.viewerCanvas) return;

    const isFullscreen = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const spread = isSpreadMode();

    const heightRatio = isFullscreen ? 1.0 : 0.8;
    let targetHeight = Math.floor(viewportH * heightRatio);
    let pageWidth = Math.floor(targetHeight * PAGE_ASPECT_RATIO);
    let totalWidth = spread ? pageWidth * 2 : pageWidth;

    if (totalWidth > viewportW) {
      pageWidth = spread ? Math.floor(viewportW / 2) : viewportW;
      targetHeight = Math.floor(pageWidth / PAGE_ASPECT_RATIO);
    }

    dom.viewerCanvas.style.height = isFullscreen ? '100vh' : `${targetHeight}px`;

    [dom.backLeftSlot, dom.backRightSlot, dom.frontLeftSlot, dom.frontRightSlot].forEach((slot) => {
      if (slot) {
        slot.style.width = `${pageWidth}px`;
        slot.style.height = `${targetHeight}px`;
      }
    });
  }

  function setSlotImage(slot, img, src, altText) {
    if (!slot || !img) return;
    slot.removeAttribute('hidden');
    if (src) {
      img.src = src;
      img.alt = altText;
      img.style.visibility = 'visible';
    } else {
      img.removeAttribute('src');
      img.alt = '';
      img.style.visibility = 'hidden';
    }
  }

  function applyPagesToStage(stageEl, leftSlot, rightSlot, leftImg, rightImg, pages, pageIdx, spread) {
    if (!stageEl) return;
    const total = pages.length;

    if (spread) {
      stageEl.classList.add('is-spread');
      stageEl.classList.remove('is-single');

      if (pageIdx === 0) {
        setSlotImage(rightSlot, rightImg, null, '');
        setSlotImage(leftSlot, leftImg, pages[0], '1ページ（表紙）');
      } else {
        const leftIdx = pageIdx + 1;
        setSlotImage(rightSlot, rightImg, pages[pageIdx], `${pageIdx + 1}ページ`);
        setSlotImage(leftSlot, leftImg, leftIdx < total ? pages[leftIdx] : null, `${leftIdx + 1}ページ`);
      }
    } else {
      stageEl.classList.add('is-single');
      stageEl.classList.remove('is-spread');
      if (leftSlot) leftSlot.setAttribute('hidden', '');
      if (leftImg) leftImg.style.visibility = 'hidden';
      setSlotImage(rightSlot, rightImg, pages[pageIdx], `${pageIdx + 1}ページ`);
    }
  }

  function finishSlide() {
    clearSlideTimer();
    if (dom.stageFront) {
      dom.stageFront.style.transition = 'none';
      dom.stageFront.style.transform = 'translateX(0)';
      dom.stageFront.classList.remove('is-sliding');
    }
    if (dom.stageBack) dom.stageBack.style.visibility = 'hidden';
    isAnimating = false;
  }

  function render(pages, pageIdx, direction = 'none') {
    const { stageFront, stageBack, backLeftSlot, backRightSlot, backLeftImg, backRightImg, frontLeftSlot, frontRightSlot, frontLeftImg, frontRightImg } = dom;
    if (!stageFront || pages.length === 0) return;

    const spread = isSpreadMode();
    updateDimensions();
    finishSlide();

    if (direction === 'next' || direction === 'prev') {
      isAnimating = true;
      stageBack.style.visibility = 'visible';
      stageBack.className = `manga-spread-stage stage-back ${spread ? 'is-spread' : 'is-single'}`;

      if (frontLeftSlot.hasAttribute('hidden')) backLeftSlot.setAttribute('hidden', '');
      else backLeftSlot.removeAttribute('hidden');
      backRightSlot.removeAttribute('hidden');

      backLeftImg.src = frontLeftImg.getAttribute('src') || '';
      backLeftImg.style.visibility = frontLeftImg.style.visibility;
      backRightImg.src = frontRightImg.getAttribute('src') || '';
      backRightImg.style.visibility = frontRightImg.style.visibility;

      applyPagesToStage(stageFront, frontLeftSlot, frontRightSlot, frontLeftImg, frontRightImg, pages, pageIdx, spread);
      stageFront.style.transition = 'none';
      stageFront.style.transform = direction === 'next' ? 'translateX(-100%)' : 'translateX(100%)';
      stageFront.classList.add('is-sliding');

      void stageFront.offsetWidth;
      stageFront.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
      stageFront.style.transform = 'translateX(0)';

      slideTimerId = setTimeout(finishSlide, 290);
    } else {
      applyPagesToStage(stageFront, frontLeftSlot, frontRightSlot, frontLeftImg, frontRightImg, pages, pageIdx, spread);
    }
  }

  function showEndCard() {
    if (!dom.mangaEndCard) return;
    finishSlide();
    isAnimating = true;

    dom.mangaEndCard.removeAttribute('hidden');
    dom.mangaEndCard.style.transition = 'none';
    dom.mangaEndCard.style.transform = 'translateX(-100%)';

    void dom.mangaEndCard.offsetWidth;
    dom.mangaEndCard.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
    dom.mangaEndCard.style.transform = 'translateX(0)';

    slideTimerId = setTimeout(() => {
      isAnimating = false;
      slideTimerId = null;
    }, 290);
  }

  function hideEndCard(animate = true) {
    if (!dom.mangaEndCard) return;
    finishSlide();
    if (animate) {
      isAnimating = true;
      dom.mangaEndCard.style.transition = 'transform 0.25s ease';
      dom.mangaEndCard.style.transform = 'translateX(-100%)';
      slideTimerId = setTimeout(() => {
        dom.mangaEndCard.setAttribute('hidden', '');
        isAnimating = false;
        slideTimerId = null;
      }, 260);
    } else {
      dom.mangaEndCard.setAttribute('hidden', '');
    }
  }

  return {
    init,
    isSpreadMode,
    normalizeSpreadIndex,
    render,
    showEndCard,
    hideEndCard,
    get animating() { return isAnimating; }
  };
})();