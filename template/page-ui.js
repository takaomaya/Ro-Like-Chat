window.WebComic = window.WebComic || {};

window.WebComic.PageUI = (() => {
  const MAX_VISIBLE_COMMENTS = 10;
  const WORK_STATUS_MAP = {
    0: 'ネーム作成中',
    1: '下絵作業中',
    2: '仕上げ作業中',
    3: '校了状態'
  };

  let isLoggedInUser = false;
  let isAuthControlsBuilt = false;
  let lastCommentData = null;

  const getBookId = () => (typeof BOOK_ID !== 'undefined' ? String(BOOK_ID) : '');

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getStalePeriodLabel(dateStr) {
    const parsed = new Date(String(dateStr).replace(/\//g, '-'));
    if (Number.isNaN(parsed.getTime())) return null;

    const diffDays = Math.floor((Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays >= 180) return '半年';
    if (diffDays >= 90) return '3か月';
    if (diffDays >= 30) return '1か月';
    if (diffDays >= 21) return '3週間';
    if (diffDays >= 14) return '2週間';
    if (diffDays >= 7) return '1週間';
    return null;
  }

  function renderWorkStatus(statusCode, dateStr) {
    const panel = document.getElementById('workStatusPanel');
    const badgeEl = document.getElementById('workStatusBadge');
    const dateEl = document.getElementById('workStatusDate');
    const alertEl = document.getElementById('workStaleAlert');
    if (!panel || !badgeEl || !dateEl || !alertEl) return;

    if (statusCode === undefined || statusCode === null || statusCode === '') return;

    const code = Number(statusCode);
    const statusLabel = WORK_STATUS_MAP[code];
    if (!statusLabel) return;

    const isCompleted = code === 3;

    if (isCompleted) {
      badgeEl.setAttribute('hidden', '');
      badgeEl.classList.remove('is-completed');
    } else {
      badgeEl.removeAttribute('hidden');
      badgeEl.textContent = statusLabel;
      badgeEl.classList.remove('is-completed');
    }

    dateEl.textContent = dateStr ? `${isCompleted ? '発行日' : '最終更新日'}：${dateStr}` : '';

    const period = !isCompleted && dateStr ? getStalePeriodLabel(dateStr) : null;
    if (period) {
      alertEl.textContent = `⚠ この作品は${period}以上更新が行われていません。`;
      alertEl.removeAttribute('hidden');
    } else {
      alertEl.setAttribute('hidden', '');
    }

    panel.removeAttribute('hidden');
  }

  function createCommentItemHTML(item) {
    const reported = Number(item.isReported ?? 0) === 1;
    const reportControl = reported
      ? '<span class="text-[0.72rem] text-[#999999]">通報済み</span>'
      : `<button type="button" class="cursor-pointer border-0 bg-transparent p-0 text-[0.75rem] text-[#888888] underline hover:text-[#e60012]" data-report-id="${escapeHTML(item.commentId)}">通報</button>`;

    return `
      <li class="border-b border-[#e0e0e0] py-[14px] last:border-b-0">
        <div class="mb-1 flex items-center justify-between text-[0.8rem] text-[#666666]">
          <span>${escapeHTML(item.writer)}</span>
          <div class="flex items-center gap-3">
            <span>${escapeHTML(item.date)}</span>
            ${reportControl}
          </div>
        </div>
        <p class="text-[0.925rem]">${escapeHTML(item.comment)}</p>
      </li>
    `;
  }

  function setupCommentFormEvents() {
    const toggleBtn = document.getElementById('toggleCommentFormBtn');
    const formArea = document.getElementById('commentFormArea');
    const postForm = document.getElementById('commentPostForm');
    const textInput = document.getElementById('commentTextInput');
    const charCount = document.getElementById('commentCharCount');
    const submitBtn = postForm?.querySelector('button[type="submit"]');

    if (toggleBtn && formArea && textInput) {
      toggleBtn.addEventListener('click', () => {
        if (!isLoggedInUser) {
          window.WebComic.Actions?.openLoginRequiredModal();
          return;
        }
        if (toggleBtn.dataset.postLocked === '1') return;
        const willOpen = formArea.hasAttribute('hidden');
        formArea.toggleAttribute('hidden', !willOpen);
        toggleBtn.textContent = willOpen ? '× 閉じる' : '＋ コメントを投稿';
        if (willOpen) textInput.focus();
      });

      textInput.addEventListener('input', () => {
        if (charCount) charCount.textContent = `${textInput.value.length} / 140`;
      });
    }

    if (postForm && textInput) {
      postForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!isLoggedInUser) {
          window.WebComic.Actions?.openLoginRequiredModal();
          return;
        }
        const text = textInput.value.trim();
        if (!text) return;

        if (submitBtn) submitBtn.disabled = true;
        try {
          const success = await window.WebComic.Actions?.postComment(text);
          if (success) {
            textInput.value = '';
            if (charCount) charCount.textContent = '0 / 140';
            formArea?.setAttribute('hidden', '');
          }
        } catch (err) {
          console.error('コメント投稿エラー:', err);
          alert('通信エラーが発生しました。時間をおいて再度お試しください。');
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }
  }

  function applyDisabledLookStyles() {
    const bookmarkBtn = document.querySelector('.bookmark-btn');
    const followBtn = document.querySelector('.follow-btn');
    const likeBtn = document.querySelector('.like-btn');
    const endBookmarkBtn = document.querySelector('.btn-bookmark-end');
    const endFollowBtn = document.querySelector('.btn-follow-end');
    const endLikeBtn = document.querySelector('.btn-like-end');
    const toggleCommentBtn = document.getElementById('toggleCommentFormBtn');
    const formArea = document.getElementById('commentFormArea');

    if (bookmarkBtn) {
      bookmarkBtn.classList.remove('is-active');
      bookmarkBtn.classList.add('opacity-55', 'bg-[#f3f4f6]', 'border-[#d1d5db]', 'text-[#888888]', 'hover:bg-[#f3f4f6]');
      bookmarkBtn.innerHTML = '<span>☆</span> ブックマーク';
    }

    if (followBtn) {
      followBtn.classList.remove('is-active');
      followBtn.classList.add('opacity-55', 'bg-[#e5e7eb]', 'border-[#d1d5db]', 'text-[#6b7280]', 'hover:opacity-55');
      followBtn.textContent = '＋ フォローする';
    }

    if (likeBtn) {
      likeBtn.classList.remove('is-active');
      likeBtn.classList.add('opacity-55', 'bg-[#f3f4f6]', 'border-[#d1d5db]', 'text-[#888888]', 'hover:bg-[#f3f4f6]');
    }

    if (endBookmarkBtn) {
      endBookmarkBtn.classList.remove('is-active');
      endBookmarkBtn.classList.add('opacity-50', 'bg-[#e5e7eb]', 'border-[#71717a]', 'text-[#71717a]');
      endBookmarkBtn.textContent = '☆ 作品をブックマーク';
    }

    if (endFollowBtn) {
      endFollowBtn.classList.remove('is-active');
      endFollowBtn.classList.add('opacity-50', 'bg-[#27272a]', 'border-[#52525b]', 'text-[#71717a]');
      endFollowBtn.textContent = '＋ 作者をフォロー';
    }

    if (endLikeBtn) {
      endLikeBtn.classList.remove('is-active');
      endLikeBtn.classList.add('opacity-50', 'bg-[#27272a]', 'border-[#52525b]', 'text-[#71717a]');
    }

    if (toggleCommentBtn) {
      toggleCommentBtn.disabled = false;
      toggleCommentBtn.dataset.postLocked = '0';
      toggleCommentBtn.classList.add('opacity-50', 'bg-[#9ca3af]', 'hover:opacity-50');
      toggleCommentBtn.textContent = '＋ コメントを投稿';
    }

    formArea?.setAttribute('hidden', '');
  }

  function applyEnabledLookStyles() {
    const bookmarkBtn = document.querySelector('.bookmark-btn');
    const followBtn = document.querySelector('.follow-btn');
    const likeBtn = document.querySelector('.like-btn');
    const endBookmarkBtn = document.querySelector('.btn-bookmark-end');
    const endFollowBtn = document.querySelector('.btn-follow-end');
    const endLikeBtn = document.querySelector('.btn-like-end');
    const toggleCommentBtn = document.getElementById('toggleCommentFormBtn');

    if (bookmarkBtn) {
      bookmarkBtn.classList.remove('opacity-55', 'bg-[#f3f4f6]', 'border-[#d1d5db]', 'text-[#888888]', 'hover:bg-[#f3f4f6]');
    }
    if (followBtn) {
      followBtn.classList.remove('opacity-55', 'bg-[#e5e7eb]', 'border-[#d1d5db]', 'text-[#6b7280]', 'hover:opacity-55');
    }
    if (likeBtn) {
      likeBtn.classList.remove('opacity-55', 'bg-[#f3f4f6]', 'border-[#d1d5db]', 'text-[#888888]', 'hover:bg-[#f3f4f6]');
    }
    if (endBookmarkBtn) {
      endBookmarkBtn.classList.remove('opacity-50', 'bg-[#e5e7eb]', 'border-[#71717a]', 'text-[#71717a]');
    }
    if (endFollowBtn) {
      endFollowBtn.classList.remove('opacity-50', 'bg-[#27272a]', 'border-[#52525b]', 'text-[#71717a]');
    }
    if (endLikeBtn) {
      endLikeBtn.classList.remove('opacity-50', 'bg-[#27272a]', 'border-[#52525b]', 'text-[#71717a]');
    }
    if (toggleCommentBtn) {
      toggleCommentBtn.classList.remove('opacity-50', 'bg-[#9ca3af]', 'hover:opacity-50');
    }
  }

  function buildAuthControlsOnce() {
    if (isAuthControlsBuilt) return;
    isAuthControlsBuilt = true;

    const workSeriesContainer = document.getElementById('workSeriesContainer');
    if (workSeriesContainer) {
      workSeriesContainer.innerHTML = '<a href="#" class="work-series-name inline-flex h-[26px] items-center whitespace-nowrap rounded border border-[#ffd1d5] bg-[#fff0f1] px-2.5 text-[0.78rem] font-bold text-[#e60012] no-underline hover:bg-[#ffe2e5]">〇〇シリーズ</a>';
    }

    const workTopMetaRow = document.getElementById('workTopMetaRow');
    if (workTopMetaRow && !workTopMetaRow.querySelector('.bookmark-btn')) {
      workTopMetaRow.insertAdjacentHTML(
        'beforeend',
        '<button class="bookmark-btn inline-flex h-[26px] shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-[13px] border-[1.5px] border-[#e60012] bg-white px-3 text-[0.75rem] font-bold leading-none text-[#e60012] transition-colors duration-200 hover:bg-[#fff0f1]" type="button"><span>☆</span> ブックマーク</button>'
      );
      workTopMetaRow.querySelector('.bookmark-btn')?.addEventListener('click', () => window.WebComic.Actions?.toggleBookmark());
    }

    const workActionsLeft = document.getElementById('workActionsLeft');
    if (workActionsLeft && !workActionsLeft.querySelector('.like-btn')) {
      workActionsLeft.insertAdjacentHTML(
        'afterbegin',
        '<button class="like-btn inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded border-[1.5px] border-[#e60012] bg-white px-3 py-1.5 text-[0.82rem] font-bold text-[#e60012] transition-colors duration-200 hover:bg-[#fff0f1] md:flex-initial" type="button">♡ いいね <span class="like-count">0</span></button>'
      );
      workActionsLeft.querySelector('.like-btn')?.addEventListener('click', () => window.WebComic.Actions?.sendLike());
    }

    const authorInfoCard = document.getElementById('authorInfoCard');
    if (authorInfoCard && !authorInfoCard.querySelector('.follow-btn')) {
      authorInfoCard.insertAdjacentHTML(
        'beforeend',
        '<button class="follow-btn w-full cursor-pointer rounded-[24px] border-[1.5px] border-[#222222] bg-[#222222] px-4 py-2.5 text-[0.9rem] font-bold text-white transition-[background-color,color,opacity] duration-200 hover:opacity-85" type="button">＋ フォローする</button>'
      );
      authorInfoCard.querySelector('.follow-btn')?.addEventListener('click', () => window.WebComic.Actions?.toggleFollow());
    }

    const endCardAuthActions = document.getElementById('endCardAuthActions');
    if (endCardAuthActions) {
      endCardAuthActions.removeAttribute('hidden');
      if (!endCardAuthActions.querySelector('.btn-like-end')) {
        endCardAuthActions.insertAdjacentHTML(
          'beforeend',
          '<button type="button" class="btn-like-end col-span-2 cursor-pointer rounded-[6px] border-[1.5px] border-[#e60012] bg-[#222222] px-3 py-2.5 text-[0.8rem] font-bold text-white hover:opacity-85">♡ いいねする <span class="like-count">0</span></button>'
        );
        endCardAuthActions.querySelector('.btn-like-end')?.addEventListener('click', () => window.WebComic.Actions?.sendLike());
      }
    }

    const commentHeader = document.getElementById('commentHeader');
    if (commentHeader && !document.getElementById('toggleCommentFormBtn')) {
      commentHeader.insertAdjacentHTML(
        'beforeend',
        '<button class="cursor-pointer rounded border-0 bg-[#e60012] px-4 py-2 text-[0.85rem] font-bold text-white hover:opacity-90" id="toggleCommentFormBtn" type="button">＋ コメントを投稿</button>'
      );
      commentHeader.insertAdjacentHTML(
        'afterend',
        `
        <div class="mb-4 rounded-[6px] border border-[#e0e0e0] bg-[#f9f9fb] px-4 py-[14px]" id="commentFormArea" hidden>
          <form id="commentPostForm">
            <div class="mb-2 flex items-center gap-2">
              <input type="text" id="commentTextInput" class="h-[38px] min-w-0 flex-1 rounded border border-[#cccccc] bg-white px-3 text-[0.9rem] focus:border-[#e60012] focus:outline-none" maxlength="140" placeholder="コメントを書いて作品を応援しよう！(1投稿140字、1日1回応援できます。)" required>
              <button type="submit" class="h-[38px] shrink-0 cursor-pointer whitespace-nowrap rounded border-0 bg-[#e60012] px-[18px] text-[0.85rem] font-bold text-white hover:enabled:opacity-90 disabled:cursor-default disabled:opacity-45">投稿する</button>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-[0.75rem] text-[#666666]">※通報が一定数を超えたコメントは非表示になります</p>
              <span class="text-[0.75rem] font-bold text-[#666666]" id="commentCharCount">0 / 140</span>
            </div>
          </form>
        </div>
        `
      );
      setupCommentFormEvents();
    }
  }

  function setLoggedIn(loggedIn) {
    isLoggedInUser = Boolean(loggedIn);
    buildAuthControlsOnce();

    const headerAuthLink = document.getElementById('headerAuthLink');
    if (headerAuthLink) {
      headerAuthLink.textContent = isLoggedInUser ? 'マイページ' : 'ログイン';
    }

    if (isLoggedInUser) {
      applyEnabledLookStyles();
    } else {
      applyDisabledLookStyles();
    }

    if (lastCommentData) {
      renderComments(lastCommentData);
    }
  }

  function openAllCommentsModal(totalCount) {
    const mount = document.getElementById('shareMenuMount');
    if (!mount) return;

    mount.innerHTML = `
      <div class="fixed inset-0 z-[2150] flex items-center justify-center bg-black/72 p-4" id="allCommentsBackdrop">
        <div class="flex h-[85vh] w-full max-w-[680px] flex-col overflow-hidden rounded-lg bg-white shadow-[0_12px_32px_rgba(0,0,0,0.35)]" role="dialog" aria-modal="true">
          <div class="flex items-center justify-between border-b border-[#e0e0e0] bg-[#f9f9fb] px-5 py-[14px]">
            <h3 class="text-[1rem] font-bold">すべての応援コメント（${totalCount}件）</h3>
            <button type="button" class="cursor-pointer border-0 bg-transparent text-[1.2rem] leading-none text-[#888888]" id="btnCloseAllComments">×</button>
          </div>
          <div class="flex-1 overflow-y-auto px-5 pt-2 pb-5" id="allCommentsBody">
            <p class="p-5 text-center text-[#666666]">コメントを読み込み中...</p>
          </div>
        </div>
      </div>
    `;

    const closeModal = () => { mount.innerHTML = ''; };
    document.getElementById('btnCloseAllComments')?.addEventListener('click', closeModal);
    document.getElementById('allCommentsBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'allCommentsBackdrop') closeModal();
    });

    const params = new URLSearchParams({ book_id: getBookId(), all_comments: '1' });
    fetch(`author-works.json?${params.toString()}`, { credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        const items = Array.isArray(data.comment?.items) ? data.comment.items : [];
        const bodyEl = document.getElementById('allCommentsBody');
        if (!bodyEl) return;
        bodyEl.innerHTML = `<ul class="list-none">${items.map(createCommentItemHTML).join('')}</ul>`;
        bodyEl.querySelectorAll('[data-report-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            closeModal();
            window.WebComic.Actions?.reportComment(btn.getAttribute('data-report-id'));
          });
        });
      })
      .catch(() => {
        const bodyEl = document.getElementById('allCommentsBody');
        if (bodyEl) bodyEl.innerHTML = '<p class="p-5 text-center text-[#dc2626]">読み込みに失敗しました。</p>';
      });
  }

  function renderComments(commentData) {
    lastCommentData = commentData;
    const commentHeading = document.getElementById('commentHeading');
    const commentList = document.getElementById('commentList');
    const sectionCard = document.getElementById('commentSectionCard');
    if (!commentData || !commentHeading || !commentList) return;

    const totalCount = Number(commentData.count ?? 0);
    const canPost = Number(commentData.canPost ?? 0) === 0;
    const items = Array.isArray(commentData.items) ? commentData.items.slice(0, MAX_VISIBLE_COMMENTS) : [];

    commentHeading.textContent = `応援コメント（${totalCount}件）`;

    const toggleBtn = document.getElementById('toggleCommentFormBtn');
    if (toggleBtn) {
      if (!isLoggedInUser) {
        toggleBtn.disabled = false;
        toggleBtn.dataset.postLocked = '0';
        toggleBtn.textContent = '＋ コメントを投稿';
        toggleBtn.classList.add('opacity-50', 'bg-[#9ca3af]', 'hover:opacity-50');
        toggleBtn.style.cursor = 'pointer';
      } else {
        toggleBtn.classList.remove('opacity-50', 'bg-[#9ca3af]', 'hover:opacity-50');
        toggleBtn.disabled = !canPost;
        toggleBtn.dataset.postLocked = canPost ? '0' : '1';
        toggleBtn.textContent = canPost ? '＋ コメントを投稿' : '本日は応援済みです';
        toggleBtn.style.opacity = canPost ? '1' : '0.5';
        toggleBtn.style.cursor = canPost ? 'pointer' : 'default';
      }
    }

    commentList.innerHTML = items.length === 0
      ? '<li class="border-b border-[#e0e0e0] py-[14px] last:border-b-0"><p class="text-[0.925rem]">この作品へのコメントはまだありません。</p></li>'
      : items.map(createCommentItemHTML).join('');

    commentList.querySelectorAll('[data-report-id]').forEach((btn) => {
      btn.addEventListener('click', () => window.WebComic.Actions?.reportComment(btn.getAttribute('data-report-id')));
    });

    sectionCard?.querySelector('.comment-more-wrap')?.remove();

    if (totalCount > MAX_VISIBLE_COMMENTS && sectionCard) {
      sectionCard.insertAdjacentHTML(
        'beforeend',
        `
        <div class="comment-more-wrap mt-4 border-t border-[#e0e0e0] pt-3 text-center">
          <button type="button" class="w-full max-w-[340px] cursor-pointer rounded border border-[#cccccc] bg-[#f4f4f6] px-4 py-[9px] text-[0.85rem] font-bold text-[#333333] hover:bg-[#e8e8ec]" id="btnShowAllComments">
            すべてのコメントを見る（全${totalCount}件）
          </button>
        </div>
        `
      );
      document.getElementById('btnShowAllComments')?.addEventListener('click', () => openAllCommentsModal(totalCount));
    }
  }

  function init() {
    buildAuthControlsOnce();
    applyDisabledLookStyles();
  }

  return { init, setLoggedIn, renderWorkStatus, renderComments };
})();
