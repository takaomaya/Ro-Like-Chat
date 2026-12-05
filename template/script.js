document.addEventListener('DOMContentLoaded', () => {
  // 1. ビューア中央クリックでヘッダーと操作バーを開閉
  // 1. ビューア中央クリックでヘッダー（および漫画表示時は操作バー）を開閉
  const siteHeader = document.getElementById('siteHeader');
  const viewerControls = document.getElementById('viewerControls');
  const centerTapZone = document.getElementById('centerTapZone');
  let isMangaUnlocked = true; // 漫画本体が表示中かどうかのフラグ

  if (centerTapZone && siteHeader) {
    centerTapZone.addEventListener('click', (e) => {
      e.stopPropagation();
      siteHeader.classList.toggle('is-visible');
      // 漫画本体が表示中のときだけ下部操作バーも連動して開閉
      if (isMangaUnlocked && viewerControls) {
        viewerControls.classList.toggle('is-visible');
      }
    });

    if (viewerControls) {
      viewerControls.addEventListener('click', (e) => {
        e.stopPropagation();
      });
    }
  }
  // 2. DOM要素の取得と共通ヘルパー関数
  const worksTrack = document.getElementById('worksTrack');
  const worksPrevBtn = document.getElementById('worksPrevBtn');
  const worksNextBtn = document.getElementById('worksNextBtn');
  const commentHeading = document.getElementById('commentHeading');
  const commentList = document.getElementById('commentList');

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

  function updateCarouselButtons() {
    if (!worksTrack || !worksPrevBtn || !worksNextBtn) return;
    const maxScrollLeft = worksTrack.scrollWidth - worksTrack.clientWidth;
    worksPrevBtn.disabled = worksTrack.scrollLeft <= 2;
    worksNextBtn.disabled = worksTrack.scrollLeft >= maxScrollLeft - 2;
  }

  // 3. ログイン状態（isLogin === 1）のUI復元処理
  function applyLoggedInUI() {
    const headerAuthLink = document.getElementById('headerAuthLink');
    if (headerAuthLink) {
      headerAuthLink.textContent = 'マイページ';
    }

    // (1) 〇〇シリーズの部分にリンクを足す（戻す）
    const workSeriesContainer = document.getElementById('workSeriesContainer');
    if (workSeriesContainer) {
      workSeriesContainer.innerHTML = '<a href="#" class="work-series-name">〇〇シリーズ ／ 短期集中企画</a>';
    }

    // (2) ブックマークボタンを追加する（戻す）
    const workTopMetaRow = document.getElementById('workTopMetaRow');
    if (workTopMetaRow) {
      workTopMetaRow.insertAdjacentHTML(
        'beforeend',
        '<button class="bookmark-btn" type="button"><span>☆</span> ブックマークする</button>'
      );
    }

    // (3) ファンレターを送るボタンを追加する（戻す）
    const workActions = document.getElementById('workActions');
    if (workActions) {
      workActions.classList.add('has-fanletter');
      workActions.insertAdjacentHTML(
        'afterbegin',
        '<button class="fanletter-btn" type="button">✉ ファンレターを送る</button>'
      );
    }

    // (4) ＋フォローするボタンを追加する（戻す）
    const authorInfoCard = document.getElementById('authorInfoCard');
    if (authorInfoCard) {
      authorInfoCard.insertAdjacentHTML(
        'beforeend',
        '<button class="follow-btn" type="button">＋ フォローする</button>'
      );
    }

    // (5) コメントを投稿ボタンと非表示の入力フォームを追加する（戻す）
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
            <textarea
              id="commentTextarea"
              class="comment-textarea"
              rows="3"
              maxlength="500"
              placeholder="コメントを書いて作品を応援しよう！(1投稿500字、1日1回応援できます。)"
              required
            ></textarea>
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

  // 4. コメントフォームの開閉・送信イベント設定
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

        const newItemHTML = createCommentItemHTML({
          writer: 'ゲスト読者',
          date: dateStr,
          comment: text
        });
        commentList.insertAdjacentHTML('afterbegin', newItemHTML);

        currentCommentCount += 1;
        commentHeading.textContent = `応援コメント（${currentCommentCount}件）`;
        textarea.value = '';
        formArea.setAttribute('hidden', '');
        toggleBtn.textContent = '＋ コメントを投稿';
      });
    }
  }

  // 5. 漫画ビューア表示状態（showBook: 0 / 1 / 2 / 3）の制御
  function applyViewerState(showBook, isLogin, correctPassword) {
    const viewerSection = document.getElementById('viewerSection');
    const viewerActiveContent = document.getElementById('viewerActiveContent');
    const viewerPasswordBox = document.getElementById('viewerPasswordBox');
    const viewerNoPermissionBox = document.getElementById('viewerNoPermissionBox');
    const viewerNoPermissionMsg = document.getElementById('viewerNoPermissionMsg');
    const tapHintBadge = document.getElementById('tapHintBadge');

    if (!viewerSection) return;

    if (showBook === 0) {
      // 削除済み：ヘッダを常時表示し、ビューア自体を非表示
      isMangaUnlocked = false;
      viewerSection.setAttribute('hidden', '');
      if (siteHeader) {
        siteHeader.classList.add('is-static-visible');
      }
    } else if (showBook === 1) {
      // 一般公開：通常通りビューア表示
      isMangaUnlocked = true;
      viewerSection.removeAttribute('hidden');
      viewerActiveContent.removeAttribute('hidden');
      viewerPasswordBox.setAttribute('hidden', '');
      viewerNoPermissionBox.setAttribute('hidden', '');
      if (tapHintBadge) tapHintBadge.textContent = '中央クリックでヘッダー・操作バー表示切替';
    } else if (showBook === 2) {
      // パスワード公開：パスワードフォームと送信ボタンのみ表示
      isMangaUnlocked = false;
      viewerSection.removeAttribute('hidden');
      viewerActiveContent.setAttribute('hidden', '');
      viewerPasswordBox.removeAttribute('hidden');
      viewerNoPermissionBox.setAttribute('hidden', '');
      if (tapHintBadge) {
        tapHintBadge.textContent = '背景中央クリックでヘッダー表示切替';
        tapHintBadge.style.marginTop = '160px'; // パスワード入力欄と重ならないよう下へ配置
      }

      const pwForm = document.getElementById('viewerPasswordForm');
      const pwInput = document.getElementById('viewerPasswordInput');
      const pwError = document.getElementById('viewerPasswordError');

      if (pwForm && pwInput) {
        pwForm.addEventListener('submit', (e) => {
          e.preventDefault();
          if (pwInput.value === String(correctPassword)) {
            isMangaUnlocked = true;
            viewerPasswordBox.setAttribute('hidden', '');
            viewerActiveContent.removeAttribute('hidden');
            if (pwError) pwError.setAttribute('hidden', '');
            if (tapHintBadge) {
              tapHintBadge.textContent = '中央クリックでヘッダー・操作バー表示切替';
              tapHintBadge.style.marginTop = '80px';
            }
          } else {
            if (pwError) pwError.removeAttribute('hidden');
          }
        });
      }
    } else if (showBook === 3) {
      // 閲覧権限なし：isLoginに応じたメッセージを表示
      isMangaUnlocked = false;
      viewerSection.removeAttribute('hidden');
      viewerActiveContent.setAttribute('hidden', '');
      viewerPasswordBox.setAttribute('hidden', '');
      viewerNoPermissionBox.removeAttribute('hidden');
      if (tapHintBadge) {
        tapHintBadge.textContent = '背景中央クリックでヘッダー表示切替';
        tapHintBadge.style.marginTop = '120px';
      }

      if (viewerNoPermissionMsg) {
        viewerNoPermissionMsg.textContent =
          isLogin === 1
            ? '漫画を見るための権限がありません。'
            : 'ログインしていないため、権限の判定ができません';
      }
    }
  }
  // 6. JSONデータの読み込みと画面反映
  async function loadPageData() {
    try {
      const response = await fetch('author-works.json');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();

      const isLogin = Number(data.isLogin ?? 0);
      const showBook = Number(data.showBook ?? 1);
      const password = data.password ?? '';

      if (isLogin === 1) {
        applyLoggedInUI();
      }
      applyViewerState(showBook, isLogin, password);

      if (data.comment && commentHeading && commentList) {
        currentCommentCount = data.comment.count ?? 0;
        const items = Array.isArray(data.comment.items) ? data.comment.items : [];

        commentHeading.textContent = `応援コメント（${currentCommentCount}件）`;

        if (items.length === 0) {
          commentList.innerHTML = '<li class="comment-item empty-comment-msg"><p class="comment-body">この作品へのコメントはまだありません。</p></li>';
        } else {
          commentList.innerHTML = items.map(createCommentItemHTML).join('');
        }
      }

      if (Array.isArray(data.works) && worksTrack && worksPrevBtn && worksNextBtn) {
        worksTrack.innerHTML = data.works.map((work, i) => `
          <a href="${escapeHTML(work.url)}" class="work-item-card">
            <div class="work-item-thumb">
              <img 
                src="${escapeHTML(work.imageUrl)}" 
                alt="${escapeHTML(work.title)}" 
                loading="lazy"
                onerror="this.parentElement.innerHTML='表紙 ${i + 1}<br>(172×246)'"
              >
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

  // カルーセル左右ボタンのイベント登録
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