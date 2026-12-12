window.WebComic = window.WebComic || {};

window.WebComic.Actions = (() => {
  let isLoggedInState = false;
  let isBookmarkedState = false;
  let isBookmarkRequesting = false;
  let isFollowedState = false;
  let isFollowRequesting = false;
  let isLikedState = false;
  let isLikeRequesting = false;
  let likeCountState = 0;
  let isPrintedState = false;
  let isPrintRequesting = false;
  let printCountState = 0;

  const getBookId = () => (typeof BOOK_ID !== 'undefined' ? String(BOOK_ID) : '');

  async function runWithFullscreenExit(callback) {
    if (window.WebComic.Viewer?.exitFullscreenIfActive) {
      await window.WebComic.Viewer.exitFullscreenIfActive();
    }
    if (typeof callback === 'function') await callback();
  }

  function getTurnstileToken() {
    const tokenInput = document.querySelector('input[name="cf-turnstile-response"]');
    return tokenInput ? tokenInput.value : '';
  }

  function setToggleButtonsDisabled(selectors, disabled) {
    selectors.forEach((sel) => {
      const el = document.querySelector(sel);
      if (el) el.disabled = disabled;
    });
  }

  function setLoggedIn(flag) {
    isLoggedInState = Boolean(flag);
  }

  function openLoginRequiredModal() {
    runWithFullscreenExit(() => {
      const mount = document.getElementById('shareMenuMount');
      if (!mount) return;

      mount.innerHTML = `
        <div class="fixed inset-0 z-[2250] flex items-center justify-center bg-black/72 p-4" id="loginRequiredBackdrop">
          <div class="w-full max-w-[400px] rounded-lg bg-white p-5 text-center text-[#222222] shadow-[0_12px_32px_rgba(0,0,0,0.35)]" role="dialog" aria-modal="true" aria-labelledby="loginRequiredTitle">
            <h3 class="mb-2 text-[1.05rem] font-bold" id="loginRequiredTitle">ログインが必要です</h3>
            <p class="mb-4 text-[0.875rem] leading-[1.6] text-[#555555]">この機能を利用するにはログインが必要です。<br>（ダミー表示：今後、別サーバのログイン画面へ接続予定）</p>
            <div class="flex items-center justify-center gap-2.5">
              <button type="button" class="cursor-pointer rounded border border-[#cccccc] bg-[#f4f4f6] px-4 py-2 text-[0.85rem] font-bold text-[#333333] hover:bg-[#e5e7eb]" id="btnCloseLoginRequired">閉じる</button>
              <button type="button" class="cursor-pointer rounded border-0 bg-[#e60012] px-4 py-2 text-[0.85rem] font-bold text-white hover:opacity-90" id="btnDummyGoLogin">ログイン画面へ進む（ダミー）</button>
            </div>
          </div>
        </div>
      `;

      const closeModal = () => { mount.innerHTML = ''; };
      document.getElementById('btnCloseLoginRequired')?.addEventListener('click', closeModal);
      document.getElementById('loginRequiredBackdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'loginRequiredBackdrop') closeModal();
      });
      document.getElementById('btnDummyGoLogin')?.addEventListener('click', () => {
        alert('※ダミー表示です。今後、別サーバのログイン画面へ遷移する処理に差し替えます。');
      });
    });
  }

  // ===================================================
  // 1. ブックマーク / 2. フォロー / 3. いいね（解除不可）
  // ===================================================
  function updateBookmarkUI(bookmarked) {
    isBookmarkedState = Boolean(bookmarked);
    const mainBtn = document.querySelector('.bookmark-btn');
    if (mainBtn) {
      mainBtn.classList.toggle('is-active', isBookmarkedState);
      mainBtn.innerHTML = isBookmarkedState ? '<span>★</span> ブックマーク済み' : '<span>☆</span> ブックマーク';
    }
    const endBtn = document.querySelector('.btn-bookmark-end');
    if (endBtn) {
      endBtn.classList.toggle('is-active', isBookmarkedState);
      endBtn.textContent = isBookmarkedState ? '★ ブックマーク済み' : '☆ 作品をブックマーク';
    }
  }

  function updateFollowUI(followed) {
    isFollowedState = Boolean(followed);
    const mainBtn = document.querySelector('.follow-btn');
    if (mainBtn) {
      mainBtn.classList.toggle('is-active', isFollowedState);
      mainBtn.textContent = isFollowedState ? '✓ フォロー中' : '＋ フォローする';
    }
    const endBtn = document.querySelector('.btn-follow-end');
    if (endBtn) {
      endBtn.classList.toggle('is-active', isFollowedState);
      endBtn.textContent = isFollowedState ? '✓ フォロー中' : '＋ 作者をフォロー';
    }
  }

  // いいねは一度押したら解除できない仕様
  function updateLikeUI(liked, count) {
    if (isLikedState) {
      liked = true;
    }
    isLikedState = Boolean(liked);
    if (typeof count === 'number' && !Number.isNaN(count)) {
      likeCountState = Math.max(0, count);
    }

    const mainBtn = document.querySelector('.like-btn');
    if (mainBtn) {
      mainBtn.classList.toggle('is-active', isLikedState);
      mainBtn.classList.toggle('cursor-default', isLikedState);
      mainBtn.classList.toggle('cursor-pointer', !isLikedState);
      mainBtn.setAttribute('aria-pressed', isLikedState ? 'true' : 'false');
      mainBtn.innerHTML = `${isLikedState ? '♥' : '♡'} ${isLikedState ? 'いいね済み' : 'いいね'} <span class="like-count">${likeCountState}</span>`;
    }

    const endBtn = document.querySelector('.btn-like-end');
    if (endBtn) {
      endBtn.classList.toggle('is-active', isLikedState);
      endBtn.classList.toggle('cursor-default', isLikedState);
      endBtn.classList.toggle('cursor-pointer', !isLikedState);
      endBtn.setAttribute('aria-pressed', isLikedState ? 'true' : 'false');
      endBtn.innerHTML = `${isLikedState ? '♥ いいね済み' : '♡ いいねする'} <span class="like-count">${likeCountState}</span>`;
    }
  }

  function setLikeState(likedFlag, count) {
    const parsedCount = count !== undefined && count !== null ? Number(count) : likeCountState;
    updateLikeUI(Number(likedFlag) === 1, parsedCount);
  }

  function toggleBookmark() {
    if (!isLoggedInState) {
      openLoginRequiredModal();
      return;
    }

    runWithFullscreenExit(async () => {
      if (isBookmarkRequesting) return;
      isBookmarkRequesting = true;
      const sels = ['.bookmark-btn', '.btn-bookmark-end'];
      setToggleButtonsDisabled(sels, true);

      try {
        const params = new URLSearchParams({ book_id: getBookId(), current: isBookmarkedState ? '1' : '0' });
        const res = await fetch(`bookmark-toggle.json?${params.toString()}`, { method: 'GET', credentials: 'include' });
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
        const result = await res.json();
        if (result.status !== 'ng' && result.isBookmarked !== undefined) {
          updateBookmarkUI(Number(result.isBookmarked) === 1);
        }
      } catch (err) {
        console.error('ブックマーク通信エラー:', err);
        alert('ブックマークの更新に失敗しました。時間をおいて再度お試しください。');
      } finally {
        isBookmarkRequesting = false;
        setToggleButtonsDisabled(sels, false);
      }
    });
  }

  function toggleFollow() {
    if (!isLoggedInState) {
      openLoginRequiredModal();
      return;
    }

    runWithFullscreenExit(async () => {
      if (isFollowRequesting) return;
      isFollowRequesting = true;
      const sels = ['.follow-btn', '.btn-follow-end'];
      setToggleButtonsDisabled(sels, true);

      try {
        const params = new URLSearchParams({ book_id: getBookId(), current: isFollowedState ? '1' : '0' });
        const res = await fetch(`follow-toggle.json?${params.toString()}`, { method: 'GET', credentials: 'include' });
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
        const result = await res.json();
        if (result.status !== 'ng' && result.isFollowed !== undefined) {
          updateFollowUI(Number(result.isFollowed) === 1);
        }
      } catch (err) {
        console.error('フォロー通信エラー:', err);
        alert('フォローの更新に失敗しました。時間をおいて再度お試しください。');
      } finally {
        isFollowRequesting = false;
        setToggleButtonsDisabled(sels, false);
      }
    });
  }

  function sendLike() {
    if (!isLoggedInState) {
      openLoginRequiredModal();
      return;
    }

    // 一度押したら解除できない仕様
    if (isLikedState || isLikeRequesting) return;

    runWithFullscreenExit(async () => {
      if (isLikedState || isLikeRequesting) return;
      isLikeRequesting = true;
      const sels = ['.like-btn', '.btn-like-end'];
      setToggleButtonsDisabled(sels, true);

      try {
        const params = new URLSearchParams({ book_id: getBookId() });
        const res = await fetch(`like-post.json?${params.toString()}`, { method: 'GET', credentials: 'include' });
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
        const result = await res.json();
        if (result.status !== 'ng') {
          const nextCount = result.likeCount !== undefined ? Number(result.likeCount) : likeCountState + 1;
          updateLikeUI(true, nextCount);
        }
      } catch (err) {
        console.error('いいね通信エラー:', err);
        alert('いいねの送信に失敗しました。時間をおいて再度お試しください。');
      } finally {
        isLikeRequesting = false;
        setToggleButtonsDisabled(sels, false);
      }
    });
  }

  // ===================================================
  // 4. コメント投稿・通報
  // ===================================================
  async function postComment(commentText) {
    if (!isLoggedInState) {
      openLoginRequiredModal();
      return false;
    }
    const params = new URLSearchParams({ book_id: getBookId(), comment: commentText, cf_token: getTurnstileToken() });
    const res = await fetch(`comment-post.json?${params.toString()}`, { method: 'GET', credentials: 'include' });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const result = await res.json();
    if (result.status === 'ng' || !result.comment) {
      alert(result.message || 'コメントの投稿に失敗しました。');
      return false;
    }
    window.WebComic.PageUI?.renderComments(result.comment);
    return true;
  }

  async function reportComment(commentId) {
    if (!isLoggedInState) {
      openLoginRequiredModal();
      return;
    }
    if (!commentId || !window.confirm('このコメントを不適切な内容として通報しますか？')) return;
    try {
      const params = new URLSearchParams({ book_id: getBookId(), comment_id: String(commentId), cf_token: getTurnstileToken() });
      const res = await fetch(`comment-report.json?${params.toString()}`, { method: 'GET', credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const result = await res.json();
      if (result.status === 'ng' || !result.comment) {
        alert(result.message || '通報の送信に失敗しました。');
        return;
      }
      alert('通報を受け付けました。ご協力ありがとうございます。');
      window.WebComic.PageUI?.renderComments(result.comment);
    } catch (err) {
      console.error('コメント通報エラー:', err);
      alert('通信エラーが発生しました。時間をおいて再度お試しください。');
    }
  }

  // ===================================================
  // 5. SNSシェア・埋め込みタグ
  // ===================================================
  function shareToSns(platform) {
    const pageUrl = window.location.href;
    const title = document.querySelector('.work-title')?.textContent?.trim() || document.title;
    const shareText = `${title} を読みました！`;

    if (platform === 'x') {
      window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(pageUrl)}`, '_blank', 'noopener,noreferrer');
    } else if (platform === 'line') {
      window.open(`https://line.me/R/msg/text/?${encodeURIComponent(`${shareText}\n${pageUrl}`)}`, '_blank', 'noopener,noreferrer');
    } else if (platform === 'facebook') {
      window.open(`https://facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`, '_blank', 'noopener,noreferrer');
    } else if (platform === 'instagram') {
      navigator.clipboard?.writeText(pageUrl).then(() => {
        alert('作品URLをコピーしました！Instagramストーリーズのリンクスタンプに貼り付けてシェアできます。');
      });
    } else if (platform === 'copy') {
      navigator.clipboard?.writeText(pageUrl).then(() => {
        alert('作品のURLをクリップボードにコピーしました！');
      });
    } else if (platform === 'embed') {
      openEmbedModal();
    }
  }

  function openEmbedModal() {
    const mount = document.getElementById('shareMenuMount');
    if (!mount) return;
    const embedUrl = `${window.location.origin}${window.location.pathname}?book_id=${encodeURIComponent(getBookId())}&embed=1`;
    const iframeTag = `<iframe src="${embedUrl}" width="100%" height="600" frameborder="0" allowfullscreen></iframe>`;

    mount.innerHTML = `
      <div class="fixed inset-0 z-[2200] flex items-center justify-center bg-black/72 p-4" id="embedModalBackdrop">
        <div class="w-full max-w-[480px] rounded-lg bg-white p-5 shadow-[0_12px_32px_rgba(0,0,0,0.35)]" role="dialog" aria-modal="true">
          <div class="mb-3 flex items-center justify-between">
            <h3 class="text-[1rem] font-bold">ブログ・サイトに埋め込む</h3>
            <button type="button" class="cursor-pointer border-0 bg-transparent text-[1.2rem] leading-none text-[#888888]" id="btnCloseEmbedModal">×</button>
          </div>
          <p class="mb-2 text-[0.8rem] text-[#666666]">以下のHTMLタグをコピーして貼り付けてください。</p>
          <textarea class="mb-3 h-[84px] w-full resize-none rounded border border-[#cccccc] bg-[#f8f9fa] p-2.5 font-mono text-[0.8rem]" id="embedCodeTextarea" readonly>${iframeTag}</textarea>
          <button type="button" class="w-full cursor-pointer rounded border-0 bg-[#e60012] p-2.5 text-[0.85rem] font-bold text-white" id="btnCopyEmbedCode">タグをコピーする</button>
        </div>
      </div>
    `;

    const closeEmbed = () => { mount.innerHTML = ''; };
    document.getElementById('btnCloseEmbedModal')?.addEventListener('click', closeEmbed);
    document.getElementById('embedModalBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'embedModalBackdrop') closeEmbed();
    });
    document.getElementById('btnCopyEmbedCode')?.addEventListener('click', () => {
      document.getElementById('embedCodeTextarea')?.select();
      navigator.clipboard?.writeText(iframeTag).then(() => {
        const btn = document.getElementById('btnCopyEmbedCode');
        if (btn) btn.textContent = '✓ コピーしました！';
      });
    });
  }

  function openShareMenu(triggerBtn) {
    runWithFullscreenExit(() => {
      const mount = document.getElementById('shareMenuMount');
      if (!mount) return;

      const items = [
        { id: 'x', label: '𝕏  X（旧Twitter）でポスト' },
        { id: 'line', label: '💬  LINEで送る' },
        { id: 'facebook', label: '📘  Facebookでシェア' },
        { id: 'instagram', label: '📸  Instagramストーリーズ用コピー' },
        { id: 'copy', label: '🔗  作品URLをコピー' },
        { id: 'embed', label: 'code  ブログ・サイトに埋め込む' }
      ];

      mount.innerHTML = `
        <div class="fixed inset-0 z-[2100] bg-transparent max-lg:flex max-lg:items-end max-lg:bg-black/55" id="shareMenuBackdrop">
          <div class="share-menu-panel fixed z-[2101] w-[260px] rounded-lg border border-[#e0e0e0] bg-white py-2 text-[#222222] shadow-[0_8px_24px_rgba(0,0,0,0.18)] max-lg:static max-lg:w-full max-lg:max-w-full max-lg:rounded-t-2xl max-lg:rounded-b-none max-lg:border-0 max-lg:pt-3 max-lg:pb-6 max-lg:shadow-[0_-6px_24px_rgba(0,0,0,0.25)]" id="shareMenuPanel" role="menu">
            <div class="flex items-center justify-between border-b border-[#eeeeee] px-[14px] pt-1.5 pb-2 text-[0.78rem] font-bold text-[#666666] max-lg:px-5 max-lg:pt-2 max-lg:pb-3 max-lg:text-[0.9rem]">
              <span>この作品をシェアする</span>
              <button type="button" class="cursor-pointer border-0 bg-transparent text-[1.2rem] leading-none text-[#888888]" id="btnCloseShareMenu">×</button>
            </div>
            <ul class="list-none py-1">
              ${items.map((item) => `
                <li>
                  <button type="button" class="flex w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent px-4 py-2.5 text-left text-[0.85rem] font-bold text-[#222222] transition-colors duration-150 hover:bg-[#f4f4f6] max-lg:px-5 max-lg:py-[14px] max-lg:text-[0.95rem]" data-share-type="${item.id}">
                    ${item.label}
                  </button>
                </li>
              `).join('')}
            </ul>
          </div>
        </div>
      `;

      const panel = document.getElementById('shareMenuPanel');
      if (panel && triggerBtn && window.innerWidth >= 1025) {
        const rect = triggerBtn.getBoundingClientRect();
        const panelHeight = 290;
        const spaceBelow = window.innerHeight - rect.bottom;
        const topPos = spaceBelow >= panelHeight ? rect.bottom + 6 : Math.max(12, rect.top - panelHeight - 6);
        const leftPos = Math.min(window.innerWidth - 276, Math.max(12, rect.right - 260));
        panel.style.top = `${topPos}px`;
        panel.style.left = `${leftPos}px`;
      }

      const closeMenu = () => { mount.innerHTML = ''; };
      document.getElementById('btnCloseShareMenu')?.addEventListener('click', closeMenu);
      document.getElementById('shareMenuBackdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'shareMenuBackdrop') closeMenu();
      });

      mount.querySelectorAll('[data-share-type]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const type = btn.getAttribute('data-share-type');
          closeMenu();
          shareToSns(type);
        });
      });
    });
  }

  // 印刷したよボタン（一度押したら解除できない仕様 + 印刷人数表示）
  async function confirmPrintedDone() {
    if (isPrintedState || isPrintRequesting) return;
    isPrintRequesting = true;

    const btn = document.getElementById('btnPrintedDone');
    if (btn) btn.disabled = true;

    try {
      const params = new URLSearchParams({ book_id: getBookId() });
      const res = await fetch(`print-done.json?${params.toString()}`, { method: 'GET', credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const result = await res.json();
      if (result.status !== 'ng') {
        const nextCount = result.printCount !== undefined && result.printCount !== null
          ? Number(result.printCount)
          : printCountState + 1;
        setPrintedState(1, nextCount);
      }
    } catch (err) {
      console.error('印刷完了記録エラー:', err);
      alert('印刷完了の記録に失敗しました。時間をおいて再度お試しください。');
    } finally {
      isPrintRequesting = false;
      if (btn && !isPrintedState) btn.disabled = false;
    }
  }

  function updatePrintedUI() {
    const btn = document.getElementById('btnPrintedDone');
    const note = document.getElementById('printedDoneNote');
    const actionCountEl = document.getElementById('actionPrintCountText');

    if (actionCountEl) {
      actionCountEl.textContent = `（${printCountState}人）`;
    }

    if (!btn) return;

    if (isPrintedState) {
      btn.disabled = true;
      btn.classList.add('cursor-default', 'bg-[#047857]', 'border-[#047857]', 'text-white');
      btn.classList.remove('cursor-pointer', 'bg-white', 'border-[#047857]', 'text-[#047857]', 'hover:bg-[#ecfdf5]');
      btn.textContent = '✓ 印刷したよ（記録済み・解除不可）';
      if (note) note.textContent = '※一度押した「印刷したよ」は解除できません。';
    } else {
      btn.disabled = false;
      btn.classList.remove('cursor-default', 'bg-[#047857]', 'text-white');
      btn.classList.add('cursor-pointer', 'bg-white', 'border-[#047857]', 'text-[#047857]', 'hover:bg-[#ecfdf5]');
      btn.textContent = '✓ 印刷したよ';
      if (note) note.textContent = '※一度押すと解除できません。';
    }
  }

  function setPrintedState(flag, count) {
    if (isPrintedState) {
      flag = 1;
    }
    if (count !== undefined && count !== null && !Number.isNaN(Number(count))) {
      printCountState = Math.max(0, Number(count));
    }
    isPrintedState = Number(flag) === 1;
    updatePrintedUI();
  }

  function init() {
    document.getElementById('btnShareFromAction')?.addEventListener('click', (e) => openShareMenu(e.currentTarget));
    document.getElementById('btnShareFromEnd')?.addEventListener('click', (e) => openShareMenu(e.currentTarget));
    document.querySelector('.btn-bookmark-end')?.addEventListener('click', toggleBookmark);
    document.querySelector('.btn-follow-end')?.addEventListener('click', toggleFollow);
  }

  return {
    init,
    setLoggedIn,
    openLoginRequiredModal,
    setBookmarkState: (flag) => updateBookmarkUI(Number(flag) === 1),
    toggleBookmark,
    setFollowState: (flag) => updateFollowUI(Number(flag) === 1),
    toggleFollow,
    setLikeState,
    sendLike,
    setPrintedState,
    confirmPrintedDone,
    updatePrintedUI,
    postComment,
    reportComment,
    openShareMenu,
    openEmbedModal
  };
})();
