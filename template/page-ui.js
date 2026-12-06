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
        ? '<span class="comment-reported-badge">通報済み</span>'
        : `<button type="button" class="comment-report-link" data-report-id="${escapeHTML(item.commentId)}">通報</button>`;
    }

    return `
      <li class="comment-item">
        <div class="comment-meta">
          <span>${escapeHTML(item.writer)}</span>
          <div class="comment-meta-right">
            <span>${escapeHTML(item.date)}</span>
            ${reportControl}
          </div>
        </div>
        <p class="comment-body">${escapeHTML(item.comment)}</p>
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
      workSeriesContainer.innerHTML = '<a href="#" class="work-series-name">〇〇シリーズ ／ 短期集中企画</a>';
    }

    const workTopMetaRow = document.getElementById('workTopMetaRow');
    if (workTopMetaRow) {
      workTopMetaRow.insertAdjacentHTML(
        'beforeend',
        '<button class="bookmark-btn" type="button"><span>☆</span> ブックマークする</button>'
      );
      workTopMetaRow.querySelector('.bookmark-btn')?.addEventListener('click', () => {
        window.WebComic.Actions?.toggleBookmark();
      });
    }

    const workActionsLeft = document.getElementById('workActionsLeft');
    if (workActionsLeft) {
      workActionsLeft.insertAdjacentHTML(
        'afterbegin',
        '<button class="fanletter-btn" type="button">✉ ファンレターを送る</button>'
      );
      workActionsLeft.querySelector('.fanletter-btn')?.addEventListener('click', () => {
        window.WebComic.Actions?.openFanLetter();
      });
    }

    const authorInfoCard = document.getElementById('authorInfoCard');
    if (authorInfoCard) {
      authorInfoCard.insertAdjacentHTML(
        'beforeend',
        '<button class="follow-btn" type="button">＋ フォローする</button>'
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
        '<button class="post-comment-btn" id="toggleCommentFormBtn" type="button">＋ コメントを投稿</button>'
      );

      commentHeader.insertAdjacentHTML(
        'afterend',
        `
        <div class="comment-form-area" id="commentFormArea" hidden>
          <form id="commentPostForm" class="comment-form">
            <div class="comment-input-row">
              <input
                type="text"
                id="commentTextInput"
                class="comment-text-input"
                maxlength="140"
                placeholder="コメントを書いて作品を応援しよう！(1投稿140字、1日1回応援できます。)"
                required
              >
              <button type="submit" class="comment-submit-btn">投稿する</button>
            </div>
            <div class="comment-form-footer">
              <p class="comment-notice">※通報が一定数を超えたコメントは非表示になります</p>
              <span class="comment-char-count" id="commentCharCount">0 / 140</span>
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
      <div class="all-comments-backdrop" id="allCommentsBackdrop">
        <div class="all-comments-dialog" role="dialog" aria-modal="true">
          <div class="all-comments-header">
            <h3 style="font-size:1rem;font-weight:bold;">すべての応援コメント（${totalCount}件）</h3>
            <button type="button" class="share-menu-close" id="btnCloseAllComments">×</button>
          </div>
          <div class="all-comments-body" id="allCommentsBody">
            <p style="padding:20px;text-align:center;color:#666;">コメントを読み込み中...</p>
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
        bodyEl.innerHTML = `<ul class="comment-list">${items.map(createCommentItemHTML).join('')}</ul>`;
        bodyEl.querySelectorAll('[data-report-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            closeModal();
            window.WebComic.Actions?.reportComment(btn.getAttribute('data-report-id'));
          });
        });
      })
      .catch(() => {
        const bodyEl = document.getElementById('allCommentsBody');
        if (bodyEl) bodyEl.innerHTML = '<p style="padding:20px;text-align:center;color:#dc2626;">読み込みに失敗しました。</p>';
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
      ? '<li class="comment-item empty-comment-msg"><p class="comment-body">この作品へのコメントはまだありません。</p></li>'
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
        <div class="comment-more-wrap">
          <button type="button" class="comment-more-btn" id="btnShowAllComments">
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
      <section class="card-box author-works-card">
        <div class="section-header-simple">
          <h2 class="section-heading">同じ作者の作品</h2>
        </div>
        <div class="carousel-wrapper">
          <button class="carousel-nav-btn prev-btn" id="worksPrevBtn" type="button" aria-label="前の作品へ">‹</button>
          <div class="works-track" id="worksTrack">
            ${works.map((work, i) => `
              <a href="${escapeHTML(work.url)}" class="work-item-card">
                <div class="work-item-thumb">
                  <img src="${escapeHTML(work.imageUrl)}" alt="${escapeHTML(work.title)}" loading="lazy" onerror="this.parentElement.innerHTML='表紙 ${i + 1}<br>(172×246)'">
                </div>
                <h3 class="work-item-title">${escapeHTML(work.title)}</h3>
                <p class="work-item-comment">${escapeHTML(work.comment)}</p>
              </a>
            `).join('')}
          </div>
          <button class="carousel-nav-btn next-btn" id="worksNextBtn" type="button" aria-label="次の作品へ">›</button>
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
