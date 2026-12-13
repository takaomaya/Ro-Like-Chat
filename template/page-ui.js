window.WebComic = window.WebComic || {};

window.WebComic.PageUI = (() => {
  const MAX_VISIBLE_COMMENTS = 10;
  const COMMENT_BATCH_SIZE = 10;
  const WORK_STATUS_MAP = { 0: 'ネーム作成中', 1: '下絵作業中', 2: '仕上げ作業中', 3: '校了状態' };

  let isLoggedInUser = false;
  let isAuthControlsBuilt = false;
  let lastCommentData = null;

  const getBookId = () => (typeof BOOK_ID !== 'undefined' ? String(BOOK_ID) : '');

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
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

    const code = Number(statusCode);
    const statusLabel = WORK_STATUS_MAP[code];
    if (!statusLabel) return;
    const isCompleted = code === 3;

    badgeEl.toggleAttribute('hidden', isCompleted);
    badgeEl.classList.remove('is-completed');
    if (!isCompleted) badgeEl.textContent = statusLabel;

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
      <li class="border-b border-[#e0e0e0] py-[14px] last:border-b-0" data-comment-id="${escapeHTML(item.commentId)}">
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
        if (!isLoggedInUser) return window.WebComic.Actions?.openLoginRequiredModal();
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
        if (!isLoggedInUser) return window.WebComic.Actions?.openLoginRequiredModal();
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

  function toggleDisabledClasses(el, classes, disabled) {
    if (!el) return;
    el.classList.remove('is-active');
    classes.forEach((cls) => el.classList.toggle(cls, disabled));
  }

  function syncAuthLookStyles(disabled) {
    toggleDisabledClasses(document.querySelector('.bookmark-btn'), ['opacity-55', 'bg-[#f3f4f6]', 'border-[#d1d5db]', 'text-[#888888]', 'hover:bg-[#f3f4f6]'], disabled);
    toggleDisabledClasses(document.querySelector('.follow-btn'), ['opacity-55', 'bg-[#e5e7eb]', 'border-[#d1d5db]', 'text-[#6b7280]', 'hover:opacity-55'], disabled);
    toggleDisabledClasses(document.querySelector('.like-btn'), ['opacity-55', 'bg-[#f3f4f6]', 'border-[#d1d5db]', 'text-[#888888]', 'hover:bg-[#f3f4f6]'], disabled);
    toggleDisabledClasses(document.querySelector('.btn-bookmark-end'), ['opacity-50', 'bg-[#e5e7eb]', 'border-[#71717a]', 'text-[#71717a]'], disabled);
    toggleDisabledClasses(document.querySelector('.btn-follow-end'), ['opacity-50', 'bg-[#27272a]', 'border-[#52525b]', 'text-[#71717a]'], disabled);
    toggleDisabledClasses(document.querySelector('.btn-like-end'), ['opacity-50', 'bg-[#27272a]', 'border-[#52525b]', 'text-[#71717a]'], disabled);

    const toggleCommentBtn = document.getElementById('toggleCommentFormBtn');
    if (toggleCommentBtn) {
      toggleCommentBtn.classList.toggle('opacity-50', disabled);
      toggleCommentBtn.classList.toggle('bg-[#9ca3af]', disabled);
      toggleCommentBtn.classList.toggle('hover:opacity-50', disabled);
      if (disabled) {
        toggleCommentBtn.disabled = false;
        toggleCommentBtn.dataset.postLocked = '0';
        toggleCommentBtn.textContent = '＋ コメントを投稿';
        document.getElementById('commentFormArea')?.setAttribute('hidden', '');
      }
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
      workTopMetaRow.insertAdjacentHTML('beforeend', '<button class="bookmark-btn inline-flex h-[26px] shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-[13px] border-[1.5px] border-[#e60012] bg-white px-3 text-[0.75rem] font-bold leading-none text-[#e60012] transition-colors duration-200 hover:bg-[#fff0f1]" type="button"><span>☆</span> ブックマーク</button>');
      workTopMetaRow.querySelector('.bookmark-btn')?.addEventListener('click', () => window.WebComic.Actions?.toggleBookmark());
    }

    const workActionsLeft = document.getElementById('workActionsLeft');
    if (workActionsLeft && !workActionsLeft.querySelector('.like-btn')) {
      workActionsLeft.insertAdjacentHTML('afterbegin', '<button class="like-btn inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded border-[1.5px] border-[#e60012] bg-white px-3 py-1.5 text-[0.82rem] font-bold text-[#e60012] transition-colors duration-200 hover:bg-[#fff0f1] md:flex-initial" type="button">♡ いいね <span class="like-count">0</span></button>');
      workActionsLeft.querySelector('.like-btn')?.addEventListener('click', () => window.WebComic.Actions?.sendLike());
    }

    const authorInfoCard = document.getElementById('authorInfoCard');
    if (authorInfoCard && !authorInfoCard.querySelector('.follow-btn')) {
      authorInfoCard.insertAdjacentHTML('beforeend', '<button class="follow-btn w-full cursor-pointer rounded-[24px] border-[1.5px] border-[#222222] bg-[#222222] px-4 py-2.5 text-[0.9rem] font-bold text-white transition-[background-color,color,opacity] duration-200 hover:opacity-85" type="button">＋ フォローする</button>');
      authorInfoCard.querySelector('.follow-btn')?.addEventListener('click', () => window.WebComic.Actions?.toggleFollow());
    }

    const endCardAuthActions = document.getElementById('endCardAuthActions');
    if (endCardAuthActions) {
      endCardAuthActions.removeAttribute('hidden');
      if (!endCardAuthActions.querySelector('.btn-like-end')) {
        endCardAuthActions.insertAdjacentHTML('beforeend', '<button type="button" class="btn-like-end col-span-2 cursor-pointer rounded-[6px] border-[1.5px] border-[#e60012] bg-[#222222] px-3 py-2.5 text-[0.8rem] font-bold text-white hover:opacity-85">♡ いいねする <span class="like-count">0</span></button>');
        endCardAuthActions.querySelector('.btn-like-end')?.addEventListener('click', () => window.WebComic.Actions?.sendLike());
      }
    }

    const commentHeader = document.getElementById('commentHeader');
    if (commentHeader && !document.getElementById('toggleCommentFormBtn')) {
      commentHeader.insertAdjacentHTML('beforeend', '<button class="cursor-pointer rounded border-0 bg-[#e60012] px-4 py-2 text-[0.85rem] font-bold text-white hover:opacity-90" id="toggleCommentFormBtn" type="button">＋ コメントを投稿</button>');
      commentHeader.insertAdjacentHTML('afterend', `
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
      `);
      setupCommentFormEvents();
    }
  }

  function setLoggedIn(loggedIn) {
    isLoggedInUser = Boolean(loggedIn);
    buildAuthControlsOnce();
    const headerAuthLink = document.getElementById('headerAuthLink');
    if (headerAuthLink) headerAuthLink.textContent = isLoggedInUser ? 'マイページ' : 'ログイン';
    syncAuthLookStyles(!isLoggedInUser);
    if (lastCommentData) renderComments(lastCommentData);
  }

  function bindReportHandlers(container, closeModal) {
    container?.querySelectorAll('[data-report-id]').forEach((btn) => {
      if (btn.dataset.reportBound === '1') return;
      btn.dataset.reportBound = '1';
      btn.addEventListener('click', () => {
        closeModal?.();
        window.WebComic.Actions?.reportComment(btn.getAttribute('data-report-id'));
      });
    });
  }

  function getInitialComments() {
    if (Array.isArray(lastCommentData?.items) && lastCommentData.items.length > 0) {
      return lastCommentData.items.slice(0, MAX_VISIBLE_COMMENTS);
    }
    return Array.from(document.querySelectorAll('#commentList > li[data-comment-id]'))
      .slice(0, MAX_VISIBLE_COMMENTS)
      .map((li) => ({
        commentId: li.getAttribute('data-comment-id') || '',
        writer: li.querySelector('div > span')?.textContent || '',
        date: li.querySelector('div > div > span')?.textContent || '',
        comment: li.querySelector('p')?.textContent || '',
        isReported: li.querySelector('[data-report-id]') ? 0 : 1
      }));
  }

  function openAllCommentsModal(totalCount) {
    const mount = document.getElementById('shareMenuMount');
    if (!mount) return;

    const initialItems = getInitialComments();
    const resolvedTotal = Math.max(Number(totalCount ?? 0), initialItems.length);
    const hasInitialMore = resolvedTotal > initialItems.length;

    mount.innerHTML = `
      <div class="fixed inset-0 z-[2150] flex items-center justify-center bg-black/72 p-4" id="allCommentsBackdrop">
        <div class="flex h-[85vh] w-full max-w-[680px] flex-col overflow-hidden rounded-lg bg-white shadow-[0_12px_32px_rgba(0,0,0,0.35)]" role="dialog" aria-modal="true">
          <div class="flex items-center justify-between border-b border-[#e0e0e0] bg-[#f9f9fb] px-5 py-[14px]">
            <h3 class="text-[1rem] font-bold">すべての応援コメント（${resolvedTotal}件）</h3>
            <button type="button" class="cursor-pointer border-0 bg-transparent text-[1.2rem] leading-none text-[#888888]" id="btnCloseAllComments">×</button>
          </div>
          <div class="flex-1 overflow-y-auto px-5 pt-2 pb-5" id="allCommentsBody">
            <ul class="list-none" id="allCommentsList">${initialItems.map(createCommentItemHTML).join('')}</ul>
            <p class="py-3 text-center text-[0.8rem] text-[#666666]" id="allCommentsStatus">${hasInitialMore ? 'スクロールすると11件目以降を読み込みます' : 'すべてのコメントを表示しました'}</p>
          </div>
        </div>
      </div>
    `;

    const bodyEl = document.getElementById('allCommentsBody');
    const listEl = document.getElementById('allCommentsList');
    const statusEl = document.getElementById('allCommentsStatus');
    const seenIds = new Set(initialItems.map((item) => String(item.commentId ?? '')).filter(Boolean));
    let offset = initialItems.length;
    let isLoading = false;
    let hasMore = hasInitialMore;

    const closeModal = () => { mount.innerHTML = ''; };
    bindReportHandlers(listEl, closeModal);
    document.getElementById('btnCloseAllComments')?.addEventListener('click', closeModal);
    document.getElementById('allCommentsBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'allCommentsBackdrop') closeModal();
    });

    const loadNextBatch = async () => {
      if (isLoading || !hasMore || !listEl || !statusEl) return;
      isLoading = true;
      statusEl.textContent = '追加コメントを読み込み中...';

      try {
        const lastId = Array.from(seenIds).pop() || '';
        const params = new URLSearchParams({
          book_id: getBookId(),
          offset: String(offset),
          limit: String(COMMENT_BATCH_SIZE),
          after_id: lastId
        });
        const res = await fetch(`comment-all.json?${params.toString()}`, { credentials: 'include' });
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
        const data = await res.json();
        const rawItems = Array.isArray(data.comment?.items) ? data.comment.items : (Array.isArray(data.items) ? data.items : []);
        const newItems = rawItems.filter((item) => {
          const id = String(item.commentId ?? '');
          if (!id || seenIds.has(id)) return false;
          seenIds.add(id);
          return true;
        });

        if (newItems.length > 0) {
          listEl.insertAdjacentHTML('beforeend', newItems.map(createCommentItemHTML).join(''));
          offset += newItems.length;
          bindReportHandlers(listEl, closeModal);
        }

        const serverHasMore = data.comment?.hasMore ?? data.hasMore;
        hasMore = serverHasMore !== undefined ? Boolean(serverHasMore) : newItems.length >= COMMENT_BATCH_SIZE && offset < resolvedTotal;
        statusEl.textContent = hasMore ? 'スクロールするとさらに読み込みます' : 'すべてのコメントを表示しました';
      } catch {
        statusEl.textContent = '読み込みに失敗しました。';
      } finally {
        isLoading = false;
      }
    };

    const checkScrollNearEnd = () => {
      if (!bodyEl || !listEl || !hasMore || isLoading) return;
      const items = listEl.querySelectorAll('li[data-comment-id]');
      const tenthItem = items[MAX_VISIBLE_COMMENTS - 1] || items[items.length - 1];
      const bodyRect = bodyEl.getBoundingClientRect();
      const nearTenth = tenthItem
        ? tenthItem.getBoundingClientRect().top <= bodyRect.bottom + 80
        : true;
      const nearBottom = bodyEl.scrollTop + bodyEl.clientHeight >= bodyEl.scrollHeight - 80;

      if (nearTenth || nearBottom) {
        loadNextBatch();
      }
    };

    bodyEl?.addEventListener('scroll', checkScrollNearEnd, { passive: true });
    requestAnimationFrame(checkScrollNearEnd);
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
      sectionCard.insertAdjacentHTML('beforeend', `
        <div class="comment-more-wrap mt-4 border-t border-[#e0e0e0] pt-3 text-center">
          <button type="button" class="w-full max-w-[340px] cursor-pointer rounded border border-[#cccccc] bg-[#f4f4f6] px-4 py-[9px] text-[0.85rem] font-bold text-[#333333] hover:bg-[#e8e8ec]" id="btnShowAllComments">
            すべてのコメントを見る（全${totalCount}件）
          </button>
        </div>
      `);
      document.getElementById('btnShowAllComments')?.addEventListener('click', () => openAllCommentsModal(totalCount));
    }
  }

  function init() {
    buildAuthControlsOnce();
    syncAuthLookStyles(true);
  }

  return { init, setLoggedIn, renderWorkStatus, renderComments };
})();
