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

    const diffMs = Date.now() - parsed.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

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
    const dateLabel = isCompleted ? '発行日' : '最終更新日';

    badgeEl.textContent = statusLabel;
    badgeEl.classList.toggle('is-completed', isCompleted);
    dateEl.textContent = dateStr ? `${dateLabel}：${dateStr}` : '';

    if (!isCompleted && dateStr) {
      const period = getStalePeriodLabel(dateStr);
      if (period) {
        alertEl.textContent = `⚠ この作品は${period}以上更新が行われていません。`;
        alertEl.removeAttribute('hidden');
      } else {
        alertEl.setAttribute('hidden', '');
      }
    } else {
      alertEl.setAttribute('hidden', '');
    }

    panel.removeAttribute('hidden');
  }

  function createCommentItemHTML(item) {
    const reported = Number(item.isReported ?? 0) === 1;
    let reportControl = '';
    if (isLoggedInUser) {
      reportControl = reported
        ? '<span class="text-[0.72rem] text-[#999999]">通報済み</span>'
        : `<button type="button" class="cursor-pointer border-0 bg-transparent p-0 text-[0.75rem] text-[#888888] underline hover:text-[#e60012]" data-report-id="${escapeHTML(item.commentId)}">通報</button>`;
    }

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
        if (toggleBtn.disabled) return;
        const isHidden = formArea.hasAttribute('hidden');
        if (isHidden) {
          formArea.removeAttribute('hidden');
          toggleBtn.textContent = '× 閉じる';
          textInput.focus();
        } else {
          formArea.setAttribute('hidden', '');
          toggleBtn.textContent = '＋ コメントを投稿';
        }
      });

      textInput.addEventListener('input', () => {
        if (charCount) charCount.textContent = `${textInput.value.length} / 140`;
      });
    }

    if (postForm && textInput) {
      postForm.addEventListener('submit', async (e) => {
        e.preventDefault();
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

  function applyLoggedInUI() {
    isLoggedInUser = true;

    const headerAuthLink = document.getElementById('headerAuthLink');
    if (headerAuthLink) headerAuthLink.textContent = 'マイページ';

    const workSeriesContainer = document.getElementById('workSeriesContainer');
    if (workSeriesContainer) {
      workSeriesContainer.innerHTML = '<a href="#" class="work-series-name inline-flex h-[26px] items-center whitespace-nowrap rounded border border-[#ffd1d5] bg-[#fff0f1] px-2.5 text-[0.78rem] font-bold text-[#e60012] no-underline hover:bg-[#ffe2e5]">〇〇シリーズ ／ 短期集中企画</a>';
    }

    const workTopMetaRow = document.getElementById('workTopMetaRow');
    if (workTopMetaRow) {
      workTopMetaRow.insertAdjacentHTML(
        'beforeend',
        '<button class="bookmark-btn inline-flex h-[26px] shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-[13px] border-[1.5px] border-[#e60012] bg-white px-3 text-[0.75rem] font-bold leading-none text-[#e60012] transition-colors duration-200 hover:bg-[#fff0f1]" type="button"><span>☆</span> ブックマークする</button>'
      );
      workTopMetaRow.querySelector('.bookmark-btn')?.addEventListener('click', () => {
        window.WebComic.Actions?.toggleBookmark();
      });
    }

    const workActionsLeft = document.getElementById('workActionsLeft');
    if (workActionsLeft) {
      workActionsLeft.insertAdjacentHTML(
        'afterbegin',
        '<button class="fanletter-btn w-full cursor-pointer rounded border border-[#cccccc] bg-[#f8f9fa] px-3 py-1.5 text-[0.82rem] font-bold text-[#333333] hover:bg-[#eeeeee] md:w-auto" type="button">✉ ファンレターを送る</button>'
      );
      workActionsLeft.querySelector('.fanletter-btn')?.addEventListener('click', () => {
        window.WebComic.Actions?.openFanLetter();
      });
    }

    const authorInfoCard = document.getElementById('authorInfoCard');
    if (authorInfoCard) {
      authorInfoCard.insertAdjacentHTML(
        'beforeend',
        '<button class="follow-btn w-full cursor-pointer rounded-[24px] border-[1.5px] border-[#222222] bg-[#222222] px-4 py-2.5 text-[0.9rem] font-bold text-white transition-[background-color,color,opacity] duration-200 hover:opacity-85" type="button">＋ フォローする</button>'
      );
      authorInfoCard.querySelector('.follow-btn')?.addEventListener('click', () => {
        window.WebComic.Actions?.toggleFollow();
      });
    }

    const endCardAuthActions = document.getElementById('endCardAuthActions');
    if (endCardAuthActions) endCardAuthActions.removeAttribute('hidden');

    const commentHeader = document.getElementById('commentHeader');
    if (commentHeader) {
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
              <input
                type="text"
                id="commentTextInput"
                class="h-[38px] min-w-0 flex-1 rounded border border-[#cccccc] bg-white px-3 text-[0.9rem] focus:border-[#e60012] focus:outline-none"
                maxlength="140"
                placeholder="コメントを書いて作品を応援しよう！(1投稿140字、1日1回応援できます。)"
                required
              >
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

  function openAllCommentsModal(totalCount) {
    const mount = document.getElementById('shareMenuMount');
    if (!mount) return;

    const bookId = typeof BOOK_ID !== 'undefined' ? String(BOOK_ID) : '';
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

    fetch(`author-works.json?book_id=${encodeURIComponent(bookId)}&all_comments=1`)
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
    const commentHeading = document.getElementById('commentHeading');
    const commentList = document.getElementById('commentList');
    const sectionCard = document.getElementById('commentSectionCard');
    if (!commentData || !commentHeading || !commentList) return;

    const totalCount = Number(commentData.count ?? 0);
    // 0: コメント可 / 1: コメント不可（発言済み）
    const canPost = Number(commentData.canPost ?? 0) === 0;
    const items = Array.isArray(commentData.items) ? commentData.items.slice(0, MAX_VISIBLE_COMMENTS) : [];

    commentHeading.textContent = `応援コメント（${totalCount}件）`;

    const toggleBtn = document.getElementById('toggleCommentFormBtn');
    if (toggleBtn) {
      toggleBtn.disabled = !canPost;
      toggleBtn.textContent = canPost ? '＋ コメントを投稿' : '本日は応援済みです';
      toggleBtn.style.opacity = canPost ? '1' : '0.5';
      toggleBtn.style.cursor = canPost ? 'pointer' : 'default';
    }

    commentList.innerHTML = items.length === 0
      ? '<li class="border-b border-[#e0e0e0] py-[14px] last:border-b-0"><p class="text-[0.925rem]">この作品へのコメントはまだありません。</p></li>'
      : items.map(createCommentItemHTML).join('');

    commentList.querySelectorAll('[data-report-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.WebComic.Actions?.reportComment(btn.getAttribute('data-report-id'));
      });
    });

    const existingMore = sectionCard?.querySelector('.comment-more-wrap');
    if (existingMore) existingMore.remove();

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
      document.getElementById('btnShowAllComments')?.addEventListener('click', () => {
        openAllCommentsModal(totalCount);
      });
    }
  }

  function renderAuthorWorks(works) {
    const mount = document.getElementById('authorWorksMount');
    if (!mount) return;

    if (!Array.isArray(works) || works.length === 0) {
      mount.innerHTML = '';
      return;
    }

    mount.innerHTML = `
      <section class="mb-4 rounded-[6px] border border-[#e0e0e0] bg-white p-4 md:mb-6 md:p-6">
        <div class="mb-4 border-b-2 border-[#222222] pb-3">
          <h2 class="text-[1.1rem] font-bold">同じ作者の作品</h2>
        </div>
        <div class="relative flex items-center">
          <button class="absolute -left-2 top-[90px] z-[15] flex h-16 w-[34px] cursor-pointer items-center justify-center rounded-r-[6px] border border-[#cccccc] bg-white/95 text-[1.8rem] font-bold text-[#333333] shadow-[0_2px_6px_rgba(0,0,0,0.18)] hover:enabled:bg-white hover:enabled:text-[#e60012] disabled:cursor-default disabled:opacity-35 md:-left-3 md:h-[76px] md:w-10" id="worksPrevBtn" type="button" aria-label="前の作品へ">‹</button>
          <div class="works-track flex w-full gap-[18px] overflow-x-auto scroll-smooth px-0.5 py-1" id="worksTrack">
            ${works.map((work, i) => `
              <a href="${escapeHTML(work.url)}" class="flex w-[172px] shrink-0 flex-col text-inherit no-underline hover:opacity-85">
                <div class="mb-2 flex h-[246px] w-[172px] items-center justify-center overflow-hidden rounded border border-[#e0e0e0] bg-[#eeeeee] text-center text-[0.8rem] font-bold text-[#777777]">
                  <img src="${escapeHTML(work.imageUrl)}" alt="${escapeHTML(work.title)}" loading="lazy" class="h-full w-full object-cover" onerror="this.parentElement.innerHTML='表紙 ${i + 1}<br>(172×246)'">
                </div>
                <h3 class="mb-1 truncate text-[0.925rem] font-bold leading-[1.35] text-[#222222]">${escapeHTML(work.title)}</h3>
                <p class="truncate text-[0.8rem] leading-[1.4] text-[#666666]">${escapeHTML(work.comment)}</p>
              </a>
            `).join('')}
          </div>
          <button class="absolute -right-2 top-[90px] z-[15] flex h-16 w-[34px] cursor-pointer items-center justify-center rounded-l-[6px] border border-[#cccccc] bg-white/95 text-[1.8rem] font-bold text-[#333333] shadow-[0_2px_6px_rgba(0,0,0,0.18)] hover:enabled:bg-white hover:enabled:text-[#e60012] disabled:cursor-default disabled:opacity-35 md:-right-3 md:h-[76px] md:w-10" id="worksNextBtn" type="button" aria-label="次の作品へ">›</button>
        </div>
      </section>
    `;

    const worksTrack = document.getElementById('worksTrack');
    const worksPrevBtn = document.getElementById('worksPrevBtn');
    const worksNextBtn = document.getElementById('worksNextBtn');
    if (!worksTrack || !worksPrevBtn || !worksNextBtn) return;

    const updateButtons = () => {
      const maxScrollLeft = worksTrack.scrollWidth - worksTrack.clientWidth;
      worksPrevBtn.disabled = worksTrack.scrollLeft <= 2;
      worksNextBtn.disabled = worksTrack.scrollLeft >= maxScrollLeft - 2;
    };

    worksPrevBtn.addEventListener('click', () => {
      worksTrack.scrollBy({ left: -Math.max(worksTrack.clientWidth * 0.8, 190), behavior: 'smooth' });
    });
    worksNextBtn.addEventListener('click', () => {
      worksTrack.scrollBy({ left: Math.max(worksTrack.clientWidth * 0.8, 190), behavior: 'smooth' });
    });

    worksTrack.addEventListener('scroll', updateButtons, { passive: true });
    window.addEventListener('resize', updateButtons, { passive: true });
    updateButtons();
  }

  function init() {}

  return { init, applyLoggedInUI, renderWorkStatus, renderComments, renderAuthorWorks };
})();
