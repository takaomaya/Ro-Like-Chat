window.WebComic = window.WebComic || {};

window.WebComic.PageUI = (() => {
  let currentCommentCount = 0;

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

  const WORK_STATUS_MAP = {
    0: 'ネーム作成中',
    1: '下絵作業中',
    2: '仕上げ作業中',
    3: '校了状態'
  };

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

    const isCompleted = code === 3; // 3: 校了状態
    const dateLabel = isCompleted ? '発行日' : '最終更新日';

    badgeEl.textContent = statusLabel;
    badgeEl.classList.toggle('is-completed', isCompleted);
    dateEl.textContent = dateStr ? `${dateLabel}：${dateStr}` : '';

    // 3（校了状態）以外（0, 1, 2）かつ7日以上経過で警告表示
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
  function setupCommentFormEvents() {
    const toggleBtn = document.getElementById('toggleCommentFormBtn');
    const formArea = document.getElementById('commentFormArea');
    const postForm = document.getElementById('commentPostForm');
    const textarea = document.getElementById('commentTextarea');
    const commentList = document.getElementById('commentList');
    const commentHeading = document.getElementById('commentHeading');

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

        commentList.insertAdjacentHTML(
          'afterbegin',
          createCommentItemHTML({ writer: 'ゲスト読者', date: dateStr, comment: text })
        );

        currentCommentCount += 1;
        commentHeading.textContent = `応援コメント（${currentCommentCount}件）`;
        textarea.value = '';
        formArea.setAttribute('hidden', '');
        toggleBtn.textContent = '＋ コメントを投稿';
      });
    }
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
	// ブックマークボタン追加直後にイベント紐づけ
	workTopMetaRow.querySelector('.bookmark-btn')?.addEventListener('click', () => window.WebComic.Actions?.toggleBookmark());

    const workActions = document.getElementById('workActions');
    if (workActions) {
      workActions.classList.add('has-fanletter');
      workActions.insertAdjacentHTML(
        'afterbegin',
        '<button class="fanletter-btn" type="button">✉ ファンレターを送る</button>'
      );
    }
    // ファンレターボタン追加先（#workActionsLeft に挿入）とイベント紐づけ
    const workActionsLeft = document.getElementById('workActionsLeft');
    if (workActionsLeft) {
      workActionsLeft.insertAdjacentHTML('afterbegin', '<button class="fanletter-btn" type="button">✉ ファンレターを送る</button>');
      workActionsLeft.querySelector('.fanletter-btn')?.addEventListener('click', () => window.WebComic.Actions?.openFanLetter());
    }

    const authorInfoCard = document.getElementById('authorInfoCard');
    if (authorInfoCard) {
      authorInfoCard.insertAdjacentHTML(
        'beforeend',
        '<button class="follow-btn" type="button">＋ フォローする</button>'
      );
    }
    // フォローボタン追加直後にイベント紐づけ
    authorInfoCard.querySelector('.follow-btn')?.addEventListener('click', () => window.WebComic.Actions?.toggleFollow());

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

  function renderComments(commentData) {
    const commentHeading = document.getElementById('commentHeading');
    const commentList = document.getElementById('commentList');
    if (!commentData || !commentHeading || !commentList) return;

    currentCommentCount = Number(commentData.count ?? 0);
    const items = Array.isArray(commentData.items) ? commentData.items : [];
    commentHeading.textContent = `応援コメント（${currentCommentCount}件）`;

    commentList.innerHTML = items.length === 0
      ? '<li class="comment-item empty-comment-msg"><p class="comment-body">この作品へのコメントはまだありません。</p></li>'
      : items.map(createCommentItemHTML).join('');
  }

  function renderAuthorWorks(works) {
    const mount = document.getElementById('authorWorksMount');
    if (!mount) return;

    // worksが配列でない、または0件（非公開設定）の場合は何も生成しない
    if (!Array.isArray(works) || works.length === 0) {
      mount.innerHTML = '';
      return;
    }

    // セクション全体を動的に生成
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