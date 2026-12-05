document.addEventListener('DOMContentLoaded', () => {
  // 1. DOM要素の取得
  const siteHeader = document.getElementById('siteHeader');
  const viewerCanvas = document.getElementById('viewerCanvas');
  const viewerControls = document.getElementById('viewerControls');
  const centerTapZone = document.getElementById('centerTapZone');
  const tapZoneNext = document.getElementById('tapZoneNext');
  const tapZonePrev = document.getElementById('tapZonePrev');

  const stageBack = document.getElementById('stageBack');
  const backLeftSlot = document.getElementById('backLeftSlot');
  const backRightSlot = document.getElementById('backRightSlot');
  const backLeftImg = document.getElementById('backLeftImg');
  const backRightImg = document.getElementById('backRightImg');

  const stageFront = document.getElementById('stageFront');
  const frontLeftSlot = document.getElementById('frontLeftSlot');
  const frontRightSlot = document.getElementById('frontRightSlot');
  const frontLeftImg = document.getElementById('frontLeftImg');
  const frontRightImg = document.getElementById('frontRightImg');

  const mangaEndCard = document.getElementById('mangaEndCard');
  const btnBackFromEndCard = document.getElementById('btnBackFromEndCard');
  const btnReadAgain = document.getElementById('btnReadAgain');

  const viewerPageIndicator = document.getElementById('viewerPageIndicator');
  const viewerPageSlider = document.getElementById('viewerPageSlider');
  const btnNextPage = document.getElementById('btnNextPage');
  const btnPrevPage = document.getElementById('btnPrevPage');
  const btnFullscreen = document.getElementById('btnFullscreen');

  const worksTrack = document.getElementById('worksTrack');
  const worksPrevBtn = document.getElementById('worksPrevBtn');
  const worksNextBtn = document.getElementById('worksNextBtn');
  const commentHeading = document.getElementById('commentHeading');
  const commentList = document.getElementById('commentList');

  // 状態管理変数
  const PAGE_BASE_WIDTH = 822;
  const PAGE_BASE_HEIGHT = 1200;
  const PAGE_ASPECT_RATIO = PAGE_BASE_WIDTH / PAGE_BASE_HEIGHT;

  let isMangaUnlocked = true;
  let isAnimating = false;
  let isEndCardVisible = false;
  let mangaPages = [];
  let blobPageUrls = [];
  let decodedImageCache = [];
  let currentPageIndex = 0;
  let currentCommentCount = 0;

  function isSpreadMode() {
    return window.innerWidth > window.innerHeight;
  }

  function normalizeSpreadIndex(idx) {
    if (idx <= 0) return 0;
    return idx % 2 === 1 ? idx : idx - 1;
  }

  // 現在の画面サイズと状態（通常80% / 全画面100%）からビューアと各ページ枠のpxサイズを算出
  function updateViewerDimensions() {
    if (!viewerCanvas) return;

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

    viewerCanvas.style.height = isFullscreen ? '100vh' : `${targetHeight}px`;

    const slots = [backLeftSlot, backRightSlot, frontLeftSlot, frontRightSlot];
    slots.forEach((slot) => {
      if (slot) {
        slot.style.width = `${pageWidth}px`;
        slot.style.height = `${targetHeight}px`;
      }
    });
  }

  // 指定ステージへ画像セット（右開き：最初は右空白・左1ページ目）
  function applyPagesToStage(stageEl, leftSlot, rightSlot, leftImg, rightImg, pageIdx, spread) {
    const total = mangaPages.length;
    if (spread) {
      stageEl.classList.add('is-spread');
      stageEl.classList.remove('is-single');

      if (pageIdx === 0) {
        rightSlot.removeAttribute('hidden');
        rightImg.removeAttribute('src');
        rightImg.alt = '';
        rightImg.style.visibility = 'hidden';

        leftSlot.removeAttribute('hidden');
        leftImg.src = mangaPages[0];
        leftImg.alt = '1ページ（表紙）';
        leftImg.style.visibility = 'visible';
      } else {
        const rightIdx = pageIdx;
        const leftIdx = pageIdx + 1;

        rightSlot.removeAttribute('hidden');
        rightImg.src = mangaPages[rightIdx];
        rightImg.alt = `${rightIdx + 1}ページ`;
        rightImg.style.visibility = 'visible';

        if (leftIdx < total) {
          leftSlot.removeAttribute('hidden');
          leftImg.src = mangaPages[leftIdx];
          leftImg.alt = `${leftIdx + 1}ページ`;
          leftImg.style.visibility = 'visible';
        } else {
          leftSlot.removeAttribute('hidden');
          leftImg.removeAttribute('src');
          leftImg.alt = '';
          leftImg.style.visibility = 'hidden';
        }
      }
    } else {
      stageEl.classList.add('is-single');
      stageEl.classList.remove('is-spread');

      leftSlot.setAttribute('hidden', '');
      leftImg.style.visibility = 'hidden';

      rightSlot.removeAttribute('hidden');
      rightImg.src = mangaPages[pageIdx];
      rightImg.alt = `${pageIdx + 1}ページ`;
      rightImg.style.visibility = 'visible';
    }
  }

  // 2. ページ表示更新
  function renderMangaPages(direction = 'none') {
    if (!stageFront || !stageBack) return;
    const total = mangaPages.length;
    if (total === 0) return;

    const spread = isSpreadMode();
    if (spread) {
      currentPageIndex = normalizeSpreadIndex(currentPageIndex);
    }

    updateViewerDimensions();

    if (direction === 'next' || direction === 'prev') {
      isAnimating = true;
      stageBack.style.visibility = 'visible';

      if (frontLeftImg.getAttribute('src')) backLeftImg.src = frontLeftImg.src;
      else backLeftImg.removeAttribute('src');
      backLeftImg.style.visibility = frontLeftImg.style.visibility;

      if (frontRightImg.getAttribute('src')) backRightImg.src = frontRightImg.src;
      else backRightImg.removeAttribute('src');
      backRightImg.style.visibility = frontRightImg.style.visibility;

      if (frontLeftSlot.hasAttribute('hidden')) backLeftSlot.setAttribute('hidden', '');
      else backLeftSlot.removeAttribute('hidden');
      backRightSlot.removeAttribute('hidden');
      stageBack.className = `manga-spread-stage stage-back ${spread ? 'is-spread' : 'is-single'}`;

      applyPagesToStage(stageFront, frontLeftSlot, frontRightSlot, frontLeftImg, frontRightImg, currentPageIndex, spread);
      stageFront.style.transition = 'none';
      stageFront.style.transform = direction === 'next' ? 'translateX(-100%)' : 'translateX(100%)';
      stageFront.classList.add('is-sliding');

      void stageFront.offsetWidth;
      stageFront.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
      stageFront.style.transform = 'translateX(0)';

      setTimeout(() => {
        stageFront.classList.remove('is-sliding');
        stageBack.style.visibility = 'hidden';
        isAnimating = false;
      }, 290);
    } else {
      stageFront.style.transition = 'none';
      stageFront.style.transform = 'translateX(0)';
      applyPagesToStage(stageFront, frontLeftSlot, frontRightSlot, frontLeftImg, frontRightImg, currentPageIndex, spread);
      stageBack.style.visibility = 'hidden';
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
          viewerPageIndicator.textContent = leftIdx < total
            ? `${rightIdx + 1}-${leftIdx + 1} / ${total}`
            : `${rightIdx + 1} / ${total}`;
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

  // 3. 読了エンドカードの表示・非表示制御
  function showEndCard() {
    if (!mangaEndCard || isEndCardVisible || isAnimating) return;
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

    setTimeout(() => {
      isAnimating = false;
    }, 290);
  }

  function hideEndCard(animate = true) {
    if (!mangaEndCard || !isEndCardVisible) return;
    isEndCardVisible = false;

    if (animate) {
      isAnimating = true;
      mangaEndCard.style.transition = 'transform 0.25s ease';
      mangaEndCard.style.transform = 'translateX(-100%)';
      setTimeout(() => {
        mangaEndCard.setAttribute('hidden', '');
        isAnimating = false;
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

  // 4. クリック・スライダー・スワイプ・キーボード・全画面イベント
  if (centerTapZone && siteHeader) {
    centerTapZone.addEventListener('click', (e) => {
      e.stopPropagation();
      siteHeader.classList.toggle('is-visible');
      if (isMangaUnlocked && viewerControls) {
        viewerControls.classList.toggle('is-visible');
      }
    });
  }

  if (tapZoneNext) tapZoneNext.addEventListener('click', goNextPage);
  if (tapZonePrev) tapZonePrev.addEventListener('click', goPrevPage);
  if (btnNextPage) btnNextPage.addEventListener('click', goNextPage);
  if (btnPrevPage) btnPrevPage.addEventListener('click', goPrevPage);

  if (btnBackFromEndCard) {
    btnBackFromEndCard.addEventListener('click', () => goPrevPage());
  }

  if (btnReadAgain) {
    btnReadAgain.addEventListener('click', () => {
      hideEndCard(false);
      currentPageIndex = 0;
      renderMangaPages('none');
    });
  }

  if (viewerControls) {
    viewerControls.addEventListener('click', (e) => e.stopPropagation());
  }

  if (viewerPageSlider) {
    const handleSliderChange = (e) => {
      if (!isMangaUnlocked || mangaPages.length === 0) return;
      if (isEndCardVisible) hideEndCard(false);

      const rawPage = Number(e.target.value);
      const targetIndex = rawPage - 1;
      if (targetIndex >= 0 && targetIndex < mangaPages.length) {
        currentPageIndex = targetIndex;
        isAnimating = false;
        renderMangaPages('none');
        viewerPageSlider.value = String(rawPage);
      }
    };
    viewerPageSlider.addEventListener('input', handleSliderChange);
    viewerPageSlider.addEventListener('change', handleSliderChange);
  }

  if (btnFullscreen && viewerCanvas) {
    btnFullscreen.addEventListener('click', () => {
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

  window.addEventListener('resize', () => renderMangaPages('none'));

  // 5. 共通ヘルパー・ログインUI・コメントフォーム制御
  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function createCommentItemHTML(item) {
    return `
      <li class="comment-item">
        <div class="comment-meta">
          <span>${escapeHTML(item.writer)}</span>
          <div class="comment-meta-right">
            <span>${escapeHTML(item.date)}</span>
            <a href="#" class="comment-report-link">通報</a>
          </div>
        </div>
        <p class="comment-body">${escapeHTML(item.comment)}</p>
      </li>
    `;
  }

  function updateCarouselButtons() {
    if (!worksTrack || !worksPrevBtn || !worksNextBtn) return;
    const maxScrollLeft = worksTrack.scrollWidth - worksTrack.clientWidth;
    worksPrevBtn.disabled = worksTrack.scrollLeft <= 2;
    worksNextBtn.disabled = worksTrack.scrollLeft >= maxScrollLeft - 2;
  }

  function applyLoggedInUI() {
    const headerAuthLink = document.getElementById('headerAuthLink');
    if (headerAuthLink) headerAuthLink.textContent = 'マイページ';

    const workSeriesContainer = document.getElementById('workSeriesContainer');
    if (workSeriesContainer) {
      workSeriesContainer.innerHTML = '<a href="#" class="work-series-name">〇〇シリーズ ／ 短期集中企画</a>';
    }

    const workTopMetaRow = document.getElementById('workTopMetaRow');
    if (workTopMetaRow) {
      workTopMetaRow.insertAdjacentHTML(
        'beforeend',
        '<button class="bookmark-btn" type="button"><span>☆</span> ブックマークする</button>'
      );
    }

    const workActions = document.getElementById('workActions');
    if (workActions) {
      workActions.classList.add('has-fanletter');
      workActions.insertAdjacentHTML(
        'afterbegin',
        '<button class="fanletter-btn" type="button">✉ ファンレターを送る</button>'
      );
    }

    const authorInfoCard = document.getElementById('authorInfoCard');
    if (authorInfoCard) {
      authorInfoCard.insertAdjacentHTML(
        'beforeend',
        '<button class="follow-btn" type="button">＋ フォローする</button>'
      );
    }

    const endCardAuthActions = document.getElementById('endCardAuthActions');
    if (endCardAuthActions) {
      endCardAuthActions.removeAttribute('hidden');
    }

    const commentHeader = document.getElementById('commentHeader');
    if (commentHeader) {
      commentHeader.insertAdjacentHTML(
        'beforeend',
        '<button class="post-comment-btn" id="toggleCommentFormBtn" type="button">＋ コメントを投稿</button>'
      );

      commentHeader.insertAdjacentHTML(
        'afterend',
        `
        <div class="comment-form-area" id="commentFormArea" hidden>
          <form id="commentPostForm" class="comment-form">
            <textarea id="commentTextarea" class="comment-textarea" rows="3" maxlength="500" placeholder="コメントを書いて作品を応援しよう！(1投稿500字、1日1回応援できます。)" required></textarea>
            <div class="comment-form-footer">
              <p class="comment-notice">※通報が一定数を超えたコメントは非表示になります</p>
              <button type="submit" class="comment-submit-btn">投稿する</button>
            </div>
          </form>
        </div>
        `
      );
      setupCommentFormEvents();
    }
  }

  function setupCommentFormEvents() {
    const toggleBtn = document.getElementById('toggleCommentFormBtn');
    const formArea = document.getElementById('commentFormArea');
    const postForm = document.getElementById('commentPostForm');
    const textarea = document.getElementById('commentTextarea');

    if (toggleBtn && formArea && textarea) {
      toggleBtn.addEventListener('click', () => {
        const isHidden = formArea.hasAttribute('hidden');
        if (isHidden) {
          formArea.removeAttribute('hidden');
          toggleBtn.textContent = '× 閉じる';
          textarea.focus();
        } else {
          formArea.setAttribute('hidden', '');
          toggleBtn.textContent = '＋ コメントを投稿';
        }
      });
    }

    if (postForm && textarea && commentList && commentHeading) {
      postForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = textarea.value.trim();
        if (!text) return;

        const now = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const dateStr = `${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

        const emptyMsg = commentList.querySelector('.empty-comment-msg');
        if (emptyMsg) emptyMsg.remove();

        commentList.insertAdjacentHTML('afterbegin', createCommentItemHTML({ writer: 'ゲスト読者', date: dateStr, comment: text }));
        currentCommentCount += 1;
        commentHeading.textContent = `応援コメント（${currentCommentCount}件）`;
        textarea.value = '';
        formArea.setAttribute('hidden', '');
        toggleBtn.textContent = '＋ コメントを投稿';
      });
    }
  }

  // 6. Blob一括プリロード＆デコード
  async function preloadPagesAsBlobs(rawUrls) {
    const loadingBox = document.getElementById('viewerLoadingBox');
    const loadingText = document.getElementById('viewerLoadingText');
    const viewerActiveContent = document.getElementById('viewerActiveContent');

    const total = rawUrls.length;
    let loadedCount = 0;

    if (viewerActiveContent) viewerActiveContent.setAttribute('hidden', '');
    if (loadingBox) loadingBox.removeAttribute('hidden');
    if (loadingText) loadingText.textContent = `漫画データを読み込み中... (0 / ${total})`;

    blobPageUrls.forEach((u) => URL.revokeObjectURL(u));
    blobPageUrls = [];
    decodedImageCache = [];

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
        if (loadingText) loadingText.textContent = `漫画データを読み込み中... (${loadedCount} / ${total})`;
        return objectUrl;
      });

      blobPageUrls = await Promise.all(promises);
      mangaPages = blobPageUrls;

      if (loadingBox) loadingBox.setAttribute('hidden', '');
      if (viewerActiveContent) viewerActiveContent.removeAttribute('hidden');
      isMangaUnlocked = true;
      renderMangaPages('none');
    } catch (err) {
      console.error('画像のBlob読み込みに失敗しました:', err);
      if (loadingText) loadingText.textContent = '画像の読み込みに失敗しました。再読み込みしてください。';
    }
  }

  // 7. ビューア状態（showBook: 0 / 1 / 2 / 3）制御＆JSON読み込み
  function applyViewerState(showBook, isLogin, correctPassword, rawPages) {
    const viewerSection = document.getElementById('viewerSection');
    const viewerActiveContent = document.getElementById('viewerActiveContent');
    const viewerPasswordBox = document.getElementById('viewerPasswordBox');
    const viewerNoPermissionBox = document.getElementById('viewerNoPermissionBox');
    const viewerNoPermissionMsg = document.getElementById('viewerNoPermissionMsg');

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

      if (pwForm && pwInput) {
        pwForm.addEventListener('submit', (e) => {
          e.preventDefault();
          if (pwInput.value === String(correctPassword)) {
            viewerPasswordBox.setAttribute('hidden', '');
            if (pwError) pwError.setAttribute('hidden', '');
            preloadPagesAsBlobs(rawPages);
          } else if (pwError) {
            pwError.removeAttribute('hidden');
          }
        });
      }
    } else if (showBook === 3) {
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

  async function loadPageData() {
    try {
      const response = await fetch('author-works.json');
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();

      const isLogin = Number(data.isLogin ?? 0);
      const showBook = Number(data.showBook ?? 1);
      const password = data.password ?? '';
      const rawPages = Array.isArray(data.pages) ? data.pages : [];

      if (isLogin === 1) applyLoggedInUI();
      applyViewerState(showBook, isLogin, password, rawPages);

      if (data.comment && commentHeading && commentList) {
        currentCommentCount = data.comment.count ?? 0;
        const items = Array.isArray(data.comment.items) ? data.comment.items : [];
        commentHeading.textContent = `応援コメント（${currentCommentCount}件）`;

        commentList.innerHTML = items.length === 0
          ? '<li class="comment-item empty-comment-msg"><p class="comment-body">この作品へのコメントはまだありません。</p></li>'
          : items.map(createCommentItemHTML).join('');
      }

      if (Array.isArray(data.works) && worksTrack && worksPrevBtn && worksNextBtn) {
        worksTrack.innerHTML = data.works.map((work, i) => `
          <a href="${escapeHTML(work.url)}" class="work-item-card">
            <div class="work-item-thumb">
              <img src="${escapeHTML(work.imageUrl)}" alt="${escapeHTML(work.title)}" loading="lazy" onerror="this.parentElement.innerHTML='表紙 ${i + 1}<br>(172×246)'">
            </div>
            <h3 class="work-item-title">${escapeHTML(work.title)}</h3>
            <p class="work-item-comment">${escapeHTML(work.comment)}</p>
          </a>
        `).join('');
        updateCarouselButtons();
      }
    } catch (error) {
      console.error('JSONデータの読み込みに失敗しました:', error);
    }
  }

  if (worksTrack && worksPrevBtn && worksNextBtn) {
    worksPrevBtn.addEventListener('click', () => {
      const scrollAmount = Math.max(worksTrack.clientWidth * 0.8, 190);
      worksTrack.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    });
    worksNextBtn.addEventListener('click', () => {
      const scrollAmount = Math.max(worksTrack.clientWidth * 0.8, 190);
      worksTrack.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    });
    worksTrack.addEventListener('scroll', updateCarouselButtons);
    window.addEventListener('resize', updateCarouselButtons);
  }

  loadPageData();
});